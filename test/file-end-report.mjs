// ABOUTME: A `node --test` reporter naming, for each test file whose process ended with a failing
// exit code or a signal, how it ended and which test its trace shows was running (#1675).

import { resolve } from 'node:path';

const TRACE = /^RIGGER_TEST_(START|FINISH) (\{.*\})$/;

/** One file's trace as read so far: its unfinished line, the tests still running, the last finished. */
function traceOf(traces, file) {
  let trace = traces.get(file);
  if (!trace) traces.set(file, trace = { rest: '', running: [], finished: null, traced: false });
  return trace;
}

function read(trace, message) {
  const lines = (trace.rest + message).split('\n');
  trace.rest = lines.pop();
  for (const line of lines) {
    const match = TRACE.exec(line);
    if (!match) continue;
    const { name } = JSON.parse(match[2]);
    trace.traced = true;
    if (match[1] === 'START') {
      trace.running.push(name);
    } else {
      const at = trace.running.lastIndexOf(name);
      if (at !== -1) trace.running.splice(at, 1);
      trace.finished = name;
    }
  }
}

/** What a file's trace says of the moment its process ended. */
function state(trace) {
  if (!trace?.traced) return 'it wrote no test trace';
  if (trace.running.length > 0) {
    return `${trace.running.length === 1 ? 'test' : 'tests'} ${trace.running.map((name) => JSON.stringify(name)).join(', ')} started and not finished`;
  }
  return `the last test to finish was ${JSON.stringify(trace.finished)}, and no test was running`;
}

export default async function* fileEndReport(source, { cwd = process.cwd() } = {}) {
  const traces = new Map();
  for await (const { type, data } of source) {
    if (type === 'test:stdout' && data.file !== undefined) {
      read(traceOf(traces, resolve(cwd, data.file)), data.message);
      continue;
    }
    if (type !== 'test:fail' || data.nesting !== 0 || data.file === undefined) continue;
    const error = data.details?.error;
    // Node names a file that failed as a whole by its path, and gives its process's ending.
    if (!error || !Object.hasOwn(error, 'exitCode') || resolve(cwd, data.name) !== resolve(cwd, data.file)) continue;
    const { exitCode, signal } = error;
    if (!signal && !exitCode) continue;
    const file = resolve(cwd, data.file);
    const how = signal ? `by signal ${signal}` : `with exit code ${exitCode}`;
    yield `npm test: ${data.name}: its process ended ${how}; ${state(traces.get(file))}\n`;
    traces.delete(file);
  }
}
