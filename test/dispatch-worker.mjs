// ABOUTME: A worker in a process of its own, for a test to cut off, stop or signal: it runs L3's
// Dispatch activities, with real L1 dispatches, over the shared fake forge on the run's dev server,
// and says on stdout when it polls. Run with one JSON argument, as `run` below takes it. The test
// runner also runs this file, with no argument, and then it does nothing.

import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { liveHeartbeat } from '../src/config/live.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { serviceContact, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { activitiesWorld } from './activities-world.mjs';

/**
 * The worker `options` describe, which runs until it is killed:
 *
 * - `address` and `namespace` are where it reaches the Service, a relay or the dev server itself;
 *   `taskQueue` is the queue it polls.
 * - `world` is what `activitiesWorld` is given, the card's kinds and what L2 is handed among it.
 * - `state` is L1's state directory, and `workspace` and `judges` the directories L1 makes, which
 *   exist already. `contacts` is a file it appends each confirmed contact's time to, one a line.
 * - `heartbeat` is the pair `decide` reads, or `config` names a directory whose `rigger.config.mjs`
 *   it reads again at each `decide`, as the live settings are.
 * - `slowKill`, where given, has L0's host deliver each `SIGKILL` that many milliseconds late, and
 *   every other signal at once ("A group slow to end").
 * - `holdChanges`, where true, has workspace preparation and removal wait for a line on stdin
 *   before they change the workspace, and append the time of the change to `$workspace.changes`.
 * - `failStartRead`, where true, has the first read of a group's start times L0 makes fail, as a
 *   `ps` that exits 2 does, and writes `$state.start-read-failed` as it fails.
 */
async function run({ address, namespace, taskQueue, world, state, workspace, judges, contacts, heartbeat, config, slowKill, holdChanges, failStartRead }) {
  const temporal = { address, tls: false };
  const connection = await workerConnection(temporal, {});
  const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
  const changed = async (what) => {
    if (holdChanges) {
      process.stdout.write(`holding ${what}\n`);
      await lines.next();
    }
    if (what === 'removal') rmSync(workspace, { recursive: true, force: true });
    else mkdirSync(workspace, { recursive: true });
    appendFileSync(`${workspace}.changes`, `${what} ${Date.now()}\n`);
  };
  const live = config === undefined ? undefined : liveHeartbeat({ target: config, started: (await import(pathToFileURL(join(config, 'rigger.config.mjs')).href)).default });
  let failing = failStartRead ? 1 : 0;
  const host = slowKill === undefined && !failStartRead ? undefined : {
    ...realHost,
    ...(slowKill === undefined ? {} : {
      signal: (target, name) => {
        if (name !== 'SIGKILL') return realHost.signal(target, name);
        setTimeout(() => { try { realHost.signal(target, name); } catch { /* It ended meanwhile. */ } }, slowKill);
        return true;
      },
    }),
    ...(!failStartRead ? {} : {
      execFile: (file, args, options, callback) => {
        if (failing === 0 || args[1] !== '-g' || args.at(-1) !== 'pid=,stat=,lstart=') return realHost.execFile(file, args, options, callback);
        failing -= 1;
        appendFileSync(`${state}.start-read-failed`, `${Date.now()}\n`);
        return realHost.execFile('/bin/sh', ['-c', 'exit 2'], options, callback);
      },
    }),
  };
  const { acts, dispatches } = activitiesWorld({
    ...world,
    now: Date.now,
    readHeartbeat: live === undefined ? async () => heartbeat : live.read,
    dispatching: {
      state,
      host,
      now: Date.now,
      workspace: async () => { await changed('preparation'); return { path: workspace, branch: 'rigger-12' }; },
      judgeDirectory: async (card, judge) => ({ path: join(judges, judge), main: join(judges, judge), head: join(judges, judge) }),
      removeDirectories: async () => changed('removal'),
      role: async ({ answer, cwd }) => ({ command: '/bin/sh', args: ['-c', `exec "${join(cwd, 'command')}"`], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
      contact: async (limit) => {
        const reached = await serviceContact(connection, { limit });
        if (reached) appendFileSync(contacts, `${Date.now()}\n`);
        return reached;
      },
    },
  });
  const bundle = await workflowBundle(fileURLToPath(new URL('./activity-workflow.mjs', import.meta.url)));
  const worker = await temporalWorker(connection, { namespace, taskQueue, bundle, activities: { ...acts, ...dispatches } });
  process.stdout.write('polling\n');
  await worker.run();
}

if (process.argv[2] !== undefined) await run(JSON.parse(process.argv[2]));
