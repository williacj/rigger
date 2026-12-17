// ABOUTME: Fixtures for the tests of the coordinator's tooling in tools/coordinator/: stub `codex`,
// `gh` and `sleep`, a scratch environment that reaches no real forge or agent, and local git remotes.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { copyFileSync, symlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { bareCloneInto, gitIn, repositoryAt } from './git-repository.mjs';
import { cloneInto } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { COMMANDS } from '../tools/coordinator/post-check.mjs';

/** The checkout these tests run in, and the tooling directory in it. */
export const CHECKOUT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TOOLS = join(CHECKOUT, 'tools', 'coordinator');

/** A new scratch directory, named by its real path so a symbolic link in TMPDIR never differs. */
export function scratch(prefix) {
  return realpathSync.native(temporaryDirectory(prefix));
}

/**
 * A `codex` stand-in. Call n records its arguments (one per line), working directory, `TMPDIR`,
 * standard input, `ZDOTDIR` and `BASH_ENV` under `$CODEX_STUB_DIR/call-<n>/`, prints
 * `$CODEX_STUB_DIR/out-<n>` if one exists, and exits with `$CODEX_STUB_DIR/status-<n>`, or 0.
 */
const CODEX = `#!/bin/sh
n=1; while [ -e "$CODEX_STUB_DIR/call-$n" ]; do n=$((n + 1)); done
d="$CODEX_STUB_DIR/call-$n"; mkdir -p "$d"
for a do printf '%s\\n' "$a"; done > "$d/args"
pwd > "$d/cwd"; printf '%s\\n' "\${TMPDIR-}" > "$d/tmpdir"; cat > "$d/stdin"
printf '%s\\n' "\${ZDOTDIR-}" > "$d/zdotdir"; printf '%s\\n' "\${BASH_ENV-}" > "$d/bash-env"
[ -f "$CODEX_STUB_DIR/out-$n" ] && cat "$CODEX_STUB_DIR/out-$n"
[ -f "$CODEX_STUB_DIR/status-$n" ] && exit "$(cat "$CODEX_STUB_DIR/status-$n")"
exit 0
`;

/** A `sleep` stand-in that records the operand it was asked for and returns at once. */
const SLEEP = `#!/bin/sh
printf '%s\\n' "$*" >> "$CODEX_STUB_DIR/sleeps"
`;

/**
 * For each command in the table of `gh` 2.105.0 in `tools/coordinator/post-check.mjs`, each spelling
 * of each of its options that takes no value, and under `''` each spelling that takes none in any
 * command that has it.
 */
const SWITCHES = (() => {
  const named = Object.entries(COMMANDS).map(([path, flags]) => [path, flags.split(' ').filter(Boolean).flatMap((spec) => {
    const [long, short] = spec.replace('=', '').split('/');
    return (short ? [`--${long}`, `-${short}`] : [`--${long}`]).map((name) => [name, !spec.endsWith('=')]);
  })]);
  const everywhere = new Map();
  for (const [, names] of named) for (const [name, bare] of names) everywhere.set(name, (everywhere.get(name) ?? true) && bare);
  return { ...Object.fromEntries(named.map(([path, names]) => [path, names.filter(([, bare]) => bare).map(([name]) => name)])),
    '': [...everywhere].filter(([, bare]) => bare).map(([name]) => name) };
})();

/**
 * A `gh` command read from its arguments, `gh` itself left out: its `words` in order, which are the
 * noun, the verb and any operand, and its `options` as `[name, value]` pairs. As in `gh` 2.105.0, an
 * option stands anywhere, before the noun included, and takes its value after a space, after an
 * equals sign or, with a one-letter name, directly. An option `SWITCHES` gives the command its words
 * so far name, or any command where those name none yet, takes no value after a space. The stub `gh`
 * below runs this same function, and defines `SWITCHES` too, so it names nothing else outside itself.
 */
export function ghCommand(args, switches = SWITCHES) {
  const words = [], options = [], left = [...args];
  const bare = (name) => {
    const path = [3, 2, 1].map((count) => words.slice(0, count).join(' ')).find((each) => words.length > 0 && Object.hasOwn(switches, each));
    return (path === undefined ? switches[''] : switches[path]).includes(name);
  };
  while (left.length > 0) {
    const arg = left.shift();
    const joined = /^(--[a-z][a-z-]*)=(.*)$/i.exec(arg) || /^(-[a-z])=?(.+)$/i.exec(arg);
    if (joined) options.push([joined[1], joined[2]]);
    else if (!/^--?[a-z]/i.test(arg)) words.push(arg);
    else options.push([arg, bare(arg) ? undefined : left.shift()]);
  }
  return { words, options };
}

/**
 * Each `gh` command written in `text`, a script or prose, as `ghCommand` reads it. As in a shell, a
 * backslash ending a line joins the next line to it; a command runs to a backtick, a pipe, a
 * semicolon, an ampersand or the line's end.
 */
export function ghCommandsIn(text) {
  const joined = text.replace(/\\\r?\n/g, '');
  return [...joined.matchAll(/\bgh(?=\s)/g)].map(({ index }) => /^gh([^`|;&\n]*)/.exec(joined.slice(index))[1])
    .map((rest) => ghCommand(rest.replace(/["']/g, '').split(/\s+/).filter(Boolean)));
}

/**
 * Every option `gh` 2.105.0 has for `run list` and for `run view`, in each spelling its name has, with
 * the one name the stand-in below reads it by: its long name, except `-R` for `--repo`.
 */
const RUN_OPTIONS = Object.fromEntries(['list', 'view'].map((verb) => [verb, Object.fromEntries(COMMANDS[`run ${verb}`].split(' ')
  .flatMap((spec) => {
    const [long, short] = spec.replace('=', '').split('/');
    const name = long === 'repo' ? '-R' : `--${long}`;
    return short ? [[`--${long}`, name], [`-${short}`, name]] : [[`--${long}`, name]];
  }))]));

/**
 * A `gh` stand-in answering from the JSON file `$GH_FIXTURE`, in the shapes the real `gh` prints
 * for these calls: `pr view <n> --json headRefOid -q .headRefOid` prints the sha, `pr view <n>
 * --json state --jq .state` prints OPEN, MERGED or CLOSED, `issue view <n> --json body -q .body`
 * prints the body, and `pr list --head <branch> --state all --json number,state` prints a JSON
 * array, newest first and no longer than `--limit` (30 where it is not given), as `gh` cuts it. A repository other than the fixture's, or a pull request it does not hold, fails as `gh`
 * fails. Every call is appended to `$GH_FIXTURE.calls`. A number in `hang` never answers.
 *
 * The workflow runs in `runs`, newest first, answer as `gh` 2.105.0 answered for
 * `.github/workflows/rigger-gate.yml` on 2026-12-13: `run list --workflow rigger-gate.yml --json
 * <fields>` prints a JSON array of objects holding those fields, newest first and no longer than
 * `--limit` (20 where it is not given), kept to the runs whose `headSha`, `event` or `headBranch`
 * equals the `--commit`, `--event` or `--branch` given, as `gh run list --help` documents those
 * filters; and `run view <id> --log` prints each of the run's `log` lines, in the
 * `<job>\t<step>\t<timestamp> <line>` form it printed for run 48989722771. A run whose `log` is
 * null is still in progress, and fails as `gh run view 49171618467 --log` failed on 2026-12-13.
 * A `run` command is read by `ghCommand`, each option by the one name `RUN_OPTIONS` gives it. An
 * option `gh` does not have for that command, by the table in `tools/coordinator/post-check.mjs`, fails as
 * `gh` fails on it.
 *
 * `run view <id>` with `--log` answers each option as `gh` 2.105.0 did for run 49964042253 on 2026-12-17,
 * whose log holds a marker block. `--log=true`, `--attempt 1`, `--exit-status` and `--verbose` printed the
 * same log. `--json <fields>` printed one line of JSON holding those fields, keys sorted, and no log;
 * `--jq .<field>` beside it printed that field's value, and `--jq` or `--template` without `--json` failed
 * with "cannot use `--jq` without specifying `--json`". `--log=false` printed the run's summary.
 * `--attempt 2` failed with "HTTP 404: Not Found". `--log-failed` beside `--log` failed with "specify only one
 * of --log or --log-failed", and alone printed nothing for a run with no failed step. `--web` beside `--log`
 * failed with "specify only one of --web or --log", and beside `--json` with "cannot use `--web` with
 * `--json`". `--verbose`, `-v`, `--exit-status`, `--log=true` and a second `--log`, each before or after
 * `--json`, left the JSON as it was. `--job <id>` printed that job's log alone, and `--help` the command's
 * help. This stand-in answers the summary, `--job`, `--template` and any other `--jq` by failing, so a
 * script asking for them reads no log here.
 */
const GH = (node) => `#!${node}
const fs = require('node:fs');
const args = process.argv.slice(2);
const file = process.env.GH_FIXTURE;
fs.appendFileSync(file + '.calls', args.join(' ') + '\\n');
const SWITCHES = ${JSON.stringify(SWITCHES)};
${ghCommand}
const command = ghCommand(args);
if (command.words[0] === 'run') {
  const known = ${JSON.stringify(RUN_OPTIONS)}[command.words[1]] || {};
  const unknown = command.options.find(([name]) => !Object.hasOwn(known, name));
  if (unknown) { process.stderr.write('unknown flag: ' + unknown[0] + '\\n'); process.exit(1); }
  command.options = command.options.map(([name, value]) => [known[name], value]);
  args.splice(0, args.length, ...command.words, ...command.options.flat());
}
const world = JSON.parse(fs.readFileSync(file, 'utf8'));
const flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const fail = (message) => { process.stderr.write(message + '\\n'); process.exit(1); };
if (flag('-R') !== world.repo) fail('GraphQL: Could not resolve to a Repository with the name ' + flag('-R') + '.');
const [noun, verb, subject] = args;
if ((world.hang || []).includes(subject) || (world.hang || []).includes(flag('--head'))) setInterval(() => {}, 1000);
else if (noun === 'pr' && verb === 'view') {
  const pr = (world.prs || {})[subject];
  if (!pr) fail('no pull requests found for branch "' + subject + '"');
  const field = flag('--json');
  process.stdout.write((field === 'state' ? pr.state : pr.head) + '\\n');
} else if (noun === 'issue' && verb === 'view') {
  process.stdout.write(((world.issues || {})[subject] ?? fail('Could not resolve to an issue')) + '\\n');
} else if (noun === 'pr' && verb === 'list') {
  if ((world.failList || []).includes(flag('--head'))) fail('HTTP 502: Bad Gateway');
  const list = Object.entries(world.prs || {}).filter(([, pr]) => pr.branch === flag('--head'))
    .map(([number, pr]) => ({ number: Number(number), state: pr.state }))
    .sort((a, b) => b.number - a.number).slice(0, Number(flag('--limit') ?? 30));
  process.stdout.write(JSON.stringify(list) + '\\n');
} else if (noun === 'run' && verb === 'list') {
  if (!['rigger-gate.yml', 'rigger-gate'].includes(flag('--workflow'))) fail('could not find any workflows named ' + flag('--workflow'));
  const filters = [['--commit', 'headSha'], ['--event', 'event'], ['--branch', 'headBranch']];
  const fields = (flag('--json') || '').split(',');
  const list = (world.runs || []).filter((run) => filters.every(([name, key]) => flag(name) === undefined || run[key] === flag(name)))
    .slice(0, Number(flag('--limit') ?? 20)).map((run) => Object.fromEntries(fields.map((field) => [field, run[field]])));
  process.stdout.write(JSON.stringify(list, null, 2) + '\\n');
} else if (noun === 'run' && verb === 'view') {
  const given = new Map(command.options);
  const on = (name) => given.has(name) && given.get(name) !== 'false';
  if (on('--help')) fail('this stand-in prints no help');
  if (on('--log') && on('--log-failed')) fail('specify only one of --log or --log-failed');
  if (on('--web') && given.has('--json')) fail('cannot use \\x60--web\\x60 with \\x60--json\\x60');
  if (on('--web') && (on('--log') || on('--log-failed'))) fail('specify only one of --web or --log');
  for (const name of ['--jq', '--template']) if (given.has(name) && !given.has('--json')) fail('cannot use \\x60' + name + '\\x60 without specifying \\x60--json\\x60');
  const run = (world.runs || []).find((each) => String(each.databaseId) === subject);
  if (!run) fail('could not find any workflow run with ID ' + subject);
  if (given.has('--attempt') && given.get('--attempt') !== '1') fail('failed to get run: HTTP 404: Not Found');
  if (given.has('--json')) {
    const fields = Object.fromEntries(given.get('--json').split(',').sort().map((field) => [field, run[field]]));
    if (given.has('--template')) fail('this stand-in runs no --template');
    if (!given.has('--jq')) process.stdout.write(JSON.stringify(fields) + '\\n');
    else if (/^\\.[A-Za-z]+$/.test(given.get('--jq'))) process.stdout.write(String(fields[given.get('--jq').slice(1)]) + '\\n');
    else fail('this stand-in reads no --jq but .<field>');
  } else if (given.has('--job')) fail('this stand-in holds no job ' + given.get('--job'));
  else if (on('--log-failed')) process.exit(0);
  else if (!on('--log')) fail('this stand-in prints no summary of run ' + subject);
  else {
    if (run.log === null) fail('run ' + subject + ' is still in progress; logs will be available when it is complete');
    for (const line of run.log) process.stdout.write('Rule and post\\tRun the gate check on each pull request\\t' + run.createdAt.replace('.000Z', '.1503844Z') + ' ' + line + '\\n');
  }
} else fail('unknown command ' + args.join(' '));
`;

function executable(path, text) {
  writeFileSync(path, text);
  chmodSync(path, 0o755);
}

/**
 * A world for one test: a `bin` directory holding stub `codex` and `gh` (and `sleep` where asked)
 * and a `node` resolving to the one running the suite, the stub's record directory, an empty `home`, and the environment that puts the stubs first on
 * `PATH`. The environment is built from nothing, so no variable of the suite's leaks into it.
 */
export function world(prefix, { stubSleep = false } = {}) {
  const base = scratch(prefix);
  const bin = join(base, 'bin');
  const stub = join(base, 'codex-stub');
  const home = join(base, 'home');
  for (const dir of [bin, stub, home]) mkdirSync(dir);
  executable(join(bin, 'codex'), CODEX);
  executable(join(bin, 'gh'), GH(process.execPath));
  symlinkSync(process.execPath, join(bin, 'node'));
  if (stubSleep) executable(join(bin, 'sleep'), SLEEP);
  const ghFixture = join(base, 'gh.json');
  writeFileSync(ghFixture, JSON.stringify({ repo: 'williacj/rigger' }));
  const env = {
    PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`,
    HOME: home,
    TMPDIR: base,
    LANG: 'C',
    CODEX_STUB_DIR: stub,
    GH_FIXTURE: ghFixture,
    GIT_CONFIG_NOSYSTEM: '1',
    // A clone from anything but a local path is refused, so no copy of a launcher reaches the network.
    GIT_ALLOW_PROTOCOL: 'file',
    GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
    GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
  };
  return { base, bin, stub, home, ghFixture, env };
}

/** Sets what the stub `gh` answers. */
export function answer(w, facts) {
  writeFileSync(w.ghFixture, JSON.stringify({ repo: 'williacj/rigger', ...facts }));
}

/** The calls the stub `gh` received, one string each. */
export function ghCalls(w) {
  const file = `${w.ghFixture}.calls`;
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
}

/** Every call the stub `codex` received, in order: its arguments, working directory, TMPDIR and stdin. */
export function codexCalls(w) {
  const calls = [];
  for (let n = 1; existsSync(join(w.stub, `call-${n}`)); n += 1) {
    const at = (name) => readFileSync(join(w.stub, `call-${n}`, name), 'utf8');
    calls.push({
      args: at('args').split('\n').slice(0, -1), cwd: at('cwd').trim(), tmpdir: at('tmpdir').trim(), stdin: at('stdin'),
      zdotdir: at('zdotdir').trim(), bashEnv: at('bash-env').trim(),
    });
  }
  return calls;
}

/**
 * A local bare repository standing in for the forge: one commit on `main`, and for each pull
 * request number given a commit on its own branch, advertised as `refs/pull/<n>/head`. Returns its
 * path and each pull request's head sha. Built through the suite's one git fixture.
 */
export function forge(w, pulls = []) {
  const seed = repositoryAt(join(w.base, `seed-${readdirSync(w.base).length}`), { README: 'seed\n' });
  gitIn(seed, 'branch', '-M', 'main');
  const bare = bareCloneInto(seed, `${seed}.git`);
  const heads = {};
  for (const pr of pulls) {
    gitIn(seed, 'checkout', '-q', '-b', `pr-${pr}`, 'main');
    writeFileSync(join(seed, `pr-${pr}`), `${pr}\n`);
    gitIn(seed, 'add', `pr-${pr}`);
    gitIn(seed, 'commit', '-q', '-m', `pull ${pr}`);
    heads[pr] = gitIn(seed, 'rev-parse', 'HEAD').trim();
    gitIn(seed, 'push', '-q', bare, `HEAD:refs/pull/${pr}/head`);
  }
  return { bare, heads };
}

/**
 * The gate workflow's text naming `pin` as `RIGGER_COMMIT`, laid out as the `env` block of
 * `.github/workflows/rigger-gate.yml` lays it out.
 */
export const gateWorkflow = (pin) => `name: rigger/gate\n\nenv:\n  # The commit of Rigger the gate runs. Changing it changes the live gate.\n  RIGGER_COMMIT: ${pin}\n  NODE_MAJOR: '24'\n`;

/**
 * Puts the gate's pin on the fixture forge's `main`: a commit holding `src/workflow/marker.mjs`
 * and `src/workflow/form-check.mjs` copied from the checkout, then a commit adding
 * `.github/workflows/rigger-gate.yml` with the text `workflow(pin)` gives. Where `headMarker` is
 * given, a third commit replaces `src/workflow/marker.mjs` at main's head with it. Returns the pin.
 */
export function pinGate(w, bare, { workflow = gateWorkflow, headMarker } = {}) {
  const seed = cloneInto(bare, join(w.base, `pin-seed-${readdirSync(w.base).length}`));
  const commit = (message) => { gitIn(seed, 'add', '-A'); gitIn(seed, 'commit', '-qm', message); };
  mkdirSync(join(seed, 'src', 'workflow'), { recursive: true });
  for (const name of ['marker.mjs', 'form-check.mjs']) copyFileSync(join(CHECKOUT, 'src', 'workflow', name), join(seed, 'src', 'workflow', name));
  commit('the pinned rigger');
  const pin = gitIn(seed, 'rev-parse', 'HEAD').trim();
  mkdirSync(join(seed, '.github', 'workflows'), { recursive: true });
  writeFileSync(join(seed, '.github', 'workflows', 'rigger-gate.yml'), workflow(pin));
  commit('the gate workflow');
  if (headMarker !== undefined) {
    writeFileSync(join(seed, 'src', 'workflow', 'marker.mjs'), headMarker);
    commit('rigger after the pin');
  }
  gitIn(seed, 'push', '-q', bare, 'HEAD:main');
  return pin;
}

/** Runs a shell script with the world's environment and `extra`, returning what spawnSync does. */
export function run(w, command, args, { env = {}, cwd = w.base, input, timeout = 60_000 } = {}) {
  const result = spawnSync(command, args, { env: { ...w.env, ...env }, cwd, input, encoding: 'utf8', timeout });
  assert.equal(result.error, undefined, `${command} could not run: ${result.error}`);
  return result;
}

/** Asserts the run left nothing in the checkout's tooling directory that git would report. */
export function assertToolingClean() {
  const status = gitIn(CHECKOUT, 'status', '--porcelain', '--', 'tools/coordinator/');
  assert.equal(status, '', `the run changed tools/coordinator/:\n${status}`);
}

/** Every path under `dir`, relative to it, sorted. */
export function tree(dir) {
  const found = [];
  const walk = (at, prefix) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      found.push(rel);
      if (entry.isDirectory()) walk(join(at, entry.name), rel);
    }
  };
  walk(dir, '');
  return found.sort();
}

/**
 * A `gh` stand-in for the post check: each call appends its arguments, its standard input, the
 * text of each file an argument names and its `GH_PROMPT_DISABLED`, as one JSON line, to
 * `$POSTED`, and exits 0. Its source is the check's own contract, that the real `gh` is started
 * with the arguments and bytes it checked. `gh --version` answers as gh 2.105.0 prints it
 * (`gh version 2.105.0 (2026-11-17)`, the installed gh, 2026-11-28), with the version in
 * `$GH_STANDIN_VERSION` where it is set, and is not recorded.
 */
const POSTED_GH = (node) => `#!${node}
const fs = require('node:fs');
if (process.argv.length === 3 && process.argv[2] === '--version') {
  console.log('gh version ' + (process.env.GH_STANDIN_VERSION || '2.105.0') + ' (2026-11-17)');
  process.exit(0);
}
let stdin = '';
try { stdin = fs.readFileSync(0, 'utf8'); } catch {}
const files = {};
for (const arg of process.argv.slice(2)) {
  const path = arg.includes('=@') ? arg.slice(arg.indexOf('=@') + 2) : arg;
  try { if (fs.statSync(path).isFile()) files[arg] = fs.readFileSync(path, 'utf8'); } catch {}
}
fs.appendFileSync(process.env.POSTED, JSON.stringify({ args: process.argv.slice(2), stdin, files, prompts: process.env.GH_PROMPT_DISABLED }) + '\\n');
`;

/**
 * A scratch world for the `gh` function: the stand-in `gh` first on `PATH`, beside node, and a
 * `HOME` the run made whose private list holds one invented entry. Reaches no forge and no list
 * outside it. `posted()` reads what the stand-in received.
 */
export function postWorld(prefix) {
  const base = scratch(prefix);
  const bin = join(base, 'bin');
  const home = join(base, 'home');
  mkdirSync(bin);
  mkdirSync(join(home, '.config', 'rigger'), { recursive: true });
  writeFileSync(join(home, '.config', 'rigger', 'private-list'), 'zanzibar quokka\n');
  executable(join(bin, 'gh'), POSTED_GH(process.execPath));
  const log = join(base, 'posted.jsonl');
  const env = {
    PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`,
    HOME: home, TMPDIR: base, LANG: 'C', POSTED: log,
  };
  const posted = () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []);
  return { base, bin, home, env, posted };
}


/** Each heading of `gh help reference`: its command, its words up to the first argument, and the line. */
export function referenceHeadings(reference) {
  const found = [];
  for (const line of reference.split('\n')) {
    const heading = /^#{2,4} gh (.*)$/.exec(line);
    if (!heading) continue;
    const words = [];
    for (const word of heading[1].split(/\s+/)) { if ('<[{-|'.includes(word[0])) break; words.push(word); }
    found.push({ command: words.join(' '), line });
  }
  return found;
}
