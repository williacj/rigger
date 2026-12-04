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
 * Programs that run, as code, a file or text they are handed: each may run only program text the
 * workflow file holds inline, given with its inline flag, and never a file.
 */
const INTERPRETERS = /^(?:sh|bash|dash|zsh|ksh|mksh|csh|tcsh|fish|busybox|python[\d.]*|perl[\d.]*|ruby[\d.]*|php[\d.]*|lua[\d.]*|tclsh[\d.]*|wish[\d.]*|expect|osascript|Rscript|pwsh|awk|gawk|mawk|nawk)$/;

/**
 * The flags with which each interpreter only reports on itself and runs no program, from each
 * program's manual: a run given only these runs no code, from a file, its input or inline. An
 * interpreter that reads a leading flag it does not know as a script, or then reads its input, such
 * as `tclsh` or `expect`, has none.
 */
const REPORTS = [
  [/^(?:sh|bash|zsh|ksh|mksh|csh|tcsh)$/, ['--version', '--help']],
  [/^python[\d.]*$/, ['-V', '-VV', '--version', '-h', '--help']],
  [/^perl[\d.]*$/, ['-v', '-V', '-h']],
  [/^ruby[\d.]*$/, ['-v', '--version', '-h', '--help']],
  [/^(?:awk|gawk|nawk)$/, ['--version']],
];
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

/**
 * The literal words of a step's run text, each a whole program the step can give inline: every
 * shell word whose value has nothing to expand, however it is quoted, and every here-document's
 * body that has nothing to expand. Read as bash reads them: quotes, backslashes, comments and
 * command substitutions, `$( )` and backquotes, whose own words count too.
 */
function literals(text) {
  const found = [];
  let at = 0;
  const pending = [];
  // A here-document's body, from the line after the one that opens it to its delimiter line.
  const bodies = () => {
    while (pending.length > 0) {
      const { delimiter, expands, tabs } = pending.shift();
      const lines = [];
      while (at < text.length) {
        const end = text.indexOf('\n', at);
        const line = text.slice(at, end === -1 ? text.length : end);
        at = end === -1 ? text.length : end + 1;
        const bare = tabs ? line.replace(/^\t+/, '') : line;
        if (bare === delimiter) break;
        lines.push(`${bare}\n`);
      }
      const body = lines.join('');
      if (!expands || !/[$`\\]/.test(body)) found.push(body);
    }
  };
  const commands = (inside) => {
    let word = null;
    let plain = true;
    let depth = 0;
    let hereString = false;
    // A here-string's word reaches its command with a line feed after it.
    const end = () => {
      if (word !== null && plain) found.push(...(hereString ? [word, `${word}\n`] : [word]));
      if (word !== null) hereString = false;
      word = null;
      plain = true;
    };
    // Arithmetic, `(( ))` or `$(( ))`, holds no program and no here-document: passed over whole.
    const arithmetic = () => {
      let open = 0;
      while (at < text.length) {
        if (text[at] === '(') open += 1;
        if (text[at] === ')') { open -= 1; if (open === 0) { at += 1; return; } }
        at += 1;
      }
    };
    const add = (part, literal = true) => { word = (word ?? '') + part; if (!literal) plain = false; };
    while (at < text.length) {
      const c = text[at];
      if (c === '\n') { end(); at += 1; bodies(); continue; }
      if (/[ \t;&|<>()]/.test(c)) {
        end();
        if (text.startsWith('<<<', at)) { at += 3; hereString = true; continue; }
        if (c === '(' && text[at + 1] === '(') { arithmetic(); continue; }
        if (text.startsWith('<<', at)) {
          at += 2;
          const tabs = text[at] === '-';
          if (tabs) at += 1;
          while (text[at] === ' ' || text[at] === '\t') at += 1;
          const match = /^(?:'([^']*)'|"([^"]*)"|\\?([^\s;&|<>()]+))/.exec(text.slice(at));
          if (match) {
            pending.push({ delimiter: match[1] ?? match[2] ?? match[3], expands: match[1] === undefined && match[2] === undefined && !match[0].startsWith('\\'), tabs });
            at += match[0].length;
          }
          continue;
        }
        if (inside && c === '(') depth += 1;
        if (inside && c === ')') {
          if (depth === 0) { at += 1; return; }
          depth -= 1;
        }
        at += 1;
        continue;
      }
      if (c === '#' && word === null) { while (at < text.length && text[at] !== '\n') at += 1; continue; }
      if (c === "'") {
        const close = text.indexOf("'", at + 1);
        if (close === -1) { at = text.length; break; }
        add(text.slice(at + 1, close));
        at = close + 1;
      } else if (c === '"') {
        at += 1;
        let part = '';
        let literal = true;
        while (at < text.length && text[at] !== '"') {
          if (text[at] === '\\' && /[$`"\\\n]/.test(text[at + 1] ?? '')) { if (text[at + 1] !== '\n') part += text[at + 1]; at += 2; continue; }
          if (text.startsWith('$((', at)) { literal = false; at += 1; arithmetic(); continue; }
          if (text.startsWith('$(', at)) { literal = false; at += 2; commands(true); continue; }
          if (text[at] === '`') { literal = false; const close = text.indexOf('`', at + 1); at = close === -1 ? text.length : close + 1; continue; }
          if (text[at] === '$' && /[A-Za-z_{0-9@*#?$!-]/.test(text[at + 1] ?? '')) literal = false;
          part += text[at];
          at += 1;
        }
        at += 1;
        add(part, literal);
      } else if (c === '\\') {
        if (text[at + 1] !== '\n') add(text[at + 1] ?? '');
        at += 2;
      } else if (text.startsWith('$((', at)) {
        add('', false);
        at += 1;
        arithmetic();
      } else if (text.startsWith("$'", at)) {
        // ANSI-C quoting: literal where its escapes are the plain ones.
        const close = /^\$'((?:\\.|[^'\\])*)'/.exec(text.slice(at));
        if (!close) { at = text.length; break; }
        const plainEscapes = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?' };
        let literal = true;
        const value = close[1].replace(/\\(.)/g, (_, escaped) => {
          if (escaped in plainEscapes) return plainEscapes[escaped];
          literal = false;
          return '';
        });
        add(value, literal);
        at += close[0].length;
      } else if (text.startsWith('$(', at)) {
        add('', false);
        at += 2;
        commands(true);
      } else if (c === '`') {
        add('', false);
        const close = text.indexOf('`', at + 1);
        at = close === -1 ? text.length : close + 1;
      } else if (c === '$' && /[A-Za-z_{0-9@*#?$!'-]/.test(text[at + 1] ?? '')) {
        add('', false);
        at += 1;
      } else {
        add(c);
        at += 1;
      }
    }
    end();
  };
  commands(false);
  return found;
}

/**
 * Each interpreter's command line, from its manual, read strictly: only the options listed here
 * are known to run no code, and any other option counts as running code from elsewhere.
 * - `flags`, the letters an option cluster may hold that run nothing; `values`, the letters whose
 *   value is the next argument; `attached`, the letters whose value is the rest of the cluster,
 *   `either` there or, given nothing after them, in the next argument, or `only` there, or whose
 *   optional value is the digits that follow, `digits`, after which the cluster goes on;
 * - `plus`, whether a word starting with `+` is an option, as only a shell reads it; for any other
 *   interpreter it is an operand, such as a script file named `+c`;
 * - `long`, the long options that run nothing; `longValues`, those that take the next argument;
 * - `inline`, the letter, last in its cluster, whose next argument is the program; a shell's
 *   `c` instead makes its first operand the program; awk's program is its first operand;
 * - `ends`, whether options end at the program, the words after it being its arguments;
 * - `operandsRun`, whether it runs an operand as a script even after an inline program.
 * Files a run leaves in its home directory, where shells and interpreters find startup files, are
 * judged separately.
 */
const COMMAND_LINES = [
  { names: /^(?:bash)$/, shell: true, plus: true, flags: 'aefnuvx', values: 'oO', long: ['--noprofile', '--norc', '--posix'], longValues: [] },
  { names: /^(?:sh|dash|ksh|mksh|ash)$/, shell: true, plus: true, flags: 'aefnuvx', values: 'o', long: [], longValues: [] },
  { names: /^zsh$/, shell: true, plus: true, flags: 'efnuvx', values: 'o', long: [], longValues: [] },
  // csh's `-c` takes the next argument as its commands, whatever it looks like.
  { names: /^(?:csh|tcsh)$/, inline: 'c', ends: true, flags: 'efvxVX', values: '', long: [], longValues: [] },
  { names: /^fish$/, inline: 'c', flags: 'NP', values: '', long: ['--no-config', '--private'], longValues: [] },
  {
    names: /^python[\d.]*$/, inline: 'c', ends: true, flags: 'bBdEIOqsSuv', values: '', long: [], longValues: [],
    // `-X` options that load nothing; and `-W` filters whose category is a built-in name, since a
    // dotted category imports its module.
    attached: { W: 'either', X: 'either' },
    accepts: {
      X: (value) => /^(?:importtime|dev|utf8(?:=[01])?|faulthandler|tracemalloc(?:=\d+)?|showrefcount|no_debug_ranges|warn_default_encoding|int_max_str_digits=\d+)$/.test(value),
      W: (value) => /^[A-Za-z]*$/.test(value.split(':')[2] ?? ''),
    },
  },
  {
    names: /^perl[\d.]*$/, inline: 'eE', flags: 'nplawsWX', values: '', long: [], longValues: [],
    // `-l` takes octal digits; `-0` octal digits, or `x` and hexadecimal digits to the cluster's end.
    attached: { I: 'either', F: 'only', i: 'only', l: 'digits', 0: 'digits' },
    digits: { l: /^[0-7]*/, 0: /^(?:x[0-9A-Fa-f]+$|[0-7]*)/ },
    // With `-n` or `-p`, perl opens each operand as its two-argument `open` does: after leading
    // space, a `|` starts a command; a mode, `<`, `>`, `>>`, `+<`, `+>` or `+>>`, opens a file, whatever
    // follows; otherwise a trailing `|` makes the rest a command. What perl loads as code is read
    // from perl itself, not from the program's text.
    commandOperand: (operand) => { const name = operand.replace(/^\s+/, ''); return name.startsWith('|') || (!/^(?:\+?[<>]|>>|\+>>)/.test(name) && /\|\s*$/.test(name)); },
  },
  { names: /^ruby[\d.]*$/, inline: 'e', flags: 'nplaswv', values: '', attached: { E: 'either', C: 'either', W: 'digits' }, digits: { W: /^[0-2]?/ }, long: ['--disable-gems'], longValues: [], longPrefixes: ['--disable=', '--enable='] },
  { names: /^php[\d.]*$/, inline: 'r', flags: 'nq', values: '', long: [], longValues: [] },
  { names: /^lua[\d.]*$/, inline: 'e', flags: 'EW', values: '', long: [], longValues: [], operandsRun: true },
  { names: /^(?:awk|gawk|mawk|nawk)$/, awk: true, flags: '', values: '', attached: { v: 'either', F: 'either' }, long: [], longValues: [] },
  { names: /^osascript$/, inline: 'e', flags: '', values: 'l', long: [], longValues: [] },
  { names: /^(?:expect|Rscript)$/, inline: 'ce', flags: '', values: '', long: [], longValues: [], operandsRun: true },
  { names: /^pwsh$/, inline: '', flags: '', values: '', long: [], longValues: [], pwsh: true },
];

/**
 * Whether `args` have the interpreter `name` run code other than one of `programs`, the whole
 * inline programs the workflow file holds: a script file, its input, a loaded file or module, or
 * other text. What it reads as data, wherever that file lies, is not code it runs.
 */
function runsOutside(name, args, programs) {
  if (reportsOnly(name, args)) return false;
  // `busybox` runs the applet its first argument names.
  if (name === 'busybox') return args.length === 0 || !INTERPRETERS.test(args[0]) || args[0] === 'busybox' || runsOutside(args[0], args.slice(1), programs);
  const line = COMMAND_LINES.find((each) => each.names.test(name));
  if (!line) return true;
  if (line.pwsh) {
    // `-NoProfile`, `-NonInteractive` and `-NoLogo` run nothing; every argument after `-Command`
    // is its command, so the program must be the last one.
    let index = 0;
    while (/^-(?:NoProfile|NonInteractive|NoLogo)$/i.test(args[index] ?? '')) index += 1;
    return !/^-(?:c|Command)$/i.test(args[index] ?? '') || args.length !== index + 2 || !programs.has(args[index + 1]);
  }
  const texts = [];
  let inlineFlag = false;
  let reads = false;
  let index = 0;
  const accepted = (letter, value) => !line.accepts?.[letter] || (value !== undefined && line.accepts[letter](value));
  for (; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') { index += 1; break; }
    if (!(line.plus ? /^[-+]./ : /^-./).test(arg)) break;
    if (arg.startsWith('--')) {
      if (line.long.includes(arg) || line.longPrefixes?.some((prefix) => arg.startsWith(prefix))) continue;
      if (line.longValues.includes(arg)) { index += 1; continue; }
      return true;
    }
    // A cluster of single letters, each one that runs nothing, a value-taking letter taking the
    // cluster's rest where its manual allows that, or the next argument.
    const letters = arg.slice(1);
    let program = false;
    let next = 0;
    for (let at = 0; at < letters.length; at += 1) {
      const letter = letters[at];
      const last = at === letters.length - 1;
      const attached = line.attached?.[letter];
      if (letter === 'n' || letter === 'p') reads = true;
      if (attached === 'digits') { at += line.digits[letter].exec(letters.slice(at + 1))[0].length; continue; }
      if (attached && !last) {
        if (!accepted(letter, letters.slice(at + 1))) return true;
        break;
      }
      if (attached === 'only') continue;
      if (attached === 'either' || line.values.includes(letter)) {
        next += 1;
        if (!accepted(letter, args[index + next])) return true;
        continue;
      }
      if (line.shell && letter === 'c') { inlineFlag = true; continue; }
      if (line.inline?.includes(letter)) {
        // The program is the cluster's rest, or, given nothing after its letter, the next argument.
        if (last) { program = true; continue; }
        texts.push(letters.slice(at + 1));
        if (line.ends) { index += 1; return finish(); }
        break;
      }
      if (!line.flags.includes(letter)) return true;
    }
    if (program) {
      texts.push(args[index + next + 1]);
      index += next + 1;
      if (line.ends) { index += 1; break; }
      continue;
    }
    index += next;
  }
  return finish();

  function finish() {
    const operands = args.slice(index);
    // A shell given `-c`, and awk, take the first operand as the program.
    if ((line.shell && inlineFlag) || line.awk) texts.push(operands.shift());
    // Given no inline program, it runs its first operand as a script, or its input.
    if (texts.length === 0) return true;
    if (line.operandsRun && operands.length > 0) return true;
    if (reads && line.commandOperand && operands.some(line.commandOperand)) return true;
    return texts.some((text) => text === undefined || !programs.has(text));
  }
}

const reportsOnly = (name, args) => args.length > 0 && args.every((arg) => REPORTS.find(([names]) => names.test(name))?.[1].includes(arg));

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
  // The program each node read from its input, and each file perl loaded as code.
  const nodeInput = join(records, 'node-input');
  const perlRecord = join(records, 'perl-loaded');
  writeFileSync(join(bin, 'node'), `#!/bin/sh\ncase $- in *x*) traced=1 ;; *) traced= ;; esac\nset +x\n{ printf '%s\\0' "$@"; printf '\\036'; } >> '${nodeLog}'\n[ -z "$traced" ] || set -x\nRELEASE_NODE_RECORD='${nodeRecord}' RELEASE_NODE_INPUT='${nodeInput}' exec '${process.execPath}' --import '${NODE_RECORD}' "$@"\n`);
  for (const program of ['git', 'node']) chmodSync(join(bin, program), 0o755);
  for (const log of [gitLog, nodeLog, nodeRecord, nodeInput, perlRecord]) writeFileSync(log, '');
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
     * What the run executed that is neither the shell's own nor a program the runner image provides
     * run on inline text: a command bash ran that is no builtin, keyword, function the step defined
     * or runner program, such as a file by its path; a `node` given no inline program, or a module
     * to load; and a program git started that is not one of git's own, such as a hook or helper.
     */
    get foreign() {
      const found = [];
      const inline = [before, ...job.steps.map((step) => substitute(step.run ?? '', context))];
      const programs = new Set(inline.flatMap(literals));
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
      const interpreterPath = (arg) => arg.startsWith('/') && INTERPRETERS.test(arg.split('/').at(-1)) && existsSync(arg);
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
          // `hash -p` binds a name to any file; a trap's action is text the shell runs.
          if (word === 'hash' && rest.some((arg) => /^-\w*p/.test(arg))) { found.push(`${step.name}: ran hash ${rest.join(' ')}`); continue; }
          if (word === 'trap' && rest[0] !== undefined && !/^-[lp]$/.test(rest[0]) && !inline.some((text) => text.includes(rest[0]))) { found.push(`${step.name}: trap ${rest[0]}`); continue; }
          // The shell's own words and the step's functions run no operand as a program; what a function
          // or `eval` runs is traced as its own command.
          if (shellWords().has(word) || own.has(word) || ['((', '[['].includes(word)) continue;
          if (rest.some(interpreterPath)) found.push(`${step.name}: ${word} starts ${rest.find(interpreterPath)}`);
          // A name resolves against the PATH the command ran under, as bash resolved it.
          const searched = traced ? traced.split(':') : step.path;
          const resolved = word.includes('/')
            ? resolvePath(workspace, word)
            : searched.map((directory) => join(directory, word)).find((candidate) => existsSync(candidate));
          if (!resolved || !fromImage(resolved)) found.push(`${step.name}: ran ${word}`);
          // An interpreter run by its path, past the stand-ins that record what they are handed.
          else if (word.includes('/') && INTERPRETERS.test(word.split('/').at(-1)) && runsOutside(word.split('/').at(-1), rest, programs)) {
            found.push(`${step.name}: ${word} ${rest.join(' ')}`);
          }
        }
        // An executable file the run made: something it could run by its path, whatever started it.
        for (const file of step.executables) found.push(`${step.name}: left an executable file ${file}`);
      }
      // Every program the image's directories supplied: an interpreter runs only inline text the
      // workflow file holds, never a file and never its standard input.
      for (const record of execRecords()) {
        const [program, ...args] = record.split('\0').slice(0, -1);
        const name = program.split('/').at(-1);
        // A program the image supplies that starts an interpreter by its path, past the PATH stand-ins.
        if (args.some(interpreterPath)) found.push(`${program} starts ${args.find(interpreterPath)}`);
        // Variables naming code an interpreter runs first, given through `env`.
        // Variables `env` sets for the program it starts: its arguments before that program.
        if (name === 'env') {
          // After its options, some of which take the next argument, `env` reads assignments until its program.
          let index = 0;
          while (index < args.length && args[index].startsWith('-')) index += /^(?:-[uCPS]|--unset|--chdir|--split-string)$/.test(args[index]) ? 2 : 1;
          const settings = [];
          while (index < args.length && args[index].includes('=')) { settings.push(args[index]); index += 1; }
          for (const assigned of settings.filter((each) => STARTUP.test(each))) found.push(`${program} set ${assigned}`);
        }
        // An interpreter runs only a whole program the workflow file quotes, never a file or its input.
        if (INTERPRETERS.test(name) && runsOutside(name, args, programs)) found.push(`${program} ${args.join(' ')}`);
      }
      // node runs only program text the workflow file writes literally, on its command line or as
      // its input, and loads nothing beside it.
      let inputs = 0;
      for (const record of readFileSync(nodeLog, 'utf8').split('\x1e').filter(Boolean)) {
        // `printf '%s\0'` with no arguments still prints one empty field.
        const args = record === '\0' ? [] : record.split('\0').slice(0, -1);
        const at = args.findIndex((arg) => /^(?:-[A-Za-z]*[ep]|--eval|--print)(?:=|$)/.test(arg));
        const program = at === -1 ? null : args[at].includes('=') ? args[at].slice(args[at].indexOf('=') + 1) : args[at + 1];
        const asks = args.length > 0 && args.every((arg) => /^(?:--version|-v|--help|-h)$/.test(arg));
        const loads = args.some((arg) => /^(?:-r|--require|--import|--loader|--experimental-loader)(?:=|$)/.test(arg));
        // Given no program and no script, node runs its input. Only a node given nothing at all does
        // that here, so its input is the program node records; any option, such as one that preloads
        // a file or reads the input as a module, which node records nothing of, counts.
        if (asks) continue;
        if (args.length === 0) { inputs += 1; continue; }
        if (program === null || program === undefined || loads || !programs.has(program)) found.push(`node ${args.join(' ')}`);
      }
      const read = readFileSync(nodeInput, 'utf8').split('\x1e').filter(Boolean);
      for (const line of read) {
        if (!programs.has(line)) found.push(`node ran its input ${line}`);
      }
      // A node that ran its input without recording it ran a program no test read.
      if (read.length < inputs) found.push(`node ran ${inputs - read.length} input program(s) it did not record`);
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
