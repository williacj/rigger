// ABOUTME: The world the release workflow's tests run it in: a bare repository served over file://
// as the forge's git side, a stand-in `curl` answering the forge's REST side from a state file,
// and a runner that runs the release job's steps as the workflow file holds them, one at a time.

import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import rigger from '../rigger.config.mjs';
import { parseWorkflow } from './ci-policy-fixtures.mjs';
import { bareCloneInto, gitIn, repositoryAt } from './git-repository.mjs';
import { installCurl } from './release-workflow-curl.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NODE_RECORD = join(dirname(fileURLToPath(import.meta.url)), 'release-workflow-node-record.mjs');
export const RELEASE_WORKFLOW = join(ROOT, '.github', 'workflows', 'release.yml');

/** The release workflow as `parseWorkflow` reads it from the file at the head. */
export const releaseWorkflow = () => parseWorkflow(readFileSync(RELEASE_WORKFLOW, 'utf8'));

/** The promotion card's fixed acceptance, copied from card #1587's fence, each line ending in a newline. */
export const FIXED = `${[
  "## Acceptance",
  "",
  "- At the head, each pin line this pull request changes names, by its full SHA, the commit tagged by the release this card's title names. The pins are `RIGGER_COMMIT` in `.github/workflows/rigger-gate.yml`, `SELF_HOSTING_COMMIT` in `.github/workflows/self-hosting.yml`, and `config` in `rigger.pin.json`.",
  "- At this pull request's merge base with `main`, each pin this pull request changes names an ancestor of the commit tagged by the release this card's title names, other than that commit itself (`D36` rule 3).",
  "- At this pull request's merge base with `main`, no pin this pull request leaves unchanged names an ancestor of the commit tagged by the release this card's title names, other than that commit itself (`D36` rule 3).",
  "- `git diff --name-status` of the head against its merge base with `main` names no path other than `.github/workflows/rigger-gate.yml`, `.github/workflows/self-hosting.yml`, `rigger.pin.json` and files added under `docs/journal/` (`D36` rule 4; `D38` rule 5).",
  "- `git diff --name-status` of the head against its merge base with `main` names exactly one file added under `docs/journal/` (`D36` rule 4).",
  "- `git diff --name-status` of the head against its merge base with `main` adds no `rigger.pin.json` where the merge base holds none (`D38` rule 4).",
  "- In `.github/workflows/rigger-gate.yml` and `.github/workflows/self-hosting.yml`, `git diff` of the head against its merge base with `main` changes no line but the `RIGGER_COMMIT` line and the `SELF_HOSTING_COMMIT` line.",
  "- In `rigger.pin.json`, `git diff` of the head against its merge base with `main` changes no line but the one holding the value of `config`.",
  "- The journal entry this pull request adds records each changed pin's old value.",
  "- The journal entry this pull request adds records each changed pin's new value.",
  "- `main` reaches the commit tagged by the release this card's title names (`D36` rule 4).",
  "- The tag of the release this card's title names is `v` followed by the `version` in `package.json` at its tagged commit (`D44` rules 2 and 3).",
  "- The forge holds a release object for the tag this card's title names that is neither a draft nor a prerelease (`D36` rule 1).",
].join('\n')}\n`;

/** Each job of `workflow`, with its id. */
export const jobsOf = (workflow) => Object.entries(workflow.jobs).map(([id, job]) => ({ id, ...job }));

/** The environment `job` names, in either form the forge reads: a name, or an object with one. */
export const environmentOf = (job) => (typeof job.environment === 'string' ? job.environment : job.environment?.name);

/** The one job of `workflow` that names the `release` environment. */
export const releaseJob = (workflow) => jobsOf(workflow).find((job) => environmentOf(job) === 'release');

/** The directories a runner image supplies its programs from, as every Linux and macOS host here has them. */
const SYSTEM_DIRECTORIES = ['/usr/bin', '/bin', '/usr/sbin', '/sbin'];

/** Programs that reach the network on their own: a step may reach the forge only through `curl`, its stand-in here. */
const NETWORK_CLIENTS = /^(?:curl|wget|nc|ncat|netcat|socat|telnet|ssh|scp|sftp|ftp|rsync|gh|http|https|aria2c)$/;

/**
 * Each program the system directories hold, by name, as the first of them on PATH would give it,
 * with a stand-in for each that records its command line before running it: what a step's PATH
 * holds after the stand-ins for `curl`, `git` and `node`.
 */
let mirror;
function systemMirror() {
  // A directory made in a test is removed when that test ends, so each test makes its own.
  if (mirror && existsSync(mirror.directory)) return mirror;
  const directory = temporaryDirectory('rigger-release-system-');
  const named = new Set();
  for (const system of SYSTEM_DIRECTORIES) {
    let names = [];
    try { names = readdirSync(system); } catch { continue; }
    for (const name of names) {
      if (named.has(name) || !/^[\w.+-]+$/.test(name)) continue;
      const path = join(system, name);
      try {
        const held = statSync(path);
        if (!held.isFile() || (held.mode & 0o111) === 0) continue;
      } catch { continue; }
      named.add(name);
      // Each process records into a file of its own, so records of processes running at once never
      // interleave.
      writeFileSync(join(directory, name), `#!/bin/sh\n{ printf '%s\\0' '${path}' "$@"; printf '\\036'; } >> "$RELEASE_EXEC_LOG/$$"\nexec '${path}' "$@"\n`);
      chmodSync(join(directory, name), 0o755);
    }
  }
  mirror = { directory };
  return mirror;
}

/** Where this host's PATH finds `program`, refusing one it does not find unless `required` is false. */
function found(program, required = true) {
  const path = spawnSync('/bin/sh', ['-c', `command -v ${program}`], { encoding: 'utf8' }).stdout.trim();
  if (!path && required) throw new Error(`${program} is not on this host`);
  return path;
}

const OWNER = 'acme';
const NAME = 'widgets';
export const REPOSITORY = `${OWNER}/${NAME}`;
const API = 'https://api.github.test';

/** A pin line's key, and the file under `.github/workflows/` that holds it. */
export const PINS = { RIGGER_COMMIT: '.github/workflows/rigger-gate.yml', SELF_HOSTING_COMMIT: '.github/workflows/self-hosting.yml' };

/**
 * This repository's own file for `key`, with its pin naming `value`: the test's own substitution
 * on the one line that names the key, keeping the line's quoting.
 */
export function pinFile(key, value) {
  const text = readFileSync(join(ROOT, PINS[key]), 'utf8');
  const lines = text.split('\n');
  const at = lines.findIndex((line) => line.startsWith(`  ${key}: `));
  if (at === -1) throw new Error(`${PINS[key]} holds no ${key} line`);
  lines[at] = lines[at].replace(/[0-9a-f]{40}/, value);
  return lines.join('\n');
}

const copy = (from, to) => cpSync(from, to, {
  recursive: true, verbatimSymlinks: true, force: false, errorOnExist: true,
});

// Each bare forge still starts at P. Only the source has O, T and A before
// publishing, and neither the forge nor its origin points into the template.
function createWorld(prefix) {
  const root = temporaryDirectory('rigger-release-world-');
  const source = join(root, 'source');
  copy(prefix.initial, source);
  mkdirSync(join(root, 'forge', OWNER), { recursive: true });
  const bare = bareCloneInto(source, join(root, 'forge', OWNER, NAME));
  renameSync(source, join(root, 'initial'));
  copy(prefix.source, source);
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  const statePath = join(root, 'forge-state.json');
  const world = {
    root, source, bare, statePath, privateKey,
    commits: { ...prefix.commits },
    state: {
      api: API, repository: REPOSITORY, bare, publicKey, appId: '424242', installation: 77,
      token: 'ghs_mintedReleaseAppToken000000000000000', next: 1,
      releases: {}, issues: [], pulls: [], refuse: {}, calls: [],
    },
  };
  writeFileSync(statePath, JSON.stringify(world.state));
  return world;
}

/** The forge's REST state as the stand-in `curl` left it. */
export const forgeState = (world) => JSON.parse(readFileSync(world.statePath, 'utf8'));

/** Changes the forge's REST state by `change`, which edits the state it is handed. */
export function changeForge(world, change) {
  const state = forgeState(world);
  change(state);
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Commits `files`, each a path and its text, on the source's checked-out branch as `name`. */
export function commit(world, name, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(world.source, path)), { recursive: true });
    writeFileSync(join(world.source, path), text);
  }
  gitIn(world.source, 'add', '-A');
  gitIn(world.source, 'commit', '-q', '--allow-empty', '-m', name);
  world.commits[name] = gitIn(world.source, 'rev-parse', 'HEAD').trim();
  return world.commits[name];
}

/** Pushes the source's `main` and every tag to the forge. */
export function publishMain(world) {
  gitIn(world.source, 'push', '-q', '--tags', world.bare, 'main:main');
}

/**
 * The standard history: `P`, holding this repository's `rigger.config.mjs`, then `O`, then `T` at `version`, its own copy of each pin naming `P`, tagged
 * `tag`; then `A`, a commit after `T`; then `M` on `main`, setting each pin to the commit `pins`
 * names for it (`P`, `O`, `T` or `A`) or to a literal value. Answers the world with its commits named.
 */
export const standardWorld = standardWorlds();

const pinned = (values) => Object.fromEntries(Object.keys(PINS).map((key) => [PINS[key], pinFile(key, values[key])]));

function releasePrefix(root, build, version, tag) {
  const zero = '0'.repeat(40);
  const manifest = (at) => `${JSON.stringify({ name: 'widgets', version: at }, null, 2)}\n`;
  const initial = build(join(root, 'initial'), {
    'package.json': manifest('0.1.0'), 'README.md': 'widgets\n', 'rigger.config.mjs': readFileSync(join(ROOT, 'rigger.config.mjs'), 'utf8'),
    ...pinned({ RIGGER_COMMIT: zero, SELF_HOSTING_COMMIT: zero }),
  });
  gitIn(initial, 'branch', '-M', 'main');
  const source = join(root, 'source');
  copy(initial, source);
  const world = { initial, source, commits: { P: gitIn(source, 'rev-parse', 'HEAD').trim() } };
  commit(world, 'O', { 'README.md': 'widgets, before the release\n' });
  commit(world, 'T', { 'package.json': manifest(version), ...pinned({ RIGGER_COMMIT: world.commits.P, SELF_HOSTING_COMMIT: world.commits.P }) });
  gitIn(world.source, 'tag', tag, world.commits.T);
  commit(world, 'A', { 'README.md': 'widgets, after the release\n' });
  return world;
}

// Register teardown in the scope that owns the factory, before any caller
// borrows a copy. Custom tags and versions must never enter another history.
export function standardWorlds(build = repositoryAt) {
  const root = temporaryDirectory('rigger-release-prefix-');
  const prefixes = new Map();
  return ({ pins = { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'P' }, tag = 'v0.1.1', version = '0.1.1', release = {} } = {}) => {
    const key = JSON.stringify([version, tag]);
    if (!prefixes.has(key)) prefixes.set(key, releasePrefix(join(root, String(prefixes.size)), build, version, tag));
    const world = createWorld(prefixes.get(key));
    const value = (named) => world.commits[named] ?? named;
    commit(world, 'M', pinned(Object.fromEntries(Object.keys(PINS).map((key) => [key, value(pins[key])]))));
    publishMain(world);
    addRelease(world, { id: 1001, tag, ...release });
    return world;
  };
}

/** Adds a release object for `tag` to the forge, published unless `draft` or `prerelease` says. */
export function addRelease(world, { id, tag, draft = false, prerelease = false }) {
  changeForge(world, (state) => { state.releases[id] = { id, tag_name: tag, draft, prerelease }; });
}

/**
 * The context a run's expressions read: the workflow's variables and the App's key as the
 * `release` environment holds them, the job token, the release event's payload, and each step's
 * outputs as the run sets them.
 */
function contextOf(world, release, outputs) {
  return {
    secrets: { RELEASE_APP_PRIVATE_KEY: world.privateKey },
    vars: { RELEASE_APP_ID: world.state.appId },
    github: { token: 'ghs_jobTokenReadOnly0000000000000000000', event: { release } },
    steps: outputs,
  };
}

/**
 * The value of an expression as the forge reads one, in the forms a workflow like this one writes:
 * a literal, a property path in dot or quoted-bracket form, `format()`, `success()`, `always()`,
 * `==`, `!=` and `&&`. A missing step output is the empty string. Any other form is refused, so a
 * workflow written past what this runner reads fails here rather than passing.
 */
export function evaluate(expression, context) {
  const text = expression.trim();
  const and = splitTop(text, '&&');
  if (and.length > 1) return and.every((part) => truthy(evaluate(part, context)));
  for (const operator of ['==', '!=']) {
    const sides = splitTop(text, operator);
    if (sides.length === 2) {
      const equal = String(evaluate(sides[0], context)).toLowerCase() === String(evaluate(sides[1], context)).toLowerCase();
      return operator === '==' ? equal : !equal;
    }
  }
  if (/^(?:true|false)$/.test(text)) return text === 'true';
  if (/^-?\d+(?:\.\d+)?$/.test(text)) return Number(text);
  if (/^'(?:[^']|'')*'$/.test(text)) return text.slice(1, -1).replaceAll("''", "'");
  if (text === 'success()') return !context.failed;
  if (text === 'always()') return true;
  const format = /^format\((.*)\)$/s.exec(text);
  if (format) {
    const [template, ...values] = splitTop(format[1], ',').map((part) => evaluate(part, context));
    return String(template).replace(/\{(\d+)\}/g, (_, at) => String(values[Number(at)] ?? ''));
  }
  if (!/^[A-Za-z_][\w-]*(?:\.[\w-]+|\[\s*'[^']*'\s*\])+$/.test(text)) throw new Error(`the runner does not read the expression ${expression}`);
  const [head, ...rest] = [...text.matchAll(/([A-Za-z_][\w-]*)|\[\s*'([^']*)'\s*\]/g)].map((part) => part[1] ?? part[2]);
  let value = context[head];
  for (const key of rest) value = value?.[key];
  if (head === 'steps') return value ?? '';
  if (value === undefined) throw new Error(`the context holds no ${text}`);
  return value;
}

/** `text` split at each `separator` that sits outside quotes and parentheses. */
function splitTop(text, separator) {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let from = 0;
  for (let at = 0; at < text.length; at += 1) {
    const character = text[at];
    if (character === "'") quoted = !quoted;
    else if (!quoted && character === '(') depth += 1;
    else if (!quoted && character === ')') depth -= 1;
    else if (!quoted && depth === 0 && text.startsWith(separator, at)) {
      parts.push(text.slice(from, at));
      from = at + separator.length;
      at = from - 1;
    }
  }
  parts.push(text.slice(from));
  return parts;
}

/** Whether a value counts as true where the forge reads a condition. */
const truthy = (value) => value !== false && value !== '' && value !== 0 && value !== null && value !== undefined;

/** `text` with each `${{ … }}` replaced by its value. */
export const substitute = (text, context) => text.replace(/\$\{\{([\s\S]*?)\}\}/g, (_, expression) => String(evaluate(expression, context)));

/**
 * Whether a step's `if:` holds, as the forge reads one: with or without `${{ }}`, and with
 * `success()` around it where it names no status function itself.
 */
function holds(condition, context) {
  const text = condition.trim().replace(/^\$\{\{([\s\S]*)\}\}$/, '$1');
  const status = /\b(?:success|always|failure|cancelled)\(\)/.test(text);
  return truthy(evaluate(status ? text : `success() && ${text}`, context));
}

/** The outputs a step wrote to `$GITHUB_OUTPUT`, in its `name=value` and heredoc forms. */
function outputsOf(text) {
  const outputs = {};
  const lines = text.split('\n');
  for (let at = 0; at < lines.length; at += 1) {
    const heredoc = /^([\w-]+)<<(.+)$/.exec(lines[at]);
    if (heredoc) {
      const end = lines.indexOf(heredoc[2], at + 1);
      outputs[heredoc[1]] = lines.slice(at + 1, end).join('\n');
      at = end;
    } else if (lines[at].includes('=')) {
      outputs[lines[at].slice(0, lines[at].indexOf('='))] = lines[at].slice(lines[at].indexOf('=') + 1);
    }
  }
  return outputs;
}

/**
 * Starts a run of the release job for the event `action` on the release `id`, the payload carrying
 * the release as the forge held it then. The job is the one `workflow`, a workflow file's text,
 * holds: this repository's release workflow unless a test gives a variant of it. Answers a run
 * whose `step()` runs its next step as the runner would, and `finish()` the rest. Steps run under `bash --noprofile --norc -eo pipefail`,
 * the runner's spelling of `shell: bash`, with PATH holding the stand-ins for `curl`, `git` and `node`
 * and then every program the system directories supply, and with git reading no configuration but a runner's. Each step gets its own
 * `$GITHUB_OUTPUT`, `$GITHUB_ENV` and `$GITHUB_PATH` files, read back as the runner reads them.
 *
 * The run records what its steps did, not what their text says: every request to the forge, every
 * branch tip moved, each program run from the system directories with its arguments, every module
 * and request each `node` made, and every value written to the env and path files. The script each
 * step runs is its `run:` text with its expressions evaluated. After each step it asserts the run's
 * trace, as `trace` reads it, holds no module loaded by `node` other than one of Node's built-ins,
 * so every controlled run a test makes is held to it.
 */
export function startRun(world, { id = 1001, action = 'published', workflow: text = readFileSync(RELEASE_WORKFLOW, 'utf8') } = {}) {
  const workflow = parseWorkflow(text);
  const job = releaseJob(workflow);
  const runner = temporaryDirectory('rigger-release-runner-');
  const bin = join(runner, 'bin');
  const temp = join(runner, 'temp');
  const records = join(runner, 'records');
  for (const directory of [bin, temp, records, join(runner, 'home'), join(runner, 'tmp')]) mkdirSync(directory, { recursive: true });
  installCurl(bin, world.statePath);
  // The other programs that reach the network, refused and recorded: a request reaches the forge
  // here only through the stand-in `curl`.
  const refusedLog = join(records, 'refused-network');
  writeFileSync(refusedLog, '');
  for (const name of ['gh', 'wget']) {
    writeFileSync(join(bin, name), `#!/bin/sh\nprintf '%s\\n' "$0 $*" >> '${refusedLog}'\nexit 1\n`);
    chmodSync(join(bin, name), 0o755);
  }
  const system = systemMirror();
  const execLog = join(records, 'executed');
  mkdirSync(execLog);
  const execRecords = () => readdirSync(execLog).flatMap((name) => readFileSync(join(execLog, name), 'utf8').split('\x1e').filter(Boolean));
  const workspace = join(runner, 'workspace');
  mkdirSync(workspace, { recursive: true });
  // git, the host's own, and node, with the recorder loaded before its program.
  writeFileSync(join(bin, 'git'), `#!/bin/sh\nexec '${found('git')}' "$@"\n`);
  const nodeRecord = join(records, 'node-record');
  writeFileSync(join(bin, 'node'), `#!/bin/sh\nRELEASE_NODE_RECORD='${nodeRecord}' exec '${process.execPath}' --import '${NODE_RECORD}' "$@"\n`);
  for (const program of ['git', 'node']) chmodSync(join(bin, program), 0o755);
  for (const log of [nodeRecord]) writeFileSync(log, '');
  const gitConfig = join(runner, 'gitconfig');
  writeFileSync(gitConfig, '[maintenance]\n\tauto = false\n[gc]\n\tauto = 0\n');
  const release = forgeState(world).releases[id] ?? { id, tag_name: 'v0.0.0', draft: false, prerelease: false };
  const event = join(runner, 'event.json');
  writeFileSync(event, JSON.stringify({ action, release }));
  const outputs = {};
  const context = contextOf(world, release, outputs);
  const steps = [];
  const added = { env: {}, path: [] };
  let failed = false;
  let next = 0;
  const run = {
    job, workflow, runner, temp, steps, context,
    get done() { return next >= job.steps.length; },
    get failed() { return failed; },
    step() {
      const step = job.steps[next];
      next += 1;
      context.failed = failed;
      if (step.if === undefined ? failed : !holds(step.if, context)) {
        steps.push({ name: step.name, id: step.id, skipped: true });
        return;
      }
      const env = {};
      for (const [key, value] of Object.entries({ ...workflow.env, ...job.env, ...step.env })) env[key] = substitute(value, context);
      const files = Object.fromEntries(['output', 'env', 'path'].map((kind) => [kind, join(records, `${kind}-${next}`)]));
      for (const file of Object.values(files)) writeFileSync(file, '');
      const script = join(runner, `step-${next}.sh`);
      const calls = forgeState(world).calls.length;
      const refs = gitIn(world.bare, 'for-each-ref', '--format=%(refname) %(objectname)');
      const shell = step.shell ?? job.defaults?.run?.shell ?? workflow.defaults?.run?.shell;
      if (shell !== 'bash') throw new Error(`the step ${step.name} does not run under shell: bash`);
      // The text the step's shell is handed, its expressions evaluated.
      const handed = substitute(step.run, context);
      writeFileSync(script, handed);
      const path = [...added.path, bin, system.directory];
      const ran = spawnSync(found('bash'), ['--noprofile', '--norc', '-eo', 'pipefail', script], {
        encoding: 'utf8',
        cwd: workspace,
        env: {
          RELEASE_EXEC_LOG: execLog, GITHUB_WORKSPACE: workspace,
          PATH: path.join(':'), HOME: join(runner, 'home'), TMPDIR: join(runner, 'tmp'), LANG: 'C.UTF-8',
          GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: '1',
          GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'release', GITHUB_EVENT_PATH: event,
          GITHUB_REPOSITORY: REPOSITORY, GITHUB_REPOSITORY_OWNER: OWNER, GITHUB_REF: `refs/tags/${release.tag_name}`,
          GITHUB_SERVER_URL: `file://${join(world.root, 'forge')}`, GITHUB_API_URL: API,
          RUNNER_TEMP: temp, GITHUB_OUTPUT: files.output, GITHUB_ENV: files.env, GITHUB_PATH: files.path,
          ...added.env,
          ...env,
        },
      });
      if (ran.error) throw ran.error;
      if (step.id) outputs[step.id] = { outputs: outputsOf(readFileSync(files.output, 'utf8')) };
      Object.assign(added.env, outputsOf(readFileSync(files.env, 'utf8')));
      added.path.unshift(...readFileSync(files.path, 'utf8').split('\n').filter(Boolean).reverse());
      const after = gitIn(world.bare, 'for-each-ref', '--format=%(refname) %(objectname)');
      // Each ref the step created, moved or deleted on the forge.
      const tips = (text) => new Map(text.split('\n').filter(Boolean).map((line) => line.split(' ')));
      const [was, is] = [tips(refs), tips(after)];
      const moved = [...new Set([...was.keys(), ...is.keys()])].filter((ref) => was.get(ref) !== is.get(ref));
      const values = Object.values(env);
      const requests = forgeState(world).calls.slice(calls);
      steps.push({
        name: step.name, id: step.id, status: ran.status, stdout: ran.stdout,
        stderr: ran.stderr.split('\n').filter(Boolean).map((line) => `${line}\n`).join(''),
        // What the step was handed, and what it did to the forge: every request it made, and each
        // branch whose tip it moved.
        holdsToken: values.some((value) => value.includes(world.state.token)),
        // The key in a value of its env, or in its `run:` text once evaluated.
        holdsKey: [...values, handed].some((value) => value.includes(world.privateKey.trim().split('\n')[1])),
        requests: requests.map((call) => ({ method: call.method, path: call.path, route: call.route })),
        moved,
        writes: [...requests.filter((call) => call.method !== 'GET').map((call) => call.route), ...moved.map((ref) => `push ${ref}`)],
        envFile: readFileSync(files.env, 'utf8'),
        pathFile: readFileSync(files.path, 'utf8'),
      });
      if (ran.status !== 0) failed = true;
      const { modules } = run.trace;
      assert.deepEqual({ modules }, { modules: [] }, `${step.name}: the run's trace records a module node loaded that is not one of its built-ins`);
    },
    finish() {
      while (!run.done) run.step();
      return run;
    },
    /** Everything the run's steps printed, in order. */
    get log() { return steps.map((step) => `${step.stdout ?? ''}${step.stderr ?? ''}`).join(''); },
    /**
     * What the run's trace records: `modules`, each module a `node` process loaded that is not one of
     * Node's built-ins, as the recorder inside it reports, and code the environment had it load
     * before the recorder.
     */
    get trace() {
      const modules = readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
        .filter((entry) => entry.kind === 'module' || entry.kind === 'preloaded code').map((entry) => `node loaded ${entry.detail}`);
      return { modules };
    },
    /**
     * Each request a step made other than through the stand-in `curl`: through `node`, as a request
     * or a connection, through a refused stand-in such as `gh`, or through a network client the image
     * supplies, run by its name. Each carries its `method` where the record shows one.
     */
    get otherRequests() {
      const viaNode = readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((entry) => ['a request', 'a connection'].includes(entry.kind));
      const refused = readFileSync(refusedLog, 'utf8').split('\n').filter(Boolean).map((line) => ({ kind: 'refused', detail: line }));
      const clients = [];
      for (const record of execRecords()) {
        const [program] = record.split('\0');
        if (NETWORK_CLIENTS.test(program.split('/').at(-1))) clients.push({ kind: 'client', detail: program });
      }
      return [...viaNode, ...refused, ...clients];
    },
    /**
     * Where a step could hand a value on, each with a name and its text: the env file and the path
     * file each step wrote, and the git configuration the run left, as git reads it, with its
     * includes, for the global configuration and for each repository under the runner.
     */
    get configuration() {
      const listing = (args) => {
        const listed = spawnSync(found('git'), [...args, 'config', '--list', '--show-origin', '--includes'], {
          encoding: 'latin1', cwd: join(runner, 'tmp'),
          env: { PATH: system.directory, HOME: join(runner, 'home'), GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: '1' },
        });
        if (listed.error) throw listed.error;
        return listed.stdout;
      };
      const repositories = readdirSync(runner, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(entry.parentPath ?? entry.path, entry.name))
        .filter((path) => existsSync(join(path, 'HEAD')) && existsSync(join(path, 'objects')) && existsSync(join(path, 'config')));
      return [
        { path: 'git configuration, global', text: listing([]) },
        ...repositories.map((path) => ({ path: `git configuration, ${path.slice(runner.length + 1)}`, text: listing([`--git-dir=${path}`]) })),
        ...steps.filter((step) => step.envFile !== undefined).flatMap((step) => [{ path: `GITHUB_ENV, ${step.name}`, text: step.envFile }, { path: `GITHUB_PATH, ${step.name}`, text: step.pathFile }]),
      ];
    },
  };
  return run;
}

/** Runs the release job to its end for the event `action` on the release `id`. */
export const runRelease = (world, options) => startRun(world, options).finish();

/** The issues the forge holds labelled `type:promotion` whose title carries `tag` as a token. */
export const cardsFor = (world, tag) => forgeState(world).issues.filter((issue) => issue.labels.some((label) => label.name === 'type:promotion') && issue.title.split(/\s+/).includes(tag));

/** The branch the topic rule in this repository's `rigger.config.mjs` names for card `number`. */
export const topicBranch = (number) => rigger.worktrees.topic.replaceAll('{number}', String(number));

/** The pull requests the forge holds whose head is the topic branch of one of `cards`. */
export const pullsFor = (world, cards) => forgeState(world).pulls.filter((pull) => cards.some((card) => pull.head.ref === topicBranch(card.number)));

/** Whether the forge's git side holds the branch `name`. */
export const branchExists = (world, name) => gitIn(world.bare, 'for-each-ref', `refs/heads/${name}`).trim() !== '';
