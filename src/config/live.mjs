// ABOUTME: The live settings' re-read: the config file read again in a worker thread of its own, so
// the process keeps no second copy of the config module, and judged beside what the start read.

import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

import { consumerConfig } from '../cli/doctor.mjs';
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
 */
export function liveHeartbeat({ target, started }) {
  let last = heartbeatOf(started);
  let refused = [];
  return {
    read: async () => {
      const { pair, refusals } = await readInThread(target, started);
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
  const { config, problem } = await consumerConfig(target);
  if (problem !== undefined) return { refusals: [problem] };
  if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };
  const inEffect = { ...started, temporal: { ...started.temporal } };
  delete inEffect.temporal.heartbeat;
  if (config.temporal?.heartbeat !== undefined) inEffect.temporal.heartbeat = config.temporal.heartbeat;
  return { pair: heartbeatOf(inEffect), refusals: validate(inEffect) };
}

/** What `judged` answers for `target` beside `started`, read in a worker thread that ends once it has answered. */
function readInThread(target, started) {
  return new Promise((resolve) => {
    const thread = new Worker(new URL(import.meta.url), { workerData: { target, started } });
    thread.once('message', resolve);
    thread.once('error', (failure) => resolve({ refusals: [`the config could not be read again: ${failure?.message ?? failure}`] }));
    thread.once('exit', () => resolve({ refusals: ['the config could not be read again: its thread ended without an answer'] }));
  });
}

if (!isMainThread && workerData?.target !== undefined) parentPort.postMessage(await judged(workerData.target, workerData.started));
