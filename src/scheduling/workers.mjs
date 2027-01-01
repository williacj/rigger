// ABOUTME: L3's `rigger` and `rigger-merge` workers for one engine process, over one set of L3's
// activities: one `activities()` instance and its Dispatch activities, sharing one map of L2's
// answers, so the merge on `rigger-merge` and its settle on `rigger` read the same answer; and the
// engine `run` and `once` start on the Temporal Service, both workers and the claims through it.

import { fileURLToPath } from 'node:url';

import { activities, dispatchActivities, logged, reporting } from './activities.mjs';
import { cardClaims } from './claims.mjs';
import { FAILURE_TYPES } from './failures.mjs';
import { EVENT_REFUSED } from '../substrate/process.mjs';
import { QUIET, activityAwaited, activityBeat, clientConnection, mergeWorker, serviceContact, temporalWorker, workerConnection, workflowBundle } from '../substrate/temporal.mjs';

/** The card workflow's code and its failure converter, as the workers and the client load them. */
const WORKFLOWS = fileURLToPath(new URL('./workflows.mjs', import.meta.url));
const CONVERTER = fileURLToPath(new URL('./failures.mjs', import.meta.url));

/**
 * The activities both workers of one process run: L3's activities over `given`, as `activities`
 * takes it, and its Dispatch activities over `given` too, as `dispatchActivities` takes it, the two
 * sharing one map of L2's answers. `directories(sink)` builds L1's handles, `workspace`,
 * `judgeDirectory`, `escalationDirectory`, `removeDirectories` and `emptyDirectory`, recording through the `sink` it
 * is handed, so each event the sink refuses during them reaches the worker's log on the host
 * (`R-RECORD-9`). `maker(card, left)` may answer a promise, such as one holding L1's read of the tip
 * of the maker's line of work, and the maker's settle reads what it settles to.
 */
export async function workerActivities({ directories, maker = () => ({}), ...given }) {
  const answers = new Map();
  const handles = await directories(reporting(given.sink));
  const left = new Map();
  const acts = activities({ ...given, answers, maker: (card) => left.get(card) ?? {} });
  return {
    ...acts,
    ...dispatchActivities({ ...given, answers, ...handles }),
    settleMaker: async (input) => {
      const ran = answers.get(input.card)?.attempt?.maker;
      if (ran !== undefined) left.set(input.card, await maker(input.card, { outcome: ran, dispatch: ran.dispatch, workspace: answers.get(input.card).attempt.workspace?.path }));
      return acts.settleMaker(input);
    },
  };
}

/**
 * The `rigger` worker, polling `taskQueue`, and the `rigger-merge` worker, both through
 * `connection`, the worker's, in `namespace`, running the workflows `bundle` holds under the failure
 * converter at `failureConverterPath`, over the one set of activities `workerActivities` builds from
 * `given` for this process (the architect's ruling under `D18` rule 2 on #1602).
 */
export async function riggerWorkers(connection, { namespace, taskQueue = 'rigger', bundle, failureConverterPath, ...given }) {
  const acts = await workerActivities(given);
  return [
    await temporalWorker(connection, { namespace, taskQueue, bundle, activities: acts, failureConverterPath }),
    await mergeWorker(connection, { namespace, bundle, activities: acts, failureConverterPath }),
  ];
}

/**
 * What the verb is given of card `card`'s claim, whose run `ended` as `{ result }` or `{ failure }`,
 * from `report`, what its activities reported ("What a claim reports to its verb"). A run that failed
 * rejects with the original the wrapper took, under its `logId`, where the run's failure names that
 * id; with the failure v0's path ends the card with, for a hold, a stop or a judge with no outcome;
 * or else in Rigger's words, the innermost failure's, a refused record's under its code
 * (`R-RECORD-9`). An original the verb is not given is written to `log`, the workers', and a claim
 * that did not fail answers its result with what was reached, the later moves and the dispatches' signs.
 */
export function claimEnded(card, ended, { reached, later, held, signs = [], failure: original, logId } = {}, log = QUIET) {
  const { to, ended: closed } = ended.failure ?? ended.result ?? {};
  const inner = innermost(ended.failure);
  const judges = (reached?.judges ?? []).filter((each) => each.failure !== undefined).map((each) => each.failure);
  // A card held or stopped before its maker, then any judge that handed back no outcome, ends it as on v0's path.
  const thrown = (held !== undefined && (ended.failure !== undefined || ['hold', 'stop'].includes(ended.result?.action)) && held)
    || (judges.length > 0 && new AggregateError(judges, `card #${card}'s judges did not all hand back an outcome`))
    || (original !== undefined && inner?.message?.includes(logId) && Object.assign(original, { logId }))
    || (inner?.name === 'ApplicationFailure' ? Object.assign(new Error(inner.message, { cause: ended.failure }), inner.type === FAILURE_TYPES.unrecorded ? { code: EVENT_REFUSED } : {}) : ended.failure);
  // An original the verb is not given, beside another failure or in a run that went on, is logged now.
  if (original !== undefined && thrown !== original) logged(`card #${card}'s claim${thrown ? '' : ', which went on,'}`, original, logId, log);
  if (thrown) throw Object.assign(thrown, { reached, signs: [...(thrown.signs ?? []), ...signs] }, to === undefined ? {} : { to }, closed === undefined ? {} : { ended: closed });
  return { ...ended.result, ...(reached === undefined ? {} : { reached }), ...(later === undefined ? {} : { later }), ...(signs.length === 0 ? {} : { signs }) };
}

/** The innermost cause of `failure`, or nothing for none. */
const innermost = (failure) => (failure?.cause === undefined ? failure : innermost(failure.cause));

/**
 * The engine on the Temporal Service its `temporal` key names, read with `credentials` at the start:
 * the client's connection and the workers', the card workflow's bundle, and `claims`, the claims
 * dependency `loop()` takes, over the client in the key's Namespace (`R-WORK-68`). The `rigger` and
 * `rigger-merge` workers, over the activities `riggerWorkers` builds from what `given()` answers
 * then, beside L0's reads of the Service, start polling at the first claim's start or result and
 * never before, so an open claim a start ends rather than takes up is ended before any worker could
 * carry it on ("The card workflow"). A claim's result carries as `reached` what its activities
 * reported, and a run that failed rejects with the original the wrapper took, under its `logId`, or,
 * for a run answering a hold or a stop, with the failure v0's path ends the card with ("What a
 * claim reports to its verb"). `close()` shuts the workers down once their work has drained,
 * and closes both connections. `connect` stands in for L0's connections where a test hands its own.
 */
export async function serviceEngine({ temporal, credentials, given, connect = { client: clientConnection, worker: workerConnection } }) {
  const { namespace } = temporal;
  const opened = [];
  const closeAll = async () => { for (const each of opened.reverse()) await each.close(); };
  try {
    const client = await connect.client(temporal, credentials);
    opened.push(client);
    const worker = await connect.worker(temporal, credentials);
    opened.push(worker);
    const bundle = await workflowBundle(WORKFLOWS, CONVERTER);
    // What each claim's activities report to the verb, by card ("What a claim reports to its verb").
    const reports = new Map();
    let workers;
    let running = [];
    const polling = () => {
      workers ??= riggerWorkers(worker, {
        namespace, bundle, failureConverterPath: CONVERTER,
        awaited: (activity) => activityAwaited(client, { namespace, ...activity }),
        beaten: (activity) => activityBeat(client, { namespace, ...activity }),
        contact: (limit) => serviceContact(worker, { limit }),
        reports,
        ...given(),
      }).then((made) => {
        running = made.map((each) => each.run());
        for (const each of running) each.catch(() => {});
        return made;
      });
      return workers;
    };
    const claims = cardClaims(client, { namespace, bundle, failureConverterPath: CONVERTER });
    return {
      claims: {
        ...claims,
        start: async (card, target) => {
          await polling();
          reports.delete(card);
          // The report is of the run this start made, so a terminated run's late activity adds nothing to it.
          const run = await claims.start(card, target);
          if (run) reports.set(card, { ...(reports.get(card)?.run === run ? reports.get(card) : {}), run });
        },
        result: async (card) => {
          await polling();
          const ended = await claims.result(card).then((result) => ({ result }), (failure) => ({ failure }));
          const report = reports.get(card);
          reports.delete(card);
          return claimEnded(card, ended, report);
        },
      },
      close: async () => {
        const made = workers === undefined ? [] : await workers.catch(() => []);
        for (const each of made) if (each.getState() === 'RUNNING') each.shutdown();
        await Promise.allSettled(running);
        await closeAll();
      },
    };
  } catch (failure) {
    await closeAll();
    throw failure;
  }
}
