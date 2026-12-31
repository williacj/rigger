// ABOUTME: Exercises the forge's check, rule, comment and merge answers through the fake gh,
// including the refusals that must leave the repository untouched.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';

import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { inProcessGh } from './fake-gh.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { UNKILLED } from './process-fixtures.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { repositoryWriteSide } from '../src/substrate/forge/repository-write.mjs';
import { readRunner, repositoryWriteRunner } from '../src/substrate/forge/runners.mjs';

const BOARD = { repo: 'williacj/rigger', project: 6 };
const SHA = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const pull = (facts = {}) => ({ number: 12, head: 'topic', sha: SHA, ...facts });

function fakeWith(seed = {}) {
  const fake = installFakeGh(temporaryDirectory('rigger-forge-contract-'), { ...BOARD });
  seedRepository(fake, seed);
  return fake;
}

async function onFake(fake, operation) {
  const original = process.env.PATH;
  process.env.PATH = `${dirname(fake.gh)}${delimiter}${original}`;
  try { return await operation(); } finally { process.env.PATH = original; }
}

const reads = () => repositoryReads(BOARD, { emitter: UNKILLED });
const writes = () => repositoryWriteSide(BOARD, { emitter: UNKILLED });
const held = (fake) => JSON.parse(readFileSync(join(dirname(fake.gh), 'board.json'), 'utf8')).repository;
const mergeSent = (fake) => fake.sent().filter((args) => args[1]?.endsWith('/merge'));
const commentSent = (fake) => fake.sent().filter((args) => args[1]?.endsWith('/comments'));
const expectedMerge = ['api', 'repos/williacj/rigger/pulls/12/merge', '-X', 'PUT', '-f', `sha=${SHA}`, '-f', 'merge_method=merge'];
const expectedComment = (body) => ['api', 'repos/williacj/rigger/issues/12/comments', '-X', 'POST', '-f', `body=${body}`];
const expectedLabel = (label) => ['api', 'repos/williacj/rigger/issues/12/labels', '-X', 'POST', '-f', `labels[]=${label}`];

for (const kind of ['issue', 'pull request']) {
  test(`the explicit issue-comment operation appends the supplied bytes to a ${kind}`, async () => {
    const prior = { body: 'Earlier comment' };
    const fake = fakeWith(kind === 'issue' ? { issues: [{ number: 12, comments: [prior] }] } : { pullRequests: [pull({ comments: [prior] })] });
    const body = 'Owner input\n$(printf remains-data); "quoted"';

    assert.deepEqual(await onFake(fake, () => writes().postIssueComment(12, body)), { id: 2, body });
    const target = kind === 'issue' ? held(fake).issues[0] : held(fake).pullRequests[0];
    assert.deepEqual(target.comments.map((comment) => comment.body), [prior.body, body]);
    assert.deepEqual(fake.sent(), [expectedComment(body)]);
  });
}

test('an empty issue-comment body is sent as data and its server refusal names the issue and reason', async () => {
  const fake = fakeWith({ issues: [{ number: 12 }], commentReplies: { 12: { status: '422', message: 'Body cannot be blank' } } });
  await assert.rejects(onFake(fake, () => writes().postIssueComment(12, '')), /postIssueComment on issue #12.*Body cannot be blank.*HTTP 422/);
  assert.deepEqual(fake.sent(), [expectedComment('')]);
  assert.deepEqual(held(fake).issues[0].comments ?? [], []);
});

for (const [operation, replies, expected] of [
  ['postIssueComment', 'commentReplies', expectedComment('payload')],
  ['addIssueLabel', 'labelReplies', expectedLabel('payload')],
]) {
  test(`${operation} preserves existing issue state on a scripted HTTP refusal`, async () => {
    const issue = { number: 12, labels: ['existing'], comments: [{ body: 'Earlier comment' }] };
    const fake = fakeWith({ issues: [issue], [replies]: { 12: { status: '403', message: 'Resource not accessible by integration' } } });
    await assert.rejects(onFake(fake, () => writes()[operation](12, 'payload')), (error) =>
      error.message.includes(`${operation} on issue #12`) && /Resource not accessible.*HTTP 403/.test(error.message));
    assert.deepEqual(fake.sent(), [expected]);
    assert.deepEqual(held(fake).issues[0], issue);
  });
}

test('the one-label operation also adds to the issue behind a pull request', async () => {
  const fake = fakeWith({ pullRequests: [pull({ labels: ['existing'] })] });
  assert.deepEqual(await onFake(fake, () => writes().addIssueLabel(12, 'customer:publish')), [{ name: 'existing' }, { name: 'customer:publish' }]);
  assert.deepEqual(held(fake).pullRequests[0].labels, ['existing', 'customer:publish']);
  assert.deepEqual(fake.sent(), [expectedLabel('customer:publish')]);
});

for (const labels of [[], ['existing'], ['existing', 'customer:publish']]) {
  test(`one-label addition preserves the issue's existing labels ${JSON.stringify(labels)}`, async () => {
    const fake = fakeWith({ issues: [{ number: 12, labels }] });
    const expected = labels.includes('customer:publish') ? labels : [...labels, 'customer:publish'];

    assert.deepEqual(await onFake(fake, () => writes().addIssueLabel(12, 'customer:publish')), expected.map((name) => ({ name })));
    assert.deepEqual(held(fake).issues[0].labels, expected);
    assert.deepEqual(fake.sent(), [expectedLabel('customer:publish')]);
  });
}

for (const [status, conclusion, expected] of [
  ['completed', 'success', 'passed'], ['completed', 'neutral', 'passed'], ['completed', 'skipped', 'passed'],
  ...['failure', 'cancelled', 'timed_out', 'action_required', 'stale', 'startup_failure'].map((value) => ['completed', value, 'failed']),
  ...['queued', 'in_progress', 'waiting', 'requested', 'pending'].map((value) => [value, null, 'pending']),
]) {
  test(`check run ${status}/${conclusion ?? 'none'} answers ${expected}`, async () => {
    const fake = fakeWith({ checks: { [SHA]: [{ id: 1, name: 'ci', status, conclusion, app: { id: 15368 } }] } });
    const result = await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'ci', integration_id: 15368 }]));
    assert.deepEqual(result.ci, { state: expected, creator: null });
  });
}

for (const [state, expected] of [['success', 'passed'], ['failure', 'failed'], ['error', 'failed'], ['pending', 'pending']]) {
  test(`commit status ${state} answers ${expected} and its creator under an integration pin`, async () => {
    const creator = { login: 'gate[bot]', id: 77 };
    const fake = fakeWith({ statuses: { [SHA]: [{ context: 'gate', state, creator }] } });
    const result = await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'gate', integration_id: 991 }]));
    assert.deepEqual(result.gate, { state: expected, creator });
  });
}

test('a commit status under an unpinned context answers its creator without comparing a pin', async () => {
  const creator = { login: 'person', id: 42 };
  const fake = fakeWith({ statuses: { [SHA]: [{ context: 'ci', state: 'success', creator }] } });
  assert.deepEqual((await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'ci', integration_id: null }]))).ci, { state: 'passed', creator });
});

test('a required context never reported answers absent', async () => {
  const fake = fakeWith();
  assert.deepEqual((await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'missing', integration_id: null }]))).missing, { state: 'absent', creator: null });
});

test('the later check run of one name governs an earlier failure', async () => {
  const fake = fakeWith({ checks: { [SHA]: [
    { id: 1, name: 'ci', status: 'completed', conclusion: 'failure', app: { id: 15368 } },
    { id: 2, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } },
  ] } });
  assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'ci', integration_id: 15368 }]))).ci.state, 'passed');
});

test('a check run from another integration does not satisfy a pinned context', async () => {
  const fake = fakeWith({ checks: { [SHA]: [{ id: 1, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 55 } }] } });
  assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'ci', integration_id: 15368 }]))).ci.state, 'absent');
});

for (const [runConclusion, statusState, expected] of [['failure', 'success', 'failed'], ['success', 'pending', 'pending'], ['success', 'success', 'passed']]) {
  test(`a check run ${runConclusion} and commit status ${statusState} under one context answer ${expected}`, async () => {
    const fake = fakeWith({ checks: { [SHA]: [{ id: 1, name: 'ci', status: 'completed', conclusion: runConclusion, app: { id: 15368 } }] }, statuses: { [SHA]: [{ context: 'ci', state: statusState, creator: { login: 'person', id: 1 } }] } });
    assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'ci', integration_id: 15368 }]))).ci.state, expected);
  });
}

for (const kind of ['checks', 'statuses']) {
  test(`check states read a required ${kind} record on the second page`, async () => {
    const filler = kind === 'checks' ? { id: 1, name: 'other', status: 'completed', conclusion: 'success', app: { id: 15368 } } : { context: 'other', state: 'success', creator: { login: 'bot', id: 1 } };
    const target = kind === 'checks' ? { id: 101, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } } : { context: 'ci', state: 'success', creator: { login: 'bot', id: 1 } };
    const fake = fakeWith({ [kind]: { [SHA]: [...Array.from({ length: 100 }, () => filler), target] } });
    assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, [{ context: 'ci', integration_id: 15368 }]))).ci.state, 'passed');
    assert.equal(fake.sent().filter((args) => args[1]?.includes(`/${kind === 'checks' ? 'check-runs' : 'statuses'}?`)).length, 2);
  });
}

const requiredRule = (context, integration_id = null, enforcement = 'active') => ({ type: 'required_status_checks', enforcement, parameters: { required_status_checks: [{ context, ...(integration_id === null ? {} : { integration_id }) }] } });
const protection = (context) => ({ required_status_checks: { checks: [{ context, app_id: null }], contexts: [context] } });

for (const [title, seed, expected] of [
  ['ruleset only', { rules: { main: [requiredRule('ruleset')] } }, [{ context: 'ruleset', integration_id: null }]],
  ['classic protection only', { protections: { main: protection('classic') } }, [{ context: 'classic', integration_id: null }]],
  ['ruleset and classic protection union', { rules: { main: [requiredRule('ruleset')] }, protections: { main: protection('classic') } }, [{ context: 'ruleset', integration_id: null }, { context: 'classic', integration_id: null }]],
  ['evaluate and disabled rules ignored', { rules: { main: [requiredRule('a', null, 'evaluate'), requiredRule('b', null, 'disabled')] } }, []],
  ['integration pin retained', { rules: { main: [requiredRule('gate', 991)] } }, [{ context: 'gate', integration_id: 991 }]],
  ['rules on a second page', { rules: { main: [...Array.from({ length: 100 }, () => ({ type: 'pull_request', enforcement: 'active' })), requiredRule('later')] } }, [{ context: 'later', integration_id: null }]],
]) {
  test(`effective rules: ${title}`, async () => {
    const fake = fakeWith(seed);
    assert.deepEqual(await onFake(fake, () => reads().readEffectiveRules('main')), expected);
  });
}

test('a ruleset pin survives classic protection allowing any App for the same context', async () => {
  const fake = fakeWith({ rules: { main: [requiredRule('gate', 991)] }, protections: { main: protection('gate') } });
  assert.deepEqual(await onFake(fake, () => reads().readEffectiveRules('main')), [{ context: 'gate', integration_id: 991 }]);
});

test('a passing run from another App cannot satisfy an overlapping ruleset pin', async () => {
  const fake = fakeWith({ rules: { main: [requiredRule('gate', 991)] }, protections: { main: protection('gate') }, checks: { [SHA]: [{ id: 1, name: 'gate', status: 'completed', conclusion: 'success', app: { id: 55 } }] } });
  const required = await onFake(fake, () => reads().readEffectiveRules('main'));
  assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, required))).gate.state, 'absent');
});

test('a pinned classic check carries its App id', async () => {
  const fake = fakeWith({ protections: { main: { required_status_checks: { checks: [{ context: 'ci', app_id: 15368 }], contexts: ['ci'] } } } });
  assert.deepEqual(await onFake(fake, () => reads().readEffectiveRules('main')), [{ context: 'ci', integration_id: 15368 }]);
});

test('classic app id -1 means any App and admits a successful run from an App', async () => {
  const fake = fakeWith({ protections: { main: { required_status_checks: { checks: [{ context: 'ci', app_id: -1 }], contexts: ['ci'] } } }, checks: { [SHA]: [{ id: 1, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } }] } });
  const required = await onFake(fake, () => reads().readEffectiveRules('main'));
  assert.deepEqual(required, [{ context: 'ci', integration_id: null }]);
  assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, required))).ci.state, 'passed');
});

test('different ruleset and classic App pins for one context are both required', async () => {
  const fake = fakeWith({ rules: { main: [requiredRule('ci', 991)] }, protections: { main: { required_status_checks: { checks: [{ context: 'ci', app_id: 15368 }], contexts: ['ci'] } } }, checks: { [SHA]: [{ id: 1, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } }] } });
  const required = await onFake(fake, () => reads().readEffectiveRules('main'));
  assert.deepEqual(required, [{ context: 'ci', integration_id: 991 }, { context: 'ci', integration_id: 15368 }]);
  assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, required))).ci.state, 'absent');
});

test('different App pins for one context pass when both matching runs pass', async () => {
  const fake = fakeWith({ rules: { main: [requiredRule('ci', 991)] }, protections: { main: { required_status_checks: { checks: [{ context: 'ci', app_id: 15368 }] } } }, checks: { [SHA]: [
    { id: 1, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 991 } },
    { id: 2, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } },
  ] } });
  const required = await onFake(fake, () => reads().readEffectiveRules('main'));
  assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, required))).ci.state, 'passed');
});

test('a failed pinned check wins when another pinned check passes', async () => {
  const fake = fakeWith({ rules: { main: [requiredRule('ci', 991)] }, protections: { main: { required_status_checks: { checks: [{ context: 'ci', app_id: 15368 }] } } }, checks: { [SHA]: [
    { id: 1, name: 'ci', status: 'completed', conclusion: 'failure', app: { id: 991 } },
    { id: 2, name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } },
  ] } });
  const required = await onFake(fake, () => reads().readEffectiveRules('main'));
  assert.equal((await onFake(fake, () => reads().readCheckStates(SHA, required))).ci.state, 'failed');
});

test('a pinned classic check supersedes an earlier unpinned ruleset entry', async () => {
  const fake = fakeWith({ rules: { main: [requiredRule('ci')] }, protections: { main: { required_status_checks: { checks: [{ context: 'ci', app_id: 15368 }] } } } });
  assert.deepEqual(await onFake(fake, () => reads().readEffectiveRules('main')), [{ context: 'ci', integration_id: 15368 }]);
});

test('the fake effective-rules answer omits enforcement and non-active rules', async () => {
  const fake = fakeWith({ rules: { main: [requiredRule('active'), requiredRule('evaluate', null, 'evaluate'), requiredRule('disabled', null, 'disabled')] } });
  const said = await onFake(fake, () => readRunner(['api', 'repos/williacj/rigger/rules/branches/main?per_page=100&page=1', '-X', 'GET'], { emitter: UNKILLED }));
  assert.deepEqual(JSON.parse(said.stdout), [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'active' }] } }]);
});

for (const status of ['403', '404']) {
  test(`effective rules rejects the rules read's HTTP ${status} answer`, async () => {
    const fake = fakeWith({ ruleFailures: { main: { status, message: 'Rules unavailable' } } });
    await assert.rejects(onFake(fake, () => reads().readEffectiveRules('main')), (error) => /readEffectiveRules/.test(error.message) && error.message.includes(`HTTP ${status}`));
  });
}

// The effective-rules read over the fake gh in process (`inProcessGh`), with the path of each
// request it sent.
function effectiveOver(seed = {}, unmodelled = {}) {
  const { send, sent } = inProcessGh(temporaryDirectory('rigger-effective-rules-'), BOARD, seed, unmodelled);
  return { read: () => repositoryReads(BOARD, { send }).readEffectiveRules('main'), get sent() { return sent.map((args) => args[1]); } };
}

const RULES_PAGE = 'rules/branches/main?per_page=100&page=1';
const PROTECTION = 'branches/main/protection';
const printed = (stdout) => ({ status: 0, timedOut: false, stdout, stderr: '' });
const answering = (value) => printed(JSON.stringify(value));
const checking = (...required_status_checks) => ({ type: 'required_status_checks', parameters: { required_status_checks } });

// Table E, one case to a cell: the read, the cell, the malformed answer's path and what it holds,
// and the field the refusal names verbatim.
const TABLE_E = [
  ['rules', 'the answer is not JSON', RULES_PAGE, printed('[{"type": "required_status_checks"'), 'the answer'],
  ['rules', 'the answer is not a list', RULES_PAGE, answering({ rules: [] }), 'the answer'],
  ...[null, 7, 'required_status_checks', []].map((entry) => ['rules', `an entry is ${JSON.stringify(entry)}`, RULES_PAGE, answering([entry]), 'the entry']),
  ...[{ parameters: { required_status_checks: [{ context: 'ci' }] } }, { type: 7 }, { type: null }].map((entry) => ['rules', `an entry ${JSON.stringify(entry)} lacks a string type`, RULES_PAGE, answering([entry]), 'type']),
  ...[undefined, null, 'checks', [], {}, { required_status_checks: null }, { required_status_checks: { context: 'ci' } }].map((parameters) => ['rules', `a required_status_checks rule's parameters ${JSON.stringify(parameters) ?? 'absent'}`, RULES_PAGE, answering([{ type: 'required_status_checks', ...(parameters === undefined ? {} : { parameters }) }]), 'required_status_checks']),
  ...[null, 'ci', ['ci'], {}, { integration_id: 991 }, { context: 7 }].map((check) => ['rules', `a required check ${JSON.stringify(check)}`, RULES_PAGE, answering([checking(check)]), 'context']),
  ...['991', 1.5, 2 ** 53, true].map((pin) => ['rules', `a required check's integration_id ${JSON.stringify(pin)}`, RULES_PAGE, answering([checking({ context: 'ci', integration_id: pin })]), 'integration_id']),
  ['protection', 'the answer is not JSON', PROTECTION, printed('{"required_status_checks": '), 'the answer'],
  ...[null, [], 7, 'protected'].map((answer) => ['protection', `the answer ${JSON.stringify(answer)}`, PROTECTION, answering(answer), 'the answer']),
  ...[null, [], 'ci', false].map((held) => ['protection', `required_status_checks ${JSON.stringify(held)}`, PROTECTION, answering({ required_status_checks: held }), 'required_status_checks']),
  ...[{}, 'ci', 7].map((checks) => ['protection', `checks ${JSON.stringify(checks)}`, PROTECTION, answering({ required_status_checks: { checks } }), 'checks']),
  ...[null, 'ci', [], { app_id: 15368 }, { context: 7, app_id: null }].map((check) => ['protection', `a check ${JSON.stringify(check)}`, PROTECTION, answering({ required_status_checks: { checks: [check] } }), 'context']),
  ...['15368', 1.5, 2 ** 53, false].map((pin) => ['protection', `a check's app_id ${JSON.stringify(pin)}`, PROTECTION, answering({ required_status_checks: { checks: [{ context: 'ci', app_id: pin }] } }), 'app_id']),
  ...['ci', {}, [7], [null], ['ci', ['lint']]].map((contexts) => ['protection', `contexts ${JSON.stringify(contexts)}`, PROTECTION, answering({ required_status_checks: { contexts } }), 'contexts']),
];

/** The refusal of `cell`'s answer: rejected naming the read and the field, uncoded, and its last request the malformed answer's. */
async function refusedOver(over, [read, cell, at, , field]) {
  await assert.rejects(over.read(), (error) => {
    assert.match(error.message, /^readEffectiveRules on board 6 failed: /, `${read}, ${cell}`);
    assert.ok(error.message.includes(field), `${read}, ${cell}: ${error.message} names no ${field}`);
    assert.notEqual(error.code, 'EFFECTIVE_RULES_UNAVAILABLE', `${read}, ${cell}`);
    return true;
  }, `${read}, ${cell}`);
  assert.equal(over.sent.indexOf(`repos/${BOARD.repo}/${at}`), over.sent.length - 1, `${read}, ${cell}: a request after the malformed answer, a repeat of it among them`);
}

// Breaks caught: a malformed answer used rather than refused (an entry with no type skipped, a
// check with no context or a pin that is no integer admitted, protection that is no object read as
// none), a refusal naming no field, one coded as the feature being unavailable, or another request
// sent after one.
test('Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request', async () => {
  for (const cell of TABLE_E) {
    const [read, , at, answer] = cell;
    await refusedOver(effectiveOver(read === 'protection' ? { rules: { main: [checking({ context: 'ci' })] } } : {}, { [at]: answer }), cell);
  }
});

// Breaks caught: the second page's entries left unchecked.
test('Table E: an entry with no type on the second page, after a full first page, is refused', async () => {
  const over = effectiveOver({ rules: { main: [...Array.from({ length: 100 }, () => ({ type: 'deletion' })), { parameters: { required_status_checks: [{ context: 'ci' }] } }] } });
  await refusedOver(over, ['rules', 'an entry on page 2 lacks a type', 'rules/branches/main?per_page=100&page=2', null, 'type']);
});

// Table N, each answer with what the read answered for it at the merge base, written out by hand.
// Breaks caught: an answer Table N holds well formed refused, such as required_status_checks with
// no checks (F1-46's answer), a null list, a check pinned to no App, or a rule this read does not use.
test('Table N: the effective-rules read answers each answer Table N holds well formed as it did at the merge base', async () => {
  const classic = (required_status_checks) => ({ url: `https://api.github.com/repos/${BOARD.repo}/branches/main/protection`, required_status_checks });
  const cells = [
    ['classic protection without required_status_checks', [checking({ context: 'ci' })], { url: `https://api.github.com/repos/${BOARD.repo}/branches/main/protection`, enforce_admins: { enabled: false } }, [{ context: 'ci', integration_id: null }]],
    ['required_status_checks without either list', [], classic({ strict: true }), []],
    ['required_status_checks without checks', [], classic({ strict: false, contexts: ['ci'] }), [{ context: 'ci', integration_id: null }]],
    ['required_status_checks without contexts', [], classic({ strict: false, checks: [{ context: 'ci', app_id: 15368 }] }), [{ context: 'ci', integration_id: 15368 }]],
    ['checks null', [], classic({ strict: false, checks: null, contexts: ['ci'] }), [{ context: 'ci', integration_id: null }]],
    ['contexts null', [], classic({ strict: false, checks: [{ context: 'ci', app_id: 15368 }], contexts: null }), [{ context: 'ci', integration_id: 15368 }]],
    ['a required check with no integration_id, and one with null', [checking({ context: 'ci' }, { context: 'lint', integration_id: null })], undefined, [{ context: 'ci', integration_id: null }, { context: 'lint', integration_id: null }]],
    ['a classic check with no app_id, and one with null', [], classic({ checks: [{ context: 'ci' }, { context: 'lint', app_id: null }], contexts: ['ci', 'lint'] }), [{ context: 'ci', integration_id: null }, { context: 'lint', integration_id: null }]],
    ['a classic check whose app_id is -1', [], classic({ checks: [{ context: 'ci', app_id: -1 }], contexts: ['ci'] }), [{ context: 'ci', integration_id: null }]],
    ['rules of other types, whatever else they hold', [{ type: 'deletion' }, { type: 'pull_request', parameters: null }, { type: 'required_linear_history', parameters: 'any', required_status_checks: 7 }, checking({ context: 'ci' })], undefined, [{ context: 'ci', integration_id: null }]],
  ];
  for (const [cell, rules, protection, expected] of cells) {
    const over = effectiveOver({ rules: { main: rules }, ...(protection === undefined ? {} : { protections: { main: protection } }) });
    assert.deepEqual(await over.read().catch((error) => error.message), expected, cell);
  }
});

for (const [name, seed, run] of [
  ['readCheckStates', { checkFailures: { [SHA]: { status: '403', message: 'Checks unavailable' } } }, (side) => side.readCheckStates(SHA, [{ context: 'ci' }])],
  ['readMergeable', {}, (side) => side.readMergeable(12)],
  ['readComments', {}, (side) => side.readComments(12)],
]) {
  test(`${name} rejects naming the read and the forge answer`, async () => {
    const fake = fakeWith(seed);
    await assert.rejects(onFake(fake, () => run(reads())), (error) => error.message.includes(name) && (/HTTP 403|Could not resolve/.test(error.message)));
  });
}

for (const state of ['MERGEABLE', 'CONFLICTING', 'UNKNOWN']) {
  test(`mergeable read answers ${state.toLowerCase()}`, async () => {
    const fake = fakeWith({ pullRequests: [pull()], mergeable: { 12: state } });
    assert.equal(await onFake(fake, () => reads().readMergeable(12)), state.toLowerCase());
  });
}

const comment = (changes = {}) => ({ id: 'IC_1', body: 'marker', createdAt: '2026-10-09T10:00:00Z', author: { login: 'writer' }, lastEditedAt: null, includesCreatedEdit: false, ...changes });
for (const permission of ['admin', 'maintain', 'write', 'triage', 'read']) {
  test(`comment author permission ${permission} is read from the forge`, async () => {
    const fake = fakeWith({ pullRequests: [pull({ comments: [comment()] })], permissions: { writer: permission } });
    const [read] = await onFake(fake, () => reads().readComments(12));
    assert.deepEqual(read, { body: 'marker', createdAt: '2026-10-09T10:00:00Z', id: 'IC_1', author: 'writer', permission, edited: false });
  });
}

for (const [role, legacy] of [['maintain', 'write'], ['triage', 'read']]) {
  test(`the fake permission answer gives role_name ${role} beside legacy permission ${legacy}`, async () => {
    const fake = fakeWith({ permissions: { writer: role } });
    const said = await onFake(fake, () => readRunner(['api', 'repos/williacj/rigger/collaborators/writer/permission', '-X', 'GET'], { emitter: UNKILLED }));
    assert.deepEqual(JSON.parse(said.stdout), { permission: legacy, role_name: role });
  });
}

for (const [title, changes, edited] of [
  ['never edited', {}, false], ['edited once', { lastEditedAt: '2026-10-09T11:00:00Z', includesCreatedEdit: true }, true],
  ['edited twice', { lastEditedAt: '2026-10-09T12:00:00Z', includesCreatedEdit: true }, true],
  ['edited back to its first text', { body: 'marker', lastEditedAt: '2026-10-09T13:00:00Z', includesCreatedEdit: true }, true],
  ['minimized', { isMinimized: true }, false],
]) {
  test(`comment ${title} answers edited ${edited}`, async () => {
    const fake = fakeWith({ pullRequests: [pull({ comments: [comment(changes)] })], permissions: { writer: 'write' } });
    const [read] = await onFake(fake, () => reads().readComments(12));
    assert.equal(read.edited, edited);
    assert.deepEqual(Object.keys(read).sort(), ['author', 'body', 'createdAt', 'edited', 'id', 'permission']);
  });
}

test('a deleted comment is absent from the read', async () => {
  const fake = fakeWith({ pullRequests: [pull({ comments: [] })] });
  assert.deepEqual(await onFake(fake, () => reads().readComments(12)), []);
});

test('a deleted author is null with permission none', async () => {
  const fake = fakeWith({ pullRequests: [pull({ comments: [comment({ author: null })] })] });
  const [read] = await onFake(fake, () => reads().readComments(12));
  assert.equal(read.author, null);
  assert.equal(read.permission, 'none');
});

test('a non-collaborator permission 404 answers none', async () => {
  const fake = fakeWith({ pullRequests: [pull({ comments: [comment()] })], permissions: {} });
  const [read] = await onFake(fake, () => reads().readComments(12));
  assert.equal(read.permission, 'none');
});

test('two comments by one author cost one permission read', async () => {
  const fake = fakeWith({ pullRequests: [pull({ comments: [comment(), comment({ id: 'IC_2' })] })], permissions: { writer: 'write' } });
  await onFake(fake, () => reads().readComments(12));
  assert.equal(fake.sent().filter((args) => args[1]?.includes('/collaborators/writer/permission')).length, 1);
});

test('a permission read failure rejects naming the read and the forge answer', async () => {
  const fake = fakeWith({ pullRequests: [pull({ comments: [comment()] })], permissionFailures: { writer: { status: '403', message: 'Resource not accessible by integration' } } });
  await assert.rejects(onFake(fake, () => reads().readComments(12)), /readComments.*permission for writer.*HTTP 403/);
});

// Behind, method and closed 405 messages are unmeasured examples, not #643 Q-f captures.
const refusedMerge = [
  ['conflict', 'Pull Request has merge conflicts', 'conflict'],
  ['failing check', 'Repository rule violations found\n\nRequired status check "ci" is failing.', 'failing'],
  ['pending check', 'Repository rule violations found\n\nRequired status check "ci" is pending.', 'pending'],
  ['expected check', 'Repository rule violations found\n\nRequired status check "ci" is expected.', 'no record'],
  ['wrong app', 'Repository rule violations found\n\nRequired status check "ci" was not set by the expected GitHub app.', 'set by another app'],
  ['base modified', 'Base branch was modified. Review and try the merge again.', 'base modified'],
  ['behind base', 'Head branch is out of date', 'behind'],
  ['method', 'Merge commit is not allowed', 'method'],
  ['closed', 'Pull Request is closed', 'closed'],
];

for (const [title, message, reason] of refusedMerge) {
  test(`merge refusal ${title} leaves main unchanged`, async () => {
    const fake = fakeWith({ mainSha: BASE, pullRequests: [pull()], mergeReplies: { 12: { status: '405', message } } });
    const answer = await onFake(fake, () => writes().mergePullRequest(12, SHA));
    assert.equal(answer.outcome, 'refused');
    assert.equal(answer.reason, reason);
    if (message.includes('Required status check')) assert.equal(answer.context, 'ci');
    assert.equal(held(fake).mainSha, BASE);
    assert.deepEqual(mergeSent(fake), [expectedMerge]);
  });
}

test('a moved head refuses the merge and leaves main unchanged', async () => {
  const fake = fakeWith({ mainSha: BASE, pullRequests: [pull({ sha: 'c'.repeat(40) })] });
  assert.deepEqual(await onFake(fake, () => writes().mergePullRequest(12, SHA)), { outcome: 'refused', reason: 'head moved' });
  assert.equal(held(fake).mainSha, BASE);
  assert.deepEqual(mergeSent(fake), []);
});

test('the merge API 409 head-moved answer refuses and leaves main unchanged', async () => {
  const fake = fakeWith({ mainSha: BASE, pullRequests: [pull()], mergeReplies: { 12: { status: '409', message: 'Head branch was modified. Review and try the merge again.' } } });
  assert.deepEqual(await onFake(fake, () => writes().mergePullRequest(12, SHA)), { outcome: 'refused', reason: 'head moved', cause: 'head moved', said: 'Head branch was modified. Review and try the merge again.' });
  assert.equal(held(fake).mainSha, BASE);
  assert.deepEqual(mergeSent(fake), [expectedMerge]);
});

test('an already merged pull request answers already merged without changing main', async () => {
  const fake = fakeWith({ mainSha: BASE, pullRequests: [pull({ merged: true })] });
  assert.equal((await onFake(fake, () => writes().mergePullRequest(12, SHA))).outcome, 'already merged');
  assert.equal(held(fake).mainSha, BASE);
  assert.deepEqual(mergeSent(fake), [expectedMerge]);
});

test('a successful merge sends the expected SHA and merge method', async () => {
  const fake = fakeWith({ mainSha: BASE, pullRequests: [pull()] });
  const answer = await onFake(fake, () => writes().mergePullRequest(12, SHA));
  assert.deepEqual(answer, { outcome: 'merged', sha: 'm'.repeat(40) });
  assert.equal(held(fake).mainSha, 'm'.repeat(40));
  assert.deepEqual(mergeSent(fake), [expectedMerge]);
});

test('a mergeability unknown pull request is refused without changing main', async () => {
  const fake = fakeWith({ mainSha: BASE, pullRequests: [pull()], mergeable: { 12: null } });
  assert.equal((await onFake(fake, () => writes().mergePullRequest(12, SHA))).reason, 'unknown');
  assert.equal(held(fake).mainSha, BASE);
  assert.deepEqual(mergeSent(fake), []);
});

test('a closed pull request is refused without changing main', async () => {
  const fake = fakeWith({ mainSha: BASE, pullRequests: [pull()], pullStates: { 12: 'closed' } });
  assert.equal((await onFake(fake, () => writes().mergePullRequest(12, SHA))).reason, 'closed');
  assert.equal(held(fake).mainSha, BASE);
  assert.deepEqual(mergeSent(fake), []);
});

// A merge of pull request #12 over the fake gh in process (`inProcessGh`), which the forge refuses as
// `reply` says: its answer, the main it leaves and the merge calls it sent.
async function mergeRefusedWith(reply, unmodelled = {}) {
  const directory = temporaryDirectory('rigger-refused-merge-');
  const { send, sent } = inProcessGh(directory, BOARD, { mainSha: BASE, pullRequests: [pull()], mergeReplies: { 12: reply } }, unmodelled);
  const answer = await repositoryWriteSide(BOARD, { send }).mergePullRequest(12, SHA);
  const { mainSha } = JSON.parse(readFileSync(join(directory, 'board.json'), 'utf8')).repository;
  return { answer, mainSha, merges: sent.filter((args) => args[1]?.endsWith('/merge')) };
}

test('an unknown 405 is refused in the forge\'s words, unchanged and as a reason on one line, without changing main', async () => {
  const { answer, mainSha, merges } = await mergeRefusedWith({ status: '405', message: 'An answer the\n\nadapter does not know' });
  assert.deepEqual(answer, { outcome: 'refused', reason: 'An answer the adapter does not know', said: 'An answer the\n\nadapter does not know' });
  assert.equal(mainSha, BASE);
  assert.deepEqual(merges, [expectedMerge]);
});

test('another unnamed merge answer is refused in the forge\'s words, or by its status where it gives none, without changing main', async () => {
  for (const [message, said] of [['An answer the adapter does not know', 'An answer the adapter does not know'], ['', 'HTTP 422']]) {
    const { answer, mainSha, merges } = await mergeRefusedWith({ status: '422', message });
    assert.deepEqual(answer, { outcome: 'refused', reason: said, said });
    assert.equal(mainSha, BASE);
    assert.deepEqual(merges, [expectedMerge]);
  }
  // With no body, the status is the one gh writes last, whatever the message names.
  const bare = 'gh: The rule set answered (HTTP 502) (HTTP 422)';
  const { answer } = await mergeRefusedWith({ status: '422', message: '' }, { 'pulls/12/merge': { status: 1, timedOut: false, stdout: '', stderr: `${bare}\n` } });
  assert.deepEqual(answer, { outcome: 'refused', reason: bare, said: bare });
  // A message that is no string gives no words, so gh's own line stands for it.
  const listed = await mergeRefusedWith({ status: '422', message: { errors: [] } });
  assert.deepEqual(listed.answer, { outcome: 'refused', reason: 'gh: Method Not Allowed (HTTP 422)', said: 'gh: Method Not Allowed (HTTP 422)' });
});

test('a nonzero gh exit rejects naming the merge call and leaves main unchanged', async () => {
  const fake = fakeWith({ mainSha: BASE, pullRequests: [pull()], mergeReplies: { 12: { message: 'transport failure' } } });
  await assert.rejects(onFake(fake, () => writes().mergePullRequest(12, SHA)), /mergePullRequest #12 failed: transport failure/);
  assert.equal(held(fake).mainSha, BASE);
  assert.deepEqual(mergeSent(fake), [expectedMerge]);
});

test('a timed out merge call rejects naming it', async () => {
  const sent = [];
  const send = (command, args) => {
    sent.push(args);
    return args[1].endsWith('/merge') ? { status: 1, timedOut: true, timeout: 60_000, stderr: 'timed out', stdout: '' }
      : { status: 0, timedOut: false, stderr: '', stdout: JSON.stringify({ head: { sha: SHA }, state: 'open', merged: false, mergeable: true }) };
  };
  await assert.rejects(repositoryWriteSide(BOARD, { send, timeout: 60_000 }).mergePullRequest(12, SHA), /mergePullRequest #12 failed: gh ran past its timeout of 60000 ms/);
  assert.deepEqual(sent[1], expectedMerge);
  assert.equal(sent.length, 2);
});

test('repository-write posts a comment on a pull request through the fake forge', async () => {
  const fake = fakeWith({ pullRequests: [pull()] });
  assert.deepEqual(await onFake(fake, () => writes().postComment(12, 'Review complete')), { id: 1, body: 'Review complete' });
  assert.equal(held(fake).pullRequests[0].comments[0].body, 'Review complete');
  assert.deepEqual(commentSent(fake), [expectedComment('Review complete')]);
});

test('repository-write refuses a comment target that is not a pull request', async () => {
  const fake = fakeWith();
  await assert.rejects(onFake(fake, () => writes().postComment(12, 'Review complete')), /pull request #12.*Not Found/);
  assert.deepEqual(commentSent(fake), []);
});

test('repository-write runner directly appends an issue comment without a PR preflight', async () => {
  const fake = fakeWith({ issues: [{ number: 12, body: 'Card twelve' }] });
  const args = expectedComment('Review complete');
  const said = await onFake(fake, () => repositoryWriteRunner(args, { emitter: UNKILLED }));
  assert.equal(said.status, 0, said.stderr);
  assert.deepEqual(JSON.parse(said.stdout), { id: 1, body: 'Review complete' });
  assert.equal(held(fake).issues[0].comments[0].body, 'Review complete');
  assert.deepEqual(commentSent(fake), [args]);
  assert.deepEqual(fake.sent(), [args]);
});

for (const sha of ['', 'main', 'HEAD']) {
  test(`repository-write runner refuses sha=${sha || '(empty)'} despite the merge argument positions`, async () => {
    const fake = fakeWith();
    const args = ['api', 'repos/williacj/rigger/pulls/12/merge', '-X', 'PUT', '-f', `sha=${sha}`, '-f', 'merge_method=merge'];
    await assert.rejects(onFake(fake, () => repositoryWriteRunner(args, { emitter: UNKILLED })), /repository-write runner refuses/);
    assert.deepEqual(fake.sent(), []);
  });
}

test('a refused comment rejects naming the forge reason', async () => {
  const fake = fakeWith({ pullRequests: [pull()], commentReplies: { 12: { status: '403', message: 'Resource not accessible by integration' } } });
  await assert.rejects(onFake(fake, () => writes().postComment(12, 'Review complete')), /postComment.*Resource not accessible by integration/);
  assert.equal(held(fake).pullRequests[0].comments?.length ?? 0, 0);
  assert.deepEqual(commentSent(fake), [expectedComment('Review complete')]);
});

for (const [name, args] of [
  ['a query', ['api', 'graphql', '-f', 'query=query { viewer { login } }']],
  ['an item mutation', ['api', 'graphql', '-f', 'query=mutation { updateProjectV2ItemFieldValue(input: {projectId: "P"}) { projectV2Item { id } } }']],
  ['a schema mutation', ['api', 'graphql', '-f', 'query=mutation { createLabel(input: {name: "x"}) { label { id } } }']],
  ['mergeBranch', ['api', 'graphql', '-f', 'query=mutation { mergeBranch(input: {base: "main"}) { clientMutationId } }']],
  ...['updateRef', 'createCommitOnBranch', 'updatePullRequestBranch', 'enablePullRequestAutoMerge'].map((name) => [name, ['api', 'graphql', '-f', `query=mutation { ${name}(input: {clientMutationId: "x"}) { clientMutationId } }`]]),
  ['a commit status', ['api', 'repos/williacj/rigger/statuses/abc', '-X', 'POST', '-f', 'state=success']],
  ['another REST call', ['api', 'repos/williacj/rigger/branches/main', '-X', 'DELETE']],
  ['a merge with no SHA', ['api', 'repos/williacj/rigger/pulls/12/merge', '-X', 'PUT', '-f', 'merge_method=merge']],
]) {
  test(`repository-write runner refuses ${name} before sending`, async () => {
    const fake = fakeWith();
    await assert.rejects(onFake(fake, () => repositoryWriteRunner(args)), /repository-write runner refuses/);
    assert.deepEqual(fake.sent(), []);
  });
}
