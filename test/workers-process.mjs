// ABOUTME: One engine process hosting the `rigger` and `rigger-merge` workers `src/scheduling/workers.mjs`
// builds, over the workers world and real L1 dispatches of the agent doubles, for a host test to
// start, kill or cut off. Run with the path of a JSON file holding what `run` below takes. The test
// runner also runs this file, with no argument, and then it does nothing.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { NOT_STARTED } from '../src/substrate/process.mjs';
import { SCRATCH_REFUSED, WORKSPACE_NOT_MADE, WORKSPACE_REFUSED } from '../src/execution/workspace.mjs';
import { BRANCH_REFUSED, LINE_DELETED, LINE_MOVED } from '../src/execution/workspace.mjs';
import { activityBeat, clientConnection, serviceContact, workerConnection } from '../src/substrate/temporal.mjs';
import { riggerWorkers } from '../src/scheduling/workers.mjs';
import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { TIP } from './card-doubles.mjs';
import { workersWorld } from './workers-world.mjs';

/**
 * L1's failures to make a directory, by the code a test names, each as `src/execution/workspace.mjs`
 * documents L1 rejecting with it, naming the path.
 */
const UNMADE = {
  'not made': (path) => Object.assign(new Error(`git gave no answer making ${path}`), { code: WORKSPACE_NOT_MADE, path }),
  refused: (path) => Object.assign(new Error(`something L1 did not make is at ${path}, so R-WORK-13 refuses to replace it`), { code: WORKSPACE_REFUSED, path }),
  'escalation not made': (path) => Object.assign(new Error(`git gave no answer making ${path}`), { code: NOT_STARTED, missing: path }),
  // L1's line check before it makes a workspace (`workspaceReport` in `src/execution/workspace.mjs`).
  'line moved': (path) => Object.assign(new Error('origin\'s rigger-12 moved from the head L2 read to another'), { code: LINE_MOVED, path }),
  'line deleted': (path) => Object.assign(new Error('origin\'s rigger-12 was deleted'), { code: LINE_DELETED, path }),
  'branch refused': (path) => Object.assign(new Error('git refuses the derived branch name rigger-12 as a branch'), { code: BRANCH_REFUSED, path }),
};

/**
 * Answers each call's failure in turn from `planned`, a list of failure names by call or null for a
 * call made as it would be, and makes the directory otherwise.
 */
const inTurn = (planned = []) => {
  let calls = 0;
  return (path, make) => {
    const failure = planned[calls++] ?? null;
    if (failure !== null) throw UNMADE[failure](path);
    return make();
  };
};

/**
 * The workers `options` describe, which run until killed:
 *
 * - `address` and `namespace` are where they reach the Service, and `taskQueue` the `rigger` worker's.
 * - `bundle` is a file holding the workflow bundle's code, and `converter` the failure converter's path.
 * - `at` is the world's directory, and `world` what `workersWorld` is given beside it, but
 *   `refuses`, a list of `{ event, role, times }` the record refuses, each `times` times where given, and `unrecorded`, the forge write,
 *   by the start of its path, whose `call.end` the sink refuses once the forge has made it.
 * - `root` holds the directories L1 makes; `doubles` each role's agent double, a command named for
 *   the role. `missing` names each role whose command is not found on its first that many
 *   dispatches, and `scratch` each role whose scratch directory L1 refuses under `R-WORK-26`.
 * - `fails` plans L1's failure to make each directory, by family, `workspace`, `escalation` or a
 *   judge's role: a list of failure names by call, as `UNMADE` names them.
 * - `mergedFirst`, where true, has the forge hold the pull request merged by the merge's own read of it.
 * - `holds` names each role whose first preparation waits, once it has written `<role>.preparing`,
 *   until the test writes `<role>.go`, or until the dispatch is stopped, when it writes `<role>.stopped`.
 * - `heartbeat` is the pair `decide` reads.
 * - A rule of `refuses` naming `action` refuses only the event whose fields carry that action.
 * - A role whose file `<role>.limited` the test wrote under `root` is stopped at its provider's usage limit.
 * - `refusesRead`, `{ after, matching }`, has the forge refuse the first read whose arguments match the
 *   pattern `matching` once the role `after` was dispatched, writing `read.refused` under `root`.
 */
async function run({ address, namespace, taskQueue, bundle, converter, at, world, refuses = [], unrecorded, root, doubles, missing = {}, scratch = [], holds = [], fails = {}, mergedFirst = false, heartbeat, refusesRead }) {
  const connection = await workerConnection({ address, tls: false }, {});
  const client = await clientConnection({ address, tls: false }, {});
  const planned = new Map();
  const turn = (family) => {
    if (!planned.has(family)) planned.set(family, inTurn(fails[family]));
    return planned.get(family);
  };
  const dispatched = new Map();
  const here = workersWorld({
    ...world,
    at,
    now: Date.now,
    refuses: (event, fields) => {
      const rule = refuses.find((each) => each.event === event && (each.role === undefined || each.role === fields?.role) && (each.action === undefined || each.action === fields?.action) && (each.times === undefined || each.times > 0));
      if (rule?.times !== undefined) rule.times -= 1;
      return rule !== undefined;
    },
    unrecorded: (call) => unrecorded !== undefined && String(call.args[1]).includes(unrecorded),
    readHeartbeat: async () => heartbeat,
    // The forge merges the pull request between L2's read and the merge call, as GitHub or a person may: at
    // the merge's own read of it (`mergePullRequest` in `src/substrate/forge/repository-write.mjs`).
    before: async (call) => {
      if (refusesRead !== undefined && call.side === 'read' && dispatched.has(refusesRead.after) && !existsSync(join(root, 'read.refused')) && new RegExp(refusesRead.matching).test(call.args.join(' '))) {
        writeFileSync(join(root, 'read.refused'), '');
        throw new Error('the forge did not answer the read');
      }
      if (mergedFirst && call.side === 'read' && /^repos\/[^/]+\/[^/]+\/pulls\/\d+$/.test(call.args[1]) && call.args[3] === 'GET') {
        here.alter((repository) => { for (const pull of repository.pullRequests) pull.merged = true; });
      }
    },
    maker: () => ({ tip: TIP }),
    beaten: (activity) => activityBeat(client, { namespace, ...activity }),
    directories: async (sink) => ({
      workspace: async (card) => turn('workspace')(join(root, 'workspace'), () => { mkdirSync(join(root, 'workspace'), { recursive: true }); return { path: join(root, 'workspace'), branch: `rigger-${card}` }; }),
      judgeDirectory: async (card, judge) => turn(judge)(join(root, 'judges', judge), () => { const path = join(root, 'judges', judge); mkdirSync(path, { recursive: true }); return { path, main: path, head: path }; }),
      escalationDirectory: async (card, role) => turn('escalation')(join(root, 'escalations', role), () => { const path = join(root, 'escalations', role); mkdirSync(path, { recursive: true }); return { path, main: path }; }),
      // L1 records each directory it removes (`removeCardDirectories` in `src/execution/workspace.mjs`).
      removeDirectories: async (card) => {
        if (!existsSync(join(root, 'workspace'))) return;
        rmSync(join(root, 'workspace'), { recursive: true, force: true });
        sink.emitter({ layer: 'L1', card }).emit('workspace.removed', { path: join(root, 'workspace') });
      },
    }),
    dispatching: {
      now: Date.now,
      contact: (limit) => serviceContact(connection, { limit }),
      role: async ({ answer, cwd, stopping }) => {
        const count = (dispatched.get(answer.role) ?? 0) + 1;
        dispatched.set(answer.role, count);
        // The whole prompt L1's role dispatch hands the provider's adapter: the instruction, then the evidence (`src/execution/role.mjs`).
        writeFileSync(join(root, `${answer.role}.prompt`), `${answer.instruction ?? ''}${answer.evidence ?? ''}`);
        // A held role's preparation waits for the test, from the first dispatch of it on.
        if (holds.includes(answer.role) && count === 1) {
          writeFileSync(join(root, `${answer.role}.preparing`), '');
          while (!existsSync(join(root, `${answer.role}.go`)) && !stopping.signal.aborted) await new Promise((resolve) => { setTimeout(resolve, 100); });
          if (stopping.signal.aborted) writeFileSync(join(root, `${answer.role}.stopped`), '');
        }
        if (scratch.includes(answer.role)) throw Object.assign(new Error(`the scratch directory for ${answer.role} is a file L1 did not make, so R-WORK-26 refuses it`), { code: SCRATCH_REFUSED });
        // A role whose `<role>.limited` the test wrote is stopped at its provider's usage limit: it prints Claude Code's `rate_limit_event`
        // refusing the session, then exits 1, the shape card #2005 recorded on Claude Code 2.1.358 (`test/usage-limit.test.mjs`), and is
        // read with its provider adapter's own `usageLimit`, as `src/execution/role.mjs` hands it.
        if (existsSync(join(root, `${answer.role}.limited`))) {
          const refused = JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: 1798236000 } });
          return { command: '/bin/sh', args: ['-c', `echo '${refused}'; exit 1`], cwd, workspace: cwd, env: {}, timeout: answer.timeout, provider: answer.provider, usageLimit: ADAPTERS[answer.provider].usageLimit };
        }
        const command = count <= (missing[answer.role] ?? 0) ? join(doubles, `${answer.role}-cli-not-installed`) : '/bin/sh';
        return { command, args: ['-c', `exec "${join(doubles, answer.role)}"`], cwd, workspace: cwd, env: {}, timeout: answer.timeout, provider: answer.provider };
      },
    },
  });
  const code = { code: readFileSync(bundle, 'utf8') };
  // A scene on the queue `rigger` leaves the queue to the workers' own default.
  const workers = await riggerWorkers(connection, { namespace, ...(taskQueue === 'rigger' ? {} : { taskQueue }), bundle: code, failureConverterPath: converter, ...here.given });
  process.stdout.write('polling\n');
  await Promise.all(workers.map((worker) => worker.run()));
}

if (process.argv[2] !== undefined) await run(JSON.parse(readFileSync(process.argv[2], 'utf8')));
