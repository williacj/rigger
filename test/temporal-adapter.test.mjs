// ABOUTME: Tests L0's Temporal adapter without a Service: what it reads at a start for the
// `temporal` key's API key and TLS files, and what it hands the SDK when it opens a connection.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';

import { Connection } from '@temporalio/client';
import { NativeConnection, Runtime } from '@temporalio/worker';

import { clientConnection, connectionOptions, readCredentials, workerConnection } from '../src/substrate/temporal.mjs';
import { temporalClient } from '../src/substrate/temporal.mjs';
import { mergeWorker, temporalWorker } from '../src/substrate/temporal.mjs';
import { Worker } from '@temporalio/worker';
import { temporaryDirectory } from './temporary-directory.mjs';

const LOCAL = { address: '127.0.0.1:7233', namespace: 'widgets', tls: false };

/** A directory standing for the consumer's top level, holding `files`, each name to its text. */
function topLevel(files = {}) {
  const root = temporaryDirectory('rigger-temporal-adapter-');
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(root, name, '..'), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

// proves R-CONFIG-20, R-CONFIG-23
test('an apiKeyEnv naming an unset or empty variable is refused, naming the key and the variable', () => {
  const root = topLevel();
  for (const [variables, how] of [[{}, 'unset'], [{ WIDGETS_TEMPORAL_KEY: '' }, 'empty']]) {
    const { refusals } = readCredentials({ ...LOCAL, tls: true, apiKeyEnv: 'WIDGETS_TEMPORAL_KEY' }, { root, variables });
    assert.equal(refusals.length, 1, `${how}: ${refusals.join('; ')}`);
    assert.ok(refusals[0].includes('`temporal.apiKeyEnv`') && refusals[0].includes('WIDGETS_TEMPORAL_KEY'), refusals[0]);
    assert.ok(refusals[0].includes(how), `the refusal says the variable is ${how}: ${refusals[0]}`);
  }
});

// proves R-CONFIG-24
test('a file tls names that is absent or cannot be read is refused, naming its key and the path, and none of what it holds', () => {
  const secret = '-----BEGIN PRIVATE KEY-----\nnot-a-real-key-0x5eed\n-----END PRIVATE KEY-----\n';
  for (const key of ['caFile', 'certFile', 'keyFile']) {
    const root = topLevel({ 'certs/ca.pem': 'ca body\n', 'certs/client.pem': 'cert body\n', 'certs/client.key': secret });
    const tls = { caFile: 'certs/ca.pem', certFile: 'certs/client.pem', keyFile: 'certs/client.key' };
    const absent = readCredentials({ ...LOCAL, tls: { ...tls, [key]: 'certs/absent.pem' } }, { root, variables: {} });
    assert.equal(absent.refusals.length, 1, absent.refusals.join('; '));
    assert.ok(absent.refusals[0].includes(`\`temporal.tls.${key}\``) && absent.refusals[0].includes(join(root, 'certs', 'absent.pem')), absent.refusals[0]);
    chmodSync(join(root, tls[key]), 0o000);
    const unreadable = readCredentials({ ...LOCAL, tls }, { root, variables: {} });
    assert.equal(unreadable.refusals.length, 1, unreadable.refusals.join('; '));
    assert.ok(unreadable.refusals[0].includes(`\`temporal.tls.${key}\``) && unreadable.refusals[0].includes(join(root, tls[key])), unreadable.refusals[0]);
    for (const refusal of [...absent.refusals, ...unreadable.refusals]) {
      for (const body of ['ca body', 'cert body', 'not-a-real-key']) assert.ok(!refusal.includes(body), `the refusal shows a file's contents: ${refusal}`);
    }
  }
});

// proves R-CONFIG-24
test('a relative path in tls is read from the top level handed in, and an absolute one as it is', () => {
  const root = topLevel({ 'certs/ca.pem': 'relative ca\n' });
  const elsewhere = topLevel({ 'ca.pem': 'absolute ca\n' });
  const relative = readCredentials({ ...LOCAL, tls: { caFile: 'certs/ca.pem' } }, { root, variables: {} });
  assert.deepEqual(relative.refusals, []);
  assert.equal(Buffer.from(relative.credentials.ca).toString(), 'relative ca\n');
  const absolute = readCredentials({ ...LOCAL, tls: { caFile: join(elsewhere, 'ca.pem') } }, { root, variables: {} });
  assert.deepEqual(absolute.refusals, []);
  assert.equal(Buffer.from(absolute.credentials.ca).toString(), 'absolute ca\n');
});

// proves R-CONFIG-20, R-CONFIG-24
test('every problem at a start is named at once, so a refusal for the key leaves an unnamed file readable', () => {
  const root = topLevel({ 'ca.pem': 'ca\n' });
  const { refusals } = readCredentials({ ...LOCAL, tls: { caFile: 'ca.pem', certFile: 'absent.pem', keyFile: 'ca.pem' }, apiKeyEnv: 'UNSET_KEY' }, { root, variables: {} });
  assert.equal(refusals.length, 2, refusals.join('; '));
  assert.ok(refusals.some((refusal) => refusal.includes('`temporal.apiKeyEnv`')));
  assert.ok(refusals.some((refusal) => refusal.includes('`temporal.tls.certFile`')));
  assert.ok(!refusals.some((refusal) => refusal.includes('`temporal.tls.caFile`') || refusal.includes('`temporal.tls.keyFile`')));
});

/** The PEM certificates in `ca`, in order, or `undefined` where it holds none. */
const pems = (ca) => (ca === undefined ? undefined : String(ca).match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) ?? []);

/**
 * What an SDK connection option says about TLS, read by the SDK's documented contract for `tls`
 * (`@temporalio/worker`'s `NativeConnectionOptions`): a falsy value is a connection without TLS,
 * and `true` or `{}` is TLS with no customization. A TLS object's settings are what it gives. Its
 * `ca` is the authorities it names; `undefined` leaves the SDK to its own default, which for the
 * worker's connection is the host's store, not the runtime's.
 */
function tlsMeaning({ tls }) {
  if (!tls) return { tls: false };
  const given = tls === true ? {} : tls;
  return { tls: true, ca: pems(given.serverRootCACertificate), clientCertPair: given.clientCertPair, serverName: given.serverNameOverride };
}

// proves R-CONFIG-17
test('each form of tls connects as R-CONFIG-17\'s table gives it, by client and worker connection alike, read by what the SDK\'s TLS option means', async () => {
  const ca = Buffer.from('-----BEGIN CERTIFICATE-----\nprivate\n-----END CERTIFICATE-----\n');
  const cert = Buffer.from('cert');
  const key = Buffer.from('key');
  // The authorities Node bundles, from its documented `tls.rootCertificates`, which R-CONFIG-17's
  // `true` row names as those Rigger's runtime trusts by default.
  const builtIn = [...rootCertificates];
  const meanings = async (temporal, credentials) => {
    const seen = [];
    for (const open of [clientConnection, workerConnection]) {
      await open(temporal, credentials, { connect: async (options) => {
        assert.equal(options.address, '127.0.0.1:7233');
        seen.push(tlsMeaning(options));
      } });
    }
    assert.deepEqual(seen[1], seen[0], 'the worker\'s connection means what the client\'s does');
    return seen[0];
  };
  const plain = { tls: true, ca: builtIn, clientCertPair: undefined, serverName: undefined };
  assert.deepEqual(await meanings(LOCAL, {}), { tls: false });
  assert.deepEqual(await meanings({ ...LOCAL, tls: true }, {}), plain);
  assert.deepEqual(await meanings({ ...LOCAL, tls: {} }, {}), plain);
  assert.deepEqual(await meanings({ ...LOCAL, tls: { caFile: 'ca.pem' } }, { ca }), { ...plain, ca: pems(ca) });
  assert.deepEqual(await meanings({ ...LOCAL, tls: { certFile: 'c.pem', keyFile: 'k.pem' } }, { cert, key }), { ...plain, clientCertPair: { crt: cert, key } });
  assert.deepEqual(await meanings({ ...LOCAL, tls: { serverName: 'temporal.example' } }, {}), { ...plain, serverName: 'temporal.example' });
  assert.deepEqual(await meanings({ ...LOCAL, tls: true }, { apiKey: 'key' }), plain);
});

// proves R-CONFIG-19
test('in the API-key setup, the connection Rigger opens, client and worker alike, carries the variable\'s value as its API key', async () => {
  const root = topLevel({ 'ca.pem': 'ca\n' });
  const temporal = { ...LOCAL, address: 'temporal.example:7233', tls: { caFile: 'ca.pem' }, apiKeyEnv: 'WIDGETS_TEMPORAL_KEY' };
  const { refusals, credentials } = readCredentials(temporal, { root, variables: { WIDGETS_TEMPORAL_KEY: 'key-from-the-variable' } });
  assert.deepEqual(refusals, []);
  for (const open of [clientConnection, workerConnection]) {
    const handed = [];
    const connection = await open(temporal, credentials, { connect: async (options) => { handed.push(options); return 'opened'; } });
    assert.equal(connection, 'opened');
    assert.equal(handed.length, 1);
    assert.equal(handed[0].apiKey, 'key-from-the-variable');
    assert.equal(handed[0].address, 'temporal.example:7233');
    assert.equal(Buffer.from(handed[0].tls.serverRootCACertificate).toString(), 'ca\n');
  }
});

// proves R-SCHED-132
test('a worker\'s connect the Service never answered rejects marked unreached, and one it refused does not', async () => {
  // Each message is the one `NativeConnection.connect` of `@temporalio/worker` rejected with, as a
  // `TransportError`, on 2027-01-01: against a port that refuses, a host name with no address, a
  // socket that closes, one that never answers, and a server answering `GetSystemInfo` with that status.
  const called = (code, rest = '') => `Failed to call GetSystemInfo: code: '${code}', message: "refused by test"${rest}`;
  const unanswered = {
    'a refused port': 'tonic::transport::Error(Transport, ConnectError(ConnectError("tcp connect error", 127.0.0.1:1, Os { code: 61, kind: ConnectionRefused, message: "Connection refused" })))',
    'a name with no address': 'tonic::transport::Error(Transport, ConnectError(ConnectError("dns error", Custom { kind: Uncategorized, error: "failed to lookup address information" })))',
    'a socket that closes': 'Failed to call GetSystemInfo: code: \'Unknown error\', message: "transport error", source: tonic::transport::Error(Transport, hyper::Error(Io, Kind(ConnectionReset)))',
    'a socket that never answers': 'Failed to call GetSystemInfo: code: \'The operation was cancelled\', message: "Timeout expired", source: tonic::transport::Error(Transport, TimeoutExpired(()))',
    UNAVAILABLE: called('The service is currently unavailable'),
    DEADLINE_EXCEEDED: called('Deadline expired before operation could complete'),
  };
  const answered = {
    UNAUTHENTICATED: called('The request does not have valid authentication credentials'),
    PERMISSION_DENIED: called('The caller does not have permission to execute the specified operation'),
    INTERNAL: called('Internal error'),
  };
  const rejected = (name, message) => workerConnection(LOCAL, {}, { connect: async () => { throw Object.assign(new Error(message), { name }); } })
    .then(() => assert.fail('the connect resolved'), (failure) => failure.unreached === true);
  for (const [name, message] of Object.entries(unanswered)) assert.equal(await rejected('TransportError', message), true, name);
  for (const [name, message] of Object.entries(answered)) assert.equal(await rejected('TransportError', message), false, name);
  assert.equal(await rejected('TypeError', 'invalid serverRootCACertificate PEM'), false, 'a configuration the SDK refuses before it connects');
});

// proves R-SCHED-132
test('a worker\'s making the Service never answered rejects marked unreached, the rigger worker\'s and the merge worker\'s alike, and one it refused does not', async (t) => {
  // Each message is the one `Worker.create` of `@temporalio/worker` rejected with, as a
  // `TransportError`, on 2027-01-01, its describe of the Namespace lost or answered with that status.
  const described = (status) => `Namespace default was not found or otherwise could not be described: Status { ${status} }`;
  const unanswered = [
    described('code: Unknown, message: "transport error", source: Some(tonic::transport::Error(Transport, hyper::Error(Io, Kind(ConnectionReset))))'),
    described('code: Unavailable, message: "by test", source: None'),
    described('code: DeadlineExceeded, message: "by test", source: None'),
  ];
  const answered = ['NotFound', 'PermissionDenied', 'Unauthenticated', 'Internal'].map((code) => described(`code: ${code}, message: "by test", source: None`));
  let message;
  const refuse = async () => { throw Object.assign(new Error(message), { name: 'TransportError' }); };
  t.mock.method(Worker, 'create', refuse);
  const given = { namespace: 'default', taskQueue: 'rigger', bundle: { code: 'workflows' }, activities: {} };
  for (const [made, worker] of [['rigger', () => temporalWorker({}, given)], ['rigger-merge', () => mergeWorker({}, { ...given, create: refuse })]]) {
    const marked = () => worker().then(() => assert.fail('the worker was made'), (failure) => failure.unreached === true);
    for (message of unanswered) assert.equal(await marked(), true, `${made}: ${message}`);
    for (message of answered) assert.equal(await marked(), false, `${made}: ${message}`);
  }
});

// It declares no `// proves`: `R-SAFE-11` bounds whom Rigger calls and not what it sends, and no
// other row states what the SDK tells the Service of the host. `ARCHITECTURE.md` does, in boundary
// rule 2 and "The workers".
test('the worker\'s connection opens under a runtime that sends the Service no worker heartbeat, which would name the host, and handles no signal, again once the SDK has remade it', async (t) => {
  // The options as the SDK compiles them for its core: a heartbeat interval of null is none.
  const options = () => {
    const { shutdownSignals, runtimeOptions } = Runtime.instance().options;
    return { shutdownSignals, heartbeat: runtimeOptions.workerHeartbeatIntervalMillis };
  };
  t.after(() => Runtime.instance().shutdown());
  const seen = [];
  t.mock.method(NativeConnection, 'connect', async () => { seen.push(options()); });
  await workerConnection(LOCAL, {});
  await workerConnection(LOCAL, {});
  // The SDK shuts its runtime down with its last connection, and makes another at the next.
  await Runtime.instance().shutdown();
  await workerConnection(LOCAL, {});
  assert.deepEqual(seen, Array(3).fill({ shutdownSignals: [], heartbeat: null }));
});

// proves R-SAFE-14
test('the client Rigger constructs makes its workflow calls under the identity rigger-<version>-<code hash> of the bundle it is handed, not the SDK\'s default naming the host', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  // A connection that opens nothing until a call is made, so no Service is reached.
  const client = temporalClient(Connection.lazy({ address: LOCAL.address }), { namespace: LOCAL.namespace, bundle: { code: 'abc' } });
  // SHA-256 of "abc" (FIPS 180-4's one-block example). The workflow client's options are what its
  // start, cancel and terminate requests carry as their identity (`@temporalio/client` 1.27.0,
  // `lib/workflow-client.js`).
  assert.equal(client.workflow.options.identity, `rigger-${version}-ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`);
});
