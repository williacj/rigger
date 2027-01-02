// ABOUTME: The live settings' re-read: the config file read again in a worker thread of its own, so
// the process keeps no second copy of the config module, and judged beside what the start read.

import { isDeepStrictEqual } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

import { asked, consumerConfig } from '../cli/doctor.mjs';
import { EVENT_REFUSED } from '../substrate/process.mjs';
import { heartbeatOf, validate } from './validate.mjs';

/**
 * The live settings read again from the config in `target` at each `read()`: the heartbeat pair and
 * `clock.poll` (`ARCHITECTURE.md`, "Live settings"). Each read runs `consumerConfig` in a worker
 * thread, whose module graph is its own and ends with it, and validates there the configuration in
 * effect: each live setting as the file now gives it, beside every other setting as `started`, the
 * config the start read and accepted, gives it. Where that configuration is refused, the file gives
 * no config, or it cannot be read, the read is refused whole.
 *
 * `read()` answers `{ heartbeat, poll, refusals, changed }`: the values of the last read accepted,
 * the start's at first, why this read was refused, if it was, and the dotted path of each setting
 * that is not live and that the file now gives otherwise than the start read it.
 *
 * The git a config pin's read asks for runs in this thread, through L0 with `emitter`, so L0 holds
 * and records its processes with every other the process started. Where the sink refuses such a
 * record, `read()` rejects with that refusal: it is no refused read. `ask` stands in for L0 in tests.
 */
export function liveSettings({ target, started, emitter, ask = asked }) {
  let last = { heartbeat: heartbeatOf(started), poll: started.clock?.poll };
  return {
    read: async () => {
      const { live, refusals, changed = [] } = await readInThread({ target, started }, (command, args, timeout) => ask(command, args, { emitter, timeout }));
      if (refusals.length === 0) last = live;
      return { ...last, refusals, changed };
    },
  };
}

/**
 * `liveSettings`' heartbeat pair alone: `read()` answers the last pair accepted, and `refusals()`
 * why the last read was refused, and nothing where it was not.
 */
export function liveHeartbeat({ target, started, emitter, ask = asked }) {
  const settings = liveSettings({ target, started, emitter, ask });
  let refused = [];
  return {
    read: async () => {
      const { heartbeat, refusals } = await settings.read();
      refused = refusals;
      return heartbeat;
    },
    refusals: () => [...refused],
  };
}

/**
 * The read in the thread: the configuration in effect for the file in `target` beside `started`,
 * validated, as `{ live, refusals, changed }`. A file with no config to give, such as a module with
 * no default export, is refused as the start's validation refuses it, never read as a setting removed.
 */
async function judged(target, started) {
  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });
  if (problem !== undefined) return { refusals: [problem] };
  if (!keyed(config)) return { refusals: validate(config) };
  const inEffect = { ...started, temporal: { ...started.temporal } };
  delete inEffect.temporal.heartbeat;
  if (config.temporal?.heartbeat !== undefined) inEffect.temporal.heartbeat = config.temporal.heartbeat;
  // The rest of `clock` is not live, so a file that drops it keeps the triggers the start read.
  const { poll, ...clock } = started.clock ?? {};
  if (config.clock?.poll !== undefined) clock.poll = config.clock.poll;
  delete inEffect.clock;
  if (Object.keys(clock.triggers ?? {}).length > 0 || Object.hasOwn(clock, 'poll')) inEffect.clock = clock;
  return { live: { heartbeat: heartbeatOf(inEffect), poll: inEffect.clock?.poll }, refusals: validate(inEffect), changed: changedKeys(started, config) };
}

/** Whether `value` is an object of keys, and no list. */
const keyed = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The settings a re-read takes up while a run goes on (`D40` rule 5). */
const LIVE = ['temporal.heartbeat', 'clock.poll'];

/**
 * The dotted path of each setting under `path` that is not live and that `now` gives otherwise than
 * `before`, an object absent on one side read as holding no key.
 */
function changedKeys(before, now, path = '') {
  if (LIVE.includes(path) || isDeepStrictEqual(before, now)) return [];
  if (!keyed(before ?? {}) || !keyed(now ?? {})) return [path];
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(now ?? {})]);
  return [...keys].flatMap((key) => changedKeys(before?.[key], now?.[key], path === '' ? key : `${path}.${key}`));
}

/** Has the parent thread run `command`, one at a time, and settles as the parent's `ask` did. */
function askParent(command, args, { timeout }) {
  return new Promise((resolve, reject) => {
    parentPort.once('message', ({ said, failure }) => (failure ? reject(Object.assign(new Error(failure.message), { code: failure.code })) : resolve(said)));
    parentPort.postMessage({ command, args, timeout });
  });
}

/**
 * What `judged` answers for `asking`'s `target` beside its `started`, read in a worker thread that
 * ends once it has answered. Each command the thread asks for is run here by `run`.
 */
function readInThread(asking, run) {
  return new Promise((resolve, reject) => {
    const thread = new Worker(new URL(import.meta.url), { workerData: asking });
    thread.on('message', async ({ answer, command, args, timeout }) => {
      if (answer) return resolve(answer);
      try {
        thread.postMessage({ said: await run(command, args, timeout) });
      } catch (failure) {
        if (failure.code === EVENT_REFUSED) reject(failure);
        thread.postMessage({ failure: { message: failure.message, code: failure.code } });
      }
    });
    thread.once('error', (failure) => resolve({ refusals: [`the config could not be read again: ${failure?.message ?? failure}`] }));
    thread.once('exit', () => resolve({ refusals: ['the config could not be read again: its thread ended without an answer'] }));
  });
}

if (!isMainThread && workerData?.target !== undefined) parentPort.postMessage({ answer: await judged(workerData.target, workerData.started) });
