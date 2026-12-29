// ABOUTME: L0's process adapter: it runs one command in a process group of its own, ends the group at
// the command's timeout, and once the command exits, kills what is left of that group and, for a
// dispatch, every process of its user working in the dispatch's directory, records each process it
// killed, and stops reading output a process outside the group holds open. On a start, it kills a
// group a dead engine recorded, once it has confirmed that group is the one recorded, and what works
// in its dispatch's directory. On the process's own exit it kills every group it holds.

import { once } from 'node:events';
import { constants } from 'node:os';
import { inspect } from 'node:util';

import { realHost } from './host.mjs';
import { writeWhole } from './standard-error.mjs';
import { withoutUserinfo } from './userinfo.mjs';

/** Refuses an incomplete L0 clock or missing ending source before an adapter entry point performs host operations. */
function requireHost({ clock, ending }) {
  if (clock === undefined || clock === null) throw new TypeError('the process adapter requires a host clock');
  for (const method of ['now', 'elapsed', 'pause', 'schedule', 'cancel']) {
    if (typeof clock[method] !== 'function') throw new TypeError(`the host clock requires callable ${method}`);
  }
  if (ending == null) throw new TypeError('the process adapter requires a host ending source');
}

/**
 * The process-table tool, by absolute path, so it is found whatever `PATH` the caller runs under:
 * the installed engine runs under one holding only node, git and `gh` (`test/package.test.mjs`).
 */
export const PS = realHost.ps;

/**
 * The whole environment `ps` runs under: a UTF-8 locale, so text outside ASCII reads unchanged,
 * and UTC, so a start time reads the same whatever zone the host is in. See `census`.
 */
const PS_ENV = { LC_ALL: 'C.UTF-8', TZ: 'UTC0' };

/**
 * How long L0 waits for one read of the process table before it gives up on the census and kills
 * the group unnamed. A judgment, not a measurement. Its premise is a measurement: 20 reads of one
 * four-process group, the census's own `ps -ww -g <group> -o pid=,ucomm=,command=` with macOS
 * 27.0's `ps` on 2026-09-27, took 1.0 to 1.6 ms each. Five seconds is over a thousand times that, room for a loaded host, while a
 * read that hangs holds a kill back by no more than five seconds.
 */
export const READ_TIMEOUT = 5_000;

/**
 * How long L0 reads a command's output once its group is empty before it stops, because a process
 * that left the group holds a pipe open. A judgment, not a measurement. Its premise: once the group
 * is empty, every byte the group wrote is already in the pipes, and the output is only what the
 * group wrote (the Failure model), so the bound waits for nothing of the command's own but a read
 * of what is buffered. That read is measured: with no process outside the group holding a pipe,
 * both pipes closed at most 0.129 ms after the group was empty, over 400 calls of this adapter
 * writing 300,000 bytes, half of them leaving a survivor on both pipes, with Node 26.5.0 on macOS
 * 27.0 on 2026-09-27. One second is over seven thousand times that, room for a loaded host, and
 * costs a command whose output a detached process holds one second.
 *
 * A process that left the group and holds a pipe is outside containment (the owner's Q6 on #332),
 * so what it writes is not the group's, and the bound does not keep it out. What it writes before
 * the bound passes is in the result, among the group's own bytes where it wrote while the group
 * ran; what it writes after is dropped, because L0 closes the pipes then. How much lands depends on when it writes: the engineer judge on
 * #361 saw a holder printing a line every millisecond put 198 lines into standard output.
 */
export const OUTPUT_BOUND = 1_000;

/**
 * How long L0 goes on killing a group that holds nothing but zombies before it settles. A zombie
 * cannot run, but it keeps its group in being, so a process can still join the group, and L0 kills
 * any that does within the bound. A zombie whose parent never reaps it is left behind once the
 * bound passes. A judgment, not a measurement. Its premise is a measurement: over 30 calls of this
 * adapter, 10 each of the three tests in `test/process-adapter.test.mjs` whose group holds a zombie
 * that is reaped (the forkers, the process that joins after the kill, and the zombie left out of
 * the census), 12 read only zombies before the group was empty, and each was empty 2 to 5 ms
 * later, with Node 26.5.0 on macOS 27.0 on 2026-09-27. One second is 200 times that, room for a
 * loaded host, and costs a group whose zombie is never reaped one second.
 */
export const UNREAPED_BOUND = 1_000;

/**
 * The longest L0 pauses between two looks at a group it is waiting on. The pause starts at one
 * millisecond and doubles up to this, so a wait costs next to no processor time however long it
 * lasts. A judgment, not a measurement.
 */
const LONGEST_PAUSE = 50;

/**
 * How long after its first kill of a group L0 goes on killing a member that is still alive, and how
 * long after its kill of a process working in a dispatch's directory it waits for that process to
 * end, before it records the process as one it could not end and settles (`R-STATE-19`). A member
 * L0 may not signal is recorded once two looks in a row find it so (`unended`). The exit cleanup
 * waits on its own bound, the read timeout, in its place. A judgment, not a measurement, set by the
 * architect (ruling 15). Its premise is that it stays at least ten times above the kill loop's
 * worst case, measured from its first kill of the group to its last, with Node 26.5.0 on macOS 27.0
 * (#539):
 *
 * - worst 94.6 ms, in 6 rounds, over 10 runs of the 250-deep chain test in
 *   `test/process-adapter.test.mjs` at `7a67ffd`, each started at a one-minute load of 24 or less,
 *   on 2026-10-03;
 * - one round in each of the 12 calls whose group was still occupied at the kill, over 22 runs of
 *   300 `git fetch`es each through this adapter at `1bbd7ec`, started at loads of 60.97 to 125.82,
 *   on 2026-10-02.
 *
 * Ten seconds is over 100 times the worst of those. How long the loop takes against a group that
 * forks rapidly without bound was not measured (`ended`).
 */
export const KILL_BOUND = 10_000;

/**
 * How long from its start the exit cleanup goes on ending groups with their census and sweep. Past
 * it, each group it has not reached has the kill of the group alone (`killedBare`). A group it has
 * begun, it finishes. A judgment, not a measurement. Its premises: the architect's reading on
 * #1240 that nine ordinary cleanups fit in about 3 s, and Q-e2's slowest cleanup of 5.5 s, the cost
 * of a process table that hangs, which is paid once (`unanswered`).
 */
export const EXIT_CARE_BOUND = 15_000;

/**
 * The longest the exit cleanup's reads can hold the process's ending: `EXIT_CARE_BOUND`, and 40 s
 * for the one dispatch that can be in progress when it passes. A reading of the deadlines, which
 * `test/exit-cleanup.test.mjs` bounds with a host that answers each read at its last moment: 5 s each for
 * the tracker and its post-kill reads, 5 for `containNow`'s census, 5 and 5 spare before its
 * kill, 5 for its confirmation, and 5 and 5 for the shared sweep of both directories. It bounds reads alone: a hung sink write, or a process stuck in
 * the kernel, is outside it. It stays below the 60 s launchd allows on macOS 27.2
 * (`ARCHITECTURE.md`, "Supervising `run`"). L0 answers it here, since these deadlines are L0's, and
 * `launchdExitTimeout` hands it on.
 */
export const EXIT_BOUND = 55_000;

/** The pause after `wait`, doubling it up to `LONGEST_PAUSE`. */
const longer = (wait) => Math.min(Math.max(1, 2 * wait), LONGEST_PAUSE);

/**
 * The `code` of the failure a call rejects with when the sink refused an event it had to record,
 * so its caller tells it from a command that never started without reading the message.
 */
export const EVENT_REFUSED = 'EVENT_REFUSED';

/**
 * The signals L0's exit cleanup handles: every signal whose default action ends a Node process and
 * that Node lets a listener handle safely (`ARCHITECTURE.md`, "Failure model"). Node and the OS
 * decide which those are, and `test/exit-cleanup.test.mjs` asks both, for every signal Node names
 * (`D16` rule 2).
 */
const namedSignal = (name) => Object.hasOwn(constants.signals, name);
// Linux ends a process on SIGIO by default; macOS leaves it running. The signal probes ask both.
const ioTerminates = process.platform === 'linux';
export const HANDLED = ['SIGHUP', 'SIGINT', 'SIGQUIT', 'SIGTRAP', 'SIGABRT', 'SIGUSR2', 'SIGALRM', 'SIGTERM', 'SIGXCPU', 'SIGVTALRM', 'SIGSYS', 'SIGPWR', 'SIGSTKFLT', ...(ioTerminates ? ['SIGIO'] : [])].filter(namedSignal);

/**
 * Every other signal Node names, by why the cleanup leaves it out. An ending by one of the first
 * three kinds is being killed outright, and a later start's kill of the recorded groups answers it.
 */
export const LEFT_OUT = {
  // No process can catch these, and Node refuses a listener for either.
  uncatchable: ['SIGKILL', 'SIGSTOP'],
  // Node's documentation: after a real one, not raised by `kill`, the process is in a state from
  // which it is not safe to call a listener.
  unsafe: ['SIGSEGV', 'SIGBUS', 'SIGFPE', 'SIGILL'],
  // V8's sampling profiler sends it to the process itself. Under `--cpu-prof`, a Node process with
  // a listener for it was ended by it, where one without a listener exited 0: 5 runs of each on
  // Node 26.5.0 and 1 on 20.20.2, macOS 27.0, 2026-09-27.
  profiler: ['SIGPROF'],
  // Node reserves it to start its inspector, and it does not end a Node process.
  inspector: ['SIGUSR1'],
  // Its default action, or Node's own disposition, does not end a Node process: it ignores the
  // signal, or stops the process.
  harmless: ['SIGPIPE', 'SIGCHLD', 'SIGCONT', 'SIGTSTP', 'SIGTTIN', 'SIGTTOU', 'SIGURG', 'SIGXFSZ', 'SIGWINCH', 'SIGINFO', ...(ioTerminates ? [] : ['SIGIO'])].filter(namedSignal),
  // Other names for handled signals: SIGABRT, and on Linux SIGIO.
  alias: ['SIGIOT', 'SIGPOLL'].filter(namedSignal),
};

/**
 * Every call L0 has in flight, from the step that creates the group until a turn
 * after the call settles, with what the exit cleanup needs to end and record it: the call's `L0`
 * emitter, its `ps` and read timeout, the step its caller handed it for the exit, the command's
 * child process, which says how the command ended where Node has reaped it, the kills the call has
 * made and not yet recorded, and whether the call has emptied the group.
 */
const calls = new Map();

/** Whether the command of the dispatch `watch` is of still runs: a child Rigger has not reaped, whose pid the system gives to no other, whatever a read shows. */
const runs = (watch) => watch !== undefined && [...calls.values()].some((call) => call.watch === watch && call.child.exitCode === null && call.child.signalCode === null);

/**
 * Whether a read ties `listing`, each process it listed in `group` by its pid and start, to the dispatch of `watch`, so that a later pass
 * may know the group by it (`killRecordedGroup`): the command `ran` throughout the read, the read lists the leader at its start, or it
 * lists a process, alive or a zombie, that the listing kept before holds too. That no member started before the leader ties nothing:
 * another program's group can look the same.
 */
const ties = (watch, group, started, listing, ran) => ran || (listing.has(group) && listing.get(group) === started) || [...listing].some(([pid, start]) => watch?.members?.get(pid) === start);

/**
 * Adds `processes`, by pid and start, to those a read proved the dispatch's, in L1's `proved` of `watch`: listed in a group the read `ties`
 * to it, descended from one so proved, or working in its directory. L1 gives a pass no other to signal by its pid (`proven`).
 */
const prove = (watch, processes) => { for (const [pid, started] of processes) watch.proved?.set(pid, started); };

/** Has `watch` mark its entry `vacated`, but never while its command `runs`. Every mark L0 makes is made here. */
const vacate = (watch) => { if (watch !== undefined && !runs(watch)) watch.vacate(); };

/** Hosts have separate clocks; each host serializes whole-table reads for all its dispatches. */
const trackers = new WeakMap();
const active = (host) => [...calls.values()].filter((call) => call.host === host && call.tracking);
function trackerOf(host) {
  if (!trackers.has(host)) trackers.set(host, { queue: [], waiting: [] });
  return trackers.get(host);
}

/** All reads serve running dispatches; a final read queues without moving periodic service. */
function scan(host, dispatches) {
  const tracker = trackerOf(host);
  // A queued periodic read also serves a dispatch admitted after an idle interval.
  if (dispatches === undefined && tracker.queue.some((request) => request.dispatches === undefined)) return;
  return new Promise((resolve) => {
    tracker.queue.push({ dispatches, resolve });
    serviceTracker(host);
  });
}

/**
 * Waits out the next whole-table read to end, for an ending whose own final read has just failed.
 * Reads run one at a time, so the next began after that ending did, and serves it whichever
 * dispatch it was taken for. An ending that queued its own would wait on every one queued before it.
 */
function nextScan(call) {
  return new Promise((resolve) => {
    trackerOf(call.host).waiting.push({ ending: call, resolve });
    serviceTracker(call.host);
  });
}

/**
 * One owner advances the tracker: at most one read is in flight and one timer pending.
 * Only a settling read arms the next period, with the last periodic start's remaining time
 * (zero when overdue). Queued first/final reads run before arming. A final read never moves
 * that start or cancels a peer's timer. Every answer serves its starting recipients and all
 * dispatches whose final read has not settled, including those admitted and ended during
 * this read. Stopping periodic service does not revoke an answer owed before the final read.
 */
function serviceTracker(host) {
  const tracker = trackerOf(host);
  if (tracker.reading) return;
  // An ending that waits on the next read has one taken for it alone only where none is queued.
  const request = tracker.queue.shift() ?? (tracker.waiting.length > 0 ? { dispatches: [], resolve() {} } : undefined);
  if (request !== undefined) {
    tracker.reading = true;
    Promise.resolve().then(async () => {
      if (request.dispatches === undefined) tracker.began = host.clock.elapsed();
      const running = active(host);
      // A periodic read left no dispatch to serve reads nothing, so those waiting wait on.
      const waited = request.dispatches === undefined && running.length === 0 ? [] : tracker.waiting.splice(0);
      const serving = [...new Set([...(request.dispatches ?? []), ...waited.map(({ ending }) => ending), ...running])];
      await reading(tracking(serving, host), host.ps, serving[0]?.readTimeout ?? READ_TIMEOUT, undefined, serving[0]?.trace, host);
      tracker.reading = false;
      for (const { resolve } of [request, ...waited]) resolve();
      serviceTracker(host);
    });
  } else if (tracker.timer === undefined && active(host).length > 0) {
    tracker.timer = host.clock.schedule(Object.assign(() => {
      tracker.timer = undefined;
      return scan(host);
    }, { tracker: true }), Math.max(0, 1000 - (host.clock.elapsed() - tracker.began)));
    tracker.timer?.unref?.();
  }
}

/** Stops this dispatch's periodic service, preserving the cadence of any other dispatch. */
function stopTracking(call) {
  call.tracking = false;
  const tracker = trackerOf(call.host);
  if (active(call.host).length === 0 && tracker.timer !== undefined) {
    call.host.clock.cancel(tracker.timer);
    tracker.timer = undefined;
  }
}

/**
 * One whole-table observation closes each dispatch's descendant set, retaining its first identity.
 *
 * It keeps in each dispatch's `readFailure` whether a failed read of the whole table stands
 * (`ARCHITECTURE.md`, "Failure model"): `failed`; or `answered`, where a later read succeeded once
 * the command had returned, which settles the failure only where the ending leaves no other sign
 * (`handSigns`); or nothing, where none failed or a later read succeeded as the command ran. A
 * dispatch the exit cleanup has taken keeps what it had, since its reads settle nothing. It tells
 * each dispatch's `watch`, L1's (`watched`), of a read that failed, of one that settled the failure as the
 * command ran, and, once the dispatch is ending, of each of its processes the read lists.
 *
 * One read is made for each of `dispatches`, and for each other that runs as it answers or whose ending
 * still waits for its own last one. It says nothing of any other dispatch, and marks no other's entry.
 */
function* tracking(dispatches, host) {
  if (dispatches.length === 0) return;
  const began = host?.clock.elapsed();
  const begun = new Map([...calls.values()].map((call) => [call, { ran: runs(call.watch), vacated: call.watch?.entry?.vacated === true }]));
  const recipients = () => [...new Set([...dispatches, ...(host === undefined ? [] : [...calls.values()].filter((call) => call.host === host && call.tracked !== undefined && !call.trackerEnded))])];
  try {
    const printed = yield ['-A', '-o', 'pid=,ppid=,pgid=,lstart='];
    // The whole table always holds `ps` itself, so a read that lists nothing shows and settles nothing. It has ended, so a failure pending can stand after it.
    if (printed.trim() === '') {
      for (const call of recipients()) if (!call.exiting) call.watch?.read(began, true);
      return;
    }
    const table = [...rowsOf(printed)].map(([pid, row]) => {
      const fields = /^\s*(\d+)\s+(\d+)\s+(.+)$/.exec(row);
      if (!fields) throw new Error(`the tracker cannot read process ${pid}: ${row}`);
      return { pid, parent: Number(fields[1]), group: Number(fields[2]), started: secondsOf(fields[3]) };
    });
    for (const call of recipients()) {
      // A read that lists the recorded leader was taken while the group was the dispatch's, though another read or a signal has marked the
      // entry since. With no such leader, once the entry is marked the group ties no process to the dispatch. A read under way as the group
      // emptied can hold it as it was, so what the group alone shows then is told by pid alone, and L0 signals none of it. Once a read has
      // shown another program's leader there, a late read drops what the group alone ties only where it lists another leader itself.
      const running = call.child.exitCode === null && call.child.signalCode === null;
      // A read begun before the group was made can list an earlier one at its id, which the start times tell from it.
      const members = new Map(table.filter(({ pid, group }) => pid === call.child.pid || group === call.child.pid).map(({ pid, started }) => [pid, started]));
      // A read that lists none of the group can predate a member or the group itself, so a signal, asked now, says whether its id has gone (`heard`).
      if (members.size === 0) occupied(call.child.pid, call.kill);
      const ours = (call.started !== undefined && members.get(call.child.pid) === call.started) || (running && (begun.has(call) || call.started === undefined)) || (recorded(begun.has(call) ? call.watch : undefined, call.watch?.entry?.vacated ? [] : call.events, 'survivor.unended', call.child.pid, call.started, members, begun.get(call)?.ran) && !call.watch?.entry?.vacated);
      const listed = ours || !((!begun.has(call) && [...members].some(([pid, start]) => pid === call.child.pid || start < call.started)) || begun.get(call)?.vacated || (others.has(call.watch?.entry) && members.has(call.child.pid)));
      const [tracked, tied] = [call.tracked, ours && call.watch !== undefined && ties(call.watch, call.child.pid, call.started, members, running && begun.has(call))];
      // What a later pass knows the group by, once its leader has gone (`killRecordedGroup`), and each process it may signal by its pid.
      if (tied) prove(call.watch, call.watch.members = members);
      if (call.readFailure !== undefined && !call.exiting) {
        call.readFailure = running ? undefined : 'answered';
        if (running) call.watch?.answered();
      }
      // A retained pid establishes ancestry only while this read shows its original identity.
      // Its replacement cannot add children or overwrite that identity; earlier descendants stay.
      const matching = table.filter(({ pid, started }) => !tracked.has(pid) || tracked.get(pid) === started);
      const [parents, added] = [new Set(), []];
      // What this read proves descends from the dispatch is found first: from a process already proved, or through a group it ties. The ending
      // acts on the rest too, but it proves nothing to a later pass.
      for (const proves of [true, false]) {
        for (const { pid, started, group } of matching) if ((tracked.has(pid) && (!proves || call.watch?.proved?.get(pid) === started)) || ((proves ? tied : listed) && group === call.child.pid)) parents.add(pid);
        let grew;
        do {
          grew = false;
          for (const member of matching) {
            if (parents.has(member.pid) || !parents.has(member.parent)) continue;
            parents.add(member.pid);
            grew = true;
            if (!ours && !tracked.has(member.parent)) continue;
            for (const each of proves && call.watch?.proved ? [tracked, call.watch.proved] : [tracked]) each.set(member.pid, member.started);
            added.push({ pid: member.pid, started: member.started });
          }
        } while (grew);
      }
      if (!call.tracking && !call.exiting) for (const { pid, started } of matching) if (parents.has(pid)) call.watch?.seen({ pid, ...(ours || tracked.has(pid) ? { started } : {}) });
      // L1 makes no sign of what it is told while no failure is pending, so the dispatch's own read names these itself.
      if (!ours && call.watch?.entry?.vacated) call.events.push(...[...parents].filter((pid) => !tracked.has(pid) && answers(pid, call.kill)).map((pid) => ['survivor.unended', { pid, reason: 'L0 could not tell whether it is the dispatch\'s: a read taken as its group emptied tied it to the dispatch by the group alone' }]));
      // A caller that cannot record what this read added leaves it tracked here alone, so the
      // dispatch's ending still ends it ("Failure model"), and its failure fails no read.
      try {
        if (added.length > 0) call.onTracked?.(call.child.pid, added);
      } catch {
        // Kept in memory; the record names it no more than the caller managed to write.
      }
    }
  } catch (error) {
    for (const call of recipients()) {
      Object.assign(call, { trackerUnread: error.message, readFailure: 'failed' });
      if (!call.exiting) call.watch?.failed(began, error.message, { kind: 'dispatch', reason: error.message });
    }
  }
}

/**
 * Selects recorded identities by pid, and confirms them again while the sweep holds them stopped.
 * Given `unended`, as a later start's sweep is, it names there each pid it drops and why, and takes
 * a start time it cannot read, or a read that fails, as one that no longer matches.
 */
function* trackedIn(tracked, pids = [...tracked.keys()], unended) {
  if (pids.length === 0) return [];
  let rows;
  try {
    rows = rowsOf(yield ['-p', pids.join(','), '-o', 'pid=,lstart=']);
  } catch (error) {
    // A later start takes a start time it cannot read as one that no longer matches, each read's
    // failure as each pid's unreadable start.
    if (unended === undefined) throw error;
    rows = new Map(pids.map((pid) => [pid, error.message]));
  }
  return [...rows].filter(([pid, start]) => {
    let seconds;
    try {
      seconds = secondsOf(start);
    } catch (error) {
      if (unended === undefined) throw error;
    }
    if (seconds === tracked.get(pid)) return true;
    unended?.set(pid, `${UNCONFIRMED} started at ${tracked.get(pid)}, so it left it: ${seconds === undefined ? `its start time could not be read: ${start}` : `${REPLACED} ${seconds}`}`);
    tracked.delete(pid);
    return false;
  }).map(([pid]) => pid);
}

/** How L0 says it left a process running that it could not confirm as one recorded, and then that another process is at its pid now. */
const UNCONFIRMED = 'L0 could not confirm it is the process recorded as';
const REPLACED = 'its start time is';
const replaced = (reason) => reason.startsWith(UNCONFIRMED) && reason.includes(`, so it left it: ${REPLACED}`);

/**
 * Whether `reason`, why L0 recorded a process as not ended, says only that a read failed, so nothing
 * shows it alive past the bound on its kill nor that L0 may not signal it. While Rigger runs, that
 * is part of a failed read and no sign of its own (`R-STATE-41`).
 */
export const unshown = (reason) => reason.startsWith(NOT_SHOWN) || reason.startsWith(STILL_ALIVE_UNREAD) || reason.startsWith(UNCONFIRMED);

/** Every read of the process table a census has in flight, so the exit cleanup can end it. */
const reads = new Map();

/**
 * Each `ps` a read of which the exit cleanup gave up on as it ran, by the timeout it waited out.
 * The cleanup reads it no more, so a process table that never answers holds the process's ending
 * back by one read timeout, and not by one for each read of each group it holds (`runNow`). One
 * exception: a census of a dispatch's directory that gave up on it at its own bound before it sent
 * its kill reads it again in its wait on what it killed, which has a bound of its own (`sweptNow`).
 */
const unanswered = new Map();

/**
 * When the exit cleanup's reads of the process table began to fail, where the last one failed: the
 * start of the first read of the run that failed. So it waits out `UNREAPED_BOUND` on a table it
 * cannot read once, whatever the groups it holds, and a read that hung for that long uses it up
 * (`emptied`, `runNow`).
 */
let unreadSince;

/**
 * Every pass L0 is making over a group L1 recorded while Rigger runs (`killRecordedGroup`), which no
 * call of `calls` holds, so the exit cleanup can end it: its host, its group and its emitter, the
 * `events` it has not yet recorded, `end`, which ends the step it is in by signals alone, and
 * whether the exit has ended it, as `exited`.
 */
const passes = new Set();

/** The synchronous steps the exit cleanup takes last, once it has made its kills. */
const steps = [];

/**
 * Hands L0 a synchronous `step` its exit cleanup takes last, after it has killed every group it
 * holds, recorded each kill and taken each caller's own step. A verb hands over its sink's end
 * when it opens the sink, so the kills are among what the sink writes (ruling 3, §3, on #332).
 */
export function atExit(step) {
  steps.push(step);
}

/**
 * Whether the exit cleanup is installed, which L0 does before it creates its first group. Before,
 * because a signal with no listener ends the process by the signal's default action at once, so
 * one that landed between the spawn and the install would leave the new group running, unkilled
 * and unrecorded.
 */
const installed = new WeakMap();

/**
 * Installs the exit cleanup, once: on `exit`, and ahead of every other listener on every signal in
 * `HANDLED`. It stays ahead: a listener put ahead of it later has it put back in front before
 * anything else runs, because a signal is only ever emitted from the event loop.
 */
function installCleanup(host) {
  const { ending } = host;
  if (installed.has(ending)) return;
  const onSignal = receiveSignal.bind(null, host);
  installed.set(ending, onSignal);
  if (ending === realHost.ending) process.on('exit', cleanup.bind(null, ending));
  else ending.on('exit', cleanup.bind(null, ending));
  for (const name of HANDLED) ending.prependListener(name, onSignal);
  ending.on('newListener', (name) => {
    if (HANDLED.includes(name)) queueMicrotask(() => ahead(name));
  });

  /** Puts `onSignal` first among `name`'s listeners, where it is there at all. */
  function ahead(name) {
    const listeners = ending.listeners(name);
    if (!listeners.includes(onSignal) || listeners[0] === onSignal) return;
    // Node removes the last instance of a listener added twice, which is the one behind.
    ending.prependListener(name, onSignal);
    ending.removeListener(name, onSignal);
  }
}

/**
 * On signal `name`, cleans up first, and then leaves the process to end as it would have with no
 * cleanup. So it takes itself off the signal before any other listener runs: they then find only
 * each other, as they would have. Where none is left, Node gives the signal its default action
 * again, and raising it ends the process by it. Where one is left, the process ends as that
 * listener has it, and a process it keeps running has the cleanup back on the signal a turn later.
 *
 * It runs ahead of every other listener, so a `once` listener that has not yet run is still
 * counted, and no listener can end the process before the cleanup has run.
 */
function receiveSignal(host, name) {
  const { ending } = host;
  const onSignal = installed.get(ending);
  cleanup(ending);
  ending.removeListener(name, onSignal);
  if (ending.listenerCount(name) === 0) host.signal(host.pid(), name);
  else setImmediate(() => ending.listeners(name).includes(onSignal) || ending.prependListener(name, onSignal));
}

/**
 * L0's exit cleanup, synchronous because Node runs an `exit` listener synchronously. It ends every
 * read of the process table still in flight, and every pass over a recorded group, by signals alone
 * (`endedPass`); then, for every call in flight whose group the call
 * has not emptied, it ends the group as the call would have, and confirms it (`containNow`), until
 * `EXIT_CARE_BOUND` has passed since it reached its first call, by that call's host clock, and past
 * that it kills each remaining group bare (`killedBare`); and only then records
 * each kill, the call's own unrecorded kills first, and writes to standard error every kill the
 * sink refused, since no caller is left to report it to. It then takes each caller's step for its
 * group, handing it how the command ended (`endingOf`), which is L1's removal of the group's
 * entry and its record of the dispatch's end; and last the steps handed to `atExit`. A failure in any of these is
 * written to standard error and never stops the rest, nor changes how the process ends.
 *
 * It ends only the calls in flight when it runs, and lets each go, so a process that a signal
 * listener of its caller keeps running has the groups it starts later ended at its next ending.
 * So it can run more than once, and each step handed to `atExit` must bear being taken again, as
 * the sink's end does. Each time it runs, it reads again a process table it gave up on before
 * (`unanswered`).
 */
function cleanup(ending) {
  for (const [read, host] of reads) {
    if (host.ending === ending) host.killChild(read, 'SIGKILL');
  }
  unanswered.clear();
  unreadSince = undefined;
  for (const pass of [...passes]) if (pass.host.ending === ending) attempt(() => endedPass(pass));
  const ended = [];
  let began;
  // Marked before the first read, which serves every call still held.
  for (const call of calls.values()) if (call.host.ending === ending) call.exiting = true;
  for (const [key, call] of calls) {
    if (call.host.ending !== ending) continue;
    calls.delete(key);
    const group = call.child.pid;
    if (call.tracked !== undefined) stopTracking(call);
    attempt(() => call.letGo?.());
    attempt(() => {
      const now = call.host.clock.now();
      began ??= now;
      ended.push([group, call, call.contained ? {} : now - began < EXIT_CARE_BOUND ? endedNow(group, call) : killedBare(group, { kill: call.host.signal })]);
    });
  }
  const unrecorded = ended.flatMap(([, call, { kills = [] }]) => {
    const events = [...call.events.splice(0), ...kills];
    handSigns(call, events);
    return record(call.emitter, events);
  });
  if (unrecorded.length > 0) attempt(() => writeWhole(`${refused(unrecorded).message}\n`));
  for (const [group, { onExit, child }, look] of ended) attempt(() => onExit?.(group, { ...endingOf(child, look), ...(look.unswept === undefined ? {} : { unswept: look.unswept }) }));
  if (ending === realHost.ending) for (const step of steps) attempt(step);
}

/** The failure a pass's step ends with where Rigger exits: the end of a read cut at its deadline, so the step takes the path it has for one. */
const leaving = () => Object.assign(new Error('Rigger exited before the read ended'), { code: LATE });

/** Runs a step's `looks`, `fresh` where none of it has run, to its end with every read and pause it asks for failed, so by signals alone, and hands back what it returns. */
function bySignals(looks, fresh) {
  let look = fresh ? looks.next() : looks.throw(leaving());
  while (!look.done) look = looks.throw(leaving());
  return look.value;
}

/**
 * Ends `pass` for the exit cleanup, with no read: the step it is in kills each process it had
 * confirmed and resumes every other it had stopped (`R-STATE-18`), and each event it had not yet
 * recorded is. What it saw and did not show gone, `watch` has already been told of.
 */
function endedPass(pass) {
  passes.delete(pass);
  pass.exited = true;
  try {
    pass.end?.();
  } finally {
    const unrecorded = record(pass.emitter, pass.events.splice(0));
    if (unrecorded.length > 0) writeWhole(`${refused(unrecorded).message}\n`);
  }
}

/**
 * What `read` answers of a step's `looks`, where the exit cleanup may end `pass`, the pass it is a
 * step of, meanwhile: `ended` is then handed what the step returned, or returns as it ends by
 * signals alone. An exit after the step has ended finds the same, until the pass takes what it did.
 */
async function endable(pass, looks, ended, read) {
  if (pass === undefined) return read(looks);
  let done;
  const kept = (function* () { done = { value: yield* looks }; return done.value; }());
  pass.end = () => ended(done === undefined ? bySignals(kept) : done.value);
  const answer = await read(kept);
  // A process a signal listener keeps running past the exit goes on with no pass the exit ended.
  if (pass.exited) throw leaving();
  return answer;
}

/**
 * Kills `group` for the exit cleanup once `EXIT_CARE_BOUND` has passed: the group's kill and nothing
 * else, so no read, and no search of the call's directories. Hands back the kill of the group to
 * record, where signal 0 still reaches the group, and as `unread` and `unswept` why it did no more
 * (`R-STATE-28`). `unswept` tells the caller's step to keep the group's entry, so that the next
 * start sweeps those directories, which it does whether the group is still there or not.
 */
function killedBare(group, { kill }) {
  const why = `the exit cleanup had run for ${EXIT_CARE_BOUND} ms, so it killed the group without reading it or searching its directories`;
  if (!occupied(group, kill)) return { kills: [], unread: why, unswept: why };
  signal(group, 'SIGKILL', kill);
  return { kills: [['group.killed', { group, census: why }]], unread: why, unswept: why };
}

/**
 * How the command `child` ran ended, as the exit cleanup finds it: `{ exit }`, its exit code, or
 * `{ unread }`, why its status could not be read. Where Node has reaped the command, Node says how
 * it ended. Otherwise the command is a zombie, since Node reaps no child while the cleanup runs,
 * and `leader` is the wait status `ps` read for it as `xstat` on the kill's last look: its own
 * exit where it had exited, or the cleanup's kill. Only a read shows how it ended: where the reads
 * after the kill failed, or answered without listing the leader, a leader signal 0 still reaches is
 * not shown to have ended (`containNow`), and `unread` says so and why. Otherwise `unread`
 * says why, and nothing tells the command's own exit from the kill: the command may have exited
 * before the cleanup ran, and where the census's reads failed too, even a command the cleanup
 * killed cannot be told from one that exited.
 */
function endingOf(child, { leader, unread }) {
  if (child.exitCode !== null) return { exit: child.exitCode };
  if (child.signalCode !== null) return { exit: signalled(child.signalCode) };
  if (leader === undefined) return { unread: `the exit cleanup could not read the command's status: ${unread}` };
  // `ps` prints the wait status in hexadecimal. Its low seven bits are the signal that ended the
  // process, where one did, and the byte above them its exit code (wait(2): WTERMSIG, WEXITSTATUS).
  const status = Number.parseInt(leader, 16);
  const ending = status & 0x7f;
  return { exit: ending === 0 ? (status >> 8) & 0xff : 128 + ending };
}

/**
 * The exit code of a process signal `name` ended. It has none of its own, so it takes the one a
 * shell gives it: 128 and the signal's number, which is never 0.
 */
const signalled = (name) => 128 + constants.signals[name];

/** Takes `step`, writing to standard error why it failed, where it does. */
function attempt(step) {
  try {
    step();
  } catch (failure) {
    try {
      writeWhole(`L0's exit cleanup: ${failure.stack ?? failure}\n`);
    } catch {
      // Standard error is gone, and nothing is left to tell.
    }
  }
}

/**
 * The largest delay, in milliseconds, one of Node's timers keeps. Node owns this fact and exports
 * no name for it. Past it, Node warns with a `TimeoutOverflowWarning` and sets the delay to 1 ms,
 * which would end at once a command given more time than that, so a longer delay is kept over
 * several timers (`whenElapsed`). This copy is tied to Node by a test that asks Node's timer
 * (`D16` rule 2).
 */
export const TIMER_MAX = 2 ** 31 - 1;

/**
 * The `code` of the failure a call rejects with when its command never started, so its caller
 * tells it from a refused event without reading the message.
 */
export const NOT_STARTED = 'NOT_STARTED';

/** Every chunk `stream` carries, as one buffer, once the stream has closed. */
async function drained(stream) {
  const chunks = [];
  stream.on('data', (chunk) => chunks.push(chunk));
  await once(stream, 'close');
  return Buffer.concat(chunks);
}

/**
 * Whether any process is left in `group`: signal 0 reaches a group while it has a member.
 *
 * `EPERM` counts as a member left. Measured with Node 26.5.0 on macOS 27.0 on 2026-09-27, over
 * 200 groups each SIGKILLed with two members: the kernel answered `EPERM` once in every one of
 * them while its members were exiting, and `ESRCH` on a later poll.
 */
const occupied = (group, kill = SIGNAL) => answers(-group, kill);

/**
 * The host's signal call takes a
 * pid, or a group's id negated, and a signal, and throws as `process.kill` throws.
 */
const SIGNAL = realHost.signal;

/**
 * `kill`, which keeps at once, before anything else is awaited, what a signal alone shows: with L1's `watch` that `group` holds
 * no process, so its id can only be another's from then on, and with L1's `watch` each process L0 may not stop or kill.
 *
 * Every signal but the exit cleanup's to a group goes through here, so here is where the mark is asked before each: once the
 * entry is `vacated`, the group is answered as one that holds no process, and nothing is sent to it.
 */
const heard = (kill, group, watch) => (watch === undefined ? kill : (target, name) => {
  try {
    if (target === -group && watch.entry?.vacated) throw Object.assign(new Error(`group ${group} is no longer the dispatch's`), { code: 'ESRCH' });
    return kill(target, name);
  } catch (error) {
    if (error.code === 'ESRCH' && target === -group) vacate(watch);
    if (error.code === 'EPERM' && target > 0 && (name === 'SIGSTOP' || name === 'SIGKILL')) watch.unended({ pid: target, reason: 'EPERM' });
    throw error;
  }
});

/** Whether signal 0 reaches `target`, a pid or a group's id negated, through `kill`, `EPERM` counting as reached. */
function answers(target, kill = SIGNAL) {
  try {
    kill(target, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    if (error.code === 'EPERM') return true;
    throw error;
  }
}

/**
 * Kills every process left in `group` through `kill`, and settles once the group is empty, or once
 * `UNREAPED_BOUND` has passed with no read of its states finding a member that is not a zombie, and
 * hands back as `stuck` each member L0 could not end, by pid, with why: `EPERM` where L0 may not
 * signal it, or that it was still alive `bound` milliseconds after the first kill; and as `joined`
 * whether a read after the kill listed a process, alive or a zombie, that `listed`, every process
 * the read just before the kill listed, did not hold; and as `unread` why a read after the kill
 * failed, where one did, since the kill of the group may then have ended a process no read listed;
 * and as `unlisted` why, where every read after the kill failed, so none showed any member's state;
 * and as `unconfirmed`, where a read after the kill succeeded and the last read failed, the pids the
 * last read that succeeded found alive, as `alive`, and why a read after it failed, as `why`.
 * A look that finds every member still alive answering `EPERM` to signal 0, asked of each by its
 * pid, settles at once, because no kill can reach any of them. The wait is on those conditions, looked at after each pause, so
 * nothing else in Rigger stops meanwhile, and it takes no cap on its rounds: a cap that stopped
 * killing while a member lived would leave it alive (ruling 14).
 *
 * A read that fails, or times out, finds no such member, so the call settles whatever the process
 * table does. A group whose table L0 cannot read is still sent the kill on every look until
 * `UNREAPED_BOUND` passes.
 *
 * The kill is sent again on every look, because a process can be in the group without having
 * received it. One forked while the kernel delivers a group kill can miss it and run on: the
 * engineer judge on #354 saw that in 9 of 12 runs of a survivor forking in a loop, macOS 27.0,
 * 2026-09-27, where the group was running at the kill. And a process outside the group can join it
 * after the kill while a zombie keeps it in being.
 *
 * Where the loop's end can be wrong (`D16` rule 3): how long it takes to end a group that forks
 * rapidly without bound, such as a fan-out of hundreds of children, was not measured (the owner's
 * O66 on #539), and that case is a known gap. `bound` is what ends the wait there, with each member
 * still alive recorded as not ended.
 */
async function ended(group, { ps, readTimeout, kill, host, step, confirm }, bound, listed) {
  const since = host.clock.elapsed();
  const refused = new Set();
  let unreapedSince;
  let joined = false;
  // Why a read after the kill failed, where one did, and whether one after the kill succeeded.
  let unread;
  let read = false;
  // The pids the last read that succeeded found alive, and why a read after it failed, where one did.
  let shown = [];
  let lastFailure;
  const settled = (stuck) => ({ stuck, joined, unread, unlisted: read ? undefined : unread, unconfirmed: read && lastFailure !== undefined ? { alive: new Set(shown), why: lastFailure } : undefined });
  // Whether the group is still the one recorded, or nothing where that cannot be read.
  const confirmed = async () => {
    try { return confirm === undefined || await confirm(); } catch (error) {
      unread ??= error.message;
      lastFailure ??= error.message;
      return undefined;
    }
  };
  for (let wait = 0; ; wait = longer(wait)) {
    if (wait > 0) await host.clock.pause(wait);
    // Each kill follows a read that confirms the group, which `contain` has made for the first.
    const sure = wait === 0 || await confirmed();
    if (sure === false) return settled([]);
    if (sure) signal(group, 'SIGKILL', kill);
    if (!occupied(group, kill)) return settled([]);
    if (wait === 0) continue;
    const began = host.clock.elapsed();
    let rows;
    try {
      const states = ['-g', String(group), '-o', 'pid=,stat='];
      const printed = await runFor(step, ps, states, readTimeout, readTimeout, host);
      step?.read(began, states, printed);
      rows = rowsOf(printed);
      read = true;
      lastFailure = undefined;
    } catch (error) {
      step?.failed(began, error.message);
      unread ??= error.message;
      lastFailure ??= error.message;
      rows = new Map();
    }
    if (listed !== undefined && !step?.entry?.vacated && [...rows.keys()].some((pid) => !listed.has(pid))) joined = true;
    const living = [...rows].filter(([, state]) => live(state)).map(([pid]) => pid);
    if (lastFailure === undefined) shown = living;
    if (living.length > 0) {
      unreapedSince = undefined;
      const stuck = unended(living, kill, host.clock.elapsed() - since >= bound, bound, refused);
      if (stuck !== undefined) {
        for (const each of stuck) step?.unended(each);
        // The group can have emptied, and its id gone to another's, before the read that found these. Where a read shows that or
        // none can say, only what the group held before the kill is named.
        const still = occupied(group, kill) ? await confirmed() : undefined;
        if (still === false || (still === undefined && confirm === undefined)) for (const { pid } of stuck) if (still === false || !listed?.has(pid)) step?.gone(pid);
        return settled(still ? stuck : still === false ? [] : stuck.filter(({ pid }) => listed?.has(pid)));
      }
    } else {
      unreapedSince ??= began;
      if (host.clock.elapsed() - unreapedSince >= UNREAPED_BOUND) return settled([]);
    }
  }
}

/**
 * Each of `live`, the members a look found alive, by pid and why L0 could not end it, where L0 is
 * done waiting on them: where every one answers `EPERM` to signal 0 through `kill` on this look and
 * on the look before it, which `refused` holds and this updates, or where `late` says `bound` has
 * passed. Nothing where it waits on.
 *
 * One answer of `EPERM` is not enough (`D16` rule 3). The kernel answers signal 0 to a group with
 * `EPERM` while its members are exiting (`occupied`), and a member being killed can answer so for
 * a moment too: taking one such answer for good had the exit cleanup record a killed command as
 * having exited 0, in macOS CI's Node 20 job on #553, which the suite's stand-in forces. Not seen on
 * this host: 1,000 groups of two killed at once, each pid asked signal 0 at once, answered `EPERM`
 * none of the times, with Node 26.5.0 on macOS 27.0 on 2026-10-03. So a member counts as one L0 may not signal only once two looks in a row have found it so, with
 * L0's kill sent between them. A process that answers `EPERM` for a moment on each of two looks in
 * a row is taken as refused all the same.
 */
function unended(live, kill, late, bound, refused) {
  const now = new Set(live.filter((pid) => forbidden(pid, kill)));
  const lasting = live.every((pid) => now.has(pid) && refused.has(pid));
  refused.clear();
  for (const pid of now) refused.add(pid);
  if (!lasting && !late) return undefined;
  return live.map((pid) => ({ pid, reason: now.has(pid) ? 'EPERM' : `still alive ${bound} ms after L0's first kill` }));
}

/**
 * The failure for a read of the group after the exit cleanup's kill that answered but left out its
 * leader while signal 0 still reached the leader's pid. Node reaps no child while the cleanup runs,
 * so a leader killed there stays in the group as a zombie, and a read that tells the truth lists it:
 * such a read could not say what the group held (`emptied`).
 */
const leaderUnlisted = (group) => new Error(`the read of the group after its kill did not list its leader, ${group}, while signal 0 still reached its pid`);

/** Why L0 records a process its last read showed alive, where no read could be made once the bound on its kill had passed. */
const STILL_ALIVE_UNREAD = 'still alive when';

/** Why the exit cleanup records a process no read after its kill showed had ended, before why the reads failed. */
const NOT_SHOWN = 'not shown to have ended';

/**
 * Whether the leader of `group`, whose pid is the group's id, answers `EPERM` to signal 0 through
 * `kill` on two looks in a row with L0's kill of the group sent between them, as `unended` takes a
 * member L0 may not signal.
 */
function refusedAcross(group, kill) {
  if (!forbidden(group, kill)) return false;
  signal(group, 'SIGKILL', kill);
  return forbidden(group, kill);
}

/** Whether signal 0 sent through `kill` to `pid` answers `EPERM`: L0 may not signal it. */
function forbidden(pid, kill) {
  try {
    kill(pid, 0);
    return false;
  } catch (error) {
    if (error.code === 'EPERM') return true;
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

/**
 * The live members of `group` just before its kill: `named`, each complete identity from the
 * census's current members or earlier sightings still alive by the confirming read, and `listed`,
 * every pid that read listed. An earlier sighting that the confirming read omits still counts where
 * signal 0 reaches its pid. A member that is a zombie there, or that no longer answers signal 0,
 * exited on its own and is not recorded as killed (`there`). Where any read showed a member but
 * no complete name and command line were obtained, `left` records why the group's kill may have
 * ended it. A new live member in the confirming read is named through `namedNow`. The generator
 * yields each read and pause so both the call and exit cleanup can take it.
 *
 * A read that lists no process while signal 0 still reaches the group is taken again, because a
 * member that is exiting still answers signal 0 (`occupied`) and may not be listed, until the group
 * no longer answers or `deadline`, `timeout` after it began, has passed. Then, or where the read
 * fails, every pid the census saw is read by pid in its place, so one that exited on its own is still
 * told apart, and the kill of the group is recorded beside them with why, since a member the census
 * had not named may have been ended. Where that read fails too, it throws, and the group's kill is
 * recorded alone, with why its processes went unnamed.
 *
 * So one class of read is left unrecorded, and nothing but the process table can close it (`D16`
 * rule 3): a read that exits 0, lists at least one row, and consistently leaves out a live member of
 * the group other than the leader, of the census and this one alike. Such a read is taken as
 * complete, so the group's kill ends that hidden member unrecorded. Two instances: a read that
 * lists only the group's zombies while its leader is dead, and one that lists only a member started
 * after the leader while the leader has been reaped.
 *
 * The leader is left out of the class because the census asks signal 0 of the leader's pid, which
 * is the group's id, and reads again while a read leaves out a leader that still answers
 * (`census`). The start-time read catches a hidden live leader the same way, and the note beside it
 * (`startsIn`) records this same class.
 *
 * No read of the table can find another member it consistently hides, because the table is the
 * only thing that says which pids the group holds. The leader alone is known without it, since its
 * pid is the group's id. Signal 0 to the group says only that some process is in it, live or a
 * zombie, not which: measured with Node 26.5.0 on macOS 27.0 on 2026-09-27,
 * `process.kill(pid, 0)` succeeded on a zombie, and a group left holding only a zombie its parent
 * outside the group never reaps kept answering signal 0 (`UNREAPED_BOUND`). So a read hiding a live
 * member while listing zombies is exactly what the table gives for a group holding only zombies,
 * and one hiding it while listing a later member is exactly what it gives for that member alone.
 * Recording the group's kill whenever signal 0 reaches the group would record the kill of every
 * group left holding only zombies, which L0 did not end.
 */
function* beforeKill(group, members, sightings, kill, timeout, deadline, now = realHost.clock.now) {
  // A settled last round does not erase identities an earlier read obtained.
  const known = [...new Map([...sightings.values()].filter(Boolean).concat(members).map((member) => [member.pid, member])).values()];
  let why;
  for (let wait = 0; why === undefined; wait = longer(wait)) {
    if (wait > 0) yield wait;
    if (!occupied(group, kill)) return { named: [] };
    if (now() >= deadline) {
      why = `the reads of the group just before its kill listed no process for ${timeout} ms while signal 0 still reached it`;
      continue;
    }
    let states;
    try {
      states = rowsOf(yield ['-g', String(group), '-o', 'pid=,stat=']);
    } catch (error) {
      why = `the read of the group just before its kill failed while signal 0 still reached it: ${error.message}`;
      continue;
    }
    if (states.size === 0) continue;
    const named = known.filter(({ pid }) => there(states, pid, kill));
    const listed = new Set(states.keys());
    const extra = [...states].filter(([pid, state]) => live(state) && !known.some((member) => member.pid === pid)).map(([pid]) => pid);
    // A live member the census did not name is named here, before the kill, as the census names one.
    const late = extra.length === 0 ? [] : yield* namedNow(extra);
    const identified = new Set([...named, ...late].map(({ pid }) => pid));
    // Signal 0 checks an omitted sighting; a pid already reaped before this read contributes none.
    const unresolved = new Set([...sightings.keys(), ...extra]);
    const left = [...unresolved].some((pid) => !identified.has(pid) && there(states, pid, kill))
      ? 'a pre-kill read showed a member whose complete name and command line were unavailable, so the group kill may have ended it'
      : undefined;
    return { named: [...named, ...late], left, listed };
  }
  const left = `${why}, so the kill of the group may have ended a process the census had not named`;
  if (sightings.size === 0) return { named: [], left };
  try {
    const states = rowsOf(yield ['-p', [...sightings.keys()].join(','), '-o', 'pid=,stat=']);
    return { named: known.filter(({ pid }) => there(states, pid, kill)), left };
  } catch (error) {
    throw new Error(`${why}, and the read of the census's processes by pid failed too: ${error.message}`);
  }
}

/**
 * Each of `pids` by pid, name and command line, read as the census reads them, leaving out one a
 * read misses, or none where a read fails. It yields each read as `census` does.
 */
function* namedNow(pids) {
  try {
    const names = yield* namesOf(pids, function* (args) { return yield args; });
    const commands = recordable(rowsOf(yield ['-ww', '-p', pids.join(','), '-o', 'pid=,command='], true));
    return pids.filter((pid) => names.has(pid) && commands.has(pid)).map((pid) => ({ pid, name: names.get(pid), cmd: commands.get(pid) }));
  } catch {
    return [];
  }
}

/** Whether a process's `state`, as a read of states holds it, is a live one's: not a zombie's. */
const live = (state) => !state.startsWith('Z');

/**
 * Whether `pid` is alive by `states`, a read of states by pid: listed as live, or left out while
 * signal 0 through `kill` still reaches it. A read can leave out a live process, even one that exits
 * 1 and prints nothing (`run`), so a process a read leaves out is gone only where signal 0 no longer
 * reaches it, and one whose pid the system has handed on meanwhile is taken as alive.
 */
const there = (states, pid, kill) => (states.has(pid) ? live(states.get(pid)) : answers(pid, kill));

/** Sends `name` through `kill` to every process in `group`, and to none where the group has emptied. */
function signal(group, name, kill = SIGNAL) {
  try {
    kill(-group, name);
  } catch (error) {
    // `EPERM` is the answer `occupied` reads as members still exiting, so a later turn retries.
    if (error.code !== 'ESRCH' && error.code !== 'EPERM') throw error;
  }
}

/**
 * Every live process in `group`, each with its pid, its name, which is the executable's name, and
 * its command line. It yields each read of the process table it makes, as the arguments `ps` is
 * given, and takes back what `ps` printed, and each pause before it tries again, as milliseconds.
 * So one census serves the call, which waits on each read and each pause, and the exit cleanup,
 * which can wait on none, and tries again at once (`reading` and `readingNow`).
 *
 * L0 never stops the group to read it (the owner's O62 on #539): a group held stopped while a
 * child of it calls `setsid` leaves that child stopped outside the group for good, as #528's probe
 * found with `git maintenance --detach`. So a process can exec between the reads. One `ps` run
 * reads a process's name from the process table and its arguments a moment later, so a process
 * that execs in between is named by one image and described by the other: the engineer judge on
 * #354 measured that in 16 of 3,000 direct reads. A round first reads the states. Once a whole
 * round has supplied members, a later first state read containing `?` stops that round there: it
 * cannot agree, so the census keeps the last whole round. Otherwise the round reads the command
 * lines, each name in a `ps` run of its own, then the command lines and the states again. It agrees
 * only where both state reads find the same processes, none caught mid-exec (state `?`), and each
 * live one's two command lines agree, with its name read between them. A zombie is left out,
 * because it is already dead. After a round or skipped first read, where the time left can hold
 * another attempt as long as that one took, the next requested pause is capped to leave that time;
 * it never exceeds the uncapped pause. Then the census reads again. Where `deadline` passes first,
 * it keeps the members of the last whole round, each live process that round's final state read
 * found, by the name and command line read in that round. A skipped first read does not replace
 * them. Alongside those members it carries every pid a completed round's state or command read
 * showed, with its name and second command line where both answered. The confirming read decides
 * whether an earlier sighting is still alive.
 *
 * So a name and a command line can come from two images (`D16` rule 3): a process that went on
 * exec'ing past `deadline`, or that exec'd between the two command-line reads into one with the same
 * arguments, is recorded by the name of one image and the command line of another. Measured with
 * Node 26.5.0 on macOS 27.0 on 2026-10-02, against the suite's survivor that re-executes inside the
 * first read of command lines: over 10 runs, the census recorded the image it became, by its name
 * and command line alike, since its name is read after that read.
 * A member can exec after the last whole round; if later first state reads report `?`, the
 * deadline result still carries that earlier round's name and command line. How old that kept
 * identity can be relative to the last read has not been measured.
 *
 * Reads that agree on no process at all are kept only where signal 0 no longer reaches the group,
 * because a read that failed can list nothing, even one that exits 1 and prints nothing (`run`).
 * While the group still answers, the census reads again, and where `timeout` passes first it fails
 * saying so, and the group is killed unnamed.
 *
 * Reads that agree and leave out the group's leader are kept only where signal 0 no longer reaches
 * the leader's pid, which is the group's id, as the start-time read holds (`startsIn`). A leader
 * that has exited and not been reaped is listed as a zombie, so a leader left out while its pid
 * still answers was left out by a read that failed. The census then reads again the same way, and
 * where `timeout` passes first the group is killed unnamed, so a live leader every read hides is
 * recorded as the kill of the group, not ended unrecorded.
 *
 * A read of states or command lines holds the pid and that one column, so no field of varying
 * width comes before the one split it takes. `ps` pads a column by display width, and a name of
 * wide characters is padded to fewer characters than a narrow one, so splitting after it misread
 * the row (the engineer judge on #354, with `日本語日本` run as `exec -a Tx`). Each name is read in
 * a `ps` run for that pid alone, because a name can hold a newline, and in a read of the group it
 * then prints as a line of its own that reads as another process's row.
 *
 * Where `ps`'s answer can differ from the process's own (`D16` rule 3), measured with `ps` from
 * adv_cmds-240 on macOS 27.0 (26A428) on 2026-09-27:
 *
 * - `ucomm` is the executable's name as the kernel holds it, cut to 16 bytes, so a name longer
 *   than that is recorded as its first 16 bytes, less any spaces they end in: `abcdefghijklmnopq`
 *   is recorded as `abcdefghijklmnop`, and `abcdefghijklmno xyz` as `abcdefghijklmno`. A cut can fall inside a character and leave bytes that are not UTF-8 (the
 *   engineer judge on #354 saw `日本語テール` recorded as `日本語テー` and U+FFFD).
 * - `ucomm` is padded with spaces to 16 columns, even as the last column, so a name's own trailing
 *   spaces cannot be recovered, and are not recorded. `sp` and `sp` with a space print the same
 *   17 bytes, and so do `abcdefghijklmno`, the same with a space, and the same with a space and
 *   `x`, under every `ucomm` form and locale tried. Other trailing whitespace is the name's own:
 *   a trailing newline or tab is recorded.
 * - `ucomm` prints control characters raw, a newline included, so a name `x`, newline,
 *   `<pid> evil` read in the group's table named that other pid's process `evil` (the engineer
 *   judge on #354). It names what runs, not what was asked for: a script run by `/bin/sh` is
 *   named `bash`.
 * - `-c` makes `command` argv[0]'s last part, not the executable's name: `exec -a Tx` shows `Tx`.
 * - `stat`'s first character is the process's state: `T` stopped, `Z` a zombie, `?` caught
 *   mid-exec.
 * - `xstat` is a zombie's wait status in hexadecimal: `0` for a process that exited 0, `300` for
 *   one that exited 3, `9` for one `SIGKILL` ended and `f` for one `SIGTERM` ended. It is there to
 *   read only while the zombie's parent has not reaped it.
 * - `comm` is argv[0], so `exec -a <anything>` names the process `<anything>`. It is cut to 16
 *   characters, measured with an ASCII name, unless it is the last column. The command line
 *   already begins with argv[0], so the name is the executable's.
 * - `command` writes control characters escaped, a newline as `\012` (the engineer judge on #354),
 *   so each process's command line is one line of the group's read.
 * - `command` is the process's arguments joined by spaces, so arguments holding spaces cannot be
 *   told apart from more arguments. A process caught mid-exec, or a zombie, shows `(name)` or
 *   `<defunct>` in its place.
 * - Under no locale, `ps` writes each byte outside ASCII in `vis` form, so `ü` reads `M-CM-<`.
 *   Under `LC_ALL=C.UTF-8`, which `ps` is given here, UTF-8 text reads unchanged. So `ps` gets
 *   that locale, the zone `startOf` gives it, and nothing else of the caller's environment.
 * - The engineer measured a whole-table read (`ps -A`) cutting command lines at about 1,160
 *   characters where a read of one pid returned all 10,031 (card #336, engineer's round 4 on
 *   #332). On this host and date it did not reproduce: `ps -A`, `ps -g` and `ps -p` each returned
 *   whole a command line carrying one argument of 10,031 characters, with `COLUMNS` unset, 80 or
 *   1160, and one carrying an argument of 100,000. The cause of the engineer's cut is not known,
 *   so this reads one group rather than the whole table, with `-ww`, which the manual says uses
 *   as many columns as are needed.
 * - `-g` lists the processes whose group is `group`. A process that leaves the group before the
 *   read is not listed, and one that joins it after the read is recorded only as the kill of the
 *   group, where the read before the kill finds it (`beforeKill`, `contain`).
 * - `ps` exits 1, printing nothing, when no process matches, and writes to standard error when a
 *   read fails (`run`).
 */
export function* census(group, kill, deadline, now = realHost.clock.now, trace) {
  // Why the census's last reads that agreed were not kept: they left out what signal 0 reached.
  let unseen;
  // What the last round held, kept where `deadline` passes before a round agrees.
  let last;
  // Retain every pid a fully parsed column showed, even where a later round settles without it.
  const sightings = new Map();
  const read = function* (args) {
    try {
      return yield args;
    } catch (error) {
      throw unseen ? Object.assign(new Error(`the census's reads ${unseen}: ${error.message}`), { code: error.code }) : error;
    }
  };
  const column = function* (name) {
    const rows = rowsOf(yield* read(['-ww', '-g', String(group), '-o', `pid=,${name}=`]), name !== 'stat');
    for (const pid of rows.keys()) if (!sightings.has(pid)) sightings.set(pid, undefined);
    return rows;
  };
  let took = 0;
  let serial = 0;
  for (let wait = 0; ; wait = longer(wait)) {
    const left = deadline - now();
    const requested = left >= took ? Math.min(wait, left - took) : wait;
    trace?.({ phase: 'wait.decision', round: serial + 1, clock: now(), deadline, left, took, baseWait: wait, requested });
    if (requested > 0) yield requested;
    if (last !== undefined && now() >= deadline) {
      trace?.({ phase: 'census.deadline', clock: now(), deadline, members: last });
      return { members: last, sightings };
    }
    const began = now();
    serial += 1;
    trace?.({ phase: 'round.start', round: serial, clock: began, deadline });
    let round;
    try {
      const before = yield* column('stat');
      // A mid-exec state cannot make this round agree. Keep the last whole round while one exists.
      if (last !== undefined && [...before.values()].some((state) => state.startsWith('?'))) {
        took = now() - began;
        trace?.({ phase: 'round.skip', round: serial, clock: now(), took, reason: 'mid-exec first state', before: [...before] });
        continue;
      }
      const lines = yield* column('command');
      const names = yield* namesOf([...before].filter(([, state]) => live(state)).map(([pid]) => pid), read);
      const commands = yield* column('command');
      const after = yield* column('stat');
      round = { before, lines, names, commands, after };
      took = now() - began;
      trace?.({ phase: 'round.read', round: serial, clock: now(), took, before: [...before], after: [...after], names: [...names], lines: [...lines], commands: [...commands] });
    } catch (error) {
      trace?.({ phase: 'round.failure', round: serial, clock: now(), code: error.code, message: error.message });
      // A read given up on at `deadline` leaves the last round to keep, where there is one.
      if (last !== undefined && (error.code === 'ETIMEDOUT' || error.code === LATE)) return { members: last, sightings };
      throw error;
    }
    const { before, lines, names, commands, after } = round;
    for (const pid of new Set([...before.keys(), ...lines.keys(), ...commands.keys(), ...after.keys()])) {
      if (!sightings.has(pid)) sightings.set(pid, undefined);
      // The first command read tests consistency, on the text as read; the second supplies the
      // recorded command line.
      if (names.has(pid) && commands.has(pid)) sightings.set(pid, { pid, name: names.get(pid), cmd: withoutUserinfo(commands.get(pid)) });
    }
    unseen = after.size === 0 && occupied(group, kill) ? 'named no process of the group while it still had one'
      : !after.has(group) && answers(group, kill) ? `left out the group's leader, ${group}, while signal 0 still reached its pid`
      : undefined;
    if (unseen) {
      trace?.({ phase: 'round.unseen', round: serial, clock: now(), reason: unseen });
      continue;
    }
    const living = [...after].filter(([, state]) => live(state)).map(([pid]) => pid);
    last = living.filter((pid) => names.has(pid) && commands.has(pid)).map((pid) => ({ pid, name: names.get(pid), cmd: withoutUserinfo(commands.get(pid)) }));
    const settled = [before, after].every((states) => [...states.values()].every((state) => !state.startsWith('?')));
    const agreed = settled && samePids(before, after) && living.every((pid) => names.has(pid) && commands.has(pid) && lines.get(pid) === commands.get(pid));
    trace?.({ phase: 'round.decision', round: serial, clock: now(), deadline, agreed, settled, members: last });
    if (agreed) return { members: last, sightings };
  }
}

/** Whether every process a read of states holds is stopped, or is a zombie. */
const stopped = (states) => [...states.values()].every((state) => state.startsWith('T') || state.startsWith('Z'));

/** Whether two reads hold the same processes. */
const samePids = (one, other) => one.size === other.size && [...one.keys()].every((pid) => other.has(pid));

/**
 * Each of `pids`' names, read in a `ps` run of its own, so the whole of that run's output is that
 * one process's name, whatever bytes it holds. A process no longer there is left out.
 *
 * So the census grows with the group. Measured with `/bin/ps` from adv_cmds-240 and Node 26.5.0
 * on macOS 27.0 (26A428) on 2026-09-27, on 12 cores: 300 such reads, one per `tail` in one group,
 * took 1.09 to 1.23 ms each over three runs at a load average of about 23, and 2.13 to 3.29 ms
 * each over three more at about 9. One read of that group's command lines took 9 to 15 ms. At
 * 3.29 ms a survivor, the names alone reach `READ_TIMEOUT` at about 1,500 survivors, and fewer
 * once the group's other reads are counted. Such a group is killed unnamed.
 */
function* namesOf(pids, read) {
  const names = new Map();
  for (const pid of pids) {
    const printed = yield* read(['-p', String(pid), '-o', 'ucomm=']);
    // `ps` ends the name with its padding, spaces alone, and a newline, which are not the name's own.
    const name = printed.replace(/ *\n$/, '');
    if (name !== '') names.set(pid, name);
  }
  return names;
}

/** The lines `printed` holds, none where a tool printed nothing. A blank one stays, for its reader to refuse: no tool L0 reads prints one. */
const linesOf = (printed) => (printed === '' ? [] : printed.replace(/\n$/, '').split('\n'));

/** `rowsOf` a read of the whole process table, which always holds `ps` itself, so one that lists nothing has failed. */
function wholeRowsOf(printed) {
  const rows = rowsOf(printed);
  if (rows.size === 0) throw new Error('the read of the whole process table listed no process');
  return rows;
}

/** Each line of a read, by the pid it begins with. Only where `separators` is true, as for a command line, may one hold U+2028 or U+2029. */
function rowsOf(printed, separators) {
  const rows = new Map();
  for (const line of linesOf(printed)) {
    // The pid is right-aligned and followed by one space, so the rest of the line is the column.
    const row = (separators ? /^\s*(\d+) ([^\r]*)$/ : /^\s*(\d+) (.*)$/).exec(line);
    // A row this cannot read is a process it cannot name, so the census fails rather than
    // leave that process out of it.
    if (!row) throw new Error(`the process table held a row the census cannot read: ${JSON.stringify(withoutUserinfo(line))}`);
    rows.set(Number(row[1]), row[2]);
  }
  return rows;
}

/** Each command line of a read of that column, by pid, as L0 records it (`R-SAFE-1`). */
const recordable = (rows) => new Map([...rows].map(([pid, line]) => [pid, withoutUserinfo(line)]));

/**
 * Runs each read of the process table `looks` yields in `ps`, one at a time, and waits out each
 * pause it yields, and hands back what `looks` returns. The reads are given up at `deadline`,
 * which is `timeout` milliseconds after the first starts where the caller gives none. It tells
 * `watch`, where given one, of each read as it ends (`watched`).
 */
async function reading(looks, ps, timeout, deadline, trace, host = realHost, watch) {
  deadline ??= host.clock.elapsed() + timeout;
  let look = looks.next();
  while (!look.done) {
    if (typeof look.value === 'number') {
      trace?.({ phase: 'pause.start', clock: host.clock.elapsed(), requested: look.value, cpu: process.cpuUsage() });
      await host.clock.pause(look.value);
      trace?.({ phase: 'pause.end', clock: host.clock.elapsed(), cpu: process.cpuUsage() });
      look = looks.next();
    } else {
      let printed;
      const args = look.value;
      const began = host.clock.elapsed();
      trace?.({ phase: 'read.start', clock: began, deadline, remaining: deadline - began, args, cpu: process.cpuUsage() });
      try {
        printed = await runFor(watch, ...toolOf(look.value, ps), deadline - host.clock.elapsed(), timeout, host);
      } catch (error) {
        trace?.({ phase: 'read.failure', clock: host.clock.elapsed(), args, code: error.code, message: error.message, cpu: process.cpuUsage() });
        watch?.failed(began, error.message);
        look = looks.throw(error);
        continue;
      }
      trace?.({ phase: 'read.answer', clock: host.clock.elapsed(), args, length: printed.length, prefix: printed.slice(0, 100), suffix: printed.slice(-100), cpu: process.cpuUsage() });
      watch?.read(began, args, printed);
      look = looks.next(printed);
    }
  }
  return look.value;
}

/** Why a later read of a dispatch was not begun: its failure already stands, and no read after that is for it (`R-STATE-42`). */
export const NOT_BEGUN = 'the failure of the dispatch already stands, so L0 began no later read for it';

/**
 * When the process at the pid of the leader `entry` names started, as `printed`, a read of start times, shows it, or
 * nothing where it lists none. The system gives no process the pid of a group that still has a member, so where another
 * is there, the dispatch's group has gone, and its id with it. It throws where L0 cannot read the start, which shows nothing.
 */
const leaderIn = (entry, printed) => {
  const [, start] = new RegExp(`^ *${entry.group} .*?(\\S+ \\S+ +\\d+ \\S+ \\d+) *$`, 'm').exec(printed) ?? [];
  return start === undefined ? undefined : secondsOf(start);
};

/** The entries whose group's id a read has shown to be another program's, which being `vacated` alone does not say. */
const others = new WeakSet();

/** Has `watch` give up its dispatch's group, whose id a read shows is another program's. */
function markTaken(watch) {
  vacate(watch);
  if (watch?.entry?.vacated) others.add(watch.entry);
}

/** `run`, for a read `watch` is told of: it fails with nothing run once the failure the read is for stands. */
async function runFor(watch, ...call) {
  if (watch?.over()) throw new Error(NOT_BEGUN);
  const ran = runs(watch);
  const printed = await run(...call);
  if (!call[1].at?.(-1).endsWith('lstart=')) return printed;
  try {
    const start = ran ? undefined : watch?.entry && leaderIn(watch.entry, printed);
    if (start !== undefined && start !== watch.entry.started) { watch.listed?.clear(); markTaken(watch); }
  } catch { /* A start time L0 cannot read shows nothing. */ }
  return printed;
}

/**
 * `watch`, L1's, as one step of an ending or a pass tells it of its reads, or nothing where L1 gave
 * none. L1's holds, each a function: `failed`, a read that failed, by when it began, why and, for
 * the tracker's, the sign of it; `read`, one that ended otherwise, by when it began; `answered`, a read of
 * the whole table that succeeded as the command ran; `seen`, a process of the dispatch a read showed
 * alive, by its `pid` and, where a read gave it, when it `started`; `gone`, the pid of one L0 has
 * shown ended since; `unended`, one L0 could not end, as it finds so, with why; and `over`, which
 * answers whether the failure a pass reads again for now stands, so that L0 begins no read for it. Beside them
 * stand `vacate`, called once the group's id has left the dispatch for good, `entry`, the dispatch's in
 * the record, which then says so as `vacated`, and `members`, which L0 keeps there: each process, a zombie too,
 * listed by the last read that tied the group to the dispatch (`ties`) and, in a pass, listed something alive, by its pid and when it started;
 * and `proved`, L1's, to which L0 adds each process a read proved the dispatch's (`prove`).
 *
 * A read whose answer cannot be used fails too, which only the step learns, so the step's `unread`
 * names the last read that ended as the one that failed, unless one already has.
 */
function watched(watch, confirms = false, look) {
  if (watch === undefined) return undefined;
  // With `confirms`, the members reads of the group listed, which wait here, across the watch's passes, on the next read that says whose the group is.
  const listed = (watch.listed ??= new Map());
  let [last, failed] = [undefined, false];
  const tell = (each) => (confirms ? listed.set(each.pid, { ...listed.get(each.pid), ...each }) : watch.seen(each));
  return {
    ...watch,
    failed(began, reason) { failed = true; watch.failed(began, reason); },
    read(began, args, printed) {
      last = began;
      watch.read(began);
      // Once the group's id has left the dispatch, what a read of the group's processes shows is another's.
      if (look !== undefined && ((args.includes('-g') && printed === '' && !look()) || watch.entry?.vacated)) return;
      // What a read says of a process is kept as it is read, since every later read can fail.
      if (args.at?.(-1) === 'ucomm=' && printed !== '') tell({ pid: Number(args[1]), name: printed.replace(/ *\n$/, '') });
      if (!args.includes?.('-g') && args.at?.(-1) !== 'pid=,command=') return;
      // Each process it lists: alive, or a zombie, which has ended, where the read shows its state.
      for (const line of printed.split('\n')) {
        const [, pid, rest] = /^\s*(\d+) (.*)$/.exec(line) ?? [];
        if (pid === undefined) continue;
        if (args.at(-1).startsWith('pid=,stat=') && !live(rest)) watch.gone(Number(pid));
        else tell({ pid: Number(pid), ...(args.at(-1) === 'pid=,command=' ? { cmd: withoutUserinfo(rest) } : {}) });
      }
    },
    unread(reason) { if (!failed) watch.failed(last, reason); },
  };
}

/** The tool a read `looks` yields runs in, and its arguments: `ps` for a list of them, or the `tool` it names. */
const toolOf = (read, ps) => (Array.isArray(read) ? [ps, read] : [read.tool, read.args]);

/** `reading`, synchronously, for the exit cleanup, which passes over each pause. */
function readingNow(looks, ps, timeout, deadline, now = realHost.clock.now, spawn = realHost.spawnSync) {
  if (deadline === undefined) deadline = now() + timeout;
  let look = looks.next();
  while (!look.done) {
    if (typeof look.value === 'number') {
      look = looks.next();
      continue;
    }
    let printed;
    try {
      printed = runNow(...toolOf(look.value, ps), deadline - now(), timeout, now, spawn);
    } catch (error) {
      look = looks.throw(error);
      continue;
    }
    look = looks.next(printed);
  }
  return look.value;
}

/**
 * How `ps` and `lsof` are run besides their environment: synchronous reads are killed outright at
 * `remaining` milliseconds, or at `TIMER_MAX` where that is less, since Node runs a longer timeout
 * out at once. The asynchronous `run` owns the same deadline and overrides this option's timeout.
 * Each read works in `/`, so the census of working directories never lists a read of its own, nor
 * one of another call's, as working in a dispatch's directory.
 */
const reader = (remaining) => ({ timeout: Math.min(remaining, TIMER_MAX), killSignal: 'SIGKILL', maxBuffer: Infinity, encoding: 'utf8', cwd: '/' });

/** The `code` of the failure for reads of the process table that ran out of time between reads. */
const LATE = 'LATE';

/** The failure for reads of the process table that ran out of time between reads. */
const late = (timeout) => Object.assign(new Error(`the reads of the process table did not finish within ${timeout} ms`), { code: LATE });

/** The failure for a read of the process table that wrote `stderr`, which `ps` does only on a failure (`run`). */
const failed = (stderr) => new Error(`the process-table read failed: ${stderr.trim()}`);

/** The failure for a read of the process table that ran out of time, with Node's code for one. */
const timedOut = (timeout) => Object.assign(new Error(`the process-table read timed out after ${timeout} ms`), { code: 'ETIMEDOUT' });

/** The failure for a run of `tool` given `args` that ended with `status`, an exit code or a signal, other than as `ps` ends when no process matched (`run`). */
const exited = (tool, args, status) => new Error(`${tool} ${args.join(' ')} ended with ${status}`);

/**
 * What one run of `ps`, at the path `ps` names, prints given `args`, or nothing where no process
 * matches. It is given up on after `remaining` milliseconds of the census's `timeout`. A run that
 * writes anything to standard error has failed, whatever its exit code.
 *
 * How `ps` reports that no process matched, against a read that failed (`D16` rule 3), measured
 * with `ps` from adv_cmds-240 on macOS 27.0 (26A428) on 2026-09-28: each of the adapter's five
 * forms of read, given a group or pid that holds no process, exits 1 and writes nothing to either
 * stream. Given a group `x`, a group `999999` or an unknown keyword, it exits 1 and writes why to
 * standard error. The source of adv_cmds-237, the latest Apple publishes, agrees: `ps` exits 1
 * with nothing written only once it kept no process, and every failure it reports is written to
 * standard error, one of them, a failed read of the kernel's table, with exit 0 and nothing on
 * standard output. So exit 1 with nothing on either stream is the one answer that shows no process
 * matched.
 *
 * Node 26.5.0's `execFile` can call back without an error after its timeout fires when the child
 * exited 0 first but a descendant still holds its output open: the callback carries only the
 * output read before the pipe closed. Measured by running `test/read-deadline.test.mjs` over base
 * source `78554e7` on macOS 27.0 on 2026-10-06. This run owns its deadline and closes the read's
 * pipes when it fires, so it settles without waiting for a descendant and never accepts that
 * partial answer (`D16` rule 3).
 *
 * What `ps` cannot show is that the kernel handed it every process there is, so neither the census
 * nor the kill takes a process as gone because a read left it out (`census`, `beforeKill`), and the
 * start-time read takes neither an empty read nor a missing leader as the group's (`startsIn`).
 */
function run(ps, args, remaining, timeout, host = realHost) {
  return new Promise((resolve, reject) => {
    if (remaining <= 0) return reject(late(timeout));
    let expired = false;
    const read = host.execFile(ps, args, { env: PS_ENV, ...reader(remaining), timeout: 0 }, (error, stdout, stderr) => {
      host.clock.cancel(deadline);
      reads.delete(read);
      if (expired) return reject(timedOut(timeout));
      if (stderr !== '') return reject(failed(stderr));
      if (error && !(error.code === 1 && stdout === '')) return reject(typeof error.code === 'number' || error.signal ? exited(ps, args, error.code ?? error.signal) : error);
      resolve(stdout);
    });
    const deadline = host.clock.schedule(() => {
      expired = true;
      host.killChild(read, 'SIGKILL');
      read.stdout?.destroy();
      read.stderr?.destroy();
      reject(timedOut(timeout));
    }, Math.min(remaining, TIMER_MAX));
    reads.set(read, host);
  });
}

/**
 * `run`, synchronously, for the exit cleanup. A synchronous run returns only once every holder of
 * its pipe has closed it, and `ps` starts nothing that outlives it, so its own kill at `remaining`
 * milliseconds ends the wait.
 */
function runNow(ps, args, remaining, timeout, now = realHost.clock.now, spawn = realHost.spawnSync) {
  const began = now();
  try {
    const printed = runOnce(ps, args, remaining, timeout, spawn);
    unreadSince = undefined;
    return printed;
  } catch (error) {
    unreadSince ??= began;
    throw error;
  }
}

/** `runNow`'s one run, each failure as it arose. */
function runOnce(ps, args, remaining, timeout, spawn = realHost.spawnSync) {
  if (remaining <= 0) throw late(timeout);
  if (unanswered.has(ps)) throw new Error(`${timedOut(unanswered.get(ps)).message} earlier in the exit cleanup, which does not wait on it again`);
  const { error, status, signal: ending, stdout, stderr } = spawn(ps, args, { env: PS_ENV, ...reader(remaining) });
  if (error?.code === 'ETIMEDOUT') {
    unanswered.set(ps, timeout);
    throw timedOut(timeout);
  }
  if (error) throw error;
  if (stderr !== '') throw failed(stderr);
  if (status !== 0 && !(status === 1 && stdout === '')) throw exited(ps, args, status ?? ending);
  return stdout;
}

/**
 * Ends what is left of `group`, once its command has exited or at its timeout, and hands back the
 * `L0` events to record, without ever stopping the group (`census`). In order:
 *
 * 1. the census reads which processes the group holds, retaining each sighting and any complete
 *    name and command line it found;
 * 2. a read of states just before the kill checks which of those sightings remain alive
 *    (`beforeKill`);
 * 3. L0 kills the group whole, through `kill`;
 * 4. L0 kills it and reads it again until no member is left alive (`ended`);
 * 5. and only then it hands back a `killed` event for each still-live member whose name and
 *    command line were read, and the group kill where a shown member could not be named. Each
 *    member still alive at `KILL_BOUND`, or that L0 may not signal, is handed
 *    back as a process it could not end, with why, in place of a kill.
 *
 * A census or a read before the kill that fails still has the group killed, and hands back the
 * kill of the group with why its processes went unnamed.
 *
 * Where this can be wrong (`D16` rule 3):
 *
 * - A member that exits on its own between the read before the kill and the kill is recorded as
 *   killed: nothing after the kill tells its own exit from the kill. Measured with Node 26.5.0 on
 *   macOS 27.0 on 2026-10-02, against the suite's quitter that exits inside that read: it was
 *   recorded as killed in each of 10 runs.
 * - A name and a command line can come from two images (`census`).
 * - A process that joins the group after the read before the kill is recorded as the kill of the
 *   group where a read after the kill lists it, alive or a zombie (`ended`), though a zombie may
 *   have exited on its own. Where a read after the kill fails, the kill of the group is recorded in
 *   place of what it could not list (`R-STATE-19`). Only one the kill ends and a parent outside the
 *   group reaps before any such read is ended unrecorded. No read can tell that joiner from a group holding only zombies:
 *   signal 0 reaches both, and once its parent has reaped it, the table holds only the zombies both
 *   leave behind. Recording the kill of the group whenever that could have happened would record it
 *   for every group left holding only zombies.
 * - Where every read after the kill fails, each member the read before the kill found alive that
 *   signal 0 still reaches is recorded as not shown to have ended, though it may be a zombie the
 *   kill ended; and where the last read after the kill fails, so is each the last read that
 *   succeeded found alive, though a later kill may have ended it (`reachedUnread`).
 */
async function contain(group, { ps, readTimeout, kill = SIGNAL, trace, host = realHost, watch, pass, confirm }, killed) {
  if (!occupied(group, kill)) return [];
  const step = watched(watch, confirm !== undefined, () => occupied(group, kill));
  // Each step ends `readTimeout` after it begins, and its reads are given up `spare` after that.
  const within = (looks, spare = 0) => {
    const deadline = host.clock.elapsed() + readTimeout;
    return reading(looks(deadline), ps, readTimeout, deadline + spare, trace, host, step);
  };
  let named;
  let left;
  let listed;
  let unnamed;
  let killing = false;
  // The exit ends a group no call still holds by its kill alone, and only within `UNREAPED_BOUND` of the
  // read that last confirmed it the one recorded, since a read that hangs can outlast the group.
  if (pass !== undefined) pass.end = () => {
    const called = [...calls.values()].some((call) => call.child.pid === group && !call.contained);
    const sure = !watch.entry?.vacated && host.clock.elapsed() - pass.confirmed <= UNREAPED_BOUND;
    if (!killing && (called || !sure || !occupied(group, kill))) return;
    if (!called && sure) signal(group, 'SIGKILL', kill);
    const reached = (named ?? []).filter(({ pid }) => answers(pid, kill));
    const unended = reached.map((member) => ({ ...member, reason: `${NOT_SHOWN}: ${leaving().message}` }));
    pass.events.push(...killsOf(group, { named, unnamed: unnamed ?? (named === undefined ? leaving().message : undefined), left, unended }, killed));
  };
  try {
    const { members, sightings } = await within((deadline) => census(group, kill, deadline, host.clock.elapsed, trace));
    ({ named, left, listed } = await within((deadline) => beforeKill(group, members, sightings, kill, readTimeout, deadline, host.clock.elapsed), readTimeout));
  } catch (error) {
    unnamed = error.message;
    step?.unread(error.message);
  }
  if (pass?.exited) throw leaving();
  if (watch?.entry?.vacated || (confirm !== undefined && !(await confirm()))) return [];
  if (pass?.exited) throw leaving();
  killing = true;
  const { stuck, joined, unread, unlisted, unconfirmed } = await ended(group, { ps, readTimeout, kill, host, step, confirm }, KILL_BOUND, listed);
  if (joined && unnamed === undefined) left ??= 'a read after the kill found a process in the group, alive or exited, that the read just before the kill had not listed: the kill of the group was sent while it may have been a member, though it may have exited on its own';
  if (unread !== undefined && unnamed === undefined) left ??= `the reads of the group after its kill failed, so the kill of the group may have ended a process no read before it had listed: ${unread}`;
  const unshown = [...stuck, ...reachedUnread(named, stuck, { unlisted, unconfirmed }, kill)];
  const unended = await reading(described(unshown, named), ps, readTimeout, undefined, undefined, host, step).catch(() => unshown);
  if (pass?.exited) throw leaving();
  // One the kill did not reach, since it had left the group, still answers signal 0, and L1 goes on holding it.
  for (const { pid } of named ?? []) if (!answers(pid, kill)) step?.gone(pid);
  return killsOf(group, { named, unnamed, left, unended }, killed);
}

/**
 * Each of `named`, the members the read before the kill found alive, that `stuck` does not hold and
 * that signal 0, sent through `kill` to its pid, still reaches once `ended` has settled, by pid and
 * why: `EPERM` where L0 may not signal it, and otherwise that it was not shown to have ended. It
 * takes each such member where `unlisted` says every read of the group after its kill failed, and
 * only those `unconfirmed` says the last read that succeeded found alive, where a read after the
 * kill succeeded and the last read failed. No read listed it ended after the kill, so nothing shows
 * the kill ended it, and it is not recorded as killed (`R-STATE-19`). Where the last read after the
 * kill succeeded, this adds none: what the reads listed decides.
 *
 * Where this can be wrong (`D16` rule 3):
 * - Signal 0 reaches a zombie as it reaches a live process, and a process given the pid of a member
 *   the kill ended, so where every read after the kill failed, either is recorded here as not shown
 *   to have ended though the kill may have ended it. Only a read of the table tells a zombie from a
 *   live process, and no read after the kill could be made.
 * - Where a read after the kill succeeded and every later one failed, a member the last read that
 *   succeeded showed alive, that signal 0 still reaches, is recorded as not shown to have ended,
 *   though a kill sent after that read may have ended it and left it a zombie, or its pid may have
 *   been given to another process: no later read could tell.
 * - Where a read after the kill succeeded and every later one failed, a member the last read that
 *   succeeded showed a zombie, or did not list, is recorded as killed: a zombie has ended, and a
 *   later failure does not undo what that read showed.
 * - One answer of `EPERM` is taken as refused here, unlike in `unended`, because it is asked once
 *   `ended` has settled, after the kill was sent on more than one look, and not while a member is
 *   being killed: that this is long enough is a judgment, not a measurement.
 */
function reachedUnread(named = [], stuck, { unlisted, unconfirmed }, kill) {
  const held = new Set(stuck.map(({ pid }) => pid));
  const unshown = unlisted !== undefined ? named : named.filter(({ pid }) => unconfirmed?.alive.has(pid));
  const why = unlisted !== undefined ? `signal 0 still reaches it, alive or a zombie, and the reads of the group after its kill failed: ${unlisted}` : `the last read of the group that answered after its kill showed it alive, and later reads failed: ${unconfirmed?.why}`;
  return unshown.filter(({ pid }) => !held.has(pid) && answers(pid, kill)).map(({ pid }) => ({ pid, reason: forbidden(pid, kill) ? 'EPERM' : `not shown to have ended: ${why}` }));
}

/**
 * `contain`, synchronously, for the exit cleanup, with the kill confirmed by `emptied`. Its census,
 * its read before the kill and its record are `contain`'s own, and it waits on no bound longer than
 * its own, `readTimeout`: a member still alive that long after its first kill is handed back as a
 * process it could not end, in place of a kill at `KILL_BOUND`. Unlike `contain`, it also records
 * the kill of the group where a process joined the group after the read before the kill and the
 * confirmation read it live, which it reads before its first kill (`emptied`).
 *
 * A joiner one confirmation read finds alive, and that exits on its own and is reaped before L0's
 * next kill reaches the group, is recorded in the kill of the group. No read can tell its own exit
 * from L0's kill once it has been reaped (`D16` rule 3): the table shows how a process ended only as
 * its zombie's `xstat`, which `ps` shows until the parent reaps it and never after, and a joiner's
 * parent outside the group can reap it before any read.
 *
 * One window is also excluded, as in `contain`: a process that joins the group after L0's last read
 * of it, is ended by L0's next kill, and is reaped by a parent outside the group before any read
 * lists it, is ended unrecorded. A read after a kill that fails has the kill of the group recorded
 * in place of what it could not list (`emptied`).
 * A failed first confirmation read, before the kill, is also retained: a later read can omit a
 * joiner whose outside parent already reaped it, or the failure can end this cleanup's reads.
 *
 * Where the confirmation's reads fail or run out of time, the group has the kill on every look until
 * `UNREAPED_BOUND` has passed, and the cleanup goes on: it cannot wait longer on a process table it
 * cannot read.
 */
export function containNow(group, { readTimeout, watch, host = realHost }) {
  requireHost(host);
  const { ps } = host;
  const { now } = host.clock;
  const spawn = host.spawnSync;
  const kill = host.signal;
  if (!occupied(group, kill)) return watch?.vacate(), { kills: [] };
  // Each step ends `readTimeout` after it begins, and its reads are given up `spare` after that.
  const within = (step, spare = 0) => {
    const deadline = now() + readTimeout;
    return readingNow(step(deadline), ps, readTimeout, deadline + spare, now, spawn);
  };
  let named;
  let left;
  let listed;
  let unnamed;
  try {
    const { members, sightings } = within((deadline) => census(group, kill, deadline, now));
    ({ named, left, listed } = within((deadline) => beforeKill(group, members, sightings, kill, readTimeout, deadline, now), readTimeout));
  } catch (error) {
    unnamed = error.message;
  }
  // Where the group is already recorded as killed whole, the confirmation kills before it reads.
  const seen = { live: false, first: unnamed === undefined && left === undefined, listed: listed ?? new Set((named ?? []).map(({ pid }) => pid)), named: new Map(), asked: new Set() };
  let leader;
  let unread;
  let stuck = [];
  try {
    ({ leader, stuck } = readingNow(emptied(group, seen, kill, readTimeout, now), ps, readTimeout, undefined, now, spawn));
    // Nothing in it can run again, so its id leaves the dispatch as Rigger goes.
    if (stuck.length === 0) { if (watch !== undefined && !occupied(group, kill)) watch.vacate(); if (leader === undefined) unread = 'the process table did not list it'; }
  } catch (error) {
    // A failed first look is retained in seen.beforeUnread; send its pending group kill now.
    if (!seen.sent) signal(group, 'SIGKILL', kill);
    unread = error.message;
    // No read after the kill showed the members ended, so each the read before it found alive that
    // signal 0 still reaches is not shown to have ended, the leader among them. Where this can be
    // wrong (`D16` rule 3): a zombie answers signal 0 as a live process does, and Node reaps the
    // leader's only once this process exits, so a leader or member the kill did end is counted too.
    // A leader that answers `EPERM` is not that zombie, so it is one L0 may not signal.
    const why = `the process table could not be read after the kill: ${error.message}`;
    stuck = (named ?? []).filter(({ pid }) => answers(pid, kill)).map(({ pid }) => ({ pid, reason: pid === group && refusedAcross(group, kill) ? 'EPERM' : `${NOT_SHOWN}: ${why}` }));
  }
  // The first confirmation's failure may be the only evidence of a member that joined after
  // beforeKill. Keep it even if every later read omits that member or no later read runs.
  if (unnamed === undefined && seen.beforeUnread !== undefined) left ??= `the first read of the group before its kill failed, so the kill of the group may have ended a process no read before it had listed: ${seen.beforeUnread}`;
  if (unnamed === undefined && seen.unread !== undefined) left ??= `the reads of the group after its kill failed, so the kill of the group may have ended a process no read before it had listed: ${seen.unread}`;
  if (unnamed === undefined && seen.live) left ??= 'a read after the kill found a process in the group, alive or exited, that the read just before the kill had not listed: the kill of the group was sent while it may have been a member, though it may have exited on its own';
  // A member the census named is recorded by its name and command line, and so is one that joined
  // after the read before the kill, where the confirmation read both while it lived (`emptied`).
  // Otherwise it is recorded by its pid alone, since the cleanup reads nothing past its own bound
  // (`D16` rule 3): those reads can fail, and the bound can run out before them.
  const known = new Map([...(named ?? []).map((member) => [member.pid, member]), ...[...seen.named.values()].map((member) => [member.pid, member])]);
  const unended = stuck.map(({ pid, reason }) => ({ ...known.get(pid), pid, reason }));
  // A leader the kill could not end, or that no read after it showed ended, is handed to the caller's
  // step as why its ending is unread.
  const leaderUnended = stuck.find(({ pid }) => pid === group);
  if (leaderUnended !== undefined) unread = leaderUnended.reason.startsWith(NOT_SHOWN) ? `the command was ${leaderUnended.reason}` : `the exit cleanup could not end the command: ${leaderUnended.reason}`;
  return { kills: killsOf(group, { named, unnamed, left, unended }, 'survivor.killed'), leader, unread };
}

/**
 * Kills every process left in `group` through `kill` until it holds nothing but zombies, for the
 * exit cleanup, and hands back the wait status `ps` reads for the group's leader as `leader`, where
 * it is still there, and as `stuck` each member L0 could not end (`ended` says which). Node reaps no
 * child while synchronous code runs, so a leader killed here stays in the group as a zombie until
 * this process exits, and the group never empties while the cleanup runs. So each look reads the
 * group's states, and a group of zombies is ended: none of them can run again.
 *
 * Its reads end at the cleanup's own bound, `bound`, the read timeout from the start of its first
 * read, as every step of the cleanup's do. A member the last read after a kill found alive, when the
 * next read can no longer be made, is one L0 could not end, and so is each still alive where every
 * one answers `EPERM`. A read that fails is taken again, with the kill sent on every look, until
 * `UNREAPED_BOUND` has passed since the cleanup's reads began to fail, or the bound has, and then
 * its failure is thrown. That clock is the cleanup's, not the group's (`unreadSince`), so a process
 * table that cannot be read holds the process's ending back once, and not once for each group.
 *
 * Where `seen.first` is set, it reads the group once before its first kill, so a process that
 * joined the group after the reads before it is read live before the kill ends it. It sets
 * `seen.sent` once it has sent a kill. A failure of that first read is kept in
 * `seen.beforeUnread`, including when the bound prevents any later read. Where a look lists a
 * process, alive or a zombie, that is not
 * among `seen.listed`, every process the read before the kill listed, it sets `seen.live`, even
 * where a later read fails, because the kill of the group may then have ended a process that no
 * read before it had named. Where a read after a kill fails, it keeps why in `seen.unread`, since the
 * kill of the group may then have ended a process no read listed. A read after a kill that answers
 * but leaves out a leader signal 0 still reaches fails so too (`leaderUnlisted`). It names in `seen.named`, once,
 * each live process a read after a kill finds that no read before it listed (`namedNow`), and keeps
 * in `seen.asked` each it has tried to name.
 */
function* emptied(group, seen, kill, bound, now = realHost.clock.now) {
  // What the last read after a kill found: the leader's wait status, and each member alive.
  let last;
  const refused = new Set();
  for (let sent = !seen.first; ; sent = true) {
    if (sent) {
      signal(group, 'SIGKILL', kill);
      seen.sent = true;
    }
    if (!occupied(group, kill)) return { stuck: [] };
    let states;
    try {
      states = rowsOf(yield ['-g', String(group), '-o', 'pid=,stat=,xstat=']);
      if (sent && !states.has(group) && answers(group, kill)) throw leaderUnlisted(group);
    } catch (error) {
      if (sent) seen.unread ??= error.message;
      else seen.beforeUnread ??= error.message;
      // A read the bound cut short leaves each member the last read found alive not ended.
      if (last !== undefined && (error.code === LATE || error.code === 'ETIMEDOUT')) return { leader: last.leader, stuck: last.living.map((pid) => ({ pid, reason: `still alive when the exit cleanup's read bound of ${bound} ms ran out` })) };
      if (error.code === LATE || unreadSince === undefined || now() - unreadSince >= UNREAPED_BOUND) throw error;
      continue;
    }
    const living = [...states].filter(([, state]) => live(state)).map(([pid]) => pid);
    if ([...states.keys()].some((pid) => !seen.listed.has(pid))) seen.live = true;
    // A wait status is the leader's own only once it has exited: a live process's reads 0.
    const leader = living.includes(group) ? undefined : states.get(group)?.split(/\s+/)[1];
    if (living.length === 0 && sent) return { leader, stuck: [] };
    if (!sent) continue;
    last = { leader, living };
    // A live process no read before the kill listed is named once, as the census names one, within
    // the cleanup's own bound, so one the kill cannot end is recorded by name and command line.
    const unlisted = living.filter((pid) => !seen.listed.has(pid) && !seen.asked.has(pid));
    for (const pid of unlisted) seen.asked.add(pid);
    if (unlisted.length > 0) for (const member of yield* namedNow(unlisted)) seen.named.set(member.pid, member);
    const stuck = unended(living, kill, false, bound, refused);
    if (stuck !== undefined) return { leader, stuck };
  }
}

/**
 * Each of `stuck`, the processes L0 could not end, by pid and why, with its name and command line:
 * as `named` holds them where the census named it, and otherwise read as the census reads them,
 * while the process is still alive. It yields each read as `census` does.
 */
function* described(stuck, named = []) {
  const known = new Map(named.map((member) => [member.pid, member]));
  const unknown = stuck.filter(({ pid }) => !known.has(pid)).map(({ pid }) => pid);
  const names = unknown.length === 0 ? new Map() : yield* namesOf(unknown, function* (args) { return yield args; });
  const commands = unknown.length === 0 ? new Map() : recordable(rowsOf(yield ['-ww', '-p', unknown.join(','), '-o', 'pid=,command='], true));
  return stuck.map(({ pid, reason }) => ({ pid, name: known.get(pid)?.name ?? names.get(pid), cmd: known.get(pid)?.cmd ?? commands.get(pid), reason }));
}

/**
 * The `L0` events for `group`'s kill: a `killed` event for each of `named`, the members the read
 * before the kill found alive, and the kill of the group whole beside them where that read found it
 * could have ended a process unnamed, `left`; or only the kill of the group whole, where the census
 * or that read failed as `unnamed`. Each of `unended`, the members L0 could not end, is handed back
 * as such, with why, and not as killed.
 */
function killsOf(group, { named, unnamed, left, unended }, killed) {
  const notEnded = unended.map((member) => [killed.replace(/\.killed$/, '.unended'), member]);
  if (unnamed !== undefined) return [['group.killed', { group, census: unnamed }], ...notEnded];
  const stuck = new Set(unended.map(({ pid }) => pid));
  const ends = named.filter(({ pid }) => !stuck.has(pid)).map((member) => [killed, member]);
  return [...ends, ...(left === undefined ? [] : [['group.killed', { group, census: left }]]), ...notEnded];
}

/**
 * The identity of the directory at `path`, by which a later start tells it from another made at the
 * same path since: its device and inode, as decimal strings, read by `stat` through any link.
 *
 * Where it can fail to tell them apart (`D16` rule 3): a directory made at a path after another
 * there was removed could take the same device and inode. Measured on this host's APFS volume
 * (`/System/Volumes/Data`, macOS 27.0, 26A428) on 2026-10-01: of 200 directories each removed and
 * made again at once at the same path, none took the inode it had (`316037766` became
 * `316037792` on the last), on the same device. That APFS gives inodes out from a counter that
 * only grows is the architect's judgment (ruling 7), not a measurement.
 */
export function identityOf(path, host = realHost) {
  const { dev, ino } = host.stat(path, { bigint: true });
  return { device: String(dev), inode: String(ino) };
}

/**
 * Why the directory at `directory` may not be the one recorded with `identity`, or nothing where it
 * is: the record carries no identity for it, its identity cannot be read at the path, as where it
 * no longer exists, or the path now names another directory.
 */
function unconfirmed(directory, identity, host = realHost) {
  if (identity?.device === undefined || identity?.inode === undefined) return { reason: 'the record carries no device and inode for it, so the start cannot tell it is the directory recorded', gone: false, absent: true };
  let now;
  try {
    now = identityOf(directory, host);
  } catch (error) {
    return { reason: `its device and inode cannot be read: ${error.message}`, gone: error.code === 'ENOENT' };
  }
  if (now.device === identity.device && now.inode === identity.inode) return undefined;
  return { reason: `it is not the directory recorded: it is device ${now.device}, inode ${now.inode}, where the record names device ${identity.device}, inode ${identity.inode}`, gone: true };
}

/**
 * The census of working directories' tool, by absolute path, for the same reason as `PS`. It runs
 * under `PS_ENV` too, whose UTF-8 locale it needs to print `ü` as itself (`listing`).
 */
export const LSOF = realHost.lsof;

/**
 * The real path of `directory`, which the census of working directories compares with, or why it
 * cannot be one. A path that cannot be resolved is refused, never taken as holding no process, and
 * so is one `illegible` refuses.
 */
function placed(directory, host = realHost) {
  let real;
  try {
    real = host.realpath(directory);
  } catch (error) {
    return { why: `its directory ${directory} cannot be resolved: ${error.message}` };
  }
  return { real, why: illegible(real) };
}

/**
 * Why the census cannot compare with `real`, or nothing where it can: it holds a character `lsof`
 * does not print as itself, or `\` or `^`, which begin what it prints in a character's place. Of
 * such a path, what `lsof` prints is not the path, and a path it prints could be another
 * directory's (`listing`). Only printable ASCII is known to print as itself. The root is refused
 * too, since every process works under it.
 */
const illegible = (real) => (/^\/[\x20-\x5b\x5d\x5f-\x7e]+$/.test(real) ? undefined
  : `the directory ${JSON.stringify(real)} is not an absolute path below the root, of printable ASCII without \\ or ^, which alone the census of working directories can read back`);

/**
 * What `lsof` is given to list the working directory of each process of Rigger's own user, or of
 * `pids` among them: `-a` lists a process only where it is the user's, by `-u` and its real user
 * id, and the file is its working directory, and `-F pun` prints each as lines of a field each.
 *
 * Where `lsof`'s answer can differ from a process's true working directory (`D16` rule 3), measured
 * with `lsof` 4.91 on macOS 27.0 (26A428) on 2026-10-01:
 *
 * - It prints the path the kernel names the directory by now: one renamed after a process began
 *   working in it printed its new name. One removed after printed the path it had, with nothing to
 *   mark it removed. One a process entered through a symbolic link printed the link's target, so
 *   the census compares with the real path (`placed`).
 * - It prints a character it holds unprintable in its place: a newline as `\n`, a tab as `\t`, a
 *   backslash as `\\`, U+0001 as `^A`, which a path holding `^A` prints too, and U+007F and
 *   U+200B as `\x` and the hexadecimal of each byte. It printed `ü` as itself under this locale.
 *   So a path is compared only where it holds printable ASCII but `\` and `^` (`placed`), and then
 *   a path printed under it is one lying under it.
 * - It exits 1, printing nothing on either stream, where no process matched, as `ps` does (`run`),
 *   and it lists itself, working where it was started, which is `/` (`reader`).
 *
 * One call listing every process of the user took 164 to 186 ms over 20 calls, with Node 26.5.0,
 * at a load average of about 11.5 on 12 cores, with 658 processes of the user's.
 */
const listing = (pids, host = realHost) => ['-w', '-n', '-P', '-a', '-d', 'cwd', '-u', String(host.uid()), ...(pids ? ['-p', pids.join(',')] : []), '-F', 'pun'];

/**
 * The pid of each process `lsof`'s `printed` lists working in `directory`, a real path: its
 * working directory is that directory or lies under it. A process of another user is left out
 * whatever `lsof` was asked, and so is this one. A line it cannot read fails the census.
 */
function workingIn(printed, directory, host = realHost) {
  const pids = [];
  let listed;
  for (const line of linesOf(printed)) {
    const [, field, value] = /^(?=n|.*$)([pufn])([^\r]*)$/.exec(line) ?? [];
    if (field === undefined || ((field === 'p' || field === 'u') && !/^\d+$/.test(value)) || (field !== 'p' && listed === undefined)) {
      throw new Error(`the census of working directories held a line it cannot read: ${JSON.stringify(line)}`);
    }
    if (field === 'p') listed = { pid: Number(value) };
    if (field === 'u') listed.uid = Number(value);
    const there = value === directory || value.startsWith(`${directory}/`);
    if (field === 'n' && there && listed.uid === host.uid() && listed.pid !== host.pid()) pids.push(listed.pid);
  }
  return pids;
}

/** Sends `SIGSTOP` through `kill` to the process `pid`: `sent`, or `ESRCH` where it has gone, or `EPERM` where Rigger may not signal it. */
function halt(pid, kill) {
  try {
    kill(pid, 'SIGSTOP');
    return 'sent';
  } catch (error) {
    if (error.code !== 'ESRCH' && error.code !== 'EPERM') throw error;
    return error.code;
  }
}

/** Sends `name` through `kill` to the process `pid`, and whether it reached it. */
function sent(pid, name, kill) {
  try {
    kill(pid, name);
    return true;
  } catch (error) {
    if (error.code !== 'ESRCH' && error.code !== 'EPERM') throw error;
    return false;
  }
}

/**
 * What `sweeping` `found`, once each process it killed has ended: each still alive `bound`
 * milliseconds after its kill is taken out of the kills and the unnamed, resumed, since the census
 * stopped it, and handed back in `unended` with why, as is each process Rigger may not signal,
 * which `found` holds as `refused`, with its name and command line where they can be read. Each
 * process `found` holds as `unnamed`, which the census killed before it could read its name, is read
 * by name and command line before the wait, within the wait's own bound, so one the kill does not
 * end is recorded by them (#579). It yields each read and each pause, as `census` does.
 * A read cut at its deadline in that wait records the last answer that showed a process alive;
 * without an answer, it records that the process table could not show it ended (`reaped`).
 *
 * The census lists only processes whose real uid is Rigger's, and macOS lets a process signal
 * those, so a process it may not signal is not one this host has shown it (`D16` rule 3): the
 * branch is proven through a stand-in for the signal call alone (#545's engineer judge, N2).
 */
function* settled(found, kill, bound, now = realHost.clock.now, step) {
  // Each process killed unnamed is read by name and command line at once, while one the kill does
  // not end is still stopped, so its name is that of the process the census listed.
  let unnamed = (found.unnamed ?? []).map((pid) => ({ pid }));
  try {
    unnamed = yield* described(unnamed);
  } catch {
    // The process table cannot be read, so each is recorded by its pid alone.
  }
  const why = new Map(yield* reaped([...found.kills.map(({ pid }) => pid), ...(found.unnamed ?? [])], kill, bound, found.observed, now));
  const stuck = new Set(why.keys());
  for (const [pid, reason] of why) { step?.unended({ pid, reason }); sent(pid, 'SIGCONT', kill); }
  let refused = (found.refused ?? []).map((pid) => ({ pid, reason: 'EPERM' }));
  try {
    refused = yield* described(refused);
  } catch {
    // The process table cannot be read, so each is recorded by its pid and why alone.
  }
  return {
    ...found,
    kills: found.kills.filter(({ pid }) => !stuck.has(pid)),
    unnamed: (found.unnamed ?? []).filter((pid) => !stuck.has(pid)),
    unended: [...[...found.kills, ...unnamed].filter(({ pid }) => stuck.has(pid)).map((each) => ({ ...each, reason: why.get(each.pid) })), ...refused],
  };
}

/**
 * Each of `pids`, each one the census killed through `kill`, that L0 cannot show has ended, as a
 * pair of its pid and why, or none: it settles once none answers signal 0, or a read of their states
 * finds only zombies, yielding each pause. A killed process answers until its parent reaps it, and
 * the census kills a process whatever its parent, so a zombie whose parent never reaps it is taken
 * as ended. One a read finds alive `bound` milliseconds after it began is still alive at the bound.
 * Where the reads fail, it settles once `UNREAPED_BOUND` has passed, and each that still answers
 * signal 0 is one the table could not show has ended: the census stopped it, so `settled` resumes it
 * rather than leave it stopped (`R-STATE-18`), though a zombie answers signal 0 too (`D16` rule 3).
 * A read cut at its deadline, whether `run` or `runNow` reports `ETIMEDOUT` or the driver reports
 * `LATE`, uses the last answer where one showed a process alive, including a synchronous sweep's
 * answer immediately after the kill. Where none answered, the table could not show it ended.
 */
function* reaped(pids, kill, bound, observed = new Map(), now = realHost.clock.now) {
  const since = now();
  let last;
  for (let wait = 1; ; wait = longer(wait)) {
    const left = pids.filter((pid) => observed.get(pid) !== 'ended' && answers(pid, kill));
    if (left.length === 0) return [];
    let living;
    try {
      living = [...rowsOf(yield ['-p', left.join(','), '-o', 'pid=,stat='])].filter(([, state]) => live(state)).map(([pid]) => pid);
      last = living;
    } catch (error) {
      // Past the reads' deadline no read can be made: what a post-kill read found alive is not
      // ended, and the rest the table could not show had ended.
      if (error.code === LATE || error.code === 'ETIMEDOUT') {
        const pending = last ?? left;
        return pending.map((pid) => [pid, last || observed.get(pid) === 'live'
          ? `${STILL_ALIVE_UNREAD} L0's read bound ran out after its kill`
          : 'not shown to have ended: the process table could not be read']);
      }
      living = undefined;
    }
    if (living?.length === 0) return [];
    if (living !== undefined && now() - since >= bound) return living.map((pid) => [pid, `still alive ${bound} ms after L0's kill`]);
    if (living === undefined && now() - since >= UNREAPED_BOUND) return left.map((pid) => [pid, `not shown to have ended ${UNREAPED_BOUND} ms after L0's kill: the process table could not be read`]);
    // An exit fails the pause as it fails a read, and the next look answers it.
    try { yield wait; } catch { continue; }
  }
}

/**
 * Kills every process of Rigger's own user working in `directory`, a real path `illegible` admits,
 * read through `lsof` at the path `lsof` names, signalling each through `kill`, and hands back the
 * `kills`, each by its pid, name and command line, read as the group's census reads them. Where the
 * census could not be read, it hands back why as `unread`, and as `unnamed` the pid of each process
 * it had found working there and stopped, which it then killed unnamed. It yields each read and each
 * pause, as `census` does, so the call and the exit cleanup both take it. Each process Rigger may not
 * signal is handed back as `refused`, by pid, for `settled` to record as one it could not end, and
 * when it first sent a process the kill as `killedAt`, where it sent one.
 *
 * Each round lists the directory's processes and stops them, because a stopped process can neither
 * exec, nor fork, nor leave the directory. It lists them again, stopped, and resumes any no longer
 * working there: a pid handed on to another process between the list and the stop. It reads the
 * rest's names and command lines, then their states again, keeping them only where each is still
 * stopped, and kills them. It ends only at a list holding no process but those Rigger may not
 * signal. It stops processes one pid at a time, never a group, so a process it stopped that then
 * leaves its group is still killed or resumed by its pid (ruling 14). A listed process that has
 * gone before the stop is listed again, so one it forked between the list and the stop is killed in
 * a later round. One it has sent the kill and lists again is still ending, or outlives the kill,
 * and is neither stopped nor killed again. A directory whose processes go on forking
 * successors faster than a round ends holds the census until its read timeout, and is then recorded
 * as unread.
 *
 * Given `step`, it tells L1 of each process it lists, even where a later read fails (`watched`), and
 * where `dated` says so, a pass's reads when each process it has stopped in the directory started, so
 * L1 can record it.
 *
 * On the synchronous exit path, it also reads killed processes' states before another directory
 * listing can spend the remaining read bound. A failed optional state read leaves the sweep going.
 *
 * It resumes a process it stopped only where a later list no longer finds it working there, or where
 * the census gives up before it has listed that process again: a failed read leaves nothing it
 * stopped stopped. A process it has listed again, stopped, it kills, by name or, where a later read
 * fails, unnamed.
 *
 * Where the exit cleanup's census of the same directory follows while the call's is reading, the
 * exit first has the call's resume, through `holder.letGo`, each process it holds stopped, and each
 * it has sent the kill until `swept` has waited on it. The exit's own then stops again and kills what
 * still works there. One that has left the directory, or that the exit cannot look for, so runs on,
 * and is not left stopped (`R-STATE-18`).
 */
function* sweeping(directory, lsof, kill, observeAfterKill = false, host = realHost, tracked, unended, step, dated = false, holder = {}) {
  const kills = [];
  const observed = new Map();
  // Stopped and not yet listed again; and listed again, stopped, and not yet killed.
  const held = new Set();
  const ours = new Set();
  // Sent the kill, and listed again only while it is still ending, or where it outlives the kill,
  // which `settled` waits on: it is not stopped or killed again.
  const killed = new Set();
  const forbidden = new Set();
  const locations = new Map();
  // Each process it has told L1 of, and whether with its start time; and each start time read and not yet told.
  const told = new Map();
  const dates = new Map();
  const tellDate = (pid) => { told.set(pid, true); prove(step, [[pid, dates.get(pid)]]); step.seen({ pid, started: dates.get(pid) }); };
  // When it first sent a process the kill.
  let killedAt;
  const list = function* (pids) {
    if (tracked !== undefined) return yield* trackedIn(tracked, pids, unended);
    const printed = yield { tool: lsof, args: listing(pids, host) };
    // A listing is by path, so it is of the dispatch's directory only where that is still the one recorded.
    const other = holder.replaced?.();
    if (other?.gone) return [];
    if (other !== undefined) throw new Error(other.reason);
    return (Array.isArray(directory) ? directory : [directory]).flatMap((place) => workingIn(printed, place, host).map((pid) => { locations.set(pid, place); return pid; }));
  };
  const resume = (pids) => {
    for (const pid of pids) {
      held.delete(pid);
      sent(pid, 'SIGCONT', kill);
    }
  };
  holder.letGo = () => { resume([...held, ...ours, ...killed]); ours.clear(); };
  try {
    for (let wait = 0; ; wait = longer(wait)) {
      if (wait > 0) yield wait;
      const found = yield* list();
      for (const pid of found) {
        if (step === undefined || told.has(pid)) continue;
        told.set(pid, tracked !== undefined);
        step.seen({ pid, ...(tracked === undefined ? {} : { started: tracked.get(pid) }) });
      }
      resume([...held].filter((pid) => !found.includes(pid)));
      // A process the stop could not reach either has gone, and is listed again, since it may have
      // forked first, or is one Rigger may not signal, as a set-user-id program's is, and so not
      // this user's to end. So the census ends at a list holding only processes of the second kind.
      for (const pid of found) {
        if (ours.has(pid) || killed.has(pid) || forbidden.has(pid)) continue;
        const stop = halt(pid, kill);
        if (stop === 'sent') held.add(pid);
        if (stop === 'EPERM') forbidden.add(pid);
      }
      const undated = dated ? found.filter((pid) => told.get(pid) === false) : [];
      if (undated.length > 0) for (const [pid, start] of rowsOf(yield ['-p', undated.join(','), '-o', 'pid=,lstart='])) dates.set(pid, secondsOf(start));
      // One Rigger may not signal is never held stopped, so a listing of its own shows whether it is still the one listed before.
      const refused = undated.filter((pid) => forbidden.has(pid) && dates.has(pid));
      if (refused.length > 0) for (const pid of yield* list(refused)) tellDate(pid);
      const pids = [...held, ...ours];
      if (pids.length === 0 && found.every((pid) => forbidden.has(pid) || killed.has(pid))) return { kills, refused: [...forbidden], killedAt, observed, locations };
      if (pids.length === 0) continue;
      const before = rowsOf(yield ['-p', pids.join(','), '-o', 'pid=,stat=']);
      // One that has exited is gone (`R-STATE-38`), though a read lists it until something reaps it.
      for (const pid of pids) { if (step !== undefined && before.has(pid) && !live(before.get(pid))) { killed.add(pid); resume([pid]); } if (!before.get(pid)?.startsWith('T')) ours.delete(pid); }
      if (!stopped(before)) continue;
      const there = yield* list(pids);
      resume([...held].filter((pid) => !there.includes(pid)));
      // One stopped before its start was read, and listed since, is the one that start is of. Any other pid may be another program's by then.
      for (const pid of held) {
        ours.add(pid);
        if (dated && told.get(pid) === false) tellDate(pid);
      }
      held.clear();
      const names = yield* namesOf([...before.keys()], function* (args) { return yield args; });
      const commands = recordable(rowsOf(yield ['-ww', '-p', pids.join(','), '-o', 'pid=,command='], true));
      const after = rowsOf(yield ['-p', pids.join(','), '-o', 'pid=,stat=']);
      if (!stopped(after) || ![before, names, commands].every((each) => samePids(each, after))) continue;
      const killedNow = [];
      for (const [pid, state] of after) {
        if (!ours.has(pid) || !state.startsWith('T')) continue;
        ours.delete(pid);
        let accepted = false;
        try {
          if (!sent(pid, 'SIGKILL', kill)) continue;
          accepted = true;
        } finally {
          if (!accepted) { forbidden.add(pid); resume([pid]); }
        }
        killed.add(pid);
        killedNow.push(pid);
        killedAt ??= host.clock.now();
        kills.push({ pid, name: names.get(pid), cmd: commands.get(pid) });
      }
      if (observeAfterKill && killedNow.length > 0) {
        try {
          const state = rowsOf(yield ['-p', killedNow.join(','), '-o', 'pid=,stat=']);
          for (const pid of killedNow) observed.set(pid, state.has(pid) ? (live(state.get(pid)) ? 'live' : 'ended') : 'ended');
        } catch {
          // A failed optional look does not prevent the directory sweep from completing.
        }
      }
    }
  } catch (error) {
    step?.unread(error.message);
    const unnamed = [...ours].filter((pid) => sent(pid, 'SIGKILL', kill));
    if (unnamed.length > 0) killedAt ??= host.clock.now();
    return { kills, ...(step === undefined ? {} : { refused: [...forbidden] }), unread: error.message, unnamed, killedAt, observed, locations };
  } finally {
    resume([...held]);
  }
}

/**
 * The `L0` events for the census of `directory`, a real path, read through the call's `ps`, `lsof`
 * and read timeout,
 * with `killed` naming each kill as a survivor's: each kill by name, and where the census could not
 * be read, a `directory.unread` event naming the directory and why, and each process it then
 * killed unnamed. Where Rigger exits during `pass`, the pass it is part of, it hands the exit the
 * events of what it had done. Of a directory `illegible` refuses, that event says why, and nothing is killed.
 */
async function swept(directory, call, killed, tracked, unended) {
  const { ps, lsof, readTimeout, kill = SIGNAL, host = realHost, watch, pass, dated } = call;
  const why = tracked === undefined ? illegible(directory) : undefined;
  if (why !== undefined) return sweptEvents(directory, { kills: [], unread: why, unnamed: [], unended: [] }, killed);
  const step = watched(watch);
  // At an exit, a directory the exit alone left unread is no failure, so its event goes only where it names what was killed.
  const atExit = (ending) => { pass.events.push(...sweptEvents(directory, ending, killed).filter(([event, fields]) => event !== 'directory.unread' || fields.killed !== undefined)); };
  const waited = (found) => settled(found, kill, KILL_BOUND, host.clock.elapsed, step);
  const found = await endable(pass, sweeping(directory, lsof, kill, false, host, tracked, unended, step, dated, call), (left) => atExit(bySignals(waited(left), true)),
    (looks) => reading(looks, ps, readTimeout, undefined, undefined, host, step));
  const ending = await endable(pass, waited(found), atExit, (looks) => reading(looks, ps, readTimeout, host.clock.elapsed() + KILL_BOUND + readTimeout, undefined, host, step));
  call.letGo = undefined;
  for (const pid of [...ending.kills.map((kill) => kill.pid), ...ending.unnamed]) step?.gone(pid);
  return sweptEvents(directory, ending, killed);
}

/**
 * `swept`, synchronously, for the exit cleanup, which waits on no bound longer than its own, one
 * read timeout: the census lists and kills within it from its first read, and waits on what it
 * killed within it from its first kill, so it reads nothing past its own bound of that kill. Reads
 * before the kill that take the rest of the first bound so still leave the wait its reads of what
 * the kill left, and a process the kill does not end is read alive after it rather than recorded as
 * one the table could not be read for. Where it killed nothing, it waits within the first bound.
 */
function sweptNow(directory, { ps, lsof, readTimeout, kill = SIGNAL, host = realHost }, killed, tracked, began = host.clock.now()) {
  const why = tracked === undefined && !Array.isArray(directory) ? illegible(directory) : undefined;
  if (why !== undefined) return sweptEvents(directory, { kills: [], unread: why, unnamed: [], unended: [] }, killed);
  const answered = !unanswered.has(ps);
  const found = readingNow(sweeping(directory, lsof, kill, true, host, tracked), ps, readTimeout, began + readTimeout, host.clock.now, host.spawnSync);
  // A read of `ps` this census gave up on at its own bound, before its kill, is made again in the
  // wait on what it killed, which has a bound of its own; a table that does not answer that either
  // is given up on again.
  if (answered && found.killedAt !== undefined) unanswered.delete(ps);
  return sweptEvents(directory, readingNow(settled(found, kill, readTimeout, host.clock.now), ps, readTimeout, (found.killedAt ?? began) + readTimeout, host.clock.now, host.spawnSync), killed);
}

/** The events `swept` hands back, from what `sweeping` found in `directory`: each process it could not end among them, as such. */
const sweptEvents = (directory, { kills, unread, unnamed, unended, locations }, killed) => [
  ...kills.map((kill) => [killed, { ...kill, directory: Array.isArray(directory) ? locations.get(kill.pid) : directory }]),
  ...(unread === undefined ? [] : (Array.isArray(directory) ? directory : [directory]).map((place) => ['directory.unread', { directory: place, census: unread, ...(unnamed.length > 0 ? { killed: unnamed } : {}) }])),
  ...unended.map((each) => [killed.replace(/\.killed$/, '.unended'), { ...each, directory: Array.isArray(directory) ? locations.get(each.pid) : directory }]),
];

/** The directories `call` sweeps: the dispatch's directory and its scratch directory, each where it holds one. */
const sweptBy = (call) => [call.directory, call.scratch].filter((directory) => directory !== undefined);

/**
 * The final whole-table read and the tracked set's sweep precede the group's kill, which ends the
 * parents that would show a descendant. So a final read that fails is followed by one more, except
 * where the exit cleanup has taken the call.
 */
async function descendants(call) {
  if (call.tracked === undefined) return [];
  stopTracking(call);
  await scan(call.host, [call]);
  if (call.readFailure === 'failed' && !call.exiting) await nextScan(call);
  call.trackerEnded = true;
  return [...(await swept(undefined, call, 'survivor.killed', call.tracked)),
    ...(call.trackerUnread === undefined ? [] : [['descendants.unread', { group: call.child.pid, census: call.trackerUnread }]])];
}

/** Exit's final table read and tracked-set kill share one deadline, followed by the post-kill wait. */
function descendantsNow(call) {
  if (call.tracked === undefined) return [];
  const began = call.host.clock.now();
  readingNow(tracking([call], call.host), call.ps, call.readTimeout, began + call.readTimeout, call.host.clock.now, call.host.spawnSync);
  call.trackerEnded = true;
  return [...sweptNow(undefined, call, 'survivor.killed', call.tracked, began),
    ...(call.trackerUnread === undefined ? [] : [['descendants.unread', { group: call.child.pid, census: call.trackerUnread }]])];
}

/**
 * The `L0` events for the census of each directory `call` sweeps, once its group is empty, each
 * kill named as a survivor's; none where the call is not a dispatch's.
 */
async function censused(call) {
  const events = [];
  for (const directory of sweptBy(call)) events.push(...(await swept(directory, call, 'survivor.killed')));
  return events;
}

/**
 * `containNow` for the exit cleanup, followed by the census of each directory `call` sweeps, whose
 * kills are recorded after the group's.
 */
function endedNow(group, call) {
  const tracked = descendantsNow(call);
  const look = containNow(group, call);
  look.kills.unshift(...tracked);
  // One selector covers both directories under one pair of read deadlines at exit.
  const directories = sweptBy(call).filter((directory) => {
    const why = illegible(directory);
    if (why === undefined) return true;
    look.kills.push(['directory.unread', { directory, census: why }]);
    return false;
  });
  if (directories.length > 0) look.kills.push(...sweptNow(directories, call, 'survivor.killed'));
  return look;
}

/**
 * Appends each of `events` through `emitter`, trying every one whatever became of those before
 * it, and hands back each the sink refused, with its fields and why.
 */
function record(emitter, events) {
  const unrecorded = [];
  for (const [event, fields] of events) {
    try {
      emitter.emit(event, fields);
    } catch (cause) {
      unrecorded.push({ event, ...fields, cause });
    }
  }
  return unrecorded;
}

/**
 * The failure for a call whose `unrecorded` events the sink refused, carrying its `result`, its
 * message opening with `ending` where that says how the command ended.
 */
function refused(unrecorded, result, ending = '') {
  const lines = unrecorded.map(({ event, cause, ...fields }) => `${event} ${JSON.stringify(fields)}: ${cause.message}`);
  const error = new Error(`${ending}the sink refused ${unrecorded.length} L0 event(s), so they went unrecorded:\n${lines.join('\n')}`);
  return Object.assign(error, { code: EVENT_REFUSED, unrecorded, result });
}

/**
 * Runs `command` with `args` in `cwd` under exactly `env`, in a process group of its own, for at
 * most `timeout` milliseconds, and settles on its exit code, whether the timeout ended it, and the
 * bytes it wrote to standard output and standard error.
 *
 * `input`, where the caller gives it, is written to the command's standard input, which is then
 * closed. A command given none reads end of file at once.
 *
 * The order is fixed: the command exits, or at its timeout L0 kills its whole group, the command
 * with it, and confirms the group is empty; L0 kills what is left of its group and confirms it is
 * empty; L0 reads both pipes until they close, or until `outputBound` milliseconds have passed,
 * where a process outside the group holds one open; L0 records each kill, and any such hold; the
 * call settles. So the output is everything the group wrote until that kill, and neither a
 * survivor nor a process that left the group holds the call open.
 *
 * A command the timeout or any signal ended has a non-zero exit code, so it never reads as
 * returned. A command that never started has no result: the call rejects with a `NOT_STARTED`
 * failure naming what failed.
 *
 * A refused event never stops a kill, because every kill is done before any is recorded. Every
 * append is tried, and where the sink refused any, the call rejects with an `EVENT_REFUSED`
 * failure naming each unrecorded event and carrying the result.
 *
 * `directory`, where the caller gives one, is the directory of the dispatch the command is, and the
 * call is then a dispatch's (`ARCHITECTURE.md`, "Failure model"). Once L0 has emptied the group,
 * it kills every process of Rigger's own user working in that directory, by its real path, and
 * records each as a survivor (`swept`). A directory that cannot be resolved, or whose real path the
 * census cannot read back (`illegible`), starts nothing, as a command that never started. `scratch`,
 * where the caller gives one, is the dispatch's scratch directory, which the census sweeps after
 * the dispatch's directory, on the same terms (the architect's ruling 20 on #467). A call
 * given no directory has its group as its
 * whole containment.
 *
 * `host`, where the caller gives one, supplies L0's process starts, process-table reads,
 * directory listings, signals, paths, user identity and clock. A process L0 may not signal, or that
 * outlives its kill for `KILL_BOUND`, is recorded as one it could not end, with why, and the call
 * settles (`R-STATE-19`).
 *
 * `onGroup`, where the caller gives one, is handed the group's id in the step that creates the
 * group, before the call first yields (`ARCHITECTURE.md`, "Failure model"). L1 records a
 * dispatch's group there. A command that never started has no group, and `onGroup` is not called.
 * Where `onGroup` throws, L0 ends and records the group, and the call rejects with what it threw,
 * or, where the sink refused a kill event, with the `EVENT_REFUSED` failure, caused by it.
 *
 * L0 holds the call from the step that creates the group until a turn after the call settles. Where
 * the process exits meanwhile, L0's exit cleanup kills the group where the call has not emptied
 * it, records every kill, and then hands the group and how the command ended to `onExit`, where
 * the caller gives one: `{ exit }`, its exit code, or `{ unread }`, why it could not be read, and
 * `unswept`, why, where the cleanup left the call's directories unsearched (`killedBare`).
 * `onExit` is a synchronous step, which is how L1 removes a dispatch's entry and records its end.
 * The step can come after the call has settled, in the turn it settled, and must then do
 * nothing for a call its caller has finished. A process kept running past its ending still has the
 * call settle, on the command's result.
 *
 * `onTracked`, where the caller gives one, is handed the group's id and each process a read of the
 * tracker adds to a dispatch's tracked set, by pid and start time, in the read that adds it. L1
 * names them in the dispatch's entry there. Where it throws, each stays tracked in L0's memory
 * alone, and the dispatch's ending still ends it ("Failure model").
 *
 * `watch`, where the caller gives one, is told of the call's reads, and of the processes they show
 * once the command is ending (`watched`), so L1 can wait out a read that failed.
 */
export async function runCommand({ command, args, cwd, env, input, timeout, emitter, onGroup, onExit, onTracked, onSigns, watch, directory, scratch, track = false, host = realHost, readTimeout = READ_TIMEOUT, outputBound = OUTPUT_BOUND, trace }) {
  requireHost(host);
  const { ps, lsof, signal: kill } = host;
  // The caller opens the emitter, so an `L0` event carries the card L0 never knows. There is no
  // default: a kill with nowhere to be recorded is refused before anything starts, and an emitter
  // is only one that has an `emit` to call.
  if (typeof emitter?.emit !== 'function') throw startFailure(Object.assign(new Error(`the process adapter was given no L0 emitter, so it did not start ${command}`), { code: NOT_STARTED }), 'event-emitter-missing');
  if (typeof timeout !== 'number' || !Number.isFinite(timeout) || timeout <= 0) {
    // The type is named because a string, a bigint or a boxed number prints as the number it holds.
    const type = timeout === null ? 'null' : typeof timeout;
    throw startFailure(Object.assign(new Error(`the process adapter was given the timeout ${shown(timeout)} (of type ${type}), which is not a positive finite number of milliseconds, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-timeout');
  }
  const unfit = unusable(cwd, host);
  if (unfit !== undefined) throw startFailure(notStarted(command, unfit), 'directory-unusable');
  // A dispatch's directory the census could not read would leave every process working there
  // alive, so a command given one runs only where the census can read it.
  const { real, why } = directory === undefined ? {} : placed(directory, host);
  if (why !== undefined) throw startFailure(notStarted(command, why), real === undefined ? 'directory-unusable' : 'directory-illegible', real === undefined ? {} : { path: real });
  const { real: scratchReal, why: scratchWhy } = scratch === undefined ? {} : placed(scratch, host);
  if (scratchWhy !== undefined) throw startFailure(notStarted(command, scratchWhy), scratchReal === undefined ? 'directory-unusable' : 'scratch-illegible', scratchReal === undefined ? {} : { path: scratchReal });
  installCleanup(host.ending === realHost.ending ? realHost : host);
  const stdin = input === undefined ? 'ignore' : 'pipe';
  const child = spawned(command, () => host.spawn(command, args, { cwd, env, detached: true, stdio: [stdin, 'pipe', 'pipe'] }), cwd, host);
  // Where the spawn failed after it returned, Node gives the child no pid and emits why after.
  if (child.pid === undefined) {
    const [error] = await once(child, 'error');
    throw spawnFailure(command, error, cwd, host);
  }
  if (input !== undefined) {
    // A command that exits without reading all of its input closes the pipe under the write,
    // which Node reports as an error on standard input. What the command read is its own
    // business, and its result is its exit code and output, so the error is let go.
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  }
  const output = Promise.all([drained(child.stdout), drained(child.stderr)]);
  const call = { emitter, host, ps, lsof, readTimeout, kill: heard(kill, child.pid, watch), onExit, onTracked, onSigns, watch, trace, directory: real, scratch: scratchReal, child, events: [], contained: false };
  if (track) call.tracked = new Map();
  // Independent ending sources may assign the same group number to different children.
  const key = host.ending === realHost.ending ? child.pid : child;
  calls.set(key, call);
  // A call the exit cleanup took is one it has ended and recorded, so the call records nothing
  // more of it.
  const taken = () => !calls.has(key);
  // The call is let go a turn after it settles, and not as it settles, because the caller's code
  // after its await runs in the turn it settles: an ending in that turn still reaches the caller's
  // step, which must then do nothing for a call it has finished.
  const release = () => setImmediate(() => calls.get(key) === call && calls.delete(key)).unref();
  try {
    if (onGroup) onGroup(child.pid, call.started = startOf(ps, child.pid, readTimeout, host));
  } catch (refusal) {
    // A group the caller could not take runs no further: it is ended, and recorded, as a
    // survivor would be, before the caller hears why.
    // Nothing reads the output of a command that runs no further, so its pipes are let go.
    const kills = [...(await descendants(call)), ...(await contain(child.pid, call, 'survivor.killed')), ...(await censused(call))];
    call.contained = true;
    handSigns(call, kills);
    const unrecorded = record(emitter, taken() ? [] : kills);
    release();
    child.stdout.destroy();
    child.stderr.destroy();
    if (unrecorded.length > 0) throw Object.assign(refused(unrecorded), { cause: refusal });
    throw refusal;
  }
  if (track) {
    call.tracking = true;
    if (active(host).length === 1) scan(host);
  }
  const { events } = call;
  const exited = once(child, 'exit');
  const expired = await outlasts(exited, timeout, host);
  // The kills at the timeout wait among the call's unrecorded kills, so an exit meanwhile records
  // them.
  if (expired) events.push(...(await descendants(call)), ...(await contain(child.pid, call, 'timeout.killed')));
  const [code, signal] = await exited;
  // The timeout ended the command only where the kill did. One that exited on its own between the
  // timer and the kill ended itself, with its own exit code.
  const timedOut = expired && signal !== null;
  // A command that exited on its own did so before the containment's kill reached it, so every
  // process that containment killed, or could not end, outlived the command.
  if (!timedOut) for (const ending of events) ending[0] = ending[0].replace(/^timeout\./, 'survivor.');
  const exit = signal === null ? code : signalled(signal);
  if (!expired) events.push(...(await descendants(call)));
  events.push(...(await contain(child.pid, call, 'survivor.killed')));
  events.push(...(await censused(call)));
  call.contained = true;
  if (await outlasts(output, outputBound, host)) {
    // Closing the pipes lets go of their handles, which would otherwise hold this process open.
    child.stdout.destroy();
    child.stderr.destroy();
    events.push(['output.held', { group: child.pid, bound: outputBound }]);
  }
  const [stdout, stderr] = await output;
  const result = { exit, timedOut, stdout, stderr };
  if (!taken()) handSigns(call, events);
  const unrecorded = record(emitter, taken() ? [] : events.splice(0));
  release();
  if (unrecorded.length > 0) throw refused(unrecorded, result, timedOut ? `the timeout of ${timeout} ms ended ${command}, and ` : '');
  return result;
}

/**
 * Runs `runCommand(options)` for a caller whose dispatch's preparation `stopping` stops, the stop L1
 * makes for it (`preparationStop`): where its `signal` has aborted, it starts nothing and rejects as
 * not started; otherwise its `recorded` starts the command with the hooks that put its group in
 * L1's record, and L1 ends that group as the stop arrives, as it ends a dispatch's
 * (`R-STATE-50`). With no `stopping`, it is `runCommand` itself.
 */
export async function runUntilStopped(stopping, options) {
  if (stopping === undefined) return runCommand(options);
  if (stopping.signal.aborted) throw notStarted(options.command, 'its dispatch was stopped before it started');
  return stopping.recorded((hooks) => runCommand({ ...options, ...hooks }));
}

/**
 * Kills the process group `group` that L1 recorded with a leader that started at `started`, once
 * it has confirmed from each live process's start time that the group is the one recorded. It
 * leaves a group it finds is not, and does nothing where the group has no live process. A kill
 * runs as `runCommand`'s does, census first, and records each process it killed as
 * `recorded.killed` through `emitter`, and each it could not end as `recorded.unended`, signalling
 * through the host's signal call. Where the sink refused any of those, it rejects with an
 * `EVENT_REFUSED` failure, once the group is empty. Where the start times cannot be read, it
 * rejects having killed nothing.
 *
 * Where L1 recorded the dispatch's `directory`, a real path, the census of that directory follows,
 * whether or not the group was the one recorded: the directory was made for that dispatch alone,
 * and the dead engine's dispatch can have left a process working there whatever became of its
 * group. It follows only where the directory at that path is still the one L1 recorded, by the
 * `identity` it recorded (`unconfirmed`). Where it is not, or that cannot be told, it sweeps nothing
 * there and records a `directory.skipped` event naming the path and why, and the group's kill
 * stands as it is (the architect's ruling 7 on #467). Where L1 recorded the dispatch's `scratch`
 * directory, as its `path`, `device` and `inode`, its census follows on the same terms (ruling 20).
 *
 * Before the group's kill, it ends each of the dispatch's `tracked` processes, each by its `pid`
 * and `started`, whether or not the group is the one recorded, through the sweep's stop and
 * start-time confirmation, recording each it killed as `recorded.killed`. One whose start time no
 * longer matches, or cannot be read, it leaves alive and running, and records as
 * `recorded.unended` with why. One no read lists has already ended, and it records nothing of it
 * (`ARCHITECTURE.md`, "Failure model").
 *
 * A group whose id has left the dispatch, as a read or a signal shows it (`heard`, `runFor`), is told to
 * `watch` as `vacate`, and one recorded as `vacated` is neither read nor signalled, since its id can
 * only be another's now.
 * `watch`, which L1 gives, is told of the reads and of what they show (`watched`), and, but for a
 * call as Rigger is `starting`, has the exit cleanup end the call where Rigger exits meanwhile
 * (`endedPass`). `whole` says the call is a later read of a dispatch whose read failed ("Signs of an
 * earlier dispatch's process"): it goes on past a group it cannot read, and hands back each part it
 * could not read as unread. No read it makes blocks the event loop.
 */
export async function killRecordedGroup({ group, started, tracked = [], emitter, directory, identity, scratch, settled = false, vacated = false, unended: signProcesses = [], unread = [], onSigns, watch, starting = false, whole = false, host = realHost, readTimeout = READ_TIMEOUT }) {
  requireHost(host);
  const { ps, lsof, signal } = host;
  const pass = watch === undefined || starting ? undefined : { host, group, emitter, events: [], end: undefined, exited: false };
  const signsWatch = starting ? undefined : watch;
  const adapter = { ps, lsof, readTimeout, kill: heard(signal, group, watch), host, watch, pass, dated: watch !== undefined };
  // A start is no pass, so an exit meanwhile only has its census resume what it holds stopped (`R-STATE-18`).
  const exiting = pass ?? { host, emitter, events: [], end: () => adapter.letGo?.() };
  passes.add(exiting);
  try {
    const [pendingReads, kills] = [[], pass?.events ?? []];
    const groupRead = !vacated && (!settled || unread.some(({ kind }) => kind === 'group' || kind === 'dispatch'));
    let [starts, ours] = [new Map(), false];
    // A read that says whose the group is answers whether it is the dispatch's, tells L1 of its members where it is, and of each member a read
    // before it listed, by pid alone. One that shows another's leader has dropped those (`runFor`). One that fails says neither, so what was listed waits on.
    const told = (members, same) => {
      // The group's id can have passed on since the ending killed the group, with no read of the dispatch's to show it. So where the read of a
      // pass, or of an entry that says what its group is known by, lists no live leader, the group is the dispatch's only by a process it shares with the last read that confirmed the group.
      const tied = same && ties(watch, group, started, members.all, runs(watch));
      const unsure = same && (whole || watch?.entry?.members !== undefined) && members.size > 0 && !tied;
      // A read that lists nothing alive shows only that nothing there needs ending (`R-STATE-38`). The exited processes it lists can be another
      // program's, so it refreshes nothing that a later read or a signal rests on.
      if (tied && watch !== undefined && members.size > 0) prove(watch, watch.members = members.all);
      if (unsure) same = false;
      for (const each of watch?.listed?.values() ?? []) watch.seen(each);
      watch?.listed?.clear();
      if (same && pass !== undefined && members.size > 0) pass.confirmed = host.clock.elapsed();
      // Where the group emptied as the read ran, each it lists may have left the group before, so L1 is told of it by pid alone.
      if (same || !others.has(watch?.entry)) for (const [pid, start] of members) watch?.seen({ pid, ...(same ? { started: start } : {}) });
      if (unsure) throw Object.assign(new Error('its leader has gone, and no process in it is one the last read that confirmed it listed, so L0 could not tell whether it is the dispatch\'s'), { unsure });
      return same;
    };
    if (groupRead) {
      try {
        const ran = runs(watch);
        starts = await startsIn(ps, group, readTimeout, host, watch, adapter.kill);
        ours = told(starts, recorded(watch, starting ? [] : kills, 'recorded.unended', group, started, starts, ran));
      } catch (error) {
        // A pass over the whole dispatch goes on to its other parts, and hands back the group as unread.
        if (!(whole || error.unsure) || pass?.exited) throw error;
        pendingReads.push({ kind: 'group', group, reason: error.message });
      }
    }
    const standing = signProcesses.length === 0 ? { tracked: [] } : await shownSigns(signProcesses, { host, readTimeout, watch: signsWatch });
    tracked = [...(!settled || unread.some(({ kind }) => kind === 'dispatch') ? tracked : []), ...standing.tracked];
    const retainRead = (events, matches) => { if (events.some(([event]) => event.endsWith('.unended'))) pendingReads.push(...unread.filter(matches)); };
    const unended = new Map();
    // Takes what a step did, in place of the end the exit would give that step.
    const take = (events) => { kills.push(...events); if (pass !== undefined) pass.end = undefined; };
    const descended = await swept(undefined, adapter, 'recorded.killed', new Map(tracked.map(({ pid, started: start }) => [pid, start])), unended);
    take(descended);
    // In a pass over the whole dispatch, one whose pid is another process's now is shown gone.
    if (whole) for (const [pid, reason] of unended) if (replaced(reason)) watch.gone(pid);
    const misses = [...unended].filter(([pid, reason]) => !whole || !replaced(reason)).map(([pid, reason]) => ['recorded.unended', { pid, reason }]);
    // A start-time read that cannot match a tracked pid shows nothing gone; only a successful read of
    // the whole table can (`R-STATE-38`), so only a pid it cannot show gone keeps the dispatch's sign.
    const unshown = misses.length === 0 || !unread.some(({ kind }) => kind === 'dispatch') ? [] : (await shownSigns(tracked.filter(({ pid }) => unended.has(pid)), { host, readTimeout, watch: signsWatch })).unended;
    retainRead([...descended, ...misses.filter(([, { pid }]) => unshown.some((each) => each.pid === pid))], ({ kind }) => kind === 'dispatch');
    kills.push(...misses);
    if (ours) {
      // The reads since may have taken seconds, in which the group can empty and its id go to another's.
      const confirm = pass === undefined ? undefined : async () => {
        // While Node has not reported the leader's exit there is nothing to read: the system gives no other the id of a child Rigger has not
        // reaped. L1 has one `watch` for a dispatch, so this is its own leader.
        if (!pass.exited && runs(watch)) return true;
        const ran = runs(watch);
        const now = watch.entry?.vacated ? new Map() : await startsIn(ps, group, readTimeout, host, watch, adapter.kill);
        return told(now, now.size > 0 && recorded(watch, kills, 'recorded.unended', group, started, now, ran));
      };
      try {
        const ended = await contain(group, { ...adapter, confirm }, 'recorded.killed');
        retainRead(ended, ({ kind }) => kind === 'group' || kind === 'dispatch');
        take(ended);
      } catch (error) {
        if (pass === undefined || pass.exited) throw error;
        pendingReads.push({ kind: 'group', group, reason: error.message });
        take([]);
      }
    }
    const recordedDirectories = [[directory, identity], ...(scratch === undefined ? [] : [[scratch.path, scratch]])];
    for (const [each, held] of recordedDirectories) {
      if (each === undefined || (settled && !unread.some((sign) => sign.kind === 'dispatch' || sign.directory === each))) continue;
      const other = unconfirmed(each, held, host);
      if (other !== undefined) {
        kills.push(['directory.skipped', { directory: each, reason: other.reason }]);
        // An entry that never named its directory's identity can gain no answer, so a start or a group ending keeps only the signs it holds. So does a start whose entry holds none, where the identity cannot be read.
        if (!other.gone) pendingReads.push(...(whole || !(other.absent || (starting && unread.length === 0)) ? [{ kind: 'directory', directory: each, reason: other.reason }] : unread.filter((sign) => sign.kind === 'dispatch' || sign.directory === each).map((sign) => ({ ...sign, reason: other.reason }))));
      }
      else {
        const ended = await swept(each, Object.assign(adapter, { replaced: () => unconfirmed(each, held, host) }), 'recorded.killed');
        retainRead(ended, (sign) => sign.kind === 'dispatch' || sign.directory === each);
        take(ended);
      }
    }
    if (pass?.exited) throw leaving();
    passes.delete(exiting);
    const events = kills.splice(0);
    handSigns({ child: { pid: group }, onSigns, unreadSigns: pendingReads, tracked: new Map([...(ours ? starts : []), ...tracked.map(({ pid, started }) => [pid, started])]) }, events);
    const unrecorded = record(emitter, events);
    if (unrecorded.length > 0) throw refused(unrecorded);
  } finally {
    passes.delete(exiting);
  }
}

/**
 * Whether the live processes of `group`, by their `starts`, are the group recorded with a leader
 * that started at `started`. With its leader alive, the group is the one recorded where the
 * leader's start is the one recorded. A leader that is a zombie is dead, and `starts` holds none.
 *
 * With its leader dead, the leaderless rule decides (the owner's Q5 on #332): the group is the
 * one recorded where every live member started no earlier than the recorded leader. The rule
 * rests on two premises (the architect's ruling 1, B3, on #332):
 *
 * - a group id is not given out again while the group has a member;
 * - every member of a group Rigger created descends from the leader it recorded, so started no
 *   earlier than it.
 *
 * It admits one wrong kill. The recorded group empties, its id is given to a later group of
 * processes Rigger did not start, that group's leader dies, and its members live on until the
 * start. Each of them started after the recorded leader, so the rule kills them.
 * `test/kill-recorded.test.mjs` shows it with a fabricated entry naming a group the test started
 * outside Rigger ("the wrong kill the leaderless rule admits"). That is an inference from the two
 * premises and the rule, not a measurement: no host run waits for an id to be given again.
 *
 * A group that is not the dispatch's `watch` gives up for good: once its entry is `vacated`, no read shows the group the
 * dispatch's, whatever it lists. A process in it that reads as started before
 * the recorded leader is another program's, or the dispatch's own after the host's clock was moved back
 * (`startOf`). L0 cannot tell which, so it signals none of the group, and `events` names each as not ended,
 * by pid alone. A start names none, since after the host restarts any process can have the pid.
 *
 * While the command `runs`, the group is the dispatch's whatever start the read gives its leader. A read that began
 * as it `ran` and answers once it has returned can show either, so another start there marks nothing and has nothing killed.
 */
function recorded(watch, events, event, group, started, starts, ran = false) {
  if (runs(watch)) return true;
  const early = [...starts.values()].some((start) => start < started);
  if (starts.has(group) ? starts.get(group) === started : !early) return !watch?.entry?.vacated;
  if (ran) return false;
  if (watch !== undefined && early) events.push(...[...starts.keys()].map((pid) => [event, { pid, reason: `L0 left group ${group} running: a process in it reads as started before the dispatch's leader, so the group is another program's or the clock was moved back` }]));
  markTaken(watch);
  return false;
}

/**
 * The start time of process `pid`, read in the step that spawned it, before the caller yields,
 * and given up on after `timeout` milliseconds. L0 reads it only for a caller that takes the
 * group, to tell the group from a later one given the same id. It blocks the event loop while
 * `ps` runs: one read took 0.95 ms at the median and 1.55 ms at most, over 200 reads in the tick
 * that spawned the process, with Node 26.5.0 on macOS 27.0 on 2026-09-27.
 *
 * So a read that stalls blocks the event loop, and everything else in the process, for up to
 * `timeout`, which is `READ_TIMEOUT` unless the caller gives another. The engineer judge on #365
 * measured it (N2): with a `ps` that never answered and a timeout of 2,000 ms, a 20 ms timer fired
 * 1,985 ms late, and the call rejected with the group killed.
 *
 * The read is synchronous all the same, because L1 writes a dispatch's entry, its leader's start
 * time included, in the step that creates the group, before the call yields (the architect's
 * ruling 1, P2, on #332). A read that waited on the event loop would yield first.
 *
 * Where `ps`'s start time can differ from the process's true start (`D16` rule 3), measured with
 * `ps` from adv_cmds-240 on macOS 27.0 (26A428) on 2026-09-27:
 *
 * - `lstart` is whole seconds: 100 of 100 pairs of processes Node spawned one after the other
 *   read the same `lstart`. So two processes started at one group id within one second are not
 *   told apart, and the second is taken for the first. That needs the id given out twice within
 *   one second. 2,001 processes Node spawned one after another, at 1,255 a second, were given
 *   pids rising from 52,223 to 54,266. That the kernel hands pids out rising until they wrap is
 *   an inference from that run, not a measurement; on it, an id is given again only once every
 *   other free id has been.
 * - It is the time the process was forked, which comes before it runs its command.
 * - It prints in the local zone unless `ps` is given one, and with no zone in the text, so it is
 *   given UTC (`PS_ENV`): one process read `Sun Sep 27 22:50:08 2026` under the host's zone and
 *   `Mon Sep 28 03:50:08 2026` under UTC.
 * - A zombie, a process that has exited and not been reaped, still reads its start time, in a
 *   read of its group and in a read of its pid alone. So does a leader that exited at once, read
 *   in the tick that spawned it (the engineer's round 1 on #332).
 * - On Linux a change to the host's clock moves it, for every process and until the next change: procps
 *   (3.3.17 and 4.0.4, `pr_lstart`) adds the start in ticks to `btime` of `/proc/stat`, which the kernel
 *   (6.8, `getboottime64`) derives from the clock's offset. Read from those sources on 2026-12-27. How a
 *   change moves it on macOS is not measured here.
 */
function startOf(ps, pid, timeout, host = realHost) {
  const read = host.spawnSync(ps, ['-p', String(pid), '-o', 'lstart='], { env: PS_ENV, timeout, killSignal: 'SIGKILL', encoding: 'utf8' });
  // A read that wrote to standard error has failed whatever its exit code, as `run` holds.
  const failure = read.error?.message ?? (read.stderr !== '' ? read.stderr.trim() : undefined) ?? (read.status !== 0 ? `${ps} ended with ${read.status ?? read.signal}` : undefined);
  if (failure !== undefined) throw new Error(`L0 could not read when the leader of group ${pid} started, so it ended the group: ${failure}`);
  return secondsOf(read.stdout.replace(/\n$/, ''));
}

/**
 * The start time of each live process in `group`, by its pid, read as `startOf` reads one. A
 * zombie is left out: it has exited, though `ps` still lists it, with its start time, until its
 * parent reaps it. So a leader that has exited reads as dead whether or not it has been reaped.
 * As `all`, the answer also holds the start time of each process the read listed, a zombie too: one with
 * the pid and start of an earlier member shows the group still holds what it did (`killRecordedGroup`).
 *
 * A read that lists no process is kept only where signal 0 no longer reaches the group, because a
 * read that failed can list nothing, even one that exits 1 and prints nothing (`run`), and the
 * leaderless rule would take that empty table as a group to kill (`recorded`). A read that leaves
 * out the leader is kept only where signal 0 no longer reaches the leader's pid, which is the
 * group's id: a leader that has exited and not been reaped is listed as a zombie, so a leader left
 * out while its pid still answers was left out by a read that failed, and the leaderless rule
 * would otherwise judge the group without the one start that can show it is not the one
 * recorded. While either holds, it reads again, since a process that is exiting answers signal 0
 * and may not be listed (`occupied`), and where `timeout` passes first it fails, so nothing in the
 * group is killed. That failure says what the last read that answered left out, even where the
 * read after it was still running when `timeout` passed, so a read that answered short is never
 * reported as one that only timed out. Where `timeout` passes before any read has answered, it
 * fails saying the reads did not finish. A leader that has left the group for another holds the read to `timeout` the
 * same way, which kills nothing.
 *
 * So one class of read is left, and nothing but the process table can close it (`D16` rule 3), the
 * same class as on the kill (`beforeKill`): a read that exits 0, lists at least one row, and
 * consistently leaves out a live member other than the leader. Such a read is taken as complete.
 * Where the leader is dead, the leaderless rule then judges the group without that member's start,
 * so the hidden member is killed even where it started before the recorded leader. Two instances:
 * a read that lists only the group's zombies, its dead leader among them, and one that lists only
 * a member started after the recorded leader while the leader has been reaped.
 *
 * A read that lists no row is outside that class. This read takes an empty table again while
 * signal 0 still reaches the group, and where it stays empty until `timeout` it fails, so nothing
 * in the group is killed.
 *
 * No read of the table can find a member it consistently hides, because the table is the only
 * thing that says which pids the group holds. The leader alone is known without it, since its pid
 * is the group's id, and that is why a missing leader can be checked. Signal 0 to the group says
 * only that some process is in it, live or a zombie, not which: it reaches a zombie, and a group
 * holding only zombies, as it reaches a live process (`beforeKill`). So a read hiding a live member
 * while listing zombies is exactly what the table gives for a group holding only zombies, and one
 * hiding it while listing a later member is exactly what it gives for that member alone. Refusing
 * every read that could be one of these would keep for ever the entry of every leaderless group a
 * dead engine left, whether it holds zombies alone or live members of its own.
 *
 * How `ps` reports a group with no process in it, against a read that failed (`D16` rule 3),
 * measured with `/bin/ps` from adv_cmds-240 on macOS 27.0 (26A428) on 2026-09-28, 20 times each,
 * with this read's arguments and `PS_ENV`: a group whose one process had exited and been reaped
 * exited 1 and wrote nothing to either stream; a group `x` exited 1 and wrote `ps: Invalid process
 * group: x` to standard error; a live group exited 0 and printed its row. So a read that failed
 * and wrote nothing, as the stand-in for `ps` in `test/kill-recorded.test.mjs` does, gives the
 * same answer as an empty group, and only signal 0 tells the two apart.
 */
async function startsIn(ps, group, timeout, host = realHost, watch, kill = host.signal) {
  const deadline = host.clock.elapsed() + timeout;
  // What the last read that answered left out, while signal 0 still reached it.
  let short;
  const failure = () => new Error(`the reads of the group's start times ${short}, for ${timeout} ms`);
  for (let wait = 0; ; wait = longer(wait)) {
    if (wait > 0) await host.clock.pause(wait);
    const began = host.clock.elapsed();
    const remaining = deadline - began;
    if (remaining <= 0) throw short === undefined ? late(timeout) : failure();
    let rows;
    try {
      rows = rowsOf(await runFor(watch, ps, ['-ww', '-g', String(group), '-o', 'pid=,stat=,lstart='], remaining, timeout, host));
      watch?.read(began);
    } catch (error) {
      watch?.failed(began, error.message);
      // A read given up at the deadline, after reads that answered short, ends the reads for why they did.
      if (short === undefined || error.code !== 'ETIMEDOUT') throw error;
      throw new Error(`${failure().message}, and the read running at that point was given up: ${error.message}`);
    }
    if (rows.size === 0 && occupied(group, kill)) short = 'listed no process of the group while signal 0 still reached it';
    else if (!rows.has(group) && answers(group, host.signal)) short = `left out its leader, pid ${group}, while signal 0 still reached that pid`;
    else short = undefined;
    if (short !== undefined) continue;
    const read = [...rows].map(([pid, row]) => [pid, /^(\S+)\s+(.*)$/.exec(row)]);
    try {
      const starts = (each) => new Map(each.map(([pid, row]) => [pid, secondsOf(row?.[2] ?? '')]));
      return Object.assign(starts(read.filter(([, row]) => !row?.[1].startsWith('Z'))), { all: starts(read) });
    } catch (error) {
      watch?.failed(began, error.message);
      throw error;
    }
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * A start time as `ps` prints it under `PS_ENV`, such as `Mon Sep 28 03:50:08 2026`, in whole
 * seconds since the epoch. Only a start that the second it names prints back as, byte for byte,
 * is read, so a malformed one of any kind is refused: a wrong weekday, a day, hour, minute or
 * second past its range, which `Date.UTC` would carry into the next, or padding `ps` never
 * prints. Each could otherwise name a recorded start.
 *
 * How `ps` prints it, from the source of adv_cmds's `ps/print.c` (`lstarted`), on 2026-09-28:
 * the C library's `%c`, left-justified in its column with spaces. Under `PS_ENV`'s locale `%c` is
 * `%a %b %e %T %Y`, measured with `/bin/ps` from adv_cmds-240 and `/bin/date +%c` on macOS 27.0
 * (26A428) on 2026-09-28: `ps` printed `Mon Sep 28 23:47:11 2026` and four spaces, and `date`
 * printed `Tue Sep  1 00:00:00 2026` for a one-digit day, padded with a space. So the column's
 * trailing spaces are its padding, and are not the time's own.
 */
function secondsOf(printed) {
  const text = printed.replace(/ +$/, '');
  const at = /^\S+ (\S+) +(\d+) (\d+):(\d+):(\d+) (\d+)$/.exec(text);
  const seconds = at ? Date.UTC(Number(at[6]), MONTHS.indexOf(at[1]), Number(at[2]), Number(at[3]), Number(at[4]), Number(at[5])) / 1000 : NaN;
  if (Number.isNaN(seconds) || lstartOf(seconds) !== text) throw new Error(`the process table held a start time L0 cannot read: ${JSON.stringify(printed)}`);
  return seconds;
}

/** The second `seconds` as `ps` prints a start under `PS_ENV`, less its column's padding: `%a %b %e %T %Y` in UTC. */
function lstartOf(seconds) {
  const time = new Date(seconds * 1000);
  const two = (field) => String(field).padStart(2, '0');
  const clock = [time.getUTCHours(), time.getUTCMinutes(), time.getUTCSeconds()].map(two).join(':');
  return `${WEEKDAYS[time.getUTCDay()]} ${MONTHS[time.getUTCMonth()]} ${String(time.getUTCDate()).padStart(2, ' ')} ${clock} ${time.getUTCFullYear()}`;
}

/**
 * The child `spawning` makes to run `command`. Where the spawn throws, which Node does for some
 * of the causes of a command that never starts, a `NOT_STARTED` failure naming the command and why.
 */
function spawned(command, spawning, cwd, host = realHost) {
  try {
    return spawning();
  } catch (error) {
    throw spawnFailure(command, error, cwd, host);
  }
}

/** The host's spawn errors that name a cause, with whether the cause concerns the executable. */
const SPAWN_CAUSES = {
  ERR_INVALID_ARG_VALUE: ['command-character'],
  ENOENT: ['command-missing', true],
  ENFILE: ['file-descriptors', false],
  EMFILE: ['file-descriptors', false],
  ENOMEM: ['process-resources', false],
  EAGAIN: ['process-resources', false],
  E2BIG: ['command-too-long', false],
  EACCES: ['command-not-executable', true],
};

/** A failed spawn: recheck cwd for every errno, since OS and filesystem errors are not a closed list. */
function spawnFailure(command, error, cwd, host = realHost) {
  const failure = notStarted(command, error.message);
  const classified = SPAWN_CAUSES[error.code] ?? ['host-error'];
  const [kind, executable] = classified;
  failure.startCause = unusable(cwd, host) !== undefined
    ? { kind: 'directory-unusable' } : { kind, ...(executable ? { command } : {}) };
  return failure;
}

/**
 * Why `cwd` cannot be a command's working directory, or nothing where it can. The file system
 * decides, and is asked before the spawn because Node reports a missing `cwd` as
 * `spawn <command> ENOENT`, naming the command and not the directory.
 *
 * Where this answer can differ from what the spawn would have found, measured with Node 26.5.0
 * on macOS 27.0 (26A428) on 2026-09-27, spawning `/bin/pwd` detached with both outputs piped:
 *
 * - The check and the spawn read the directory at two moments, so one removed or replaced between
 *   them passes the check and fails the spawn. That spawn then reports what Node reports, which
 *   for a missing directory is `spawn /bin/pwd ENOENT`, naming the command alone. The call still
 *   rejects as a failure to start.
 * - Every `cwd` the spawn reads as unset, the check refuses, while the spawn runs the command in
 *   the caller's own working directory. This covers the whole class the spawn so reads, as far as
 *   it was measured: `undefined` and `null` (`ERR_INVALID_ARG_TYPE` from the check), and `''` and
 *   an empty `Buffer` (`ENOENT`). For each, `/bin/pwd` exited 0 and printed the caller's
 *   directory. Of the other values tried, `false`, `0`, `NaN`, `[]` and `{}` made the spawn
 *   throw `ERR_INVALID_ARG_TYPE` too, and `' '` failed it with `ENOENT`, so for those the two
 *   agree.
 * - Elsewhere the two agreed: a missing directory and a dangling link (`ENOENT` from both), a file
 *   (not a directory here, `ENOTDIR` from the spawn), a link loop (`ELOOP` from both), a
 *   directory of mode 000 or 444 (`EACCES` from both), and one of mode 111, which both accept.
 */
function unusable(cwd, host = realHost) {
  try {
    if (!host.stat(cwd).isDirectory()) return `its working directory ${cwd} is not a directory`;
    host.access(cwd);
    return undefined;
  } catch (error) {
    return `its working directory ${cwd} cannot be used: ${error.message}`;
  }
}

/**
 * `value` as text for a refusal, never blank, which no value can make throw. It is the first of
 * these that prints something: its own conversion; Node's `inspect`; and `inspect` ignoring the
 * value's own hook for it, which prints what an object holds. A conversion can throw, as a
 * Symbol's does in a template literal and a null-prototype object's does anywhere, or print
 * nothing, as `[]` and `''` do, and a value's own hook can do either. Where every one fails, the
 * refusal says so; no value tried reached that.
 */
function shown(value) {
  const ways = [() => String(value), () => inspect(value, { breakLength: Infinity }), () => inspect(value, { breakLength: Infinity, customInspect: false })];
  for (const way of ways) {
    try {
      const text = way();
      if (text.trim() !== '') return text;
    } catch {
      // The next way is tried.
    }
  }
  return 'that cannot be printed';
}

/** The failure for a call whose `command` never started, saying `why`. */
const notStarted = (command, why) => Object.assign(new Error(`the process adapter did not start ${command}: ${why}`), { code: NOT_STARTED });

/** Attaches the cause a start could not pass, in substrate terms, with only the identity it concerns. */
export const startFailure = (failure, kind, identity = {}) => Object.assign(failure, { startCause: { kind, ...identity } });

/** Names the cause of a synchronous preparation operation at the site that raised it. */
export function atStart(kind, operation, identity = {}) {
  try {
    return operation();
  } catch (failure) {
    throw startFailure(failure, kind, identity);
  }
}

/**
 * Calls `done` once `delay` milliseconds have passed, and hands back what cancels that. A delay
 * past `TIMER_MAX` is kept over a chain of timers, each of at most `TIMER_MAX`, adding up to it.
 * `schedule` and `cancel` are Node's timers unless a test gives its own.
 *
 * By default no timer holds the process open: what a delay races must do that itself. A caller
 * waiting for a forge read passes `hold`, since no child process need remain open during its wait.
 */
export function whenElapsed(delay, done, { schedule = realHost.clock.schedule, cancel = realHost.clock.cancel, hold = false } = {}) {
  let timer;
  const arm = (left) => {
    const step = Math.min(left, TIMER_MAX);
    timer = schedule(() => (left > step ? arm(left - step) : done()), step);
    if (!hold) timer.unref?.();
  };
  arm(delay);
  return () => cancel(timer);
}

/** Whether `promise` is still unsettled once `bound` milliseconds have passed. */
async function outlasts(promise, bound, host = realHost) {
  let stop;
  const schedule = host.clock.schedule;
  const cancel = host.clock.cancel;
  const passed = new Promise((resolve) => { stop = whenElapsed(bound, () => resolve(true), { schedule, cancel }); });
  const outlasted = await Promise.race([promise.then(() => false), passed]);
  stop();
  return outlasted;
}

/**
 * Hands containment's signs to L1 before a sink can refuse their events. A failed read of the whole
 * table is one where no later read settled it: a read after the command returned did only where
 * the ending left no other sign, and not where the exit cleanup took the ending over (`tracking`).
 * A sweep L1 makes beside this one can leave a sign L0 never sees, so where L0 has no other, the
 * failure goes to L1 apart, as `answered`, for L1 to keep only where one stands (`settleGroup`).
 */
function handSigns(call, events) {
  if (call.onSigns === undefined) return;
  const unended = events.filter(([event]) => event.endsWith('.unended')).map(([, fields]) => ({ ...fields, ...(call.tracked?.has(fields.pid) ? { started: call.tracked.get(fields.pid) } : {}) }));
  const unread = [...(call.unreadSigns ?? []), ...events.flatMap(([event, fields]) => event === 'group.killed' ? [{ kind: 'group', group: fields.group, reason: fields.census }]
    : event === 'directory.unread' ? [fields.directory === undefined ? { kind: 'dispatch', reason: fields.census } : { kind: 'directory', directory: fields.directory, reason: fields.census }]
    : [])];
  const failures = call.readFailure === undefined ? [] : events.filter(([event]) => event === 'descendants.unread').map(([, fields]) => ({ kind: 'dispatch', reason: fields.census }));
  if (call.readFailure === 'answered' && !call.exiting && unended.length + unread.length === 0) {
    if (failures.length > 0) call.onSigns(call.child.pid, { unended, unread, answered: failures });
    return;
  }
  unread.push(...failures);
  if (unended.length > 0 || unread.length > 0) call.onSigns(call.child.pid, { unended, unread });
}

/** The columns of the read of the whole table that shows which recorded processes are gone. */
const STANDING = ['-A', '-o', 'pid=,stat=,lstart='];

/** Each process `printed`, an answer of `STANDING`, lists, by pid, with its state and, where it can be read, its start time. */
function standingRows(printed) {
  return new Map([...wholeRowsOf(printed)].map(([pid, row]) => {
    const fields = /^(\S+)\s+(.*)$/.exec(row);
    if (!fields) throw new Error('the process state could not be read');
    let started;
    try { started = secondsOf(fields[2]); } catch { /* An unreadable identity proves nothing. */ }
    return [pid, { state: fields[1], started }];
  }));
}

/**
 * Which of `processes` the whole table's `rows` do not show gone, as `unended`, each named where a
 * further read names it, and those among them they show are still the ones recorded, as `tracked`.
 * It yields each further read, as `census` does.
 */
function* standing(processes, rows) {
  let unended = processes.filter(({ pid, started }) => {
    const row = rows.get(pid);
    return row !== undefined && !row.state.startsWith('Z') && (started === undefined || row.started === undefined || started === row.started);
  });
  if (unended.some(({ name, cmd }) => name === undefined || cmd === undefined)) {
    try {
      const named = yield* described(unended, unended.filter(({ name, cmd }) => name !== undefined && cmd !== undefined));
      unended = unended.map((each, at) => ({ ...each, ...named[at] }));
    } catch { /* A failed name read cannot show an identity gone. */ }
  }
  return { unended, tracked: unended.filter(({ pid, started }) => started !== undefined && started === rows.get(pid).started) };
}

/**
 * What `standing` answers of `processes`, read synchronously, for a claim, a dispatch's start and the
 * exit cleanup. A successful whole-table read alone shows an identity gone; signal answers never do.
 */
export function processSigns(processes, { host = realHost, readTimeout = READ_TIMEOUT } = {}) {
  let rows;
  try {
    const answer = host.spawnSync(host.ps, STANDING, { env: PS_ENV, ...reader(readTimeout) });
    if (answer.error || answer.status !== 0 || answer.stderr !== '') throw new Error('the whole process table could not be read');
    rows = standingRows(answer.stdout);
  } catch { return { unended: processes, tracked: [] }; }
  return readingNow(standing(processes, rows), host.ps, readTimeout, undefined, host.clock.now, host.spawnSync);
}

/**
 * `processSigns`, for a call L1 makes with a `watch`: it blocks nothing, tells `watch` of its read of the
 * table (`watched`), and says as `unread` why that read failed, where it did. A call with none, a
 * start's, has nothing else to hold up, so it is `processSigns`.
 */
export async function shownSigns(processes, { host = realHost, readTimeout = READ_TIMEOUT, watch } = {}) {
  if (watch === undefined) return processSigns(processes, { host, readTimeout });
  const began = host.clock.elapsed();
  let rows;
  try {
    rows = standingRows(await runFor(watch, host.ps, STANDING, readTimeout, readTimeout, host));
    watch.read(began);
  } catch (error) {
    watch.failed(began, error.message);
    return { unended: processes, tracked: [], unread: error.message };
  }
  return reading(standing(processes, rows), host.ps, readTimeout, undefined, undefined, host, watch);
}

/** Whether signal 0 reaches `pid` on `host`, so a process, or a zombie, may still be there. */
export const reaches = (pid, host = realHost) => answers(pid, host.signal);

/**
 * Each process one read of the whole process table lists, by pid: its parent, its group, whether
 * it has exited with its parent not yet reaping it, and its start time. A read that fails, times
 * out or prints a row L0 cannot read throws, so no caller walks part of a table.
 */
export function processTable({ host = realHost, readTimeout = READ_TIMEOUT } = {}) {
  const read = host.spawnSync(host.ps, ['-A', '-o', 'pid=,ppid=,pgid=,stat=,lstart='], { env: PS_ENV, ...reader(readTimeout) });
  if (read.error || read.status !== 0 || read.stderr !== '') throw new Error(`the whole process table could not be read: ${read.error?.message ?? `ps exited ${read.status}: ${read.stderr}`}`);
  return new Map([...wholeRowsOf(read.stdout)].map(([pid, row]) => {
    const fields = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(row);
    if (!fields) throw new Error(`the process table held a row L0 cannot read: ${JSON.stringify(row)}`);
    return [pid, { parent: Number(fields[1]), group: Number(fields[2]), exited: fields[3].startsWith('Z'), started: secondsOf(fields[4]) }];
  }));
}

/**
 * The command line of every process of Rigger's own user, whatever directory it works in, given up
 * on after `READ_TIMEOUT`. A caller compares these and never records one, since a command line can
 * carry an address's user information.
 *
 * `ps` prints a character it holds unprintable in its place, measured with `/bin/ps` on
 * macOS 27.2.1 (26B131) on 2026-12-24: a newline as `\012`, a tab as `\011` and U+200B as `\040^K`,
 * while `é` in either normal form, `日本`, an emoji, U+2028 and U+2029 printed as themselves. It prints a uid
 * as a signed number, so that of `nobody`, 4294967294, is -2. A read holding a row
 * this cannot read, or missing this process's own, is no answer about the rest, so it fails.
 */
export async function commandLines(host = realHost) {
  const printed = await run(host.ps, ['-A', '-ww', '-o', 'pid=,ruid=,command='], READ_TIMEOUT, READ_TIMEOUT, host);
  const rows = printed.split('\n').filter(Boolean).map((line) => {
    const row = /^\s*(\d+)\s+(-?\d+) (.*)$/s.exec(line);
    if (!row) throw new Error('the process table held a row L0 cannot read');
    return { pid: Number(row[1]), uid: Number(row[2]) >>> 0, line: row[3] };
  });
  if (!rows.some(({ pid }) => pid === host.pid())) throw new Error('the read of the process table left out this process, so it may have left out others');
  return rows.filter(({ uid }) => uid === host.uid());
}

/**
 * What `ps` gives as the command name of the process `pid` alone, or nothing where it lists none: on
 * macOS argv[0] whole, since it is the last column, which tells where the program's own name ends in a
 * command line. Measured with `/bin/ps` on macOS 27.2.1 on 2026-12-25: git at a path holding a space
 * prints that path, and `/bin/sh` prints `/bin/sh`, whatever its arguments say.
 */
export async function commandName(pid, host = realHost) {
  return (await run(host.ps, ['-ww', '-p', String(pid), '-o', 'comm='], READ_TIMEOUT, READ_TIMEOUT, host)).trimEnd();
}
