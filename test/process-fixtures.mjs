// ABOUTME: Fixtures for tests that start real processes: a scratch directory torn down with every
// process naming it, shell scripts that live in it, `git` stand-ins put first on PATH, children
// they leave alive or that outlive a timeout, process groups as a dead engine leaves them, reads
// of what those scripts leave behind and of a process's start time, a standard error nothing
// drains, condition waits, real dispatch descendants and their controlled process-table host.

import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync as rawSpawnSync } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, constants as files, existsSync, openSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { statSync } from 'node:fs';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { delimiter, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { temporaryDirectory } from './temporary-directory.mjs';
import { onPath } from './on-path.mjs';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createRequire } from 'node:module';
import { rmSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { mock } from 'node:test';

/** Observe the raw synchronous command result before a fixture caller interprets it. */
const spawnSync = (...input) => {
  if (process.env.RIGGER_779_TRACE !== '1') return rawSpawnSync(...input);
  const [command, args] = input;
  const started = Date.now();
  process.stderr.write(`${JSON.stringify({ at: started, event: 'sync-command.entry', command, args })}\n`);
  try {
    const result = rawSpawnSync(...input);
    process.stderr.write(`${JSON.stringify({ at: Date.now(), started, event: 'sync-command.returned', command, args, status: result.status, signal: result.signal, stdout: result.stdout ?? null, stderr: result.stderr ?? null, error: result.error ? { message: result.error.message, code: result.error.code ?? null } : null })}\n`);
    return result;
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ at: Date.now(), started, event: 'sync-command.threw', command, args, error: { message: error.message, code: error.code ?? null } })}\n`);
    throw error;
  }
};

const fixtureWarmBatches = new Map();

/** Warm every fixture written in a batch, with several first executions in flight together. */
export function beginFixtureWarmBatch(directory) {
  assert.equal(fixtureWarmBatches.has(directory), false, `fixture warming already begun for ${directory}`);
  fixtureWarmBatches.set(directory, []);
}

export function finishFixtureWarmBatch(directory) {
  const paths = fixtureWarmBatches.get(directory);
  assert.ok(paths, `fixture warming was not begun for ${directory}`);
  fixtureWarmBatches.delete(directory);
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--warm-fixtures', ...paths], {
    encoding: 'utf8',
    env: process.env,
  });
  if (process.env.RIGGER_779_TRACE === '1' && run.stderr) process.stderr.write(run.stderr);
  assert.equal(run.status, 0, `warming fixtures in ${directory} failed: ${run.error?.message ?? run.stderr}`);
}

/**
 * A scratch directory for one test, torn down with every process that names it, and then removed.
 *
 * Every fixture process a test starts carries the directory's path in its command line, so the
 * teardown finds each one by it, as `find` lists them, whether the test passed or failed, and
 * whatever the code under test did. It removes the directory last of the test's teardown, and only
 * once `sweep` has found none left; where one is, it fails naming it and leaves the directory.
 */
export function scratch(t, find = running) {
  const directory = realpathSync(temporaryDirectory('rigger-process-', { context: t, beforeRemoval: () => sweep(directory, find) }));
  return directory;
}

/**
 * The most rounds of `pkill` a teardown makes. A judgment, whose premise is a measurement: over
 * three runs of `npm test` with Node 26.5.0 on macOS 27.0 on 2026-09-28, the 795 teardowns took
 * at most 2 rounds each. A process `find` still lists after this many is one `pkill` cannot kill.
 */
const SWEEPS = 10;
export { SWEEPS };

/**
 * Kills every process whose command line holds `text`, as `find` lists them, round after round
 * until none is left, because a fixture that forks can start one while `pkill` is at work. After
 * `SWEEPS` rounds it stops, and throws naming every process still left.
 */
export function sweep(text, find = running) {
  if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'sweep.start', text })}\n`);
  for (let round = 0; round < SWEEPS; round += 1) {
    if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'sweep.round', text, round })}\n`);
    if (find(text).length === 0) return;
    spawnSync('/usr/bin/pkill', [...(process.platform === 'linux' ? ['-A'] : []), '-KILL', '-f', literally(text)]);
  }
  const left = find(text);
  if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'sweep.final-read', text, left })}\n`);
  if (left.length > 0) throw new Error(`${SWEEPS} rounds of pkill -KILL left these processes naming ${text} alive: ${left.join(', ')}`);
}

/**
 * Both ends of a FIFO in `directory`, for a standard error whose reader stays open and drains only
 * when the test reads `reader`, which is non-blocking. A child is handed `writer`. Both ends close
 * at the test's teardown, whether it passed or failed.
 */
export function undrained(t, directory) {
  const path = join(directory, 'undrained');
  execFileSync('/usr/bin/mkfifo', [path]);
  // The read end is opened first, and without blocking, so the write end's open finds a reader.
  const reader = openSync(path, files.O_RDONLY | files.O_NONBLOCK);
  const writer = openSync(path, files.O_WRONLY);
  t.after(() => {
    closeSync(writer);
    closeSync(reader);
  });
  return { reader, writer };
}

/** `text` as a pattern `pgrep` and `pkill` match only as written. */
const literally = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export { literally };

/**
 * A raw PS observation of absence or one zombie row, never an observation failure.
 * The same-form host witness qualifies no-match against a reaped child. STAT suffixes follow
 * Linux ps(1) and Apple's adv_cmds/ps/print.c; native host evidence remains platform-specific.
 */
export const reaped = (result) => result?.signal === null && result.error == null
  && typeof result.stdout === 'string' && result.stderr === ''
  && ((result.status === 1 && result.stdout === '')
    || (result.status === 0 && /^[ \t]*Z(?:[<N]?L?s?l?\+?|[<N]?X?V?L?s?\+?)[ \t]*\n?$/.test(result.stdout)));

/** The pid of every matching fixture process, excluding the observer and its ancestors. */
export const running = (text) => processIds(spawnSync('/usr/bin/pgrep', [...(process.platform === 'linux' ? ['-A'] : []), '-f', literally(text)], { encoding: 'utf8' }));

/** PID rows from a qualified pgrep match, or an empty list only for its documented no-match. */
export function processIds(result) {
  if (result?.signal === null && result.error == null && result.stderr === '' && typeof result.stdout === 'string') {
    if (result.status === 1 && result.stdout === '') return [];
    if (result.status === 0 && /^[1-9]\d*(?:\n[1-9]\d*)*\n?$/.test(result.stdout)) {
      const pids = result.stdout.split('\n').filter(Boolean);
      if (pids.every((pid) => Number.isSafeInteger(Number(pid)))) return pids;
    }
  }
  throw new Error('unqualified pgrep observation: ' + JSON.stringify({
    status: result?.status, signal: result?.signal, error: result?.error?.message,
    stdout: result?.stdout, stderr: result?.stderr,
  }));
}

/**
 * The shell line a stand-in runs first, after its `#!` line, so that run with
 * `RIGGER_FIXTURE_WARMING` set it exits 0 before its body, and `warmed` leaves no trace of it.
 */
export const EXIT_IF_WARMING = '[ -n "$RIGGER_FIXTURE_WARMING" ] && exit 0';

/** One shell word, including paths with spaces or apostrophes. */
export const shellQuote = (value) => `'${value.replaceAll("'", "'\\''")}'`;

/** Record shell readiness results without changing the generated command's normal path. */
function tracedReadiness(body, name) {
  const observed = body.replaceAll('/bin/ps -o ucomm= -p $!', 'rigger779_capture_ps -o ucomm= -p $!');
  return [
    'if [ -f "$here/.rigger779-trace" ]; then',
    `  rigger779_script=${name}`,
    '  rigger779_label=$1; rigger779_round=0',
    '  rigger779_capture_ps() { /bin/ps "$@" | /usr/bin/tee -a "$here/ps.stdout"; rigger779_actual=${PIPESTATUS[0]}; return "$rigger779_actual"; }',
    '  rigger779_previous=',
    '  rigger779_debug() {',
    '    rigger779_status=$1; rigger779_pipeline=$2; rigger779_next=$3',
    '    if [ -n "$rigger779_previous" ]; then printf "return\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\n" "$SECONDS" "$rigger779_script" "$rigger779_previous" "$rigger779_status" "$rigger779_pipeline" "$rigger779_next" >> "$here/fixture.commands"; fi',
    '    printf "entry\\t%s\\t%s\\t%s\\n" "$SECONDS" "$rigger779_script" "$rigger779_next" >> "$here/fixture.commands"',
    '    case "$rigger779_previous" in */bin/mv*) printf "{\\"command\\":\\"/bin/mv\\",\\"status\\":%s,\\"label\\":\\"%s\\"}\\n" "$rigger779_status" "$rigger779_label" >> "$here/fixture.trace" ;; esac',
    '    case "$rigger779_pipeline" in *" "*)',
    '      set -- $rigger779_pipeline',
    '      printf "{\\"command\\":\\"/bin/ps\\",\\"status\\":%s,\\"label\\":\\"%s\\",\\"round\\":%s}\\n" "$1" "$rigger779_label" "$rigger779_round" >> "$here/fixture.trace"',
    '      printf "{\\"command\\":\\"/usr/bin/grep\\",\\"status\\":%s,\\"label\\":\\"%s\\",\\"round\\":%s}\\n" "$2" "$rigger779_label" "$rigger779_round" >> "$here/fixture.trace"',
    '      rigger779_round=$((rigger779_round + 1))',
    '    ;; esac',
    '    rigger779_previous=$rigger779_next',
    '  }',
    "  trap 'rigger779_debug \"$?\" \"${PIPESTATUS[*]}\" \"$BASH_COMMAND\"' DEBUG",
    'fi',
    observed,
  ].join('\n');
}

/** Retain each returned command in the selected confirmation scripts. */
function tracedCommands(body, name) {
  const observed = body.replaceAll('/bin/cat ', 'rigger779_cat ');
  return [
    `rigger779_script=${name}`,
    'rigger779_previous=',
    'rigger779_cat() { /bin/cat "$@" | /usr/bin/tee -a "$here/cat.stdout"; rigger779_status=${PIPESTATUS[0]}; printf "return\\t%s\\t%s\\t/bin/cat\\t%s\\n" "$SECONDS" "$rigger779_script" "$rigger779_status" >> "$here/fixture.commands"; return "$rigger779_status"; }',
    'rigger779_debug() {',
    '  rigger779_status=$1; rigger779_pipeline=$2; rigger779_next=$3',
    '  if [ -n "$rigger779_previous" ]; then printf "return\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\n" "$SECONDS" "$rigger779_script" "$rigger779_previous" "$rigger779_status" "$rigger779_pipeline" "$rigger779_next" >> "$here/fixture.commands"; fi',
    '  printf "entry\\t%s\\t%s\\t%s\\n" "$SECONDS" "$rigger779_script" "$rigger779_next" >> "$here/fixture.commands"',
    '  rigger779_previous=$rigger779_next',
    '}',
    "trap 'rigger779_debug \"$?\" \"${PIPESTATUS[*]}\" \"$BASH_COMMAND\"' DEBUG",
    observed,
  ].join('\n');
}

/**
 * A Bash script named `name` in `directory`, executable, whose body reads that directory as
 * `$here`. Its path, and so the directory, is in the command line of the shell running it. Run
 * with `RIGGER_FIXTURE_WARMING` set, it exits 0 before its body (`warmed`).
 * It is run so once before this returns, so the system's hold on its first exec is paid here,
 * outside any bound of the test that runs it.
 */
export function fixture(directory, name, body) {
  const path = join(directory, name);
  if (process.env.RIGGER_779_TRACE === '1' && existsSync(join(directory, '.rigger779-trace')) && (name === 'command' || name === 'joining')) body = tracedReadiness(body, name);
  if (process.env.RIGGER_779_TRACE === '1' && existsSync(join(directory, '.rigger779-trace')) && ['ps-join', 'ps-logged-join', 'ps-never'].includes(name)) body = tracedCommands(body, name);
  if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'fixture.write.start', path })}\n`);
  writeFileSync(path, `#!${process.platform === 'linux' ? '/bin/bash' : '/bin/sh'}\nhere=\${0%/*}\n${EXIT_IF_WARMING}\n${body}\n`, { mode: 0o755 });
  if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'fixture.write.returned', path })}\n`);
  const batch = fixtureWarmBatches.get(directory);
  if (batch) {
    batch.push(path);
    return path;
  }
  warmed(path);
  return path;
}

/**
 * The fixture at `path`, run once to its exit before its body, so the next run of it starts at
 * once. The system holds the first exec of a file just written until it has assessed it: measured
 * with Node 26.5.0 on macOS 27.0 (26A428) on 2026-09-29, the first exec of a fresh three-line
 * script reached its first line a median 42 ms after the spawn, and a second exec of the same file
 * 3 ms after. Beside whole suites, at a load average of about 33, 1 of 150 first execs took 1,058 ms,
 * while 150 second execs took at most 20 ms. So a fixture that must be ready within `OUTLIVED` of
 * its spawn is warmed first, and the assessment is paid outside that window.
 * The run is given `args`, for a stand-in that tells the warming run apart by its arguments, and
 * `env` beside the warming mark, for a test that owes every process it starts an environment.
 */
export function warmed(path, args = [], env = {}) {
  if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'fixture.warm.start', path })}\n`);
  const run = spawnSync(path, args, { env: { ...env, RIGGER_FIXTURE_WARMING: '1' }, encoding: 'utf8' });
  if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'fixture.warm.returned', path, status: run.status })}\n`);
  assert.equal(run.status, 0, `warming ${path} failed: ${run.error?.message ?? run.stderr}`);
  return path;
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === '--warm-fixtures') {
  const pending = process.argv.slice(3);
  const warm = async (path) => {
    if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'fixture.warm.start', path })}\n`);
    const run = spawn(path, [], { env: { RIGGER_FIXTURE_WARMING: '1' }, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    run.stderr.setEncoding('utf8');
    run.stderr.on('data', (chunk) => { stderr += chunk; });
    const status = await new Promise((resolve, reject) => {
      run.once('error', reject);
      run.once('close', resolve);
    });
    if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event: 'fixture.warm.returned', path, status })}\n`);
    if (status !== 0) throw new Error(`warming ${path} failed: ${stderr}`);
  };
  await Promise.all(Array.from({ length: Math.min(8, pending.length) }, async () => {
    while (pending.length > 0) await warm(pending.shift());
  }));
}

/** What a fixture wrote to `name` in `directory`, trimmed. */
export const read = (directory, name) => readFileSync(join(directory, name), 'utf8').trim();

/**
 * The start time `ps` reads for `pid`, in whole seconds since the epoch. `ps` is given UTC, and
 * the text it prints is parsed by `Date.parse` as a date in UTC, so no local zone enters it.
 */
export function startOf(pid) {
  const printed = execFileSync('/bin/ps', ['-p', String(pid), '-o', 'lstart='], { env: { LC_ALL: 'C.UTF-8', TZ: 'UTC0' }, encoding: 'utf8' });
  const seconds = Date.parse(`${printed.trim()} UTC`) / 1000;
  if (!Number.isInteger(seconds)) throw new Error(`ps printed a start time this cannot read: ${JSON.stringify(printed)}`);
  return seconds;
}

/**
 * One turn of the event loop, for a wait inside the test `t`. It throws once `t` has ended, passed,
 * failed or timed out, so a wait whose condition never holds ends with its test rather than
 * holding the test file's process open.
 */
export async function turn({ signal }) {
  if (signal.aborted) throw new Error('the test ended before the condition this wait was on held', { cause: signal.reason });
  await new Promise((resolve) => setImmediate(resolve));
}

/**
 * Settles once `condition` holds, checked once per turn of the event loop, and rejects once the
 * test `t` has ended without it. `t` is read before `condition` is, so a call that names no test
 * fails even where the condition already holds.
 */
export async function until(condition, { signal }) {
  while (!condition()) await turn({ signal });
}

/**
 * The host's timers, as the bounded waits here arm them: `schedule(call, delay)` answers a handle
 * `cancel` takes. A test supplies its own to decide when a bound fires.
 */
const HOST_CLOCK = { schedule: setTimeout, cancel: clearTimeout };

/**
 * Settles once the fixture `name` has written its readiness marker `marker` in `directory`, looked
 * at as `until` looks. A marker still absent `within` ms after the wait began fails it, naming the
 * fixture and the marker's path. `clock` arms that bound.
 */
export async function readiness(t, directory, name, { marker = 'ready', within = READY_BOUND, clock = HOST_CLOCK } = {}) {
  const path = join(directory, marker);
  await boundedWait(() => existsSync(path), t, within, clock,
    `fixture ${name} did not write its readiness marker ${path} within ${within} ms`);
}

/** Look for a truthy answer until the supplied clock says the bound has elapsed. */
async function boundedWait(read, t, within, clock, missing) {
  let expired = false;
  let answer;
  const timer = clock.schedule(() => { expired = true; }, within);
  try {
    await until(() => expired || (answer = read()), t);
    if (!answer) throw new Error(missing);
    return answer;
  } finally {
    clock.cancel(timer);
  }
}

/**
 * The most ms a readiness wait looks for its marker. A judgment, matching `gone`'s default: a
 * fixture not ready in this long is one the test must report rather than wait on.
 */
export const READY_BOUND = 10_000;

/** The pid of every child a fixture in `directory` left through `leave` as `child-<pid>`. */
export const childrenIn = (directory) => readdirSync(directory).filter((name) => /^child-\d+\.pid$/.test(name)).map((name) => Number(read(directory, name)));

/**
 * The pid of the child among those `childrenIn` reads whose pid file has the earliest birth time,
 * which is the first a fixture in `directory` left, or nothing where none did. Not the first by
 * name: pid files sort by the stand-in's pid, and neither their names nor a numeric sort survive
 * the pid counter wrapping below a pid already listed.
 */
export function firstChildIn(directory) {
  const born = (name) => statSync(join(directory, name)).birthtimeMs;
  const [first] = readdirSync(directory).filter((name) => /^child-\d+\.pid$/.test(name)).sort((one, other) => born(one) - born(other));
  return first === undefined ? undefined : Number(read(directory, first));
}

/**
 * The backstop: how long a shared harness wait whose caller sets no bound of its own looks before
 * it gives up, 406,000 ms, the deterministic tier's per-test bound (`suite_test_bound` in
 * `test/suite.sh`). PV-K26 item 3 keeps it in either tier: no test may fail because a host is slow,
 * and a wait that would never end still reaches a verdict.
 */
export const BACKSTOP = 406_000;

/** The real clock, taken as this module loads, so no test that replaces `performance.now` reaches it. */
export const realNow = performance.now.bind(performance);

/**
 * Turns the event loop until `condition` holds, and rejects naming it once `BACKSTOP` ms have
 * passed on the real clock without it, whatever clock the running test has put in `performance`.
 */
export async function untilBackstop(condition) {
  const began = realNow();
  while (!condition()) {
    if (realNow() - began >= BACKSTOP) throw new Error(`the condition ${condition} did not hold within ${BACKSTOP} ms`);
    await new Promise((resolve) => setImmediate(resolve));
  }
}

/** Whether `pid` has gone within `within` ms, looked at once per turn of the event loop. */
export async function gone(pid, within = BACKSTOP, {
  now = Date.now, signal = process.kill, turn = () => new Promise(resolve => setImmediate(resolve)),
} = {}) {
  // With no `within` it looks until `pid` has gone or the backstop has passed (PV-U31, PV-K26).
  const deadline = now() + within;
  while (signalReaches(pid, signal) && now() < deadline) await turn();
  return !signalReaches(pid, signal);
}

/** Whether a process `pid` names is alive: signal 0 reaches it. */
export function alive(pid) {
  return signalReaches(pid, process.kill);
}

function signalReaches(pid, signal) {
  try {
    signal(pid, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

/** `length` bytes that step through every byte value, so they hold bytes no UTF-8 text allows. */
export const bytes = (length, step) => Buffer.from(Array.from({ length }, (_, i) => (i * step) % 256));

/**
 * The lines of a fixture that start `program` in the background, holding the command's standard
 * output and standard error, and write its pid to `$here/<name>.pid`. `program` runs until it is
 * killed, and names the scratch directory in its command line.
 *
 * The lines then wait until the background process runs the executable `image`, as `ps` reads
 * it, or has ended. Until then it can still be the shell that forked it, and a census taken then
 * names the shell.
 */
export const leave = (program, name, image = 'tail') => [
  `${program} &`,
  `echo $! > "$here/${name}.pid"`,
  `while kill -0 $! 2>/dev/null && ! /bin/ps -o ucomm= -p $! | /usr/bin/grep -qx '${image} *'; do :; done`,
].join('\n');

/**
 * The lines of a fixture that start a `tail` working in `$here/<where>`, which they make, outside
 * the command's process group, so that it runs until killed and holds the command's output open,
 * and write its pid to `$here/<name>.pid` once it runs `tail`. It follows `$here/hold`, so it names
 * the scratch directory in its command line. On macOS no `setsid` binary exists, and perl's
 * `setpgrp(0, 0)` leaves the group.
 */
export const leaveWorking = (where, name) => [
  `/bin/mkdir -p "$here/${where}"`,
  `(cd "$here/${where}" && exec /usr/bin/perl -e 'setpgrp(0, 0) or die "leave: $!"; open(my $f, ">", "$ARGV[0]/${name}.tmp") or die; print $f $$; close $f; rename "$ARGV[0]/${name}.tmp", "$ARGV[0]/${name}.pid" or die; exec "/usr/bin/tail", "-f", "$ARGV[0]/hold"' "$here") &`,
  `while [ ! -f "$here/${name}.pid" ]; do :; done`,
  `while ! /bin/ps -o ucomm= -p "$(/bin/cat "$here/${name}.pid")" | /usr/bin/grep -qx 'tail *'; do :; done`,
].join('\n');

/** The state `ps` reads for `pid`: its first character is `T` for a stopped process. */
export const processState = (pid) => spawnSync('/bin/ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim();

/** Wait for a state of `pid` matching `matches`, or fail at the supplied bound. */
export async function waitForProcessState(t, pid, matches, { read = processState, within = READY_BOUND, clock = HOST_CLOCK } = {}) {
  return boundedWait(() => {
    const state = read(pid);
    return matches(state) && state;
  }, t, within, clock, `process ${pid} did not reach its requested state within ${within} ms`);
}

/** Asserts that `pid` is alive and running: the census neither killed it nor left it stopped. */
export function assertUntouched(pid, what) {
  assert.equal(alive(pid), true, `${what} is not alive`);
  assert.ok(!processState(pid).startsWith('T'), `${what} is stopped`);
}

/**
 * Starts a `tail`, outside every process group Rigger created, working in `cwd`, as a test's own
 * child, so it runs until killed. It follows `hold` in `directory`, which names the scratch
 * directory in its command line, so the test's teardown ends it. Settles once it runs, on its pid.
 */
export async function tailIn(t, directory, cwd) {
  mkdirSync(cwd, { recursive: true });
  const child = spawn('/usr/bin/tail', ['-f', join(directory, 'hold')], { cwd, detached: true, stdio: 'ignore' });
  t.after(() => child.kill('SIGKILL'));
  await until(() => processState(child.pid) !== '' && spawnSync('/bin/ps', ['-o', 'ucomm=', '-p', String(child.pid)], { encoding: 'utf8' }).stdout.startsWith('tail'), t);
  return child.pid;
}

/** A survivor that runs until killed: `tail` following a file nothing writes to. */
export const TAIL = '/usr/bin/tail -f "$here/hold"';

/**
 * A read that exits while a descendant keeps its output open. Its teardown ends every holder on
 * every path. `started` waits for the stand-in to have printed, without releasing the holder.
 */
export function heldOutput(t, directory, output, ending = 'exit 0') {
  const holders = () => existsSync(join(directory, 'read-holders.pids')) ? read(directory, 'read-holders.pids').split('\n').map(Number) : [];
  const release = () => {
    const live = new Set(running(join(directory, 'hold')));
    for (const holder of holders()) if (live.has(String(holder))) process.kill(holder, 'SIGKILL');
  };
  t.after(release);
  return {
    body: [`${TAIL} &`, 'echo $! >> "$here/read-holders.pids"', output, ': > "$here/printed"', ending].join('\n'),
    async started() {
      await until(() => existsSync(join(directory, 'printed')), t);
    },
  };
}

/** A scratch directory holding the file `TAIL` follows. */
export function holding(t) {
  return holdFile(scratch(t));
}

/** Create the same marker for a fixture whose directory is owned by its caller. */
export function holdFile(directory) {
  writeFileSync(join(directory, 'hold'), '');
  return directory;
}

/**
 * The timeout each test of a command outliving it passes. A judgment: it is the time the fixture
 * has to be ready before the timeout ends it, and `ready` fails the test where it was not. Its
 * premise is a measurement: over 40 calls of this adapter each, with Node 26.5.0 on macOS 27.0 on
 * 2026-09-27 and nothing else running, the fixture writing 300,001 bytes was ready 6.7 to 10.5 ms
 * after the call, and the one whose child writes to both streams 10.8 to 13.8 ms after it. The
 * second fixture took 51 to 1,481 ms while it exec'd its child's freshly written script, so it
 * runs that script under `/bin/sh` by name.
 */
export const OUTLIVED = 1_000;

/**
 * A command that runs `body`, which starts at least one child, then writes its pid to
 * `$here/command.pid`, marks `$here/ready`, and waits on its children, which run until killed. It
 * is run by `/bin/bash` by name, so the process the adapter starts is `bash` from its first line.
 */
export function outliving(directory, body) {
  const script = fixture(directory, 'command', [body, 'echo $$ > "$here/command.pid"', ': > "$here/ready"', 'wait'].join('\n'));
  return { command: '/bin/bash', args: [script], timeout: OUTLIVED };
}

/**
 * An `L0` emitter for a call whose command leaves nothing behind, as the fake `gh` leaves nothing.
 * It accepts call.end and refuses every other event, so a kill rejects as an unrecorded kill, naming
 * the process, and the test fails on it rather than passing over it.
 */
export const UNKILLED = {
  emit(event, fields) {
    if (event === 'call.end') return;
    throw new Error(`this test's command leaves no process behind, and L0 recorded ${event} ${JSON.stringify(fields)}`);
  },
};

/** Fails the test where the timeout ended an `outliving` command before it was ready. */
export const ready = (directory) => assert.ok(existsSync(join(directory, 'ready')), `the timeout of ${OUTLIVED} ms ended the command before it was ready`);

/** The git this host runs, by its absolute path, which a stand-in hands every call on to. */
export const GIT = onPath('git', process.env.PATH ?? '');
if (GIT === null) throw new Error('git is not executable on PATH');

/**
 * A `git` stand-in in `directory` that answers as the real git does, then leaves a child alive,
 * whose pid it writes to `child-<the stand-in's pid>.pid`, and exits with git's status.
 */
export const gitLeavingChild = (directory) => fixture(directory, 'git', [`'${GIT}' "$@"`, 'status=$?', leave(TAIL, 'child-$$'), 'exit $status'].join('\n'));

/** Runs `body` with `directory` first on this process's PATH, and puts PATH back after. */
export async function withFirstOnPath(directory, body) {
  const held = process.env.PATH;
  process.env.PATH = `${directory}:${held}`;
  try {
    return await body();
  } finally {
    process.env.PATH = held;
  }
}

/**
 * A `git` stand-in in `directory` that never answers: it leaves a child alive, writes its own pid
 * to `git.pid`, marks `ready`, and waits on the child, which runs until killed. It is `warmed`,
 * because it must be ready within `OUTLIVED` of its spawn.
 */
export const gitHanging = (directory) => fixture(directory, 'git', [leave(TAIL, 'child-$$'), 'echo $$ > "$here/git.pid"', '/usr/bin/mkfifo "$here/git-hold"', ': > "$here/ready"', 'wait', 'read answer < "$here/git-hold"'].join('\n'));

/**
 * A `git` stand-in in `directory` that records each call it is sent in `git-calls` and hands it on
 * to the real git, so a test reads whether the code under it asked git anything at all.
 */
export const gitRecording = (directory) => fixture(directory, 'git', ['printf \'%s\\n\' "$*" >> "$here/git-calls"', `exec '${GIT}' "$@"`].join('\n'));

/** Lets the first `times` adds of `branch` exit without an answer, then delegates to real git. */
export function gitUnansweredAdd(directory, branch, times) {
  return fixture(directory, 'git', [
    `if [ "$1" = worktree ] && [ "$2" = add ] && [ "$6" = '${branch}' ]; then`,
    '  count=$(/bin/cat "$here/unanswered-adds" 2>/dev/null || echo 0)',
    `  if [ "$count" -lt ${times} ]; then`,
    '    echo $((count + 1)) > "$here/unanswered-adds"',
    '    echo "fixture: git worktree add gave no answer" >&2',
    '    exit 1',
    '  fi',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
}

/**
 * A `git` stand-in in `directory` that fails each `git worktree add --detach` of a path whose last
 * segment is `tree`, in whatever order it names them, having changed nothing, and hands every other
 * call to the real git. Its answer is git's own where it may not write in the directory the worktree
 * goes in: `git worktree add --quiet --detach <path> HEAD` under a parent of mode 555, captured with
 * git 2.54.0 on macOS 27.2 on 2026-12-16 under `LC_ALL=C`, exited 128, left nothing at the path and
 * wrote this line, naming the path it was given.
 */
export function gitFailingDetachedAdd(directory, tree) {
  return fixture(directory, 'git', [
    'detached= path=',
    'for each in "$@"; do',
    `  case "$each" in --detach | -d) detached=1 ;; */'${tree}') path=$each ;; esac`,
    'done',
    'case " $* " in *" worktree add "*)',
    '  if [ -n "$detached" ] && [ -n "$path" ]; then',
    '    echo "fatal: could not create leading directories of \'$path/.git\': Permission denied" >&2',
    '    exit 128',
    '  fi ;;',
    'esac',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
}

/** Lets the first `times` replace-rule git checks of `branch` fail, then delegates to real git. */
export function gitUnansweredWorktreeCheck(directory, branch, times) {
  writeFileSync(join(directory, 'unanswered-branch'), branch);
  return fixture(directory, 'git', [
    'if [ "$1" = -C ] && [ "$3" = rev-parse ] && [ "${2##*/}" = "$(/bin/cat "$here/unanswered-branch")" ]; then',
    '  count=$(/bin/cat "$here/unanswered-checks" 2>/dev/null || echo 0)',
    `  if [ "$count" -lt ${times} ]; then`,
    '    echo $((count + 1)) > "$here/unanswered-checks"',
    '    echo "fixture: git worktree check gave no answer" >&2',
    '    exit 1',
    '  fi',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
}

/** Every call the recording stand-in in `directory` was sent, one line each. */
export const gitCalls = (directory) => (existsSync(join(directory, 'git-calls')) ? read(directory, 'git-calls').split('\n') : []);

/** Performs a fixed amount of finite filesystem work and reports where a shared deadline falls. */
export function finiteDirectoryReads(directory, reads, deadline, report, phase) {
  assert.ok(Number.isSafeInteger(reads) && reads >= 0 && reads <= 2_000_000, 'finite directory read count is out of range');
  report(`${phase}.entry`, { path: directory, reads });
  let crossed = false;
  for (let index = 0; index < reads; index += 1) {
    readdirSync(directory);
    if (!crossed && index % 1000 === 0 && performance.now() >= deadline) {
      crossed = true;
      report(`${phase}.exhausted`, { path: directory, readIndex: index, reads });
    }
  }
  report(`${phase}.return`, { path: directory, reads, crossed });
  return crossed;
}

/**
 * Starts, outside Rigger, a process group named `name` in `directory`, as a dead engine leaves
 * one: its leader is no child of this process, so the system reaps it once it dies, as it does a
 * group whose engine was killed. The leader is a shell, which starts a `tail` that runs until
 * killed. Settles once the `tail` runs, on the group's id, which is its leader's pid, the
 * leader's start time, and the member's pid, or rejects once the test `t` ends first.
 */
export async function startGroup(t, directory, name, { observe, noMatchPolls = 0, pollFailures = 0, psCommand = '/bin/ps', markerGate, startGate, launchGate, work = {}, deadline = Infinity } = {}) {
  const report = (phase, fields = {}) => observe?.(phase, fields);
  const workAt = (phase) => {
    if (work[phase] === undefined) return;
    if (finiteDirectoryReads(directory, work[phase], deadline, report, `${phase}.work`)) {
      assert.fail(`FM-${phase}-C0(8) S8-F-bound: finite fixture work consumed the shared 20,000 ms deadline`);
    }
  };
  const quotedPs = shellQuote(psCommand);
  const quotedGate = markerGate === undefined ? null : shellQuote(markerGate);
  const now = '/usr/bin/perl -MTime::HiRes=time -e "print time"';
  if (!existsSync(join(directory, 'hold'))) writeFileSync(join(directory, 'hold'), '');
  const memberLine = noMatchPolls === 0
    ? '/usr/bin/tail -f "$here/hold" &'
    : `(count=0; while [ "$count" -lt ${noMatchPolls} ]; do /bin/ps -p $$ -o pid= >/dev/null; count=$((count + 1)); done; exec /usr/bin/tail -f "$here/hold") &`;
  const poll = observe === undefined
    ? ['while ! /bin/ps -o ucomm= -p $! | /usr/bin/grep -q "^tail"; do :; done']
    : [
      ...(pollFailures === 0 ? [] : [
        `count=0; while [ "$count" -lt ${pollFailures} ]; do`,
        `  started=$(${now})`,
        '  printf "entry|%s|%s\\n" "$count" "$started" >> "$0.ps-polls"',
        '  answer=$(/bin/ps -o ucomm= -p 99999999 2>&1)',
        '  status=$?',
        `  returned=$(${now})`,
        '  printf "return|%s|%s|%s|%s\\n" "$count" "$returned" "$status" "$answer" >> "$0.ps-polls"',
        '  count=$((count + 1))',
        'done',
      ]),
      `pollIndex=${pollFailures}`,
      'while :; do',
      `  started=$(${now})`,
      '  printf "entry|%s|%s\\n" "$pollIndex" "$started" >> "$0.ps-polls"',
      `  answer=$(${quotedPs} -o ucomm= -p $! 2>&1)`,
      '  status=$?',
      `  returned=$(${now})`,
      '  printf "return|%s|%s|%s|%s\\n" "$pollIndex" "$returned" "$status" "$answer" >> "$0.ps-polls"',
      '  pollIndex=$((pollIndex + 1))',
      '  case "$answer" in tail*) [ "$status" -eq 0 ] && break ;; esac',
      'done',
    ];
  report('warm.entry');
  workAt('warm');
  const script = fixture(directory, name, [
    memberLine,
    ...poll,
    ...(quotedGate === null ? [] : ['echo waiting > "$0.marker-gate"', `IFS= read -r answer < ${quotedGate}`]),
    'echo $$ $! > "$0.tmp" && /bin/mv "$0.tmp" "$0.pids"',
    'wait',
  ].join('\n'));
  report('warm.return', { script });
  // Perl forks, and the fork makes a group of its own and runs the script as its leader, while
  // the process this spawned exits.
  report('launcher.entry');
  workAt('launcher');
  if (launchGate !== undefined) {
    writeFileSync(`${script}.launch-gate`, 'waiting');
    report('launcher.gate.entry', { path: launchGate });
    await until(() => existsSync(launchGate), t);
    report('launcher.gate.return', { path: launchGate });
  }
  const launcher = spawn('/usr/bin/perl', ['-e', 'exit if fork; setpgrp(0, 0); exec @ARGV or die', script], { stdio: 'ignore' });
  await once(launcher, 'exit');
  report('launcher.exit', { status: launcher.exitCode, signal: launcher.signalCode });
  const polls = `${script}.ps-polls`;
  let seen = 0;
  let answered = 0;
  let tailAnswered = false;
  const startedByPoll = new Map();
  let gateSeen = false;
  report('marker.entry');
  const drain = () => {
    if (observe !== undefined && existsSync(polls)) {
      const lines = readFileSync(polls, 'utf8').split('\n');
      for (const line of lines.slice(seen, -1)) {
        const [kind, indexText, timestamp, statusText, ...answerParts] = line.split('|');
        const index = Number(indexText);
        if (kind === 'entry') {
          const startedEpochMs = Number(timestamp) * 1000;
          startedByPoll.set(index, startedEpochMs);
          report('ps.entry', { index, startedEpochMs });
        } else if (kind === 'return') {
          const answer = answerParts.join('|');
          const status = Number(statusText);
          const returnedEpochMs = Number(timestamp) * 1000;
          const startedEpochMs = startedByPoll.get(index);
          report('ps.poll', { index, status, answer, startedEpochMs, returnedEpochMs, durationMs: returnedEpochMs - startedEpochMs, outcome: status !== 0 ? 'failure' : answer.trim() === 'tail' ? 'tail' : 'no-match' });
          if (status === 0 && answer.trim() === 'tail') tailAnswered = true;
          answered += 1;
        }
        seen += 1;
      }
    }
  };
  try {
    if (work.marker !== undefined) {
      await until(() => { drain(); return tailAnswered; }, t);
      workAt('marker');
    }
    await until(() => {
      drain();
      if (!gateSeen && existsSync(`${script}.marker-gate`)) {
        gateSeen = true;
        report('marker.gate.entry', { path: markerGate });
      }
      return existsSync(`${script}.pids`);
    }, t);
  } finally {
    drain();
  }
  report('marker.return', { polls: answered });
  const [leader, member] = readFileSync(`${script}.pids`, 'utf8').trim().split(' ').map(Number);
  report('marker.read', { leader, member });
  report('startOf.entry', { leader });
  workAt('startOf');
  if (startGate !== undefined) {
    writeFileSync(`${script}.start-gate`, 'waiting');
    report('startOf.gate.entry', { path: startGate });
    await until(() => existsSync(startGate), t);
    report('startOf.gate.return', { path: startGate });
  }
  const started = startOf(leader);
  report('startOf.return', { started });
  return { group: leader, leader, started, member };
}

/**
 * Ends `started`'s leader alone, and settles once it is gone, leaving its member in the group, or
 * rejects once the test `t` ends first.
 */
export async function withoutLeader(t, started) {
  process.kill(started.leader, 'SIGKILL');
  await until(() => !alive(started.leader), t);
  return started;
}

/**
 * Register immediately after spawn, retaining the normal close/error result and lifecycle facts.
 * Successful teardown observes exit, the final synchronous owner cleanup, and actual close.
 * A failed spawn supplies error then close without an exit; concrete failures remain failures.
 * Teardown that has not seen close within `within` ms of its start fails, naming the fixture
 * `name` and its pid, and invents no close. `clock` arms that bound: `schedule(call, delay)`
 * answers a handle `cancel` takes, natively the host's timers.
 */
export function ownedChild(t, child, finalOwner, { name = child.spawnargs?.join(' ') ?? 'owned child', within = CLOSE_BOUND, clock = HOST_CLOCK } = {}) {
  const result = once(child, 'close');
  result.catch(() => {});
  let failure;
  // The bound rejects whichever wait is still pending, so it adds no turn to a teardown that closes.
  const expiring = [];
  const stopped = new Promise((resolve, reject) => {
    expiring.push(reject);
    child.once('exit', resolve);
    child.once('error', (error) => { failure = error; resolve(); });
  });
  const closed = new Promise((resolve, reject) => {
    expiring.push(reject);
    child.once('close', resolve);
  });
  stopped.catch(() => {});
  closed.catch(() => {});
  t.after(async () => {
    const timer = clock.schedule(() => {
      const expired = new Error(`owned fixture ${name} (pid ${child.pid}) did not report close within ${within} ms of its teardown`);
      for (const reject of expiring) reject(expired);
    }, within);
    try {
      if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      await stopped;
      if (failure && child.pid !== undefined) throw failure;
      finalOwner();
      await closed;
      if (failure) throw failure;
    } finally {
      clock.cancel(timer);
    }
  });
  return result;
}

/**
 * The most ms an owned teardown waits for close. A judgment, matching `gone`'s default: a killed
 * child that has not closed in this long is one the teardown must report rather than wait on.
 */
export const CLOSE_BOUND = 10_000;

/**
 * Starts `command` with `args` as a child the test `t` owns (`ownedChild`), in the environment
 * `offlineEnvironment` builds from `env`, `gh` and `t`; every other option goes to `spawn`.
 * Answers the child and its close result. `name` names it in a teardown failure, and `finalOwner`
 * runs between its exit and its close, as `ownedChild` takes them.
 */
export function startChild(t, command, args, { gh, env = process.env, name, finalOwner = () => {}, ...options } = {}) {
  const child = spawn(command, args, { ...options, env: offlineEnvironment(t, { gh, env }) });
  const result = ownedChild(t, child, finalOwner, name === undefined ? {} : { name });
  return { child, result };
}

/**
 * `env` for a child the test `t` starts: PATH resolves `gh` first to the suite's refusing `gh`, or
 * to the fake `gh` fixture `gh` (`installFakeGh`'s answer) where the test supplies one, whatever
 * else PATH holds; and npm runs offline over an empty cache of its own, removed with `t`. Inherited
 * `npm_config_*` settings are dropped: `npm test` exports its own cache there, and npm documents
 * no winner between a lowercase and an uppercase setting of one name.
 */
export function offlineEnvironment(t, { gh, env = process.env } = {}) {
  const selected = gh === undefined ? process.env.RIGGER_REFUSING_GH_DIR : dirname(gh.gh);
  if (!selected) throw new Error('RIGGER_REFUSING_GH_DIR is unset, so a child cannot be given the refusing gh: run tests through test/suite.sh');
  const kept = Object.fromEntries(Object.entries(env).filter(([key]) => !/^npm_config_/i.test(key)));
  const cache = temporaryDirectory('rigger-npm-cache-', { context: t });
  return {
    ...kept,
    PATH: `${selected}${delimiter}${env.PATH ?? ''}`,
    NPM_CONFIG_OFFLINE: 'true',
    NPM_CONFIG_CACHE: cache,
    // The update notifier can query the registry separately from the offline npm command.
    NPM_CONFIG_UPDATE_NOTIFIER: 'false',
  };
}

/**
 * Settles once `child` has exited, killing it first where it has not: a process that has exited
 * spawns nothing more.
 */
export function ended(child) {
  if (child.exitCode !== null || child.signalCode !== null) return undefined;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill('SIGKILL');
  return exited;
}

/**
 * Has the next checkout in the repository at `repository` held partway through, by a smudge filter
 * over `README`, set in that repository's own configuration, which follows a file nothing writes to.
 * `begun` answers whether a checkout is held. `settled` takes the filter out of the configuration
 * again, so no later checkout meets it, and answers the filter's pid. `release` ends the filter,
 * after which git writes the file and goes on.
 */
export function holdingCheckout(t, repository) {
  const { gitEnvironment } = createRequire(import.meta.url)('../src/substrate/git-environment.mjs');
  const directory = holding(t);
  const smudge = fixture(directory, 'smudge', ['echo $$ > "$here/filter.tmp"', '/bin/mv "$here/filter.tmp" "$here/filter.pid"', `exec ${TAIL}`].join('\n'));
  const git = (...args) => execFileSync(GIT, ['-C', repository, ...args], { encoding: 'utf8', env: gitEnvironment() }).trim();
  const attributes = git('rev-parse', '--path-format=absolute', '--git-path', 'info/attributes');
  mkdirSync(dirname(attributes), { recursive: true });
  writeFileSync(attributes, 'README filter=held\n');
  git('config', 'filter.held.smudge', shellQuote(smudge));
  const begun = () => existsSync(join(directory, 'filter.pid'));
  return {
    begun,
    settled() {
      rmSync(attributes);
      git('config', '--remove-section', 'filter.held');
      return Number(read(directory, 'filter.pid'));
    },
    release() {
      if (begun() && alive(Number(read(directory, 'filter.pid')))) process.kill(Number(read(directory, 'filter.pid')), 'SIGKILL');
    },
  };
}

/**
 * A real `git worktree add` held partway through its checkout, as one an engine's death orphaned can
 * be: git has registered the worktree, written `HEAD` and locked it with its own reason, and has
 * files still to write. It runs in `cwd`, on the repository at `repository`, given `args` after
 * `git worktree add`, and `options` between `git` and `worktree`, by the git at `git`. Settles once it
 * is held on its pid and `end`, which ends it with SIGKILL and settles once every process of it has
 * exited, as its closed standard error shows. The teardown calls `end` too.
 */
export async function heldWorktreeAdd(t, repository, args, { cwd = repository, options = [], git = GIT } = {}) {
  const { gitEnvironment } = createRequire(import.meta.url)('../src/substrate/git-environment.mjs');
  const checkout = holdingCheckout(t, repository);
  const child = spawn(git, [...options, 'worktree', 'add', '--quiet', ...args], { cwd, env: gitEnvironment(), stdio: ['ignore', 'ignore', 'pipe'] });
  let said = '';
  child.stderr.on('data', (chunk) => { said += chunk; });
  const closed = once(child, 'close');
  const end = async () => {
    child.kill('SIGKILL');
    checkout.release();
    await closed;
  };
  t.after(end);
  await until(() => checkout.begun() || child.exitCode !== null, t);
  assert.equal(child.exitCode, null, `git worktree add ended before it was held: ${said}`);
  checkout.settled();
  if (git !== GIT) assert.ok(spawnSync('/bin/ps', ['-ww', '-p', String(child.pid), '-o', 'command='], { encoding: 'utf8' }).stdout.startsWith(`${git} `), 'the add does not run under the path given for its git');
  return { pid: child.pid, end };
}

/**
 * A symbolic link to git at a path in `directory` that holds a space, for a process whose command line
 * begins with that path. It reaches the git in git's own directory of programs, because
 * `/usr/bin/git` on macOS starts that one under another path.
 */
export function spacedGit(directory) {
  const { gitEnvironment } = createRequire(import.meta.url)('../src/substrate/git-environment.mjs');
  mkdirSync(join(directory, 'My Tools'));
  symlinkSync(join(execFileSync(GIT, ['--exec-path'], { encoding: 'utf8', env: gitEnvironment() }).trim(), 'git'), join(directory, 'My Tools', 'git'));
  return join(directory, 'My Tools', 'git');
}

/** Whether `args` ask `ps` for the owner and command line of every process, as L0 does before it removes a lock. */
const commandLinesAsked = (args) => args.includes('pid=,ruid=,command=');

/** The real host, with each read of every process's command line made by `read`, given the real one and its arguments. */
function readingProcessTable(read) {
  const { realHost } = createRequire(import.meta.url)('../src/substrate/host.mjs');
  return { ...realHost, execFile: (tool, args, ...rest) => (commandLinesAsked(args) ? read(realHost.execFile, tool, args, ...rest) : realHost.execFile(tool, args, ...rest)) };
}

/** `host`, with each read of one process's own command name made by `read`, given the host's own and its arguments. */
function readingCommandNames(read, host) {
  return { ...host, execFile: (tool, args, ...rest) => (args.at(-1) === 'comm=' ? read(host.execFile, tool, args, ...rest) : host.execFile(tool, args, ...rest)) };
}

/** The real host, whose `ps` is handed a column it does not know at each read of one process's own command name, so it fails in its own words. */
export function unnamingProcessTable() {
  const { realHost } = createRequire(import.meta.url)('../src/substrate/host.mjs');
  return readingCommandNames((run, tool, args, ...rest) => run(tool, ['-A', '-o', 'nonsense'], ...rest), realHost);
}

/**
 * The real host, whose read of every process's command line answers `lines`, beside this process's
 * own row, each as a row of this user's. A line is its text, or `{ line, name, uid }`, where `uid` is
 * another user's, as `ps` prints it, and `name` is the process's own command name: `ps -o comm=` prints it whole with a newline, and for a process that has
 * gone prints nothing and exits 1, as it does here for one with no `name`. A row's form is what `/bin/ps -A -ww -o
 * pid=,ruid=,command=` printed on macOS 27.2.1 on 2026-12-24: the pid and the real uid, each
 * right-aligned in blanks, then the command line, in which U+2028 and U+2029 print as themselves.
 */
export const listingCommandLines = (lines) => readingCommandNames((run, tool, args, options, done) => {
  const name = lines[Number(args[args.indexOf('-p') + 1]) - 900_000_001]?.name;
  queueMicrotask(() => (name === undefined ? done(Object.assign(new Error('exited 1'), { code: 1 }), '', '') : done(null, `${name}\n`, '')));
}, readingProcessTable((run, tool, args, options, done) => {
  const row = (pid, line, uid = process.getuid()) => `${String(pid).padStart(5)} ${String(uid).padStart(5)} ${line}\n`;
  queueMicrotask(() => done(null, [row(process.pid, process.execPath), ...lines.map((each, index) => row(900_000_001 + index, each.line ?? each, each.uid))].join(''), ''));
}));

/** The last name of each directory `hidingOtherAdds` was handed in this test file's process. */
const shown = [];

/**
 * Hides the `git worktree add`s of other test files from this file's tests: from now on, a read of
 * every process's command line through the real host leaves out a `git worktree add` that does not
 * name `directory`, or another directory handed here, by its last name, which is unique. Every other
 * row stays as `ps` printed it. Without this, L0's check before it removes a lock takes another
 * file's live add of a `main` or a `head`, running beside this one in the suite, for the add that
 * may be making the test's own, and the test fails for no fault.
 */
export function hidingOtherAdds(directory) {
  if (shown.push(basename(directory)) > 1) return;
  const { realHost } = createRequire(import.meta.url)('../src/substrate/host.mjs');
  const real = { ...realHost };
  // L0's own pattern for a process that is surely an add, so this hides no row L0 would not count: a
  // process whose arguments only speak of an add, and one L0 would ask more about, are both shown.
  const adds = (row) => createRequire(import.meta.url)('../src/substrate/worktrees.mjs').WORKTREE_ADD.test(row.replace(/^ *\d+ +\d+ /, ''));
  const kept = (row) => !adds(row) || shown.some((name) => row.includes(name));
  mock.getter(realHost, 'execFile', () => (tool, args, options, done) => real.execFile(tool, args, options, !commandLinesAsked(args) ? done
    : (error, stdout, stderr) => done(error, stdout.split('\n').filter(kept).join('\n'), stderr)));
}

/** The real host, whose `ps` is handed a column it does not know at each read of every process's command line, so it fails in its own words. */
export const unreadableProcessTable = () => readingProcessTable((run, tool, args, ...rest) => run(tool, ['-A', '-o', 'nonsense'], ...rest));

/** The real host, which runs `step` once each read of every process's command line has ended, before its caller is answered. */
export const afterProcessTable = (step) => readingProcessTable((run, tool, args, options, done) => run(tool, args, options, (...answer) => {
  step();
  done(...answer);
}));

/**
 * A `git` stand-in in `directory` that fails the first `times` fetches it is sent as git fails one
 * another process's fetch beat to `refs/remotes/origin/main`, counting them in `raced` beside
 * itself, and hands every other call, and every later fetch, on to the real git. The words are
 * git's own: the stand-in asks the real git to move that ref from a value it does not hold, which
 * git refuses through the same lock check a fetch meets, and prints that refusal as a fetch prints it.
 */
export function gitRacing(directory, times = 1) {
  return fixture(directory, 'git', [
    'tries=$(/bin/cat "$here/raced" 2>/dev/null || echo 0)',
    `if [ "$1" = fetch ] && [ "$tries" -lt ${times} ]; then`,
    '  echo $((tries + 1)) > "$here/raced"',
    `  words=$('${GIT}' update-ref refs/remotes/origin/main HEAD ${'1'.repeat(40)} 2>&1)`,
    '  printf \'%s\\n\' "$words" | /usr/bin/sed \'s/.*\\(cannot lock ref\\)/error: \\1/\' >&2',
    '  exit 1',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
}

/**
 * M1-M6 from #1430's fixture, with M3 and M6 forked by the still-live M1. PID files
 * record every fork before a test can release the command or ask M1 to exit. POSIX::setsid
 * follows docs/spikes/whole-tree-containment/fixture/fixture.sh; no native helper is needed.
 */
export function descendantCommand(directory) {
  const program = [
    '# ABOUTME: Starts the six containment members and records every fork.',
    'use POSIX (); my $h = $ARGV[0];',
    'sub mark { my ($name, $pid) = @_; open(my $f, ">", "$h/$name.tmp") or die; print $f $pid; close $f; rename "$h/$name.tmp", "$h/$name.pid" or die; }',
    'mark("M1", $$);',
    'for my $name (qw(M2 M3 M4 M5 M6)) {',
    '  my $pid = fork // die; next if $pid;',
    '  if ($name eq "M4") { exit if fork; }',
    '  if ($name eq "M3" || $name eq "M6") { POSIX::setsid() >= 0 or die "setsid: $!"; }',
    '  chdir "/" or die if $name eq "M6";',
    '  $SIG{TERM} = "IGNORE" if $name eq "M5";',
    '  mark($name, $$); exec "/usr/bin/tail", "-f", "$h/hold" or die;',
    '}',
    '1 until -e "$h/parent-exit";',
  ].join('\n');
  const path = join(directory, 'members.pl');
  writeFileSync(path, program);
  return fixture(directory, 'command', [
    'echo $$ > "$here/command.pid"',
    '/usr/bin/perl "$here/members.pl" "$here" &',
    'while [ ! -f "$here/release" ]; do :; done',
    'exit 0',
  ].join('\n'));
}

/** All six recorded members have reached their intended images before an ending is triggered. */
export async function descendantsReady(t, directory) {
  const names = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];
  await until(() => names.every((name) => existsSync(join(directory, `${name}.pid`))), t);
  const pids = Object.fromEntries(names.map((name) => [name, Number(read(directory, `${name}.pid`))]));
  await until(() => Object.entries(pids).every(([name, pid]) => name === 'M1'
    || spawnSync('/bin/ps', ['-p', String(pid), '-o', 'ucomm='], { encoding: 'utf8' }).stdout.trim() === 'tail'), t);
  return pids;
}

/**
 * Controlled process table for tracker decisions. Columns follow ps(1)'s -o contract and
 * #1293's 7073488047 native capture (`pid,ppid,pgid,lstart`); state/name/command answers
 * follow the same documented requests as budgetWorld. ChildProcess uses EventEmitter and
 * PassThrough, as test/process-host.test.mjs does. No expected decision supplies an answer.
 */
export function trackerWorld(clock, group = 900_000_010, table = new Map()) {
  // Standalone copies used by the warm runner do not carry the production host.
  const { realHost } = createRequire(import.meta.url)('../src/substrate/host.mjs');
  const escaped = group + 10;
  const started = 'Thu Oct 29 12:00:00 2026';
  const add = (pid, parent, pgid = group) => table.set(pid, { pid, parent, group: pgid, started, state: 'S', name: 'controlled', cmd: `controlled ${pid}` });
  add(group, 1);
  add(group + 1, group);
  add(escaped, group + 1, escaped);
  const child = Object.assign(new EventEmitter(), { pid: group, exitCode: null, signalCode: null, stdout: new PassThrough(), stderr: new PassThrough() });
  const reads = [];
  const signals = [];
  const events = [];
  let fault = () => undefined;
  const answer = (tool, args) => {
    reads.push({ tool, args, at: clock.now() });
    const injected = fault(tool, args);
    if (injected !== undefined) return injected;
    if (tool === '/controlled/lsof') return { status: 1, stdout: '', stderr: '' };
    const selected = args.includes('-A') ? [...table.values()]
      : args.includes('-g') ? [...table.values()].filter(({ group }) => group === Number(args[args.indexOf('-g') + 1]))
      : args.includes('-p') ? args[args.indexOf('-p') + 1].split(',').map(Number).flatMap((pid) => table.has(pid) ? [table.get(pid)] : []) : [];
    const stdout = selected.map((row) => args.at(-1).split(',').map((column) => ({
      'pid=': row.pid, 'ppid=': row.parent, 'pgid=': row.group, 'lstart=': row.started,
      'stat=': row.state, 'ucomm=': row.name, 'command=': row.cmd, 'xstat=': '9',
    })[column]).join(' ')).join('\n');
    return { status: stdout === '' ? 1 : 0, stdout: stdout === '' ? '' : `${stdout}\n`, stderr: '' };
  };
  const finish = (code = 0, signal = null) => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    table.delete(group);
    child.exitCode = code;
    child.signalCode = signal;
    child.emit('exit', code, signal);
    child.stdout.end();
    child.stderr.end();
  };
  const host = {
    ...realHost, ps: '/controlled/ps', lsof: '/controlled/lsof',
    clock: { ...clock, pause: (delay) => clock.advance(clock.now() + delay) },
    spawn: () => child, spawnSync: answer,
    execFile(tool, args, _options, done) {
      const printed = answer(tool, args);
      if (printed.hold) printed.hold(() => done(printed.error ?? null, printed.stdout ?? '', printed.stderr ?? ''));
      else queueMicrotask(() => done(printed.error ?? (printed.status === 1 ? Object.assign(new Error('no match'), { code: 1 }) : null), printed.stdout ?? '', printed.stderr ?? ''));
      return { stdout: { destroy() {} }, stderr: { destroy() {} } };
    },
    killChild() {},
    signal(target, name) {
      if (name !== 0) signals.push({ target, name });
      const selected = [...table.values()].filter((row) => target < 0 ? row.group === -target : row.pid === target);
      if (selected.length === 0) throw Object.assign(new Error('absent'), { code: 'ESRCH' });
      for (const row of selected) {
        if (row.refuses && name !== 0) throw Object.assign(new Error('refused'), { code: 'EPERM' });
        if (name === 'SIGSTOP') row.state = 'T';
        if (name === 'SIGCONT') row.state = 'S';
        if (name === 'SIGKILL' && !row.outlives) row.state = 'Z';
      }
      if (target === -group && name === 'SIGKILL') queueMicrotask(() => finish(null, name));
    },
  };
  return { group, escaped, table, host, reads, signals, events, finish,
    inject: (next) => { fault = next; }, emitter: { emit: (event, fields) => events.push({ event, ...fields }) } };
}

/**
 * A controlled cwd occupant, using lsof(8)'s -F pun fields (pid, uid and cwd name), as the
 * directory-census fixtures request them. An exited process owns no cwd to list.
 */
export function workingProcess(world, pid, directory) {
  world.inject((tool, args) => {
    if (tool !== world.host.lsof) return undefined;
    const row = world.table.get(pid);
    const at = args.indexOf('-p');
    const selected = row !== undefined && !row.state.startsWith('Z') && (at < 0 || args[at + 1].split(',').includes(String(pid)));
    return { status: selected ? 0 : 1, stdout: selected ? `p${pid}\nu${world.host.uid()}\nn${directory}\n` : '', stderr: '' };
  });
}

/** Installs on `host` the manual `clock`, advanced by its pauses, and a signal answering ESRCH; returns the replaced descriptors. */
export function controlGitHost(host, clock) {
  const originals = new Map(['clock', 'signal'].map((key) => [key, Object.getOwnPropertyDescriptor(host, key)]));
  Object.defineProperty(host, 'clock', { configurable: true, value: { ...clock, pause: async (delay) => clock.advance(clock.now() + delay) } });
  Object.defineProperty(host, 'signal', { configurable: true, value: () => { throw Object.assign(new Error('controlled git group is absent'), { code: 'ESRCH' }); } });
  return originals;
}

/**
 * Runs L0's git calls of the test `t` with no real timer, as `controlGitHost` has it, until `t` ends:
 * every bound on them is kept by a manual clock nothing here advances past one. The git and the `ps`
 * they run stay real, and the runner's own bound ends a test in which one hangs.
 */
export function untimedGit(t) {
  const { realHost } = createRequire(import.meta.url)('../src/substrate/host.mjs');
  const { manualClock } = createRequire(import.meta.url)('./loop-clock.mjs');
  const originals = controlGitHost(realHost, manualClock());
  t.after(() => { for (const [key, descriptor] of originals) Object.defineProperty(realHost, key, descriptor); });
}

/** A real L2/L3 loop over the shared forge and process-table doubles, with no executable agent. */
export async function signLoopWorld(t, { numbers = [10, 11], concurrency = 1, settings, observe = () => {}, accepted = () => {}, beforeWorkspace } = {}) {
  const { minimalConfig } = await import('./optional-config.mjs');
  const { pullFor } = await import('./judge-world.mjs');
  const { card } = await import('./verb-consumer.mjs');
  const { createFakeBoard } = await import('./fake-board.mjs');
  const { handleOn } = await import('./loop-world.mjs');
  const { createFakeRepository } = await import('./fake-repository.mjs');
  const { repositoryAt, gitIn } = await import('./git-repository.mjs');
  const { manualClock } = await import('./clock-report-world.mjs');
  const { nextAction } = await import('../src/workflow/next-action.mjs');
  const { columnChanges } = await import('../src/workflow/transitions.mjs');
  const { factsCall } = await import('../src/workflow/facts.mjs');
  const { loop } = await import('../src/scheduling/loop.mjs');
  const { killRecordedGroups } = await import('../src/execution/run.mjs');
  const { openSink, readEvents, streamPath } = await import('../src/observation/sink.mjs');
  const root = realpathSync.native(temporaryDirectory('rigger-sign-loop-', { context: t }));
  const config = { ...(settings ?? minimalConfig()), concurrency };
  const fake = createFakeBoard({ columns: Object.values(config.board.columns), items: numbers.map((n) => typeof n === 'number' ? card(n, 'Ready') : n) });
  const repository = createFakeRepository({ repo: config.repo, issues: fake.issues() });
  const main = repositoryAt(join(root, 'repository'), { README: 'Controlled sign fixture.\n' });
  const tip = gitIn(main, 'rev-parse', 'HEAD').trim();
  const state = join(main, '.rigger');
  const clock = manualClock(0);
  // Capture native git before the verb installs its controlled default host.
  const { realHost } = await import('../src/substrate/host.mjs');
  const originals = controlGitHost(realHost, clock);
  const table = new Map();
  const nativeSpawn = realHost.spawn;
  const base = trackerWorld(clock, 900_010_000, table);
  const models = [];
  const signals = [];
  const events = () => existsSync(streamPath(state)) ? readEvents(state) : [];
  const real = openSink({ directory: state, run: 'r-sign', now: clock.now });
  let refusal;
  const sink = { emitter: (context) => ({ emit: (event, fields = {}) => {
    observe({ ...context, event, ...fields });
    if (refusal === event) throw new Error(`controlled sink refuses ${event}`);
    real.emitter(context).emit(event, fields);
    accepted({ ...context, event, ...fields });
  } }) };
  const host = { ...base.host,
    spawn(command, args, options) {
      assert.ok(models.length < 12, 'fixture guard: too many dispatch commands');
      const model = trackerWorld(clock, 900_020_000 + models.length * 100, table);
      const child = model.host.spawn();
      child.stdin = Object.assign(new EventEmitter(), { end() {} });
      const began = events().filter(({ event }) => event === 'dispatch.start').at(-1);
      const dispatch = events().find((event) => event.event === 'dispatch' && event.dispatch === began.dispatch);
      models.push(Object.assign(model, { command, args, options, dispatch }));
      return child;
    },
    signal(target, name) {
      if (name !== 0) signals.push({ target, name });
      return (models.find(({ group }) => group === -target) ?? base).host.signal(target, name);
    },
  };
  const l2 = columnChanges({ config, sink, items: fake.operations, reads: repository.operations, repositoryWrites: {
    postComment: repository.postComment, mergePullRequest: repository.mergePullRequest,
    postIssueComment: repository.postIssueComment, addIssueLabel: repository.addIssueLabel,
  } });
  const decisions = [];
  const decide = (card, outcomes, options = {}) => {
    decisions.push({ card: card.number, outcomes, options });
    return nextAction(card, config.kinds, undefined, { roles: config.roles, provisioning: config.provisioning ?? {}, outcomes, sink, ...options });
  };
  const facts = factsCall({ config, reads: repository.operations, decide });
  const workspace = async (number) => {
    await beforeWorkspace?.(number);
    const path = join(root, `work-${number}`);
    mkdirSync(join(path, '.claude', 'agents'), { recursive: true });
    for (const role of Object.keys(config.roles)) writeFileSync(join(path, config.roles[role].agent), '# Role\nDo the work.\n');
    return { path, branch: `rigger-${number}`, scratch: join(root, 'scratch', String(number)), repository: main };
  };
  // Tests replace host.spawn to refuse or hold dispatches after setup. Git is never a dispatch.
  const routed = Object.create(host);
  routed.spawn = (command, args, options) => command === 'git'
    ? nativeSpawn(command, args, options) : host.spawn(command, args, options);
  const engine = loop({ config, board: { ...handleOn(fake, { columns: config.board.columns }), readItems: fake.operations.readItems }, decide, facts: async (...args) => {
    assert.ok(events().filter(({ event }) => event === 'pull').length < 8, 'fixture guard: repeated claims');
    return facts(...args);
  }, l2, sink, kill: () => killRecordedGroups({ directory: state, sink, host }), workspace, workspaceTip: () => tip,
    judgeDirectory: async (number, role) => { const made = await workspace(`${number}-${role}`); return { ...made, main: made.path, head: made.path }; },
    escalationDirectory: async (number, role) => { const made = await workspace(`${number}-${role}`); return { ...made, main: made.path }; },
    removeDirectories: async () => {}, state, readRecord: events, environment: { HOME: root, CLAUDE_CONFIG_DIR: join(root, 'home') }, run: 'r-sign', host: routed, clock });
  let running;
  let completed = false;
  let failure;
  const start = () => { completed = false; failure = undefined; running = engine.run(); running.then(() => { completed = true; }, (error) => { completed = true; failure = error; }); return running; };
  t.after(async () => {
    try {
      await untilBackstop(() => {
        if (!running || completed) return true;
        for (const model of models) model.finish(3);
        return false;
      });
    } finally {
      for (const row of table.values()) row.state = 'Z';
      for (const [key, descriptor] of originals) Object.defineProperty(realHost, key, descriptor);
    }
  });
  return { root, state, consumer: main, config, clock, table, host, routed, models, signals, events, sink, repository, fake, l2, engine, start, tip,
    decisions, completed: () => completed, failure: () => failure, inject: base.inject, refuse: (event) => { refusal = event; },
    open: (number) => repository.open({ ...pullFor(number), sha: tip }),
  };
}

/** Runs the public verb over signLoopWorld's controlled processes and the existing fake forge. */
export async function signVerbWorld(t, options = {}) {
  const world = await signLoopWorld(t, options);
  const { forgeStore } = await import('./in-process-fixtures.mjs');
  const { seedRepositoryAt } = await import('./fake-gh.mjs');
  const { gitIn, withOrigin } = await import('./git-repository.mjs');
  const { gitEnvironment } = await import('../src/substrate/git-environment.mjs');
  const { run } = await import('../src/cli/run.mjs');
  const { realHost } = await import('../src/substrate/host.mjs');
  writeFileSync(join(world.consumer, 'rigger.config.mjs'), `export default ${JSON.stringify(world.config)};\n`);
  mkdirSync(join(world.consumer, '.claude', 'agents'), { recursive: true });
  for (const role of Object.values(world.config.roles)) writeFileSync(join(world.consumer, role.agent), '# Role\nDo the work.\n');
  gitIn(world.consumer, 'add', 'rigger.config.mjs', '.claude');
  gitIn(world.consumer, 'commit', '-qm', 'fixture');
  gitIn(world.consumer, 'branch', '-M', 'main');
  withOrigin(world.consumer, join(world.root, 'origin.git'));
  const statePath = join(world.root, 'verb-board.json');
  const items = (await world.fake.operations.readItems()).map(({ id, ...item }) => item);
  writeFileSync(statePath, JSON.stringify({ repo: world.config.repo, owner: 'acme', project: 3, origin: join(world.root, 'origin.git'),
    model: { columns: Object.values(world.config.board.columns), fields: [], items }, writes: [], sent: [] }));
  seedRepositoryAt(statePath, world.repository.held());
  const store = forgeStore(statePath);
  const controller = new AbortController();
  const originals = new Map(['spawn', 'spawnSync', 'execFile', 'signal', 'killChild', 'clock', 'ps', 'lsof'].map((key) => [key, Object.getOwnPropertyDescriptor(realHost, key)]));
  const native = realHost.spawn;
  let running;
  let ended = false;
  const text = [];
  const startVerb = () => {
    for (const key of originals.keys()) Object.defineProperty(realHost, key, { configurable: true, value: key === 'spawn'
      ? (command, args, given) => command === 'git' ? native(command, args, given) : world.host.spawn(command, args, given) : world.host[key] });
    running = run({ target: world.consumer, host: world.routed, clock: world.clock, stop: controller.signal,
      ask: (command, args) => { assert.equal(command, 'git'); return rawSpawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() }); },
      send: (command, args) => { assert.equal(command, 'gh'); return store.answer(args); }, write: (line) => text.push(line),
    }).finally(() => { ended = true; for (const [key, descriptor] of originals) Object.defineProperty(realHost, key, descriptor); });
    return running.then((result) => ({ ...result, text: [...text, result.text].join('\n') }));
  };
  t.after(async () => {
    controller.abort();
    await untilBackstop(() => {
      if (!running || ended) return true;
      for (const model of world.models) model.finish(3);
      return false;
    });
  });
  return { ...world, startVerb, verbEnded: () => ended };
}
