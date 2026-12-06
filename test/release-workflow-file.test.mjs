// ABOUTME: Reads what this repository's release workflow declares and no run can show: its trigger,
// its token's scopes, its environment, where the secrets context is reached, no actions, container or
// services, the programs its steps name and how they start them, its concurrency group and the fixed
// acceptance. What its steps do is proved by running them, in release-workflow.test.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { acceptanceItems, checkAcceptanceForm } from '../src/workflow/form-check.mjs';
import { BASH_WORDS, FIXED, MAY_START, STARTS_UNREAD, commandsOf, environmentOf, jobsOf, releaseJob, releaseWorkflow, substitute } from './release-workflow-world.mjs';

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

test('no step but the release job\'s mint step references the secrets context in any form', () => {
  // The file names the step that mints only by what it does, so release-workflow.test.mjs shows the
  // one step handed the key is the one that mints. Here: one step of the release job at most, and
  // nothing every step would inherit.
  const holders = allSteps().filter(({ step }) => reaches(step, SECRETS));
  assert.ok(holders.length <= 1, holders.map(({ step }) => step.name).join(', '));
  assert.ok(holders.every(({ job: id }) => id === job.id), holders.map(({ job: id }) => id).join(', '));
  assert.ok(!reaches(aboveTheSteps(), SECRETS), 'a value above the steps reaches the secrets context');
});

test('no step of the release job has a uses: key', () => {
  for (const step of job.steps) assert.equal(step.uses, undefined, step.name);
});

/** Each step of the release job that runs text, with the commands that text holds. */
const runSteps = () => job.steps.filter((step) => step.run !== undefined).map((step) => ({ step, ...commandsOf(step.run) }));

test('every program a step of the release job names as a command is a row of "Programs the release job may start"', () => {
  const outside = [];
  for (const { step, commands, functions } of runSteps()) {
    for (const [name] of commands) {
      if (!name.literal) outside.push(`${step.name}: a command named by an expansion, ${name.text}`);
      else if (STARTS_UNREAD.includes(name.text) || ['eval', 'source', '.'].includes(name.text)) outside.push(`${step.name}: ${name.text}, which starts or runs what its operands name`);
      else if (!MAY_START.includes(name.text) && !BASH_WORDS.includes(name.text) && !functions.has(name.text)) outside.push(`${step.name}: ${name.text}`);
    }
  }
  assert.deepEqual(outside, []);
});

test('the reading of a step\'s text finds each command an explicit fixture names, with the words it starts and the functions it defines', () => {
  // The fixture fixes what bash reads in it, so the check above is not passing on an empty reading.
  const fixture = [
    'shout() { date -u; }',
    'mkdir -p "$dir"',
    'if grep -q x f; then head -n 1 f | cut -c 1; fi',
    'value=$(node -e \'process.stdout.write("1")\')',
    'for each in a b; do tr a b < "$each"; done',
    'shout',
  ].join('\n');
  const { commands, functions } = commandsOf(fixture);
  assert.deepEqual(commands.map((words) => [words.map(({ text, literal }) => (literal ? text : '<expansion>')).join(' '), Boolean(words.nested)]), [
    ['date -u', false],
    ['mkdir -p <expansion>', false],
    ['grep -q x f', false],
    ['head -n 1 f', false],
    ['cut -c 1', false],
    ['node -e process.stdout.write("1")', true],
    ['tr a b', false],
    ['shout', false],
  ]);
  assert.deepEqual([...functions], ['shout']);
});

/** Each start of a program the steps `held` make, with its commands, that its row's form does not admit. */
const wrongStarts = (held) => {
  const wrong = [];
  for (const { step, commands } of held) {
    // bash: only as the step's shell, running text that uses no eval, source or `.`.
    const shell = step.shell ?? job.defaults?.run?.shell ?? workflow.defaults?.run?.shell;
    if (shell !== 'bash') wrong.push(`${step.name}: runs under the shell ${shell}`);
    for (const words of commands) {
      const [name, option, program] = words;
      if (!name.literal) continue;
      if (name.text === 'bash') wrong.push(`${step.name}: starts bash as a command`);
      if (['eval', 'source', '.'].includes(name.text)) wrong.push(`${step.name}: uses ${name.text}`);
      // node: only `node -e` and a program written whole in the step's text, with no other option.
      if (name.text === 'node' && !(option?.literal && option.text === '-e' && program?.literal)) {
        wrong.push(`${step.name}: ${words.map((word) => word.text).join(' ').slice(0, 80)}`);
      }
    }
  }
  return wrong;
};

test('every start of a program a step of the release job makes takes the form its row of "Programs the release job may start" gives', () => {
  assert.deepEqual(wrongStarts(runSteps()), []);
});

test('the form check refuses each start an explicit fixture makes outside its row\'s form, and admits the one it makes in it', () => {
  // The fixture fixes which starts are in form, so the check above is not passing on nothing.
  const fixture = (name, run, shell = 'bash') => ({ step: { name, run, shell }, ...commandsOf(run) });
  // Each refusal names its step first.
  assert.deepEqual(wrongStarts([
    fixture('in form', "node -e 'process.exit(0)'"),
    fixture('option before -e', "node -r ./x -e 'process.exit(0)'"),
    fixture('program by expansion', 'node -e "$program"'),
    fixture('a file', 'node ./x.mjs'),
    fixture('bash as a command', "bash -c 'true'"),
    fixture('eval', 'eval "$x"'),
    fixture('another shell', 'true', 'sh'),
  ]).map((refusal) => refusal.slice(0, refusal.indexOf(':'))), ['option before -e', 'program by expansion', 'a file', 'bash as a command', 'eval', 'another shell']);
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
