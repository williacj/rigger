// ABOUTME: Tests L0's exit cleanup: on every ending in which Rigger's code still runs, a Node process
// that started commands through the adapter kills every group it holds, records each kill, removes
// L1's entries and ends the sink, and still ends with the status or signal it would have.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync as rawSpawnSync } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { constants } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import { readEvents, streamPath } from '../src/observation/sink.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { HANDLED, LEFT_OUT, PS } from '../src/substrate/process.mjs';
import { groupProbe } from './exit-cleanup-controls.mjs';
import { killRecordedGroups } from '../src/execution/run.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { UNDRAINED_BOUND } from '../src/substrate/standard-error.mjs';
import { alive, fixture, read, running, scratch, shellQuote, turn, undrained } from './process-fixtures.mjs';
import { beginFixtureWarmBatch, finishFixtureWarmBatch, literally } from './process-fixtures.mjs';
import { warmed } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { EX_CAUSAL_CASES } from './process-proof-fixture.mjs';
import { gone, tailIn } from './process-fixtures.mjs';
import { BUDGET, assertAllEnded } from './exit-budget-world.mjs';
import { descendantCommand, descendantsReady, holding, processState } from './process-fixtures.mjs';
import { assertUntouched, startOf, until } from './process-fixtures.mjs';

// A bound on the test alone, so that a caller which never ends fails here rather than holding the
// suite: nothing waits on it once the caller has ended.
const ENDS_WITHIN = { timeout: 30_000 };

// Host reason: OS behaviour; caller SIGTERM must invoke containment and end a real escaped session.
// Ordinary decision counterpart: test/exit-budget.test.mjs :: dispatch descendant decisions preserve identities, endings, isolation and the known escape
// proves R-STATE-29
test('T4: SIGTERM of a dispatch caller ends and records M6 outside its group and directory', ENDS_WITHIN, async (t) => {
  const directory = holding(t);
  const command = descendantCommand(directory);
  const script = join(directory, 'tracker-caller.mjs');
  writeFileSync(script, [
    '// ABOUTME: Holds a real dispatch until its caller receives SIGTERM.',
    `import { dispatch } from ${JSON.stringify(new URL('../src/execution/run.mjs', import.meta.url).href)};`,
    `import { openSink } from ${JSON.stringify(new URL('../src/observation/sink.mjs', import.meta.url).href)};`,
    `import { atExit } from ${JSON.stringify(new URL('../src/substrate/process.mjs', import.meta.url).href)};`,
    "import { join } from 'node:path';",
    'const [directory, command] = process.argv.slice(2);',
    "const state = join(directory, 'state');",
    "const sink = openSink({ directory: state, run: 'r-tracker', now: () => 0 });",
    'atExit(sink.end);',
    "dispatch({ id: 'd-tracker-exit', card: 1466, directory: state, sink, command, args: [], cwd: directory, workspace: directory, env: {}, timeout: 600000 }).catch(() => {});",
  ].join('\n'));
  const caller = spawn(process.execPath, [script, directory, command], { stdio: ['ignore', 'ignore', 'pipe'] });
  t.after(() => caller.kill('SIGKILL'));
  let stderr = '';
  caller.stderr.on('data', (chunk) => { stderr += chunk; });
  const exited = once(caller, 'exit');
  const pids = await descendantsReady(t, directory);
  caller.kill('SIGTERM');
  assert.equal((await exited)[1], 'SIGTERM', stderr);
  assert.ok(!alive(pids.M6) || processState(pids.M6).startsWith('Z'), 'M6 outlived the caller SIGTERM');
  assert.deepEqual(readEvents(join(directory, 'state')).filter(({ pid }) => pid === pids.M6).map(({ event, dispatch, card, name, cmd }) => ({ event, dispatch, card, name, cmd })), [
    { event: 'survivor.killed', dispatch: 'd-tracker-exit', card: 1466, name: 'tail', cmd: `/usr/bin/tail -f ${directory}/hold` },
  ]);
});

const trace779 = (event, fields = {}) => {
  if (process.env.RIGGER_779_TRACE === '1') process.stderr.write(`${JSON.stringify({ at: Date.now(), event, ...fields })}\n`);
};

/** Observe the raw synchronous command result before this test interprets it. */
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

/** The URL of the module at `path`, relative to this file, as a string literal. */
const moduleAt = (path) => JSON.stringify(new URL(path, import.meta.url).href);

/**
 * The caller: a Node process of its own that starts two commands through the adapter, or through
 * L1's function, waits until each group holds the command and its child, says `ready`, and then
 * ends as the test asks. Where a call settles before its command's child is up, it stops waiting,
 * and throws, saying why. Its arguments are its scratch directory and a JSON object of these options:
 *
 * - `ending`: `exit 0`, `exit 1`, `throw`, `reject`, or `wait`, for a test that signals it.
 * - `sink`: `named`, the state directory in the scratch directory; `unnamed`, never named.
 * - `groups`: whether it starts the commands at all, so a control run ends the same way without.
 * - `count`: how many commands it starts where it starts them, labelled from 1; two where not given.
 * - `dispatch`: the labels of the commands that start through L1's function, each as dispatch
 *   `d-<label>` of card `<label + 6>`, with its record in the state directory.
 * - `spy`: whether the caller writes the record's entries to `record-at-end.<dispatch id>` as each
 *   dispatch-end event is appended.
 * - `markWait`: whether the command fixture marks that its bare `wait` returned.
 * - `exits`: whether each command started straight through the adapter writes the exit code the
 *   cleanup hands its step to `exit.<label>`.
 * - `exitOnReap`: whether the caller calls process.exit(0) in the turn Node reaps its first command.
 * - `exitOnSettle`: whether the caller calls process.exit(0) as the first of its calls settles, in
 *   the turn it settles.
 * - `signalInOutputWait`: whether the caller raises SIGTERM as the adapter starts waiting out its
 *   bound on a command's output.
 * - `ps`, a fixture's name, and `readTimeout`: handed to the adapter for every command, where given.
 * - `filler`: a string each command takes as its second argument, which lengthens its command line.
 * - `timed`: whether the caller writes to `end.took` how many milliseconds its sink's end took,
 *   where the exit cleanup takes it.
 * - `untouched`: whether the caller leaves `process.stderr` untouched, so that a standard error on
 *   a pipe is still the blocking descriptor it inherited when the cleanup writes to it.
 * - `before` and `after`: code of the test's own, which the caller runs before it starts its first
 *   group and once its groups are up. It can call `start(label)`, which starts a command as the
 *   caller starts its own, and settles once its child is up, or rejects saying why where the call
 *   settles first; `settled`, how many of its calls to
 *   the adapter have settled; and `turn()`, which settles a turn
 *   of the event loop later.
 */
const CALLER = [
  `import { openSink } from ${moduleAt('../src/observation/sink.mjs')};`,
  `import { dispatch } from ${moduleAt('../src/execution/run.mjs')};`,
  `import { atExit, runCommand } from ${moduleAt('../src/substrate/process.mjs')};`,
  `import { realHost } from ${moduleAt('../src/substrate/host.mjs')};`,
  `import { readGroups } from ${moduleAt('../src/execution/groups.mjs')};`,
  "import { existsSync, readFileSync, writeFileSync } from 'node:fs';",
  "import { appendFileSync } from 'node:fs';",
  "import { ChildProcess, spawnSync } from 'node:child_process';",
  "import { join } from 'node:path';",
  'const directory = process.argv[2];',
  'const options = JSON.parse(process.argv[3]);',
  'const trace = (event, fields = {}) => appendFileSync(join(directory, "trace.1"), JSON.stringify({ at: Date.now(), event, ...fields }) + "\\n");',
  'const trace779 = (event, fields = {}) => { if (process.env.RIGGER_779_TRACE === "1") trace(event, fields); };',
  'const goChecks = new Map();',
  'function tracedGo(site) {',
  '  const check = (goChecks.get(site) ?? 0) + 1;',
  '  goChecks.set(site, check);',
  '  try {',
  '    const waiting = !existsSync(join(directory, "go"));',
  '    trace779("go.check", { site, check, present: !waiting });',
  '    return waiting;',
  '  } catch (error) {',
  '    trace779("go.check.error", { site, check, code: error.code ?? null, message: error.message });',
  '    throw error;',
  '  }',
  '}',
  "const state = join(directory, 'state');",
  "const sink = openSink({ directory: options.sink === 'named' ? state : undefined, run: 'r-test', now: () => 0 });",
  'let began;',
  'if (options.timed) atExit(() => { began = performance.now(); });',
  'atExit(sink.end);',
  "if (options.timed) atExit(() => writeFileSync(join(directory, 'end.took'), String(performance.now() - began)));",
  'if (options.spy) {',
  '  const open = sink.emitter;',
  '  sink.emitter = (under) => {',
  '    const emitter = open(under);',
  "    const spied = (event) => event === 'dispatch.end' && writeFileSync(join(directory, `record-at-end.${under.dispatch}`), JSON.stringify(readGroups(state)));",
  '    return { emit: (event, fields) => { spied(event); emitter.emit(event, fields); } };',
  '  };',
  '}',
  // Touching process.stderr is what every verb that prints does, and it leaves the descriptor
  // non-blocking, where a single write to a full pipe comes back short.
  "if (!options.untouched) process.stderr.write('');",
  'const turn = () => new Promise((resolve) => setImmediate(resolve));',
  'let settled = 0;',
  'const over = new Map();',
  'function begin(label) {',
  '  trace779("begin.start", { label });',
  "  const command = join(directory, options.commands?.[label] ?? 'command');",
  "  const args = options.filler === undefined ? [String(label)] : [String(label), options.filler];",
  "  const call = { command, args, cwd: directory, env: {}, timeout: 600_000, host: { ...realHost, ps: options.ps ? join(directory, options.ps) : realHost.ps }, readTimeout: options.readTimeout };",
  "  const started = options.dispatch?.includes(label)",
  "    ? dispatch({ id: `d-${label}`, card: label + 6, directory: state, sink, ...call })",
  "    : runCommand({ ...call, emitter: sink.emitter({ layer: 'L0' }), onExit: options.exits && ((group, ending) => writeFileSync(join(directory, `exit.${label}`), JSON.stringify(ending))) });",
  "  started.then(() => over.set(label, 'it resolved'), (error) => over.set(label, error.message));",
  '  started.then(() => trace779("begin.resolved", { label }), (error) => trace779("begin.rejected", { label, message: error.message }));',
  "  started.catch(() => {}).finally(() => { settled += 1; if (options.exitOnSettle) process.exit(0); });",
  '}',
  // A call can settle before its command is up, as where L0 ends the group because a read of the
  // process table did not answer. Its child then never comes up, so the wait ends and says why.
  'async function up(label) {',
  '  trace779("up.start", { label });',
  "  while (!existsSync(join(directory, `child.${label}`))) {",
  '    trace779("up.check", { label, marker: false, settled: over.has(label) });',
  "    if (over.has(label)) throw new Error(`the call starting command ${label} settled before its command was up: ${over.get(label)}`);",
  '    await turn();',
  '  }',
  '  trace779("up.check", { label, marker: true });',
  '  trace779("up.ready", { label });',
  '}',
  'async function start(label) {',
  '  begin(label);',
  '  await up(label);',
  '}',
  'if (options.before) eval(options.before);',
  // The caller raises SIGTERM as the adapter starts waiting out its bound on a command's output,
  // which is once it has ended the command's group and before it records what it killed.
  'if (options.signalInOutputWait) {',
  '  const set = globalThis.setTimeout;',
  "  globalThis.setTimeout = (callback, delay, ...rest) => { if (delay === 1_000) process.kill(process.pid, 'SIGTERM'); return set(callback, delay, ...rest); };",
  '}',
  // The caller calls process.exit(0) as Node emits the first command's exit, which is the turn in
  // which Node reaps it, before anything awaiting that exit has run.
  'if (options.exitOnReap) {',
  '  const emit = ChildProcess.prototype.emit;',
  "  ChildProcess.prototype.emit = function (event, ...rest) { const emitted = emit.call(this, event, ...rest); if (event === 'exit' && this.pid === Number(readFileSync(join(directory, 'group.1'), 'utf8'))) process.exit(0); return emitted; };",
  '}',
  'if (options.groups) {',
  '  trace779("groups.start");',
  '  const labels = Array.from({ length: options.count ?? 2 }, (_, n) => n + 1);',
  '  for (const label of labels) begin(label);',
  '  await Promise.all(labels.map(up));',
  '  trace779("groups.ready");',
  '}',
  'if (options.after) eval(options.after);',
  "process.stdout.write('ready\\n');",
  'trace779("caller.ready-written");',
  // The test reads the process table before the caller ends, and says so by writing `go`.
  // It waits at least one turn whether or not `go` is already there, so an ending always comes
  // after an await. A rejection at the top level of the module before any await prints Node's
  // module-loader frames too, and the report would then depend on which the test won.
  "if (options.ending !== 'wait') do await turn(); while (tracedGo('ending'));",
  "if (options.ending === 'exit 0') process.exit(0);",
  "if (options.ending === 'exit 1') process.exit(1);",
  "if (options.ending === 'throw') setImmediate(() => { throw new Error('the caller threw this'); });",
  "if (options.ending === 'reject') Promise.reject(new Error('the caller rejected this'));",
  // A caller told to wait holds itself open, so it waits for the signal whether or not it
  // started anything.
  "if (options.ending === 'wait') setInterval(() => {}, 1_000);",
].join('\n');

/**
 * Makes the fixtures a caller in `directory` runs: `command`, which records its group, starts a
 * `tail` and runs until killed; `leaving`, which starts its `tail` and exits; and a stand-in for
 * `ps` whose first read never answers and whose later reads are `ps`'s.
 */
function fixtures(directory, options = {}) {
  if (process.env.RIGGER_779_TRACE === '1') writeFileSync(join(directory, '.rigger779-trace'), '');
  if (options.ps || options.commands) beginFixtureWarmBatch(directory);
  writeFileSync(join(directory, 'hold'), '');
  writeFileSync(join(directory, 'ps-hold'), '');
  // The child's pid is written only once it is `tail`, so a census never finds it mid-exec. It
  // ignores SIGTERM, which it inherits across the exec, so only a kill no process can ignore ends
  // it: on this host SIGTERM ends a stopped process as it ends a running one.
  const child = [
    "(trap '' TERM; exec /usr/bin/tail -f \"$here/hold\") &",
    'echo $! > "$here/child.$1.tmp"',
    "while kill -0 $! 2>/dev/null && ! /bin/ps -o ucomm= -p $! | /usr/bin/grep -qx 'tail *'; do :; done",
    '/bin/mv "$here/child.$1.tmp" "$here/child.$1"',
  ].join('\n');
  fixture(directory, 'command', `echo $$ > "$here/group.$1"\n/usr/bin/mkfifo "$here/hold.$1"\n${child}\nwait\nread answer < "$here/hold.$1"`);
  if (process.env.RIGGER_779_PS_STATUS === '1') {
    // This control keeps the real ps output for grep while changing only ps's returned status.
    const path = join(directory, 'command');
    const script = readFileSync(path, 'utf8');
    const returnedStatus = 'rigger779_actual=${PIPESTATUS[0]}; return "$rigger779_actual";';
    assert.ok(script.includes(returnedStatus), 'the readiness observer was not installed');
    writeFileSync(path, script.replace(returnedStatus, 'rigger779_actual=${PIPESTATUS[0]}; return 1;'));
    if (!options.ps && !options.commands) warmed(path);
  }
  if (!options.ps && !options.commands) return;
  fixture(directory, 'leaving', `echo $$ > "$here/group.$1"\n${child}\nexit 0`);
  fixture(directory, 'ps-once', [
    'if [ ! -f "$here/ps-asked" ]; then : > "$here/ps-asked"; exec /usr/bin/tail -f "$here/ps-hold"; fi',
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n'));
  fixture(directory, 'ps-never', 'exec /usr/bin/tail -f "$here/ps-hold"');
  // `exiting` is a command alone in its group, which exits 3 once the caller writes `release`. It
  // records its own pid as the group and as the child, so a caller starts it as it starts `command`.
  fixture(directory, 'exiting', [
    'echo $$ > "$here/group.$1"',
    'echo $$ > "$here/child.$1"',
    'while [ ! -f "$here/release" ]; do :; done',
    'exit 3',
  ].join('\n'));
  // Stand-ins for `ps` that answer every read as `ps` does, but the one read of the first
  // command's group's states and wait statuses the exit cleanup makes as its kill's last look,
  // which `ps-status-fails` fails and `ps-status-hangs` never answers. `ps-log` answers every read
  // as `ps` does and writes each one's arguments to `ps.log`.
  const statusRead = (answer) => `case " $* " in *" pid=,stat=,xstat= "*) if [ "$2" = "$(/bin/cat "$here/group.1")" ]; then ${answer}; fi ;; esac\nexec ${shellQuote(PS)} "$@"`;
  fixture(directory, 'ps-status-fails', statusRead('echo "ps: the test refuses this read" >&2; exit 2'));
  fixture(directory, 'ps-status-hangs', statusRead('exec /usr/bin/tail -f "$here/ps-hold"'));
  // `ps-status-exits` exits 2 at that read and writes nothing to either stream.
  fixture(directory, 'ps-status-exits', statusRead('exit 2'));
  // `ps-status-empty` answers that read as `ps` does where no process matches: it exits 1 and prints nothing.
  fixture(directory, 'ps-status-empty', statusRead('exit 1'));
  fixture(directory, 'ps-log', 'echo "$*" >> "$here/ps.log"\nexec ' + shellQuote(PS) + ' "$@"');
  // `ps-start-hangs` answers every read as `ps` does, but never the read of a leader's start time.
  // `unready` records its group and runs until killed, and never starts the child that would put
  // it up, so a caller never finds it up.
  fixture(directory, 'ps-start-hangs', 'case " $* " in *" -o lstart= "*) exec /usr/bin/tail -f "$here/ps-hold" ;; esac\nexec ' + shellQuote(PS) + ' "$@"');
  fixture(directory, 'unready', 'echo $$ > "$here/group.$1"\nexec /usr/bin/tail -f "$here/hold"');
  // `zombied` starts a process that leaves the group, holds the command's output open until
  // killed, and parents a child it never reaps, which joins the group and exits there. So the
  // group holds that zombie until the process is killed. `zombied` exits 3 once the caller writes
  // `release`.
  const parent = [
    'setpgrp(0, 0) or die "leaving: $!";',
    'open my $pid, ">", "$ARGV[0]/parent.pid" or die; print $pid $$; close $pid;',
    'my $child = fork // die "fork: $!";',
    'if (!$child) { setpgrp(0, $ARGV[1]) or die "joining: $!"; open my $joined, ">", "$ARGV[0]/joined" or die; close $joined; exit 0; }',
    '1 until -e "$ARGV[0]/joined";',
    'open my $ready, ">", "$ARGV[0]/zombie.ready" or die; close $ready;',
    'exec "/usr/bin/tail", "-f", "$ARGV[0]/hold";',
  ].join(' ');
  fixture(directory, 'zombied', [
    `/usr/bin/perl -e '${parent}' "$here" $$ &`,
    'while [ ! -f "$here/zombie.ready" ]; do :; done',
    'echo $$ > "$here/group.$1"',
    'echo $$ > "$here/child.$1"',
    'while [ ! -f "$here/release" ]; do :; done',
    'exit 3',
  ].join('\n'));
  // `lingering` is `leaving` that exits only once the caller writes `release`.
  fixture(directory, 'lingering', `echo $$ > "$here/group.$1"\n${child}\nwhile [ ! -f "$here/release" ]; do :; done\nexit 0`);
  // `escaping` starts a process that leaves the group at once and holds the command's output open
  // until killed, and a child as `command` does, and exits 3 once the caller writes `release`,
  // leaving the child in its group.
  const holder = 'setpgrp(0, 0) or die "leaving: $!"; open my $ready, ">", "$ARGV[0]/escaped" or die; close $ready; exec "/usr/bin/tail", "-f", "$ARGV[0]/hold";';
  fixture(directory, 'escaping', [
    `/usr/bin/perl -e '${holder}' "$here" &`,
    'while [ ! -f "$here/escaped" ]; do :; done',
    'echo $$ > "$here/group.$1"',
    child,
    'while [ ! -f "$here/release" ]; do :; done',
    'exit 3',
  ].join('\n'));
  // `joining` is `command` with a joiner beside its child: a process that leaves the group at once,
  // waits until the caller's directory holds `go-join`, and then puts a process of its own into the
  // group, which runs until killed. Each stand-in below writes `go-join` inside one read of group 1
  // and answers that read once the process has joined: `ps-join` inside each read of the group's
  // states and wait statuses, which is the cleanup's confirmation, but the first, so after its
  // first kill;
  // `ps-late` inside the read of the group's states the cleanup makes last before that kill,
  // answering it as the table stood before the join; `ps-join-fails` inside the confirmation's
  // first read, which it then fails as `ps` fails.
  //
  // The joined process says it has joined by `joined.pid`, which it writes whole under another
  // name and renames, so the file holds its pid from the moment it can be seen. It then holds
  // until its caller has ended, so the cleanup's kill always lands straight after it says so.
  // Written in place, the file could be seen before it held the pid, and a kill in between would
  // leave it empty: `Number('')` is 0, which names the test's own process group to signal 0.
  const joiner = [
    'my ($here, $group, $caller, $reaped) = @ARGV;',
    'setpgrp(0, 0) or die "leaving: $!";',
    'open my $ready, ">", "$here/joiner.ready" or die; close $ready;',
    '1 until -e "$here/go-join";',
    'my $pid = fork // die "fork: $!";',
    'if (!$pid) {',
    '  setpgrp(0, $group) or die "joining: $!";',
    '  open my $file, ">", "$here/joined.pid.tmp" or die; print $file $$; close $file;',
    '  rename "$here/joined.pid.tmp", "$here/joined.pid" or die;',
    '  1 while kill 0, $caller;',
    '  exec "/usr/bin/tail", "-f", "$here/hold";',
    '}',
    'waitpid($pid, 0); if (defined $reaped) { open my $mark, ">", "$here/$reaped" or die; close $mark; }',
  ].join(' ');
  fixture(directory, 'joining', [
    'echo $$ > "$here/group.$1"',
    "(trap '' TERM; exec /usr/bin/tail -f \"$here/hold\") &",
    'echo $! > "$here/child.$1.tmp"',
    "while kill -0 $! 2>/dev/null && ! /bin/ps -o ucomm= -p $! | /usr/bin/grep -qx 'tail *'; do :; done",
    `/usr/bin/perl -e '${joiner}' "$here" $$ $PPID \${RIGGER_REAP_MARK:+"$RIGGER_REAP_MARK"} &`,
    'while [ ! -f "$here/joiner.ready" ]; do :; done',
    '/bin/mv "$here/child.$1.tmp" "$here/child.$1"',
    'wait',
  ].join('\n'));
  fixture(directory, 'ps-join', [
    'case " $* " in',
    '  *" -g $(/bin/cat "$here/group.1") -o pid=,stat=,xstat= "*)',
    '    /bin/mkdir "$here/confirming" 2>/dev/null || { : > "$here/go-join"; while [ ! -f "$here/joined.pid" ]; do :; done; } ;;',
    'esac',
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n'));
  fixture(directory, 'ps-join-fails', [
    'case " $* " in *" -g $(/bin/cat "$here/group.1") -o pid=,stat=,xstat= "*)',
    '  /bin/mkdir "$here/failed" 2>/dev/null && { : > "$here/go-join"; while [ ! -f "$here/joined.pid" ]; do :; done; echo "ps: the test refuses this read" >&2; exit 2; } ;;',
    'esac',
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n'));
  fixture(directory, 'ps-late', [
    'if [ "$1 $2 $3 $4" = "-g $(/bin/cat "$here/group.1") -o pid=,stat=" ] && /bin/mkdir "$here/late" 2>/dev/null; then',
    '  table=$(' + shellQuote(PS) + ' "$@")',
    '  : > "$here/go-join"',
    '  while [ ! -f "$here/joined.pid" ]; do :; done',
    '  printf "%s\\n" "$table"',
    '  exit 0',
    'fi',
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n'));
  fixture(directory, 'joining-reaped', 'export RIGGER_REAP_MARK=joiner.reaped\nexec "$here/joining" "$@"');
  fixture(directory, 'ps-join-reaped', [
    'case " $* " in *" -g $(/bin/cat "$here/group.1") -o pid=,stat=,xstat= "*)',
    '  if /bin/mkdir "$here/first-confirmation" 2>/dev/null; then',
    '    : > "$here/go-join"',
    '    while [ ! -f "$here/joined.pid" ]; do :; done',
    '    echo "first confirmation failed: $*" >> "$here/ps-reaped.log"',
    '    echo "ps: first confirmation failed" >&2',
    '    exit 2',
    '  fi',
    '  while [ ! -f "$here/joiner.reaped" ]; do :; done',
    '  ' + shellQuote(PS) + ' "$@" | /usr/bin/tee -a "$here/ps-reaped.log"',
    '  exit 0 ;;',
    'esac',
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n'));
  // `ps-hides` answers every read of group 1's that the census and the kill make, those that
  // begin `-ww` or read parents, leaving out the row of group 1's child.
  for (const [name, target] of [['ps-logged-reaped', 'ps-join-reaped'], ['ps-logged-fails', 'ps-status-fails'], ['ps-logged-join', 'ps-join']]) {
    fixture(directory, name, [
      'error="$here/ps-error.$$"',
      'answer=$("$here/' + target + '" "$@" 2>"$error")',
      'status=$?',
      'failure=$(/bin/cat "$error")',
      '/bin/rm -f "$error"',
      'printf "READ %s\nSTATUS %s\n" "$*" "$status" >> "$here/ps-reads.log"',
      '[ -z "$answer" ] || printf "%s\n" "$answer" | /usr/bin/sed "s/^/OUT /" >> "$here/ps-reads.log"',
      '[ -z "$failure" ] || printf "%s\n" "$failure" | /usr/bin/sed "s/^/ERR /" >> "$here/ps-reads.log"',
      '[ -z "$answer" ] || printf "%s\n" "$answer"',
      '[ -z "$failure" ] || printf "%s\n" "$failure" >&2',
      'exit "$status"',
    ].join('\n'));
  }
  fixture(directory, 'ps-hides', [
    'case " $* " in *" -g $(/bin/cat "$here/group.1" 2>/dev/null) "*)',
    '  case " $* " in *" -ww "*|*ppid=*) ' + shellQuote(PS) + ' "$@" | /usr/bin/awk -v child="$(/bin/cat "$here/child.1")" \'$1 != child\'; exit 0 ;; esac ;;',
    'esac',
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n'));
  // `quitting` is a command whose child exits 0 once the caller's directory holds `go`, and which
  // never reaps that child. It is perl, because in one run by hand with `/bin/sh` on macOS 27.0 on
  // 2026-09-28, the child of a shell `SIGSTOP` held that exited left no zombie behind.
  const quitter = [
    'my ($here, $label) = @ARGV;',
    'my $child = fork // die "fork: $!";',
    'if (!$child) { 1 until -e "$here/go"; exit 0; }',
    'open my $group, ">", "$here/group.$label" or die; print $group $$; close $group;',
    'open my $pid, ">", "$here/child.$label.tmp" or die; print $pid $child; close $pid;',
    'rename "$here/child.$label.tmp", "$here/child.$label" or die;',
    'select undef, undef, undef, undef;',
  ].join(' ');
  fixture(directory, 'quitting', `exec /usr/bin/perl -e '${quitter}' "$here" "$1"`);
  // Stand-ins for `ps` that answer every read as `ps` does but a read of group 1's that begins
  // `-ww`, which only the census makes. `ps-quit` answers the census's last read of states as the
  // table stood, having first had group 1's child exit on its own inside that read: it tells the
  // child to go, resumes it, and waits until it is a zombie. `ps-partial` answers each such read
  // leaving out the row of group 1's child. `ps-silent` answers each exiting 1 and printing nothing.
  const census = (answer) => [
    'group=$(/bin/cat "$here/group.1" 2>/dev/null)',
    `case " $* " in *" -ww -g $group "*) ${answer} ;; esac`,
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n');
  fixture(directory, 'ps-quit', census([
    'case "$*" in *command=*) : > "$here/commanded" ;; esac',
    'case "$*" in *stat=*) [ -f "$here/commanded" ] && /bin/mkdir "$here/told" 2>/dev/null && {',
    '  table=$(' + shellQuote(PS) + ' "$@")',
    '  child=$(/bin/cat "$here/child.1")',
    '  : > "$here/go"',
    '  kill -s CONT "$child"',
    '  until /bin/ps -o stat= -p "$child" | /usr/bin/grep -q "^Z"; do :; done',
    '  printf "%s\\n" "$table"',
    '  exit 0',
    '} ;; esac',
  ].join('\n')));
  fixture(directory, 'ps-partial', census([
    ': > "$here/hidden"',
    shellQuote(PS) + ' "$@" | /usr/bin/awk -v child="$(/bin/cat "$here/child.1")" \'$1 != child\'',
    'exit 0',
  ].join('\n')));
  fixture(directory, 'ps-silent', census(': > "$here/silenced"; exit 1'));
  // `ps-gone` answers the first read of group 1's child's name as `ps` answers one of a pid no
  // process holds: it exits 1 and prints nothing.
  fixture(directory, 'ps-gone', [
    'case " $* " in *" -p $(/bin/cat "$here/child.1" 2>/dev/null) -o ucomm= "*) /bin/mkdir "$here/gone" 2>/dev/null && exit 1 ;; esac',
    'exec ' + shellQuote(PS) + ' "$@"',
  ].join('\n'));
  if (options.ps || options.commands) finishFixtureWarmBatch(directory);
}

// Host reason: OS behaviour; the fixture measures real shell preparation, process-table answers or readiness before the subject runs.
// Its claim depends on no decision Rigger makes.
test('the ordinary two-group caller warms only the command fixture it runs', async (t) => {
  const directory = scratch(t);
  fixtures(directory, { ending: 'exit 1', sink: 'named', groups: true });
  const expected = process.env.RIGGER_779_TRACE === '1' ? ['.rigger779-trace', 'command', 'hold', 'ps-hold'] : ['command', 'hold', 'ps-hold'];
  assert.deepEqual(readdirSync(directory).sort(), expected);
});

for (const [name, script, error] of [
  ['returned failure', '#!/bin/sh\nexit 7\n', /warming fixtures/],
  ['failed launch', '#!/no-such-rigger779-interpreter\n', /ENOENT/],
]) {
  // Host reason: OS behaviour; the fixture measures real shell preparation, process-table answers or readiness before the subject runs.
  // Its claim depends on no decision Rigger makes.
  test(`a selected fixture warm ${name} stops before a caller starts`, (t) => {
    const directory = scratch(t);
    beginFixtureWarmBatch(directory);
    const path = fixture(directory, 'warm-control', '');
    writeFileSync(path, script);
    assert.throws(() => finishFixtureWarmBatch(directory), error);
    assert.equal(existsSync(join(directory, 'caller.mjs')), false);
  });
}

// Host reason: OS behaviour; the fixture measures real shell preparation, process-table answers or readiness before the subject runs.
// Its claim depends on no decision Rigger makes.
test('the fixture observer records returned shell readiness commands before a caller can be ready', ENDS_WITHIN, async (t) => {
  const diagnostics = [];
  const originalDiagnostic = t.diagnostic.bind(t);
  t.diagnostic = (message) => { diagnostics.push(message); originalDiagnostic(message); };
  t.after(() => assert.ok(diagnostics.some((message) => message.includes('"event":"fixture.shell"')), 'the shell trace was not retained in the test original'));
  t.after(() => assert.ok(diagnostics.some((message) => message.includes('"event":"caller.trace"') && message.includes('groups.ready')), 'the passing caller trace was not retained in the test original'));
  t.after(() => assert.ok(diagnostics.some((message) => message.includes('"event":"caller.trace"') && message.includes('go.check')), 'the passing caller go checks were not retained in the test original'));
  const previous = process.env.RIGGER_779_TRACE;
  process.env.RIGGER_779_TRACE = '1';
  try {
    const { directory } = await endCaller(t, { ending: 'exit 0', sink: 'named', groups: true });
    const observed = readFileSync(join(directory, 'fixture.trace'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
    for (const command of ['/bin/ps', '/usr/bin/grep', '/bin/mv']) {
      assert.ok(observed.some(({ command: ran, status }) => ran === command && status === 0), `${command} did not return success before readiness`);
    }
    assert.deepEqual([...new Set(observed.filter(({ command }) => command === '/bin/ps').map(({ label }) => label))].sort(), ['1', '2']);
    assert.match(readFileSync(join(directory, 'ps.stdout'), 'utf8'), /tail/, 'the process-table answer was not retained beside its raw status');
    const shell = readFileSync(join(directory, 'fixture.commands'), 'utf8');
    assert.match(shell, /^entry\t\d+\tcommand\t.*\/bin\/mv/m, 'the marker move has no timed entry');
    assert.match(shell, /^return\t\d+\tcommand\t.*\/bin\/mv[^\t]*\t0\t/m, 'the marker move has no timed return');
  } finally {
    if (previous === undefined) delete process.env.RIGGER_779_TRACE;
    else process.env.RIGGER_779_TRACE = previous;
  }
});

// Host reason: OS behaviour; the fixture measures real shell preparation, process-table answers or readiness before the subject runs.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit records the named survivor before handing the group back to its caller
test('a matching grep reaches the child marker even when the preceding ps exits nonzero', ENDS_WITHIN, async (t) => {
  const previousTrace = process.env.RIGGER_779_TRACE;
  const previousStatus = process.env.RIGGER_779_PS_STATUS;
  process.env.RIGGER_779_TRACE = '1';
  process.env.RIGGER_779_PS_STATUS = '1';
  try {
    const { directory, status, signal, processes } = await endCaller(t, { ending: 'exit 0', sink: 'named', groups: true });
    assert.deepEqual({ status, signal }, { status: 0, signal: null });
    await assertNoneAlive(directory);
    assert.deepEqual(kills(streamOf(directory)), byPid(processes));
    const observed = readFileSync(join(directory, 'fixture.trace'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
    for (const label of ['1', '2']) {
      assert.ok(observed.some(({ command, status: code, label: seen }) => command === '/bin/ps' && code === 1 && seen === label), `ps did not return status 1 for group ${label}`);
      assert.ok(observed.some(({ command, status: code, label: seen }) => command === '/usr/bin/grep' && code === 0 && seen === label), `grep did not match for group ${label}`);
      assert.ok(observed.some(({ command, status: code, label: seen }) => command === '/bin/mv' && code === 0 && seen === label), `the marker move failed for group ${label}`);
    }
  } finally {
    if (previousTrace === undefined) delete process.env.RIGGER_779_TRACE;
    else process.env.RIGGER_779_TRACE = previousTrace;
    if (previousStatus === undefined) delete process.env.RIGGER_779_PS_STATUS;
    else process.env.RIGGER_779_PS_STATUS = previousStatus;
  }
});

// Host reason: OS behaviour; the fixture measures real shell preparation, process-table answers or readiness before the subject runs.
// Its claim depends on no decision Rigger makes.
test('a real no-match process-table read retains its raw status and empty output', (t) => {
  const directory = scratch(t);
  const previousTrace = process.env.RIGGER_779_TRACE;
  const originalWrite = process.stderr.write;
  const captured = [];
  process.env.RIGGER_779_TRACE = '1';
  process.stderr.write = function (chunk, ...rest) { captured.push(String(chunk)); return originalWrite.call(this, chunk, ...rest); };
  try {
    assert.deepEqual(running(`${directory}/not-running`), []);
    const records = captured.flatMap((chunk) => chunk.split('\n').filter(Boolean).map(JSON.parse));
    assert.ok(records.some(({ event, command, status, stdout, error }) => event === 'sync-command.returned' && command === '/usr/bin/pgrep' && status === 1 && stdout === '' && error === null), 'the real no-match read lost its status, output, or spawn result');
  } finally {
    process.stderr.write = originalWrite;
    if (previousTrace === undefined) delete process.env.RIGGER_779_TRACE;
    else process.env.RIGGER_779_TRACE = previousTrace;
  }
});

/**
 * Runs the caller in a scratch directory under `options`, sends it `signal` once it is ready,
 * where one is given, and answers how it ended and what it left. `inspect`, where given, is handed
 * the directory once the caller is ready and before it ends, and what it answers is `seen`. So is
 * `whileHeard`, once the caller has said `heard` on its standard output, and what it answers is
 * `heard`. Then, where `again` names a signal, the caller is sent it; and where it does not, the
 * test writes `go`. `took` is how many milliseconds passed from the signal to the caller's end. Where `stuck` is set, the caller's standard error is a pipe nothing drains,
 * and what it wrote there is not read.
 */
async function endCaller(t, options, { signal, again, refusing = false, inspect, whileHeard, stuck = false } = {}) {
  const directory = scratch(t);
  const tracing779 = process.env.RIGGER_779_TRACE === '1';
  const report779 = (event, fields = {}) => {
    if (tracing779) t.diagnostic(JSON.stringify({ at: Date.now(), event, ...fields }));
  };
  if (tracing779) t.signal.addEventListener('abort', () => {
    if (!existsSync(directory)) return;
    const contents = (name) => existsSync(join(directory, name)) ? readFileSync(join(directory, name), 'utf8') : null;
    report779('test.aborted', { entries: readdirSync(directory), caller: contents('trace.1'), fixture: contents('fixture.trace'), commands: contents('fixture.commands') });
  }, { once: true });
  report779('scratch.created', { directory });
  report779('fixtures.start');
  if (process.env.RIGGER_779_FORCE === '1') process.env.RIGGER_779_FORCE_GROUPS = options.groups ? '1' : '0';
  fixtures(directory, options);
  report779('fixtures.returned');
  if (options.markWait) {
    // The signal tests observe the shell after bare wait and before cleanup's kill.
    const path = join(directory, 'command');
    const command = readFileSync(path, 'utf8');
    assert.equal(command.split('\nwait\n').length, 2);
    writeFileSync(path, command.replace('\nwait\n', '\nwait\n: > "$here/wait-returned.$1"\n'));
  }
  if (refusing) {
    // The state directory exists and takes no file, so the sink refuses every append.
    mkdirSync(join(directory, 'state'));
    chmodSync(join(directory, 'state'), 0o555);
  }
  const caller = join(directory, 'caller.mjs');
  writeFileSync(caller, CALLER);
  report779('caller.spawn.start');
  const run = spawn(process.execPath, [caller, directory, JSON.stringify(options)], { stdio: ['ignore', 'pipe', stuck ? undrained(t, directory).writer : 'pipe'] });
  report779('caller.spawn.returned', { pid: run.pid });
  let stdout = '';
  let stderr = '';
  run.stderr?.on('data', (chunk) => { stderr += chunk; });
  run.stderr?.on('data', (chunk) => report779('caller.stderr.chunk', { bytes: chunk.length, cumulative: stderr.length, stderr }));
  const ready = new Promise((resolve) => {
    run.stdout.on('data', (chunk) => {
      stdout += chunk;
      report779('caller.stdout.chunk', { bytes: chunk.length, stdout, ready: stdout.includes('ready\n'), heard: stdout.includes('heard\n') });
      if (stdout.includes('ready\n')) resolve();
    });
  });
  let closed = false;
  const ended = once(run, 'close').finally(() => { closed = true; });
  report779('caller.ready-or-close.start');
  await Promise.race([ready, ended]);
  report779('caller.ready-or-close.returned', { closed, stdout });
  // What the process table says of each process, read while the caller still holds them. A caller
  // that ended without saying `ready` holds none, and is sent nothing.
  report779('described.start', { reached: options.groups && !closed });
  const processes = options.groups && !closed ? described(directory) : [];
  report779('described.returned', { count: processes.length });
  const seen = inspect?.(directory);
  let heard;
  const signalled = performance.now();
  report779('first-signal.start', { signal, closed });
  if (signal !== undefined && !closed) process.kill(run.pid, signal);
  report779('first-signal.returned');
  // A caller that ends without saying `heard` ends the wait, and the test then reads how it ended.
  if (whileHeard !== undefined) {
    report779('heard-wait.start');
    let heardChecks = 0;
    const stillWaitingForHeard = () => {
      const check = ++heardChecks;
      try {
        const heardNow = stdout.includes('heard\n');
        const waiting = !heardNow && !closed;
        report779('heard.check', { check, heard: heardNow, closed: heardNow ? null : !waiting, waiting });
        return waiting;
      } catch (error) {
        report779('heard.check.error', { check, code: error.code ?? null, message: error.message });
        throw error;
      }
    };
    while (stillWaitingForHeard()) await turn(t);
    report779('heard-wait.returned', { closed, stdout });
    heard = whileHeard(directory);
    report779('heard-callback.returned');
  }
  report779('second-signal-or-go.start', { again, closed });
  if (again !== undefined && !closed) process.kill(run.pid, again);
  else if (signal === undefined || whileHeard !== undefined) writeFileSync(join(directory, 'go'), '');
  report779('second-signal-or-go.returned');
  report779('caller.close.start');
  const [status, killedBy] = await ended;
  report779('caller.close.returned', { status, killedBy });
  if (tracing779) {
    const callerTrace = join(directory, 'trace.1');
    report779('caller.trace', { directory, trace: existsSync(callerTrace) ? readFileSync(callerTrace, 'utf8') : null });
    const shell = join(directory, 'fixture.trace');
    const ps = join(directory, 'ps.stdout');
    const commands = join(directory, 'fixture.commands');
    const cat = join(directory, 'cat.stdout');
    report779('fixture.shell', { directory, trace: existsSync(shell) ? readFileSync(shell, 'utf8') : null, psStdout: existsSync(ps) ? readFileSync(ps, 'utf8') : null, commands: existsSync(commands) ? readFileSync(commands, 'utf8') : null, catStdout: existsSync(cat) ? readFileSync(cat, 'utf8') : null });
  }
  return { directory, processes, seen, heard, status, signal: killedBy, stderr, took: performance.now() - signalled };
}

/** The pids a caller's two commands recorded: each group's leader and its `tail`. */
function processesOf(directory, labels = [1, 2]) {
  return labels.flatMap((label) => [
    { pid: Number(read(directory, `group.${label}`)) },
    { pid: Number(read(directory, `child.${label}`)) },
  ]);
}

const { occupied, groupProbePositions } = groupProbe(trace779, (pid, signal) => process.kill(pid, signal));

/**
 * Whether both of a caller's groups are empty, waiting, a turn of the event loop at a time, until
 * they are or `within` milliseconds have passed. A killed leader is a zombie until whatever
 * inherits it from the caller reaps it, so the wait is on the group emptying.
 */
async function emptied(directory, labels = [1, 2], within = 10_000) {
  trace779('groups.empty.start', { directory, labels, within });
  const groups = labels.map((label) => Number(read(directory, `group.${label}`)));
  groups.forEach((group, index) => groupProbePositions.set(group, { index, total: groups.length }));
  const deadline = Date.now() + within;
  while (groups.some(occupied) && Date.now() < deadline) await new Promise((resolve) => setImmediate(resolve));
  trace779('groups.empty.final-read', { directory, labels });
  return !groups.some(occupied);
}

/** Every process a caller's two commands recorded is dead, and both groups are empty. */
async function assertNoneAlive(directory, labels = [1, 2]) {
  trace779('assert.none.start', { directory, labels });
  assert.equal(await emptied(directory, labels), true, 'a process of one of the caller\'s groups is alive');
  trace779('assert.none.groups-empty', { directory, labels });
  for (const { pid } of processesOf(directory, labels)) assert.equal(alive(pid), false, `process ${pid} is alive`);
  trace779('assert.none.returned', { directory, labels });
}

/**
 * What `ps` reads as each recorded process's name and command line, read by the test before the
 * caller ends, so the record is compared with the process table and not with the adapter's census.
 */
function described(directory) {
  trace779('processes.described.start', { directory });
  return processesOf(directory).map(({ pid }) => ({
    ...(() => { trace779('processes.name.start', { pid }); return {}; })(),
    pid,
    name: spawnSync('/bin/ps', ['-o', 'ucomm=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trimEnd(),
    ...(() => { trace779('processes.name.returned', { pid }); return {}; })(),
    ...(() => { trace779('processes.command.start', { pid }); return {}; })(),
    cmd: spawnSync('/bin/ps', ['-ww', '-o', 'command=', '-p', String(pid)], { encoding: 'utf8', env: { LC_ALL: 'C.UTF-8' } }).stdout.trimEnd(),
    ...(() => { trace779('processes.command.returned', { pid }); return {}; })(),
  }));
}

/** The kill events in `events`, as the pid, name and command line each names, in pid order. */
const kills = (events) => events
  .filter(({ event }) => event === 'survivor.killed')
  .map(({ pid, name, cmd }) => ({ pid, name, cmd }))
  .sort((one, other) => one.pid - other.pid);

/** `processes` in pid order. */
const byPid = (processes) => [...processes].sort((one, other) => one.pid - other.pid);

/** The events in a named sink's stream in `directory`, or none where it holds no stream. */
const streamOf = (directory) => (existsSync(streamPath(join(directory, 'state'))) ? readEvents(join(directory, 'state')) : []);

/** Every line of `stderr` that is one JSON event, read back as that event. */
const eventLines = (stderr) => stderr.split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));

/** Each event the cleanup wrote to standard error as unrecorded, read back with its fields. */
const unrecordedIn = (stderr) => stderr.split('\n')
  .map((line) => /^(survivor\.killed|group\.killed) (\{.*\}): /.exec(line))
  .filter(Boolean)
  .map(([, event, fields]) => ({ event, ...JSON.parse(fields) }));

// Items 1 to 21: every ending in which the caller's code still runs.

for (const ending of ['exit 0', 'exit 1']) {
  const status = Number(ending.split(' ')[1]);
  // Host reason: OS behaviour; check the native process ending and the actual groups left after delivery.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`a caller holding two groups that calls process.exit(${status}) leaves no process of either alive, exits ${status}, and records each kill`, ENDS_WITHIN, async (t) => {
    trace779('target.start', { mode: `exit ${status}`, deadline: Date.now() + ENDS_WITHIN.timeout });
    const { directory, processes, status: exited, signal, stderr } = await endCaller(t, { ending, sink: 'named', groups: true });

    trace779('assert.signal.start', { mode: `exit ${status}` });
    assert.equal(signal, null, stderr);
    trace779('assert.signal.returned', { mode: `exit ${status}` });
    trace779('assert.status.start', { mode: `exit ${status}` });
    assert.equal(exited, status, stderr);
    trace779('assert.status.returned', { mode: `exit ${status}` });
    await assertNoneAlive(directory);
    trace779('assert.kills.start', { mode: `exit ${status}` });
    assert.deepEqual(kills(streamOf(directory)), byPid(processes));
    trace779('assert.kills.returned', { mode: `exit ${status}` });
  });
}

// A caller with signal listeners of its own. Whatever they are, the cleanup runs before the caller
// ends, and the caller ends as those listeners alone would have ended it.

/**
 * Listeners a caller adds for `SIGTERM`, each as the code that adds it and where: before the
 * caller's first group, or once its groups are up.
 */
const LISTENERS = [
  {
    title: 'a `once` listener added before its first group, which says `heard` and exits 3 once the test says `go`',
    before: "process.once('SIGTERM', async () => { process.stdout.write('heard\\n'); while (tracedGo('listener')) await turn(); process.exit(3); });",
    heard: true,
  },
  {
    title: 'a listener added after its groups, which removes every listener and raises the signal again',
    after: "process.on('SIGTERM', () => { process.removeAllListeners('SIGTERM'); process.kill(process.pid, 'SIGTERM'); });",
  },
  {
    title: 'a listener put ahead of every other after its groups, which removes every listener and raises the signal again',
    after: "process.prependListener('SIGTERM', () => { process.removeAllListeners('SIGTERM'); process.kill(process.pid, 'SIGTERM'); });",
  },
  {
    title: 'a listener added after its groups, which raises the signal again only where it is the one listener left',
    after: "process.on('SIGTERM', function onTerm() { if (process.listeners('SIGTERM').length === 1) { process.removeListener('SIGTERM', onTerm); process.kill(process.pid, 'SIGTERM'); } });",
  },
];

for (const { title, before, after, heard } of LISTENERS) {
  // Host reason: OS behaviour; check the native process ending and the actual groups left after delivery.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`a caller holding two groups, with ${title}, ends on SIGTERM as it does holding none, with no process of either alive and each kill recorded`, ENDS_WITHIN, async (t) => {
    trace779('target.start', { mode: title, deadline: Date.now() + ENDS_WITHIN.timeout });
    const extra = { signal: 'SIGTERM', whileHeard: heard ? () => true : undefined };
    trace779('control.start', { mode: title });
    const expected = await endCaller(t, { ending: 'wait', sink: 'named', groups: false, before, after }, extra);
    trace779('control.returned', { mode: title, status: expected.status, signal: expected.signal });

    trace779('two-groups.start', { mode: title });
    const { directory, processes, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, before, after }, extra);

    trace779('assert.status-signal.start', { mode: title });
    assert.deepEqual({ status, signal }, { status: expected.status, signal: expected.signal }, stderr);
    trace779('assert.status-signal.returned', { mode: title });
    await assertNoneAlive(directory);
    trace779('assert.kills.start', { mode: title });
    assert.deepEqual(kills(streamOf(directory)), byPid(processes));
    trace779('assert.kills.returned', { mode: title });
  });
}

// Host reason: OS behaviour; a signal listener keeps the real caller alive for another dispatch.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit records the named survivor before handing the group back to its caller
test('a caller whose own listener keeps it running past a first SIGTERM, and starts a third group, leaves none of the three alive after a second', ENDS_WITHIN, async (t) => {
  trace779('target.start', { mode: 'third group', deadline: Date.now() + ENDS_WITHIN.timeout });
  // At the first signal the listener starts group 3 and says `heard`. At the second, it removes
  // every listener and raises the signal again.
  const after = [
    'let heard = 0;',
    "process.on('SIGTERM', async () => {",
    '  heard += 1;',
    "  if (heard === 1) { await start(3); process.stdout.write('heard\\n'); return; }",
    "  process.removeAllListeners('SIGTERM');",
    "  process.kill(process.pid, 'SIGTERM');",
    '});',
  ].join('\n');
  const third = (directory) => [Number(read(directory, 'group.3')), Number(read(directory, 'child.3'))];

  const { directory, heard, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, after }, { signal: 'SIGTERM', whileHeard: third, again: 'SIGTERM' });

  trace779('assert.signal.start', { mode: 'third group' });
  assert.equal(signal, 'SIGTERM', stderr);
  trace779('assert.signal.returned', { mode: 'third group' });
  await assertNoneAlive(directory);
  const [group, child] = heard;
  const deadline = Date.now() + 10_000;
  trace779('assert.third-group-empty.start', { group, deadline });
  while (occupied(group) && Date.now() < deadline) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(occupied(group), false, 'a process of the third group is alive');
  trace779('assert.third-group-empty.returned', { group });
  trace779('assert.third-child-dead.start', { child });
  assert.equal(alive(child), false, `process ${child} is alive`);
  trace779('assert.third-child-dead.returned', { child });
  trace779('assert.third-kill.start', { child });
  assert.ok(streamOf(directory).some(({ pid }) => pid === child), 'the third group\'s child was not recorded as killed');
  trace779('assert.third-kill.returned', { child });
});

/**
 * The status and standard error of a caller that ends as `ending` with no group started, its
 * scratch directory's path in standard error read as `<directory>`.
 */
async function control(t, ending) {
  const { directory, status, stderr } = await endCaller(t, { ending, sink: 'named', groups: false });
  return { status, stderr: stderr.replaceAll(directory, '<directory>') };
}

for (const [ending, message] of [['throw', 'the caller threw this'], ['reject', 'the caller rejected this']]) {
  // Host reason: OS behaviour; check the native process ending and the actual groups left after delivery.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`a caller holding two groups that ends on an unhandled ${ending} leaves no process of either alive, ends with Node's status and report, and records each kill`, ENDS_WITHIN, async (t) => {
    trace779('target.start', { mode: ending, deadline: Date.now() + ENDS_WITHIN.timeout });
    trace779('control.start', { mode: ending });
    const expected = await control(t, ending);
    trace779('control.returned', { mode: ending, status: expected.status });
    trace779('assert.control-status.start', { mode: ending });
    assert.notEqual(expected.status, 0, 'Node gave the control run a zero status');
    trace779('assert.control-status.returned', { mode: ending });
    trace779('assert.control-report.start', { mode: ending });
    assert.match(expected.stderr, new RegExp(message));
    trace779('assert.control-report.returned', { mode: ending });

    trace779('two-groups.start', { mode: ending });
    const { directory, processes, status, signal, stderr } = await endCaller(t, { ending, sink: 'named', groups: true });

    trace779('assert.signal.start', { mode: ending });
    assert.equal(signal, null, stderr);
    trace779('assert.signal.returned', { mode: ending });
    trace779('assert.status.start', { mode: ending });
    assert.equal(status, expected.status, stderr);
    trace779('assert.status.returned', { mode: ending });
    trace779('assert.report.start', { mode: ending });
    assert.ok(stderr.replaceAll(directory, '<directory>').startsWith(expected.stderr), `Node's report did not reach standard error whole:\n${stderr}`);
    trace779('assert.report.returned', { mode: ending });
    await assertNoneAlive(directory);
    trace779('assert.kills.start', { mode: ending });
    assert.deepEqual(kills(streamOf(directory)), byPid(processes));
    trace779('assert.kills.returned', { mode: ending });
  });
}

for (const name of HANDLED) {
  // Host reason: OS behaviour; check the native process ending and the actual groups left after delivery.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`a caller holding two groups that receives ${name} leaves no process of either alive, ends reporting ${name}, and records each kill`, ENDS_WITHIN, async (t) => {
    const { directory, processes, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true }, { signal: name });

    assert.equal(signal, name, `status ${status}: ${stderr}`);
    await assertNoneAlive(directory);
    assert.deepEqual(kills(streamOf(directory)), byPid(processes));
  });
}

// Items 22 and 23: the handled signals, and the ones left out, tied to what Node and the OS answer.

/**
 * A Node process that says `ready`, answers each line on its standard input with `pong`, and,
 * where `listen` holds, has a listener for the signal it is given as its argument that says
 * `heard` and exits 0. A listener Node refuses is answered `refused` and exit 9.
 */
const probe = (listen) => [
  listen
    ? "try { process.on(process.argv[1], () => { process.stdout.write('heard\\n'); process.exit(0); }); } catch { process.stdout.write('refused\\n'); process.exit(9); }"
    : '',
  "process.stdin.on('data', () => process.stdout.write('pong\\n'));",
  "process.stdout.write('ready\\n');",
].join('\n');

/**
 * What Node and the OS make of `name` sent to a Node process: `ended` by a signal, with which;
 * `exited`, with its status and what it said; `refused`, where Node refused the listener; or
 * `survived`, where the process still answered after the signal, or was stopped by it.
 *
 * A process that answers two pings sent after the signal has taken it: the kernel acts on a
 * signal before the process next runs its own code.
 *
 * The probe is ended and reaped by `t`'s own teardown, whether the test passes or fails.
 */
async function answer(t, name, { listen = false, flags = [] } = {}) {
  const child = spawn(process.execPath, [...flags, '-e', probe(listen), name], { stdio: ['pipe', 'pipe', 'ignore'] });
  let out = '';
  child.stdout.on('data', (chunk) => { out += chunk; });
  // A ping to a process the signal ended is refused, and how it ended is read from its close.
  child.stdin.on('error', () => {});
  let ended;
  const closed = once(child, 'close').then(([status, signal]) => { ended = { status, signal }; });
  t.after(async () => {
    if (ended === undefined) child.kill('SIGKILL');
    await closed;
  });
  while (!out.includes('ready\n') && ended === undefined) await turn(t);
  if (ended === undefined) {
    process.kill(child.pid, name);
    child.stdin.write('ping\n');
  }
  let pinged = 1;
  const state = () => spawnSync('/bin/ps', ['-o', 'stat=', '-p', String(child.pid)], { encoding: 'utf8' }).stdout;
  let outcome;
  while (outcome === undefined) {
    const pongs = out.split('pong\n').length - 1;
    if (ended !== undefined) outcome = ended;
    else if (pongs >= 2 || state().startsWith('T')) outcome = 'survived';
    else if (pongs === pinged) {
      child.stdin.write('ping\n');
      pinged += 1;
    } else await turn(t);
  }
  if (outcome === 'survived') child.kill('SIGKILL');
  await closed;
  if (outcome === 'survived') return { survived: true };
  if (out.includes('refused')) return { refused: true };
  if (outcome.signal !== null) return { ended: outcome.signal };
  return { exited: outcome.status, heard: out.includes('heard') };
}

// Host reason: OS behaviour; native Node signal defaults and listener registration are observed directly.
// Its claim depends on no decision Rigger makes.
test('every signal the exit cleanup handles ends a Node process that has no listener by that signal, and runs a listener where one is given', ENDS_WITHIN, async (t) => {
  const bare = await Promise.all(HANDLED.map((name) => answer(t, name)));
  const listened = await Promise.all(HANDLED.map((name) => answer(t, name, { listen: true })));

  assert.deepEqual(bare, HANDLED.map((name) => ({ ended: name })));
  assert.deepEqual(listened, HANDLED.map(() => ({ exited: 0, heard: true })));
});

// Host reason: OS behaviour; native Node signal defaults and listener registration are observed directly.
// Its claim depends on no decision Rigger makes.
test('every signal left out as uncatchable is refused a listener by Node', ENDS_WITHIN, async (t) => {
  const answers = await Promise.all(LEFT_OUT.uncatchable.map((name) => answer(t, name, { listen: true })));
  assert.deepEqual(answers, LEFT_OUT.uncatchable.map(() => ({ refused: true })));
});

// Host reason: OS behaviour; native Node signal defaults and listener registration are observed directly.
// Its claim depends on no decision Rigger makes.
test('every signal left out as unsafe ends a Node process that has no listener, so Node\'s own word alone keeps it out', ENDS_WITHIN, async (t) => {
  const answers = await Promise.all(LEFT_OUT.unsafe.map((name) => answer(t, name)));
  assert.deepEqual(answers, LEFT_OUT.unsafe.map((name) => ({ ended: name })));
});

// Host reason: OS behaviour; native Node signal defaults and listener registration are observed directly.
// Its claim depends on no decision Rigger makes.
test('every signal left out as harmless, or for the inspector, leaves a Node process that has no listener running or stopped', ENDS_WITHIN, async (t) => {
  const names = [...LEFT_OUT.harmless, ...LEFT_OUT.inspector];
  const answers = await Promise.all(names.map((name) => answer(t, name)));
  assert.deepEqual(answers, names.map(() => ({ survived: true })));
});

// Host reason: OS behaviour; native Node signal defaults and listener registration are observed directly.
// Its claim depends on no decision Rigger makes.
test('a listener for the signal left out for the profiler changes how a profiled Node process ends', ENDS_WITHIN, async (t) => {
  const directory = scratch(t);
  // An empty Linux program can exit before the first sample, especially during concurrent startup.
  const work = process.platform === 'linux' ? "require('node:crypto').pbkdf2Sync('fixture', 'profile', 100000, 32, 'sha256');" : '';
  // Each run is ended and reaped at the bound, so a run that hangs fails the test and leaves nothing.
  const profiled = (code) => spawnSync(process.execPath, ['--cpu-prof', `--cpu-prof-dir=${directory}`, '-e', `${code}\n${work}`], { encoding: 'utf8', timeout: 10_000, killSignal: 'SIGKILL' });
  const [name] = LEFT_OUT.profiler;

  const without = profiled('');
  const listened = profiled(`process.on(${JSON.stringify(name)}, () => process.exit(3));`);

  assert.equal(without.status, 0, without.stderr);
  assert.equal(listened.signal, name, `status ${listened.status}: ${listened.stderr}`);
});

// Items 24 to 31: a sink that refuses every append, and one that has no state directory yet.

/** The endings the sink items name: `SIGTERM`, and `process.exit(1)`. */
const ENDINGS = [
  { title: 'SIGTERM', options: { ending: 'wait' }, signal: 'SIGTERM', ended: { status: null, signal: 'SIGTERM' } },
  { title: 'process.exit(1)', options: { ending: 'exit 1' }, ended: { status: 1, signal: null } },
];

for (const { title, options, signal, ended } of ENDINGS) {
  // Host reason: wiring; observe the actual bytes delivered to standard error on caller termination.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit records the named survivor before handing the group back to its caller
  test(`given a sink that refuses every append, after ${title} no process of either group is alive, each unrecorded kill is on standard error, and the caller ends as it would have`, ENDS_WITHIN, async (t) => {
    const { directory, processes, status, signal: killedBy, stderr } = await endCaller(t, { ...options, sink: 'named', groups: true }, { signal, refusing: true });

    assert.deepEqual({ status, signal: killedBy }, ended, stderr);
    await assertNoneAlive(directory);
    assert.deepEqual(kills(unrecordedIn(stderr)), byPid(processes), stderr);
  });

  // Host reason: wiring; observe the actual bytes delivered to standard error on caller termination.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`given a sink that has no state directory yet, after ${title} no process of either group is alive, each kill is on standard error, and the caller ends as it would have`, ENDS_WITHIN, async (t) => {
    const { directory, processes, status, signal: killedBy, stderr } = await endCaller(t, { ...options, sink: 'unnamed', groups: true }, { signal });

    assert.deepEqual({ status, signal: killedBy }, ended, stderr);
    await assertNoneAlive(directory);
    assert.deepEqual(kills(eventLines(stderr)), byPid(processes), stderr);
  });
}

// Items 32 to 35: a process-table read that never answers.

/** Where each kind of sink leaves the events the cleanup recorded or could not. */
const SINKS = [
  { sink: 'named', refusing: false, events: (directory) => streamOf(directory) },
  { sink: 'named', refusing: true, events: (directory, stderr) => unrecordedIn(stderr) },
  { sink: 'unnamed', refusing: false, events: (directory, stderr) => eventLines(stderr) },
];

for (const { title, options, signal, ended } of ENDINGS) {
  for (const { sink, refusing, events } of SINKS) {
    const which = refusing ? 'a sink that refuses every append' : `${sink === 'named' ? 'a named' : 'an unnamed'} sink`;
    // Host reason: real deadline; the nonanswering table read must be bounded across the held groups.
    // Deterministic counterpart: test/exit-budget.test.mjs :: a process table that hangs at the exit is waited on once, and each group is recorded in place of what it could not read
    test(`given a process-table read that never answers and ${which}, after ${title} no process of either group is alive, the caller ends as it would have, and each group's kill is recorded unnamed`, ENDS_WITHIN, async (t) => {
      trace779('target.start', { mode: `ps-never ${which} ${title}`, deadline: Date.now() + ENDS_WITHIN.timeout });
      const { directory, status, signal: killedBy, stderr } = await endCaller(t, { ...options, sink, groups: true, ps: 'ps-never', readTimeout: 300 }, { signal, refusing });

      trace779('assert.status-signal.start', { directory });
      assert.deepEqual({ status, signal: killedBy }, ended, stderr);
      trace779('assert.status-signal.returned', { directory });
      await assertNoneAlive(directory);
      trace779('assert.ps-never.start', { directory });
      const noStandIn = spawnSync('/usr/bin/pgrep', ['-f', literally(`${directory}/ps-hold`)], { encoding: 'utf8' });
      trace779('assert.ps-never.observed', { directory, status: noStandIn.status, stdout: noStandIn.stdout, error: noStandIn.error?.message });
      assert.deepEqual({ status: noStandIn.status, stdout: noStandIn.stdout, error: noStandIn.error }, { status: 1, stdout: '', error: undefined }, 'the stand-in for ps is alive');
      trace779('assert.ps-never.returned', { directory });
      const groups = [1, 2].map((label) => Number(read(directory, `group.${label}`))).sort((one, other) => one - other);
      trace779('assert.events.start', { directory, groups });
      const recorded = events(directory, stderr).filter(({ event }) => event === 'group.killed');
      assert.deepEqual(recorded.map(({ group }) => group).sort((one, other) => one - other), groups, stderr);
      for (const { census } of recorded) assert.match(census, /process-table read timed out/);
      trace779('assert.events.returned', { directory, groups, count: recorded.length });
    });
  }
}

// Item 36: the cleanup's writes to standard error past a full pipe.

// Host reason: wiring; observe the actual bytes delivered to standard error on caller termination.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit records the named survivor before handing the group back to its caller
test('the unrecorded kills the cleanup writes to standard error arrive whole past 65,536 bytes', ENDS_WITHIN, async (t) => {
  // Each command's command line carries 40,000 more bytes, so the two commands' kills alone pass
  // the 65,536 bytes a pipe on macOS holds.
  const filler = 'x'.repeat(40_000);
  const { directory, processes, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, filler }, { signal: 'SIGTERM', refusing: true });

  assert.equal(signal, 'SIGTERM', stderr.slice(0, 2_000));
  await assertNoneAlive(directory);
  assert.ok(Buffer.byteLength(stderr) > 65_536, `only ${Buffer.byteLength(stderr)} bytes were written`);
  assert.deepEqual(kills(unrecordedIn(stderr)), byPid(processes));
});

// A standard error whose reader stays open and never drains.

for (const untouched of [false, true]) {
  const which = untouched ? 'the caller never touched' : 'the caller has written to';
  // Host reason: wiring; observe the actual bytes delivered to standard error on caller termination.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit records the named survivor before handing the group back to its caller
  test(`given a standard error ${which} that is never drained, a caller whose exit cleanup has more to write than the pipe holds still ends on SIGTERM, its write given up within ${UNDRAINED_BOUND} ms`, ENDS_WITHIN, async (t) => {
    // The sink is unnamed, so the kills it holds are what its end writes in the exit cleanup,
    // and each command's command line carries 40,000 more bytes, so they pass the 65,536 bytes a
    // pipe on macOS holds.
    const filler = 'x'.repeat(40_000);
    const { directory, signal } = await endCaller(t, { ending: 'wait', sink: 'unnamed', groups: true, filler, timed: true, untouched }, { signal: 'SIGTERM', stuck: true });

    assert.equal(signal, 'SIGTERM');
    await assertNoneAlive(directory);
    const took = Number(read(directory, 'end.took'));
    assert.ok(took >= UNDRAINED_BOUND / 2, `the sink's end took ${took} ms, so the pipe never held it and this proves nothing`);
    assert.ok(took <= UNDRAINED_BOUND, `the sink's end took ${took} ms`);
  });
}

// Item 37: a group whose census is reading the process table when the caller ends.

/**
 * Code a caller runs once its groups are up (`after`), so that it says `ready` only once its first
 * group's census has made its first read of the process table, which `ps-once` never answers. Code
 * the caller runs cannot await, so it holds back the `ready` the caller writes after it until then.
 */
const MID_READ = [
  'const said = process.stdout.write.bind(process.stdout);',
  'process.stdout.write = (chunk, ...rest) => {',
  "  if (chunk !== 'ready\\n') return said(chunk, ...rest);",
  "  (async () => { while (!existsSync(join(directory, 'ps-asked'))) await turn(); said(chunk, ...rest); })();",
  '  return true;',
  '};',
].join('\n');

// Host reason: OS behaviour; interrupt the live reader and verify that its group does not survive.
// Deterministic counterpart: test/fake-host.test.mjs :: ending a host kills only its pending read and group before its caller step
test('given a census mid-read of one group when the caller receives SIGTERM, no process of that group is alive, and the caller ends reporting SIGTERM', ENDS_WITHIN, async (t) => {
  // The first command exits at once, and the caller is ready once its census's first read of the
  // process table, which never answers, is in flight.
  const { directory, seen, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'leaving' }, ps: 'ps-once', after: MID_READ }, {
    signal: 'SIGTERM',
    // The census's read of the process table is in flight, and the first group's child runs on.
    inspect: (directory) => spawnSync('/bin/ps', ['-o', 'stat=', '-p', read(directory, 'child.1')], { encoding: 'utf8' }).stdout.trim(),
  });

  assert.match(seen, /^[^TZ]/, 'the first group\'s child was stopped or gone when the caller was signalled');
  assert.equal(signal, 'SIGTERM', `status ${status}: ${stderr}`);
  await assertNoneAlive(directory);
  assert.deepEqual(running(`${directory}/ps-hold`), [], 'the census\'s read of the process table is alive');
});

// Host reason: OS behaviour; interrupt the live reader and verify that its group does not survive.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
test('a caller kept running past SIGTERM, whose census the cleanup cut short, records each process of that group once, and no kill of the group whole', ENDS_WITHIN, async (t) => {
  // The listener says `heard` once both calls to the adapter have settled, so the call whose
  // census read the cleanup killed has done all it will before the caller exits.
  // The caller is ready once the first group's census read is in flight, as above.
  const after = MID_READ + "\nprocess.on('SIGTERM', async () => { while (settled < 2) await turn(); process.stdout.write('heard\\n'); while (!existsSync(join(directory, 'go'))) await turn(); process.exit(3); });";
  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'leaving' }, ps: 'ps-once', after }, { signal: 'SIGTERM', whileHeard: () => true });

  assert.deepEqual({ status, signal }, { status: 3, signal: null }, stderr);
  await assertNoneAlive(directory);
  const events = streamOf(directory);
  assert.deepEqual(events.filter(({ event }) => event === 'group.killed'), []);
  const pids = kills(events).map(({ pid }) => pid);
  assert.deepEqual(pids, [...new Set(pids)], 'a process was recorded as killed twice');
  assert.ok(pids.includes(Number(read(directory, 'child.1'))), 'the first group\'s child was not recorded as killed');
});

// The confirmation of the exit kill.

// Host reason: OS behaviour; actual members join or are reaped between the reads surrounding native signal delivery.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: Exit cleanup accounts for members that join during signal delivery
test('a process that joins a group after the cleanup has killed it is killed before the caller ends', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'joining' }, ps: 'ps-join' }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  assert.ok(existsSync(join(directory, 'joined.pid')), 'no process joined the group after its kill, so this proves nothing');
  await assertNoneAlive(directory);
  assert.equal(alive(Number(read(directory, 'joined.pid'))), false, 'the process that joined the group after its kill is alive');
  assertRecorded(streamOf(directory), Number(read(directory, 'group.1')), [Number(read(directory, 'joined.pid'))]);
});

// Host reason: OS behaviour; actual members join or are reaped between the reads surrounding native signal delivery.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: Exit cleanup accounts for members that join during signal delivery
test('a process that joins a group after the cleanup\'s last read before its kill is recorded, by name or by the kill of the group', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'joining' }, ps: 'ps-late' }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  assert.ok(existsSync(join(directory, 'late')), 'the stand-in never held the last read before the kill, so this proves nothing');
  await assertNoneAlive(directory);
  const joined = Number(read(directory, 'joined.pid'));
  assert.equal(alive(joined), false, 'the process that joined the group is alive');
  assertRecorded(streamOf(directory), Number(read(directory, 'group.1')), [joined]);
});

// Host reason: OS behaviour; actual members join or are reaped between the reads surrounding native signal delivery.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: Exit cleanup accounts for members that join during signal delivery
test('a process that joins a group during the cleanup\'s first read of it after the last read before its kill, which fails, is killed before the caller ends', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'joining' }, ps: 'ps-join-fails' }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  assert.ok(existsSync(join(directory, 'failed')), 'the stand-in never failed the confirmation\'s first read, so this proves nothing');
  await assertNoneAlive(directory);
  assert.equal(alive(Number(read(directory, 'joined.pid'))), false, 'the process that joined the group is alive');
});

/** Captures every group kill the caller's L0 sends without changing the caller's group setup. */
const KILL_LOGGER = "const nativeKill = process.kill.bind(process); process.kill = (target, name) => { if (name === 'SIGKILL') writeFileSync(join(directory, 'kills.log'), JSON.stringify([target, name]) + '\\n', { flag: 'a' }); return nativeKill(target, name); };";

// Host reason: OS behaviour; actual members join or are reaped between the reads surrounding native signal delivery.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: Exit cleanup accounts for members that join during signal delivery
// proves R-STATE-12, R-STATE-19
test('E1: a failed first confirmation records the group kill when the reaped joiner is absent afterward', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'joining-reaped' }, ps: 'ps-logged-reaped', before: KILL_LOGGER }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  assert.ok(existsSync(join(directory, 'joiner.reaped')), 'the joiner parent did not reap it');
  const trace = read(directory, 'ps-reaped.log');
  const joined = Number(read(directory, 'joined.pid'));
  assert.match(trace, /first confirmation failed:/);
  assert.ok(!trace.split('\n').slice(1).some((line) => new RegExp(`^\\s*${joined} `).test(line)), `a post-kill read listed the reaped joiner: ${trace}`);
  await assertNoneAlive(directory);
  const group = Number(read(directory, 'group.1'));
  const events = streamOf(directory);
  t.diagnostic(JSON.stringify({ cell: 'E1', group, members: membersOf(directory, 1), joined, trace: read(directory, 'ps-reads.log'), reapMark: 'joiner.reaped:' + existsSync(join(directory, 'joiner.reaped')), kills: read(directory, 'kills.log'), events }));
  const reads = read(directory, 'ps-reads.log').split(/(?=READ )/);
  const confirmation = `READ -g ${group} -o pid=,stat=,xstat=\n`;
  const failed = reads.findIndex((response) => response.startsWith(confirmation) && response.includes('STATUS 2\n'));
  const answeredAfterKill = reads.slice(failed + 1).filter((response) => response.startsWith(confirmation) && response.includes('STATUS 0\n'));
  assert.ok(failed >= 0 && answeredAfterKill.some((response) => new RegExp(`^OUT\\s+${group}\\s`, 'm').test(response) && !new RegExp(`^OUT\\s+${joined}\\s`, 'm').test(response)), 'the answered post-kill read did not list the expected group member while omitting the reaped joiner');
  assert.equal(groupKills(events, group).length, 1, `the failed pre-kill read was lost: ${JSON.stringify(events)}`);
});

// Host reason: wiring; the confirmation reader fails through its actual executable across successive attempts.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit cleanup retains the first confirmation failure and all three identities without a later read
// proves R-STATE-12, R-STATE-19
test('E2: every failed confirmation read records the group kill', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, ps: 'ps-logged-fails', before: KILL_LOGGER }, { signal: 'SIGTERM' });
  assert.equal(signal, 'SIGTERM', stderr);
  await assertNoneAlive(directory);
  const group = Number(read(directory, 'group.1'));
  const trace = read(directory, 'ps-reads.log');
  assert.ok((trace.match(/ERR ps: the test refuses this read/g) ?? []).length > 1, 'the confirmation did not fail on every read');
  const events = streamOf(directory);
  t.diagnostic(JSON.stringify({ cell: 'E2', group, members: membersOf(directory, 1), trace, kills: read(directory, 'kills.log'), events }));
  assert.equal(groupKills(events, group).length, 1, 'the repeated failures were not recorded: ' + JSON.stringify(events));
});

// Host reason: OS behaviour; actual members join or are reaped between the reads surrounding native signal delivery.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: Exit cleanup accounts for members that join during signal delivery
// proves R-STATE-12, R-STATE-19
test('E3: an answering confirmation that lists a joiner records the group kill', ENDS_WITHIN, async (t) => {
  trace779('target.start', { mode: 'E3', deadline: Date.now() + ENDS_WITHIN.timeout });
  const diagnostics = [];
  const originalDiagnostic = t.diagnostic.bind(t);
  t.diagnostic = (message) => { diagnostics.push(message); originalDiagnostic(message); };
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'joining' }, ps: 'ps-logged-join', before: KILL_LOGGER }, { signal: 'SIGTERM' });
  trace779('assert.E3.start', { directory });
  assert.equal(signal, 'SIGTERM', stderr);
  await assertNoneAlive(directory);
  const group = Number(read(directory, 'group.1'));
  const joined = Number(read(directory, 'joined.pid'));
  const trace = read(directory, 'ps-reads.log');
  assert.match(trace, new RegExp('OUT\\s+' + joined + ' '), 'no confirmation read listed the joiner');
  const events = streamOf(directory);
  t.diagnostic(JSON.stringify({ cell: 'E3', group, members: membersOf(directory, 1), joined, trace, kills: read(directory, 'kills.log'), events }));
  assert.equal(groupKills(events, group).length, 1, 'the joiner was not recorded by the group kill: ' + JSON.stringify(events));
  if (process.env.RIGGER_779_TRACE === '1') {
    const shell = readFileSync(join(directory, 'fixture.commands'), 'utf8');
    assert.match(shell, /ps-join.*\/bin\/cat/s, 'the confirmation script did not retain its group read');
    assert.match(shell, /ps-join.*\/bin\/mkdir/s, 'the confirmation script did not retain its branch marker');
    assert.ok(diagnostics.some((message) => message.includes('"catStdout":')), 'the command substitution output was not retained in the test original');
  }
  trace779('assert.E3.returned', { directory, group, joined });
});

// Host reason: OS behaviour; a live process escapes the first kill and is discovered at confirmation.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: Group cleanup records both original and newly confirmed survivors
test('a live member the census and the kill leave out, which the last read before the group\'s kill finds, is recorded by name and command line', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, ps: 'ps-hides' }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  await assertNoneAlive(directory);
  const events = streamOf(directory);
  const child = Number(read(directory, 'child.1'));
  assert.deepEqual(kills(events).filter(({ pid }) => pid === child), [{ pid: child, name: 'tail', cmd: `/usr/bin/tail -f ${directory}/hold` }]);
  assert.deepEqual(groupKills(events, Number(read(directory, 'group.1'))), [], 'the group\'s kill was recorded on that member\'s account');
});

// What the exit kill records (#374).

/** The events in `events` that record the kill of `group` whole. */
const groupKills = (events, group) => events.filter((event) => event.event === 'group.killed' && event.group === group);

/**
 * Asserts that each of `pids`, every one a process of `group`, is recorded as killed in `events`,
 * by name or by an event recording the kill of the group whole.
 */
function assertRecorded(events, group, pids) {
  if (groupKills(events, group).length > 0) return;
  const named = kills(events).map(({ pid }) => pid);
  for (const pid of pids) assert.ok(named.includes(pid), `process ${pid} of group ${group} was ended and not recorded: ${JSON.stringify(events)}`);
}

/** The ids of group `label`'s leader and child in `directory`. */
const membersOf = (directory, label) => [Number(read(directory, `group.${label}`)), Number(read(directory, `child.${label}`))];

// Host reason: OS behaviour; the previously named process dies between native census reads.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: Group cleanup accounts for partial sightings and later zombies
test('given a survivor that exits on its own after the census names it and before the cleanup\'s kill, no event and no standard-error line records it as killed', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'quitting' }, ps: 'ps-quit' }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  assert.ok(existsSync(join(directory, 'told')), 'the child was never told to go, so the test proves nothing');
  await assertNoneAlive(directory);
  const [group, child] = membersOf(directory, 1);
  const events = streamOf(directory);
  assert.deepEqual(events.filter(({ pid }) => pid === child), [], 'the child that exited on its own is recorded as killed');
  assert.deepEqual(groupKills(events, group), [], `the group is recorded as killed whole, the child with it: ${JSON.stringify(events)}`);
  assert.deepEqual(unrecordedIn(stderr).filter(({ pid, event }) => pid === child || event === 'group.killed'), []);
  assert.ok(kills(events).some(({ pid }) => pid === group), 'the leader the cleanup killed was not recorded');
});

// Host reason: real deadline; the nonanswering table read must be bounded across the held groups.
// Deterministic counterpart: test/exit-budget.test.mjs :: a process table that hangs at the exit is waited on once, and each group is recorded in place of what it could not read
// proves R-STATE-12
test('given three groups held when the caller receives SIGTERM, and a process-table read that never answers, the caller ends within twice the read timeout reporting SIGTERM, no process of any group alive and each group\'s kill recorded', ENDS_WITHIN, async (t) => {
  const readTimeout = 1_000;
  const labels = [1, 2, 3];

  const { directory, signal, stderr, took } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, count: 3, ps: 'ps-never', readTimeout }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  assert.ok(took < 2 * readTimeout, `the caller took ${Math.round(took)} ms to end after SIGTERM, against a read timeout of ${readTimeout} ms`);
  await assertNoneAlive(directory, labels);
  assert.deepEqual(running(`${directory}/ps-hold`), [], 'the stand-in for ps is alive');
  const events = streamOf(directory);
  for (const label of labels) assertRecorded(events, membersOf(directory, label)[0], membersOf(directory, label));
});

for (const [ps, what, mark] of [['ps-partial', 'exits 0 listing only the leader on every read', 'hidden'], ['ps-silent', 'exits 1 and prints nothing on every read', 'silenced']]) {
  // Host reason: wiring; native reader exit, missing output and survivor names must agree at the adapter boundary.
  // Deterministic counterpart: test/never-stop-containment.test.mjs :: Exit cleanup retains complete rounds across partial census cuts
  test(`given a group whose leader and child are alive, and a census that ${what}, the cleanup leaves neither alive and records each`, ENDS_WITHIN, async (t) => {
    // Unwarmed, the census's first read of group 1 is the stand-in's first exec, which the system
    // holds until it has assessed the file (`warmed`). Measured for #563 with Node 26.5.0 on macOS
    // 27.0 on 2026-10-03: where that read outlasted the read timeout, it timed out before the
    // stand-in's first line, and the cleanup read that `ps` no more (`runNow`), so nothing marked.
    const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, ps, readTimeout: 2_000 }, { signal: 'SIGTERM' });

    assert.equal(signal, 'SIGTERM', stderr);
    assert.ok(existsSync(join(directory, mark)), 'the stand-in never answered a census read of the group, so the test proves nothing');
    await assertNoneAlive(directory);
    const events = streamOf(directory);
    for (const label of [1, 2]) assertRecorded(events, membersOf(directory, label)[0], membersOf(directory, label));
  });
}

// Host reason: wiring; native reader exit, missing output and survivor names must agree at the adapter boundary.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit records the named survivor before handing the group back to its caller
test('given a census whose read of a survivor\'s name exits 1 and prints nothing, as ps answers for a pid no process holds, the cleanup reads again and records each process by name', ENDS_WITHIN, async (t) => {
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, ps: 'ps-gone' }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  assert.ok(existsSync(join(directory, 'gone')), 'the stand-in never answered the read of the name, so the test proves nothing');
  await assertNoneAlive(directory);
  const events = streamOf(directory);
  const [group, child] = membersOf(directory, 1);
  assert.deepEqual(groupKills(events, group), [], 'the group was recorded as killed whole, so its census failed');
  assert.ok(kills(events).some(({ pid }) => pid === child), 'the child was not recorded by name');
});

// Items 38 and 39: L1's entry for a dispatch.

/**
 * The record's entries, read once the caller is ready, and the group its first command reported.
 * Each entry also names when its group's leader started, which L0 reads and this test does not.
 */
const entries = (directory) => ({ group: Number(read(directory, 'group.1')), record: readGroups(join(directory, 'state')) });

/** `record`'s entries without the start each names. */
const unstarted = (record) => record.map(({ started, ...entry }) => entry);

// Host reason: OS behaviour; inspect the persisted entry and events after actual caller termination or a continuing listener.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
test('given a dispatch started through L1\'s function and still running, after the caller calls process.exit(0) the record no longer holds its entry', ENDS_WITHIN, async (t) => {
  const { directory, seen, status, stderr } = await endCaller(t, { ending: 'exit 0', sink: 'named', groups: true, dispatch: [1] }, { inspect: entries });

  assert.deepEqual(unstarted(seen.record), [{ group: seen.group, dispatch: 'd-1', card: 7 }], 'the dispatch was not recorded while it ran, so its removal proves nothing');
  assert.equal(status, 0, stderr);
  await assertNoneAlive(directory);
  assert.deepEqual(readGroups(join(directory, 'state')), []);
});

// Host reason: OS behaviour; inspect the persisted entry and events after actual caller termination or a continuing listener.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
test('given a dispatch started through L1\'s function and still running, after the caller receives SIGKILL the record still holds its entry', ENDS_WITHIN, async (t) => {
  const { directory, seen, signal } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1] }, { signal: 'SIGKILL', inspect: entries });

  assert.equal(signal, 'SIGKILL');
  assert.deepEqual(unstarted(seen.record), [{ group: seen.group, dispatch: 'd-1', card: 7 }], 'the dispatch was not recorded while it ran, so this proves nothing');
  assert.deepEqual(readGroups(join(directory, 'state')), seen.record);
});

// A dispatch the cleanup ends still gets exactly one dispatch-end event (#370).

/** The events L0 records a kill by. */
const KILLED = ['survivor.killed', 'group.killed', 'timeout.killed'];

/**
 * Dispatch `id` has exactly one dispatch-end event in `events`, carrying a non-zero integer exit
 * code, after every event recording a kill of its processes; and the record the caller in
 * `directory` read as that end was appended held no entry for it.
 */
function assertEndedOnce(directory, events, id) {
  const ends = events.filter(({ event, dispatch }) => event === 'dispatch.end' && dispatch === id);
  assert.equal(ends.length, 1, `dispatch ${id} has ${ends.length} dispatch-end events`);
  const [end] = ends;
  assert.ok(Number.isInteger(end.exit) && end.exit !== 0, `dispatch ${id} ended with the exit code ${end.exit}`);
  const kills = events.filter(({ event, dispatch }) => KILLED.includes(event) && dispatch === id);
  assert.ok(kills.length > 0, `no kill of dispatch ${id} was recorded, so the order proves nothing`);
  for (const kill of kills) assert.ok(events.indexOf(kill) < events.indexOf(end), `dispatch ${id}'s end comes before ${JSON.stringify(kill)}`);
  const record = JSON.parse(read(directory, `record-at-end.${id}`));
  assert.deepEqual(record.filter(({ dispatch }) => dispatch === id), [], `the record held dispatch ${id}'s entry as its end was appended`);
}

for (const ending of ['exit 0', 'exit 1', 'throw', 'reject', ...HANDLED]) {
  const signal = HANDLED.includes(ending) ? ending : undefined;
  const how = signal === undefined ? `ends on ${ending}` : `receives ${signal}`;
  // Host reason: OS behaviour; inspect the persisted entry and events after actual caller termination or a continuing listener.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`given a dispatch started through L1's function and still running, after the caller ${how} the stream holds one dispatch end for it, and the caller ends as it would have`, ENDS_WITHIN, async (t) => {
    const splitKill = [
      'const sent = process.kill.bind(process);',
      'const group = Number(readFileSync(join(directory, "group.1"), "utf8"));',
      'const tail = Number(readFileSync(join(directory, "child.1"), "utf8"));',
      'const emitted = ChildProcess.prototype.emit;',
      'ChildProcess.prototype.emit = function (event, ...args) {',
      '  if (event === "exit" && this.pid === group) { writeFileSync(join(directory, "node-exit.1"), JSON.stringify(args)); trace("node.exit", { group, args }); }',
      '  return emitted.call(this, event, ...args);',
      '};',
      'let split = false;',
      'process.kill = (target, name) => {',
      '  if (!split && target === -group && name === "SIGKILL") {',
      '    split = true;',
      '    trace("cleanup.group-kill-attempt", { group, tail });',
      '    sent(tail, "SIGKILL");',
      '    trace("tail.kill-sent", { tail });',
      '    const held = existsSync(join(directory, "hold.1"));',
      '    let state;',
      '    do { state = spawnSync("/bin/ps", ["-p", String(group), "-o", "stat=,xstat="], { encoding: "utf8" }).stdout.trim(); }',
      '    while (!existsSync(join(directory, "wait-returned.1")) || (!held && !state.startsWith("Z")));',
      '    writeFileSync(join(directory, "split.1"), JSON.stringify({ tail, state }));',
      '    trace("shell.pre-kill", { group, state });',
      '  }',
      '  const result = sent(target, name);',
      '  if (target === -group && name === "SIGKILL") trace("group.kill-sent", { group });',
      '  return result;',
      '};',
    ].join('\n');
    const options = { ending: signal === undefined ? ending : 'wait', sink: 'named' };
    const expected = await endCaller(t, { ...options, groups: false }, { signal });

    const { directory, status, signal: killedBy, stderr } = await endCaller(t, { ...options, groups: true, dispatch: [1], spy: true, markWait: signal === 'SIGINT', after: signal === 'SIGINT' ? splitKill : undefined, ps: signal === 'SIGINT' ? 'ps-log' : undefined }, { signal });

    assert.deepEqual({ status, signal: killedBy }, { status: expected.status, signal: expected.signal }, stderr);
    await assertNoneAlive(directory);
    if (signal === 'SIGINT') t.diagnostic(JSON.stringify({ trace: read(directory, 'trace.1').trim().split('\n').map(JSON.parse), split: JSON.parse(read(directory, 'split.1')), nodeExit: existsSync(join(directory, 'node-exit.1')) ? JSON.parse(read(directory, 'node-exit.1')) : null, waits: read(directory, 'ps.log').split('\n').filter((line) => line.includes('xstat=')), records: streamOf(directory).filter((event) => event.dispatch === 'd-1' && [...KILLED, 'dispatch.end'].includes(event.event)) }));
    assertEndedOnce(directory, streamOf(directory), 'd-1');
  });
}

// Host reason: OS behaviour; inspect the persisted entry and events after actual caller termination or a continuing listener.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
// proves R-STATE-9
test('a SIGINT cleanup records the shell kill when its tail ends before Node reports the shell exit', ENDS_WITHIN, async (t) => {
  const after = [
    'const group = Number(readFileSync(join(directory, "group.1"), "utf8"));',
    'const tail = Number(readFileSync(join(directory, "child.1"), "utf8"));',
    'const emitted = ChildProcess.prototype.emit;',
    'ChildProcess.prototype.emit = function (event, ...args) {',
    '  if (event === "exit" && this.pid === group) { writeFileSync(join(directory, "node-exit.1"), JSON.stringify(args)); trace("node.exit", { group, args }); }',
    '  return emitted.call(this, event, ...args);',
    '};',
    'process.kill(tail, "SIGKILL");',
    'trace("tail.kill-sent", { tail });',
    '(async () => {',
    '  while (!existsSync(join(directory, "wait-returned.1"))) await turn();',
    '  if (!existsSync(join(directory, "hold.1"))) while (!existsSync(join(directory, "node-exit.1"))) await turn();',
    '  writeFileSync(join(directory, "route.1"), JSON.stringify({ waitReturned: existsSync(join(directory, "wait-returned.1")), nodeExit: existsSync(join(directory, "node-exit.1")) }));',
    '  trace("SIGINT.sent", { group });',
    '  process.kill(process.pid, "SIGINT");',
    '})();',
  ].join('\n');
  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], spy: true, markWait: true, after });

  assert.equal(signal, 'SIGINT', stderr);
  await assertNoneAlive(directory);
  t.diagnostic(JSON.stringify({ trace: read(directory, 'trace.1').trim().split('\n').map(JSON.parse), route: JSON.parse(read(directory, 'route.1')), nodeExit: existsSync(join(directory, 'node-exit.1')) ? JSON.parse(read(directory, 'node-exit.1')) : null, records: streamOf(directory).filter((event) => event.dispatch === 'd-1' && [...KILLED, 'dispatch.end'].includes(event.event)) }));
  assertEndedOnce(directory, streamOf(directory), 'd-1');
});

// Host reason: OS behaviour; inspect the persisted entry and events after actual caller termination or a continuing listener.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
// proves R-STATE-9
test('given a dispatch still running when the caller receives SIGTERM, and a listener that keeps the caller running until its dispatch settles, the stream holds one dispatch end for it', ENDS_WITHIN, async (t) => {
  // The listener exits once both calls have settled, so the dispatch's call has done all it will.
  const after = "process.on('SIGTERM', async () => { while (settled < 2) await turn(); process.exit(3); });";

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], spy: true, after }, { signal: 'SIGTERM' });

  assert.deepEqual({ status, signal }, { status: 3, signal: null }, stderr);
  await assertNoneAlive(directory);
  assertEndedOnce(directory, streamOf(directory), 'd-1');
});

// Host reason: wiring; the real sink or record path determines where the dispatch end and its failure are written.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
// proves R-STATE-9
test('given a sink that accepts the dispatch\'s start and refuses every append after it, after the caller receives SIGTERM while the dispatch runs, a line on standard error names the unrecorded dispatch end, the dispatch and its card', ENDS_WITHIN, async (t) => {
  // The stream takes no append from the moment the dispatch is running.
  const refuse = (directory) => chmodSync(streamPath(join(directory, 'state')), 0o444);

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1] }, { signal: 'SIGTERM', inspect: refuse });

  assert.deepEqual({ status, signal }, { status: null, signal: 'SIGTERM' }, stderr);
  await assertNoneAlive(directory);
  assert.equal(streamOf(directory).some(({ event }) => event === 'survivor.killed'), false, 'the sink took a kill, so it did not refuse every append');
  const named = stderr.split('\n').filter((line) => line.includes('dispatch.end') && line.includes('d-1') && line.includes('#7'));
  assert.equal(named.length, 1, stderr);
});

// Host reason: wiring; the real sink or record path determines where the dispatch end and its failure are written.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
// proves R-STATE-9, R-STATE-12
test('given a sink that has no state directory yet, after the caller receives SIGTERM while a dispatch runs, its one dispatch end is on standard error with the other held events', ENDS_WITHIN, async (t) => {
  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'unnamed', groups: true, dispatch: [1], spy: true }, { signal: 'SIGTERM' });

  assert.deepEqual({ status, signal }, { status: null, signal: 'SIGTERM' }, stderr);
  await assertNoneAlive(directory);
  assertEndedOnce(directory, eventLines(stderr), 'd-1');
});

// Host reason: OS behaviour; actual child status, reaping and pipe closure determine the handoff.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit hands the step only a confirmed leader status
// proves R-STATE-9, R-STATE-15
test('the cleanup hands each command\'s step the exit code of its command: its own where it had exited, and a killed one\'s where the cleanup ended it', ENDS_WITHIN, async (t) => {
  // The first command exits 0 at once, and the caller is ready once its census's first read of the
  // process table, which never answers, is in flight. The second runs until the cleanup kills it.
  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'leaving' }, ps: 'ps-once', exits: true, after: MID_READ }, { signal: 'SIGTERM' });

  assert.equal(signal, 'SIGTERM', stderr);
  await assertNoneAlive(directory);
  assert.deepEqual([1, 2].map((label) => JSON.parse(read(directory, `exit.${label}`))), [{ exit: 0 }, { exit: 128 + constants.signals.SIGKILL }]);
});

// Host reason: OS behaviour; inspect the persisted entry and events after actual caller termination or a continuing listener.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
// proves R-STATE-9, R-STATE-12
test('given two dispatches still running when the caller receives SIGTERM, the stream holds one dispatch end for each', ENDS_WITHIN, async (t) => {
  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1, 2], spy: true }, { signal: 'SIGTERM' });

  assert.deepEqual({ status, signal }, { status: null, signal: 'SIGTERM' }, stderr);
  await assertNoneAlive(directory);
  for (const id of ['d-1', 'd-2']) assertEndedOnce(directory, streamOf(directory), id);
});

// A dispatch whose command has exited on its own while L1's call has not settled (#370).

/** Dispatch `id`'s dispatch-end events in `events`. */
const endsOf = (events, id) => events.filter(({ event, dispatch }) => event === 'dispatch.end' && dispatch === id);

/**
 * The caller's code that releases its first command, waits until that command is a zombie,
 * synchronously so that Node reaps nothing, and then calls process.exit(0).
 */
const EXIT_UNREAPED = [
  "writeFileSync(join(directory, 'release'), '');",
  "const leader = readFileSync(join(directory, 'group.1'), 'utf8').trim();",
  "while (!spawnSync('/bin/ps', ['-o', 'stat=', '-p', leader], { encoding: 'utf8' }).stdout.startsWith('Z'));",
  'process.exit(0);',
].join('\n');

// Host reason: OS behaviour; actual child status, reaping and pipe closure determine the handoff.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit hands the step only a confirmed leader status
// proves R-STATE-15
test('given a dispatch whose command has exited 3 and is not yet reaped when the caller calls process.exit(0), its one dispatch end carries 3 and the record holds no entry for it', ENDS_WITHIN, async (t) => {
  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], spy: true, commands: { 1: 'exiting' }, after: EXIT_UNREAPED });

  assert.deepEqual({ status, signal }, { status: 0, signal: null }, stderr);
  await assertNoneAlive(directory);
  assert.deepEqual(endsOf(streamOf(directory), 'd-1').map(({ exit }) => exit), [3]);
  assert.deepEqual(JSON.parse(read(directory, 'record-at-end.d-1')).filter(({ dispatch }) => dispatch === 'd-1'), []);
  assert.deepEqual(readGroups(join(directory, 'state')).filter(({ dispatch }) => dispatch === 'd-1'), []);
});

// Each call reads the process table under L0's own bound. A call's bound holds every read it makes,
// the read of its leader's start time among them, and one shorter than a loaded host needs has L0
// end the dispatch before its command is up (#397).
for (const [ps, how, why] of [['ps-status-fails', 'fails', /the test refuses this read/], ['ps-status-hangs', 'does not answer', /timed out/], ['ps-status-empty', 'exits 1 and prints nothing', /did not list its leader/]]) {
  // Host reason: real deadline; the actual reader and child status must settle within the existing bound.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`given a dispatch whose command has exited 3 and is not yet reaped when the caller calls process.exit(0), where the cleanup's read of its status ${how}, its one dispatch end carries no exit code and says why`, ENDS_WITHIN, async (t) => {
    const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], commands: { 1: 'exiting' }, ps, after: EXIT_UNREAPED });

    assert.deepEqual({ status, signal }, { status: 0, signal: null }, stderr);
    await assertNoneAlive(directory);
    assert.deepEqual(running(`${directory}/ps-hold`), [], 'the stand-in for ps is alive');
    const ends = endsOf(streamOf(directory), 'd-1');
    assert.equal(ends.length, 1, JSON.stringify(ends));
    assert.equal('exit' in ends[0], false, JSON.stringify(ends[0]));
    assert.match(ends[0].unread ?? '', /could not read the command's status/, JSON.stringify(ends[0]));
    assert.match(ends[0].unread, why);
  });

  // Host reason: real deadline; the actual reader and child status must settle within the existing bound.
  // Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
  test(`given a dispatch whose command is still running when the caller receives SIGTERM, where the cleanup's last read of its status ${how}, its one dispatch end carries no exit code and says the command was not shown to have ended, since no read after the kill shows it ended`, ENDS_WITHIN, async (t) => {
    const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], ps }, { signal: 'SIGTERM' });

    assert.equal(signal, 'SIGTERM', stderr);
    await assertNoneAlive(directory);
    assert.deepEqual(running(`${directory}/ps-hold`), [], 'the stand-in for ps is alive');
    const ends = endsOf(streamOf(directory), 'd-1');
    assert.deepEqual(ends.map(({ exit, unread = '' }) => ({ exit, unshown: /not shown to have ended/.test(unread), why: why.test(unread) })), [{ exit: undefined, unshown: true, why: true }], JSON.stringify(ends));
  });
}

// Host reason: real deadline; the actual reader and child status must settle within the existing bound.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
test('given a dispatch whose command has exited 3 and is not yet reaped when the caller calls process.exit(0), where the cleanup\'s read of its status exits 2 and writes nothing, its one dispatch end carries no exit code and names that status', ENDS_WITHIN, async (t) => {
  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], commands: { 1: 'exiting' }, ps: 'ps-status-exits', after: EXIT_UNREAPED });

  assert.deepEqual({ status, signal }, { status: 0, signal: null }, stderr);
  await assertNoneAlive(directory);
  const ends = endsOf(streamOf(directory), 'd-1');
  assert.equal(ends.length, 1, JSON.stringify(ends));
  assert.equal('exit' in ends[0], false, JSON.stringify(ends[0]));
  assert.match(ends[0].unread ?? '', /could not read the command's status/, JSON.stringify(ends[0]));
  assert.match(ends[0].unread, /ps-status-exits [^\n]* ended with 2\b/, JSON.stringify(ends[0]));
});

// L0 ends a dispatch's group when the read of its leader's start time does not answer within the
// call's read bound, which is how a loaded host once ended the dispatch above before its command
// was up, and the caller then waited for it until the test's own bound ended the test (#397).
// Host reason: real deadline; the actual reader and child status must settle within the existing bound.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
test('given a dispatch that L0 ends before its command is up, because the read of its leader\'s start time does not answer, the caller stops waiting for it, says why and ends, and the dispatch\'s one end names the unread start time', ENDS_WITHIN, async (t) => {
  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], commands: { 1: 'unready' }, ps: 'ps-start-hangs', readTimeout: 300 }, { signal: 'SIGTERM' });

  assert.deepEqual({ status, signal }, { status: 1, signal: null }, stderr);
  assert.match(stderr, /the call starting command 1 settled before its command was up: .*could not read when the leader of group \d+ started/);
  assert.deepEqual(running(`${directory}/ps-hold`), [], 'the stand-in for ps is alive');
  const ends = endsOf(streamOf(directory), 'd-1');
  assert.equal(ends.length, 1, JSON.stringify(ends));
  assert.match(ends[0].reason ?? '', /could not read when the leader of group \d+ started, so it ended the group: .*ETIMEDOUT/, JSON.stringify(ends[0]));
});

// Host reason: OS behaviour; an unreaped process keeps the previously swept group visible.
// Deterministic counterpart: test/exit-budget.test.mjs :: a group its call already ended and swept, reached past the budget, has no kill and its entry goes
test('the cleanup reads nothing of a group the call has already ended, though a zombie keeps it in being', ENDS_WITHIN, async (t) => {
  // The command leaves a zombie in its group, which the call ends once the bound on unreaped
  // members passes, and a process outside it holding the output. The caller is signalled as the
  // adapter starts waiting on that output.
  const after = "writeFileSync(join(directory, 'release'), '');";

  const { directory, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'zombied' }, ps: 'ps-log', exits: true, signalInOutputWait: true, after });

  assert.equal(signal, 'SIGTERM', stderr);
  const group = read(directory, 'group.1');
  const reads = read(directory, 'ps.log').split('\n').filter((line) => line.includes(`-g ${group} `));
  assert.ok(reads.length > 0, 'the call read nothing of the group, so this proves nothing');
  assert.deepEqual(reads.filter((line) => line.includes('xstat=') && !line.includes('ppid=')), [], 'the cleanup took its last look at the group');
  assert.deepEqual(JSON.parse(read(directory, 'exit.1')), { exit: 3 });
  process.kill(Number(read(directory, 'parent.pid')), 'SIGKILL');
  await assertNoneAlive(directory);
});

// Host reason: OS behaviour; actual child status, reaping and pipe closure determine the handoff.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit hands the step only a confirmed leader status
// proves R-STATE-15
test('given a dispatch whose command exits 3 and is reaped in the turn in which the caller calls process.exit(0), its one dispatch end carries 3 and the record holds no entry for it', ENDS_WITHIN, async (t) => {
  const after = "writeFileSync(join(directory, 'release'), '');";

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], spy: true, commands: { 1: 'exiting' }, exitOnReap: true, after });

  assert.deepEqual({ status, signal }, { status: 0, signal: null }, stderr);
  await assertNoneAlive(directory);
  assert.deepEqual(endsOf(streamOf(directory), 'd-1').map(({ exit }) => exit), [3]);
  assert.deepEqual(readGroups(join(directory, 'state')).filter(({ dispatch }) => dispatch === 'd-1'), []);
});

// Host reason: OS behaviour; actual child status, reaping and pipe closure determine the handoff.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit hands the step only a confirmed leader status
// proves R-STATE-12, R-STATE-15
test('given a dispatch whose command exits 0 leaving its child in the group, reaped in the turn in which the caller calls process.exit(0), its one dispatch end carries 0 and follows the child\'s kill', ENDS_WITHIN, async (t) => {
  const after = "writeFileSync(join(directory, 'release'), '');";

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], commands: { 1: 'lingering' }, exitOnReap: true, after });

  assert.deepEqual({ status, signal }, { status: 0, signal: null }, stderr);
  await assertNoneAlive(directory);
  const events = streamOf(directory);
  const ends = endsOf(events, 'd-1');
  assert.deepEqual(ends.map(({ exit }) => exit), [0]);
  const child = Number(read(directory, 'child.1'));
  const kill = events.findIndex(({ event, dispatch, pid }) => event === 'survivor.killed' && dispatch === 'd-1' && pid === child);
  assert.ok(kill !== -1 && kill < events.indexOf(ends[0]), 'the child\'s kill was not recorded before the end');
});

// Host reason: OS behaviour; actual child status, reaping and pipe closure determine the handoff.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit hands the step only a confirmed leader status
// proves R-STATE-12, R-STATE-15
test('given a dispatch whose command has exited 3 while a process outside its group holds its output open, after the caller receives SIGTERM its one dispatch end carries 3 and the record holds no entry for it', ENDS_WITHIN, async (t) => {
  // The command leaves its child in the group, and the caller is signalled once the adapter has
  // killed that child and waits on the output.
  const after = "writeFileSync(join(directory, 'release'), '');";

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], spy: true, commands: { 1: 'escaping' }, signalInOutputWait: true, after });

  assert.deepEqual({ status, signal }, { status: null, signal: 'SIGTERM' }, stderr);
  const events = streamOf(directory);
  assert.equal(events.some(({ event }) => event === 'output.held'), false, 'the call recorded its hold on the output, so it settled before the caller ended');
  await assertNoneAlive(directory);
  const ends = endsOf(events, 'd-1');
  assert.deepEqual(ends.map(({ exit }) => exit), [3]);
  const child = Number(read(directory, 'child.1'));
  const kill = events.findIndex(({ event, dispatch, pid }) => event === 'survivor.killed' && dispatch === 'd-1' && pid === child);
  assert.ok(kill !== -1 && kill < events.indexOf(ends[0]), 'the child\'s kill was not recorded before the end');
  assert.deepEqual(readGroups(join(directory, 'state')).filter(({ dispatch }) => dispatch === 'd-1'), []);
});

// Host reason: OS behaviour; actual child status, reaping and pipe closure determine the handoff.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit hands the step only a confirmed leader status
// proves R-STATE-15
test('the cleanup hands a call\'s step the command\'s exit code where the caller ends in the turn the call settles', ENDS_WITHIN, async (t) => {
  const after = "writeFileSync(join(directory, 'release'), '');";

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, commands: { 1: 'exiting' }, exits: true, exitOnSettle: true, after });

  assert.deepEqual({ status, signal }, { status: 0, signal: null }, stderr);
  await assertNoneAlive(directory);
  assert.deepEqual(JSON.parse(read(directory, 'exit.1')), { exit: 3 });
});

// Host reason: OS behaviour; actual child status, reaping and pipe closure determine the handoff.
// Deterministic counterpart: test/never-stop-containment.test.mjs :: exit hands the step only a confirmed leader status
// proves R-STATE-15
test('given a dispatch whose command exits 3, when the caller calls process.exit(0) in the turn the dispatch settles, the stream holds its one dispatch end, carrying 3', ENDS_WITHIN, async (t) => {
  const after = "writeFileSync(join(directory, 'release'), '');";

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1], commands: { 1: 'exiting' }, exitOnSettle: true, after });

  assert.deepEqual({ status, signal }, { status: 0, signal: null }, stderr);
  await assertNoneAlive(directory);
  assert.deepEqual(endsOf(streamOf(directory), 'd-1').map(({ exit }) => exit), [3]);
});

// Host reason: wiring; the real sink or record path determines where the dispatch end and its failure are written.
// Deterministic counterpart: test/exit-cleanup-decisions.test.mjs :: exit removes a dispatch before its one end event and a continuing listener sees every kill first
// proves R-STATE-9
test('given a record that refuses the entry\'s removal, after the caller receives SIGTERM while a dispatch runs, its one dispatch end says the entry was kept and why', ENDS_WITHIN, async (t) => {
  // The state directory takes no new file from the moment the dispatch is running, so the record
  // cannot be rewritten, and the stream, which exists, still takes appends.
  const refuse = (directory) => chmodSync(join(directory, 'state'), 0o555);

  const { directory, status, signal, stderr } = await endCaller(t, { ending: 'wait', sink: 'named', groups: true, dispatch: [1] }, { signal: 'SIGTERM', inspect: refuse });

  assert.deepEqual({ status, signal }, { status: null, signal: 'SIGTERM' }, stderr);
  await assertNoneAlive(directory);
  const ends = endsOf(streamOf(directory), 'd-1');
  assert.equal(ends.length, 1, JSON.stringify(ends));
  const group = read(directory, 'group.1');
  assert.match(ends[0].kept ?? '', new RegExp(`kept the entry for group ${group}: .*EACCES`), JSON.stringify(ends[0]));
  assert.equal(readGroups(join(directory, 'state')).filter(({ dispatch }) => dispatch === 'd-1').length, 1, 'the record did not keep the entry, so this proves nothing');
});

// The selected F0 control fixes its response program before reading the subject.


const EX_CAUSAL_WORKER = String.raw`// ABOUTME: One guarded fresh-process controlled EX call with synchronous lossless causal records.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { openSync, readFileSync, writeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const exit = process.exit.bind(process);
const startedMs = Date.now();
const [inputPath, tracePath, inputHash, workerHash, runtimeJson] = process.argv.slice(2);
const trace = openSync(tracePath, 'wx', 0o600);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const encode = value => value === undefined ? { $606: 'undefined' } : value === Infinity ? { $606: 'Infinity' } : Array.isArray(value) ? value.map(encode) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)])) : value;
let serial = 0, terminalWritten = false, row;
const record = (event, fields = {}) => writeSync(trace, JSON.stringify({ ordinal: ++serial, event, ...encode(fields) }) + '\n');
const terminal = (classification, fields = {}) => {
  if (!terminalWritten) { terminalWritten = true; record('terminal', { classification, ...fields }); }
};
const fail = reason => { terminal('GUARD_FAILED', { reason, case: row?.id, actionOrdinal: serial + 1 }); exit(86); };
const guard = (condition, reason) => { if (!condition) fail(reason); };
const equal = (one, other) => JSON.stringify(encode(one)) === JSON.stringify(encode(other));
const MODULE = ${moduleAt('../src/substrate/process.mjs')};
const FIXTURE_MODULE = ${moduleAt('./process-proof-fixture.mjs')};
const HELPER_BOOTSTRAP = ${JSON.stringify(['./process-proof-fixture.mjs', './process-proof-fixture.test.mjs', './census-retention.test.mjs', './contain-now.test.mjs', './exit-cleanup.test.mjs'].map(relative => {
  const url = new URL(relative, import.meta.url);
  return { url: url.href, sha256: createHash('sha256').update(readFileSync(url)).digest('hex') };
}))};
const inputHashes = Object.freeze({ 'SITE-EX-F0-X-Z': 'dc82c1fca7a4821fed2608194ac77f29058b4dc61098362ebdd034b97e4a89a1', 'EDGE-EX-AQ-NEWPID-B0-omitted-reaped': 'c3dea75308f75c597d51d54d294cdf9797dff3bd7501cb94014ed5273eb1a400' });
const checkHelperBootstrap = () => {
  for (const file of HELPER_BOOTSTRAP) {
    let hash;
    try { hash = digest(readFileSync(new URL(file.url))); } catch { fail('helper bootstrap could not be read'); }
    guard(hash === file.sha256, 'helper bootstrap fingerprint changed');
  }
};
try {
  guard(process.argv.length === 7, 'worker argv shape changed');
  let runtime;
  try { runtime = JSON.parse(runtimeJson); } catch { fail('runtime descriptor malformed'); }
  guard(runtime && typeof runtime === 'object' && !Array.isArray(runtime), 'runtime descriptor shape changed');
  guard(equal(Object.keys(runtime).sort(), ['path', 'version', 'platform', 'arch', 'binarySha256'].sort()), 'runtime descriptor shape changed');
  guard(typeof runtime.path === 'string' && typeof runtime.version === 'string' && typeof runtime.platform === 'string' && typeof runtime.arch === 'string' && typeof runtime.binarySha256 === 'string' && /^[0-9a-f]{64}$/.test(runtime.binarySha256), 'runtime descriptor shape changed');
  const major = /^v(\d+)\.\d+\.\d+$/.exec(runtime.version);
  guard(major && Number(major[1]) >= 26, 'runtime version unsupported');
  guard(runtime.path === process.execPath && runtime.version === process.version && runtime.platform === process.platform && runtime.arch === process.arch, 'runtime identity changed');
  let binaryHash;
  try { binaryHash = digest(readFileSync(process.execPath)); } catch { fail('runtime binary could not be read'); }
  guard(binaryHash === runtime.binarySha256, 'runtime binary changed');
  const bytes = readFileSync(inputPath); row = JSON.parse(bytes);
  guard(inputHash === inputHashes[row.id] && digest(bytes) === inputHash, 'case input fingerprint changed');
  guard(digest(readFileSync(fileURLToPath(import.meta.url))) === workerHash, 'worker fingerprint changed');
  guard(process.pid !== 41001 && process.pid !== 41002, 'real worker PID collided with model');
  checkHelperBootstrap();
  const { bindProcessProof } = await import(FIXTURE_MODULE);
  checkHelperBootstrap();
  const { closure, checkSources, importProduct } = bindProcessProof(MODULE, { fail, guard });
  checkHelperBootstrap();
  const { containNow } = await importProduct();
  checkHelperBootstrap();
  let begun = false;
  const { createExCausalModel } = await import(FIXTURE_MODULE);
  checkHelperBootstrap();
  const fixtureModel = createExCausalModel(row, { record, guard, equal, isBegun: () => begun });
  const { model, raw, kill, now } = fixtureModel;
  record('ready', { case: row.id, pid: process.pid, startedMs, workerHash, inputHash, runtime, closure, helperBootstrap: HELPER_BOOTSTRAP, model });
  writeSync(1, JSON.stringify({ event: '606.ready', case: row.id, pid: process.pid, startedMs, workerHash, inputHash, runtime }) + '\n');
  let command = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('end', () => { if (!begun) fail('stdin ended without go'); });
  process.stdin.on('data', chunk => {
    command += chunk;
    guard(command.length <= 3 && !begun, 'go protocol received extra input');
    if (!command.endsWith('\n')) return;
    guard(command === 'go\n', 'go protocol token mismatch');
    begun = true; process.stdin.pause();
    try {
      checkHelperBootstrap(); checkSources(); record('go', { case: row.id, command, runtime });
      const actual = containNow(41001, {
        readTimeout: 5000,
        host: {
          ps: '606-controlled-ps',
          ending: process,
          spawnSync: raw,
          signal: kill,
          clock: {
            now,
            pause: () => fail('unexpected synchronous EX host.clock.pause'),
            schedule: () => fail('unexpected synchronous EX host.clock.schedule'),
            cancel: () => fail('unexpected synchronous EX host.clock.cancel'),
          },
        },
      });
      const { expected, ...observedModel } = fixtureModel.complete(actual);
      checkSources(); checkHelperBootstrap(); record('guard.success', observedModel);
      try { assert.deepStrictEqual(actual, expected); }
      catch { terminal('SEMANTIC_MISMATCH', { actual, expected }); exit(1); }
      terminal(row.hypothesis ? 'HYPOTHESIS_PASS' : 'CONTROL_PASS', { actual, expected }); exit(0);
    } catch (error) { terminal('FIXTURE_OR_SETUP_FAILURE', { name: error.name, message: error.message }); exit(2); }
  });
} catch (error) { terminal('FIXTURE_OR_SETUP_FAILURE', { name: error.name, message: error.message }); exit(2); }
`;

async function runExCausal(t, row, refusal) {
  let child, closed = false, preserved = false, killSent = false, timedOut = false;
  const directory = temporaryDirectory('rigger-606-ex-', { context: t, beforeRemoval: () => {
    if (child && (!closed || !preserved)) throw new Error('INVALID_TEARDOWN: recorded worker not closed or originals not preserved');
  } });
  const workerPath = join(directory, 'worker.mjs'), inputPath = join(directory, 'input.json'), tracePath = join(directory, 'trace.ndjson'), ownershipPath = join(directory, 'ownership.json');
  const input = Buffer.from(JSON.stringify(row) + '\n'), worker = Buffer.from(EX_CAUSAL_WORKER);
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  const major = /^v(\d+)\.\d+\.\d+$/.exec(process.version);
  assert.ok(major && Number(major[1]) >= 26, 'INVALID_GUARD: unsupported Node runtime');
  const runtime = Object.freeze({ path: process.execPath, version: process.version, platform: process.platform, arch: process.arch, binarySha256: digest(readFileSync(process.execPath)) });
  writeFileSync(workerPath, worker, { flag: 'wx', mode: 0o600 });
  writeFileSync(inputPath, input, { flag: 'wx', mode: 0o600 });
  const command = [process.execPath, workerPath, inputPath, tracePath, digest(input), digest(worker), refusal ? refusal.runtimeArgument(runtime) : JSON.stringify(runtime)];
  const stdout = [], stderr = [];
  let ownership, outcome, failure, deadline, reaper, resolveReady, rejectReady, rejectCeiling;
  const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  const ceiling = new Promise((resolve, reject) => { rejectCeiling = reject; });
  ceiling.catch(() => {}); ready.catch(() => {});
  let closure;
  const stop = () => {
    if (child && !closed && !killSent) {
      assert.equal(child.pid, ownership.pid, 'INVALID_GUARD: worker ownership changed');
      killSent = true; child.kill('SIGKILL');
      reaper = setTimeout(() => rejectCeiling(new Error('INVALID_TEARDOWN: recorded worker did not close within 5000 ms')), 5000);
    }
  };
  try {
    const beforeSpawnMs = Date.now();
    child = spawn(process.execPath, command.slice(1), { cwd: new URL('..', import.meta.url), stdio: ['pipe', 'pipe', 'pipe'] });
    closure = new Promise(resolve => child.once('close', (status, signal) => { closed = true; clearTimeout(deadline); clearTimeout(reaper); outcome = { status, signal }; resolve(outcome); }));
    child.on('error', error => rejectReady(error));
    child.stdin?.on('error', error => rejectReady(error));
    let readyBytes = '';
    child.stdout?.on('data', chunk => {
      stdout.push(Buffer.from(chunk)); readyBytes += chunk.toString('utf8');
      if (readyBytes.includes('\n')) {
        try { resolveReady(JSON.parse(readyBytes.slice(0, readyBytes.indexOf('\n')))); }
        catch { rejectReady(new Error('INVALID_GUARD: malformed readiness record')); }
      }
    });
    child.stderr?.on('data', chunk => stderr.push(Buffer.from(chunk)));
    ownership = { case: row.id, pid: child.pid, beforeSpawnMs, afterSpawnMs: Date.now(), command, cwd: new URL('..', import.meta.url).pathname, workerHash: digest(worker), inputHash: digest(input), runtime };
    assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0, 'FIXTURE_OR_SETUP_FAILURE: spawn supplied no worker PID');
    writeFileSync(ownershipPath, JSON.stringify(ownership) + '\n', { flag: 'wx', mode: 0o600 });
    process.stdout.write('606_EX_OWNERSHIP ' + JSON.stringify(ownership) + '\n');
    deadline = setTimeout(() => { timedOut = true; stop(); }, Math.max(0, 30000 - (Date.now() - beforeSpawnMs)));
    if (!refusal) {
      const message = await Promise.race([ready, ceiling, closure.then(() => { throw new Error(timedOut ? 'INVALID_HARNESS_TIMEOUT' : 'INVALID_GUARD: worker closed before readiness'); })]);
      assert.deepEqual({ event: message.event, case: message.case, pid: message.pid, workerHash: message.workerHash, inputHash: message.inputHash, runtime: message.runtime }, { event: '606.ready', case: row.id, pid: ownership.pid, workerHash: ownership.workerHash, inputHash: ownership.inputHash, runtime });
      assert.ok(ownership.pid !== 41001 && ownership.pid !== 41002, 'INVALID_GUARD: PID collision');
      assert.equal(digest(readFileSync(workerPath)), ownership.workerHash, 'INVALID_GUARD: worker changed before go');
      assert.equal(digest(readFileSync(inputPath)), ownership.inputHash, 'INVALID_GUARD: input changed before go');
      assert.deepEqual({ path: process.execPath, version: process.version, platform: process.platform, arch: process.arch, binarySha256: digest(readFileSync(process.execPath)) }, runtime, 'INVALID_GUARD: parent runtime changed before go');
      assert.deepEqual(JSON.parse(command[6]), runtime, 'INVALID_GUARD: worker runtime argument changed before go');
      ownership.workerStartupMs = message.startedMs; ownership.goRecordedMs = Date.now();
      writeFileSync(ownershipPath, JSON.stringify(ownership) + '\n');
      process.stdout.write('606_EX_GO ' + JSON.stringify(ownership) + '\n');
      child.stdin.end('go\n');
    }
    await Promise.race([closure, ceiling]);
    if (timedOut) throw new Error('INVALID_HARNESS_TIMEOUT');
  } catch (error) {
    failure = error;
    if (child && !closed) {
      if (ownership?.pid) stop();
      else reaper = setTimeout(() => rejectCeiling(new Error('INVALID_TEARDOWN: failed spawn did not close within 5000 ms')), 5000);
      try { await Promise.race([closure, ceiling]); } catch (teardown) { failure = teardown; }
    }
  } finally {
    clearTimeout(deadline); clearTimeout(reaper);
    const emit = (name, bytes) => {
      const base64 = bytes.toString('base64');
      assert.ok(Buffer.from(base64, 'base64').equals(bytes), 'INVALID_GUARD: attachment roundtrip failed');
      process.stdout.write('606_EX_ORIGINAL ' + JSON.stringify({ case: row.id, name, bytes: bytes.length, sha256: digest(bytes), base64, closed }) + '\n');
    };
    for (const [name, path] of [['worker', workerPath], ['input', inputPath], ['ownership', ownershipPath], ['trace', tracePath]]) {
      if (existsSync(path)) emit(name, readFileSync(path));
      else process.stdout.write('606_EX_MISSING ' + JSON.stringify({ case: row.id, name, closed }) + '\n');
    }
    emit('stdout', Buffer.concat(stdout)); emit('stderr', Buffer.concat(stderr));
    preserved = true;
  }
  if (failure) throw failure;
  assert.ok(closed, 'INVALID_TEARDOWN: worker not closed');
  const bytes = readFileSync(tracePath), text = bytes.toString('utf8');
  assert.ok(text.endsWith('\n'), 'INVALID_GUARD: truncated trace');
  const records = text.slice(0, -1).split('\n').map(line => JSON.parse(line));
  records.forEach((record, index) => assert.equal(record.ordinal, index + 1, 'INVALID_GUARD: trace ordinal gap'));
  const terminals = records.filter(record => record.event === 'terminal');
  assert.equal(terminals.length, 1, 'INVALID_GUARD: missing or duplicate terminal');
  const terminal = terminals[0]; assert.equal(records.at(-1), terminal, 'INVALID_GUARD: terminal is not final');
  if (refusal) {
    // One terminal record and empty streams show no readiness, go, import, model or product work.
    assert.deepEqual({ outcome, classification: terminal.classification, reason: terminal.reason, records: records.length, stdout: Buffer.concat(stdout).length, stderr: Buffer.concat(stderr).length },
      { outcome: { status: 86, signal: null }, classification: 'GUARD_FAILED', reason: refusal.reason, records: 1, stdout: 0, stderr: 0 }, 'runtime refusal must end the worker at its guard');
    return;
  }
  if (terminal.classification === 'GUARD_FAILED' || outcome.status === 86 || outcome.signal !== null) assert.fail('INVALID_GUARD: ' + JSON.stringify({ outcome, terminal }));
  if (terminal.classification === 'FIXTURE_OR_SETUP_FAILURE') { assert.equal(outcome.status, 2); assert.fail('FIXTURE_OR_SETUP_FAILURE: ' + JSON.stringify(terminal)); }
  assert.ok(records.some(record => record.event === 'return') && records.some(record => record.event === 'guard.success'), 'INVALID_GUARD: no complete guarded return');
  if (terminal.classification === 'SEMANTIC_MISMATCH') { assert.equal(outcome.status, 1); assert.fail('SEMANTIC_MISMATCH: ' + JSON.stringify(terminal)); }
  assert.equal(terminal.classification, row.hypothesis ? 'HYPOTHESIS_PASS' : 'CONTROL_PASS', 'FIXTURE_OR_SETUP_FAILURE');
  assert.deepEqual(outcome, { status: 0, signal: null }, JSON.stringify(terminal));
}

// Host reason: real deadline; the worker observes a zombie across the native confirmation cut.
// Deterministic counterpart: test/contain-now.test.mjs :: 606 containNow: SITE-EX-F0-X-Z
test("606 B0 EX causal: SITE-EX-F0-X-Z", { timeout: 40000 }, async (t) => { await runExCausal(t, EX_CAUSAL_CASES[0]); });
// Host reason: real deadline; the worker observes the omitted and reaped joiner at the confirmation cut.
// Deterministic counterpart: test/contain-now.test.mjs :: 606 containNow: EDGE-EX-AQ-NEWPID-B0-omitted-reaped
test("606 B0 EX causal: EDGE-EX-AQ-NEWPID-B0-omitted-reaped", { timeout: 40000 }, async (t) => { await runExCausal(t, EX_CAUSAL_CASES[1]); });
// Host reason: real deadline; exercise the worker refusal with the real runtime descriptor and process bound.
// Its claim depends on no decision Rigger makes.
test("606 B0 EX causal: RUNTIME-MALFORMED", { timeout: 40000 }, async (t) => {
  await runExCausal(t, EX_CAUSAL_CASES[0], { runtimeArgument: () => '{', reason: 'runtime descriptor malformed' });
});
// Host reason: real deadline; exercise the worker refusal with the real runtime descriptor and process bound.
// Its claim depends on no decision Rigger makes.
test("606 B0 EX causal: RUNTIME-WRONG-BINARY", { timeout: 40000 }, async (t) => {
  await runExCausal(t, EX_CAUSAL_CASES[0], { runtimeArgument: runtime => JSON.stringify({ ...runtime, binarySha256: '0'.repeat(64) }), reason: 'runtime binary changed' });
});

// Table X of #1240: exit cleanup against its fixed budget, ended by a real SIGTERM in a real Node
// process. What it decides from a stand-in's answers is proved in `test/exit-budget.test.mjs`.

/**
 * The caller for the budget's tests: a Node process that sets up `budgetWorld` for the JSON `plan`
 * and then receives SIGTERM, as launchd sends it. Its arguments are its scratch directory and
 * `plan`. Its sink is never named, so every event reaches standard error only at the sink's end,
 * and the test's reading them proves that end. It writes what the host saw to `report.json`, as
 * the step after the sink's end.
 *
 * `plan.finished` runs one real command to its end first, and starts no group, so the cleanup holds
 * none. `plan.real` runs each of `plan.real.labels` as a real `command` fixture, its clock
 * `plan.real.ahead[label]` milliseconds ahead of the host's.
 */
const BUDGET_CALLER = String.raw`
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openSink } from ${moduleAt('../src/observation/sink.mjs')};
import { atExit } from ${moduleAt('../src/substrate/process.mjs')};
import { realHost } from ${moduleAt('../src/substrate/host.mjs')};
import { budgetWorld } from ${moduleAt('./exit-budget-world.mjs')};

const [directory, given] = process.argv.slice(2);
const plan = JSON.parse(given);
const sink = openSink({ run: 'r-test', now: () => 0 });
const turn = () => new Promise((resolve) => setImmediate(resolve));
const world = budgetWorld(directory, plan, sink);

atExit(sink.end);
atExit(() => writeFileSync(join(directory, 'report.json'), JSON.stringify(world.report())));

if (plan.finished) {
  const counted = { ...realHost, spawnSync: (...input) => { world.logRead({ tool: 'any', args: input[1] }); return realHost.spawnSync(...input); } };
  await world.start(1, { on: counted });
  await turn();
} else if (plan.real) {
  const { labels, ahead } = plan.real;
  const hosts = new Map(labels.map((label) => [label, { ...realHost, clock: { ...realHost.clock, now: () => Date.now() + (ahead[label] ?? 0) } }]));
  for (const label of labels) world.start(label, { command: join(directory, 'command'), on: hosts.get(label) }).catch(() => {});
  while (labels.some((label) => !existsSync(join(directory, 'child.' + label)))) await turn();
} else {
  await world.settled();
}
setInterval(() => {}, 1_000);
world.exit();
process.kill(process.pid, 'SIGTERM');
`;

/** Runs `plan` through the budget's caller to its end, and reads back what it left. */
function budgeted(t, plan, directory = scratch(t)) {
  const caller = join(directory, 'budget.mjs');
  writeFileSync(caller, BUDGET_CALLER);
  const ran = spawnSync(process.execPath, [caller, directory, JSON.stringify(plan)], { encoding: 'utf8', timeout: ENDS_WITHIN.timeout, killSignal: 'SIGKILL' });
  assert.equal(ran.error, undefined, ran.stderr);
  assert.equal(ran.signal, 'SIGTERM', `the caller ended with ${ran.status}: ${ran.stderr}`);
  return { directory, stderr: ran.stderr, events: eventLines(ran.stderr), ...JSON.parse(read(directory, 'report.json')), record: readGroups(join(directory, 'state')) };
}

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup in a Node process that has run a real command, and the sink's end reaches a real standard error.
// Deterministic counterpart: test/exit-budget.test.mjs :: with no group held at the exit, the cleanup makes no read, sends no signal, and the sink still ends
test('X1: with no group held, the exit cleanup makes no read, and the sink\'s end still writes what it held', ENDS_WITHIN, (t) => {
  BUDGET.noGroup(budgeted(t, { finished: true }));
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup, and each event of its census and sweep reaches a real standard error at the sink's end.
// Deterministic counterpart: test/exit-budget.test.mjs :: nine ordinary groups at the exit each have their census and sweep inside EXIT_CARE_BOUND
// proves R-STATE-9, R-STATE-17
test('X2: nine ordinary groups are each ended with their census and sweep inside the budget, and no bare kill fires', ENDS_WITHIN, (t) => {
  BUDGET.nineOrdinary((plan) => budgeted(t, plan));
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup, and the record it leaves on disk is the one a real process exit left.
// Deterministic counterpart: test/exit-budget.test.mjs :: past EXIT_CARE_BOUND a stuck group finishes its cleanup, and each remaining group has the bare kill, its record and a reason
// proves R-STATE-28
test('X3: a stuck group that spends the budget finishes its careful cleanup, and each remaining group has the bare kill, a group kill record and a reason', ENDS_WITHIN, (t) => {
  BUDGET.stuckGroup((plan) => budgeted(t, plan));
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup, and each group's record reaches a real standard error at the sink's end.
// Deterministic counterpart: test/exit-budget.test.mjs :: a process table that hangs at the exit is waited on once, and each group is recorded in place of what it could not read
// proves R-STATE-12, R-STATE-19
test('X4: a process table that hangs is paid once, and the groups after it are ended as X2 gives', ENDS_WITHIN, (t) => {
  BUDGET.hungOnce((plan) => budgeted(t, plan));
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup, and the record it leaves on disk is the one a real process exit left.
// Deterministic counterpart: test/exit-budget.test.mjs :: where the budget runs out during a hung read, the group that read began is finished and the next has the bare kill
// proves R-STATE-28
test('X4: a process table that hangs where the budget runs out during its wait has the groups after it ended as X3 gives', ENDS_WITHIN, (t) => {
  BUDGET.hungPastBudget((plan) => budgeted(t, plan));
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup, and the record it leaves on disk is the one a real process exit left.
// Deterministic counterpart: test/exit-budget.test.mjs :: the budget is spent at EXIT_CARE_BOUND exactly, and a millisecond under it the next group has its census and sweep
// proves R-STATE-28
test('X10: the budget is spent at EXIT_CARE_BOUND exactly, and one millisecond under it the next group still has its census and sweep', ENDS_WITHIN, (t) => {
  BUDGET.exactBound((plan) => budgeted(t, plan));
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup, and the record it leaves on disk is the one a real process exit left.
// Deterministic counterpart: test/exit-budget.test.mjs :: a group already empty past the budget has no kill, keeps its entry, and ends with its own exit code
// proves R-STATE-28
test('X10: a group already empty past the budget has no kill recorded, keeps its entry for its unswept directories, and ends with its own exit code', ENDS_WITHIN, (t) => {
  BUDGET.alreadyEmpty((plan) => budgeted(t, plan));
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup while a call waits on its output, and the record it leaves on disk is the one a real process exit left.
// Deterministic counterpart: test/exit-budget.test.mjs :: a group its call already ended and swept, reached past the budget, has no kill and its entry goes
// proves R-STATE-28
test('X10: a group the call has already ended and swept, reached past the budget, has no kill and its entry goes', ENDS_WITHIN, (t) => {
  BUDGET.alreadySwept((plan) => budgeted(t, plan));
});

// Host reason: OS behaviour; a real group kill ends real processes, real survivors outlive it in real directories, and a real `lsof` finds them at the next start.
// Deterministic counterpart: test/exit-budget.test.mjs :: a group killed bare keeps its entry and its survivors, and the next start sweeps both its directories and removes the entry
// proves R-STATE-28
test('X6: a group that had the bare kill keeps its entry, its survivors outlive the exit, and the next start\'s kill sweeps both its directories', ENDS_WITHIN, async (t) => {
  const directory = scratch(t);
  fixtures(directory);
  const inWork = await tailIn(t, directory, join(directory, 'work.2', 'sub'));
  const inScratch = await tailIn(t, directory, join(directory, 'scratch.2'));
  const state = join(directory, 'state');

  const ran = budgeted(t, { real: { labels: [1, 2], ahead: { 2: 60_000 } } }, directory);

  assertAllEnded(ran, [1, 2]);
  await assertNoneAlive(directory);
  const group = Number(read(directory, 'group.2'));
  assert.equal(ran.events.filter(({ dispatch: id, event, group: killed }) => id === 'd-2' && event === 'group.killed' && killed === group).length, 1, ran.stderr);
  assert.deepEqual(ran.events.filter(({ dispatch: id, event }) => id === 'd-2' && event === 'survivor.killed'), []);
  assert.deepEqual(ran.record.map(({ dispatch: id, group: held }) => [id, held]), [['d-2', group]]);
  assert.equal(alive(inWork) && alive(inScratch), true, 'the bare kill searched the directories');

  const next = openSink({ directory: state, run: 'r-next', now: () => 0 });
  await killRecordedGroups({ directory: state, sink: next });

  assert.equal(await gone(inWork) && await gone(inScratch), true, 'the next start left a survivor alive');
  assert.deepEqual(readGroups(state), []);
  const killed = streamOf(directory).filter(({ event }) => event === 'recorded.killed').map(({ pid, dispatch: id }) => [pid, id]);
  assert.deepEqual(killed.sort(), [[inWork, 'd-2'], [inScratch, 'd-2']].sort());
});

// Host reason: wiring; a real SIGTERM reaches L0's exit cleanup, and each kill's record reaches a real standard error at the sink's end.
// Deterministic counterpart: test/exit-budget.test.mjs :: one dispatch whose every read answers at its last moment ends within EXIT_BOUND less EXIT_CARE_BOUND, recording what the kill did not end
// proves R-STATE-19
test('X11: one dispatch whose every read answers at the last moment, with a member the kill does not end and a survivor in both directories, ends within EXIT_BOUND less EXIT_CARE_BOUND', ENDS_WITHIN, (t) => {
  BUDGET.lastMoment((plan) => budgeted(t, plan), (shown) => t.diagnostic(shown));
});

/**
 * The caller for R6: a Node process that dispatches two commands through L1's function and holds
 * them until it receives SIGTERM. The first, `one/command`, runs on the host's clock. The second,
 * `two/command`, runs on a clock a minute ahead, so the exit reaches it once `EXIT_CARE_BOUND` has
 * passed by the first's clock and kills its group bare, as X6's caller has it.
 */
const PAST_BUDGET_CALLER = String.raw`
import { join } from 'node:path';
import { dispatch } from ${moduleAt('../src/execution/run.mjs')};
import { openSink } from ${moduleAt('../src/observation/sink.mjs')};
import { atExit } from ${moduleAt('../src/substrate/process.mjs')};
import { realHost } from ${moduleAt('../src/substrate/host.mjs')};

const [directory] = process.argv.slice(2);
const state = join(directory, 'state');
const sink = openSink({ directory: state, run: 'r-past-budget', now: () => 0 });
atExit(sink.end);
const ahead = { ...realHost, clock: { ...realHost.clock, now: () => Date.now() + 60_000 } };
for (const [label, host] of [['one', realHost], ['two', ahead]]) {
  const workspace = join(directory, label);
  dispatch({ id: 'd-' + label, card: 1467, directory: state, sink, command: join(workspace, 'command'), args: [], cwd: workspace, workspace, env: {}, timeout: 600_000, host }).catch(() => {});
}
`;

// Host reason: OS behaviour; a real SIGTERM's exit past its budget must leave a real process in a session of its own alive, and a later start's real stop and kill end it.
// Deterministic counterpart: test/exit-budget.test.mjs :: a dispatch's entry names each process the tracker adds, keeps it whatever later reads show, and its exit ends one whose rewrite failed
// proves R-STATE-29
test('R6: an exit past EXIT_CARE_BOUND leaves M6 alive and its entry recording it, and the next start ends M6 and records its kill', ENDS_WITHIN, async (t) => {
  const directory = holding(t);
  const [one, two] = ['one', 'two'].map((label) => join(directory, label));
  for (const workspace of [one, two]) {
    mkdirSync(workspace);
    writeFileSync(join(workspace, 'hold'), '');
  }
  fixture(one, 'command', 'exec /usr/bin/tail -f "$here/hold"');
  descendantCommand(two);
  const state = join(directory, 'state');
  const caller = join(directory, 'past-budget.mjs');
  writeFileSync(caller, PAST_BUDGET_CALLER);
  const engine = spawn(process.execPath, [caller, directory], { stdio: ['ignore', 'ignore', 'pipe'] });
  t.after(() => engine.kill('SIGKILL'));
  let stderr = '';
  engine.stderr.on('data', (chunk) => { stderr += chunk; });
  const exited = once(engine, 'exit');
  const pids = await descendantsReady(t, two);
  const recorded = () => readGroups(state).find(({ dispatch }) => dispatch === 'd-two')?.tracked?.find(({ pid }) => pid === pids.M6);
  await until(() => recorded() !== undefined || engine.exitCode !== null, t);
  const named = { pid: pids.M6, started: startOf(pids.M6) };
  assert.deepEqual(recorded(), named, `the tracker never named M6 in the entry: ${stderr}`);

  engine.kill('SIGTERM');
  assert.equal((await exited)[1], 'SIGTERM', stderr);

  const bare = streamOf(directory).filter(({ dispatch, event }) => dispatch === 'd-two' && event === 'group.killed');
  assert.match(bare[0]?.census ?? '', /15000 ms/, `the exit did not reach d-two past its budget, so this proves nothing: ${stderr}`);
  assertUntouched(pids.M6, 'M6 after the exit past its budget');
  assert.deepEqual(readGroups(state).find(({ dispatch }) => dispatch === 'd-two')?.tracked?.find(({ pid }) => pid === pids.M6), named, 'the kept entry no longer records M6');

  await killRecordedGroups({ directory: state, sink: openSink({ directory: state, run: 'r-next', now: () => 0 }) });

  assert.equal(await gone(pids.M6), true, 'the next start left M6 alive');
  assert.deepEqual(streamOf(directory).filter(({ pid }) => pid === pids.M6).map(({ event, dispatch, card, name, cmd }) => ({ event, dispatch, card, name, cmd })), [
    { event: 'recorded.killed', dispatch: 'd-two', card: 1467, name: 'tail', cmd: `/usr/bin/tail -f ${two}/hold` },
  ]);
});
