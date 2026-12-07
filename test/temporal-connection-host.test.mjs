// ABOUTME: Proves L0's Temporal adapter against a real Temporal dev server, card #1598's Table C, and
// the shared dev server helper's own promises: its port, its cleanup, and its failure without the CLI.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect as tcpConnect } from 'node:net';
import { join } from 'node:path';
import { createServer as tlsServer } from 'node:tls';

import { clientConnection, namespaceDescription, readCredentials, workerConnection } from '../src/substrate/temporal.mjs';
import { OWNER_PORTS, groupAlive, startDevServer } from './temporal-dev-server.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

/** This file's own Namespaces on the dev server, each test reading the one its configuration names. */
const NAMESPACES = ['rigger-host-one', 'rigger-host-two'];

/** The one name the endpoint's certificate carries, and one it does not. */
const ENDPOINT_NAME = 'rigger-endpoint.test';
const OTHER_NAME = 'rigger-other.test';

let server;
let pki;
const endpoints = [];

before(async () => {
  server = await startDevServer({ namespaces: NAMESPACES });
  pki = authority();
});

after(async () => {
  for (const endpoint of endpoints) await endpoint.close();
  await server?.stop();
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
  let secured = 0;
  const sockets = new Set();
  const listener = tlsServer({
    key: readFileSync(pki.file(`${issued}.key`)),
    cert: readFileSync(pki.file(`${issued}.pem`)),
    ca: [readFileSync(pki.file('ca.pem'))],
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
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  // The address names the endpoint by host name, as a Service's address does: the client's
  // connection, on Node 26, refuses TLS to an address naming an IP, which no SNI may carry.
  const opened = {
    address: `localhost:${listener.address().port}`,
    received,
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
function cliNamespaceId(namespace) {
  const ran = spawnSync(server.temporal, ['operator', 'namespace', 'describe', '--address', server.address, '--namespace', namespace, '--output', 'json'], {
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

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — in the API-key setup, the connection Rigger opens, client and worker alike, carries the variable's value as its API key
// proves R-CONFIG-17, R-CONFIG-19
test('Table C, API key: tls naming the test\'s authority with apiKeyEnv reaches the dev server through the TLS endpoint', SETTLES_WITHIN, async () => {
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
  // The premise: without serverName the same authority is refused on the name alone.
  for (const open of Object.values(OPENS)) assert.ok(await refusedBy(open, { ...temporal, tls: { caFile: 'ca.pem' } }), 'the address\'s host is accepted, so serverName decided nothing');
});

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, built-in authorities: tls true is refused at the handshake by an endpoint the test\'s authority certified, by client and worker connection', SETTLES_WITHIN, async () => {
  for (const [which, open] of Object.entries(OPENS)) {
    const front = await endpoint();
    const failure = await refusedBy(open, { address: front.address, namespace: NAMESPACES[0], tls: true });
    assert.ok(failure, `the ${which} connection reached the Service`);
    assert.equal(front.secured(), 0, `the ${which} connection completed a handshake, so its failure was not the handshake's: ${failure.message}`);
  }
});

// Host reason: wiring.
// Rigger decision: test/temporal-adapter.test.mjs — each form of tls becomes the SDK's TLS option as R-CONFIG-17's table gives it
// proves R-CONFIG-17
test('Table C, the wrong name: tls with caFile and a serverName the certificate does not carry is refused at the handshake', SETTLES_WITHIN, async () => {
  for (const [which, open] of Object.entries(OPENS)) {
    const front = await endpoint();
    const failure = await refusedBy(open, { address: front.address, namespace: NAMESPACES[0], tls: { caFile: 'ca.pem', serverName: OTHER_NAME } });
    assert.ok(failure, `the ${which} connection reached the Service`);
    assert.equal(front.secured(), 0, `the ${which} connection completed a handshake, so its failure was not the handshake's: ${failure.message}`);
  }
});

// Host reason: wiring.
// Rigger decision: none; the adapter hands on the Namespace the configuration names unchanged, which test/temporal-adapter.test.mjs's API-key test shows of the options it opens with.
test('two configurations naming two Namespaces on one dev server each read their own Namespace\'s description', SETTLES_WITHIN, async () => {
  const [one, two] = NAMESPACES.map((namespace) => ({ address: server.address, namespace, tls: false }));
  const [oneId, twoId] = NAMESPACES.map(cliNamespaceId);
  assert.notEqual(oneId, twoId, 'the premise: the dev server holds two Namespaces');
  for (const open of Object.values(OPENS)) {
    assert.deepEqual(await described(open, one), { name: NAMESPACES[0], id: oneId });
    assert.deepEqual(await described(open, two), { name: NAMESPACES[1], id: twoId });
  }
});

// Host reason: OS behaviour.
// Rigger decision: none; the helper is test infrastructure, and the port is the operating system's answer.
test('the shared helper\'s address is a free loopback port it chose, never 7233 or 8233', SETTLES_WITHIN, async () => {
  const match = /^127\.0\.0\.1:(\d+)$/.exec(server.address);
  assert.ok(match, `the helper's address ${server.address} is not a loopback host and port`);
  const port = Number(match[1]);
  assert.ok(!OWNER_PORTS.includes(port), `the helper took ${port}`);
  // A second helper at once takes a port of its own, which it could not if the port were fixed.
  const second = await startDevServer();
  try {
    assert.notEqual(second.address, server.address);
    assert.ok(!OWNER_PORTS.includes(second.port), `the second helper took ${second.port}`);
    assert.equal(await reads(clientConnection, { address: second.address, namespace: 'default', tls: false }), 'default');
  } finally {
    await second.stop();
  }
});

/**
 * A test file using the shared helper, written at run time so that no tier's `node --test` runs it
 * on its own. `RIGGER_PROBE_GROUP` names the file the group goes to, and `RIGGER_PROBE_STOP` says
 * whether the test registers the helper's stop or leaves the server to the end of the run.
 */
const PROBE = [
  "import { after, test } from 'node:test';",
  "import { writeFileSync } from 'node:fs';",
  `import { startDevServer } from ${JSON.stringify(new URL('./temporal-dev-server.mjs', import.meta.url).href)};`,
  "test('a test using the shared Temporal dev server helper', async () => {",
  '  const server = await startDevServer();',
  "  if (process.env.RIGGER_PROBE_STOP === '1') after(() => server.stop());",
  '  writeFileSync(process.env.RIGGER_PROBE_GROUP, String(server.group));',
  '});',
  '',
].join('\n');

/** Runs the probe as its own `node --test` with `variables` beside the account's, answering its TAP output and exit. */
function probe(variables) {
  const file = join(temporaryDirectory('rigger-temporal-probe-file-'), 'probe.test.mjs');
  writeFileSync(file, PROBE);
  const environment = { ...process.env, ...variables };
  delete environment.NODE_TEST_CONTEXT;
  const ran = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { env: environment, encoding: 'utf8', timeout: 60_000 });
  return { output: `${ran.stdout}${ran.stderr}`, status: ran.status };
}

// Host reason: OS behaviour.
// Rigger decision: none; the helper is test infrastructure, and whether its processes are gone is the operating system's answer.
test('a run of a test using the shared helper leaves no process the helper started, whether the test stops it or not', SETTLES_WITHIN, () => {
  for (const stop of ['1', '0']) {
    const record = join(temporaryDirectory('rigger-temporal-probe-'), 'group');
    const { output, status } = probe({ RIGGER_PROBE_GROUP: record, RIGGER_PROBE_STOP: stop });
    assert.equal(status, 0, output);
    assert.ok(existsSync(record), `the probe recorded no group: ${output}`);
    const group = Number(readFileSync(record, 'utf8'));
    assert.ok(Number.isInteger(group) && group > 1, `the probe recorded ${group}`);
    assert.equal(groupAlive(group), false, `a process the helper started in group ${group} is left after the run, stop ${stop}`);
  }
});

// Host reason: wiring.
// Rigger decision: none; the helper is test infrastructure, and the runner's report is node:test's.
test('with no temporal on PATH the helper throws naming temporal, and the run reports the test failed, not skipped', SETTLES_WITHIN, () => {
  const empty = temporaryDirectory('rigger-temporal-no-cli-');
  const { output, status } = probe({ PATH: empty, RIGGER_PROBE_GROUP: join(empty, 'group'), RIGGER_PROBE_STOP: '1' });
  assert.notEqual(status, 0, output);
  assert.match(output, /^not ok 1 - a test using the shared Temporal dev server helper/m, output);
  assert.match(output, /`temporal` CLI is not on PATH/, output);
  assert.match(output, /^# fail 1$/m, output);
  assert.match(output, /^# skipped 0$/m, output);
  assert.equal(existsSync(join(empty, 'group')), false, 'the helper started a server with no temporal on PATH');
});
