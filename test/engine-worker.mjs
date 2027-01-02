// ABOUTME: What the stand-in engines of the restart-kill tests share: a worker, in the engine's own
// process, running L3's Dispatch activities, with real L1 dispatches, over a consumer's board
// through the `gh` on PATH, and one test-only workflow for each card it claims.

import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Client } from '@temporalio/client';

import { liveHeartbeat } from '../src/config/live.mjs';
import { killRecordedGroups } from '../src/execution/run.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { activities, configNames, DISPATCH_LIMITS, dispatchActivities, LIMITS } from '../src/scheduling/activities.mjs';
import { readSide, repositoryReads } from '../src/substrate/forge/read.mjs';
import { throughL0 } from '../src/substrate/forge/runners.mjs';
import { activityAwaited, clientConnection, serviceContact, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { kindOf } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';

/** One claim's activities, in the order the card workflow runs them up to its dispatch `name`. */
const stepsOf = (card, name) => [
  { name: 'decide', input: { card }, limits: LIMITS.decide },
  { name: 'changeColumn', input: { card }, limits: LIMITS.changeColumn },
  { name: 'prepareWorkspace', input: { card }, limits: DISPATCH_LIMITS.prepareWorkspace },
  { name, input: { card }, limits: DISPATCH_LIMITS[name], decided: { beyond: DISPATCH_LIMITS[name].startToCloseTimeout } },
];

/**
 * Runs a worker over the consumer's repository at `repository`, whose config is `config`, and one
 * workflow for each card in the ready or coding column, each claiming its card through `decide`,
 * the column change and the workspace to its dispatch activity `dispatch`. It records to the
 * repository's state directory `.rigger/`, as `rigger once` records there, and first ends what an
 * earlier engine recorded, as a verb's start does. The workflows run in the Namespace the config's
 * `temporal` key names, on a task queue of this engine's own, so no other worker takes them.
 *
 * `decide` is L2's next action as `activities` asks it, handed the sink too, and `provisioning` the
 * steps it may name. `reads`, where given, stands in for L2's reads of the forge. `workspace`,
 * `environment` and `host` are what the Dispatch activities are handed. Settles once every workflow
 * has, and the worker has shut down, and rejects where one failed.
 */
export async function runEngine({ config, repository, decide, provisioning = {}, reads: l2Reads, workspace, environment, host }) {
  const state = join(repository, '.rigger');
  const sink = openSink({ directory: state, run: randomUUID(), now: Date.now });
  await killRecordedGroups({ directory: state, sink });
  const { address, namespace } = config.temporal;
  const forge = { ...config.board, repo: config.repo };
  const board = readSide(forge, { emitter: sink.emitter({ layer: 'L0' }) });
  const reads = repositoryReads(forge, { emitter: sink.emitter({ layer: 'L0' }) });
  const changes = (send) => columnChanges({ config, sink, send, ...(l2Reads === undefined ? {} : { reads: l2Reads }) });
  const ask = (card, outcomes, options) => decide(card, outcomes, { sink, ...options });
  const answers = new Map();
  const makerOf = (item) => config.kinds[kindOf(item, config.kinds, config.epicLabel).kind].maker;
  const connection = await workerConnection({ address, tls: false }, {});
  const client = await clientConnection({ address, tls: false }, {});
  const shared = { columns: config.board.columns, sink, answers, makerOf };
  const acts = activities({
    ...shared, board, changes, send: throughL0, facts: factsCall({ config, reads, decide: ask }),
    readHeartbeat: liveHeartbeat({ target: repository, started: config, emitter: sink.emitter({ layer: 'L0' }) }).read,
    names: configNames({ ...config, provisioning }),
    awaited: (activity) => activityAwaited(client, { namespace, ...activity }),
  });
  const dispatches = dispatchActivities({
    ...shared, state, workspace, environment, host, l2: changes(throughL0), removeScratch: async () => {},
    contact: (limit) => serviceContact(connection, { limit }),
  });
  const taskQueue = `engine-${randomUUID()}`;
  const bundle = await workflowBundle(fileURLToPath(new URL('./activity-workflow.mjs', import.meta.url)));
  const worker = await temporalWorker(connection, { namespace, taskQueue, bundle, activities: { ...acts, ...dispatches } });
  const running = worker.run();
  try {
    const { ready, coding } = config.board.columns;
    const claimed = (await board.readItems()).filter(({ column }) => [ready, coding].includes(column));
    const workflows = new Client({ connection: client, namespace }).workflow;
    const ended = await Promise.allSettled(claimed.map(({ number }) => workflows.execute('inTurn', {
      taskQueue, workflowId: `${taskQueue}-card-${number}`, args: [stepsOf(number, Object.keys(provisioning).length > 0 ? 'dispatchStep' : 'dispatchRole')],
    })));
    const failed = ended.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
    if (failed.length > 0) throw new AggregateError(failed, `${failed.length} claims failed`);
  } finally {
    worker.shutdown();
    await running;
    await client.close();
    await connection.close();
  }
}
