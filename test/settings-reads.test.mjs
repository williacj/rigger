// ABOUTME: Tests the read side's reads `rigger setup-gate` makes before its first write: the
// repository's own rulesets, a branch's status-check rules with their sources, and the Actions event
// policies' list and each detail, which `readEventPolicies` composes for `doctor`.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { repositoryReads } from '../src/substrate/forge/read.mjs';

const BOARD = { repo: 'acme/widgets', project: 6 };
const POLICY_VERSION = ['-H', 'X-GitHub-Api-Version: 2026-03-10'];

// Each answer below is shaped as gh 2.105.0 printed it for this repository on 2026-12-18, read-only:
// `rulesets?includes_parents=false`, `rulesets/<id>` and `rules/branches/main`, with ids, names and
// pins replaced; and as gh printed the Actions policies on 2026-11-09
// (test/fixtures/rigger-actions-policies-2026-11-09.json and rigger-actions-policy-2026-11-09.json).
// A failure is printed as test/fake-gh.mjs's `GhPrinted` prints one: `gh: <message> (HTTP nnn)` on
// stderr, the body on stdout, exit 1. A call L0's timeout ended is handed back as `throughL0` hands it.
const listedRuleset = (id, enforcement = 'active') => ({
  id, name: `ruleset ${id}`, target: 'branch', source_type: 'Repository', source: BOARD.repo, enforcement, node_id: `RRS_${id}`,
  _links: { self: { href: `https://api.github.com/repos/${BOARD.repo}/rulesets/${id}` }, html: { href: `https://github.com/${BOARD.repo}/rules/${id}` } },
  created_at: '2026-09-24T19:18:26.505-04:00', updated_at: '2026-12-07T15:04:38.173-05:00',
});
const RULES = [
  { type: 'deletion' },
  { type: 'required_status_checks', parameters: { strict_required_status_checks_policy: false, do_not_enforce_on_create: false, required_status_checks: [{ context: 'rigger/gate', integration_id: 1001 }] } },
];
const rulesetDetail = (id, enforcement = 'active') => ({
  ...listedRuleset(id, enforcement), conditions: { ref_name: { exclude: [], include: ['~DEFAULT_BRANCH'] } }, rules: RULES, bypass_actors: [], current_user_can_bypass: 'never',
});
const branchRule = (rulesetId, checks, source = 'Repository') => ({
  type: 'required_status_checks', ruleset_source_type: source, ruleset_source: source === 'Repository' ? BOARD.repo : 'acme', ruleset_id: rulesetId,
  parameters: { strict_required_status_checks_policy: false, do_not_enforce_on_create: false, required_status_checks: checks },
});
const protection = (checks) => ({ url: `https://api.github.com/repos/${BOARD.repo}/branches/main/protection`, required_status_checks: { strict: false, contexts: checks.map(({ context }) => context), checks } });
const listedPolicy = (id, source_type = 'Repository') => ({ id, name: `policy ${id}`, target: 'actions', source_type, source: BOARD.repo, enforcement: 'active' });
const policyDetail = (id) => ({
  ...listedPolicy(id), conditions: { workflow_path: { exclude: [], include: ['.github/workflows/rigger-gate.yml'] } },
  rules: [{ type: 'restrict_action_events', parameters: { allowed_events: ['pull_request_target', 'issues', 'issue_comment'] } }],
});

const ok = (value) => ({ status: 0, timedOut: false, timeout: 60_000, stdout: JSON.stringify(value), stderr: '' });
const failed = (status, message) => ({ status: 1, timedOut: false, timeout: 60_000, stdout: JSON.stringify({ message, status: String(status) }), stderr: `gh: ${message} (HTTP ${status})\n` });
const TIMED_OUT = { status: 143, timedOut: true, timeout: 60_000, stdout: '', stderr: '' };
const NOT_PROTECTED = failed(404, 'Branch not protected');

/**
 * A forge answering each REST read by its path below the repository from `answers`, recording what
 * it was sent. A path it does not hold fails the test, so a read it was never meant to make shows.
 */
function forge(answers) {
  const sent = [];
  const send = (command, args) => {
    sent.push(args);
    const path = args[1].slice(`repos/${BOARD.repo}/`.length);
    assert.ok(Object.hasOwn(answers, path), `the test forge does not answer ${args.join(' ')}`);
    return answers[path];
  };
  return { reads: repositoryReads(BOARD, { send }), sent };
}

const rulesetPage = (page) => `rulesets?includes_parents=false&per_page=100&page=${page}`;
const rulePage = (page) => `rules/branches/main?per_page=100&page=${page}`;
const policyPage = (page) => `actions/policies?per_page=100&page=${page}`;

// Table R. Breaks caught: an inactive ruleset left out, a field the forge answered dropped, or a
// ruleset's rules not read from its detail.
test('Table R: the rulesets read answers each of the repository\'s own rulesets, active or not, with its id, name, enforcement and rules', async () => {
  const { reads, sent } = forge({
    [rulesetPage(1)]: ok([listedRuleset(21), listedRuleset(22, 'disabled'), listedRuleset(23, 'evaluate')]),
    'rulesets/21': ok(rulesetDetail(21)), 'rulesets/22': ok(rulesetDetail(22, 'disabled')), 'rulesets/23': ok(rulesetDetail(23, 'evaluate')),
  });
  assert.deepEqual(await reads.readRulesets(), [
    { id: 21, name: 'ruleset 21', enforcement: 'active', rules: [{ type: 'deletion', parameters: null }, { type: 'required_status_checks', parameters: RULES[1].parameters }] },
    { id: 22, name: 'ruleset 22', enforcement: 'disabled', rules: [{ type: 'deletion', parameters: null }, { type: 'required_status_checks', parameters: RULES[1].parameters }] },
    { id: 23, name: 'ruleset 23', enforcement: 'evaluate', rules: [{ type: 'deletion', parameters: null }, { type: 'required_status_checks', parameters: RULES[1].parameters }] },
  ]);
  assert.deepEqual(sent[0], ['api', `repos/${BOARD.repo}/${rulesetPage(1)}`, '-X', 'GET']);
});

// Breaks caught: two rules for one context merged into one, a rule's source dropped, or classic
// protection answered as a ruleset.
test('Table R: the branch-rules read answers each rule requiring a status check apart, a ruleset rule with its ruleset\'s id and source type, and classic protection as protection', async () => {
  const { reads } = forge({
    [rulePage(1)]: ok([{ type: 'deletion', ruleset_source_type: 'Repository', ruleset_source: BOARD.repo, ruleset_id: 21 }, branchRule(21, [{ context: 'rigger/gate', integration_id: 1001 }]), branchRule(31, [{ context: 'rigger/gate', integration_id: 2002 }, { context: 'ci' }], 'Organization')]),
    'branches/main/protection': ok(protection([{ context: 'rigger/gate', app_id: null }])),
  });
  assert.deepEqual(await reads.readBranchRules('main'), [
    { source: 'ruleset', ruleset: 21, sourceType: 'Repository', checks: [{ context: 'rigger/gate', integrationId: 1001 }] },
    { source: 'ruleset', ruleset: 31, sourceType: 'Organization', checks: [{ context: 'rigger/gate', integrationId: 2002 }, { context: 'ci', integrationId: null }] },
    { source: 'protection', checks: [{ context: 'rigger/gate', integrationId: null }] },
  ]);
});

test('the branch-rules read answers two rules requiring one context, from two sources, as two rules', async () => {
  const { reads } = forge({
    [rulePage(1)]: ok([branchRule(21, [{ context: 'rigger/gate', integration_id: 1001 }]), branchRule(31, [{ context: 'rigger/gate', integration_id: 1001 }], 'Organization')]),
    'branches/main/protection': NOT_PROTECTED,
  });
  const rules = await reads.readBranchRules('main');
  assert.equal(rules.length, 2);
  assert.deepEqual(rules.map(({ ruleset, sourceType }) => [ruleset, sourceType]), [[21, 'Repository'], [31, 'Organization']]);
});

test('Table R: classic branch protection absent on the branch, answered 404, is no protection rule', async () => {
  const { reads } = forge({ [rulePage(1)]: ok([branchRule(21, [{ context: 'rigger/gate', integration_id: 1001 }])]), 'branches/main/protection': NOT_PROTECTED });
  assert.deepEqual(await reads.readBranchRules('main'), [{ source: 'ruleset', ruleset: 21, sourceType: 'Repository', checks: [{ context: 'rigger/gate', integrationId: 1001 }] }]);
});

// Breaks caught: an inherited policy listed as the repository's own, or a policy's id dropped.
test('Table R: the event policies\' list read answers each of the repository\'s own policies\' id', async () => {
  const { reads } = forge({ [policyPage(1)]: ok({ total_count: 3, policies: [listedPolicy(12504), listedPolicy(7, 'Organization'), listedPolicy(12505)] }) });
  assert.deepEqual(await reads.readEventPolicyList(), [12504, 12505]);
});

test('Table R: one event policy\'s detail read answers that policy\'s conditions and rules, or that policy\'s read refused alone', async () => {
  const { reads, sent } = forge({ 'actions/policies/12504': ok(policyDetail(12504)), 'actions/policies/12505': failed(404, 'Not Found') });
  assert.deepEqual(await reads.readEventPolicy(12504), {
    id: 12504, name: 'policy 12504', enforcement: 'active', workflowPath: { include: ['.github/workflows/rigger-gate.yml'], exclude: [] }, events: [['pull_request_target', 'issues', 'issue_comment']],
  });
  await assert.rejects(reads.readEventPolicy(12505), /^Error: readEventPolicy on board 6 failed: reading the Actions event policy 12505 in acme\/widgets, gh: Not Found \(HTTP 404\)$/);
  assert.deepEqual(sent, [['api', `repos/${BOARD.repo}/actions/policies/12504`, '-X', 'GET', ...POLICY_VERSION], ['api', `repos/${BOARD.repo}/actions/policies/12505`, '-X', 'GET', ...POLICY_VERSION]]);
});

// Breaks caught: one refused detail failing the list read, or the other policies' detail reads.
test('one refused policy detail leaves the list read and the other policies\' detail reads answering, through the reads the verb makes', async () => {
  const { reads } = forge({
    [policyPage(1)]: ok({ total_count: 3, policies: [listedPolicy(1), listedPolicy(2), listedPolicy(3)] }),
    'actions/policies/1': ok(policyDetail(1)), 'actions/policies/2': failed(403, 'Forbidden'), 'actions/policies/3': ok(policyDetail(3)),
  });
  const ids = await reads.readEventPolicyList();
  assert.deepEqual(ids, [1, 2, 3]);
  const details = await Promise.all(ids.map((id) => reads.readEventPolicy(id).then((policy) => policy.id, (error) => error.message)));
  assert.deepEqual(details, [1, 'readEventPolicy on board 6 failed: reading the Actions event policy 2 in acme/widgets, gh: Forbidden (HTTP 403)', 3]);
});

// Breaks caught: readEventPolicies answering doctor otherwise than at the merge base, as all or
// nothing, once composed from the two reads.
test('readEventPolicies answers doctor as at the merge base, on a list with no refused detail and on one with a refused detail', async () => {
  const answers = { [policyPage(1)]: ok({ total_count: 2, policies: [listedPolicy(1), listedPolicy(9, 'Enterprise'), listedPolicy(3)] }), 'actions/policies/1': ok(policyDetail(1)), 'actions/policies/3': ok(policyDetail(3)) };
  const whole = forge(answers);
  assert.deepEqual((await whole.reads.readEventPolicies()).map(({ id, name }) => [id, name]), [[1, 'policy 1'], [3, 'policy 3']]);
  assert.deepEqual(whole.sent.map((args) => args[1]), [policyPage(1), 'actions/policies/1', 'actions/policies/3'].map((path) => `repos/${BOARD.repo}/${path}`));
  const refused = forge({ ...answers, 'actions/policies/1': failed(404, 'Not Found') });
  await assert.rejects(refused.reads.readEventPolicies(), /^Error: readEventPolicies on board 6 failed: reading the Actions event policies in acme\/widgets, policy 1, gh: Not Found \(HTTP 404\)$/);
});

/** Each read Table R names, called, with its first request's path and what its refusal names. */
const READS = {
  readRulesets: { call: (reads) => reads.readRulesets(), first: rulesetPage(1), names: 'readRulesets on board 6 failed: reading the rulesets in acme/widgets, ' },
  readBranchRules: { call: (reads) => reads.readBranchRules('main'), first: rulePage(1), names: 'readBranchRules on board 6 failed: reading the rules for branch main in acme/widgets, ' },
  readEventPolicyList: { call: (reads) => reads.readEventPolicyList(), first: policyPage(1), names: 'readEventPolicyList on board 6 failed: reading the Actions event policies in acme/widgets, ' },
  readEventPolicy: { call: (reads) => reads.readEventPolicy(12504), first: 'actions/policies/12504', names: 'readEventPolicy on board 6 failed: reading the Actions event policy 12504 in acme/widgets, ' },
};

test('Table R: each read answered with a 4xx other than an absence 404, a 5xx, or no status by L0\'s timeout is that read refused, naming it', async () => {
  for (const [name, { call, first, names }] of Object.entries(READS)) {
    for (const answer of [failed(403, 'Forbidden'), failed(404, 'Not Found'), failed(502, 'Bad Gateway'), TIMED_OUT]) {
      await assert.rejects(call(forge({ [first]: answer }).reads), (error) => error.message.startsWith(names), `${name}: ${answer.stderr || 'timed out'}`);
    }
  }
  for (const answer of [failed(403, 'Forbidden'), failed(500, 'Server Error'), TIMED_OUT]) {
    const { reads } = forge({ [rulePage(1)]: ok([]), 'branches/main/protection': answer });
    await assert.rejects(reads.readBranchRules('main'), (error) => error.message.startsWith(READS.readBranchRules.names), `protection: ${answer.stderr || 'timed out'}`);
  }
});

test('Table R: each read whose answer runs past one page reads every page and joins the answers', async () => {
  const hundred = (make) => Array.from({ length: 100 }, (_, index) => make(index + 1));
  const rulesets = forge({ [rulesetPage(1)]: ok(hundred((id) => listedRuleset(id))), [rulesetPage(2)]: ok([listedRuleset(101)]), ...Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`rulesets/${index + 1}`, ok(rulesetDetail(index + 1))])) });
  assert.deepEqual((await rulesets.reads.readRulesets()).map(({ id }) => id), Array.from({ length: 101 }, (_, index) => index + 1));
  const rules = forge({ [rulePage(1)]: ok(hundred((id) => branchRule(id, [{ context: 'ci', integration_id: 1 }]))), [rulePage(2)]: ok([branchRule(101, [{ context: 'rigger/gate', integration_id: 1001 }])]), 'branches/main/protection': NOT_PROTECTED });
  assert.deepEqual((await rules.reads.readBranchRules('main')).map(({ ruleset }) => ruleset), Array.from({ length: 101 }, (_, index) => index + 1));
  const policies = forge({ [policyPage(1)]: ok({ total_count: 101, policies: hundred((id) => listedPolicy(id)) }), [policyPage(2)]: ok({ total_count: 101, policies: [listedPolicy(101)] }) });
  assert.deepEqual(await policies.reads.readEventPolicyList(), Array.from({ length: 101 }, (_, index) => index + 1));
});

test('each read refuses a gh answer that lacks a field Table R names, naming the read', async () => {
  const without = (value, field) => Object.fromEntries(Object.entries(value).filter(([key]) => key !== field));
  const cases = [
    ['readRulesets', { [rulesetPage(1)]: ok([without(listedRuleset(21), 'id')]) }],
    ...['id', 'name', 'enforcement', 'rules'].map((field) => ['readRulesets', { [rulesetPage(1)]: ok([listedRuleset(21)]), 'rulesets/21': ok(without(rulesetDetail(21), field)) }]),
    ['readBranchRules', { [rulePage(1)]: ok([without(branchRule(21, [{ context: 'ci' }]), 'ruleset_id')]), 'branches/main/protection': NOT_PROTECTED }],
    ['readBranchRules', { [rulePage(1)]: ok([without(branchRule(21, [{ context: 'ci' }]), 'ruleset_source_type')]), 'branches/main/protection': NOT_PROTECTED }],
    ['readBranchRules', { [rulePage(1)]: ok([branchRule(21, [{ integration_id: 1 }])]), 'branches/main/protection': NOT_PROTECTED }],
    ['readBranchRules', { [rulePage(1)]: ok([]), 'branches/main/protection': ok({ required_status_checks: { strict: false, contexts: ['ci'] } }) }],
    ['readEventPolicyList', { [policyPage(1)]: ok({ total_count: 1, policies: [without(listedPolicy(12504), 'id')] }) }],
    ['readEventPolicyList', { [policyPage(1)]: ok({ total_count: 1 }) }],
    ...['id', 'name', 'enforcement'].map((field) => ['readEventPolicy', { 'actions/policies/12504': ok(without(policyDetail(12504), field)) }]),
  ];
  for (const [name, answers] of cases) {
    await assert.rejects(READS[name].call(forge(answers).reads), (error) => error.message.startsWith(`${name} on board 6 failed: `), `${name}: ${JSON.stringify(answers)}`);
  }
});
