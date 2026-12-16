// ABOUTME: Reports V220's one-, five- and fifteen-minute load averages at its start and end and
// each subtest's wall time by name, once per run, whether V220 passes, fails or times out.
import os from 'node:os';
import { after } from 'node:test';

const PREFIX = 'V220 trace: ';

let started;
let subtests;
let reported;
let timedOut;

/** Writes the record once; a run that timed out has no end load and leaves unfinished subtests null. */
function report() {
  if (reported) return;
  reported = true;
  const [load1, load5, load15] = started;
  const [endLoad1, endLoad5, endLoad15] = timedOut ? [null, null, null] : os.loadavg();
  process.stderr.write(`${PREFIX}${JSON.stringify({ load1, load5, load15, endLoad1, endLoad5, endLoad15, subtests })}\n`);
}

export const v220Trace = {
  /**
   * Starts V220's record on `t`, its test context: each subtest `t.test` starts is named, and timed
   * from its body's start to its end unless `t`'s signal aborted first, as a timeout aborts it.
   * The record is written when `ended` is called, which V220's body does after its last subtest
   * call, whether or not it timed out, or else as V220 ends (see `testEnded`).
   */
  start(t) {
    started = os.loadavg();
    subtests = {};
    reported = false;
    timedOut = false;
    const own = subtests;
    const subtest = t.test;
    t.test = (name, fn, ...rest) => {
      own[name] = null;
      return subtest.call(t, name, async (...args) => {
        const began = performance.now();
        try { return await fn(...args); }
        finally { if (!reported && !timedOut) own[name] = performance.now() - began; }
      }, ...rest);
    };
    t.signal.addEventListener('abort', () => { timedOut = true; }, { once: true });
    after(() => v220Trace.testEnded());
  },
  ended() {
    report();
  },
  /**
   * What node:test's `after` hook calls as V220 ends. After a timeout V220's body runs on and calls
   * its later subtests, so the record waits for `ended`, or for the process's exit if that never
   * comes.
   */
  testEnded() {
    if (timedOut) process.once('exit', report);
    else report();
  },
};
