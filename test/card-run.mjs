// ABOUTME: Takes one dispatching claim of a card through the card workflow's own choices and L3's real
// activities, in the test's process: what a `card-<n>` run does, with no Service. And an engine over
// a workers world, for a deterministic test and a host test to start alike.

import { MockActivityEnvironment } from '@temporalio/testing';

import { dispatchingNext, dispatchFailed, escalationNext, judgeFinished, judgingNext, panelNext, retryNext } from '../src/scheduling/card-steps.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { readSide } from '../src/substrate/forge/read.mjs';
import { CARD } from './activities-world.mjs';
import { holdingRun } from './loop-clock.mjs';

/** The ids a failure the card workflow makes names, here fixed. */
const RUN = `run r-card of workflow card-${CARD}`;

/** The worker's log, which no test here reads. */
const SILENT = Object.fromEntries(['log', 'trace', 'debug', 'info', 'warn', 'error'].map((level) => [level, () => {}]));

/** What `run` came to, as `settling` in `src/scheduling/workflows.mjs` answers it. No run here is cancelled. */
const settling = (run) => run().then((value) => ({ value }), (failure) => ({ failure, cancellation: false }));

/**
 * Runs card `card`'s claim over `acts`, each in Temporal's mock activity environment, and answers
 * the run's result or rejects as the run fails. Each is scheduled at `now`, the world's clock. `ran`
 * gains each activity's type as it starts.
 *
 * Every step is one `src/scheduling/card-steps.mjs` answers. What each step runs is copied from
 * `dispatching`, `escalated`, `panel`, `judging` and `dispatched` in `src/scheduling/workflows.mjs`,
 * for the steps a card with no provisioning step, hold or removal takes; any other step throws. The
 * test of E10 and E11 in `test/card-workflow-host.test.mjs` ties the sequence of a routed judge's
 * failures to the one the Service records.
 */
export async function cardRun(acts, { card, now, ran = [] }) {
  const env = new MockActivityEnvironment({ startToCloseTimeoutMs: 900_000, currentAttemptScheduledTimestampMs: now }, { logger: SILENT });
  const act = (name, input = {}) => {
    ran.push(name);
    return env.run(acts[name], { card, ...input });
  };
  const driven = async (next, runs) => {
    const done = [];
    for (;;) {
      const step = next(done);
      if (step.step === 'return') return step.answer;
      if (step.step === 'throw') throw step.failure;
      if (runs[step.step] === undefined) throw new Error(`this run takes no step ${step.step}`);
      done.push({ ...step, ...(await settling(() => runs[step.step](step))) });
    }
  };
  const dispatched = async (input, { heartbeatInterval }) => {
    try {
      return await act('dispatchRole', { ...input, interval: heartbeatInterval });
    } catch (failure) {
      const next = dispatchFailed({ name: 'dispatchRole', input, failure, cancelled: false, run: RUN });
      throw next.step === 'throw' ? next.failure : new Error(`this run takes no step ${next.step}`);
    }
  };
  const settlingJudge = async (judge) => {
    const settled = await act('settleJudge', { judge });
    if (judgeFinished(settled)) await act('removeWorkspace', { finished: true, judge });
    return settled;
  };
  const judging = (decision, { role: judge, steps }) => driven((done) => judgingNext({ steps, done }), {
    prepareWorkspace: () => act('prepareWorkspace', { judge }),
    dispatchRole: () => dispatched({ judge }, decision),
    settleJudge: () => settlingJudge(judge),
  });
  const escalated = (decision, placed) => driven((done) => escalationNext({ card, decision, placed, done }), {
    write: () => act('escalate'),
    prepare: () => act('prepareWorkspace', { escalation: true }),
    dispatch: ({ written }) => dispatched({ escalation: true }, written),
    settle: () => act('settleRole'),
    owner: () => act('escalate'),
  });
  const panel = async (decision) => {
    const trying = (judge) => settling(() => judging(decision, judge));
    const firsts = await Promise.all(decision.judges.map(trying));
    const retried = [];
    for (let at = retryNext(firsts, retried); at !== undefined; at = retryNext(firsts, retried)) retried.push({ at, ...(await trying(decision.judges[at])) });
    return driven((done) => panelNext({ card, tries: [...firsts, ...retried], done, cancelled: false, run: RUN }), {
      decide: () => act('decide'),
      escalate: ({ decision: decided }) => escalated(decided),
    });
  };
  return driven((done) => dispatchingNext({ card, done }), {
    decide: () => act('decide'),
    claim: () => act('changeColumn'),
    prepare: () => act('prepareWorkspace'),
    dispatch: ({ decision }) => dispatched({}, decision),
    settle: () => act('settleMaker'),
    empty: () => act('removeWorkspace', { finished: true }),
    move: () => act('changeColumn'),
    panel: ({ decision }) => panel(decision),
    escalate: ({ decision, placed }) => escalated(decision, placed),
  });
}

/**
 * The activity types, in order, of a run whose one judge fails the second time and whose escalation
 * goes to a role that exits 0: what E10's run records on the Service.
 */
export const ROUTED_JUDGE_RUN = Object.freeze(['decide', 'changeColumn', 'prepareWorkspace', 'dispatchRole', 'settleJudge', 'decide', 'escalate', 'prepareWorkspace', 'dispatchRole', 'settleRole']);

/**
 * One start of the engine over `side`, a workers world: a new loop over its forge, record and state,
 * claiming through `claims`. With `clock`, a clock trigger keeps its runs up.
 */
export function engineOver(side, { claims, clock }) {
  const none = async () => { throw new Error('the card workflow makes and removes the directories'); };
  // The world's board holds no priority field, so the pull is handed a board declaring none.
  const { priority, ...declared } = side.config.board;
  return loop({
    config: clock === undefined ? side.config : { ...side.config, clock: holdingRun(clock) },
    board: readSide({ ...declared, repo: side.config.repo }, { send: side.given.send, emitter: side.given.sink.emitter({ layer: 'L0' }) }), facts: side.given.facts, l2: side.given.changes(side.given.send), sink: side.given.sink,
    kill: async () => {}, workspace: none, judgeDirectory: none, removeDirectories: none, state: side.state, readRecord: side.given.readRecord,
    environment: {}, run: 'r-engine', clock, claims,
  });
}
