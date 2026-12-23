// ABOUTME: Proves the live settings' re-read: each read takes the heartbeat values from the config
// file as it is now, judges them beside the settings the start read, and keeps the last valid pair
// where the file's is refused.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { liveHeartbeat } from '../src/config/live.mjs';
import rigger from '../rigger.config.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** A `temporal` key that gives every required key, local and without TLS. */
const LOCAL = { address: '127.0.0.1:7233', namespace: 'widgets', tls: false };

/** Writes this repository's config into `target`, its `temporal` key holding `heartbeat`, and `beside` over the rest. */
const save = (target, heartbeat, beside = {}) => writeFileSync(join(target, 'rigger.config.mjs'), `export default ${JSON.stringify({ ...rigger, ...beside, temporal: { ...LOCAL, ...(heartbeat === undefined ? {} : { heartbeat }) } })};\n`);

// proves R-CONFIG-12
test('each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file\'s is refused', async () => {
  const target = temporaryDirectory('rigger-live-');
  const started = { ...rigger, temporal: { ...LOCAL, heartbeat: { timeout: 20_000, interval: 5_000 } } };
  save(target, { timeout: 20_000, interval: 5_000 });
  const live = liveHeartbeat({ target, started });
  assert.deepEqual(await live.read(), { timeout: 20_000, interval: 5_000 }, 'the file as the start read it');
  save(target, { timeout: 30_000, interval: 2_000 });
  assert.deepEqual(await live.read(), { timeout: 30_000, interval: 2_000 }, 'a change saved since is read');
  save(target, undefined);
  assert.deepEqual(await live.read(), { timeout: 60_000, interval: 48_000 }, 'a heartbeat removed reads as the defaults');
  // A setting that is not live is judged as the start read it, so a change to one refuses nothing.
  save(target, { timeout: 40_000, interval: 3_000 }, { concurrency: 'many' });
  assert.deepEqual(await live.read(), { timeout: 40_000, interval: 3_000 }, 'a change to a setting that is not live is not read');
  // An invalid pair is refused whole, and the last valid pair stays in force.
  save(target, { timeout: 40_000, interval: 50_000 });
  const refused = await live.read();
  assert.deepEqual(refused, { timeout: 40_000, interval: 3_000 }, 'the last valid pair stays');
  assert.ok(live.refusals().some((refusal) => refusal.includes('`temporal.heartbeat.interval`') && refusal.includes('`temporal.heartbeat.timeout`')), `the refusal names both keys: ${live.refusals().join('; ')}`);
  writeFileSync(join(target, 'rigger.config.mjs'), 'export default {;\n');
  assert.deepEqual(await live.read(), { timeout: 40_000, interval: 3_000 }, 'a file that cannot be read keeps the last valid pair too');
  assert.equal(live.refusals().length, 1, `one refusal, the file's: ${live.refusals().join('; ')}`);
  // A module with no default export gives no config, which the start's validation refuses, so it
  // is refused whole and not read as a heartbeat removed.
  writeFileSync(join(target, 'rigger.config.mjs'), 'export const temporal = 1;\n');
  assert.deepEqual(await live.read(), { timeout: 40_000, interval: 3_000 }, 'a file with no default export keeps the last valid pair');
  assert.equal(live.refusals().length, 1, `one refusal, the export's: ${live.refusals().join('; ')}`);
  save(target, { timeout: 15_000 });
  assert.deepEqual(await live.read(), { timeout: 15_000, interval: 12_000 }, 'a valid change after a refusal is read');
  assert.deepEqual(live.refusals(), [], 'and nothing is refused');
});
