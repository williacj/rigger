// ABOUTME: The world the release workflow's tests run it in: a bare repository served over file://
// as the forge's git side, a stand-in `curl` answering the forge's REST side from a state file,
// and a runner that runs the release job's steps as the workflow file holds them, one at a time.

import { generateKeyPairSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import rigger from '../rigger.config.mjs';
import { parseWorkflow } from './ci-policy-fixtures.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { bareCloneInto, gitIn, repositoryAt } from './git-repository.mjs';
import { installCurl } from './release-workflow-curl.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NODE_RECORD = join(dirname(fileURLToPath(import.meta.url)), 'release-workflow-node-record.mjs');
export const RELEASE_WORKFLOW = join(ROOT, '.github', 'workflows', 'release.yml');

/** The release workflow as `parseWorkflow` reads it from the file at the head. */
export const releaseWorkflow = () => parseWorkflow(readFileSync(RELEASE_WORKFLOW, 'utf8'));

/** The promotion card's fixed acceptance, copied from card #1533's fence, each line ending in a newline. */
export const FIXED = `${[
  "## Acceptance",
  "",
  "- At the head, each pin line this pull request changes names, by its full SHA, the commit tagged by the release this card's title names.",
  "- At this pull request's merge base with `main`, each pin this pull request changes names an ancestor of the commit tagged by the release this card's title names, other than that commit itself (`D36` rule 3).",
  "- At this pull request's merge base with `main`, no pin this pull request leaves unchanged names an ancestor of the commit tagged by the release this card's title names, other than that commit itself (`D36` rule 3).",
  "- `git diff --name-status` of the head against its merge base with `main` names no path other than `.github/workflows/rigger-gate.yml`, `.github/workflows/self-hosting.yml` and files added under `docs/journal/` (`D36` rule 4).",
  "- `git diff --name-status` of the head against its merge base with `main` names exactly one file added under `docs/journal/` (`D36` rule 4).",
  "- In `.github/workflows/rigger-gate.yml` and `.github/workflows/self-hosting.yml`, `git diff` of the head against its merge base with `main` changes no line but the `RIGGER_COMMIT` line and the `SELF_HOSTING_COMMIT` line.",
  "- The journal entry this pull request adds records each changed pin's old value.",
  "- The journal entry this pull request adds records each changed pin's new value.",
  "- `main` reaches the commit tagged by the release this card's title names (`D36` rule 4).",
  "- The tag of the release this card's title names is `v` followed by the `version` in `package.json` at its tagged commit (`D34` rules 2 and 3).",
  "- The forge holds a release object for the tag this card's title names that is neither a draft nor a prerelease (`D36` rule 1).",
].join('\n')}\n`;

/** Each job of `workflow`, with its id. */
export const jobsOf = (workflow) => Object.entries(workflow.jobs).map(([id, job]) => ({ id, ...job }));

/** The environment `job` names, in either form the forge reads: a name, or an object with one. */
export const environmentOf = (job) => (typeof job.environment === 'string' ? job.environment : job.environment?.name);

/** The one job of `workflow` that names the `release` environment. */
export const releaseJob = (workflow) => jobsOf(workflow).find((job) => environmentOf(job) === 'release');

/**
 * The programs a step may run, and nothing else on PATH: each is on GitHub's `ubuntu-latest` image
 * (actions/runner-images, "Ubuntu 24.04", Installed Software, and the base system's coreutils).
 * Each either cannot start another program, or is watched where it can: `git` through `GIT_TRACE`,
 * and `node` through `release-workflow-node-record.mjs`. Programs that can start one unseen, such as
 * `awk` (`system()`), `sed` (GNU's `e`), `sort` (`--compress-program`), `xargs`, `env` and `find`,
 * are left off. `curl` is the stand-in below; a program this host lacks is left off PATH, so a step
 * using it fails here rather than passing.
 */
export const RUNNER_PROGRAMS = [
  'git', 'node', 'openssl', 'curl', 'jq', 'grep', 'cut', 'tr', 'uniq', 'head', 'tail', 'wc', 'cat',
  'date', 'mkdir', 'mktemp', 'rm', 'cp', 'mv', 'ls', 'base64', 'basename', 'dirname', 'tee',
];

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

/**
 * A new world: a source repository on `main` whose first commit, `P`, holds `files`, the bare
 * repository the forge serves at `file://<forge>/acme/widgets`, cloned from it, the forge's REST
 * state, and an RSA key pair in the PKCS#1 PEM form GitHub hands an App's private key in.
 */
export function createWorld(files) {
  const root = temporaryDirectory('rigger-release-world-');
  const source = repositoryAt(join(root, 'source'), files);
  gitIn(source, 'branch', '-M', 'main');
  mkdirSync(join(root, 'forge', OWNER), { recursive: true });
  const bare = bareCloneInto(source, join(root, 'forge', OWNER, NAME));
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  const statePath = join(root, 'forge-state.json');
  const world = {
    root, source, bare, statePath, privateKey,
    commits: { P: gitIn(source, 'rev-parse', 'HEAD').trim() },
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
export function standardWorld({ pins = { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'P' }, tag = 'v0.1.1', version = '0.1.1', release = {} } = {}) {
  const zero = '0'.repeat(40);
  const manifest = (at) => `${JSON.stringify({ name: 'widgets', version: at }, null, 2)}\n`;
  const pinned = (values) => Object.fromEntries(Object.keys(PINS).map((key) => [PINS[key], pinFile(key, values[key])]));
  const world = createWorld({
    'package.json': manifest('0.1.0'), 'README.md': 'widgets\n', 'rigger.config.mjs': readFileSync(join(ROOT, 'rigger.config.mjs'), 'utf8'),
    ...pinned({ RIGGER_COMMIT: zero, SELF_HOSTING_COMMIT: zero }),
  });
  commit(world, 'O', { 'README.md': 'widgets, before the release\n' });
  commit(world, 'T', { 'package.json': manifest(version), ...pinned({ RIGGER_COMMIT: world.commits.P, SELF_HOSTING_COMMIT: world.commits.P }) });
  gitIn(world.source, 'tag', tag, world.commits.T);
  commit(world, 'A', { 'README.md': 'widgets, after the release\n' });
  const value = (named) => world.commits[named] ?? named;
  commit(world, 'M', pinned(Object.fromEntries(Object.keys(PINS).map((key) => [key, value(pins[key])]))));
  publishMain(world);
  addRelease(world, { id: 1001, tag, ...release });
  return world;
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

/** The shell's builtins and keywords, as this host's bash lists them, less those that run text or a file. */
let builtins;
const shellWords = () => {
  builtins ??= new Set(spawnSync(found('bash'), ['--noprofile', '--norc', '-c', 'compgen -b; compgen -k'], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '' } }).stdout.split('\n')
    .filter((word) => word && !['eval', 'source', '.', 'exec', 'command', 'enable', 'builtin', 'coproc'].includes(word)));
  return builtins;
};

/** The directory git runs its own programs from on this host. */
let gitExecPath;
const gitPrograms = () => (gitExecPath ??= spawnSync(found('git'), ['--exec-path'], { encoding: 'utf8', env: gitEnvironment() }).stdout.trim());

/**
 * Starts a run of the release job for the event `action` on the release `id`, the payload carrying
 * the release as the forge held it then. Answers a run whose `step()` runs its next step as the
 * runner would, and `finish()` the rest. Steps run under `bash --noprofile --norc -eo pipefail`,
 * the runner's spelling of `shell: bash`, with nothing on PATH but `RUNNER_PROGRAMS` and the
 * stand-in `curl`, and with git reading no configuration but a runner's. Each step gets its own
 * `$GITHUB_OUTPUT`, `$GITHUB_ENV` and `$GITHUB_PATH` files, read back as the runner reads them.
 *
 * The run records what its steps did, not what their text says: every request to the forge, every
 * branch tip moved, every simple command bash executed (its `xtrace`, after expansion), each `node`
 * command line, every program git started (`GIT_TRACE`), and every value written to the env and
 * path files. The script each step runs is its `run:` text with that recording put before it.
 */
export function startRun(world, { id = 1001, action = 'published' } = {}) {
  const workflow = releaseWorkflow();
  const job = releaseJob(workflow);
  const runner = temporaryDirectory('rigger-release-runner-');
  const bin = join(runner, 'bin');
  const temp = join(runner, 'temp');
  const records = join(runner, 'records');
  for (const directory of [bin, temp, records, join(runner, 'home'), join(runner, 'tmp')]) mkdirSync(directory, { recursive: true });
  for (const program of RUNNER_PROGRAMS.filter((each) => !['curl', 'git', 'node'].includes(each))) {
    const path = found(program, false);
    if (path) symlinkSync(path, join(bin, program));
  }
  installCurl(bin, world.statePath);
  // git and node, each recording its command line before it runs.
  const gitLog = join(records, 'git-commands');
  const nodeLog = join(records, 'node-commands');
  writeFileSync(join(bin, 'git'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${gitLog}'\nexec '${found('git')}' "$@"\n`);
  const nodeRecord = join(records, 'node-record');
  writeFileSync(join(bin, 'node'), `#!/bin/sh\n{ printf '%s\\0' "$@"; printf '\\036'; } >> '${nodeLog}'\nRELEASE_NODE_RECORD='${nodeRecord}' exec '${process.execPath}' --import '${NODE_RECORD}' "$@"\n`);
  for (const program of ['git', 'node']) chmodSync(join(bin, program), 0o755);
  for (const log of [gitLog, nodeLog, nodeRecord]) writeFileSync(log, '');
  const gitTrace = join(records, 'git-trace');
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
      const files = Object.fromEntries(['output', 'env', 'path', 'xtrace', 'functions'].map((kind) => [kind, join(records, `${kind}-${next}`)]));
      for (const file of Object.values(files)) writeFileSync(file, '');
      const script = join(runner, `step-${next}.sh`);
      const calls = forgeState(world).calls.length;
      const refs = gitIn(world.bare, 'for-each-ref', '--format=%(refname) %(objectname)');
      const shell = step.shell ?? job.defaults?.run?.shell ?? workflow.defaults?.run?.shell;
      if (shell !== 'bash') throw new Error(`the step ${step.name} does not run under shell: bash`);
      // bash before 4.1 has no BASH_XTRACEFD, so the trace and the step's own stderr share one file;
      // each trace record opens a line with the unit separator, and every other line is stderr.
      const recording = [
        `exec 2>>'${files.xtrace}'`, "PS4=$'\\x1f '",
        `trap "declare -F >> '${files.functions}'" EXIT`, 'set -x', '',
      ].join('\n');
      writeFileSync(script, `${recording}${substitute(step.run, context)}`);
      const commands = readFileSync(gitLog, 'utf8').length;
      const ran = spawnSync(found('bash'), ['--noprofile', '--norc', '-eo', 'pipefail', script], {
        encoding: 'utf8',
        env: {
          PATH: [...added.path, bin].join(':'), HOME: join(runner, 'home'), TMPDIR: join(runner, 'tmp'), LANG: 'C.UTF-8',
          GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: '1', GIT_TRACE: gitTrace,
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
      const traced = readFileSync(files.xtrace, 'utf8');
      steps.push({
        name: step.name, id: step.id, status: ran.status, stdout: ran.stdout,
        stderr: `${ran.stderr}${traced.split('\n').filter((line) => line && !line.startsWith('\x1f')).map((line) => `${line}\n`).join('')}`,
        // What the step was handed, and what it did to the forge: every request it made, and each
        // branch whose tip it moved.
        holdsToken: values.some((value) => value.includes(world.state.token)),
        holdsKey: values.some((value) => value.includes(world.privateKey.trim().split('\n')[1])),
        fetched: readFileSync(gitLog, 'utf8').slice(commands).split('\n').some((line) => line.split(' ').includes('fetch')),
        requests: requests.map((call) => ({ method: call.method, path: call.path, route: call.route })),
        moved,
        writes: [...requests.filter((call) => call.method !== 'GET').map((call) => call.route), ...moved.map((ref) => `push ${ref}`)],
        executed: traced.split(/(?:^|\n)\x1f+ /).slice(1).map(commandWords),
        functions: readFileSync(files.functions, 'utf8').split('\n').map((line) => line.split(' ').at(-1)).filter(Boolean),
        envFile: readFileSync(files.env, 'utf8'),
        pathFile: readFileSync(files.path, 'utf8'),
      });
      if (ran.status !== 0) failed = true;
    },
    finish() {
      while (!run.done) run.step();
      return run;
    },
    /** Runs steps until one has fetched from the forge's git side: until the run has read `main`. */
    untilFetched() {
      while (!run.done && !steps.some((each) => each.fetched)) run.step();
      if (!steps.some((each) => each.fetched)) throw new Error(`no step fetched:\n${run.log}`);
      return run;
    },
    /** Everything the run's steps printed, in order. */
    get log() { return steps.map((step) => `${step.stdout ?? ''}${step.stderr ?? ''}`).join(''); },
    /**
     * What the run executed that is neither the shell's own nor a program the runner image provides
     * run on inline text: a command bash ran that is no builtin, keyword, function the step defined
     * or runner program, such as a file by its path; a `node` given no inline program, or a module
     * to load; and a program git started that is not one of git's own, such as a hook or helper.
     */
    get foreign() {
      const found = [];
      const programs = new Set(RUNNER_PROGRAMS);
      const allowed = (word, own) => shellWords().has(word) || own.has(word) || programs.has(word) || ['((', '[['].includes(word);
      for (const step of steps.filter((each) => each.executed)) {
        const own = new Set(step.functions);
        for (const words of step.executed) {
          if (words.length === 0) continue;
          const [word, ...rest] = words;
          // `command` and `exec` are the shell's own only where they ask or redirect: `command -v`,
          // and `exec` with redirections alone, which the trace shows with no word after it.
          if (word === 'command') {
            if (/^-[vV]$/.test(rest[0] ?? '')) continue;
            if (rest.length === 0 || !allowed(rest[0], own)) found.push(`${step.name}: ran command ${rest.join(' ')}`);
            continue;
          }
          if (word === 'exec' && rest.length === 0) continue;
          if (!allowed(word, own)) found.push(`${step.name}: ran ${word}`);
        }
      }
      // node runs only program text the workflow file holds, given inline, and loads nothing beside it.
      const inline = job.steps.map((step) => substitute(step.run ?? '', context));
      for (const record of readFileSync(nodeLog, 'utf8').split('\x1e').filter(Boolean)) {
        const args = record.split('\0').slice(0, -1);
        const at = args.findIndex((arg) => /^(?:-e|--eval|-p|--print)(?:=|$)/.test(arg));
        const program = at === -1 ? null : args[at].includes('=') ? args[at].slice(args[at].indexOf('=') + 1) : args[at + 1];
        const asks = args.length > 0 && args.every((arg) => /^(?:--version|-v|--help|-h)$/.test(arg));
        const loads = args.some((arg) => /^(?:-r|--require|--import|--loader|--experimental-loader)(?:=|$)/.test(arg));
        if (asks) continue;
        if (program === null || program === undefined || loads || !inline.some((text) => text.includes(program))) found.push(`node ${args.join(' ').slice(0, 200)}`);
      }
      for (const line of readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean)) found.push(`node: ${line}`);
      const trace = (() => { try { return readFileSync(gitTrace, 'utf8'); } catch { return ''; } })();
      for (const [, started] of trace.matchAll(/trace: start_command: (.*)/g)) {
        // git's own programs and its transport to the forge.
        const own = started.startsWith(`${gitPrograms()}/`) || /^\/bin\/sh -c '?git-(?:upload|receive)-pack\b/.test(started);
        if (!own) found.push(`git started ${started}`);
      }
      return found;
    },
    /** Each request a step made through `node` rather than `curl`, which the forge's stand-in never saw. */
    get nodeRequests() {
      return readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((entry) => entry.kind !== 'module');
    },
    /**
     * Every file a run left, each with its path under the runner and its bytes, as latin1 text: the
     * home directory and git's global configuration in it, each repository's configuration, the
     * run's temporary files, and the env and path files each step wrote. The harness's own records
     * and scripts are left out.
     */
    get persisted() {
      const own = (path) => /^(?:records|bin)\//.test(path) || /^step-\d+\.sh$/.test(path);
      return readdirSync(runner, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath ?? entry.path, entry.name))
        .filter((path) => !own(path.slice(runner.length + 1)))
        .map((path) => ({ path: path.slice(runner.length + 1), text: readFileSync(path, 'latin1') }))
        .concat(steps.filter((step) => step.envFile !== undefined).flatMap((step) => [{ path: 'GITHUB_ENV', text: step.envFile }, { path: 'GITHUB_PATH', text: step.pathFile }]));
    },
  };
  return run;
}

/**
 * The words of the command an `xtrace` record names, after any assignments, unquoted as bash quotes
 * them there; none for a record that only assigns.
 */
function commandWords(record) {
  const words = (record.match(/(?:'[^']*'|\$'(?:\\.|[^'])*'|[^\s'])+/g) ?? []).map((word) => word.replace(/'([^']*)'/g, '$1'));
  const at = words.findIndex((word) => !/^[A-Za-z_]\w*(?:\[[^\]]*\])?\+?=/.test(word));
  return at === -1 ? [] : words.slice(at);
}

/** Runs the release job to its end for the event `action` on the release `id`. */
export const runRelease = (world, options) => startRun(world, options).finish();

/** The issues the forge holds labelled `type:promotion` whose title carries `tag` as a token. */
export const cardsFor = (world, tag) => forgeState(world).issues.filter((issue) => issue.labels.some((label) => label.name === 'type:promotion') && issue.title.split(/\s+/).includes(tag));

/** The branch the topic rule in this repository's `rigger.config.mjs` names for card `number`. */
export const topicBranch = (number) => rigger.worktrees.topic.replace('{number}', String(number));

/** The pull requests the forge holds whose head is the topic branch of one of `cards`. */
export const pullsFor = (world, cards) => forgeState(world).pulls.filter((pull) => cards.some((card) => pull.head.ref === topicBranch(card.number)));

/** Whether the forge's git side holds the branch `name`. */
export const branchExists = (world, name) => gitIn(world.bare, 'for-each-ref', `refs/heads/${name}`).trim() !== '';
