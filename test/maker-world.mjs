// ABOUTME: Drive maker dispatch through the real loop using a supplied agent and board answers.
import crypto from 'node:crypto';
import { existsSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import config from '../rigger.config.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { COLUMNS, KINDS, factsOverNothing, handleOn, makingWorkspaces, readyCard } from './loop-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { readsServing } from './loop-world.mjs';
import { makingJudgeDirectories } from './loop-world.mjs';
import { refusingWrites } from './notice-forge.mjs';

/** The value of the variable set only in the environment a world's loop is handed. */
export const MARK = 'set-only-in-the-loop-environment';

/** Has every dispatch id made until test `t` ends share its first eight hex digits, `digits`. */
export function sharingDigits(t, digits) {
  const { randomUUID } = crypto;
  crypto.randomUUID = () => `${digits}${randomUUID().slice(8)}`;
  syncBuiltinESMExports();
  t.after(() => { crypto.randomUUID = randomUUID; syncBuiltinESMExports(); });
}

/** The card number a line of work under the default topic rule names, or NaN for any other branch. */
const cardOf = (branch) => Number(/^rigger-(\d+)$/.exec(branch)?.[1]);

/**
 * A world in which L3's real loop drives ready `cards` through L2's real next action, given this
 * repository's roles, and real column changes, L1's real dispatch and a fake board, under N
 * `concurrency`, with no maker injected. Each card's kind lists `steps`, as `provisioning`
 * declares them. The caller supplies an agent and the first PATH entry in the environment
 * the loop is handed, which also sets `RIGGER_STAND_IN_MARK` to `MARK`. Workspaces are plain
 * directories made under the world's own, `workspaces/rigger-<card>`.
 *
 * The forge holds, from a card's line of work, one open pull request once its maker has run where
 * the test set its stand-in to open one, and nothing otherwise: the loop world records the pull
 * request from the maker's outcome, since a plain directory has no `origin` to push to. It answers
 * a turn of the event loop after it is asked.
 *
 * `refuse(context, event, fields)` answers whether the sink refuses that append, which it then
 * refuses naming it; `onAppend(context, event, fields)` runs after each append the sink accepts.
 * `roles` replaces this repository's roles where a test gives them. `removeScratch` and `escalated`
 * stand in for L1's removal of a scratch directory and L2's read of the card's labels before it.
 */
export function dispatchWorld(agent, {
  clock, readTimeout,
  cards = [1], concurrency = 1, steps = [], provisioning = {}, refuse = () => false, onAppend = () => {}, roles = config.roles,
  removeScratch = async () => ({ left: [], unrecorded: [] }), escalated = async () => false,
} = {}) {
  const directory = temporaryDirectory('rigger-maker-');
  const settings = { ...config, concurrency };
  const fake = createFakeBoard({ columns: Object.values(COLUMNS), items: cards.map((number) => readyCard(number)) });
  const real = openSink({ directory, run: 'r-maker', now: clock?.now ?? Date.now });
  const sink = {
    emitter: (context) => {
      const emitter = real.emitter(context);
      return {
        emit: (event, fields) => {
          if (refuse(context, event, fields)) throw new Error(`the sink refuses ${context.layer} ${event}`);
          emitter.emit(event, fields);
          onAppend(context, event, fields);
        },
      };
    },
  };
  const ran = (number) => agent.runs().some((run) => run.card === number);
  // The read answers a turn of the event loop later, as a read of the real forge would, so a pull
  // that settled without awaiting L2's settle would settle before the move it makes.
  const pullRequests = async (branch) => {
    await new Promise((resolve) => { setImmediate(resolve); });
    const number = cardOf(branch);
    const open = agent.act(number, 'engineer')?.pr && ran(number) ? [{ number: 500 + number, head: String(number).padStart(40, 'a'), base: 'main' }] : [];
    return { open, merged: [], closed: [] };
  };
  const l2 = columnChanges({ config: settings, sink, items: fake.operations, reads: readsServing(pullRequests), repositoryWrites: { ...refusingWrites(), postIssueComment: async () => {}, addIssueLabel: async () => [] } });
  l2.carriesEscalation = escalated;
  const kinds = { change: { ...KINDS.change, provisioning: steps } };
  const decide = (card, outcomes, attempt) => nextAction(card, kinds, undefined, { columns: COLUMNS, roles, provisioning, outcomes, sink, ...attempt });
  const workspaces = join(directory, 'workspaces');
  const environment = { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: agent.first(), RIGGER_STAND_IN_MARK: MARK };
  const built = loop({
    host: agent.host, clock, readTimeout,
    config: settings, board: handleOn(fake), decide, facts: factsOverNothing(settings, decide), l2, sink, kill: async () => {}, workspace: makingWorkspaces(workspaces), judgeDirectory: makingJudgeDirectories(temporaryDirectory('rigger-judge-directories-')), removeDirectories: async () => {}, removeScratch, state: directory, environment, run: 'r-maker',
  });
  const events = () => (existsSync(streamPath(directory)) ? readEvents(directory) : []);
  return { loop: built, fake, agent, events, directory, sink, workspace: (number) => join(workspaces, `rigger-${number}`) };
}

/** The events of `layer` named `event` among `events`. */
export const named = (events, layer, event) => events.filter((each) => each.layer === layer && each.event === event);

/** Whether `context` and `event` are L3's start of a role's dispatch for card `number`. */
export const makerStart = (number) => (context, event, fields) => context.layer === 'L3' && event === 'dispatch' && fields.role !== undefined && context.card === number;
