// ABOUTME: L1 makes and removes card directories, reads a maker's line tip, and lists and sweeps
// the provider's session folder after a dispatch settles.

import { createHash } from 'node:crypto';
import { chmodSync, lstatSync, mkdirSync, promises, readFileSync, readdirSync, realpathSync, rmdirSync, statSync, unlinkSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';

import { within as underOrAt } from './run.mjs';
import { dispatchHeld, entriesHeld } from './groups.mjs';
import { EVENT_REFUSED, NOT_STARTED, directoriesInUse, whenElapsed } from '../substrate/process.mjs';
import { ADAPTERS } from '../substrate/providers/adapters.mjs';
import { ADDING, FETCH_FAILED as L0_FETCH_FAILED, GIT_TIMEOUT, LINE_DELETED as L0_LINE_DELETED, LINE_MOVED as L0_LINE_MOVED, workspaces } from '../substrate/worktrees.mjs';

/**
 * The `code` of the failure L1 rejects with when it could not make a card's workspace, so its
 * caller tells it from a command that ran, or never started, without reading the message.
 */
export const WORKSPACE_NOT_MADE = 'WORKSPACE_NOT_MADE';
export const WORKSPACE_REFUSED = 'WORKSPACE_REFUSED';
export const BRANCH_ELSEWHERE = 'BRANCH_ELSEWHERE';
export const SCRATCH_REFUSED = 'SCRATCH_REFUSED';
export const LINE_MOVED = 'LINE_MOVED';
export const LINE_DELETED = 'LINE_DELETED';
export const FETCH_FAILED = 'FETCH_FAILED';
export const BRANCH_REFUSED = 'BRANCH_REFUSED';
export const ROOT_NOT_ABSOLUTE = 'ROOT_NOT_ABSOLUTE';

/** A completed replace-rule check that refuses the path, distinct from a check that failed. */
const replacementRefused = (message, condition) => Object.assign(new Error(message), { code: 'REPLACEMENT_REFUSED', condition });

/** Runs each step it is handed, rejecting, where the step does, with what `failed` makes of the cause. */
const steps = (failed) => async (work) => {
  try {
    return await work();
  } catch (cause) {
    throw failed(cause);
  }
};

/** L1's report for a cause it met while making a card's workspace. */
function workspaceReport(cause) {
  if (cause.code === 'REPLACEMENT_REFUSED') return { code: WORKSPACE_REFUSED, requirement: 'R-WORK-13', condition: cause.condition };
  if ([BRANCH_ELSEWHERE, BRANCH_REFUSED, ROOT_NOT_ABSOLUTE].includes(cause.code)) return { code: cause.code };
  if (cause.code === L0_LINE_MOVED) return { code: LINE_MOVED };
  if (cause.code === L0_LINE_DELETED) return { code: LINE_DELETED };
  if (cause.code === L0_FETCH_FAILED) return { code: FETCH_FAILED };
  return { code: WORKSPACE_NOT_MADE };
}

/**
 * The name `topic` derives for `card`: the topic with each `{number}` replaced by the card's issue
 * number. It names both the card's workspace, directly under the root, and its branch.
 */
export const topicFor = (topic, card) => topic.replaceAll('{number}', String(card));

/**
 * The card whose name `topic` derives as `branch`, as `topicFor` derives it, or null where the
 * topic derives no card's name as that branch. An issue number has no leading zero, and every
 * `{number}` in the topic stands for the same one.
 */
export function cardOfBranch(topic, branch) {
  // The first `{number}` captures the card and each later one must repeat it. The repeat is a named
  // backreference, so a literal digit after it is never read as part of the reference's number.
  const [first, ...rest] = topic.split('{number}').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const found = new RegExp(`^${first}(?<card>[1-9][0-9]*)${rest.join('\\k<card>')}$`).exec(branch);
  return found === null ? null : Number(found.groups.card);
}

/**
 * The scratch base of card `card`, `<root>/scratch/<topic>`, under which `roleDispatch` makes each
 * role's scratch directory (the architect's ruling 19 on #467). Both makes answer it beside their
 * own paths, and neither creates it. No topic derives `scratch`, since every topic holds a digit.
 */
const scratchBase = (root, topic, card) => join(root, 'scratch', topicFor(topic, card));

/**
 * Makes card `card`'s workspace fresh from main when handed the card alone, or from its forge line
 * when handed `head` as L2 read it (`R-WORK-10`, `R-WORK-25`), and settles on its `path` and
 * `branch` (`R-WORK-3`), the card's scratch base as
 * `scratch` (`scratchBase`), and `repository` as it was handed (the architect's ruling 21 on #467).
 *
 * `root` is the absolute root the verb resolved (the architect's ruling 3, P3, on #423), `topic`
 * the rule naming the workspace and its branch, `repository` the working tree of the repository
 * Rigger works, which L0's adapter runs git in, and `sink` L5's, through which L1 records under
 * the card a workspace made and one removed, each by its real path, and one that could not be made
 * (ruling 1, A8).
 *
 * Whatever is at the workspace's path, asked of what is there now through any symbolic link, is
 * replaced only where L0 finds it a linked worktree of the repository, not its main working tree,
 * with exactly the card's branch checked out, not the worktree whose top level git reports for
 * `repository`, the worktree L1 was handed, and holding inside it, by real path, no other worktree
 * git lists for the repository, the handed one included. Anything else there fails the attempt
 * naming the path, before any git call that could write, so neither it nor the branch is changed
 * (`R-WORK-13` to `R-WORK-17`; the architect's ruling 9 on #423). Before any of that, L1 asks L0 whether git
 * accepts the card's own derived name as a literal branch name. A workspace that passes is made
 * removable, as `writable` says, and removed. Before that, and also where nothing is at the path, a
 * registration there locked by `git worktree add` is unlocked, as `unlockedIfAdding` says. Before
 * either, for a continuing attempt L1 asks L0 to verify and fetch the forge head, and for every
 * attempt it checks that the branch is checked out in no other worktree, one `prunable` passes over
 * aside. L0 then makes the workspace on the branch at main or `head`, resetting the branch where it
 * exists.
 *
 * Between the last check that can refuse and the first change, L1 keeps the commits on the branch that
 * were never pushed, hands the set, `{ card, ref, count, start }`, to `keeping` as soon as git
 * answers that it wrote the ref, and records it as `workspace.kept` (`R-WORK-82`). It answers as `kept` each set the card
 * has, as L0's `unpushedKept` answers it, with `start`, the commit the workspace starts at. A keep, a record
 * or that read that fails leaves the branch and the earlier workspace as they were.
 *
 * An unanswered check or make rejects with `WORKSPACE_NOT_MADE`; an answered replace-rule refusal
 * rejects with `WORKSPACE_REFUSED`. A branch checked out elsewhere rejects with
 * `BRANCH_ELSEWHERE`; a moved or deleted forge line with `LINE_MOVED` or `LINE_DELETED`; a failed
 * forge read with `FETCH_FAILED`; and a refused branch name or nonabsolute root with
 * `BRANCH_REFUSED` or `ROOT_NOT_ABSOLUTE`. Each names its path and reason after L1 records the
 * failure. Where the sink refused any event on the way, L0's, L1's record of the
 * failure, or its record of a workspace made or removed, though the workspace was made or
 * removed, it rejects with `EVENT_REFUSED` instead, naming each such event as unrecorded: a
 * refused event is the halt, not a workspace L1 could not make, so L2 spends no attempt on it (the
 * owner's O4 on #423).
 */
export async function makeWorkspace({ host, root, topic, card, head, repository, sink, timeout, keeping = () => {} }) {
  const events = sink.emitter({ layer: 'L1', card });
  const branch = topicFor(topic, card);
  const path = join(root, branch);
  const scratch = join(root, 'scratch');
  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card }), timeout, rejectFailedChecks: true, spared: (at) => hiddenLeftover(at, scratch) });
  const step = steps((cause) => notMade(events, `card #${card}'s workspace`, { path }, cause, workspaceReport(cause)));
  let start = head;
  let kept;
  const removed = await step(async () => {
    if (!isAbsolute(root)) throw Object.assign(new Error(`the root ${root} is not an absolute path, and L1 is handed the root the verb resolved`), { code: ROOT_NOT_ABSOLUTE });
    const { accepted, why } = await adapter.acceptsBranch(branch);
    if (!accepted) throw Object.assign(new Error(`card #${card}'s topic \`${topic}\` derives ${branch}, which git refuses as a branch name: ${why}`), { code: BRANCH_REFUSED });
    return cleared({ adapter, card, branch, path, repository, scratch }, async () => {
      if (head !== undefined) await adapter.fetchLineAt(branch, head);
      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));
      if (elsewhere !== undefined) throw Object.assign(new Error(`${branch} is checked out at ${elsewhere.at}, not ${path}, and L1 replaces no other worktree`), { code: BRANCH_ELSEWHERE });
    }, async () => {
      start ??= (await adapter.fetchMainLine()).commit;
      const set = await adapter.keepUnpushed(branch, start, (written) => keeping({ card, ...written, start }));
      if (set !== undefined) recorded(events, card, 'workspace.kept', { ...set, start });
      kept = (await adapter.unpushedKept(branch, start)).map((each) => ({ ...each, start }));
    });
  });
  if (removed !== undefined) recorded(events, card, 'workspace.removed', { path: removed });
  await step(() => adapter.makeAt(path, branch, start));
  recorded(events, card, 'workspace.made', { path: realpathSync.native(path), branch });
  return { path, branch, scratch: scratchBase(root, topic, card), repository, kept, start };
}

/** Reads the line tip the maker left in its linked workspace, through L0's queued git adapter. */
async function readWorkspaceTip({ host, card, dispatch, path, branch, repository, sink }) {
  try {
    return await workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card, dispatch }) }).tip(path, branch);
  } catch (cause) {
    if (cause.code === EVENT_REFUSED) throw cause;
    throw new Error(`card #${card}'s line of work has no readable tip in workspace ${path}: ${cause.message}`, { cause });
  }
}

/**
 * What the maker left unsaved in its workspace `path` (`R-LOOP-52`): `files`, how many it holds
 * uncommitted, and `commits`, how many on `branch` were never pushed and `start`, the commit the
 * workspace started from, does not hold. Where a count cannot be made it is instead why, in L1's own
 * words and none of git's. A refused record rejects.
 */
async function readWorkspaceLeft({ host, card, dispatch, path, branch, start, repository, sink }) {
  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card, dispatch }), rejectWarnings: true });
  const counted = async (count) => {
    try {
      return await count();
    } catch (cause) {
      if (cause.code === EVENT_REFUSED) throw cause;
      return 'git did not answer';
    }
  };
  const files = await counted(async () => {
    // Git asked in a directory that is no worktree of the repository would answer for another.
    if (!(await adapter.isWorktree(path))) throw new Error(`${path} is not a linked worktree of this repository`);
    // Found before git is asked for more, since git's status goes into a submodule.
    if ((await adapter.submodules(path)).length > 0) return 'the workspace holds a submodule';
    const { changed, untracked } = await adapter.workspaceContents(path);
    return new Set([...changed, ...untracked.filter((file) => !riggerWrote(file))]).size;
  });
  return { files, commits: await counted(async () => (await adapter.unpushed(branch, start)).count) };
}

/**
 * Makes the directory judge `role` of card `card` runs in, `<root>/judges/<topic>/<role>`, and
 * settles on its `path`, the card's scratch base as `scratch` (`scratchBase`), `repository` as it
 * was handed (ruling 21), and the paths of the two worktrees it holds, each at a detached commit:
 * `main` at the commit the main line held on `origin` as L1 made it, and `head` at `head`, the
 * pull request's head commit L1 was handed, fetched from `origin` (the owner's O3; ruling 1 Q3).
 *
 * L1 records under the card a `workspace.making`, once it has cleared the old directory and before
 * it adds `main`, carrying `role` and the directory's real path as `path`; a `workspace.made`
 * carrying the same, both commits, and as `identities` a digest of what identifies each tree
 * (`treeDigest`), read just after making it, with none for a tree L1 cannot read then; and a
 * `workspace.failed` carrying `role`, the path and why (ruling 2 P5). An answered replace-rule
 * refusal rejects with `WORKSPACE_REFUSED`; an unanswered check or failed make rejects with
 * `WORKSPACE_NOT_MADE`, naming the path and why. A refused event rejects with `EVENT_REFUSED`,
 * as `makeWorkspace` does. `record` answers the events of the event record, or throws where it
 * cannot be read, so that L1 replaces a `main` or `head` only where those two events show that it
 * made it (`R-WORK-67`; the architect's rulings on #1727).
 */
export const makeJudgeDirectory = (options) => makeDetachedDirectory({ ...options, family: 'judges' });

/** Makes the escalation role's detached directory under escalations, using the same replace rule. */
export const makeEscalationDirectory = (options) => makeDetachedDirectory({ ...options, family: 'escalations' });

/**
 * Shared detached-worktree creation and replacement for judges and escalation roles. It reaches git
 * through `worktrees`, L0's workspace adapter, which only a test hands it.
 */
async function makeDetachedDirectory({ host, root, topic, card, role, head, repository, sink, family, record, worktrees = workspaces }) {
  const events = sink.emitter({ layer: 'L1', card });
  const path = join(root, family, topicFor(topic, card), role);
  const scratch = join(root, 'scratch');
  const adapter = worktrees({ host, repository, emitter: sink.emitter({ layer: 'L0', card }), rejectFailedChecks: family === 'escalations', spared: (at) => hiddenLeftover(at, scratch) });
  const trees = { main: join(path, 'main'), ...(head === undefined && family === 'escalations' ? {} : { head: join(path, 'head') }) };
  /** Reports a refused replace rule separately from an unanswered check or make. */
  const step = steps((cause) => {
    const refused = cause.code === 'REPLACEMENT_REFUSED';
    const code = refused ? WORKSPACE_REFUSED : family === 'escalations' ? NOT_STARTED : WORKSPACE_NOT_MADE;
    const what = family === 'escalations' ? 'escalation role' : 'judge';
    const failure = notMade(events, `${what} ${role}'s directory for card #${card}`, { role, path }, cause,
      { code, ...(refused && family === 'escalations' ? { requirement: 'R-WORK-32', condition: 'replace rule' } : {}) });
    if (failure.code === NOT_STARTED) failure.missing = path;
    return failure;
  });
  const found = await step(() => judgeChecked({ adapter, path, repository, only: family === 'escalations' ? undefined : JUDGE_TREES, record, scratch }));
  const main = await step(async () => {
    const { commit } = await adapter.fetchMainLine();
    if (trees.head !== undefined) {
      const { held, why } = await adapter.holdsAfterFetch(head);
      if (!held) throw new Error(`the repository does not hold the head commit ${head} after fetching it: ${why}`);
    }
    return commit;
  });
  await step(() => judgeCleared(adapter, found));
  if (found.present) recorded(events, card, 'workspace.removed', { role, path });
  const judged = family !== 'escalations';
  // Nothing may run between the look and the record of the start: a start says that nothing was at
  // the path, and that no judge has run there since (the architect's third ruling on #1727).
  if (judged) {
    await step(async () => {
      if (present(path)) throw new Error(`something is at ${path}, where L1 had cleared the judge's directory, so L1 leaves it as it is`);
      recorded(events, card, 'workspace.making', { role, path: nearestReal(path) });
    });
  }
  const identities = {};
  /** Reads what identifies `tree`, just made, for the record; one it cannot read gets no digest, so no later check takes it for L1's. */
  const identified = (tree) => {
    if (!judged) return;
    try {
      identities[tree] = treeDigest(trees[tree]);
    } catch {
      // No digest for this tree: the next make or removal refuses it.
    }
  };
  const made = await step(async () => {
    await adapter.makeDetached(trees.main, main);
    identified('main');
    if (trees.head !== undefined) await adapter.makeDetached(trees.head, head);
    identified('head');
    return judged ? { path: nearestReal(path), main, head, identities } : { path, main, head };
  });
  recorded(events, card, 'workspace.made', { role, ...made });
  return { path, ...trees, scratch: scratchBase(root, topic, card), repository };
}

/**
 * The newest make of a scratch directory in this process at each real path: its dispatch, and the
 * directory's device and inode, which a refused event does not hold. `ended` is set once that
 * dispatch's removal has ended, whatever it kept.
 */
const newestMakes = new Map();

/**
 * The mark: the real path of each scratch directory a removal in this process is removing now, from
 * before its first walk to its end (`removeScratch`, and the scratch deletion of
 * `removeCardDirectories`). Every other removal in the process passes
 * over a marked directory and names nothing for it. A make cannot take its path meanwhile, because
 * the directory stays there until the deletion's last step (`ARCHITECTURE.md`, "A dispatch's
 * scratch directory").
 */
const removing = new Set();

/**
 * How many file-system calls one walk or deletion of a scratch directory has in flight at once. A
 * judgment: with one at a time, a directory of 50,000 folders took over a minute to delete on a Mac
 * (#2130's journal), and libuv runs four at a time by default, so a few dozen keep its pool busy
 * while every call still yields the event loop.
 */
const IN_FLIGHT = 32;

/** Runs each call it is handed once fewer than `most` of its calls are running, in the order handed. */
function inTurns(most) {
  let running = 0;
  // A queue read from its head, since shifting an array of thousands is slow.
  let waiting = [];
  let head = 0;
  return async (call) => {
    if (running < most) running += 1;
    else await new Promise((resolve) => { waiting.push(resolve); });
    try {
      return await call();
    } finally {
      // A waiting call takes the finished one's turn, so no new call slips in between.
      const next = waiting[head];
      if (next === undefined) {
        running -= 1;
        [waiting, head] = [[], 0];
      } else {
        waiting[head] = undefined;
        head += 1;
        next();
      }
    }
  };
}

/**
 * What `work` answers for each of `items`, in their order, with at most `IN_FLIGHT` at work at once,
 * so a directory of thousands of entries holds no more than that many at a time; as
 * `Promise.allSettled` records each.
 */
async function inOrder(items, work) {
  const settled = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(IN_FLIGHT, items.length) }, async () => {
    while (next < items.length) {
      const at = next;
      next += 1;
      try {
        settled[at] = { status: 'fulfilled', value: await work(items[at]) };
      } catch (reason) {
        settled[at] = { status: 'rejected', reason };
      }
    }
  }));
  return settled;
}

/** What `inOrder` answers, each value in order, or the first failure in that order. */
const allInOrder = async (items, work) => (await inOrder(items, work)).map((each) => {
  if (each.status === 'rejected') throw each.reason;
  return each.value;
});

/** The failure of a walk or deletion that reached the removal's deadline first: it starts no more calls. */
const PAST = new Error('the removal\'s deadline passed');

/**
 * How a walk or deletion of a scratch directory makes its calls: through `files`, `fs.promises` or
 * a test's own, `IN_FLIGHT` at a time, and none once `expired` answers true, where each rejects
 * with `PAST`.
 */
function walking(files, expired) {
  const turn = inTurns(IN_FLIGHT);
  return { files, expired, fileCall: (name, ...args) => turn(() => (expired() ? Promise.reject(PAST) : files[name](...args))) };
}

/**
 * L0's workspace adapter over `options`, as `workspaces` makes it, for a removal whose deadline
 * `timeLeft` gives as the milliseconds left before it. Each git call starts only while time is left
 * as its turn in L0's queue comes, and runs for no longer than what is left then, or its own timeout
 * where that is sooner. L0 checks the stop's `signal` as the turn comes and starts the call through
 * its `recorded`, whose settings replace the call's own (`runUntilStopped`); this stop records no group.
 */
function gitBy(timeLeft, options) {
  const bounded = (name) => async (...args) => {
    const left = timeLeft();
    if (left <= 0) throw retains('failed', `the removal's deadline passed before L1 asked git for its ${name}`);
    if (left === Infinity) return workspaces(options)[name](...args);
    const stopping = {
      signal: { get aborted() { return timeLeft() <= 0; } },
      recorded: (start) => start({ timeout: Math.min(options.timeout ?? GIT_TIMEOUT, Math.ceil(timeLeft())) }),
    };
    return workspaces({ ...options, stopping })[name](...args);
  };
  return Object.fromEntries(['listing', 'gitPlaces', 'commonDirectory', 'unlock', 'remove'].map((name) => [name, bounded(name)]));
}

/**
 * Whether anything may still use the scratch path whose real path is `real`, though nothing may be
 * there now: a removal in this process that marks it (`removing`), which would pass over a new
 * directory there; the dispatch this process made a directory there for last, until its removal has ended;
 * and whatever L1's record of process groups in `state` names by that dispatch or by the path, an
 * unsettled entry or a standing sign, whichever Rigger recorded it. Where the record cannot be read,
 * a path this process made a directory at stays in use. No command could start at any other then, as
 * L1 starts none while it cannot read the record.
 */
function stillUsed(real, { state, host }) {
  if (removing.has(real)) return true;
  const made = newestMakes.get(real);
  if (made !== undefined && !made.ended) return true;
  try {
    return dispatchHeld(state, { dispatch: made?.dispatch, scratch: real }, { host }) !== undefined;
  } catch {
    return made !== undefined;
  }
}

/** How many hex digits of a dispatch's id name its scratch directory where nothing is at that path. */
const DIGITS = 8;

/**
 * Makes the scratch directory of dispatch `dispatch`, of role `role` for card `card`, and settles on
 * its path (`ARCHITECTURE.md`, "A dispatch's scratch directory"). `base` is the card's scratch base,
 * which L1's makes answer (`scratchBase`), and which this makes where it does not exist yet. The
 * directory's name is the first `DIGITS` hex digits of the id after its `d-`. The make fails where
 * anything is at the path, and L1 then takes one more digit, passing over each hyphen, so it changes
 * nothing an earlier dispatch left and is refused by none of it (`R-WORK-45`). L1 does the same where
 * git lists a worktree at or under the path and nothing is there, so its removal finds under the
 * directory no registration older than the make. It asks once the directory is made, since only then
 * does the file system give a listed path in another letter case the directory's own. And it does the
 * same where what ran with the path as its `TMPDIR` may still run, the directory gone from there or
 * not, as this process and the record in the state directory `state` show (`stillUsed`). So the path is
 * free again as soon as nothing can use it and nothing is there, whoever cleared it.
 *
 * L1 records under the card and dispatch a `workspace.made` carrying `role`, the directory's real
 * path as `path`, and its `device` and `inode`, by which its removal knows it (`removeScratch`), or a
 * `workspace.failed` carrying the role, the path and why. An answered refusal of the scratch base
 * rejects with `SCRATCH_REFUSED`; an unanswered check or make rejects with `WORKSPACE_NOT_MADE`.
 * Each names the path and why. A refused sink event rejects with `EVENT_REFUSED`, as in
 * `makeWorkspace`. A failure once the directory exists carries its path as `scratch`.
 */
export async function makeScratch({ host, state, base, role, card, dispatch, repository, sink, stopping }) {
  const events = sink.emitter({ layer: 'L1', card, dispatch });
  const digits = dispatch.replace(/^d-/, '').replaceAll('-', '');
  let path = join(base, digits.slice(0, DIGITS));
  let made = {};
  const step = steps((cause) => {
    const report = cause.code === 'REPLACEMENT_REFUSED'
      ? { code: SCRATCH_REFUSED, requirement: 'R-WORK-26', condition: cause.condition }
      : { code: WORKSPACE_NOT_MADE };
    return Object.assign(notMade(events, `role ${role}'s scratch directory for card #${card}`, { role, path }, cause, report), made);
  });
  const registered = await step(async () => {
    noCheckoutAbove(base, path);
    scratchAbove(base);
    return unregistered({ path, at: base, there: false, scratch: dirname(base), repository, adapter: workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card, dispatch }), stopping }) });
  });
  // No await here: no other make in this process sees a directory nothing yet names.
  const refusal = await step(async () => {
    mkdirSync(base, { recursive: true });
    const realBase = realpathSync.native(base);
    for (let length = DIGITS; made.scratch === undefined; length += 1) {
      path = join(base, digits.slice(0, length));
      try {
        if (stillUsed(join(realBase, basename(path)), { state, host })) throw Object.assign(new Error(`an earlier dispatch's processes may still use ${path}`), { code: 'EEXIST' });
        mkdirSync(path);
        const older = registered.find((listed) => underOrAt(nearestReal(listed, () => {}), join(realBase, basename(path))));
        if (older !== undefined) {
          rmdirSync(path);
          throw Object.assign(new Error(`git lists a worktree at ${older}, where nothing is`), { code: 'EEXIST' });
        }
        made = { scratch: path };
      } catch (error) {
        if (error.code !== 'EEXIST' || length >= digits.length) throw error;
      }
    }
    const { real, device, inode } = folderIdentity(path);
    newestMakes.set(real, { dispatch, device, inode });
    try {
      recorded(events, card, 'workspace.made', { role, path: real, device, inode });
    } catch (refused) {
      return refused;
    }
  });
  if (refusal !== undefined) throw Object.assign(refusal, made);
  return path;
}

/** The rows of `R-WORK-78` that retain a leftover as its dispatch ends, by how each one's "Situation" opens. */
const RETAINS = {
  sign: 'a sign under R-STATE-31 or R-STATE-58',
  escalated: 'a card carrying the escalation label when its dispatch ends',
  untaken: "a git checkout, or a worktree of the repository Rigger works, under the scratch directory, that Rigger does not take as the dispatch's",
  elsewhere: 'a worktree of another repository, or any other git checkout whose git directory lies outside the scratch directory',
  failed: 'a removal that fails wholly or partway through, or a check that git or the file system gives no answer to',
};

/** The failure that retains a leftover for `reason`, under the row `RETAINS` names `row`. */
const retains = (row, reason) => Object.assign(new Error(reason), { row });

/** What makes, for a layer, an emitter that never throws: an event the sink refuses goes to `unrecorded`, with its card and role. */
const notingIn = (sink, { card, role, dispatch }, unrecorded) => (layer) => ({ emit(event, fields) {
  try {
    sink.emitter({ layer, card, dispatch }).emit(event, fields);
  } catch (cause) {
    unrecorded.push({ event, card, role, reason: cause.message });
  }
} });

/**
 * Removes the scratch directory at `path` of dispatch `dispatch`, of role `role` for card `card`,
 * once the dispatch has ended (`R-WORK-78`; `ARCHITECTURE.md`, "A dispatch's scratch directory").
 * `state` is the state directory, whose record of process groups may still name the dispatch,
 * `escalated` whether L2 answers that the card carries the escalation label, and `record` the verb's
 * read of the event record.
 *
 * It retains the whole directory, changing nothing, where the dispatch is not shown ended, where the
 * card is escalated, where it holds a git checkout L1 does not take as the dispatch's
 * (`checkoutsTaken`), where what is there is not shown to be the directory the dispatch's own make
 * made (`ownMake`), where what it holds changed while git was asked, and where a check gives no answer. Otherwise it removes everything there,
 * following no symbolic link, then has git forget each worktree of the repository it removed, whose
 * branch stays. A path that will not go is retained, and the removal goes on past it.
 *
 * Each walk of the directory, and its deletion, is a run of asynchronous calls through `files`, so
 * the event loop turns between them, and every other dispatch in the process heartbeats meanwhile
 * (`D40` rule 6). The directory is marked from before its first walk to the end, and a removal that
 * finds it marked passes over it, answering nothing, whatever would retain it otherwise (`removing`).
 * Where `timeLeft` is given, it answers the milliseconds left before the removal's deadline, and
 * `after` is the timer that ends the wait at it. No call to git or the file system starts after it,
 * and the removal answers by then whatever it is still waiting on. A removal that answers so, or
 * fails partway through, retains and names each path a walk read that it had not seen go, the
 * directory itself, and each worktree git had not forgotten; a folder whose entries it had not read
 * stands for what it holds. The mark stays until what was waiting has ended. v0's loop gives neither.
 *
 * It never rejects, since nothing about a removal changes the dispatch's outcome. It answers each
 * path retained as `left`, with its card, its role, the row that retains it and why, and records
 * each as a `workspace.left`, or a whole removal as a `workspace.removed`. Each event the sink
 * refused, L0's for its git calls among them, is added to `unrecorded` and answered with it.
 */
export async function removeScratch({ host, state, path, card, role, dispatch, escalated, repository, sink, record, timeout, readTimeout, unrecorded = [], timeLeft = () => Infinity, after, files = promises }) {
  const noting = notingIn(sink, { card, role, dispatch }, unrecorded);
  const events = noting('L1');
  const left = [];
  const named = new Set();
  // Once the removal has answered at its deadline, what it does after records nothing.
  let answered = false;
  const retained = (at, reason, row = 'failed') => {
    if (answered || named.has(at)) return;
    named.add(at);
    left.push({ card, role, path: at, row: RETAINS[row], reason });
    events.emit('workspace.left', { role, path: at, row: RETAINS[row], reason });
  };
  const real = join(nearestReal(dirname(path), () => {}), basename(path));
  // Another removal in this process is removing it, and answers for it, whatever would retain it here.
  const passed = removing.has(real);
  if (!passed) removing.add(real);
  // Whether it keeps the directory whole, passing over it or by a row of its own, which names nothing more.
  let kept = passed;
  // Each path the first walk read, each the deletion removed, and each worktree git has not forgotten,
  // so a removal that does not finish can name what it had not seen go.
  const progress = { paths: [], removed: new Set(), worktrees: [] };
  const unremoved = (why) => {
    for (const at of [...new Set([path, ...progress.paths])].filter((each) => !progress.removed.has(each)).sort()) retained(at, why(at));
  };
  const inTime = () => {
    unremoved((at) => `the removal's deadline passed before L1 removed ${at}`);
    for (const at of progress.worktrees) retained(at, `the removal's deadline passed before git forgot the worktree at ${at}`);
  };
  const work = passed ? Promise.resolve() : (async () => {
    const walk = walking(files, () => timeLeft() <= 0);
    try {
      let held;
      try {
        held = dispatchHeld(state, { dispatch, scratch: real }, { host, readTimeout });
      } catch (error) {
        throw retains('sign', error.message);
      }
      if (held !== undefined) throw retains('sign', held);
      if (escalated) throw retains('escalated', `card #${card} carries the escalation label`);
      const base = dirname(path);
      scratchAbove(base);
      const adapter = gitBy(timeLeft, { host, repository, emitter: noting('L0'), timeout, rejectFailedChecks: true });
      // A registration whose directory is gone is git's to forget, except under a person's lock.
      const registered = (await adapter.listing()).filter(({ at, locked }) => underOrAt(nearestReal(at, () => {}), real)
        && (locked === undefined || locked === ADDING || present(at)));
      progress.worktrees = registered.map(({ at }) => at);
      let seen = '';
      if (lstatOrAbsent(path)?.isDirectory()) seen = await checkoutsTaken({ path, real, base, dispatch, registered, adapter, record, walk, paths: progress.paths });
      // The mark keeps every other removal in this process off the directory from here to the end of
      // the deletion. Whatever else reaches it meanwhile, the read below and the deletion meet.
      const there = lstatOrAbsent(path);
      if (there !== undefined) {
        ownMake({ path, real, dispatch, record });
        const now = await checkoutsIn(path, walk);
        if (now.seen !== seen) throw new Error(`what ${path} holds changed while L1 asked git about the checkouts there`);
      }
      const remaining = [];
      const gone = await deleted(path, remaining, { ...walk, device: lstatSync(base, { bigint: true }).dev, removed: progress.removed });
      for (const each of remaining.sort((one, other) => (one.path < other.path ? -1 : 1))) retained(each.path, each.reason);
      if (!gone && walk.expired()) inTime();
      else if (!gone) unremoved((at) => `the deletion did not reach ${at}, as a folder above it could not be removed`);
      for (const { at, locked } of registered) {
        if (present(at)) continue;
        try {
          if (locked !== undefined) await adapter.unlock(at, { taken: true });
          await adapter.remove(at);
          progress.worktrees = progress.worktrees.filter((each) => each !== at);
        } catch (error) {
          retained(at, `git did not forget the worktree removed there: ${error.message}`);
        }
      }
      if (left.length === 0 && there !== undefined && !answered) events.emit('workspace.removed', { role, path: real });
    } catch (failure) {
      retained(path, failure === PAST ? `the removal's deadline passed while L1 read what ${path} holds` : failure.message, failure.row);
      kept = failure.row !== undefined && failure.row !== 'failed';
    } finally {
      if (!passed) removing.delete(real);
      // By dispatch and not by path, since the path may lead elsewhere by now.
      for (const made of newestMakes.values()) if (made.dispatch === dispatch) made.ended = true;
    }
  })();
  // The removal answers by its deadline, whatever is still waiting on git or the file system then.
  // What that work does after records nothing, and the dispatch's make holds the name until it ends.
  let stop = () => {};
  const deadline = after === undefined || timeLeft() === Infinity ? undefined
    : new Promise((resolve) => { stop = after(Math.max(0, timeLeft()), () => resolve(true)); });
  const late = await (deadline === undefined ? work : Promise.race([work, deadline]));
  stop();
  // Past the deadline, whichever settled first, the answer names each path the removal had not seen go.
  if (late === true || (!kept && timeLeft() <= 0)) {
    inTime();
    answered = true;
  }
  if (passed) for (const made of newestMakes.values()) if (made.dispatch === dispatch) made.ended = true;
  return { left, unrecorded };
}

/** L1's removal of a dispatch's scratch directory, as the verb hands it to L3: `removeScratch`, over what the verb holds. */
export const scratchRemovalHandle = (held) => (ended) => removeScratch({ ...held, ...ended });

/**
 * Settles where every git checkout under the scratch directory `path`, whose real path is `real`, is
 * one L1 takes as dispatch `dispatch`'s, and otherwise rejects naming the row that retains the
 * directory. `registered` is what git lists under it.
 *
 * L1 takes none unless the newest event of a make at that real path names the dispatch, with the
 * device and inode there now. An event it cannot read shows nothing. Of a directory so shown, it
 * takes a checkout whose git directory and common directory both lie inside, and a worktree of the
 * repository: one git lists at that path, whose common directory is the repository's, and whose own
 * git directory is another. Git answers each, asked about the `.git` there, and L1 never works out
 * for itself where one leads (`D16` rule 1). Where a checkout says its working tree is plays no
 * part. It walks the directory as `walk` makes its calls, adding each path it reads to `paths`, and answers what `checkoutsIn` saw.
 */
async function checkoutsTaken({ path, real, base, dispatch, registered, adapter, record, walk, paths }) {
  const { checkouts, seen } = await checkoutsIn(path, walk, paths);
  if (madeAt(path, record)?.dispatch !== dispatch) {
    const found = checkouts[0] ?? registered.find(({ at }) => present(at))?.at;
    if (found !== undefined) throw retains('untaken', `${path} is not shown to be the directory L1 made for dispatch ${dispatch}, and ${found} is a git checkout there`);
    try {
      noCheckoutAbove(base, path);
    } catch (error) {
      throw retains('untaken', error.message);
    }
    return seen;
  }
  for (const tree of checkouts) {
    const { own, common } = await adapter.gitPlaces(tree);
    const outside = [own, common].find((directory) => !underOrAt(directory, real));
    if (outside === undefined) continue;
    const at = realpathSync.native(tree);
    const listed = registered.some((each) => nearestReal(each.at, () => {}) === at);
    if (listed && own !== common && common === await adapter.commonDirectory()) continue;
    throw retains('elsewhere', `${tree} is a git checkout whose git directory is ${outside}, and no worktree of the repository Rigger works`);
  }
  return seen;
}

/**
 * Fails unless what is at the scratch path `path`, whose real path is `real`, is the directory
 * `dispatch`'s own make in this process made: the newest make there names it, with the device and
 * inode there now, and no newer event of a make there names another dispatch.
 */
function ownMake({ path, real, dispatch, record }) {
  const made = newestMakes.get(real);
  const held = lstatSync(path, { bigint: true });
  let named = dispatch;
  try { named = newestEvent(real, record)?.dispatch ?? dispatch; } catch { /* The make in this process still names it. */ }
  if (made?.dispatch !== dispatch || named !== dispatch || !held.isDirectory() || made.device !== String(held.dev) || made.inode !== String(held.ino)) {
    throw retains('failed', `${path} is not shown to be the directory L1 made for dispatch ${dispatch}`);
  }
}

/** The newest event of a make of a scratch directory at the real path `real` in the event record `record` reads. */
const newestEvent = (real, record) => record().findLast((each) => each.layer === 'L1' && each.event === 'workspace.made' && each.path === real && each.device !== undefined);

/**
 * The event of the make of the scratch directory at `path`: the newest at its real path in the event
 * record `record` reads, where it carries the device and inode there now. Nothing where there is
 * none, or where L1 cannot read the directory or the record.
 */
function madeAt(path, record) {
  try {
    const identity = folderIdentity(path);
    const made = newestEvent(identity.real, record);
    return made !== undefined && sameFolder(identity, { ...made, real: made.path }) ? made : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Every directory under the directory `path`, itself among them, that may be a git checkout, at any
 * depth, following no symbolic link: each where the file system finds a `.git`, and each shaped as a
 * git directory, as a bare repository is. A directory that cannot be read throws, as in
 * `checkoutIn`, and so does one on another device than the directory `path` lies in: a volume is
 * mounted there, and a removal would take the volume's files. It walks by asynchronous calls, as
 * `walk` makes them (`walking`), and answers the directories as `checkouts`, in name order.
 *
 * It answers as `seen`, one line each, what identifies each directory, and each `.git` and
 * `commondir` in one, and when it last changed, in the same order. A directory changes as an entry in it is made, removed,
 * renamed or replaced. It adds to `paths` each entry's path as it reads the folder holding it.
 */
async function checkoutsIn(path, walk, paths = []) {
  const { fileCall } = walk;
  const read = async (at) => {
    try {
      return await fileCall('lstat', at, { bigint: true });
    } catch (error) {
      if (error?.code === 'ENOENT') return undefined;
      if (error === PAST) throw error;
      throw new Error(`${at} cannot be read: ${error.message}`, { cause: error });
    }
  };
  const device = (await read(dirname(path)))?.dev;
  const within = async (at) => {
    const held = [at, join(at, '.git'), join(at, 'commondir')];
    const [own, git, common] = await Promise.all(held.map(read));
    if (own === undefined) throw new Error(`${at} cannot be read: nothing is there`);
    if (own.dev !== device) throw new Error(`${at} is on another file system, mounted there`);
    let entries;
    try {
      entries = (await fileCall('readdir', at, { withFileTypes: true })).sort((one, other) => (one.name < other.name ? -1 : 1));
    } catch (error) {
      if (error === PAST) throw error;
      throw new Error(`${at} cannot be read, so L1 cannot tell which git checkouts it holds: ${error.message}`, { cause: error });
    }
    for (const entry of entries) paths.push(join(at, entry.name));
    const seen = [own, git, common].map((each, index) => `${held[index]}\0${each?.dev}\0${each?.ino}\0${each?.ctimeNs}\n`).join('');
    const holds = (...names) => names.every((name) => entries.some((entry) => entry.name === name));
    const below = await allInOrder(entries.filter((entry) => entry.isDirectory()), (entry) => within(join(at, entry.name)));
    return {
      checkouts: [...(git !== undefined || holds('HEAD', 'objects', 'refs') || holds('HEAD', 'commondir') ? [at] : []), ...below.flatMap((each) => each.checkouts)],
      seen: below.reduce((all, each) => all + each.seen, seen),
    };
  };
  return within(path);
}

/**
 * Deletes everything at and under `path`, children first, following no symbolic link and crossing to
 * no directory on another device than `device`, by asynchronous calls as `walk` makes them
 * (`walking`). It makes each directory owner-readable, -writable and -searchable before it reads it,
 * so that it can delete what is in it, and changes no file's mode. Each path that will not go is
 * added to `left` with why, and the deletion goes on past it. Once the deadline has passed, it starts
 * no more calls and adds nothing. Each path the file system answered as removed is added to
 * `removed`. It answers whether `path` is gone.
 */
async function deleted(path, left, { fileCall, device, removed = new Set() }) {
  let held;
  try {
    held = await fileCall('lstat', path, { bigint: true });
  } catch (error) {
    if (error?.code === 'ENOENT') return true;
    if (error !== PAST) left.push({ path, reason: `the added path could not be removed: ${error.message}` });
    return false;
  }
  try {
    if (held.isDirectory()) {
      if (held.dev !== device) throw new Error(`${path} is on another file system, mounted there`);
      if ((held.mode & 0o700n) !== 0o700n) await fileCall('chmod', path, Number(held.mode | 0o700n));
      const names = await fileCall('readdir', path);
      await inOrder(names.sort(), (name) => deleted(join(path, name), left, { fileCall, device, removed }));
      await fileCall('rmdir', path);
    } else {
      await fileCall('unlink', path);
    }
    removed.add(path);
    return true;
  } catch (error) {
    if (error !== PAST) left.push({ path, reason: `the added path could not be removed: ${error.message}` });
    return false;
  }
}

/** The complete scratch replace rule, by which L1 removes a merged card's scratch directories, walking each as `walk` makes its calls. */
async function scratchReplaceable({ base, path, repository, adapter, walk }) {
  noCheckoutAbove(base, path);
  const there = scratchChecked(base, path);
  await unregistered({ path, there, repository, adapter });
  if (there) {
    const checkout = await checkoutIn(path, walk);
    if (checkout !== undefined) throw replacementRefused(`${path} holds ${checkout}, a git checkout, which may be a worktree of another repository, so L1 leaves it as it is`, 'R-WORK-28');
    await checkoutsIn(path, walk); // Rejects where a volume is mounted there, whose files the removal would take.
  }
  return there;
}

/**
 * Fails naming `path` and a `.git` where one is, of any kind and unfollowed, at any ancestor of
 * `path` from its parent, the scratch base `base`, up to the file system's root, as written and as
 * the real path of the nearest existing one reads: then `path` lies in a checkout, of this
 * repository or another, and L1 makes and removes nothing there, since the scratch directory lies
 * outside every worktree. The real path's ancestors are walked too, so a root reached through a
 * symbolic link into a checkout is found. An ancestor where L1 cannot read whether a `.git` is
 * there fails too, as does a real path L1 cannot resolve for any reason but absence, since L1
 * cannot tell. So an operator whose home directory is a checkout is refused, naming that `.git`.
 */
function noCheckoutAbove(base, path) {
  noCheckoutFrom(base, path);
  const real = readOr(`${path} lies under ${base}, whose real path L1 cannot resolve, so it cannot tell ${path} lies in no checkout`, () => nearestReal(base));
  if (real !== base) noCheckoutFrom(real, path);
}

/** `noCheckoutAbove`'s walk from `start` up to the file system's root, for `path`. */
function noCheckoutFrom(start, path) {
  for (let ancestor = start; ; ancestor = dirname(ancestor)) {
    const git = join(ancestor, '.git');
    let found = true;
    try {
      lstatSync(git);
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error(`${path} lies under ${ancestor}, where L1 cannot read whether ${git} is there, so it cannot tell ${path} lies in no checkout: ${error.message}`, { cause: error });
      found = false;
    }
    if (found) throw replacementRefused(`${path} lies under ${ancestor}${realNamed(ancestor)}, which holds ${git}, so it lies in a git checkout, and L1 makes and removes nothing there`, 'R-WORK-28');
    if (dirname(ancestor) === ancestor) return;
  }
}

/** `path`'s real path as a failure adds it, where it differs from `path` and can be read. */
function realNamed(path) {
  try {
    const real = realpathSync.native(path);
    return real === path ? '' : ` (${real})`;
  } catch {
    return '';
  }
}

/**
 * Checks what is at a role's scratch directory, `path`, under the scratch base `base`, changing
 * nothing, and hands back whether a directory is there to replace. The worktree root's `scratch`
 * and the base must each be a directory, not a symbolic link, where they exist, so nothing L1
 * removes or makes lies elsewhere. At `path` must be nothing, or a directory, not a symbolic link,
 * whose real path resolves. Anything else fails naming the path, as does a path L1 cannot read,
 * since L1 cannot tell what is there. `scratchReplaceable` then asks git (`unregistered`) and walks the
 * directory (`checkoutIn`) before it removes anything.
 */
function scratchChecked(base, path) {
  if (!scratchAbove(base)) return false;
  const there = lstatOrAbsent(path);
  if (there === undefined) return false;
  if (!there.isDirectory()) throw notDirectory(path, there);
  readOr(`${path} cannot be resolved`, () => realpathSync.native(path));
  return true;
}

/** Whether the worktree root's `scratch` and the scratch base `base` both exist; one that is no directory, or is a symbolic link, fails naming it. */
function scratchAbove(base) {
  for (const each of [dirname(base), base]) {
    const there = lstatOrAbsent(each);
    if (there === undefined) return false;
    if (!there.isDirectory()) throw notDirectory(each, there);
  }
  return true;
}

/**
 * Fails naming `path` and the worktree where git, asked through L0's workspace adapter `adapter`
 * over `repository`, lists a worktree, the main working tree included, that `path` is or lies in,
 * by the real path of `path` or, where it is not there yet, of its nearest existing parent; or,
 * where a directory is `there`, a worktree that lies in it (the architect's ruling 21 on #467). So
 * L1 makes and removes nothing in a worktree, and removes none. Registration is git's fact (`D16`
 * rule 1), so a worktree whose `.git` was moved aside is still found. A registration whose
 * directory is gone lies nowhere; one L1 cannot resolve for any other reason fails, since L1 cannot
 * tell where it lies, except one `hiddenLeftover` names under `scratch`, where that is given. `at`,
 * where given, is asked about in place of `path`: the scratch base, before a dispatch's directory is
 * made under it. Answers each path git listed.
 *
 * Where it can be wrong (`D16` rule 3): this git lists only this repository's worktrees, and
 * `checkoutIn`, the second check, finds another repository's only by its `.git`. So a worktree of
 * another repository whose `.git` was moved aside is found by neither, and is removed.
 */
async function unregistered({ path, at = path, there, scratch, repository, adapter }) {
  const real = nearestReal(at);
  const registered = await adapter.registered();
  for (const listed of registered) {
    let tree;
    try {
      tree = realpathSync.native(listed);
    } catch (error) {
      if (LEADS_NOWHERE.includes(error.code)) continue;
      if (hiddenLeftover(listed, scratch)) continue;
      throw new Error(`${path} may lie in or hold the worktree git lists at ${listed}, which L1 could not resolve, so L1 leaves it as it is: ${error.message}`, { cause: error });
    }
    if (underOrAt(real, tree)) throw replacementRefused(`${path} lies in ${listed}, a worktree git registers for the repository at ${repository}, so L1 makes and removes nothing there`, 'R-WORK-29');
    if (there && underOrAt(tree, real)) throw replacementRefused(`${path} holds ${listed}, a worktree git registers for the repository at ${repository}, so L1 leaves it as it is`, 'R-WORK-29');
  }
  return registered;
}

/**
 * The failures to resolve a path that say it leads nowhere: gone, a loop of links, or a path
 * through a file. A worktree git lists at such a path lies nowhere (the architect's ninth ruling on
 * #1727).
 */
const LEADS_NOWHERE = ['ENOENT', 'ELOOP', 'ENOTDIR'];

/**
 * Whether the worktree git lists at `listed` is one an earlier dispatch left under `scratch`, the
 * worktree root's directory of every card's scratch directories, where L1 cannot resolve its
 * `.git`, the path git's prune asks after. It refuses no make (`R-WORK-45`). Never where `scratch` is not given, as for a merged card's removal.
 * `replacing` is the directory a guard asks before L1 replaces it. A worktree in that directory is
 * no such leftover, wherever `scratch` leads through a link, since replacing would delete it.
 */
function hiddenLeftover(listed, scratch, replacing) {
  if (scratch === undefined) return false;
  let unread;
  const at = nearestReal(join(listed, '.git'), (error) => { unread ??= error; });
  if (replacing !== undefined && underOrAt(at, nearestReal(replacing, () => {}))) return false;
  return unread !== undefined && !LEADS_NOWHERE.includes(unread.code) && underOrAt(at, nearestReal(scratch));
}

/**
 * The real path of `path`, or, where nothing is there, its nearest existing parent's joined to
 * the rest of it. Any failure but absence throws, so L1 cannot take an unreadable path for absent,
 * unless `unread` is given: it is handed each such failure, and the path is taken by where it stands.
 */
function nearestReal(path, unread = (error) => { throw error; }) {
  try {
    return realpathSync.native(path);
  } catch (error) {
    if (dirname(path) === path) throw error;
    if (error.code !== 'ENOENT') unread(error);
    return join(nearestReal(dirname(path), unread), basename(path));
  }
}

/**
 * Whether git's prune, which every make runs before its add, forgets the worktree git lists as
 * `record`: its directory is gone and nobody locked it. A locked one may lie on a disk that is not
 * mounted, and one that cannot be read is taken as there.
 */
function prunable({ at, locked }) {
  if (locked !== undefined) return false;
  try {
    lstatSync(at);
    return false;
  } catch (error) {
    return ['ENOENT', 'ENOTDIR'].includes(error.code);
  }
}

/** The failure for `path`, which `lstat` read as `there`, no directory: a symbolic link, which is never followed, or anything else. */
const notDirectory = (path, there) => replacementRefused(`${path} is ${there.isSymbolicLink() ? 'a symbolic link' : 'not a directory'}, so L1 leaves it as it is`, 'R-WORK-27');

/** What `read` answers, or, where it throws, a failure saying `why` and what it threw. */
function readOr(why, read) {
  try {
    return read();
  } catch (error) {
    throw new Error(`${why}: ${error.message}`, { cause: error });
  }
}

/** What `lstat` reads at `path`, with `options`, or nothing where nothing is there; anything else unreadable throws naming it. */
function lstatOrAbsent(path, options) {
  try {
    return lstatSync(path, options);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw new Error(`${path} cannot be read: ${error.message}`, { cause: error });
  }
}

/** The directory identity used to refuse a sweep if its path now names another directory. */
function folderIdentity(path) {
  const real = realpathSync.native(path);
  const held = statSync(real, { bigint: true });
  if (!held.isDirectory()) throw new Error(`${path} is not a directory`);
  return { real, device: String(held.dev), inode: String(held.ino) };
}

/**
 * Paths already under a folder, read without following any link, each by its path relative to
 * the folder and mapped to its device and inode. Names in `outside` are left out of the folder's
 * own entries, with everything under them. Where `unread` is given, a directory that cannot be
 * listed is set there, by its relative path, with why, and the listing goes on past it; where it
 * is not, that throws.
 */
function pathsInFolder(path, found = new Map(), prefix = '', outside = [], unread = undefined) {
  let names;
  try {
    names = readdirSync(path).sort();
  } catch (error) {
    if (unread === undefined) throw error;
    unread.set(prefix, error.message);
    return found;
  }
  for (const name of names) {
    if (prefix === '' && outside.includes(name)) continue;
    const relativePath = prefix === '' ? name : join(prefix, name);
    const at = join(path, name);
    const held = lstatOrAbsent(at, { bigint: true });
    if (held === undefined) throw new Error(`${at} disappeared while its folder was listed`);
    found.set(relativePath, { device: String(held.dev), inode: String(held.ino), directory: held.isDirectory() });
    if (held.isDirectory()) pathsInFolder(at, found, relativePath, [], unread);
  }
  return found;
}

/** Lists a CLI folder before its command starts, or names why no later removal is safe. */
export function listCliFolder({ home, name }) {
  if (typeof home !== 'string' || !isAbsolute(home)) return { reason: 'the session has no absolute configuration home' };
  if (typeof name !== 'string' || name === '' || name === '.' || name === '..' || name.includes(sep)) {
    return { reason: `the adapter named no single folder segment: ${JSON.stringify(name)}` };
  }
  const path = join(home, 'projects', name);
  try {
    const held = lstatOrAbsent(path);
    if (held !== undefined) {
      if (!held.isDirectory()) return { path, reason: 'the folder is not a directory, so no listing followed it' };
      const root = folderIdentity(path);
      return { path, root, before: pathsInFolder(path) };
    }
    return { path, parent: folderIdentity(dirname(path)), before: new Set() };
  } catch (error) {
    return { path, reason: `the folder or its parent could not be read before the session: ${error.message}` };
  }
}

/** Removes entries absent from the listing, children first, without following any link. */
function removeAdded(path, relativePath, before, removeRoot, left) {
  let held;
  try {
    held = lstatOrAbsent(path);
    if (held === undefined) return;
    if (held.isDirectory()) {
      for (const name of readdirSync(path).sort()) {
        removeAdded(join(path, name), relativePath === '' ? name : join(relativePath, name), before, removeRoot, left);
      }
    }
    if (relativePath === '' ? removeRoot : !before.has(relativePath)) {
      if (held.isDirectory()) rmdirSync(path);
      else unlinkSync(path);
    }
  } catch (error) {
    left.push({ path, reason: `the added path could not be removed: ${error.message}` });
  }
}

/** Removes only new entries while the listed directory identity still holds. */
export function sweepCliFolder(listing) {
  if (listing.reason !== undefined) return [{ path: listing.path, reason: listing.reason }];
  const { path, parent, root, before } = listing;
  try {
    if (root !== undefined && lstatOrAbsent(path) === undefined) return [];
    const anchor = root === undefined ? dirname(path) : path;
    if (root === undefined && lstatOrAbsent(anchor) === undefined) return [];
    const expected = root ?? parent;
    if (!sameFolder(folderIdentity(anchor), expected)) {
      return [{ path, reason: 'the folder anchor is no longer the directory listed before the session' }];
    }
    const held = lstatOrAbsent(path);
    if (held === undefined) return [];
    if (!held.isDirectory()) return [{ path, reason: 'the new folder is not a directory, so no removal followed it' }];
    const left = [];
    removeAdded(path, '', before, root === undefined, left);
    return left;
  } catch (error) {
    return [{ path, reason: `the folder could not be removed: ${error.message}` }];
  }
}

/** Whether two folder identities `folderIdentity` read name one directory: its real path, device and inode. */
const sameFolder = (one, other) => one.real === other.real && one.device === other.device && one.inode === other.inode;

/** The worktrees L1 makes in a judge's directory, whose contents its leftover removal never reads. */
const JUDGE_TREES = ['main', 'head'];

/** Whether the relative path `inner` is `outer`, or lies under it, where `''` is the directory itself. */
const underRelative = (inner, outer) => outer === '' || inner === outer || inner.startsWith(`${outer}${sep}`);

/** What `lstat` reads of the worktree at `path` as `own` and of its `.git` file as `git`, and that file's bytes as `bytes`. */
function treeRead(path) {
  const [own, git] = [path, join(path, '.git')].map((at) => lstatSync(at, { bigint: true }));
  return { own, git, bytes: readFileSync(join(path, '.git')) };
}

/**
 * The digest L1 records of what identifies the worktree at `path`: its own device and inode, its
 * `.git` file's, that file's status-change time in nanoseconds, which `git worktree add` renews even
 * where it reuses an inode, and that file's bytes (the architect's follow-up ruling on #1727). It is
 * a digest so that no path the `.git` file names enters the record.
 */
function treeDigest(path) {
  const { own, git, bytes } = treeRead(path);
  return createHash('sha256').update(`${own.dev}:${own.ino}:${git.dev}:${git.ino}:${git.ctimeNs}:`).update(bytes).digest('hex');
}

/**
 * What identifies each of `main` and `head` in the judge's directory `path`: its own device and
 * inode and its `.git` file's, and that file's bytes, or why one could not be read, so that L1
 * tells a tree the judge replaced or rewrote from the one L1 made.
 */
function treeIdentities(path) {
  return Object.fromEntries(JUDGE_TREES.map((tree) => {
    try {
      const { own, git, bytes } = treeRead(join(path, tree));
      return [tree, `${own.dev}:${own.ino}:${git.dev}:${git.ino}:${bytes.toString('utf8')}`];
    } catch (error) {
      return [tree, `unreadable: ${error.message}`];
    }
  }));
}

/**
 * Lists the judge's directory `path` before the judge's command starts (`R-WORK-67`): every path
 * in it at any depth, outside `main` and `head`, with its device and inode, each directory in it
 * that cannot be read, with why, what identifies `main` and `head` (`treeIdentities`), and the
 * directory's own real path, device and inode. Where the directory itself cannot be read, it
 * answers why, and no later removal runs there. What identifies `main` and `head` is read first, and
 * answered even then, so a tree the judge replaces is still named as kept (`changedTreesKept`).
 */
export function listJudgeDirectory(path) {
  const trees = treeIdentities(path);
  try {
    const unread = new Map();
    return { path, root: folderIdentity(path), before: pathsInFolder(path, new Map(), '', JUDGE_TREES, unread), unread, trees };
  } catch (error) {
    return { path, reason: `the judge's directory could not be listed before its command started, so L1 removes nothing there: ${error.message}`, trees };
  }
}

/**
 * What a judge's dispatch left in the directory `listing` listed, read once the dispatch has
 * settled: the directory `path` and its identity `root`, what the listing held as `before`, what is
 * there now as `after`, each leftover as `added`, by its path relative to the directory, each
 * directory that cannot be read now as `unread`, with why, each of `main` and `head` the judge
 * changed as `changedTrees`, and as `candidates` each directory there, the judge's directory
 * included, that holds an entry named `.git`, the only places a git checkout begins. A leftover is
 * a path the listing did not hold, or held with another device or inode, at any depth outside
 * `main` and `head`, and outside any directory the listing could not read. Where the directory at
 * its path is no longer the one listed, or cannot be read at all, it answers why as `reason`.
 */
export function judgeLeftovers(listing) {
  if (listing.reason !== undefined) return listing;
  const { path, root, before } = listing;
  try {
    if (!sameFolder(folderIdentity(path), root)) return { path, reason: 'the judge\'s directory is no longer the one L1 listed before its command started, so L1 removes nothing there' };
    const unread = new Map();
    const after = pathsInFolder(path, new Map(), '', JUDGE_TREES, unread);
    const unseen = [...listing.unread.keys()];
    const added = [...after]
      .filter(([relativePath]) => !unseen.some((blind) => relativePath !== blind && underRelative(relativePath, blind)))
      .filter(([relativePath, held]) => before.get(relativePath)?.device !== held.device || before.get(relativePath)?.inode !== held.inode)
      .map(([relativePath]) => relativePath);
    const holders = [...after.keys()].filter((relativePath) => basename(relativePath) === '.git').map((relativePath) => dirname(relativePath));
    const candidates = [...new Set(holders)].map((holder) => (holder === '.' ? path : join(path, holder)));
    const trees = treeIdentities(path);
    const changedTrees = JUDGE_TREES.filter((tree) => trees[tree] !== listing.trees[tree]);
    return { path, root, before, after, added, unread, candidates, changedTrees };
  } catch (error) {
    return { path, reason: `the judge's leftovers could not be read, so L1 removes nothing there: ${error.message}` };
  }
}

/**
 * The worktree registered at `listed`, spelled under the judge's directory `path`, whose real path
 * is `real`, or nothing where it lies outside it or in `main` or `head`. A registration whose
 * directory is gone is compared by its nearest existing parent.
 */
function withinJudge(path, real, listed) {
  let at;
  try {
    at = nearestReal(listed);
  } catch {
    return undefined;
  }
  const inner = relative(real, at);
  if (inner === '' || inner === '..' || inner.startsWith(`..${sep}`) || isAbsolute(inner)) return undefined;
  if (JUDGE_TREES.some((tree) => underRelative(inner, tree))) return undefined;
  return join(path, inner);
}

/**
 * `at`, in the judge's directory `path`, named as kept with `named`'s card and role and `reason`:
 * `main` or `head` with its device and inode, and its real path as `real`. A tree whose real path
 * cannot be read, such as a symbolic link to nothing, is named without one.
 */
function keptIn(path, at, named, reason) {
  const tree = JUDGE_TREES.includes(relative(path, at)) ? lstatOrAbsent(at, { bigint: true }) : undefined;
  if (tree === undefined) return { path: at, ...named, reason };
  const kept = { path: at, ...named, reason, identity: `${tree.dev}:${tree.ino}` };
  try {
    return { ...kept, real: realpathSync.native(at) };
  } catch {
    return kept;
  }
}

/** Why L1 keeps `tree`, `main` or `head`, which the judge changed. */
const treeChanged = (tree) => `${tree} was changed by the judge, so L1 keeps it as it is`;

/**
 * Each of `main` and `head` the judge changed since `listing`, its dispatch's listing, read them,
 * named as kept with `named`'s card and role, as `keptIn` names it (`R-WORK-20`), for Rigger's exit
 * and for a sweep that removes nothing. It reads only those two trees, never the rest of the
 * directory, and asks no git, which the exit cannot wait on. The listing holds them even where it
 * failed. A tree no longer there it does not name, since nothing is left to keep; one it cannot
 * read now it names without its identity.
 */
export function changedTreesKept(listing, named) {
  if (listing?.trees === undefined) return [];
  const trees = treeIdentities(listing.path);
  return JUDGE_TREES.filter((tree) => trees[tree] !== listing.trees[tree]).flatMap((tree) => {
    const at = join(listing.path, tree);
    try {
      return lstatOrAbsent(at) === undefined ? [] : [keptIn(listing.path, at, named, treeChanged(tree))];
    } catch {
      return [{ path: at, ...named, reason: treeChanged(tree) }];
    }
  });
}

/**
 * Removes a judge's leftovers from the directory `found` describes (`judgeLeftovers`), and answers
 * each path it leaves there, with `named`'s card and role and why (`R-WORK-67`). `kept.checkouts`
 * holds the git checkouts there L1 did not make, and `kept.doubts` each path L1 cannot show is no
 * checkout, with why, both by path under the directory. `kept.answered`, where given, says of a
 * leftover whether git answered for it that it is no git repository while it was unchanged, as L1
 * reads it just before the removal; where not given, every leftover outside the kept paths may go.
 * `kept.all`, where given, says why L1 keeps every leftover.
 *
 * L1 keeps each checkout and each path in doubt, everything in them, and each directory holding
 * one, and names each. Every other leftover it removes on its own, deepest first, without following
 * a symbolic link, so a plain leftover beside a kept path still goes. A directory it cannot read
 * stays, named, and so does a leftover whose removal fails or that git did not answer for, while
 * the rest goes on. Each entry the listing held directly in the directory, and still holds outside
 * a kept path, stays as it was and is named, since L1 did not make it. Where L1 keeps every
 * leftover, it names each, and each path in doubt. Where `found` answers why L1 could not read the
 * directory, it removes nothing and names the directory.
 */
export function sweepJudgeDirectory(found, named, { checkouts = new Set(), doubts = new Map(), answered, all } = {}) {
  const left = [];
  /** Names `at` once, with why. */
  const keep = (at, reason) => {
    if (!left.some((each) => each.path === at)) left.push(keptIn(found.path, at, named, reason));
  };
  if (found.reason !== undefined) {
    keep(found.path, found.reason);
    return left;
  }
  const { path, before, added, unread } = found;
  const depth = (relativePath) => relativePath.split(sep).length;
  /** Names each entry the listing held directly in the directory, still there and outside `kept`. */
  const preexisting = (kept) => {
    for (const name of [...before.keys()].filter((relativePath) => !relativePath.includes(sep)).sort()) {
      if (added.includes(name) || kept.some((at) => underRelative(name, at)) || lstatOrAbsent(join(path, name)) === undefined) continue;
      keep(join(path, name), 'was in the judge\'s directory before the dispatch began, and is no worktree L1 made there, so L1 keeps it as it is');
    }
  };
  if (all !== undefined) {
    for (const [at, why] of [...doubts].sort()) keep(at, why);
    for (const relativePath of [...added].sort()) keep(join(path, relativePath), all);
    preexisting([]);
    return left;
  }
  const kept = [...[...checkouts, ...doubts.keys()].map((at) => relative(path, at)), ...unread.keys()];
  const inKept = (relativePath) => kept.some((at) => underRelative(relativePath, at));
  const holdsKept = (relativePath) => kept.some((at) => at !== '' && at.startsWith(`${relativePath}${sep}`));
  const unanswered = new Set();
  for (const relativePath of [...added].sort((one, other) => depth(other) - depth(one) || (one < other ? -1 : 1))) {
    if (inKept(relativePath) || holdsKept(relativePath)) continue;
    const at = join(path, relativePath);
    if ([...unanswered].some((child) => child.startsWith(`${relativePath}${sep}`))) {
      unanswered.add(relativePath);
      keep(at, 'holds a path L1 keeps, so L1 keeps it');
      continue;
    }
    if (answered !== undefined && !answered(relativePath)) {
      unanswered.add(relativePath);
      keep(at, 'git did not answer, for it unchanged, that it is not a git repository, so L1 keeps it');
      continue;
    }
    try {
      if (lstatSync(at).isDirectory()) rmdirSync(at);
      else unlinkSync(at);
    } catch (error) {
      keep(at, `the leftover could not be removed: ${error.message}`);
    }
  }
  for (const checkout of [...checkouts].sort()) keep(checkout, 'is a git checkout L1 did not make there, so L1 keeps it');
  for (const [at, why] of [...doubts].sort()) keep(at, why);
  for (const [relativePath, why] of [...unread].sort()) keep(join(path, relativePath), `cannot be read, so L1 cannot tell what it holds and keeps it: ${why}`);
  const checkoutPaths = [...checkouts].map((at) => relative(path, at));
  for (const relativePath of [...added].sort()) {
    if (inKept(relativePath) || !holdsKept(relativePath)) continue;
    const holdsCheckout = checkoutPaths.some((at) => at !== '' && at.startsWith(`${relativePath}${sep}`));
    keep(join(path, relativePath), holdsCheckout ? 'holds a git checkout L1 did not make there, so L1 keeps it' : 'holds a path L1 keeps, so L1 keeps it');
  }
  preexisting(kept);
  return left;
}

/**
 * Git's answer that a directory is no git repository: that none is there or above it, exit 128 and
 * this whole diagnostic on its standard error, as L0's workspace adapter carries a failed call. A
 * copy of git's answer (`D16` rule 2), measured with git 2.54.0 on 2026-12-11 and tied to git by
 * `test/judge-leftovers.test.mjs`, whose real git gives it. Only that exit with exactly this
 * diagnostic is the answer; every other is doubt, among them "invalid gitfile format", "not a git
 * repository: <path>" for a gitfile naming no repository, a diagnostic that merely ends with this
 * one, and this one followed by more output.
 */
const NOT_A_REPOSITORY = 'fatal: not a git repository (or any of the parent directories): .git\n';

/**
 * Removes the leftovers of judge `named.role`'s dispatch from the directory `listing` listed, once
 * the dispatch has settled, and answers each path it leaves there (`sweepJudgeDirectory`), keeping
 * every path L1 is in doubt about (`R-WORK-67`).
 *
 * L1 removes a leftover only where git, asked through L0's workspace adapter over `repository`, the
 * judge's `main`, with its calls recorded through `emitter`, has answered for it that it is no git
 * repository (`NOT_A_REPOSITORY`): for a directory, asked there, and for any other path, asked in
 * the directory holding it, since git is asked in a directory. The answer counts only where that
 * directory, each added file it holds, and the judge's directory had the device and inode L1 listed
 * before and after git was asked, and the leftover itself has them just before L1 removes it. Git also answers through the
 * worktrees the repository registers, each a checkout, with or without its `.git`. Every other
 * answer is doubt, and L1 keeps the path and names it: a git that finds a working tree there, one
 * that exits with any other answer or gives none, a `.git` L1 cannot read, `main` or `head` the
 * judge changed, and a path whose device or inode changed. Where git cannot list the registrations,
 * or the judge changed `main`, through which git is asked, L1 keeps every leftover; where the
 * judge's directory changed, L1 removes nothing there and names the directory. `worktrees` makes
 * L0's adapter, as `workspaces` does, unless a test gives a stand-in.
 */
export async function judgeSwept(listing, named, repository, emitter, worktrees = workspaces) {
  const found = judgeLeftovers(listing);
  // Where L1 removes nothing, it still names each of `main` and `head` the judge changed.
  if (found.reason !== undefined) return [...sweepJudgeDirectory(found, named), ...changedTreesKept(listing, named)];
  const { path } = found;
  const doubts = new Map(found.changedTrees.map((tree) => [join(path, tree), treeChanged(tree)]));
  if (found.changedTrees.includes('main')) return sweepJudgeDirectory(found, named, { doubts, all: 'main was changed by the judge, and git is asked through it, so L1 keeps every leftover' });
  // The directory as it is then, with each of `main` and `head` the judge changed.
  const moved = () => [{ path, ...named, reason: 'the judge\'s directory changed while L1 asked git about its leftovers, so L1 removes nothing there and keeps it as it is' }, ...changedTreesKept(listing, named)];
  /** Whether the path at `relativePath`, `''` for the judge's directory, has the device and inode L1 listed, and the judge's directory too. */
  const unchanged = (relativePath = '') => {
    try {
      if (!sameFolder(folderIdentity(path), found.root)) return false;
      if (relativePath === '') return true;
      const held = lstatSync(join(path, relativePath), { bigint: true });
      const listed = found.after.get(relativePath);
      return listed !== undefined && String(held.dev) === listed.device && String(held.ino) === listed.inode;
    } catch {
      return false;
    }
  };
  const changed = 'changed while L1 asked git about it, so L1 keeps it as it is';
  try {
    if (!unchanged()) return moved();
    let registered;
    try {
      registered = await worktrees({ repository, emitter }).registered();
    } catch (error) {
      return sweepJudgeDirectory(found, named, { doubts, all: `git did not list the repository's worktrees, so L1 cannot tell which leftovers are checkouts and keeps every one: ${error.message}` });
    }
    if (!unchanged()) return moved();
    const real = realpathSync.native(path);
    const checkouts = new Set();
    for (const listed of registered) {
      const inside = withinJudge(path, real, listed);
      if (inside !== undefined) checkouts.add(inside);
    }
    const holding = (relativePath) => (found.after.get(relativePath).directory ? relativePath : (dirname(relativePath) === '.' ? '' : dirname(relativePath)));
    const answered = new Set();
    for (const directory of [...new Set(found.added.map(holding))].sort()) {
      const at = directory === '' ? path : join(path, directory);
      if ([...found.unread.keys()].some((blind) => underRelative(blind, directory === '' ? '.git' : join(directory, '.git')))) {
        doubts.set(at, 'its .git cannot be read, so L1 cannot tell whether it is a git checkout, and keeps it');
        continue;
      }
      // The directory asked about, added or already there, and each added file it holds, must be the
      // listed one at the read.
      const members = [...new Set([...(directory === '' ? [] : [directory]), ...found.added.filter((relativePath) => holding(relativePath) === directory)])];
      const shifted = () => {
        const altered = members.filter((relativePath) => !unchanged(relativePath));
        for (const relativePath of altered) doubts.set(join(path, relativePath), changed);
        return altered;
      };
      if (shifted().includes(directory)) continue;
      let top;
      try {
        top = await worktrees({ repository: at, emitter }).topLevel();
      } catch (error) {
        if (error.exit === 128 && error.stderr === NOT_A_REPOSITORY) answered.add(directory);
        else doubts.set(at, `git gave no answer that it is not a git repository, so L1 keeps it: ${error.message}`);
      }
      if (top !== undefined) {
        const inside = top === realpathSync.native(at) ? at : withinJudge(path, real, top);
        if (inside === undefined) doubts.set(at, `lies in the git working tree at ${top}, so L1 keeps it`);
        else checkouts.add(inside);
      }
      if (shifted().includes(directory)) answered.delete(directory);
      if (!unchanged()) return moved();
    }
    const unread = new Map();
    const now = pathsInFolder(path, new Map(), '', JUDGE_TREES, unread);
    for (const relativePath of new Set([...found.after.keys(), ...now.keys()])) {
      const [was, is] = [found.after.get(relativePath), now.get(relativePath)];
      if (was?.device !== is?.device || was?.inode !== is?.inode) doubts.set(join(path, relativePath), changed);
    }
    for (const [relativePath, why] of unread) if (!found.unread.has(relativePath)) doubts.set(join(path, relativePath), `could not be read once L1 had asked git, so L1 keeps it: ${why}`);
    const trees = treeIdentities(path);
    for (const tree of JUDGE_TREES) if (trees[tree] !== listing.trees[tree]) doubts.set(join(path, tree), treeChanged(tree));
    if (!unchanged()) return moved();
    return sweepJudgeDirectory(found, named, { checkouts, doubts, answered: (relativePath) => answered.has(holding(relativePath)) && unchanged(relativePath) });
  } catch (error) {
    return sweepJudgeDirectory(found, named, { doubts, all: `L1 could not sort the leftovers, so it keeps every one: ${error.message}` });
  }
}

/**
 * The first `.git` under the directory `path`, at any depth, or nothing where it holds none, read
 * in name order. No symbolic link is followed. A directory that cannot be read throws naming it,
 * since L1 cannot tell it holds no checkout, unless a `.git` comes before it in that order, and
 * nothing is changed to read it. It reads by asynchronous calls, as `walk` makes them (`walking`).
 */
async function checkoutIn(path, walk) {
  let entries;
  try {
    entries = await walk.fileCall('readdir', path, { withFileTypes: true });
  } catch (error) {
    throw new Error(`${path} cannot be read, so L1 cannot tell it holds no git checkout, and leaves it as it is: ${error.message}`, { cause: error });
  }
  const found = await inOrder(entries.sort((one, other) => (one.name < other.name ? -1 : 1)), async (entry) => {
    const at = join(path, entry.name);
    if (entry.name === '.git') return at;
    return entry.isDirectory() ? checkoutIn(at, walk) : undefined;
  });
  for (const each of found) {
    if (each.status === 'rejected') throw each.reason;
    if (each.value !== undefined) return each.value;
  }
  return undefined;
}

/**
 * Checks what is at a judge's directory, `path`, against `R-WORK-20` to `R-WORK-23`, making no git
 * call that writes, so a refusal changes nothing: no ref, no object, no file. It runs before any
 * fetch for that reason. It hands back the directory's real path, whether anything is there, the
 * worktrees in it, and the registrations L1 must unlock first.
 *
 * Nothing there passes. Otherwise the path must be a directory, not a symbolic link, and L1 asks
 * these in order, so the answer never depends on the order its entries are listed in (the
 * architect's rulings on #1727):
 *
 * 1. Git lists no worktree at or inside it locked with a reason other than `ADDING`, the one Rigger's
 *    own `git worktree add` writes while it makes one (#423's ruling 9). Any other is a person's lock,
 *    which `blocksDone` says keeps a merged card where it is.
 * 2. Where `only` names the entries L1 makes there, as it does for a judge's directory, it holds no
 *    entry of any other name, whatever that entry is.
 * 3. Everything in it is a directory L0 finds a linked worktree of the repository, which git lists at
 *    a detached commit; neither the path nor anything inside it, by real path, is the worktree git
 *    reports for `repository`, the worktree L1 was handed; and git lists no other worktree of the
 *    repository inside it. A registration inside it whose directory is gone passes where it is
 *    unlocked, which the make's prune forgets, or detached and locked with `ADDING`, which L1 unlocks.
 * 4. Where `only` names those entries, `record`, the event record, shows that L1 made each one
 *    there (`shownMade`).
 *
 * Anything else fails naming the path, as does a path whose real path or contents L1 cannot read,
 * since L1 cannot tell what is there.
 *
 * A path git lists that L1 cannot resolve, as a tree made a link to itself, hides none of these
 * answers (the architect's eighth and ninth rulings on #1727). It is taken by where it stands. One
 * that leads nowhere, as `LEADS_NOWHERE` says, is another worktree where it stands inside the
 * directory, and otherwise lies nowhere. Any other, where nothing else answers, has its failed read
 * thrown, and where a person locked it, `blocksDone` is set on any refusal, since L1 cannot tell
 * where it lies. One `hiddenLeftover` names under `scratch` is passed over.
 *
 * Every path is compared by the file system's own real path, `realpath(3)`, on both sides, since
 * git keeps the spelling a worktree was added through and a volume that folds case answers to
 * either.
 */
export async function judgeChecked({ adapter, path, repository, only, record: readRecord, scratch }) {
  const personLocked = (record) => record.locked !== undefined && record.locked !== ADDING;
  const unplaced = (record) => record.unread !== undefined && !LEADS_NOWHERE.includes(record.unread.code);
  let listed = [];
  const leaves = (why, blocksDone = listed.some((record) => unplaced(record) && personLocked(record))) => Object.assign(replacementRefused(`${path} ${why}, so L1 leaves it as it is`), { blocksDone });
  const there = lstatOrAbsent(path);
  if (there !== undefined && !there.isDirectory()) throw leaves('is not a directory');
  const own = readOr(`${path} cannot be read at ${path}`, () => nearestReal(path));
  const names = there === undefined ? [] : readOr(`${path} cannot be read`, () => readdirSync(own)).sort();
  const inside = (at) => at !== own && underOrAt(at, own);
  const handed = realpathSync.native(await adapter.topLevel());
  listed = (await adapter.listing()).filter(({ at }) => !hiddenLeftover(at, scratch, path)).map((record) => {
    let unread;
    return { ...record, real: nearestReal(record.at, (error) => { unread ??= error; }), unread };
  });
  const trees = [];
  const unlocking = [];
  const locked = (record) => leaves(`holds ${record.at}, a worktree of the repository locked with the reason ${JSON.stringify(record.locked)}`, true);
  /** Adds `record`'s worktree to those L1 unlocks where `ADDING` locks it, failing where it is not detached, as no add of L1's leaves one. */
  const lockOf = (record) => {
    if (record.locked === undefined) return;
    if (!record.detached) throw locked(record);
    unlocking.push(record.at);
  };
  const holdsHanded = () => leaves(`holds the worktree L1 was handed as the repository, at ${repository}`);
  /** What git lists of the worktree at `tree`, an entry of the directory, failing where it is no detached worktree of the repository. */
  const registrationOf = async (tree) => {
    if (!lstatSync(tree).isDirectory() || !(await adapter.isWorktree(tree))) throw leaves(`holds ${tree}, which is not a worktree of the repository`);
    const record = listed.find((each) => each.real === tree);
    if (record === undefined) throw leaves(`holds ${tree}, a worktree where git lists no worktree of the repository`);
    if (!record.detached) throw leaves(`holds ${tree}, a worktree of the repository on the branch ${record.branch}, not at a detached commit`);
    return record;
  };
  const held = listed.find((record) => (record.real === own || inside(record.real)) && personLocked(record));
  if (held !== undefined) throw locked(held);
  // A judge's directory holds only the worktrees L1 makes there, so anything else there stays, a
  // worktree a judge added among them included (`R-WORK-67`).
  const other = only === undefined ? undefined : names.find((name) => !only.includes(name));
  if (other !== undefined) {
    const at = join(own, other);
    if (handed === own || underOrAt(handed, at)) throw holdsHanded();
    await registrationOf(at);
    throw leaves(`holds ${at}, a worktree of the repository that L1 did not make there`);
  }
  if (handed === own || inside(handed)) throw holdsHanded();
  for (const name of names) {
    const tree = join(own, name);
    lockOf(await registrationOf(tree));
    trees.push(tree);
  }
  for (const record of listed.filter((each) => !unplaced(each) && inside(each.real) && !trees.includes(each.real))) {
    if (present(record.real)) throw leaves(`holds another worktree of the repository, at ${record.at}`);
    lockOf(record);
  }
  if (only !== undefined && names.length > 0) shownMade({ path, real: own, names, record: readRecord, leaves });
  const hidden = listed.find(unplaced);
  if (hidden) readOr(`${path} cannot be read at ${hidden.at}`, () => { throw hidden.unread; });
  return { real: own, present: there !== undefined, trees, unlocking };
}

/**
 * Fails, as `leaves` words it, unless the event record shows that L1 made each of `names`, the trees
 * in the judge's directory `path`, whose real path is `real` (`R-WORK-67`; the architect's rulings on
 * #1727). The latest `workspace.making` or `workspace.made` for that real path decides. After a
 * `workspace.making`, which L1 records with nothing at the path and before any judge can run there,
 * the trees are ones that make left. After a `workspace.made`, each tree must have the identity that
 * event holds a digest of. `record` answers the record's events; a caller that hands none shows
 * nothing.
 *
 * A record that cannot be read, or a tree whose identity cannot be, is a check L1 cannot make, which
 * `blocksDone` says keeps a merged card where it is, and it answers before any comparison does.
 */
function shownMade({ path, real, names, record, leaves }) {
  const holding = (trees) => `holds ${trees.map((tree) => join(path, tree)).join(' and ')}`;
  if (record === undefined) throw leaves(`${holding(names)}, and L1 was handed no event record to show that it made what is there`);
  let latest;
  try {
    latest = record().findLast((event) => event.layer === 'L1' && ['workspace.making', 'workspace.made'].includes(event.event) && event.path === real);
  } catch (error) {
    throw leaves(`${holding(names)}, and the event record, which would show whether L1 made what is there, cannot be read: ${error.message}`, true);
  }
  if (latest === undefined) throw leaves(`${holding(names)}, and the event record holds no make of that directory`);
  if (latest.event === 'workspace.making') return;
  const digests = latest.identities ?? {};
  const now = Object.fromEntries(names.filter((tree) => digests[tree] !== undefined).map((tree) => {
    try {
      return [tree, treeDigest(join(path, tree))];
    } catch (error) {
      throw leaves(`${holding([tree])}, which L1 cannot read to tell whether it made it: ${error.message}`, true);
    }
  }));
  const unidentified = names.filter((tree) => digests[tree] === undefined);
  if (unidentified.length > 0) throw leaves(`${holding(unidentified)}, and the event record does not identify what L1 made there`);
  const changed = names.filter((tree) => now[tree] !== digests[tree]);
  if (changed.length > 0) throw leaves(`${holding(changed)}, not what L1 made there`);
}

/**
 * Clears the judge's directory `judgeChecked` passed: unlocks each registration it named, then
 * makes the directory removable, as `writable` says, and removes each worktree in it and the
 * directory itself.
 */
async function judgeCleared(adapter, { real, present: there, trees, unlocking }) {
  for (const tree of unlocking) await adapter.unlock(tree);
  if (!there) return;
  writable(real);
  for (const tree of trees) await adapter.remove(tree);
  rmdirSync(real);
}

/**
 * Clears card `card`'s workspace path, `path`, for a workspace on `branch`, under the replace rule
 * above, and hands back the real path of the workspace it removed, or nothing where none was there.
 *
 * Every path is compared by the file system's own real path, `realpath(3)`, as L0's checks compare
 * them, since the root reaches L1 in whatever case its caller spelled it and git prints paths in
 * the case the disk holds. A worktree `hiddenLeftover` names under `scratch` lies outside the workspace.
 * `beforeRemove` makes its caller's own checks, and `keep` runs once nothing is left that can refuse.
 */
async function cleared({ adapter, card, branch, path, repository, scratch }, beforeRemove = async () => {}, keep = async () => {}) {
  if (!present(path)) {
    await beforeRemove();
    await unlockedIfAdding(adapter, path, branch);
    await keep();
    return undefined;
  }
  const { real } = await workspaceChecked({ adapter, card, branch, path, repository, scratch });
  await beforeRemove();
  await unlockedIfAdding(adapter, path, branch);
  await keep();
  writable(real);
  await adapter.remove(real);
  // A workspace named through a symbolic link leaves the link behind, pointing at nothing.
  if (present(path)) unlinkSync(path);
  return real;
}

/** Checks what is at card `card`'s workspace path against the replace rule, changing nothing, and answers its real path and the reason it is `locked`. */
async function workspaceChecked({ adapter, card, branch, path, repository, scratch }) {
  if (!(await adapter.isWorktree(path))) {
    throw replacementRefused(`${path} holds something that is not a workspace of the repository at ${repository}, so L1 leaves it as it is`, 'R-WORK-14');
  }
  const real = realpathSync.native(path);
  if (real === (await adapter.topLevel())) {
    throw replacementRefused(`${path} is the worktree L1 was handed as the repository, at ${repository}, so L1 leaves it as it is`, 'R-WORK-16');
  }
  const held = await adapter.registration(real);
  if (held?.branch !== branch) {
    const holding = held?.detached ? 'a detached HEAD' : `the branch ${held?.branch}`;
    throw replacementRefused(`${path} is a worktree of the repository holding ${holding}, not card #${card}'s branch ${branch}, so L1 leaves it as it is`, 'R-WORK-15');
  }
  const nested = (await adapter.registered()).find((listed) => !hiddenLeftover(listed, scratch, path) && within(path, real, listed));
  if (nested !== undefined) {
    throw replacementRefused(`${path} holds another worktree of the repository, at ${nested}, so L1 leaves it as it is`, 'R-WORK-17');
  }
  return { real, locked: held.locked };
}

/**
 * How long, in milliseconds, L1 takes at most over one emptying, its wait for git and its checks
 * included. A judgment, whose premise `ARCHITECTURE.md`, "A directory Rigger has finished with",
 * records.
 */
export const EMPTYING_BOUND = 120_000;

/**
 * Empties the directory Rigger has finished with (`R-WORK-80`; `ARCHITECTURE.md`, "A directory
 * Rigger has finished with"): judge `role`'s of card `card`, or, with no `role`, the card's
 * workspace, whose pull request's head L2 read as `head` and whose maker ran on `provider`. Its
 * events name `dispatch`, whose end finished with the directory. It deletes everything in each
 * worktree there but its `.git`, and asks git for no removal, so the replace rule passes what is left
 * as it passed the whole.
 *
 * It changes nothing until every check has passed: `escalated`, L2's latest answer on the card's
 * escalation label, and `unread`, whether a later read of it failed, are not true; the record of
 * process groups in `state` holds no process that may stand there; the replace rule passes the path,
 * no link is there and nothing is locked; and a workspace holds no submodule, no `.git` but its own
 * file, and no work the pull request lacks. A read git warned at is no answer. `files` is the file
 * system it reads and deletes through.
 *
 * It answers within `EMPTYING_BOUND`, and never rejects, since nothing about an emptying changes what
 * Rigger does next. A directory kept, or left partly emptied, is answered in `left`, with why, and
 * recorded as `workspace.left`; one emptied is recorded as `workspace.emptied`; nothing at the path
 * is neither. Each event the sink refused is answered in `unrecorded`.
 */
export async function emptyDirectory({ host, state, root, topic, card, role, dispatch, head, provider, escalated, unread, repository, sink, record, readTimeout, files = promises }) {
  const name = topicFor(topic, card);
  const path = role === undefined ? join(root, name) : join(root, 'judges', name, role);
  const unrecorded = [];
  const noting = notingIn(sink, { card, role, dispatch }, unrecorded);
  const named = { path, ...(role === undefined ? {} : { role }) };
  const stop = { aborted: false };
  const work = async () => {
    const there = lstatOrAbsent(path);
    if (there === undefined) return 'absent';
    if (!there.isDirectory()) throw notDirectory(path, there);
    if (escalated) throw new Error(`card #${card} carries the escalation label`);
    if (unread) throw new Error(`the latest read of card #${card}'s labels failed`);
    const inside = (at) => at !== undefined && underOrAt(nearestReal(at), nearestReal(path));
    const held = entriesHeld(state, ({ workspace, unread = [] }) => inside(workspace) || unread.some(({ directory }) => inside(directory)), { host, readTimeout });
    if (held !== undefined) throw new Error(held);
    // Past the bound no git call waiting in L0's queue starts, and one at work ends by its own timeout.
    const adapter = workspaces({ host, repository, emitter: noting('L0'), timeout: EMPTYING_BOUND, rejectFailedChecks: true, rejectWarnings: true, stopping: { signal: stop, recorded: (start) => start({}) } });
    const asked = { adapter, path, repository, scratch: join(root, 'scratch') };
    let trees;
    if (role === undefined) {
      const { real, locked } = await workspaceChecked({ ...asked, card, branch: name });
      if (locked !== undefined) throw new Error(`${path} is locked with the reason ${JSON.stringify(locked)}`);
      // Found before git is asked for more, since git's status goes into a submodule.
      const other = (await adapter.submodules(real))[0] ?? await nestedGit(real, { files, stop });
      if (other !== undefined) throw new Error(`it holds a submodule, or a \`.git\` L1 cannot vouch for, at ${other}`);
      const lacking = workLacking(await adapter.workspaceContents(real, name), head, ADAPTERS[provider]?.TMPDIR_NAME);
      if (lacking.length > 0) throw new Error(`it holds work the pull request lacks: ${lacking.join('; ')}`);
      trees = [real];
    } else {
      const found = await judgeChecked({ ...asked, only: JUDGE_TREES, record });
      if (found.unlocking.length > 0) throw new Error(`${found.unlocking.join(' and ')} is locked with the reason ${JSON.stringify(ADDING)}`);
      trees = found.trees;
    }
    const failures = [];
    for (const tree of trees) await emptied(tree, { files, stop, failures });
    if (failures.length > 0) throw new Error(`${failures[0]}${failures.length > 1 ? `, and ${failures.length - 1} more` : ''}`);
    return 'emptied';
  };
  const late = Promise.withResolvers();
  const cancel = whenElapsed(EMPTYING_BOUND, () => {
    stop.aborted = true;
    late.resolve({ reason: `the time L1 gives an emptying, ${EMPTYING_BOUND} ms, ran out` });
  }, host?.clock);
  const { outcome, reason } = await Promise.race([late.promise, work().then((ended) => ({ outcome: ended }), (failure) => ({ reason: failure.message }))]);
  cancel();
  if (outcome === 'emptied') noting('L1').emit('workspace.emptied', named);
  if (reason !== undefined) noting('L1').emit('workspace.left', { ...named, reason });
  return { left: reason === undefined ? [] : [{ card, ...named, reason }], unrecorded };
}

/** L1's emptying of a directory Rigger has finished with, as the verb hands it to L3: `emptyDirectory`, over what the verb holds. */
export const emptyingHandle = (held) => (finished) => emptyDirectory({ ...held, ...finished });

/** The first path in worktree `tree` named `.git`, in any case, but the worktree's own file, relative to `tree`, or nothing. It follows no link, and rejects where a directory cannot be read. */
async function nestedGit(tree, asked, below = '') {
  const { files, stop, passed = [] } = asked;
  for (const entry of await files.readdir(join(tree, below), { withFileTypes: true })) {
    if (stop.aborted) throw new Error(`the reading of ${tree} was stopped`);
    const path = join(below, entry.name);
    if (passed.includes(path)) continue;
    // A volume that tells case apart may hold another beside the worktree's own, which is a file.
    if (entry.name.toLowerCase() === '.git' && (path !== '.git' || !entry.isFile())) return path;
    const found = entry.isDirectory() ? await nestedGit(tree, asked, path) : undefined;
    if (found !== undefined) return found;
  }
}

/** Why a workspace L0 read as `held` has work the pull request at `head` lacks, one reason each, untracked files under the CLI's own directory `temporary` left out. */
function workLacking({ tip, changed, untracked }, head, temporary) {
  const found = [...new Set([...changed, ...untracked.filter((file) => temporary === undefined || !file.startsWith(`${temporary}/`))])];
  return [
    ...(tip === head ? [] : [`its tip is ${tip}, not the pull request's head ${head}`]),
    ...(found.length === 0 ? [] : [`uncommitted or untracked files ${found.slice(0, 3).join(', ')}${found.length > 3 ? ` and ${found.length - 3} more` : ''}`]),
  ];
}

/**
 * Deletes everything in the worktree `tree` but its `.git`, through asynchronous calls so that
 * nothing else in the process waits, and adds to `failures` each path that would not go, with why.
 * It follows no symbolic link, makes a directory owner-writable only where it is not, and passes
 * over whatever is on another volume. It starts no change once `stop` has aborted, and rejects.
 *
 * In each directory a `.gitignore` goes last, and stays where anything beside or below it does. So
 * whatever an emptying that stops partway leaves is matched as before, and the look for closed cards'
 * directories takes none of it for a person's file (`R-WORK-85`).
 */
async function emptied(tree, { files, stop, failures }) {
  const top = await files.lstat(tree);
  if (!top.isDirectory()) throw new Error(`${tree} is not a directory`);
  const changing = async (change) => {
    if (stop.aborted) throw new Error(`the emptying of ${tree} was stopped`);
    await change();
  };
  /** Whether `name` is one git reads ignore rules from, in any case, since a volume may fold case. */
  const ignores = (name) => name.toLowerCase() === '.gitignore';
  /** Deletes what is at `path` and answers whether it is gone. */
  const gone = async (path) => {
    try {
      const there = await files.lstat(path);
      if (there.dev !== top.dev) throw new Error(`${path} is on another volume`);
      if (!there.isDirectory()) await changing(() => files.unlink(path));
      else {
        if ((there.mode & 0o700) !== 0o700) await changing(() => files.chmod(path, there.mode | 0o700));
        let whole = true;
        for (const each of (await files.readdir(path)).sort((one, other) => ignores(one) - ignores(other))) {
          // The worktree's own .git, by its name: a hard link to it is another entry, and goes.
          if (path === tree && each === '.git') continue;
          whole = (whole || !ignores(each)) && (await gone(join(path, each))) && whole;
        }
        if (path === tree || !whole) return false;
        await changing(() => files.rmdir(path));
      }
      return true;
    } catch (error) {
      if (stop.aborted) throw error;
      if (error.code === 'ENOENT') return true;
      failures.push(error.message);
      return false;
    }
  };
  await gone(tree);
  const rest = (await files.readdir(tree)).length - 1;
  if (rest > 0 && failures.length === 0) failures.push(`${tree} still holds ${rest} of its entries`);
}

/**
 * Records L1's `event` of card `card`, with `fields`, through `events`, or, where the sink refuses
 * it, rejects with an `EVENT_REFUSED` failure naming the event as unrecorded, carrying it in
 * `unrecorded` as L0's and L1's other refusals do.
 */
function recorded(events, card, event, fields) {
  try {
    events.emit(event, fields);
  } catch (cause) {
    const failure = new Error(`the sink refused L1's ${event} of card #${card} ${JSON.stringify(fields)}, so it went unrecorded: ${cause.message}`, { cause });
    throw Object.assign(failure, { code: EVENT_REFUSED, unrecorded: [{ event, ...fields, cause }] });
  }
}

/**
 * Builds L1's workspace handle over `root` and `topic` for the repository at `repository`: the
 * function L3 is handed. It makes from main with the card alone, or from the card's forge line
 * when also handed the head L2 read, as `makeWorkspace` does (the architect's ruling 5, P4, on #423).
 * Its `tip` method reads the line's checked-out commit after a continuing maker exits. `keeping` is
 * handed each set of commits a make keeps, as `makeWorkspace` says.
 *
 * Building it asks L0 whether git accepts the name the topic derives for card 1 as a literal
 * branch name, and rejects naming the topic and why where it does not, before any directory is
 * made. That is a fast refusal of a topic bad for every card, not the guard: `@{-1}` and `@{-3}`
 * name different previous checkouts, so card 1's answer does not stand for card 3's, and every
 * attempt asks again about its own name before any git call that changes a ref or a directory
 * (ruling 6, Q-B, as the architect's ruling 9 on #423 corrects it).
 */
export async function workspaceHandle({ host, root, topic, repository, sink, keeping }) {
  const name = topicFor(topic, 1);
  const { accepted, why } = await workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0' }) }).acceptsBranch(name);
  if (!accepted) throw new Error(`the worktree topic \`${topic}\` derives ${name} for card #1, which git refuses as a branch name: ${why}`);
  const handle = (card, head) => makeWorkspace({ host, root, topic, card, head, repository, sink, keeping });
  handle.tip = ({ card, dispatch, path, branch }) => readWorkspaceTip({ host, card, dispatch, path, branch, repository, sink });
  handle.left = ({ card, dispatch, path, branch, start }) => readWorkspaceLeft({ host, card, dispatch, path, branch, start, repository, sink });
  return handle;
}

/**
 * Builds L1's make of a judge's directory over `root` and `topic` for the repository at
 * `repository`: the function L3 is handed as `judgeDirectory`, which makes judge `role`'s directory
 * of card `card` at the head commit `head`, as `makeJudgeDirectory` does (the architect's ruling 4's
 * addendum on #467), handed `record`, the verb's read of the event record.
 */
export const judgeDirectoryHandle = ({ host, root, topic, repository, sink, record }) => (card, role, head) => makeJudgeDirectory({ host, root, topic, card, role, head, repository, sink, record });

/** The escalation-directory make L3 receives from the verb. */
export const escalationDirectoryHandle = ({ host, root, topic, repository, sink }) => (card, role, head) => makeEscalationDirectory({ host, root, topic, card, role, head, repository, sink });

/**
 * Removes a card's directories under their replace rules. `record` answers the events of the event
 * record, as `makeJudgeDirectory` is handed it, for the rule on a judge's directory.
 */
export async function removeCardDirectories({ host, root, topic, card, repository, sink, timeout, record, files = promises }) {
  if (!isAbsolute(root)) throw new Error(`the root ${root} is not an absolute path`);
  const name = topicFor(topic, card);
  const events = sink.emitter({ layer: 'L1', card });
  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card }), timeout, rejectFailedChecks: true, spared: (at) => hiddenLeftover(at, join(root, 'scratch')) });
  const failures = [];
  const left = (path, reason, role) => recorded(events, card, 'workspace.left', { path, reason, ...(role === undefined ? {} : { role }) });
  const removed = (path, role) => recorded(events, card, 'workspace.removed', { path, ...(role === undefined ? {} : { role }) });
  /** Only a completed rule's refusal leaves Done unblocked; an unread check or failed removal blocks it. */
  const attempt = async (path, role, work) => {
    let begun = false;
    try {
      const gone = await work(() => { begun = true; });
      if (gone) removed(typeof gone === 'string' ? gone : path, role);
    } catch (failure) {
      if (failure.code === EVENT_REFUSED) throw failure;
      left(path, failure.message, role);
      if (begun || failure.blocksDone || failure.code !== 'REPLACEMENT_REFUSED') failures.push(failure);
    }
  };
  const workspace = join(root, name);
  await attempt(workspace, undefined, async (begin) => {
    const held = await adapter.registration(workspace);
    if (held?.locked !== undefined && held.locked !== ADDING) throw Object.assign(new Error(`${workspace} is locked with the reason ${JSON.stringify(held.locked)}`), { blocksDone: true });
    return cleared({ adapter, card, branch: name, path: workspace, repository }, begin);
  });
  /** Removes each disk entry under one topic, then the topic directory once safely empty. */
  const children = async (kind, remove, roleAt = (path, name) => name) => {
    const parent = join(root, kind);
    const base = join(parent, name);
    let names;
    try {
      const above = lstatOrAbsent(parent);
      if (above === undefined) return;
      if (!above.isDirectory()) throw notDirectory(parent, above);
      const there = lstatOrAbsent(base);
      if (there === undefined) return;
      if (!there.isDirectory()) throw notDirectory(base, there);
      names = readdirSync(base).sort();
    } catch (failure) {
      left(base, failure.message);
      if (failure.code !== 'REPLACEMENT_REFUSED') failures.push(failure);
      return;
    }
    for (const each of names) {
      const path = join(base, each);
      const role = roleAt(path, each);
      await attempt(path, role, (begin) => remove({ path, base, role, begin }));
    }
    try {
      if (readdirSync(base).length > 0) {
        left(base, `${base} is not empty`);
        return;
      }
      rmdirSync(base);
      removed(base);
    } catch (failure) {
      if (failure.code === EVENT_REFUSED) throw failure;
      left(base, failure.message);
      failures.push(failure);
    }
  };
  const removeDetached = async ({ path, begin, only }) => {
    const found = await judgeChecked({ adapter, path, repository, only, record });
    if (!found.present) return false;
    begin();
    await judgeCleared(adapter, found);
    return true;
  };
  await children('judges', (entry) => removeDetached({ ...entry, only: JUDGE_TREES }));
  await children('escalations', removeDetached);
  /** The role of the scratch directory at `path`, named `name`: its make's, or its name where that is a role's, from before each dispatch had its own. */
  const roleAt = (path, name) => madeAt(path, record)?.role ?? (/^[0-9a-f]{8,}$/.test(name) ? undefined : name);
  await children('scratch', async ({ path, base, begin }) => {
    // A removal in this process is removing it, and answers for it. Otherwise this one marks it,
    // with no await between the check and the mark, as `removeScratch` does.
    const real = join(nearestReal(base, () => {}), basename(path));
    if (removing.has(real)) return false;
    removing.add(real);
    try {
      const walk = walking(files, () => false);
      const there = await scratchReplaceable({ base, path, repository, adapter, walk });
      if (!there) return false;
      begin();
      const remaining = [];
      if (!await deleted(path, remaining, { ...walk, device: lstatSync(base, { bigint: true }).dev })) {
        throw new Error(`L1 could not remove all of ${path}: ${remaining.map((each) => `${each.path}: ${each.reason}`).join('; ')}`);
      }
      return true;
    } finally {
      removing.delete(real);
    }
  }, roleAt);
  for (const kind of ['judges', 'escalations']) {
    const parentPath = join(root, kind);
    const topicPath = join(parentPath, name);
    try {
      const parent = lstatOrAbsent(parentPath);
      if (parent !== undefined && !parent.isDirectory()) continue;
      const topicDirectory = lstatOrAbsent(topicPath);
      if ((parent === undefined || parent.isDirectory()) && (topicDirectory === undefined || topicDirectory.isDirectory())) {
        const base = nearestReal(topicPath);
        for (const record of await adapter.listing()) {
          if (record.locked === undefined || lstatOrAbsent(record.at) !== undefined) continue;
          const at = nearestReal(record.at);
          if (!underOrAt(at, base) || at === base) continue;
          const role = relative(base, at).split(sep)[0];
          if (record.detached && record.locked === ADDING) {
            await adapter.unlock(record.at);
            continue;
          }
          const failure = new Error(`${record.at} is registered with a person's lock, ${JSON.stringify(record.locked)}`);
          left(record.at, failure.message, role);
          failures.push(failure);
        }
      }
    } catch (failure) {
      if (failure.code === EVENT_REFUSED) throw failure;
      left(topicPath, `git could not inspect gone ${kind} worktrees: ${failure.message}`);
      failures.push(failure);
    }
  }
  try {
    await adapter.prune();
  } catch (failure) {
    if (failure.code === EVENT_REFUSED) throw failure;
    left(workspace, `git could not prune gone worktree registrations: ${failure.message}`);
    failures.push(failure);
  }
  if (failures.length > 0) throw new AggregateError(failures, `L1 could not remove all directories of card #${card}`);
}

/** The names directly in the directory at `path`, or none where there is no directory there. */
const namesIn = (path) => (statSync(path, { throwIfNoEntry: false })?.isDirectory() ? readdirSync(path) : []);

/** The directories under the worktree root that hold `R-WORK-35`'s directories of a card, beside its workspace. */
const HOLDING = ['judges', 'escalations', 'scratch'];

/** Every card `topic` names a directory for under the worktree root `root`, whichever run made it, lowest first. */
export function cardsWithDirectories({ root, topic }) {
  return [...new Set(['', ...HOLDING].flatMap((kind) => namesIn(join(root, kind))).map((name) => cardOfBranch(topic, name)).filter((card) => card !== null))].sort((one, other) => one - other);
}

/** Each directory there of the card `name` names under `root`: its workspace, each topic directory, and what that holds, where L1 can list it. */
function cardDirectories(root, name) {
  return [...[join(root, name)].filter(present), ...HOLDING.flatMap((kind) => {
    const base = join(root, kind, name);
    try { return present(base) ? [base, ...namesIn(base).map((each) => join(base, each))] : []; } catch { return [base]; }
  })];
}

/** The file a maker's instruction has it write its escalation note to, in the directory its session starts in. */
const ESCALATION_NOTE = '.rigger-escalation.md';

/** Each directory, in the one a session starts in, an agent CLI is set to write its temporary files in. */
const temporaryNames = () => Object.values(ADAPTERS).map((adapted) => adapted.TMPDIR_NAME).filter(Boolean);

/** Whether `file`, untracked in a workspace, is the maker's escalation note or a file in an agent CLI's temporary directory, so no work of the card's. */
const riggerWrote = (file) => file === ESCALATION_NOTE || temporaryNames().some((each) => file.startsWith(`${each}/`));

/**
 * Why L1 keeps every directory of card `card`, a closed one, or nothing where it may remove them
 * (`ARCHITECTURE.md`, "A closed card's directories"). It asks in that section's order, changes
 * nothing, and throws where a check cannot be made, which keeps them too. The replace rule is not one
 * of its checks: the removal asks it, and keeps alone a path it refuses.
 */
async function keptWhole({ host, state, root, name, card, repository, sink, record, timeout, readTimeout }) {
  const directories = cardDirectories(root, name);
  const inside = (at) => at !== undefined && directories.some((directory) => underOrAt(nearestReal(at), nearestReal(directory)));
  const held = entriesHeld(state, (entry) => entry.card === card || inside(entry.workspace) || inside(entry.scratch?.path) || (entry.unread ?? []).some(({ directory }) => inside(directory)), { host, readTimeout });
  if (held !== undefined) return held;
  const busy = await directoriesInUse(directories.filter((directory) => statSync(directory, { throwIfNoEntry: false })?.isDirectory()), { host, readTimeout });
  if (busy.length > 0) return `a process works in ${busy.join(' and ')}`;
  const workspace = join(root, name);
  const real = present(workspace) ? realpathSync.native(workspace) : undefined;
  // Read with no workspace there too, since an unreadable record keeps what is left. An event's path is
  // compared as recorded: resolving it now could lead through a link made since.
  const made = record().findLast((event) => event.layer === 'L1' && event.role === undefined && ['workspace.made', 'workspace.removed'].includes(event.event) && event.path === real);
  if (real === undefined) return undefined;
  if (made?.event !== 'workspace.made') return `Rigger's event record does not show that it made the workspace at ${workspace}`;
  // Git writes a worktree's `.git` file as it makes the worktree, and L1 records the make after that, so
  // a younger one is another's. A time that cannot be read keeps it; a missing `.git` is refused below.
  if (!(Math.floor(lstatSync(join(real, '.git'), { throwIfNoEntry: false })?.mtimeMs ?? 0) <= Date.parse(made.ts))) return `the .git file of ${workspace} is younger than Rigger's record of making it, so another may have made what is there`;
  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card }), timeout, rejectFailedChecks: true, rejectWarnings: true, spared: (at) => hiddenLeftover(at, join(root, 'scratch')) });
  if (!(await adapter.isWorktree(real))) return `${workspace} is not a worktree of the repository, so L1 cannot read what it holds`;
  const temporary = temporaryNames();
  // Found before git is asked for more, since git's status goes into a submodule.
  const other = (await adapter.submodules(real))[0] ?? await nestedGit(real, { files: promises, stop: {}, passed: temporary });
  if (other !== undefined) return `${workspace} holds a submodule, or a \`.git\` L1 cannot vouch for, at ${other}`;
  const { changed, untracked } = await adapter.workspaceContents(real, (await adapter.registration(real))?.branch);
  const work = [...changed.filter((file) => present(join(real, file))), ...untracked.filter((file) => !riggerWrote(file))];
  return work.length === 0 ? undefined : `${workspace} holds uncommitted or untracked files ${[...new Set(work)].slice(0, 3).join(', ')}`;
}

/**
 * Removes the directories of card `card`, whose issue L3 read as closed, unless one of `keptWhole`'s
 * checks keeps them all (`R-WORK-85`), and answers each path left as `left`, with why. It removes
 * through `removeCardDirectories`, whose rules keep a path alone. It never rejects, since no card's
 * work turns on it. What a refused event left unsaid, in the checks too, is answered as `unrecorded`.
 */
export async function removeClosedCard(options) {
  const { root, topic, card, sink } = options;
  const name = topicFor(topic, card);
  const left = [];
  let unrecorded;
  /** Names, with `reason`, each of the card's directories not yet named. */
  const keep = (reason) => left.push(...cardDirectories(root, name).filter((path) => !left.some((each) => each.path === path)).map((path) => ({ path, reason })));
  /** `sink`, keeping each path the removal records as left, whether or not the sink takes the record. */
  const noting = { emitter: (context, events = sink.emitter(context)) => ({ emit: (event, fields) => { if (event === 'workspace.left') left.push({ path: fields.path, reason: fields.reason }); events.emit(event, fields); } }) };
  try {
    const why = await keptWhole({ ...options, name }).catch((failure) => { if (failure.code === EVENT_REFUSED) throw failure; return `L1 could not check what the card's directories hold: ${failure.message}`; });
    if (why !== undefined) keep(why);
    else await removeCardDirectories({ ...options, sink: noting });
  } catch (failure) {
    if (failure.code === EVENT_REFUSED) unrecorded = failure.message;
    if (left.length === 0 || unrecorded !== undefined) keep(failure.message);
  }
  // A topic directory kept only for what it holds is not named beside that.
  return { left: left.filter(({ path }) => !left.some((each) => each.path !== path && underOrAt(each.path, path))), unrecorded };
}

/** L1's look for closed cards' directories, as the verb hands it to L3, over what the verb holds. */
export const closedCardsHandle = (held) => ({ list: () => cardsWithDirectories(held), remove: (card) => removeClosedCard({ ...held, card }) });

/**
 * Takes away the lock on a registration at `path`, its directory there or gone, where git lists it
 * on exactly `branch` and locked with `ADDING`, the reason `git worktree add` writes while it makes a
 * worktree: what an engine killed during that command leaves, which fails every later attempt
 * until unlocked (the architect's ruling 9 on #423, observation 6, which #2012 widens). L0's
 * `unlock` refuses while the add that took the lock could be at work.
 * Locked on another branch, or with another reason, a person's lock, it fails the attempt naming
 * the path and the reason, and changes nothing.
 */
async function unlockedIfAdding(adapter, path, branch) {
  const held = await adapter.registration(path);
  if (held?.locked === undefined) return;
  if (held.branch !== branch || held.locked !== ADDING) {
    const on = held.detached ? 'a detached HEAD' : `the branch ${held.branch}`;
    throw new Error(`${path} is registered as a worktree on ${on}, locked with the reason ${JSON.stringify(held.locked)}, so L1 leaves its lock in place`);
  }
  await adapter.unlock(path);
}

/**
 * Makes `path` and every directory under it owner-readable, -writable and -searchable, `u+rwx`,
 * each before descending into it, so that `git worktree remove --force` can delete what an attempt
 * left. Removing an entry needs write and search permission on its parent directory, not on the
 * entry, so no file's mode is changed, and a hard link to a file outside the workspace keeps its
 * mode. A symbolic link is not followed. Git otherwise drops the registration and then fails to
 * delete the directory, exiting 255 with `failed to delete '<path>': Permission denied` (measured
 * with git 2.54.0, j448-10), and every later attempt refuses the plain directory left behind.
 * Called only once the card's own workspace has passed the replace rule.
 */
function writable(path) {
  const held = lstatSync(path);
  if (!held.isDirectory()) return;
  chmodSync(path, held.mode | 0o700);
  for (const name of readdirSync(path)) writable(join(path, name));
}

/**
 * Whether the worktree git lists at `listed` lies inside the card's workspace at `path`, whose real
 * path is `real`, compared by the file system's own real path, `realpath(3)`, whatever spelling git
 * lists it under. On a volume that folds case, Node's JavaScript `realpathSync` keeps the case it
 * was handed, so two spellings of one directory would compare as two.
 *
 * A worktree reached only through a symbolic link inside the workspace lies where the link points,
 * and a registration whose path leads nowhere, as `LEADS_NOWHERE` says, has no real path and lies
 * nowhere. Any other failure to resolve it, such as a directory on the way that cannot be searched,
 * fails the attempt naming the path, since L1 cannot tell that it lies outside.
 */
function within(path, real, listed) {
  let there;
  try {
    there = realpathSync.native(listed);
  } catch (error) {
    if (LEADS_NOWHERE.includes(error.code)) return false;
    throw new Error(`${path} may hold the worktree git lists at ${listed}, which L1 could not resolve, so L1 leaves it as it is: ${error.message}`, { cause: error });
  }
  return there !== real && underOrAt(there, real);
}

/** Whether anything is at `path`, a symbolic link to nothing included. */
function present(path) {
  return lstatOrAbsent(path) !== undefined;
}

/**
 * The failure for `what`, at `fields.path`, which `cause` kept L1 from making, once L1 has recorded
 * it through `events` as a `workspace.failed` carrying `fields` and why, or has added to it that the
 * sink refused the record.
 *
 * Where the sink refused an event, L0's that `cause` carries or L1's `workspace.failed`, the
 * failure has the code `EVENT_REFUSED` and carries each such event in `unrecorded`: a refused
 * event is the halt, not a workspace L1 could not make (the owner's O4 on #423).
 */
function notMade(events, what, fields, cause, report = { code: WORKSPACE_NOT_MADE }) {
  const { path } = fields;
  const requirement = report.requirement === undefined ? '' : `${report.requirement} ${report.condition}: `;
  const failure = Object.assign(new Error(`L1 could not make ${what} at ${path}: ${requirement}${cause.message}`, { cause }), { code: report.code, path });
  const unrecorded = cause.code === EVENT_REFUSED ? [...cause.unrecorded] : [];
  try {
    events.emit('workspace.failed', { ...fields, reason: cause.message });
  } catch (refusal) {
    failure.message += `\nand the sink refused L1's workspace.failed, so it went unrecorded: ${refusal.message}`;
    unrecorded.push({ event: 'workspace.failed', ...fields, reason: cause.message, cause: refusal });
  }
  if (unrecorded.length > 0) Object.assign(failure, { code: EVENT_REFUSED, unrecorded });
  return failure;
}
