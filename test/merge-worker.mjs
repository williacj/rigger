// ABOUTME: A `rigger-merge` worker in a process of its own, for a test to kill: it runs L3's merge
// activity over the merge world on the run's dev server, and says on stdout when it polls and when
// it holds the merge's head check for good. Run with one JSON argument: `{ address, namespace }`.
// The test runner also runs this file, with no argument, and then it does nothing.

import { fileURLToPath } from 'node:url';

import { activityAwaited, clientConnection, mergeWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { headCheck, mergeWorld } from './merge-world.mjs';

if (process.argv[2] !== undefined) {
  const { address, namespace } = JSON.parse(process.argv[2]);
  const temporal = { address, tls: false };
  const client = await clientConnection(temporal, {});
  const { acts } = mergeWorld({
    now: Date.now,
    awaited: (activity) => activityAwaited(client, { namespace, ...activity }),
    before: async (call) => {
      if (!headCheck(call)) return;
      process.stdout.write('holding\n');
      await new Promise(() => {});
    },
  });
  const bundle = await workflowBundle(fileURLToPath(new URL('./activity-workflow.mjs', import.meta.url)));
  const worker = await mergeWorker(await workerConnection(temporal, {}), { namespace, bundle, activities: { merge: acts.merge } });
  process.stdout.write('polling\n');
  await worker.run();
}
