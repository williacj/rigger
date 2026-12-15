// ABOUTME: A worker in a process of its own, for a test to kill: it runs L3's activities over the
// shared fake forge on the run's dev server, and says on stdout when it polls and when it holds a
// forge call for good. Run with one JSON argument: `{ address, namespace, taskQueue, holdAt }`. The
// test runner also runs this file, with no argument, and then it does nothing.

import { fileURLToPath } from 'node:url';

import { activityAwaited, clientConnection, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { activitiesWorld } from './activities-world.mjs';

if (process.argv[2] !== undefined) {
  const { address, namespace, taskQueue, holdAt } = JSON.parse(process.argv[2]);
  const temporal = { address, tls: false };
  const client = await clientConnection(temporal, {});
  let made = 0;
  const { acts } = activitiesWorld({
    now: Date.now,
    awaited: (activity) => activityAwaited(client, { namespace, ...activity }),
    before: async () => {
      made += 1;
      if (made < holdAt) return;
      process.stdout.write('holding\n');
      await new Promise(() => {});
    },
  });
  const bundle = await workflowBundle(fileURLToPath(new URL('./activity-workflow.mjs', import.meta.url)));
  const worker = await temporalWorker(await workerConnection(temporal, {}), { namespace, taskQueue, bundle, activities: acts });
  process.stdout.write('polling\n');
  await worker.run();
}
