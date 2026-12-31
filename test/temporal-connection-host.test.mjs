// ABOUTME: Proves L0's Temporal adapter against a real Temporal dev server: card #1598's Table C,
// and two configurations naming two Namespaces on one server.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { connect as tcpConnect } from 'node:net';
import { join } from 'node:path';
import { createSecureContext, createServer as tlsServer } from 'node:tls';

import { clientConnection, namespaceDescription, readCredentials, workerConnection } from '../src/substrate/temporal.mjs';
import { cliNamespaceId, fileNamespace, runDevServer } from './temporal-dev-server.mjs';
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
  const expected = { name: NAMESPACES[0], id: cliNamespaceId(NAMESPACES[0], server.address) };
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
  const [oneId, twoId] = NAMESPACES.map((namespace) => cliNamespaceId(namespace, server.address));
  assert.notEqual(oneId, twoId, 'the premise: the dev server holds two Namespaces');
  for (const open of Object.values(OPENS)) {
    assert.deepEqual(await described(open, one), { name: NAMESPACES[0], id: oneId });
    assert.deepEqual(await described(open, two), { name: NAMESPACES[1], id: twoId });
  }
});
