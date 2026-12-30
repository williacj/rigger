// ABOUTME: Tests the fake `gh`, the fake board's face as the forge's command: the commands it
// answers, what the real adapter reads and writes through it, and its refusal of anything else.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ANSWERED, commandOf, installFakeGh } from './fake-gh.mjs';
import { UNKILLED } from './process-fixtures.mjs';
import { itemWriteSide } from '../src/substrate/forge/item-write.mjs';
import { readSide } from '../src/substrate/forge/read.mjs';
import { schemaWriteRunner } from '../src/substrate/forge/runners.mjs';
import { schemaWriteSide } from '../src/substrate/forge/schema-write.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { AGENT_ANSWERED, seedRepository } from './fake-gh.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { clonedFromOrigin, gitIn } from './git-repository.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { repositoryWriteSide } from '../src/substrate/forge/repository-write.mjs';
import { writeFileSync } from 'node:fs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { mkdirSync } from 'node:fs';
import { repositoryIn } from './git-repository.mjs';
import { readRunner } from '../src/substrate/forge/runners.mjs';
import { accessSync, constants } from 'node:fs';
import { forgeWithDiff } from './in-process-fixtures.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

/** Where the fake `gh` says its board lives: this repository's board, as its config names it. */
const WHERE = { repo: 'williacj/rigger', project: 6 };

/** A fake `gh` holding `board`, installed in a directory of its own. */
const installed = (board = {}) => installFakeGh(temporaryDirectory('rigger-fake-gh-'), { ...WHERE, board });

/**
 * Runs `use` with the fake `gh`'s directory first on `PATH`, as ruling 1 (U9) places it, so the
 * forge runners' own spawn of `gh` reaches it, and puts `PATH` back after.
 */
async function onPath(fake, use) {
  const held = process.env.PATH;
  process.env.PATH = `${dirname(fake.gh)}${delimiter}${held}`;
  try {
    return await use();
  } finally {
    process.env.PATH = held;
  }
}

/** The columns this repository's config declares, by key. */
const COLUMNS = { ready: 'Ready', coding: 'Coding', review: 'Review', owner: 'Owner', done: 'Done' };

/** The board the real adapter is pointed at, named as a config names it. */
const BOARD = { ...WHERE, columns: COLUMNS };

test('fake gh refuses an ESC byte at every diff position unless escape output is allowed', async () => {
  const args = ['api', 'repos/williacj/rigger/pulls/301', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff'];
  const plain = 'diff --git a/a b/a\n+plain "text" \\ tail\n';
  assert.deepEqual(await forgeWithDiff(plain).answer(args), { status: 0, stdout: plain, stderr: '' });
  for (let offset = 0; offset <= plain.length; offset += 1) {
    const diff = `${plain.slice(0, offset)}\x1b${plain.slice(offset)}`;
    const fake = forgeWithDiff(diff);
    const before = JSON.parse(readFileSync(fake.statePath, 'utf8'));
    assert.deepEqual(await fake.answer(args), {
      status: 1, stdout: '',
      stderr: 'the response contains terminal escape sequences; pass --allow-escape-sequences to output it anyway\n',
    }, `ESC byte at offset ${offset}`);
    assert.deepEqual(JSON.parse(readFileSync(fake.statePath, 'utf8')), { ...before, sent: [args] }, 'refusal changes only the request record');
    assert.deepEqual(await fake.answer([...args, '--allow-escape-sequences']), { status: 0, stdout: diff, stderr: '' }, `allowed ESC byte at offset ${offset}`);
  }
});

test('a successful issue label is visible on fresh board reads only for the same repository and issue', async () => {
  const fake = installed({ columns: Object.values(COLUMNS), items: [
    { type: 'issue', repository: 'WilliaCJ/RIGGER', number: 214, labels: ['keep'], column: 'Review' },
    { type: 'issue', repository: 'someone/elsewhere', number: 214, labels: ['foreign'], column: 'Review' },
    { type: 'issue', repository: WHERE.repo, number: 215, labels: ['unrelated'], column: 'Review' },
  ] });
  seedRepository(fake, { issues: [{ number: 214, labels: ['keep'] }, { number: 215, labels: ['unrelated'] }], pullRequests: [{ number: 301, head: 'rigger-214', sha: 'a'.repeat(40), comments: [{ body: 'PR comments remain separate.' }] }] });
  await onPath(fake, () => repositoryWriteSide(BOARD, { emitter: UNKILLED }).addIssueLabel(214, 'rigger:escalated'));
  const model = await fake.model();
  assert.deepEqual((await model.operations.readItems()).map(({ repository, number, labels }) => ({ repository, number, labels })), [
    { repository: 'WilliaCJ/RIGGER', number: 214, labels: ['keep', 'rigger:escalated'] },
    { repository: 'someone/elsewhere', number: 214, labels: ['foreign'] },
    { repository: WHERE.repo, number: 215, labels: ['unrelated'] },
  ]);
  await onPath(fake, async () => {
    assert.deepEqual((await readSide(BOARD, { emitter: UNKILLED }).readItems()).map(({ number, labels }) => ({ number, labels })), [
      { number: 214, labels: ['keep', 'rigger:escalated'] }, { number: 215, labels: ['unrelated'] },
    ]);
  });
  assert.deepEqual(forgeHeld(fake).repository.pullRequests[0].comments, [{ body: 'PR comments remain separate.' }]);
  assert.equal(Object.hasOwn(model.operations, 'setIssueLabels'), false);
  assert.equal(Object.hasOwn(model.operations, 'issues'), false);
});

test('fake gh repository setup shares existing board issues unless the seed explicitly omits them', async () => {
  const board = { columns: ['Review'], items: [{ type: 'issue', repository: WHERE.repo, number: 214, title: 'Held card', body: 'Existing body.', labels: ['keep'], column: 'Review' }] };
  const fake = installed(board);
  seedRepository(fake, { pullRequests: [{ number: 301, head: 'rigger-214', sha: 'a'.repeat(40) }] });
  assert.deepEqual(await onPath(fake, () => reads().readIssue(214)), { number: 214, title: 'Held card', body: 'Existing body.', state: 'open', author: 'rigger-fake', labels: ['keep'] });
  const absent = installed(board);
  seedRepository(absent, { issues: [] });
  assert.equal(await onPath(absent, () => reads().readIssue(214)), null, 'explicit absence stays a negative fixture');
});

test('the real adapter reads cards, columns, fields and labels through the fake gh', async () => {
  const fake = installed({
    columns: ['Backlog', 'Ready', 'Coding', 'Review', 'Owner', 'Done'],
    fields: [{ name: 'Priority', options: ['P1', 'P0', 'P2'] }],
    labels: ['type:change', 'type:spec'],
    items: [
      { type: 'issue', repository: 'williacj/rigger', number: 214, title: 'A fake board', body: 'Why.', labels: ['type:change'], column: 'Ready', fieldValues: { Priority: 'P1' } },
      { type: 'issue', repository: 'williacj/rigger', number: 215, title: 'Reads', body: '', labels: [], column: 'Coding' },
    ],
  });

  const read = await onPath(fake, async () => {
    const side = readSide(BOARD, { emitter: UNKILLED });
    return { items: await side.readItems(), columns: await side.readColumns(), fields: await side.readFields(), labels: await side.readLabels() };
  });

  assert.deepEqual(read, {
    items: [
      { id: 'item-1', number: 214, title: 'A fake board', body: 'Why.', labels: ['type:change'], column: 'Ready' },
      { id: 'item-2', number: 215, title: 'Reads', body: '', labels: [], column: 'Coding' },
    ],
    columns: COLUMNS,
    fields: [{ name: 'Priority', options: ['P1', 'P0', 'P2'] }],
    labels: ['type:change', 'type:spec'],
  });
});

test('the fake gh opens, adds, moves, unlabels and closes one status issue', async () => {
  const fake = installed({ columns: ['Ready', 'Owner'] });
  const result = await onPath(fake, async () => {
    const repository = repositoryWriteSide(BOARD, { emitter: UNKILLED });
    const items = itemWriteSide(BOARD, { emitter: UNKILLED });
    const number = await repository.openIssue('Status', 'Host is down', 'rigger:status');
    const id = await items.addIssue(number, UNKILLED);
    await items.moveItem(id, 'Owner', UNKILLED);
    const labels = await repository.removeIssueLabel(number, 'rigger:status');
    const closed = await repository.closeIssue(number);
    return { number, id, labels, closed };
  });

  assert.deepEqual(result, { number: 1, id: 'item-1', labels: [], closed: { number: 1, state: 'closed' } });
  const board = await fake.model();
  assert.deepEqual((await board.operations.readItems()).map(({ id, repository, number, column }) => ({ id, repository, number, column })), [
    { id: 'item-1', repository: 'williacj/rigger', number: 1, column: 'Owner' },
  ]);
  assert.deepEqual(board.writes().map(({ operation }) => operation), ['addIssue', 'moveItem']);
});

test('the repository read answers a pull request mergeable state through the fake gh', async () => {
  const fake = installed();
  seedRepository(fake, { pullRequests: [{ number: 12, head: 'topic', sha: 'a'.repeat(40) }], mergeable: { 12: 'MERGEABLE' } });

  const state = await onPath(fake, () => repositoryReads(BOARD, { emitter: UNKILLED }).readMergeable(12));

  assert.equal(state, 'mergeable');
});

test('the repository read answers comment identity, author permission and edit, reading one author once', async () => {
  const fake = installed();
  seedRepository(fake, {
    pullRequests: [{ number: 12, head: 'topic', sha: 'a'.repeat(40), comments: [
      { id: 'IC_1', body: 'one', createdAt: '2026-10-09T10:00:00Z', author: { login: 'alex' }, lastEditedAt: null, includesCreatedEdit: false },
      { id: 'IC_2', body: 'two', createdAt: '2026-10-09T10:01:00Z', author: { login: 'alex' }, lastEditedAt: '2026-10-09T11:00:00Z', includesCreatedEdit: true },
    ] }],
    permissions: { alex: 'maintain' },
  });

  const comments = await onPath(fake, () => repositoryReads(BOARD, { emitter: UNKILLED }).readComments(12));

  assert.deepEqual(comments, [
    { body: 'one', createdAt: '2026-10-09T10:00:00Z', id: 'IC_1', author: 'alex', permission: 'maintain', edited: false },
    { body: 'two', createdAt: '2026-10-09T10:01:00Z', id: 'IC_2', author: 'alex', permission: 'maintain', edited: true },
  ]);
  assert.equal(fake.sent().filter((args) => args[1]?.includes('/collaborators/alex/permission')).length, 1);
});

test('the fake gh reads a card issue’s comments separately from its pull request comments', async () => {
  const fake = installed();
  seedRepository(fake, {
    issues: [{ number: 12, comments: [{ body: 'Issue note', createdAt: '2026-10-09T10:00:00Z', author: { login: 'alex' } }] }],
    pullRequests: [{ number: 21, head: 'rigger-12', sha: 'a'.repeat(40), comments: [{ body: 'Pull note' }] }],
    permissions: { alex: 'maintain' },
  });

  const comments = await onPath(fake, () => repositoryReads(BOARD, { emitter: UNKILLED }).readIssueComments(12));

  assert.deepEqual(comments, [{ body: 'Issue note', createdAt: '2026-10-09T10:00:00Z', id: 'IC_12_1', author: 'alex', permission: 'maintain', edited: false }]);
  assert.deepEqual(forgeHeld(fake).repository.pullRequests[0].comments, [{ body: 'Pull note' }]);
});

test('a completed successful check run answers passed through the fake forge', async () => {
  const fake = installed();
  const sha = 'a'.repeat(40);
  seedRepository(fake, { checks: { [sha]: [{ name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } }] } });

  const states = await onPath(fake, () => repositoryReads(BOARD, { emitter: UNKILLED }).readCheckStates(sha, [{ context: 'ci', integration_id: 15368 }]));

  assert.deepEqual(states, { ci: { state: 'passed', creator: null } });
});

test('active ruleset checks answer as the branch effective rules through the fake forge', async () => {
  const fake = installed();
  seedRepository(fake, { rules: { main: [{ type: 'required_status_checks', enforcement: 'active', parameters: { required_status_checks: [{ context: 'ci', integration_id: 15368 }] } }] } });

  const rules = await onPath(fake, () => repositoryReads(BOARD, { emitter: UNKILLED }).readEffectiveRules('main'));

  assert.deepEqual(rules, [{ context: 'ci', integration_id: 15368 }]);
});

test('repository-write merges a pull request at the handed head by merge commit', async () => {
  const fake = installed();
  const sha = 'a'.repeat(40);
  seedRepository(fake, { mainSha: 'b'.repeat(40), pullRequests: [{ number: 12, head: 'topic', sha }] });

  const answer = await onPath(fake, () => repositoryWriteSide(BOARD, { emitter: UNKILLED }).mergePullRequest(12, sha));

  assert.deepEqual(answer, { outcome: 'merged', sha: 'm'.repeat(40) });
  const held = JSON.parse(readFileSync(join(dirname(fake.gh), 'board.json'), 'utf8')).repository;
  assert.equal(held.mainSha, 'm'.repeat(40));
  assert.equal(held.pullRequests[0].merged, true);
  assert.deepEqual(fake.sent().find((args) => args[1]?.endsWith('/merge')), ['api', 'repos/williacj/rigger/pulls/12/merge', '-X', 'PUT', '-f', `sha=${sha}`, '-f', 'merge_method=merge']);
});

test('the fake gh answers a board past one page, and its drafts, pull requests and other repositories\' issues, as GitHub does', async () => {
  // A hundred and one issues span two of the pages the adapter asks for, and the three items that
  // are not cards reach the adapter as GitHub answers them, which is what it leaves out.
  const issues = Array.from({ length: 101 }, (_, i) => ({ type: 'issue', repository: 'williacj/rigger', number: i + 1, title: `Card ${i + 1}`, column: 'Ready' }));
  const fake = installed({
    columns: ['Ready'],
    labels: Array.from({ length: 101 }, (_, i) => `label-${i + 1}`),
    items: [
      { type: 'draftIssue', title: 'A thought', column: 'Ready' },
      { type: 'pullRequest', repository: 'williacj/rigger', number: 900, title: 'A PR', column: 'Ready' },
      { type: 'issue', repository: 'williacj/elsewhere', number: 7, title: 'Theirs', column: 'Ready' },
      ...issues,
    ],
  });

  const { cards, labels } = await onPath(fake, async () => ({ cards: await readSide(BOARD, { emitter: UNKILLED }).readItems(), labels: await readSide(BOARD, { emitter: UNKILLED }).readLabels() }));

  assert.deepEqual(cards.map((card) => card.number), issues.map((issue) => issue.number));
  assert.equal(cards[0].id, 'item-4');
  assert.equal(labels.length, 101);
  assert.equal(labels.at(-1), 'label-101');
});

/**
 * The card read's facts, read off the model directly: its items that are issues in `repo`, in the
 * model's order, each with the six facts the adapter's card read returns. A card holding no
 * body or labels holds them empty.
 */
async function cardsOf(model, repo) {
  return (await model.operations.readItems())
    .filter((item) => item.type === 'issue' && item.repository === repo)
    .map(({ id, number, title, body = '', labels = [], column }) => ({ id, number, title, body, labels, column }));
}

test("the adapter's card read through the fake gh returns exactly the model's issues from the configured repository, in its order, with their six facts", async () => {
  // Three of this repository's issues in three columns, with a draft, a pull request and another
  // repository's issue among them, so a fake presenting any item as this repository's issue, or
  // answering in another order, gives the adapter a card the model does not hold as one.
  const fake = installed({
    columns: ['Backlog', 'Ready', 'Coding', 'Review', 'Owner', 'Done'],
    fields: [{ name: 'Priority', options: ['P0', 'P1'] }],
    items: [
      { type: 'issue', repository: 'williacj/rigger', number: 215, title: 'Reads', body: '## Acceptance\n\n- "Quoted", and \\ escaped.', labels: ['type:change', 'size:s'], column: 'Coding', fieldValues: { Priority: 'P0' } },
      { type: 'draftIssue', title: 'A thought', column: 'Ready' },
      { type: 'issue', repository: 'williacj/rigger', number: 214, title: 'A fake board', body: 'Why.', labels: ['type:change'], column: 'Ready' },
      { type: 'pullRequest', repository: 'williacj/rigger', number: 275, title: 'A PR', column: 'Review' },
      { type: 'issue', repository: 'williacj/elsewhere', number: 7, title: 'Theirs', column: 'Ready' },
      { type: 'issue', repository: 'williacj/rigger', number: 223, title: 'A fake gh', body: '', labels: [], column: 'Done' },
    ],
  });
  const expected = await cardsOf(await fake.model(), 'williacj/rigger');
  // The projection is not empty and not the whole board, so the comparison below is not vacuous.
  assert.deepEqual(expected.map((card) => card.number), [215, 214, 223]);

  const cards = await onPath(fake, () => readSide(BOARD, { emitter: UNKILLED }).readItems());

  assert.deepEqual(cards, expected);
});

test("the adapter's column read through the fake gh returns each declared key mapped to its display name, beside a column the config does not declare", async () => {
  const columns = ['Backlog', ...Object.values(COLUMNS), 'Archive'];
  const fake = installed({ columns });
  // Read off the model: every declared display name is one of its columns, and two are not declared.
  const held = await (await fake.model()).operations.readColumns();
  assert.deepEqual(held, columns);
  assert.deepEqual(held.filter((name) => !Object.values(COLUMNS).includes(name)), ['Backlog', 'Archive']);

  const read = await onPath(fake, () => readSide(BOARD, { emitter: UNKILLED }).readColumns());

  assert.deepEqual(read, { ready: 'Ready', coding: 'Coding', review: 'Review', owner: 'Owner', done: 'Done' });
});

test("the adapter's column read through the fake gh fails, naming the key and display name of the declared column the model lacks", async () => {
  // `Owner` is declared and the model does not hold it; `Needs Owner` is a column the config never names.
  const fake = installed({ columns: ['Ready', 'Coding', 'Review', 'Needs Owner', 'Done'] });
  assert.ok(!(await (await fake.model()).operations.readColumns()).includes('Owner'));

  await onPath(fake, () =>
    assert.rejects(readSide(BOARD, { emitter: UNKILLED }).readColumns(), (error) => {
      assert.ok(error.message.includes('owner (Owner)'), error.message);
      assert.ok(!/\bready\b|\bcoding\b|\breview\b|\bdone\b/.test(error.message), `a column the model holds is named: ${error.message}`);
      return true;
    }),
  );
});

test("each write the real adapter issues through the fake gh appears in the fake board's write record, in order", async () => {
  const fake = installed({
    columns: ['Ready', 'Coding'],
    items: [
      { type: 'issue', repository: 'williacj/rigger', number: 214, title: 'Moved', column: 'Ready' },
      { type: 'issue', repository: 'williacj/rigger', number: 215, title: 'Left', column: 'Ready' },
    ],
  });

  await onPath(fake, async () => {
    await itemWriteSide(BOARD).moveItem('item-1', 'Coding', UNKILLED);
    await schemaWriteSide(BOARD, { emitter: UNKILLED }).createField('Priority', ['High', 'Low']);
    await schemaWriteSide(BOARD, { emitter: UNKILLED }).createColumn('Owner');
    await schemaWriteSide(BOARD, { emitter: UNKILLED }).createLabel('type:change');
  });

  const model = await fake.model();
  assert.deepEqual(model.writes(), [
    { operation: 'moveItem', args: ['item-1', 'Coding'] },
    { operation: 'createField', args: ['Priority', ['High', 'Low']] },
    { operation: 'createColumn', args: ['Owner'] },
    { operation: 'createLabel', args: ['type:change'] },
  ]);
  assert.deepEqual((await model.operations.readItems()).map((item) => item.column), ['Coding', 'Ready']);
  assert.deepEqual(await model.operations.readColumns(), ['Ready', 'Coding', 'Owner']);
});

test('adding a column through the fake gh keeps every card in its column, and a card can then be moved to the new one', async () => {
  const fake = installed({
    columns: ['Ready', 'Coding', 'Review'],
    items: [
      { type: 'issue', repository: 'williacj/rigger', number: 214, title: 'One', column: 'Ready' },
      { type: 'issue', repository: 'williacj/rigger', number: 215, title: 'Two', column: 'Coding' },
      { type: 'issue', repository: 'williacj/rigger', number: 216, title: 'Three', column: 'Review' },
    ],
  });

  const { before, after } = await onPath(fake, async () => {
    const read = async () => (await readSide(BOARD, { emitter: UNKILLED }).readItems()).map(({ number, column }) => [number, column]);
    const held = await read();
    await schemaWriteSide(BOARD, { emitter: UNKILLED }).createColumn('Owner');
    await itemWriteSide(BOARD).moveItem('item-3', 'Owner', UNKILLED);
    return { before: held, after: await read() };
  });

  assert.deepEqual(before, [[214, 'Ready'], [215, 'Coding'], [216, 'Review']]);
  assert.deepEqual(after, [[214, 'Ready'], [215, 'Coding'], [216, 'Owner']]);
});

test('the fake gh does not model an options write that leaves out a held option or its id, and changes nothing', () => {
  // The schema-write runner refuses these before they are sent, so a real adapter never sends
  // one. Way C cleared every item's column on GitHub, which the fake board has no way to hold, so
  // the fake gh fails rather than answer as if the write were harmless.
  const fake = installed({ columns: ['Ready', 'Coding'] });
  const wayC = 'mutation { updateProjectV2Field(input: {fieldId: "PVTSSF_Status", singleSelectOptions: [{name: "Ready", color: GRAY, description: ""}, {name: "Coding", color: GRAY, description: ""}, {name: "Owner", color: GRAY, description: ""}]}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }';

  const said = spawnSync(fake.gh, ['api', 'graphql', '-f', `query=${wayC}`], { encoding: 'utf8', env: gitEnvironment() });

  assert.notEqual(said.status, 0);
  assert.match(said.stderr, /does not model/);
  assert.equal(said.stdout, '');
});

test('the fake gh does not model an options write that changes a held option\'s name, colour or description, or adds none', async () => {
  // Way B echoes every held option as the field holds it, which the fake answers as the neutral
  // grey with no description, and adds one. Anything else would change the board in a way the
  // fake board cannot hold, so the fake gh fails rather than answer it as a harmless add.
  const fake = installed({ columns: ['Ready', 'Coding'] });
  const update = (ready) => `mutation { updateProjectV2Field(input: {fieldId: "PVTSSF_Status", singleSelectOptions: [${ready}, {id: "option-1", name: "Coding", color: GRAY, description: ""}, {name: "Owner", color: GRAY, description: ""}]}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }`;
  const changed = [
    update('{id: "option-0", name: "Queued", color: GRAY, description: ""}'),
    update('{id: "option-0", name: "Ready", color: RED, description: ""}'),
    update('{id: "option-0", name: "Ready", color: GRAY, description: "Waiting"}'),
    update('{id: "option-0", name: "Ready", color: GRAY, description: ""}').replace(', {name: "Owner", color: GRAY, description: ""}', ''),
  ];
  // The way B request itself, which differs from each above only in what they change, is answered.
  const wayB = update('{id: "option-0", name: "Ready", color: GRAY, description: ""}');

  for (const document of changed) {
    assert.notEqual(document, wayB);
    const said = spawnSync(fake.gh, ['api', 'graphql', '-f', `query=${document}`], { encoding: 'utf8', env: gitEnvironment() });
    assert.notEqual(said.status, 0, document);
    assert.match(said.stderr, /does not model/);
    assert.equal(said.stdout, '');
  }
  assert.deepEqual(await (await fake.model()).operations.readColumns(), ['Ready', 'Coding']);

  const said = spawnSync(fake.gh, ['api', 'graphql', '-f', `query=${wayB}`], { encoding: 'utf8', env: gitEnvironment() });
  assert.equal(said.status, 0, said.stderr);
  assert.deepEqual(await (await fake.model()).operations.readColumns(), ['Ready', 'Coding', 'Owner']);
});

/**
 * The tests of #215 (M1-02), the board reads; of #216 (M1-03), the adapter's sides and runners;
 * of #284, the board each operation addresses; of #217 (M1-29), adding a column, which are among
 * the three before it; of #224 (M1-24), the priority read, whose recorded-answer tests are among
 * the board reads'; and of #289, the report of the other repositories a board holds.
 */
const ADAPTER_TESTS = ['forge-read.test.mjs', 'forge-adapter.test.mjs', 'forge-runners.test.mjs', 'forge-board-owner.test.mjs', 'forge-priority.test.mjs', 'forge-board-sharing.test.mjs'];
ADAPTER_TESTS.push('acceptance-history.test.mjs');
ADAPTER_TESTS.push('settings-write.test.mjs');

/**
 * The arguments of every `gh` request the forge adapter issues while `file` runs, recorded by
 * running it under `gh-recording.mjs`, which writes what it recorded to the path it is given.
 */
function commandsIssuedBy(file, requested = false) {
  // Only an explicit boolean selects a control; Array.flatMap supplies an index.
  const selected = requested === true;
  const target = 'P2-S control: real then fake gh runs the live method and body probe through real gh';
  const into = join(temporaryDirectory('rigger-gh-recording-'), 'requests.json');
  // Run as a test run of its own: a child inheriting `NODE_TEST_CONTEXT` reports to this run's
  // runner instead, in a form only that runner reads.
  const { NODE_TEST_CONTEXT, ...env } = gitEnvironment();
  if (selected) env.C755_TRACE = '1';
  const selection = selected ? ['--test-name-pattern=^' + target + '$'] : [];
  const run = spawnSync(process.execPath, ['--import', join(HERE, 'gh-recording.mjs'), '--test-reporter=tap', ...selection, join(HERE, file), into], {
    encoding: 'utf8',
    env,
  });
  if (process.env.C755_TRACE && file === 'forge-runners.test.mjs') process.stderr.write(run.stdout + run.stderr);
  const passed = Number(/^# pass (\d+)$/m.exec(run.stdout)?.[1] ?? 0);
  if (selected) {
    const failed = Number(/^# fail (\d+)$/m.exec(run.stdout)?.[1] ?? 0);
    const cells = run.stderr.split('\n')
      .filter((line) => line.startsWith('C755_TRACE '))
      .map((line) => JSON.parse(line.slice('C755_TRACE '.length)))
      .filter(({ stage }) => stage === 'cell-start');
    assert.equal(cells.length, 1, 'the recorder control must execute exactly one native cell');
    assert.deepEqual(cells[0].entries, ['R', 'F'], 'the recorder selected a different native fixture');
    assert.equal(passed + failed, 1, 'the recorder control must execute exactly one test body');
    assert.match(run.stdout, new RegExp('^(?:not )?ok \\d+ - ' + target + '$', 'm'), 'the selected P2-S target did not execute without a skip');
  }
  assert.ok(run.status === 0 && passed > 0, `${file} did not run and pass while it was recorded:\n${run.stdout}${run.stderr}`);
  return JSON.parse(readFileSync(into, 'utf8'));
}

/** Makes the recorder's target child observe one controlled P2 transition. */
function withTargetControl(control, use) {
  const held = process.env.C755_HOOK_CONTROL;
  process.env.C755_HOOK_CONTROL = control;
  try {
    return use();
  } finally {
    if (held === undefined) delete process.env.C755_HOOK_CONTROL;
    else process.env.C755_HOOK_CONTROL = held;
  }
}

/** The recorder's direct-suite PATH has no fixture gh beyond the suite's refusing entry. */
function hasInstalledGh() {
  return process.env.PATH.split(delimiter).some((entry) => {
    if (entry === process.env.RIGGER_REFUSING_GH_DIR) return false;
    try {
      accessSync(join(entry || '.', 'gh'), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

test('E-C P2-A4m: the recorder sees the target-file failure caused by selected gh loss', (t) => {
  if (!hasInstalledGh()) return t.skip('no installed real gh available for the recorder control');
  assert.throws(() => withTargetControl('missing', () => commandsIssuedBy('forge-runners.test.mjs', true)), (error) => {
    assert.match(error.message, /forge-runners\.test\.mjs did not run and pass while it was recorded/);
    assert.match(error.message, /P2-S control/);
    assert.match(error.message, /ENOENT/);
    return true;
  });
});

test('E-C P2-A4r: the recorder keeps its target green after a resolver-only change', (t) => {
  if (!hasInstalledGh()) return t.skip('no installed real gh available for the recorder control');
  withTargetControl('resolver', () => commandsIssuedBy('forge-runners.test.mjs', true));
});

test('E-C P1/P2/P3-A1: the unforced recorder observes a passing target file', (t) => {
  if (!hasInstalledGh()) return t.skip('no installed real gh available for the recorder control');
  commandsIssuedBy('forge-runners.test.mjs', true);
});

test('the fake gh and adapter command inventories agree except the refused unflagged diff, which the adapter never issues', (t) => {
  if (!hasInstalledGh()) return t.skip('no installed real gh available for the recorder control');
  // Recorded rather than listed: each file runs as it does in the suite, and every request the
  // adapter's read, item-write and schema-write sides hand a runner is kept, with the item-write
  // runner's own read. A runner sends every request as `gh` (`R-SAFE-11`), so a request is its
  // arguments. What a test hands a runner itself is the test's command, not the adapter's, and
  // is not recorded.
  const issued = new Set(ADAPTER_TESTS.flatMap(commandsIssuedBy).map(commandOf));
  assert.ok(issued.size >= 5, `only ${issued.size} commands were recorded, so the recording read the wrong thing`);

  const unflaggedDiff = commandOf(['api', 'repos/_/_/pulls/_', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff']);
  assert.equal(issued.has(unflaggedDiff), false, 'the adapter never issues the unflagged diff form real gh refuses');

  assert.deepEqual([...issued].filter((command) => !ANSWERED.includes(command)), [], 'the adapter issues a command the fake gh does not answer');
  // The fake keeps the unflagged form only to model real gh's escape refusal, which the adapter must never trigger.
  assert.deepEqual(ANSWERED.filter((command) => command !== unflaggedDiff && !issued.has(command)), [], 'the fake gh answers a command the adapter never issues');
});

test('no file under src/ names the fake gh or its recording, and the fake gh reads no environment variable', () => {
  // Nothing selects the fake but `PATH`, which the test sets (ruling 1, U9). The pattern is
  // checked against this file first, which names both, so it cannot pass having matched nothing.
  const namesFake = /fake-gh|fake `?gh|gh-recording/;
  assert.match(readFileSync(fileURLToPath(import.meta.url), 'utf8'), namesFake);

  const src = join(HERE, '..', 'src');
  const files = readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name));
  assert.ok(files.length > 0, 'found no file under src/, so it could have found no mention');
  assert.deepEqual(files.filter((file) => namesFake.test(readFileSync(file, 'utf8'))), []);

  assert.doesNotMatch(readFileSync(join(HERE, 'fake-gh.mjs'), 'utf8'), /process\.env|\benv\b/);
});

test('a schema write whose option colour is no value of the enum is refused at the schema-write side, and the fake gh is run with nothing', async () => {
  // The runner's own spawn, not a stand-in: the fake gh on PATH records every command it is run
  // with, so a write refused only after it went, or after a read went ahead of it, shows here.
  const fake = installed({ columns: ['Ready'] });
  const create = (colour) => `mutation { createProjectV2Field(input: {projectId: "PVT_fake", dataType: SINGLE_SELECT, name: "Priority", singleSelectOptions: [{name: "High", color: ${colour}, description: ""}]}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }`;
  const add = (colour) => `mutation { updateProjectV2Field(input: {fieldId: "PVTSSF_Status", singleSelectOptions: [{id: "option-0", name: "Ready", color: GRAY, description: ""}, {name: "Owner", color: ${colour}, description: ""}]}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }`;

  await onPath(fake, async () => {
    for (const colour of ['null', '5', 'true', 'NOT_A_COLOUR', '"GRAY"', 'gray']) {
      for (const document of [create(colour), add(colour)]) {
        await assert.rejects(schemaWriteRunner(['api', 'graphql', '-f', `query=${document}`], { emitter: UNKILLED }), /color/, document);
      }
    }
  });

  assert.deepEqual(fake.sent(), []);
  assert.deepEqual((await fake.model()).writes(), []);
});

test('given a gh command it does not model, the fake gh exits non-zero and prints the command', () => {
  const fake = installed({ columns: ['Ready'] });
  const unmodelled = [
    ['issue', 'close', '214'],
    ['auth', 'status'],
    ['api', 'graphql', '-f', 'query=query { viewer { login } }'],
    ['api', 'repos/williacj/rigger/labels', '-X', 'GET'],
  ];

  for (const args of unmodelled) {
    // Spawned as the forge runners spawn `gh`, in the environment a git child is given.
    const said = spawnSync(fake.gh, args, { encoding: 'utf8', env: gitEnvironment() });

    assert.notEqual(said.status, 0, `the fake gh answered ${args.join(' ')}`);
    assert.ok(said.stderr.includes(`gh ${args.join(' ')}`), `the fake gh did not print the command: ${said.stderr}`);
    assert.equal(said.stdout, '');
  }
});

test('given a board owner, the fake gh holds its board under that owner and answers no board under the repository\'s owner', async () => {
  const fake = installFakeGh(temporaryDirectory('rigger-fake-gh-'), { ...WHERE, owner: 'octo-org', board: { columns: Object.values(COLUMNS) } });

  const declared = await onPath(fake, () => readSide({ ...BOARD, owner: 'octo-org' }, { emitter: UNKILLED }).readColumns());
  assert.deepEqual(declared, COLUMNS);

  await onPath(fake, () =>
    assert.rejects(readSide(BOARD, { emitter: UNKILLED }).readColumns(), (error) => {
      assert.ok(error.message.includes('Could not resolve to a ProjectV2 with the number 6'), error.message);
      return true;
    }),
  );
});

/** A head commit a seeded pull request is given, distinct for each `n`. */
const sha = (n) => String(n).padStart(40, 'a');

/** The repository reads, pointed at the board the fake `gh` holds, sent through its runner's own spawn. */
const reads = () => repositoryReads(BOARD, { emitter: UNKILLED });

test('the in-process fake appends card-issue comments and PR-backed issue comments while keeping writes off its read side', async () => {
  const fake = createFakeRepository({
    issues: [{ number: 214, comments: [{ body: 'Earlier issue comment' }] }],
    pullRequests: [{ number: 301, head: 'topic', sha: sha(301), comments: [{ body: 'Earlier PR comment' }] }],
  });
  const body = 'Owner input\n$(printf remains-data)';

  await fake.postIssueComment(214, body);
  await fake.postIssueComment(301, body);

  assert.deepEqual(fake.held().issues[0].comments.map((comment) => comment.body), ['Earlier issue comment', body]);
  assert.deepEqual(fake.held().pullRequests[0].comments.map((comment) => comment.body), ['Earlier PR comment', body]);
  assert.equal(Object.hasOwn(fake.operations, 'postIssueComment'), false);
});

test('the in-process fake adds one issue label without replacing or duplicating existing labels', async () => {
  for (const labels of [[], ['existing'], ['existing', 'customer:publish']]) {
    const fake = createFakeRepository({ issues: [{ number: 214, labels }] });
    const expected = labels.includes('customer:publish') ? labels : [...labels, 'customer:publish'];

    assert.deepEqual(await fake.addIssueLabel(214, 'customer:publish'), expected.map((name) => ({ name })));
    assert.deepEqual(fake.held().issues[0].labels, expected);
    assert.equal(Object.hasOwn(fake.operations, 'addIssueLabel'), false);
  }
  const fake = createFakeRepository({ pullRequests: [{ number: 301, head: 'topic', sha: sha(301), labels: ['existing'] }] });
  assert.deepEqual(await fake.addIssueLabel(301, 'customer:publish'), [{ name: 'existing' }, { name: 'customer:publish' }]);
});

/** The cards a board holds for the repository tests below. */
const CARDS = [
  { type: 'issue', repository: 'williacj/rigger', number: 214, title: 'One', column: 'Review' },
  { type: 'issue', repository: 'williacj/rigger', number: 215, title: 'Two', column: 'Coding' },
];

test("a fake gh seeded with nothing answers no branch and no pull request for any card, and no pull request's comments", async () => {
  const fake = installed({ columns: ['Coding', 'Review'], items: CARDS });

  await onPath(fake, async () => {
    for (const { number } of CARDS) {
      assert.deepEqual(await reads().readPullRequests(`rigger-${number}`), { open: [], merged: [], closed: [] });
    }
    assert.deepEqual(await reads().readBranches(['rigger-214', 'rigger-215']), { 'rigger-214': false, 'rigger-215': false });
    await assert.rejects(reads().readComments(1), /Could not resolve to a PullRequest with the number of 1/);
  });
});

test("the repository reads through the fake gh answer a card's seeded branch, and its open and merged pull requests", async () => {
  const fake = installed({ columns: ['Coding', 'Review'], items: CARDS });
  seedRepository(fake, {
    branches: ['rigger-214'],
    pullRequests: [
      { number: 301, head: 'rigger-214', sha: sha(301) },
      { number: 302, head: 'rigger-214', sha: sha(302), base: 'release' },
      { number: 299, head: 'rigger-215', sha: sha(299), merged: true },
      { number: 303, head: 'rigger-214', sha: sha(303), from: 'someone/rigger' },
    ],
  });

  await onPath(fake, async () => {
    assert.deepEqual(await reads().readPullRequests('rigger-214'), { open: [{ number: 301, head: sha(301), base: 'main' }, { number: 302, head: sha(302), base: 'release' }], merged: [], closed: [] });
    assert.deepEqual(await reads().readPullRequests('rigger-215'), { open: [], merged: [{ number: 299, head: sha(299), base: 'main' }], closed: [] });
    assert.deepEqual(await reads().readBranches(['rigger-214', 'rigger-215']), { 'rigger-214': true, 'rigger-215': false });
  });
});

test("the repository reads through the fake gh answer a seeded pull request's diff byte for byte, its merge base, and its comments across pages", async () => {
  const diff = 'diff --git a/a.txt b/a.txt\n--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-é\n+"\\\n\\ No newline at end of file';
  const comments = Array.from({ length: 101 }, (_, i) => ({ body: `Finding ${i}`, createdAt: '2026-10-01T09:30:00Z' }));
  const fake = installed({ columns: ['Review'], items: CARDS });
  seedRepository(fake, { pullRequests: [{ number: 301, head: 'rigger-214', sha: sha(301), diff, mergeBase: sha(1), comments }] });

  await onPath(fake, async () => {
    assert.equal(Buffer.compare(Buffer.from(await reads().readDiff(301)), Buffer.from(diff)), 0);
    assert.deepEqual(await reads().readMergeBase(301), { base: 'main', head: sha(301), mergeBase: sha(1) });
    assert.deepEqual((await reads().readComments(301)).map(({ body, createdAt }) => ({ body, createdAt })), comments);
  });
});

test('a diff the fake gh declines to serve is rejected by the repository read, naming the pull request and the reason', async () => {
  const fake = installed({ columns: ['Review'], items: CARDS });
  seedRepository(fake, { pullRequests: [{ number: 301, head: 'rigger-214', sha: sha(301), declined: 'Sorry, the diff exceeded the maximum number of lines (20000)' }] });

  await onPath(fake, () => assert.rejects(reads().readDiff(301), /pull request #301.*Sorry, the diff exceeded the maximum number of lines \(20000\) \(HTTP 406\)/));
  await onPath(fake, () => assert.rejects(reads().readDiff(302), /pull request #302.*Not Found \(HTTP 404\)/));
});

test('the fake gh and the fake repository serve the comparison of a held merge base and head, refuse a scripted one, and hold no other', async () => {
  const diff = 'diff --git a/a.txt b/a.txt\n+\x1b\n';
  const [base, head] = ['b'.repeat(40), 'a'.repeat(40)];
  const held = { pullRequests: [{ number: 301, head: 'rigger-7', sha: head, diff, mergeBase: base }] };
  const refused = { pullRequests: [{ ...held.pullRequests[0], comparisonDeclined: 'too large' }] };
  const through = (facts) => repositoryReads(BOARD, { send: forgeWithDiff(diff, facts).send });

  for (const [serving, refusing] of [[through(), through({ comparisonDeclined: 'too large' })], [createFakeRepository(held).operations, createFakeRepository(refused).operations]]) {
    assert.equal(await serving.readComparisonDiff(base, head), diff);
    await assert.rejects(refusing.readComparisonDiff(base, head), /too large/);
    await assert.rejects(serving.readComparisonDiff(head, base), /404|holds no comparison/);
  }
});

test("the fake repository's reads are exactly the repository read side's, compared both ways", () => {
  // In-process worlds stand the fake repository in for the read side, so each must offer what the other does.
  const fake = Object.keys(createFakeRepository().operations);
  const adapter = Object.keys(repositoryReads(BOARD));

  assert.ok(fake.length > 0);
  assert.deepEqual(adapter.filter((name) => !fake.includes(name)), []);
  assert.deepEqual(fake.filter((name) => !adapter.includes(name)), []);
});

test('the fake repository answers in process what the fake gh answers for the same seed', async () => {
  // The four reads of #725 read the default branch and a file from the test's origin, and name
  // this repository as a pull request's head repository, so the seed carries both.
  const { origin } = clonedFromOrigin(temporaryDirectory('rigger-fake-gh-origin-'));
  const main = gitIn(origin, 'rev-parse', 'refs/heads/main').trim();
  const seed = {
    branches: ['rigger-214'],
    pullRequests: [{ number: 301, head: 'rigger-214', sha: sha(301), diff: 'd', mergeBase: sha(1), body: 'What and why.', comments: [{ body: 'x', createdAt: '2026-10-01T09:30:00Z' }] }, { number: 299, head: 'rigger-214', sha: sha(299), merged: true }],
    issues: [{ number: 214, body: 'Why.', labels: ['type:change', 'area:forge'] }, { number: 216, body: '', labels: [], repository: 'someone/elsewhere' }],
    origin,
    repo: WHERE.repo,
  };
  const fake = installed({ columns: ['Review'], items: CARDS });
  seedRepository(fake, seed);
  const calls = [['readPullRequests', 'rigger-214'], ['readBranches', ['rigger-214', 'rigger-216']], ['readDiff', 301], ['readMergeBase', 301], ['readPullRequestBody', 301], ['readPullRequestBody', 299], ['readComments', 301], ['readDefaultBranch'], ['readIssue', 214], ['readIssue', 216], ['readIssue', 301], ['readPullRequestByNumber', 301], ['readPullRequestByNumber', 299], ['readFileAt', main, 'README'], ['readFileAt', main, 'absent.txt']];
  calls.push(['readIssueComments', 214]);

  const { operations } = createFakeRepository(seed);
  for (const [name, ...args] of calls) {
    assert.deepEqual(await onPath(fake, () => reads()[name](...args)), await operations[name](...args), name);
  }
});

test('the agent commands the fake gh answers are gh pr create, comment, view and diff, and none is among the adapter commands it answers', () => {
  assert.deepEqual([...AGENT_ANSWERED].sort(), ['comment', 'create', 'diff', 'view']);
  assert.deepEqual(ANSWERED.filter((command) => command.startsWith('gh pr ')), []);
});

/**
 * A fake `gh` over a local `origin` holding `main` and a branch `rigger-214` one commit past it,
 * with a clone checked out on that branch, where an agent would run `gh`.
 */
function withPushedBranch() {
  const { origin, repository } = clonedFromOrigin(temporaryDirectory('rigger-fake-gh-origin-'));
  gitIn(repository, 'switch', '--quiet', '-c', 'rigger-214');
  writeFileSync(join(repository, 'README'), 'two\n');
  gitIn(repository, 'commit', '--quiet', '-am', 'Two');
  gitIn(repository, 'push', '--quiet', 'origin', 'rigger-214');
  const fake = installFakeGh(temporaryDirectory('rigger-fake-gh-'), { ...WHERE, board: { columns: ['Review'], items: CARDS }, origin });
  const ran = (...args) => spawnSync(fake.gh, args, { encoding: 'utf8', cwd: repository, env: gitEnvironment() });
  return { origin, repository, fake, ran, head: gitIn(repository, 'rev-parse', 'HEAD').trim(), main: gitIn(repository, 'rev-parse', 'main').trim() };
}

test("gh pr create on the fake gh opens a pull request from a branch the local origin holds, at that branch's head, which the repository reads then see", async () => {
  const { fake, ran, head, main, origin } = withPushedBranch();

  const said = ran('pr', 'create', '--title', 'Two', '--body', 'Why.');

  assert.equal(said.status, 0, said.stderr);
  assert.equal(said.stdout, 'https://github.com/williacj/rigger/pull/216\n');
  const expectedDiff = gitIn(origin, 'diff', main, head);
  await onPath(fake, async () => {
    assert.deepEqual(await reads().readPullRequests('rigger-214'), { open: [{ number: 216, head, base: 'main' }], merged: [], closed: [] });
    assert.deepEqual(await reads().readBranches(['rigger-214', 'main', 'rigger-215']), { 'rigger-214': true, main: true, 'rigger-215': false });
    assert.equal(await reads().readDiff(216), expectedDiff);
    assert.deepEqual(await reads().readMergeBase(216), { base: 'main', head, mergeBase: main });
  });
  assert.ok(expectedDiff.includes('+two'), expectedDiff);
});

test('gh pr create on the fake gh refuses a branch the local origin does not hold, and a second pull request from the same branch, and opens nothing', async () => {
  const { fake, ran } = withPushedBranch();

  const unpushed = ran('pr', 'create', '--head', 'rigger-215', '--title', 'T', '--body', 'B');
  assert.notEqual(unpushed.status, 0);
  assert.match(unpushed.stderr, /push/);
  assert.equal(ran('pr', 'create', '--title', 'T', '--body', 'B').status, 0);
  const twice = ran('pr', 'create', '--head', 'rigger-214', '--title', 'T', '--body', 'B');
  assert.notEqual(twice.status, 0);
  assert.match(twice.stderr, /already exists/);

  await onPath(fake, async () => {
    assert.deepEqual((await reads().readPullRequests('rigger-214')).open.map(({ number }) => number), [216]);
    assert.deepEqual(await reads().readPullRequests('rigger-215'), { open: [], merged: [], closed: [] });
  });
});

test("gh pr comment on the fake gh records the comment, which the repository read then answers with its time", async () => {
  const { fake, ran } = withPushedBranch();
  ran('pr', 'create', '--title', 'T', '--body', 'B');
  const before = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  const by = ran('pr', 'comment', '216', '--body', '## Findings\n\n- None.');
  const current = ran('pr', 'comment', '--body-file', '-', '--repo', 'williacj/rigger');

  assert.equal(by.status, 0, by.stderr);
  assert.equal(by.stdout, 'https://github.com/williacj/rigger/pull/216#issuecomment-1\n');
  assert.equal(current.status, 0, current.stderr);
  const comments = await onPath(fake, () => reads().readComments(216));
  assert.deepEqual(comments.map(({ body }) => body), ['## Findings\n\n- None.', '']);
  for (const { createdAt } of comments) {
    assert.match(createdAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    assert.ok(createdAt >= before, `${createdAt} is before the comment was made`);
  }
});

test('gh pr view and gh pr diff on the fake gh print a pull request as gh prints it to a reader that is not a terminal', async () => {
  const { ran, head, origin, main } = withPushedBranch();
  ran('pr', 'create', '--title', 'Two', '--body', 'Why.');

  const viewed = ran('pr', 'view', '216');
  const json = ran('pr', 'view', 'rigger-214', '--json', 'state,number,headRefOid');
  const diff = ran('pr', 'diff');

  assert.equal(viewed.status, 0, viewed.stderr);
  assert.equal(viewed.stdout, 'title:\tTwo\nstate:\tOPEN\nauthor:\trigger-fake\nlabels:\t\nassignees:\t\nreviewers:\t\nprojects:\t\nmilestone:\t\nnumber:\t216\nurl:\thttps://github.com/williacj/rigger/pull/216\nadditions:\t1\ndeletions:\t1\nauto-merge:\tdisabled\n--\nWhy.\n');
  assert.equal(json.stdout, `{"headRefOid":"${head}","number":216,"state":"OPEN"}\n`);
  assert.equal(ran('pr', 'view', 'https://github.com/williacj/rigger/pull/216', '--json', 'number').stdout, '{"number":216}\n');
  assert.equal(diff.stdout, gitIn(origin, 'diff', main, head));
  const missing = ran('pr', 'view', '999');
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Could not resolve to a PullRequest with the number of 999/);
});

test('an agent command the fake gh does not model fails, printing itself, and changes nothing', async () => {
  const { fake, ran } = withPushedBranch();
  for (const args of [['pr', 'merge', '216'], ['pr', 'create', '--title', 'T', '--body', 'B', '--reviewer', 'x'], ['pr', 'view', '--json', 'author'], ['pr', 'comment', '216', '--body', 'x', '--repo', 'someone/else']]) {
    const said = ran(...args);
    assert.notEqual(said.status, 0, args.join(' '));
    assert.ok(said.stderr.includes(`gh ${args.join(' ')}`), said.stderr);
  }
  await onPath(fake, async () => assert.deepEqual(await reads().readPullRequests('rigger-214'), { open: [], merged: [], closed: [] }));
});

/** The text of the file the origin below holds at `config/rigger.config.mjs`: two lines, one past ASCII, with no newline at its end. */
const CONFIG = "// ABOUTME: a config é\nexport default { board: { repo: 'williacj/rigger' } };";

/**
 * A fake `gh` over a local `origin` whose default branch is `trunk`, beside a branch `main`, and
 * whose `trunk` holds a text file, an empty file, a binary file, a directory, a symbolic link and a
 * submodule, each with the git mode git gives it. Answers the fake, the origin, and `trunk`'s head.
 */
function withFiles() {
  const { origin, repository } = clonedFromOrigin(temporaryDirectory('rigger-fake-gh-files-'));
  gitIn(repository, 'switch', '--quiet', '-c', 'trunk');
  mkdirSync(join(repository, 'config'));
  writeFileSync(join(repository, 'config', 'rigger.config.mjs'), CONFIG);
  writeFileSync(join(repository, 'empty.txt'), '');
  writeFileSync(join(repository, 'logo.gif'), Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00, 0x01, 0x00, 0xff]));
  gitIn(repository, 'add', '-A');
  // A link is a blob of mode 120000 holding its target's path, and a submodule an entry of mode
  // 160000 naming a commit: each is written into the index with that mode, as git stores them.
  const linkText = join(temporaryDirectory('rigger-fake-gh-link-'), 'target');
  writeFileSync(linkText, 'config/rigger.config.mjs');
  gitIn(repository, 'update-index', '--add', '--cacheinfo', `120000,${gitIn(repository, 'hash-object', '-w', linkText).trim()},link`);
  gitIn(repository, 'update-index', '--add', '--cacheinfo', `160000,${gitIn(repository, 'rev-parse', 'main').trim()},vendor/sub`);
  gitIn(repository, 'commit', '--quiet', '-m', 'Files');
  gitIn(repository, 'push', '--quiet', 'origin', 'trunk');
  gitIn(origin, 'symbolic-ref', 'HEAD', 'refs/heads/trunk');
  const fake = installFakeGh(temporaryDirectory('rigger-fake-gh-'), { ...WHERE, board: { columns: ['Review'], items: CARDS }, origin });
  return { fake, origin, head: gitIn(origin, 'rev-parse', 'refs/heads/trunk').trim() };
}

test("the repository read answers the default branch the fake gh's origin names, trunk beside main, with trunk's head", async () => {
  const { fake, origin, head } = withFiles();

  const read = await onPath(fake, () => reads().readDefaultBranch());

  assert.deepEqual(read, { name: 'trunk', head });
  assert.notEqual(head, gitIn(origin, 'rev-parse', 'refs/heads/main').trim());
});

test('the repository read rejects naming the repository as holding no default branch, where the fake gh holds an origin nothing was pushed to', async () => {
  // A repository the fixture builds with no files holds no commit, so its `HEAD` names a branch
  // that does not yet exist, as an empty repository's does on the forge.
  const origin = repositoryIn('rigger-fake-gh-empty-');
  const fake = installFakeGh(temporaryDirectory('rigger-fake-gh-'), { ...WHERE, board: { columns: ['Review'], items: CARDS }, origin });

  const before = forgeHeld(fake);

  await onPath(fake, () => assert.rejects(reads().readDefaultBranch(), /readDefaultBranch on board 6 failed: reading the default branch in williacj\/rigger, williacj\/rigger holds no default branch/));
  await assertNothingChanged(fake, before);
});

test("the repository read answers a file's text at a commit of the fake gh's origin byte for byte, an empty file as the empty string, and a path holding nothing as null", async () => {
  const { fake, head } = withFiles();

  await onPath(fake, async () => {
    const text = await reads().readFileAt(head, 'config/rigger.config.mjs');
    assert.equal(Buffer.compare(Buffer.from(text), Buffer.from(CONFIG)), 0);
    assert.equal(await reads().readFileAt(head, 'empty.txt'), '');
    assert.equal(await reads().readFileAt(head, 'config/absent.mjs'), null);
    assert.equal(await reads().readFileAt(head, 'README'), 'one\n');
  });
});

test("the repository read rejects a file at a commit the fake gh's origin does not hold, naming the commit, and a directory, a binary file, a symbolic link and a submodule there, naming the path and what it is", async () => {
  const { fake, head, origin } = withFiles();
  const tree = gitIn(origin, 'rev-parse', `${head}^{tree}`).trim();
  const missing = '0123456789abcdef0123456789abcdef01234567';
  const before = forgeHeld(fake);

  await onPath(fake, async () => {
    await assert.rejects(reads().readFileAt(missing, 'README'), new RegExp(`reading README at ${missing} in williacj/rigger, gh answered no commit ${missing}$`));
    await assert.rejects(reads().readFileAt(tree, 'README'), new RegExp(`gh answered no commit ${tree}$`));
    for (const [path, what] of [['config', 'a directory, not a file'], ['logo.gif', 'a binary file'], ['link', 'a symbolic link, not a file'], ['vendor/sub', 'a submodule, not a file']]) {
      await assert.rejects(reads().readFileAt(head, path), (error) => {
        assert.ok(error.message.endsWith(`${path} is ${what}`), error.message);
        assert.ok(!error.message.includes('config/rigger.config.mjs') && !error.message.includes('ABOUTME'), error.message);
        return true;
      }, path);
    }
  });
  await assertNothingChanged(fake, before);
});

test('the repository read answers each issue the fake gh holds: every label past one page in order, a closed one as an open one, an empty body, and null for an issue in another repository, a pull request and nothing', async () => {
  const labels = Array.from({ length: 101 }, (_, i) => `label-${String(100 - i).padStart(3, '0')}`);
  const fake = installed({ columns: ['Review'], items: CARDS });
  seedRepository(fake, {
    issues: [
      { number: 214, body: 'Why.', labels },
      // The read returns closed issues just as it returns open issues, preserving their state.
      { number: 215, labels: ['type:change'] },
      { number: 216, body: 'Theirs.', labels: ['type:change'], repository: 'someone/elsewhere' },
    ],
    issueStates: { 215: 'closed' },
    pullRequests: [{ number: 301, head: 'rigger-214', sha: sha(301) }],
  });

  await onPath(fake, async () => {
    assert.deepEqual(await reads().readIssue(214), { number: 214, title: 'Card 214', body: 'Why.', state: 'open', author: 'rigger-fake', labels });
    assert.deepEqual(await reads().readIssue(215), { number: 215, title: 'Card 215', body: '', state: 'closed', author: 'rigger-fake', labels: ['type:change'] });
    assert.equal(await reads().readIssue(216), null);
    assert.equal(await reads().readIssue(301), null);
    assert.equal(await reads().readIssue(999), null);
  });
});

test('the repository read answers each pull request the fake gh holds by number, from this repository, a fork or a deleted repository, open, merged or closed, and rejects a number it lacks', async () => {
  const fake = installed({ columns: ['Review'], items: CARDS });
  seedRepository(fake, {
    pullRequests: [
      { number: 301, head: 'rigger-214', sha: sha(301) },
      { number: 302, head: 'rigger-214', sha: sha(302), from: 'someone/rigger' },
      { number: 303, head: 'rigger-214', sha: sha(303), headRepositoryDeleted: true },
      { number: 304, head: 'rigger-214', sha: sha(304), merged: true, base: 'release' },
      { number: 305, head: 'rigger-214', sha: sha(305), closed: true },
    ],
  });
  const own = 'williacj/rigger';

  await onPath(fake, async () => {
    assert.deepEqual(await reads().readPullRequestByNumber(301), { number: 301, head: sha(301), branch: 'rigger-214', base: 'main', state: 'open', headRepository: own, fromRepository: true });
    assert.deepEqual(await reads().readPullRequestByNumber(302), { number: 302, head: sha(302), branch: 'rigger-214', base: 'main', state: 'open', headRepository: 'someone/rigger', fromRepository: false });
    assert.deepEqual(await reads().readPullRequestByNumber(303), { number: 303, head: sha(303), branch: 'rigger-214', base: 'main', state: 'open', headRepository: null, fromRepository: false });
    assert.deepEqual(await reads().readPullRequestByNumber(304), { number: 304, head: sha(304), branch: 'rigger-214', base: 'release', state: 'merged', headRepository: own, fromRepository: true });
    assert.deepEqual(await reads().readPullRequestByNumber(305), { number: 305, head: sha(305), branch: 'rigger-214', base: 'main', state: 'closed', headRepository: own, fromRepository: true });
    const before = forgeHeld(fake);
    await assert.rejects(reads().readPullRequestByNumber(306), /pull request #306.*Could not resolve to a PullRequest with the number of 306/);
    await assertNothingChanged(fake, before);
    // The branch's read includes closed pulls and excludes forks and deleted head repositories.
    assert.deepEqual(await reads().readPullRequests('rigger-214'), { open: [{ number: 301, head: sha(301), base: 'main' }], merged: [{ number: 304, head: sha(304), base: 'release' }], closed: [{ number: 305, head: sha(305), base: 'main' }] });
  });
});

test('each of the four reads answers through the fake gh as it does for the exact name, where board.repo is written in another letter case', async () => {
  const { fake, head } = withFiles();
  seedRepository(fake, { issues: [{ number: 214, body: 'Why.', labels: ['type:change'] }], pullRequests: [{ number: 301, head: 'rigger-214', sha: sha(301) }] });
  const cased = () => repositoryReads({ ...BOARD, repo: 'WilliaCJ/RIGGER' }, { emitter: UNKILLED });
  const calls = [['readDefaultBranch'], ['readIssue', 214], ['readPullRequestByNumber', 301], ['readFileAt', head, 'config/rigger.config.mjs']];

  for (const [name, ...args] of calls) {
    const exact = await onPath(fake, () => reads()[name](...args));
    assert.deepEqual(await onPath(fake, () => cased()[name](...args)), exact, name);
    assert.ok(exact !== null, name);
  }
});

/** What the fake `gh` holds of the forge: its board, every write made to it, and its repository; all but the commands it was sent. */
function forgeHeld(fake) {
  const { sent, ...held } = JSON.parse(readFileSync(join(dirname(fake.gh), 'board.json'), 'utf8'));
  return held;
}

/**
 * Asserts that the fake `gh` holds the forge as it held it `before`, and that every command it was
 * sent is one the read runner admits, a query or an explicit GET, so none could change the forge.
 */
async function assertNothingChanged(fake, before) {
  assert.deepEqual(forgeHeld(fake), before);
  assert.ok(fake.sent().length > 0, 'the fake gh was sent nothing');
  for (const args of fake.sent()) {
    const admitted = [];
    await readRunner(args, { send: (command, handed) => admitted.push(handed) });
    assert.deepEqual(admitted, [args]);
  }
}

test("the repository read answers null for a path a commit of the fake gh's origin holds nothing at, and leaves the forge as it held it", async () => {
  const { fake, head } = withFiles();
  seedRepository(fake, { pullRequests: [{ number: 301, head: 'rigger-214', sha: sha(301), comments: [{ body: 'x', createdAt: '2026-10-01T09:30:00Z' }] }] });
  const before = forgeHeld(fake);

  assert.equal(await onPath(fake, () => reads().readFileAt(head, 'config/absent.mjs')), null);
  await assertNothingChanged(fake, before);
});

test('the fake repository environment reads agree with the real adapter through fake gh for present and absent names', async () => {
  const seed = { environments: { release: {
    can_admins_bypass: false,
    deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
    branch_policies: [{ id: 31, name: 'trunk', type: 'branch' }],
    variables: { APP_ID: '12345' },
    secrets: ['APP_KEY'],
  } } };
  const fake = installed();
  seedRepository(fake, seed);
  const { operations } = createFakeRepository(seed);
  for (const [name, ...args] of [
    ['readEnvironment', 'release'], ['readEnvironment', 'absent'],
    ['readEnvironmentVariable', 'release', 'APP_ID'], ['readEnvironmentVariable', 'release', 'absent'],
    ['readEnvironmentSecret', 'release', 'APP_KEY'], ['readEnvironmentSecret', 'release', 'absent'],
  ]) {
    assert.deepEqual(await onPath(fake, () => reads()[name](...args)), await operations[name](...args), `${name} ${args.join(' ')}`);
  }
  assert.deepEqual((await fake.model()).writes(), []);
});


test('the executable fake carries every closed page to the real reader and honors a query selecting only open and merged states', async () => {
  const fake = installed({ columns: ['Review'], items: CARDS });
  const closed = Array.from({ length: 205 }, (_, at) => ({ number: 2000 + at, head: 'rigger-214', sha: String(2000 + at).padStart(40, 'b'), base: at === 204 ? 'release' : 'main', closed: true }));
  seedRepository(fake, { pullRequests: [
    ...closed.slice(0, 100), { number: 2300, head: 'rigger-214', sha: sha(2300) },
    ...closed.slice(100), { number: 2301, head: 'rigger-214', sha: sha(2301), merged: true },
    { number: 2302, head: 'rigger-214', sha: sha(2302), closed: true, from: 'WILLIACJ/RIGGER' },
    { number: 2303, head: 'rigger-214', sha: sha(2303), closed: true, from: 'someone/rigger' },
    { number: 2304, head: 'rigger-214', sha: sha(2304), closed: true, headRepositoryDeleted: true },
  ] });
  await onPath(fake, async () => {
    const held = await reads().readPullRequests('rigger-214');
    assert.deepEqual(held.closed, [
      ...Array.from({ length: 205 }, (_, at) => ({ number: 2000 + at, head: String(2000 + at).padStart(40, 'b'), base: at === 204 ? 'release' : 'main' })),
      { number: 2302, head: sha(2302), base: 'main' },
    ]);
    assert.deepEqual(held.open, [{ number: 2300, head: sha(2300), base: 'main' }]);
    assert.deepEqual(held.merged, [{ number: 2301, head: sha(2301), base: 'main' }]);
  });
  const query = 'query { repository(owner: "williacj", name: "rigger") { pullRequests(headRefName: "rigger-214", states: [OPEN, MERGED], first: 100) { pageInfo { hasNextPage endCursor } nodes { number state headRefOid baseRefName headRepository { nameWithOwner } } } } }';
  const said = spawnSync(fake.gh, ['api', 'graphql', '-f', `query=${query}`], { encoding: 'utf8', env: gitEnvironment() });
  assert.equal(said.status, 0, said.stderr);
  const page = JSON.parse(said.stdout).data.repository.pullRequests;
  assert.deepEqual(page.nodes.map(({ number, state }) => ({ number, state })), [{ number: 2300, state: 'OPEN' }, { number: 2301, state: 'MERGED' }]);
  assert.equal(page.pageInfo.hasNextPage, false);
  assert.deepEqual((await fake.model()).writes(), []);
});


test('the in-process fake distinguishes closed history from open and merged facts and retains full closed identities', async () => {
  const fake = createFakeRepository({ pullRequests: [
    { number: 733, head: 'topic', sha: 'd6d079f3258e1b74aad7baf725895b8d74c5b315', closed: true },
    { number: 734, head: 'topic', sha: 'a'.repeat(40) },
    { number: 735, head: 'topic', sha: 'b'.repeat(40), base: 'release', merged: true },
    { number: 736, head: 'topic', sha: 'c'.repeat(40), closed: true, from: 'someone/rigger' },
    { number: 737, head: 'topic', sha: 'e'.repeat(40), closed: true, headRepositoryDeleted: true },
  ] });
  assert.deepEqual(await fake.operations.readPullRequests('topic'), {
    open: [{ number: 734, head: 'a'.repeat(40), base: 'main' }],
    merged: [{ number: 735, head: 'b'.repeat(40), base: 'release' }],
    closed: [{ number: 733, head: 'd6d079f3258e1b74aad7baf725895b8d74c5b315', base: 'main' }],
  });
});


test('the fake gh creates a new pull after closed history but still refuses a duplicate genuinely open pull', async () => {
  const { fake, ran, head } = withPushedBranch();
  seedRepository(fake, { pullRequests: [{ number: 300, head: 'rigger-214', sha: head, closed: true }] });
  const created = ran('pr', 'create', '--title', 'Replacement work', '--body', 'Why.');
  assert.equal(created.status, 0, created.stderr);
  assert.equal(created.stdout, 'https://github.com/williacj/rigger/pull/301\n');
  const duplicate = ran('pr', 'create', '--title', 'Duplicate work', '--body', 'Why.');
  assert.notEqual(duplicate.status, 0);
  assert.match(duplicate.stderr, /already exists/);
  await onPath(fake, async () => {
    const facts = await reads().readPullRequests('rigger-214');
    assert.deepEqual(facts.open, [{ number: 301, head, base: 'main' }]);
    assert.deepEqual(facts.closed, [{ number: 300, head, base: 'main' }]);
    assert.deepEqual(facts.merged, []);
  });
});
