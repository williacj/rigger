// ABOUTME: L1 records each dispatch around L0's process adapter, sweeps its provider folder after
// L0 settles, and kills groups a dead engine left in its record.

import { existsSync, realpathSync, writeSync } from 'node:fs';
import { isAbsolute, join, sep } from 'node:path';

import { addGroup, addTracked, holdsDispatch, recordPath, partialPath, readGroups, writeGroups } from './groups.mjs';
import { failedWriteSigns, readPartial, entrySigns, signFailure, settleGroup } from './groups.mjs';
import { judgeSwept, listCliFolder, listJudgeDirectory, sweepCliFolder } from './workspace.mjs';
import { gitEnvironment } from '../substrate/git-environment.mjs';
import { EVENT_REFUSED, NOT_STARTED, identityOf, killRecordedGroup, runCommand } from '../substrate/process.mjs';
import { processSigns } from '../substrate/process.mjs';
import { startFailure } from '../substrate/process.mjs';
import { atExit } from '../substrate/process.mjs';
import { printable } from '../substrate/printable.mjs';

/**
 * The `code` of the failure a dispatch rejects with when its command ran and the record refused
 * its entry's removal, so its caller tells it from a command that never started and from a refused
 * event without reading the message.
 */
export const RECORD_REFUSED = 'RECORD_REFUSED';

/**
 * Runs dispatch `id`'s `command` with `args` in `cwd` under exactly `env`, but `RIGGER_DISPATCH`
 * is set to `id` over any value `env` gives it (#1793), for at most `timeout` milliseconds, and it
 * settles on L0's result for it: the exit code `exit`, whether the timeout ended it, and the output as
 * bytes, `stdout` and `stderr`. `input`, where given, is written to its standard input. `card` is
 * the dispatch's card, where it has one. `directory` is the state directory of the repository the
 * dispatch serves, and `sink` is L5's, through which L1 records the dispatch and L0 what it kills,
 * under this dispatch and its card. `clock` reads milliseconds for the dispatch's duration, and is
 * the process's own unless a test gives one. `host` supplies L0's operating-system answers where a test gives one; `readTimeout` bounds its reads.
 *
 * `attemptId`, where the caller gives one, names the attempt at `card` the dispatch is of, and the
 * entry records it. Before anything starts, L1 ends every group the record names for an earlier
 * attempt at the card, one with another `attemptId` or none, as `endRecordedGroups` does, and leaves
 * those of this attempt, such as another judge's (`R-STATE-51`). Where it cannot show one ended,
 * the dispatch starts nothing: it rejects with `SIGN_STOPPED` where a sign stands, and otherwise
 * with `NOT_STARTED`. `stopping`, where the caller gives one, is an `AbortSignal`. Once it is
 * aborted, L1 ends the command's group, with what works in the dispatch's directories and what it
 * tracked, as `endRecordedGroups` ends one, and the dispatch settles once the command has exited.
 *
 * `workspace`, where the caller gives one, is the card's workspace the dispatch runs in, and `cwd`
 * is then its working directory there. `dispatch.start` names the workspace, the command's
 * environment is that less every variable that redirects git (`gitEnvironment`), and a `cwd`
 * whose real path lies outside the workspace starts nothing, as a command that never started
 * (the architect's ruling 1, A7 and A8, on #423). Every `dispatch.start` carries the timeout.
 *
 * The workspace's real path is the dispatch's directory. L1 hands it to L0, whose census kills
 * every process of Rigger's own user working there once the group is empty, and records it in the
 * entry, so a later start does the same (`ARCHITECTURE.md`, "Failure model"). `scratch`, which
 * `roleDispatch` hands for a role's dispatch and a step's lacks, is the dispatch's scratch
 * directory, and L1 does the same with its real path, recording it in the entry with its device
 * and inode as `scratch` (the architect's ruling 20 on #467). One that cannot be read starts
 * nothing, as a command that never started. A workspace that is
 * an entry's directory, or lies under one, or holds one, starts nothing, as a command that never
 * started, naming the directory. The same L0 host supplies the directory-census tool where a test gives one.
 *
 * For a role's dispatch, `roleDispatch` also hands `facts`, the facts L2 attached to identify the
 * work, and `digest`, a digest of the evidence L2 composed, and `dispatch.start` carries each it is
 * given as given (`ARCHITECTURE.md`, "Telemetry").
 * It may also hand `folder`, the adapter's `{ home, name }` for a CLI session folder under
 * `<home>/projects/`. L1 lists it before L0 starts the command and removes only paths absent from
 * that listing once L0 settles. `dispatch.end` names paths or a reason in `folderLeft` only where
 * a sweep left something or could not safely run.
 *
 * For a judge's dispatch, `roleDispatch` also hands `judge`, the judge's role, and `workspace` is
 * then the judge's directory. L1 lists it before L0 starts the command, and once L0 settles, with a
 * command result or without one, and before `dispatch.end`, removes the dispatch's leftovers there,
 * asking git in `cwd`, the judge's `main`, which are checkouts (`R-WORK-67`, `judgeSwept`).
 * `dispatch.end` names each path L1 left there in `judgeLeft`, with the card, the role and why, and
 * the result, or the failure, carries the same `judgeLeft` for the verb to print. Where Rigger exits
 * while the judge runs, or while L1 asks git about its leftovers, L1 removes nothing, names the
 * judge's directory as kept in the end it records, with each of `main` and `head` the judge changed,
 * and prints that to standard error, escaped, since no caller is left to (`keptOnExit`).
 *
 * The order is fixed (the architect's ruling 2, §4, on #332): L1 appends `dispatch.start`; shows
 * the record writable; has L0 spawn the command, and writes the entry; L0 runs the command, kills
 * what is left of its group, and settles; L1 retains any signs or removes the sign-free entry,
 * appends `dispatch.timeout` where the timeout ended the command, then `dispatch.end`, and settles. Every start L1 records gets
 * exactly one end, which carries the exit code and the duration where the command ran, and why it
 * did not start where it never did.
 *
 * On Rigger's own exit before L1 has recorded the end, whether the command is still running or has
 * exited while the call is in flight, the order is L0's exit cleanup's: L0 kills what is left of
 * the group and records each kill; L1 retains any signs or removes the sign-free entry and
 * appends `dispatch.end`, carrying the exit code L0 hands it, which is the command's own where it had exited. Where L0 could not read
 * the command's status, the end carries no exit code, and says as `unread` why. Where the record
 * refuses the removal, the end still goes, saying as `kept` which entry was kept and why, and so it
 * does where L0 left the group's directories unsearched, whose entry L1 keeps for the next start
 * (`R-STATE-28`). The sink's
 * refusal of that end has no caller left to reach, so L0 writes it to standard error, on a line
 * naming the event, the dispatch and its card. A process kept running past its ending has the call
 * settle as before, and records nothing more of the dispatch.
 *
 * A result names the role's `provider` where it was handed one. `usageLimit`, a role's provider
 * adapter's read of its CLI's standard output, is asked about a
 * command that exited non-zero within its time, and about no other. Where it answers that a usage
 * limit refused the dispatch, the result carries that answer beside the `provider`, as `usageLimit`
 * ("Failure model", "A provider's usage limit"). `refusals`, the adapter's read of the calls its CLI
 * refused, is asked about a command that exited 0 within its time, and the result carries its answer
 * as `refused` (`ARCHITECTURE.md`, "What a maker that delivered nothing left").
 *
 * A refused start starts nothing, and the call rejects with an `EVENT_REFUSED` failure naming it.
 * Before L0's synchronous spawn, L1 reads its record and failed-write memory. A standing sign
 * rejects with `SIGN_STOPPED`, naming each sign, without starting the command or classing an
 * environment failure. Each dispatch outcome carries the signs still standing when it settles.
 * L0 hands its containment signs to L1 before emitting events, so a refused event loses none.
 * An environment failure that keeps the command from starting rejects with `NOT_STARTED`, a
 * state directory whose record cannot be written included. Where the sink refuses the timeout or the end, every append is
 * still tried, and the call rejects with an `EVENT_REFUSED` failure naming the dispatch, its card
 * and each unrecorded event, carrying the result where the command ran. L0's own refusal takes
 * those events onto it; any other failure becomes the refusal's `cause`.
 *
 * While the command runs, the record in `directory` holds an entry naming its process group, the
 * dispatch and the card (`ARCHITECTURE.md`, "Failure model"). Once whole containment settles,
 * L1 retains each `unended` or `unread` sign in that entry, marked `settled`, until a read shows
 * it gone. A sign-free entry goes. Exit cleanup past its budget keeps the entry unmarked for
 * the next start's whole cleanup. Any other rejection leaves the entry it wrote, and so does
 * an ending that runs no code, for a later start to settle. Where the record
 * refuses the removal after a refused event, the refusal still reaches the caller, carrying the
 * record's failure as `recordFailure`. Where it refuses the removal after the command settled, the
 * call rejects with a `RECORD_REFUSED` failure carrying the result, and the record's failure as
 * `recordFailure`.
 */
export async function dispatch({ id, card, attemptId, stopping, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, judge, usageLimit, refusals, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {
  // L3 allocates the id (the architect's ruling 1, P4 on #332), and an entry without one could
  // not be told from another dispatch's. Null and the empty string are no id either.
  if (id === undefined || id === null || id === '') throw startFailure(Object.assign(new Error(`L1 was given no dispatch id, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');
  // An id or card the record would refuse on its next read would refuse every later dispatch and
  // start, so it is refused here, before anything is recorded or started.
  if (!holdsDispatch(id, card)) throw startFailure(Object.assign(new Error(`L1's record of process groups cannot hold dispatch id ${JSON.stringify(id)} with card ${JSON.stringify(card)}, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');
  const events = sink.emitter({ layer: 'L1', card, dispatch: id });
  const began = clock();
  const start = { command, timeout, ...(workspace === undefined ? {} : { workspace }), ...(facts === undefined ? {} : { facts }), ...(digest === undefined ? {} : { digest }) };
  try {
    events.emit('dispatch.start', start);
  } catch (cause) {
    throw refused(id, card, [{ event: 'dispatch.start', ...start, cause }]);
  }
  let recorded;
  let attemptedEntry;
  let folderListing;
  let judgeListing;
  let result;
  let failure;
  let containmentSigns;
  // Whether L1 has recorded the dispatch's end, or is about to in the step it is taking.
  let ended = false;
  // Once `stopping` is aborted, L1 ends the running group as it ends a recorded one, with what works
  // in the dispatch's directories and what it tracked, while L0 still awaits the command, which then
  // exits killed and settles as it would on its own. A group not yet recorded is ended once it is.
  // L1 ends it from what it holds in memory, so an unreadable record cannot keep it from the end.
  let stopped;
  const tracked = [];
  // What the stop's ending left: kills the sink refused, and the signs of what outlived it; and
  // whether L0 has settled the command, and with it contained the group itself.
  const stopEnding = { unrecorded: [], kept: undefined, settled: false };
  const givenUp = Promise.withResolvers();
  const groupRecorded = Promise.withResolvers();
  const endOwnGroup = () => {
    stopped ??= endedOrUnread({ entry: { ...attemptedEntry, tracked }, directory, sink, host, readTimeout, ending: stopEnding, givenUp, under: named(id, card) });
  };
  const askedToStop = () => groupRecorded.promise.then(endOwnGroup);
  try {
    // Before the first process of an attempt at a card starts, what an earlier attempt at it left
    // has ended, or L1 has recorded what it could not end (`R-STATE-51`).
    if (attemptId !== undefined) await earlierAttemptsEnded({ id, card, attemptId, directory, sink, host, readTimeout });
    // The record is shown writable before anything starts, by writing it back as it stands, so a
    // dispatch whose group could not be recorded runs no command.
    const entries = startingGroups(directory, { host, readTimeout });
    try {
      writeGroups(directory, entries);
    } catch (cause) {
      throw startFailure(Object.assign(new Error(`L1 cannot write its record of process groups in the state directory ${directory}, so dispatch ${id} did not start ${command}: ${cause.message}`, { cause }), { code: NOT_STARTED }), 'groups-unwritable');
    }
    // The dispatch's directory, its workspace's real path, as the record names it and L0's census
    // of it compares.
    const { escape, place, identity, startCause } = workspace === undefined ? {} : dispatchPlacement(cwd, workspace, directory);
    if (escape !== undefined) throw Object.assign(new Error(`dispatch ${id} did not start ${command}: ${escape}`), { code: NOT_STARTED, startCause });
    // A role's scratch directory, by its real path, device and inode, as the record names it and
    // L0's census of it compares (the architect's ruling 20 on #467).
    const { unread, held } = scratch === undefined ? {} : scratchHeld(scratch);
    if (unread !== undefined) throw startFailure(Object.assign(new Error(`dispatch ${id} did not start ${command}: ${unread}`), { code: NOT_STARTED }), 'directory-unusable');
    if (folder !== undefined) folderListing = listCliFolder(folder);
    if (judge !== undefined) judgeListing = listJudgeDirectory(workspace);
    // A dispatch stopped at any await before this starts no command, so nothing of it runs to end.
    if (stopping?.aborted) throw Object.assign(new Error(`dispatch ${id} did not start ${command}, because it was stopped before its command started`), { code: NOT_STARTED });
    stopping?.addEventListener('abort', askedToStop);
    // Where L1 cannot show its group ended within `STOP_BOUND` of the stop, it waits on the command no further.
    result = await Promise.race([givenUp.promise, runCommand({
      command,
      args,
      input,
      cwd,
      // In a card's workspace, an inherited redirecting variable would send the command's git to
      // another repository, which is #151's fault (the architect's ruling 1, A7, on #423).
      env: { ...(workspace === undefined ? env : gitEnvironment(env)), [DISPATCH_VARIABLE]: id },
      timeout,
      host,
      readTimeout,
      track: true,
      directory: place,
      scratch: held?.path,
      emitter: sink.emitter({ layer: 'L0', card, dispatch: id }),
      onGroup: (group, started) => {
        // The window this leaves open. L0 spawns, then hands the group over in the same step, and
        // this writes the entry before anything else runs. So between the spawn and the write
        // there is one synchronous step, and no await. An engine killed by SIGKILL inside it leaves
        // a group that no entry names, and no later start ends it. The dispatch's start event,
        // which L1 appended before the spawn, still shows that dispatch, as a start with no end
        // and no kill.
        // The window is left open, not closed by holding the spawn until the write (the owner,
        // round 4, and the architect's ruling 3, §6, on #332). Either of two findings reverses
        // that: a production incident, in which an unpaired start's processes outlive a restart;
        // or #335 (M2-S1) finding that an environment marker read through `ps` reaches a
        // dispatch's processes, so a restart could find them without the record. #335 read the
        // marker only from binaries that are not Apple's, and every survivor the Claude CLI left
        // was one of Apple's (`docs/spikes/what-leaves-the-process-group.md`).
        attemptedEntry = { group, started, dispatch: id, card, ...(attemptId === undefined ? {} : { attemptId }), ...(place === undefined ? {} : { workspace: place, ...identity }), ...(held === undefined ? {} : { scratch: held }) };
        addGroup(directory, attemptedEntry);
        recorded = group;
        groupRecorded.resolve();
      },
      // Each process L0's tracker adds is named in the entry, so a later start ends it after Rigger
      // was killed outright or its exit ran past its budget. A rewrite that fails leaves it
      // tracked in L0's memory alone ("Failure model").
      onTracked: (group, added) => {
        tracked.push(...added);
        addTracked(directory, group, added, { host, readTimeout });
      },
      onSigns: (group, signs) => {
        containmentSigns = signs;
        // A read answered since, alone, is no sign to record.
        if (recorded === undefined && attemptedEntry !== undefined && signs.answered === undefined) {
          try { writeGroups(directory, [...readGroups(directory), { ...attemptedEntry, ...signs, settled: true }], { host, readTimeout }); }
          catch { /* The writer retains the omitted processes in its failed-write memory. */ }
        }
      },
      // On Rigger's own exit, L0 kills and records the group, and then hands it here with how the
      // command ended, its exit code or why its status could not be read, to retain its signs or remove its sign-free entry and
      // record the dispatch's end, which says why the entry was kept where the record refused its
      // removal. No caller is left to hear of a
      // refused end, so L0 writes this refusal to standard error. L0 can hand over a dispatch
      // whose end L1 has already recorded, which is left as it is.
      onExit: (group, { unswept, ...ending }) => {
        if (ended) return;
        ended = true;
        const fields = { ...ending, ms: Math.round(clock() - began) };
        if (folder !== undefined) fields.folderLeft = [unsweptFolder(folder, folderListing, 'Rigger exited before the CLI folder sweep')];
        // Rigger is exiting and cannot wait on git, so L1 removes nothing, and no caller is left to
        // print what stays, so L1 prints it to standard error.
        if (judge !== undefined) fields.judgeLeft = keptOnExit(workspace, card, judge, judgeListing, 'Rigger exited while the judge ran');
        try {
          // A group L0 killed bare has directories nothing swept, so the next start's kill needs its entry.
          if (unswept === undefined) settleGroup(directory, group, exitSigns(containmentSigns));
          else fields.kept = keptEntry(directory, group, { message: unswept });
        } catch (cause) {
          fields.kept = keptEntry(directory, group, cause);
        }
        try {
          events.emit('dispatch.end', fields);
        } catch (cause) {
          throw refused(id, card, [{ event: 'dispatch.end', ...fields, cause }]);
        }
      },
    })]);
  } catch (thrown) {
    failure = thrown;
    if (failure.startCause?.command !== undefined) {
      const { command: named, ...cause } = failure.startCause;
      failure.startCause = { ...cause, provider: provider ?? named };
    }
    result = thrown.result;
  }
  // Set on L0's own result, so a refused record's failure carries it as the result does.
  if (result !== undefined) Object.assign(result, readOutput(result, provider, usageLimit, refusals));
  stopping?.removeEventListener('abort', askedToStop);
  stopEnding.settled = true;
  await stopped;
  // The exit cleanup has ended the dispatch, and a process kept running past its ending records
  // nothing more of it.
  if (ended) {
    if (failure !== undefined) throw failure;
    return result;
  }
  ended = true;
  // Whole containment keeps only the dispatch's remaining signs. A failure before containment
  // settles keeps the running entry for the next start. A refused rewrite accompanies the
  // original event refusal, or carries the result where the command ran.
  if (recorded !== undefined && (failure === undefined || failure.code === EVENT_REFUSED)) {
    try {
      settleGroup(directory, recorded, joinedSigns(containmentSigns, stopEnding.kept));
    } catch (recordFailure) {
      const kept = keptEntry(directory, recorded, recordFailure);
      if (failure === undefined) {
        failure = Object.assign(new Error(`${named(id, card)} ran ${command}, which exited ${result.exit}, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });
      } else {
        failure.message += `\nand ${kept}`;
        failure.recordFailure = recordFailure;
      }
    }
  }
  // Every append is tried whatever became of those before it, so a refused timeout event still
  // leaves the dispatch its end.
  const unrecorded = [];
  const record = (event, fields) => {
    try {
      events.emit(event, fields);
    } catch (cause) {
      unrecorded.push({ event, ...fields, cause });
    }
  };
  if (result?.timedOut) record('dispatch.timeout', { timeout });
  // One end for every start L1 recorded, carrying the exit code where the command ran, or why it
  // did not start (the architect's ruling 2, §4, on #332).
  const ms = Math.round(clock() - began);
  const folderLeft = folder === undefined ? [] : folderListing === undefined
    ? [unsweptFolder(folder, folderListing, `L1 did not list or sweep its CLI folder: ${failure.message}`)]
    : result === undefined
    ? [unsweptFolder(folder, folderListing, `the command did not start or settle, so its CLI folder was not swept: ${failure.message}`)]
    : sweepCliFolder(folderListing);
  const folderFields = folderLeft.length === 0 ? {} : { folderLeft };
  const ending = result === undefined ? { reason: failure.message, ms, ...folderFields } : { exit: result.exit, ms, ...folderFields };
  // A judge's leftovers go once the dispatch has settled, with a result or without one, since L0
  // contains a group it started before it rejects, and the end names what stays (`R-WORK-67`).
  // Should Rigger exit while git is asked, its exit records the end, keeping the directory.
  const exiting = () => {
    record('dispatch.end', { ...ending, judgeLeft: keptOnExit(workspace, card, judge, judgeListing, 'Rigger exited while L1 asked git about its leftovers') });
  };
  if (judgeListing !== undefined) sorting.add(exiting);
  const judgeLeft = judgeListing === undefined ? [] : await judgeSwept(judgeListing, { card, role: judge }, cwd, sink.emitter({ layer: 'L0', card, dispatch: id }));
  sorting.delete(exiting);
  const judgeFields = judgeLeft.length === 0 ? {} : { judgeLeft };
  record('dispatch.end', { ...ending, ...judgeFields });
  if (unrecorded.length > 0) failure = alongside(failure, refused(id, card, unrecorded, result));
  if (stopEnding.unrecorded.length > 0) failure = alongside(failure, Object.assign(new Error(`the sink refused ${stopEnding.unrecorded.length} kill(s) of ${named(id, card)}'s group as its stop ended it, so they went unrecorded:\n${stopEnding.unrecorded.join('\n')}`), { code: EVENT_REFUSED, unrecorded: [], result }));
  if (judgeLeft.length > 0) {
    if (failure !== undefined) failure.judgeLeft = judgeLeft;
    else result = { ...result, judgeLeft };
  }
  const signs = failure?.signs ?? signsStanding(directory, { host, readTimeout });
  if (signs.length > 0) {
    if (failure !== undefined) failure.signs = signs;
    else result = { ...result, signs };
  }
  if (failure !== undefined) throw failure;
  return result;
}

/**
 * The fields `result` gains, as `dispatch` says: the role's `provider` where it was handed one,
 * `usageLimit` where the adapter's read answers that a usage limit of `provider` refused the
 * dispatch, and `refused` what its read of refused calls answers, or `{ unread: true }` where it
 * answers nothing. A read that throws answers nothing, so it fails no dispatch.
 */
function readOutput({ exit, timedOut, stdout }, provider, usageLimit, refusals) {
  const named = provider === undefined ? {} : { provider };
  const read = exit === 0 ? refusals : usageLimit;
  if (read === undefined || timedOut) return named;
  let answer;
  try {
    answer = read(stdout);
  } catch {
    answer = undefined;
  }
  if (exit === 0) return { ...named, refused: answer ?? { unread: true } };
  return answer === undefined ? named : { ...named, usageLimit: { provider, ...answer } };
}

/**
 * The ending each judge's dispatch records should Rigger exit while L1 asks git about its leftovers,
 * by dispatch, until that dispatch records its own end. L0's exit cleanup takes each last, so Rigger
 * names the judge's directory as kept before it exits (`R-WORK-67`).
 */
const sorting = new Set();
atExit(() => {
  for (const exiting of [...sorting]) {
    sorting.delete(exiting);
    exiting();
  }
});

/** The judge's directory `path` of card `card`'s judge `role`, named as kept, with `why` Rigger kept it all. */
export const retained = (path, card, role, why) => ({ path, card, role, reason: `${why}, so L1 removed nothing from the judge's directory and keeps it as it is` });

/** One line for each path L1 left in a judge's directory, with its card, role and why, each text from outside escaped (`R-WORK-67`). */
export const leftLines = (left) => left.map(({ path, card, role, reason }) => `rigger: card #${card}'s judge \`${role}\` left ${printable(path)} in its directory: ${printable(reason)}\n`).join('');

// Imported below `dispatch`, whose statement position test/network-boundary.test.mjs pins.
import { changedTreesKept } from './workspace.mjs';
import { realHost } from '../substrate/host.mjs';

/**
 * What card `card`'s judge `role` left in its directory `workspace`, named on Rigger's exit, with
 * `why` it exited then: the directory, kept as it is, since the exit cannot wait on git, and each of
 * `main` and `head` the judge changed since `listing`, that dispatch's own listing, read them, with
 * its device and inode (`changedTreesKept`). The next make refuses such a tree from the event
 * record of the directory's make, not from these entries (`R-WORK-20`, `judgeChecked`). The same
 * entries go to standard error (`printLeft`) and back to the caller for the event record.
 */
export function keptOnExit(workspace, card, role, listing, why) {
  const left = [retained(workspace, card, role, why), ...changedTreesKept(listing, { card, role })];
  printLeft(left);
  return left;
}

/**
 * Writes to standard error `leftLines` for the paths L1 left in a judge's directory, for an ending
 * no caller is left to print (`R-WORK-67`). A write that fails is let go, since the event record
 * still holds each one.
 */
function printLeft(left) {
  try {
    writeSync(2, leftLines(left));
  } catch {
    // Standard error is gone, and the dispatch's end names each path.
  }
}

/** The safe folder path, where one can be named, and why L1 left it without a sweep. */
function unsweptFolder(folder, listing, reason) {
  const { home, name } = folder;
  const path = listing?.path ?? (typeof home === 'string' && isAbsolute(home) && typeof name === 'string' && name !== '' && name !== '.' && name !== '..' && !name.includes(sep)
    ? join(home, 'projects', name) : undefined);
  return { ...(path === undefined ? {} : { path }), reason };
}

/**
 * Why `cwd` is no directory in `workspace`, or nothing where it is one: its real path is the
 * workspace's, or lies under it. Paths are compared by real path, so a symbolic link out of the
 * workspace is caught, and so is macOS's `/tmp` read as `/private/tmp`.
 *
 * The check and the spawn read the directory at two moments, so a link made between them is not
 * caught, as `unusable` in L0's process adapter says of its own check.
 */
function escapes(cwd, workspace) {
  let real;
  let root;
  try {
    real = realpathSync(cwd);
    root = realpathSync(workspace);
  } catch (cause) {
    return { escape: `its working directory ${cwd} in the workspace ${workspace} cannot be read: ${cause.message}`, startCause: { kind: 'directory-unusable' } };
  }
  if (within(real, root)) return undefined;
  return { escape: `its working directory ${cwd} is ${real}, which lies outside the workspace ${workspace}`, startCause: { kind: 'working-directory-outside' } };
}

/**
 * The real path of `workspace` as `place`, the directory of a dispatch working in `cwd` there, with
 * its device and inode as `identity`, which a later start checks before it sweeps it; or
 * as `escape` why it cannot be one now: `cwd` is no directory in it (`escapes`), the workspace
 * cannot be resolved, or an entry in the record in `directory` names a directory that is it, or
 * that it lies under, or that lies under it. L0's census of either would end the other's processes
 * (`ARCHITECTURE.md`, "Failure model"). Paths are compared by real path, as `escapes` compares them.
 */
function dispatchPlacement(cwd, workspace, directory) {
  const escape = escapes(cwd, workspace);
  if (escape !== undefined) return escape;
  let place;
  let identity;
  try {
    place = realpathSync.native(workspace);
    identity = identityOf(place);
  } catch (cause) {
    return { escape: `its workspace ${workspace} cannot be read: ${cause.message}`, startCause: { kind: 'directory-unusable' } };
  }
  const entries = startingGroups(directory);
  const holder = entries.find((entry) => entry.workspace !== undefined && (within(place, entry.workspace) || within(entry.workspace, place)));
  if (holder === undefined) return { place, identity };
  return { escape: `its directory ${place} is held by ${named(holder.dispatch, holder.card)}, whose entry in the record names ${holder.workspace}`, startCause: { kind: 'directory-occupied' } };
}

/** Reads the groups before a dispatch starts, including a reread after the writability check. */
function startingGroups(directory, options = {}) {
  try {
    const entries = readGroups(directory);
    const signs = [...entrySigns(entries), ...failedWriteSigns(directory, options)];
    if (signs.length > 0) throw signFailure(signs);
    return entries;
  } catch (cause) {
    if (cause.signs !== undefined) throw cause;
    throw signFailure([{ kind: 'record', path: recordPath(directory), reason: cause.message }]);
  }
}

/**
 * The scratch directory `scratch` as `held`, its real path as `path` with its device and inode,
 * which a later start checks before it sweeps it, or as `unread` why it cannot be read.
 */
function scratchHeld(scratch) {
  try {
    const path = realpathSync.native(scratch);
    return { held: { path, ...identityOf(path) } };
  } catch (cause) {
    return { unread: `its scratch directory ${scratch} cannot be read: ${cause.message}` };
  }
}

/** Whether the path `inner` is `outer` or lies under it, each a real path. */
export const within = (inner, outer) => inner === outer || inner.startsWith(`${outer}${sep}`);

/**
 * `refusal`, L1's failure for its unrecorded events, carried alongside the `failure` the dispatch
 * already had, where it had one. L0's own refusal takes L1's unrecorded events onto it, so the
 * caller reads every unrecorded event in one place. Any other failure becomes the refusal's cause,
 * and its message leads the refusal's.
 */
function alongside(failure, refusal) {
  if (failure === undefined) return refusal;
  if (failure.code === EVENT_REFUSED) {
    failure.message += `\n${refusal.message}`;
    failure.unrecorded.push(...refusal.unrecorded);
    return failure;
  }
  refusal.message = `${failure.message}\nand ${refusal.message}`;
  refusal.cause = failure;
  return refusal;
}

/** What L1 says of the record in `directory` keeping `group`'s entry, its removal refused by `failure`. */
const keptEntry = (directory, group, failure) => `the record of process groups in ${directory} kept the entry for group ${group}: ${failure.message}`;

/** Dispatch `id` as a failure names it, with its card where it has one. */
const named = (id, card) => `dispatch ${id}${card === undefined ? '' : `, card #${card}`}`;

/**
 * The failure for dispatch `id`, of `card` where it has one, whose `unrecorded` L1 events the sink
 * refused, each on a line of its own naming the dispatch and card, its fields and why, carrying the
 * dispatch's `result` where its command ran. Its `code` tells the caller it from a command that
 * never started without reading the message.
 */
function refused(id, card, unrecorded, result) {
  const under = named(id, card);
  const lines = unrecorded.map(({ event, cause, ...fields }) => `${event} of ${under} ${JSON.stringify(fields)}: ${cause.message}`);
  return Object.assign(new Error(`the sink refused ${unrecorded.length} L1 event(s) of ${under}, so they went unrecorded:\n${lines.join('\n')}`), { code: EVENT_REFUSED, unrecorded, result });
}

/**
 * How long after a dispatch's stop L1 tries again to end its group where L0 cannot confirm it the
 * one recorded, in milliseconds, and how long it waits between tries. A judgment: half the 60
 * seconds `R-STATE-50` gives a cancelled claim's groups, leaving the rest to L0's containment of the
 * killed command, which `KILL_BOUND` bounds, and a try each second.
 */
export const STOP_BOUND = 30_000;
const STOP_RETRY = 1_000;

/**
 * Ends a stopped dispatch's running group from `entry`, what L1 holds of it in memory, trying again
 * while L0 cannot confirm it the one recorded, until `STOP_BOUND` has passed. It keeps in `ending`
 * the kills the sink refused and the entry's signs of what outlived the kill. Where the bound passes
 * first, it records the group in `directory`'s record as unread (`R-STATE-19`), leaving the entry
 * unsettled, so the next start still ends its group, its tracked processes and its directories as
 * a dead engine's (`R-STATE-10`), and it rejects
 * `givenUp`, so the dispatch waits on the command no further. It stops trying once L0 has settled
 * the command, whose containment then ends the group. It never rejects.
 */
async function endedOrUnread({ entry, directory, sink, host, readTimeout, ending, givenUp, under }) {
  const { now, pause } = (host ?? realHost).clock;
  const deadline = now() + STOP_BOUND;
  for (;;) {
    let unconfirmed;
    try {
      const ended = await endEntries([entry], { sink, host, readTimeout });
      ending.unrecorded.push(...ended.unrecorded);
      [ending.kept] = ended.kept;
      unconfirmed = ended.unconfirmed;
    } catch (cause) {
      unconfirmed = [cause.message];
    }
    if (unconfirmed.length === 0 || ending.settled) return;
    if (now() >= deadline) {
      const reason = `L1 could not show it ended within ${STOP_BOUND} ms of the dispatch's stop: ${unconfirmed.join('; ')}`;
      let unkept = '';
      try { markUnread(directory, entry.group, { kind: 'group', group: entry.group, reason }); }
      catch (cause) { unkept = `, and the record of process groups in ${directory} did not take it as unread: ${cause.message}`; }
      givenUp.reject(new Error(`${under} was stopped, and its group ${entry.group} was not shown ended: ${reason}${unkept}`));
      return;
    }
    await pause(STOP_RETRY);
  }
}

/** Adds `sign` to the unread signs of the entry for `group` in `directory`'s record, leaving the entry as unsettled as it was. */
const markUnread = (directory, group, sign) => writeGroups(directory, readGroups(directory).map((entry) => (entry.group === group ? { ...entry, unread: [...(entry.unread ?? []), sign] } : entry)));

/** The signs of L0's `one` and `other`'s sweep beside it, either of which may be absent, as `settleGroup` keeps them. */
const joinedSigns = (one, other) => ({ unended: [...(one?.unended ?? []), ...(other?.unended ?? [])], unread: [...(one?.unread ?? []), ...(other?.unread ?? [])], answered: one?.answered });

/** L0's `signs`, which may be absent, as Rigger's exit keeps them: an exit settles no failed read, so one answered stands. */
const exitSigns = (signs) => ({ unended: signs?.unended, unread: [...(signs?.unread ?? []), ...(signs?.answered ?? [])] });

/**
 * The stop of dispatch `id`'s role preparation, which L0's `runUntilStopped` hands each command the
 * preparation starts: `signal`, the dispatch's `stopping`, and `recorded`, which starts one command
 * through `start`, handing it the hooks that record its group. While the command runs, its group
 * has an entry in L1's record of process groups in `directory` under the dispatch, its card and its
 * `attemptId`, as a dispatch's own group does, so the card's group ending (`endRecordedGroups`) and
 * a later start end it too. Once `stopping` aborts, L1 ends the group as it ends a stopped
 * dispatch's (`endedOrUnread`): census first, each kill recorded through `sink` under the dispatch
 * and card, the whole group killed where its members cannot be read, and the group recorded as
 * unread where it is not shown ended within `STOP_BOUND`, after which L1 waits on the command no
 * further. Once the command has settled and the stop's ending with it, the entry goes, keeping any
 * signs; a failure other than a refused event leaves it for a later start. Kills the sink refused
 * reject as `EVENT_REFUSED`, alongside any failure the command had.
 */
export function preparationStop({ id, card, attemptId, stopping, directory, sink, host, readTimeout }) {
  const under = named(id, card);
  const recorded = async (start) => {
    let entry;
    let group;
    let signs;
    let stopped;
    const ending = { unrecorded: [], kept: undefined, settled: false };
    const givenUp = Promise.withResolvers();
    const groupRecorded = Promise.withResolvers();
    const askedToStop = () => groupRecorded.promise.then(() => {
      stopped ??= endedOrUnread({ entry, directory, sink, host, readTimeout, ending, givenUp, under });
    });
    stopping.addEventListener('abort', askedToStop, { once: true });
    let result;
    let failure;
    try {
      result = await Promise.race([givenUp.promise, start({
        onGroup: (leader, started) => {
          entry = { group: leader, started, dispatch: id, card, ...(attemptId === undefined ? {} : { attemptId }) };
          addGroup(directory, entry);
          group = leader;
          groupRecorded.resolve();
        },
        onSigns: (_group, held) => { signs = held; },
      })]);
    } catch (thrown) {
      failure = thrown;
      result = thrown.result;
    }
    stopping.removeEventListener('abort', askedToStop);
    ending.settled = true;
    await stopped;
    if (group !== undefined && (failure === undefined || failure.code === EVENT_REFUSED)) {
      try {
        settleGroup(directory, group, joinedSigns(signs, ending.kept));
      } catch (recordFailure) {
        const kept = keptEntry(directory, group, recordFailure);
        if (failure === undefined) failure = Object.assign(new Error(`${under}'s preparation ran a command, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });
        else {
          failure.message += `\nand ${kept}`;
          failure.recordFailure = recordFailure;
        }
      }
    }
    if (ending.unrecorded.length > 0) failure = alongside(failure, Object.assign(new Error(`the sink refused ${ending.unrecorded.length} kill(s) of ${under}'s preparation group as its stop ended it, so they went unrecorded:\n${ending.unrecorded.join('\n')}`), { code: EVENT_REFUSED, unrecorded: [], result }));
    if (failure !== undefined) throw failure;
    return result;
  };
  return { signal: stopping, recorded };
}

/**
 * Ends what a dead engine left: each process group the record in `directory` names, where L0
 * confirms the group is the one recorded, recording each kill through `sink` under the entry's
 * dispatch and card (`ARCHITECTURE.md`, "Failure model"), and where the entry names the dispatch's
 * directory, every process working there. `host` supplies L0's operating-system answers and `readTimeout` bounds its reads
 * where the caller gives them.
 *
 * L1 reads the record and any unfinished write before acting on either. An unreadable file
 * fails whole, naming its path, before anything is killed or rewritten. A readable unfinished
 * write contributes each extra process or group to the entries the start reaps.
 * Every entry is tried whatever became of those before it. An entry marked `settled` owes only
 * its signs; every other entry owes its whole cleanup. Afterwards the record keeps entries
 * whose group L0 could not confirm, because a later start may, and every sign not shown gone.
 * The call rejects naming each unconfirmed entry, each sign and each kill the sink refused,
 * with its dispatch id and card. A refused kill event alone keeps no entry whose cleanup
 * settled without a sign. Where the record refuses its rewrite, that failure accompanies any
 * existing rejection as `recordFailure`, preserving the unconfirmed groups and refused kills.
 *
 * The successful rewrite replaces the unfinished write, retaining every sign its reap left.
 * A standing sign refuses all work at this start. ARCHITECTURE.md, "Signs of an earlier
 * dispatch's process", gives the start's ordering and removal conditions.
 */
export async function killRecordedGroups({ directory, sink, host, readTimeout }) {
  let entries;
  let partial;
  let path = recordPath(directory);
  try {
    entries = readGroups(directory);
    path = partialPath(directory);
    if (existsSync(path)) partial = readPartial(directory);
  } catch (cause) { throw signFailure([{ kind: 'record', path, reason: cause.message }]); }
  if (partial !== undefined) {
    for (const added of partial) {
      const at = entries.findIndex((entry) => entry.group === added.group);
      if (at < 0) entries.push(added);
      else {
        const entry = entries[at];
        entries[at] = { ...entry, ...added };
        for (const field of ['tracked', 'unended', 'unread']) if (entry[field] !== undefined || added[field] !== undefined) entries[at][field] = [...new Map([...(entry[field] ?? []), ...(added[field] ?? [])].map((each) => [JSON.stringify(each), each])).values()];
      }
    }
  }
  try { await killEntries({ directory, sink, host, readTimeout, entries, partial }); }
  catch (failure) {
    if (partial !== undefined && failure.signs !== undefined) {
      failure.signs.push({ kind: 'write', path: recordPath(directory), reason: 'an unfinished write named processes not shown gone' });
      failure.message = signFailure(failure.signs).message;
    }
    throw failure;
  }
}

/**
 * Ends what each of the record's `entries` names, as `killRecordedGroups` says, and answers the
 * entries to keep, each entry L0 could not confirm as the one recorded, and each kill the sink refused.
 */
async function endEntries(entries, { sink, host, readTimeout }) {
  const kept = [];
  const unconfirmed = [];
  const unrecorded = [];
  for (const entry of entries) {
    const { group, started, dispatch, card, workspace, device, inode, scratch, tracked } = entry;
    const under = named(dispatch, card);
    let observed = {};
    try {
      await killRecordedGroup({ group, started, tracked, settled: entry.settled, unended: entry.unended, unread: entry.unread, onSigns: (_group, signs) => { observed = signs; }, directory: workspace, identity: { device, inode }, scratch, host, readTimeout, emitter: sink.emitter({ layer: 'L0', card, dispatch }) });
    } catch (failure) {
      if (failure.code !== EVENT_REFUSED) {
        kept.push(entry);
        unconfirmed.push(`the entry for group ${group}, ${under}: ${failure.message}`);
        continue;
      }
      for (const { event, cause, ...fields } of failure.unrecorded) unrecorded.push(`${under}: ${event} ${JSON.stringify(fields)}: ${cause.message}`);
    }
    const candidates = [...(entry.unended ?? []), ...(observed.unended ?? [])];
    const unended = candidates.length === 0 ? [] : processSigns([...new Map(candidates.map((each) => [each.pid, each])).values()], { host, readTimeout }).unended;
    const unread = observed.unread ?? [];
    if (unended.length + unread.length > 0) kept.push({ ...entry, settled: true, unended, unread });
  }
  return { kept, unconfirmed, unrecorded };
}

/** Acts on each of the record's `entries`, as `killRecordedGroups` says. */
async function killEntries({ directory, sink, host, readTimeout, entries, partial }) {
  if (entries.length === 0 && partial === undefined) return;
  const { kept, unconfirmed, unrecorded } = await endEntries(entries, { sink, host, readTimeout });
  const failures = [];
  if (unconfirmed.length > 0) failures.push(`L1 could not confirm ${unconfirmed.length} recorded group(s) as the one recorded, so it killed nothing in them and kept their entries:`, ...unconfirmed);
  if (unrecorded.length > 0) failures.push(`the sink refused ${unrecorded.length} kill(s) of recorded groups, so they went unrecorded:`, ...unrecorded);
  // A rewrite the record refuses rides on the failure rather than replacing it, so the caller
  // still learns which kills went unrecorded and which groups went unconfirmed.
  let recordFailure;
  try {
    writeGroups(directory, kept);
  } catch (cause) {
    if (failures.length === 0) throw cause;
    recordFailure = cause;
    failures.push(`and the record of process groups in ${directory} was not rewritten, so it still holds every entry it held: ${cause.message}`);
  }
  const signs = entrySigns(kept);
  if (signs.length > 0) failures.push(signFailure(signs).message);
  if (failures.length > 0) throw Object.assign(new Error(failures.join('\n')), { recordFailure, ...(signs.length > 0 ? { signs } : {}) });
}

/**
 * Ends every group the record in `directory` names for which `ends(entry)` holds, with what works in
 * its directories and what descended from it, as `killRecordedGroups` ends a dead engine's, while
 * dispatches still run beside them. It settles once each has ended, or the record keeps what L1
 * could not show ended as a sign (`R-STATE-19`). The record keeps every other entry as it is then,
 * so a dispatch beside these, such as another judge of the same attempt, runs on untouched. Where
 * L1 could not confirm an entry as the one recorded, kept it with a sign, or the sink refused a
 * kill, it rejects naming each, carrying the signs as `signs`.
 */
export async function endRecordedGroups({ directory, sink, host, readTimeout, ends }) {
  let chosen;
  try { chosen = readGroups(directory).filter(ends); }
  catch (cause) { throw signFailure([{ kind: 'record', path: recordPath(directory), reason: cause.message }]); }
  if (chosen.length === 0) return;
  const { kept, unconfirmed, unrecorded } = await endEntries(chosen, { sink, host, readTimeout });
  const ended = new Set(chosen.map(({ group }) => group));
  writeGroups(directory, [...readGroups(directory).filter(({ group }) => !ended.has(group)), ...kept]);
  const failures = [];
  if (unconfirmed.length > 0) failures.push(`L1 could not confirm ${unconfirmed.length} recorded group(s) as the one recorded, so it killed nothing in them and kept their entries:`, ...unconfirmed);
  if (unrecorded.length > 0) failures.push(`the sink refused ${unrecorded.length} kill(s) of recorded groups, so they went unrecorded:`, ...unrecorded);
  const signs = entrySigns(kept);
  if (signs.length > 0) failures.push(signFailure(signs).message);
  if (failures.length > 0) throw Object.assign(new Error(failures.join('\n')), signs.length > 0 ? { signs } : {});
}

/**
 * Has what an earlier attempt at `card` than `attemptId` left ended, as `dispatch` says, or rejects
 * naming `what`, which starts nothing until it has: dispatch `id`, or what L3 prepares for one.
 */
export async function earlierAttemptsEnded({ id, what = `dispatch ${id}`, card, attemptId, directory, sink, host, readTimeout }) {
  try {
    await endRecordedGroups({ directory, sink, host, readTimeout, ends: (entry) => entry.card === card && entry.attemptId !== attemptId });
  } catch (failure) {
    if (failure.signs !== undefined) throw signFailure(failure.signs);
    throw startFailure(Object.assign(new Error(`${what} started nothing, because what an earlier attempt at card #${card} left was not shown ended: ${failure.message}`, { cause: failure }), { code: NOT_STARTED }), 'earlier-attempt');
  }
}

/** L1's synchronous read at a claim or after a dispatch, including an unreadable record itself. */
export function signsStanding(directory, options = {}) {
  try {
    return [...entrySigns(readGroups(directory).map((entry) => ({ ...entry, unended: entry.unended?.length > 0 ? processSigns(entry.unended, options).unended : [] }))), ...failedWriteSigns(directory, options)];
  } catch (cause) {
    return [{ kind: 'record', path: recordPath(directory), reason: cause.message }];
  }
}

/** The variable `dispatch` sets in the environment of every dispatch's command, holding the dispatch's id. */
export const DISPATCH_VARIABLE = 'RIGGER_DISPATCH';

/** The form L3 gives every dispatch's id: the literal `d-` and a UUID, its hex digits in either case. */
const DISPATCH_ID = /^d-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/**
 * Whether the environment `env` holds a dispatch's mark: `RIGGER_DISPATCH` holding a value of the
 * dispatch-id form, whichever dispatch it names. Read from the environment alone, it cannot tell
 * an id Rigger gave from a made-up one, and counts both (#1793).
 */
export const holdsMark = (env) => typeof env[DISPATCH_VARIABLE] === 'string' && DISPATCH_ID.test(env[DISPATCH_VARIABLE]);

// Imported below the sites test/network-boundary.test.mjs pins by line.
import { processTable } from '../substrate/process.mjs';
import { workspaces } from '../substrate/worktrees.mjs';

/**
 * Whether the process `pid`, whose environment is `env`, descends from a dispatch, from the two
 * tests `ARCHITECTURE.md` places ("Whether the CLI's own process descends from a dispatch").
 *
 * A mark answers `descends` by `mark`, with nothing else read. Otherwise L1 asks git, through L0,
 * for every working tree of the repository at `repository`, with its call recorded through `sink`,
 * and makes one whole-table read through L0's process adapter, under `host` and `readTimeout`. It
 * walks from `pid` to each parent the table lists, until a process the table does not list, one
 * that has exited, or process 1. Where the record of process groups in the state directory `state`
 * of any working tree places a process of that walk, in an entry marked `settled` or not, it
 * answers `descends` by `record`, naming the working tree and the dispatch's `id`. An entry places a
 * process in its group, or names it as its group's leader, a tracked process or an unended one, by
 * pid and start time. Where git's list, the table or a record that exists cannot be read, and no
 * record read places the process, it answers `unread`, naming that input and why, and never that
 * the process does not descend. Otherwise it answers `unplaced`.
 */
export async function descent({ env, pid, repository, state, sink, host, readTimeout }) {
  if (holdsMark(env)) return { outcome: 'descends', by: 'mark' };
  let trees;
  try {
    trees = await workspaces({ repository, emitter: sink.emitter({ layer: 'L0' }) }).registered();
  } catch (cause) {
    return { outcome: 'unread', input: 'worktree list', repository, reason: cause.message };
  }
  let table;
  try {
    table = processTable({ host, readTimeout });
  } catch (cause) {
    return { outcome: 'unread', input: 'process table', reason: cause.message };
  }
  const walk = liveAncestry(table, pid);
  let unread;
  for (const worktree of trees) {
    let entries;
    try {
      entries = readGroups(join(worktree, state));
    } catch (cause) {
      unread ??= { outcome: 'unread', input: 'record', worktree, reason: cause.message };
      continue;
    }
    const entry = entries.find((each) => walk.some((member) => places(each, member, table)));
    if (entry !== undefined) return { outcome: 'descends', by: 'record', worktree, id: entry.dispatch };
  }
  return unread ?? { outcome: 'unplaced' };
}

/** The process `pid` and each live ancestor `table` lists, nearest first. */
function liveAncestry(table, pid) {
  const walk = [];
  for (let at = pid; at > 1 && table.has(at) && !table.get(at).exited && walk.length < table.size; at = table.get(at).parent) {
    walk.push({ pid: at, ...table.get(at) });
  }
  return walk;
}

/**
 * Whether the record's `entry` places `member`: in the entry's group, while the table lists no
 * other process at the group leader's pid, or as a process the entry names, by pid and start time.
 */
function places(entry, member, table) {
  const leader = table.get(entry.group);
  if (member.group === entry.group && (leader === undefined || leader.started === entry.started)) return true;
  return [...(entry.tracked ?? []), ...(entry.unended ?? [])].some(({ pid, started }) => pid === member.pid && (started === undefined || started === member.started));
}
