// ABOUTME: The live settings' re-read: the config file read again in a worker thread of its own, so
// the process keeps no second copy of the config module, and judged beside what the start read.

import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

import { asked, consumerConfig } from '../cli/doctor.mjs';
import { EVENT_REFUSED } from '../substrate/process.mjs';
import { heartbeatOf, validate } from './validate.mjs';

/**
 * The heartbeat values read again from the config in `target` at each `read()`, the first live
 * settings (`ARCHITECTURE.md`, "Live settings"). Each read runs `consumerConfig` in a worker thread,
 * whose module graph is its own and ends with it, and validates there the configuration in effect:
 * the heartbeat as the file now gives it, beside every other setting as `started`, the config the
 * start read and accepted, gives it. Where that configuration is refused, the file gives no config,
 * or it cannot be read, the read is refused whole and answers the last pair it accepted, the
 * start's at first; `refusals()`
 * answers why the last read was refused, and nothing where it was not. #1602 records a refusal.
 *
 * The git a config pin's read asks for runs in this thread, through L0 with `emitter`, so L0 holds
 * and records its processes with every other the process started. Where the sink refuses such a
 * record, `read()` rejects with that refusal: it is no refused read. `ask` stands in for L0 in tests.
 */
export function liveHeartbeat({ target, started, emitter, ask = asked }) {
  let last = heartbeatOf(started);
  let refused = [];
  return {
    read: async () => {
      const { pair, refusals } = await readInThread({ target, started }, (command, args, timeout) => ask(command, args, { emitter, timeout }));
      refused = refusals;
      if (refused.length === 0) last = pair;
      return last;
    },
    refusals: () => [...refused],
  };
}

/**
 * The read in the thread: the configuration in effect for the file in `target` beside `started`,
 * validated, as `{ pair, refusals }`. A file with no config to give, such as a module with no
 * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.
 */
async function judged(target, started) {
  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });
  if (problem !== undefined) return { refusals: [problem] };
  if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };
  const inEffect = { ...started, temporal: { ...started.temporal } };
  delete inEffect.temporal.heartbeat;
  if (config.temporal?.heartbeat !== undefined) inEffect.temporal.heartbeat = config.temporal.heartbeat;
  return { pair: heartbeatOf(inEffect), refusals: validate(inEffect) };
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
