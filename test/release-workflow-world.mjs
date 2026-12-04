// ABOUTME: The world the release workflow's tests run it in: a bare repository served over file://
// as the forge's git side, a stand-in `curl` answering the forge's REST side from a state file,
// and a runner that runs the release job's steps as the workflow file holds them, one at a time.

import { generateKeyPairSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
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
const PERL_RECORD = join(dirname(fileURLToPath(import.meta.url)), 'release-workflow-perl');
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
 * The directories a runner image supplies its programs from, as every Linux and macOS host here
 * has them. A program a step runs is the image's own where its resolved path is inside one of these.
 */
export const SYSTEM_DIRECTORIES = ['/usr/bin', '/bin', '/usr/sbin', '/sbin'];

/**
 * An assignment to a variable that has a shell, an interpreter or the loader run a file or text
 * of its naming before the program it starts, as each program's manual describes it.
 */
const STARTUP = /^(?:BASH_ENV|ENV|ZDOTDIR|PERL5OPT|PERL5LIB|PERLLIB|PERL5DB|PYTHONSTARTUP|PYTHONPATH|PYTHONHOME|PYTHONINSPECT|PYTHONUSERBASE|PYTHONPYCACHEPREFIX|PYTHONWARNINGS|LUA_INIT(?:_\d+_\d+)?|RUBYOPT|RUBYLIB|NODE_OPTIONS|NODE_PATH|LD_PRELOAD|LD_LIBRARY_PATH|DYLD_INSERT_LIBRARIES|DYLD_LIBRARY_PATH)=/;

/**
 * The assignments an `xtrace` record makes: the words before its command, and the arguments of a
 * command that assigns, `export`, `declare`, `typeset`, `readonly` or `local`. Text that merely
 * names a variable, such as an argument to `echo`, assigns nothing.
 */
function assignmentsOf(record) {
  const words = (record.match(/(?:'[^']*'|\$'(?:\\.|[^'])*'|[^\s'])+/g) ?? []).map((word) => word.replace(/'([^']*)'/g, '$1'));
  const assignment = (word) => /^[A-Za-z_]\w*(?:\[[^\]]*\])?\+?=/.test(word);
  const at = words.findIndex((word) => !assignment(word));
  const before = at === -1 ? words : words.slice(0, at);
  // A name `export` and its kind make visible to the programs the shell starts, given a value or
  // not: a value set otherwise, as by `printf -v`, reaches them once exported.
  const assigning = at !== -1 && /^(?:export|declare|typeset|readonly|local)$/.test(words[at])
    ? words.slice(at + 1).filter((word) => !word.startsWith('-')).map((word) => (assignment(word) ? word : `${word}=`))
    : [];
  return [...before, ...assigning];
}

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
  const real = new Map();
  for (const system of SYSTEM_DIRECTORIES) {
    let names = [];
    try { names = readdirSync(system); } catch { continue; }
    for (const name of names) {
      if (real.has(name) || !/^[\w.+-]+$/.test(name)) continue;
      const path = join(system, name);
      try {
        const held = statSync(path);
        if (!held.isFile() || (held.mode & 0o111) === 0) continue;
      } catch { continue; }
      real.set(name, path);
      // Each process records into a file of its own, so records of processes running at once never
      // interleave. The harness's own stand-ins keep their own commands out of the trace a step's bash
      // exports, and turn it back on for the program they run, so its children are traced too.
      writeFileSync(join(directory, name), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\n{ printf '%s\\0' '${path}' "$@"; printf '\\036'; } >> "$RELEASE_EXEC_LOG/$$"\n[ -z "$traced" ] || set -x\nexec '${path}' "$@"\n`);
      chmodSync(join(directory, name), 0o755);
    }
  }
  mirror = { directory, real };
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
 * Each of node's options that takes the next word as its value, as the node the stand-in runs lists
 * them in its own option table: an option of any type but a no-op, a V8 option or a boolean (node's
 * `OptionType`), an option an alias writes as `<name> <arg>`, such as `--print`, and an alias whose
 * expansion ends in one, such as `-r` or `-pe`.
 */
let nodeValued;
const valuedNodeOptions = () => {
  nodeValued ??= new Set(JSON.parse(spawnSync(process.execPath, ['--expose-internals', '-e', `
    const { getCLIOptionsInfo } = require('internal/options');
    const { options, aliases } = getCLIOptionsInfo();
    const valued = new Set([...options].filter(([, { type }]) => type > 2).map(([name]) => name));
    for (const [alias] of aliases) if (alias.endsWith(' <arg>')) valued.add(alias.slice(0, -' <arg>'.length));
    for (let grew = true; grew;) {
      grew = false;
      for (const [alias, expansion] of aliases) {
        if (!valued.has(alias) && valued.has(expansion.at(-1))) { valued.add(alias); grew = true; }
      }
    }
    process.stdout.write(JSON.stringify([...valued]));
  `], { encoding: 'utf8' }).stdout));
  return nodeValued;
};

/**
 * Starts a run of the release job for the event `action` on the release `id`, the payload carrying
 * the release as the forge held it then. The job is the one `workflow`, a workflow file's text,
 * holds: this repository's release workflow unless a test gives a variant of it. `before` is
 * commands a test adds ahead of the first step's own, read as the workflow's own text, so a test
 * can add commands without depending on what the step's text says. Answers a run whose `step()` runs its next step as the
 * runner would, and `finish()` the rest. Steps run under `bash --noprofile --norc -eo pipefail`,
 * the runner's spelling of `shell: bash`, with PATH holding the stand-ins for `curl`, `git` and `node`
 * and then every program the system directories supply, and with git reading no configuration but a runner's. Each step gets its own
 * `$GITHUB_OUTPUT`, `$GITHUB_ENV` and `$GITHUB_PATH` files, read back as the runner reads them.
 *
 * The run records what its steps did, not what their text says: every request to the forge, every
 * branch tip moved, every simple command bash executed (its `xtrace`, after expansion), each `node`
 * command line, every program git started (`GIT_TRACE`), and every value written to the env and
 * path files. The script each step runs is its `run:` text with that recording put before it.
 */
export function startRun(world, { id = 1001, action = 'published', workflow: text = readFileSync(RELEASE_WORKFLOW, 'utf8'), before = '' } = {}) {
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
    writeFileSync(join(bin, name), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\nprintf '%s\\n' "$0 $*" >> '${refusedLog}'\nexit 1\n`);
    chmodSync(join(bin, name), 0o755);
  }
  const system = systemMirror();
  const realGit = found('git');
  const execLog = join(records, 'executed');
  mkdirSync(execLog);
  const execRecords = () => readdirSync(execLog).flatMap((name) => readFileSync(join(execLog, name), 'utf8').split('\x1e').filter(Boolean));
  const workspace = join(runner, 'workspace');
  mkdirSync(workspace, { recursive: true });
  // git and node, each recording its command line before it runs.
  const gitLog = join(records, 'git-commands');
  const nodeLog = join(records, 'node-commands');
  writeFileSync(join(bin, 'git'), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\nprintf '%s\\n' "$*" >> '${gitLog}'\n[ -z "$traced" ] || set -x\nexec '${found('git')}' "$@"\n`);
  const nodeRecord = join(records, 'node-record');
  // Each file perl loaded as code.
  const perlRecord = join(records, 'perl-loaded');
  writeFileSync(join(bin, 'node'), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\n{ printf '%s\\0' "$@"; printf '\\036'; } >> '${nodeLog}'\n[ -z "$traced" ] || set -x\nRELEASE_NODE_RECORD='${nodeRecord}' exec '${process.execPath}' --import '${NODE_RECORD}' "$@"\n`);
  for (const program of ['git', 'node']) chmodSync(join(bin, program), 0o755);
  for (const log of [gitLog, nodeLog, nodeRecord, perlRecord]) writeFileSync(log, '');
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
        `trap "declare -F >> '${files.functions}'" EXIT`, 'set -x', 'export PS4 SHELLOPTS', '',
      ].join('\n');
      writeFileSync(script, `${recording}${next === 1 ? before : ''}${substitute(step.run, context)}`);
      const commands = readFileSync(gitLog, 'utf8').length;
      const path = [...added.path, bin, system.directory];
      const ran = spawnSync(found('bash'), ['--noprofile', '--norc', '-eo', 'pipefail', script], {
        encoding: 'utf8',
        cwd: workspace,
        env: {
          RELEASE_EXEC_LOG: execLog, GITHUB_WORKSPACE: workspace,
          PATH: path.join(':'), HOME: join(runner, 'home'), TMPDIR: join(runner, 'tmp'), LANG: 'C.UTF-8',
          GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: '1', GIT_TRACE: gitTrace,
          GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'release', GITHUB_EVENT_PATH: event,
          GITHUB_REPOSITORY: REPOSITORY, GITHUB_REPOSITORY_OWNER: OWNER, GITHUB_REF: `refs/tags/${release.tag_name}`,
          GITHUB_SERVER_URL: `file://${join(world.root, 'forge')}`, GITHUB_API_URL: API,
          // Every perl a step starts, by name or by path, loads a recorder of the files it loads as
          // code, through the variable perl reads its options from; under taint mode it would not.
          PERL5OPT: `-I${PERL_RECORD} -mReleaseWorkflowPerlRecord`,
          RELEASE_PERL_RECORD: perlRecord, RUNNER_TEMP: temp, GITHUB_OUTPUT: files.output, GITHUB_ENV: files.env, GITHUB_PATH: files.path,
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
        // Each traced command, in order, with the PATH it ran under: bash before 4 cuts a long PS4,
        // so the PATH is followed through the assignments the trace shows. A child bash traces into
        // the same file.
        executed: (() => {
          let current = path.join(':');
          return traced.split(/(?:^|\n)\x1f+ /).slice(1).map((raw) => {
            const words = commandWords(raw);
            const assigned = (raw.match(/(?:^|\s)(?:export\s+)?PATH=('[^']*'|\S*)/) ?? [])[1]?.replace(/^'|'$/g, '');
            const ran = assigned !== undefined && words.length > 0 && !/^(?:export|declare|readonly|local)$/.test(words[0]) ? assigned : current;
            if (assigned !== undefined && (words.length === 0 || /^(?:export|declare|readonly|local)$/.test(words[0]))) current = assigned;
            return { path: ran, raw, words };
          });
        })(),
        functions: readFileSync(files.functions, 'utf8').split('\n').map((line) => line.split(' ').at(-1)).filter(Boolean),
        path,
        executables: executablesUnder(runner, (relative) => /^(?:records|bin)\//.test(relative) || /^step-\d+\.sh$/.test(relative)),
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
     * What the run did that the command test refuses, each observed rather than read from a
     * program's text: a command bash ran that is no builtin, keyword, function the step defined or
     * runner program, such as a file by its path; `hash -p`; a startup variable set; a `node` given
     * an option that loads code, or whose recorder saw it evaluate text, load a file or reach a
     * process or the network; a file perl reported loading from the run's directories; a program
     * git started that is not one of git's own; and an executable file, or a file in the home
     * directory outside its caches, the run left.
     */
    get foreign() {
      const found = [];
      const fromImage = (path) => {
        let real;
        try { real = realpathSync(path); } catch { return false; }
        if (real.startsWith(`${realpathSync(bin)}/`)) return true;
        // The programs the stand-ins for `node` and `git` run, which stand for the image's own.
        if ([process.execPath, realGit].some((program) => realpathSync(program) === real)) return true;
        if (real.startsWith(`${realpathSync(system.directory)}/`)) return system.real.has(real.slice(realpathSync(system.directory).length + 1));
        return SYSTEM_DIRECTORIES.some((directory) => existsSync(directory) && real.startsWith(`${realpathSync(directory)}/`));
      };
      // What bash ran: a builtin, keyword or function of the step's own, or a program whose resolved
      // path is the runner image's, whatever name or path the step called it by.
      for (const step of steps.filter((each) => each.executed)) {
        const own = new Set(step.functions);
        for (const { path: traced, raw, words } of step.executed) {
          // Pointing a shell at a file to run before its commands.
          for (const assigned of assignmentsOf(raw).filter((each) => STARTUP.test(each))) found.push(`${step.name}: set ${assigned}`);
          if (words.length === 0) continue;
          let [word, ...rest] = words;
          if (word === 'command') {
            while (/^-[pvV]+$/.test(rest[0] ?? '')) {
              if (/[vV]/.test(rest[0])) { word = null; break; }
              rest = rest.slice(1);
            }
            if (word === null) continue;
            [word, ...rest] = rest;
            if (word === undefined) continue;
          }
          if (word === 'exec' && rest.length === 0) continue;
          if (word === 'exec') [word, ...rest] = rest;
          // `hash -p` binds a name to any file, so what runs under that name is no longer what PATH finds.
          // Its options end at `--`, at `-` or at its first name.
          const ended = rest.findIndex((arg) => arg === '--' || arg === '-' || !arg.startsWith('-'));
          if (word === 'hash' && rest.slice(0, ended === -1 ? rest.length : ended).some((arg) => /^-\w*p/.test(arg))) { found.push(`${step.name}: ran hash ${rest.join(' ')}`); continue; }
          // The shell's own words and the step's functions run no operand as a program; what a function
          // or `eval` runs is traced as its own command.
          if (shellWords().has(word) || own.has(word) || ['((', '[['].includes(word)) continue;
          // A name resolves against the PATH the command ran under, as bash resolved it.
          const searched = traced ? traced.split(':') : step.path;
          const resolved = word.includes('/')
            ? resolvePath(workspace, word)
            : searched.map((directory) => join(directory, word)).find((candidate) => existsSync(candidate));
          if (!resolved || !fromImage(resolved)) found.push(`${step.name}: ran ${word}`);
        }
        // An executable file the run made: something it could run by its path, whatever started it.
        for (const file of step.executables) found.push(`${step.name}: left an executable file ${file}`);
      }
      // Every program the image's directories supplied: the startup variables `env` sets for the
      // program it starts, its arguments before that program.
      for (const record of execRecords()) {
        const [program, ...args] = record.split('\0').slice(0, -1);
        if (program.split('/').at(-1) === 'env') {
          // After its options, some of which take the next argument, `env` reads assignments until its program.
          let index = 0;
          while (index < args.length && args[index].startsWith('-')) index += /^(?:-[uCPS]|--unset|--chdir|--split-string)$/.test(args[index]) ? 2 : 1;
          const settings = [];
          while (index < args.length && args[index].includes('=')) { settings.push(args[index]); index += 1; }
          for (const assigned of settings.filter((each) => STARTUP.test(each))) found.push(`${program} set ${assigned}`);
        }
      }
      // node is given no option that loads code before its program; what its program does, the
      // recorder inside node reports. node's options end at `--`, at `-` or at its first other word,
      // its script; an option that takes a value takes the next word unless that starts with `-`.
      // What follows them is its program's arguments.
      for (const record of readFileSync(nodeLog, 'utf8').split('\x1e').filter(Boolean)) {
        const args = record.split('\0').slice(0, -1);
        for (let index = 0; index < args.length; index += 1) {
          const arg = args[index];
          if (arg === '--' || arg === '-' || !arg.startsWith('-')) break;
          if (/^(?:-r|--require|--import|--loader|--experimental-loader)(?:=|$)/.test(arg)) { found.push(`node ${args.join(' ')}`); break; }
          if (!arg.includes('=') && valuedNodeOptions().has(arg) && !(args[index + 1] ?? '-').startsWith('-')) index += 1;
        }
      }
      // Each file perl loaded as code that lies in the run's own directories: one the run wrote or
      // fetched, not one of perl's own.
      for (const line of readFileSync(perlRecord, 'utf8').split('\n').filter(Boolean)) {
        const [cwd, path] = line.split('\0');
        const loaded = resolvePath(cwd, path);
        let real = loaded;
        try { real = realpathSync(loaded); } catch { /* recorded as perl named it */ }
        if (real.startsWith(`${realpathSync(runner)}/`) || loaded.startsWith(`${runner}/`)) found.push(`perl loaded ${loaded}`);
      }
      for (const line of readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean)) found.push(`node: ${line}`);
      const trace = (() => { try { return readFileSync(gitTrace, 'utf8'); } catch { return ''; } })();
      for (const [, started] of trace.matchAll(/trace: start_command: (.*)/g)) {
        // git's own programs and its transport to the forge.
        const own = started.startsWith(`${gitPrograms()}/`) || /^\/bin\/sh -c '?git-(?:upload|receive)-pack\b/.test(started);
        if (!own) found.push(`git started ${started}`);
      }
      // A file the run left in its home directory, where a shell or an interpreter finds the
      // startup files it runs before an inline program, such as `.zshenv` or a Python `.pth`. The
      // cache directories, where a program keeps what it derives from its own files, such as
      // macOS Python's compiled modules, hold no startup file.
      const caches = [join(runner, 'home', '.cache'), join(runner, 'home', 'Library', 'Caches')];
      for (const entry of readdirSync(join(runner, 'home'), { recursive: true, withFileTypes: true }).filter((each) => !each.isDirectory() && !caches.some((cache) => `${each.parentPath}/`.startsWith(`${cache}/`)))) {
        found.push(`left a file in its home directory: ${join(entry.parentPath, entry.name)}`);
      }
      return found;
    },
    /**
     * Each request a step made other than through the stand-in `curl`: through `node`, through a
     * refused stand-in such as `gh`, or through a network client the image supplies, run by its path.
     */
    get otherRequests() {
      const viaNode = readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((entry) => entry.kind !== 'module');
      const refused = readFileSync(refusedLog, 'utf8').split('\n').filter(Boolean).map((line) => ({ kind: 'refused', detail: line }));
      const clients = [];
      for (const step of steps.filter((each) => each.executed)) {
        for (const { words: [word] } of step.executed) {
          if (!word?.includes('/') || !NETWORK_CLIENTS.test(word.split('/').at(-1))) continue;
          clients.push({ kind: 'client', detail: `${step.name}: ${word}` });
        }
      }
      for (const record of execRecords()) {
        const [program] = record.split('\0');
        if (NETWORK_CLIENTS.test(program.split('/').at(-1))) clients.push({ kind: 'client', detail: program });
      }
      return [...viaNode, ...refused, ...clients];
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
 * Each file under `root` with an execute bit set, by its path under `root`, but those `skip` names
 * and the sample hooks `git init` writes, which git never runs.
 */
function executablesUnder(root, skip) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name).slice(root.length + 1))
    .filter((relative) => !skip(relative) && !/\/\.git\/hooks\/[^/]+\.sample$/.test(`/${relative}`))
    .filter((relative) => (statSync(join(root, relative)).mode & 0o111) !== 0);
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
export const topicBranch = (number) => rigger.worktrees.topic.replaceAll('{number}', String(number));

/** The pull requests the forge holds whose head is the topic branch of one of `cards`. */
export const pullsFor = (world, cards) => forgeState(world).pulls.filter((pull) => cards.some((card) => pull.head.ref === topicBranch(card.number)));

/** Whether the forge's git side holds the branch `name`. */
export const branchExists = (world, name) => gitIn(world.bare, 'for-each-ref', `refs/heads/${name}`).trim() !== '';
