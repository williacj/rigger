// ABOUTME: Tests the read side's reads `rigger setup-gate` makes before its first write: the
// repository's own rulesets, a branch's status-check rules with their sources, and the Actions event
// policies' list and each detail, which `readEventPolicies` composes for `doctor`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { answerFakeGh, seedRepositoryAt } from './fake-gh.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const BOARD = { repo: 'acme/widgets', project: 6 };
const POLICY_VERSION = ['-H', 'X-GitHub-Api-Version: 2026-03-10'];

// The seeds below are shaped as gh 2.105.0 printed this repository's rulesets and rules on
// 2026-12-18, read-only (`rulesets/<id>` and `rules/branches/main`), with ids, names and pins
// replaced; and as gh printed the Actions policies on 2026-11-09
// (test/fixtures/rigger-actions-policy-2026-11-09.json). The fake gh lists each as its list read
// answers it.
const RULES = [
  { type: 'deletion' },
  { type: 'required_status_checks', parameters: { strict_required_status_checks_policy: false, do_not_enforce_on_create: false, required_status_checks: [{ context: 'rigger/gate', integration_id: 1001 }] } },
];
const ruleset = (id, enforcement = 'active') => ({
  id, name: `ruleset ${id}`, target: 'branch', source_type: 'Repository', source: BOARD.repo, enforcement, node_id: `RRS_${id}`,
  conditions: { ref_name: { exclude: [], include: ['~DEFAULT_BRANCH'] } }, rules: RULES, bypass_actors: [], current_user_can_bypass: 'never',
  created_at: '2026-09-24T19:18:26.505-04:00', updated_at: '2026-12-07T15:04:38.173-05:00',
});
const branchRule = (rulesetId, checks, source = 'Repository') => ({
  type: 'required_status_checks', ruleset_source_type: source, ruleset_source: source === 'Repository' ? BOARD.repo : 'acme', ruleset_id: rulesetId,
  parameters: { strict_required_status_checks_policy: false, do_not_enforce_on_create: false, required_status_checks: checks },
});
const protection = (checks, contexts = checks.map(({ context }) => context)) => ({ url: `https://api.github.com/repos/${BOARD.repo}/branches/main/protection`, required_status_checks: { strict: false, contexts, checks } });
const policy = (id, source_type = 'Repository') => ({
  id, name: `policy ${id}`, target: 'actions', source_type, source: BOARD.repo, enforcement: 'active',
  conditions: { workflow_path: { exclude: [], include: ['.github/workflows/rigger-gate.yml'] } },
  rules: [{ type: 'restrict_action_events', parameters: { allowed_events: ['pull_request_target', 'issues', 'issue_comment'] } }],
});
const refusal = (status, message) => ({ message, status: String(status) });

// What the fake gh does not model is answered here alone, by path: an answer lacking a field or
// holding one unusable, a refusal of a request the fake never refuses (the rulesets list, the
// policy list and classic protection), and a call L0's timeout ended, as `throughL0` hands one
// back. The fake refuses a branch's rules (`ruleFailures`) and a policy's detail (`policyFailures`).
// A failure is printed as the fake's `GhPrinted` prints one: `gh: <message> (HTTP nnn)` on stderr,
// the body on stdout, exit 1.
const ok = (value) => ({ status: 0, timedOut: false, timeout: 60_000, stdout: JSON.stringify(value), stderr: '' });
const failed = (status, message) => ({ status: 1, timedOut: false, timeout: 60_000, stdout: JSON.stringify(refusal(status, message)), stderr: `gh: ${message} (HTTP ${status})\n` });
const TIMED_OUT = { status: 143, timedOut: true, timeout: 60_000, stdout: '', stderr: '' };

/**
 * The reads over the fake gh, its repository seeded with `seed`, recording what they sent. A path
 * in `unmodelled` is answered with what it holds instead, for an answer the fake gh does not give.
 */
function forge(seed = {}, unmodelled = {}) {
  const statePath = join(temporaryDirectory('rigger-settings-reads-'), 'board.json');
  writeFileSync(statePath, JSON.stringify({ repo: BOARD.repo, project: BOARD.project, model: {}, writes: [], sent: [] }));
  seedRepositoryAt(statePath, seed);
  const sent = [];
  const send = async (command, args) => {
    sent.push(args);
    const path = args[1].slice(`repos/${BOARD.repo}/`.length);
    return Object.hasOwn(unmodelled, path) ? unmodelled[path] : { ...(await answerFakeGh(statePath, args)), timedOut: false };
  };
  return { reads: repositoryReads(BOARD, { send }), sent };
}

const rulesetPage = (page) => `rulesets?includes_parents=false&per_page=100&page=${page}`;
const rulePage = (page) => `rules/branches/main?per_page=100&page=${page}`;
const policyPage = (page) => `actions/policies?per_page=100&page=${page}`;

// Table R. Breaks caught: an inactive ruleset left out, a field the forge answered dropped, or a
// ruleset's rules not read from its detail.
test('Table R: the rulesets read answers each of the repository\'s own rulesets, active or not, with its id, name, enforcement and rules', async () => {
  const { reads, sent } = forge({ rulesets: [ruleset(21), ruleset(22, 'disabled'), ruleset(23, 'evaluate')] });
  const rules = [{ type: 'deletion', parameters: null }, { type: 'required_status_checks', parameters: RULES[1].parameters }];
  assert.deepEqual(await reads.readRulesets(), [
    { id: 21, name: 'ruleset 21', enforcement: 'active', rules },
    { id: 22, name: 'ruleset 22', enforcement: 'disabled', rules },
    { id: 23, name: 'ruleset 23', enforcement: 'evaluate', rules },
  ]);
  assert.deepEqual(sent.map((args) => args[1]), [rulesetPage(1), 'rulesets/21', 'rulesets/22', 'rulesets/23'].map((path) => `repos/${BOARD.repo}/${path}`));
});

// Breaks caught: two rules for one context merged into one, a rule's source dropped, classic
// protection answered as a ruleset, or a classic check's context or pin lost.
test('Table R: the branch-rules read answers each rule requiring a status check apart, a ruleset rule with its ruleset\'s id and source type, and classic protection as protection', async () => {
  const { reads } = forge({
    rules: { main: [{ type: 'deletion', ruleset_source_type: 'Repository', ruleset_source: BOARD.repo, ruleset_id: 21 }, branchRule(21, [{ context: 'rigger/gate', integration_id: 1001 }]), branchRule(31, [{ context: 'rigger/gate', integration_id: 2002 }, { context: 'ci' }], 'Organization')] },
    protections: { main: protection([{ context: 'rigger/gate', app_id: -1 }, { context: 'lint', app_id: 3003 }], ['rigger/gate', 'lint', 'docs']) },
  });
  assert.deepEqual(await reads.readBranchRules('main'), [
    { source: 'ruleset', ruleset: 21, sourceType: 'Repository', checks: [{ context: 'rigger/gate', integrationId: 1001 }] },
    { source: 'ruleset', ruleset: 31, sourceType: 'Organization', checks: [{ context: 'rigger/gate', integrationId: 2002 }, { context: 'ci', integrationId: null }] },
    { source: 'protection', checks: [{ context: 'rigger/gate', integrationId: null }, { context: 'lint', integrationId: 3003 }, { context: 'docs', integrationId: null }] },
  ]);
});

test('the branch-rules read answers two rules requiring one context, from two sources, as two rules', async () => {
  const { reads } = forge({ rules: { main: [branchRule(21, [{ context: 'rigger/gate', integration_id: 1001 }]), branchRule(31, [{ context: 'rigger/gate', integration_id: 1001 }], 'Organization')] } });
  const rules = await reads.readBranchRules('main');
  assert.equal(rules.length, 2);
  assert.deepEqual(rules.map(({ ruleset, sourceType }) => [ruleset, sourceType]), [[21, 'Repository'], [31, 'Organization']]);
});

test('Table R: classic branch protection absent on the branch, answered 404, is no protection rule', async () => {
  const { reads } = forge({ rules: { main: [branchRule(21, [{ context: 'rigger/gate', integration_id: 1001 }])] } });
  assert.deepEqual(await reads.readBranchRules('main'), [{ source: 'ruleset', ruleset: 21, sourceType: 'Repository', checks: [{ context: 'rigger/gate', integrationId: 1001 }] }]);
});

// Breaks caught: an inherited policy listed as the repository's own, or a policy's id dropped.
test('Table R: the event policies\' list read answers each of the repository\'s own policies\' id', async () => {
  const { reads } = forge({ policies: [policy(12504), policy(7, 'Organization'), policy(12505)] });
  assert.deepEqual(await reads.readEventPolicyList(), [12504, 12505]);
});

test('Table R: one event policy\'s detail read answers that policy\'s conditions and rules, or that policy\'s read refused alone', async () => {
  const { reads, sent } = forge({ policies: [policy(12504), policy(12505)], policyFailures: { 12505: refusal(404, 'Not Found') } });
  assert.deepEqual(await reads.readEventPolicy(12504), {
    id: 12504, name: 'policy 12504', enforcement: 'active', workflowPath: { include: ['.github/workflows/rigger-gate.yml'], exclude: [] }, events: [['pull_request_target', 'issues', 'issue_comment']],
  });
  await assert.rejects(reads.readEventPolicy(12505), /^Error: readEventPolicy on board 6 failed: reading the Actions event policy 12505 in acme\/widgets, gh: Not Found \(HTTP 404\)$/);
  const unconditioned = { ...policy(12506), conditions: {} };
  assert.deepEqual((await forge({ policies: [unconditioned] }).reads.readEventPolicy(12506)).workflowPath, null, 'a policy with no workflow_path condition answers none');
  assert.deepEqual(sent, [['api', `repos/${BOARD.repo}/actions/policies/12504`, '-X', 'GET', ...POLICY_VERSION], ['api', `repos/${BOARD.repo}/actions/policies/12505`, '-X', 'GET', ...POLICY_VERSION]]);
});

// Breaks caught: one refused detail failing the list read, or the other policies' detail reads.
test('one refused policy detail leaves the list read and the other policies\' detail reads answering, through the reads the verb makes', async () => {
  const { reads } = forge({ policies: [policy(1), policy(2), policy(3)], policyFailures: { 2: refusal(403, 'Forbidden') } });
  const ids = await reads.readEventPolicyList().catch((error) => error.message);
  assert.deepEqual(ids, [1, 2, 3]);
  const details = await Promise.all([1, 2, 3].map((id) => reads.readEventPolicy(id).then((held) => held.id, (error) => error.message)));
  assert.deepEqual(details, [1, 'readEventPolicy on board 6 failed: reading the Actions event policy 2 in acme/widgets, gh: Forbidden (HTTP 403)', 3]);
});

// Breaks caught: readEventPolicies answering doctor otherwise than at the merge base, as all or
// nothing, once composed from the two reads, or taking up the setup reads' stricter checks.
test('readEventPolicies answers doctor as at the merge base, on a list with no refused detail and on one with a refused detail', async () => {
  const policies = [policy(1), policy(9, 'Enterprise'), policy(3)];
  const whole = forge({ policies });
  assert.deepEqual((await whole.reads.readEventPolicies()).map(({ id, name }) => [id, name]), [[1, 'policy 1'], [3, 'policy 3']]);
  assert.deepEqual(whole.sent.map((args) => args[1]), [policyPage(1), 'actions/policies/1', 'actions/policies/3'].map((path) => `repos/${BOARD.repo}/${path}`));
  const refused = forge({ policies, policyFailures: { 1: refusal(404, 'Not Found') } });
  await assert.rejects(refused.reads.readEventPolicies(), /^Error: readEventPolicies on board 6 failed: reading the Actions event policies in acme\/widgets, policy 1, gh: Not Found \(HTTP 404\)$/);
  const { rules, ...ruleless } = policy(1);
  const lenient = forge({}, { [policyPage(1)]: ok({ total_count: 2, policies: [{ id: 1, source_type: 'Repository' }, { id: 5 }] }), 'actions/policies/1': ok(ruleless) });
  assert.deepEqual(await lenient.reads.readEventPolicies().catch((error) => error.message), [{ id: 1, name: 'policy 1', enforcement: 'active', workflowPath: { include: ['.github/workflows/rigger-gate.yml'], exclude: [] }, events: [] }]);
});

/**
 * Each read Table R names, called, with its first request's path and what its refusal names, and
 * for a request the fake gh refuses, the seed that has it refuse with `body`.
 */
const READS = {
  readRulesets: { call: (reads) => reads.readRulesets(), first: rulesetPage(1), names: 'readRulesets on board 6 failed: reading the rulesets in acme/widgets, ' },
  readBranchRules: { call: (reads) => reads.readBranchRules('main'), first: rulePage(1), names: 'readBranchRules on board 6 failed: reading the rules for branch main in acme/widgets, ', refused: (body) => ({ ruleFailures: { main: body } }) },
  readEventPolicyList: { call: (reads) => reads.readEventPolicyList(), first: policyPage(1), names: 'readEventPolicyList on board 6 failed: reading the Actions event policies in acme/widgets, ' },
  readEventPolicy: { call: (reads) => reads.readEventPolicy(12504), first: 'actions/policies/12504', names: 'readEventPolicy on board 6 failed: reading the Actions event policy 12504 in acme/widgets, ', refused: (body) => ({ policyFailures: { 12504: body } }) },
};

test('Table R: each read answered with a 4xx other than an absence 404, a 5xx, or no status by L0\'s timeout is that read refused, naming it', async () => {
  for (const [name, { call, first, names, refused }] of Object.entries(READS)) {
    for (const [status, message] of [[403, 'Forbidden'], [404, 'Not Found'], [502, 'Bad Gateway']]) {
      const { reads } = refused ? forge(refused(refusal(status, message))) : forge({}, { [first]: failed(status, message) });
      await assert.rejects(call(reads), (error) => error.message.startsWith(`${names}gh: ${message} (HTTP ${status})`), `${name}: ${status}`);
    }
    await assert.rejects(call(forge({}, { [first]: TIMED_OUT }).reads), (error) => error.message.startsWith(names), `${name}: timed out`);
  }
  for (const answer of [failed(403, 'Forbidden'), failed(404, 'Not Found'), failed(500, 'Server Error'), TIMED_OUT]) {
    const { reads } = forge({}, { 'branches/main/protection': answer });
    await assert.rejects(reads.readBranchRules('main'), (error) => error.message.startsWith(READS.readBranchRules.names), `protection: ${answer.stderr || 'timed out'}`);
  }
});

test('Table R: each read whose answer runs past one page reads every page and joins the answers', async () => {
  const numbered = (make) => Array.from({ length: 101 }, (_, index) => make(index + 1));
  const ids = numbered((id) => id);
  assert.deepEqual((await forge({ rulesets: numbered((id) => ruleset(id)) }).reads.readRulesets()).map(({ id }) => id), ids);
  assert.deepEqual((await forge({ rules: { main: numbered((id) => branchRule(id, [{ context: 'ci', integration_id: 1 }])) } }).reads.readBranchRules('main')).map(({ ruleset: id }) => id), ids);
  assert.deepEqual(await forge({ policies: numbered((id) => policy(id)) }).reads.readEventPolicyList(), ids);
});

test('each read refuses a gh answer that lacks a field Table R names, naming the read', async () => {
  const without = (value, field) => Object.fromEntries(Object.entries(value).filter(([key]) => key !== field));
  const listed = ({ conditions, rules, bypass_actors, current_user_can_bypass, ...held }) => held;
  const cases = [
    ['readRulesets', { [rulesetPage(1)]: ok([without(listed(ruleset(21)), 'id')]) }],
    ...['id', 'name', 'enforcement', 'rules'].map((field) => ['readRulesets', { [rulesetPage(1)]: ok([listed(ruleset(21))]), 'rulesets/21': ok(without(ruleset(21), field)) }]),
    ['readBranchRules', { [rulePage(1)]: ok([without(branchRule(21, [{ context: 'ci' }]), 'type')]) }],
    ['readBranchRules', { [rulePage(1)]: ok([without(branchRule(21, [{ context: 'ci' }]), 'ruleset_id')]) }],
    ['readBranchRules', { [rulePage(1)]: ok([without(branchRule(21, [{ context: 'ci' }]), 'ruleset_source_type')]) }],
    ['readBranchRules', { [rulePage(1)]: ok([branchRule(21, [{ integration_id: 1 }])]) }],
    ['readBranchRules', { 'branches/main/protection': ok({ required_status_checks: { strict: false, contexts: ['ci'] } }) }],
    ['readEventPolicyList', { [policyPage(1)]: ok({ total_count: 1, policies: [without(listed(policy(12504)), 'id')] }) }],
    ['readEventPolicyList', { [policyPage(1)]: ok({ total_count: 1, policies: [without(listed(policy(12504)), 'source_type')] }) }],
    ['readEventPolicyList', { [policyPage(1)]: ok({ total_count: 1 }) }],
    ...['id', 'name', 'enforcement', 'conditions', 'rules'].map((field) => ['readEventPolicy', { 'actions/policies/12504': ok(without(policy(12504), field)) }]),
    // A detail whose conditions or rules cannot be read: no answer of these says what the policy covers or allows.
    ...[[], null, 'all', { workflow_path: false }, { workflow_path: [] }, { workflow_path: { include: 'a.yml' } }].map((conditions) => ['readEventPolicy', { 'actions/policies/12504': ok({ ...policy(12504), conditions }) }]),
    ...[{}, [null], [{ parameters: { allowed_events: ['issues'] } }], [{ type: 7 }]].map((rules) => ['readEventPolicy', { 'actions/policies/12504': ok({ ...policy(12504), rules }) }]),
  ];
  for (const [name, unmodelled] of cases) {
    await assert.rejects(READS[name].call(forge({}, unmodelled).reads), (error) => error.message.startsWith(`${name} on board 6 failed: `), `${name}: ${JSON.stringify(unmodelled)}`);
  }
});
