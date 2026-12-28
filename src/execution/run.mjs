// ABOUTME: L1 records each dispatch around L0's process adapter, sweeps its provider folder after
// L0 settles, and kills groups a dead engine left in its record.

import { existsSync, realpathSync, writeSync } from 'node:fs';
import { isAbsolute, join, sep } from 'node:path';

import { addGroup, addTracked, holds, holdsDispatch, keepEntry, markVacated, partOf, recordPath, sameEntry, signsOf, viewed, partialPath, readGroups, writeGroups } from './groups.mjs';
import { failedWriteSigns, readPartial, entrySigns, signFailure, settleGroup } from './groups.mjs';
import { judgeSwept, listCliFolder, listJudgeDirectory, sweepCliFolder } from './workspace.mjs';
import { gitEnvironment } from '../substrate/git-environment.mjs';
import { EVENT_REFUSED, NOT_STARTED, identityOf, killRecordedGroup, runCommand } from '../substrate/process.mjs';
import { NOT_BEGUN, processSigns, reaches, shownSigns, unshown } from '../substrate/process.mjs';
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
 * `standsAfter` is how long a failed read of the dispatch is pending before it stands as a sign, in
 * milliseconds, `STANDS_AFTER` unless a test gives one. The dispatch settles once none is (`holding`).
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
 * `usageLimit`, a role's provider adapter's read of its CLI's standard output, is asked about a
 * command that exited non-zero within its time, and about no other. Where it answers that a usage
 * limit refused the dispatch, the result carries that answer beside the `provider`, as `usageLimit`
 * ("Failure model", "A provider's usage limit").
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
export async function dispatch(options) {
  const held = holding(options);
  try {
    return await dispatchHolding(held, options);
  } finally {
    held.finish();
  }
}

/** `dispatch`, given `held`, what L1 holds of it until it settles. */
async function dispatchHolding(held, { id, card, attemptId, stopping, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, judge, usageLimit, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {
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
  let recorded = false;
  let folderListing;
  let judgeListing;
  let result;
  let failure;
  // Whether L1 has recorded the dispatch's end, or is about to in the step it is taking.
  let ended = false;
  // Rigger's exit keeps the entry of what `held` holds, or removes it, and records the dispatch's
  // end, wherever the dispatch is: `ending` says how the command ended, and `unswept` why L0 left
  // its directories unsearched. No caller is left to hear of a refused end, so it throws that.
  const exitsWith = (ending, whole, unswept) => {
    if (ended) return;
    ended = true;
    const fields = { ...ending, ms: Math.round(clock() - began) };
    if (folder !== undefined) fields.folderLeft = [unsweptFolder(folder, folderListing, 'Rigger exited before the CLI folder sweep')];
    // Rigger is exiting and cannot wait on git, so L1 removes nothing, and no caller is left to
    // print what stays, so L1 prints it to standard error.
    if (judge !== undefined && judgeListing !== undefined) fields.judgeLeft = keptOnExit(workspace, card, judge, judgeListing, 'Rigger exited while the judge ran');
    try {
      held.exits(whole && unswept === undefined);
      // A group L0 killed bare has directories nothing swept, so the next start's kill needs its entry.
      if (unswept !== undefined) fields.kept = keptEntry(directory, held.entry.group, { message: unswept });
    } catch (cause) {
      fields.kept = keptEntry(directory, held.entry.group, cause);
    }
    try {
      events.emit('dispatch.end', fields);
    } catch (cause) {
      throw refused(id, card, [{ event: 'dispatch.end', ...fields, cause }]);
    }
  };
  // L0 has let the call go, or never had it, so this step is the exit's only one for the dispatch.
  held.exit = () => exitsWith(result !== undefined ? { exit: result.exit } : { reason: failure?.message ?? `Rigger exited before ${command} started` }, false);
  const askedToStop = () => held.endsGroup();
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
    const { unread, held: made } = scratch === undefined ? {} : scratchHeld(scratch);
    if (unread !== undefined) throw startFailure(Object.assign(new Error(`dispatch ${id} did not start ${command}: ${unread}`), { code: NOT_STARTED }), 'directory-unusable');
    if (folder !== undefined) folderListing = listCliFolder(folder);
    if (judge !== undefined) judgeListing = listJudgeDirectory(workspace);
    // A dispatch stopped at any await before this starts no command, so nothing of it runs to end.
    if (ended) throw Object.assign(new Error(`dispatch ${id} did not start ${command}, because Rigger exited before its command started`), { code: NOT_STARTED });
    if (stopping?.aborted) throw Object.assign(new Error(`dispatch ${id} did not start ${command}, because it was stopped before its command started`), { code: NOT_STARTED });
    // Once it is stopped, L1 ends its running group as it ends a recorded one, from what it holds in
    // memory, while L0 still awaits the command, which then exits killed and settles as on its own.
    stopping?.addEventListener('abort', askedToStop);
    // Where L1 cannot show its group ended within `STOP_BOUND` of the stop, it waits on the command no further.
    result = await Promise.race([held.givenUp, runCommand({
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
      scratch: made?.path,
      emitter: held.emitter,
      watch: held.watch,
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
        held.entry = { group, started, dispatch: id, card, ...(attemptId === undefined ? {} : { attemptId }), ...(place === undefined ? {} : { workspace: place, ...identity }), ...(made === undefined ? {} : { scratch: made }) };
        addGroup(directory, held.entry);
        recorded = true;
      },
      // Each process L0's tracker adds is named in the entry, so a later start ends it after Rigger
      // was killed outright or its exit ran past its budget. A rewrite that fails leaves it
      // tracked in L0's memory alone ("Failure model").
      onTracked: (group, added) => {
        held.tracked.push(...added);
        addTracked(directory, group, added, { held: held.entry, host, readTimeout });
      },
      onSigns: (_group, signs) => { held.contained(signs); },
      // On Rigger's own exit, L0 kills and records the group, and then hands it here with how the
      // command ended, its exit code or why its status could not be read. L0 can hand over a dispatch
      // whose end L1 has already recorded, which is left as it is.
      onExit: (_group, { unswept, ...ending }) => { exitsWith(ending, true, unswept); },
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
  if (result !== undefined) Object.assign(result, limitedBy(result, provider, usageLimit));
  // The dispatch keeps its entry and its directories until no failed read of it is pending: one that
  // is neither settled nor stands (`ARCHITECTURE.md`, "Signs of an earlier dispatch's process").
  // A failure before containment settles keeps the running entry for the next start.
  const signsLeft = await held.awaitsReads(!recorded || failure === undefined || failure.code === EVENT_REFUSED);
  stopping?.removeEventListener('abort', askedToStop);
  // The exit cleanup has ended the dispatch, and a process kept running past its ending records
  // nothing more of it.
  if (ended) {
    if (failure !== undefined) throw failure;
    return result;
  }
  ended = true;
  // Whole containment keeps only the dispatch's remaining signs, and an L0 that gave the group up
  // keeps the running entry for the next start. A refused rewrite accompanies the original event
  // refusal, or carries the result where the command ran.
  if (signsLeft !== undefined) {
    try {
      if (recorded || signsLeft.unended.length + signsLeft.unread.length > 0) held.settles(signsLeft);
    } catch (recordFailure) {
      // The writer retains the processes a group's refused entry omits in its failed-write memory.
      if (recorded) {
        const kept = keptEntry(directory, held.entry.group, recordFailure);
        if (failure === undefined) {
          failure = Object.assign(new Error(`${named(id, card)} ran ${command}, which exited ${result.exit}, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });
        } else {
          failure.message += `\nand ${kept}`;
          failure.recordFailure = recordFailure;
        }
      }
    }
  }
  held.view = undefined;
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
  if (held.unrecorded.length > 0) failure = alongside(failure, unrecordedKills(held, `${named(id, card)}'s group`, result));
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
 * The field `result` gains where `usageLimit` answers that a usage limit of `provider` refused the
 * dispatch, as `dispatch` says, or none. An output it cannot read is one it answers nothing for, so
 * a read that throws fails no dispatch.
 */
function limitedBy({ exit, timedOut, stdout }, provider, usageLimit) {
  if (usageLimit === undefined || timedOut || exit === 0) return {};
  try {
    const limit = usageLimit(stdout);
    return limit === undefined ? {} : { usageLimit: { provider, ...limit } };
  } catch {
    return {};
  }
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
    const signs = [...entrySigns(viewed(directory, entries)), ...failedWriteSigns(directory, options)];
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

/** How long after a dispatch's first failed read its failure stands as a sign, in milliseconds. A judgment: the 60 seconds of `R-STATE-43`, less one `READ_TIMEOUT`. */
export const STANDS_AFTER = 55_000;

/** How long L1 waits after one later read of a dispatch before the next, in milliseconds. A judgment: a dispatch has one at a time, so a host too busy to answer holds one read for each. */
const READ_AGAIN = 1_000;

/**
 * Ends the group of `held`, a stopped dispatch's or preparation's, from what L1 holds of it in
 * memory, trying again while L0 cannot confirm it the one recorded, until `STOP_BOUND` has passed.
 * It keeps in `held` the kills the sink refused, and answers the entry with the signs of what
 * outlived the kill, where any did. Where the bound passes first, it records the group in the
 * record as unread (`R-STATE-19`), leaving the entry unsettled, so the next start still ends its
 * group, its tracked processes and its directories as a dead engine's (`R-STATE-10`), and `held`
 * gives the group up, so the dispatch waits on the command no further. Where the first read to fail
 * did so just before that bound, it reads once more first (`R-STATE-43`). It stops trying once L0 has
 * settled the command, whose containment then ends the group. It never rejects.
 */
async function endedOrUnread(held, { directory, sink, host, readTimeout, under }) {
  const { clock } = host;
  const deadline = clock.elapsed() + STOP_BOUND;
  for (;;) {
    let unconfirmed;
    let kept;
    try {
      // The entry itself, not a copy, so what a read shows of it is kept where the record refuses the write.
      const ended = await endEntries([Object.assign(held.entry, { tracked: held.tracked })], { directory, sink, host, readTimeout, holdOf: () => ({ watch: held.watch }), emitterOf: () => held.emitter });
      held.unrecorded.push(...ended.unrecorded);
      ({ unconfirmed } = ended);
      if (unconfirmed.length === 0) [kept] = ended.kept;
    } catch (cause) {
      unconfirmed = [cause.message];
    }
    if (unconfirmed.length === 0 || !held.runs || held.closed) return kept;
    if (clock.elapsed() >= deadline && held.readAgain) {
      const reason = `L1 could not show it ended within ${STOP_BOUND} ms of the dispatch's stop: ${unconfirmed.join('; ')}`;
      let unkept = '';
      try { held.abandon({ kind: 'group', group: held.entry.group, reason }); }
      catch (cause) { unkept = `, and the record of process groups in ${directory} did not take it as unread: ${cause.message}`; }
      held.giveUp(new Error(`${under} was stopped, and its group ${held.entry.group} was not shown ended: ${reason}${unkept}`));
      return undefined;
    }
    await clock.pause(STOP_RETRY);
  }
}

/** Each process of `lists`, once by its pid, as the last to name it does, with what an earlier one alone says of it. */
const byPid = (...lists) => [...lists.flat().reduce(sight, new Map()).values()];

/** A process by its pid and start time, which no later process shares. */
const keyOf = ({ pid, started }) => `${pid}:${started}`;

/** `each`, a process a read showed, with its start time only where a read proved it the dispatch's: L0 signals no process it has by pid alone. */
const proven = ({ proved }, { started, ...each }) => (started !== undefined && proved.get(each.pid) === started ? { ...each, started } : each);

/** Adds `process`, one a read showed, to `seen`, by pid, and answers `seen`. One with another start time is another process, so the earlier has gone. */
function sight(seen, { pid, ...shown }) {
  const earlier = seen.get(pid);
  const same = earlier?.started === undefined || shown.started === undefined || earlier.started === shown.started;
  return seen.set(pid, { ...(same ? earlier : {}), pid, ...shown });
}

/**
 * The fields that name `seen`, processes reads showed alive and none has shown gone, in `entry` as
 * Rigger exits, with no read left to make: under `unended` beside a sign, and otherwise, since
 * none stands, under `tracked` where a read gave its start, which the next start ends it by. One
 * signal 0 no longer reaches has ended.
 */
function namedAtExit(entry, seen, signs, host) {
  const left = [...seen.values()].filter(({ pid }) => reaches(pid, host));
  if (signs) return { unended: byPid(entry.unended ?? [], left) };
  return { tracked: byPid(entry.tracked ?? [], left.filter(({ started }) => started !== undefined).map(({ pid, started }) => ({ pid, started }))),
    unended: byPid(entry.unended ?? [], left.filter(({ started }) => started === undefined)) };
}

/** A failure for the kills of `what` the sink refused as a stop or a later read ended it, which `held` keeps, carrying the dispatch's `result`. */
const unrecordedKills = ({ unrecorded }, what, result) => Object.assign(new Error(`the sink refused ${unrecorded.length} kill(s) of ${what} as its stop or a later read ended it, so they went unrecorded:\n${unrecorded.join('\n')}`), { code: EVENT_REFUSED, unrecorded: [], result });

/** `seen`, and by pid alone each process a read listed in a group that no read has since shown to be the dispatch's or another's, which L0 leaves in `watch`. */
const alsoListed = (seen, watch) => [...(watch.listed?.values() ?? [])].reduce(sight, new Map(seen));

/**
 * What a later start or group ending knows the group of `entry` by: its leader, and each process the last read that tied the group to the
 * dispatch `listed` (`ties`). `entry` names it once its command has returned or Rigger exits. An entry without it was last written before
 * that, so its command may still run and its group is known by when its members started alone (`recorded`).
 */
const knownBy = ({ group, started }, listed = []) => [...new Map([[group, started], ...listed])].map(([pid, start]) => ({ pid, started: start }));

/** Keeps what L0 puts in `members` of `watch`, `listed` at first, and in the entry too once that names it, so that every later write of the entry has it. */
const knowing = (watch, listed) => Object.defineProperty(watch, 'members', { get: () => listed, set(now) { listed = now; if (watch.entry?.members !== undefined) watch.entry.members = knownBy(watch.entry, now); } });

/** What L1 holds in `holds` of the group ending under way on `entry` in `directory`'s record, so no other begins on it, and an exit names what it had found. */
function passing(directory, entry, host = realHost) {
  const { promise: done, resolve } = Promise.withResolvers();
  // Each process a read showed and none has shown gone, and each L0 could not end, a sign from when L0 learns it.
  const [seen, signs] = [new Map(), new Map()];
  const nothing = () => {};
  const hold = {
    directory, entry, done, runs: false,
    get view() { return signs.size === 0 ? undefined : (each) => ({ ...each, unended: byPid(each.unended ?? [], [...signs.values()]) }); },
    /** Each process a read showed and none has shown gone. */
    left: () => [...alsoListed(seen, hold.watch).values()],
    watch: knowing({ proved: new Map([...(entry.unended ?? []), ...(entry.tracked ?? [])].map(({ pid, started }) => [pid, started])), failed: nothing, read: nothing, answered: nothing, over: () => false, entry, vacate: () => !holds.has(hold) || entry.vacated === true || markVacated(directory, entry, { host }), unended: ({ reason, ...each }) => { if (!unshown(reason)) sight(signs, each); }, seen: (each) => sight(seen, proven(hold.watch, each)), gone(pid) { for (const each of [seen, hold.watch.listed]) each?.delete(pid); } }, new Map((entry.members ?? []).map(({ pid, started }) => [pid, started]))),
    exit() { hold.finish(); keepEntry(directory, entry, namedAtExit(entry, alsoListed(seen, hold.watch), entrySigns([entry]).length + signs.size > 0, host)); },
    finish() { holds.delete(hold); resolve(); },
  };
  holds.add(hold);
  return hold;
}

/**
 * What L1 holds of one dispatch, or of one command of its preparation, from its start until it
 * settles (`ARCHITECTURE.md`, "Signs of an earlier dispatch's process"): its entry, its stop, the
 * processes reads showed, and the failure of a read, which is no sign until it stands. One failure
 * is pending at a time, counted from its first failed read, `since`:
 *
 * - it is settled by a whole-table read that succeeds while the command runs, or once the command
 *   has returned by an ending or a later read of the whole dispatch that leaves none of it unread
 *   and shows every process of it gone (`R-STATE-44`);
 * - it stands at `standsAfter`, or at the end of `STOP_BOUND` for a stopped dispatch where that is
 *   sooner, by the clock and never before a later read has ended (`R-STATE-43`), or at once on
 *   Rigger's own exit (`R-STATE-45`).
 *
 * A process L0 may not signal, or that outlives its kill, is a sign at once, beside it.
 */
function holding({ id, card, directory, sink, host = realHost, readTimeout, standsAfter = STANDS_AFTER }) {
  const { clock } = host;
  const { promise: done, resolve } = Promise.withResolvers();
  const givenUp = Promise.withResolvers();
  // A dispatch that has settled on its command waits on this no more.
  givenUp.promise.catch(() => {});
  const under = named(id, card);
  // The failure: each part that could not be read, and whether a process is not shown ended because a read failed.
  const parts = new Map();
  let open = false;
  let since;
  // Why that first read failed, which is all the failure names until an ending says which part it left unread.
  let why;
  // Whether a later read of the whole table or the whole dispatch has ended since, and whether a later read of any part has.
  let later = false;
  let laterPart = false;
  let stoppedAt;
  let timer;
  let written = false;
  // Each sign this dispatch has written into its entry, which it alone may take out.
  const wrote = new Set();
  // The processes that are signs now, and every other a read has shown alive and none has shown gone.
  const signs = new Map();
  const seen = new Map();
  // Each a read showed, by its start, that L0 has shown ended, which no later read signals again.
  const over = new Set();
  // What L0's own ending and the stop's left, and the stop's, while it is under way.
  let contained;
  let swept;
  let sweep;
  let sweeping = false;
  let returned = false;
  // Whether a later read of the whole dispatch is under way, and whether the failure stood as it was.
  let reading = false;
  let cut = false;

  const pending = () => since !== undefined && (parts.size > 0 || open);
  const bound = () => Math.min(since + standsAfter, stoppedAt === undefined ? Infinity : stoppedAt + STOP_BOUND);
  /** The failure's signs. */
  const unreadParts = () => (parts.size > 0 || why === undefined ? [...parts.values()] : [{ kind: 'dispatch', reason: why }]);
  const stands = () => pending() && clock.elapsed() >= bound() && (later || (laterPart && clock.elapsed() >= since + standsAfter));
  const options = { host, readTimeout };

  /** Every process the entry names while a failure is pending or stands: each sign, and each a read has not shown gone. */
  const names = () => byPid([...alsoListed(seen, watch).values()], [...signs.values()]);
  const sign = (each) => signs.set(each.pid, byPid(seen.get(each.pid) ?? [], each)[0]);
  /** Writes the failure into the entry. The writer keeps in memory what a write that fails leaves out. */
  const keep = () => {
    try { keepEntry(directory, held.entry, { unread: unreadParts(), unended: returned ? names() : [...signs.values()] }, { ...options, wrote }); }
    catch { /* It stands in this memory, which every reader of the record's signs asks. */ }
  };
  /** Puts a failure that stands as the command runs into the entry. Once it has returned, the entry names it already. */
  const due = () => {
    if (held.closed || returned || written || held.entry === undefined || !stands()) return;
    written = true;
    keep();
  };
  const disarm = () => { if (timer !== undefined) clock.cancel(timer); timer = undefined; };
  const arm = () => {
    disarm();
    if (since === undefined || held.closed) return;
    timer = clock.schedule(due, Math.max(0, bound() - clock.elapsed()));
    timer?.unref?.();
  };
  const settledNow = () => { parts.clear(); open = false; since = undefined; why = undefined; later = false; laterPart = false; disarm(); };
  /** Takes the signs L0 handed over of an ending or a later read. */
  const take = ({ unended = [], unread = [] } = {}) => {
    for (const { reason, ...each } of unended.map((each) => proven(watch, each))) {
      if (reason === undefined || !unshown(reason)) sign({ ...each, reason });
      else { open = true; sight(seen, each); }
    }
    for (const sign of unread) parts.set(partOf(sign), sign);
    // L0 can leave a process unshown with no read of it failed, as where a bound passed first.
    if (since === undefined && (parts.size > 0 || open)) since = clock.elapsed();
  };

  const watch = knowing({ proved: new Map(),
    failed(at, reason, whole) {
      if (held.closed) return;
      open = true;
      if (since === undefined) { since = at; why = reason; arm(); } else { laterPart = true; later ||= whole !== undefined; }
      if (whole !== undefined && !returned) parts.set(partOf(whole), whole);
      due();
    },
    read(at, whole = false) {
      if (since !== undefined && at >= since) { laterPart = true; later ||= whole === true; }
      due();
    },
    answered() {
      if (held.closed || returned) return;
      settledNow();
      if (!written) return;
      written = false;
      keep();
    },
    seen: (each) => sight(seen, proven(watch, each)),
    gone(pid) { over.add(keyOf({ ...seen.get(pid), pid })); for (const each of [seen, signs, watch.listed]) each?.delete(pid); },
    get entry() { return held.entry; },
    vacate() { if (!held.closed && held.entry !== undefined && held.entry.vacated !== true) markVacated(directory, held.entry, options); },
    unended({ reason, ...each }) { if (!unshown(reason)) sign({ ...each, reason }); },
    over() { cut ||= reading && stands(); return cut; },
  });

  /** What an event of L0's names not ended or not read, or nothing for one that records a process it killed. */
  const naming = (event, fields) => (event.endsWith('.unended') ? `process ${fields.pid}` : event === 'group.killed' ? `group ${fields.group}`
    : event === 'directory.skipped' || (event === 'directory.unread' && fields.killed === undefined) ? `directory ${fields.directory}` : undefined);
  const told = new Set();
  const l0 = sink.emitter({ layer: 'L0', card, dispatch: id });
  // One with no `emit` goes to L0 as it is, because refusing to start without one is L0's.
  const emitter = typeof l0?.emit !== 'function' ? l0 : { ...l0, emit(event, fields) { told.add(naming(event, fields)); return l0.emit(event, fields); } };
  // However many later reads name one process, group or directory, the event record names it once.
  const again = { emit(event, fields) {
    const name = naming(event, fields);
    const unbegun = event !== 'group.killed' && (fields.reason ?? fields.census ?? '').includes(NOT_BEGUN);
    if (name === undefined || !(told.has(name) || unbegun)) emitter.emit(event, fields);
  } };

  /** One later read of the whole dispatch, which ends what it finds, and whether it settled the failure. */
  const pass = async () => {
    let found = {};
    const { entry } = held;
    reading = true;
    const tracked = [...new Map([...held.tracked.map((each) => proven(watch, each)), ...seen.values(), ...signs.values()].filter((each) => each.started !== undefined && !over.has(keyOf(each))).map(({ pid, started }) => [keyOf({ pid, started }), { pid, started }])).values()];
    try {
      await killRecordedGroup({ ...recordedAs(entry), tracked, whole: true, watch, onSigns: (_group, left) => { found = left; }, host, readTimeout, emitter: again });
    } catch (failure) {
      if (failure.code === EVENT_REFUSED) held.unrecorded.push(...refusedKills(under, failure));
      else found = { unread: [{ kind: 'dispatch', reason: failure.message }] };
    }
    if (held.closed) return false;
    // What a pass did not go on to read adds nothing to the failure that stands.
    if (cut) { take({ unended: found.unended }); keep(); return false; }
    open = false;
    take(found);
    const check = names();
    const shown = check.length === 0 ? { unended: [] } : await shownSigns(check, { host, readTimeout, watch });
    if (held.closed || cut) return false;
    reading = false;
    later = true;
    if (shown.unread === undefined) {
      const alive = new Map(shown.unended.map((each) => [each.pid, each]));
      for (const each of [signs, seen, watch.listed ?? new Map()]) for (const [pid] of [...each]) if (alive.has(pid)) sight(each, alive.get(pid)); else each.delete(pid);
    } else parts.set('dispatch:', { kind: 'dispatch', reason: shown.unread });
    if ((found.unread ?? []).length === 0 && shown.unread === undefined && shown.unended.length === 0) {
      settledNow();
      return true;
    }
    open = true;
    keep();
    return false;
  };

  const held = {
    directory, done, emitter, watch,
    entry: undefined,
    tracked: [],
    unrecorded: [],
    givenUp: givenUp.promise,
    giveUp: givenUp.reject,
    closed: false,
    abandoned: false,
    exit() { held.exits(false); },
    /** Whether the command may still run, so an ending of its group must stop it first. */
    get runs() { return held.entry !== undefined && !returned; },
    /** Whether no read of it has failed, or a later one has ended since. */
    get readAgain() { return since === undefined || later || laterPart; },
    /** Keeps the signs L0's containment of the command left. */
    contained(left) { contained = left; },
    /** Its entry with the signs that stand alone, whatever `entry`, as the record has it, names. */
    view: (entry) => ({ ...entry, ...signsOf(entry, wrote, { unended: [...signs.values()], unread: stands() ? unreadParts() : [] }) }),
    /** Settles its entry in the record with the signs `left`. */
    settles(left) { settleGroup(directory, held.entry.group, left, { ...options, held: held.entry, wrote }); },
    /** Stops it: ends the group of a command that may still run, and shortens the wait on a failed read. */
    endsGroup() {
      stoppedAt ??= clock.elapsed();
      arm();
      if (!held.runs || sweep !== undefined) return;
      sweeping = true;
      sweep = endedOrUnread(held, { directory, sink, host, readTimeout, under }).then((kept) => { swept = kept; sweeping = false; });
    },
    /** Keeps the entry unsettled with `sign` and what else it holds, and holds the dispatch no more. */
    abandon(sign) {
      parts.set(partOf(sign), sign);
      held.abandoned = true;
      held.view = undefined;
      const unended = names();
      held.closed = true;
      disarm();
      keepEntry(directory, held.entry, { unread: [...parts.values()], unended }, { ...options, wrote });
    },
    /**
     * Waits, once L0 has settled the command, for the stop's ending, and then, where L0 `contained`
     * the group, until no failure is pending, reading the whole dispatch again meanwhile. It answers
     * the signs that stand, or nothing where the entry stays as it is.
     */
    async awaitsReads(contains) {
      returned = true;
      if (held.entry !== undefined) held.entry.members = knownBy(held.entry, watch.members);
      await sweep;
      if (held.closed || held.entry === undefined || !contains) return undefined;
      parts.clear();
      signs.clear();
      open = false;
      take(contained);
      take(swept);
      // An ending settles no failure while a process a read showed alive is not shown gone.
      if (since !== undefined && seen.size > 0) open = true;
      // A failure a last read answered is settled only where every part of the ending left no sign.
      if (parts.size + signs.size > 0 || open) take({ unread: contained?.answered });
      if (parts.size === 0 && !open) settledNow();
      else {
        since ??= clock.elapsed();
        arm();
        keep();
        while (!held.closed && !stands() && !(await pass()) && !held.closed && !stands()) await clock.pause(Math.max(1, Math.min(READ_AGAIN, bound() - clock.elapsed())));
      }
      disarm();
      return held.closed ? undefined : { unended: pending() ? names() : [...signs.values()], unread: pending() ? unreadParts() : [] };
    },
    /**
     * Rigger's own exit: a pending failure stands at once, and the entry names it and each process
     * not shown gone. `whole` says L0 has just contained the whole dispatch, so where nothing else of
     * it was under way its entry settles; otherwise it stays unsettled for the next start.
     */
    exits(whole) {
      if (held.closed) return;
      held.closed = true;
      held.view = undefined;
      disarm();
      if (held.entry === undefined) return;
      held.entry.members = knownBy(held.entry, watch.members);
      const underWay = sweeping || returned;
      const settling = whole && !underWay;
      for (const each of [contained, swept, ...(settling ? [] : [{ unread: contained?.answered }])]) take(each);
      const left = pending() || underWay ? namedAtExit({ ...held.entry, tracked: held.tracked, unended: [...signs.values()] }, alsoListed(seen, watch), pending() || signs.size > 0, host) : { unended: [...signs.values()] };
      if (settling) held.settles({ ...left, unread: unreadParts(), answered: contained?.answered });
      else keepEntry(directory, held.entry, { ...left, unread: unreadParts() }, { ...options, wrote });
    },
    /** Lets a dispatch that has settled go, so an ending that waited on it goes on. */
    finish() {
      held.closed = true;
      disarm();
      holds.delete(held);
      resolve();
    },
  };
  holds.add(held);
  return held;
}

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
 * further. Once the command has settled and the stop's ending with it, and no failed read of it is
 * pending (`holding`), the entry goes, keeping any signs; a failure other than a refused event
 * leaves it for a later start. Kills the sink refused reject as `EVENT_REFUSED`, alongside any
 * failure the command had. `standsAfter` is as `dispatch` takes it.
 */
export function preparationStop({ id, card, attemptId, stopping, directory, sink, host, readTimeout, standsAfter }) {
  const under = named(id, card);
  const recorded = async (start) => {
    const held = holding({ id, card, directory, sink, host, readTimeout, standsAfter });
    const askedToStop = () => held.endsGroup();
    stopping.addEventListener('abort', askedToStop, { once: true });
    try {
      let result;
      let failure;
      let inRecord = false;
      try {
        result = await Promise.race([held.givenUp, start({
          watch: held.watch,
          onGroup: (leader, started) => {
            held.entry = { group: leader, started, dispatch: id, card, ...(attemptId === undefined ? {} : { attemptId }) };
            addGroup(directory, held.entry);
            inRecord = true;
          },
          onSigns: (_group, signs) => { held.contained(signs); },
        })]);
      } catch (thrown) {
        failure = thrown;
        result = thrown.result;
      }
      const signs = await held.awaitsReads(failure === undefined || failure.code === EVENT_REFUSED);
      if (signs !== undefined && inRecord) {
        try {
          held.settles(signs);
        } catch (recordFailure) {
          const kept = keptEntry(directory, held.entry.group, recordFailure);
          if (failure === undefined) failure = Object.assign(new Error(`${under}'s preparation ran a command, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });
          else {
            failure.message += `\nand ${kept}`;
            failure.recordFailure = recordFailure;
          }
        }
      }
      if (held.unrecorded.length > 0) failure = alongside(failure, unrecordedKills(held, `${under}'s preparation group`, result));
      if (failure !== undefined) throw failure;
      return result;
    } finally {
      stopping.removeEventListener('abort', askedToStop);
      held.finish();
    }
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
      const at = entries.findIndex((entry) => sameEntry(entry, added));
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
 * `holdOf` answers what L1 holds of an entry meanwhile, whose watch L0 tells of its reads. An
 * unread sign goes only where the reads of its dispatch left no process of it alive (`R-STATE-44`).
 */
async function endEntries(entries, { directory, sink, host, readTimeout, starting, holdOf, emitterOf = ({ card, dispatch }) => sink.emitter({ layer: 'L0', card, dispatch }) }) {
  const kept = [];
  const unconfirmed = [];
  const unrecorded = [];
  for (const entry of entries) {
    const { group, dispatch, card } = entry;
    const under = named(dispatch, card);
    let observed = {};
    const { watch, left = () => [] } = holdOf(entry);
    try {
      await killRecordedGroup({ ...recordedAs(entry), settled: entry.settled, unended: entry.unended, unread: entry.unread, onSigns: (_group, signs) => { observed = signs; }, watch, starting, host, readTimeout, emitter: emitterOf(entry) });
    } catch (failure) {
      if (failure.code !== EVENT_REFUSED) {
        kept.push({ ...entry, ...(left().length > 0 ? { unended: byPid(entry.unended ?? [], left()) } : {}) });
        unconfirmed.push(`the entry for group ${group}, ${under}: ${failure.message}`);
        continue;
      }
      unrecorded.push(...refusedKills(under, failure));
    }
    const recorded = byPid(entry.unended ?? [], left(), observed.unended ?? []);
    const { unended } = recorded.length === 0 ? { unended: [] } : await shownSigns(recorded, { host, readTimeout, watch: starting ? undefined : watch });
    const failed = observed.unread ?? [];
    // One read of the whole dispatch settles every failure of it, so a part read well settles none beside a sign that stays.
    const unread = unended.length + failed.length === 0 ? [] : [...new Map([...(entry.unread ?? []), ...failed].map((sign) => [partOf(sign), sign])).values()];
    if (unended.length + unread.length > 0) kept.push({ ...entry, settled: true, unended, unread });
  }
  return { kept, unconfirmed, unrecorded };
}

/** `endEntries`, with each of `entries` held (`passing`) until `then` has taken the answer, for a start and a group ending. */
async function underHolds(entries, options, then = () => {}) {
  const under = entries.map((entry) => passing(options.directory, entry, options.host));
  try {
    const ending = await endEntries(entries, { ...options, holdOf: (entry) => under.find((hold) => hold.entry === entry) });
    then(ending);
    return ending;
  } finally {
    for (const hold of under) hold.finish();
  }
}

/** What L0 needs of the record's `entry` to act on its group, its tracked processes and its directories. */
const recordedAs = ({ group, started, tracked, vacated, workspace, device, inode, scratch }) => ({ group, started, tracked, vacated, directory: workspace, identity: { device, inode }, scratch });

/** Each kill of `under` the sink refused, as `failure`, L0's, carries them, each as one line. */
const refusedKills = (under, failure) => failure.unrecorded.map(({ event, cause, ...fields }) => `${under}: ${event} ${JSON.stringify(fields)}: ${cause.message}`);

/** Acts on each of the record's `entries`, as `killRecordedGroups` says. */
async function killEntries({ directory, sink, host, readTimeout, entries, partial }) {
  if (entries.length === 0 && partial === undefined) return;
  // A mark written meanwhile replaces the unfinished write, so what that alone names goes into the record first.
  if (partial !== undefined) try { writeGroups(directory, entries); } catch { /* The last write says so. */ }
  const { kept, unconfirmed, unrecorded } = await underHolds(entries, { directory, sink, host, readTimeout, starting: true });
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
 * could not show ended as a sign (`R-STATE-19`). A dispatch keeps its entry until it settles, so where
 * one of those still runs in this process, L1 first stops its command and waits until it has settled,
 * whether or not a read of it failed, and then acts on what the record holds; and one entry has one
 * group ending at a time. The record keeps every other entry as it is then,
 * so a dispatch beside these, such as another judge of the same attempt, runs on untouched. Where
 * L1 could not confirm an entry as the one recorded, kept it with a sign, or the sink refused a
 * kill, it rejects naming each, carrying the signs as `signs`.
 */
export async function endRecordedGroups({ directory, sink, host, readTimeout, ends }) {
  for (;;) {
    const before = [...holds].filter((hold) => hold.directory === directory && hold.entry !== undefined && ends(hold.entry));
    if (before.length === 0) break;
    for (const hold of before) if (hold.runs) hold.endsGroup();
    await Promise.all(before.map(({ done }) => done));
  }
  let chosen;
  try { chosen = readGroups(directory).filter(ends); }
  catch (cause) { throw signFailure([{ kind: 'record', path: recordPath(directory), reason: cause.message }]); }
  if (chosen.length === 0) return;
  const ending = await underHolds(chosen, { directory, sink, host, readTimeout }, ({ kept }) =>
    writeGroups(directory, [...readGroups(directory).filter((entry) => !chosen.some((each) => sameEntry(each, entry))), ...kept]));
  const { kept, unconfirmed, unrecorded } = ending;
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
    return [...entrySigns(viewed(directory, readGroups(directory)).map((entry) => ({ ...entry, unended: entry.unended?.length > 0 ? processSigns(entry.unended, options).unended : [] }))), ...failedWriteSigns(directory, options)];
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
 * Whether the record's `entry` places `member`: in the entry's group, while the group's id has not left the
 * dispatch and the table lists no other process at the group leader's pid, or as a process the entry names, by pid and start time.
 */
function places(entry, member, table) {
  const leader = table.get(entry.group);
  if (entry.vacated !== true && member.group === entry.group && (leader === undefined || leader.started === entry.started)) return true;
  return [...(entry.tracked ?? []), ...(entry.unended ?? [])].some(({ pid, started }) => pid === member.pid && (started === undefined || started === member.started));
}
