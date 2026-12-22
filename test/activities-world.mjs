// ABOUTME: The world L3's Temporal activities are proven in: one card on the shared fake forge, L2's
// real facts call and column changes over it, a real event sink, and every forge call recorded.

import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import rigger from '../rigger.config.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { activities } from '../src/scheduling/activities.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { readSide } from '../src/substrate/forge/read.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { forgeStore } from './in-process-fixtures.mjs';
import { KINDS, PASSING } from './loop-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { clockWith, controlledClock } from './loop-clock.mjs';

export const CARD = 12;

/** The time a world's clock stands at, in milliseconds: 2026-12-15T10:00:00Z. */
export const NOW = 1_797_328_800_000;

/**
 * The activities over card `CARD`, standing in the column `stage` keys with `labels` and `body`, in
 * a config naming `handLabels`, beside the board items `beside`, and a repository seeded with `repository`. L2's next action answers for it
 * under `kinds`, `escalate` and `handed`, what L3 hands L2 beside the card, and `answer` stands in
 * for that answer only where a test states one. The clock stands still at `NOW` unless `now` gives
 * another, and nothing waits unless `pause` says how, so no test reads the host's clock by default.
 * `before(call)` is awaited before each forge call is answered, so a test holds or times it: `call`
 * is `{ side, args, timeout, started }`, and gains `ended` once answered. The event record refuses
 * each event whose name `refuses` answers true for, as it does where its append fails. `calls` holds each in
 * order, and `alter` changes what the repository and the board hold, as a maker or a person does between two
 * activities. The rest go to `activities` as they are.
 */
export function activitiesWorld({ stage = 'ready', labels = ['type:change'], body = PASSING, handLabels = [], beside = [], repository = {}, kinds = KINDS, escalate = rigger.escalate, handed = {}, answer, before = async () => {}, refuses = () => false, now = () => NOW, ...given } = {}) {
  const directory = realpathSync.native(temporaryDirectory('rigger-activities-'));
  const statePath = join(directory, 'board.json');
  const config = { ...rigger, kinds, escalate, handLabels };
  const card = { number: CARD, title: 'Add a verb', body, labels };
  writeFileSync(statePath, JSON.stringify({
    repo: config.repo, owner: config.board.owner, project: config.board.project,
    model: { columns: Object.values(config.board.columns), labels: [], items: [{ type: 'issue', repository: config.repo, ...card, column: config.board.columns[stage] }, ...beside] }, writes: [], sent: [],
  }));
  seedRepositoryAt(statePath, { ...repository, issues: [card, ...(repository.issues ?? [])] });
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
  const reads = repositoryReads(board, { send, emitter: sink.emitter({ layer: 'L0' }) });
  const defaults = controlledClock(now, async () => { throw new Error('this world waits only as its test says'); });
  const acts = activities(clockWith(defaults, {
    board: readSide(board, { send, emitter: sink.emitter({ layer: 'L0' }) }),
    columns: config.board.columns,
    facts: answer === undefined
      ? factsCall({ config, reads, decide: (item) => nextAction(item, config.kinds, config.epicLabel, { roles: config.roles, sink, ...handed }) })
      : async () => () => answer,
    changes: (through) => columnChanges({ config, sink, send: through }),
    send, sink, awaited: async () => true, ...given,
  }));
  const held = () => JSON.parse(readFileSync(statePath, 'utf8'));
  return {
    acts, calls, config, held, sink,
    alter: (edit) => { const state = held(); edit(state.repository, state.model); writeFileSync(statePath, JSON.stringify(state)); },
    writes: () => calls.filter(({ side }) => side !== 'read'),
    moves: () => held().writes.filter(({ operation }) => operation === 'moveItem').map(({ args }) => args[1]),
    events: () => (existsSync(streamPath(join(directory, 'events'))) ? readEvents(join(directory, 'events')) : []),
  };
}
