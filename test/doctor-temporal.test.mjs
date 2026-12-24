// ABOUTME: Tests `rigger doctor`'s checks of the Temporal Service, the Namespace and `RiggerStep`
// for the states of card #1617's "Service check states" that need no Service: no key, a refused
// key, a refused start, and the Service's refusals only the error double at the connection gives.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { consumerWith, doctorOn } from './doctor-temporal-fixtures.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { temporalChecks } from '../src/cli/doctor.mjs';
import { PIN } from '../src/config/pin.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { manualClock } from './clock-report-world.mjs';
import { headOf, pinning } from './config-pin-rows.mjs';
import { controlGitHost } from './process-fixtures.mjs';

/** A `temporal` key the validator accepts, with TLS on so an API key may be named. */
const SECURED = { address: 'temporal.example.test:7233', namespace: 'rigger-doctor', tls: true };

/** The API key's variable, and a value the tests set it to, which no report may carry. */
const KEY_VARIABLE = 'RIGGER_DOCTOR_TEMPORAL_KEY';
const KEY = 'rigger-doctor-known-key-0f3a';

/**
 * The same key with a trailing space, which a variable may hold: a report that trims a refusal's
 * text before it looks for the key prints the key's trimmed form.
 */
const SPACED_KEY = `${KEY} `;

/** A connection opener that records each call and connects nowhere: a refused start opens none. */
function opensNothing() {
  const calls = [];
  const connect = async (options) => {
    calls.push(options);
    throw new Error('the test opens no connection');
  };
  connect.calls = calls;
  return connect;
}

// proves R-CONFIG-21
test('S9a: a start R-CONFIG-20 refuses, the key variable unset, fails the Service check with that refusal, prints no later line, and opens no connection', async () => {
  const connect = opensNothing();
  const ran = await doctorOn(consumerWith({ ...SECURED, apiKeyEnv: KEY_VARIABLE }), { variables: { [KEY_VARIABLE]: undefined }, connectTemporal: connect });
  assert.match(ran.service ?? '', /^\s*failed\s+Temporal Service: .*`temporal\.apiKeyEnv` names the variable RIGGER_DOCTOR_TEMPORAL_KEY, which is unset/, ran.text);
  assert.equal(ran.namespace, undefined, ran.text);
  assert.equal(ran.step, undefined, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
  assert.deepEqual(connect.calls, []);
});

// proves R-CONFIG-21
test('S9b: a start R-CONFIG-23 refuses, the key variable empty, fails the Service check with that refusal, prints no later line, and opens no connection', async () => {
  const connect = opensNothing();
  const ran = await doctorOn(consumerWith({ ...SECURED, apiKeyEnv: KEY_VARIABLE }), { variables: { [KEY_VARIABLE]: '' }, connectTemporal: connect });
  assert.match(ran.service ?? '', /^\s*failed\s+Temporal Service: .*`temporal\.apiKeyEnv` names the variable RIGGER_DOCTOR_TEMPORAL_KEY, which is empty/, ran.text);
  assert.equal(ran.namespace, undefined, ran.text);
  assert.equal(ran.step, undefined, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
  assert.deepEqual(connect.calls, []);
});

// proves R-CONFIG-21
test('S9c: a start R-CONFIG-24 refuses, a file temporal.tls names unreadable, fails the Service check with that refusal and no API key, prints no later line, and opens no connection', async () => {
  const connect = opensNothing();
  const consumer = consumerWith({ ...SECURED, tls: { caFile: 'absent-ca.pem' }, apiKeyEnv: KEY_VARIABLE });
  const ran = await doctorOn(consumer, { variables: { [KEY_VARIABLE]: KEY }, connectTemporal: connect });
  assert.match(ran.service ?? '', /^\s*failed\s+Temporal Service: .*`temporal\.tls\.caFile` names \S*absent-ca\.pem, which cannot be read \(ENOENT\)/, ran.text);
  assert.equal(ran.namespace, undefined, ran.text);
  assert.equal(ran.step, undefined, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
  assert.deepEqual(connect.calls, []);
  assert.ok(!ran.text.includes(KEY), `the report carries the API key:\n${ran.text}`);
});

/** A `temporal` key the validator accepts, for each of the five rows S2 names, and the refusal each earns. */
const REFUSED_KEYS = [
  ['R-CONFIG-16', { address: 'temporal.example.test:7233', tls: false }, /`temporal\.namespace` is required/],
  ['R-CONFIG-18', { ...SECURED, tls: { certFile: 'client.pem' } }, /`temporal\.tls\.certFile` and `temporal\.tls\.keyFile`/],
  ['R-CONFIG-19', { ...SECURED, tls: false, apiKeyEnv: KEY_VARIABLE }, /`temporal\.apiKeyEnv` sends an API key, which needs TLS/],
  ['R-CONFIG-22', { ...SECURED, address: '127.0.0.1:7233' }, /`temporal\.address` names its host by an IP address/],
  ['R-SCHED-10', { ...SECURED, region: 'here' }, /`temporal\.region` is not a declaration Rigger offers/],
];

// proves R-CONFIG-21
test('S2: a temporal key the validator refuses, under each row S2 names, prints no Service line, has the config check report the refusal, exits non-zero, and opens no connection', async () => {
  for (const [row, temporal, refusal] of REFUSED_KEYS) {
    const connect = opensNothing();
    const ran = await doctorOn(consumerWith(temporal), { variables: { [KEY_VARIABLE]: KEY }, connectTemporal: connect });
    assert.equal(ran.service, undefined, `${row}:\n${ran.text}`);
    assert.equal(ran.namespace, undefined, `${row}:\n${ran.text}`);
    assert.equal(ran.step, undefined, `${row}:\n${ran.text}`);
    const config = ran.text.split('\n').find((line) => line.includes('  config validity: ')) ?? '';
    assert.match(config, /^\s*failed\s+config validity: /, `${row}:\n${ran.text}`);
    assert.match(config, refusal, `${row}:\n${ran.text}`);
    assert.notEqual(ran.code, 0, `${row}:\n${ran.text}`);
    assert.deepEqual(connect.calls, [], row);
  }
});

// proves R-CONFIG-21
test('S1: no temporal key prints no Service line, opens no connection, and leaves the exit status as the other checks set it', async () => {
  for (const otherFails of [false, true]) {
    const connect = opensNothing();
    const ran = await doctorOn(consumerWith(undefined), { otherFails, connectTemporal: connect });
    assert.ok(!/Temporal/.test(ran.text), ran.text);
    assert.equal(ran.code, otherFails ? 1 : 0, ran.text);
    assert.deepEqual(connect.calls, []);
  }
});

/**
 * The error double at the connection (`ARCHITECTURE.md`, "Doubles"): a worker's connection whose
 * calls answer as the Service does, except where `refuse` names a call, which then fails with
 * that gRPC status. Its answers and failures are shaped as the SDK 1.27.0 worker connection gave
 * them from a `temporal server start-dev` of Server 1.32.2, measured on 2026-12-22: a described
 * Namespace answers `namespaceInfo` with its `name` and `id`; a list of search attributes answers
 * `customAttributes`, a map from each name to its type's number, `RiggerStep` as 2 once added as a
 * keyword; and a refusal is an error whose `code` is the gRPC status's number and whose message is
 * the Service's own words. The statuses a permission refusal, an unimplemented call, a call never
 * answered and a refused key carry are gRPC's documented codes, which the dev server cannot produce.
 * Each refusal repeats the API key the connection was opened with, where there is one, as a Service
 * or gateway that echoes a rejected credential would; the SDK carries the Service's message into
 * the error it throws (`@temporalio/core-bridge`'s `client.rs`, and the worker connection's
 * `connection.js`). `opened` records the options each connection was opened with.
 */
function errorDouble(refuse = {}) {
  const opened = [];
  const refusal = (call) => Object.assign(new Error(`the Service refuses ${call} in this test${opened.at(-1)?.apiKey ? ` for the key ${opened.at(-1).apiKey}` : ''}`), { code: refuse[call] });
  const connect = async (options) => {
    opened.push(options);
    if (refuse.connect !== undefined) throw refusal('connect');
    return {
      workflowService: {
        describeNamespace: async ({ namespace }) => {
          if (refuse.describeNamespace !== undefined) throw refusal('describeNamespace');
          return { namespaceInfo: { name: namespace, id: '2f6f0b1e-5c1b-4f62-9d6a-3e8f1c4b7a90' } };
        },
      },
      operatorService: {
        listSearchAttributes: async () => {
          if (refuse.listSearchAttributes !== undefined) throw refusal('listSearchAttributes');
          return { customAttributes: { RiggerStep: 2 }, systemAttributes: { WorkflowId: 2 } };
        },
      },
      close: async () => {},
    };
  };
  connect.opened = opened;
  return connect;
}

/** gRPC's status codes, as its documentation numbers them. */
const GRPC = { DEADLINE_EXCEEDED: 4, PERMISSION_DENIED: 7, UNIMPLEMENTED: 12, INTERNAL: 13, UNAVAILABLE: 14, UNAUTHENTICATED: 16 };

// proves R-CONFIG-21
test('S6b: the Namespace\'s description refused with PERMISSION_DENIED fails the Namespace check with the Service\'s reason, prints no RiggerStep line, and exits non-zero', async () => {
  const connect = errorDouble({ describeNamespace: GRPC.PERMISSION_DENIED });
  const ran = await doctorOn(consumerWith(SECURED), { connectTemporal: connect });
  assert.match(ran.service ?? '', /^\s*ok\s+Temporal Service: /, ran.text);
  assert.match(ran.namespace ?? '', /^\s*failed\s+Temporal Namespace: .*rigger-doctor.*the Service refuses describeNamespace in this test/, ran.text);
  assert.equal(ran.step, undefined, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
});

// proves R-CONFIG-21
test('S8: listing search attributes refused with PERMISSION_DENIED or UNIMPLEMENTED, every other check passing, prints RiggerStep unknown and exits zero', async () => {
  for (const status of ['PERMISSION_DENIED', 'UNIMPLEMENTED']) {
    const ran = await doctorOn(consumerWith(SECURED), { connectTemporal: errorDouble({ listSearchAttributes: GRPC[status] }) });
    assert.match(ran.service ?? '', /^\s*ok\s+Temporal Service: /, `${status}:\n${ran.text}`);
    assert.match(ran.namespace ?? '', /^\s*ok\s+Temporal Namespace: /, `${status}:\n${ran.text}`);
    assert.match(ran.step ?? '', new RegExp(`^\\s*unknown\\s+Temporal RiggerStep: .*${status}`), `${status}:\n${ran.text}`);
    assert.equal(ran.code, 0, `${status}:\n${ran.text}`);
  }
});

// proves R-CONFIG-21
test('S8b: listing search attributes never answered, with UNAVAILABLE or DEADLINE_EXCEEDED, fails the RiggerStep check naming the status and exits non-zero', async () => {
  for (const status of ['UNAVAILABLE', 'DEADLINE_EXCEEDED']) {
    const ran = await doctorOn(consumerWith(SECURED), { connectTemporal: errorDouble({ listSearchAttributes: GRPC[status] }) });
    assert.match(ran.namespace ?? '', /^\s*ok\s+Temporal Namespace: /, `${status}:\n${ran.text}`);
    assert.match(ran.step ?? '', new RegExp(`^\\s*failed\\s+Temporal RiggerStep: .*${status}`), `${status}:\n${ran.text}`);
    assert.notEqual(ran.code, 0, `${status}:\n${ran.text}`);
  }
});

// proves R-CONFIG-21
test('S10: a Service with TLS on refusing the API key with UNAUTHENTICATED fails the Service check with its refusal, prints no later line, and carries no API key', async () => {
  const connect = errorDouble({ connect: GRPC.UNAUTHENTICATED });
  const ran = await doctorOn(consumerWith({ ...SECURED, apiKeyEnv: KEY_VARIABLE }), { variables: { [KEY_VARIABLE]: SPACED_KEY }, connectTemporal: connect });
  assert.equal(connect.opened.length, 1, 'doctor opened no connection');
  assert.equal(connect.opened[0].apiKey, SPACED_KEY, 'the connection was not opened with the API key, so the Service had none to refuse');
  assert.match(ran.service ?? '', /^\s*failed\s+Temporal Service: .*temporal\.example\.test:7233.*the Service refuses connect in this test for the key \S/, ran.text);
  assert.equal(ran.namespace, undefined, ran.text);
  assert.equal(ran.step, undefined, ran.text);
  assert.notEqual(ran.code, 0, ran.text);
  assert.ok(!ran.text.includes(KEY), `the report carries the API key:\n${ran.text}`);
});

/** Each print site after the connection opens whose refusal `doctor` prints, by the call refused, its gRPC status and the line it prints on. */
const ECHO_SITES = [
  ['describeNamespace', 'PERMISSION_DENIED', 'namespace'],
  ['listSearchAttributes', 'PERMISSION_DENIED', 'step'],
  ['listSearchAttributes', 'INTERNAL', 'step'],
];

// proves R-CONFIG-21
test('a Service refusal after the connection opens that repeats the API key is printed without the key, at each line that prints one', async () => {
  for (const [call, status, at] of ECHO_SITES) {
    const connect = errorDouble({ [call]: GRPC[status] });
    const ran = await doctorOn(consumerWith({ ...SECURED, apiKeyEnv: KEY_VARIABLE }), { variables: { [KEY_VARIABLE]: SPACED_KEY }, connectTemporal: connect });
    assert.equal(connect.opened[0]?.apiKey, SPACED_KEY, `${call} ${status}: the connection was not opened with the API key, so no refusal repeated it`);
    assert.match(ran[at] ?? '', new RegExp(`the Service refuses ${call} in this test for the key \\S`), `${call} ${status}: the Service's refusal is not in the line:\n${ran.text}`);
    assert.ok(!ran.text.includes(KEY), `${call} ${status}: the report carries the API key:\n${ran.text}`);
  }
});

// proves R-CONFIG-1
test('the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked', async (t) => {
  const target = consumerWith(SECURED);
  writeFileSync(join(target, PIN), pinning(headOf(target)));
  writeFileSync(join(target, 'rigger.config.mjs'), 'export default {};\n');
  const originals = controlGitHost(realHost, manualClock(0));
  t.after(() => { for (const [name, descriptor] of originals) Object.defineProperty(realHost, name, descriptor); });

  const lines = await temporalChecks({ target, emitter: { emit() {} } });

  assert.equal(lines?.length, 1, JSON.stringify(lines));
  assert.equal(lines[0].ok, null);
  assert.match(lines[0].detail, /the Service was not checked/);
});
