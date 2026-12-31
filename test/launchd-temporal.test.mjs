// ABOUTME: Checks the local Temporal Service's LaunchAgent template and `rigger doctor`'s check of
// that job, with launchd's answers injected, so no test reads or changes a job on the host.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { launchdCheck } from '../src/cli/doctor.mjs';
import { TEMPLATES } from '../src/cli/init.mjs';
import { LANDED } from '../src/cli/verbs.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { consumerWith } from './doctor-temporal-fixtures.mjs';

const TEMPLATE = join(TEMPLATES, 'launchd', 'com.williacj.rigger.temporal.plist');

/** The template's text with its XML comments dropped, so its header can satisfy no assertion. */
const template = () => readFileSync(TEMPLATE, 'utf8').replace(/<!--[\s\S]*?-->/g, '');

/** The raw XML of the value following `<key>name</key>` in the template's top dictionary. */
function valueOf(name) {
  const found = template().match(new RegExp(`<key>${name}</key>\\s*(<true/>|<false/>|<string>[^<]*</string>|<array>[\\s\\S]*?</array>)`));
  assert.ok(found, `the template has no ${name} key`);
  return found[1];
}

/** The strings of the array value of `name`, in order. */
const stringsOf = (name) => [...valueOf(name).matchAll(/<string>([^<]*)<\/string>/g)].map((match) => match[1]);

// Rigger decision: D41 rule 9; the facts are the card's "The template's facts" (#1898).
test('the Service\'s template keeps the job alive, starts it at load, and labels it com.williacj.rigger.temporal', () => {
  assert.equal(valueOf('Label'), '<string>com.williacj.rigger.temporal</string>');
  assert.equal(valueOf('KeepAlive'), '<true/>');
  assert.equal(valueOf('RunAtLoad'), '<true/>');
});

test('the Service\'s template runs the placeholder temporal executable as start-dev on 127.0.0.1, with RiggerStep a keyword, a placeholder Namespace and a placeholder database file', () => {
  assert.deepEqual(stringsOf('ProgramArguments'), [
    '__TEMPORAL__', 'server', 'start-dev', '--ip', '127.0.0.1',
    '--db-filename', '__DATABASE__', '--namespace', '__NAMESPACE__', '--search-attribute', 'RiggerStep=Keyword',
  ]);
});

test('the Service\'s template sends standard output and standard error under ~/Library/Logs/rigger/', () => {
  assert.equal(valueOf('StandardOutPath'), '<string>__HOME__/Library/Logs/rigger/temporal.out</string>');
  assert.equal(valueOf('StandardErrorPath'), '<string>__HOME__/Library/Logs/rigger/temporal.err</string>');
});

/** The Service's job label; the reader below is injected, so no test asks launchd about it. */
const SERVICE_JOB = 'com.williacj.rigger.temporal';

/** A check standing for `doctor`'s other checks, failed, so a run shows the status they set. */
const otherFailed = () => ({ name: 'another check', ok: false, detail: 'failed by the test' });

/**
 * `rigger doctor`, as the command line runs it, on a consumer whose config sets `temporal.address`
 * to `address`, over the launchd checks and, where `otherFails` is set, one more that fails. launchd
 * answers through an injected reader: `run`'s job is not loaded, and the Service's job is `loaded`,
 * or the read rejects with it where it is an error. It answers the run's code, its text, the
 * Service job's line, and each label the reader was asked about other than `run`'s.
 */
async function doctorWith(address, { loaded, otherFails = false }) {
  const target = consumerWith({ address, namespace: 'rigger-doctor', tls: false });
  const asked = [];
  const { code, text } = await LANDED.doctor({
    target, platform: 'darwin',
    ask: (command, args) => {
      if (command === 'git') return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
      throw new Error(`doctor ran \`${command}\`, which these checks never ask`);
    },
    checks: otherFails ? [launchdCheck, otherFailed] : [launchdCheck],
    // L0's loadedJob answers null for a label not loaded and the job's fields for one loaded
    // (`src/substrate/launchd.mjs`, from `launchctl print` exiting 113 or 0: S2 report, Q-o2).
    readLaunchdJob: async (label) => {
      asked.push(label);
      if (label !== SERVICE_JOB || !loaded) return null;
      if (loaded instanceof Error) throw loaded;
      return { program: '/opt/temporal/bin/temporal', exitTimeout: 5 };
    },
  });
  const lines = text.split('\n').slice(1);
  return {
    code, text, job: lines.find((line) => line.includes('  Temporal Service job: ')), asked: asked.filter((label) => label !== 'com.williacj.rigger'),
    // Every check line but the stand-in for the other checks: with `run`'s job not loaded, any line
    // here comes from the Service's job, whatever heading it is printed under.
    launchdLines: lines.filter((line) => !line.includes('  another check: ')),
  };
}

test('doctor checks the Service\'s job for 127.0.0.1:7233, and for no other address, however near', async () => {
  const checked = await doctorWith('127.0.0.1:7233', { loaded: true });
  assert.deepEqual(checked.asked, [SERVICE_JOB], checked.text);
  assert.ok(checked.job, checked.text);
  for (const address of ['localhost:7233', '[::1]:7233', '127.255.255.254:7233', '128.0.0.1:7233', 'temporal.example.test:7233']) {
    const ran = await doctorWith(address, { loaded: true });
    assert.deepEqual(ran.asked, [], `${address}: doctor asked launchd about the Service's job\n${ran.text}`);
    assert.deepEqual(ran.launchdLines, [], `${address}: doctor printed a line for the Service's job\n${ran.text}`);
  }
});

test('J1: 127.0.0.1 with the job loaded reports the job loaded, and leaves the exit status as the other checks set it', async () => {
  for (const otherFails of [false, true]) {
    const ran = await doctorWith('127.0.0.1:7233', { loaded: true, otherFails });
    assert.match(ran.job ?? '', /^\s*ok\s+Temporal Service job: com\.williacj\.rigger\.temporal is loaded$/, ran.text);
    assert.equal(ran.code, otherFails ? 1 : 0, ran.text);
  }
});

test('J2: 127.0.0.1 with the job not loaded reports the job not loaded, and exits non-zero', async () => {
  const ran = await doctorWith('127.0.0.1:7233', { loaded: false });
  assert.match(ran.job ?? '', /^\s*failed\s+Temporal Service job: com\.williacj\.rigger\.temporal is not loaded/, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
});

test('J3: any other host, loaded or not, prints no line for the job, and leaves the exit status as the other checks set it', async () => {
  for (const address of ['localhost:7233', '[::1]:7233', 'temporal.example.test:7233']) {
    for (const loaded of [true, false]) {
      for (const otherFails of [false, true]) {
        const ran = await doctorWith(address, { loaded, otherFails });
        assert.deepEqual(ran.launchdLines, [], `${address}, loaded ${loaded}: doctor printed a line for the Service's job\n${ran.text}`);
        assert.equal(ran.code, otherFails ? 1 : 0, `${address}, loaded ${loaded}: ${ran.text}`);
      }
    }
  }
});

test('a read of the Service\'s job that fails prints the job not asked, with the reason, and exits non-zero', async () => {
  const ran = await doctorWith('127.0.0.1:7233', { loaded: new Error('launchctl print exited 5') });
  assert.match(ran.job ?? '', /^\s*not asked\s+Temporal Service job: could not read whether com\.williacj\.rigger\.temporal is loaded: launchctl print exited 5$/, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
});
