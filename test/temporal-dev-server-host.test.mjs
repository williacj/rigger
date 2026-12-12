// ABOUTME: Proves the shared Temporal dev server helper's own promises: the address it hands on, its
// port, its teardown's check, its failure without the CLI, and a nested run taking the live server.

import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { clientConnection, namespaceDescription } from '../src/substrate/temporal.mjs';
import { cliNamespaceId, fileNamespace, freePort, runDevServer, teardownCheck } from './temporal-dev-server.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

let server;
/** This file's own Namespace on the run's dev server, which records this file's read of it. */
let namespace;

before(async () => {
  server = runDevServer();
  namespace = await fileNamespace(server, import.meta.url);
});

const HELPER = new URL('./temporal-dev-server.mjs', import.meta.url);

/**
 * A test file using the shared helper, written at run time so that no tier's `node --test` runs it
 * on its own. `RIGGER_PROBE_RECORDS` names the directory it records what it used in, one file to
 * each probe.
 */
const PROBE = [
  "import { test } from 'node:test';",
  "import { writeFileSync } from 'node:fs';",
  "import { basename, join } from 'node:path';",
  "import { fileURLToPath } from 'node:url';",
  `import { clientConnection, namespaceDescription } from ${JSON.stringify(new URL('../src/substrate/temporal.mjs', import.meta.url).href)};`,
  `import { fileNamespace, runDevServer } from ${JSON.stringify(HELPER.href)};`,
  "test('a test using the shared Temporal dev server helper', async () => {",
  '  const server = runDevServer();',
  '  const namespace = await fileNamespace(server, import.meta.url);',
  "  const connection = await clientConnection({ address: server.address, tls: false }, {});",
  '  try { await namespaceDescription(connection, namespace); } finally { await connection.close(); }',
  "  const record = { address: server.address, group: server.group, variable: process.env.RIGGER_TEMPORAL_DEV_SERVER };",
  "  writeFileSync(join(process.env.RIGGER_PROBE_RECORDS, `${basename(fileURLToPath(import.meta.url))}.json`), JSON.stringify(record));",
  '});',
  '',
].join('\n');

/**
 * Runs the probe as a `node --test` run of its own under the helper's global setup, as
 * `npm run test:host` runs its files, with `variables` beside the account's and none of this run's
 * dev server variables but those `variables` gives. Each probe run here is one whose setup can
 * start no server. It answers the
 * run's TAP output and standard error, the failed test's own block in that report, its exit, and
 * what the probe recorded.
 */
function probe(variables) {
  const directory = temporaryDirectory('rigger-temporal-probe-');
  const records = join(directory, 'records');
  mkdirSync(records);
  const path = join(directory, 'probe.test.mjs');
  writeFileSync(path, PROBE);
  const environment = { ...process.env };
  delete environment.NODE_TEST_CONTEXT;
  for (const name of Object.keys(environment)) if (name.startsWith('RIGGER_TEMPORAL_DEV_SERVER')) delete environment[name];
  Object.assign(environment, { RIGGER_PROBE_RECORDS: records }, variables);
  const ran = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', `--test-global-setup=${fileURLToPath(HELPER)}`, path], { env: environment, encoding: 'utf8', timeout: 60_000 });
  const record = join(records, `${basename(path)}.json`);
  // The failed test's own block in the child's TAP report, from its `not ok` line to the end of its
  // diagnostics: what the test threw, apart from anything the setup wrote to standard error.
  const failed = /^not ok 1 - [^\n]*\n(?: {2}[^\n]*\n)*?(?: {2}\.\.\.)$/m.exec(ran.stdout)?.[0] ?? '';
  return { output: `${ran.stdout}${ran.stderr}`, failed, status: ran.status, recorded: existsSync(record) ? JSON.parse(readFileSync(record, 'utf8')) : undefined };
}

// Host reason: wiring.
// Rigger decision: none; the helper is test infrastructure, and the address is read from this run's own environment.
test('a host test reads the dev server\'s address from the variable the helper sets, and reaches the dev server there', SETTLES_WITHIN, async () => {
  const address = process.env.RIGGER_TEMPORAL_DEV_SERVER;
  assert.match(address ?? '', /^127\.0\.0\.1:\d+$/, 'the run set no dev server address');
  assert.equal(server.address, address, 'the helper handed this file an address other than the variable\'s');
  // The temporal CLI, independent of Rigger's connection, reads this file's Namespace at that address.
  const id = cliNamespaceId(namespace, address);
  const connection = await clientConnection({ address, namespace, tls: false }, {});
  try {
    assert.deepEqual(await namespaceDescription(connection, namespace), { name: namespace, id });
  } finally {
    await connection.close();
  }
});

// Host reason: OS behaviour.
// Rigger decision: none; the helper is test infrastructure, and the port is the operating system's answer.
test('the run\'s dev server listens on a free loopback port the helper chose, never 7233 or 8233', SETTLES_WITHIN, async () => {
  // The card's two reserved ports, written here rather than read from the helper.
  const reserved = [7233, 8233];
  const match = /^127\.0\.0\.1:(\d+)$/.exec(server.address);
  assert.ok(match, `the run's address ${server.address} is not a loopback host and port`);
  assert.ok(!reserved.includes(Number(match[1])), `the helper took ${server.address}`);
  // Handed each reserved port first, as a stand-in for the operating system's answer, the helper
  // passes over both and takes the next one, binding neither.
  for (const order of [reserved, [...reserved].reverse()]) {
    const offered = [...order, 50123];
    const asked = [];
    const chosen = await freePort(() => { asked.push(offered[asked.length]); return asked.at(-1); });
    assert.equal(chosen, 50123);
    assert.deepEqual(asked, offered, 'the helper took a reserved port, or asked past a free one');
  }
  // The temporal CLI, independent of the helper, finds the run's dev server listening there.
  assert.match(cliNamespaceId(namespace, server.address), /\S/, `the temporal CLI found no dev server at ${server.address}`);
});

// Host reason: OS behaviour.
// Rigger decision: none; the helper is test infrastructure, and whether its processes are gone is the operating system's answer.
test('the teardown\'s check, handed a dev server still running, a second server started under the run, or files that read another address, records it and fails the run', SETTLES_WITHIN, async () => {
  assert.ok(Number.isInteger(server.group) && server.group > 1, `the run handed on group ${server.group}`);
  // pgrep and the temporal CLI, independent of the check, show the run's server still running.
  const members = spawnSync('pgrep', ['-g', String(server.group)], { encoding: 'utf8' });
  assert.equal(members.status, 0, `pgrep found no process in group ${server.group}: ${members.stderr}`);
  assert.match(cliNamespaceId(namespace, server.address), /\S/);
  // The check writes to, and sets the exit code of, the run it is handed; here a stand-in for it.
  const handed = () => {
    const run = { exitCode: undefined, output: '' };
    run.stderr = { write: (text) => { run.output += text; } };
    return run;
  };
  const left = handed();
  await teardownCheck(server, left, { reads: [{ file: 'first.test.mjs', address: server.address }, { file: 'second.test.mjs', address: server.address }] });
  assert.equal(left.output, [
    `temporal dev server: stopped, but a process in group ${server.group} and a listener on ${server.address} is left`,
    `temporal dev server: 2 test files read the run's ${server.address}: first.test.mjs, second.test.mjs`,
    '',
  ].join('\n'));
  assert.equal(left.exitCode, 1, 'the check left the run passing');
  // A file that read another address fails the run as well, named with the address it read.
  const elsewhere = handed();
  await teardownCheck(server, elsewhere, { reads: [{ file: 'first.test.mjs', address: server.address }, { file: 'second.test.mjs', address: '127.0.0.1:1' }] });
  assert.ok(elsewhere.output.includes(`read by second.test.mjs at 127.0.0.1:1, not at the run's ${server.address}`), elsewhere.output);
  assert.equal(elsewhere.exitCode, 1);
  // A second server started under the run fails it, named, and said to be running where it still
  // is. Here the check is handed a stopped run server, and the live one as the second.
  const stopped = { address: '127.0.0.1:1', group: 2 ** 22 + 1 };
  const second = handed();
  await teardownCheck(stopped, second, { started: [stopped, { group: server.group, address: server.address }] });
  assert.ok(second.output.includes(`1 more dev server was started under this run, which has one: ${server.address}, process group ${server.group}, still running`), second.output);
  assert.equal(second.exitCode, 1);
});

// Host reason: wiring.
// Rigger decision: none; the helper is test infrastructure, and the runner's report is node:test's.
test('with no temporal on PATH the run\'s own setup, clearing a server and refusal it inherited, throws naming temporal, and the run reports the test failed, not skipped', SETTLES_WITHIN, () => {
  const empty = temporaryDirectory('rigger-temporal-no-cli-');
  // A server, a group and a refusal left in the environment by some enclosing run are stale: the
  // run's own setup clears them and answers for itself.
  const stale = { RIGGER_TEMPORAL_DEV_SERVER: '127.0.0.1:1', RIGGER_TEMPORAL_DEV_SERVER_GROUP: '1', RIGGER_TEMPORAL_DEV_SERVER_REFUSAL: 'a stale refusal from an enclosing run' };
  const { output, failed, status, recorded } = probe({ PATH: empty, ...stale });
  assert.notEqual(status, 0, output);
  assert.match(failed, /^not ok 1 - a test using the shared Temporal dev server helper/, output);
  // The test itself threw naming the CLI, which the setup's own line on standard error does not show.
  assert.match(failed, /^ {2}error: .*`temporal` CLI is not on PATH/m, output);
  assert.ok(!output.includes('a stale refusal'), `the run answered with a refusal it inherited: ${output}`);
  assert.match(output, /^# fail 1$/m, output);
  assert.match(output, /^# skipped 0$/m, output);
  assert.equal(recorded, undefined, 'the probe reached a server with no temporal on PATH');
});

// Host reason: wiring.
// Rigger decision: none; the helper is test infrastructure, and a host test that runs the host tier again is the case it serves.
test('a run under an enclosing run whose dev server is live takes that server and starts none of its own', SETTLES_WITHIN, () => {
  const enclosing = runDevServer();
  const empty = temporaryDirectory('rigger-temporal-no-path-');
  // No temporal on PATH: a setup that started a server of its own would refuse, and the probe fail.
  const { output, status, recorded } = probe({
    PATH: empty,
    RIGGER_TEMPORAL_DEV_SERVER: enclosing.address,
    RIGGER_TEMPORAL_DEV_SERVER_GROUP: String(enclosing.group),
    RIGGER_TEMPORAL_DEV_SERVER_LEDGER: process.env.RIGGER_TEMPORAL_DEV_SERVER_LEDGER,
  });
  assert.equal(status, 0, output);
  assert.ok(!output.includes('temporal dev server: started'), output);
  assert.deepEqual(recorded, { address: enclosing.address, group: enclosing.group, variable: enclosing.address });
});

// Host reason: OS behaviour.
// Rigger decision: none; the helper is test infrastructure, and what PATH holds and what starts is the operating system's answer.
test('the helper passes over a directory and a file that cannot run named temporal on PATH, and a candidate that cannot be started fails the run\'s tests through the setup\'s refusal', SETTLES_WITHIN, () => {
  const root = temporaryDirectory('rigger-temporal-candidates-');
  const [folder, plain, broken] = ['folder', 'plain', 'broken'].map((name) => join(root, name));
  mkdirSync(join(folder, 'temporal'), { recursive: true });
  mkdirSync(plain);
  writeFileSync(join(plain, 'temporal'), '#!/bin/sh\n', { mode: 0o644 });
  mkdirSync(broken);
  // An executable file whose interpreter is absent: found as the CLI, and refused by the kernel at the start.
  writeFileSync(join(broken, 'temporal'), `#!${join(root, 'absent-interpreter')}\n`, { mode: 0o755 });
  const { output, failed, status, recorded } = probe({ PATH: [folder, plain, broken].join(delimiter) });
  assert.notEqual(status, 0, output);
  assert.match(failed, /^not ok 1 - a test using the shared Temporal dev server helper/, output);
  const thrown = failed.split('\n').find((line) => line.startsWith('  error: ')) ?? '';
  assert.ok(thrown.includes(`the \`temporal\` CLI found at ${join(broken, 'temporal')} could not be started`), output);
  assert.match(output, /^# fail 1$/m, output);
  assert.match(output, /^# skipped 0$/m, output);
  assert.equal(recorded, undefined, 'the probe reached a server');
});
