// ABOUTME: Tests L2's facts call: what it reads of each pullable card's line of work before a
// claim, how it fails, and what L2's next action answers from those facts: a refusal naming what
// the forge holds, its card-local refusals escalated, or a Review card done again from the beginning.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import config from '../rigger.config.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { acceptanceDigest, composeMarker } from '../src/workflow/marker.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { forgeWithDiff } from './in-process-fixtures.mjs';
import { recordingSink } from './admission-world.mjs';
import { existsSync, writeFileSync } from 'node:fs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { join } from 'node:path';
import { preparedJudge } from '../src/workflow/judges.mjs';
import * as codex from '../src/substrate/providers/codex.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { clonedFromOrigin, gitIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const { columns } = config.board;

/** A body whose acceptance passes the form check under the title `Add a verb`. */
const PASSING = '## Acceptance\n\n- The verb prints its help.\n';

/** Card `number` in the column displayed as `column`, which one kind selects and the form check admits. */
const cardIn = (number, column) => ({ id: `item-${number}`, number, title: 'Add a verb', body: PASSING, labels: ['type:change'], column });

/** One kind, selected by `type:change`. */
const KINDS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] } };

/**
 * The repository reads over a fake repository seeded with `seed`, recording each read made as
 * `[operation, what]`, and failing the reads `fail(operation, what)` answers true for.
 */
function readsOver(seed = {}, fail = () => false) {
  const repository = createFakeRepository(seed);
  const made = [];
  const reads = Object.fromEntries(Object.entries(repository.operations).map(([operation, read]) => [operation, async (what, ...rest) => {
    made.push([operation, what]);
    if (fail(operation, what)) throw new Error(`readPullRequests on board 6 failed: reading the pull requests from branch ${what} in williacj/rigger, gh: HTTP 502`);
    return read(what, ...rest);
  }]));
  return { reads, made, held: () => repository.held() };
}

/** An L5 sink that records nothing, for an answer that records a marker it read. */
const quiet = { emitter: () => ({ emit: () => {} }) };

/** L2's next action for each card, decided by the facts call over `reads` for `cards`, as L3 would ask it at the pull. */
async function decided(cards, reads) {
  const decide = (card) => nextAction(card, KINDS, undefined, { columns, sink: quiet });
  const atPull = await factsCall({ config, reads, decide })(cards);
  return cards.map((card) => atPull(card));
}

test('L2\'s facts call reads, for every Ready, Coding, Review and Owner card it is handed, the pull requests from its line of work, and the branches once for them all', async () => {
  const { reads, made } = readsOver();
  const cards = [cardIn(1, columns.ready), cardIn(2, columns.coding), cardIn(3, columns.review), cardIn(4, columns.owner), cardIn(5, columns.done), cardIn(6, null)];

  await factsCall({ config, reads, decide: () => ({ action: 'ignore' }) })(cards);

  assert.deepEqual(made.filter(([operation]) => operation === 'readPullRequests').map(([, branch]) => branch), ['rigger-1', 'rigger-2', 'rigger-3', 'rigger-4']);
  assert.deepEqual(made.filter(([operation]) => operation === 'readBranches'), [['readBranches', ['rigger-1', 'rigger-2', 'rigger-3', 'rigger-4']]]);
  assert.equal(made.length, 5, JSON.stringify(made));
});

test('given its read of one card\'s pull requests failing, L2\'s facts call rejects naming the card and the read', async () => {
  const { reads } = readsOver({}, (operation, what) => operation === 'readPullRequests' && what === 'rigger-2');

  await assert.rejects(
    factsCall({ config, reads, decide: () => ({ action: 'ignore' }) })([cardIn(1, columns.ready), cardIn(2, columns.coding)]),
    (error) => /card #2\b/.test(error.message) && /pull requests from branch rigger-2/.test(error.message),
  );
});

test('given its read of the branches failing, L2\'s facts call rejects naming every card it read for and the read', async () => {
  const { reads } = readsOver({}, (operation) => operation === 'readBranches');

  await assert.rejects(
    factsCall({ config, reads, decide: () => ({ action: 'ignore' }) })([cardIn(1, columns.ready), cardIn(2, columns.coding)]),
    (error) => /#1\b/.test(error.message) && /#2\b/.test(error.message) && /HTTP 502/.test(error.message),
  );
});

/** A diff the forge serves, and the merge base it computes it from, each written by hand. */
const DIFF = 'diff --git a/src/verb.mjs b/src/verb.mjs\n+export const verb = 1;\n';
const BASE = 'c'.repeat(40);

// proves R-EVIDENCE-3
test('each judge of a Review card receives the ESC byte diff from fake gh without diff.refused', async () => {
  const diff = 'diff --git a/a.txt b/a.txt\n--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-old\n+é\x1b[31m "quoted" \\ tail\n';
  const fake = forgeWithDiff(diff);
  const { sink, events } = recordingSink();
  const card = cardIn(7, columns.review);
  const reads = repositoryReads({ repo: config.repo, ...config.board }, { send: fake.send });
  const decide = await factsCall({ config, reads, decide: (given) => nextAction(given, config.kinds, config.epicLabel, {
    columns, roles: config.roles, provisioning: config.provisioning, sink,
  }) })([card]);

  const answer = decide(card);

  assert.equal(answer.action, 'judge', JSON.stringify(answer));
  assert.deepEqual(answer.judges.map(({ role }) => role), ['reviewer', 'architect']);
  for (const { role, evidence } of answer.judges) {
    assert.ok(Buffer.from(evidence).includes(Buffer.from(diff)), `${role} receives every diff byte, including ESC: ${JSON.stringify(evidence)}`);
  }
  assert.deepEqual(events.filter(({ event }) => event === 'diff.refused'), [], 'a readable ESC diff is never recorded as refused');
});

/** The merge base and head `forgeWithDiff` gives its pull request. */
const MERGE_BASE = 'b'.repeat(40);
const PULL_HEAD = 'a'.repeat(40);

/** A file's block of a diff, adding the one line `line` to `path`. */
const added = (path, line) => `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -0,0 +1 @@\n+${line}\n`;

/** Blocks changing `count` files, each adding one line of its own. */
const files = (count) => Array.from({ length: count }, (_, at) => added(`src/f${at}.mjs`, `changed line ${at}`)).join('');

/** Whether `args` asks for the diff of pull request 301, where `what` is `pull`, or of a comparison. */
const asksDiffOf = (args, what) => args.includes('Accept: application/vnd.github.diff') && args[1].includes(what === 'pull' ? '/pulls/301' : '/compare/');

/**
 * L2's answer for card 7 in Review, through the facts call and the repository reads over `fake`, a
 * forge `forgeWithDiff` made, as `{ answer, given, events, sent, options }`: its answer, the card with
 * the facts L2 decided it on, the events it recorded, the requests sent and what L2 was built with.
 * Where `replying(what, args)` answers anything for a request of the pull request's or the
 * comparison's diff, that stands for gh's result.
 */
async function reviewing(fake, replying = () => undefined) {
  const sent = [];
  const send = async (command, args) => {
    sent.push(args);
    const what = ['pull', 'comparison'].find((each) => asksDiffOf(args, each));
    return (what === undefined ? undefined : replying(what, args)) ?? fake.send(command, args);
  };
  const directory = temporaryDirectory('rigger-comparison-');
  const card = cardIn(7, columns.review);
  const reads = repositoryReads({ repo: config.repo, ...config.board }, { send });
  const options = { columns, roles: config.roles, provisioning: config.provisioning, sink: openSink({ directory, run: 'r-test', now: () => 0 }) };
  let given;
  const decide = await factsCall({ config, reads, decide: (handed) => {
    given = handed;
    return nextAction(handed, config.kinds, config.epicLabel, options);
  } })([card]);
  const answer = decide(card);
  const events = existsSync(streamPath(directory)) ? readEvents(directory) : [];
  return { answer, given, events, sent, options };
}

/** Asserts `answer` names every judge of `change`, and that each one's evidence names `base` and `head` and ends on `diff`. */
function judgedFrom(answer, diff, base = MERGE_BASE, head = PULL_HEAD) {
  assert.equal(answer.action, 'judge', JSON.stringify(answer));
  assert.deepEqual(answer.judges.map(({ role }) => role), ['reviewer', 'architect']);
  for (const { role, evidence } of answer.judges) {
    assert.ok(evidence.includes(`from base ${base} to head ${head}.`), `${role}: ${evidence}`);
    assert.deepEqual(Buffer.from(evidence.slice(evidence.indexOf('\nDiff:\n') + 7)), Buffer.from(diff), `${role} receives the diff byte for byte`);
  }
}

/** The `diff.refused` events among `events`. */
const refusals = (events) => events.filter(({ event }) => event === 'diff.refused');

/** What L0 answers for a call the read runner's deadline ended. */
const PAST_DEADLINE = { status: null, timedOut: true, timeout: 60_000, stdout: '', stderr: '' };

// proves R-EVIDENCE-3
test('a pull request diff the forge declines as too large, on file count or line count, is judged from the comparison of its merge base and head', async () => {
  for (const [count, declined] of [[301, 'Sorry, the diff exceeded the maximum number of files (300)'], [3, 'Sorry, the diff exceeded the maximum number of lines (20000)']]) {
    const diff = files(count);

    const { answer, events } = await reviewing(forgeWithDiff(diff, { declined }));

    judgedFrom(answer, diff);
    assert.deepEqual(refusals(events), [], `${count} files: nothing is recorded as refused`);
  }
});

// proves R-EVIDENCE-3
test('a pull request diff read that fails another way than as too large is judged from the comparison', async () => {
  const diff = files(2);
  // gh's forms: an HTTP failure as `gh: <message> (HTTP <status>)` on stderr, the body on stdout.
  const failures = {
    'a 406 with no too_large code': { status: 1, stdout: JSON.stringify({ status: '406', errors: [{ code: 'custom' }] }), stderr: 'gh: refused (HTTP 406)\n' },
    'a 502': { status: 1, stdout: '', stderr: 'gh: Server Error (HTTP 502)\n' },
    'the deadline': PAST_DEADLINE,
  };
  for (const [name, failure] of Object.entries(failures)) {
    const { answer, events } = await reviewing(forgeWithDiff(diff), (what) => (what === 'pull' ? failure : undefined));

    judgedFrom(answer, diff);
    assert.deepEqual(refusals(events), [], name);
  }
});

// proves R-EVIDENCE-3
test('the comparison of a declined diff hands each judge its ESC byte and C-quoted path as served', async () => {
  const diff = 'diff --git "a/caf\\303\\251.txt" "b/caf\\303\\251.txt"\n--- "a/caf\\303\\251.txt"\n+++ "b/caf\\303\\251.txt"\n@@ -1 +1 @@\n-old\n+é\x1b[31m "quoted" \\ tail\n\\ No newline at end of file';

  const { answer } = await reviewing(forgeWithDiff(diff, { declined: 'the diff is too large' }));

  judgedFrom(answer, diff);
});

// proves R-EVIDENCE-3
test('where the comparison also fails, L2 names no judge and records the pull request and both reads\' failures', async () => {
  const declined = 'the diff is too large';
  const cases = {
    'a refusal': [{ declined, comparisonDeclined: 'the comparison is too large' }, () => undefined, /the comparison is too large \(HTTP 406\)/],
    'the deadline': [{ declined }, (what) => (what === 'comparison' ? PAST_DEADLINE : undefined), /ran past its timeout of 60000 ms/],
  };
  for (const [name, [facts, replying, comparison]] of Object.entries(cases)) {
    const { answer, events } = await reviewing(forgeWithDiff(files(1), facts), replying);

    assert.equal(answer.action, 'ignore', `${name}: ${JSON.stringify(answer)}`);
    assert.equal(refusals(events).length, 1, name);
    const [{ card, pull, reason }] = refusals(events);
    assert.deepEqual({ card, pull }, { card: 7, pull: 301 }, name);
    assert.match(reason, /readDiff .*the diff is too large \(HTTP 406\)/, name);
    assert.match(reason, /readComparisonDiff /, name);
    assert.match(reason, comparison, name);
  }
});

// proves R-EVIDENCE-3
test('a diff read rejected for a refused event record has L2 read no comparison and name no judge', async () => {
  const refused = () => {
    throw Object.assign(new Error('the event sink refused the record'), { code: EVENT_REFUSED });
  };

  const { answer, events, sent } = await reviewing(forgeWithDiff(files(1)), (what) => (what === 'pull' ? refused() : undefined));

  assert.equal(answer.action, 'ignore', JSON.stringify(answer));
  assert.equal(refusals(events).length, 1);
  assert.deepEqual(sent.filter((args) => asksDiffOf(args, 'comparison')), []);
});

// proves R-EVIDENCE-3
test('a head that moves between the facts call\'s reads leaves each judge the changed lines between the base and head its evidence names', async (t) => {
  const { origin, repository } = clonedFromOrigin(temporaryDirectory('rigger-moved-head-', { context: t }));
  const commit = (text) => {
    writeFileSync(join(repository, 'README'), text);
    gitIn(repository, 'commit', '--quiet', '-am', text);
    gitIn(repository, 'push', '--quiet', 'origin', 'rigger-7');
    return gitIn(repository, 'rev-parse', 'HEAD').trim();
  };
  const base = gitIn(origin, 'rev-parse', 'refs/heads/main').trim();
  gitIn(repository, 'switch', '--quiet', '-c', 'rigger-7');
  const head = commit('the head L2 names\n');
  const served = gitIn(origin, 'diff', base, head);
  const fake = forgeWithDiff('', { sha: head, mergeBase: null, declined: 'the diff is too large' }, origin);

  const { answer } = await reviewing(fake, (what) => {
    if (what === 'comparison') commit('a later head\n');
    return undefined;
  });

  judgedFrom(answer, served, base, head);
});

// proves R-EVIDENCE-3
test('a diff the forge serves reaches each judge byte for byte, and no comparison of it is read', async () => {
  const diff = files(2);

  const { answer, sent } = await reviewing(forgeWithDiff(diff));

  judgedFrom(answer, diff);
  assert.deepEqual(sent.filter((args) => asksDiffOf(args, 'comparison')), []);
});

/** Each path kind a diff names, as git writes its block, a changed line `line` among them, beside the paths it names. */
const pathKinds = (line) => [
  [`diff --git a/old.txt b/new.txt\nsimilarity index 90%\nrename from old.txt\nrename to new.txt\n--- a/old.txt\n+++ b/new.txt\n@@ -1 +1 @@\n-a\n+${line}\n`, ['old.txt', 'new.txt']],
  ['diff --git a/gone.txt b/gone.txt\ndeleted file mode 100644\n--- a/gone.txt\n+++ /dev/null\n@@ -1 +0,0 @@\n-a\n', ['gone.txt']],
  ['diff --git a/image.png b/image.png\nindex 1111111..2222222 100644\nBinary files a/image.png and b/image.png differ\n', ['image.png']],
  ['diff --git a/run.sh b/run.sh\nold mode 100644\nnew mode 100755\n', ['run.sh']],
  ['diff --git "a/caf\\303\\251.txt" "b/caf\\303\\251.txt"\nold mode 100644\nnew mode 100755\n', ['café.txt']],
  ['diff --git a/x b/y.txt b/x b/y.txt\nold mode 100644\nnew mode 100755\n', ['x b/y.txt']],
];

/** L2's answer at the first judge's preparation, after `reviewing`. */
function prepared({ answer, given, options }) {
  assert.equal(answer.action, 'judge', JSON.stringify(answer).slice(0, 500));
  return preparedJudge(given, config.kinds, config.epicLabel, { judge: answer.judges[0], id: 'd-1' }, options);
}

// proves R-EVIDENCE-7
test('a declined diff whose lines exceed the prompt limit gives the judge every changed path, of each path kind, as a served diff does', async () => {
  const kinds = pathKinds('x'.repeat(codex.promptLimit));
  const diff = kinds.map(([block]) => block).join('');
  const listed = [];
  for (const facts of [{ declined: 'the diff is too large' }, {}]) {
    const bounded = prepared(await reviewing(forgeWithDiff(diff, facts)));

    assert.equal(bounded.action, 'judge', JSON.stringify(bounded).slice(0, 500));
    const [{ evidence }] = bounded.judges;
    assert.ok(evidence.includes('Changed lines were omitted because the prompt exceeded the provider\'s limit'), evidence.slice(0, 500));
    listed.push(evidence.slice(evidence.indexOf('Changed paths:\n')));
  }
  const expected = kinds.flatMap(([, paths]) => paths).map((path) => JSON.stringify(path));
  assert.equal(listed[0], `Changed paths:\n${expected.join('\n')}`);
  assert.equal(listed[1], listed[0]);
});

// proves R-EVIDENCE-8
test('a declined diff whose changed paths alone exceed the prompt limit escalates the card as ambiguous, naming the judge and the limit', async () => {
  const diff = Array.from({ length: 5000 }, (_, at) => added(`src/${'p'.repeat(240)}${at}`, 'a')).join('');

  const answer = prepared(await reviewing(forgeWithDiff(diff, { declined: 'the diff is too large' })));

  assert.equal(answer.action, 'escalate', JSON.stringify(answer).slice(0, 500));
  assert.equal(answer.category, 'ambiguous');
  assert.match(answer.reason, new RegExp(`Judge reviewer's prompt .*${codex.promptLimit} UTF-8 bytes`));
});

/** A pull request from card `number`'s line of work, numbered `pull`, merged where `merged` says. */
const pullFrom = (number, pull, merged = false) => ({ number: pull, head: `rigger-${number}`, sha: `${pull}`.padStart(40, 'a'), merged });

/**
 * One open pull request from card `number`'s line of work, numbered `pull`, holding the reviewer's
 * sound marker at its head and the acceptance's digest, whose mergeability the forge cannot yet say.
 */
const soundFrom = (number, pull) => {
  const opened = pullFrom(number, pull);
  const marker = composeMarker({ card: number, pull, head: opened.sha, digest: acceptanceDigest(PASSING), role: 'reviewer', provider: 'claude', verdict: 'sound', items: ['met'], coverage: 'covered' }, 'Sound, by reviewer');
  return { ...opened, diff: DIFF, mergeBase: BASE, mergeable: 'unknown', comments: [{ body: marker, createdAt: '2026-10-01T11:00:00Z' }] };
};

// proves R-WORK-55
test('given a Ready card whose line of work the forge holds, L2 escalates the card, naming it and its line of work', async () => {
  const [next] = await decided([cardIn(1, columns.ready)], readsOver({ branches: ['rigger-1'] }).reads);

  assert.equal(next.action, 'escalate', JSON.stringify(next));
  assert.equal(next.line, 'rigger-1');
  assert.match(next.reason, /\brigger-1\b/);
});

// proves R-WORK-55
test('given a Coding card whose line of work the forge holds, L2 escalates the card, naming it and its line of work', async () => {
  const [next] = await decided([cardIn(2, columns.coding)], readsOver({ branches: ['rigger-2'] }).reads);

  assert.equal(next.action, 'escalate', JSON.stringify(next));
  assert.equal(next.line, 'rigger-2');
  assert.match(next.reason, /\brigger-2\b/);
});

// proves R-WORK-55
test('given a Ready or Coding card with a merged pull request from its line of work, L2 escalates the card, naming it and the pull request, and answers Done for a Review card', async () => {
  for (const column of [columns.ready, columns.coding]) {
    const [next] = await decided([cardIn(3, column)], readsOver({ pullRequests: [pullFrom(3, 31, true)] }).reads);

    assert.equal(next.action, 'escalate', `${column}: ${JSON.stringify(next)}`);
    assert.equal(next.line, 'rigger-3');
    assert.match(next.reason, /#31\b/, column);
  }
  const [review] = await decided([cardIn(3, columns.review)], readsOver({ pullRequests: [pullFrom(3, 31, true)] }).reads);
  assert.deepEqual(review, { action: 'move', to: 'done' });
});

// proves R-WORK-55
test('given a Ready card with a merged pull request from its line of work and the branch deleted, L2 escalates the card, naming the pull request', async () => {
  const repository = readsOver({ pullRequests: [pullFrom(4, 41, true)] });
  assert.deepEqual(await repository.reads.readBranches(['rigger-4']), { 'rigger-4': false }, 'the branch is not on the forge');

  const [next] = await decided([cardIn(4, columns.ready)], repository.reads);

  assert.equal(next.action, 'escalate', JSON.stringify(next));
  assert.match(next.reason, /#41\b/);
});

// proves R-WORK-55
test('given a Review card with two open pull requests from its line of work, L2 escalates the card, naming it and each pull request', async () => {
  const [next] = await decided([cardIn(5, columns.review)], readsOver({ pullRequests: [pullFrom(5, 51), pullFrom(5, 52)] }).reads);

  assert.equal(next.action, 'escalate', JSON.stringify(next));
  assert.equal(next.line, 'rigger-5');
  assert.match(next.reason, /#51\b/);
  assert.match(next.reason, /#52\b/);
});

// proves R-WORK-55
test('given a Review card with no open or merged pull request and its line of work on the forge, L2 escalates the card, naming it and its line of work', async () => {
  const [next] = await decided([cardIn(6, columns.review)], readsOver({ branches: ['rigger-6'] }).reads);

  assert.equal(next.action, 'escalate', JSON.stringify(next));
  assert.equal(next.line, 'rigger-6');
  assert.match(next.reason, /\brigger-6\b/);
});

test('given a Review card with one open pull request from its line of work, L2 answers its agent judges', async () => {
  const [next] = await decided([cardIn(7, columns.review)], readsOver({ pullRequests: [{ ...pullFrom(7, 71), diff: DIFF, mergeBase: BASE }] }).reads);

  assert.equal(next.action, 'judge', JSON.stringify(next));
  assert.deepEqual(next.judges.map(({ role, facts }) => ({ role, facts })), [{ role: 'reviewer', facts: { card: 7, revision: 'e8328625667a5f466d3cae9f480e1f4b22b17b98d8d0736d99ad445226be38e5', pull: 71, base: BASE, head: pullFrom(7, 71).sha } }]);
});

// proves R-WORK-24
test('given a Review card with no pull request and no line of work on the forge, L2 answers a redo from the beginning', async () => {
  const [next] = await decided([cardIn(8, columns.review)], readsOver().reads);

  assert.deepEqual(next, { action: 'dispatch', kind: 'change' });
});

test('given a Ready or Coding card the forge holds nothing for, L2 dispatches it as at the base', async () => {
  const nexts = await decided([cardIn(9, columns.ready), cardIn(10, columns.coding)], readsOver().reads);

  assert.deepEqual(nexts, [{ action: 'dispatch', kind: 'change' }, { action: 'dispatch', kind: 'change' }]);
});

test('given a Coding or Review card whose one open pull request\'s markers make it fresh, L2 answers ignore', async () => {
  const seed = { branches: ['rigger-11', 'rigger-12'], pullRequests: [soundFrom(11, 111), soundFrom(12, 121)] };
  const nexts = await decided([cardIn(11, columns.coding), cardIn(12, columns.review)], readsOver(seed).reads);

  assert.deepEqual(nexts.map((next) => next.action), ['ignore', 'ignore']);
});

test('given a card no kind selects, L2 ignores it whatever the forge holds, and never refuses it', async () => {
  const unselected = { ...cardIn(13, columns.ready), labels: ['type:other'] };
  const [next] = await decided([unselected], readsOver({ branches: ['rigger-13'] }).reads);

  assert.deepEqual(next, { action: 'ignore' });
});

// proves R-LOOP-13, R-WORK-55
test('given a Ready card whose line of work the forge holds and whose labels select two tiers for its maker role, L2\'s one refusal names the role, both labels and its line of work', async () => {
  const roles = { ...config.roles, engineer: { ...config.roles.engineer, labels: { 'tier:high': 'high', 'tier:low': 'standard' } } };
  const conflicted = { ...cardIn(14, columns.ready), labels: ['type:change', 'tier:high', 'tier:low'] };
  const decide = (card) => nextAction(card, KINDS, undefined, { columns, roles });

  const next = (await factsCall({ config, reads: readsOver({ branches: ['rigger-14'] }).reads, decide })([conflicted]))(conflicted);

  assert.equal(next.action, 'refuse', JSON.stringify(next));
  assert.equal(next.card, 14);
  for (const named of [/\bengineer\b/, /tier:high/, /tier:low/, /\brigger-14\b/]) assert.match(next.reason, named);
});

// proves R-LOOP-13, R-WORK-55
test('given a Ready card whose line of work the forge holds, whose acceptance the form check refuses, and whose labels select two tiers for its maker role, L2\'s one refusal names the role, both labels, its line of work and the form check\'s reason', async () => {
  const roles = { ...config.roles, engineer: { ...config.roles.engineer, labels: { 'tier:high': 'high', 'tier:low': 'standard' } } };
  const everything = { ...cardIn(15, columns.ready), body: '## Notes\n\nNo acceptance here.\n', labels: ['type:change', 'tier:high', 'tier:low'] };
  const decide = (card) => nextAction(card, KINDS, undefined, { columns, roles });

  const next = (await factsCall({ config, reads: readsOver({ branches: ['rigger-15'] }).reads, decide })([everything]))(everything);

  assert.equal(next.action, 'refuse', JSON.stringify(next));
  assert.equal(next.card, 15);
  for (const named of [/\bengineer\b/, /tier:high/, /tier:low/, /\brigger-15\b/, /missing acceptance/]) assert.match(next.reason, named);
});

test('given a Review card with one open pull request from its line of work and agent judges, L2 answers ignore where its markers make it fresh', async () => {
  const [next] = await decided([cardIn(16, columns.review)], readsOver({ pullRequests: [soundFrom(16, 161)] }).reads);

  assert.equal(next.action, 'ignore', JSON.stringify(next));
});

test('L2\'s facts call reads, for each Review or Coding card holding exactly one open pull request from its line of work, that pull request, its diff and its comments, and reads none of them for any other card', async () => {
  const seed = {
    pullRequests: [
      { ...pullFrom(17, 171), diff: DIFF, mergeBase: BASE },
      pullFrom(18, 181),
      pullFrom(19, 191), pullFrom(19, 192),
      pullFrom(20, 201),
    ],
  };
  const { reads, made } = readsOver(seed);
  const cards = [cardIn(17, columns.review), cardIn(18, columns.ready), cardIn(19, columns.review), cardIn(20, columns.coding), cardIn(21, columns.review)];

  await factsCall({ config, reads, decide: () => ({ action: 'ignore' }) })(cards);

  const reviewReads = made.filter(([operation]) => !['readPullRequests', 'readBranches'].includes(operation));
  const each = (pull, sha) => [['readCheckStates', sha], ['readComments', pull], ['readDiff', pull], ['readEffectiveRules', 'main'], ['readMergeBase', pull], ['readMergeable', pull]];
  assert.deepEqual(reviewReads.sort(), [...each(171, pullFrom(17, 171).sha), ...each(201, pullFrom(20, 201).sha)].sort());
});

test('L2\'s facts call answers a Review card\'s one open pull request as its number, the merge base its diff is taken from and its head, beside its diff and comments, each as the read settled', async () => {
  const comments = [{ body: 'Findings at x by reviewer', createdAt: '2026-10-03T09:00:00Z' }];
  const seed = { pullRequests: [{ ...pullFrom(22, 221), diff: DIFF, mergeBase: BASE, comments }] };
  let forge;
  const decide = (card) => {
    forge = card.forge;
    return { action: 'ignore' };
  };

  (await factsCall({ config, reads: readsOver(seed).reads, decide })([cardIn(22, columns.review)]))(cardIn(22, columns.review));

  const { pull, diff, comments: read } = forge;
  assert.deepEqual({ pull, diff, comments: read }, {
    pull: { status: 'fulfilled', value: { number: 221, base: BASE, head: pullFrom(22, 221).sha } },
    diff: { status: 'fulfilled', value: DIFF },
    comments: { status: 'fulfilled', value: [{ ...comments[0], id: 'IC_221_1', author: 'rigger-fake', permission: 'write', edited: false }] },
  });
});

// proves R-ESCALATE-11
test('a fresh facts call after the owner removes the escalation label restores the ordinary answer', async () => {
  const { reads, made } = readsOver();
  const labelled = { ...cardIn(181, columns.ready), labels: ['type:change', 'RIGGER:ESCALATED', 'area:other'] };
  assert.deepEqual(await decided([labelled], reads), [{ action: 'ignore', escalated: true }]);

  const answered = { ...labelled, labels: ['type:change', 'area:other'] };

  assert.deepEqual(await decided([answered], reads), [{ action: 'dispatch', kind: 'change' }]);
  assert.deepEqual(made.filter(([operation]) => operation === 'readPullRequests'), [
    ['readPullRequests', 'rigger-181'], ['readPullRequests', 'rigger-181'],
  ]);
  assert.deepEqual(answered.labels, ['type:change', 'area:other']);
});


test('the workflow facts boundary carries whole closed identities for Review and Owner cards without reviewing a closed pull', async () => {
  const cards = [cardIn(83, columns.review), cardIn(84, columns.owner)];
  const closed = [{ number: 733, head: 'd6d079f3258e1b74aad7baf725895b8d74c5b315', base: 'main' }, { number: 734, head: 'e'.repeat(40), base: 'release' }];
  const made = [];
  const reads = {
    readBranches: async (lines) => { made.push(['branches', lines]); return { 'rigger-83': true, 'rigger-84': false }; },
    readPullRequests: async (line) => { made.push(['pulls', line]); return { open: [], merged: [], closed }; },
  };
  const decide = await factsCall({ config, reads, decide: (card) => card.forge })(cards);
  assert.deepEqual(cards.map((card) => decide(card)), [
    { stage: 'review', line: 'rigger-83', branch: true, open: [], merged: [], closed },
    { stage: 'owner', line: 'rigger-84', branch: false, open: [], merged: [], closed },
  ]);
  assert.deepEqual(made, [['branches', ['rigger-83', 'rigger-84']], ['pulls', 'rigger-83'], ['pulls', 'rigger-84']]);
});
