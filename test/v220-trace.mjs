// ABOUTME: Reports V220's one-, five- and fifteen-minute load averages at its start and end and
// each subtest's wall time by name, once per run, whether V220 passes, fails or times out.
import os from 'node:os';
import { after } from 'node:test';

const PREFIX = 'V220 trace: ';

let started;
let subtests;
let reported;

/** Writes the record once; a run that timed out has no end load and leaves unfinished subtests null. */
function report(timedOut) {
  if (reported) return;
  reported = true;
  const [load1, load5, load15] = started;
  const [endLoad1, endLoad5, endLoad15] = timedOut ? [null, null, null] : os.loadavg();
  process.stderr.write(`${PREFIX}${JSON.stringify({ load1, load5, load15, endLoad1, endLoad5, endLoad15, subtests })}\n`);
}

export const v220Trace = {
  /**
   * Starts V220's record on `t`, its test context: each subtest `t.test` starts is timed by name
   * from its body's start to its end, and the record is written when `t`'s signal aborts, as it
   * does when the test times out, or when `ended` is called, or after the file's tests.
   */
  start(t) {
    started = os.loadavg();
    subtests = {};
    reported = false;
    const own = subtests;
    const subtest = t.test;
    t.test = (name, fn, ...rest) => {
      own[name] = null;
      return subtest.call(t, name, async (...args) => {
        const began = performance.now();
        try { return await fn(...args); }
        finally { if (!reported) own[name] = performance.now() - began; }
      }, ...rest);
    };
    t.signal.addEventListener('abort', () => report(true), { once: true });
    after(() => report(false));
  },
  ended() {
    report(false);
  },
};
