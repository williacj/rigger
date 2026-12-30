// ABOUTME: Tests tools/coordinator/upgrade-engine.mjs in-process: its question, what it waits for,
// the order it upgrades in, and how it puts the old version back.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { upgradeEngine } from '../tools/coordinator/upgrade-engine.mjs';
import { acts, upgrading } from './release-commands-world.mjs';

const UID = process.getuid();
const BOOTOUT = `launchctl bootout gui/${UID}/com.williacj.rigger`;
const INSTALL = 'npm install --save-exact @williacj/rigger@1.2.0';
const RESTORE = 'npm install --save-exact @williacj/rigger@1.1.0';
const PULL = 'git pull --ff-only';
const DOCTOR = 'rigger doctor';
const isLoad = (line) => line.startsWith(`launchctl bootstrap gui/${UID} `) && line.endsWith('/Library/LaunchAgents/com.williacj.rigger.plist');

/** The acts, with each load of the job written as `load`. */
const steps = (where) => acts(where).map((line) => (isLoad(line) ? 'load' : line));

test('on yes it unloads the job, installs the version, fast-forwards, runs doctor and loads the job, in that order', async () => {
  const where = upgrading();

  assert.equal(await upgradeEngine(where.args, where), 0, where.text);

  assert.equal(where.asked.length, 1);
  assert.match(where.asked[0], /1\.2\.0/);
  assert.deepEqual(steps(where), [BOOTOUT, INSTALL, PULL, DOCTOR, 'load']);
  assert.equal(where.installed(), '1.2.0');
  assert.ok(where.current());
  assert.ok(where.job.loaded);
});

for (const [name, options] of [['y', { answers: ['y'] }], ['nothing', { answers: [] }], ['yes, but not at a terminal', { terminal: false }]]) {
  test(`answered ${name}, it exits non-zero and changes nothing`, async () => {
    const where = upgrading(options);

    assert.equal(await upgradeEngine(where.args, where), 1);

    assert.deepEqual(acts(where), []);
  });
}

const GATE = '.github/workflows/rigger-gate.yml';
const CHECK = '.github/workflows/self-hosting.yml';
const CONFIG = 'rigger.pin.json';
for (const [name, options, arrange, meet, why] of [
  ["the gate's pin has not moved", { promoted: false }, (where) => where.promote([CHECK, CONFIG]), (where) => where.promote([GATE]), /rigger-gate\.yml on main does not name/],
  ["the check's pin has not moved", { promoted: false }, (where) => where.promote([GATE, CONFIG]), (where) => where.promote([CHECK]), /self-hosting\.yml on main does not name/],
  ['the config pin has not moved', { promoted: false }, (where) => where.promote([GATE, CHECK]), (where) => where.promote([CONFIG]), /rigger\.pin\.json on main does not name/],
  ["the engine's job is running", {}, (where) => { where.job.state = 'running'; }, (where) => { where.job.state = 'not running'; }, /the engine's job is running/],
  ...['bash tools/coordinator/codex-maker.sh 1', 'bash tools/coordinator/codex-judge.sh 1', 'bash tools/coordinator/codex-resume.sh', 'bash tools/coordinator/codex-retry.sh', 'bash tools/coordinator/suite-slot.sh 1 -- npm test', 'bash suite-slot.test.sh', 'node tools/coordinator/sweep.mjs'].map((command) => [
    `${command} is running`, {}, (where) => where.host.processes.push(`  202 ${command}`), (where) => where.host.processes.pop(), /a coordinator launcher is running: 202 /,
  ]),
]) {
  test(`while ${name}, it waits and changes nothing, then upgrades`, async () => {
    const where = upgrading(options);
    arrange(where);
    const before = where.refs();
    let waits = 0;
    where.slept = () => {
      assert.deepEqual(acts(where), []);
      assert.equal(where.refs(), before);
      waits += 1;
      if (waits === 2) meet(where);
    };

    assert.equal(await upgradeEngine(where.args, where), 0, where.text);

    assert.equal(waits, 2);
    assert.match(where.text, why);
    assert.deepEqual(steps(where), [BOOTOUT, INSTALL, PULL, DOCTOR, 'load']);
  });
}

for (const [name, arrange, tried] of [
  ['the install', (where) => where.fail.push(INSTALL), [INSTALL]],
  ['the fast-forward', (where) => where.fail.push(PULL), [INSTALL, PULL]],
  ['doctor', (where) => where.host.sick.push('1.2.0'), [INSTALL, PULL, DOCTOR]],
]) {
  test(`where ${name} fails, it puts the old version back, loads it once its doctor passes, and exits non-zero naming it`, async () => {
    const where = upgrading();
    arrange(where);

    assert.equal(await upgradeEngine(where.args, where), 1);

    assert.deepEqual(steps(where), [BOOTOUT, ...tried, RESTORE, DOCTOR, 'load']);
    assert.equal(where.installed(), '1.1.0');
    assert.match(where.text, /The engine is running 1\.1\.0 again/);
  });
}

for (const [name, arrange, tried] of [
  ["the old version's doctor fails too", (where) => where.host.sick.push('1.2.0', '1.1.0'), [INSTALL, PULL, DOCTOR, RESTORE, DOCTOR]],
  ['the old version does not install', (where) => { where.host.sick.push('1.2.0'); where.fail.push(RESTORE); }, [INSTALL, PULL, DOCTOR, RESTORE]],
]) {
  test(`where ${name}, it leaves the job unloaded, says so, and prints a load command with real values`, async () => {
    const where = upgrading();
    arrange(where);

    assert.equal(await upgradeEngine(where.args, where), 1);

    assert.deepEqual(steps(where), [BOOTOUT, ...tried]);
    assert.equal(where.job.loaded, false);
    assert.match(where.text, /No version is running, and the job is left unloaded/);
    assert.ok(where.text.split('\n').some((line) => isLoad(line.trim())), where.text);
    assert.doesNotMatch(where.text, /<[^>]*>/);
  });
}

test('run again after it left the job unloaded, it upgrades without unloading it', async () => {
  const where = upgrading();
  where.job.loaded = false;

  assert.equal(await upgradeEngine(where.args, where), 0, where.text);

  assert.deepEqual(steps(where), [INSTALL, PULL, DOCTOR, 'load']);
});

test('where the job cannot be unloaded, it changes nothing and exits non-zero', async () => {
  const where = upgrading();
  where.fail.push(BOOTOUT);

  assert.equal(await upgradeEngine(where.args, where), 1);

  assert.deepEqual(acts(where), [BOOTOUT]);
  assert.match(where.text, /nothing was changed: launchctl bootout failed/);
});

test('where the job cannot be loaded, it exits non-zero and says no version is running', async () => {
  const where = upgrading();
  const { run } = where;
  where.run = (command, args, options) => (args[0] === 'bootstrap' ? { status: 5, stdout: '', stderr: 'Bootstrap failed: 5: Input/output error' } : run(command, args, options));

  assert.equal(await upgradeEngine(where.args, where), 1);

  assert.match(where.text, /could not load the job: Bootstrap failed: 5/);
  assert.match(where.text, /no version is running/);
});

test('it merges nothing and posts no marker', async () => {
  const where = upgrading();

  await upgradeEngine(where.args, where);

  assert.deepEqual(where.calls.filter((line) => /^gh (?!api repos\/williacj\/rigger\/(commits|contents)\/)|verdict/.test(line)), []);
});

test('arguments other than one version stop it before it starts anything', async () => {
  const where = upgrading();
  for (const args of [[], ['1.2.0', 'more']]) assert.equal(await upgradeEngine(args, where), 1);
  assert.deepEqual(where.calls, []);
});
