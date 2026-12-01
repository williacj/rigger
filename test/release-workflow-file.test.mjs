// ABOUTME: Reads this repository's release workflow file as the forge would: its trigger, its token's
// scopes, where the App's key and token can reach, what it may run and write, its concurrency group
// and the fixed acceptance it holds. Each assertion reads a fact the card prescribes from the parsed
// file, never a spelling; release-workflow.test.mjs runs the steps against a stand-in forge.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { acceptanceItems, checkAcceptanceForm } from '../src/workflow/form-check.mjs';
import {
  FIXED, RUNNER_PROGRAMS, SHELL_WORDS, codeOf, commandsOf, environmentOf, functionsOf, jobsOf, releaseJob, releaseWorkflow, substitute,
} from './release-workflow-world.mjs';

const workflow = releaseWorkflow();
const job = releaseJob(workflow);
/**
 * The expressions `value` holds, at any depth: each `${{ … }}`, and each `if:` whole, the form the
 * forge reads a condition in. A context such as `secrets` or `steps` is reachable only through one.
 */
const expressionsIn = (value, key) => {
  if (typeof value === 'string') return [...value.matchAll(/\$\{\{([\s\S]*?)\}\}/g)].map((found) => found[1]).concat(key === 'if' ? [value] : []);
  return Object.entries(value ?? {}).flatMap(([inner, held]) => expressionsIn(held, inner));
};
/** Whether any expression `value` holds matches `pattern`. */
const reaches = (value, pattern) => expressionsIn(value).some((expression) => pattern.test(expression));
/** A step's script with its comment lines dropped. */
const scriptOf = (step) => codeOf(step.run ?? '');
/** The commands a step runs whose first word is `program`. */
const running = (step, program) => commandsOf(step.run ?? '').filter((words) => words[0] === program);
/** The workflow with its jobs' steps left out: what every step of a job would inherit. */
const aboveTheSteps = () => {
  const { jobs, ...top } = workflow;
  return [top, ...jobsOf(workflow).map(({ steps, ...rest }) => rest)];
};
/** Each step of every job, with its job. */
const allSteps = () => jobsOf(workflow).flatMap((each) => each.steps.map((step) => ({ job: each.id, step })));
/** Every string the parsed file holds, at any depth. */
const stringsIn = (value) => (typeof value === 'string' ? [value] : Object.values(value ?? {}).flatMap(stringsIn));
/** A reference to the `secrets` context, in any form an expression can take. */
const SECRETS = /\bsecrets\b/;

test('the workflow names the forge\'s release event as its only trigger', () => {
  assert.deepEqual(Object.keys(workflow.on), ['release']);
});

test('the workflow lists the release activity types it runs on: published, and released for a prerelease edited into a release', () => {
  assert.deepEqual([...workflow.on.release.types].sort(), ['published', 'released']);
});

test('the workflow\'s permissions grant its GITHUB_TOKEN read scopes only, at the top level and in every job', () => {
  for (const [where, permissions] of [['top level', workflow.permissions], ...jobsOf(workflow).map((each) => [each.id, each.permissions])]) {
    if (permissions === 'read-all') continue;
    assert.ok(permissions && typeof permissions === 'object' && Object.keys(permissions).length > 0, `${where} declares no permissions`);
    for (const [scope, granted] of Object.entries(permissions)) assert.ok(['read', 'none'].includes(granted), `${where}: ${scope}: ${granted}`);
  }
});

test('exactly one job of the workflow names the release environment', () => {
  assert.equal(jobsOf(workflow).filter((each) => environmentOf(each) === 'release').length, 1);
});

test('no step but the release job\'s mint step references the secrets context in any form', () => {
  // The file names the step that mints only by what it does, so release-workflow.test.mjs shows the
  // one step handed the key is the one that mints. Here: one step of the release job at most, and
  // nothing every step would inherit.
  const holders = allSteps().filter(({ step }) => reaches(step, SECRETS));
  assert.ok(holders.length <= 1, holders.map(({ step }) => step.name).join(', '));
  assert.ok(holders.every(({ job: id }) => id === job.id), holders.map(({ job: id }) => id).join(', '));
  assert.ok(!reaches(aboveTheSteps(), SECRETS), 'a value above the steps reaches the secrets context');
});

test('the minted token is referenced only by the steps that push the promotion branch, open the promotion card and open the promotion pull request', () => {
  // The minting step is the one handed the key. No step's outputs reach above the steps, and at most
  // three steps after the mint read its outputs; release-workflow.test.mjs shows each step handed
  // the token is one that pushes the branch, opens the card or opens the pull request.
  const minting = job.steps.findIndex((step) => reaches(step, SECRETS));
  assert.notEqual(minting, -1, 'no step is handed the key');
  const { id } = job.steps[minting];
  assert.ok(id, 'the minting step has no id, so no later step can read its token');
  const reads = new RegExp(`\\bsteps\\s*(?:\\.\\s*${id}\\b|\\[\\s*['"]${id}['"])|toJSON\\(\\s*steps\\s*\\)`);
  const holders = job.steps.map((step, at) => ({ step, at })).filter(({ step }) => reaches(step, reads));
  assert.ok(holders.length <= 3, holders.map(({ step }) => step.name).join(', '));
  assert.ok(holders.every(({ at }) => at > minting), 'a step before the mint reads its outputs');
  assert.ok(!reaches(aboveTheSteps(), /\bsteps\b/), 'a value above the steps reads a step\'s outputs');
});

test('no step writes the minted token or the private key to $GITHUB_ENV, $GITHUB_PATH or the git configuration', () => {
  // A write to either file is a redirection to it; to git's configuration, `git config` or a write
  // to a configuration file. `git -c` sets a value for one command and writes nothing.
  for (const { step } of allSteps()) {
    assert.doesNotMatch(scriptOf(step), />>?\s*["']?\$\{?GITHUB_(?:ENV|PATH)\b|\btee\b[^\n]*GITHUB_(?:ENV|PATH)/, step.name);
    assert.doesNotMatch(scriptOf(step), />>?\s*["']?[^\s"']*(?:gitconfig|\.git\/config)\b/, step.name);
    for (const words of running(step, 'git')) {
      const subcommand = words.slice(1).find((word, at, rest) => !word.startsWith('-') && !['-C', '-c'].includes(rest[at - 1]));
      assert.notEqual(subcommand, 'config', `${step.name}: ${words.join(' ')}`);
    }
  }
});

test('no step of the release job has a uses: key', () => {
  for (const step of job.steps) assert.equal(step.uses, undefined, step.name);
});

test('every command a step of the release job runs is inline or a program the runner image provides, and none installs, downloads or runs a file', () => {
  // Every run in release-workflow.test.mjs has nothing else on PATH, and a stand-in curl that
  // refuses any URL outside the forge's API, so a step calling anything else fails there too.
  const allowed = new Set([...RUNNER_PROGRAMS, ...SHELL_WORDS]);
  for (const step of job.steps) {
    const own = functionsOf(step.run);
    for (const words of commandsOf(step.run)) assert.ok(allowed.has(words[0]) || own.includes(words[0]), `${step.name}: ${words.join(' ')}`);
    // node runs only the program text it is given inline, and loads nothing beside it.
    for (const words of running(step, 'node')) {
      assert.ok(words.some((word) => /^(?:-e|--eval|-p|--print)(?:=|$)/.test(word)), `${step.name}: ${words.join(' ')}`);
      assert.ok(!words.some((word) => /^(?:-r|--require|--import|--loader|--experimental-loader)(?:=|$)|^\d*</.test(word)), `${step.name}: ${words.join(' ')}`);
    }
    // git runs no hook, alias or helper a value names.
    for (const words of running(step, 'git')) assert.doesNotMatch(words.join(' '), /core\.(?:hooksPath|fsmonitor|sshCommand|pager|editor)\b|\balias\./, `${step.name}: ${words.join(' ')}`);
  }
});

test('the release job declares no container: and no services:', () => {
  assert.equal(job.container, undefined);
  assert.equal(job.services, undefined);
});

test('the workflow posts no commit status', () => {
  for (const { step } of allSteps()) assert.doesNotMatch(`${scriptOf(step)}\n${JSON.stringify(step.env ?? {})}`, /\/statuses\b|\/check-runs\b|\/check-suites\b/, step.name);
});

test('the workflow merges no pull request and turns on no pull request\'s automatic merge', () => {
  for (const step of job.steps) assert.doesNotMatch(scriptOf(step), /\/merge\b|merge_method|auto_merge|enablePullRequestAutoMerge|\/graphql\b/, step.name);
});

test('every write the release workflow makes to the forge is one of: pushing the promotion branch, opening the promotion card, and opening the promotion pull request', () => {
  // The job token reads only (the permissions test above), so a write needs the minted token, which
  // release-workflow.test.mjs shows each step that holds it spends on one of the three. No step
  // asks for an update, a replacement or a deletion, or pushes a deletion, every branch or a tag.
  for (const step of job.steps) {
    for (const line of scriptOf(step).split('\n').filter((each) => /\bcurl\b/.test(each))) assert.doesNotMatch(line, /(?:-X|--request)[\s=]*["']?(?:PATCH|PUT|DELETE)\b/i, `${step.name}: ${line}`);
    for (const words of running(step, 'git').filter((each) => each.includes('push'))) {
      assert.ok(!words.some((word) => /^(?:--delete|--mirror|--all|--tags|-d|--prune)$|^\+?:/.test(word)), `${step.name}: ${words.join(' ')}`);
    }
  }
});

test('the fixed acceptance the workflow holds, decoded from its YAML, equals the card\'s fixed acceptance', () => {
  assert.ok(stringsIn(workflow).includes(FIXED), 'no value the file holds is the fixed acceptance');
});

test('each release\'s runs share one concurrency group, never cancelled in progress, and no two releases share one', () => {
  const held = job.concurrency ?? workflow.concurrency;
  assert.ok(held, 'no concurrency group');
  const expression = typeof held === 'string' ? held : held.group;
  const context = (tag, action) => ({
    github: { workflow: workflow.name, event_name: 'release', ref: `refs/tags/${tag}`, ref_name: tag, event: { action, release: { tag_name: tag } } },
  });
  const cancel = typeof held === 'string' ? undefined : held['cancel-in-progress'];
  assert.ok(cancel === undefined || substitute(cancel, context('v0.1.1', 'published')) === 'false', `cancel-in-progress: ${cancel}`);
  const group = (tag, action) => substitute(expression, context(tag, action));
  assert.equal(group('v0.1.1', 'published'), group('v0.1.1', 'released'));
  const groups = ['v0.1.1', 'v0.1.2', 'v0.1.3', 'v0.1.10'].map((tag) => group(tag, 'published'));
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
