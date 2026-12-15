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

export const CARD = 12;

/**
 * The activities over card `CARD`, standing in the column `stage` keys with `labels`, and a
 * repository seeded with `repository`. `answer` stands in for L2's next action where a test states
 * one. `before(call)` is awaited before each forge call is answered, so a test holds or times it:
 * `call` is `{ side, args, timeout, started }`, and gains `ended` once answered. `calls` holds each
 * in order. The rest go to `activities` as they are.
 */
export function activitiesWorld({ stage = 'ready', labels = ['type:change'], repository = {}, answer, before = async () => {}, now = Date.now, ...given } = {}) {
  const directory = realpathSync.native(temporaryDirectory('rigger-activities-'));
  const statePath = join(directory, 'board.json');
  const config = { ...rigger, kinds: KINDS };
  const card = { number: CARD, title: 'Add a verb', body: PASSING, labels };
  writeFileSync(statePath, JSON.stringify({
    repo: config.repo, owner: config.board.owner, project: config.board.project,
    model: { columns: Object.values(config.board.columns), labels: [], items: [{ type: 'issue', repository: config.repo, ...card, column: config.board.columns[stage] }] }, writes: [], sent: [],
  }));
  seedRepositoryAt(statePath, { ...repository, issues: [card] });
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
  const sink = openSink({ directory: join(directory, 'events'), run: 'r-activities', now });
  const board = { ...config.board, repo: config.repo };
  const reads = repositoryReads(board, { send, emitter: sink.emitter({ layer: 'L0' }) });
  const acts = activities({
    board: readSide(board, { send, emitter: sink.emitter({ layer: 'L0' }) }),
    columns: config.board.columns,
    facts: answer === undefined
      ? factsCall({ config, reads, decide: (item) => nextAction(item, config.kinds, config.epicLabel, { roles: config.roles, sink }) })
      : async () => () => answer,
    changes: (through) => columnChanges({ config, sink, send: through }),
    send, sink, now, awaited: async () => true, ...given,
  });
  const held = () => JSON.parse(readFileSync(statePath, 'utf8'));
  return {
    acts, calls, config, held, sink,
    writes: () => calls.filter(({ side }) => side !== 'read'),
    moves: () => held().writes.filter(({ operation }) => operation === 'moveItem').map(({ args }) => args[1]),
    events: () => (existsSync(streamPath(join(directory, 'events'))) ? readEvents(join(directory, 'events')) : []),
  };
}
