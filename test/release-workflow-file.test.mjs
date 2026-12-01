// ABOUTME: Reads this repository's release workflow file as the forge would: its trigger, its token's
// scopes, where the App's key and token reach, what it runs and writes, its concurrency group and
// the fixed acceptance it holds. Its steps run against a stand-in forge in release-workflow.test.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { FIXED, RELEASE_WORKFLOW, jobsOf, releaseJob, releaseWorkflow, substitute } from './release-workflow-world.mjs';

const workflow = releaseWorkflow();
const job = releaseJob(workflow);
const stepNamed = (name) => {
  const found = job.steps.filter((step) => step.name === name);
  assert.equal(found.length, 1, `${found.length} steps named ${name}`);
  return found[0];
};
const MINT = 'Mint the release App\'s token';
const CARD = 'Open the promotion card';
const PUSH = 'Push the promotion branch';
const PULL = 'Open the promotion pull request';
/** A step's text as the file holds it: its condition, its env and its script. */
const textOf = (step) => JSON.stringify(step);

test('the workflow names the forge\'s release event as its only trigger', () => {
  assert.deepEqual(Object.keys(workflow.on), ['release']);
});

test('the workflow lists the release activity types it runs on: published, and released for a prerelease edited into a release', () => {
  assert.deepEqual(workflow.on.release.types, ['published', 'released']);
});

test('the workflow\'s permissions grant its GITHUB_TOKEN read scopes only, at the top level and in every job', () => {
  for (const [where, permissions] of [['top level', workflow.permissions], ...jobsOf(workflow).map((each) => [each.id, each.permissions])]) {
    assert.ok(permissions && typeof permissions === 'object' && Object.keys(permissions).length > 0, `${where} declares no permissions`);
    for (const [scope, granted] of Object.entries(permissions)) assert.equal(granted, 'read', `${where}: ${scope}`);
  }
});

test('exactly one job of the workflow names the release environment', () => {
  assert.equal(jobsOf(workflow).filter((each) => each.environment === 'release').length, 1);
});

test('no step but the release job\'s mint step references the secrets context in any form', () => {
  for (const each of jobsOf(workflow)) {
    for (const step of each.steps) {
      if (each === job || each.id === job.id) {
        if (step.name === MINT) {
          assert.match(textOf(step), /\bsecrets\b/);
          continue;
        }
      }
      assert.doesNotMatch(textOf(step), /\bsecrets\b/, `${each.id}: ${step.name}`);
    }
    const { steps, ...rest } = each;
    assert.doesNotMatch(JSON.stringify(rest), /\bsecrets\b/, each.id);
  }
  const { jobs, ...top } = workflow;
  assert.doesNotMatch(JSON.stringify(top), /\bsecrets\b/);
});

test('the minted token is referenced only by the steps that push the promotion branch, open the promotion card and open the promotion pull request', () => {
  const holders = job.steps.filter((step) => /\bsteps\s*\.\s*mint\b|\bsteps\s*\[|toJSON\(\s*steps\b/.test(textOf(step))).map((step) => step.name);
  assert.deepEqual(holders.sort(), [CARD, PUSH, PULL].sort());
  for (const name of [CARD, PUSH, PULL]) assert.equal(stepNamed(name).env.TOKEN, '${{ steps.mint.outputs.token }}', name);
  const { steps, ...rest } = job;
  const { jobs, ...top } = workflow;
  assert.doesNotMatch(JSON.stringify([rest, top]), /\bsteps\b/);
});

test('no step writes the minted token or the private key to $GITHUB_ENV, $GITHUB_PATH or the git configuration', () => {
  for (const step of job.steps) {
    assert.doesNotMatch(step.run ?? '', /GITHUB_ENV|GITHUB_PATH|git(?: -C "[^"]*")? config|gitconfig|--global|credential/, step.name);
  }
});

test('the mint step masks the minted token in the run\'s log before it hands the token on, so before any later step runs', () => {
  const mint = stepNamed(MINT).run;
  const masked = mint.indexOf('echo "::add-mask::${token}"');
  const handed = mint.indexOf('echo "token=${token}" >> "${GITHUB_OUTPUT}"');
  assert.ok(masked !== -1 && handed !== -1 && masked < handed, mint);
  assert.equal(mint.split('${token}').length - 1, 3, 'the token is read once, masked, then handed on, and named nowhere else');
});

test('no step of the release job has a uses: key', () => {
  for (const step of job.steps) assert.equal(step.uses, undefined, step.name);
});

test('every command a step of the release job runs is inline or a program the runner image provides, and none installs or downloads code to run', () => {
  // Every behaviour test below runs these steps with nothing on PATH but RUNNER_PROGRAMS and the
  // stand-in curl (release-workflow-world.mjs), so a step calling anything else fails there.
  for (const step of job.steps) {
    const script = step.run;
    assert.doesNotMatch(script, /\b(?:npm|npx|pip3?|apt(?:-get)?|wget|brew|yarn|pnpm|corepack|eval|source|chmod)\b|(?:^|[;&|]\s*)\.\s|\|\s*(?:ba)?sh\b|\bsh -c\b|bash -c|\.\/|node\s+(?!-e\b)/m, step.name);
    // Each curl names the forge's API, or is the mint step's helper, whose every call names it.
    for (const call of script.match(/curl [^\n]*/g) ?? []) assert.match(call, /"\$\{GITHUB_API_URL\}\/|"\$@"; \}$/, `${step.name}: ${call}`);
    for (const call of script.match(/\bapi -[^\n]*/g) ?? []) assert.match(call, /"\$\{GITHUB_API_URL\}\//, `${step.name}: ${call}`);
  }
});

test('the release job declares no container: and no services:', () => {
  assert.equal(job.container, undefined);
  assert.equal(job.services, undefined);
});

test('the workflow posts no commit status', () => {
  const text = readFileSync(RELEASE_WORKFLOW, 'utf8');
  assert.doesNotMatch(text, /statuses|check-runs|check-suites|check_run/);
});

test('the workflow merges no pull request and turns on no pull request\'s automatic merge', () => {
  for (const step of job.steps) assert.doesNotMatch(textOf(step), /\/merge\b|merge_method|auto_?merge|AutoMerge|pr merge|\bmerge\s+-|--auto\b/i, step.name);
});

test('every write the release workflow makes to the forge, beside minting its token, is the push of the promotion branch, the card or the pull request', () => {
  const pushers = job.steps.filter((step) => /\bpush\b/.test(step.run)).map((step) => step.name);
  assert.deepEqual(pushers, [PUSH]);
  const posters = job.steps.filter((step) => /-X (?:POST|PATCH|PUT|DELETE)|--data|-d /.test(step.run)).map((step) => step.name);
  assert.deepEqual(posters.sort(), [MINT, CARD, PULL].sort());
  for (const [name, path] of [[CARD, '/issues"'], [PULL, '/pulls"']]) {
    const writes = stepNamed(name).run.match(/curl [^\n]*/g);
    assert.equal(writes.length, 1, name);
    assert.ok(writes[0].includes(path), writes[0]);
  }
  assert.match(stepNamed(MINT).run, /-X POST [^\n]*\/app\/installations\/\$\{installation\}\/access_tokens/);
});

test('the fixed acceptance the workflow holds, decoded from its YAML, equals the card\'s fixed acceptance', () => {
  assert.equal(stepNamed(CARD).env.ACCEPTANCE, FIXED);
});

test('each release\'s runs share one concurrency group, never cancelled in progress, and no two releases share one', () => {
  const group = (tag, action) => substitute(job.concurrency.group, { github: { event: { action, release: { tag_name: tag } } } });
  assert.equal(job.concurrency['cancel-in-progress'], 'false');
  assert.equal(group('v0.1.1', 'published'), group('v0.1.1', 'released'));
  const groups = ['v0.1.1', 'v0.1.2', 'v0.1.3', 'v0.1.10'].map((tag) => group(tag, 'published'));
  assert.equal(new Set(groups).size, groups.length, groups.join(', '));
  assert.equal(workflow.concurrency, undefined, 'no workflow-level group spans releases');
});
