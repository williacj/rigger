// ABOUTME: Proves `rigger doctor`'s checks of the Temporal Service, the Namespace and `RiggerStep`
// against the run's dev server and the operating system: card #1617's host rows S3 to S7.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { connect as tcpConnect } from 'node:net';
import { join } from 'node:path';
import { createSecureContext, createServer as tlsServer } from 'node:tls';

import { clientConnection } from '../src/substrate/temporal.mjs';
import { consumerWith, doctorOn } from './doctor-temporal-fixtures.mjs';
import { fileNamespace, freePort, runDevServer } from './temporal-dev-server.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

/** The API key's variable, and a value the tests set it to, which no report may carry. */
const KEY_VARIABLE = 'RIGGER_DOCTOR_TEMPORAL_HOST_KEY';
const KEY = 'rigger-doctor-host-known-key-7c21';

let server;
/** This file's Namespaces: one registering `RiggerStep`, and one that does not. */
let registered;
let unregistered;
let certificates;
const endpoints = [];

before(async () => {
  server = runDevServer();
  registered = await fileNamespace(server, import.meta.url, 'registered');
  unregistered = await fileNamespace(server, import.meta.url, 'unregistered');
  const connection = await clientConnection({ address: server.address, tls: false }, {});
  try {
    // 2 is INDEXED_VALUE_TYPE_KEYWORD, the type `RiggerStep` holds (`ARCHITECTURE.md`, "The Service").
    await connection.operatorService.addSearchAttributes({ namespace: registered, searchAttributes: { RiggerStep: 2 } });
  } finally {
    await connection.close();
  }
  certificates = testCertificates();
});

after(async () => {
  for (const endpoint of endpoints) await endpoint.close();
});

/**
 * The test's certificates, in a directory of its own: two authorities, `authority.pem` and
 * `other.pem`, and the endpoint's certificate, naming localhost, which `authority.pem` issued and
 * `other.pem` did not. The endpoint's is no authority's own, as TLS clients require of a server's
 * certificate.
 */
function testCertificates() {
  const directory = temporaryDirectory('rigger-doctor-temporal-pki-');
  writeFileSync(join(directory, 'pki.cnf'), [
    '[req]', 'distinguished_name = name', '[name]',
    '[ca]', 'basicConstraints = critical, CA:TRUE', 'keyUsage = critical, keyCertSign, cRLSign', 'subjectKeyIdentifier = hash',
    '[endpoint]', 'basicConstraints = critical, CA:FALSE', 'keyUsage = critical, digitalSignature, keyEncipherment', 'extendedKeyUsage = serverAuth', 'subjectAltName = DNS:localhost',
    '',
  ].join('\n'));
  const openssl = (...args) => {
    const ran = spawnSync('openssl', args, { cwd: directory, encoding: 'utf8' });
    if (ran.status !== 0) throw new Error(`openssl ${args.join(' ')} failed: ${ran.stderr}`);
  };
  for (const name of ['authority', 'other']) {
    openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${name}.key`, '-out', `${name}.pem`, '-days', '2', '-subj', `/CN=rigger-doctor-${name}`, '-config', 'pki.cnf', '-extensions', 'ca');
  }
  openssl('req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'endpoint.key', '-out', 'endpoint.csr', '-subj', '/CN=rigger-doctor-endpoint', '-config', 'pki.cnf');
  openssl('x509', '-req', '-in', 'endpoint.csr', '-CA', 'authority.pem', '-CAkey', 'authority.key', '-set_serial', '2', '-days', '2', '-out', 'endpoint.pem', '-extfile', 'pki.cnf', '-extensions', 'endpoint');
  return { directory, file: (name) => join(directory, name) };
}

/**
 * A TLS endpoint on a free loopback port in front of the run's dev server, presenting the
 * endpoint's certificate. It counts the handshakes it completed, and the TLS hellos it received,
 * each naming a server, as a client opening TLS to a host name sends.
 */
async function endpoint() {
  const [devHost, devPort] = server.address.split(':');
  let secured = 0;
  let hellos = 0;
  const sockets = new Set();
  const credentials = { key: readFileSync(certificates.file('endpoint.key')), cert: readFileSync(certificates.file('endpoint.pem')) };
  const context = createSecureContext(credentials);
  const listener = tlsServer({
    ...credentials,
    ALPNProtocols: ['h2'],
    SNICallback: (name, answer) => { hellos += 1; answer(null, context); },
  }, (socket) => {
    secured += 1;
    const upstream = tcpConnect(Number(devPort), devHost);
    for (const each of [socket, upstream]) {
      sockets.add(each);
      each.on('error', () => { socket.destroy(); upstream.destroy(); });
      each.on('close', () => sockets.delete(each));
    }
    socket.pipe(upstream).pipe(socket);
  });
  listener.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const opened = {
    address: `localhost:${listener.address().port}`,
    secured: () => secured,
    hellos: () => hellos,
    close: () => new Promise((resolve) => {
      for (const socket of sockets) socket.destroy();
      listener.close(resolve);
    }),
  };
  endpoints.push(opened);
  return opened;
}

/** A consumer naming `temporal`, with the test's certificates beside its config. */
const consumer = (temporal) => consumerWith(temporal, Object.fromEntries(['authority.pem', 'other.pem'].map((name) => [name, readFileSync(certificates.file(name), 'utf8')])));

/** Asserts that `ran` failed the Service check naming `address` with a reason, printed no later line, and exited non-zero. */
function unreachable(ran, address, reason) {
  const escaped = address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(ran.service ?? '', new RegExp(`^\\s*failed\\s+Temporal Service: ${escaped} could not be reached: \\S`), ran.text);
  if (reason) assert.match(ran.service, reason, ran.text);
  assert.equal(ran.namespace, undefined, ran.text);
  assert.equal(ran.step, undefined, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
}

// Host reason: wiring.
// Rigger decision: test/doctor-temporal.test.mjs — S1: no temporal key prints no Service line, opens no connection, and leaves the exit status as the other checks set it
// proves R-CONFIG-21
test('S3: the dev server reached, the Namespace present and RiggerStep registered report each present, and leave the exit status as the other checks set it', SETTLES_WITHIN, async () => {
  const temporal = { address: server.address, namespace: registered, tls: false };
  for (const otherFails of [false, true]) {
    const ran = await doctorOn(consumer(temporal), { otherFails });
    assert.match(ran.service ?? '', /^\s*ok\s+Temporal Service: /, ran.text);
    assert.match(ran.namespace ?? '', new RegExp(`^\\s*ok\\s+Temporal Namespace: .*${registered}`), ran.text);
    assert.match(ran.step ?? '', /^\s*ok\s+Temporal RiggerStep: .*registers/, ran.text);
    assert.equal(ran.code, otherFails ? 1 : 0, ran.text);
  }
});

// Host reason: OS behaviour.
// Rigger decision: test/doctor-temporal.test.mjs — S10: a Service with TLS on refusing the API key with UNAUTHENTICATED fails the Service check with its refusal, prints no later line, and carries no API key
// proves R-CONFIG-21
test('S4: nothing listening at the configured address reports the Service unreachable, naming the address, with the connection\'s reason', SETTLES_WITHIN, async () => {
  const address = `127.0.0.1:${await freePort()}`;
  unreachable(await doctorOn(consumer({ address, namespace: registered, tls: false })), address, /refused/i);
});

// Host reason: OS behaviour.
// Rigger decision: test/doctor-temporal.test.mjs — S10: a Service with TLS on refusing the API key with UNAUTHENTICATED fails the Service check with its refusal, prints no later line, and carries no API key
// proves R-CONFIG-21
test('S4b: a host name in temporal.address that does not resolve reports the Service unreachable, naming the address, with the connection\'s reason', SETTLES_WITHIN, async () => {
  // `.invalid` is reserved never to resolve (RFC 6761, section 6.4).
  const address = 'rigger-doctor-no-such-host.invalid:7233';
  unreachable(await doctorOn(consumer({ address, namespace: registered, tls: false })), address, /dns|lookup/i);
});

// Host reason: wiring.
// Rigger decision: test/doctor-temporal.test.mjs — S10: a Service with TLS on refusing the API key with UNAUTHENTICATED fails the Service check with its refusal, prints no later line, and carries no API key
// proves R-CONFIG-21
test('S4c: tls false against a TLS listener reports the Service unreachable, naming the address, with the connection\'s reason', SETTLES_WITHIN, async () => {
  const front = await endpoint();
  // The plain-text request reaches a TLS listener, which drops the stream: the connection reports
  // the transport's failure, measured as a broken pipe from the SDK 1.27.0 worker connection.
  unreachable(await doctorOn(consumer({ address: front.address, namespace: registered, tls: false })), front.address, /transport error|broken pipe|connection reset/i);
  assert.equal(front.hellos(), 0, 'the connection opened TLS where tls is false');
  // The premise: the same listener, reached over TLS trusting the authority that issued its certificate, reaches the Service.
  const control = await doctorOn(consumer({ address: front.address, namespace: registered, tls: { caFile: 'authority.pem' } }));
  assert.match(control.service ?? '', /^\s*ok\s+Temporal Service: /, control.text);
  assert.ok(front.secured() > 0, 'no connection went through the listener over TLS');
});

// Host reason: wiring.
// Rigger decision: test/doctor-temporal.test.mjs — S10: a Service with TLS on refusing the API key with UNAUTHENTICATED fails the Service check with its refusal, prints no later line, and carries no API key
// proves R-CONFIG-21
test('S4d: tls true against the shared helper\'s plain-text dev server reports the Service unreachable, naming the address, with the connection\'s reason', SETTLES_WITHIN, async () => {
  // A host name, because TLS to an IP address needs serverName (R-CONFIG-22).
  const address = `localhost:${server.address.split(':')[1]}`;
  // The TLS hello meets a plain-text HTTP/2 answer: the connection reports the TLS record it could
  // not read, measured as `InvalidMessage(InvalidContentType)` from the SDK 1.27.0 worker connection.
  unreachable(await doctorOn(consumer({ address, namespace: registered, tls: true })), address, /InvalidMessage|InvalidContentType|wrong version|handshake/i);
  const control = await doctorOn(consumer({ address, namespace: registered, tls: false }));
  assert.match(control.service ?? '', /^\s*ok\s+Temporal Service: /, `the premise: the same address reaches the dev server without TLS\n${control.text}`);
});

// Host reason: wiring.
// Rigger decision: test/doctor-temporal.test.mjs — S10: a Service with TLS on refusing the API key with UNAUTHENTICATED fails the Service check with its refusal, prints no later line, and carries no API key
// proves R-CONFIG-21
test('S5: a TLS endpoint on loopback whose certificate the configured caFile did not issue reports the Service unreachable with the handshake\'s refusal, and carries no API key', SETTLES_WITHIN, async () => {
  const front = await endpoint();
  const temporal = { address: front.address, namespace: registered, tls: { caFile: 'other.pem' }, apiKeyEnv: KEY_VARIABLE };
  const ran = await doctorOn(consumer(temporal), { variables: { [KEY_VARIABLE]: KEY } });
  unreachable(ran, front.address, /certificate|issuer/i);
  assert.equal(front.secured(), 0, `a handshake completed, so the failure was not the handshake's:\n${ran.text}`);
  assert.ok(!ran.text.includes(KEY), `the report carries the API key:\n${ran.text}`);
  // The premise: the same endpoint, with caFile naming the authority that issued its certificate, completes the handshake.
  const control = await doctorOn(consumer({ ...temporal, tls: { caFile: 'authority.pem' } }), { variables: { [KEY_VARIABLE]: KEY } });
  assert.match(control.service ?? '', /^\s*ok\s+Temporal Service: /, control.text);
  assert.ok(front.secured() > 0, 'the control completed no handshake with the endpoint');
});

// Host reason: wiring.
// Rigger decision: test/doctor-temporal.test.mjs — S6b: the Namespace's description refused with PERMISSION_DENIED fails the Namespace check with the Service's reason, prints no RiggerStep line, and exits non-zero
// proves R-CONFIG-21
test('S6: the Namespace absent on the dev server reports it missing, naming it, prints no RiggerStep line, and exits non-zero', SETTLES_WITHIN, async () => {
  const absent = `${registered}-absent`;
  const ran = await doctorOn(consumer({ address: server.address, namespace: absent, tls: false }));
  assert.match(ran.service ?? '', /^\s*ok\s+Temporal Service: /, ran.text);
  assert.match(ran.namespace ?? '', new RegExp(`^\\s*failed\\s+Temporal Namespace: the Service holds no Namespace ${absent}$`), ran.text);
  assert.equal(ran.step, undefined, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
});

// Host reason: wiring.
// Rigger decision: test/doctor-temporal.test.mjs — S8b: listing search attributes never answered, with UNAVAILABLE or DEADLINE_EXCEEDED, fails the RiggerStep check naming the status and exits non-zero
// proves R-CONFIG-21
test('S7: the Namespace present on the dev server without RiggerStep reports RiggerStep missing and exits non-zero', SETTLES_WITHIN, async () => {
  const ran = await doctorOn(consumer({ address: server.address, namespace: unregistered, tls: false }));
  assert.match(ran.namespace ?? '', /^\s*ok\s+Temporal Namespace: /, ran.text);
  assert.match(ran.step ?? '', /^\s*failed\s+Temporal RiggerStep: .*does not register/, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
});
