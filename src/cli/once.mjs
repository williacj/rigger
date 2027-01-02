// ABOUTME: The `once` verb: fires one pull through L3's dispatching entry point, which claims one card,
// has L1 make and provision its workspace and dispatches its maker and then the judges L2 names, and says
// what the maker and each judge did. It reads the
// board through L0, moves the card through L2, and records through L5. `run` shares the setup and
// presenter, handing L3 its run instead of one pull.

import { existsSync, lstatSync, realpathSync, writeSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import { OWNER, validate, worktreeTopic } from '../config/validate.mjs';
import { killRecordedGroups } from '../execution/run.mjs';
import { closedCardsHandle, emptyingHandle, escalationDirectoryHandle, judgeDirectoryHandle, removeCardDirectories, scratchRemovalHandle, topicFor, workspaceHandle } from '../execution/workspace.mjs';
import { liveHeartbeat } from '../config/live.mjs';
import { configNames } from '../scheduling/activities.mjs';
import { loop } from '../scheduling/loop.mjs';
import { serviceEngine } from '../scheduling/workers.mjs';
import { readEvents, streamPath } from '../observation/sink.mjs';
import { failedPushLine } from '../observation/push.mjs';
import { readSide, repositoryReads } from '../substrate/forge/read.mjs';
import { throughL0 } from '../substrate/forge/runners.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../substrate/process.mjs';
import { readCredentials } from '../substrate/temporal.mjs';
import { factsCall } from '../workflow/facts.mjs';
import { failed, kindOf, nextAction } from '../workflow/next-action.mjs';
import { REVIEW_WITHHELD, columnChanges } from '../workflow/transitions.mjs';
import { CONFIG } from './init.mjs';
import { PACKAGE, closerLine, outsideText, consumerConfig, gitAnswer, real, sameTree, settled, unreadableAdmission, within } from './doctor.mjs';
import { boardSaid, refusalLine } from './plan.mjs';
import { STATE, recording } from './recording.mjs';
import { reportText } from './report.mjs';

/**
 * Writes `text` and a newline to standard output, whole, before it returns, so a signal that ends
 * the process after it never cuts what it wrote (the architect's placement P3 on #1175).
 */
function standardOutput(text) {
  let rest = Buffer.from(`${text}\n`);
  while (rest.length > 0) rest = rest.subarray(writeSync(1, rest));
}

/**
 * Every failure `failure` holds, an AggregateError opened to the failures inside it, however
 * deep: L3 reports a pull's failures in one, and a card's own in another inside it.
 */
const failuresIn = (failure) => (failure instanceof AggregateError ? failure.errors.flatMap(failuresIn) : [failure]);

/**
 * The reason of a loop-raised escalation L2 answered at a maker's or a role's settle, `answer`, on one line:
 * Rigger raised it, so it names no acceptance item (`R-LOOP-20`, `R-LOOP-21`).
 */
const loopReason = (answer) => answer.reason.replaceAll('\n', ' ');

/**
 * What a card's maker did, as the pull answered it for a card that reached its maker: `outcome`,
 * L1's, and `settled`, L2's settle of it, each as `Promise.allSettled` records it. Answers `said`,
 * the outcome as the card's line reads it, `review`, whether L2 moved the card to review, and
 * `failure`, L2's own failure where it was neither a move nor a card left in coding for what the
 * forge holds, such as an event the record refused, which is said whole on a line of its own.
 */
function makerOutcome({ outcome, settled: settle }) {
  const failure = settle.status === 'rejected' && settle.reason?.code !== REVIEW_WITHHELD ? settle.reason : undefined;
  if (outcome.status === 'rejected') {
    const said = outcome.reason?.code === NOT_STARTED ? 'its maker did not start' : 'its maker\'s dispatch failed';
    return { said: `${said}: ${outcome.reason?.message}`, review: false, failure };
  }
  const { exit } = outcome.value;
  if (exit !== 0 || failure !== undefined) return { said: `its maker exited ${exit}`, review: false, failure };
  if (settle.status === 'fulfilled' && settle.value?.action === 'escalate' && settle.value.raiser === 'loop') return { said: `Rigger escalated it as ${settle.value.category}: ${loopReason(settle.value)}`, review: false };
  if (settle.status === 'fulfilled' && settle.value?.action === 'escalate') return { said: `its maker raised ${settle.value.category} for acceptance item ${settle.value.item}`, review: false };
  if (settle.status === 'fulfilled') {
    const { line, open: [pull] } = settle.value;
    return { said: `its maker exited 0 and pull request #${pull.number} is open from ${line}, so the card is in review`, review: true };
  }
  if (settle.reason.facts === undefined || settle.reason.facts.open.length === 1) {
    return { said: settle.reason.message, review: false };
  }
  const { line, open } = settle.reason.facts;
  if (open.length === 0) return { said: `its maker exited 0 and opened no pull request from ${line}`, review: false };
  return { said: `its maker exited 0, and the forge holds more than one open pull request from ${line}: ${open.map((pull) => `#${pull.number}`).join(', ')}`, review: false };
}

/**
 * What a card's merge of pull request `pull` did, as the lane's `merge.end` named it in
 * `merge`: `said`, the line's words, and `review`, whether the pull request is merged, the one
 * outcome this verb meets in full. Any other leaves the card for a later invocation, short of it.
 */
function mergeOutcome({ pull, merge }) {
  if (['merged', 'already merged'].includes(merge.outcome)) return { said: `${merge.outcome} pull request #${pull}`, review: true };
  const why = [merge.outcome, merge.reason, merge.context, merge.action].filter((each) => each !== undefined).join(', ');
  return { said: `did not merge pull request #${pull}: ${why}`, review: false };
}

/**
 * What a judge's `outcome`, L1's as `Promise.allSettled` records it, says on the judge's line, for
 * a judge whose time is `timeout` milliseconds, and `passed`, whether the judge exited 0 in its time.
 */
function judgeOutcome(outcome, timeout) {
  if (outcome.status === 'rejected') {
    const said = outcome.reason?.code === NOT_STARTED ? 'did not start' : 'was dispatched, and its dispatch failed';
    return { said: `${said}: ${outcome.reason?.message}`, passed: false };
  }
  const { exit, timedOut } = outcome.value;
  if (timedOut) return { said: `ran past its time, ${timeout} ms, and was ended`, passed: false };
  return { said: `exited ${exit}`, passed: exit === 0 };
}

/** How a step failed, as L2's `failed` answers it, in the words a judge's line says it in. */
const stepFailure = ({ reason, timeout, exit }) => {
  if (reason !== undefined) return `it did not start: ${reason}`;
  if (timeout !== undefined) return `it ran past its time, ${timeout} ms`;
  return `it exited ${exit}`;
};

/** The sink that records nothing, through which L2 decides a card an idle poll only counts. */
const UNRECORDED = { emitter: () => ({ emit: () => {} }) };

/**
 * The absolute worktree root for the config `config` in the repository whose top level is `top`:
 * `worktrees.root` where the config declares one, and otherwise `../<name>-worktrees`, `<name>`
 * being the part of `repo` after the slash, a relative one resolved against `top` (the
 * architect's ruling 3, P3, on #423).
 */
const worktreeRoot = (config, top) => resolve(top, config.worktrees?.root ?? `../${config.repo.split('/')[1]}-worktrees`);

/**
 * The real path of `path`, read with `realpathSync.native`. Where `path` is absent, the real path
 * of its nearest existing parent with the rest taken as written. Any other failure throws: a link
 * whose target is not there is present rather than absent, and a path that cannot be read is
 * refused rather than guessed at, which is where this differs from `real`.
 */
function strictReal(path) {
  try {
    return realpathSync.native(path);
  } catch (failure) {
    if (failure.code !== 'ENOENT') throw failure;
    try {
      lstatSync(path);
    } catch (absent) {
      if (absent.code !== 'ENOENT' || dirname(path) === path) throw absent;
      return join(strictReal(dirname(path)), basename(path));
    }
    throw failure;
  }
}

/**
 * Why a verb named `verb` refuses the worktree root `root` for the repository whose top level is
 * `top`, or undefined where it does not: the root is that working tree, or the main working tree
 * of the repository where `top` is a linked worktree, or lies inside either, read as real paths.
 * A workspace, a judge's directory or a role's scratch directory there would sit in the tree a
 * maker stages from. A root or a tree whose real path cannot be read is refused too. Git names the
 * main working tree, through L0 with `options` (`gitAnswer`).
 */
async function rootInsideTree(verb, root, top, options) {
  const { stdout, why } = await gitAnswer(['-C', top, 'worktree', 'list', '--porcelain', '-z'], options);
  if (why !== undefined) return `rigger ${verb}: git could not name the main working tree of ${top} (${why}), so Rigger cannot tell whether the worktree root ${root} lies inside it, and refuses it.`;
  // `-z` ends each field with a NUL, so a path holding a line break is read whole.
  const main = stdout.split('\0')[0].replace(/^worktree /, '');
  let paths;
  try {
    paths = [root, top, main].map(strictReal);
  } catch (failure) {
    return `rigger ${verb}: the real path of the worktree root ${root} cannot be read (${failure.message}), so Rigger cannot tell whether it lies inside the working tree ${top}, and refuses it. Declare a \`worktrees.root\` outside it.`;
  }
  const [there, ...trees] = paths;
  const tree = trees.find((each) => within(each, there));
  if (tree === undefined) return undefined;
  return `rigger ${verb}: the worktree root ${root} lies inside the working tree ${tree}, where every workspace Rigger made would sit in the tree a maker stages from. Declare a \`worktrees.root\` outside it.`;
}

/**
 * The claiming verbs' shared setup and presenter. `once` fires one L3 pull with `limit`;
 * `run` hands L3 its run, which refills freed slots. L3 reads N and the clock declaration from
 * the config. Each hand-over L3 makes is written through `write`, rendered as a whole run,
 * and a report as `report` renders one. `stop`, which the `rigger run` command never passes,
 * is handed to L3's `run`; once that run
 * ends, the verb answers what settled since the last hand-over, with the status picked over every
 * outcome it handed.
 *
 * It records through the sink `recording` opens, in the repository the guard names. L3 is handed
 * L1's kill of the process groups a dead engine recorded in that repository's state directory,
 * and runs it before it records or reads anything, and the state directory, where L1 records each
 * step's group (ruling 10). L3 is handed L1's workspace handle, built over the root the verb
 * resolved, the topic, and the guard's top level as the repository, before `loop` is built (ruling
 * 5, P4; ruling 6, Q-B), and L1's make of a judge's directory over the same three, as
 * `judgeDirectory` (the architect's ruling 4's addendum on #467). `ps` and `readTimeout` stand in for L0's own process-table read and its
 * bound where a test gives them.
 */
/**
 * The line `verb` prints for hold `id`'s notice that did not finish, from the `failed` L2 returned:
 * a step the forge made, which L2 marks `made`, named as made with each event of it that went
 * unrecorded where there are any, and its cause; otherwise the step the notice failed to take.
 * Both of `claiming`'s
 * paths print it, the closer's `notice` and the pull's `notices` (the architect's placement rulings
 * on #1056).
 */
export const noticeLine = (verb, id, { step, cause, made, unrecorded }) => (made === undefined
  ? `rigger ${verb}: the notice for hold ${id} failed to ${outsideText(step)}: ${outsideText(cause)}`
  : `rigger ${verb}: the notice for hold ${id} made its step to ${outsideText(step)}${unrecorded === undefined ? '' : `, but the sink refused its record, so these events went unrecorded: ${unrecorded.map(({ event }) => outsideText(event)).join(', ')}`}: ${outsideText(cause)}`);

export const claimVerb = async (verb, limit, options) => {
  // A drain can hand over a refusal while recording waits for the normal return's push.
  const handed = {};
  const answer = await recording((opened) => claiming(verb, limit, opened, options, handed), options?.push);
  return { ...answer, code: Math.max(answer.code, handed.code ?? 0) };
};

/**
 * `claimVerb`'s work, recording through the sink `opened` holds once `settled` has named its state
 * directory. It presents a held or stopped card from L3's failure, using the last attempt's failure to
 * choose the wording shared by `once` and `run`.
 */
async function claiming(verb, limit, opened, {
  target = process.cwd(), packageRoot = PACKAGE, ask, send, host, readTimeout, clock, stop, write = standardOutput, push, inline = false,
} = {}, handed) {
  const { named, refusal } = await settled(verb, opened, { target, packageRoot, ask });
  if (refusal) return refusal;
  const { sink } = opened;
  const { config, problem } = await consumerConfig(named, { ask, emitter: sink.emitter({ layer: 'L0' }) });
  if (problem) return { text: `rigger ${verb}: ${problem}`, code: 1 };
  const invalid = validate(config);
  if (invalid.length > 0) return { text: `rigger ${verb}: \`${CONFIG}\`: ${invalid.join('; ')}`, code: 1 };
  opened.admitted(config);
  // The verb claims each card through the Temporal Service the `temporal` key names, in its
  // Namespace, which has no default, so a config without the key claims nothing.
  if (config.temporal === undefined) return { text: `rigger ${verb}: \`${CONFIG}\` names no Temporal Service to claim each card through: \`temporal.namespace\` is required, and no Namespace has a default`, code: 1 };
  // A start reads the `temporal` key's API key and TLS files before anything is claimed, and
  // refuses naming each it cannot read (`R-CONFIG-20`, `R-CONFIG-23`, `R-CONFIG-24`).
  const { refusals: unread, credentials } = readCredentials(config.temporal, { root: named });
  if (unread.length > 0) return { text: `rigger ${verb}: ${unread.join('; ')}`, code: 1 };

  const root = worktreeRoot(config, named);
  // The guard reads the resolved root before anything is claimed, as it read the target: a
  // workspace made inside the source tree this Rigger runs from is an agent's to delete it from
  // under the run (the architect's ruling 3, P3, on #423).
  if (sameTree(root, packageRoot)) {
    return {
      text: `rigger ${verb}: the worktree root ${root} and ${real(packageRoot)}, the source tree this Rigger is running from, `
        + 'are one tree, and Rigger never makes a workspace there (`R-SAFE-5`). Declare a `worktrees.root` outside it.',
      code: 1,
    };
  }
  const inside = await rootInsideTree(verb, root, named, { ask, emitter: sink.emitter({ layer: 'L0' }) });
  if (inside !== undefined) return { text: inside, code: 1 };
  let workspace;
  // Each set of commits L1 kept as it made a workspace, as a line `freshRefusals` hands the next text written (`R-WORK-82`).
  const keptLines = [];
  const keeping = ({ card, ref, count }) => { keptLines.push(`rigger ${verb}: card #${card}: kept ${count} commit${count === 1 ? '' : 's'} never pushed, at ${ref}`); };
  try {
    workspace = await workspaceHandle({ host, root, topic: worktreeTopic(config), repository: named, sink, keeping });
  } catch (failure) {
    return { text: `rigger ${verb}: ${failure.message}`, code: 1 };
  }
  // L1 replaces or removes a judge's directory only where the event record shows it made what is
  // there, so a record that cannot be read is L1's to answer, and is never taken for an empty one.
  const record = () => readRecord();
  const judgeDirectory = judgeDirectoryHandle({ host, root, topic: worktreeTopic(config), repository: named, sink, record });
  const escalationDirectory = escalationDirectoryHandle({ host, root, topic: worktreeTopic(config), repository: named, sink });
  const { tip: workspaceTip, left: workspaceLeft } = workspace;
  const removeDirectories = (card) => removeCardDirectories({ host, root, topic: worktreeTopic(config), card, repository: named, sink, record });

  const forge = { ...config.board, repo: config.repo };
  const board = readSide(forge, { send, emitter: sink.emitter({ layer: 'L0' }) });
  const cardReads = (card, dispatch) => repositoryReads(forge, { send, emitter: sink.emitter({ layer: 'L0', card, dispatch }) });
  const reads = cardReads();
  const l2 = columnChanges({ config, sink, send, cardReads, answers: () => readRecord() });
  // L3 answers, as `trigger` says, a card whose maker ran, with its maker's outcome, L2's settle
  // and the judges L2 then named; a card pulled for its judges alone, with those judges; and,
  // where any card failed, a failure carrying both kinds of card as `reached`, a card one of whose
  // judges failed to hand back among them with every judge L2 named, the judges' failure in the
  // failure's errors. A held or stopped card is in the failure alone. It answers nothing about a card
  // that failed before its maker, nor
  // about an unclaimed refusal. Those are seen here through the next action this verb hands L3
  // (the reviewer's ruling on #312). A refusal following closed cleanup is already in reached,
  // so it is presented there once rather than added to these unclaimed refusals.
  // Nor does it answer why a judge L2 stopped naming was not dispatched, which is seen here too.
  // Within an attempt L2 answers from the provisioning steps as well (ruling 6, Q-A), and answers
  // the maker as a role. A maker that never started is handed back to L2 for its retry decision.
  const refusals = [];
  // What L2 last answered of each card's judges, by card: its kind, each judge it named, by role,
  // and why each judge it stopped naming was not dispatched, which L3 does not answer.
  const panels = new Map();
  /** L2's next action, recording refusals and judge wording while forwarding each attempt's outcomes. */
  const decide = (card, outcomes, { attempt, firstFailure, workspace: unmade, maker, forge: settledFacts, judged, directories, continuing, judgeSettled, judgeDispatch } = {}) => {
    const next = nextAction(card, config.kinds, config.epicLabel, {
      roles: config.roles, topic: worktreeTopic(config), provisioning: config.provisioning ?? {}, outcomes, sink, attempt, firstFailure, workspace: unmade, maker, forge: settledFacts, judged, directories, continuing, judgeSettled, judgeDispatch, escalate: config.escalate,
    });
    if (next.action === 'refuse') refusals.push(next);
    if (next.action === 'judge') judging(card.number, next, judged ?? {}, directories ?? {});
    if (next.action === 'escalate' && judgeDispatch !== undefined) panels.get(card.number).withheld.set(judgeDispatch.judge.role, `was not dispatched: ${next.reason}`);
    return next;
  };
  /**
   * Keeps L2's judge answer `next` for card `number`, and, for each judge L3 handed outcomes of in
   * `judged` or a directory outcome of in `directories` that the answer no longer names, why it was
   * not dispatched: the required step in its `head` that failed and how, its newest outcome, since
   * L3 asks after each step; or why L1 could not make its directory or its scratch directory.
   */
  const judging = (number, next, judged, directories) => {
    const panel = panels.get(number) ?? { kind: next.kind, named: new Map(), withheld: new Map() };
    panels.set(number, panel);
    for (const judge of next.judges) panel.named.set(judge.role, judge);
    const absent = (role) => !next.judges.some((judge) => judge.role === role);
    for (const [role, outcomes] of Object.entries(judged).filter(([role]) => absent(role))) {
      const { name } = panel.named.get(role).steps[outcomes.length - 1];
      const how = failed(outcomes.at(-1), config.provisioning[name], { number }, name);
      panel.withheld.set(role, `was not dispatched, because its required step \`${name}\` failed in its head: ${stepFailure(how)}`);
    }
    // L2 withholds a judge for a directory outcome that is L1's failure to make its directory, or
    // L1's report that its dispatch did not start for a scratch directory not made (`unmade`).
    for (const [role, outcome] of Object.entries(directories).filter(([role]) => absent(role))) {
      const which = outcome.reason?.code === NOT_STARTED ? 'its scratch directory' : 'its directory';
      panel.withheld.set(role, `was not dispatched, because ${which} could not be made: ${outcome.reason?.message}`);
    }
  };
  // L2 reads the owner's answers through the same reads, against the event record, which is read here and handed it unread.
  // A skipped card whose answer it could not read is refused beside the cards L2's next action refuses.
  const facts = factsCall({ config, reads, cardReads, decide, answers: { record: () => readRecord(), sink, refuse: (refusal) => refusals.push(refusal) }, readsBlockers: true });
  // The facts call an idle poll reads the cards the run set aside through (`R-SCHED-158`). Like
  // `plan`'s, it records no event and writes nothing. A card it refuses is named as any other is.
  const counting = factsCall({ config, reads, cardReads, answers: { record: () => readRecord() }, readsBlockers: true, decide: (card) => {
    const next = nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED });
    if (next.action === 'refuse') refusals.push(next);
    return next;
  } });
  const state = join(named, STATE);
  const kill = () => killRecordedGroups({ directory: state, sink, host, readTimeout });
  // What each dispatch's end left under its scratch directory, each directory Rigger finished with and
  // kept, and what the record refused of either, as lines `freshRefusals` hands the next text written
  // (`R-WORK-78`, `R-WORK-80`).
  const directoryLines = [];
  // L1's removal of a dispatch's scratch directory and its emptying of a finished directory, each
  // recording through `through`, the verb's sink or the one the workers hand their handles, and
  // answering what L1 left and what went unrecorded, as the activities read it.
  const scratchRemover = (through) => {
    const scratchRemoval = scratchRemovalHandle({ host, state, repository: named, sink: through, record, readTimeout });
    return async (ended) => {
      const { left, unrecorded } = await scratchRemoval(ended);
      directoryLines.push(
        ...left.map(({ card, role, path, row, reason }) => `rigger ${verb}: card #${card}'s role \`${role}\` left ${outsideText(path)} in its scratch directory, and Rigger keeps it as ${row}: ${outsideText(reason)}`),
        ...unrecorded.map(({ event, card, role, reason }) => `rigger ${verb}: the sink refused ${event} as card #${card}'s role \`${role}\` ended, so it went unrecorded: ${outsideText(reason)}`),
      );
      return { left, unrecorded };
    };
  };
  const emptier = (through) => {
    const emptying = emptyingHandle({ host, state, root, topic: worktreeTopic(config), repository: named, sink: through, record, readTimeout });
    return async (finished) => {
      const { left, unrecorded } = await emptying(finished);
      const whose = `card #${finished.card}'s ${finished.role === undefined ? 'workspace' : `judge \`${finished.role}\`'s directory`}`;
      directoryLines.push(
        ...left.map(({ path, reason }) => `rigger ${verb}: ${whose}, ${outsideText(path)}, is finished with and was kept: ${outsideText(reason)}`),
        ...unrecorded.map(({ event, reason }) => `rigger ${verb}: the sink refused ${event} as ${whose} was emptied, so it went unrecorded: ${outsideText(reason)}`),
      );
      return { left, unrecorded };
    };
  };
  const removeScratch = scratchRemover(sink);
  const emptyDirectory = emptier(sink);
  // At each drain, what L1 kept of each closed card's directories, printed at every look (`R-WORK-85`).
  const closed = closedCardsHandle({ host, state, root, topic: worktreeTopic(config), repository: named, sink, record, readTimeout });
  const closedCards = {
    list: () => {
      try {
        return closed.list();
      } catch (failure) {
        directoryLines.push(`rigger ${verb}: closed cards' directories under ${outsideText(root)} could not be listed: ${outsideText(failure.message)}`);
        return [];
      }
    },
    remove: async (card) => {
      const { left, unrecorded } = await closed.remove(card);
      directoryLines.push(
        ...left.map(({ path, reason }) => `rigger ${verb}: card #${card}'s issue is closed, and ${outsideText(path)} is kept: ${outsideText(reason)}`),
        ...(unrecorded === undefined ? [] : [`rigger ${verb}: card #${card}'s issue is closed: ${outsideText(unrecorded)}`]),
      );
      return { unrecorded };
    },
  };
  // L3's read of the event record, handed down as the sink is: its events in order, none where no
  // stream exists yet, as `report` reads it, and otherwise what `readEvents` throws. `stream`
  // names the stream, so L3 can name the line it refuses.
  const readRecord = Object.assign(() => (existsSync(streamPath(state)) ? readEvents(state) : []), { stream: streamPath(state) });
  const { project } = config.board;
  // One line for each card that reached its maker, or that was pulled for its judges alone, each
  // followed by a line for each of its judges, then one for each failure of L2's settle that was
  // not the card left in coding for what the forge holds.
  const outcomes = (reached) => reached.map((each) => {
    if (each.action === 'handled') {
      const role = each.escalationRole;
      const review = role.settled?.facts?.open.length === 1;
      // Handled only where L2's settle says so: a settle the owner's writes stopped, or none, claims no column.
      const did = role.settled === undefined ? 'ended, and Rigger could not settle its escalation'
        : role.settled.action === 'escalate' ? `did not settle its escalation, so Rigger escalates it ${role.settled.category} to the owner: ${loopReason(role.settled)}`
          : `handled its escalation; card is in ${review ? 'Review' : 'Coding'}`;
      return { ...each, said: `role \`${role.role}\` ${did}`, review, failure: role.outcome.reason, judgesPassed: true, judgeLines: [] };
    }
    if (each.action !== undefined && each.action !== 'continue') {
      const words = {
        move: `moved to ${each.to}`,
        return: `returned acceptance on pull request #${each.pull}`,
        // The answer's own reason: a role's end can raise another than the maker's settle did.
        escalate: each.settled?.value?.action === 'escalate' && each.raiser === 'loop'
          ? `escalated ${each.category} by Rigger: ${loopReason(each)}`
          : `escalated ${each.category}${each.item === undefined ? '' : ` for acceptance item ${each.item}`}`,
        refuse: `refused: ${each.reason}`,
      };
      if (each.action === 'merge') return { ...each, ...mergeOutcome(each), judgesPassed: true, judgeLines: [] };
      return { ...each, said: words[each.action], review: true, judgesPassed: true, judgeLines: [] };
    }
    return { ...each, ...(each.outcome === undefined ? { said: undefined, review: true } : makerOutcome(each)), ...judgesOf(each) };
  });
  /**
   * What card `reached`'s judges did, as the verb says it: `judgeLines`, a line for each judge L3
   * carried, in the order L3 carried them, then each other judge L2 stopped naming, then, where the
   * card's kind names the owner beside them, that the owner judges last, then a line for each path
   * L1 left in a judge's directory once that judge's dispatch ended; and `judgesPassed`, whether
   * every judge dispatched exited 0 in its time and none failed to hand back or was withheld. L3
   * carries the judges it dispatched where every one handed back, and every judge L2 named, in the
   * order L2 named them, where one failed to: one that failed is said as L3's failure names it, and
   * one L2 withheld as this verb kept why.
   */
  const judgesOf = ({ card, judges = [] }) => {
    const panel = panels.get(card);
    if (panel === undefined) return { judgeLines: [], judgesPassed: true };
    const line = (role, what) => `rigger ${verb}: card #${card}'s judge \`${role}\` ${what}`;
    const carried = judges.map(({ role, outcome, failure }) => {
      if (outcome !== undefined) {
        const { said: what, passed } = judgeOutcome(outcome, panel.named.get(role)?.timeout);
        return { text: line(role, `${what}${failure === undefined ? '' : `; ${failure.message}`}`), passed: passed && failure === undefined };
      }
      if (failure !== undefined) return { text: `rigger ${verb}: ${failure.message}`, passed: false };
      return { text: line(role, panel.withheld.get(role)), passed: false };
    });
    const withheld = [...panel.withheld].filter(([role]) => !judges.some((judge) => judge.role === role));
    const owner = config.kinds[panel.kind].judges.includes(OWNER) && panel.named.size > 0;
    // What L1 left in each judge's directory once its dispatch ended, as its outcome carries it (`R-WORK-67`).
    const left = judges.flatMap(({ outcome }) => (outcome?.value ?? outcome?.reason)?.judgeLeft ?? [])
      .map((each) => `rigger ${verb}: card #${each.card}'s judge \`${each.role}\` left ${outsideText(each.path)} in its directory: ${outsideText(each.reason)}`);
    const judgeLines = [
      ...carried.map(({ text }) => text),
      ...withheld.map(([role, why]) => line(role, why)),
      ...(owner ? [`rigger ${verb}: card #${card}'s judge \`${OWNER}\` judges last, once every agent judge is satisfied, and Rigger never dispatches it`] : []),
      ...left,
    ];
    return { judgeLines, judgesPassed: carried.every(({ passed }) => passed) && withheld.length === 0 };
  };
  const said = (worked) => [
    ...worked.flatMap(({ card, workspace: path, said: what, judgeLines, action, pull, head }) => [
      action !== undefined && action !== 'continue'
        ? `rigger ${verb}: card #${card} ${what}`
        : action === 'continue'
          ? `rigger ${verb}: continued #${card} on pull request #${pull} at ${head}; ${what}, in its workspace, ${path}`
          : what === undefined
            ? `rigger ${verb}: claimed #${card} from board ${project} for its judges alone`
            : `rigger ${verb}: claimed #${card} from board ${project}; ${what}, in its workspace, ${path}`,
      ...judgeLines,
    ]),
    // A settle's failure a claim's run reported names the log id its failure on the Service names (`R-RECORD-9`).
    ...worked.filter(({ failure }) => failure !== undefined).map(({ failure }) => `rigger ${verb}: ${failure.message}${failure.logId === undefined ? '' : ` (${failure.logId})`}`),
  ];
  /**
   * Presents L3's failure: an unreadable admission's entries, which L3 carries as `unreadable`, in
   * `unreadableAdmission`'s words, and otherwise the held or stopped wording from its last attempt
   * failure.
   */
  const failureLine = (held) => {
    if (held.notice !== undefined) return noticeLine(verb, held.notice.id, held.notice);
    if (Array.isArray(held.unreadable)) return `rigger ${verb}: ${unreadableAdmission(held.unreadable)}`;
    const attempts = held.attemptFailures;
    // A failure a claim's run reported names the log id the Service's failure names (`R-RECORD-9`).
    if (!Array.isArray(attempts) || attempts.at(-1)?.maker === undefined) return `rigger ${verb}: ${held.message}${held.logId === undefined ? '' : ` (${held.logId})`}`;
    const heading = `rigger ${verb}: claimed #${held.card} from board ${project}; its maker did not start: ${attempts.at(-1).reason}, and the card was ${held.decision === 'hold' ? 'held' : 'stopped'} after ${attempts.length} attempts:`;
    return [heading, ...attempts.map((each, at) => `attempt ${at + 1}: ${JSON.stringify(each)}`)].join('\n');
  };
  /**
   * The lines naming each closer a held card's failure among `held` carries, once each however many
   * of its judges held: admission closed by it, in `closerLine`'s words, its notice where that
   * failed, and, where its close left a temporary file, that file, as `pause` says it.
   */
  const holdLines = (held) => [...new Map(held.filter(({ closer }) => closer !== undefined).map(({ closer }) => [closer.name, closer])).values()]
    .flatMap((closer) => [
      `rigger ${verb}: ${closerLine(closer)}`,
      ...(closer.notice ? [noticeLine(verb, closer.id, closer.notice)] : []),
      ...(closer.leftover ? [`rigger ${verb}: the temporary file ${closer.leftover} could not be removed, and the close stands`] : []),
    ]);
  // What a kept-up run last said of each account (`R-SCHED-158`): each closer's kind, reason and
  // time, and what the board holds. The accounts are compared, never the words.
  let saidClosers = new Set();
  let saidBoard;
  const closerAccount = ({ kind, reason, time }) => JSON.stringify([kind, reason, time]);
  const boardAccount = ({ worked, waits, escalated, refused }) => JSON.stringify(worked ? [waits, escalated, refused] : false);
  /**
   * The closers to name of `read`, those an admission read found closing it where it found any,
   * beside `held`, those the holds name: all of them, or, where `changedOnly`, all or none as they
   * differ from what the run last said. A hold's closer joins what the run last said.
   */
  const closersToSay = (read, held, changedOnly) => {
    const holds = held.map(closerAccount);
    if (read === undefined) {
      for (const each of holds) saidClosers.add(each);
      return [];
    }
    const accounts = new Set(read.map(closerAccount));
    if (changedOnly && accounts.size === saidClosers.size && [...accounts].every((each) => saidClosers.has(each))) return [];
    saidClosers = new Set([...accounts, ...holds]);
    return read;
  };
  /**
   * The text and status of a whole run whose settle `settled` records, as `Promise.allSettled`
   * records it, naming after what else it says the refusals met since the last one rendered, or
   * `refused` where given. `onBoard` is the line saying what the board holds. `accounted` says the
   * settle carries a poll's account, so a closer is named only where the closers differ from those
   * last said, and `drained` that it covers a drain.
   */
  // Each refusal line a hand-over has written: a clock-held run's idle polls ask L2 again about a
  // card it refuses, and a refusal already written is no news.
  const handedRefusals = new Set();
  /**
   * The refusal lines met since the last render that no hand-over has written, once each. A pull
   * can ask L2 about an unchanged refusal on several pulls, and renders each distinct line once.
   * The commits Rigger kept since then follow them, and then what dispatches left under their scratch
   * directories, and the finished directories kept.
   */
  const freshRefusals = () => {
    const lines = refusals.splice(0).map(refusalLine);
    const fresh = [...new Set(lines)].filter((line) => !handedRefusals.has(line));
    for (const line of fresh) handedRefusals.add(line);
    return [...fresh, ...keptLines.splice(0), ...directoryLines.splice(0)];
  };
  /**
   * What the board holds as `held`, L3's account of it as one pull that claimed no card read it, says
   * it, as one line, or none where L3 handed none. `as` opens it with whose read that is, where the
   * board can change before the line is written (`R-SCHED-151`).
   */
  const boardLine = (held, as = '') => (held === undefined ? [] : [`rigger ${verb}: ${as}${boardSaid(held)}`]);
  const rendered = (settled, { refused, onBoard = [], accounted = false, drained = true } = {}) => {
    // A refusal not yet said goes with the next lines said, and is never said by itself.
    const textOf = (lines) => (lines.length === 0 ? '' : [...lines, ...(refused ?? freshRefusals())].join('\n'));
    // Zero only where every card's maker delivered, its card in review; any other outcome is short
    // of what the README promises of this verb, and a zero exit would read to whoever called it as
    // work that was done (the owner's O8 on #423).
    const delivered = (worked) => worked.every(({ review, failure, judgesPassed }) => review && failure === undefined && judgesPassed);
    if (settled.status === 'rejected') {
      const failure = settled.reason;
      // What L3 reports is said whole, one line per failure it holds, and the exit is non-zero:
      // an event the record refused names an action Rigger took and could not record, or a start
      // it did not make, and so does a start's kill that failed, naming each unrecorded kill,
      // unconfirmed group or unreadable record. A card held or stopped after its second attempt names each
      // attempt's failure. Each is loud by the owner's ruling (#277; `ARCHITECTURE.md`, "Failure
      // model"). The record is not used to say so, because the record is what failed. A held or stopped
      // card is named only from its failure, and a held card's closer after the failures, once, in
      // `closerLine`'s words, as `holdLines` says. When its last failure was a maker that never started,
      // the shared presenter puts that reason first; other stops keep L3's wording. The cards the
      // same pull left at their workspaces are named first, as they would be had none failed, a card
      // whose maker ran and whose judges then failed among them. A judge that failed to hand back is
      // said among its card's judge lines, where L3 carried it, and not again after them.
      const reachedCards = failure.reached ?? [];
      const carried = new Set(reachedCards.flatMap(({ judges = [] }) => judges.flatMap(({ failure: held }) => (held === undefined ? [] : [held]))));
      // A clock-held run's hand-over can carry a closed admission beside its failures; each closer
      // the held cards' lines have not already named is said after them.
      const holding = [...failuresIn(failure), ...carried];
      const holds = holding.flatMap(({ closer }) => (closer === undefined ? [] : [closer]));
      const named = new Set(holds.map(({ id }) => id));
      const read = failure.admission?.state === 'closed' ? failure.admission.closers : undefined;
      const closers = closersToSay(read, holds, accounted).filter(({ id }) => !named.has(id));
      // A run polls while it works, and a read that keeps failing fails each poll the same way, so
      // each distinct failure is said once.
      const failed = [...new Set(failuresIn(failure).filter((held) => !carried.has(held)).map(failureLine))];
      return {
        text: textOf([...said(outcomes(reachedCards)), ...failed, ...holdLines(holding), ...closers.map((closer) => `rigger ${verb}: ${closerLine(closer)}`), ...onBoard, ...(failure.notices ?? []).map((failed) => noticeLine(verb, failed.id, failed))]),
        code: 1,
      };
    }
    const reached = settled.value;
    if (reached.admission?.state === 'closed') {
      const notices = (reached.notices ?? []).map((failed) => noticeLine(verb, failed.id, failed));
      // A clock-held run's drain can read admission closed after cards settled; each is said, and
      // counts toward the status, as it would without the closer.
      const worked = outcomes(reached.reached ?? []);
      const closers = closersToSay(reached.admission.closers, [], accounted);
      return {
        text: textOf([...closers.map((closer) => `rigger ${verb}: ${closerLine(closer)}`), ...onBoard, ...notices, ...said(worked)]),
        code: notices.length === 0 && delivered(worked) ? 0 : 1,
      };
    }
    // Nothing to pull is the one outcome this verb meets in full, so it alone exits zero (U29).
    if (reached.length === 0) {
      // A poll that fired no drain says only what its accounts changed.
      const idle = accounted && !drained ? [] : [`rigger ${verb}: from board ${project}, no card was pullable`];
      return { text: textOf([...idle, ...onBoard]), code: 0 };
    }
    const worked = outcomes(reached);
    return { text: textOf(said(worked)), code: delivered(worked) ? 0 : 1 };
  };
  /** Writes one hand-over of a kept-up `run` as it settles: a report, a firing's failure, or what settled since the last. */
  const handOver = ({ report, failure, push, outage, settled: each, board: held, later = false, drain = false }) => {
    // What is no poll's account carries the refusals not yet said too, after its own lines.
    const beside = (line) => [line, ...freshRefusals()].join('\n');
    if (outage !== undefined) {
      write(beside(`rigger ${verb}: the Temporal Service at ${outsideText(outage.address)} ${outage.event === 'service.reached' ? 'answers again' : 'cannot be reached, so nothing is claimed, merged or read from the board until it answers'}`));
      return;
    }
    if (push !== undefined) {
      write(beside(failedPushLine(push).slice(0, -1)));
      return;
    }
    const accounted = held !== undefined;
    let onBoard = [];
    if (accounted && boardAccount(held) !== saidBoard) {
      saidBoard = boardAccount(held);
      onBoard = boardLine(held, `as ${later ? 'this' : 'its first'} poll read it, `);
    }
    const { text, code } = report !== undefined ? { text: beside(reportText(report)), code: 0 }
      : failure !== undefined ? { text: beside(failureLine(failure)), code: 1 } : rendered(each, { onBoard, accounted, drained: drain });
    handed.code = Math.max(handed.code ?? 0, code);
    if (text !== '') write(text);
  };
  // The engine claims each card through the Temporal Service the `temporal` key names, in its
  // Namespace (`R-WORK-68`), and hosts the `rigger` and `rigger-merge` workers. `inline`, which only a
  // test passes, binds v0's inline per-card path instead, until #2056 removes it (the architect's
  // ruling on #1602, point 3).
  let l3;
  let engine;
  // A no-clock `run` keeps one memory of the actions its claims began, which `loop()` and the
  // activities share (the architect's ruling on #2083).
  const memory = !inline && verb === 'run' && Object.keys(config.clock?.triggers ?? {}).length === 0 ? { actions: new Set(), deferred: new Set(), barred: new Set() } : undefined;
  /**
   * What the workers' activities are handed over `engine`, the verb's L3, and `shared`, the no-clock
   * memory where the run keeps one: L3's admission handle and
   * queue of notices (`R-FAIL-8`), L2's answers and column changes through `send`, the L2 the verb
   * built with `answers` for the maker's escalation answers (`R-ESCALATE-31`), `removeScratch`
   * (`R-WORK-78`), and L1's handles built over the sink the workers hand them (`R-RECORD-9`).
   */
  const activitiesGiven = (engine, shared) => {
    const through = send ?? throughL0;
    const topic = worktreeTopic(config);
    const readsThrough = (via) => (card, dispatch) => repositoryReads(forge, { send: via, emitter: sink.emitter({ layer: 'L0', card, dispatch }) });
    // What the maker left beyond what the run kept: the tip L1 reads of its line once it exited 0, what
    // it left unsaved there, and whether no clock trigger is declared, as v0's loop hands L2 each at the maker's settle.
    const maker = async (card, { outcome, dispatch, workspace: path, branch, start }) => {
      const noClock = shared !== undefined;
      if (outcome?.status !== 'fulfilled' || outcome.value?.exit !== 0) return { noClock };
      // What a maker that started from the beginning left, which L2 names where it delivered nothing (`R-LOOP-52`).
      const left = start === undefined ? undefined : await workspaceLeft({ card, dispatch, path, branch, start });
      try {
        const tip = await workspaceTip({ card, dispatch, path, branch: topicFor(topic, card), repository: named });
        if (typeof tip !== 'string' || tip === '') throw new Error(`L1 found no tip for card #${card}'s line of work`);
        return { tip, noClock, left };
      } catch (failure) {
        if (failure.code === EVENT_REFUSED) throw failure;
        return { tipFailure: failure, noClock, left };
      }
    };
    return {
      board, columns: config.board.columns, send: through, sink, readRecord, memory: shared, l2, state, environment: process.env, host, readTimeout,
      facts: factsCall({ config, reads: readsThrough(through)(), cardReads: readsThrough(through), decide, answers: { record: () => readRecord(), sink, refuse: (refusal) => refusals.push(refusal) }, readsBlockers: true }),
      changes: (via) => columnChanges({ config, sink, send: via, cardReads: readsThrough(via), answers: () => readRecord() }),
      maker, notices: engine.notices, admission: engine.admission,
      readHeartbeat: liveHeartbeat({ target: named, started: config, emitter: sink.emitter({ layer: 'L0' }) }).read,
      makerOf: (item) => config.kinds[kindOf(item, config.kinds, config.epicLabel).kind].maker,
      names: configNames({ ...config, provisioning: config.provisioning ?? {} }),
      directories: async (recording) => ({
        workspace: await workspaceHandle({ host, root, topic, repository: named, sink: recording, keeping }),
        judgeDirectory: judgeDirectoryHandle({ host, root, topic, repository: named, sink: recording, record }),
        escalationDirectory: escalationDirectoryHandle({ host, root, topic, repository: named, sink: recording }),
        removeDirectories: (card) => removeCardDirectories({ host, root, topic, card, repository: named, sink: recording, record }),
        removeScratch: scratchRemover(recording),
        emptyDirectory: emptier(recording),
      }),
    };
  };
  if (!inline) {
    try {
      engine = await serviceEngine({ temporal: config.temporal, credentials, given: () => activitiesGiven(l3, memory) });
    } catch (failure) {
      return { text: `rigger ${verb}: the Temporal Service at ${config.temporal.address} did not take the engine, so no card was claimed: ${outsideText(failure.message)}`, code: 1 };
    }
  }
  // What the board held, as the one pull of a `once` read it.
  let seen;
  // The verb hands L3 the process's own environment, which L3 hands every dispatch it makes
  // (the architect's ruling 2, P7, on #467), and no maker: L3 dispatches it through L1.
  const [settledRun] = await Promise.allSettled([(async () => {
    const drained = push === undefined ? undefined : (handOver) => push({ sink, run: opened.run, config, repository: named, directory: state, handOver });
    l3 = loop({ host, config, board, decide, facts, l2, sink, kill, workspace, workspaceTip, workspaceLeft, judgeDirectory, escalationDirectory, removeDirectories, removeScratch, emptyDirectory, closedCards, state, readRecord, environment: process.env, run: opened.run, clock, drained, counting, claims: engine?.claims, memory });
    return verb === 'run' ? l3.run({ handOver, stop }) : l3.pull(limit, { seen: (held) => { seen = held; } });
  })()]);
  await engine?.close();
  if (handed.code === undefined) return rendered(settledRun, { onBoard: boardLine(seen) });
  // A kept-up run that ended answers only what it had not yet handed over (the architect's ruling 1175#6560236393, (b)).
  const refused = freshRefusals();
  const nothing = settledRun.status === 'fulfilled' && Array.isArray(settledRun.value) && settledRun.value.length === 0 && refused.length === 0;
  const { text, code } = nothing ? { text: '', code: 0 } : rendered(settledRun, { refused });
  return { text, code: Math.max(code, handed.code) };
}

/**
 * What the command prints for a `once` run, and the status it exits with. The limit is this
 * verb's own literal: `once` claims one card, whatever N the config declares.
 */
export const once = (options) => claimVerb('once', 1, options);
