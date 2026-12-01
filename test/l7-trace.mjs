// ABOUTME: Reports the L7 test's release interval and its one-, five- and fifteen-minute load
// averages at test start and at its end, once per run.
import os from 'node:os';
import { after } from 'node:test';

let started;
let released;
let reported;

export const l7Trace = {
  start() {
    started = os.loadavg();
    released = undefined;
    reported = false;
    after(() => l7Trace.ended());
  },
  released() {
    released = performance.now();
  },
  ended() {
    if (reported) return;
    reported = true;
    const releaseToPullMs = released === undefined ? null : performance.now() - released;
    const [load1, load5, load15] = started;
    const [endLoad1, endLoad5, endLoad15] = os.loadavg();
    process.stderr.write(`L7 trace: ${JSON.stringify({ releaseToPullMs, load1, load5, load15, endLoad1, endLoad5, endLoad15 })}\n`);
  },
};
