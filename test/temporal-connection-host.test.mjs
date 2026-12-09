// ABOUTME: Proves L0's Temporal adapter against a real Temporal dev server, card #1598's Table C, and
// the shared dev server helper's own promises: its port, its cleanup, and its failure without the CLI.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { connect as tcpConnect } from 'node:net';
import { basename, delimiter, join } from 'node:path';
import { createSecureContext, createServer as tlsServer } from 'node:tls';
import { fileURLToPath } from 'node:url';

import { clientConnection, namespaceDescription, readCredentials, workerConnection } from '../src/substrate/temporal.mjs';
import { OWNER_PORTS, fileNamespace, runDevServer, teardownCheck, temporalOnPath } from './temporal-dev-server.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

/** This file's own Namespaces on the run's dev server, each test reading the one its configuration names. */
const NAMESPACES = [];

/** The one name the endpoint's certificate carries, and one it does not. */
const ENDPOINT_NAME = 'rigger-endpoint.test';
const OTHER_NAME = 'rigger-other.test';

let server;
let pki;
const endpoints = [];

before(async () => {
  server = runDevServer();
  for (const suffix of ['one', 'two']) NAMESPACES.push(await fileNamespace(server, import.meta.url, suffix));
  pki = authority();
});

after(async () => {
  for (const endpoint of endpoints) await endpoint.close();
});

/** Runs `openssl` with `args` in `cwd`, throwing with what it printed where it fails. */
function openssl(cwd, args) {
  const ran = spawnSync('openssl', args, { cwd, encoding: 'utf8' });
  if (ran.status !== 0) throw new Error(`openssl ${args.join(' ')} failed: ${ran.stderr}`);
}

/**
 * A certificate authority the test makes, in a directory of its own. It is in neither the
 * runtime's built-in store nor the host's keychain. `issue(kind)` has it issue one certificate and
 * answers its name: `loopback`, naming only localhost; `named`, naming only `ENDPOINT_NAME`; or
 * `client`, a client's.
 */
function authority() {
  const directory = temporaryDirectory('rigger-temporal-pki-');
  writeFileSync(join(directory, 'ca.cnf'), [
    '[req]', 'distinguished_name = name', '[name]',
    '[ca]', 'basicConstraints = critical, CA:TRUE', 'keyUsage = critical, keyCertSign, cRLSign', 'subjectKeyIdentifier = hash',
    '[loopback]', 'basicConstraints = critical, CA:FALSE', 'keyUsage = critical, digitalSignature, keyEncipherment', 'extendedKeyUsage = serverAuth', 'subjectAltName = DNS:localhost',
    '[named]', 'basicConstraints = critical, CA:FALSE', 'keyUsage = critical, digitalSignature, keyEncipherment', 'extendedKeyUsage = serverAuth', `subjectAltName = DNS:${ENDPOINT_NAME}`,
    '[client]', 'basicConstraints = critical, CA:FALSE', 'keyUsage = critical, digitalSignature, keyEncipherment', 'extendedKeyUsage = clientAuth', 'subjectAltName = DNS:rigger-client.test',
    '',
  ].join('\n'));
  openssl(directory, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'ca.key', '-out', 'ca.pem', '-days', '2', '-subj', '/CN=Rigger Test Authority', '-config', 'ca.cnf', '-extensions', 'ca']);
  let serial = 1;
  const issue = (kind) => {
    serial += 1;
    const name = `${kind}-${serial}`;
    openssl(directory, ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${name}.key`, '-out', `${name}.csr`, '-subj', `/CN=rigger-${kind}`, '-config', 'ca.cnf']);
    openssl(directory, ['x509', '-req', '-in', `${name}.csr`, '-CA', 'ca.pem', '-CAkey', 'ca.key', '-set_serial', String(serial), '-days', '2', '-out', `${name}.pem`, '-extfile', 'ca.cnf', '-extensions', kind]);
    return name;
  };
  return { directory, file: (name) => join(directory, name), issue };
}

/**
 * A TLS endpoint on a free loopback port in front of the dev server, presenting a server
 * certificate of the kind `certificate` that the test's authority issues for it, and, where `clientCertificate` is set, requiring a
 * client certificate that authority issued. It counts the handshakes it completed, and records the
 * certificate each client presented.
 */
async function endpoint({ clientCertificate = false, certificate = 'loopback' } = {}) {
  const issued = pki.issue(certificate);
  const [devHost, devPort] = server.address.split(':');
  const received = [];
  const hellos = [];
  const refusals = [];
  let secured = 0;
  const sockets = new Set();
  // The context a hello naming a server is answered with is the endpoint's own: its key and
  // certificate, and the authority it checks a client's certificate against.
  const credentials = { key: readFileSync(pki.file(`${issued}.key`)), cert: readFileSync(pki.file(`${issued}.pem`)), ca: [readFileSync(pki.file('ca.pem'))] };
  const context = createSecureContext(credentials);
  const listener = tlsServer({
    ...credentials,
    // Each ClientHello naming a server reaches here before the endpoint answers it, so a hello is
    // a handshake the client began with this endpoint.
    SNICallback: (name, answer) => { hellos.push(name); answer(null, context); },
    requestCert: clientCertificate,
    rejectUnauthorized: clientCertificate,
    ALPNProtocols: ['h2'],
  }, (socket) => {
    secured += 1;
    const presented = socket.getPeerCertificate();
    if (presented?.raw) received.push(presented.raw);
    const upstream = tcpConnect(Number(devPort), devHost);
    for (const each of [socket, upstream]) {
      sockets.add(each);
      each.on('error', () => { socket.destroy(); upstream.destroy(); });
      each.on('close', () => sockets.delete(each));
    }
    socket.pipe(upstream).pipe(socket);
  });
  // A handshake the client broke off records what the client said: an alert naming the
  // certificate it refused, where it refused one.
  listener.on('tlsClientError', (error) => refusals.push(error));
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  // The address names the endpoint by host name, as a Service's address does. The client's
  // connection, on Node 26, reaches an IP address over TLS only with serverName (R-CONFIG-22).
  const opened = {
    address: `localhost:${listener.address().port}`,
    port: listener.address().port,
    received,
    hellos,
    refusals,
    // The first refusal the endpoint records, once it arrives: a client's alert can reach the
    // endpoint after the client has already given up.
    refused: () => (refusals.length > 0 ? Promise.resolve(refusals[0]) : new Promise((resolve) => listener.once('tlsClientError', resolve))),
    secured: () => secured,
    close: () => new Promise((resolve) => {
      for (const socket of sockets) socket.destroy();
      listener.close(resolve);
    }),
  };
  endpoints.push(opened);
  return opened;
}

/** The Namespace's description Rigger reads through the connection `open` opens for `temporal`, closing it after. */
async function described(open, temporal, variables = {}) {
  const { refusals, credentials } = readCredentials(temporal, { root: pki.directory, variables });
  assert.deepEqual(refusals, [], 'the test\'s files and variable are each readable');
  const connection = await open(temporal, credentials);
  try {
    return await namespaceDescription(connection, temporal.namespace);
  } finally {
    await connection.close();
  }
}

/** The Namespace's name Rigger reads through the connection `open` opens for `temporal`. */
const reads = async (open, temporal, variables) => (await described(open, temporal, variables)).name;

/**
 * The id the `temporal` CLI reads for `namespace` on the dev server, the Service's own answer and
 * no copy of Rigger's, with no profile or variable of the account's in its way.
 */
function cliNamespaceId(namespace, address = server.address) {
  const ran = spawnSync(temporalOnPath(), ['operator', 'namespace', 'describe', '--address', address, '--namespace', namespace, '--output', 'json'], {
    encoding: 'utf8', env: { PATH: process.env.PATH, HOME: temporaryDirectory('rigger-temporal-cli-home-') },
  });
  assert.equal(ran.status, 0, ran.stderr);
  return JSON.parse(ran.stdout).namespaceInfo.id;
}

/** Whether opening `temporal`'s connection with `open` and reading its Namespace fails, and why. */
async function refusedBy(open, temporal) {
  const { credentials } = readCredentials(temporal, { root: pki.directory, variables: {} });
  try {
    const connection = await open(temporal, credentials);
    try {
      await namespaceDescription(connection, temporal.namespace);
    } finally {
      await connection.close();
    }
  } catch (failure) {
    return failure;
  }
  return undefined;
}

const OPENS = { client: clientConnection, worker: workerConnection };

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, local: a loopback address with tls false reaches the dev server directly, by client and worker connection', SETTLES_WITHIN, async () => {
  const expected = { name: NAMESPACES[0], id: cliNamespaceId(NAMESPACES[0]) };
  for (const open of Object.values(OPENS)) {
    assert.deepEqual(await described(open, { address: server.address, namespace: NAMESPACES[0], tls: false }), expected);
  }
});

// The dev server asks for no API key, so this proves TLS reachability alone; that the key is sent
// is test/temporal-adapter.test.mjs's API-key test.
// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, API key: tls naming the test\'s authority, beside apiKeyEnv, reaches the dev server through the TLS endpoint', SETTLES_WITHIN, async () => {
  const front = await endpoint();
  const temporal = { address: front.address, namespace: NAMESPACES[0], tls: { caFile: 'ca.pem' }, apiKeyEnv: 'RIGGER_HOST_TEMPORAL_KEY' };
  for (const open of Object.values(OPENS)) {
    assert.equal(await reads(open, temporal, { RIGGER_HOST_TEMPORAL_KEY: 'a-test-api-key' }), NAMESPACES[0]);
  }
  assert.ok(front.secured() > 0, 'no connection went through the endpoint');
});

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, client certificates: tls with caFile, certFile and keyFile reaches through an endpoint requiring one, which receives the certificate in certFile', SETTLES_WITHIN, async () => {
  const front = await endpoint({ clientCertificate: true });
  const client = pki.issue('client');
  const temporal = { address: front.address, namespace: NAMESPACES[1], tls: { caFile: 'ca.pem', certFile: `${client}.pem`, keyFile: `${client}.key` } };
  const expected = new X509Certificate(readFileSync(pki.file(`${client}.pem`))).raw;
  for (const [which, open] of Object.entries(OPENS)) {
    const before = front.received.length;
    assert.equal(await reads(open, temporal), NAMESPACES[1], which);
    assert.ok(front.received.length > before, `the ${which} connection presented no certificate`);
    for (const raw of front.received.slice(before)) assert.ok(raw.equals(expected), `the ${which} connection presented a certificate other than certFile's`);
  }
});

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, private authority by another name: tls with caFile and serverName reaches where the certificate names serverName and not the address\'s host', SETTLES_WITHIN, async () => {
  const front = await endpoint({ certificate: 'named' });
  assert.ok(front.address.startsWith('localhost:'), 'the address names a host the certificate does not');
  const temporal = { address: front.address, namespace: NAMESPACES[0], tls: { caFile: 'ca.pem', serverName: ENDPOINT_NAME } };
  for (const open of Object.values(OPENS)) assert.equal(await reads(open, temporal), NAMESPACES[0]);
  // The premise: without serverName the same authority is refused at the handshake on the name
  // alone, at an endpoint of its own that serves the same certificate.
  for (const which of Object.keys(OPENS)) {
    const premise = await endpoint({ certificate: 'named' });
    const named = { ...temporal, address: premise.address };
    await refusedForCertificate(which, premise, { ...named, tls: { caFile: 'ca.pem' } }, named, 'BAD_CERTIFICATE');
  }
});

/**
 * Asserts that `open`'s connection for `temporal` began a handshake with `front` and was refused
 * for `front`'s certificate. The client's connection refuses by hanging up after its hello, saying
 * only that it could not connect; the worker's sends the endpoint the TLS alert named `alert`,
 * which OpenSSL releases spell under different prefixes (`TLSV1_ALERT_`, `TLS_ALERT_`,
 * `SSL/TLS_ALERT_`). The same endpoint reached by `control`, which changes only the
 * certificate's check, shows the refusal was the certificate's alone.
 */
async function refusedForCertificate(which, front, temporal, control, alert) {
  const failure = await refusedBy(OPENS[which], temporal);
  assert.ok(failure, `the ${which} connection reached the Service`);
  assert.ok(front.hellos.length > 0, `the ${which} connection began no handshake with the endpoint, so its failure came before one: ${failure.message}`);
  if (temporal.tls?.serverName) assert.ok(front.hellos.every((name) => name === temporal.tls.serverName), `the ${which} connection offered ${front.hellos.join(', ')}, not serverName`);
  assert.equal(front.secured(), 0, `the ${which} connection completed a handshake, so its failure was not the handshake's: ${failure.message}`);
  if (which === 'worker') {
    await front.refused();
    assert.ok(front.refusals.some((error) => error.code?.endsWith(`_ALERT_${alert}`)), `the worker sent no ${alert}: ${front.refusals.map((error) => error.code).join(', ')}`);
  }
  assert.equal(await reads(OPENS[which], control), control.namespace, `the ${which} connection did not reach the same endpoint once only the certificate's check changed`);
  assert.ok(front.secured() > 0, `the ${which} control completed no handshake with the endpoint`);
}

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, an IP address, by name: an address naming the endpoint by its loopback IP address, with tls naming caFile and serverName, reaches where the certificate names serverName', SETTLES_WITHIN, async () => {
  const front = await endpoint({ certificate: 'named' });
  const temporal = { address: `127.0.0.1:${front.port}`, namespace: NAMESPACES[0], tls: { caFile: 'ca.pem', serverName: ENDPOINT_NAME } };
  for (const open of Object.values(OPENS)) assert.equal(await reads(open, temporal), NAMESPACES[0]);
  assert.ok(front.hellos.length > 0 && front.hellos.every((name) => name === ENDPOINT_NAME), `the connections offered ${front.hellos.join(', ')}, not serverName`);
  assert.ok(front.secured() >= Object.keys(OPENS).length, 'the connections did not reach through the endpoint');
});

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, built-in authorities: tls true is refused at the handshake for the certificate an authority outside them issued, by client and worker connection', SETTLES_WITHIN, async () => {
  for (const which of Object.keys(OPENS)) {
    const front = await endpoint();
    const temporal = { address: front.address, namespace: NAMESPACES[0], tls: true };
    await refusedForCertificate(which, front, temporal, { ...temporal, tls: { caFile: 'ca.pem' } }, 'UNKNOWN_CA');
  }
});

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, the wrong name: tls with caFile and a serverName the certificate does not carry is refused at the handshake, by client and worker connection', SETTLES_WITHIN, async () => {
  for (const which of Object.keys(OPENS)) {
    const front = await endpoint();
    const temporal = { address: front.address, namespace: NAMESPACES[0], tls: { caFile: 'ca.pem', serverName: OTHER_NAME } };
    await refusedForCertificate(which, front, temporal, { ...temporal, tls: { caFile: 'ca.pem' } }, 'BAD_CERTIFICATE');
  }
});

// Host reason: wiring.
// Rigger decision: none; the adapter hands on the Namespace the configuration names unchanged, which test/temporal-adapter.test.mjs's API-key test shows of the options it opens with.
test('two configurations naming two Namespaces on one dev server each read their own Namespace\'s description', SETTLES_WITHIN, async () => {
  const [one, two] = NAMESPACES.map((namespace) => ({ address: server.address, namespace, tls: false }));
  const [oneId, twoId] = NAMESPACES.map((namespace) => cliNamespaceId(namespace));
  assert.notEqual(oneId, twoId, 'the premise: the dev server holds two Namespaces');
  for (const open of Object.values(OPENS)) {
    assert.deepEqual(await described(open, one), { name: NAMESPACES[0], id: oneId });
    assert.deepEqual(await described(open, two), { name: NAMESPACES[1], id: twoId });
  }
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
 * Runs `files` copies of the probe as one `node --test` run under the helper's global setup, as
 * `npm run test:host` runs its files, with `variables` beside the account's and none of this run's
 * dev server variables but those `variables` gives. Each probe run here is one whose setup can
 * start no server. It answers the
 * run's TAP output, its exit, and what each probe recorded, in file order.
 */
function probe(variables, files = 1) {
  const directory = temporaryDirectory('rigger-temporal-probe-');
  const records = join(directory, 'records');
  mkdirSync(records);
  const paths = Array.from({ length: files }, (_, index) => join(directory, `probe-${index + 1}.test.mjs`));
  for (const path of paths) writeFileSync(path, PROBE);
  const environment = { ...process.env };
  delete environment.NODE_TEST_CONTEXT;
  for (const name of Object.keys(environment)) if (name.startsWith('RIGGER_TEMPORAL_DEV_SERVER')) delete environment[name];
  Object.assign(environment, { RIGGER_PROBE_RECORDS: records }, variables);
  const ran = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', `--test-global-setup=${fileURLToPath(HELPER)}`, ...paths], { env: environment, encoding: 'utf8', timeout: 60_000 });
  const read = (path) => {
    const record = join(records, `${basename(path)}.json`);
    return existsSync(record) ? JSON.parse(readFileSync(record, 'utf8')) : undefined;
  };
  return { output: `${ran.stdout}${ran.stderr}`, status: ran.status, recorded: read(paths[0]), all: paths.map(read) };
}

// Host reason: wiring.
// Rigger decision: none; the helper is test infrastructure, and the address is read from this run's own environment.
test('a host test reads the dev server\'s address from the variable the helper sets, and reaches the dev server there', SETTLES_WITHIN, async () => {
  const address = process.env.RIGGER_TEMPORAL_DEV_SERVER;
  assert.match(address ?? '', /^127\.0\.0\.1:\d+$/, 'the run set no dev server address');
  assert.equal(server.address, address, 'the helper handed this file an address other than the variable\'s');
  // The temporal CLI, independent of Rigger's connection, reads this file's Namespace at that address.
  const id = cliNamespaceId(NAMESPACES[0], address);
  assert.deepEqual(await described(clientConnection, { address, namespace: NAMESPACES[0], tls: false }), { name: NAMESPACES[0], id });
});

// Host reason: OS behaviour.
// Rigger decision: none; the helper is test infrastructure, and the port is the operating system's answer.
test('the run\'s dev server listens on a free loopback port the helper chose, never 7233 or 8233', SETTLES_WITHIN, () => {
  const match = /^127\.0\.0\.1:(\d+)$/.exec(server.address);
  assert.ok(match, `the run's address ${server.address} is not a loopback host and port`);
  assert.ok(!OWNER_PORTS.includes(Number(match[1])), `the helper took ${server.address}`);
  // The temporal CLI, independent of the helper, finds the run's dev server listening there.
  assert.match(cliNamespaceId(NAMESPACES[0]), /\S/, `the temporal CLI found no dev server at ${server.address}`);
});

// Host reason: OS behaviour.
// Rigger decision: none; the helper is test infrastructure, and whether its processes are gone is the operating system's answer.
test('the teardown\'s check, handed a dev server still running, a second server started under the run, or files that read another address, records it and fails the run', SETTLES_WITHIN, async () => {
  assert.ok(Number.isInteger(server.group) && server.group > 1, `the run handed on group ${server.group}`);
  // pgrep and the temporal CLI, independent of the check, show the run's server still running.
  const members = spawnSync('pgrep', ['-g', String(server.group)], { encoding: 'utf8' });
  assert.equal(members.status, 0, `pgrep found no process in group ${server.group}: ${members.stderr}`);
  assert.match(cliNamespaceId(NAMESPACES[0]), /\S/);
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
  const { output, status, recorded } = probe({ PATH: empty, ...stale });
  assert.notEqual(status, 0, output);
  assert.match(output, /^not ok 1 - a test using the shared Temporal dev server helper/m, output);
  assert.match(output, /`temporal` CLI is not on PATH/, output);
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
  const { output, status, recorded } = probe({ PATH: [folder, plain, broken].join(delimiter) });
  assert.notEqual(status, 0, output);
  assert.match(output, /^not ok 1 - a test using the shared Temporal dev server helper/m, output);
  assert.ok(output.includes(`the \`temporal\` CLI found at ${join(broken, 'temporal')} could not be started`), output);
  assert.match(output, /^# fail 1$/m, output);
  assert.match(output, /^# skipped 0$/m, output);
  assert.equal(recorded, undefined, 'the probe reached a server');
});
