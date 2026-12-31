// ABOUTME: Proves the live settings' re-read: each read takes the heartbeat values from the config
// file as it is now, judges them beside the settings the start read, and keeps the last valid pair
// where the file's is refused.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { liveHeartbeat } from '../src/config/live.mjs';
import { PIN } from '../src/config/pin.mjs';
import { validate } from '../src/config/validate.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import rigger from '../rigger.config.mjs';
import { ABSENT, ask, headOf, pinning } from './config-pin-rows.mjs';
import { gitIn, repositoryIn } from './git-repository.mjs';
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

/** The pair the start read, and the pairs committed at C1 and C2, every one apart from the others and from the working copy's. */
const STARTED = { timeout: 20_000, interval: 5_000 };
const FIRST = { timeout: 30_000, interval: 2_000 };
const SECOND = { timeout: 25_000, interval: 4_000 };

/** A checkout whose commits C1 and C2 hold configs giving `FIRST` and `SECOND`, whose default branch pins C2, whose branch pins C1, and whose working copy gives a third pair. */
function pinnedCheckout() {
  const target = repositoryIn('rigger-live-pin-');
  const commit = (path) => {
    gitIn(target, 'add', path);
    gitIn(target, 'commit', '-qm', `change ${path}`);
    return headOf(target);
  };
  save(target, FIRST);
  const first = commit('rigger.config.mjs');
  save(target, SECOND);
  const second = commit('rigger.config.mjs');
  writeFileSync(join(target, PIN), pinning(second));
  commit(PIN);
  gitIn(target, 'switch', '--quiet', '-c', 'work');
  writeFileSync(join(target, PIN), pinning(first));
  save(target, { timeout: 45_000, interval: 6_000 });
  return { target, second };
}

// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5, R-CONFIG-12
test('each read takes the heartbeat values from the config at the commit the checkout\'s pin names as it is then, and keeps the last valid pair where the pin\'s is refused', async () => {
  const { target, second } = pinnedCheckout();
  const emitter = { emit() {} };
  const handed = [];
  const live = liveHeartbeat({
    target, started: { ...rigger, temporal: { ...LOCAL, heartbeat: STARTED } }, emitter,
    ask: (command, args, options) => {
      handed.push(options.emitter);
      return ask(command, args);
    },
  });
  assert.deepEqual(await live.read(), FIRST, `the commit the checkout pins: ${live.refusals().join('; ')}`);
  assert.deepEqual(live.refusals(), []);
  assert.ok(handed.length > 0 && handed.every((given) => given === emitter), 'git is asked with the emitter the caller handed');
  writeFileSync(join(target, PIN), pinning(second));
  assert.deepEqual(await live.read(), SECOND, 'a pin moved since is read');
  writeFileSync(join(target, PIN), pinning(ABSENT));
  assert.deepEqual(await live.read(), SECOND, 'a pin that cannot be read keeps the last valid pair');
  assert.ok(live.refusals().length === 1 && live.refusals()[0].includes(ABSENT), `one refusal, naming the commit: ${live.refusals().join('; ')}`);
  writeFileSync(join(target, PIN), pinning(second));
  assert.deepEqual(await live.read(), SECOND);
  assert.deepEqual(live.refusals(), [], 'a valid pin after a refusal is read');
});

// proves R-STATE-12
test('a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made', async () => {
  const { target } = pinnedCheckout();
  const refusal = Object.assign(new Error('the event sink refused 1 event'), { code: EVENT_REFUSED });
  let refusing = true;
  const live = liveHeartbeat({
    target, started: { ...rigger, temporal: { ...LOCAL, heartbeat: STARTED } }, emitter: { emit() {} },
    ask: async (command, args) => {
      if (refusing) throw refusal;
      return ask(command, args);
    },
  });
  await assert.rejects(live.read(), refusal);
  refusing = false;
  assert.deepEqual(await live.read(), FIRST);
});

/** The config an edit makes: this repository's, with its `temporal` over the required `temporal` keys and its `beside` over the rest. */
const edited = ({ heartbeat, temporal = {}, beside = {} }) => ({ ...rigger, ...beside, temporal: { ...LOCAL, ...temporal, ...(heartbeat === undefined ? {} : { heartbeat }) } });

/** An interval above its timeout, which the validator refuses whatever stands beside it. */
const INVALID = { timeout: 40_000, interval: 50_000 };

/**
 * Edits to the config, each read after the one above it. `pair` is what the read answers, by
 * `ARCHITECTURE.md`, "Live settings": the row's own heartbeat where it is valid, whatever a setting
 * that is not live now holds, and the last valid pair where it is not. `refused` says the read is
 * refused, and `invalid` that the validator refuses the whole config for a setting that is not live.
 */
const EDITS = [
  { row: 'a valid heartbeat', heartbeat: FIRST, pair: FIRST },
  { row: 'a valid heartbeat beside an invalid setting that is not live', heartbeat: SECOND, beside: { concurrency: 'many' }, invalid: true, pair: SECOND },
  { row: 'a valid heartbeat beside a required setting removed', heartbeat: FIRST, beside: { roles: undefined }, invalid: true, pair: FIRST },
  { row: 'a valid heartbeat beside an invalid `temporal` key that is not live', heartbeat: SECOND, temporal: { tls: 'yes' }, invalid: true, pair: SECOND },
  { row: 'a valid heartbeat beside a changed, valid setting that is not live', heartbeat: FIRST, beside: { concurrency: rigger.concurrency + 1 }, pair: FIRST },
  { row: 'an invalid heartbeat beside an invalid setting that is not live', heartbeat: INVALID, beside: { concurrency: 'many' }, invalid: true, pair: FIRST, refused: true },
  { row: 'an invalid heartbeat beside a changed, valid setting that is not live', heartbeat: INVALID, beside: { concurrency: rigger.concurrency + 1 }, pair: FIRST, refused: true },
  { row: 'a heartbeat removed beside an invalid setting that is not live', beside: { concurrency: 'many' }, invalid: true, pair: { timeout: 60_000, interval: 48_000 } },
  { row: 'a module with no default export', text: 'export const temporal = 1;\n', pair: { timeout: 60_000, interval: 48_000 }, refused: true },
  { row: 'a module that cannot be loaded', text: 'export default {;\n', pair: { timeout: 60_000, interval: 48_000 }, refused: true, unloadable: true },
  { row: 'a valid heartbeat after a refusal, beside an invalid setting that is not live', heartbeat: SECOND, beside: { concurrency: 'many' }, invalid: true, pair: SECOND },
];

// proves R-CONFIG-1, R-CONFIG-5, R-CONFIG-12
test('a read judges the heartbeat beside the settings the start read, whatever a setting that is not live now holds, and answers the same for an edit saved to a live config and for one a pin moves to', async () => {
  const started = { ...rigger, temporal: { ...LOCAL, heartbeat: STARTED } };
  const file = temporaryDirectory('rigger-live-file-');
  const pinned = repositoryIn('rigger-live-moved-');
  const byFile = liveHeartbeat({ target: file, started });
  const byPin = liveHeartbeat({ target: pinned, started, emitter: { emit() {} }, ask });
  const failed = [];
  for (const edit of EDITS) {
    const text = edit.text ?? `export default ${JSON.stringify(edited(edit))};\n`;
    if (edit.text === undefined) assert.equal(validate(edited({ ...edit, heartbeat: FIRST })).length > 0, edit.invalid === true, `the edit is what its row says: ${edit.row}`);
    writeFileSync(join(file, 'rigger.config.mjs'), text);
    writeFileSync(join(pinned, 'rigger.config.mjs'), text);
    gitIn(pinned, 'add', 'rigger.config.mjs');
    gitIn(pinned, 'commit', '-qm', edit.row);
    writeFileSync(join(pinned, PIN), pinning(headOf(pinned)));
    // The working copy never gives the pair expected, so an answer read from it fails.
    save(pinned, { timeout: 45_000, interval: 6_000 });
    const answers = [];
    for (const [path, live] of [['live', byFile], ['pinned', byPin]]) {
      const pair = await live.read();
      answers.push({ path, pair, refusals: live.refusals() });
    }
    try {
      for (const { path, pair, refusals } of answers) {
        assert.deepEqual(pair, edit.pair, `${path}: ${refusals.join('; ')}`);
        assert.equal(refusals.length > 0, edit.refused === true, `${path}: ${refusals.join('; ')}`);
      }
      // A module that cannot be loaded is refused by a line naming where it was read, which differs.
      if (!edit.unloadable) assert.deepEqual(answers[1].refusals, answers[0].refusals);
    } catch (failure) {
      failed.push(`${edit.row}: ${failure.message}`);
    }
  }
  assert.deepEqual(failed, []);
});
