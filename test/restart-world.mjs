// ABOUTME: `test/loop-world.mjs`'s world with the claims double bound, for the restart tests: each
// claim is one `card-<n>` run, the card workflow's own choices over L3's real activities, on the
// world's board, record and stand-in makers.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import rigger from '../rigger.config.mjs';
import { activities, configNames, dispatchActivities } from '../src/scheduling/activities.mjs';
import { worktreeTopic } from '../src/config/validate.mjs';
import { topicFor } from '../src/execution/workspace.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { HEARTBEAT, NOW } from './activities-world.mjs';
import { cardRun } from './card-run.mjs';
import { claimsDouble } from './claims-double.mjs';
import { repositoryAt } from './git-repository.mjs';
import { KINDS, holdAgentFiles, world } from './loop-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/**
 * `world(options)` with `claims` bound: a claims double whose run of `card-<n>` is the card
 * workflow's, over the activities the `rigger` worker runs, handed the card's number alone, as the
 * engine hands its claim. The run makes the card's column changes, dispatches its maker through
 * L1 as the world's held stand-in, and settles it. The world's `claims` holds the double, whose
 * `started` lists each claim the engine made.
 */
export function claimedWorld({ scratch, ...options } = {}) {
  const under = scratch ?? temporaryDirectory('rigger-restart-claims-');
  let built;
  const claims = claimsDouble({ answer: ({ card }) => cardRun(activitiesOver(built, under, options), { card, now: NOW }) });
  built = world({ ...options, scratch, claims });
  built.claims = claims;
  return built;
}

/** The activities of one run over `built`'s board, forge, L2 and sink, each run with answers of its own. */
function activitiesOver(built, under, { fake, run = 'r-test', priority } = {}) {
  const settings = { ...rigger, board: { ...rigger.board, priority }, kinds: KINDS };
  delete settings.clock;
  delete settings.concurrency;
  const columns = settings.board.columns;
  const sink = built.sink;
  const reads = built.repository.operations;
  const answers = new Map();
  const decide = (card, outcomes, given = {}) => nextAction(card, KINDS, undefined, { roles: settings.roles, provisioning: {}, outcomes, sink, ...given });
  const board = fake.operations;
  const makerOf = () => KINDS.change.maker;
  const shared = {
    board, columns, state: built.directory, sink, makerOf, answers, l2: built.l2,
    now: () => NOW,
  };
  const acts = activities({
    ...shared,
    facts: factsCall({ config: settings, reads, decide, readsBlockers: true }),
    changes: () => built.l2,
    send: async (command, args) => { throw new Error(`this world sends nothing to the forge but through its L2: ${command} ${args.join(' ')}`); },
    maker: (card) => ({ tip: String(card).padStart(40, '0') }),
    notices: { hold: async () => { throw new Error('no restart test holds a card'); } },
    admission: { close: async () => { throw new Error('no restart test closes admission'); } },
    readHeartbeat: async () => HEARTBEAT,
    readRecord: () => built.events(),
    names: configNames({ ...settings, provisioning: {} }),
    awaited: async () => true,
    pause: async () => { throw new Error('no restart test waits'); },
  });
  const dispatches = dispatchActivities({
    ...shared,
    environment: { ...process.env, PATH: built.agent.first() },
    workspace: async (card) => {
      const path = join(under, 'workspaces', `rigger-${card}`);
      mkdirSync(path, { recursive: true });
      holdAgentFiles(path);
      const repository = join(under, 'workspaces', 'repository');
      repositoryAt(repository);
      built.agent.plan(card, makerOf(), { hold: true, exit: 0 });
      return { path, branch: topicFor(worktreeTopic(settings), card), scratch: join(under, 'workspaces', 'scratch', `rigger-${card}`), repository };
    },
    judgeDirectory: async () => { throw new Error('no restart test dispatches a judge'); },
    removeDirectories: async () => {},
    removeScratch: async () => ({ left: [], unrecorded: [] }),
    emptyDirectory: async () => ({ left: [], unrecorded: [] }),
    contact: async () => true,
    after: () => () => {},
  });
  return { ...acts, ...dispatches };
}
