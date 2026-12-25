// ABOUTME: The world the workers `src/scheduling/workers.mjs` builds are proven in: one card on the
// shared fake forge, L2's real facts call, column changes and notices over it, a real event sink and
// admission record, every forge call recorded, and what `workerActivities` is handed, L1's handles
// built by the test over the sink it is handed.

import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import rigger from '../rigger.config.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { admission, admissionPath } from '../src/scheduling/admission.mjs';
import { configNames } from '../src/scheduling/activities.mjs';
import { readSide, repositoryReads } from '../src/substrate/forge/read.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { kindOf, nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { CARD, HEARTBEAT } from './activities-world.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { forgeStore } from './in-process-fixtures.mjs';
import { KINDS, PASSING } from './loop-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

export { CARD };

/**
 * Drives the generator L2's notice function answers, making each rename it asks through the
 * admission record `record`, from the closer named `name`, and handing L2 each outcome as
 * `Promise.allSettled` records it, as v0's loop does (`noticed` in `src/scheduling/loop.mjs`).
 */
async function driven(steps, record, name) {
  let { done, value } = await steps.next();
  while (!done) {
    const asked = value;
    const [outcome] = await Promise.allSettled([(async () => record.rename(name, asked))()]);
    if (outcome.status === 'fulfilled' && outcome.value?.name !== undefined) ({ name } = outcome.value);
    ({ done, value } = await steps.next(outcome));
  }
  return value;
}

/**
 * The world over card `CARD`, titled `title`, in the column `stage` keys with `labels`, `body` and
 * `issueComments`, beside the board items `beside`, in a repository seeded with `repository`, under
 * `kinds` and `escalate`, and what L3 hands L2 beside the card, `handed`. It keeps its forge, record and state
 * under `at`, which a world built again over the same directory keeps, as a worker started again
 * keeps them.
 *
 * - The event record refuses each event for which `refuses(event, fields, context)` holds, as it
 *   does where its append fails.
 * - Each forge call is awaited through `before(call)` first, `call` being `{ side, args, started }`,
 *   and recorded in `calls.jsonl`. A write for which `unrecorded(call)` holds is made, and then
 *   rejects as L0's runner rejects a call whose `call.end` the sink refused, carrying its result
 *   (`throughL0` in `src/substrate/forge/runners.mjs`).
 * - The engine's queue of notices holds a card by closing admission in the state directory with v0's
 *   reason (`closing` in `src/scheduling/loop.mjs`), then making L2's notice for it.
 *
 * `given` is what `workerActivities` takes, `readHeartbeat`, `maker`, `beaten`, the Service's
 * record of an activity, `directories` and the Dispatch activities' own, `dispatching`, among it; the rest is read back as the test needs it.
 */
export function workersWorld({ at, stage = 'ready', title = 'Add a verb', labels = ['type:change'], body = PASSING, beside = [], repository = {}, kinds = KINDS, escalate = rigger.escalate, handed = {}, issueComments = [], refuses = () => false, before = async () => {}, unrecorded = () => false, readHeartbeat = async () => HEARTBEAT, maker = () => ({}), beaten, directories, dispatching = {}, now = Date.now } = {}) {
  if (at !== undefined) mkdirSync(at, { recursive: true });
  const directory = realpathSync.native(at ?? temporaryDirectory('rigger-workers-'));
  const statePath = join(directory, 'board.json');
  const config = { ...rigger, kinds, escalate, handLabels: [] };
  const card = { number: CARD, title, body, labels };
  if (!existsSync(statePath)) {
    writeFileSync(statePath, JSON.stringify({
      repo: config.repo, owner: config.board.owner, project: config.board.project,
      model: { columns: Object.values(config.board.columns), labels: [], items: [{ type: 'issue', repository: config.repo, ...card, column: config.board.columns[stage] }, ...beside] }, writes: [], sent: [],
    }));
    seedRepositoryAt(statePath, { ...repository, issues: [{ ...card, comments: issueComments }, ...(repository.issues ?? [])] });
  }
  const store = forgeStore(statePath);
  const send = async (command, args, { side }) => {
    const call = { side, args, started: now() };
    appendFileSync(join(directory, 'calls.jsonl'), `${JSON.stringify({ side, args: args.slice(0, 4), started: call.started })}\n`);
    await before(call);
    const said = await store.answer(args, { cwd: directory, now: () => '2026-12-15T10:00:00Z' });
    if (side !== 'read' && unrecorded(call)) {
      throw Object.assign(new Error('the sink refused L0\'s call.end, so it went unrecorded: ENOSPC: no space left on device, write'), {
        code: EVENT_REFUSED, result: { exit: said.status, timedOut: false, stdout: said.stdout, stderr: said.stderr }, unrecorded: [{ event: 'call.end' }],
      });
    }
    return said;
  };
  const events = join(directory, 'events');
  const recording = openSink({ directory: events, run: 'r-workers', now });
  const sink = { ...recording, emitter: (context) => {
    const emitter = recording.emitter(context);
    return { ...emitter, emit: (event, fields) => { if (refuses(event, fields, context)) throw new Error('ENOSPC: no space left on device, write'); return emitter.emit(event, fields); } };
  } };
  const readRecord = () => (existsSync(streamPath(events)) ? readEvents(events) : []);
  const state = join(directory, 'state');
  const record = admission({ directory: state, run: 'r-workers', now, sink });
  const board = { ...config.board, repo: config.repo };
  const reads = repositoryReads(board, { send, emitter: sink.emitter({ layer: 'L0' }) });
  const changes = (through) => columnChanges({ config, sink, send: through, answers: readRecord });
  const makerOf = (item) => config.kinds[kindOf(item, config.kinds, config.epicLabel).kind].maker;
  const given = {
    board: readSide(board, { send, emitter: sink.emitter({ layer: 'L0' }) }),
    columns: config.board.columns,
    facts: factsCall({ config, reads, decide: (item, outcomes, options = {}) => nextAction(item, config.kinds, config.epicLabel, { roles: config.roles, sink, provisioning: {}, ...handed, ...options }), answers: { record: readRecord, sink } }),
    changes,
    send,
    sink,
    awaited: async () => true,
    beaten,
    maker,
    readHeartbeat,
    readRecord,
    makerOf,
    names: configNames({ ...config, provisioning: { ...config.provisioning, ...handed.provisioning } }),
    now,
    notices: {
      hold: async ({ card: number, answer, notice }) => {
        const whose = answer.role === undefined ? `card #${number}` : `card #${number}'s judge \`${answer.role}\``;
        const closer = await record.close({ kind: 'hold', reason: `${whose} was held after two failures the same way: ${JSON.stringify(answer.firstFailure)}, then ${JSON.stringify(answer.failure)}` });
        return driven(notice({ closer, others: [], hold: answer, admission: admissionPath(state) }), record, closer.name);
      },
      follow: async () => { throw new Error('this world follows no status issue'); },
    },
    state,
    environment: {},
    directories,
    ...dispatching,
  };
  const held = () => JSON.parse(readFileSync(statePath, 'utf8'));
  return {
    given, config, directory, state, record,
    held,
    events: readRecord,
    alter: (edit) => { const forge = held(); edit(forge.repository, forge.model); writeFileSync(statePath, JSON.stringify(forge)); },
    calls: () => (existsSync(join(directory, 'calls.jsonl')) ? readFileSync(join(directory, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []),
    moves: () => held().writes.filter(({ operation }) => operation === 'moveItem').map(({ args }) => args[1]),
  };
}
