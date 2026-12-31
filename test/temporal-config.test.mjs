// ABOUTME: Tests what the config validator answers for the `temporal` key, cell by cell of card
// #1598's Table V, and that ARCHITECTURE.md's published shape spells the key as the validator offers it.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TEMPORAL_KEYS, TLS_KEYS, validate } from '../src/config/validate.mjs';
import { heartbeatOf } from '../src/config/validate.mjs';
import rigger from '../rigger.config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** This repository's own config, which the validator accepts unchanged, holding `temporal`. */
const holding = (temporal) => ({ ...rigger, temporal });

/** A `temporal` key that gives every required key, local and without TLS. */
const LOCAL = { address: '127.0.0.1:7233', namespace: 'widgets', tls: false };

/** The same, at a host name, where TLS needs no `serverName` (`R-CONFIG-22`). */
const NAMED = { ...LOCAL, address: 'temporal.widgets.test:7233' };

/** The refusals a config earns that name `key`, written as a refusal names a key. */
const naming = (refusals, key) => refusals.filter((refusal) => refusal.includes(`\`${key}\``));

test('the premise: this repository\'s config, which declares no temporal key, is accepted', () => {
  assert.equal(Object.hasOwn(rigger, 'temporal'), false, 'the live config declares temporal, so the "no key" cell went unchecked');
  assert.deepEqual(validate(rigger), []);
});

// proves R-CONFIG-16
test('a temporal key lacking address, namespace or tls is refused, naming each key missing', () => {
  for (const missing of ['address', 'namespace', 'tls']) {
    const temporal = { ...LOCAL };
    delete temporal[missing];
    const refusals = validate(holding(temporal));
    assert.equal(refusals.length, 1, `lacking ${missing}: ${refusals.join('; ')}`);
    assert.equal(naming(refusals, `temporal.${missing}`).length, 1, `lacking ${missing} names temporal.${missing}: ${refusals.join('; ')}`);
  }
  const refusals = validate(holding({}));
  assert.equal(refusals.length, 3, refusals.join('; '));
  for (const key of ['address', 'namespace', 'tls']) assert.equal(naming(refusals, `temporal.${key}`).length, 1, `lacking all three names temporal.${key}: ${refusals.join('; ')}`);
});

// proves R-SCHED-10
test('a temporal key holding a key other than address, namespace, tls and apiKeyEnv is refused, naming it', () => {
  for (const key of ['port', 'toString', 'hostPort']) {
    const temporal = { ...LOCAL };
    Object.defineProperty(temporal, key, { value: { timeout: 60000 }, enumerable: true, configurable: true, writable: true });
    const refusals = validate(holding(temporal));
    assert.equal(refusals.length, 1, `${key}: ${refusals.join('; ')}`);
    assert.equal(naming(refusals, `temporal.${key}`).length, 1, `${key} is named: ${refusals.join('; ')}`);
  }
});

// proves R-SCHED-10
test('a tls that is not false, true or an object is refused, naming temporal.tls', () => {
  for (const tls of [null, 'true', 0, 1, ['caFile'], 'off']) {
    const refusals = validate(holding({ ...LOCAL, tls }));
    assert.equal(refusals.length, 1, `${JSON.stringify(tls)}: ${refusals.join('; ')}`);
    assert.equal(naming(refusals, 'temporal.tls').length, 1, `${JSON.stringify(tls)} is named: ${refusals.join('; ')}`);
  }
  for (const tls of [false, true, {}, { caFile: 'ca.pem' }, { serverName: 'temporal.example' }, { caFile: 'ca.pem', certFile: 'c.pem', keyFile: 'k.pem', serverName: 'temporal.example' }]) {
    assert.deepEqual(validate(holding({ ...NAMED, tls })), [], `${JSON.stringify(tls)} is accepted`);
  }
});

// proves R-SCHED-10
test('a tls object holding a key other than caFile, certFile, keyFile and serverName is refused, naming that key', () => {
  for (const key of ['ca', 'rootCertificate', 'serverNameOverride', 'valueOf']) {
    const tls = { caFile: 'ca.pem' };
    Object.defineProperty(tls, key, { value: 'x', enumerable: true, configurable: true, writable: true });
    const refusals = validate(holding({ ...NAMED, tls }));
    assert.equal(refusals.length, 1, `${key}: ${refusals.join('; ')}`);
    assert.equal(naming(refusals, `temporal.tls.${key}`).length, 1, `${key} is named: ${refusals.join('; ')}`);
  }
});

// proves R-CONFIG-22
test('an address whose host is an IP address, with TLS on, is refused naming temporal.address and temporal.tls.serverName unless tls is an object giving serverName', () => {
  const certificate = { certFile: 'client.pem', keyFile: 'client.key' };
  const name = { serverName: 'temporal.widgets.test' };
  const key = { apiKeyEnv: 'TEMPORAL_API_KEY' };
  // Table V's IP-address rows: each TLS shape, beside apiKeyEnv or not, without serverName and with it.
  const refused = [{ tls: true }, { tls: {} }, { tls: { caFile: 'ca.pem' } }, { tls: certificate }, { tls: { caFile: 'ca.pem', ...certificate } }, { tls: true, ...key }, { tls: { caFile: 'ca.pem' }, ...key }, { tls: certificate, ...key },
    // A serverName that names nothing is no name.
    { tls: { serverName: '' } }, { tls: { serverName: false } }, { tls: { serverName: null } }, { tls: { serverName: 0 } }, { tls: { caFile: 'ca.pem', serverName: '' } }, { tls: { ...certificate, serverName: false }, ...key }];
  const accepted = [{ tls: false }, { tls: name }, { tls: { caFile: 'ca.pem', ...name } }, { tls: { ...certificate, ...name } }, { tls: { caFile: 'ca.pem', ...name }, ...key }, { tls: { ...certificate, ...name }, ...key }];
  for (const address of ['127.0.0.1:7233', '10.0.0.5:7233', '[::1]:7233']) {
    for (const shape of refused) {
      const refusals = validate(holding({ ...LOCAL, address, ...shape }));
      assert.equal(refusals.length, 1, `${address} ${JSON.stringify(shape)}: ${refusals.join('; ')}`);
      assert.ok(refusals[0].includes('`temporal.address`') && refusals[0].includes('`temporal.tls.serverName`'), `${address} ${JSON.stringify(shape)} names both keys: ${refusals[0]}`);
      // The same shape at a host name is accepted, so the refusal is the IP address's. A serverName
      // naming nothing is left to the IP-address cases: no row says what a host name makes of it.
      if (shape.tls === true || !Object.hasOwn(shape.tls, 'serverName')) assert.deepEqual(validate(holding({ ...NAMED, ...shape })), [], `${NAMED.address} ${JSON.stringify(shape)}`);
    }
    for (const shape of accepted) {
      assert.deepEqual(validate(holding({ ...LOCAL, address, ...shape })), [], `${address} ${JSON.stringify(shape)} is accepted`);
    }
  }
});

// proves R-CONFIG-18
test('a tls object giving certFile without keyFile, or keyFile without certFile, is refused, naming both keys', () => {
  for (const tls of [{ certFile: 'client.pem' }, { keyFile: 'client.key' }, { caFile: 'ca.pem', certFile: 'client.pem' }, { caFile: 'ca.pem', keyFile: 'client.key' }]) {
    const refusals = validate(holding({ ...NAMED, tls }));
    assert.equal(refusals.length, 1, `${JSON.stringify(tls)}: ${refusals.join('; ')}`);
    assert.ok(refusals[0].includes('`temporal.tls.certFile`') && refusals[0].includes('`temporal.tls.keyFile`'), `${JSON.stringify(tls)} names both keys: ${refusals[0]}`);
  }
});

// proves R-CONFIG-19
test('apiKeyEnv beside tls: false is refused, naming both keys, and is accepted beside true or a client certificate', () => {
  const refusals = validate(holding({ ...LOCAL, apiKeyEnv: 'TEMPORAL_API_KEY' }));
  assert.equal(refusals.length, 1, refusals.join('; '));
  assert.ok(refusals[0].includes('`temporal.apiKeyEnv`') && refusals[0].includes('`temporal.tls`'), refusals[0]);
  assert.deepEqual(validate(holding({ ...NAMED, tls: true, apiKeyEnv: 'TEMPORAL_API_KEY' })), []);
  assert.deepEqual(validate(holding({ ...NAMED, tls: { caFile: 'ca.pem', certFile: 'client.pem', keyFile: 'client.key' }, apiKeyEnv: 'TEMPORAL_API_KEY' })), []);
});

// proves R-CONFIG-10, R-CONFIG-11
test('the heartbeat values are accepted or refused as card #1599\'s table gives each row, and default to a timeout of 60,000 and four fifths of it', () => {
  const beating = (heartbeat) => holding({ ...LOCAL, heartbeat });
  // Accepted rows, each with the pair in force the row gives.
  for (const [heartbeat, timeout, interval] of [
    [undefined, 60_000, 48_000],
    [{}, 60_000, 48_000],
    [{ timeout: 10_000 }, 10_000, 8_000],
    [{ timeout: 86_400_000 }, 86_400_000, 69_120_000],
    [{ interval: 1_000 }, 60_000, 1_000],
    [{ timeout: 10_001 }, 10_001, 8_000],
  ]) {
    const config = heartbeat === undefined ? holding(LOCAL) : beating(heartbeat);
    assert.deepEqual(validate(config), [], `${JSON.stringify(heartbeat)} is accepted`);
    assert.deepEqual(heartbeatOf(config), { timeout, interval }, `${JSON.stringify(heartbeat)} puts that pair in force`);
  }
  // Refused rows, each naming its key alone.
  for (const [heartbeat, key] of [
    [{ timeout: 9_999 }, 'timeout'], [{ timeout: 86_400_001 }, 'timeout'], [{ timeout: 10_000.5 }, 'timeout'], [{ timeout: '60000' }, 'timeout'],
    [{ interval: 999 }, 'interval'], [{ interval: 1_000.5 }, 'interval'],
  ]) {
    const refusals = validate(beating(heartbeat));
    assert.equal(refusals.length, 1, `${JSON.stringify(heartbeat)}: ${refusals.join('; ')}`);
    assert.equal(naming(refusals, `temporal.heartbeat.${key}`).length, 1, `${JSON.stringify(heartbeat)} names temporal.heartbeat.${key}: ${refusals[0]}`);
    const other = key === 'timeout' ? 'interval' : 'timeout';
    assert.equal(naming(refusals, `temporal.heartbeat.${other}`).length, 0, `${JSON.stringify(heartbeat)} names temporal.heartbeat.${other} too: ${refusals[0]}`);
  }
  // An interval at or above the timeout, the timeout given and left to its default, names both keys.
  for (const heartbeat of [{ timeout: 20_000, interval: 20_000 }, { timeout: 20_000, interval: 20_001 }, { interval: 60_000 }, { interval: 60_001 }]) {
    const refusals = validate(beating(heartbeat));
    assert.equal(refusals.length, 1, `${JSON.stringify(heartbeat)}: ${refusals.join('; ')}`);
    assert.ok(refusals[0].includes('`temporal.heartbeat.timeout`') && refusals[0].includes('`temporal.heartbeat.interval`'), `${JSON.stringify(heartbeat)} names both keys: ${refusals[0]}`);
  }
  assert.deepEqual(validate(beating({ timeout: 20_000, interval: 19_999 })), [], 'an interval just below the timeout is accepted');
  // A key other than the two, named under temporal.heartbeat.
  for (const key of ['ttl', 'throttle', 'valueOf']) {
    const heartbeat = { timeout: 60_000 };
    Object.defineProperty(heartbeat, key, { value: 1_000, enumerable: true, configurable: true, writable: true });
    const refusals = validate(beating(heartbeat));
    assert.equal(refusals.length, 1, `${key}: ${refusals.join('; ')}`);
    assert.equal(naming(refusals, `temporal.heartbeat.${key}`).length, 1, `${key} is named: ${refusals[0]}`);
  }
});

test('a temporal key that holds no declarations is refused once, naming temporal', () => {
  for (const nothing of [null, 'localhost:7233', ['127.0.0.1:7233'], 3]) {
    const refusals = validate(holding(nothing));
    assert.equal(refusals.length, 1, `${JSON.stringify(nothing)}: ${refusals.join('; ')}`);
    assert.equal(naming(refusals, 'temporal').length, 1, refusals[0]);
  }
});

/** The config shape ARCHITECTURE.md publishes, run as `test/config.test.mjs` runs it. */
async function publishedShape() {
  const architecture = readFileSync(join(root, 'ARCHITECTURE.md'), 'utf8');
  const [shape] = [...architecture.matchAll(/```js\r?\n([\s\S]*?)```/g)].map(([, body]) => body).filter((body) => body.includes('export default'));
  return (await import(`data:text/javascript,${encodeURIComponent(shape)}`)).default;
}

test('ARCHITECTURE.md\'s published shape holds temporal exactly as the validator offers it, and the validator accepts it', async () => {
  const { temporal } = await publishedShape();
  assert.ok(temporal !== null && typeof temporal === 'object', 'the published shape declares no temporal key');
  assert.deepEqual(Object.keys(temporal).sort(), [...TEMPORAL_KEYS].sort(), 'the published temporal key spells every key the validator offers, and no other');
  assert.ok(temporal.tls !== null && typeof temporal.tls === 'object', 'the published tls is an object, so its keys are spelled');
  assert.deepEqual(Object.keys(temporal.tls).sort(), [...TLS_KEYS].sort(), 'the published tls spells every key the validator offers, and no other');
  assert.deepEqual(validate(holding(temporal)), [], 'the published temporal key is one the validator accepts');
});
