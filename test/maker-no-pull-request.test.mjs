// ABOUTME: Proves R-LOOP-21 to R-LOOP-24: a maker that starts a card from the beginning, exits 0
// and leaves no open pull request escalates the card to the owner in the invocation that ran it,
// through the `once` verb over real git, the fake forge and a logical maker.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { MockActivityEnvironment } from '@temporalio/testing';

import { createFakeBoard } from './fake-board.mjs';
import { activitiesWorld, CARD as WORKFLOW_CARD, NOW } from './activities-world.mjs';
import { optionalRun, optionalWorld, prepareConsumer } from './optional-config-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { START } from './clock-report-world.mjs';
import { postedNote } from './escalation-world.mjs';
import { REASON } from './escalation-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { gitIn, repositoryAt } from './git-repository.mjs';
import { fromHome } from './home-path-cases.mjs';
import { ADMITTED, card } from './verb-consumer.mjs';
import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { streamPath } from '../src/observation/sink.mjs';
import { parseEscalationComment } from '../src/workflow/escalation.mjs';

const CARD = 10;
const LINE = `rigger-${CARD}`;

/**
 * Card 10 in Ready over the minimal config, its maker acting as `engineer` says (an act the
 * stand-in agent takes) after `beforeMaker({ world, cwd })` has run in its workspace.
 */
function makerWorld(t, { engineer = {}, beforeMaker = () => {}, column = 'Ready', settings } = {}) {
  let world;
  world = optionalWorld(t, 'minimal', {
    ...(settings === undefined ? {} : { settings }),
    items: [card(CARD, column)],
    plan: { [CARD]: { engineer } },
    beforeAgent: async (request) => { await beforeMaker({ world, cwd: request.cwd }); },
  });
  return world;
}

/** The workspace of card 10's line of work. */
const workspaceOf = (world) => join(world.workspaceRoot, world.topic(CARD));

/** The same workspace as Rigger's escalation names it, from `~` where the home directory holds it. */
const shownWorkspace = (world) => fromHome(workspaceOf(world), homedir());

/** The tip of card 10's line of work in its workspace, as git reads it there. */
const tipIn = (path) => gitIn(path, 'rev-parse', `refs/heads/${LINE}`).trim();

/** The maker's commit in its workspace, carrying `note` so a second maker leaves a different one. */
const commitIn = (cwd, note) => gitIn(cwd, 'commit', '-q', '--allow-empty', '-m', `card #${CARD} work ${note}`);

/** Has the fake forge hold `pull`, as `createFakeRepository`'s `PULL_FACTS` describe one, from card 10's line of work. */
function holding(world, pull) {
  const state = world.state();
  (state.repository.pullRequests ??= []).push({ head: LINE, base: 'main', diff: '', comments: [], ...pull });
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Whether `args`, a `gh` request, is L2's read of the pull requests from card 10's line of work. */
const pullRead = (args) => args.some((arg) => arg.includes(`pullRequests(headRefName: "${LINE}"`));

/**
 * What `gh api` answers where the forge responds HTTP 502 with an empty body that is not JSON, read
 * from gh's source at tag v2.105.0 (commit e1219499a578b69e3437adaa31cd60614e23c802), not captured:
 * `processResponse` in pkg/cmd/api/api.go copies the empty body to stdout, writes `gh: HTTP 502` to
 * stderr and returns `cmdutil.SilentError`, which `Main` in internal/ghcmd/cmd.go exits 1 for. The
 * older answers N7 and the refused-comment test give keep this exit and stdout; their stderr text
 * after `gh: HTTP 502` is scripted, a marker those tests look for, and gh writes no such text.
 */
const BAD_GATEWAY = { status: 1, stdout: '', stderr: 'gh: HTTP 502\n' };

/** Has `world`'s forge answer each `gh` request as `answer(args, forge)` says, `forge` answering as the fake does. */
function answering(world, answer) {
  const forge = world.store.answer.bind(world.store);
  world.store.answer = async (args, context) => answer(args, () => forge(args, context));
}

/** How many makers the world's verb dispatched. */
const makersRan = (world) => world.agent.runs().filter(({ role }) => role === 'engineer').length;

/** Card 10 as the forge holds it: its column, labels and issue comments. */
async function cardOf(world) {
  const state = world.state();
  // The board the fake `gh` answers from: its model with every write since replayed, as `boardOf` in fake-gh.mjs makes it.
  const board = createFakeBoard(state.model);
  for (const { operation, args } of state.writes) await board.operations[operation](...args);
  const item = (await board.operations.readItems()).find(({ number }) => number === CARD);
  const issue = state.repository.issues.find(({ number }) => number === CARD);
  return { column: item.column, labels: issue.labels, comments: (issue.comments ?? []).map(({ body }) => body) };
}

/** The line naming what a maker left, where it left no file uncommitted and `commits` says what of its commits. */
const leftCommits = (commits) => `Left in the workspace: no file uncommitted; ${commits}`;

/** What Claude Code's stand-in maker, which prints nothing, has its escalation say it was refused. */
const NOTHING_READ = 'Refused: Rigger could not read what claude refused';

/** The escalation comment an R-LOOP-21 escalation of card 10 owes: `held` after its reason's opening, then `workspace`, what the maker left and what it was refused. */
const deliveredNothing = (held, workspace, left = leftCommits('1 commit never pushed')) => `Rigger escalates card #${CARD} to the owner (ambiguous).\n\n`
  + `card #${CARD}'s maker started its work from the beginning and exited 0, and ${held}\n\n`
  + `Line of work: ${LINE}\n${workspace}\n${left}\n${NOTHING_READ}\n`;

/** What the forge holds where no open pull request is from card 10's line of work. */
const NO_OPEN = `the forge holds no open pull request from its line of work ${LINE}`;

/** Asserts card 10 escalated to the owner as R-LOOP-21 says, in the owner's column with the label, with one comment `body`. */
async function escalatedWith(world, body) {
  const { column, labels, comments } = await cardOf(world);
  assert.deepEqual({ column, escalated: JSON.stringify(labels).includes('rigger:escalated') }, { column: 'Owner', escalated: true }, JSON.stringify(labels));
  assert.deepEqual(comments, [body]);
  const escalations = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
  assert.deepEqual(escalations.map(({ category, raiser, destination }) => ({ category, raiser, destination })), [{ category: 'ambiguous', raiser: 'loop', destination: 'owner' }]);
  assert.equal(world.events().some(({ layer, event }) => layer === 'L2' && event === 'review.withheld'), false, 'nothing was withheld');
}

// proves R-LOOP-21
test('N1: a fresh maker that commits, pushes nothing and exits 0 escalates ambiguous to the owner, and no later invocation dispatches a maker or remakes its workspace', async (t) => {
  let left;
  const world = makerWorld(t, { beforeMaker: ({ cwd }) => { commitIn(cwd, 'first'); left = tipIn(cwd); } });

  await world.start();

  await escalatedWith(world, deliveredNothing(NO_OPEN, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`));
  assert.equal(makersRan(world), 1);

  await world.start();

  assert.equal(makersRan(world), 1, 'no later invocation dispatched a maker');
  assert.equal(tipIn(workspaceOf(world)), left, 'the workspace still holds the commit the maker left');
  await escalatedWith(world, deliveredNothing(NO_OPEN, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`));
});

// proves R-LOOP-21
test('N2: a fresh maker that commits and pushes its branch, opens no pull request and exits 0 escalates ambiguous to the owner, and no later invocation dispatches a maker or remakes its workspace', async (t) => {
  const world = makerWorld(t, { engineer: { push: true } });

  await world.start();

  const left = gitIn(world.origin, 'rev-parse', `refs/heads/${LINE}`).trim();
  assert.equal(tipIn(workspaceOf(world)), left, 'the forge holds the branch the maker pushed');
  await escalatedWith(world, deliveredNothing(NO_OPEN, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`, leftCommits('no commit unpushed')));

  await world.start();

  assert.equal(makersRan(world), 1, 'no later invocation dispatched a maker');
  assert.equal(tipIn(workspaceOf(world)), left, 'the workspace still holds the commit the maker left');
  await escalatedWith(world, deliveredNothing(NO_OPEN, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`, leftCommits('no commit unpushed')));
});

// proves R-LOOP-21
test('N3: a fresh maker that exits 0 where the forge holds only a closed pull request from its line of work escalates ambiguous to the owner', async (t) => {
  let left;
  const world = makerWorld(t, { beforeMaker: ({ world: here, cwd }) => {
    commitIn(cwd, 'closed');
    left = tipIn(cwd);
    holding(here, { number: 120, sha: left, closed: true });
  } });

  await world.start();

  assert.equal(makersRan(world), 1);
  await escalatedWith(world, deliveredNothing(NO_OPEN, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`));
});

// proves R-LOOP-21
test('N4: a fresh maker that exits 0 where the forge holds a merged pull request from its line of work and none open escalates ambiguous to the owner, naming the merged pull request', async (t) => {
  let left;
  const world = makerWorld(t, { beforeMaker: ({ world: here, cwd }) => {
    commitIn(cwd, 'merged');
    left = tipIn(cwd);
    holding(here, { number: 120, sha: left, merged: true });
  } });

  await world.start();

  assert.equal(makersRan(world), 1);
  await escalatedWith(world, deliveredNothing(`${NO_OPEN}, and it holds merged pull request #120 from it`, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`));
});

// proves R-LOOP-21
test('N5: a pull request the maker opened that L2\'s one read after the exit does not show escalates the card, after one read and no read again', async (t) => {
  let left;
  let exited = false;
  const reads = [];
  const world = makerWorld(t, { beforeMaker: ({ cwd }) => {
    commitIn(cwd, 'lagging');
    left = tipIn(cwd);
    exited = true;
  } });
  // The forge shows the maker's pull request only after L2's first read since the exit: a read that lags the write.
  answering(world, async (args, forge) => {
    if (!exited || !pullRead(args)) return forge();
    reads.push(world.events().some(({ event }) => event === 'review.escalate') ? 'after the escalation' : 'before the escalation');
    const answer = await forge();
    if (reads.length === 1) holding(world, { number: 120, sha: left });
    return answer;
  });

  await world.start();

  assert.deepEqual(reads, ['before the escalation'], 'one read of the line of work between the exit and the escalation, and none after it');
  assert.equal(makersRan(world), 1);
  await escalatedWith(world, deliveredNothing(NO_OPEN, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`));
});

// proves R-LOOP-21
test('N6: where L1 cannot read the workspace\'s tip and L2 reads no open pull request, the card escalates ambiguous to the owner, naming the workspace and why its tip was not read', async (t) => {
  // The maker deletes its workspace's branch, leaving it checked out with no commit for L1 to read.
  const world = makerWorld(t, { beforeMaker: ({ cwd }) => gitIn(cwd, 'update-ref', '-d', `refs/heads/${LINE}`) });

  await world.start();

  assert.equal(makersRan(world), 1);
  const { comments } = await cardOf(world);
  assert.equal(comments.length, 1, 'the card\'s issue holds one escalation comment');
  const [body] = comments;
  const last = body.trimEnd().split('\n').at(-3);
  assert.match(last, new RegExp(`^Workspace: ${shownWorkspace(world)}, its tip not read: card #${CARD}'s line of work has no readable tip in workspace ${shownWorkspace(world)}: `));
  await escalatedWith(world, deliveredNothing(NO_OPEN, last, 'Left in the workspace: 5 files uncommitted; no commit unpushed'));
});

// proves R-LOOP-21
test('N7: where L2\'s read of the card\'s pull requests fails after the exit, the card escalates ambiguous to the owner, naming the failed read in place of what the forge holds', async (t) => {
  let left;
  let exited = false;
  const world = makerWorld(t, { beforeMaker: ({ cwd }) => {
    commitIn(cwd, 'unread');
    left = tipIn(cwd);
    exited = true;
  } });
  // BAD_GATEWAY's answer, but for the scripted text after `gh: HTTP 502`; BAD_GATEWAY names gh's source.
  answering(world, async (args, forge) => (exited && pullRead(args) ? { status: 1, stdout: '', stderr: 'gh: HTTP 502: the forge is unavailable' } : forge()));

  await world.start();

  assert.equal(makersRan(world), 1);
  const { comments } = await cardOf(world);
  assert.equal(comments.length, 1, 'the card\'s issue holds one escalation comment');
  const [body] = comments;
  const reason = body.split('\n\n')[1];
  assert.match(reason, new RegExp(`^card #${CARD}'s maker started its work from the beginning and exited 0, and the forge's open pull requests from its line of work ${LINE} could not be read: .*HTTP 502: the forge is unavailable`));
  assert.doesNotMatch(reason, /holds no open pull request/);
  assert.equal(body, `Rigger escalates card #${CARD} to the owner (ambiguous).\n\n${reason}\n\nLine of work: ${LINE}\nWorkspace: ${shownWorkspace(world)}, its line of work at ${left}\n${leftCommits('1 commit never pushed')}\n${NOTHING_READ}\n`);
  await escalatedWith(world, body);
});

// proves R-LOOP-21
test('N8: a maker note under the dispatch escalates the card in the note\'s category, as at the merge base', async (t) => {
  const world = makerWorld(t, { beforeMaker: ({ world: here }) => {
    const { dispatch } = here.events().findLast(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer');
    const state = here.state();
    const issue = state.repository.issues.find(({ number }) => number === CARD);
    issue.comments = [...(issue.comments ?? []), { ...postedNote(dispatch, 'critical'), body: postedNote(dispatch, 'critical').body.replace('item: 2', 'item: 1'), createdAt: '2026-10-29T12:00:00Z' }];
    writeFileSync(here.statePath, JSON.stringify(state));
  } });

  await world.start();

  assert.equal(makersRan(world), 1);
  const { column, labels } = await cardOf(world);
  assert.deepEqual({ column, escalated: labels.includes('rigger:escalated') }, { column: 'Owner', escalated: true });
  const escalations = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
  assert.deepEqual(escalations.map(({ category, raiser }) => ({ category, raiser })), [{ category: 'critical', raiser: 'maker' }]);
});

// proves R-LOOP-21
test('N9: a fresh maker that exits 0 where the forge holds two open pull requests from its line of work is withheld, and the next pull refuses and escalates it, as at the merge base', async (t) => {
  const world = makerWorld(t, { beforeMaker: ({ world: here, cwd }) => {
    commitIn(cwd, 'twice');
    holding(here, { number: 120, sha: tipIn(cwd) });
    holding(here, { number: 121, sha: tipIn(cwd) });
  } });

  await world.start();

  const withheld = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.withheld');
  assert.equal(withheld.length, 1);
  assert.match(withheld[0].reason, /more than one open pull request.*#120, #121/);
  assert.equal((await cardOf(world)).column, 'Coding');

  await world.start();

  assert.equal(makersRan(world), 1);
  const { column, labels } = await cardOf(world);
  assert.deepEqual({ column, escalated: labels.includes('rigger:escalated') }, { column: 'Owner', escalated: true });
  assert.equal(world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate').length, 1);
});

// proves R-LOOP-21
test('N12: where L1 cannot read the workspace\'s tip and L2 reads one open pull request, the card moves to review, as at the merge base', async (t) => {
  const world = makerWorld(t, { beforeMaker: ({ world: here, cwd }) => {
    commitIn(cwd, 'opened');
    holding(here, { number: 120, sha: tipIn(cwd) });
    gitIn(cwd, 'update-ref', '-d', `refs/heads/${LINE}`);
  } });

  await world.start();

  assert.equal(makersRan(world), 1);
  assert.ok(world.events().some(({ layer, event, cause, to }) => layer === 'L2' && event === 'transition' && cause === 'returned' && to === 'review'));
  assert.equal(world.events().some(({ event }) => event === 'review.escalate' || event === 'review.withheld'), false);
});

// proves R-LOOP-21
test('N10: a maker outcome refused as unrecorded while carrying exit 0 escalates nothing and starts no further work, as at the merge base', async (t) => {
  const world = makerWorld(t, { beforeMaker: ({ cwd }) => commitIn(cwd, 'unrecorded') });
  const append = fs.appendFileSync;
  let refused = 0;
  // The record refuses L1's end of the maker's dispatch, which carries its exit 0.
  fs.appendFileSync = (path, data, ...rest) => {
    if (String(path) === streamPath(join(world.consumer, '.rigger')) && refused === 0) {
      const event = JSON.parse(String(data));
      if (event.layer === 'L1' && event.event === 'dispatch.end' && event.exit === 0) {
        refused += 1;
        throw Object.assign(new Error('EIO: the test refuses this append'), { code: 'EIO' });
      }
    }
    return append(path, data, ...rest);
  };
  syncBuiltinESMExports();
  let answer;
  try { answer = await world.start(); }
  finally { fs.appendFileSync = append; syncBuiltinESMExports(); }

  assert.equal(refused, 1, 'the maker\'s end was refused');
  assert.notEqual(answer.code, 0, answer.text);
  assert.match(answer.text, /EIO: the test refuses this append/);
  assert.equal(makersRan(world), 1);
  assert.equal((await cardOf(world)).column, 'Coding');
  assert.equal(world.events().some(({ event }) => event === 'review.escalate' || event === 'review.withheld'), false);
});

/**
 * Card 10 in Review, whose line of work the forge holds at a head a reviewer ruled needs revision on
 * its pull request #77, and whose continuing maker does as `makerWorld` says. Answers the world and that head.
 */
function continuingWorld(t, options) {
  const world = makerWorld(t, { ...options, column: 'Review' });
  const base = gitIn(world.consumer, 'rev-parse', 'HEAD').trim();
  gitIn(world.consumer, 'switch', '-qc', LINE);
  gitIn(world.consumer, 'commit', '-qm', 'work for review', '--allow-empty');
  const head = gitIn(world.consumer, 'rev-parse', 'HEAD').trim();
  gitIn(world.consumer, 'push', '-q', 'origin', LINE);
  gitIn(world.consumer, 'switch', '-q', 'main');
  gitIn(world.consumer, 'branch', '-qD', LINE);
  holding(world, { number: 77, sha: head, mergeBase: base, diff: 'diff --git a/widget b/widget\n', mergeable: 'mergeable',
    comments: [markerComment({ card: CARD, pull: 77, head, body: ADMITTED, verdict: 'needs revision', items: ['unmet'], toSound: 'The widget must turn blue.' })] });
  return { world, head };
}

// proves R-LOOP-22
test('a continuing maker that exits 0 and leaves no open pull request is not escalated under R-LOOP-21, and its card stays in Coding', async (t) => {
  const { world } = continuingWorld(t, { beforeMaker: ({ world: here }) => {
    const state = here.state();
    state.repository.pullRequests.find(({ number }) => number === 77).closed = true;
    writeFileSync(here.statePath, JSON.stringify(state));
  } });

  await world.start();

  assert.ok(world.events().some(({ layer, event, cause }) => layer === 'L2' && event === 'transition' && cause === 'continued'), 'the maker continued');
  assert.equal(makersRan(world), 1);
  assert.equal((await cardOf(world)).column, 'Coding');
  const withheld = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.withheld');
  assert.equal(withheld.length, 1);
  assert.match(withheld[0].reason, /no open pull request/);
  assert.equal(world.events().some(({ event }) => event === 'review.escalate'), false);
});

// proves R-LOOP-21
test('the verb\'s hand-over line for an R-LOOP-21 escalation names Rigger as raising it, its category and its reason, and no acceptance item', async (t) => {
  const world = makerWorld(t, { beforeMaker: ({ cwd }) => commitIn(cwd, 'said') });

  const answer = await world.start();

  assert.equal(answer.text, `rigger once: card #${CARD} escalated ambiguous by Rigger: card #${CARD}'s maker started its work from the beginning and exited 0, and ${NO_OPEN}`);
});

// proves R-LOOP-21
test('where the escalation\'s comment is refused, the verb\'s hand-over line for the card names Rigger as raising it, its category and its reason, and no acceptance item', async (t) => {
  const world = makerWorld(t, { beforeMaker: ({ cwd }) => commitIn(cwd, 'unsaid') });
  // BAD_GATEWAY's answer, but for the scripted text after `gh: HTTP 502`; BAD_GATEWAY names gh's source.
  answering(world, async (args, forge) => (args.includes(`repos/acme/widgets/issues/${CARD}/comments`) && args.includes('POST')
    ? { status: 1, stdout: '', stderr: 'gh: HTTP 502: the forge is unavailable' } : forge()));

  const answer = await world.start();

  const [line] = answer.text.split('\n');
  assert.equal(line, `rigger once: claimed #${CARD} from board 3; Rigger escalated it as ambiguous: card #${CARD}'s maker started its work from the beginning and exited 0, and ${NO_OPEN}, in its workspace, ${workspaceOf(world)}`);
  assert.doesNotMatch(answer.text, /acceptance item/);
});

// proves R-LOOP-32
test('the verb\'s hand-over line for an R-LOOP-20 escalation names Rigger as raising it, its category and its reason, and no acceptance item', async (t) => {
  const { world, head } = continuingWorld(t);

  const answer = await world.start();

  assert.equal(world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate').length, 1, 'the unchanged head escalated');
  assert.equal(answer.text, `rigger once: card #${CARD} escalated ambiguous by Rigger: card #${CARD}'s continuing maker exited 0 at head ${head}, the head it was given, so it answered nothing. reviewer (needs revision): The widget must turn blue.; unmet item 1: The widget turns blue when pressed.`);
});

// proves R-LOOP-23
test('a fresh maker that exits non-zero with nothing of its line of work on the forge is not escalated under R-LOOP-21, and is set aside under R-LOOP-19', async (t) => {
  // A clock-held run, its one trigger an hour away, so its slot release fires a later pull in the same invocation.
  const settings = { ...minimalConfig(), clock: { poll: 1000, triggers: { report: { interval: 3_600_000, anchor: new Date(START + 3_600_000).toISOString(), catchUp: 'skip', job: 'report' } } } };
  // A second maker start stops the run, so a lost set-aside ends in a verdict rather than a run that never drains.
  const world = makerWorld(t, { engineer: { exit: 3 }, settings, beforeMaker: ({ world: here }) => { if (makersRan(here) > 0) here.controller.abort(); } });

  await world.start(optionalRun, { stopAtDrain: true });

  const pulls = world.events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull');
  assert.ok(pulls.length >= 2, `a later pull ran in the invocation: ${pulls.length}`);
  assert.equal(makersRan(world), 1, 'the later pull dispatched no maker for the set-aside card');
  assert.equal((await cardOf(world)).column, 'Coding');
  assert.equal(world.events().some(({ event }) => event === 'review.escalate' || event === 'review.withheld'), false);
});

// proves R-LOOP-24
test('a fresh maker that exits 0 where L2 reads one open pull request from its line of work is not escalated under R-LOOP-21, and its card moves to review', async (t) => {
  const world = makerWorld(t, { engineer: { pr: true } });

  await world.start();

  assert.equal(makersRan(world), 1);
  assert.ok(world.events().some(({ layer, event, cause, to }) => layer === 'L2' && event === 'transition' && cause === 'returned' && to === 'review'));
  assert.equal(world.events().some(({ event }) => event === 'review.escalate' || event === 'review.withheld'), false);
});

/** The body of a maker's note under `dispatch` that Rigger reads on card 10, whose acceptance holds one item. */
const readableNote = (dispatch, category = 'ambiguous') => postedNote(dispatch, category).body.replace('item: 2', 'item: 1');

/** Comment `n` on card 10's issue, as `commentOf` in fake-repository.mjs holds one. A later comment's id sorts first, so no order by id passes for the oldest first. */
const noteComment = (n, body, extra = {}) => ({ id: `IC_kwDOnote${9 - n}`, createdAt: `2026-12-16T12:0${n}:00Z`, author: { login: 'maker-account' }, body, ...extra });

/** The role each author of a comment on card 10 holds on the repository, as fake-gh.mjs answers `repository.permissions`. `rigger-fake` writes each comment given no author. */
const ROLES = { 'rigger-fake': 'write', 'maker-account': 'write', maintainer: 'maintain', reader: 'read', triager: 'triage' };

/** `note` under two lines of text, one more than the parser allows before a block, so Rigger cannot read it. */
const unreadable = (note) => `The maker stopped.\nIts note follows.\n${note}`;

/** A dispatch id no maker in these worlds holds. */
const OTHER_DISPATCH = 'd-99999999-8888-7777-6666-555555555555';

/**
 * Card #1657's cases: what card 10's issue holds once its maker under `dispatch` exits, and which
 * escalation follows, the `loop`'s as it reads where no comment names the dispatch, the `maker`'s
 * own, or the loop's naming `unread`, the comments Rigger could not read as the maker's note.
 */
const NOTE_CASES = [
  ['E1: no comment', () => [], { raiser: 'loop' }],
  ['E1: the block under a quote prefix', (id) => [noteComment(1, readableNote(id).replace(/^/gm, '> '))], { raiser: 'loop' }],
  ['E1: the dispatch named outside the block\'s fence', (id) => [noteComment(1, `${readableNote(OTHER_DISPATCH)}\ndispatch: ${id}`)], { raiser: 'loop' }],
  ['E2: a note Rigger reads', (id) => [noteComment(1, readableNote(id, 'critical'))], { raiser: 'maker' }],
  ['E3: text after the closing fence', (id) => [noteComment(1, `${readableNote(id, 'critical')}\n\n| Item | State |\n|---|---|\n| 1 | unmet |`)], { raiser: 'maker' }],
  ['E3: the block repeated by another writer, with text after it', (id) => [noteComment(1, `${readableNote(id, 'critical')}\n\nAs the maker said.`, { author: { login: 'maintainer' } })], { raiser: 'maker' }],
  ['E4: an item past the acceptance\'s count', (id) => [noteComment(1, readableNote(id).replace('item: 1', 'item: 2'))], { raiser: 'loop', unread: [1] }],
  ['E5: a category Rigger does not have', (id) => [noteComment(1, readableNote(id, 'blocked'))], { raiser: 'loop', unread: [1] }],
  ['E6: an edited note', (id) => [noteComment(1, readableNote(id), { lastEditedAt: '2026-12-16T12:05:00Z', includesCreatedEdit: true })], { raiser: 'loop', unread: [1] }],
  ['E7: a block naming another dispatch', () => [noteComment(1, `${readableNote(OTHER_DISPATCH)}\n\nMore.`)], { raiser: 'loop' }],
  ['E8: a block by a reader', (id) => [noteComment(1, readableNote(id), { author: { login: 'reader' } })], { raiser: 'loop' }],
  ['E8: a block by a triager', (id) => [noteComment(1, `${readableNote(id)}\n\nMore.`, { author: { login: 'triager' } })], { raiser: 'loop' }],
  ['E9: a note Rigger reads, then one it cannot', (id) => [noteComment(1, readableNote(id, 'critical')), noteComment(2, unreadable(readableNote(id)))], { raiser: 'maker' }],
  ['E9: a note Rigger cannot read, then one it can', (id) => [noteComment(1, unreadable(readableNote(id))), noteComment(2, readableNote(id, 'critical'))], { raiser: 'maker' }],
  ['E10: two lines before the block', (id) => [noteComment(1, `The maker stopped.\nIts note follows.\n${readableNote(id)}`)], { raiser: 'loop', unread: [1] }],
  ['E11: a reason on two lines', (id) => [noteComment(1, readableNote(id).replace('\ndispatch:', '\nand a second line.\ndispatch:'))], { raiser: 'loop', unread: [1] }],
  ['E11: no category line', (id) => [noteComment(1, readableNote(id).replace('category: ambiguous\n', ''))], { raiser: 'loop', unread: [1] }],
  ['E11: item 0', (id) => [noteComment(1, readableNote(id).replace('item: 1', 'item: 0'))], { raiser: 'loop', unread: [1] }],
  ['several notes Rigger cannot read, among comments that name no dispatch of this maker', (id) => [
    noteComment(1, unreadable(readableNote(id))),
    noteComment(2, unreadable(readableNote(OTHER_DISPATCH))),
    noteComment(3, readableNote(id, 'blocked'), { author: { login: 'maintainer' } }),
    noteComment(4, readableNote(id), { author: { login: 'reader' } }),
    noteComment(5, readableNote(id).replace('item: 1', 'item: 0')),
  ], { raiser: 'loop', unread: [1, 3, 5] }],
];

/**
 * Runs `rigger once` over card 10, whose `maker`, `fresh` or `continuing`, posts what `comments`
 * answers for its dispatch id and exits 0 having delivered nothing. Answers the world, the verb's
 * answer, the comments posted, and the tip the maker left.
 */
async function exitedWith(t, maker, comments) {
  let posted;
  let left;
  const beforeMaker = ({ world: here, cwd }) => {
    if (maker === 'fresh') commitIn(cwd, 'undelivered');
    left = tipIn(cwd);
    const { dispatch } = here.events().findLast(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer');
    posted = comments(dispatch);
    const state = here.state();
    state.repository.permissions = ROLES;
    state.repository.issues.find(({ number }) => number === CARD).comments = posted;
    writeFileSync(here.statePath, JSON.stringify(state));
  };
  const world = maker === 'fresh' ? makerWorld(t, { beforeMaker }) : continuingWorld(t, { beforeMaker }).world;
  const answer = await world.start();
  return { world, answer, posted, left };
}

/** The lines naming the work in card 10's escalation, below its reason: the maker's own where `item` is given. */
function workLines(maker, { world, left }, item) {
  const pull = maker === 'fresh' ? [] : ['Pull request: #77', `Head: ${left}`];
  if (item !== undefined) return [`Acceptance item: ${item}`, ...pull, `Line of work: ${LINE}`];
  return maker === 'fresh' ? [`Line of work: ${LINE}`, `Workspace: ${shownWorkspace(world)}, its line of work at ${left}`, leftCommits('1 commit never pushed'), NOTHING_READ] : pull;
}

/** The loop's whole escalation comment where no comment names the maker's dispatch, as at card #1657's merge base. */
function loopEscalation(maker, ran) {
  const reason = maker === 'fresh'
    ? `card #${CARD}'s maker started its work from the beginning and exited 0, and ${NO_OPEN}`
    : `card #${CARD}'s continuing maker exited 0 at head ${ran.left}, the head it was given, so it answered nothing.\nreviewer (needs revision): The widget must turn blue.; unmet item 1: The widget turns blue when pressed.`;
  return `Rigger escalates card #${CARD} to the owner (ambiguous).\n\n${reason}\n\n${workLines(maker, ran).join('\n')}\n`;
}

/** The ways of saying something cannot be done that `NOT_READ` takes in either voice. */
const CANNOT = "(?:could not|couldn't|cannot|can't)";

/** A statement that Rigger could not read something, in the active voice or the passive. */
const NOT_READ = new RegExp(`\\bRigger (?:${CANNOT}|(?:was|is) unable to|failed to) read\\b|\\b${CANNOT} be read by Rigger\\b`, 'i');

/**
 * What `reason` says of each of `notes`: the sentences from the one naming its node id up to the one
 * naming the next note's, with the note's id, author and time taken out, so an author's login is
 * never read as the explanation.
 */
function explanations(reason, notes) {
  const sentences = reason.split(/(?<=[.!?])\s+/);
  const naming = (id) => sentences.findIndex((sentence) => sentence.includes(id));
  return notes.map(({ id, author, createdAt }) => {
    const start = naming(id);
    const next = notes.map((other) => naming(other.id)).filter((at) => at > start);
    return sentences.slice(start, next.length === 0 ? sentences.length : Math.min(...next)).join(' ')
      .replaceAll(id, '').replaceAll(author.login, '').replaceAll(createdAt, '');
  });
}

/** Asserts `explanation`, what Rigger says of comment `id` however it is wrapped, is that it could not read it as the maker's escalation note. */
function assertSaysUnread(explanation, id = 'the comment') {
  const said = explanation.replace(/\s+/g, ' ');
  assert.match(said, NOT_READ, `what Rigger says of ${id} is that it could not read it: ${said}`);
  assert.match(said, /\bescalation note\b/i, `what Rigger says of ${id} names an escalation note: ${said}`);
  assert.match(said, /\bmaker\b/i, `what Rigger says of ${id} gives the note to the maker: ${said}`);
}

/** Asserts `text` holds each of `notes`' references, its node id, author and time, in their order. */
function namesNotes(text, notes, where) {
  for (const { id, author, createdAt } of notes) for (const part of [id, author.login, createdAt]) assert.ok(text.includes(part), `${where} names ${part}: ${text}`);
  const places = notes.map(({ id }) => text.indexOf(id));
  assert.deepEqual(places, places.toSorted((a, b) => a - b), `${where} names the oldest first: ${text}`);
}

/** Runs each of `NOTE_CASES` for `maker` and asserts the escalation it owes. */
async function noteCases(t, maker) {
  for (const [name, comments, { raiser, unread = [] }] of NOTE_CASES) await t.test(name, async (t) => {
    const ran = await exitedWith(t, maker, comments);
    const { world, answer, posted } = ran;
    const held = await cardOf(world);
    assert.deepEqual({ column: held.column, escalated: held.labels.includes('rigger:escalated') }, { column: 'Owner', escalated: true });
    const [body, ...others] = held.comments.slice(posted.length);
    assert.deepEqual(others, [], 'Rigger posted one comment');
    const escalations = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
    const category = raiser === 'maker' ? 'critical' : 'ambiguous';
    assert.deepEqual(escalations.map((each) => [each.category, each.raiser, each.destination]), [[category, raiser, 'owner']]);
    const [escalation] = escalations;

    const named = unread.map((n) => posted[n - 1]);
    for (const { id } of posted.filter((each) => !named.includes(each))) for (const text of [body, escalation.reason, answer.text]) assert.ok(!text.includes(id), `${id} is not named: ${text}`);
    if (raiser === 'maker') {
      assert.deepEqual([escalation.item, escalation.reason], [1, REASON]);
      assert.equal(body, `Rigger escalates card #${CARD} to the owner (critical).\n\n${REASON}\n\n${workLines(maker, ran, 1).join('\n')}\n`);
      return;
    }
    const alone = loopEscalation(maker, ran);
    if (named.length === 0) {
      assert.equal(body, alone);
      return;
    }
    for (const line of alone.split('\n')) assert.ok(body.includes(line), `the comment still says ${line}: ${body}`);
    namesNotes(body, named, 'the comment');
    namesNotes(JSON.stringify(escalation), named, 'the event record');
    namesNotes(answer.text, named, 'the hand-over line');
    const read = parseEscalationComment(body);
    assert.equal(read.category, 'ambiguous');
    assert.doesNotMatch(read.reason, /^(?:Pull request|Head|Line of work|Workspace):/m);
    namesNotes(read.reason, named, 'the reason read back');
    for (const [n, said] of explanations(read.reason, named).entries()) assertSaysUnread(said, named[n].id);
  });
}

// proves R-LOOP-21, R-ESCALATE-7
test('a fresh maker that delivers nothing escalates with its own note where Rigger reads one, and otherwise with each note of its dispatch Rigger could not read named', async (t) => {
  await noteCases(t, 'fresh');
});

// proves R-LOOP-32, R-ESCALATE-7
test('a continuing maker that answers nothing escalates with its own note where Rigger reads one, and otherwise with each note of its dispatch Rigger could not read named', async (t) => {
  await noteCases(t, 'continuing');
});

/** Rigger's message of a comment it could not read, the comment's id, author and time taken out as `explanations` takes them out. */
const UNREAD_MESSAGE = "Rigger could not read comment , by  at , as the maker's escalation note.";

/** Card #1842's explanations that say Rigger could not read the comment as the maker's escalation note, by the test that asserts them. */
const ACCEPTED = [
  ["W1 and W2: Rigger's message, and with a line break in place of each space", UNREAD_MESSAGE, UNREAD_MESSAGE.replaceAll(' ', '\n')],
  ['W3: the passive', "The comment, by  at , could not be read by Rigger as the maker's escalation note."],
  ['W4: was unable to', "Rigger was unable to read the comment as the maker's escalation note."],
  ['W5: is unable to', "Rigger is unable to read it as the maker's escalation note."],
  ['W6: the maker named after the note', 'Rigger failed to read the comment as an escalation note from the maker.'],
  ["W7: couldn't", "Rigger couldn't read it as the maker's escalation note."],
];

/** Card #1842's explanations that do not say it, by the test that asserts them. */
const REJECTED = [
  ['R1: a different reader', UNREAD_MESSAGE.replace('Rigger', 'the maker')],
  ['R2: a wrong note role', UNREAD_MESSAGE.replace("the maker's", "the reviewer's")],
  ['R4 and R3: the explanation dropped, and no escalation note', 'Rigger could not read comment , by  at .', UNREAD_MESSAGE.replace('escalation note', 'comment')],
  ['R5: no failure', "Rigger read the comment as the maker's escalation note."],
];

for (const [name, ...cases] of ACCEPTED) {
  test(`the unread-note check accepts ${name}`, () => {
    for (const explanation of cases) assertSaysUnread(explanation);
  });
}

for (const [name, ...cases] of REJECTED) {
  test(`the unread-note check rejects ${name}`, () => {
    for (const explanation of cases) assert.throws(() => assertSaysUnread(explanation), assert.AssertionError, `the check rejects: ${explanation}`);
  });
}

// proves R-LOOP-21, R-LOOP-32
test('where the read of the card\'s issue comments fails after a maker exits 0, Rigger posts no escalation, and the failure names the read', async (t) => {
  for (const maker of ['fresh', 'continuing']) await t.test(maker, async (t) => {
    let exited = false;
    const beforeMaker = ({ world: here }) => {
      exited = true;
      // The issue's comment read, however its query is spaced: GraphQL gives whitespace no meaning.
      answering(here, async (args, forge) => (args.some((arg) => arg.replace(/\s+/g, '').includes(`issue(number:${CARD}){comments(`)) ? BAD_GATEWAY : forge()));
    };
    const world = maker === 'fresh' ? makerWorld(t, { beforeMaker }) : continuingWorld(t, { beforeMaker }).world;

    const answer = await world.start();

    assert.ok(exited, 'the maker ran');
    assert.notEqual(answer.code, 0, answer.text);
    assert.match(answer.text, new RegExp(`issue #?${CARD}'s comments.*${BAD_GATEWAY.stderr.trim()}`));
    assert.deepEqual((await cardOf(world)).comments, []);
    assert.equal(world.events().some(({ event }) => event === 'review.escalate'), false);
  });
});

/** `block` as a comment that goes on after it, as #1872's maker posted it: paragraphs and a list. */
const followedByState = (block) => `${block}\n\nState of the work:\n\nThe tests are written.\n\n- The source is unchanged.\n- Nothing is pushed.`;

/** Card #1953's rows Rigger reads: the comment holding `block`, a note's block, in each. */
const READ_ROWS = [
  ['T1: paragraphs and a list after the block', followedByState],
  ['T2: a table after the block', (block) => `${block}\n\n| Item | State |\n|---|---|\n| 1 | unmet |`],
  ['T3: text on the very next line', (block) => `${block}\nThe tests are written.`],
  ['T4: a line of text before the block, and text after it', (block) => `I cannot meet item 1.\n${block}\nThe tests are written.`],
  ['T5: a fenced block of another info string', (block) => `${block}\n\n\`\`\`sh\nnpm test\n\`\`\``],
  ['T6: T1 with CRLF line endings', (block) => followedByState(block).replaceAll('\n', '\r\n')],
  ['T7: the block alone', (block) => block],
  ['T8: a whole note block quoted in a longer fence', (block) => `${block}\n\n\`\`\`\`markdown\n${block}\n\`\`\`\``],
];

/** Runs each of `READ_ROWS` for `maker` and asserts the card escalated with the note's own category, item and reason. */
async function readRows(t, maker) {
  for (const [name, commentOf] of READ_ROWS) await t.test(name, async (t) => {
    let block;
    const ran = await exitedWith(t, maker, (id) => {
      block = readableNote(id, 'critical');
      return [noteComment(1, commentOf(block))];
    });
    const escalations = ran.world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
    assert.deepEqual(escalations.map(({ raiser, category, item, reason }) => ({ raiser, category, item, reason })),
      [{ raiser: 'maker', category: 'critical', item: 1, reason: REASON }]);
    const held = await cardOf(ran.world);
    const [body, ...others] = held.comments.slice(ran.posted.length);
    assert.deepEqual(others, [], 'Rigger posted one comment');
    assert.ok(body.includes(REASON), `the comment holds the note's reason: ${body}`);
    assert.doesNotMatch(body, NOT_READ);
    // A line the block holds too, as where the block is quoted below itself, is the note's and not the following text's alone.
    const inBlock = block.split('\n');
    const after = ran.posted[0].body.replaceAll('\r', '').split(`${block}\n`)[1] ?? '';
    for (const line of after.split('\n').filter((each) => each !== '' && !inBlock.includes(each))) assert.ok(!body.includes(line), `the comment holds no line of the text after the block, ${line}: ${body}`);
  });
}

// proves R-LOOP-2
test('a fresh maker that exits 0 escalates with its own note whatever text follows the block', async (t) => {
  await readRows(t, 'fresh');
});

// proves R-LOOP-2
test('a continuing maker that exits 0 at the head it was given escalates with its own note whatever text follows the block', async (t) => {
  await readRows(t, 'continuing');
});

// proves R-LOOP-2
test('a fresh maker that exits non-zero escalates with its own note where text follows the block', async (t) => {
  const world = makerWorld(t, { engineer: { exit: 3 }, beforeMaker: ({ world: here }) => {
    const { dispatch } = here.events().findLast(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer');
    const state = here.state();
    state.repository.permissions = ROLES;
    state.repository.issues.find(({ number }) => number === CARD).comments = [noteComment(1, followedByState(readableNote(dispatch, 'critical')))];
    writeFileSync(here.statePath, JSON.stringify(state));
  } });

  await world.start();

  assert.equal(makersRan(world), 1);
  const escalations = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
  assert.deepEqual(escalations.map(({ raiser, category, item, reason }) => ({ raiser, category, item, reason })),
    [{ raiser: 'maker', category: 'critical', item: 1, reason: REASON }]);
});

/**
 * Card #1953's rows Rigger does not read, each a comment under the maker's dispatch id, and whether
 * Rigger's reason names it as one it could not read, as it does at the card's merge base.
 */
const UNREAD_ROWS = [
  ['U1: a second block naming the same dispatch', (id) => noteComment(1, `${readableNote(id)}\n\n${readableNote(id, 'critical')}`), true],
  ['U1: a second block naming another dispatch', (id) => noteComment(1, `${readableNote(id)}\n\n${readableNote(OTHER_DISPATCH)}`), true],
  ['U1: a second block of a category Rigger does not have', (id) => noteComment(1, `${readableNote(id)}\nMore.\n${readableNote(id, 'blocked')}`), true],
  ['U2: T1, edited after posting', (id) => noteComment(1, followedByState(readableNote(id)), { lastEditedAt: '2026-12-16T12:05:00Z', includesCreatedEdit: true }), true],
  ['U3: T1 with an item past the acceptance\'s count', (id) => noteComment(1, followedByState(readableNote(id).replace('item: 1', 'item: 2'))), true],
  ['U4: two lines of text before the block', (id) => noteComment(1, unreadable(readableNote(id))), true],
  ['U5: T1 by an account without write access', (id) => noteComment(1, followedByState(readableNote(id)), { author: { login: 'reader' } }), false],
];

// proves R-LOOP-21, R-ESCALATE-7
test('a fresh maker whose comment Rigger does not read as its note escalates as the loop, naming a writer\'s comment', async (t) => {
  for (const [name, commentOf, named] of UNREAD_ROWS) await t.test(name, async (t) => {
    const { world, posted: [comment] } = await exitedWith(t, 'fresh', (id) => [commentOf(id)]);
    const alone = `card #${CARD}'s maker started its work from the beginning and exited 0, and ${NO_OPEN}`;
    const reason = named
      ? `${alone}.\nRigger could not read comment ${comment.id}, by ${comment.author.login} at ${comment.createdAt}, as the maker's escalation note.`
      : alone;
    const escalations = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
    assert.deepEqual(escalations.map((each) => ({ raiser: each.raiser, category: each.category, reason: each.reason })),
      [{ raiser: 'loop', category: 'ambiguous', reason }]);
  });
});

// A note quoted under a fence of its own, with that fence's close below it, is quotation, not a note.
// proves R-LOOP-21
test('a comment whose first line opens a fence that quotes a note block is not read as the maker\'s note', async (t) => {
  const { world } = await exitedWith(t, 'fresh', (id) => [noteComment(1, `\`\`\`\`markdown\n${readableNote(id, 'critical')}\n\`\`\`\``)]);
  const escalations = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
  assert.deepEqual(escalations.map(({ raiser }) => raiser), ['loop']);
});

/** Card 10's one escalation comment, as the forge holds it, and its lines that start with `opening`. */
async function linesOf(world, opening) {
  const { comments } = await cardOf(world);
  assert.equal(comments.length, 1, `the card's issue holds one escalation comment: ${comments.join('\n---\n')}`);
  return comments[0].split('\n').filter((line) => line.startsWith(opening));
}

/** A file at `path` in `cwd`, holding `text`, its directory made. */
function put(cwd, path, text = 'text\n') {
  mkdirSync(dirname(join(cwd, path)), { recursive: true });
  writeFileSync(join(cwd, path), text);
}

/** The maker's push of its line of work, so the forge holds every commit on it. */
const pushLine = (cwd) => gitIn(cwd, 'push', '-q', 'origin', LINE);

/** Where git keeps `name` for the workspace at `cwd`. */
const gitPath = (cwd, name) => gitIn(cwd, 'rev-parse', '--path-format=absolute', '--git-path', name).trim();

/** Each row of `R-LOOP-52`'s table but the last: what the maker leaves, and what the escalation says of it. */
const LEFT_ROWS = [
  ['tracked files changed, added and deleted, and an untracked file no .gitignore matches, each counted once', (cwd) => {
    put(cwd, 'build/.keep', 'changed\n');
    put(cwd, 'added.txt');
    gitIn(cwd, 'add', 'added.txt');
    put(cwd, 'added.txt', 'changed again\n');
    rmSync(join(cwd, '.claude/agents/reviewer.md'));
    put(cwd, 'untracked.txt');
  }, '4 files uncommitted; no commit unpushed'],
  ['only ignored files, the escalation note and the agent CLI\'s temporary files', (cwd) => {
    put(cwd, '.rigger/ignored');
    put(cwd, '.rigger-escalation.md');
    put(cwd, '.claude-tmp/tasks/output');
  }, 'no file uncommitted; no commit unpushed'],
  ['a renamed file', (cwd) => gitIn(cwd, 'mv', 'build/.keep', 'build/kept'), '2 files uncommitted; no commit unpushed'],
  ['another git checkout inside the workspace', (cwd) => {
    repositoryAt(join(cwd, 'inner'));
    put(cwd, 'inner/one.txt');
    put(cwd, 'inner/two.txt');
  }, '1 file uncommitted; no commit unpushed'],
  ['commits on the card\'s branch never pushed, with another branch checked out', (cwd) => {
    commitIn(cwd, 'one');
    commitIn(cwd, 'two');
    gitIn(cwd, 'switch', '-qc', 'elsewhere', 'HEAD~2');
  }, 'no file uncommitted; 2 commits never pushed'],
  ['no commit on the card\'s branch', () => {}, 'no file uncommitted; no commit unpushed'],
  ['every commit pushed', (cwd) => { commitIn(cwd, 'pushed'); pushLine(cwd); }, 'no file uncommitted; no commit unpushed'],
  ['a submodule', (cwd) => {
    gitIn(cwd, 'update-index', '--add', '--cacheinfo', `160000,${gitIn(cwd, 'rev-parse', 'HEAD').trim()},sub`);
    put(cwd, 'untracked.txt');
    commitIn(cwd, 'with a submodule staged');
  }, 'uncommitted files not counted, as the workspace holds a submodule; no commit unpushed'],
  ['git not answering for the uncommitted files', (cwd) => {
    commitIn(cwd, 'unindexed');
    writeFileSync(gitPath(cwd, 'index'), 'not an index\n');
  }, 'uncommitted files not counted, as git did not answer; 1 commit never pushed'],
  ['git not answering for the commits', (cwd) => {
    commitIn(cwd, 'lost');
    const lost = tipIn(cwd);
    commitIn(cwd, 'kept');
    rmSync(join(gitPath(cwd, 'objects'), lost.slice(0, 2), lost.slice(2)));
  }, 'no file uncommitted; unpushed commits not counted, as git did not answer'],
];

// proves R-LOOP-52
test('the escalation for a maker that delivered nothing says how many files its workspace holds uncommitted and how many commits were never pushed', async (t) => {
  for (const [name, leave, said] of LEFT_ROWS) await t.test(name, async (t) => {
    // A commit of this maker's own stages its submodule, so that row's count of commits is pushed away.
    const world = makerWorld(t, { beforeMaker: ({ cwd }) => { leave(cwd); if (name === 'a submodule') pushLine(cwd); } });

    await world.start();

    assert.deepEqual(await linesOf(world, 'Left in the workspace: '), [`Left in the workspace: ${said}`]);
  });
});

/** One `result` line of Claude Code's `stream-json` output listing `denials`, as card #2238 records it. */
const resultLine = (denials) => `${JSON.stringify({ type: 'result', subtype: 'success', permission_denials: denials })}\n`;

/** A refused call of `tool_name` under `tool_use_id`, none where that is undefined. */
const refusedCall = (tool_name, tool_use_id, tool_input = {}) => ({ tool_name, ...(tool_use_id === undefined ? {} : { tool_use_id }), tool_input });

/** One refused shell call for each of `commands`, each under its own id. */
const shellCalls = (...commands) => commands.map((command, n) => refusedCall('Bash', `toolu_${n}`, { command }));

/** The `permission_denials` list card #2238 quotes from Claude Code 2.1.358, its ids and path shortened there. */
const QUOTED = [
  { tool_name: 'Bash', tool_use_id: 'toolu_A', tool_input: { command: 'FOO=bar node --version', description: 'Print Node.js version with FOO env var set' } },
  { tool_name: 'Write', tool_use_id: 'toolu_B', tool_input: { file_path: '/work/a.txt', content: 'hi' } },
];

const WITHHELD = 'commands whose first word Rigger does not repeat';
const UNREAD = 'Rigger could not read what claude refused';

/** Each row of `R-LOOP-53`'s table that Claude Code reaches: its output, and what the escalation says of it. */
const REFUSED_ROWS = [
  ['a refused call of a tool that is not the shell, its name plain', resultLine([refusedCall('Edit', 'a'), refusedCall('Edit', 'b'), refusedCall('WebFetch', 'c')]), 'by claude: `Edit`, 2 times; `WebFetch`, once'],
  ['a refused call of any other tool', resultLine([refusedCall('mcp__server__read', 'a'), refusedCall('A'.repeat(33), 'b')]), 'by claude: calls of tools Rigger does not name, 2 times'],
  ['a refused shell command whose first word is plain', resultLine(shellCalls('node one', 'node two', 'npm test', 'node three', `${'a'.repeat(20)} x`)), `by claude: commands starting \`node\`, 3 times; commands starting \`npm\`, once; commands starting \`${'a'.repeat(20)}\`, once`],
  ['a first word that is not plain', resultLine(shellCalls('/usr/bin/node x', 'FOO=bar node', '"node" x', 'Node x', `${'a'.repeat(21)} x`, ' node', undefined)), `by claude: ${WITHHELD}, 7 times`],
  ['several commands joined, and a first word ended by a tab or a line break', resultLine(shellCalls('cd x && npm test', 'node\ttest', 'git\nlog')), 'by claude: commands starting `cd`, once; commands starting `node`, once; commands starting `git`, once'],
  ['one refusal reported twice under one id', resultLine(shellCalls('node x')) + resultLine(shellCalls('node x')), 'by claude: commands starting `node`, once'],
  ['a refusal reported with no id', resultLine([refusedCall('Edit'), refusedCall('Edit')]), 'by claude: `Edit`, 2 times'],
  ['no refusal', resultLine([]), 'claude reported refusing nothing'],
  ['no report', `${JSON.stringify({ type: 'system', subtype: 'init' })}\n`, UNREAD],
  ['a broken report', resultLine(shellCalls('node x')) + resultLine(shellCalls('npm x')).slice(0, -20), UNREAD],
  ['a report that is no list', resultLine({ tool_name: 'Edit' }), UNREAD],
  ['a listed refusal with no tool name', resultLine([{ tool_use_id: 'a' }]), UNREAD],
  ['the list card #2238 quotes', resultLine(QUOTED), `by claude: \`Write\`, once; ${WITHHELD}, once`],
];

// proves R-LOOP-53
test('the escalation for a maker that delivered nothing says what Claude Code reports refusing it, and how many times', async (t) => {
  for (const [name, print, said] of REFUSED_ROWS) await t.test(name, async (t) => {
    const world = makerWorld(t, { engineer: { print } });

    await world.start();

    assert.deepEqual(await linesOf(world, 'Refused: '), [`Refused: ${said}`]);
  });
});

/** What L3 hands L2's settle of a maker on the card workflow, which #2056 has production code answer. */
const handed = (value, left) => () => ({ outcome: { status: 'fulfilled', value: { exit: 0, ...value } }, dispatch: 'd-00000000-1111-2222-3333-444444444444', tip: 'a'.repeat(40), workspace: '/work/rigger-12', left });

/** The card workflow's settle and escalation of a maker that delivered nothing, and the comments it posted. */
async function workflowEscalation(value, left) {
  const here = activitiesWorld({ maker: handed(value, left) });
  const env = new MockActivityEnvironment({ startToCloseTimeoutMs: 900_000, currentAttemptScheduledTimestampMs: NOW });
  for (const name of ['decide', 'changeColumn', 'settleMaker', 'escalate']) await env.run(here.acts[name], { card: WORKFLOW_CARD });
  return here.held().repository.issues[0].comments.map(({ body }) => body);
}

// proves R-LOOP-52, R-LOOP-53
test('the card workflow\'s escalation holds the two lines, and its reason read back holds neither', async () => {
  const refused = { commands: [['node', 3]], tools: [['Edit', 1]], otherCommands: 0, otherTools: 0 };
  const [body, ...others] = await workflowEscalation({ provider: 'claude', refused }, { files: 3, commits: 1 });

  assert.deepEqual(others, []);
  for (const line of ['Left in the workspace: 3 files uncommitted; 1 commit never pushed', 'Refused: by claude: commands starting `node`, 3 times; `Edit`, once']) assert.ok(body.includes(`\n${line}\n`), body);
  assert.deepEqual(parseEscalationComment(body), { category: 'ambiguous', reason: 'card #12\'s maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-12' });
});

// proves R-LOOP-53
test('where Rigger does not read a provider\'s refusals, the escalation says so, naming the provider', async () => {
  // L1 reads a provider's refusals through its adapter's own reader, and the Codex adapter has none.
  assert.equal(ADAPTERS.codex.refusals, undefined);

  const [body] = await workflowEscalation({ provider: 'codex' }, { files: 0, commits: 0 });

  assert.ok(body.includes('\nRefused: Rigger does not read what codex refused\n'), body);
});

// proves R-LOOP-52, R-LOOP-53
test('the verb\'s escalation comment read back gives its reason with neither line in it', async (t) => {
  const world = makerWorld(t);

  await world.start();

  const { comments: [body] } = await cardOf(world);
  assert.deepEqual(parseEscalationComment(body), { category: 'ambiguous', reason: `card #${CARD}'s maker started its work from the beginning and exited 0, and ${NO_OPEN}` });
  assert.equal((await linesOf(world, 'Left in the workspace: ')).length, 1);
  assert.equal((await linesOf(world, 'Refused: ')).length, 1);
});

// proves R-LOOP-52, R-LOOP-53
test('an escalation whose comment the forge refused holds the two lines when the next start posts it', async (t) => {
  const world = makerWorld(t, { engineer: { print: resultLine(shellCalls('node x')) }, beforeMaker: ({ cwd }) => put(cwd, 'untracked.txt') });
  let refusals = 0;
  // BAD_GATEWAY's answer, once, to the post of the escalation's comment.
  answering(world, async (args, forge) => (args.includes(`repos/acme/widgets/issues/${CARD}/comments`) && args.includes('POST') && refusals++ === 0 ? BAD_GATEWAY : forge()));

  await world.start();
  assert.deepEqual((await cardOf(world)).comments, [], 'the premise: the comment was refused');
  await world.start();

  assert.equal(makersRan(world), 1);
  assert.deepEqual(await linesOf(world, 'Left in the workspace: '), ['Left in the workspace: 1 file uncommitted; no commit unpushed']);
  assert.deepEqual(await linesOf(world, 'Refused: '), ['Refused: by claude: commands starting `node`, once']);
});

/** A Claude output holding `MARK` in each place private text can stand in it: none of them may reach an escalation. */
const MARKED = `${JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'a', is_error: true, content: 'Permission to run `node MARKreason` was denied: MARKreason' }] } })}\n${resultLine([
  refusedCall('Bash', 'a', { command: 'node MARKargument', description: 'MARKdescription' }),
  refusedCall('Bash', 'b', { command: '/MARKpath/node x' }),
  refusedCall('Bash', 'c', { command: 'MARKvariable=1 node x' }),
  refusedCall('mcp__MARKserver__MARKtool', 'd', { query: 'MARKquery' }),
  refusedCall('Write', 'e', { file_path: '/work/MARKfile', content: 'MARKcontents' }),
])}`;

// proves R-LOOP-52, R-LOOP-53
test('a role the escalation goes to is handed the two lines, as are the comments, with none of a refused call\'s private text', async (t) => {
  const settings = minimalConfig();
  settings.roles.pm = { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' };
  settings.escalate = { 'recorded-decision': 'owner', critical: 'owner', ambiguous: 'pm' };
  let world;
  let instruction;
  world = optionalWorld(t, 'minimal', {
    settings, items: [card(CARD, 'Ready')], plan: { [CARD]: { engineer: { print: MARKED } } },
    prepare: (path, files) => prepareConsumer(path, { ...files, '.claude/agents/pm.md': '# PM\n' }),
    // The role leaves an escalation note under its own dispatch, as it is instructed it may.
    beforeAgent: async (request) => {
      if (!request.input.includes('to handle an escalation')) return;
      instruction = request.input;
      const { dispatch } = world.events().findLast(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'pm');
      const state = world.state();
      state.repository.permissions = ROLES;
      const issue = state.repository.issues.find(({ number }) => number === CARD);
      issue.comments = [...issue.comments, noteComment(1, readableNote(dispatch))];
      writeFileSync(world.statePath, JSON.stringify(state));
    },
  });

  await world.start();

  const { comments } = await cardOf(world);
  assert.equal(comments.length, 3, comments.join('\n---\n'));
  const [routing, , owner] = comments;
  const lines = ['Left in the workspace: no file uncommitted; no commit unpushed',
    `Refused: by claude: commands starting \`node\`, once; \`Write\`, once; ${WITHHELD}, 2 times; calls of tools Rigger does not name, once`];
  for (const [where, text] of [['the routing comment', routing], ['the role\'s instruction', instruction], ['the owner\'s comment', owner]]) {
    for (const line of lines) assert.ok(text.includes(`\n${line}\n`), `${where} holds each of the two lines: ${text}`);
    assert.ok(!text.includes('MARK'), `${where} holds no private text: ${text}`);
  }
  const escalations = world.events().filter(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
  assert.equal(escalations.length, 2, 'one to the role, and one to the owner after it');
  for (const escalation of escalations) {
    assert.equal(escalation.left, 'no file uncommitted; no commit unpushed');
    assert.ok(escalation.refused.startsWith('by claude: '), escalation.refused);
    assert.ok(!JSON.stringify(escalation).includes('MARK'), JSON.stringify(escalation));
  }
});
