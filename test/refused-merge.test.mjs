// ABOUTME: Proves what Rigger does with each merge the forge refuses, row by row of `R-SCHED-173`'s
// table: through `once` over the fake forge, through the loop where its record is refused, and
// through L3's merge and settle activities.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { MockActivityEnvironment } from '@temporalio/testing';

import { FAILURE_TYPES, LIMITS } from '../src/scheduling/activities.mjs';
import { NOW } from './activities-world.mjs';
import { ESCALATED, answeredWorld, answering, cardOf, commentOnPull, issueOf, mainHead, pushLine } from './answered-escalation-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { COLUMNS, KINDS, PASSING, cardIn, columnsOf, controlledWorld } from './loop-world.mjs';
import { mergeCall, mergeWorld, TARGET } from './merge-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { repositoryWriteSide } from '../src/substrate/forge/repository-write.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { ADMITTED } from './verb-consumer.mjs';

const PULL = 101;

/**
 * GitHub's refusal of a merge under `status` in the words `message`, as `gh api` answers one: the
 * body on stdout, and the message and status on stderr. `test/gh-contract-cases.mjs` holds that form.
 * The words of each refusal below are examples: card #2071 records that none was captured from the
 * live forge, but for the ones on a named check, which `test/forge-contract.test.mjs` holds.
 */
const refusal = (status, message) => ({ status: 1, stdout: JSON.stringify({ message, status: String(status) }), stderr: `gh: ${message} (HTTP ${status})\n` });

/** The forge's words refusing a merge for the check `context`, which it says `state` of. */
const checkWords = (context, state) => `Repository rule violations found\n\nRequired status check "${context}" ${state}.`;

/** The minimal config, its `change` kind judged by the reviewer alone. */
function reviewerAlone() {
  const settings = minimalConfig();
  settings.kinds.change = { ...settings.kinds.change, judges: ['reviewer'] };
  return settings;
}

const MERGE = /^repos\/[^/]+\/[^/]+\/pulls\/\d+\/merge$/;

/**
 * A `once` world over a sound card whose pull request #101 L2 answers `merge` for: in Review, under
 * a kind the reviewer alone judges, or, where `owner`, in the owner's column under one the owner
 * judges too. Each merge call is answered as `reply(forge, world, call)` says, `forge` answering as
 * the fake does and `call` counting from 1, and every other request as `other(args, forge, world)`
 * says. `reply` and `other` may be set again between runs; `merges()` counts the merge calls.
 */
function soundCard(t, { owner = false, reply, other = (args, forge) => forge() }) {
  const world = answeredWorld(t, { column: owner ? 'Owner' : 'Review', settings: owner ? minimalConfig() : reviewerAlone(), issue: issueOf(10, []) });
  const head = pushLine(world);
  const sound = (role) => markerComment({ card: 10, pull: PULL, head, body: ADMITTED, role });
  world.seed({ mergeable: { [PULL]: 'MERGEABLE' }, rules: { main: [] },
    pullRequests: [{ number: PULL, head: world.line, sha: head, mergeBase: mainHead(world), comments: [sound('reviewer'), ...(owner ? [sound('owner')] : [])] }] });
  let calls = 0;
  const built = Object.assign(world, { head, reply, other, merges: () => calls });
  answering(world, async (args, forge) => {
    if (!MERGE.test(args[1] ?? '')) return built.other(args, forge, built);
    calls += 1;
    return built.reply(forge, built, calls);
  });
  return built;
}

/** The comments on the card's issue in which Rigger escalates it. */
const escalations = async (world) => (await cardOf(world)).comments.filter((body) => body.startsWith('Rigger escalates'));

/** The owner's answer: the escalation label removed from the card's issue, through the fake forge. */
async function ownerRemovesLabel(world) {
  const said = await world.store.answer(['api', `repos/${world.settings.repo}/issues/10/labels/${encodeURIComponent(ESCALATED)}`, '-X', 'DELETE'], { now: () => '2026-12-02T00:00:00Z', cwd: world.consumer });
  assert.equal(said.status, 0, said.stderr);
}

/** Whether pull request #101 is merged on the fake forge. */
const merged = (world) => world.state().repository.pullRequests.find(({ number }) => number === PULL).merged === true;

/** What the newest `merge.end` names. */
const mergeEnd = (world) => world.events().findLast(({ event }) => event === 'merge.end');

/** Changes what the fake forge holds of pull request #101, as a person or a maker does. */
function alterPull(world, facts) {
  const state = world.state();
  Object.assign(state.repository.pullRequests.find(({ number }) => number === PULL), facts);
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Changes the fake forge's facts beside its pull requests, such as `mergeable` and `rules`. */
function alterForge(world, facts) {
  const state = world.state();
  Object.assign(state.repository, facts);
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Refusals in the table's first row whose cause L0 has a name for. */
const NAMED = [
  ['a branch out of date', 405, 'Head branch is out of date'],
  ['merge commits not allowed', 405, 'Merge commits are not allowed on this repository.'],
  ['a check set by another app', 405, checkWords('ci', 'was not set by the expected GitHub app')],
  ['the gate\'s check set by another app', 405, checkWords('rigger/gate', 'was not set by the expected GitHub app')],
  ['another check failing', 405, checkWords('ci', 'is failing')],
  ['another check with no record', 405, checkWords('ci', 'is expected')],
  ['another check failing, before a sentence that quotes a name', 405, 'Required status check "ci" is failing. Deployment to "production" is pending.'],
  ['another check failing, after a conflict the pull request does not show', 405, 'Pull Request has merge conflicts. Required status check "ci" is failing.'],
  ['another check failing, after a rate limit', 403, 'API rate limit exceeded. Required status check "ci" is failing.'],
  ['another check failing, after a rate limit and before an accented name\'s possessive', 403, 'API rate limit exceeded. Required status check "ci" is failing. Ren\u00e9\'s approval is required.'],
  ['another check pending, then the gate\'s set by another app after a no-break space', 405, 'Required status check "ci" is pending.\u00a0Required status check "rigger/gate" was not set by the expected GitHub app.'],
  // A state is only GitHub's own words, however an accent in it is encoded.
  ...['NFC', 'NFD'].map((form) => [`another check failing, then the gate's in words with an accent, in ${form}`, 405, 'Required status check "ci" is failing. Required status check "rigger/gate" is \u00e9pected.'.normalize(form)]),
  ['a failing check named for a rate limit', 405, checkWords('rate limit', 'is failing')],
  ['a failing check named for a moved head', 405, checkWords('Head branch was modified', 'is failing')],
  ['a failing check named for a sentence on a moved head', 405, checkWords('lint. Head branch was modified', 'is failing')],
  ['a failing check named for a changed base', 405, checkWords('Base branch was modified', 'is failing')],
  ['a failing check named for a conflict', 405, checkWords('Pull Request has merge conflicts', 'is failing')],
  ['a failing check named for unknown mergeability', 405, checkWords('mergeability is unknown', 'is failing')],
  ['a failing check named as pending', 405, checkWords('ci is pending.', 'is failing')],
  ['a failing check whose name quotes a pending one', 405, checkWords('a "b" is pending.', 'is failing')],
  // The same words on a line of their own inside the name, or after a quote that seems to end it.
  ...['Head branch was modified.', 'Base branch was modified.', 'Pull Request has merge conflicts', 'mergeability is unknown']
    .map((line) => [`a failing check whose name holds "${line}" as a line`, 422, checkWords(`x\n${line}\ny`, 'is failing')]),
  ['a failing check whose name seems to end as a pending one', 422, checkWords('ci" is pending. x', 'is failing')],
  ['a failing check whose name seems to end as the gate\'s', 422, checkWords('rigger/gate" is pending. x', 'is failing')],
];

/** Refusals in the table's first row in words L0 has no name for. */
const UNNAMED = [
  ['a draft', 405, 'Pull Request is still a draft'],
  ['a required review', 405, 'At least 1 approving review is required by reviewers with write access.'],
  ['a token that may not merge', 403, 'Resource not accessible by personal access token'],
  ['unknown words under 403', 403, 'The moon is in the wrong quarter'],
  ['unknown words under 405', 405, 'The moon is in the wrong quarter'],
  ['unknown words under 422, on several lines', 422, 'The moon is wrong:\n\n- too low\n- too bright'],
  // Each name L2 gives a cause that needs no person, as the forge's whole message.
  ...['head moved', 'base modified', 'conflict', 'pending', 'unknown'].map((cause) => [`the bare words "${cause}"`, 422, cause]),
  // The words of each such cause, and of a rate limit, as part of other words.
  ['"Head branch was modified" in other words', 422, 'Head branch was modifiedly named'],
  ['"Base branch was modified" in other words', 422, 'Base branch was modifiedly named'],
  ['"Pull Request has merge conflicts" in other words', 422, 'Pull Request has merge conflictsolver output to approve'],
  ['"mergeability is unknown" in other words', 422, 'Unmergeable: unknown reviewers must approve'],
  ['"is pending" in other words', 422, 'Required status check "ci" is pending.approval'],
  ['"rate limit" in other words', 422, 'Separate limits apply to this branch'],
  ['"rate limit" before an accented letter', 422, 'La rate limit\u00e9e must be approved.'],
  // The same words inside a name the forge quotes, in a refusal L0 has no name for.
  ...['Head branch was modified', 'Base branch was modified', 'Pull Request has merge conflicts', 'mergeability is unknown', 'rate limit']
    .map((name) => [`a required workflow named "${name}"`, 422, `Required workflow "${name}" has not passed.`]),
  ['a required workflow named in single quotes', 422, "Required workflow 'rate limit' has not passed."],
  ['a longer sentence that quotes a name', 422, 'Head branch was modified "by hand" and needs an approval.'],
  ['a required workflow named with no quotes', 422, 'Required workflow has not passed: Head branch was modified'],
  ['a required workflow whose name holds an unknown mergeability as a line', 422, 'Required workflow "x\nmergeability is unknown\ny" has not passed.'],
  ['a workflow whose name in curly quotes holds a rate limit', 422, 'Required workflow \u201crate limit\u201d has not passed.'],
  ['a workflow whose name in curly quotes holds a pending check', 422, 'Required workflow \u201cx. Required status check "ci" is pending. y\u201d has not passed.'],
  ['a pending check\'s sentence after a colon', 422, 'Merging is blocked: Required status check "ci" is pending.'],
  ['a pending check whose name is on two lines', 422, checkWords('x\ny', 'is pending')],
  ['a check whose name holds the gate\'s pending one as a line', 422, checkWords('x\nRequired status check "rigger/gate" is pending.\ny', 'is failing')],
  // A check's sentence that names no check, after a cause that would need no person: beside a quote left open, in a state L0 does not know, or after a colon.
  ...['Head branch was modified.', 'Base branch was modified.', 'Pull Request has merge conflicts.', 'Pull request mergeability is unknown.'].flatMap((lead) => [
    'Required status check "ci" is failing. A 5" gap is failing.', 'Required status check "ci" is stale.', 'Merging is blocked: Required status check "ci" is failing.']
    .map((rest) => [`"${lead}" before ${rest}`, 405, `${lead} ${rest}`])),
  ['a check whose name quotes the gate\'s pending one', 405, checkWords(checkWords('rigger/gate', 'is pending').split('\n').at(-1), 'is failing')],
];

/**
 * A failing check, and a required workflow, whose quoted name holds each sentence L0 names a cause or
 * a rate limit by, set apart from the rest of the name by each break: none names that cause.
 */
const QUOTED = ['Head branch was modified.', 'Base branch was modified.', 'Pull Request has merge conflicts.', 'Pull request mergeability is unknown.', 'API rate limit exceeded.',
  'Required status check "ci" is pending.', 'Required status check "rigger/gate" is failing.', 'ci" is pending.', 'rigger/gate" is pending.', 'rigger/gate" is expected.']
  .flatMap((sentence) => [' ', '\n', '\n\n', '\r', '\r\n', '\u2028'].flatMap((gap) => [
    [checkWords(`x${gap}${sentence}${gap}y`, 'is failing')], [checkWords(`${sentence}${gap}y`, 'is failing')], [checkWords(`x${gap}${sentence}`, 'is failing')],
    ...['""', '\u201c\u201d', '\u2018\u2019', "''", '``'].map(([open, close]) => [`Required workflow ${open}x${gap}${sentence}${gap}y${close} has not passed.`]),
  ])).map(([message]) => [`the quoted name in ${JSON.stringify(message)}`, 422, message]);

/** Runs each of `rows` twice and asserts the table's first row: one escalation quoting the forge, after one merge call, and no other while the label stays. */
async function assertEscalated(t, rows) {
  for (const [row, status, message] of rows) {
    // The forge would make a second merge, so a call that should not be made shows at once.
    const world = soundCard(t, { reply: (forge, here, call) => (call === 1 ? refusal(status, message) : forge()) });
    await world.start();

    const card = await cardOf(world);
    assert.equal(card.column, 'Owner', `${row}: ${world.answer().text}`);
    assert.ok(card.labels.includes(ESCALATED), row);
    const [comment, ...more] = await escalations(world);
    assert.deepEqual(more, [], row);
    for (const fact of ['ambiguous', message, `#${PULL}`, world.head]) assert.ok(comment.includes(fact), `${row}: ${fact}: ${comment}`);
    const escalated = world.events().filter(({ event }) => event === 'review.escalate');
    assert.deepEqual(escalated.map(({ category, raiser, pull, head, class: named }) => ({ category, raiser, pull, head, named })), [{ category: 'ambiguous', raiser: 'loop', pull: PULL, head: world.head, named: undefined }], row);
    assert.equal(mergeEnd(world).outcome, 'refused', row);
    assert.equal(world.merges(), 1, `${row}: one merge call before the escalation`);

    await world.start();
    assert.equal(world.merges(), 1, `${row}: no merge call while the label stays`);
    assert.equal((await escalations(world)).length, 1, row);
  }
}

// proves R-SCHED-173
test('a merge refused for a cause L0 names that only a person may clear escalates the card once, quoting the forge, and asks for no other merge while the label stays', async (t) => {
  await assertEscalated(t, NAMED);
});

// proves R-SCHED-173
test('a merge refused in words Rigger does not know, a draft, a review or a token among them, escalates the card once, quoting the forge, and asks for no other merge while the label stays', async (t) => {
  await assertEscalated(t, UNNAMED);
});

/** Asserts `world`'s card was not escalated: it is in `column`, unlabelled, with no escalation posted or recorded. */
async function assertUnescalated(world, row, column = 'Review') {
  const card = await cardOf(world);
  assert.equal(card.column, column, `${row}: ${world.answer().text}`);
  assert.ok(!card.labels.includes(ESCALATED), row);
  assert.deepEqual(await escalations(world), [], row);
  assert.deepEqual(world.events().filter(({ event }) => event === 'review.escalate'), [], row);
}

/** Words that name no cause Rigger knows, so only the second read keeps the card from escalating. */
const UNKNOWN = refusal(405, 'Pull Request is not mergeable');

// proves R-SCHED-173, R-CONFLICT-1
test('a refused merge escalates nothing where the read after it answers other than that merge: a conflict returns the card to Coding, and any other leaves it in Review', async (t) => {
  for (const [row, change, column] of [
    ['a conflict', (world) => alterForge(world, { mergeable: { [PULL]: 'CONFLICTING' } }), 'Coding'],
    ['mergeability not yet known', (world) => alterForge(world, { mergeable: { [PULL]: 'UNKNOWN' } })],
    ['a required check with no state', (world) => alterForge(world, { rules: { main: [{ context: 'ci', integration_id: null }] } })],
    ['the owner\'s critical verdict', (world) => commentOnPull(world, PULL, [markerComment({ card: 10, pull: PULL, head: world.head, body: ADMITTED, role: 'owner', verdict: 'critical', items: ['unmet'], toSound: 'Restore the log line.' })])],
    ['another head its judge ruled sound', (world) => {
      const head = pushLine(world, 'Later work on the line.', world.head);
      alterPull(world, { sha: head });
      commentOnPull(world, PULL, [markerComment({ card: 10, pull: PULL, head, body: ADMITTED })]);
    }],
    ['a person closing the pull request', (world) => alterPull(world, { closed: true })],
    ['a person merging it', (world) => alterPull(world, { merged: true })],
  ]) {
    const world = soundCard(t, { reply: (forge, here) => { change(here); return UNKNOWN; } });
    await world.start();
    assert.equal(world.merges(), 1, row);
    assert.equal(mergeEnd(world).outcome, 'refused', row);
    await assertUnescalated(world, row, column);
  }
});

const TOKEN = refusal(403, 'Resource not accessible by integration');

// proves R-SCHED-173
test('a refused merge escalates nothing where the read after it fails, or Rigger refuses the card on it, and what is reported names the card and why', async (t) => {
  // `why` is a fact only the failed read's report holds: the merge's own words are in the run's output anyway.
  // A failure's line opens with the verb; `once` lists each card L2 refused below the failures too.
  for (const [row, owner, read, said, why] of [
    ['the base branch\'s effective rules answered as the merge was', false, /\/rules\/branches\//, TOKEN, /effective rules/],
    ['the board', false, /repositoryOwner\(/, refusal(401, 'Bad credentials'), /Bad credentials/],
    ['an Owner card\'s timeline', true, /timelineItems/, refusal(401, 'Bad credentials'), /Bad credentials/],
  ]) {
    let failed = 0;
    const world = soundCard(t, { owner, reply: () => TOKEN, other: (args, forge, here) => {
      if (here.merges() === 0 || failed > 0 || !args.some((arg) => read.test(arg))) return forge();
      failed += 1;
      return said;
    } });
    await world.start();
    assert.equal(failed, 1, `${row}: the read after the merge failed`);
    assert.equal(world.merges(), 1, row);
    await assertUnescalated(world, row, owner ? 'Owner' : 'Review');
    const { code, text } = world.answer();
    assert.notEqual(code, 0, row);
    assert.ok(text.split('\n').some((line) => line.startsWith('rigger once:') && line.includes('#10') && why.test(line)), `${row}: ${text}`);
  }
});

// proves R-SCHED-173
test('once the owner removes the label, the next invocation asks for the merge again: it escalates again where the forge still refuses, and merges where it does not, for a kind the owner judges and one it does not', async (t) => {
  for (const owner of [false, true]) {
    const row = owner ? 'a kind that names the owner' : 'a kind that does not';
    const world = soundCard(t, { owner, reply: () => refusal(405, 'Pull Request is still a draft') });
    for (const round of [1, 2]) {
      await world.start();
      assert.equal(world.merges(), round, `${row}: ${world.answer().text}`);
      assert.equal((await escalations(world)).length, round, `${row}: one escalation for each refused merge`);
      const card = await cardOf(world);
      assert.deepEqual([card.column, card.labels.includes(ESCALATED)], ['Owner', true], row);
      await ownerRemovesLabel(world);
    }
    world.reply = (forge) => forge();
    await world.start();
    assert.equal(merged(world), true, `${row}: ${world.answer().text}`);
    assert.equal((await cardOf(world)).column, 'Done', row);
    assert.equal(world.merges(), 3, row);
    assert.equal((await escalations(world)).length, 2, row);
  }
});

// The break: a refused merge removes the card's directories as a merge does, so what an escalation kept is lost.
// proves R-WORK-78, R-SCHED-173
test('a scratch directory kept for the escalation label stays while the forge refuses the card\'s merge, and goes with the merge', async (t) => {
  const world = soundCard(t, { reply: () => refusal(405, 'Pull Request is still a draft') });
  // The config names no root, so it is beside the checkout, under the repository's name.
  const base = join(world.consumer, '..', `${world.settings.repo.split('/')[1]}-worktrees`, 'scratch', 'rigger-10');
  const kept = join(base, '0a1b2c3d', 'work.txt');
  mkdirSync(join(base, '0a1b2c3d'), { recursive: true });
  writeFileSync(kept, 'kept\n');
  for (const round of [1, 2]) {
    await world.start();
    assert.equal((await escalations(world)).length, round, world.answer().text);
    assert.equal(existsSync(kept) && readFileSync(kept, 'utf8'), 'kept\n', `refusal ${round}`);
    await ownerRemovesLabel(world);
  }
  world.reply = (forge) => forge();
  await world.start();
  assert.equal(merged(world), true, world.answer().text);
  assert.equal(existsSync(base), false, 'the merge removes the card\'s directories');
});

/** Whether `args` ask to label the card's issue, read its board item with its labels, or read its issue's timeline. */
const labelsIssue = (args) => /^repos\/[^/]+\/[^/]+\/issues\/10\/labels$/.test(args[1] ?? '');
const readsBoard = (args) => args.some((arg) => arg.includes('fieldValues('));
const readsTimeline = (args) => args.some((arg) => arg.includes('timelineItems'));

// proves R-SCHED-173, R-ESCALATE-9, R-ESCALATE-10
test('a refused merge\'s escalation whose label the forge refuses, or the board does not show yet, is not merged over and asks the owner nothing else, and a failed read of the timeline changes nothing', async (t) => {
  for (const owner of [false, true]) for (const [row, { refused = false, unread = false }] of [
    ['the label refused', { refused: true }],
    ['the label refused, then the timeline unread', { refused: true, unread: true }],
    ['the board behind', {}],
    ['the board behind, then the timeline unread', { unread: true }],
  ]) {
    const what = `${row}, ${owner ? 'a kind the owner judges' : 'a kind the owner does not judge'}`;
    let run = 1;
    const seen = { refused: 0, behind: 0, unread: 0 };
    // The forge would make a second merge, so a call that should not be made shows at once.
    const world = soundCard(t, { owner, reply: (forge, here, call) => (call === 1 ? refusal(405, 'Pull Request is still a draft') : forge()), other: async (args, forge) => {
      if (refused && run === 1 && labelsIssue(args)) { seen.refused += 1; return refusal(500, 'Server Error'); }
      if (unread && run === 2 && readsTimeline(args)) { seen.unread += 1; return refusal(401, 'Bad credentials'); }
      const answer = await forge();
      const shown = JSON.stringify({ name: ESCALATED });
      if (refused || run > 3 || !readsBoard(args) || !answer.stdout.includes(shown)) return answer;
      seen.behind += 1;
      return { ...answer, stdout: answer.stdout.replaceAll(`,${shown}`, '') };
    } });
    await world.start();
    assert.equal(seen.refused, refused ? 1 : 0, what);
    // Each comment's category and reason, which a copy of it must repeat, without the lines naming its pull request.
    const asked = async () => (await escalations(world)).map((body) => body.split('\n\nPull request: ')[0]);
    const [question, ...more] = await asked();
    assert.ok(question.includes('(ambiguous)') && question.includes('Pull Request is still a draft'), what);
    assert.deepEqual(more, [], what);
    assert.deepEqual([(await cardOf(world)).column, (await cardOf(world)).labels.includes(ESCALATED)], ['Owner', !refused], what);

    for (run = 2; run <= 3; run += 1) {
      await world.start();
      const doubted = unread && run === 2;
      const text = `${what}, run ${run}: ${world.answer().text}`;
      assert.equal(world.merges(), 1, text);
      const card = await cardOf(world);
      assert.deepEqual([card.column, card.labels.includes(ESCALATED)], ['Owner', !(refused && doubted)], text);
      // A label that did not land has the escalation written again, and nothing else does.
      assert.deepEqual(await asked(), Array(refused && !doubted ? 2 : 1).fill(question), text);
      if (doubted) assert.ok(seen.unread > 0 && text.split('\n').some((line) => line.includes('#10') && line.includes('Bad credentials')), text);
    }
    assert.equal(seen.behind > 0, !refused, `${what}: the board did not show the label`);

    await ownerRemovesLabel(world);
    await world.start();
    assert.equal(merged(world), true, `${what}: ${world.answer().text}`);
    assert.equal(world.merges(), 2, what);
  }
});

// proves R-SCHED-173
test('a merge refused for a cause that passes without a person escalates nothing', async (t) => {
  for (const [row, reply, { calls = 1, column, outcome = 'refused' } = {}] of [
    ['the head moved', () => refusal(409, 'Head branch was modified. Review and try the merge again.')],
    ['the base branch changed', () => refusal(405, 'Base branch was modified. Review and try the merge again.')],
    ['the base branch changed, under 409', () => refusal(409, 'Base branch was modified. Review and try the merge again.')],
    ['closed', (forge, world) => { alterPull(world, { closed: true }); return refusal(405, 'Pull Request is closed'); }],
    ['merged already', (forge, world) => { alterPull(world, { merged: true }); return refusal(405, 'Pull Request is already merged'); }],
    ['a conflict', (forge, world) => { alterForge(world, { mergeable: { [PULL]: 'CONFLICTING' } }); return refusal(405, 'Pull Request has merge conflicts'); }, { column: 'Coding' }],
    ['a conflict the pull request does not show', () => refusal(405, 'Pull Request has merge conflicts')],
    ['mergeability unknown, then a merge', (forge, world, call) => (call === 1 ? refusal(405, 'Pull request mergeability is unknown') : forge()), { calls: 2, column: 'Done', outcome: 'merged' }],
    ['another check pending', () => refusal(405, checkWords('ci', 'is pending'))],
    ['another check pending, before a sentence that quotes a name', () => refusal(405, 'Required status check "ci" is pending. Approval from "maintainers" is expected.')],
    ['a conflict, and another check failing', (forge, world) => { alterForge(world, { mergeable: { [PULL]: 'CONFLICTING' } }); return refusal(405, 'Pull Request has merge conflicts. Required status check "ci" is failing.'); }, { column: 'Coding' }],
    ['another check pending, after a quoted name\'s possessive', () => refusal(405, `Required workflow "build"'s run has not passed. Required status check "ci" is pending.`)],
    ['another check pending, after an accented name\'s possessive', () => refusal(405, 'Jos\u00e9\'s approval is required. Required status check "ci" is pending.')],
    ...['NFC', 'NFD'].map((form) => [`another check pending, then the gate's in words with an accent, in ${form}`, () => refusal(405, 'Required status check "ci" is pending. Required status check "rigger/gate" was not set by the \u00e9pected GitHub app.'.normalize(form))]),
    ['another check pending, under 422', () => refusal(422, checkWords('ci', 'is pending'))],
    ['another check pending, on a line after a missing review', () => refusal(405, `At least 1 approving review is required.\n\n${checkWords('ci', 'is pending')}`)],
    ['another check pending, on one line with a missing review', () => refusal(405, 'At least 1 approving review is required. Required status check "ci" is pending.')],
    ['a conflict, and a failing check beside a quote left open', (forge, world) => { alterForge(world, { mergeable: { [PULL]: 'CONFLICTING' } }); return refusal(405, 'Pull Request has merge conflicts. Required status check "ci" is failing. A 5" gap is failing.'); }, { column: 'Coding' }],
    ['a moved head, and a failing check beside a quote left open', (forge, world) => { alterPull(world, { sha: pushLine(world, 'Later work on the line.', world.head) }); return refusal(409, 'Head branch was modified. Required status check "ci" is failing. A 5" gap is failing.'); }],
    ['a conflict beside a quote left open', (forge, world) => { alterForge(world, { mergeable: { [PULL]: 'CONFLICTING' } }); return refusal(405, 'Pull Request has merge conflicts. A 5" gap remains.'); }, { column: 'Coding' }],
    ['a changed base beside a quote left open', () => refusal(405, 'Base branch was modified. A 5" gap remains.')],
    ['mergeability unknown beside a quote left open, then a merge', (forge, world, call) => (call === 1 ? refusal(405, 'Pull request mergeability is unknown. A 5" gap remains.') : forge()), { calls: 2, column: 'Done', outcome: 'merged' }],
    ['another check pending, then one failing', () => refusal(422, `${checkWords('ci', 'is pending')}\nRequired status check "lint" is failing.`)],
    ['another check pending, named for a moved head', () => refusal(405, checkWords('Head branch was modified', 'is pending'))],
  ]) {
    const world = soundCard(t, { reply });
    await world.start();
    assert.equal(world.merges(), calls, row);
    assert.equal(mergeEnd(world).outcome, outcome, row);
    await assertUnescalated(world, row, column);
  }
});

// proves R-SCHED-173, R-SCHED-171
test('a merge refused sixteen times for the gate\'s own check, failing, pending or with no record, escalates nothing', async (t) => {
  const review = 'At least 1 approving review is required by reviewers with write access.';
  for (const [row, message] of [
    ...['is failing', 'is pending', 'is expected'].map((state) => [state, checkWords('rigger/gate', state)]),
    ['a missing review named first', `${review}\n\n${checkWords('rigger/gate', 'is failing')}`],
    ['a missing review named after it', `${checkWords('rigger/gate', 'is failing')}\n\n${review}`],
    ['a missing review named before it on one line', `${review} Required status check "rigger/gate" is pending.`],
    ['another check named failing first', `${checkWords('ci', 'is failing')}\nRequired status check "rigger/gate" is pending.`],
    ['another check named failing first, on one line', `${checkWords('ci', 'is failing')} Required status check "rigger/gate" is expected.`],
    ['a sentence that quotes a name after it', 'Required status check "rigger/gate" is failing. Required workflow "build" is failing.'],
    ['a conflict and another check named first', 'Pull Request has merge conflicts. Required status check "ci" is failing. Required status check "rigger/gate" is pending.'],
    ['a quoted name\'s possessive before it, on one line', `Required workflow "build"'s run has not passed. Required status check "rigger/gate" is pending.`],
    ['a quoted name\'s possessive before it', `Required workflow "build"'s run has not passed.\n\nRequired status check "rigger/gate" is failing.`],
    ['an accented name\'s possessive before it', 'Jos\u00e9\'s approval is required. Required status check "rigger/gate" is failing.'],
    ['an accented name\'s possessive after it', 'Required status check "rigger/gate" is pending. Ren\u00e9\'s approval is required.'],
    ['another check named failing first, before a no-break space', 'Required status check "ci" is failing.\u00a0Required status check "rigger/gate" is pending.'],
    ['a moved head named first', 'Head branch was modified. Required status check "rigger/gate" is pending.'],
  ]) {
    const world = soundCard(t, { reply: () => refusal(405, message) });
    await world.start();
    assert.equal(world.merges(), 16, row);
    assert.equal(mergeEnd(world).outcome, 'refused', row);
    await assertUnescalated(world, row);
  }
});

// proves R-SCHED-173, R-SCHED-171
test('a merge refused for the gate\'s own check beside a missing review, and then for the review alone, escalates the card at that second refusal', async (t) => {
  const review = 'At least 1 approving review is required by reviewers with write access.';
  const world = soundCard(t, { reply: (forge, here, call) => refusal(405, call === 1 ? `${review}\n\n${checkWords('rigger/gate', 'is failing')}` : review) });
  await world.start();
  assert.equal(world.merges(), 2, world.answer().text);
  assert.equal((await cardOf(world)).column, 'Owner');
  const [comment, ...more] = await escalations(world);
  assert.deepEqual(more, []);
  assert.ok(comment.includes(review) && !comment.includes('rigger/gate'), comment);
});

// proves R-SCHED-171, R-CONFLICT-1
test('a merge refused for the gate\'s own check beside a conflict is asked for no more once the pull request shows the conflict, and the card returns to Coding', async (t) => {
  const world = soundCard(t, { reply: (forge, here) => {
    alterForge(here, { mergeable: { [PULL]: 'CONFLICTING' } });
    return refusal(405, `Pull Request has merge conflicts. ${checkWords('rigger/gate', 'is pending').split('\n').at(-1)}`);
  } });
  await world.start();
  assert.equal(world.merges(), 1, world.answer().text);
  assert.deepEqual(await escalations(world), []);
  await world.start();
  assert.equal(world.merges(), 1);
  assert.equal((await cardOf(world)).column, 'Coding', world.answer().text);
});

// proves R-SCHED-173
test('a merge call that ends in no refusal, a rate limit among them, records the failure and escalates nothing, and the next invocation asks again', async (t) => {
  for (const [row, said] of [
    ['no answer', { status: 1, stdout: '', stderr: 'error connecting to api.github.com\n' }],
    ['none in time', { status: null, timedOut: true, timeout: 60_000, stdout: '', stderr: '' }],
    ['a request the forge timed out', refusal(408, 'Request Timeout')],
    ['a fault of the forge', refusal(502, 'Bad Gateway')],
    ['a limit answered 429', refusal(429, 'Slow down')],
    ['a limit answered 403', refusal(403, 'API rate limit exceeded for user ID 1.')],
    ['a limit answered 403, beside a quote left open', refusal(403, 'API rate limit exceeded. A 5" gap remains.')],
    ['a limit answered 403, in other letter case', refusal(403, 'You have exceeded a secondary Rate Limit.')],
  ]) {
    const world = soundCard(t, { reply: (forge, here, call) => (call === 1 ? said : forge()) });
    await world.start();
    assert.equal(world.merges(), 1, row);
    assert.equal(mergeEnd(world).outcome, 'failed', row);
    await assertUnescalated(world, row);
    await world.start();
    assert.equal(merged(world), true, `${row}: ${world.answer().text}`);
  }
});

// proves R-SCHED-173
test('a refused merge whose end the event sink refuses to record escalates nothing, and the next pull asks for the merge again', async () => {
  const head = 'a'.repeat(40);
  const built = controlledWorld({
    cards: [cardIn(101, COLUMNS.review)], kinds: { change: { ...KINDS.change, judges: ['reviewer'] } },
    forge: { pullRequests: [{ number: 1011, head: 'rigger-101', sha: head, mergeable: 'mergeable', comments: [markerComment({ card: 101, pull: 1011, head, body: PASSING })] }] },
  });
  const { emitter } = built.sink;
  let refusing = true;
  built.sink.emitter = (context) => {
    const inner = emitter(context);
    return { ...inner, emit: (event, fields) => {
      if (refusing && event === 'merge.end') throw new Error('ENOSPC: no space left on device, write');
      return inner.emit(event, fields);
    } };
  };
  // A refusal as L0 answers it, in the forge's words.
  built.repository.answerMerge(() => ({ outcome: 'refused', reason: 'Pull Request is still a draft', said: 'Pull Request is still a draft' }));

  await assert.rejects(built.loop.pull(), ({ errors }) => errors.length === 1 && /#101\b.*ENOSPC/.test(errors[0].message));

  assert.deepEqual(await columnsOf(built.fake), { 101: COLUMNS.review });
  assert.deepEqual(built.repository.writes().map(({ operation }) => operation), ['mergePullRequest']);
  refusing = false;
  await built.loop.pull();
  assert.equal(built.repository.merges().length, 2);
  assert.deepEqual(await columnsOf(built.fake), { 101: COLUMNS.done });
});

/**
 * Card 12's merge activity and then its settle, in one run over the fake forge, which answers the
 * merge call with the refusal `reply` until `then(world)` changes what it holds. `before(call)` is
 * awaited before each forge call of the settle. The Service holds each heartbeat as it is sent, and
 * the clock stands still, so no timer is due. Answers the merge's result as the Service carries it,
 * how the settle ended, and the world.
 */
async function mergedAndSettled({ stage = 'review', reply, then = () => {}, before = () => {} }) {
  let settling = false;
  const here = mergeWorld({
    stage, beaten: async () => ({ details: { sent: NOW }, heartbeatAt: NOW, startedAt: NOW }), timers: { schedule: () => ({ unref() {} }), cancel: () => {} },
    before: async (call) => { if (settling) await before(call); },
  });
  here.alter((repository) => { repository.mergeReplies = { [TARGET.pull]: reply }; });
  const run = (activityId, limits) => new MockActivityEnvironment({ activityId, startToCloseTimeoutMs: limits.startToCloseTimeout, heartbeatTimeoutMs: limits.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW });
  const result = JSON.parse(JSON.stringify(await run('merge', LIMITS.merge).run(here.acts.merge, TARGET)));
  assert.equal(here.calls.filter(mergeCall).length, 1);
  settling = true;
  then(here);
  const { card, pull } = TARGET;
  const [settled] = await Promise.allSettled([run('settle', LIMITS.settleMerge).run(here.acts.settleMerge, { card, pull, ...result })]);
  assert.equal(here.calls.filter(mergeCall).length, 1, 'the settle makes no merge call');
  return { result, settled, here, issue: here.held().repository.issues.find(({ number }) => number === card) };
}

// proves R-SCHED-173
test('the merge\'s settle activity escalates each refusal a person may have to clear, quoting the forge, and neither activity\'s result holds the forge\'s words', async () => {
  for (const [row, status, message] of [...NAMED, ...UNNAMED, ...QUOTED]) {
    const { result, settled, here, issue } = await mergedAndSettled({ reply: { status: String(status), message } });
    assert.deepEqual(result, { outcome: 'refused' }, row);
    assert.deepEqual(settled, { status: 'fulfilled', value: { outcome: 'moved', to: 'owner' } }, row);
    assert.deepEqual(here.moves(), ['Owner'], row);
    assert.ok(issue.labels.includes(ESCALATED), row);
    const [comment, ...more] = issue.comments.map(({ body }) => body);
    assert.deepEqual(more, [], row);
    for (const fact of ['ambiguous', message, `#${TARGET.pull}`]) assert.ok(comment.includes(fact), `${row}: ${comment}`);
  }
});

// proves R-SCHED-173
test('the merge\'s settle activity escalates nothing where its read of the card fails, or Rigger refuses the card on it or answers other than that merge', async () => {
  const reply = { status: '403', message: 'Resource not accessible by integration' };
  const failing = (read) => ({ args }) => { if (args.some((arg) => read.test(arg))) throw new Error('Resource not accessible by integration'); };
  const failed = { type: FAILURE_TYPES.failed };
  const beside = (status, lead) => ({ status, message: `${lead} Required status check "ci" is failing. A 5" gap is failing.` });
  for (const [row, given, ends] of [
    ['a failed read of the board', { before: failing(/repositoryOwner\(/) }, failed],
    ['a failed read of the effective rules', { before: failing(/\/rules\/branches\//) }, failed],
    ['a refusal, an Owner card\'s timeline unread', { stage: 'owner', before: failing(/timelineItems/) }, failed],
    ['mergeability not yet known', { then: (here) => here.alter((repository) => { repository.mergeable[TARGET.pull] = 'UNKNOWN'; }) }, { outcome: 'kept' }],
    ['a pull request a person closed', { then: (here) => here.alter((repository) => { repository.pullRequests[0].closed = true; }) }, { outcome: 'kept' }],
    ['a conflict', { then: (here) => here.alter((repository) => { repository.mergeable[TARGET.pull] = 'CONFLICTING'; }) }, { outcome: 'moved', to: 'coding' }],
    ['a conflict, and a failing check beside a quote left open', { reply: beside('405', 'Pull Request has merge conflicts.'), then: (here) => here.alter((repository) => { repository.mergeable[TARGET.pull] = 'CONFLICTING'; }) }, { outcome: 'moved', to: 'coding' }],
    ['a moved head, and a failing check beside a quote left open', { reply: beside('409', 'Head branch was modified.'), then: (here) => here.alter((repository) => { repository.pullRequests[0].sha = 'f'.repeat(40); }) }, { outcome: 'kept' }],
  ]) {
    const { settled, here, issue } = await mergedAndSettled({ reply, ...given });
    if (ends === failed) assert.equal(settled.reason?.type, failed.type, row);
    else assert.deepEqual(settled.value, ends, `${row}: ${settled.reason?.message}`);
    assert.deepEqual(here.moves(), ends.to === undefined ? [] : ['Coding'], row);
    assert.deepEqual(issue.comments, [], row);
    assert.ok(!issue.labels.includes(ESCALATED), row);
  }
});

/** What L2 makes of each check sentence's state, for the gate's own check and for any other: a wait, a later pull or a person. */
const STATES = [['is failing', 'failing', 'wait', 'person'], ['is pending', 'pending', 'wait', 'later'], ['is expected', 'no record', 'wait', 'person'],
  ['was not set by the expected GitHub app', 'set by another app', 'person', 'person']];

/** Sentences that name no check in a state L0 knows, whose quotes are closed. */
const PROSE = ['At least 1 approving review is required.', 'Deployment to "production" is pending.', "The team's rule 'review' is failing.", '"build" is failing.', 'The merge waits on "build".', 'Required status check "lint" is stale.', 'Rule `build` is expected.', 'Approval from \u201cmaintainers\u201d is pending.',
  'Check \u2018lint\u2019 is failing.', 'Required workflow "build"\'s run has not passed.', 'Rule `main`\'s review is expected.', 'The rule for \u201ccore\u201d\'s review is pending.', 'The rule (admins)\'s review is failing.', 'Workflow "build"\'s rule \'a b!\' is failing.'];

/** Sentences that leave a quote open. */
const OPEN = ['A 5" gap is failing.', "The 'main rule is failing.", 'Rule `main is pending.', 'Rule \u201cmain is failing.', 'Rule \u2018main is pending.'];

/** Each sentence that starts a message and names another cause, or a rate limit, and what L2 makes of it alone. */
const LEADS = [['Head branch was modified.', 'later'], ['Base branch was modified.', 'later'], ['Pull Request has merge conflicts.', 'later'], ['Pull request mergeability is unknown.', 'again'], ['API rate limit exceeded.', 'failure'],
  ['Pull Request is still a draft.', 'person'], ['Head branch is behind.', 'person'], ['Merge commits are not allowed.', 'person'], ['Pull Request is closed.', 'person']];

/** L2's answer to a merge the forge refuses with `message`, L0 reading it, and what L2 makes of it. */
async function refusedWith(message) {
  const head = 'a'.repeat(40);
  const send = async (_, args) => (args[3] === 'GET' ? { status: 0, stdout: JSON.stringify({ head: { sha: head }, state: 'open', mergeable: true }) } : refusal(405, message));
  const l2 = columnChanges({ config: minimalConfig(), sink: { emitter: () => ({ emit: () => {} }) }, items: {}, reads: {}, board: {}, repositoryWrites: repositoryWriteSide({ repo: 'o/r' }, { send }) });
  const answer = await l2.merge({ number: 10 }, { pull: PULL, head }).catch((failure) => ({ failure }));
  if (answer.failure) return { answer, does: 'failure' };
  return { answer, does: answer.gateBehind ? 'wait' : answer.unknownMergeability ? 'again' : answer.mayNeedPerson ? 'person' : 'later' };
}

// proves R-SCHED-173, R-SCHED-171
test('a refused merge is answered by the checks it names, the gate\'s own first and else the first, whatever closed sentences, breaks and causes stand beside them, and by no cause where one is left open', async () => {
  const checks = ['ci', 'lint', 'rigger/gate'].flatMap((context) => STATES.map(([words, cause, gate, other]) => ({ context, cause, text: `Required status check "${context}" ${words}.`, does: context === 'rigger/gate' ? gate : other })));
  const named = [[], ...checks.map((check) => [check]), ...checks.flatMap((one) => checks.filter(({ context }) => context !== one.context).map((two) => [one, two])),
    ...checks.filter(({ context }) => context === 'rigger/gate').map((gate) => [checks.find(({ context }) => context === 'ci'), checks.find(({ context }) => context === 'lint'), gate])];
  const wrong = [];
  let tried = 0;
  for (const these of named) {
    const texts = these.map(({ text }) => text);
    const bodies = [texts, ...[...PROSE, ...OPEN].flatMap((prose) => Array.from({ length: texts.length + 1 }, (_, at) => texts.toSpliced(at, 0, prose)))];
    for (const body of bodies) for (const [lead, alone] of [[undefined, 'person'], ...LEADS]) for (const gap of [' ', '\n', '\n\n', '\r\n']) {
      const message = [...(lead === undefined ? [] : [lead]), ...body].join(gap);
      const read = body.some((text) => OPEN.includes(text)) ? [] : these;
      const decides = read.find(({ context }) => context === 'rigger/gate') ?? read[0];
      // A check's sentence L0 does not read leaves the refusal no cause, but a rate limit stays one.
      const unread = read.length === 0 && message.includes('Required status check') && alone !== 'failure';
      const { answer, does } = await refusedWith(message);
      tried += 1;
      const got = JSON.stringify([does, decides || unread ? answer.cause : undefined, decides && answer.reason, decides && answer.context, (answer.checks ?? []).map(({ context, cause }) => [context, cause])]);
      const want = JSON.stringify([decides?.does ?? (unread ? 'person' : alone), decides?.cause, decides?.cause, decides?.context, read.map(({ context, cause }) => [context, cause])]);
      if (got !== want) wrong.push({ message, got, want });
    }
  }
  assert.ok(tried > 5000, `${tried} messages`);
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} of ${tried}`);
});

/** Names whose last letter, mark or digit is no ASCII one: accented, combining, of other scripts, and outside the first plane. */
const SCRIPTS = ['Jos\u00e9', 'Jose\u0301', '\u0418\u0432\u0430\u043d', '\u6771\u4eac', '\u0939\u093f\u0928\u094d\u0926\u0940', '\u0663', '\ud842\udfb7'];

/** Spaces that end no line, and breaks that do. */
const SPACES = ['\t', '\u00a0', '\u2009', '\u202f', '\u3000'];
const BREAKS = ['\r\n', '\r', '\u2028', '\u2029', '\u0085'];

// proves R-SCHED-173, R-SCHED-171
test('a refused merge is read the same whatever script its letters are in and whatever space or break stands between its words, and its checks and words stay as the forge wrote them', async () => {
  const read = async (message) => {
    const { answer, does } = await refusedWith(message);
    if (does !== 'failure') assert.equal(answer.said, message);
    return JSON.stringify([does, answer.cause, answer.checks]);
  };
  const ci = 'Required status check "ci" is pending.', gate = (state) => `Required status check "rigger/gate" ${state}.`;
  const bodies = [[], [ci], [gate('is failing')], [ci, gate('was not set by the expected GitHub app')], [gate('is pending'), 'Required status check "ci" is failing.'], ['Required status check "ci" is stale.']]
    .flatMap((body) => [body, ["Jose's approval is required.", ...body], [...body, "The rule 'main' waits for Jose's approval."]]);
  const wrong = [];
  for (const [lead] of [[''], ...LEADS]) for (const body of bodies) for (const gap of [' ', '\n']) {
    const plain = [lead, ...body].filter(Boolean).join(gap);
    if (plain === '') continue;
    const want = await read(plain);
    const spaced = SPACES.flatMap((space) => [plain.replaceAll(' ', space), ...[...plain.matchAll(/ /g)].map(({ index }) => `${plain.slice(0, index)}${space}${plain.slice(index + 1)}`)]);
    const others = [...spaced, ...(gap === '\n' ? BREAKS.map((end) => plain.replaceAll('\n', end)) : []), ...SCRIPTS.map((name) => plain.replaceAll('Jose', name))];
    for (const message of others) {
      const got = await read(message);
      if (got !== want) wrong.push({ message, got, want });
    }
  }
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} messages`);
  const name = 'b\u00e2timent\u00a0\u6771\u4eac';
  assert.deepEqual((await refusedWith(`Required\u00a0status check "${name}" is failing.`)).answer.checks, [{ cause: 'failing', context: name }]);
});

/** Each run of words L0 looks for in a refusal, between what may stand before and after it. */
const LOOKED_FOR = [
  ...STATES.map(([words]) => ['', `Required status check "ci" ${words}`, '.']),
  ...['Head branch was modified', 'Base branch was modified', 'Pull Request has merge conflicts', 'mergeability is unknown', 'the pull request\'s mergeable state is unknown'].map((words) => ['', words, '.']),
  ...['branch is out of date', 'branch is behind', 'already merged', 'pull request is closed', 'rate limit'].map((words) => ['The ', words, ' now.']),
  ...['merge commit', 'merge commits', 'merge method', 'merge methods'].flatMap((words) => [['Any ', words, ' is not allowed.'], [`Any ${words} is `, 'not allowed', '.']]),
];

/** What L0 names in `message`, a check's name in one encoding, and what L2 makes of it. */
const named = async (message) => {
  const { answer, does } = await refusedWith(message);
  return { does, cause: answer.cause, checks: answer.checks?.map(({ cause, context }) => [cause, context.normalize('NFC')]) };
};

// proves R-SCHED-173
test('a refusal names a cause, a check\'s state or a rate limit only in the words Rigger looks for: no letter, accent or digit from outside ASCII stands for a letter of them, and neither does an underscore', async () => {
  const wrong = [];
  for (const [before, words, after] of LOOKED_FOR) {
    const plain = await named(before + words + after);
    assert.ok(plain.cause !== undefined || plain.does === 'failure', words);
    const inside = words.indexOf('"') === -1 ? [0, 0] : [words.indexOf('"') + 1, words.lastIndexOf('"')];
    for (let at = 0; at < words.length; at += 1) {
      if (!/[a-z]/i.test(words[at]) || (at >= inside[0] && at < inside[1])) continue;
      // In a letter's place, and after it, as an accent of its own stands.
      for (const other of [...SCRIPTS.map((name) => name.replace('Jos', '').replace(/^e(?=.)/, '')), '\uff45', '_']) for (const from of [at, at + 1]) {
        const message = `${before}${words.slice(0, from)}${other}${words.slice(at + 1)}${after}`;
        const { does, cause, checks } = await named(message);
        if (does !== 'person' || cause !== undefined || checks !== undefined) wrong.push({ message, does, cause, checks });
      }
    }
  }
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} messages`);
});

// proves R-SCHED-173, R-SCHED-171
test('a refused merge is read the same in both encodings of its accents, wherever one stands', async () => {
  const wrong = [];
  let differ = 0;
  const beside = ['', ' Required status check "b\u00e2timent" is failing.', ' Required status check "rigger/gate" is pending.', ' Ren\u00e9\'s approval is required.'];
  for (const [before, words, after] of LOOKED_FOR) for (const rest of beside) for (let at = 1; at <= words.length; at += 1) for (const next of [at, at + 1]) {
    // An accent on the letter before `at`, and one that also takes the place of the letter there.
    const accented = `${before}${words.slice(0, at)}\u0301${words.slice(next)}${after}${rest}`;
    const [one, two] = [accented.normalize('NFC'), accented.normalize('NFD')];
    if (one === two) continue;
    differ += 1;
    const [composed, apart] = [await named(one), await named(two)].map((answer) => JSON.stringify(answer));
    if (composed !== apart) wrong.push({ message: one, composed, apart });
  }
  assert.ok(differ > 500, `${differ} messages`);
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} of ${differ}`);
});

// proves R-SCHED-173
test('a refused merge is answered by no check where text beside the checks\' sentences leaves a quote open on its line', async () => {
  const check = 'Required status check "rigger/gate" is pending.';
  for (const [open, close] of ['""', "''", '``', '\u201c\u201d', '\u2018\u2019']) for (const gap of [' ', '\n', '\n\n', '\r\n']) {
    for (const message of [`Required workflow ${open}x.${gap}${check}${gap}y${close} has not passed.`, `Required workflow ${open}x.${gap}${check}`, `${check}${gap}Required workflow ${open}x has not passed.`]) {
      const { answer, does } = await refusedWith(message);
      assert.deepEqual([does, answer.checks], ['person', undefined], message);
    }
  }
});
