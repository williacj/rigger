// ABOUTME: Reports the L7 test's release interval and its one-, five- and fifteen-minute load
// averages at test start and at its end, once per run.
// It also traces each kept-up-verb test's waits on other processes and on the clock.
import os from 'node:os';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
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

/** The file each kept-up trace line is appended to, in the directory `npm test` keeps beside its run. */
export const KEPT_UP_TRACE = 'kept-up-trace.jsonl';

/**
 * A trace for the kept-up-verb test named `test`: `trace(call, waited)` answers `waited`, a wait
 * that settles on another process's output or on the clock, and appends one line as the wait
 * begins and one as it settles, each naming `test` and `call`, written whole before the test moves
 * on. Each line carries `ms`, the milliseconds since the trace began, so a line is placed against
 * the bound. A wait the suite's bound ended has its `awaiting` line and no other. Lines go to
 * `KEPT_UP_TRACE` in the directory `npm test` names in `RIGGER_SUITE_TRACE_ROOT`, or to stderr
 * where none is named.
 */
export function keptUpTrace(test) {
  const root = process.env.RIGGER_SUITE_TRACE_ROOT;
  const began = performance.now();
  const write = (record) => {
    const line = `${JSON.stringify({ test, ...record, ms: Math.round(performance.now() - began) })}\n`;
    if (root) appendFileSync(join(root, KEPT_UP_TRACE), line);
    else process.stderr.write(`kept-up trace: ${line}`);
  };
  write({ state: 'started' });
  return (call, waited) => {
    write({ call, state: 'awaiting' });
    return Promise.resolve(waited).then(
      (value) => { write({ call, state: 'resolved' }); return value; },
      (failure) => { write({ call, state: 'rejected' }); throw failure; },
    );
  };
}
