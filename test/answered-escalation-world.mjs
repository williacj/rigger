// ABOUTME: A card whose escalation the owner answered, run through `once` over real git, the fake
// forge and logical agents: its issue's escalation history, its line of work on the forge, and what
// each maker and judge was given and started from.

import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';

import { createFakeBoard } from './fake-board.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { gitIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { optionalWorld, prepareConsumer } from './optional-config-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { card } from './verb-consumer.mjs';

// Only the committed files are common. Attach the bare origin after copying
// so each repository points to its own peer, never to a shared directory.
const histories = temporaryDirectory('rigger-answered-histories-');
const sources = new Map();

function privateConsumer(path, files) {
  const key = JSON.stringify(files);
  if (!sources.has(key)) sources.set(key, prepareConsumer(join(histories, String(sources.size)), files));
  cpSync(sources.get(key), path, { recursive: true, verbatimSymlinks: true, force: false, errorOnExist: true });
  return path;
}

/** The escalation label, as `ARCHITECTURE.md`'s "Escalation" names it. */
export const ESCALATED = 'rigger:escalated';

/** The accounts on the fake repository, by the permission each holds. */
export const PERMISSIONS = { 'rigger-bot': 'write', 'rigger-fake': 'write', williacj: 'admin', stranger: 'read' };

/** Rigger's escalation comment for card `number`, written out by hand in the form Rigger posts it, apart from the code that composes it. */
export const escalationText = (number, category, reason) => `Rigger escalates card #${number} to the owner (${category}).\n\n${reason}\n\nLine of work: rigger-${number}\n`;

/** A comment on the issue by `login`. */
export const by = (login, body) => ({ body, author: { login }, createdAt: '2026-12-01T00:00:00Z' });

/**
 * Card `number`'s issue, labelled `type:change`, holding `escalations` in order: each Rigger's
 * escalation comment, where it has a category, the label's addition, the comments in `answer`, the
 * label's removal, and then `after`, comments written after that removal.
 */
export function issueOf(number, escalations) {
  const comments = [];
  const events = [];
  for (const { category, reason, answer = [], after = [] } of escalations) {
    if (category !== undefined) comments.push(by('rigger-bot', escalationText(number, category, reason)));
    events.push({ kind: 'labeled', label: ESCALATED, actor: category === undefined ? 'williacj' : 'rigger-bot', after: comments.length });
    comments.push(...answer);
    events.push({ kind: 'unlabeled', label: ESCALATED, actor: 'williacj', after: comments.length });
    comments.push(...after);
  }
  return { number, title: `Card ${number}`, labels: ['type:change'], comments, events };
}

/** One escalation, ambiguous, which the owner answered with one comment. */
export const ANSWERED = { category: 'ambiguous', reason: 'Which colour should the widget turn?', answer: [by('williacj', 'Blue, as the brand guide says.')] };

/**
 * Asserts the first maker `agent`, a stand-in, recorded was given `ANSWERED`'s escalation and then
 * the owner's answer to it, `said` naming what the verb printed.
 */
export function givenTheAnswer(agent, said) {
  const [maker] = agent.runs().filter((run) => run.role === 'engineer');
  assert.ok(maker, `no maker was dispatched: ${said}`);
  const asked = maker.input.indexOf(`Escalation 1 (ambiguous): ${ANSWERED.reason}`);
  const answered = maker.input.indexOf(ANSWERED.answer[0].body);
  assert.ok(asked !== -1 && answered > asked, `the maker was not given the owner's answer after its escalation: ${maker.input}`);
}

/**
 * A `once` world over card `number` in `column`, carrying `labels`, its issue `issue` and the repository facts in
 * `repository`, its maker and judge acting as `plan` says, with every agent's request recorded in
 * `requests` as its role, working directory, input and the commit its working directory held when
 * it started, after `beforeAgent(request, world)` has run. `seed(facts)` seeds the repository
 * again, before the run, with the issue and `facts`.
 */
export function answeredWorld(t, { number = 10, column = 'Ready', labels = ['type:change'], issue = issueOf(number, [ANSWERED]), repository = {}, plan = { engineer: { pr: true } }, settings = minimalConfig(), beforeAgent = () => {} } = {}) {
  const requests = [];
  let world;
  world = optionalWorld(t, 'minimal', {
    prepare: privateConsumer,
    settings,
    items: [card(number, column, { labels })],
    plan: { [number]: plan },
    beforeAgent: async (request) => {
      const role = /as the maker for card/.test(request.input) ? 'engineer' : 'judge';
      requests.push({ role, cwd: request.cwd, input: request.input, head: gitIn(request.cwd, 'rev-parse', 'HEAD').trim() });
      await beforeAgent(request, world);
    },
  });
  const seed = (facts) => seedRepositoryAt(world.statePath, { issues: [issue], permissions: PERMISSIONS, ...facts });
  seed(repository);
  return Object.assign(world, { number, line: `rigger-${number}`, requests, seed, makers: () => requests.filter(({ role }) => role === 'engineer') });
}

/** Pushes a commit on `parent`, main's head by default, to the line of work of `world`'s card on its forge, answering its SHA. */
export function pushLine(world, message = 'Earlier work on the line.', parent = gitIn(world.consumer, 'rev-parse', 'HEAD').trim()) {
  const tree = gitIn(world.consumer, 'rev-parse', 'HEAD^{tree}').trim();
  const sha = gitIn(world.consumer, 'commit-tree', tree, '-p', parent, '-m', message).trim();
  gitIn(world.consumer, 'push', '-q', 'origin', `${sha}:refs/heads/${world.line}`);
  return sha;
}

/** The commit the forge holds `world`'s card's line of work at, or null where it holds none. */
export function lineHead(world) {
  try {
    return gitIn(world.origin, 'rev-parse', '--verify', '--quiet', `refs/heads/${world.line}`).trim();
  } catch {
    return null;
  }
}

/** Whether `ancestor` is in the history of `world`'s card's line of work on the forge. */
export function inLine(world, ancestor) {
  try {
    gitIn(world.origin, 'merge-base', '--is-ancestor', ancestor, `refs/heads/${world.line}`);
    return true;
  } catch {
    return false;
  }
}

/** The main line's head on `world`'s forge. */
export const mainHead = (world) => gitIn(world.origin, 'rev-parse', 'refs/heads/main').trim();

/** Has `world`'s forge answer each `gh` request as `answer(args, forge)` says, `forge` answering as the fake does. */
export function answering(world, answer) {
  const forge = world.store.answer.bind(world.store);
  world.store.answer = async (args, context) => answer(args, () => forge(args, context));
}

/** What gh says of a request the forge failed. */
export const failedRead = (message) => ({ status: 1, stdout: '', stderr: `${message}\n` });

/** `world`'s card as the forge holds it: its column, labels, issue comments and the pull requests from its line. */
export async function cardOf(world) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  const board = createFakeBoard(state.model);
  for (const { operation, args } of state.writes) await board.operations[operation](...args);
  const item = (await board.operations.readItems()).find(({ number }) => number === world.number);
  const issue = state.repository.issues.find(({ number }) => number === world.number);
  return { column: item.column, labels: issue.labels, comments: (issue.comments ?? []).map(({ body }) => body), pulls: (state.repository.pullRequests ?? []).filter(({ head }) => head === world.line) };
}

/** Adds `comments` to pull request `number` on `world`'s forge. */
export function commentOnPull(world, number, comments) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  state.repository.pullRequests.find((pull) => pull.number === number).comments.push(...comments);
  writeFileSync(world.statePath, JSON.stringify(state));
}

import { join } from 'node:path';
import { openSink } from '../src/observation/sink.mjs';
import { markerComment } from './fake-repository.mjs';
import { ADMITTED } from './verb-consumer.mjs';

/**
 * Appends `events` to `world`'s event record before its run, as an earlier run recorded them: each
 * `{ layer, dispatch, event, ...fields }`, under `world`'s card.
 */
export function recordBefore(world, events) {
  const sink = openSink({ directory: join(world.consumer, '.rigger'), run: 'r-earlier', now: () => 0 });
  for (const { layer, dispatch = null, event, ...fields } of events) sink.emitter({ layer, card: world.number, dispatch }).emit(event, fields);
  sink.end();
}

/** A dispatch id, in the form L3 allocates one, numbered `n`. */
export const dispatchId = (n) => `d-${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;

/** The reviewer's marker on pull request `pull` of `world`'s card at `head`, ruling `verdict`, under `dispatch` and with `evidence` where given. */
export const ruling = (world, { pull = 101, head, verdict, dispatch, evidence }) => markerComment({
  card: world.number, pull, head, body: ADMITTED, verdict, items: [verdict === 'sound' ? 'met' : 'unmet'],
  ...(verdict === 'sound' ? {} : { toSound: `Make the widget ${verdict === 'critical' ? 'safe' : 'blue'}.` }),
  ...(dispatch === undefined ? {} : { dispatch }),
  ...(evidence === undefined ? {} : { evidence }),
});

/** The fields of the marker block a judge's `input` asks it to fill in. */
export function askedMarker(input) {
  const lines = input.split('\n');
  const open = lines.indexOf('```rigger-marker');
  const block = lines.slice(open + 1, lines.indexOf('```', open + 1));
  return Object.fromEntries(block.map((line) => /^([a-z]+): (.*)$/.exec(line)).filter(Boolean).map(([, key, value]) => [key, value]));
}

/** Has the judge handed `request` write its marker ruling `verdict` on the pull request it names, under its dispatch id. */
export async function ruleAs(world, request, verdict) {
  const asked = askedMarker(request.input);
  const { body } = ruling(world, { pull: Number(asked.pull), head: asked.head, verdict, dispatch: asked.dispatch, evidence: asked.evidence });
  const answer = await world.store.answer(['pr', 'comment', asked.pull, '--body', body], { now: () => '2026-12-02T00:00:00Z', cwd: request.cwd });
  if (answer.status !== 0) throw new Error(`the judge's marker was refused: ${answer.stderr}`);
}

/**
 * Seeds `world`'s fake repository with `PERMISSIONS` again: the fake gh keeps only the facts its
 * model holds once an agent writes, as its forge case F4-Q8 records, and its permissions are not
 * among them.
 */
export function permitAgain(world) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  state.repository.permissions = PERMISSIONS;
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Adds `escalation`, as `issueOf` takes one, to the end of `world`'s card's issue as its fake forge holds it now: an escalation answered since Rigger last read the issue. */
export function answerLater(world, escalation) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  const issue = state.repository.issues.find(({ number }) => number === world.number);
  const { comments, events } = issueOf(world.number, [escalation]);
  const before = issue.comments.length;
  issue.comments.push(...comments);
  issue.events.push(...events.map((event) => ({ ...event, after: event.after + before })));
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Edits the answer comment of `world`'s card whose body is `body` to `edited`, as the fake forge holds it now. */
export function editAnswer(world, body, edited) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  const comment = state.repository.issues.find(({ number }) => number === world.number).comments.find((each) => each.body === body);
  Object.assign(comment, { body: edited, lastEditedAt: '2026-12-02T00:00:00Z' });
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Whether `args`, a `gh` request, is the claim's move of a card into another column. */
export const moving = (args) => args.some((arg) => String(arg).includes('updateProjectV2ItemFieldValue'));

/**
 * The three git commands a maker restarting `world`'s card is told to run, in order, once its
 * instruction is seen to hold the text card #2160 gives, for a branch whose name bash reads as it is.
 */
export function restartCommands({ input }, { line, earlier }) {
  const commands = [`git fetch origin refs/heads/${line}`, `git merge -s ours --no-edit ${earlier}`, `git push origin refs/heads/${line}:refs/heads/${line}`];
  const [fetch, merge, push] = commands;
  const text = `This attempt starts the card's work again from the beginning. The forge still holds an earlier \`${line}\`, at \`${earlier}\`. Before you change anything, put its commits beneath your work without its files: run \`${fetch}\`, then \`${merge}\`. Push your work with \`${push}\`. Where the fetch or the merge fails, or the forge refuses the push because \`${line}\` moved, stop: push nothing further, replace nothing there, and escalate the card as ambiguous, naming \`${earlier}\` and what the forge now holds at \`${line}\`.`;
  assert.ok(input.split('\n').includes(text), `the maker is told how to start over the earlier line: ${input}`);
  return commands;
}

/**
 * Runs `command`, one `restartCommands` answered, in the workspace of `request`'s maker. It holds nothing
 * bash reads otherwise, so its words are git's arguments; `test/command-gate.test.mjs` gives such commands to bash.
 */
export function runNamed({ cwd }, command) {
  const [, subcommand, ...rest] = command.split(' ');
  const run = { fetch: () => gitIn(cwd, 'fetch', ...rest), merge: () => gitIn(cwd, 'merge', ...rest), push: () => gitIn(cwd, 'push', ...rest) };
  run[subcommand]();
}

/** Each file `world`'s forge holds on `branch`, by its path. */
export const filesOn = (world, branch) => Object.fromEntries(gitIn(world.origin, 'ls-tree', '-r', '--name-only', `refs/heads/${branch}`).trim().split('\n')
  .map((path) => [path, gitIn(world.origin, 'show', `refs/heads/${branch}:${path}`)]));
