// ABOUTME: The world L3's Temporal activities are proven in: one card on the shared fake forge, L2's
// real facts call and column changes over it, a real event sink, every forge call recorded, and the
// Dispatch activities over the same answers, with L1's directories and the Service as a test gives them.

import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import rigger from '../rigger.config.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { activities, configNames, dispatchActivities } from '../src/scheduling/activities.mjs';
import { admission as admissionOver, trialAt } from '../src/scheduling/admission.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { readSide } from '../src/substrate/forge/read.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { kindOf, nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { forgeStore } from './in-process-fixtures.mjs';
import { KINDS, PASSING } from './loop-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

export const CARD = 12;

/** The heartbeat values a world's live read answers unless its test gives another: the defaults `R-CONFIG-10` and `R-CONFIG-11` give. */
export const HEARTBEAT = Object.freeze({ timeout: 60_000, interval: 48_000 });

/** The time a world's clock stands at, in milliseconds: 2026-12-15T10:00:00Z. */
export const NOW = 1_797_328_800_000;

/**
 * The activities over card `CARD`, titled `title`, standing in the column `stage` keys with `labels` and `body`, in
 * a config naming `handLabels`, beside the board items `beside`, and a repository seeded with `repository`. L2's next action answers for it
 * under `kinds`, `escalate` and `handed`, what L3 hands L2 beside the card, with the options L3 asks
 * it under, such as a judge's dispatch to prepare, and `answer` stands in
 * for that answer only where a test states one. The clock stands still at `NOW` unless `now` gives
 * another, and nothing waits unless `pause` says how, so no test reads the host's clock by default.
 * `before(call)` is awaited before each forge call is answered, so a test holds or times it: `call`
 * is `{ side, args, timeout, started }`, and gains `ended` once answered. The event record refuses
 * each event whose name `refuses` answers true for, as it does where its append fails. `calls` holds each in
 * order, and `alter` changes what the repository and the board hold, as a maker or a person does between two
 * activities. `at` names the world's directory where a test gives one: a world over a directory
 * already holding a forge keeps it, as a worker started again over the same forge does. Where
 * `admitting` is given, admission is the engine's own module over the world's state directory and
 * sink, its file system calls as `admitting.fs` replaces them, and `closers()` reads it; otherwise
 * a double answers each close. The rest go to `activities` as they are.
 */
export function activitiesWorld({ at, stage = 'ready', title = 'Add a verb', labels = ['type:change'], body = PASSING, handLabels = [], beside = [], repository = {}, kinds = KINDS, escalate = rigger.escalate, handed = {}, answer, before = async () => {}, refuses = () => false, now = () => NOW, readHeartbeat = async () => HEARTBEAT, dispatching = {}, issueComments = [], admitting, ...given } = {}) {
  const directory = realpathSync.native(at ?? temporaryDirectory('rigger-activities-'));
  const statePath = join(directory, 'board.json');
  const config = { ...rigger, kinds, escalate, handLabels };
  const card = { number: CARD, title, body, labels };
  if (!existsSync(statePath)) {
    writeFileSync(statePath, JSON.stringify({
      repo: config.repo, owner: config.board.owner, project: config.board.project,
      model: { columns: Object.values(config.board.columns), labels: [], items: [{ type: 'issue', repository: config.repo, ...card, column: config.board.columns[stage] }, ...beside] }, writes: [], sent: [],
    }));
    seedRepositoryAt(statePath, { ...repository, issues: [{ ...card, comments: issueComments }, ...(repository.issues ?? [])] });
  }
  const store = forgeStore(statePath);
  const calls = [];
  const send = async (command, args, { side, timeout }) => {
    const call = { side, args, timeout, started: now() };
    calls.push(call);
    await before(call);
    const said = await store.answer(args, { cwd: directory, now: () => '2026-12-15T10:00:00Z' });
    call.ended = now();
    return said;
  };
  const recording = openSink({ directory: join(directory, 'events'), run: 'r-activities', now });
  const sink = { ...recording, emitter: (context) => {
    const emitter = recording.emitter(context);
    return { ...emitter, emit: (event, fields) => { if (refuses(event)) throw new Error('ENOSPC: no space left on device, write'); return emitter.emit(event, fields); } };
  } };
  const board = { ...config.board, repo: config.repo };
  const answers = new Map();
  const admitted = admitting === undefined ? undefined : admissionOver({ directory: join(directory, 'state'), run: 'r-1', now, sink, ...(admitting.fs === undefined ? {} : { fs: admitting.fs }) });
  const reads = repositoryReads(board, { send, emitter: sink.emitter({ layer: 'L0' }) });
  const acts = activities({
    board: readSide(board, { send, emitter: sink.emitter({ layer: 'L0' }) }),
    columns: config.board.columns,
    facts: answer === undefined
      ? factsCall({ config, reads, decide: (item, outcomes, options = {}) => nextAction(item, config.kinds, config.epicLabel, { roles: config.roles, sink, ...handed, ...options }) })
      : async () => () => answer,
    changes: (through) => columnChanges({ config, sink, send: through }),
    names: configNames({ ...config, provisioning: { ...config.provisioning, ...handed.provisioning } }),
    makerOf: (item) => config.kinds[kindOf(item, config.kinds, config.epicLabel).kind].maker,
    readRecord: () => (existsSync(streamPath(join(directory, 'events'))) ? readEvents(join(directory, 'events')) : []),
    // The engine's admission handle: a hold's close answers the closer the notice queue's double hands each notice.
    admission: admitted ?? { close: async ({ reason }) => ({ id: 'abc123', reason, run: 'r-1' }) },
    send, sink, now, readHeartbeat, answers, awaited: async () => true, pause: async () => { throw new Error('this world waits only as its test says'); }, ...given,
  });
  const dispatches = dispatchActivities({
    answers, columns: config.board.columns, state: join(directory, 'state'), sink, environment: {}, now,
    makerOf: (item) => config.kinds[kindOf(item, config.kinds, config.epicLabel).kind].maker,
    ...Object.fromEntries(['workspace', 'judgeDirectory', 'removeDirectories', 'contact'].map((name) => [name, () => { throw new Error(`this world has no ${name} unless its test gives one`); }])),
    // L1's emptying of a directory answers what it left and what went unrecorded, here neither.
    emptyDirectory: async () => ({ left: [], unrecorded: [] }),
    removeScratch: async () => ({ left: [], unrecorded: [] }), l2: { carriesEscalation: async () => false },
    ...dispatching,
  });
  const held = () => JSON.parse(readFileSync(statePath, 'utf8'));
  return {
    acts, dispatches, calls, config, held, sink, directory,
    closers: () => { const read = admitted.read(); return read.state === 'closed' ? read.closers : []; },
    alter: (edit) => { const state = held(); edit(state.repository, state.model); writeFileSync(statePath, JSON.stringify(state)); },
    writes: () => calls.filter(({ side }) => side !== 'read'),
    moves: () => held().writes.filter(({ operation }) => operation === 'moveItem').map(({ args }) => args[1]),
    events: () => (existsSync(streamPath(join(directory, 'events'))) ? readEvents(join(directory, 'events')) : []),
  };
}

/**
 * The engine's queue of L2's notice calls, as `activities` is handed it: each hold's call is driven
 * to its end, each rename it asks for answered made, on the closer L3 hands it, with no other
 * closer's issue and `admission` as the admission record's path, as `notify` in
 * `src/scheduling/loop.mjs` drives it; each reset's close of the status issues is made as it comes.
 */
export const noticeQueue = (admission = '/state/admission') => ({
  hold: async ({ answer, closer, notice }) => {
    const steps = notice({ closer, others: [], hold: answer, admission });
    let step = await steps.next();
    while (!step.done) step = await steps.next({ status: 'fulfilled' });
    return step.value;
  },
  close: ({ issues, notice }) => notice(issues),
});

/**
 * The engine's queue of L2's notice calls over the admission handle `handle()` answers, as `notify`
 * and `follow` in `src/scheduling/loop.mjs` drive them: each rename a call asks for is made through
 * that handle, and its outcome handed back. A hold's call is handed its closer. A follow of issue
 * `issue` makes one call for each closer naming it, as the closers were listed as it started, a
 * limit's with a reset time last: each is handed the state `open` and `trialAt`, from the closers
 * as the call starts, and its closer
 * is removed where L2 answers the notice closed for it. The follow answers the last call's answer,
 * or the first that failed.
 */
export const sharedQueue = (handle, admission = '/state/admission') => {
  const driven = async (closer, steps) => {
    let { name } = closer;
    let step = await steps.next();
    while (!step.done) {
      const [outcome] = await Promise.allSettled([(async () => handle().rename(name, step.value))()]);
      if (outcome.status === 'fulfilled') ({ name } = outcome.value);
      step = await steps.next(outcome);
    }
    if (step.value?.closed) await handle().open(name, { issue: step.value.issue });
    return step.value;
  };
  return {
    hold: ({ answer, closer, notice }) => driven(closer, notice({ closer, others: [], hold: answer, admission })),
    follow: async ({ issue, notice }) => {
      const listed = handle().read().closers ?? [];
      let answer;
      const dated = ({ limit }) => Number(limit?.resetsAt !== undefined);
      for (const closer of listed.filter((each) => each.issue === String(issue)).sort((one, other) => dated(one) - dated(other))) {
        answer = await driven(closer, notice({ closer, others: [], state: 'open', trialAt: trialAt(closer, handle().read().closers ?? []) }));
        if (answer?.failed !== undefined) return answer;
      }
      return answer;
    },
    close: ({ issues, notice }) => notice(issues),
  };
};
