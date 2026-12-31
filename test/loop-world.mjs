// ABOUTME: The harness L3's loop is proven through: the fake board with ready, redo and other
// cards, L0's handle on it, L2's column changes and next action, a held stand-in maker run through
// L1, and one sink, wired into a loop, with the waits and helpers that drive a run to its end and
// stop one mid-dispatch.

import { existsSync } from 'node:fs';
import { watch } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { loopAgent } from './loop-agent.mjs';
import { manualClock } from './loop-clock.mjs';
import config from '../rigger.config.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { worktreeTopic } from '../src/config/validate.mjs';
import { topicFor } from '../src/execution/workspace.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { repositoryAt } from './git-repository.mjs';
import { mkdirSync, realpathSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { installStandInAgent, standInAgent } from './stub-claude.mjs';
import { sweep } from './process-fixtures.mjs';
import { BACKSTOP, realNow, untilBackstop } from './process-fixtures.mjs';
import { after } from 'node:test';
import { agentFiles } from './verb-consumer.mjs';
import { spawnSync } from 'node:child_process';

/** The clock this repository's config declares, which no world here takes. */
const liveClock = config.clock;

/** One kind, selected by one label, in the shape a config's `kinds` takes. */
export const KINDS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['owner'] } };

/** The columns this repository's config declares, by key, as the read side's column read answers them. */
export const COLUMNS = config.board.columns;

/** A workspace stand-in's failed make, in the shape L1 hands L2. */
const failedWorkspace = (path, cause) => Object.assign(new Error(`L1 could not make workspace at ${path}: ${cause.message}`, { cause }), { code: 'WORKSPACE_NOT_MADE', path });

/** A body whose acceptance passes L2's form check under the title `Add a verb`. */
export const PASSING = '## Acceptance\n\n- The verb prints its help.\n';

/**
 * An issue numbered `number` that L2 would dispatch, one kind selecting it and its acceptance
 * passing, in the column displayed as `column`, holding `fieldValues`.
 */
export const cardIn = (number, column, fieldValues) => ({
  type: 'issue', repository: config.repo, number, title: 'Add a verb', body: PASSING, labels: ['type:change'], column, ...(fieldValues && { fieldValues }),
});

/** A ready issue numbered `number` that L2 would dispatch, on a board whose columns are `columns` by key. */
export const readyCard = (number, columns = COLUMNS) => cardIn(number, columns.ready);

/** One turn of the event loop: every step already queued runs before it ends. */
const oneTurn = () => new Promise((resolve) => setImmediate(resolve));
export { oneTurn };

/**
 * A clock a test steps, standing in for `owner.now` (`performance.now` unless given) while test
 * `t` runs: it reads `at` until the test moves it to `at + ms` with `step(ms)`, and counts its
 * reads, so a test can tell a wait polling it has looked at a reading.
 */
export function steppedClock(t, owner = performance, at = 1_000_000) {
  let now = at;
  let reads = 0;
  t.mock.method(owner, 'now', () => { reads += 1; return now; });
  return { step: (ms) => { now = at + ms; }, reads: () => reads };
}

/**
 * Settles once `clock` has been read twice more than when this was called, so a wait that polls
 * it has looked at its current reading and gone round again, or once `settled()` holds, whichever
 * comes first.
 */
export async function lookedAgain(clock, settled) {
  const from = clock.reads();
  await untilBackstop(() => clock.reads() >= from + 2 || settled());
}

/**
 * Steps `clock`, which a wait that has begun polls, to each of `steps` ms on in turn, and answers
 * whether `settled()` held once the wait had looked at each reading.
 */
export async function settledAfterSteps(clock, settled, steps) {
  const seen = [];
  for (const ms of steps) {
    clock.step(ms);
    await lookedAgain(clock, settled);
    seen.push(settled());
  }
  return seen;
}

/**
 * Builds, in a subtest of `t`, the world `build()` answers, as `{ attempts, emitter }`, has its
 * `emitter` record an L1 `dispatch.start` that gets no end, and lets the subtest end, so the world's
 * teardown waits on that dispatch. Answers whether the teardown had settled once `clock` was
 * stepped to each of `steps` ms on, and how many L1 `dispatch.end` events were tried by then. The
 * subtest is `todo`: a teardown that gives up fails it, which the caller asserts on, not the run.
 * A setup that fails rejects naming its failure. Either way the held dispatch is then given its
 * end, so a teardown still waiting on it ends whatever its bound.
 */
export async function teardownOverHeldStart(t, clock, build, steps) {
  let built;
  let setup;
  let bodyEnded = false;
  let settled = false;
  const held = { layer: 'L1', card: 1, dispatch: 'd-held' };
  const subtest = t.test('a world holding an accepted L1 dispatch.start with no end', { todo: 'its teardown gives up at the backstop, as the enclosing test asserts' }, () => {
    try {
      built = build();
      built.emitter(held).emit('dispatch.start', { command: 'claude', timeout: 1_000 });
    } catch (failure) {
      setup = failure;
      throw failure;
    }
    bodyEnded = true;
  }).finally(() => { settled = true; });
  try {
    // A setup that failed after the world's teardown had something to wait on leaves the subtest
    // unsettled, so its failure, and not the subtest, ends this wait.
    await untilBackstop(() => bodyEnded || settled || setup !== undefined);
    if (setup !== undefined || !bodyEnded) throw new Error(`the world's setup failed: ${setup?.message}`, { cause: setup });
    // Once the teardown has read its wait's first clock reading and looked again.
    await lookedAgain(clock, () => settled);
    const seen = await settledAfterSteps(clock, () => settled, steps);
    return { seen, ends: built.attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length };
  } finally {
    // Ends a teardown still waiting, so a failing run still ends.
    try { built?.emitter(held).emit('dispatch.end', { exit: 0 }); } catch {}
    await subtest;
  }
}

/** How far a clock its caller supplied may move on before a wait given no bound rejects. */
export const WAIT_WITHIN = 5_000;

/**
 * Settles once `condition` holds, checked at once and then once per turn of the event loop, and
 * rejects naming the condition and its bound once `within` milliseconds have passed without it.
 * The clock bounds the wait and is never what it waits on, and it sleeps for no time. Given no
 * bound, a wait on the host's clock has the backstop, which ends a hang and asks no speed of the
 * host, and a wait on a clock `now` its caller supplies has `WAIT_WITHIN`. Whatever bound and clock
 * it was given, it also rejects once the backstop has passed on `performance.now`, as the running
 * test has it, or on the real clock, so no wait goes on for ever.
 */
export async function waitFor(condition, within, now) {
  const bound = within ?? (now === undefined ? BACKSTOP : WAIT_WITHIN);
  const began = performance.now();
  const beganReal = realNow();
  const beganGiven = now === undefined ? began : now();
  while (!condition()) {
    // One reading of the host's clock a turn, which a test that steps it counts.
    const host = performance.now();
    if ((now === undefined ? host : now()) - beganGiven >= bound) throw new Error(`the condition ${condition} did not hold within ${bound} ms`);
    if (host - began >= BACKSTOP || realNow() - beganReal >= BACKSTOP) throw new Error(`the condition ${condition} did not hold within ${BACKSTOP} ms`);
    await oneTurn();
  }
}

/**
 * A positive wait: settles once `condition`, what the test next reads or acts on, holds, as
 * `waitFor` waits, within `within` milliseconds.
 */
export const positive = (condition, within, now) => waitFor(condition, within, now);

/**
 * A turn wait, for a test that counts the event loop's turns as its own measure while no maker
 * runs: `condition` counts them, and `waitFor`'s bound never passes within the turns it allows.
 */
export const turnWait = (condition) => waitFor(condition);

/**
 * A settling wait over `built`, a world: settles once `done`, the pull or run the test is waiting
 * on, has settled, or once `built` has settled as `settles` says, so a dispatch L3 makes, right or
 * wrong, has started and shows before the test reads. It looks first a turn after it is called, so
 * a pull or run fired just before it has recorded its trigger.
 */
export async function settling(built, done, within, now) {
  await oneTurn();
  await waitFor(() => done() || built.settles(), within, now);
}

/** A function answering whether `promise` has settled, fulfilled or rejected, for a wait to read. */
export function settledOf(promise) {
  let settled = false;
  promise.then(() => { settled = true; }, () => { settled = true; });
  return () => settled;
}

/**
 * Runs the stand-in agent `agent` installed once, to its exit, before any maker: Node ends the run
 * in a preload, before the stand-in's own code, so it records no run, takes no plan step and writes
 * nothing. The system holds the first exec of a file just written until it has assessed it, as
 * `warmed` (`test/process-fixtures.mjs`) records. Measured with Node 26.5.0 on macOS 27.0 on this
 * 12-CPU host on 2026-10-04 (#593), across 42 runs of `test/loop.test.mjs:87` alone at one-minute
 * loads of 9.92 to 20.65, a world's first exec of its stand-in reached the stand-in's first line
 * 664 to 3,373 ms after L1's `dispatch.start`, and every later exec 20 to 63 ms after. In one
 * whole suite, begun at a load of 12.18, the first execs took 5,061 to 5,556 ms, past
 * `WAIT_WITHIN`, and the settling wait over those makers ran out before they held. Paid here,
 * the assessment falls outside every wait that bounds a maker's start.
 */
function warmedAgent(agent) {
  const run = spawnSync(join(agent.dir, 'claude'), [], { env: { NODE_OPTIONS: '--import=data:text/javascript,process.exit()' }, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`warming the stand-in agent in ${agent.dir} failed: ${run.error?.message ?? run.stderr}`);
}

/**
 * The held makers of a world whose stand-in agent is `agent`, run as `role`, over `attempts`, the
 * world's record of every append L3, L2, L1 and L0 tried. Each maker is a stand-in process L1
 * started, which records a started marker and holds until the test releases it. `started` holds
 * each card's number at its maker's L3 `dispatch` event the sink accepted, so a card whose maker
 * never starts still counts there; the markers, not `started`, say that a maker process ran.
 * `most()` is the most makers L1 had running at once, from their `dispatch.start` and
 * `dispatch.end` attempts. The stand-in is run once here, before any maker, as `warmedAgent` says,
 * so no maker's start pays the system's assessment of a file just written.
 */
export function heldStandIns(agent, role, attempts) {
  if (agent.dir !== undefined) warmedAgent(agent);
  const started = [];
  // The pids of the stand-ins the test has released, whose markers may outlive the release a moment.
  const released = new Set();
  const pidOf = (number) => agent.holder(number, role);
  const heldNow = (number) => {
    const pid = pidOf(number);
    return pid !== undefined && !released.has(pid);
  };
  /** The numbers of the cards whose makers are held now, in the order their latest maker started. */
  const holding = () => [...new Set([...started].reverse())].reverse().filter(heldNow);
  const release = (number) => {
    const pid = pidOf(number);
    if (pid === undefined || released.has(pid)) throw new Error(`card ${number}'s maker stand-in is not held`);
    released.add(pid);
    agent.release(number, role);
  };
  return {
    started,
    heldNow,
    held: () => holding().length,
    holding,
    most: () => {
      const makers = new Set(attempts.filter((each) => each.layer === 'L3' && each.event === 'dispatch' && each.fields.role !== undefined).map((each) => each.dispatch));
      let running = 0;
      let most = 0;
      for (const each of attempts) {
        if (each.layer !== 'L1' || !makers.has(each.dispatch)) continue;
        if (each.event === 'dispatch.start') running += 1;
        if (each.event === 'dispatch.end') running -= 1;
        most = Math.max(most, running);
      }
      return most;
    },
    /** Releases every maker held now, each exiting as the world's `answer` says. */
    releaseAll: () => holding().forEach(release),
    /** Releases the held maker of card `number` alone, exiting as the world's `answer` says. */
    release,
  };
}

/**
 * A live view of the maker runs `agent` made whose working directory lies in `directory`, read
 * from its records each time it is read: an array whose entries are `{ start: { card }, at }`, the
 * card a run was for and the index in `events()` of L1's `dispatch.start` of that card's maker
 * dispatch the run was, matched in order. It holds none while `named` is false, for a world that
 * named no maker behaviour.
 */
export function makerRuns(agent, directory, events, named = true) {
  const read = () => {
    if (!named) return [];
    const root = realpathSync.native(directory);
    const recorded = events();
    const seen = {};
    return agent.runs().filter((run) => existsSync(run.cwd) && realpathSync.native(run.cwd).startsWith(`${root}/`)).map((run) => {
      seen[run.card] = (seen[run.card] ?? 0) + 1;
      const maker = recorded.filter((each) => each.layer === 'L3' && each.event === 'dispatch' && each.role !== undefined && each.card === run.card)[seen[run.card] - 1];
      return { start: { card: { number: run.card } }, at: recorded.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === maker?.dispatch) };
    });
  };
  return new Proxy([], {
    get: (target, key) => {
      const now = read();
      const value = Reflect.get(now, key);
      return typeof value === 'function' ? value.bind(now) : value;
    },
  });
}

/**
 * Every stand-in agent a world installed in a scratch directory its caller gave, so no test owns
 * it: `endStandIns` ends the runs of each.
 */
const unowned = [];

/**
 * Ends every run of every stand-in agent a world in this process installed in a scratch directory
 * its caller gave, for a caller with no test to end them, as `fullRunIn`'s child is.
 */
export function endStandIns() {
  for (const agent of unowned) sweep(agent.dir);
}

/**
 * The fake board whose columns are `columns` by key, holding `cards`: each a number, for a ready
 * card L2 would dispatch, or a board item as `cardIn` makes one.
 */
export const boardOf = (cards, columns = COLUMNS) => createFakeBoard({
  columns: Object.values(columns),
  items: cards.map((card) => (typeof card === 'number' ? readyCard(card, columns) : card)),
});

/**
 * L0's handle on `fake`, as L3 reads it: the column read reads the board's columns and answers
 * `columns` by key, as the read side's does for a config declaring them on a board holding them
 * all, and the priority read answers as the read side's
 * `readPriority` does for a config declaring `priority`, where none declared leaves every card's
 * `priority`, `declared` and `options` null. `beforeRead` runs as each priority read begins, and
 * `onRead` sees the items each one answers.
 */
export function handleOn(fake, { columns = COLUMNS, priority, beforeRead = () => {}, onRead = () => {} } = {}) {
  return {
    readColumns: async () => {
      await fake.operations.readColumns();
      return { ...columns };
    },
    readPriority: async () => {
      beforeRead();
      const answer = await fake.operations.readPriority(priority);
      onRead(answer.items);
      return answer;
    },
  };
}

/**
 * L0's handle on `fake`, as `handleOn` makes it with nothing given, but whose column read answers
 * one turn of the event loop later, as a board read slower than the fake's would.
 */
export function readingLater(fake) {
  const handle = handleOn(fake);
  return {
    ...handle,
    readColumns: async () => {
      await oneTurn();
      return handle.readColumns();
    },
  };
}

/**
 * L2's column changes over `fake`, and L3's loop over both under `concurrency` (none declared
 * where it is undefined), for a config whose board declares `columns` by key and whose L0 handle
 * reads priority under `priority`. L2's next action is the real one, answering from what the
 * world's forge holds: where `fresh`, once a card's dispatch has returned in this world, whatever
 * its exit, the forge holds an open pull request from its line of work, so L2 has nothing more to
 * do for it, as the markers of its kind's judges, owner alone, leave it. `board` is L0's
 * handle, and `items` stands in for the board's writes. The sink writes to the state directory
 * `directory`, a new temporary one where none is given, under the run id `run`.
 * `kill` is the start's kill L3 is handed, standing in for L1's kill of recorded groups, and
 * kills nothing where none is given: L1's own dispatch contains each maker's group as it ends.
 *
 * The maker is always L1's real dispatch of the role L2 names, run as a stand-in agent, a
 * `claude` the world puts first on the `PATH` of the environment L3 hands every dispatch.
 * `dispatches` holds the makers, as `heldStandIns` says: each records a started marker and holds
 * until the test releases it. `answer(card)` says what a released maker does, handed the board
 * item as L3 read it: a result `{ exit }` exits with that code, and where it exits 0 the maker has opened a pull
 * request on the world's forge. An answer that is an Error is a maker that never starts: the world
 * answers that card a workspace path that does not exist, so L1 rejects with `NOT_STARTED`, and
 * the outcome L2 receives is still `rejected`.
 *
 * `scratch` is the directory the world makes its workspaces and its stand-in agent in, outside the
 * state directory: a new temporary one where none is given, whose stand-ins the test's teardown
 * ends whether it passed or failed. A caller giving one ends them itself, through `endStandIns`.
 *
 * `decide` hands L2's next action the card, the attempt's outcomes so far, `kinds`, the kinds it
 * selects from, `KINDS` where none are given, this repository's roles, and `provisioning`, the
 * steps those kinds may list, none where none are given, so a card of this world selects no step
 * unless a test lists one. `workspace` is L1's workspace handle L3 is handed, and where none is
 * given a stand-in makes and answers `workspaces/rigger-<card>` under `scratch`, and records
 * nothing. `state` is the state directory L3 hands L1's dispatch, which is `directory`, as in
 * production the stream and L1's record of process groups share one directory. `judgeDirectory`
 * is L1's make of a judge's directory L3 is handed, and where none is given a stand-in makes `main`
 * and `head` as plain directories under `scratch`, as `makingJudgeDirectories` does, and answers
 * them with the card's scratch base and the repository beside them, as L1's make answers them.
 *
 * `handed` records, at each maker's L3 `dispatch` event the sink accepted, `{ card }`, the board
 * item as L3 read it at the pull that claimed it, and `decisions` every next action L2 gave L3, as
 * `{ card, action, pull }`, where `pull` counts the pull triggers fired so far.
 *
 * `repository` is the fake repository the forge holds beside the board, seeded with `forge`, and
 * by default its issues share the board's issue facts, with no branch or pull request. L2's facts call, which L3 awaits before it claims, is
 * the real one over its reads, and L2's column changes read its pull requests to settle a maker's
 * outcome. A card whose maker exited 0, or any maker's card where `fresh`, holds an open pull
 * request from its line of work from L1's `dispatch.end` for it on, as a maker that opened one
 * would leave it. Both answer from memory,
 * with no process or file read.
 *
 * `claims`, where given, is the claims dependency L3 is handed, such as the double
 * `claimsDouble` in `test/claims-double.mjs` makes, and where none is given L3 takes v0's inline path.
 * `memory`, where given, is the no-clock run's memory L3 is handed, the one a claims double
 * records the judges its claims start into, as the card workflow's activities do.
 * `poll`, where given, declares a clock trigger that never comes due, so a run is held up and reads
 * the board each `poll` ms of `clock`, which must then be given.
 *
 * `eventRecord`, where given, is called with the reader of the events recorded so far and answers the
 * reader the verb would hand L2 and L3, and where none is given neither reads the event record.
 *
 * `closedCards`, where given, stands in for L1's look at closed cards' directories, as `loop()` takes it.
 *
 * `appended` is handed each append the sink accepted, as `attempts` records it, as the sink
 * accepts it and before the layer that made it goes on.
 *
 * `sequence` records, in the one order they happened, each board move once the board has made
 * it, as `{ move, column }` with the item's id and the column's display name, each maker's start,
 * as `{ start }` with the item's id at its L3 `dispatch` event, and each append the sink accepted,
 * as `{ append, layer, card }` with the event's name. `attempts` records every append any layer
 * tried, refused or not, as `{ layer, card, dispatch, event, fields, accepted }`, apart from
 * `sequence`, so a wait reads it even where the sink refuses every append.
 *
 * L2 and L3 share one sink, whose clock ticks once per event, so no two events share a time.
 * `layers` records the layer of every emitter L3 asks the sink for, L1's and L0's included, since
 * L3 hands its sink to every dispatch. `refuseAppends(reason, next)`
 * has the shared sink refuse the next `next` appends, or every append from then on where no
 * count is given, each with an error carrying `reason`, and `acceptAppends()` has it accept
 * again; the sink itself is the real one throughout, and what the two switch is whether an
 * append reaches it.
 */
/** A supplied host reaches L3 unchanged; makerHold defaults to the held-maker fixture route. */
export function controlledWorld({ clock = manualClock(), codex, ...options } = {}) {
  const agent = loopAgent(clock, codex);
  return world({ clock, host: agent.host, ...options, controlled: agent });
}

export function world({ controlled,
  cards = [1, 2, 3, 4], columns = COLUMNS, priority, fake = boardOf(cards, columns), concurrency, fresh = true, answer = () => ({ exit: 0, output: '' }), run = 'r-test',
  items = fake.operations, board = handleOn(fake, { columns, priority }), directory = temporaryDirectory('rigger-loop-'),
  kill = async () => {}, kinds = KINDS, provisioning = {}, forge = {}, scratch,
  workspace, workspaceTip, judgeDirectory, removeDirectories = async () => {}, clock, host, makerHold = true, appended = () => {}, claims, poll,
  memory, eventRecord, closedCards,
} = {}) {
  const phaseTrace = [{ phase: 'warm.start', at: performance.now() }];
  if (process.env.RIGGER_596_PHASE_ACTIVE) {
    const startKill = kill;
    kill = async (...args) => {
      phaseTrace.push({ phase: 'kill.start', at: performance.now() });
      try { return await startKill(...args); }
      finally { phaseTrace.push({ phase: 'kill.end', at: performance.now() }); }
    };
  }
  // Whether the test that made this world has ended. From then on the sink refuses every append
  // and no workspace is answered, so a run the test left going starts nothing and records
  // nothing, and teardown ends its stand-ins and waits out every L1 dispatch still in flight
  // before any directory of the world is removed. A world in a caller's scratch has no test.
  let stopped = false;
  if (scratch === undefined) {
    after(async () => {
      stopped = true;
      if (controlled) controlled.finish();
      else sweep(agent.dir);
      // A dispatch a slow host keeps in flight is waited out up to the backstop (PV-U31, PV-K26).
      await waitFor(() => inFlight() === 0, BACKSTOP);
    });
  }
  const under = scratch ?? temporaryDirectory('rigger-loop-scratch-');
  const own = scratch === undefined ? undefined : join(scratch, `stand-in-${unowned.length}`);
  if (own !== undefined) mkdirSync(own, { recursive: true });
  const agent = controlled ?? (own === undefined ? standInAgent() : installStandInAgent(own));
  if (own !== undefined && !controlled) unowned.push(agent);
  const makers = [...new Set(Object.values(kinds).map((kind) => kind.maker))];
  if (makers.length !== 1) throw new Error(`a world's kinds name one maker role, and these name ${makers.join(', ')}`);
  const [role] = makers;
  // Each failure of a supplied workspace, as it happens. L3 hands such a failure to L2 and the run
  // goes on, so a test whose own workspace never fails reads it here.
  const workspaceFailures = [];
  if (workspace !== undefined && workspace !== null) {
    const supplied = workspace;
    workspace = (...args) => {
      const answer = new Promise((resolve) => resolve(supplied(...args)));
      answer.catch((failure) => { workspaceFailures.push(failure); });
      return answer;
    };
  }
  const making = workspace ?? (async (card) => {
    const path = join(under, 'workspaces', `rigger-${card}`);
    try {
      mkdirSync(path, { recursive: true });
    } catch (cause) {
      throw failedWorkspace(path, cause);
    }
    holdAgentFiles(path);
    const repository = join(under, 'workspaces', 'repository');
    if (!existsSync(repository)) repositoryAt(repository);
    return { path, branch: topicFor(worktreeTopic(settings), card), scratch: join(under, 'workspaces', 'scratch', `rigger-${card}`), repository };
  });
  const attempts = [];
  const settings = { ...config, board: { ...config.board, columns } };
  delete settings.concurrency;
  if (concurrency !== undefined) settings.concurrency = concurrency;
  // A world has a clock only where its test asks for one, by `poll` or by setting its own in the config.
  if (settings.clock === liveClock) delete settings.clock;
  // A trigger that never comes due within a test holds the run up, so its polls alone read the board.
  if (poll !== undefined) settings.clock = { poll, triggers: { later: { interval: 3_600_000, anchor: new Date(clock.now()).toISOString(), catchUp: 'skip', job: 'report' } } };
  const sequence = [];
  // No stream is a stream holding no event: the sink writes the file at its first accepted append.
  const recorded = () => (existsSync(streamPath(directory)) ? readEvents(directory) : []);
  const moving = {
    ...items,
    moveItem: async (id, column) => {
      await items.moveItem(id, column);
      sequence.push({ move: id, column });
    },
  };
  let tick = 0;
  const real = openSink({ directory, run, now: () => (tick += 1) });
  /** Why the sink refuses an append now, or null while it accepts them, and how many more it refuses. */
  let refusing = null;
  let refusals = Infinity;
  const sink = {
    emitter: (context) => {
      const emitter = real.emitter(context);
      return {
        emit: (event, fields) => {
          const attempt = { layer: context.layer, card: context.card, dispatch: context.dispatch, event, fields, accepted: false };
          if (process.env.RIGGER_596_PHASE_ACTIVE) attempt.at = performance.now();
          attempts.push(attempt);
          observe(attempt);
          if (stopped) throw new Error('the test that made this world has ended, so it records nothing more');
          if (refusing !== null && refusals > 0) {
            refusals -= 1;
            throw new Error(refusing);
          }
          emitter.emit(event, fields);
          attempt.accepted = true;
          sequence.push({ append: event, layer: context.layer, card: context.card });
          accepted(attempt);
          appended(attempt);
        },
      };
    },
  };
  const layers = [];
  const l3Sink = {
    emitter: (context) => {
      layers.push(context.layer);
      return sink.emitter(context);
    },
  };
  const repository = createFakeRepository({ repo: settings.repo, issues: fake.issues(), ...forge });
  const record = eventRecord?.(recorded);
  const l2 = columnChanges({ config: settings, sink, items: moving, reads: repository.operations, answers: record, repositoryWrites: {
    postComment: (...args) => repository.postComment(...args), mergePullRequest: repository.mergePullRequest,
    postIssueComment: (...args) => repository.postIssueComment(...args),
    addIssueLabel: async (number, label) => {
      const labels = await repository.addIssueLabel(number, label);
      fake.setIssueLabels(settings.repo, number, labels.map(({ name }) => name));
      return labels;
    },
  } });
  if (process.env.RIGGER_596_PHASE_ACTIVE) {
    const settle = l2.settled.bind(l2);
    l2.settled = async (card, ...args) => {
      phaseTrace.push({ phase: 'l2.settled.start', at: performance.now(), card: card.number });
      try { return await settle(card, ...args); }
      finally { phaseTrace.push({ phase: 'l2.settled.end', at: performance.now(), card: card.number }); }
    };
  }
  const decisions = [];
  const pulls = () => recorded().filter((event) => event.run === run && event.trigger === 'pull').length;
  const decide = (card, outcomes, options = {}) => {
    const action = nextAction(card, kinds, undefined, { roles: settings.roles, provisioning, outcomes, sink, ...options });
    if (process.env.RIGGER_596_PHASE_ACTIVE) phaseTrace.push({ phase: 'l3.decision', at: performance.now(), card: card.number, action: action.action });
    decisions.push({ card: card.number, action, pull: pulls() });
    return action;
  };
  const facts = factsCall({ config: settings, reads: repository.operations, decide, readsBlockers: true, ...(record === undefined ? {} : { answers: { record, sink } }) });
  // What an idle poll counts a set-aside card through, which, as the verb's, records and decides nothing (`R-SCHED-158`).
  const counting = factsCall({ config: settings, reads: repository.operations, readsBlockers: true, ...(record === undefined ? {} : { answers: { record } }),
    decide: (card) => nextAction(card, kinds, undefined, { roles: settings.roles, provisioning, sink: { emitter: () => ({ emit: () => {} }) } }) });
  /** Opens a pull request from card `number`'s line of work, where none is open from it yet. */
  const openFrom = (number) => {
    const head = topicFor(worktreeTopic(settings), number);
    const { pullRequests } = repository.held();
    if (pullRequests.some((pull) => pull.head === head && !pull.merged && !pull.closed)) return;
    repository.open({ number: 1000 + pullRequests.length, head, sha: String(number).padStart(40, '0') });
  };
  const dispatches = heldStandIns(agent, role, attempts);
  phaseTrace.push({ phase: 'warm.end', at: performance.now() });
  if (process.env.RIGGER_596_PHASE_ACTIVE) {
    const releaseAll = dispatches.releaseAll;
    dispatches.releaseAll = () => {
      for (const card of dispatches.holding()) phaseTrace.push({ phase: 'stand-in.signal', at: performance.now(), card, pid: agent.holder(card, role) });
      return releaseAll();
    };
  }
  const seenRuns = new Set();
  const seenMarkers = new Set();
  const sampleTrace = () => {
    for (const run of agent.runs()) {
      if (seenRuns.has(run.pid)) continue;
      seenRuns.add(run.pid);
      phaseTrace.push({ phase: 'stand-in.exec.observed', at: performance.now(), card: run.card, pid: run.pid });
    }
    for (const card of dispatches.started) {
      const pid = agent.holder(card, role);
      if (pid === undefined || seenMarkers.has(pid)) continue;
      seenMarkers.add(pid);
      phaseTrace.push({ phase: 'held.marker.observed', at: performance.now(), card, pid });
    }
  };
  const traceWatcher = !controlled && process.env.RIGGER_596_PHASE_ACTIVE ? watch(agent.dir, sampleTrace) : null;
  if (traceWatcher) after(() => traceWatcher.close());
  const handed = [];
  // The dispatch ids of the makers L3 started, by card.
  const makerIds = new Map();
  // Each card as L3 last read it from the board, which is what L3 claimed it as.
  const read = new Map();
  // Each attempt's answer is read as L3 asks for its workspace, so the stand-in holds and then exits
  // as `answer` says, or, for an Error, the maker is handed a workspace that does not exist.
  workspace = async (number) => {
    if (stopped) throw new Error(`the test that made this world has ended, so card ${number} gets no workspace`);
    const given = answer(read.get(number) ?? { number });
    if (given instanceof Error) {
      // Answered as the handle answers, so a maker that never starts reaches L3's dispatch event
      // in the same turn one that starts would.
      return (async () => ({ path: join(under, 'never-made', `rigger-${number}`) }))();
    }
    agent.plan(number, role, { hold: makerHold, exit: given.exit });
    return making(number);
  };
  /** What a maker's L3 `dispatch` attempt and L1 `dispatch.end` attempt record, whether or not the sink accepts them. */
  const observe = ({ layer, card, dispatch, event, fields }) => {
    if (layer === 'L3' && event === 'dispatch' && fields.role !== undefined) makerIds.set(dispatch, card);
    if (layer === 'L1' && event === 'dispatch.end' && makerIds.has(dispatch) && (fields.exit === 0 || fresh)) openFrom(card);
  };
  /** What a maker's L3 `dispatch` event records once the sink has accepted it. */
  const accepted = ({ layer, card, dispatch, event }) => {
    if (layer !== 'L3' || event !== 'dispatch' || !makerIds.has(dispatch)) return;
    const item = read.get(card);
    dispatches.started.push(card);
    handed.push({ card: item });
    sequence.push({ start: item?.id });
  };
  // Each pull trigger L3 fires reads the board, then awaits L2's facts call and claims in the same
  // step as the call answers. The facts call here reads from memory alone, so a trigger whose
  // priority read has settled, or whose read failed, has made its claims by the next turn.
  let readsEnded = 0;
  const ending = (read) => async (...args) => {
    try {
      return await read(...args);
    } catch (failure) {
      readsEnded += 1;
      throw failure;
    }
  };
  if (process.env.RIGGER_596_PHASE_ACTIVE) {
    board = { ...board };
    for (const name of ['readColumns', 'readPriority', 'readItems']) {
      if (typeof board[name] !== 'function') continue;
      const read = board[name].bind(board);
      board[name] = async (...args) => {
        phaseTrace.push({ phase: `${name}.start`, at: performance.now() });
        try { return await read(...args); }
        finally { phaseTrace.push({ phase: `${name}.end`, at: performance.now() }); }
      };
    }
  }
  const watched = board;
  board = {
    readColumns: ending((...args) => watched.readColumns(...args)),
    // The lane's read of a card it reaches, which no trigger counts: the board's own, where L0's handle has none.
    readItems: (...args) => (watched.readItems ?? fake.operations.readItems)(...args),
    readPriority: async (...args) => {
      try {
        const answer = await watched.readPriority(...args);
        for (const item of answer.items) read.set(item.number, structuredClone(item));
        return answer;
      } finally {
        readsEnded += 1;
      }
    },
  };
  // L3's read of the state of an issue a hold's closer names, where the handle given has one.
  if (watched.readIssueState !== undefined) board.readIssueState = (...args) => watched.readIssueState(...args);
  /** How many dispatches L1 has recorded the start of and not yet tried to record the end of. */
  const inFlight = () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length
    - attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length;
  const triggered = () => attempts.filter((each) => each.layer === 'L3' && each.event === 'trigger' && each.fields.trigger === 'pull').length;
  /** The cards whose claims L3 holds: an accepted `pull` with no `slot.release` tried for it since. */
  const claimed = () => {
    const open = new Set();
    for (const each of attempts) {
      if (each.layer !== 'L3') continue;
      if (each.event === 'pull' && each.accepted) open.add(each.card);
      if (each.event === 'slot.release') open.delete(each.card);
      // A merge claim holds no slot, so its merge's end ends it, and so does a merge start the sink refused.
      if (each.event === 'merge.end' || (each.event === 'merge.start' && !each.accepted)) open.delete(each.card);
    }
    return [...open];
  };
  return {
    phaseTrace,
    sampleTrace,
    closeTrace: () => traceWatcher?.close(),
    fake, l2, dispatches, sequence, layers, handed, decisions, directory,
    repository,
    attempts,
    agent,
    sink: l3Sink,
    /** Each failure of a supplied workspace so far, in the order they happened. */
    workspaceFailures,
    /**
     * Whether the world has settled: every claim L3 holds is held at a stand-in that has started
     * and is unreleased, and no pull trigger is between its trigger event and its claims.
     */
    settles: () => triggered() === readsEnded && claimed().every(dispatches.heldNow),
    /** Has the shared sink refuse the next `next` appends, or every one from now on, each with an error carrying `reason`. */
    refuseAppends: (reason = 'the event sink refuses every append', next = Infinity) => {
      refusing = reason;
      refusals = next;
    },
    /** Has the shared sink accept appends again. */
    acceptAppends: () => { refusing = null; },
    /** Every event the run has recorded so far, in the order recorded. */
    events: recorded,
    /** The events L3 recorded so far, in order. */
    l3Events: () => recorded().filter((event) => event.layer === 'L3'),
    loop: loop({ config: settings, board, decide, facts, l2, sink: l3Sink, kill, workspace, workspaceTip: workspaceTip ?? (async ({ card }) => repository.held().pullRequests.find((pull) => pull.head === topicFor(worktreeTopic(settings), card) && !pull.merged)?.sha), judgeDirectory: judgeDirectory ?? makingJudgeDirectories(join(under, 'workspaces')), removeDirectories, state: directory, readRecord: record, environment: { ...process.env, PATH: agent.first() }, run, clock, host, claims, memory, counting, closedCards }),
  };
}

/**
 * L2's facts call over the board `config` names, handing `decide` each card with what the forge
 * holds of it: through a fake repository holding nothing for any card, so the forge holds nothing
 * for any card. It answers from memory, with no process or file read.
 */
export const factsOverNothing = (config, decide) => factsCall({ config, reads: createFakeRepository().operations, decide });

/**
 * The forge adapter's repository reads, standing in for `repositoryReads`, over a fake repository
 * holding nothing, with `read` as their read of the pull requests from a line of work. Each answers
 * from memory, with no process or file read.
 */
export const readsWith = (read) => ({ ...createFakeRepository().operations, readPullRequests: read });

/**
 * `readsWith(read)`, whose reads of the pull request's mergeability, its base branch's effective
 * rules and its check states also answer for the pull request `read` serves: mergeability the
 * forge cannot yet say, no required check, and so no check state.
 */
export const readsServing = (read) => ({ ...readsWith(read), readMergeable: async () => 'unknown', readEffectiveRules: async () => [], readCheckStates: async () => ({}) });

/** The SHA the pull request `oneOpenFromEveryLine` answers is at. */
const OPEN_HEAD = '0'.repeat(40);

/**
 * A pull-request read, standing in for the read side's, that answers one open pull request, #1,
 * from every line of work it is asked about, from memory.
 */
export const oneOpenFromEveryLine = async () => ({ open: [{ number: 1, head: OPEN_HEAD, base: 'main' }], merged: [], closed: [] });

/** Writes into `directory` the agent file each role of this repository's config names, as the main line it stands for holds them. */
export function holdAgentFiles(directory) {
  for (const [agent, content] of Object.entries(agentFiles(config))) {
    mkdirSync(dirname(join(directory, agent)), { recursive: true });
    writeFileSync(join(directory, agent), content);
  }
}

/**
 * A workspace stand-in that makes the directory it answers, holding the roles' agent files, `rigger-<card>` under `under`, and
 * answers it as L1's workspace handle does, with the card's scratch base `scratch/rigger-<card>`
 * under `under` as `scratch`, which it does not make, and as `repository` an empty git repository,
 * `repository/` under `under`, which it makes once, recording in its `made` each card and path it
 * made.
 */
export function makingWorkspaces(under) {
  const made = [];
  const repository = join(under, 'repository');
  const handle = async (card) => {
    const path = join(under, `rigger-${card}`);
    await mkdir(path, { recursive: true }).catch((cause) => {
      throw failedWorkspace(path, cause);
    });
    holdAgentFiles(path);
    if (!existsSync(repository)) repositoryAt(repository);
    made.push({ card, path });
    return { path, scratch: join(under, 'scratch', `rigger-${card}`), repository };
  };
  return Object.assign(handle, { made });
}

/**
 * A stand-in for L1's make of a judge's directory, `judgeDirectory(card, role, head)`, that makes
 * `judges/rigger-<card>/<role>` under `under` and `main`, holding the roles' agent files, and `head` in it as plain directories, and
 * answers them as L1's make does: the judge's directory as `path`, `main` and `head`, the card's
 * scratch base `scratch/rigger-<card>` under `under` as `scratch`, which it does not make, and as
 * `repository` an empty git repository, `repository/` under `under`, which it makes once. It records
 * in its `made` each card, role, head and path it made. It proves L3's ordering of the make before
 * a judge's dispatches, and nothing of L1's replace rule.
 */
export function makingJudgeDirectories(under) {
  const made = [];
  const repository = join(under, 'repository');
  const handle = async (card, role, head) => {
    const path = join(under, 'judges', `rigger-${card}`, role);
    await mkdir(join(path, 'main'), { recursive: true });
    holdAgentFiles(join(path, 'main'));
    await mkdir(join(path, 'head'), { recursive: true });
    if (!existsSync(repository)) repositoryAt(repository);
    made.push({ card, role, head, path });
    return { path, main: join(path, 'main'), head: join(path, 'head'), scratch: join(under, 'scratch', `rigger-${card}`), repository };
  };
  return Object.assign(handle, { made });
}

/** Each card on `fake` by number, with the display name of the column it is in now. */
export const columnsOf = async (fake) => Object.fromEntries((await fake.operations.readItems()).map((item) => [item.number, item.column]));

/**
 * The most rounds a run is driven before the test gives up on it. A judgment, whose premise is a
 * measurement with stand-in maker processes: across three full `npm test` runs with Node 26.5.0 on
 * macOS 27.0 on this 12-CPU host on 2026-10-03, at one-minute loads of 20.85, 19.38 and 20.00 as
 * each began, every one of the 30 drives a run made ended within 6 rounds. A round waits until the
 * world has settled, so a run still going after this many never ends.
 */
export const DRIVEN_ROUNDS = 100;

/**
 * Starts one run of `built`'s loop, and releases every held maker each time the loop has made
 * every start it can, as a settling wait says, until the run ends. Answers the run's own settling,
 * so a run that fails rejects here with its failure unchanged. A run still going after
 * `DRIVEN_ROUNDS` rounds rejects here, naming the dispatches it started.
 * A caller that sets `built.released` has the drive reject at its next round, so it starts no wait
 * after that.
 */
export async function drive(built, now) {
  let ended = false;
  const run = built.loop.run().finally(() => {
    ended = true;
  });
  run.catch(() => {});
  for (let round = 0; !ended; round += 1) {
    // A caller that has set `built.released` ends the drive here, before another wait reads a clock.
    if (built.released) throw new Error(`the drive was released before the run ended, having started dispatches ${built.dispatches.started}`);
    if (round === DRIVEN_ROUNDS) throw new Error(`the run had not ended after ${DRIVEN_ROUNDS} rounds, having started dispatches ${built.dispatches.started}`);
    // A caller passing no clock waits up to the backstop; one passing `now` keeps `waitFor`'s.
    await settling(built, () => ended, now === undefined ? BACKSTOP : undefined, now);
    built.dispatches.releaseAll();
  }
  return run;
}

/**
 * A first engine's run over a new fake board holding ready cards 1, 2 and 3, at concurrency 2,
 * stopped while the makers of cards 1 and 2 are unfinished: they are held and never released,
 * so nothing more of that engine reaches the board, which is left with 1 and 2 in the coding
 * column and 3 in the ready column. Its sink writes to the state directory `directory`, and its
 * world makes its stand-ins in `scratch`, as `world` says. The test's teardown ends them, or, where
 * `scratch` is given, `endStandIns`. Answers the board, the only thing a second engine is to share
 * with the first.
 * A caller passing `failing` has it called with the first run's failure as it happens, so it can
 * tell its fixture's setup failing without waiting for the wait to give up.
 */
export async function stoppedRun({ directory, scratch, now, build = world } = {}) {
  const fake = boardOf([1, 2, 3]);
  const first = build({ fake, concurrency: 2, directory, run: 'r-first', scratch });
  // The first run's failure, where it has one: a wait for makers that never held carries it as its
  // failure's cause, so a caller can tell why they never held.
  let failed;
  const { failing } = arguments[0] ?? {};
  first.loop.run().catch((failure) => { failed = failure; failing?.(failure); });
  // Positive: until cards 1 and 2 are held.
  // A caller passing no clock waits up to the backstop; one passing `now` keeps `waitFor`'s.
  try {
    await positive(() => first.dispatches.held() === 2, now === undefined ? BACKSTOP : undefined, now);
  } catch (expired) {
    throw failed === undefined ? expired : Object.assign(expired, { cause: failed });
  }
  if (first.dispatches.holding().join() !== '1,2') throw new Error(`the first run was not stopped mid-dispatch of cards 1 and 2: ${first.dispatches.holding()}`);
  return fake;
}
