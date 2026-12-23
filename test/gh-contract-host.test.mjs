// ABOUTME: Runs the gh and board contract cases against real gh and the live board 6, read-only,
// where the run opts in for gh (`D29` rule 12.3); every case skips in a run that does not.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

import { temporaryDirectory } from './temporary-directory.mjs';

import { commandOf } from './fake-gh.mjs';
import { BOARD, BOARD_CASES, FACTS, GH_CASES, contractAsk, liveSides, runBoardCase } from './gh-contract-cases.mjs';
import { UNKILLED } from './process-fixtures.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { appSide } from '../src/substrate/forge/app.mjs';
import { keyFile } from './settings-key.mjs';
import rigger from '../rigger.config.mjs';

/**
 * The directory of the real gh, which `test/suite.sh` sets only where the run opts in with
 * `RIGGER_LIVE_GH=1`. Put first on this file's own PATH, it is what the read runner's `gh` and the
 * agent read runner's resolve, in front of the suite's refusing gh (#276), so this file alone reads
 * the forge. Its token needs the `repo` and `read:project` scopes.
 */
const live = process.env.RIGGER_LIVE_GH_DIR;
if (live) process.env.PATH = `${live}${delimiter}${process.env.PATH}`;
const skip = live ? false : 'the run did not opt in for gh with RIGGER_LIVE_GH=1 (D29 rule 12.3)';

/** The live repository and board, with the commit whose file a case reads. */
const target = { ...BOARD, fileCommit: FACTS.file.commit };

/**
 * The read runner's options and the agent read for the live side, each real gh call bounded by a
 * minute (`liveSides`), the read runner's spawn recording through `UNKILLED`.
 */
const { via, agent } = liveSides({ emitter: UNKILLED });

// Host reason: wiring.
// Ordinary decision counterpart: test/gh-contract.test.mjs :: every read command the fake gh answers is run by at least one contract case.
for (const ghCase of GH_CASES) {
  test(`gh contract against real gh: ${ghCase.name}`, { skip }, () => ghCase.run(contractAsk(ghCase.name, { via, agent, commandOf }), target));
}

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/process-host.test.mjs :: a supplied host clock ends a running command at its deadline without wall time.
// Related: test/gh-contract.test.mjs :: every real gh call the live side makes is bounded by at most 60 seconds, and a call it ends fails its case.
test('an agent read whose gh ignores SIGTERM is ended at its bound, and its case fails', async (t) => {
  // A gh that ignores SIGTERM and never exits, as a hung one would. It runs whether or not the run
  // opts in, as it reaches no forge. The bound is shortened here, the mechanism being what is
  // proved; the live side's own bound is the read runner's minute.
  const directory = temporaryDirectory('rigger-gh-contract-hung-', { context: t });
  const hung = join(directory, 'gh');
  writeFileSync(hung, '#!/bin/sh\ntrap "" TERM\nwhile :; do sleep 1; done\n');
  chmodSync(hung, 0o755);
  const bound = 500;
  const sides = liveSides({ emitter: UNKILLED, timeout: bound, gh: hung });
  const diff = GH_CASES.find((ghCase) => ghCase.name === 'an agent\'s diff of a pull request');
  await assert.rejects(diff.run(contractAsk(diff.name, { ...sides, commandOf }), target), (error) => {
    assert.match(error.message, new RegExp(`the timeout of ${bound} ms ended `));
    return true;
  });
});

// Host reason: wiring.
// Ordinary decision counterpart: test/gh-contract.test.mjs :: board contract against the fake board: ${boardCase.name}
for (const boardCase of BOARD_CASES) {
  test(`board contract against the live board: ${boardCase.name}`, { skip }, () => runBoardCase(boardCase, target, via));
}

// Host reason: wiring.
// Ordinary decision counterpart: test/settings-reads.test.mjs :: Table R: each read whose answer runs past one page reads every page and joins the answers
// Breaks caught: a read setup-gate makes before its first write that the live forge answers in a
// form the read refuses, or at a path or header the read runner does not send it at.
test('the reads setup-gate makes before its first write answer for the live repository', { skip }, async (t) => {
  const reads = repositoryReads(BOARD, via);
  const rulesets = await reads.readRulesets();
  const { name: branch } = await reads.readDefaultBranch();
  const rules = await reads.readBranchRules(branch);
  const policies = await reads.readEventPolicyList();
  assert.ok(rulesets.length > 0 && rulesets.every(({ id, name, enforcement, rules: held }) => Number.isSafeInteger(id) && name && enforcement && Array.isArray(held)), 'the rulesets read answers each ruleset whole');
  assert.ok(rules.some(({ source, checks }) => source === 'ruleset' && checks.some(({ context }) => context === 'rigger/gate')), 'the branch-rules read answers the rule requiring rigger/gate');
  assert.ok(policies.length > 0, 'the list read answers the repository\'s own policy');
  const detail = await reads.readEventPolicy(policies[0]);
  assert.equal(detail.id, policies[0]);
  // What the pull request quotes, each check's pin shown only as whether it is pinned.
  const pins = (checks) => checks.map(({ context, integrationId }) => `${context} (${integrationId === null ? 'any' : 'pinned'})`);
  t.diagnostic(`readRulesets: ${JSON.stringify(rulesets.map(({ id, name, enforcement, rules: held }) => ({ id, name, enforcement, rules: held.map(({ type }) => type) })))}`);
  t.diagnostic(`readBranchRules(${branch}): ${JSON.stringify(rules.map(({ checks, ...rule }) => ({ ...rule, checks: pins(checks) })))}`);
  t.diagnostic(`readEventPolicyList: ${JSON.stringify(policies)}`);
  t.diagnostic(`readEventPolicy(${policies[0]}): ${JSON.stringify(detail)}`);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/private-free-policy.test.mjs :: L0 answers a well-formed rules page with rules of other types and an unprotected branch with each required check and its pin
// Breaks caught: the effective-rules read's checks of a malformed answer refusing the live forge's
// well-formed rules answer, or its "Branch not protected" answer for the default branch.
test('the effective-rules read answers the live repository\'s default branch with a list of its required checks', { skip }, async (t) => {
  const reads = repositoryReads(BOARD, via);
  const { name: branch } = await reads.readDefaultBranch();
  const required = await reads.readEffectiveRules(branch);
  assert.ok(Array.isArray(required) && required.every(({ context, integration_id: pin }) => typeof context === 'string' && (pin === null || Number.isSafeInteger(pin))), 'the read answers a list of checks');
  // What the pull request quotes, each check's pin shown only as whether it is pinned.
  t.diagnostic(`readEffectiveRules(${branch}): ${JSON.stringify(required.map(({ context, integration_id: pin }) => `${context} (${pin === null ? 'any' : 'pinned'})`))}`);
});

/** The App side on this host's clock, sending through the real runner and L0, for the live checks below. */
const realAppSide = () => appSide({ clock: { now: () => Date.now() }, emitter: UNKILLED });

/** What the side handed on, with its failure's message in place of the failure, as the live checks print it. */
const shown = ({ failure, ...rest }) => ({ ...rest, ...(failure && { message: failure.message }) });

// Host reason: wiring.
// Ordinary decision counterpart: test/forge-app.test.mjs :: the side hands on a refusal's reason as Table F gives.
// Breaks caught: GitHub's answer to a code it never issued read as anything but a refusal, or its
// reason handed on otherwise than Table F gives. It can create nothing: GitHub never issued the code.
test('live: a conversion with a code GitHub never issued is read as refused, its reason as Table F gives', { skip, timeout: 120_000 }, async (t) => {
  const answer = shown(await realAppSide().create('rigger-1795-never-issued-0000', Date.now() + 60_000));
  t.diagnostic(`conversion: ${JSON.stringify(answer)}`);
  assert.equal(answer.outcome, 'refused');
  assert.ok(answer.status >= 400 && answer.status < 500);
  assert.ok(answer.reason === 'Not Found' || answer.withheld === true);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/forge-app.test.mjs :: the side hands the verb installed, none or refused for each row of Table I.
// Breaks caught: GitHub's answer to a token no App can have signed read as installed or refused,
// where Table I reads its whole 404 as no installation. It changes nothing: it is a read, signed by a
// key made for the test.
test('live: an installation read signed for an App id no App holds is read as none, by Table I\'s 404 row', { skip, timeout: 120_000 }, async (t) => {
  const [owner, name] = rigger.repo.split('/');
  const answer = shown(await realAppSide().installed({ id: 2_000_000_000, key: keyFile().text, owner, name }, Date.now() + 60_000));
  t.diagnostic(`installation: ${JSON.stringify(answer)}`);
  assert.deepEqual(answer, { outcome: 'none' });
});
