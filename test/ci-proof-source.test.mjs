// ABOUTME: Ordinary recorded-source CI policy cases, evaluated without child processes or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWorkflow } from './ci-policy-fixtures.mjs';
import { evaluateCiPolicy, ciFacts, ciProof, ciFullFixture, ciCollectorFixture } from './ci-policy-fixtures.mjs';
import { ciNodeMajor } from './ci-policy-fixtures.mjs';
import { githubExpression, githubTruthy } from './ci-policy-fixtures.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { gateAnswer } from '../src/workflow/gate.mjs';

test('recorded CI Table A equal start and unmoved main retains full proof', async () => {
  const { facts, proof } = ciFullFixture();
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'BROAD_EXECUTED');
  const aggregate = (await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof }));
  assert.equal(aggregate.ok, true);
  assert.equal(aggregate.testedBase, 'c'.repeat(40));
  assert.equal(aggregate.mainAdvanced, false);
  assert.deepEqual(aggregate.source, proof.source);
});

test('recorded CI Table A stale start and unmoved main runs full against the recorded candidate', async () => {
  const { facts, proof } = ciFullFixture();
  facts.main.head = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'BROAD_EXECUTED');
  const plan = (await evaluateCiPolicy('runPolicy', { action: 'plan', facts }));
  assert.deepEqual(JSON.parse(plan.output.snapshot), proof.source);
  for (const worker of ['fast', 'full_ordinary', 'full_host']) {
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker })).ok, true, worker);
  }
  const aggregate = (await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof }));
  assert.equal(aggregate.ok, true);
  assert.equal(aggregate.testedBase, 'c'.repeat(40));
  assert.equal(aggregate.currentMain, 'e'.repeat(40));
  assert.equal(aggregate.mainAdvanced, true);
  assert.deepEqual(aggregate.source, proof.source);
});

test('recorded CI Table A equal start then main moves retains the planned proof', async () => {
  const { facts, proof } = ciFullFixture();
  const plan = (await evaluateCiPolicy('runPolicy', { action: 'plan', facts }));
  assert.deepEqual(JSON.parse(plan.output.snapshot), proof.source);
  facts.main.head = facts.live.base = 'e'.repeat(40);
  const aggregate = (await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof }));
  assert.equal(aggregate.ok, true);
  assert.equal(aggregate.testedBase, 'c'.repeat(40));
  assert.equal(aggregate.currentMain, 'e'.repeat(40));
  assert.equal(aggregate.mainAdvanced, true);
  assert.deepEqual(aggregate.source, proof.source);
});

test('recorded CI Table A stale start then main moves retains only the recorded source', async () => {
  const { facts, proof } = ciFullFixture();
  facts.main.head = 'e'.repeat(40);
  const plan = (await evaluateCiPolicy('runPolicy', { action: 'plan', facts }));
  assert.deepEqual(JSON.parse(plan.output.snapshot), proof.source);
  facts.main.head = 'f'.repeat(40);
  const aggregate = (await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof }));
  assert.equal(aggregate.ok, true);
  assert.equal(aggregate.testedBase, 'c'.repeat(40));
  assert.equal(aggregate.currentMain, 'f'.repeat(40));
  assert.equal(aggregate.mainAdvanced, true);
  assert.deepEqual(aggregate.source, proof.source);
});

test('recorded CI Table A changed head refuses old proof with main moved or unmoved', async () => {
  for (const main of ['c', 'e']) {
    const { facts, proof } = ciFullFixture();
    facts.main.head = main.repeat(40); facts.live.head = 'f'.repeat(40);
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID');
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof })).ok, false);
  }
});

test('recorded CI Table A nonowner full label runs no full worker', async () => {
  const { facts, proof } = ciFullFixture(); facts.sender = 'contributor';
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
  for (const worker of ['full_ordinary', 'full_host']) {
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker })).ok, false, worker);
  }
});

test('recorded CI Table A draft, closed and nonmain pull requests with the owner\'s ci:full run no full worker', async () => {
  for (const [change, mode] of [['draft', 'FAST_ELIGIBLE'], ['closed', 'INVALID'], ['nonmain', 'FAST_ELIGIBLE']]) {
    const { facts, proof } = ciFullFixture();
    if (change === 'draft') facts.pr.draft = facts.live.draft = true;
    if (change === 'closed') facts.pr.state = facts.live.state = 'closed';
    if (change === 'nonmain') facts.pr.baseRef = facts.live.baseRef = 'batch';
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, mode, change);
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker: 'full_host' })).ok, false, change);
  }
});

test('recorded CI nonmain policy retains the original recorded versus current base guard', async () => {
  const facts = ciFacts(); facts.pr.baseRef = facts.live.baseRef = 'batch';
  facts.live.base = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID', 'updated nonmain PR base remains refused');
});

test('recorded CI Table A label removal and another-label events plan fast only, and the policy refuses unlabeled', async () => {
  for (const [change, mode] of [['removed', 'FAST_ELIGIBLE'], ['unlabeled', 'INVALID'], ['other-label', 'FAST_ELIGIBLE']]) {
    const { facts, proof } = ciFullFixture();
    if (change === 'removed') facts.live.labels = [];
    if (change === 'unlabeled') facts.action = 'unlabeled';
    if (change === 'other-label') { facts.label = 'unrelated'; facts.live.labels.push('unrelated'); }
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, mode, change);
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker: 'full_host' })).ok, false, change);
  }
});

test('recorded CI proof refuses each changed immutable identity despite legitimate main drift', async () => {
  const { facts, proof } = ciFullFixture(); facts.main.head = facts.live.base = 'e'.repeat(40);
  for (const [key, value] of [
    ['sha', 'f'.repeat(40)], ['tree', 'f'.repeat(40)], ['parents', ['e'.repeat(40), 'd'.repeat(40)]],
    ['parents', ['d'.repeat(40), 'c'.repeat(40)]], ['head', 'f'.repeat(40)], ['base', 'e'.repeat(40)],
    ['baseRef', 'batch'], ['ref', 'refs/pull/8/merge'], ['event', 'push'],
  ]) {
    const changed = structuredClone(proof); changed.source[key] = value;
    assert.equal((await evaluateCiPolicy('guard', facts, changed)), false, key + ':' + JSON.stringify(value));
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof: changed })).ok, false, key);
  }
  const nonmain = structuredClone(facts); nonmain.pr.baseRef = nonmain.live.baseRef = 'batch'; nonmain.live.base = 'c'.repeat(40);
  const nonmainProof = ciProof(); nonmainProof.source.baseRef = 'batch';
  const aggregate = (await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts: nonmain, proof: nonmainProof }));
  assert.equal(aggregate.ok, true);
  assert.equal(aggregate.testedBase, 'c'.repeat(40));
  assert.equal(aggregate.currentMain, 'e'.repeat(40));
  assert.equal(aggregate.mainAdvanced, null, 'main advancement is inapplicable to a nonmain base');
});

test('recorded CI nonmain collector retains the original live base branch guard', async () => {
  const fixture = ciCollectorFixture();
  fixture.event.pull_request.base.ref = fixture.api['/repos/williacj/rigger/pulls/7'].base.ref = 'batch';
  fixture.api['/repos/williacj/rigger/git/ref/heads/batch'] = { object: { sha: 'e'.repeat(40) } };
  const collected = (await evaluateCiPolicy('collect', fixture)).answer;
  assert.equal(collected.complete, false, 'a moved nonmain base branch remains refused');
  assert.equal((await evaluateCiPolicy('policy', collected)).mode, 'INVALID');
});

test('recorded CI collector fails closed on unavailable visibility and malformed source facts', async () => {
  for (const change of ['missing-main', 'malformed-main', 'missing-current-base', 'changed-current-head', 'wrong-recorded-parent']) {
    const fixture = ciCollectorFixture();
    if (change === 'missing-main') delete fixture.api['/repos/williacj/rigger/git/ref/heads/main'];
    if (change === 'malformed-main') fixture.api['/repos/williacj/rigger/git/ref/heads/main'].object.sha = 'invalid';
    if (change === 'missing-current-base') delete fixture.api['/repos/williacj/rigger/pulls/7'].base.sha;
    if (change === 'changed-current-head') fixture.api['/repos/williacj/rigger/pulls/7'].head.sha = 'e'.repeat(40);
    if (change === 'wrong-recorded-parent') fixture.git[JSON.stringify(['show', '-s', '--format=%P', 'HEAD'])] = Buffer.from('e'.repeat(40) + ' ' + 'd'.repeat(40) + '\n').toString('base64');
    const facts = (await evaluateCiPolicy('collect', fixture)).answer;
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID', change);
  }
});


/** Reads the real name expression; this evaluator covers only the admitted canonical producer domain.
 * GitHub missing properties are empty strings. String equality is case-insensitive there; all
 * compared strings in this bounded fixture domain already have their canonical spelling.
 * https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
 * https://docs.github.com/en/actions/reference/workflows-and-actions/expressions
 */
function aggregateDisplayName(needs) {
  const job = parseWorkflow(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')).jobs.check;
  assert.equal(typeof job.name, 'string', 'the aggregate job declares its display name');
  assert.match(job.name, /^\$\{\{[\s\S]*\}\}$/);
  const context = { plan: { result: needs.plan?.result ?? '', outputs: { mode: needs.plan?.outputs?.mode ?? '' } } };
  return new Function('needs', 'github', 'return (' + job.name.slice(3, -2).trim() + ')')(context, needs.github ?? { event_name: 'pull_request', base_ref: 'main' });
}

test('a successful plan for a pull request into main takes the required aggregate name, whatever mode it answers', () => {
  assert.equal(aggregateDisplayName({ plan: { result: 'success', outputs: { mode: 'BROAD_DEFERRED' } } }), 'check (26)');
});

test('canonical nondeferred or unsuccessful plans retain the exact required aggregate name', () => {
  for (const needs of [
    { plan: { result: 'success', outputs: { mode: 'FAST_ELIGIBLE' } } },
    { plan: { result: 'success', outputs: { mode: 'BROAD_EXECUTED' } } },
    { plan: { result: 'success', outputs: { mode: 'MAIN_SMOKE' } } },
    { plan: { result: 'success', outputs: { mode: 'MAIN_FULL' } } },
    { plan: { result: 'success', outputs: { mode: 'INVALID' } } },
    { plan: { result: 'success', outputs: { mode: 'UNKNOWN' } } },
    { plan: { result: 'failure', outputs: { mode: 'BROAD_DEFERRED' } } },
    { plan: { result: 'cancelled', outputs: { mode: 'BROAD_DEFERRED' } } },
    { plan: { result: 'skipped', outputs: { mode: 'BROAD_DEFERRED' } } },
    { plan: { outputs: { mode: 'BROAD_DEFERRED' } } },
    { plan: { result: 'success', outputs: {} } },
    { plan: { result: 'success' } },
    {},
  ]) assert.equal(aggregateDisplayName(needs), 'check (26)', JSON.stringify(needs));
});

test('a code pull request into main verifies at the required name and later source invalidation supplies no proof', async () => {
  const facts = ciFacts(); facts.changes[0].path = 'src/workflow/action.mjs';
  const proof = ciProof('FAST_ELIGIBLE');
  const planned = { plan: { result: 'success', outputs: { mode: 'FAST_ELIGIBLE' } } };
  const verified = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof });
  assert.equal(verified.ok, true);
  assert.deepEqual(verified.source, proof.source);
  assert.equal(aggregateDisplayName(planned), 'check (26)');
  facts.live.head = 'e'.repeat(40);
  const invalidated = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof });
  assert.equal(invalidated.ok, false);
  assert.equal(aggregateDisplayName(planned), 'check (26)', 'a selected name does not change after planning');
  const eligible = ciFullFixture(); eligible.facts.live.head = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', ...eligible })).ok, false);
  assert.equal(aggregateDisplayName({ plan: { result: 'success', outputs: { mode: 'BROAD_EXECUTED' } } }), 'check (26)');
});

test('aggregate naming preserves the required job routing matrix and failure boundary', () => {
  const ci = parseWorkflow(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(ci.jobs).sort(), ['cancel_superseded', 'check', 'demo', 'fast', 'full_host', 'full_ordinary', 'host-record', 'mac_smoke', 'nightly', 'plan']);
  assert.deepEqual(ci.jobs.check.needs, ['plan', 'fast', 'full_ordinary', 'full_host', 'demo', 'cancel_superseded']);
  assert.equal(ci.jobs.check.if, "${{ always() && !(needs.plan.result == 'success' && github.ref == 'refs/heads/main' && ((github.event_name == 'schedule' || github.event_name == 'workflow_dispatch') && needs.plan.outputs.mode == 'MAIN_FULL' || github.event_name == 'schedule' && needs.plan.outputs.mode == 'MAIN_RUN')) }}");
  assert.deepEqual(ci.jobs.check.strategy, { 'fail-fast': 'false', matrix: { node: ['26'] } });
  assert.equal(ci.jobs.check['runs-on'], 'ubuntu-latest');
  assert.equal(ci.jobs.check['continue-on-error'], undefined);
  assert.equal(ci.jobs.check.steps.at(-1).run, 'node --input-type=module -e "$CI_POLICY"');
  assert.equal(ci.jobs.check.steps.at(-1).env.CI_POLICY_ACTION, 'aggregate');
  assert.equal(ci.jobs.check.steps.at(-1).if, undefined);
  assert.equal(ci.jobs.check.steps.at(-1)['continue-on-error'], undefined);
});

/** A recorded authenticated forward checkout; each case supplies its own provenance premise. */
function forwardFacts() {
  const facts = ciFacts(); facts.pr.testedBase = facts.checkout.parents[0] = 'e'.repeat(40);
  return facts;
}

test('equal PR collector records the authenticated checkout parent as testedBase without ancestry', async () => {
  const fixture = ciCollectorFixture();
  const { answer, calls } = await evaluateCiPolicy('collect', fixture);
  assert.equal(answer.complete, true);
  assert.equal(answer.pr.base, 'c'.repeat(40));
  assert.equal(answer.pr.testedBase, 'c'.repeat(40));
  assert.equal(Object.hasOwn(answer.pr, 'eventBaseAncestor'), false);
  assert.deepEqual(calls, [['rev-parse', 'HEAD'], ['rev-parse', 'HEAD^{tree}'], ['show', '-s', '--format=%P', 'HEAD'], ['diff', '--raw', '-z', '--no-renames', 'c'.repeat(40), 'a'.repeat(40)]]);
});

test('PR snapshots retain explicit eventBase beside the authenticated tested base', async () => {
  const plan = await evaluateCiPolicy('runPolicy', { action: 'plan', facts: ciFacts() });
  assert.deepEqual(JSON.parse(plan.output.snapshot), {
    event: 'pull_request', ref: 'refs/pull/7/merge', sha: 'a'.repeat(40), tree: 'b'.repeat(40),
    parents: ['c'.repeat(40), 'd'.repeat(40)], head: 'd'.repeat(40), base: 'c'.repeat(40), baseRef: 'main', eventBase: 'c'.repeat(40),
  });
});

test('PR policy refuses missing malformed or mismatched testedBase', async () => {
  for (const testedBase of [undefined, '', 'invalid', 'e'.repeat(40)]) {
    const facts = ciFacts(); facts.pr.testedBase = testedBase;
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID', String(testedBase));
  }
});

test('main policy accepts only authenticated forward event-base provenance', async () => {
  const facts = ciFacts(); facts.checkout.parents[0] = facts.pr.testedBase = 'e'.repeat(40);
  facts.pr.eventBaseAncestor = true; facts.main.head = facts.live.base = 'f'.repeat(40);
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
  const plan = await evaluateCiPolicy('runPolicy', { action: 'plan', facts });
  assert.deepEqual(JSON.parse(plan.output.snapshot), {
    event: 'pull_request', ref: 'refs/pull/7/merge', sha: 'a'.repeat(40), tree: 'b'.repeat(40),
    parents: ['e'.repeat(40), 'd'.repeat(40)], head: 'd'.repeat(40), base: 'e'.repeat(40), baseRef: 'main', eventBase: 'c'.repeat(40),
  });
});

/** Git's documented --is-ancestor success is empty output with exit zero; native controls verify it.
 * https://git-scm.com/docs/git-merge-base
 */
function forwardCollectorFixture() {
  const fixture = ciCollectorFixture();
  fixture.git[JSON.stringify(['show', '-s', '--format=%P', 'HEAD'])] = Buffer.from('e'.repeat(40) + ' ' + 'd'.repeat(40) + '\n').toString('base64');
  fixture.git[JSON.stringify(['merge-base', '--is-ancestor', 'c'.repeat(40), 'e'.repeat(40)])] = '';
  fixture.git[JSON.stringify(['diff', '--raw', '-z', '--no-renames', 'e'.repeat(40), 'a'.repeat(40)])] = Buffer.from(':000000 100644 0000000 1234567 A\0docs/journal/a.md\0').toString('base64');
  return fixture;
}

test('differing main bases require one forward ancestry command before collector provenance', async () => {
  const { answer, calls } = await evaluateCiPolicy('collect', forwardCollectorFixture());
  assert.equal(answer.complete, true);
  assert.equal(answer.pr.base, 'c'.repeat(40));
  assert.equal(answer.pr.testedBase, 'e'.repeat(40));
  assert.equal(answer.pr.eventBaseAncestor, true);
  assert.deepEqual(calls.filter((args) => args[0] === 'merge-base'), [['merge-base', '--is-ancestor', 'c'.repeat(40), 'e'.repeat(40)]]);
});

test('candidate classification excludes intervening nonjournal changes before testedBase', async () => {
  const fixture = forwardCollectorFixture();
  fixture.git[JSON.stringify(['diff', '--raw', '-z', '--no-renames', 'c'.repeat(40), 'a'.repeat(40)])] = Buffer.from(':000000 100644 0000000 1234567 A\0src/intervening.mjs\0').toString('base64');
  const { answer, calls } = await evaluateCiPolicy('collect', fixture);
  assert.deepEqual(answer.changes, [{ oldMode: '000000', newMode: '100644', status: 'A', path: 'docs/journal/a.md' }]);
  assert.equal((await evaluateCiPolicy('policy', answer)).mode, 'FAST_ELIGIBLE');
  assert.deepEqual(calls.at(-1), ['diff', '--raw', '-z', '--no-renames', 'e'.repeat(40), 'a'.repeat(40)]);
});

test('aggregate visibility distinguishes eventBase from testedBase and compares main to testedBase', async () => {
  const facts = forwardFacts();
  facts.pr.eventBaseAncestor = true; facts.main.head = facts.live.base = 'e'.repeat(40);
  const proof = ciProof(); proof.source.base = proof.source.parents[0] = 'e'.repeat(40);
  const result = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof });
  assert.equal(result.ok, true);
  assert.equal(result.testedBase, 'e'.repeat(40));
  assert.equal(result.eventBase, 'c'.repeat(40));
  assert.equal(result.mainAdvanced, false);
  facts.main.head = 'f'.repeat(40);
  const moved = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof });
  assert.equal(moved.ok, true); assert.equal(moved.mainAdvanced, true);
  assert.deepEqual(moved.source, { event: 'pull_request', ref: 'refs/pull/7/merge', sha: 'a'.repeat(40), tree: 'b'.repeat(40), parents: ['e'.repeat(40), 'd'.repeat(40)], head: 'd'.repeat(40), base: 'e'.repeat(40), baseRef: 'main', eventBase: 'c'.repeat(40) });
});

test('forward main provenance rejects absent false and nonboolean values', async () => {
  for (const provenance of [undefined, false, null, 1, 'true', {}]) {
    const facts = forwardFacts();
    facts.pr.eventBaseAncestor = provenance;
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID', String(provenance));
  }
});

test('collector refuses each ancestry failure without trusting event provenance', async () => {
  // execFileSync throws for nonzero status, launch errors, timeout and signal; no clock or process is patched.
  for (const properties of [{ status: 1 }, { status: 128 }, { code: 'ENOENT' }, { code: 'ETIMEDOUT', signal: 'SIGTERM' }, { status: null, signal: 'SIGKILL' }]) {
    const fixture = forwardCollectorFixture(); fixture.event.pull_request.eventBaseAncestor = true;
    const key = JSON.stringify(['merge-base', '--is-ancestor', 'c'.repeat(40), 'e'.repeat(40)]);
    Object.defineProperty(fixture.git, key, { get() { throw Object.assign(new Error('controlled ancestry failure'), properties); }, enumerable: true });
    const { answer, calls } = await evaluateCiPolicy('collect', fixture);
    assert.equal(answer.complete, false, JSON.stringify(properties));
    assert.match(answer.reason, /controlled ancestry failure/);
    assert.equal((await evaluateCiPolicy('policy', answer)).mode, 'INVALID');
    assert.equal(calls.filter((args) => args[0] === 'merge-base').length, 1);
    assert.equal(answer.pr?.eventBaseAncestor, undefined);
  }
});

test('ancestry provenance cannot authorize malformed or unrelated checkout identities', async () => {
  for (const corrupt of ['sha', 'event-sha', 'tree', 'head-only', 'reversed', 'extra', 'head', 'live-head', 'ref', 'number', 'owner', 'event-base']) {
    const facts = forwardFacts(); facts.pr.eventBaseAncestor = true;
    if (corrupt === 'sha') facts.checkout.sha = 'f'.repeat(40);
    if (corrupt === 'event-sha') facts.eventSha = '';
    if (corrupt === 'tree') facts.checkout.tree = 'invalid';
    if (corrupt === 'head-only') facts.checkout.parents = ['e'.repeat(40)];
    if (corrupt === 'reversed') facts.checkout.parents.reverse();
    if (corrupt === 'extra') facts.checkout.parents.push('f'.repeat(40));
    if (corrupt === 'head') facts.pr.head = 'f'.repeat(40);
    if (corrupt === 'live-head') facts.live.head = 'f'.repeat(40);
    if (corrupt === 'ref') facts.ref = 'refs/heads/main';
    if (corrupt === 'number') facts.pr.number = 8;
    if (corrupt === 'owner') facts.owner = 'other';
    if (corrupt === 'event-base') facts.pr.base = 'invalid';
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID', corrupt);
  }
});

test('complete PR proof refuses mutations or loss of either immutable base', async () => {
  const facts = forwardFacts(); facts.pr.eventBaseAncestor = true;
  const proof = ciProof(); proof.source.base = proof.source.parents[0] = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('guard', facts, proof)), true);
  for (const key of ['base', 'eventBase', 'sha', 'tree', 'head', 'ref', 'parents']) {
    const changed = structuredClone(proof); changed.source[key] = key === 'parents' ? ['f'.repeat(40), 'd'.repeat(40)] : 'f'.repeat(40);
    assert.equal((await evaluateCiPolicy('guard', facts, changed)), false, key);
  }
  const missing = structuredClone(proof); delete missing.source.eventBase;
  assert.equal((await evaluateCiPolicy('guard', facts, missing)), false);
  const changedEvent = structuredClone(facts); changedEvent.pr.base = 'f'.repeat(40);
  assert.equal((await evaluateCiPolicy('guard', changedEvent, proof)), false);
  const changedTested = structuredClone(facts); changedTested.pr.testedBase = changedTested.checkout.parents[0] = 'f'.repeat(40);
  assert.equal((await evaluateCiPolicy('guard', changedTested, proof)), false);
});

test('nonmain retains both base guards and never receives ancestry provenance', async () => {
  const testedMismatch = ciFacts(); testedMismatch.pr.baseRef = testedMismatch.live.baseRef = 'batch';
  testedMismatch.pr.testedBase = testedMismatch.checkout.parents[0] = 'e'.repeat(40); testedMismatch.pr.eventBaseAncestor = true;
  assert.equal((await evaluateCiPolicy('policy', testedMismatch)).mode, 'INVALID');
  const liveMismatch = ciFacts(); liveMismatch.pr.baseRef = liveMismatch.live.baseRef = 'batch'; liveMismatch.live.base = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('policy', liveMismatch)).mode, 'INVALID');
  const fixture = forwardCollectorFixture(); fixture.event.pull_request.base.ref = fixture.api['/repos/williacj/rigger/pulls/7'].base.ref = 'batch';
  fixture.api['/repos/williacj/rigger/git/ref/heads/batch'] = { object: { sha: 'c'.repeat(40) } };
  const { answer, calls } = await evaluateCiPolicy('collect', fixture);
  assert.equal(answer.pr?.eventBaseAncestor, undefined); assert.equal(calls.some((args) => args[0] === 'merge-base'), false);
  assert.equal((await evaluateCiPolicy('policy', answer)).mode, 'INVALID');
  fixture.api['/repos/williacj/rigger/git/ref/heads/batch'].object.sha = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('collect', fixture)).answer.complete, false);
});

test('a real nonjournal candidate never inherits journal-only base classification', async () => {
  const fixture = forwardCollectorFixture();
  fixture.git[JSON.stringify(['diff', '--raw', '-z', '--no-renames', 'e'.repeat(40), 'a'.repeat(40)])] = Buffer.from(':000000 100644 0000000 1234567 A\0src/candidate.mjs\0').toString('base64');
  const { answer } = await evaluateCiPolicy('collect', fixture);
  assert.equal((await evaluateCiPolicy('policy', answer)).mode, 'FAST_ELIGIBLE');
  assert.equal((await evaluateCiPolicy('runPolicy', { action: 'plan', facts: answer })).output.journalOnly, false, 'a source candidate is not journal-only');
  assert.deepEqual(answer.changes, [{ oldMode: '000000', newMode: '100644', status: 'A', path: 'src/candidate.mjs' }]);
});

test('non-PR routes preserve literal source shapes without event-base fields', async () => {
  for (const [event, mode, demoNeeded] of [['push', 'MAIN_SMOKE', false], ['schedule', 'MAIN_FULL', true], ['workflow_dispatch', 'MAIN_FULL', true], ['merge_group', 'BROAD_EXECUTED', true]]) {
    const facts = ciFacts(); delete facts.pr; delete facts.live;
    facts.event = event; facts.ref = 'refs/heads/main'; facts.main.head = 'a'.repeat(40);
    facts.after = 'a'.repeat(40);
    if (event === 'merge_group') facts.group = { head: 'a'.repeat(40), base: 'a'.repeat(40), baseRef: 'refs/heads/main', baseAncestor: true };
    assert.deepEqual(await evaluateCiPolicy('policy', facts), { mode, demoNeeded, sourceValid: true }, event);
    const plan = await evaluateCiPolicy('runPolicy', { action: 'plan', facts });
    assert.equal(plan.ok, true, event);
    assert.deepEqual(JSON.parse(plan.output.snapshot), { event, ref: 'refs/heads/main', sha: 'a'.repeat(40), tree: 'b'.repeat(40), parents: ['c'.repeat(40), 'd'.repeat(40)], head: 'a'.repeat(40), base: 'a'.repeat(40), baseRef: event === 'merge_group' ? 'refs/heads/main' : 'main' });
  }
});

test('inline CI worker admits exactly major 26 and restores the fixture Node version', async (t) => {
  const ci = parseWorkflow(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
  const policyJobs = Object.entries(ci.jobs).filter(([, job]) => job.steps.some((step) => step.env?.CI_POLICY_ACTION));
  assert.ok(policyJobs.length > 0, 'the workflow runs the inline policy');
  for (const [name, job] of policyJobs) {
    const installed = job.steps.find((step) => step.uses === 'actions/setup-node@v5').with['node-version'];
    if (name === 'full_host' || name === 'nightly') {
      assert.equal(installed, '26.13.1', name + ' installs the exact Node whose npm the host check vets');
      assert.equal(installed.split('.')[0], ciNodeMajor, name + ' installs the shared fixture major');
      continue;
    }
    const majors = installed === '${{ matrix.node }}' ? job.strategy.matrix.node : [installed];
    assert.deepEqual(majors, [ciNodeMajor], name + ' installs the shared fixture major');
  }
  const original = Object.getOwnPropertyDescriptor(process.versions, 'node');
  t.diagnostic(JSON.stringify({ node: process.version, descriptor: original }));
  assert.equal(original.configurable, true, 'the fixture can temporarily state the CI Node version');
  const facts = ciFacts(), proof = ciProof();
  for (const [major, expected] of [['24', false], ['25', false], ['26', true], ['27', false]]) {
    const worker = await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker: 'fast' }, {}, major);
    assert.equal(worker.ok, expected, 'worker major ' + major);
    assert.deepEqual(Object.getOwnPropertyDescriptor(process.versions, 'node'), original, 'restored after major ' + major);
  }
  assert.equal((await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker: 'fast' })).ok, true, 'default CI major');
  assert.deepEqual(Object.getOwnPropertyDescriptor(process.versions, 'node'), original, 'restored after the default major');
  await assert.rejects(evaluateCiPolicy('runPolicy', null, {}, '25'), TypeError);
  assert.deepEqual(Object.getOwnPropertyDescriptor(process.versions, 'node'), original, 'restored after the inline policy throws');
});

/** A main-targeting code pull request: `policy` plans it fast only unless a fresh owner event requests more. */
function deferredFacts(change = () => {}) {
  const facts = ciFacts(); facts.changes[0].path = 'src/workflow/action.mjs'; change(facts); return facts;
}

const plannedAs = (mode) => ({ plan: { result: 'success', outputs: { mode } } });

/** What the forge holds of one aggregate run: its evaluated job name and the policy's answer. */
async function aggregateCheckRun(id, needs, facts, proof) {
  const { ok } = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof });
  return { id, name: aggregateDisplayName(needs), status: 'completed', conclusion: ok ? 'success' : 'failure', app: { id: 15368 } };
}

/** The `Main` ruleset's Actions context, as `gh api repos/williacj/rigger/rules/branches/main` gave it on 2026-11-05. */
const REQUIRED_CHECK = { context: 'check (26)', integration_id: 15368 };

/** The engine's own read of `check (26)` at a head holding `runs`; the double answers GitHub's REST commit pages. */
async function requiredCheckAt(runs) {
  const send = async (_tool, args) => ({ status: 0, stdout: JSON.stringify(args[1].includes('/check-runs') ? { check_runs: runs } : []), stderr: '' });
  const states = await repositoryReads({ repo: 'williacj/rigger', project: 6 }, { send }).readCheckStates('d'.repeat(40), [REQUIRED_CHECK]);
  return states;
}

const gateRefusals = (checks) => gateAnswer({ comments: [], card: 1, pull: 2, head: 'd'.repeat(40), digest: 'e'.repeat(12), count: 1, judges: [], checks }).refusals.filter(({ check }) => check !== undefined);

test('Table A A1, A7, A8 and A9: a code run with its slower tiers skipped verifies, under the required name', async () => {
  for (const [name, change] of [
    ['A1 synchronize', () => {}],
    ['A7 another account adds ci:full', (facts) => { Object.assign(facts, { action: 'labeled', label: 'ci:full' }); facts.live.labels = ['ci:full']; }],
    ['A8 draft', (facts) => { facts.pr.draft = facts.live.draft = true; }],
    ['A8 draft with ci:full', (facts) => { Object.assign(facts, { action: 'labeled', sender: 'williacj', label: 'ci:full' }); facts.pr.draft = facts.live.draft = true; facts.live.labels = ['ci:full']; }],
    ['A9 another label added', (facts) => { Object.assign(facts, { action: 'labeled', sender: 'williacj', label: 'unrelated' }); facts.live.labels = ['unrelated']; }],
    ['A9 reopened', (facts) => { facts.action = 'reopened'; }],
  ]) {
    const facts = deferredFacts(change), proof = ciProof('FAST_ELIGIBLE');
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE', name);
    assert.equal(await evaluateCiPolicy('guard', facts, proof), true, name);
    const run = await aggregateCheckRun(1, plannedAs('FAST_ELIGIBLE'), facts, proof);
    assert.deepEqual([run.name, run.conclusion], ['check (26)', 'success'], name);
    assert.deepEqual([...new Set(Object.values(proof.results))].sort(), ['skipped', 'success'], name + ': no job of the run fails');
  }
});

test('Table A A3: a green code run puts a passed check (26) at its head, and the engine\'s gate refuses nothing', async () => {
  const facts = deferredFacts(), proof = ciProof('FAST_ELIGIBLE');
  const run = await aggregateCheckRun(1, plannedAs('FAST_ELIGIBLE'), facts, proof);
  assert.equal(run.conclusion, 'success');
  const states = await requiredCheckAt([run]);
  assert.deepEqual(states, { 'check (26)': { state: 'passed', creator: null } });
  assert.deepEqual(gateRefusals(states), []);
});

test('Table A A11: a code run with an owner ci:demo request verifies whatever demo concludes', async () => {
  const facts = deferredFacts((held) => { Object.assign(held, { action: 'labeled', sender: 'williacj', label: 'ci:demo' }); held.live.labels = ['ci:demo']; });
  assert.deepEqual(await evaluateCiPolicy('policy', facts), { mode: 'FAST_ELIGIBLE', demoNeeded: true, sourceValid: true });
  const proof = ciProof('FAST_ELIGIBLE'); proof.demoNeeded = true;
  proof.results.demo = 'success';
  assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof })).ok, true, 'demo success');
  for (const demo of ['failure', 'cancelled', 'skipped']) {
    proof.results.demo = demo;
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof })).ok, true, demo);
  }
});

test('Table A A12: a code run without the owner\'s ci:full verifies only with both full tiers skipped', async () => {
  const facts = deferredFacts();
  assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof: ciProof('FAST_ELIGIBLE') })).ok, true, 'both skipped');
  for (const tier of ['full_ordinary', 'full_host']) for (const result of ['success', 'failure', 'cancelled']) {
    const proof = ciProof('FAST_ELIGIBLE'); proof.results[tier] = result;
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof })).ok, false, tier + ':' + result);
  }
});

test('Table A A2: a code run whose fast tier did not succeed fails with a reason that names no missing proof', async () => {
  const facts = deferredFacts();
  for (const fast of ['failure', 'cancelled', 'skipped']) {
    const proof = ciProof('FAST_ELIGIBLE'); proof.results.fast = fast;
    const answer = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof });
    assert.equal(answer.ok, false, fast);
    assert.equal(answer.reason, 'current source or required tier result did not verify', fast);
    assert.equal((await aggregateCheckRun(1, plannedAs('FAST_ELIGIBLE'), facts, proof)).name, 'check (26)', fast);
  }
});

/** The aggregate's name in a run of `event_name` against `base_ref`; GitHub gives `base_ref` only on pull request events. */
const nameOn = (needs, event_name, base_ref) => aggregateDisplayName({ ...needs, github: { event_name, base_ref } });

/** A pull request constituent of the branch `batch`, with facts and proof as `policy` reads them there. */
function constituent() {
  const facts = ciFacts(), proof = ciProof();
  facts.pr.baseRef = facts.live.baseRef = 'batch'; proof.source.baseRef = 'batch'; facts.changes[0].path = 'src/workflow/action.mjs';
  return { facts, proof };
}

test('Table A A20: a pull request run against another base is never named check (26), whatever its plan answered', () => {
  for (const mode of ['FAST_ELIGIBLE', 'BROAD_DEFERRED', 'BROAD_EXECUTED', 'INVALID', '']) for (const result of ['success', 'failure', 'cancelled', 'skipped', '']) {
    const needs = { plan: { result, outputs: { mode } } };
    assert.equal(nameOn(needs, 'pull_request', 'batch'), 'broad deferred (26)', mode + ':' + result);
  }
  assert.equal(nameOn({ plan: { result: 'success', outputs: { mode: 'FAST_ELIGIBLE' } } }, 'pull_request', 'main'), 'check (26)', 'a main-targeting run keeps the required name');
  for (const [event, mode] of [['push', 'MAIN_SMOKE'], ['merge_group', 'BROAD_EXECUTED'], ['schedule', 'MAIN_FULL'], ['workflow_dispatch', 'MAIN_FULL']]) {
    assert.equal(nameOn(plannedAs(mode), event, ''), 'check (26)', event);
  }
});

test('Table A A20: a head green on another base holds no check (26) when retargeted, and a failed plan there fails under the other name', async () => {
  const { facts, proof } = constituent(), github = { event_name: 'pull_request', base_ref: 'batch' };
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
  const green = await aggregateCheckRun(1, { ...plannedAs('FAST_ELIGIBLE'), github }, facts, proof);
  assert.deepEqual([green.name, green.conclusion], ['broad deferred (26)', 'success']);
  assert.equal((await requiredCheckAt([green]))['check (26)'].state, 'absent', 'a retarget to main finds no check (26) at the head');
  const failed = structuredClone(proof); failed.results.plan = 'failure';
  const red = await aggregateCheckRun(2, { plan: { result: 'failure', outputs: {} }, github }, facts, failed);
  assert.deepEqual([red.name, red.conclusion], ['broad deferred (26)', 'failure']);
});

test('Table A A20: the policy refuses edited, and a journal-only pull request based on main gets check (26) from its synchronize run', async () => {
  const edited = ciFacts(); edited.action = 'edited';
  assert.equal((await evaluateCiPolicy('policy', edited)).mode, 'INVALID', 'a retarget fires edited, which starts no run');
  const facts = ciFacts();
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
  const run = await aggregateCheckRun(1, plannedAs('FAST_ELIGIBLE'), facts, ciProof());
  assert.deepEqual([run.name, run.conclusion], ['check (26)', 'success']);
  assert.equal((await requiredCheckAt([run]))['check (26)'].state, 'passed');
});

test('Table A A30: policy refuses a base that differs from main only in letter case, and the run fails', async () => {
  for (const baseRef of ['MAIN', 'Main', 'mAiN']) {
    const { facts, proof } = constituent(); facts.pr.baseRef = facts.live.baseRef = proof.source.baseRef = baseRef;
    assert.deepEqual(await evaluateCiPolicy('policy', facts), { mode: 'INVALID', demoNeeded: false, sourceValid: false }, baseRef);
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof })).ok, false, baseRef);
  }
  for (const baseRef of ['batch', 'mainline', 'Mainline']) {
    const { facts } = constituent(); facts.pr.baseRef = facts.live.baseRef = baseRef;
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE', baseRef);
  }
});

/** The `check` job's run at a labeled head: every tier passed, so it verifies under the required name. */
async function fullRunAt(id) {
  const { facts, proof } = ciFullFixture();
  return aggregateCheckRun(id, plannedAs('BROAD_EXECUTED'), facts, proof);
}

/** Moves a pull request to a later head by a push, the event that carries no label. */
function pushedHead(facts) {
  facts.pr.head = facts.live.head = facts.checkout.parents[1] = 'e'.repeat(40);
  facts.action = 'synchronize'; delete facts.label;
  return facts;
}

const jobRuns = (job, needs, github) => {
  const condition = parseWorkflow(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')).jobs[job].if;
  return new Function('needs', 'github', 'return (' + condition.slice(3, -2).trim() + ')')(needs, github);
};

test('Table A A4: the owner\'s ci:full labeled event with every tier passing puts a green check (26) at that head', async () => {
  const { facts } = ciFullFixture();
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'BROAD_EXECUTED');
  const run = await fullRunAt(1);
  assert.deepEqual([run.name, run.conclusion], ['check (26)', 'success']);
  assert.equal((await requiredCheckAt([run]))['check (26)'].state, 'passed');
});

test('Table A A5: a push after a green check (26) puts a passed check (26) at the new head from its fast run', async () => {
  const prior = await fullRunAt(1);
  assert.equal((await requiredCheckAt([prior]))['check (26)'].state, 'passed', 'the earlier head');
  const facts = pushedHead(deferredFacts()), proof = ciProof('FAST_ELIGIBLE'); proof.source.head = proof.source.parents[1] = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
  const states = await requiredCheckAt([await aggregateCheckRun(2, plannedAs('FAST_ELIGIBLE'), facts, proof)]);
  assert.deepEqual(gateRefusals(states), []);
});

test('Table A A6: a push with ci:full already on the pull request plans fast only and runs no full tier', async () => {
  const { facts, proof } = ciFullFixture(); pushedHead(facts); proof.source.head = proof.source.parents[1] = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
  proof.mode = 'FAST_ELIGIBLE';
  for (const worker of ['full_ordinary', 'full_host']) assert.equal((await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker })).ok, false, worker);
});

test('Table A A7: ci:full added by any account but the owner\'s plans fast only', async () => {
  const { facts } = ciFullFixture(); facts.sender = 'rigger-bot';
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
});

test('Table A A8: a draft code pull request plans fast only with or without the owner\'s ci:full', async () => {
  for (const labeled of [true, false]) {
    const facts = labeled ? ciFullFixture().facts : deferredFacts();
    facts.pr.draft = facts.live.draft = true;
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE', String(labeled));
  }
});

test('Table A A9: a green check (26) stays green through a later fast run at its head from another label or a reopen', async () => {
  const prior = await fullRunAt(1);
  for (const [name, change] of [['labeled unrelated', (facts) => { Object.assign(facts, { action: 'labeled', sender: 'williacj', label: 'unrelated' }); facts.live.labels = ['unrelated']; }], ['reopened', (facts) => { facts.action = 'reopened'; }]]) {
    const facts = deferredFacts(change), proof = ciProof('FAST_ELIGIBLE');
    const later = await aggregateCheckRun(2, plannedAs('FAST_ELIGIBLE'), facts, proof);
    assert.equal(later.name, 'check (26)', name);
    assert.equal((await requiredCheckAt([prior, later]))['check (26)'].state, 'passed', name);
  }
});

test('Table A A10: a failed check (26) gives way to a later passing run at its head, so the merge is no longer blocked', async () => {
  const { facts: labeled, proof: failing } = ciFullFixture(); failing.results.fast = 'failure';
  const prior = await aggregateCheckRun(1, plannedAs('BROAD_EXECUTED'), labeled, failing);
  assert.deepEqual([prior.name, prior.conclusion], ['check (26)', 'failure']);
  const later = await aggregateCheckRun(2, plannedAs('FAST_ELIGIBLE'), deferredFacts(), ciProof('FAST_ELIGIBLE'));
  assert.deepEqual(gateRefusals(await requiredCheckAt([prior, later])), []);
});

test('Table A A13: a mode, source or head differing between plan and the aggregate fails under the name plan selected', async () => {
  const facts = deferredFacts();
  const planMode = ciProof('BROAD_EXECUTED');
  assert.equal(await evaluateCiPolicy('guard', facts, planMode), false, 'mode');
  assert.equal((await aggregateCheckRun(1, plannedAs('BROAD_EXECUTED'), facts, planMode)).name, 'check (26)');
  const labeled = ciFullFixture().facts;
  assert.equal(await evaluateCiPolicy('guard', labeled, ciProof('FAST_ELIGIBLE')), false, 'mode the other way');
  assert.equal((await aggregateCheckRun(2, plannedAs('FAST_ELIGIBLE'), labeled, ciProof('FAST_ELIGIBLE'))).name, 'check (26)');
  const stale = ciProof('FAST_ELIGIBLE'); stale.source.tree = 'e'.repeat(40);
  assert.equal(await evaluateCiPolicy('guard', facts, stale), false, 'source');
  const moved = deferredFacts(); moved.live.head = 'e'.repeat(40);
  assert.equal(await evaluateCiPolicy('guard', moved, ciProof('FAST_ELIGIBLE')), false, 'head');
});

test('Table A A14: a main-targeting run whose plan did not succeed fails as check (26)', async () => {
  const facts = deferredFacts();
  for (const result of ['failure', 'cancelled', 'skipped']) {
    const proof = ciProof('FAST_ELIGIBLE'); proof.results.plan = result;
    const run = await aggregateCheckRun(1, { plan: { result, outputs: { mode: 'FAST_ELIGIBLE' } } }, facts, proof);
    assert.deepEqual([run.name, run.conclusion], ['check (26)', 'failure'], result);
  }
});

const RESULTS = ['success', 'failure', 'cancelled', 'skipped', '', undefined];
const JOBS = ['plan', 'fast', 'full_ordinary', 'full_host', 'demo', 'cancel_superseded'];

/** Every assignment of `RESULTS` to `JOBS`. */
function* resultCombinations(held = {}, at = 0) {
  if (at === JOBS.length) { yield { ...held }; return; }
  for (const result of RESULTS) yield* resultCombinations({ ...held, [JOBS[at]]: result }, at + 1);
}

/** A route's facts with no pull request, as the non-PR route test states them. */
function mainFacts(event) {
  const facts = ciFacts(); delete facts.pr; delete facts.live;
  Object.assign(facts, { event, ref: 'refs/heads/main', after: 'a'.repeat(40) }); facts.main.head = 'a'.repeat(40);
  return facts;
}

test('Table A A15: every other mode answers every result combination as the routing requires', async () => {
  const success = 'success', skipped = 'skipped';
  const closed = ciFacts(); closed.pr.state = closed.live.state = 'closed';
  // The combinations each mode's guard admits, written out from the merge base and D42 rule 1: an owner's ci:full into main requires no full tier.
  for (const [mode, facts, passing] of [
    ['FAST_ELIGIBLE', ciFacts(), { plan: success, fast: success, full_ordinary: skipped, full_host: skipped, demo: skipped, cancel_superseded: success }],
    ['MAIN_SMOKE', mainFacts('push'), { plan: success, fast: success, full_ordinary: skipped, full_host: skipped, demo: skipped }],
    ['BROAD_EXECUTED', ciFullFixture().facts, { plan: success, fast: success, full_ordinary: [success, 'failure', 'cancelled', skipped], full_host: [success, 'failure', 'cancelled', skipped], demo: skipped, cancel_superseded: success }],
    ['MAIN_FULL', mainFacts('schedule'), null],
    ['INVALID', closed, null],
  ]) {
    const planned = await evaluateCiPolicy('runPolicy', { action: 'plan', facts });
    assert.equal(planned.output.mode, mode);
    const proof = { mode, demoNeeded: mode === 'MAIN_FULL', sourceValid: true, source: planned.output.snapshot === '' ? ciProof().source : JSON.parse(planned.output.snapshot) };
    for (const results of resultCombinations()) {
      const expected = passing !== null && Object.entries(passing).every(([job, result]) => [result].flat().includes(results[job]));
      const held = { ...proof, results };
      assert.equal(await evaluateCiPolicy('guard', facts, held), expected, mode + ':' + JSON.stringify(results));
      const answer = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof: held });
      assert.deepEqual([answer.ok, answer.reason], [expected, 'current source or required tier result did not verify'], mode + ':' + JSON.stringify(results));
    }
  }
});

test('Table A A15: a journal-only head gets a green check (26) with no ci:full', async () => {
  const facts = ciFacts();
  assert.equal(facts.live.labels.includes('ci:full'), false);
  const run = await aggregateCheckRun(1, plannedAs('FAST_ELIGIBLE'), facts, ciProof());
  assert.deepEqual([run.name, run.conclusion], ['check (26)', 'success']);
});

test('Table A A16: a job named check (26) succeeds in a code run only where plan, fast and cancellation passed and no slower tier ran', async () => {
  const facts = deferredFacts();
  const names = new Map(RESULTS.map((result) => [result, aggregateDisplayName({ plan: { result, outputs: { mode: 'FAST_ELIGIBLE' } } })]));
  for (const results of resultCombinations()) {
    const { ok } = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof: { ...ciProof('FAST_ELIGIBLE'), results } });
    assert.equal(names.get(results.plan) === 'check (26)' && ok, ['plan', 'fast', 'cancel_superseded'].every((job) => results[job] === 'success') && ['full_ordinary', 'full_host', 'demo'].every((job) => results[job] === 'skipped'), JSON.stringify(results));
  }
});

test('Table A A21: a fork\'s run skips the cancellation job and the aggregate refuses', async () => {
  const github = { event_name: 'pull_request', repository: 'williacj/rigger', event: { pull_request: { head: { repo: { full_name: 'contributor/rigger' } } } } };
  const needs = { plan: { outputs: { snapshot: '{}' } } };
  assert.equal(jobRuns('cancel_superseded', needs, github), false);
  const proof = ciProof('FAST_ELIGIBLE'); proof.results.cancel_superseded = 'skipped';
  assert.equal((await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts: deferredFacts(), proof })).ok, false);
});

test('Table A A23: a rerun of a labeled run with the label still on runs the real tiers', async () => {
  const { facts, proof } = ciFullFixture(); const needs = plannedAs('BROAD_EXECUTED');
  const planned = await evaluateCiPolicy('runPolicy', { action: 'plan', facts });
  assert.equal(planned.output.mode, 'BROAD_EXECUTED');
  for (const worker of ['full_ordinary', 'full_host']) {
    assert.equal(jobRuns(worker, needs, {}), true, worker);
    assert.equal((await evaluateCiPolicy('runPolicy', { action: 'worker', facts, proof, worker })).ok, true, worker);
  }
});

test('Table A A24: a rerun of a labeled run with the label removed plans fast only and keeps check (26) passed', async () => {
  const prior = await fullRunAt(1);
  const { facts } = ciFullFixture(); facts.live.labels = [];
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
  const later = await aggregateCheckRun(2, plannedAs('FAST_ELIGIBLE'), facts, ciProof('FAST_ELIGIBLE'));
  assert.equal(later.name, 'check (26)');
  assert.equal((await requiredCheckAt([prior, later]))['check (26)'].state, 'passed');
});

test('Table A A25: a rerun of only the aggregate with the label removed turns check (26) red at that head', async () => {
  const prior = await fullRunAt(1);
  const { facts, proof } = ciFullFixture(); facts.live.labels = [];
  const later = await aggregateCheckRun(2, plannedAs('BROAD_EXECUTED'), facts, proof);
  assert.deepEqual([later.name, later.conclusion], ['check (26)', 'failure']);
  assert.equal((await requiredCheckAt([prior, later]))['check (26)'].state, 'failed');
});

test('Table A A26: a rerun of a fast-only run after the label was added stays fast only', async () => {
  const facts = deferredFacts((held) => { held.sender = 'williacj'; held.live.labels = ['ci:full']; });
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
});

test('Table A A27: a rerun at a head that has moved answers INVALID and fails check (26) at the old head', async () => {
  const prior = await fullRunAt(1);
  const { facts, proof } = ciFullFixture(); facts.live.head = 'e'.repeat(40);
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID');
  const later = await aggregateCheckRun(2, plannedAs('INVALID'), facts, { ...proof, mode: 'INVALID' });
  assert.deepEqual([later.name, later.conclusion], ['check (26)', 'failure']);
  assert.equal((await requiredCheckAt([prior, later]))['check (26)'].state, 'failed');
});

test('Table A A28: the label removed while a run is in flight fails its aggregate on the mode', async () => {
  const { facts, proof } = ciFullFixture(); facts.live.labels = [];
  const run = await aggregateCheckRun(1, plannedAs('BROAD_EXECUTED'), facts, proof);
  assert.deepEqual([run.name, run.conclusion], ['check (26)', 'failure']);
  assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'FAST_ELIGIBLE');
});

test('Table A A29: check (26) stands at its head after main advances, and the later aggregate still verifies', async () => {
  const { facts, proof } = ciFullFixture(); facts.main.head = facts.live.base = 'e'.repeat(40);
  const answer = await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof });
  assert.deepEqual([answer.ok, answer.mainAdvanced], [true, true]);
  assert.equal((await requiredCheckAt([await fullRunAt(1)]))['check (26)'].state, 'passed');
});

test('the plan publishes journalOnly from the checkout change list it is given, and from collected facts only without one', async () => {
  const journal = [{ status: 'A', oldMode: '000000', newMode: '100644', path: 'docs/journal/a.md' }];
  const source = [{ status: 'M', oldMode: '100644', newMode: '100644', path: 'src/workflow/gate.mjs' }];
  const plan = async (facts, changes) => (await evaluateCiPolicy('runPolicy', { action: 'plan', facts, changes })).output;
  const incomplete = { complete: false, reason: 'unavailable API page' };
  assert.deepEqual(await plan(ciFacts()).then((output) => [output.mode, output.journalOnly]), ['FAST_ELIGIBLE', true]);
  assert.deepEqual(await plan(ciFacts(), source).then((output) => [output.mode, output.journalOnly]), ['FAST_ELIGIBLE', false]);
  assert.deepEqual(await plan(incomplete, journal).then((output) => [output.mode, output.journalOnly]), ['INVALID', true]);
  assert.deepEqual(await plan(incomplete).then((output) => [output.mode, output.journalOnly]), ['INVALID', false]);
  assert.deepEqual(await plan(incomplete, [...journal, ...source]).then((output) => output.journalOnly), false);
});

test('localChanges reads the changes of a pull request merge against its first parent from Git alone, and nothing where Git cannot say', async () => {
  const fixture = ciCollectorFixture();
  const a = 'a'.repeat(40), c = 'c'.repeat(40), d = 'd'.repeat(40);
  const { answer, calls } = await evaluateCiPolicy('localChanges', fixture);
  assert.deepEqual(answer, [{ oldMode: '000000', newMode: '100644', status: 'A', path: 'docs/journal/a.md' }]);
  assert.deepEqual(calls.at(-1), ['diff', '--raw', '-z', '--no-renames', c, a]);
  for (const [name, parents] of [['one parent', c], ['three parents', [c, d, 'e'.repeat(40)].join(' ')], ['a malformed parent', c + ' not-a-sha']]) {
    const altered = ciCollectorFixture();
    altered.git[JSON.stringify(['show', '-s', '--format=%P', 'HEAD'])] = Buffer.from(parents + '\n').toString('base64');
    assert.equal((await evaluateCiPolicy('localChanges', altered)).answer, undefined, name);
  }
  const unanswered = ciCollectorFixture();
  delete unanswered.git[JSON.stringify(['diff', '--raw', '-z', '--no-renames', c, a])];
  assert.equal((await evaluateCiPolicy('localChanges', unanswered)).answer, undefined, 'an unanswered diff');
});

test('CI starts on a pull request opened, synchronized, reopened, ready for review or labeled, and never on edited or unlabeled', () => {
  const ci = parseWorkflow(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
  assert.deepEqual(ci.on.pull_request.types, ['opened', 'synchronize', 'reopened', 'ready_for_review', 'labeled']);
});

test('CI policy refuses a pull request fact whose action is edited', async () => {
  for (const facts of [ciFacts(), deferredFacts()]) {
    facts.action = 'edited';
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID', facts.changes[0].path);
  }
});

test('CI policy refuses a pull request fact whose action is unlabeled', async () => {
  for (const facts of [ciFacts(), deferredFacts()]) {
    facts.action = 'unlabeled';
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, 'INVALID', facts.changes[0].path);
  }
});

test('CI policy gives each kept pull request action on a ready main pull request its mode', async () => {
  const owner = (label) => (facts) => { Object.assign(facts, { action: 'labeled', sender: 'williacj', label }); facts.live.labels = [label]; };
  for (const [name, facts, mode] of [
    ['code opened', deferredFacts((facts) => { facts.action = 'opened'; }), 'FAST_ELIGIBLE'],
    ['code synchronize', deferredFacts(), 'FAST_ELIGIBLE'],
    ['code reopened', deferredFacts((facts) => { facts.action = 'reopened'; }), 'FAST_ELIGIBLE'],
    ['code ready_for_review', deferredFacts((facts) => { facts.action = 'ready_for_review'; }), 'FAST_ELIGIBLE'],
    ['code labeled ci:full by the owner', deferredFacts(owner('ci:full')), 'BROAD_EXECUTED'],
    ['code labeled ci:demo by the owner', deferredFacts(owner('ci:demo')), 'FAST_ELIGIBLE'],
    ['journal-only synchronize', ciFacts(), 'FAST_ELIGIBLE'],
  ]) {
    assert.deepEqual([facts.pr.baseRef, facts.pr.draft], ['main', false], name);
    assert.equal((await evaluateCiPolicy('policy', facts)).mode, mode, name);
  }
});

/** One modified or added regular file, as `parseRaw` reads it from `git diff --raw`. */
const changed = (path, status = 'M') => ({ status, oldMode: status === 'A' ? '000000' : '100644', newMode: '100644', path });
const ownerAdds = (label) => (facts) => { Object.assign(facts, { action: 'labeled', sender: 'williacj', label }); facts.live.labels = [label]; };

/** Card #1640's routing table for `D42` rule 1, one pull_request event to a row, its columns as the card gives them. */
const ROUTES = [
  { row: 'A', base: 'main', draft: false, change: changed('docs/testing-macos.md'), event: () => {}, full: false, demo: false, name: 'check (26)' },
  { row: 'B', base: 'main', draft: false, change: changed('src/workflow/action.mjs'), event: () => {}, full: false, demo: false, name: 'check (26)' },
  { row: 'C', base: 'main', draft: true, change: changed('src/workflow/action.mjs'), event: () => {}, full: false, demo: false, name: 'check (26)' },
  { row: 'D', base: 'main', draft: false, change: changed('docs/journal/a.md', 'A'), event: () => {}, full: false, demo: false, name: 'check (26)' },
  { row: 'E', base: 'main', draft: false, change: changed('src/workflow/action.mjs'), event: ownerAdds('ci:full'), full: true, demo: true, name: 'check (26)' },
  { row: 'F', base: 'main', draft: false, change: changed('docs/journal/a.md', 'A'), event: ownerAdds('ci:full'), full: true, demo: false, name: 'check (26)' },
  { row: 'G', base: 'main', draft: true, change: changed('src/workflow/action.mjs'), event: ownerAdds('ci:full'), full: false, demo: false, name: 'check (26)' },
  { row: 'H', base: 'main', draft: false, change: changed('src/workflow/action.mjs'), event: (facts) => { ownerAdds('ci:full')(facts); facts.sender = 'rigger-bot'; }, full: false, demo: false, name: 'check (26)' },
  { row: 'I', base: 'main', draft: false, change: changed('src/workflow/action.mjs'), event: ownerAdds('ci:demo'), full: false, demo: true, name: 'check (26)' },
  { row: 'J', base: 'batch', draft: false, change: changed('src/workflow/action.mjs'), event: () => {}, full: false, demo: false, name: 'broad deferred (26)' },
  { row: 'K', base: 'main', draft: true, change: changed('src/workflow/action.mjs'), event: ownerAdds('ci:demo'), full: false, demo: true, name: 'check (26)' },
  { row: 'L', base: 'main', draft: false, change: changed('docs/journal/a.md', 'A'), event: ownerAdds('ci:demo'), full: false, demo: true, name: 'check (26)' },
  { row: 'M', base: 'main', draft: false, change: changed('src/workflow/action.mjs'), event: (facts) => { ownerAdds('ci:full')(facts); facts.live.labels = []; }, full: false, demo: false, name: 'check (26)' },
  { row: 'N', base: 'main', draft: false, change: changed('src/workflow/action.mjs'), event: (facts) => { facts.action = 'ready_for_review'; }, full: false, demo: false, name: 'check (26)' },
];

const CI_TEXT = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');

/** The plan job's outputs as a later job reads them: each `jobs.plan.outputs` mapping evaluated over the policy step's outputs, which GitHub carries as strings. */
function planNeeds(output, text = CI_TEXT) {
  const steps = { policy: { outputs: Object.fromEntries(Object.entries(output).map(([key, value]) => [key, String(value)])) } };
  return { plan: { result: 'success', outputs: Object.fromEntries(Object.entries(parseWorkflow(text).jobs.plan.outputs).map(([key, mapping]) => [key, String(githubExpression(mapping, { steps }))])) } };
}

/** Whether GitHub starts `job` for these plan outputs: its `if:` read from `text`, evaluated by GitHub's documented expression rules. */
const githubJobRuns = (job, needs, github, text = CI_TEXT) => githubTruthy(githubExpression(parseWorkflow(text).jobs[job].if, { needs, github }));

/** The aggregate's display name: its `name:` read from `text`, evaluated by GitHub's documented expression rules. */
const githubAggregateName = (needs, github, text = CI_TEXT) => githubExpression(parseWorkflow(text).jobs.check.name, { needs, github });

/** A row's facts, the plan job's outputs as GitHub carries them (strings), and the proof the aggregate is handed. */
async function routed(route) {
  const facts = ciFacts();
  facts.changes = [{ ...route.change }];
  facts.pr.baseRef = facts.live.baseRef = route.base;
  facts.pr.draft = facts.live.draft = route.draft;
  route.event(facts);
  const { output } = await evaluateCiPolicy('runPolicy', { action: 'plan', facts });
  const needs = planNeeds(output);
  const github = { event_name: 'pull_request', base_ref: route.base };
  const results = { plan: 'success', fast: 'success', cancel_superseded: 'success', full_ordinary: route.full ? 'success' : 'skipped', full_host: route.full ? 'success' : 'skipped', demo: route.demo ? 'success' : 'skipped' };
  const proof = { mode: output.mode, demoNeeded: output.demoNeeded, sourceValid: true, source: output.snapshot === '' ? null : JSON.parse(output.snapshot), results };
  return { facts, needs, github, proof };
}

const aggregateOk = async (facts, proof) => (await evaluateCiPolicy('runPolicy', { action: 'aggregate', facts, proof })).ok;
const ranJobs = (route) => [...(route.full ? ['full_ordinary', 'full_host'] : []), ...(route.demo ? ['demo'] : [])];
const LABELED = ROUTES.filter(({ row }) => ['E', 'F', 'I', 'K', 'L'].includes(row));

test('D42 routing table: each row plans full_ordinary and full_host as its column gives', async () => {
  for (const route of ROUTES) {
    const { needs, github } = await routed(route);
    for (const job of ['full_ordinary', 'full_host']) assert.equal(githubJobRuns(job, needs, github), route.full, route.row + ':' + job);
  }
});

test('D42 routing table: each row plans demo as its column gives', async () => {
  for (const route of ROUTES) {
    const { needs, github } = await routed(route);
    assert.equal(githubJobRuns('demo', needs, github), route.demo, route.row);
  }
});

test('D42 routing table: each row\'s successful plan names the aggregate as its column gives', async () => {
  for (const route of ROUTES) {
    const { needs, github } = await routed(route);
    assert.equal(githubAggregateName(needs, github), route.name, route.row);
  }
});

test('D42 routing table: every row but J verifies with fast passing and each slower tier succeeded where it ran and skipped where not', async () => {
  for (const route of ROUTES.filter(({ row }) => row !== 'J')) {
    const { facts, proof } = await routed(route);
    assert.equal(await aggregateOk(facts, proof), true, route.row);
  }
});

test('D42 routing table: rows E, F, I, K and L verify when the slower tiers they ran failed', async () => {
  for (const route of LABELED) {
    const { facts, proof } = await routed(route);
    for (const job of ranJobs(route)) proof.results[job] = 'failure';
    assert.equal(await aggregateOk(facts, proof), true, route.row);
  }
});

test('D42 routing table: rows E, F, I, K and L verify when the slower tiers they ran were cancelled', async () => {
  for (const route of LABELED) {
    const { facts, proof } = await routed(route);
    for (const job of ranJobs(route)) proof.results[job] = 'cancelled';
    assert.equal(await aggregateOk(facts, proof), true, route.row);
  }
});

test('D42 routing table: every row but J fails when fast fails', async () => {
  for (const route of ROUTES.filter(({ row }) => row !== 'J')) {
    const { facts, proof } = await routed(route);
    proof.results.fast = 'failure';
    assert.equal(await aggregateOk(facts, proof), false, route.row);
  }
});

test('D42 routing table: rows A to D fail when a full_host nobody planned reports success', async () => {
  for (const route of ROUTES.filter(({ row }) => ['A', 'B', 'C', 'D'].includes(row))) {
    const { facts, proof } = await routed(route);
    proof.results.full_host = 'success';
    assert.equal(await aggregateOk(facts, proof), false, route.row);
  }
});

test('D42 routing table: row B fails on a moved live head, a failed cancellation job, or a mode the policy did not plan', async () => {
  const row = ROUTES.find(({ row }) => row === 'B');
  const moved = await routed(row); moved.facts.live.head = 'e'.repeat(40);
  assert.equal(await aggregateOk(moved.facts, moved.proof), false, 'live head');
  const cancel = await routed(row); cancel.proof.results.cancel_superseded = 'failure';
  assert.equal(await aggregateOk(cancel.facts, cancel.proof), false, 'cancel_superseded');
  const mode = await routed(row); mode.proof.mode = 'BROAD_EXECUTED';
  assert.equal(await aggregateOk(mode.facts, mode.proof), false, 'expected mode');
});

// GitHub's expression rules, as https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#operators
// states them: strings compare ignoring case, mismatched types compare as numbers (null 0, true 1,
// false 0, a string parsed as a JSON number, '' 0, otherwise NaN), and '' escapes a quote inside a
// single-quoted string. && and || hand back an operand, as the page's `cond && 'a' || 'b'` example
// relies on. https://docs.github.com/en/actions/reference/workflows-and-actions/contexts gives a
// missing property as an empty string.
test('the GitHub expression evaluator answers each documented comparison, coercion and operand rule', () => {
  const at = (text, contexts = {}) => githubExpression('${{ ' + text + ' }}', contexts);
  for (const [text, expected] of [
    ["'BROAD_EXECUTED' == 'broad_executed'", true],
    ["'main' != 'MAIN'", false],
    ["'main' != 'batch'", true],
    ["'true' == 'TRUE'", true],
    ['true == 1', true],
    ['false == 0', true],
    ['null == 0', true],
    ["'' == 0", true],
    ["'1.5' == 1.5", true],
    ["'abc' == 0", false],
    ["'abc' != 0", true],
    ["true == 'true'", false],
    ["'it''s' == 'IT''S'", true],
    ["'a' && 'b' || 'c'", 'b'],
    ["'' && 'b' || 'c'", 'c'],
    ['0 || null', null],
    ["!''", true],
    ["!'false'", false],
    ["(1 == 1) && 'x'", 'x'],
  ]) assert.deepEqual(at(text), expected, text);
  assert.equal(at('needs.plan.outputs.mode', { needs: { plan: { outputs: {} } } }), '', 'a missing output');
  assert.equal(at('github.base_ref', { github: {} }), '', 'a missing property');
  assert.equal(at('needs.plan.outputs.DEMONEEDED', { needs: { plan: { outputs: { demoNeeded: 'true' } } } }), 'true', 'a property named in another case');
  assert.equal(at('NEEDS.Plan.outputs.mode', { needs: { plan: { outputs: { mode: 'FAST_ELIGIBLE' } } } }), 'FAST_ELIGIBLE', 'a context named in another case');
  for (const [value, truthy] of [[false, false], [0, false], ['', false], [null, false], ['false', true], ['0', true], [true, true]]) {
    assert.equal(githubTruthy(value), truthy, JSON.stringify(value));
  }
  for (const text of ['"main"', "'a' = 'b'"]) assert.throws(() => at(text), /expression/, text);
});


test('a non-draft pull request into batch with a source change and the owner\'s ci:demo fails its aggregate on a failed demo and passes on a successful one', async () => {
  const route = { row: 'batch ci:demo', base: 'batch', draft: false, change: changed('src/workflow/action.mjs'), event: ownerAdds('ci:demo'), full: false, demo: true };
  const { facts, proof } = await routed(route);
  assert.deepEqual([proof.mode, proof.demoNeeded], ['FAST_ELIGIBLE', true], 'the plan the policy makes for this event');
  assert.deepEqual(proof.results, { plan: 'success', fast: 'success', cancel_superseded: 'success', full_ordinary: 'skipped', full_host: 'skipped', demo: 'success' });
  assert.equal(await aggregateOk(facts, proof), true, 'demo success');
  proof.results.demo = 'failure';
  assert.equal(await aggregateOk(facts, proof), false, 'demo failure');
});

test('a merge group for main with demo planned fails its aggregate on a failed demo and passes on a successful one', async () => {
  const facts = ciFacts(); delete facts.pr; delete facts.live;
  Object.assign(facts, { event: 'merge_group', ref: 'refs/heads/gh-readonly-queue/main/pr-7-' + 'd'.repeat(40) });
  facts.group = { head: 'a'.repeat(40), base: 'c'.repeat(40), baseRef: 'refs/heads/main', baseAncestor: true };
  const { output } = await evaluateCiPolicy('runPolicy', { action: 'plan', facts });
  assert.deepEqual([output.mode, output.demoNeeded], ['BROAD_EXECUTED', true], 'the plan the policy makes for a merge group');
  const needs = planNeeds(output);
  assert.equal(githubJobRuns('demo', needs, { event_name: 'merge_group' }), true, 'demo is planned');
  assert.equal(githubJobRuns('cancel_superseded', needs, { event_name: 'merge_group' }), false, 'the cancellation job runs only for a pull_request event');
  const proof = { mode: output.mode, demoNeeded: output.demoNeeded, sourceValid: true, source: JSON.parse(output.snapshot),
    results: { plan: 'success', fast: 'success', full_ordinary: 'success', full_host: 'success', cancel_superseded: 'skipped', demo: 'success' } };
  assert.equal(await aggregateOk(facts, proof), true, 'demo success');
  proof.results.demo = 'failure';
  assert.equal(await aggregateOk(facts, proof), false, 'demo failure');
});

test('the owner\'s ci:full plans the demo for unknown or mixed impact, and not for regular journal-only or package-budget-only changes', async () => {
  for (const [paths, demo] of [
    [['unclassified-tool.py'], true],
    [['src/workflow/action.mjs'], true],
    [['docs/journal/a.md'], false],
    [['test/package-budget.test.mjs'], false],
    [['docs/journal/a.md', 'unclassified-tool.py'], true],
    [['test/package-budget.test.mjs', 'unclassified-tool.py'], true],
    [['docs/journal/a.md', 'test/package-budget.test.mjs'], true],
  ]) for (const status of ['A', 'M']) {
    const facts = ciFacts(); ownerAdds('ci:full')(facts);
    facts.changes = paths.map((path) => changed(path, status));
    assert.deepEqual(await evaluateCiPolicy('policy', facts), { mode: 'BROAD_EXECUTED', demoNeeded: demo, sourceValid: true }, status + ':' + paths.join(','));
  }
});

test('a journal entry that is deleted, renamed, retyped, a symlink, a gitlink, executable, nested or hidden is not journal-only, so the owner\'s ci:full plans the demo', async () => {
  for (const change of [
    { status: 'D', oldMode: '100644', newMode: '000000' },
    { status: 'R', oldMode: '100644', newMode: '100644' },
    { status: 'T', oldMode: '100644', newMode: '120000' },
    { newMode: '120000' }, { newMode: '160000' }, { newMode: '100755' },
    { path: 'docs/journal/nested/a.md' }, { path: 'docs/journal/.hidden.md' },
  ]) {
    const facts = ciFacts(); ownerAdds('ci:full')(facts); Object.assign(facts.changes[0], change);
    const { output } = await evaluateCiPolicy('runPolicy', { action: 'plan', facts });
    assert.deepEqual([output.mode, output.journalOnly, output.demoNeeded], ['BROAD_EXECUTED', false, true], JSON.stringify(change));
  }
  const regular = ciFacts(); ownerAdds('ci:full')(regular);
  const { output } = await evaluateCiPolicy('runPolicy', { action: 'plan', facts: regular });
  assert.deepEqual([output.mode, output.journalOnly, output.demoNeeded], ['BROAD_EXECUTED', true, false], 'a regular journal addition');
});

test('the inline policy plans an unlabeled complete pull request fast-only, into main or another branch, and refuses incomplete or inconsistent facts', async () => {
  const mode = async (facts) => (await evaluateCiPolicy('policy', facts)).mode;
  const mixed = ciFacts(); mixed.changes.push(changed('src/workflow/gate.mjs'));
  assert.equal(await mode(mixed), 'FAST_ELIGIBLE', 'a mixed change into main');
  const nonmain = structuredClone(mixed); nonmain.pr.baseRef = nonmain.live.baseRef = 'batch';
  assert.equal(await mode(nonmain), 'FAST_ELIGIBLE', 'a mixed change into batch');
  const advanced = ciFacts(); advanced.live.base = 'e'.repeat(40);
  assert.equal(await mode(advanced), 'FAST_ELIGIBLE', 'a fresh PR base does not replace the recorded base');
  for (const main of [undefined, { head: '' }, { head: 'e'.repeat(40), defaultBranch: 'other' }]) {
    const unavailable = ciFacts(); unavailable.main = main;
    assert.equal(await mode(unavailable), 'INVALID', 'unavailable actual main: ' + JSON.stringify(main));
  }
  for (const corrupt of ['complete', 'head', 'base', 'tree', 'parents', 'path-list']) {
    const facts = ciFacts();
    if (corrupt === 'complete') facts.complete = false;
    if (corrupt === 'head') facts.live.head = 'e'.repeat(40);
    if (corrupt === 'base') facts.pr.base = 'e'.repeat(40);
    if (corrupt === 'tree') facts.checkout.tree = '';
    if (corrupt === 'parents') facts.checkout.parents.reverse();
    if (corrupt === 'path-list') delete facts.changes;
    assert.equal(await mode(facts), 'INVALID', corrupt);
  }
});

test('an owner\'s ci:full run whose planned demo or full tier result is missing fails its aggregate', async () => {
  for (const tier of ['demo', 'full_ordinary', 'full_host']) for (const result of ['', undefined]) {
    const { facts, proof } = await routed(ROUTES.find(({ row }) => row === 'E'));
    proof.results[tier] = result;
    assert.equal(await aggregateOk(facts, proof), false, tier + ':' + JSON.stringify(result));
  }
});

/**
 * The UTC minutes of one day a five-field cron entry fires in, for the forms GitHub documents for
 * `on.schedule` (https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule):
 * a number, `*`, a list and a step. Any day-of-month, month or weekday other than `*` is refused,
 * since an entry restricted by day does not fire every day.
 */
function cronMinutesOfDay(cron) {
  const fields = cron.trim().split(/\s+/);
  assert.equal(fields.length, 5, 'a five-field cron: ' + cron);
  assert.deepEqual(fields.slice(2), ['*', '*', '*'], 'an entry restricted by day: ' + cron);
  const values = (field, size) => new Set(field.split(',').flatMap((part) => {
    const [range, step = '1'] = part.split('/');
    const [low, high] = range === '*' ? [0, size - 1] : range.includes('-') ? range.split('-').map(Number) : [Number(range), step === '1' ? Number(range) : size - 1];
    assert.ok(Number.isInteger(low) && Number.isInteger(high) && Number.isInteger(Number(step)), 'a field this reader does not read: ' + cron);
    const held = [];
    for (let value = low; value <= high; value += Number(step)) held.push(value);
    return held;
  }));
  const minutes = values(fields[0], 60), hours = values(fields[1], 24);
  return [...hours].flatMap((hour) => [...minutes].map((minute) => hour * 60 + minute));
}

const schedules = () => parseWorkflow(CI_TEXT).on.schedule.map((entry) => entry.cron);
const dailyEntries = () => schedules().filter((cron) => new Set(cronMinutesOfDay(cron).map((minute) => Math.floor(minute / 60))).size === 1);
const hourlyEntries = () => schedules().filter((cron) => !dailyEntries().includes(cron));

test('D42 rule 2: ci.yml declares schedule entries that fire at least once in every UTC hour', () => {
  const hours = new Set(hourlyEntries().flatMap(cronMinutesOfDay).map((minute) => Math.floor(minute / 60)));
  assert.deepEqual([...hours].sort((a, b) => a - b), Array.from({ length: 24 }, (_, hour) => hour));
});

test('D42 rule 2: no hourly schedule entry fires in the minute the daily entry fires', () => {
  assert.deepEqual(dailyEntries(), ['0 3 * * *'], 'the daily entry keeps its base time');
  const daily = new Set(dailyEntries().flatMap(cronMinutesOfDay));
  for (const cron of hourlyEntries()) {
    assert.deepEqual(cronMinutesOfDay(cron).filter((minute) => daily.has(minute)), [], cron);
  }
});

// D42 rule 2's main run. The forge doubles follow GitHub's documented response shapes:
// https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-workflow (`total_count`,
// `workflow_runs` with `id`, `run_number`, `head_sha`, `status`, `conclusion`, `event`, `head_branch`,
// `display_title`, `path`; pages by `per_page` and `page`, at most 1,000 rows for a filtered list) and
// https://docs.github.com/en/rest/actions/workflow-jobs#list-jobs-for-a-workflow-run (`total_count`, `jobs` with
// `id`, `name`, `status` among queued, in_progress, completed, waiting, requested, pending, and `conclusion`
// among success, failure, neutral, cancelled, skipped, timed_out, action_required, or null). A page with
// rows after it carries `Link: <...>; rel="next"`
// (https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api). Past the cap,
// a filtered list answered `{ total_count: 0, workflow_runs: [] }`, as a reviewer observed on this
// repository on 2026-12-10 with `gh api 'repos/williacj/rigger/actions/workflows/ci.yml/runs?event=pull_request&per_page=100&page=11'`.
// `display_title` is the run's `run-name` where that is not whitespace
// (https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#run-name).
const MAIN_HEAD = 'a'.repeat(40), TESTED = 'f'.repeat(40), MAIN_TREE = 'b'.repeat(40), MAIN_PARENT = 'c'.repeat(40);
const SLOW = ['full_ordinary', 'full_host', 'demo'];
const API = 'https://api.github.com';
const RUNS_PATH = '/repos/williacj/rigger/actions/workflows/ci.yml/runs?event=schedule&branch=main&per_page=100&page=1';
const runsPage = (page) => RUNS_PATH.replace(/page=1$/, 'page=' + page);
const OWN_RUN = { id: 90000, number: 9000 };
const HOURLY = { schedule: '23 * * * *' };

/** A workflow run as the list answers it: a main run's title unless `title` names another; an earlier run's number is below the current run's. */
const listedRun = (number, headSha, { status = 'completed', title = 'CI main run', conclusion } = {}) => ({ id: number * 10, run_number: number, head_sha: headSha, status, conclusion: status === 'completed' ? conclusion ?? 'success' : null, event: 'schedule', head_branch: 'main', display_title: title, path: '.github/workflows/ci.yml' });

let jobIds = 0;
/** A run's jobs: the plan, then the three slow jobs' conclusions as given, a null conclusion being a job still at `status`. */
function runJobs(conclusions, { status = 'in_progress' } = {}) {
  const job = (name, conclusion) => ({ id: (jobIds += 1), name, status: conclusion === null ? status : 'completed', conclusion });
  return [job('plan', 'success'), ...SLOW.map((name, at) => job(name, conclusions[at])), job('nightly', 'skipped')];
}
const tested = (number, headSha) => ({ run: listedRun(number, headSha), jobs: runJobs(['success', 'success', 'success']) });
const idle = (number) => ({ run: listedRun(number, MAIN_HEAD), jobs: runJobs(['skipped', 'skipped', 'skipped']) });
const untested = (number) => ({ run: listedRun(number, TESTED), jobs: runJobs(['success', 'cancelled', 'success']) });

/**
 * A forge for one event: the repository, main's ref, the schedule run list paged 100 to a page with
 * `rel="next"` where rows follow, and each earlier run's jobs. `total` overrides the list's count, so
 * a list can stand past GitHub's 1,000-row cap. `pages` maps each path to its answer, for a test to break.
 */
function mainRunForge(earlier = [], { mainHead = MAIN_HEAD, total } = {}) {
  const runs = [{ ...listedRun(OWN_RUN.number, MAIN_HEAD, { status: 'in_progress' }), id: OWN_RUN.id }, ...earlier.map(({ run }) => run)];
  const count = total ?? runs.length;
  const pages = {
    '/repos/williacj/rigger': { status: 200, body: { full_name: 'williacj/rigger', default_branch: 'main', owner: { login: 'williacj' } } },
    '/repos/williacj/rigger/git/ref/heads/main': { status: 200, body: { object: { sha: mainHead } } },
  };
  for (let page = 1; page <= 11; page += 1) {
    const rows = page <= 10 ? runs.slice((page - 1) * 100, page * 100) : [];
    if (page > 1 && rows.length === 0 && page <= 10) break;
    pages[runsPage(page)] = { status: 200, body: page <= 10 ? { total_count: count, workflow_runs: rows } : { total_count: 0, workflow_runs: [] },
      link: page <= 10 && page * 100 < count ? '<' + API + '/repositories/44/actions/workflows/1/runs?event=schedule&branch=main&per_page=100&page=' + (page + 1) + '>; rel="next"' : null };
  }
  for (const { run, jobs } of earlier) pages['/repos/williacj/rigger/actions/runs/' + run.id + '/jobs?per_page=100'] = { status: 200, body: { total_count: jobs.length, jobs } };
  const calls = [];
  const send = async (url, options) => {
    assert.equal(options.method, 'GET');
    const path = url.slice(API.length);
    calls.push(path);
    const answer = pages[path];
    if (!answer) return new Response('{"message":"Not Found"}', { status: 404 });
    return new Response(JSON.stringify(answer.body), { status: answer.status, headers: answer.link ? { link: answer.link } : {} });
  };
  return { pages, calls, send };
}

/** Git as the checkout of main's head answers the policy's reads. */
const mainGit = (args) => {
  const answers = { [JSON.stringify(['rev-parse', 'HEAD'])]: MAIN_HEAD, [JSON.stringify(['rev-parse', 'HEAD^{tree}'])]: MAIN_TREE, [JSON.stringify(['show', '-s', '--format=%P', 'HEAD'])]: MAIN_PARENT };
  const key = JSON.stringify(args);
  if (!Object.hasOwn(answers, key)) throw new Error('unexpected Git command ' + key);
  return Buffer.from(answers[key] + '\n');
};

/** The runner's own variables for a job of this run (https://docs.github.com/en/actions/reference/workflows-and-actions/variables#default-environment-variables). */
const runnerEnv = (github, job) => ({ GITHUB_EVENT_NAME: github.event_name, GITHUB_EVENT_PATH: '/github/workflow/event.json', GITHUB_REF: 'refs/heads/main', GITHUB_SHA: MAIN_HEAD,
  GITHUB_REPOSITORY: 'williacj/rigger', GITHUB_REPOSITORY_OWNER: 'williacj', GITHUB_RUN_ID: String(OWN_RUN.id), GITHUB_RUN_NUMBER: String(OWN_RUN.number), GITHUB_OUTPUT: '/github/output', GITHUB_JOB: job, GITHUB_API_URL: API });

/** A job's CI_POLICY step as the workflow declares it: its `env` block evaluated over the job's contexts, with the runner's variables. */
function policyStepEnv(job, contexts) {
  const step = parseWorkflow(CI_TEXT).jobs[job].steps.find((held) => held.run === 'node --input-type=module -e "$CI_POLICY"');
  assert.ok(step, job + ' runs CI_POLICY');
  const github = { token: 'fixture-token', job, ...contexts.github };
  const env = Object.fromEntries(Object.entries(step.env ?? {}).map(([name, value]) => [name, /^\$\{\{/.test(value) ? String(githubExpression(value, { ...contexts, github })) : value]));
  return { ...runnerEnv(github, job), ...env };
}

/** Runs one CI_POLICY step through the workflow's own entry point; answers whether it succeeded and the outputs it wrote. */
async function runPolicyStep(job, contexts, forge, event) {
  const outputs = {};
  const original = AbortSignal.timeout;
  AbortSignal.timeout = () => new AbortController().signal;
  try {
    await evaluateCiPolicy('policyStep', policyStepEnv(job, contexts), {
      send: forge.send, git: mainGit, log: () => {},
      read: (path) => { assert.equal(path, '/github/workflow/event.json'); return JSON.stringify({ repository: { full_name: 'williacj/rigger', id: 44 }, ...event }); },
      append: (path, text) => { assert.equal(path, '/github/output'); for (const line of text.trimEnd().split('\n')) outputs[line.slice(0, line.indexOf('='))] = line.slice(line.indexOf('=') + 1); },
    });
    return { ok: true, outputs };
  } catch (error) {
    return { ok: false, outputs, error };
  } finally {
    AbortSignal.timeout = original;
  }
}

/** The plan step and then each job among `jobs`, as GitHub runs them for this event: the plan's mapped outputs, each `if:`, and each worker's own step. */
async function planned(jobs, github, forge, { vars = {} } = {}) {
  const plan = await runPolicyStep('plan', { github, vars }, forge, github.event);
  const needs = plan.ok ? planNeeds(plan.outputs) : { plan: { result: 'failure', outputs: {} } };
  const ran = {};
  for (const job of jobs) ran[job] = githubJobRuns(job, needs, github) && (await runPolicyStep(job, { github, needs, vars }, forge, github.event)).ok;
  return { plan, needs, ran };
}

const MAIN_GITHUB = { event_name: 'schedule', ref: 'refs/heads/main', event: HOURLY };
const mainPlanned = (forge, options) => planned(SLOW, MAIN_GITHUB, forge, options);
const allPlanned = (value) => Object.fromEntries(SLOW.map((job) => [job, value]));

test('D42 main run S1: with no selecting main run in the lookback having tested a commit, the three slow jobs are planned at main\'s head', async () => {
  for (const earlier of [[], [untested(8999)], [idle(8999), { run: listedRun(8998, MAIN_HEAD, { conclusion: 'cancelled' }), jobs: [] }]]) {
    const { plan, ran } = await mainPlanned(mainRunForge(earlier));
    assert.deepEqual(ran, allPlanned(true), JSON.stringify(earlier.map(({ run }) => run.run_number)));
    assert.equal(plan.outputs.selected, MAIN_HEAD, 'the commit selected is main\'s head as the forge answered it');
  }
});

test('D42 main run S2: where the last tested commit is main\'s head, none of the three is planned', async () => {
  // Run 9001 started after this one, so it is no earlier main run, though the list holds it.
  const { plan, ran } = await mainPlanned(mainRunForge([tested(9001, TESTED), idle(8999), tested(8998, MAIN_HEAD), tested(8997, TESTED)]));
  assert.deepEqual(ran, allPlanned(false));
  assert.deepEqual([plan.ok, plan.outputs.selected], [true, '']);
});

test('D42 main run S3: where the last tested commit is not main\'s head, the three are planned at main\'s head', async () => {
  const { plan, ran } = await mainPlanned(mainRunForge([tested(8999, TESTED), tested(8998, MAIN_HEAD)]));
  assert.deepEqual(ran, allPlanned(true));
  assert.equal(plan.outputs.selected, MAIN_HEAD, 'the commit selected is main\'s head as the forge answered it');
});

/** The plan concluded failure, and so planned none of the three. */
function failedPlan({ plan, ran }, what) {
  assert.equal(plan.ok, false, what + ': the plan concludes failure');
  assert.deepEqual(ran, allPlanned(false), what);
}

test('D42 main run S4: a selection read refused or failed fails the plan before it selects a commit', async () => {
  for (const path of [RUNS_PATH, '/repos/williacj/rigger/actions/runs/89990/jobs?per_page=100', '/repos/williacj/rigger/git/ref/heads/main']) {
    const forge = mainRunForge([tested(8999, TESTED)]); forge.pages[path].status = 403;
    failedPlan(await mainPlanned(forge), path);
  }
});

/** Each break of a malformation class, applied to a history whose clean answer plans nothing; the plan must fail instead. */
async function malformed(name, breaks) {
  const jobsPath = '/repos/williacj/rigger/actions/runs/89990/jobs?per_page=100';
  const clean = await mainPlanned(mainRunForge([tested(8999, MAIN_HEAD)]));
  assert.deepEqual([clean.plan.ok, clean.ran], [true, allPlanned(false)], name + ': the clean history plans nothing');
  for (const [what, change] of Object.entries(breaks)) {
    const forge = mainRunForge([tested(8999, MAIN_HEAD)]);
    change(forge.pages[RUNS_PATH], forge.pages[jobsPath].body);
    failedPlan(await mainPlanned(forge), name + ': ' + what);
  }
}
const fullHost = (jobs) => jobs.jobs.find((job) => job.name === 'full_host');

test('D42 main run M1: an undocumented run status or job conclusion fails the plan and plans none of the three', () => malformed('M1', {
  'run status': (runs) => { runs.body.workflow_runs[1].status = 'not-an-actions-status'; },
  'job conclusion': (runs, jobs) => { fullHost(jobs).conclusion = 'impossible'; },
  'job status': (runs, jobs) => { fullHost(jobs).status = 'impossible'; },
}));

test('D42 main run M2: a status and conclusion that disagree fail the plan and plan none of the three', () => malformed('M2', {
  'a run not completed with a conclusion': (runs) => { runs.body.workflow_runs[1].status = 'in_progress'; },
  'a completed run with no conclusion': (runs) => { runs.body.workflow_runs[1].conclusion = null; },
  'a running job with a conclusion': (runs, jobs) => { fullHost(jobs).status = 'in_progress'; },
  'a completed job with no conclusion': (runs, jobs) => { fullHost(jobs).conclusion = null; },
}));

test('D42 main run M3: a total_count or Link disagreeing with the rows fails the plan and plans none of the three', () => malformed('M3', {
  'the run list\'s count': (runs) => { runs.body.total_count += 1; },
  'the jobs list\'s count': (runs, jobs) => { jobs.total_count += 1; },
  'a next page its count denies (short-link)': (runs) => { runs.link = '<' + API + '/repositories/44/actions/workflows/1/runs?per_page=100&page=2>; rel="next"'; },
}));

test('D42 main run M4: a run id or job id appearing twice fails the plan and plans none of the three', () => malformed('M4', {
  'a run id': (runs) => { runs.body.workflow_runs.push(structuredClone(runs.body.workflow_runs[1])); runs.body.total_count += 1; },
  'a job id': (runs, jobs) => { jobs.jobs.push({ ...structuredClone(jobs.jobs[0]), name: 'another' }); jobs.total_count += 1; },
}));

test('D42 main run M5: a field missing from a run or a job fails the plan and plans none of the three', () => malformed('M5', {
  'a run\'s head_sha': (runs) => { delete runs.body.workflow_runs[1].head_sha; },
  'a run\'s display_title': (runs) => { delete runs.body.workflow_runs[1].display_title; },
  'a job\'s id': (runs, jobs) => { delete fullHost(jobs).id; },
  'a job\'s name': (runs, jobs) => { delete jobs.jobs[0].name; },
}));

test('D42 main run S5: an earlier main run still testing leaves none of the three planned, and the plan does not fail', async () => {
  for (const status of ['queued', 'in_progress', 'waiting', 'pending', 'requested']) {
    const { plan, ran } = await mainPlanned(mainRunForge([{ run: listedRun(8999, TESTED, { status: 'in_progress' }), jobs: runJobs(['success', null, 'success'], { status }) }, tested(8998, TESTED)]));
    assert.equal(plan.ok, true, status);
    assert.deepEqual(ran, allPlanned(false), status);
  }
});

test('D42 main run S5: a daily run still testing is not a main run, so the selection reads past it', async () => {
  const daily = { run: listedRun(8999, TESTED, { status: 'in_progress', title: 'CI' }), jobs: runJobs(['skipped', 'skipped', null]) };
  assert.deepEqual((await mainPlanned(mainRunForge([daily, tested(8998, TESTED)]))).ran, allPlanned(true), 'main moved since run 8998 tested its head');
});

test('D42 main run S6: main\'s head having moved since the event fails the plan before it selects a commit', async () => {
  const forge = mainRunForge([], { mainHead: 'e'.repeat(40) });
  const result = await mainPlanned(forge);
  failedPlan(result, 'S6');
  assert.match(String(result.plan.error), /main moved between the event and the plan/);
  assert.equal(forge.calls.some((path) => path.includes('/actions/')), false, 'no selection read follows');
});

test('D42 main run: an earlier main run at main\'s head whose full_host was cancelled tested nothing, so the three are planned', async () => {
  assert.deepEqual((await mainPlanned(mainRunForge([{ run: listedRun(8999, MAIN_HEAD), jobs: runJobs(['success', 'cancelled', 'success']) }]))).ran, allPlanned(true));
});

test('D42 main run: an earlier main run at main\'s head whose full_host timed out and the others succeeded tested it, so none is planned', async () => {
  assert.deepEqual((await mainPlanned(mainRunForge([{ run: listedRun(8999, MAIN_HEAD), jobs: runJobs(['success', 'timed_out', 'success']) }]))).ran, allPlanned(false));
});

test('D42 main run: a last tested commit at main\'s head, with more than 24 main runs that selected nothing after it, plans none of the three', async () => {
  const quiet = Array.from({ length: 130 }, (_, at) => at % 2 === 0 ? idle(8999 - at) : { run: listedRun(8999 - at, MAIN_HEAD, { conclusion: 'cancelled' }), jobs: [] });
  const forge = mainRunForge([...quiet, tested(8869, MAIN_HEAD)]);
  assert.deepEqual((await mainPlanned(forge)).ran, allPlanned(false));
  assert.ok(forge.calls.includes(runsPage(2)), 'the run list is read past its first page');
});

test('D42 main run: the lookback counts 24 selecting main runs, and no daily run among them', async () => {
  /** Runs numbered downward from 8999 in the order given. */
  const history = (...makers) => makers.map((make, at) => make(8999 - at));
  const daily = (number) => ({ run: listedRun(number, TESTED, { title: 'CI' }), jobs: runJobs(['skipped', 'skipped', 'success']) });
  const jobless = (number) => ({ run: listedRun(number, TESTED, { title: 'CI', conclusion: 'cancelled' }), jobs: [] });
  const testedHead = (number) => tested(number, MAIN_HEAD);
  const selecting = Array(23).fill(untested);
  const ran = async (earlier) => (await mainPlanned(mainRunForge(earlier))).ran;
  assert.deepEqual(await ran(history(...selecting, testedHead)), allPlanned(false), 'the 24th selecting run tested main\'s head');
  assert.deepEqual(await ran(history(...selecting.slice(0, 12), daily, jobless, ...selecting.slice(12), testedHead)), allPlanned(false), 'daily runs, ran or cancelled, count for nothing');
  assert.deepEqual(await ran(history(...selecting, untested, testedHead)), allPlanned(true), 'the 25th selecting run lies outside the lookback');
});

test('D42 main run: a run list past GitHub\'s 1,000-row cap is read only as far as the outcome needs, and an undecided cap finds none', async () => {
  const decided = mainRunForge([tested(8999, TESTED), ...Array.from({ length: 998 }, (_, at) => idle(8998 - at))], { total: 2500 });
  assert.deepEqual((await mainPlanned(decided)).ran, allPlanned(true), 'page one decides: main moved since run 8999 tested');
  assert.deepEqual(decided.calls.filter((path) => path.includes('/runs?')), [RUNS_PATH], 'no page after the one that decided');
  const capped = mainRunForge([...Array.from({ length: 999 }, (_, at) => idle(8999 - at)), tested(7000, MAIN_HEAD)], { total: 2500 });
  const { plan, ran } = await mainPlanned(capped);
  assert.deepEqual([plan.ok, ran], [true, allPlanned(true)], 'the cap reached undecided finds none, so the three run');
  assert.equal(capped.calls.includes(runsPage(11)), false, 'no page past the cap is read');
});

/** The jobs among fast, the slower tiers and nightly planned to run for an event. */
async function plannedJobs(github) {
  const { ran } = await planned(['fast', ...SLOW, 'nightly'], github, mainRunForge());
  return Object.entries(ran).filter(([, held]) => held).map(([job]) => job);
}

// The base's plan for these inputs, read at 59590888: MAIN_FULL with the demo needed, which its `if:`s
// give to demo and nightly alone (D42 card #1676, rows D1 and D2).
const BASE_MAIN_FULL_PLANNED = ['demo', 'nightly'];

test('D42 main run D1: the daily schedule entry\'s run plans the jobs the base plans for it', async () => {
  assert.deepEqual(await plannedJobs({ event_name: 'schedule', ref: 'refs/heads/main', event: { schedule: '0 3 * * *' } }), BASE_MAIN_FULL_PLANNED);
});

test('D42 main run D2: a workflow_dispatch run on main plans the jobs the base plans for it', async () => {
  assert.deepEqual(await plannedJobs({ event_name: 'workflow_dispatch', ref: 'refs/heads/main', event: {} }), BASE_MAIN_FULL_PLANNED);
});

test('D42 main run: the runner planned for the three slow jobs is the one D31 rule 1 gives, with MACOS_RUNNER unset or naming the self-hosted runner', async () => {
  for (const [variable, runner] of [[undefined, '"macos-latest"'], ['', '"macos-latest"'], ['["self-hosted","macOS","ARM64"]', '["self-hosted","macOS","ARM64"]']]) {
    const { needs } = await mainPlanned(mainRunForge(), { vars: variable === undefined ? {} : { MACOS_RUNNER: variable } });
    for (const job of SLOW) assert.equal(githubExpression(parseWorkflow(CI_TEXT).jobs[job]['runs-on'].replace('fromJSON(needs.plan.outputs.runner)', 'needs.plan.outputs.runner'), { needs }), runner, job + ' ' + JSON.stringify(variable));
  }
  for (const job of SLOW) assert.equal(parseWorkflow(CI_TEXT).jobs[job]['runs-on'], '${{ fromJSON(needs.plan.outputs.runner) }}', job);
});

// GitHub admits one running workflow run in a concurrency group and never cancels it while
// `cancel-in-progress` is false (https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#concurrency).
test('D42 main run: ci.yml lets no two main runs\' slow jobs be in progress at once', () => {
  const ci = parseWorkflow(CI_TEXT);
  const group = (github) => githubExpression(ci.concurrency.group, { github });
  const main = (run_id) => ({ event_name: 'schedule', run_id, event: HOURLY });
  assert.equal(group(main(1)), group(main(2)), 'two main runs share one group');
  assert.equal(ci.concurrency['cancel-in-progress'], 'false', 'a running main run is never cancelled');
  for (const job of SLOW) assert.equal(ci.jobs[job].concurrency, undefined, job + ' joins no other group');
  for (const github of [{ event_name: 'schedule', run_id: 1, event: { schedule: '0 3 * * *' } }, { event_name: 'pull_request', run_id: 1, event: {} }, { event_name: 'push', run_id: 1, event: {} }]) {
    assert.notEqual(group(github), group(main(2)), github.event_name + ' ' + JSON.stringify(github.event));
    assert.notEqual(group(github), group({ ...github, run_id: 2 }), 'two other runs never wait on each other: ' + github.event_name);
  }
});

test('D42 main run: ci.yml still lets no two recording steps run at once', () => {
  const job = parseWorkflow(CI_TEXT).jobs['host-record'];
  const group = (github) => githubExpression(/^\$\{\{/.test(job.concurrency.group) ? job.concurrency.group : '${{ \'' + job.concurrency.group.replaceAll("'", "''") + '\' }}', { github });
  const runs = [{ event_name: 'schedule', run_id: 1, event: HOURLY }, { event_name: 'schedule', run_id: 2, event: HOURLY }, { event_name: 'schedule', run_id: 3, event: { schedule: '0 3 * * *' } }];
  assert.equal(new Set(runs.map(group)).size, 1, 'every recording job joins one group');
  assert.equal(job.concurrency['cancel-in-progress'], 'false', 'a running recorder is never cancelled');
  assert.equal(job.steps.filter((step) => step.env?.CI_RECORD_ACTION === 'run').length, 1, 'one step records');
});

test('D42 main run: every hourly schedule entry starts a main run, by the policy, the run title and the concurrency group alike, and the daily entry starts none', async () => {
  const ci = parseWorkflow(CI_TEXT);
  const group = (cron, run_id) => githubExpression(ci.concurrency.group, { github: { event_name: 'schedule', run_id, event: { schedule: cron } } });
  const recognised = async (cron) => {
    const facts = mainFacts('schedule'); facts.schedule = cron;
    const title = githubExpression(ci['run-name'], { github: { event_name: 'schedule', event: { schedule: cron } } });
    return [(await evaluateCiPolicy('policy', facts)).mode === 'MAIN_RUN', title === 'CI main run', group(cron, 1) === group(cron, 2)];
  };
  assert.ok(hourlyEntries().length > 0);
  for (const cron of hourlyEntries()) assert.deepEqual(await recognised(cron), [true, true, true], cron);
  for (const cron of dailyEntries()) assert.deepEqual(await recognised(cron), [false, false, false], cron);
  for (const event_name of ['pull_request', 'push', 'workflow_dispatch']) {
    assert.equal(githubExpression(ci['run-name'], { github: { event_name, event: {} } }).trim(), '', event_name + ' keeps its event-specific title');
  }
});

// GitHub's REST reference names Actions read for the two Actions reads the selection makes
// (https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps, "Repository
// permissions for \"Actions\"") and Contents read for its read of main's ref (the same page, "Contents").
test('D42 main run: the plan job\'s token holds the permissions the selection\'s reads need, and no write', async () => {
  const forge = mainRunForge([tested(8999, TESTED)]);
  await runPolicyStep('plan', { github: MAIN_GITHUB }, forge, HOURLY);
  assert.deepEqual(forge.calls.filter((path) => path.includes('/actions/')), [RUNS_PATH, '/repos/williacj/rigger/actions/runs/89990/jobs?per_page=100']);
  const { permissions } = parseWorkflow(CI_TEXT).jobs.plan;
  assert.equal(permissions?.actions, 'read', 'GET .../actions/workflows/{id}/runs and GET .../actions/runs/{id}/jobs');
  assert.equal(permissions?.contents, 'read', 'GET .../git/ref/heads/main');
  assert.equal(permissions?.['pull-requests'], 'read', 'a pull request\'s reads keep the base grant');
  assert.deepEqual(Object.values(permissions).filter((granted) => granted !== 'read'), []);
});

test('D42 main run: a main run whose plan succeeded runs neither fast nor the aggregate, and a failed plan still reaches the aggregate', () => {
  const ci = parseWorkflow(CI_TEXT);
  const github = { event_name: 'schedule', ref: 'refs/heads/main', event: { schedule: '23 * * * *' } };
  const aggregateRuns = (needs) => githubTruthy(githubExpression('${{ ' + ci.jobs.check.if.slice(3, -2).trim().replace(/^always\(\) && /, '') + ' }}', { github, needs }));
  for (const selected of ['', MAIN_HEAD]) {
    const needs = { plan: { result: 'success', outputs: { mode: 'MAIN_RUN', selected } } };
    assert.equal(githubJobRuns('fast', needs, github), false, 'fast: ' + selected);
    assert.equal(aggregateRuns(needs), false, 'check: ' + selected);
  }
  assert.equal(aggregateRuns({ plan: { result: 'failure', outputs: {} } }), true, 'a failed plan');
  for (const event_name of ['pull_request', 'push', 'merge_group', 'workflow_dispatch']) {
    assert.equal(githubTruthy(githubExpression('${{ ' + ci.jobs.check.if.slice(3, -2).trim().replace(/^always\(\) && /, '') + ' }}', { github: { event_name, ref: 'refs/heads/main' }, needs: { plan: { result: 'success', outputs: { mode: 'MAIN_RUN' } } } })), true, 'a MAIN_RUN plan output never skips the aggregate of a ' + event_name + ' run');
  }
});
