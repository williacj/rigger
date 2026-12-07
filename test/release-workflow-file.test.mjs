// ABOUTME: Reads what this repository's release workflow declares and no run can show, from its
// parsed YAML: its trigger, its token's scopes, its environment, no actions, container or services,
// its concurrency group and the fixed acceptance. What its steps do is proved by running them, in
// release-workflow.test.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { acceptanceItems, checkAcceptanceForm } from '../src/workflow/form-check.mjs';
import { FIXED, environmentOf, jobsOf, releaseJob, releaseWorkflow, substitute } from './release-workflow-world.mjs';

const workflow = releaseWorkflow();
const job = releaseJob(workflow);
/** Every string the parsed file holds, at any depth. */
const stringsIn = (value) => (typeof value === 'string' ? [value] : Object.values(value ?? {}).flatMap(stringsIn));

test('the workflow names the forge\'s release event as its only trigger', () => {
  assert.deepEqual(Object.keys(workflow.on), ['release']);
});

test('the workflow lists the release activity types it runs on: published, and released for a prerelease edited into a release', () => {
  assert.deepEqual([...workflow.on.release.types].sort(), ['published', 'released']);
});

test('the workflow\'s permissions grant its GITHUB_TOKEN read scopes only, at the top level and in every job', () => {
  // A job that declares none takes the top level's, as the forge gives it.
  for (const [where, permissions] of [['top level', workflow.permissions], ...jobsOf(workflow).map((each) => [each.id, each.permissions ?? workflow.permissions])]) {
    if (permissions === 'read-all') continue;
    assert.ok(permissions && typeof permissions === 'object' && Object.keys(permissions).length > 0, `${where} declares no permissions`);
    for (const [scope, granted] of Object.entries(permissions)) assert.ok(['read', 'none'].includes(granted), `${where}: ${scope}: ${granted}`);
  }
});

test('exactly one job of the workflow names the release environment', () => {
  assert.equal(jobsOf(workflow).filter((each) => environmentOf(each) === 'release').length, 1);
});

test('no step of the release job has a uses: key', () => {
  for (const step of job.steps) assert.equal(step.uses, undefined, step.name);
});

test('the release job declares no container: and no services:', () => {
  assert.equal(job.container, undefined);
  assert.equal(job.services, undefined);
});

test('the fixed acceptance the workflow holds, decoded from its YAML, equals the card\'s fixed acceptance', () => {
  assert.ok(stringsIn(workflow).includes(FIXED), 'no value the file holds is the fixed acceptance');
});

test('each release\'s runs share one concurrency group, never cancelled in progress, and no two releases share one', () => {
  const held = job.concurrency ?? workflow.concurrency;
  assert.ok(held, 'no concurrency group');
  const expression = typeof held === 'string' ? held : held.group;
  // Each release as the forge describes it: its own numeric id and its tag.
  const releases = [[1001, 'v0.1.1'], [1002, 'v0.1.2'], [1003, 'v0.1.3'], [1004, 'v0.1.10'], [1005, 'v0.2.0-rc.A'], [1006, 'v0.2.0-rC.a'], [1007, 'v0.2.0-RC.A']];
  const context = (tag, action) => {
    const [id] = releases.find(([, each]) => each === tag);
    return { github: { workflow: workflow.name, event_name: 'release', ref: `refs/tags/${tag}`, ref_name: tag, event: { action, release: { id, tag_name: tag } } } };
  };
  const cancel = typeof held === 'string' ? undefined : held['cancel-in-progress'];
  assert.ok(cancel === undefined || substitute(cancel, context('v0.1.1', 'published')) === 'false', `cancel-in-progress: ${cancel}`);
  const group = (tag, action) => substitute(expression, context(tag, action));
  assert.equal(group('v0.1.1', 'published'), group('v0.1.1', 'released'));
  // The forge compares group names without regard to case (Workflow syntax, `concurrency`), so
  // tags differing only in case must still name different groups.
  const groups = releases.map(([, tag]) => group(tag, 'published').toLowerCase());
  assert.equal(new Set(groups).size, groups.length, groups.join(', '));
});

test('checkAcceptanceForm admits the fixed acceptance under a promotion card\'s title', () => {
  // Any title carrying a tag: no item of the fixed acceptance restates one (R-CARD-8).
  for (const title of ['Promote the live pins to v0.1.1', 'v2.0.0', 'Promotion v10.4.7-rc.1']) {
    assert.deepEqual(checkAcceptanceForm({ number: 7, title, body: FIXED }), { admitted: true }, title);
  }
});

test('acceptanceItems reads the fixed acceptance\'s eleven bullets, in order', () => {
  const items = acceptanceItems(FIXED);
  assert.equal(items.length, 11);
  assert.match(items[0], /^At the head, each pin line this pull request changes names/);
  assert.match(items[10], /^The forge holds a release object for the tag/);
  assert.deepEqual(items, FIXED.split('\n').filter((line) => line.startsWith('- ')).map((line) => line.slice(2)));
});
