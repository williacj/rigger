// ABOUTME: The world the release workflow's tests run it in: a bare repository served over file://
// as the forge's git side, a stand-in `curl` answering the forge's REST side from a state file,
// and a runner that runs the release job's steps as the workflow file holds them, one at a time.

import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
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

/** The directories a runner image supplies its programs from, as every Linux and macOS host here has them. */
const SYSTEM_DIRECTORIES = ['/usr/bin', '/bin', '/usr/sbin', '/sbin'];

/** Programs that reach the network on their own: a step may reach the forge only through `curl`, its stand-in here. */
const NETWORK_CLIENTS = /^(?:curl|wget|nc|ncat|netcat|socat|telnet|ssh|scp|sftp|ftp|rsync|gh|http|https|aria2c)$/;

/**
 * Card #1533's "Programs the release job may start": each program a step of the release job may
 * start, by the name a step starts it by. `bash` is a row only as the step's shell, never as a
 * command a step's shell executes.
 */
export const MAY_START = ['bash', 'node', 'git', 'curl', 'openssl', 'cat', 'cut', 'date', 'grep', 'head', 'mkdir', 'tr'];

/**
 * The shell's builtins that start a program, bind a name to one, or set what runs later, by what
 * their operands name: a command naming one is not read further, so it counts as starting a
 * program outside the table.
 */
export const STARTS_UNREAD = ['exec', 'command', 'coproc', 'enable', 'hash', 'trap'];

/**
 * bash's builtins and reserved words, as the GNU Bash Reference Manual (5.2) lists them under
 * "Shell Builtin Commands" and "Reserved Words", with `true` and `false`, which bash also builds in
 * (`help true`): the words a command may start with that start no program, less `STARTS_UNREAD`.
 * The file tests read the workflow by this list, because the deterministic tier starts no shell.
 */
export const BASH_WORDS = [
  ':', '.', 'break', 'cd', 'continue', 'eval', 'exec', 'exit', 'export', 'getopts', 'hash', 'pwd', 'readonly', 'return',
  'shift', 'test', '[', 'times', 'trap', 'umask', 'unset', 'alias', 'bind', 'builtin', 'caller', 'command', 'declare',
  'echo', 'enable', 'help', 'let', 'local', 'logout', 'mapfile', 'printf', 'read', 'readarray', 'source', 'type',
  'typeset', 'ulimit', 'unalias', 'set', 'shopt', 'bg', 'fg', 'jobs', 'kill', 'wait', 'disown', 'suspend', 'dirs',
  'popd', 'pushd', 'fc', 'history', 'complete', 'compgen', 'compopt', 'true', 'false',
  'if', 'then', 'elif', 'else', 'fi', 'time', 'for', 'in', 'until', 'while', 'do', 'done', 'case', 'esac', 'coproc',
  'select', 'function', '{', '}', '[[', ']]', '!',
].filter((word) => !STARTS_UNREAD.includes(word));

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
      // interleave. The harness's own stand-ins keep their own commands out of the trace a step's bash
      // exports, and turn it back on for the program they run, so its children are traced too.
      writeFileSync(join(directory, name), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\n{ printf '%s\\0' '${path}' "$@"; printf '\\036'; } >> "$RELEASE_EXEC_LOG/$$"\n[ -z "$traced" ] || set -x\nexec '${path}' "$@"\n`);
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

/**
 * The shell's builtins and keywords, as this host's bash lists them: the words a command may start
 * with that start no program, less those `STARTS_UNREAD` names.
 */
let builtins;
export const shellWords = () => {
  builtins ??= new Set(spawnSync(found('bash'), ['--noprofile', '--norc', '-c', 'compgen -b; compgen -k'], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '' } }).stdout.split('\n')
    .filter((word) => word && !STARTS_UNREAD.includes(word)));
  return builtins;
};

/** The directory git runs its own programs from on this host. */
let gitExecPath;
const gitPrograms = () => (gitExecPath ??= spawnSync(found('git'), ['--exec-path'], { encoding: 'utf8', env: gitEnvironment() }).stdout.trim());

/**
 * The simple commands a step's `run:` text holds, read as bash reads it without running it, each as
 * its words from the command's name on, after any assignments and the reserved words that open a
 * command (`if`, `then`, `do`, `{`, `!` and their kind); and the names of the functions it defines.
 * A word is `{ text, literal }`: its text with quotes removed, and whether it is that text whole, with
 * no expansion. Commands in `$( )`, `<( )` and `( )` are read as commands too, each marked `nested`
 * where it lies in a substitution, which bash runs as a command of its own. A redirection's target
 * is no word of its command. A form this reading does not follow (a here-document, a backquote,
 * `case`, `select` or `function`) is refused rather than misread.
 */
export function commandsOf(text) {
  const commands = [];
  const functions = new Set();
  let at = 0;
  let depth = 0;
  const refuse = (what) => { throw new Error(`the step text holds ${what} at offset ${at}, which this reading does not follow`); };
  // `$` and what follows it: arithmetic, a command substitution, a parameter, ANSI-C quoting or a name.
  function dollar(word) {
    word.literal = false;
    if (text.startsWith('$((', at)) {
      at += 1;
      let open = 0;
      do {
        if (at >= text.length) refuse('an unclosed $((');
        if (text[at] === '(') open += 1;
        else if (text[at] === ')') open -= 1;
        at += 1;
      } while (open > 0);
    } else if (text.startsWith('$(', at)) {
      at += 2;
      depth += 1;
      list(')');
      depth -= 1;
    } else if (text.startsWith('${', at)) {
      at += 2;
      for (let open = 1; open > 0;) {
        if (at >= text.length) refuse('an unclosed ${');
        if (text[at] === '\\') at += 2;
        else if (text[at] === '$') dollar({});
        else if (text[at] === '"') { at += 1; doubleQuoted({}); }
        else { open += text[at] === '{' ? 1 : text[at] === '}' ? -1 : 0; at += 1; }
      }
    } else if (text.startsWith("$'", at)) {
      at += 2;
      while (text[at] !== "'") { if (at >= text.length) refuse("an unclosed $'"); at += text[at] === '\\' ? 2 : 1; }
      at += 1;
    } else {
      at += 1;
      if (/[?#@*!$0-9-]/.test(text[at] ?? '')) at += 1;
      else while (/\w/.test(text[at] ?? '')) at += 1;
    }
  }
  // The rest of a double-quoted string, after its opening quote.
  function doubleQuoted(word) {
    for (;;) {
      const c = text[at];
      if (c === undefined) refuse('an unclosed "');
      if (c === '"') { at += 1; return; }
      if (c === '`') refuse('a backquote');
      if (c === '$') { dollar(word); continue; }
      if (c === '\\') { word.text += text[at + 1]; at += 2; continue; }
      word.text = (word.text ?? '') + c;
      at += 1;
    }
  }
  // A list of commands, to `end` (`)`) or the end of the text.
  function list(end) {
    let words = [];
    let word = null;
    let redirected = false;
    const endWord = () => {
      if (word && !redirected) words.push(word);
      if (word) redirected = false;
      word = null;
    };
    const endCommand = () => {
      endWord();
      command(words);
      words = [];
    };
    while (at < text.length) {
      const c = text[at];
      if (word === null && c === '#') { while (at < text.length && text[at] !== '\n') at += 1; continue; }
      if (c === '\\' && text[at + 1] === '\n') { endWord(); at += 2; continue; }
      if (c === ' ' || c === '\t') { endWord(); at += 1; continue; }
      if (text.startsWith('()', at)) {
        endWord();
        if (words.length !== 1 || !words[0].literal) refuse('a function name that is no plain word');
        functions.add(words[0].text);
        words = [];
        at += 2;
        continue;
      }
      if (c === ')') {
        if (end !== ')') refuse('an unopened )');
        endCommand();
        at += 1;
        return;
      }
      if (c === '(') { endCommand(); at += 1; list(')'); continue; }
      if ('\n;&|'.includes(c)) { endCommand(); at += 1; continue; }
      if ((c === '<' || c === '>') && text[at + 1] === '(') {
        word ??= { text: '', literal: true };
        word.literal = false;
        at += 2;
        depth += 1;
        list(')');
        depth -= 1;
        continue;
      }
      if (c === '<' || c === '>') {
        // A file descriptor's number written before the operator belongs to the redirection.
        if (word && word.literal && /^\d+$/.test(word.text)) word = null;
        else endWord();
        if (text.startsWith('<<<', at)) at += 3;
        else if (text.startsWith('<<', at)) refuse('a here-document');
        else at += '>&|'.includes(text[at + 1]) ? 2 : 1;
        redirected = true;
        continue;
      }
      word ??= { text: '', literal: true };
      if (c === "'") {
        const close = text.indexOf("'", at + 1);
        if (close === -1) refuse("an unclosed '");
        word.text += text.slice(at + 1, close);
        at = close + 1;
      } else if (c === '"') { at += 1; doubleQuoted(word); }
      else if (c === '$') dollar(word);
      else if (c === '`') refuse('a backquote');
      else if (c === '\\') { word.text += text[at + 1]; at += 2; }
      else { word.text += c; at += 1; }
    }
    if (end === ')') refuse('an unclosed (');
    endCommand();
  }
  const OPENING = ['if', 'then', 'elif', 'else', 'do', 'while', 'until', '!', '{', 'time'];
  const CLOSING = ['fi', 'done', '}'];
  function command(words) {
    let from = 0;
    while (from < words.length && (/^[A-Za-z_]\w*\+?=/.test(words[from].text) || (words[from].literal && OPENING.includes(words[from].text)))) from += 1;
    const rest = words.slice(from);
    if (rest.length === 0) return;
    const [name] = rest;
    if (name.literal && CLOSING.includes(name.text)) return;
    // `for NAME in WORDS` runs no command; the commands its body runs follow `do`.
    if (name.literal && name.text === 'for') return;
    if (name.literal && ['case', 'select', 'function', 'coproc'].includes(name.text)) refuse(name.text);
    rest.nested = depth > 0;
    commands.push(rest);
  }
  list();
  return { commands, functions };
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
 * branch tip moved, every simple command bash executed (its `xtrace`, after expansion, and its text
 * before expansion, from a DEBUG trap), each `node`
 * command line, every program git started (`GIT_TRACE`), each ref the forge's git side served
 * (`GIT_TRACE_PACKET`), every module each `node` loaded, and every
 * value written to the env and path files. The script each step runs is its `run:` text with that
 * recording put before it. After each step it asserts the run's trace, as `trace` reads it, holds
 * no program outside card #1533's "Programs the release job may start" and no module loaded by
 * `node` other than one of Node's built-ins, so every controlled run a test makes is held to both.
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
    writeFileSync(join(bin, name), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\nprintf '%s\\n' "$0 $*" >> '${refusedLog}'\nexit 1\n`);
    chmodSync(join(bin, name), 0o755);
  }
  const system = systemMirror();
  const execLog = join(records, 'executed');
  mkdirSync(execLog);
  const execRecords = () => readdirSync(execLog).flatMap((name) => readFileSync(join(execLog, name), 'utf8').split('\x1e').filter(Boolean));
  const workspace = join(runner, 'workspace');
  mkdirSync(workspace, { recursive: true });
  // git, the host's own, and node, recording its command line before it runs.
  const nodeLog = join(records, 'node-commands');
  writeFileSync(join(bin, 'git'), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\n[ -z "$traced" ] || set -x\nexec '${found('git')}' "$@"\n`);
  const nodeRecord = join(records, 'node-record');
  writeFileSync(join(bin, 'node'), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\n{ printf '%s\\0' "$@"; printf '\\036'; } >> '${nodeLog}'\n[ -z "$traced" ] || set -x\nRELEASE_NODE_RECORD='${nodeRecord}' exec '${process.execPath}' --import '${NODE_RECORD}' "$@"\n`);
  for (const program of ['git', 'node']) chmodSync(join(bin, program), 0o755);
  for (const log of [nodeLog, nodeRecord]) writeFileSync(log, '');
  const gitTrace = join(records, 'git-trace');
  // What the forge's git side sent: its upload-pack writes each ref it serves, `main` among them for
  // any read of it (fetch, ls-remote, clone), as `upload-pack> <sha> refs/heads/main`.
  const gitPackets = join(records, 'git-packets');
  writeFileSync(gitPackets, '');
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
      const files = Object.fromEntries(['output', 'env', 'path', 'xtrace', 'functions', 'commands'].map((kind) => [kind, join(records, `${kind}-${next}`)]));
      for (const file of Object.values(files)) writeFileSync(file, '');
      const script = join(runner, `step-${next}.sh`);
      const calls = forgeState(world).calls.length;
      const refs = gitIn(world.bare, 'for-each-ref', '--format=%(refname) %(objectname)');
      const shell = step.shell ?? job.defaults?.run?.shell ?? workflow.defaults?.run?.shell;
      if (shell !== 'bash') throw new Error(`the step ${step.name} does not run under shell: bash`);
      // bash before 4.1 has no BASH_XTRACEFD, so the trace and the step's own stderr share one file;
      // each trace record opens a line with the unit separator, and every other line is stderr. A
      // command whose stderr the step redirects traces there, so each command the step's shell
      // executes is also recorded, as its text, by a DEBUG trap that functions, command
      // substitutions and subshells inherit (`set -T`), into a file of its own.
      const recording = [
        `exec 2>>'${files.xtrace}'`, "PS4=$'\\x1f '",
        `trap "declare -F >> '${files.functions}'" EXIT`, 'set -x', 'export PS4 SHELLOPTS',
        `set -T`, `trap 'printf "%s\\036" "$BASH_COMMAND" >> '"'${files.commands}'" DEBUG`, '',
      ].join('\n');
      writeFileSync(script, `${recording}${substitute(step.run, context)}`);
      const packets = readFileSync(gitPackets, 'utf8').length;
      const path = [...added.path, bin, system.directory];
      const ran = spawnSync(found('bash'), ['--noprofile', '--norc', '-eo', 'pipefail', script], {
        encoding: 'utf8',
        cwd: workspace,
        env: {
          RELEASE_EXEC_LOG: execLog, GITHUB_WORKSPACE: workspace,
          PATH: path.join(':'), HOME: join(runner, 'home'), TMPDIR: join(runner, 'tmp'), LANG: 'C.UTF-8',
          GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: '1', GIT_TRACE: gitTrace, GIT_TRACE_PACKET: gitPackets,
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
        // Whether the forge's git side served `main`'s tip to the step, however the step read it.
        servedMain: /upload-pack> [0-9a-f]{40} refs\/heads\/main(?![^\s\\])/.test(readFileSync(gitPackets, 'utf8').slice(packets)),
        requests: requests.map((call) => ({ method: call.method, path: call.path, route: call.route })),
        moved,
        writes: [...requests.filter((call) => call.method !== 'GET').map((call) => call.route), ...moved.map((ref) => `push ${ref}`)],
        // Each traced command, in order, after expansion. A child bash traces into the same file.
        executed: traced.split(/(?:^|\n)\x1f+ /).slice(1).map((raw) => ({ raw, words: commandWords(raw) })),
        // The text of each command the step's shell executed, before expansion, from its DEBUG trap.
        commands: readFileSync(files.commands, 'utf8').split('\x1e').filter(Boolean),
        functions: readFileSync(files.functions, 'utf8').split('\n').map((line) => line.split(' ').at(-1)).filter(Boolean),
        envFile: readFileSync(files.env, 'utf8'),
        pathFile: readFileSync(files.path, 'utf8'),
      });
      if (ran.status !== 0) failed = true;
      const { programs, modules } = run.trace;
      assert.deepEqual({ programs, modules }, { programs: [], modules: [] }, `${step.name}: the run's trace records a program outside "Programs the release job may start", or a module node loaded that is not one of its built-ins`);
    },
    finish() {
      while (!run.done) run.step();
      return run;
    },
    /** Runs steps until the forge's git side has served `main`'s tip to one: until the run has read `main`. */
    untilMainRead() {
      while (!run.done && !steps.some((each) => each.servedMain)) run.step();
      if (!steps.some((each) => each.servedMain)) throw new Error(`the forge never served main:\n${run.log}`);
      return run;
    },
    /** Everything the run's steps printed, in order. */
    get log() { return steps.map((step) => `${step.stdout ?? ''}${step.stderr ?? ''}`).join(''); },
    /**
     * What the run's trace records against card #1533's "Programs the release job may start":
     * - `programs`: each command a step's shell executed, read from its text as its DEBUG trap
     *   recorded it, that starts a program outside the table: one named by an expansion, or by a
     *   word that is no row's program but `bash`, no builtin or keyword of the shell and no
     *   function the step defined, or one of `STARTS_UNREAD`; a command text the reading does not
     *   follow; each assignment to PATH and each write to `$GITHUB_PATH`, after which a row's name
     *   may start another file; and each program git started that is not one of its own
     *   installation's, directly or as the first word of the command a shell it started runs.
     * - `modules`: each module a `node` process loaded that is not one of Node's built-ins, as the
     *   recorder inside it reports, and code the environment had it load before the recorder.
     * - `started`: the name of each command the steps' shells executed, and each program git
     *   started, so a test can see the trace is not empty; and `recorded`, how many `node`
     *   processes started with the recorder loaded.
     */
    get trace() {
      const programs = [];
      const started = [];
      for (const step of steps.filter((each) => each.commands)) {
        const own = new Set(step.functions);
        for (const text of step.commands) {
          if (/(?:^|[\s;])(?:export\s+)?PATH\+?=/.test(text)) programs.push(`${step.name}: set PATH`);
          let read;
          try { read = commandsOf(text); } catch (error) { programs.push(`${step.name}: ${error.message}: ${text}`); continue; }
          // A command in a substitution is recorded again when the shell executes it.
          for (const [name] of read.commands.filter((each) => !each.nested)) {
            started.push(name.text);
            if (!name.literal) programs.push(`${step.name}: ran a command named by an expansion, ${name.text}`);
            else if (STARTS_UNREAD.includes(name.text)) programs.push(`${step.name}: ran ${name.text}, which starts or runs what its operands name`);
            else if (!(MAY_START.includes(name.text) && name.text !== 'bash') && !shellWords().has(name.text) && !own.has(name.text)) programs.push(`${step.name}: ran ${name.text}`);
          }
        }
        if (step.pathFile) programs.push(`${step.name}: wrote $GITHUB_PATH`);
      }
      const gitTraced = (() => { try { return readFileSync(gitTrace, 'utf8'); } catch { return ''; } })();
      for (const [, command] of gitTraced.matchAll(/trace: start_command: (.*)/g)) {
        started.push(command);
        const [, viaShell] = /^\/bin\/sh -c '?([^\s'\\/]+)/.exec(command) ?? [];
        const own = command.startsWith(`${gitPrograms()}/`) || (viaShell !== undefined && existsSync(join(gitPrograms(), viaShell)));
        if (!own) programs.push(`git started ${command}`);
      }
      const modules = readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
        .filter((entry) => entry.kind === 'module' || entry.kind === 'preloaded code').map((entry) => `node loaded ${entry.detail}`);
      // Each `node` the stand-in started, with the recorder loaded into it.
      const recorded = readFileSync(nodeLog, 'utf8').split('\x1e').filter(Boolean).length;
      return { programs, modules, started, recorded };
    },
    /**
     * Each request a step made other than through the stand-in `curl`: through `node`, through a
     * refused stand-in such as `gh`, or through a network client the image supplies, run by its path.
     */
    get otherRequests() {
      const viaNode = readFileSync(nodeRecord, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((entry) => entry.kind !== 'module');
      const refused = readFileSync(refusedLog, 'utf8').split('\n').filter(Boolean).map((line) => ({ kind: 'refused', detail: line }));
      const clients = [];
      // A client by its path, as the trace shows it after expansion, or, where the step redirected
      // that command's stderr away from the trace, as its DEBUG trap recorded its text.
      for (const step of steps.filter((each) => each.executed)) {
        const recorded = step.commands.flatMap((text) => {
          try { return commandsOf(text).commands.filter((each) => !each.nested).map(([name]) => name.text); } catch { return []; }
        });
        for (const word of [...step.executed.map(({ words: [first] }) => first), ...recorded]) {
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
