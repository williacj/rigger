// ABOUTME: The card workflow's workers in a process of their own, for a test to kill, cut off or
// hold: the `rigger` worker, running the card workflow and L3's activities, and the `rigger-merge`
// worker, over the shared fake forge, with real L1 dispatches of the agent doubles. Run with the
// path of a JSON file holding what `run` below takes. The test runner also runs this file, with no
// argument, and then it does nothing.

import { clockWith } from './loop-clock.mjs';
import { appendFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

import { Worker } from '@temporalio/worker';

import { liveHeartbeat } from '../src/config/live.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { activityBeat, clientConnection, mergeWorker, serviceContact, temporalWorker, workerConnection } from '../src/substrate/temporal.mjs';
import { activitiesWorld } from './activities-world.mjs';
import { TIP } from './card-doubles.mjs';
import { boardRead, headCheck } from './merge-world.mjs';

/** The forge calls a worker may hold until a line on stdin, by name: the first write, the merge's head check, and the first board read. */
const HOLDS = {
  write: ({ side }) => side !== 'read',
  'head check': headCheck,
  'board read': boardRead,
};

/**
 * The workers `options` describe, which run until killed:
 *
 * - `address` and `namespace` are where they reach the Service, a relay or the dev server itself;
 *   `taskQueue` is the queue the `rigger` worker polls.
 * - `bundle` is a file holding the workflow bundle's code, and `converter` the failure converter's path.
 * - `at` is the world's directory, which a worker started again over it keeps: the forge, its
 *   record, and `calls.jsonl`, each forge call's side, arguments and start time, one a line.
 * - `world` is what `activitiesWorld` is given beside it; `refuses` names an event the record refuses.
 * - `state`, `workspace` and `judges` are L1's state directory and the directories it makes, and
 *   `doubles` the directory holding each role's agent double, a command named for the role.
 * - `heartbeat` is the pair `decide` reads, or `config` names a directory whose `rigger.config.mjs`
 *   it reads again at each `decide`, as the live settings are.
 * - `slowKill`, where given, has L0's host deliver each `SIGKILL` that many milliseconds late.
 * - `hold` names one of `HOLDS`: the first such forge call waits for a line on stdin, once the
 *   worker has said `holding` on stdout.
 * - `activitiesOnly`, where true, has the `rigger` worker poll for activities alone, so a test runs
 *   the card workflow's tasks in workers of its own.
 * - `fail`, where given, is `{ on, message }`: the first forge call of the kind `on` names among
 *   `HOLDS` throws an error holding `message`, as a forge's error text reaches an activity.
 * - `unwaited`, where true, has every wait of the merge's end at once rather than after its time,
 *   as a count-based retry allows; `afterMerge`, where given, is the forge's mergeability by pull
 *   request once the merge activity has answered, as a push between the merge and its settle
 *   leaves it.
 */
async function run({ address, namespace, taskQueue, bundle, converter, at, world, refuses, state, workspace, judges, doubles, heartbeat, config, slowKill, hold, fail, activitiesOnly, unwaited, afterMerge }) {
  const connection = await workerConnection({ address, tls: false }, {});
  const client = await clientConnection({ address, tls: false }, {});
  const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
  let holding = hold === undefined ? undefined : HOLDS[hold];
  let failing = fail === undefined ? undefined : HOLDS[fail.on];
  const live = config === undefined ? undefined : liveHeartbeat({ target: config, started: (await import(pathToFileURL(join(config, 'rigger.config.mjs')).href)).default });
  const host = slowKill === undefined ? undefined : {
    ...realHost,
    signal: (target, name) => {
      if (name !== 'SIGKILL') return realHost.signal(target, name);
      setTimeout(() => { try { realHost.signal(target, name); } catch { /* It ended meanwhile. */ } }, slowKill);
      return true;
    },
  };
  const { acts, dispatches, alter } = activitiesWorld(clockWith({
    ...world,
    // The engine hands L2 the config's provisioning always, none where it declares none (`src/cli/once.mjs`).
    handed: { provisioning: {}, ...world.handed },
    at,
    now: Date.now,
    refuses: (event) => event === refuses,
    readHeartbeat: live === undefined ? async () => heartbeat : live.read,
    maker: () => ({ tip: TIP }),
  }, {
    // The merge's own waits, and its write's wait for the Service to hold the heartbeat it sent.
    pause: unwaited ? () => new Promise(setImmediate) : undefined,
    beaten: (activity) => activityBeat(client, { namespace, ...activity }),
    before: async (call) => {
      appendFileSync(join(at, 'calls.jsonl'), `${JSON.stringify({ side: call.side, args: call.args.slice(0, 4), started: call.started })}\n`);
      if (failing !== undefined && failing(call)) {
        failing = undefined;
        throw new Error(fail.message);
      }
      if (holding === undefined || !holding(call)) return;
      holding = undefined;
      process.stdout.write('holding\n');
      await lines.next();
    },
    dispatching: {
      state,
      host,
      now: Date.now,
      workspace: async () => { mkdirSync(workspace, { recursive: true }); return { path: workspace, branch: 'rigger-12' }; },
      judgeDirectory: async (card, judge) => { const path = join(judges, judge); mkdirSync(path, { recursive: true }); return { path, main: path, head: path }; },
      removeDirectories: async () => rmSync(workspace, { recursive: true, force: true }),
      role: async ({ answer, cwd }) => ({ command: '/bin/sh', args: ['-c', `exec "${join(doubles, answer.role)}"`], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
      contact: (limit) => serviceContact(connection, { limit }),
    },
  }));
  const code = { code: readFileSync(bundle, 'utf8') };
  const activities = { ...acts, ...dispatches };
  if (afterMerge !== undefined) {
    activities.merge = async (input) => {
      const answer = await acts.merge(input);
      alter((repository) => { Object.assign(repository.mergeable, afterMerge); });
      return answer;
    };
  }
  const workers = [
    activitiesOnly
      ? await Worker.create({ connection, namespace, taskQueue, activities, dataConverter: { failureConverterPath: converter } })
      : await temporalWorker(connection, { namespace, taskQueue, bundle: code, activities, failureConverterPath: converter }),
    await mergeWorker(connection, { namespace, bundle: code, activities, failureConverterPath: converter }),
  ];
  process.stdout.write('polling\n');
  await Promise.all(workers.map((worker) => worker.run()));
}

if (process.argv[2] !== undefined) await run(JSON.parse(readFileSync(process.argv[2], 'utf8')));
