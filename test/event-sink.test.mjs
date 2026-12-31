// ABOUTME: Tests L5's event envelope and sink: what a recorded event carries, that the sink
// stamps it, that the stream only ever grows, and that a reader gets every event back.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { productionFiles } from '../scripts/package-budget.mjs';
import { openSink, readEvents } from '../src/observation/sink.mjs';
import { UNDRAINED_BOUND } from '../src/substrate/standard-error.mjs';
import { scratch, turn, undrained } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { statSync } from 'node:fs';
import { until } from './process-fixtures.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sinkModule = pathToFileURL(join(root, 'src', 'observation', 'sink.mjs')).href;

/** A fresh state directory for one test, under the OS temp directory. */
const stateDir = () => temporaryDirectory('rigger-events-');

/**
 * A clock the test drives. It hands out the instants given to it, in order, so an assertion
 * about a timestamp is an assertion about the instant the sink read rather than about the
 * machine's own clock.
 */
function clockOver(instants) {
  const remaining = [...instants];
  return () => {
    assert.ok(remaining.length > 0, 'the sink read the clock more often than the test wound it');
    return remaining.shift();
  };
}

// The two instants and their ISO forms are ARCHITECTURE.md's own abbreviated example, read off
// that document and converted once by hand, so the expected text here is not produced by the
// conversion the sink performs.
const AT_14_14 = 1789308885882;
const AT_14_19 = 1789309143005;

test('an event carries when it happened, its run, its layer, and the card and dispatch it arose under', () => {
  const directory = stateDir();
  const sink = openSink({ directory, run: 'r-8f21', now: clockOver([AT_14_14]) });

  sink.emitter({ layer: 'L1', card: 1412, dispatch: 'd-01' })
    .emit('dispatch.end', { role: 'engineer', exit: 0, ms: 734120 });

  assert.deepEqual(readEvents(directory), [{
    ts: '2026-09-13T14:14:45.882Z',
    run: 'r-8f21',
    layer: 'L1',
    event: 'dispatch.end',
    card: 1412,
    dispatch: 'd-01',
    role: 'engineer',
    exit: 0,
    ms: 734120,
  }]);
});

test('the state directory holds one stream, one event to a line, in the order they were emitted', () => {
  const directory = stateDir();
  const sink = openSink({ directory, run: 'r-8f21', now: clockOver([AT_14_14, AT_14_19]) });
  const execution = sink.emitter({ layer: 'L1', card: 1412, dispatch: 'd-01' });
  const substrate = sink.emitter({ layer: 'L0', card: 1412 });

  execution.emit('dispatch.end', { exit: 0 });
  substrate.emit('survivor.killed', { name: 'rust-analyzer-proc-macro-srv' });

  assert.deepEqual(readdirSync(directory), ['events.jsonl']);
  const lines = readFileSync(join(directory, 'events.jsonl'), 'utf8').split('\n');
  assert.deepEqual(lines.slice(-1), [''], 'the stream does not end with a newline');
  assert.deepEqual(lines.slice(0, -1).map((line) => JSON.parse(line)), [
    { ts: '2026-09-13T14:14:45.882Z', run: 'r-8f21', layer: 'L1', event: 'dispatch.end', card: 1412, dispatch: 'd-01', exit: 0 },
    { ts: '2026-09-13T14:19:03.005Z', run: 'r-8f21', layer: 'L0', event: 'survivor.killed', card: 1412, name: 'rust-analyzer-proc-macro-srv' },
  ]);
});

test('the envelope is written in the order ARCHITECTURE.md shows, ahead of the layer own fields', () => {
  const directory = stateDir();
  openSink({ directory, run: 'r-8f21', now: clockOver([AT_14_14]) })
    .emitter({ layer: 'L1', card: 1412, dispatch: 'd-01' })
    .emit('dispatch.end', { role: 'engineer', exit: 0 });

  const [event] = readEvents(directory);
  assert.deepEqual(Object.keys(event), ['ts', 'run', 'layer', 'event', 'card', 'dispatch', 'role', 'exit']);
});

test('the sink stamps the card, so two emitters make the same call and record different cards', () => {
  const directory = stateDir();
  const sink = openSink({ directory, run: 'r-8f21', now: clockOver([AT_14_14, AT_14_19]) });
  // Detached from the emitter that made them, so what each call records can only have come
  // from the sink: the emitting code holds a function and nothing else.
  const { emit: emitFor1412 } = sink.emitter({ layer: 'L0', card: 1412, dispatch: 'd-01' });
  const { emit: emitFor1500 } = sink.emitter({ layer: 'L0', card: 1500, dispatch: 'd-02' });

  emitFor1412('survivor.killed', { name: 'rust-analyzer-proc-macro-srv' });
  emitFor1500('survivor.killed', { name: 'rust-analyzer-proc-macro-srv' });

  assert.deepEqual(
    readEvents(directory).map(({ card, dispatch, run, name }) => ({ card, dispatch, run, name })),
    [
      { card: 1412, dispatch: 'd-01', run: 'r-8f21', name: 'rust-analyzer-proc-macro-srv' },
      { card: 1500, dispatch: 'd-02', run: 'r-8f21', name: 'rust-analyzer-proc-macro-srv' },
    ],
  );
});

test('an emitting layer that supplies an envelope field is refused, and told which one', () => {
  const directory = stateDir();
  const emitter = openSink({ directory, run: 'r-8f21', now: clockOver([AT_14_14]) })
    .emitter({ layer: 'L0', card: 1412 });

  assert.throws(
    () => emitter.emit('survivor.killed', { card: 9999, name: 'rust-analyzer-proc-macro-srv' }),
    /card/,
  );
});

test('an append leaves what is already on disk byte for byte, whoever opened the stream', () => {
  const directory = stateDir();
  const first = openSink({ directory, run: 'r-8f21', now: clockOver([AT_14_14, AT_14_19]) });
  first.emitter({ layer: 'L3', card: 1412 }).emit('pull', { queueDepth: 7 });
  first.emitter({ layer: 'L3', card: 1412 }).emit('pull', { queueDepth: 6 });
  const before = readFileSync(join(directory, 'events.jsonl'));

  // A second run of the engine over a state directory that already holds a stream. Opening it
  // for writing rather than for appending is the defect this watches for, and it would cost
  // every event of the run before.
  const second = openSink({ directory, run: 'r-9a03', now: clockOver([AT_14_19]) });
  second.emitter({ layer: 'L3', card: 1500 }).emit('pull', { queueDepth: 1 });

  const after = readFileSync(join(directory, 'events.jsonl'));
  assert.ok(after.length > before.length, 'the stream did not grow');
  assert.deepEqual(after.subarray(0, before.length), before, 'the bytes already recorded changed');
  assert.deepEqual(readEvents(directory).map((event) => [event.run, event.queueDepth]), [
    ['r-8f21', 7],
    ['r-8f21', 6],
    ['r-9a03', 1],
  ]);
});

// proves R-RECORD-6
test('an event recorded before the writing process is killed is still there afterwards', () => {
  const directory = stateDir();
  // The sink writes synchronously and never flushes a buffer of its own, and this is where
  // that is measured rather than argued: a child records two events and is then killed
  // outright, so nothing it held in memory can reach the stream after the call returned.
  const child = [
    `import { openSink } from ${JSON.stringify(sinkModule)};`,
    `const sink = openSink({ directory: ${JSON.stringify(directory)}, run: 'r-8f21', now: () => ${AT_14_14} });`,
    "const { emit } = sink.emitter({ layer: 'L3', card: 1412 });",
    "emit('pull', { queueDepth: 7 });",
    "emit('pull', { queueDepth: 6 });",
    "process.kill(process.pid, 'SIGKILL');",
  ].join('\n');

  const killed = spawnSync(process.execPath, ['--input-type=module', '-e', child], { encoding: 'utf8' });

  assert.equal(killed.stderr, '', 'the child failed before it was killed');
  assert.notEqual(killed.status, 0, 'the child exited normally, so nothing was killed');
  assert.deepEqual(readEvents(directory).map((event) => event.queueDepth), [7, 6]);
});

test('a reader recovers every event that was emitted, in the order they were emitted', () => {
  const directory = stateDir();
  const emitted = Array.from({ length: 1000 }, (unused, index) => index);
  const sink = openSink({ directory, run: 'r-8f21', now: clockOver(emitted.map(() => AT_14_14)) });
  const { emit } = sink.emitter({ layer: 'L3', card: 1412 });

  for (const queueDepth of emitted) emit('pull', { queueDepth });

  assert.deepEqual(readEvents(directory).map((event) => event.queueDepth), emitted);
});

test('a torn line is refused rather than passed over, and the reader says which line', () => {
  // A newline-terminated malformed line is damage. The reader refuses it rather than returning
  // the events either side as though the record were whole. Bytes after the final newline
  // have not yet become such a line.
  const directory = stateDir();
  openSink({ directory, run: 'r-8f21', now: clockOver([AT_14_14]) })
    .emitter({ layer: 'L3', card: 1412 })
    .emit('pull', { queueDepth: 7 });
  const whole = readFileSync(join(directory, 'events.jsonl'));
  writeFileSync(join(directory, 'events.jsonl'), Buffer.concat([whole.subarray(0, whole.length - 8), Buffer.from('\n')]));

  assert.throws(() => readEvents(directory), /events\.jsonl line 1 is not a recorded event/);
});

test('no layer reaches for the sink: a verb under src/cli/ opens it, and every layer takes it as it is handed', () => {
  // A layer that opened the sink itself would name the state directory and the run, which are
  // the process's to know, and it could write another layer's events. So the verb that owns the
  // process opens it and hands it down, and a layer holds only the emitter it was given.
  // `productionFiles` is the package budget's own walk, so what this reads is what CI charges
  // the budget for rather than a second idea of where production code lives.
  const files = productionFiles(root);
  assert.ok(
    files.some((file) => file.endsWith(join('src', 'observation', 'sink.mjs'))),
    'the walk found no sink, so it would find no caller either',
  );
  const callers = files
    .filter((file) => !['observation', 'cli'].includes(relative(join(root, 'src'), file).split(sep)[0]))
    .filter((file) => readFileSync(file, 'utf8').includes('observation/sink'));
  assert.deepEqual(callers, []);
});

test('the sink refuses to open, or to emit, without an envelope field it cannot invent', () => {
  // Every one of these leaves the field out of the JSON altogether, so the cost of letting it
  // through is a record whose events cannot be put beside each other, discovered by whoever
  // reads it back later.
  const directory = stateDir();
  const now = clockOver([]);
  // The directory is not among them: a sink opened without one holds its events until the verb
  // names it (delta H5).
  assert.throws(() => openSink({ directory, now }), /run/);
  assert.throws(() => openSink({ directory, run: 'r-8f21' }), /now/);

  const sink = openSink({ directory, run: 'r-8f21', now });
  assert.throws(() => sink.emitter({ card: 1412 }), /layer/);
  assert.throws(() => sink.emitter({ layer: 'L3', card: 1412 }).emit(undefined, { queueDepth: 7 }), /event/);
});

/**
 * Run `body` in a child Node process that has imported `openSink`, and report what it left.
 *
 * Standard error is only observable from outside the process that writes it, and a write at exit
 * is only proved whole once the process has gone. The child's working directory and its temp
 * directory are one fresh directory, so a file the sink wrote where no directory was named lands
 * where the test can see it.
 */
function inChild(body) {
  const home = stateDir();
  const script = [
    `import { openSink } from ${JSON.stringify(sinkModule)};`,
    // Touching process.stderr is what every verb that prints does, and it leaves the descriptor
    // non-blocking, where a single write to a full pipe comes back short.
    "process.stderr.write('');",
    body,
  ].join('\n');
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: home,
    env: { ...process.env, TMPDIR: home },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return { ...child, home, left: readdirSync(home, { recursive: true }) };
}

/** Each line of a child's standard error, read back as the event it records. */
const eventsIn = (stderr) => stderr.split('\n').filter((line) => line !== '').map((line) => JSON.parse(line));

test('a sink opened with no state directory accepts events and writes no file anywhere', () => {
  const { status, stderr, left } = inChild([
    `const sink = openSink({ run: 'r-8f21', now: () => ${AT_14_14} });`,
    "sink.emitter({ layer: 'L0', card: 1412 }).emit('survivor.killed', { name: 'git' });",
  ].join('\n'));

  assert.equal(stderr, '', 'the child failed, or wrote before it was ended');
  assert.equal(status, 0);
  assert.deepEqual(left, []);
});

test('emitting to a sink with no state directory yet is never refused, even where nothing could be written', () => {
  // The child's working directory and temp directory refuse every write, so an emit that tried
  // to write anything anywhere it could reach by default would throw.
  const { status, stderr } = inChild([
    "import { chmodSync } from 'node:fs';",
    "chmodSync('.', 0o555);",
    `const sink = openSink({ run: 'r-8f21', now: () => ${AT_14_14} });`,
    "const { emit } = sink.emitter({ layer: 'L0', card: 1412 });",
    "for (let index = 0; index < 1000; index += 1) emit('survivor.killed', { index });",
  ].join('\n'));

  assert.equal(stderr, '');
  assert.equal(status, 0);
});

test('a sink given its state directory late writes what it held there first, in order, ahead of what follows', () => {
  const directory = join(stateDir(), '.rigger');
  const sink = openSink({ run: 'r-8f21', now: clockOver([AT_14_14, AT_14_14, AT_14_19]) });
  const { emit } = sink.emitter({ layer: 'L0' });

  emit('survivor.killed', { name: 'first' });
  emit('survivor.killed', { name: 'second' });
  sink.name(directory);
  emit('survivor.killed', { name: 'third' });

  assert.deepEqual(readEvents(directory).map((event) => event.name), ['first', 'second', 'third']);
});

test('a held event carries the time it was emitted, not the time it was written', () => {
  const directory = stateDir();
  // The clock is wound for the one emit and no more, so a sink that read it again when it wrote
  // the held event fails on the clock before it reaches the assertion.
  const sink = openSink({ run: 'r-8f21', now: clockOver([AT_14_14]) });
  sink.emitter({ layer: 'L0' }).emit('survivor.killed', { name: 'git' });

  sink.name(directory);

  assert.deepEqual(readEvents(directory).map((event) => event.ts), ['2026-09-13T14:14:45.882Z']);
});

test('naming a state directory that refuses writes fails, naming every held event that went unrecorded', () => {
  const directory = stateDir();
  chmodSync(directory, 0o555);
  const sink = openSink({ run: 'r-8f21', now: clockOver([AT_14_14, AT_14_19]) });
  const { emit } = sink.emitter({ layer: 'L0', card: 1412 });
  emit('survivor.killed', { name: 'rust-analyzer-proc-macro-srv' });
  emit('survivor.killed', { name: 'git' });

  assert.throws(() => sink.name(directory), (error) => {
    assert.match(error.message, /"ts":"2026-09-13T14:14:45\.882Z".*"name":"rust-analyzer-proc-macro-srv"/);
    assert.match(error.message, /"ts":"2026-09-13T14:19:03\.005Z".*"name":"git"/);
    assert.match(error.message, /EACCES/);
    return true;
  });
});

test('a sink named a state directory that never records an event creates neither the directory nor a file', () => {
  const parent = stateDir();
  const atOpen = join(parent, 'named-at-open');
  const later = join(parent, 'named-later');

  openSink({ directory: atOpen, run: 'r-8f21', now: clockOver([]) });
  openSink({ run: 'r-8f21', now: clockOver([]) }).name(later);

  assert.deepEqual(readdirSync(parent), []);
});

/** A child's sink, never named, holding two kills. The body goes on from there. */
const holdingTwo = [
  `const sink = openSink({ run: 'r-8f21', now: () => ${AT_14_14} });`,
  "const { emit } = sink.emitter({ layer: 'L0', card: 1412 });",
  "emit('survivor.killed', { name: 'first' });",
  "emit('survivor.killed', { name: 'second' });",
].join('\n');

const HELD_TWO = [
  { ts: '2026-09-13T14:14:45.882Z', run: 'r-8f21', layer: 'L0', event: 'survivor.killed', card: 1412, name: 'first' },
  { ts: '2026-09-13T14:14:45.882Z', run: 'r-8f21', layer: 'L0', event: 'survivor.killed', card: 1412, name: 'second' },
];

test('a sink ended without a state directory writes each held event to standard error, and no file', () => {
  const { status, stderr, left } = inChild(`${holdingTwo}\nsink.end();`);

  assert.equal(status, 0, stderr);
  assert.deepEqual(eventsIn(stderr), HELD_TWO);
  assert.deepEqual(left, []);
});

test('a sink ended twice without a state directory writes nothing more at its second end', () => {
  // The verb and L0's exit cleanup can each end it (ruling 3, §3), so the second is the usual case.
  const { status, stderr } = inChild(`${holdingTwo}\nsink.end();\nsink.end();`);

  assert.equal(status, 0, stderr);
  assert.deepEqual(eventsIn(stderr), HELD_TWO);
});

test('a sink that was given a state directory writes nothing when it is ended', () => {
  const { status, stderr, home } = inChild(`${holdingTwo}\nsink.name('.rigger');\nemit('survivor.killed', { name: 'third' });\nsink.end();`);

  assert.equal(stderr, '');
  assert.equal(status, 0);
  assert.deepEqual(readEvents(join(home, '.rigger')).map((event) => event.name), ['first', 'second', 'third']);
});

test('an event given to an unnamed sink after its end is written to standard error at once', () => {
  // The child is killed outright straight after the emit, so an event the sink kept for a later
  // write never reaches the pipe.
  const { stderr, signal } = inChild([
    holdingTwo,
    'sink.end();',
    "emit('survivor.killed', { name: 'late' });",
    "process.kill(process.pid, 'SIGKILL');",
  ].join('\n'));

  assert.equal(signal, 'SIGKILL', stderr);
  assert.deepEqual(eventsIn(stderr).map((event) => event.name), ['first', 'second', 'late']);
});

test('what an unnamed sink held reaches standard error whole at exit, past a full pipe of 65,536 bytes', () => {
  // A pipe on macOS holds 65,536 bytes. Past that, a write to a non-blocking descriptor comes back
  // short, and the process then exits with the rest unwritten. So the end runs where L0's exit
  // cleanup runs it, in an `exit` listener, and the child leaves through `process.exit`.
  const count = 2000;
  const { status, stderr } = inChild([
    `const sink = openSink({ run: 'r-8f21', now: () => ${AT_14_14} });`,
    "const { emit } = sink.emitter({ layer: 'L0', card: 1412 });",
    `for (let index = 0; index < ${count}; index += 1) emit('survivor.killed', { index, command: 'x'.repeat(100) });`,
    "process.on('exit', () => sink.end());",
    'process.exit(1);',
  ].join('\n'));

  assert.equal(status, 1);
  assert.ok(Buffer.byteLength(stderr) > 65_536, `only ${Buffer.byteLength(stderr)} bytes were written`);
  assert.deepEqual(
    eventsIn(stderr).map((event) => event.index),
    Array.from({ length: count }, (unused, index) => index),
  );
});

/**
 * Runs `body` in a child whose standard error is a FIFO, and answers how it ended, what it wrote
 * to standard output, and what it wrote to standard error. Where `touched` is set, the child first
 * writes nothing to `process.stderr`, as every verb that prints does; otherwise it leaves the
 * descriptor as it inherited it. Nothing reads the FIFO until the child has written `drain` to
 * standard output, if it ever does. The script lives in a scratch directory, so the child is ended
 * at the test's teardown, whether it passed or failed.
 */
async function stuckChild(t, body, { touched = true } = {}) {
  const directory = scratch(t);
  const script = join(directory, 'child.mjs');
  writeFileSync(script, [
    `import { openSink } from ${JSON.stringify(sinkModule)};`,
    "import { existsSync } from 'node:fs';",
    touched ? "process.stderr.write('');" : '',
    body,
  ].join('\n'));
  const { reader, writer } = undrained(t, directory);
  const child = spawn(process.execPath, [script], { cwd: directory, stdio: ['ignore', 'pipe', writer] });
  let stdout = '';
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  let closed = false;
  const ended = once(child, 'close').finally(() => { closed = true; });
  const read = [];
  const chunk = Buffer.alloc(65_536);
  const take = () => {
    for (;;) {
      try {
        const count = readSync(reader, chunk);
        if (count === 0) return;
        read.push(Buffer.from(chunk.subarray(0, count)));
      } catch (error) {
        if (error.code === 'EAGAIN') return;
        throw error;
      }
    }
  };
  // Once the child says `drain`, the test reads the FIFO on every turn until the child has ended,
  // and once more after, for what was left in the pipe. It says `draining` only once its first
  // read has emptied the pipe, so the child's next write finds room.
  while (!closed) {
    if (stdout.includes('drain\n')) {
      take();
      writeFileSync(join(directory, 'draining'), '');
    }
    await turn(t);
  }
  if (stdout.includes('drain\n')) take();
  const [status] = await ended;
  return { status, stdout, stderr: Buffer.concat(read).toString() };
}

/** Lines that open an unnamed sink and give it 2,000 events, some 200,000 bytes, past a full pipe. */
const holdingMany = [
  `const sink = openSink({ run: 'r-8f21', now: () => ${AT_14_14} });`,
  "const { emit } = sink.emitter({ layer: 'L0', card: 1412 });",
  "for (let index = 0; index < 2000; index += 1) emit('survivor.killed', { index, command: 'x'.repeat(100) });",
].join('\n');

/** What the child writes to standard output once it has done `step`: how many milliseconds it took. */
const timed = (step) => ['const began = performance.now();', step, "process.stdout.write(`${performance.now() - began}\\n`);"].join('\n');

/** How far a `heldAtOpen` child's clock jumps: three tenths of the bound. */
const HELD = UNDRAINED_BOUND * 0.3;

/**
 * Lines that move the child's clock `HELD` ms ahead at its next read of `process.stderr`, and at
 * no later one, so the time passes inside the step that opens standard error and nowhere else.
 */
const heldAtOpen = [
  'const real = performance.now.bind(performance);',
  'let ahead = 0;',
  'performance.now = () => real() + ahead;',
  "const opened = Object.getOwnPropertyDescriptor(process, 'stderr');",
  "Object.defineProperty(process, 'stderr', { ...opened, get() {",
  "  Object.defineProperty(process, 'stderr', opened);",
  `  ahead = ${HELD};`,
  '  return opened.get.call(process);',
  '} });',
].join('\n');

/** The milliseconds a `timed` step took, as the child wrote them. */
const tookIn = (stdout) => Number(stdout.split('\n')[0]);

for (const touched of [true, false]) {
  const which = touched ? 'the process has written to' : 'the process never touched';

  test(`given a standard error ${which} that is never drained, a sink ended while it holds more than the pipe holds returns within ${UNDRAINED_BOUND} ms`, { timeout: 30_000 }, async (t) => {
    const { status, stdout } = await stuckChild(t, [holdingMany, timed('sink.end();')].join('\n'), { touched });

    assert.equal(status, 0);
    const took = tookIn(stdout);
    assert.ok(took >= UNDRAINED_BOUND / 2, `the end took ${took} ms, so the pipe never held it and this proves nothing`);
    assert.ok(took <= UNDRAINED_BOUND, `the end took ${took} ms`);
  });

  test(`given a standard error ${which} that is never drained, a sink ended while it holds more than the pipe holds, then given an event, returns from both within ${UNDRAINED_BOUND} ms`, { timeout: 30_000 }, async (t) => {
    const { status, stdout } = await stuckChild(t, [
      holdingMany,
      timed("sink.end();\nemit('survivor.killed', { name: 'late' });"),
    ].join('\n'), { touched });

    assert.equal(status, 0);
    const took = tookIn(stdout);
    assert.ok(took >= UNDRAINED_BOUND / 2, `the end and the event took ${took} ms, so the pipe never held them and this proves nothing`);
    assert.ok(took <= UNDRAINED_BOUND, `the end and the event took ${took} ms`);
  });

  // The time an end spends before its first write counts against the bound. The child's clock
  // jumps `HELD` ms at the end's read of `process.stderr`, standing in for a loaded host holding
  // the process there, as one did for 181.5 ms (#418).
  test(`given a standard error ${which} that is never drained, and ${HELD} ms passing as a sink's end opens it, the end returns within ${UNDRAINED_BOUND} ms`, { timeout: 30_000 }, async (t) => {
    const { status, stdout } = await stuckChild(t, [holdingMany, heldAtOpen, timed('sink.end();')].join('\n'), { touched });

    assert.equal(status, 0);
    const took = tookIn(stdout);
    assert.ok(took >= HELD + UNDRAINED_BOUND / 2, `the end took ${took} ms, so the pipe never held it and this proves nothing`);
    assert.ok(took <= UNDRAINED_BOUND, `the end took ${took} ms`);
  });
}

/** How late each of a `lateWakes` child's pauses ends: a quarter of the bound. */
const LATE = UNDRAINED_BOUND / 4;

/**
 * Lines that move the child's clock `LATE` ms ahead as each `Atomics.wait` returns, so every pause
 * a write takes ends that late, as a loaded host ends a sleep late, and no time passes elsewhere.
 */
const lateWakes = [
  'const real = performance.now.bind(performance);',
  'let ahead = 0;',
  'performance.now = () => real() + ahead;',
  'const wait = Atomics.wait;',
  `Atomics.wait = (...pause) => { const woke = wait(...pause); ahead += ${LATE}; return woke; };`,
].join('\n');

// On a host loaded for the whole of an end, every pause ends late, not only the last, and the
// write has seen how late before it decides whether to begin another. One such end returned
// 1,002.97 ms after its call, at a load of about 118 (#440).
test(`given a standard error the process never touched that is never drained, and every pause a sink's end takes ending ${LATE} ms late, the end returns within ${UNDRAINED_BOUND} ms`, { timeout: 30_000 }, async (t) => {
  const { status, stdout } = await stuckChild(t, [holdingMany, lateWakes, timed('sink.end();')].join('\n'), { touched: false });

  assert.equal(status, 0);
  const took = tookIn(stdout);
  assert.ok(took >= UNDRAINED_BOUND / 2, `the end took ${took} ms, so the pipe never held it and this proves nothing`);
  assert.ok(took <= UNDRAINED_BOUND, `the end took ${took} ms`);
});

/** How far into its first pause's wait a `lateAtEnd` child's late pause begins: 850 ms. */
const AT_END = UNDRAINED_BOUND * 0.85;

/**
 * Lines that move the child's clock `LATE` ms ahead as the first `Atomics.wait` to begin `AT_END`
 * ms or more after the first one returns, so that pause alone ends late, as a host that holds the
 * process once, near the end of a wait, ends it, and every pause before it ends on time.
 */
const lateAtEnd = [
  'const real = performance.now.bind(performance);',
  'let ahead = 0;',
  'let first;',
  'let held = false;',
  'performance.now = () => real() + ahead;',
  'const wait = Atomics.wait;',
  'Atomics.wait = (...pause) => {',
  '  const began = performance.now();',
  '  first ??= began;',
  '  const woke = wait(...pause);',
  `  if (!held && began - first >= ${AT_END}) { held = true; ahead += ${LATE}; }`,
  '  return woke;',
  '};',
].join('\n');

// A host can hold the process once, in the last pause, when no pause before it ran late, so the
// write has nothing to see it coming by. It returns within the bound only where it stopped waiting
// with that much of the bound still in hand.
test(`given a standard error the process never touched that is never drained, and the one pause a sink's end begins ${AT_END} ms into its wait ending ${LATE} ms late, the end returns within ${UNDRAINED_BOUND} ms`, { timeout: 30_000 }, async (t) => {
  const { status, stdout } = await stuckChild(t, [holdingMany, lateAtEnd, timed('sink.end();')].join('\n'), { touched: false });

  assert.equal(status, 0);
  const took = tookIn(stdout);
  assert.ok(took >= UNDRAINED_BOUND / 2, `the end took ${took} ms, so the pipe never held it and this proves nothing`);
  assert.ok(took <= UNDRAINED_BOUND, `the end took ${took} ms`);
});

test('a reader that drains again after a write gave up on it gets every byte of a later write', { timeout: 30_000 }, async (t) => {
  // The first sink's end gives up on the undrained FIFO. The test then drains it, and a second
  // sink, holding as much, is ended once the test is reading.
  const { status, stdout, stderr } = await stuckChild(t, [
    holdingMany,
    timed('sink.end();'),
    `const second = openSink({ run: 'r-8f21', now: () => ${AT_14_14} });`,
    "const late = second.emitter({ layer: 'L0', card: 1412 });",
    "for (let index = 0; index < 2000; index += 1) late.emit('survivor.killed', { second: index, command: 'x'.repeat(100) });",
    "process.stdout.write('drain\\n');",
    "while (!existsSync('draining')) await new Promise((resolve) => setImmediate(resolve));",
    'second.end();',
  ].join('\n'));

  assert.equal(status, 0);
  assert.ok(tookIn(stdout) >= UNDRAINED_BOUND / 2, 'the first end did not wait on the pipe, so it never gave up and this proves nothing');
  // The first end's output stops wherever it gave up, which can be inside a line, so the second
  // sink's events are found by their own field rather than line by line.
  const seconds = [...stderr.matchAll(/"second":(\d+),/g)].map(([, index]) => Number(index));
  assert.deepEqual(seconds, Array.from({ length: 2000 }, (unused, index) => index));
});

/** A verb-shaped writer, controlled outside the state directory and cleaned up by its recorded pid. */
async function verbWriter(t, options) {
  const home = temporaryDirectory('rigger-record-writer-', { context: t });
  const script = join(home, 'writer.mjs');
  writeFileSync(script, String.raw`// ABOUTME: Appends exact-sized events in a separate verb-shaped process.
import { openSink } from ${JSON.stringify(sinkModule)};
import { existsSync } from 'node:fs';
const { directory, run, size, count, report, go, onward } = JSON.parse(process.argv[2]);
const sink = openSink({ run, now: () => 0 });
sink.name(directory);
const { emit } = sink.emitter({ layer: 'L3', card: 1298, dispatch: 'd-' + run });
async function afterFile(path) {
  // A signal is persistent state; recheck it without depending on a directory notification.
  while (!existsSync(path)) await new Promise((resolve) => setImmediate(resolve));
}
const starting = afterFile(go);
process.send({ kind: 'ready' });
await starting;
let first;
for (let index = 0; count === null || index < count; index += 1) {
  // The documented envelope fixes the padding; the parent independently checks actual bytes.
  const empty = { ts: '1970-01-01T00:00:00.000Z', run, layer: 'L3', event: 'integrity',
    card: 1298, dispatch: 'd-' + run, index, payload: '' };
  const payload = 'x'.repeat(size - Buffer.byteLength(JSON.stringify(empty) + '\n'));
  // A rendezvous precedes the measured continuation, so it cannot force overlap.
  if (index === (onward ? 1 : 0)) first = process.hrtime.bigint();
  emit('integrity', { index, payload });
  if (index === 0 && onward) {
    // Both emit-0 calls return before the measured continuation begins.
    const continuing = afterFile(onward);
    process.send({ kind: 'first-returned' });
    await continuing;
  }
  if (report) await new Promise((resolve, reject) => {
    process.stdout.write(String(index) + '\n', (error) => error ? reject(error) : resolve());
  });
}
const last = process.hrtime.bigint();
process.send({ kind: 'done', first: String(first), last: String(last) }, () => process.disconnect());
`);
  const child = spawn(process.execPath, [...(options.execArgv ?? []), script, JSON.stringify(options)], {
    cwd: home, env: { ...process.env, TMPDIR: home }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const pid = child.pid;
  const messages = [];
  let output = '';
  let error = '';
  let closed = false;
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { error += chunk; });
  child.on('message', (message) => messages.push(message));
  const ended = once(child, 'close').then((result) => { closed = true; return result; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      try { process.kill(pid, 'SIGKILL'); } catch (failure) { if (failure.code !== 'ESRCH') throw failure; }
    }
    await ended;
  });
  assert.ok(Number.isSafeInteger(pid), 'the writer must have a recorded pid');
  t.diagnostic(`writer ${options.run} pid ${pid}`);
  await until(() => closed || messages.some(({ kind }) => kind === 'ready'), t);
  assert.ok(messages.some(({ kind }) => kind === 'ready'), `the writer must be ready: ${error}`);
  return { pid, child, ended, messages, output: () => output, error: () => error };
}

/** A completed writer proves that each synchronous emit returned. */
async function written(writer) {
  const [code, signal] = await writer.ended;
  assert.equal(code, 0, writer.error());
  assert.equal(signal, null);
  assert.equal(writer.error(), '');
  const done = writer.messages.find(({ kind }) => kind === 'done');
  assert.ok(done, 'the writer must report its first and last emit times');
  return done;
}

/** Independent envelope, sequence and whole-payload assertions for one process's events. */
function assertWriterEvents(events, run, size, indices) {
  const own = events.filter((event) => event.run === run);
  assert.deepEqual(own.map(({ index }) => index), indices, `every ${run} event must remain in its own emit order`);
  for (const event of own) {
    const { payload, ...envelope } = event;
    assert.deepEqual(envelope, { ts: '1970-01-01T00:00:00.000Z', run, layer: 'L3',
      event: 'integrity', card: 1298, dispatch: 'd-' + run, index: event.index });
    assert.equal(typeof payload, 'string');
    assert.ok(/^x+$/.test(payload), 'every payload must remain whole');
    assert.equal(Buffer.byteLength(JSON.stringify(event) + '\n'), size, 'each actual event must have the required line size');
  }
}

// OS behaviour: a later process must open and append without replacing the earlier process's bytes.
// proves R-RECORD-5
test('R4: a later verb process leaves every earlier byte unchanged', { timeout: 60_000 }, async (t) => {
  const directory = join(stateDir(), '.rigger');
  const control = temporaryDirectory('rigger-record-control-', { context: t });
  const first = await verbWriter(t, { directory, run: 'A', size: 200, count: 2, go: join(control, 'first') });
  writeFileSync(join(control, 'first'), '');
  await written(first);
  const before = readFileSync(join(directory, 'events.jsonl'));

  const second = await verbWriter(t, { directory, run: 'B', size: 200, count: 2, go: join(control, 'second') });
  writeFileSync(join(control, 'second'), '');
  await written(second);

  const after = readFileSync(join(directory, 'events.jsonl'));
  assert.ok(after.length > before.length, 'a later process must grow the record');
  assert.deepEqual(after.subarray(0, before.length), before, 'every earlier process byte must remain unchanged');
  let events;
  assert.doesNotThrow(() => { events = readEvents(directory); }, 'both processes must leave whole readable events');
  assert.deepEqual(events.map(({ run }) => run), ['A', 'A', 'B', 'B']);
  assertWriterEvents(events, 'A', 200, [0, 1]);
  assertWriterEvents(events, 'B', 200, [0, 1]);
  assert.deepEqual(readdirSync(directory), ['events.jsonl']);
});

// OS behaviour: separately opened writers must preserve each ordering at both physical line sizes.
// proves R-RECORD-6
test('I1 I2: ordered verb processes preserve both whole lines at 200 bytes and 1 MiB', { timeout: 60_000 }, async (t) => {
  for (const size of [200, 1_048_576]) for (const runs of [['A', 'B'], ['B', 'A']]) {
    await t.test(`${size} bytes, ${runs.join(' then ')}`, async (t) => {
      const directory = join(stateDir(), '.rigger');
      const control = temporaryDirectory('rigger-record-control-', { context: t });
      const first = await verbWriter(t, { directory, run: runs[0], size, count: 1, go: join(control, 'first') });
      const second = await verbWriter(t, { directory, run: runs[1], size, count: 1, go: join(control, 'second') });
      writeFileSync(join(control, 'first'), '');
      const firstWindow = await written(first);
      writeFileSync(join(control, 'second'), '');
      const secondWindow = await written(second);

      assert.ok(BigInt(firstWindow.last) < BigInt(secondWindow.first), 'the first append must finish before the second starts');
      assert.equal(statSync(join(directory, 'events.jsonl')).size, 2 * size, 'both exact-sized lines must be present');
      let events;
      assert.doesNotThrow(() => { events = readEvents(directory); }, 'both lines must remain whole');
      assert.deepEqual(events.map(({ run }) => run), runs);
      assertWriterEvents(events, 'A', size, [0]);
      assertWriterEvents(events, 'B', size, [0]);
      t.diagnostic(`${runs.join(' then ')}; line bytes ${size}; first ${firstWindow.first}..${firstWindow.last}; second ${secondWindow.first}..${secondWindow.last}`);
    });
  }
});

// OS behaviour: the running writer never waits for the parent to choose an internal kill point.
// proves R-RECORD-6
test('R7: SIGKILL during a running writer preserves its reported returns and every restarted event', { timeout: 60_000 }, async (t) => {
  const observer = join(temporaryDirectory('rigger-record-observer-', { context: t }), 'observer.mjs');
  writeFileSync(observer, String.raw`// ABOUTME: Withholds directory notifications and observes returned emits on the child's IPC channel.
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';
// A file's presence must release the writer even when its directory notification is lost.
fs.watch = () => Object.assign(new EventEmitter(), { close() {} });
syncBuiltinESMExports();
let reported = -1;
let observedSignal;
let announced = false;
const write = process.stdout.write.bind(process.stdout);
process.stdout.write = (chunk, ...args) => {
  if (typeof chunk === 'string' && /^\d+\n$/.test(chunk)) {
    reported = Number(chunk.trim());
    // The free-running writer need not service another IPC read before its parent's kill.
    if (observedSignal && !announced) {
      announced = true;
      process.send({ kind: 'signal-observed', phase: 'after', present: fs.existsSync(observedSignal), reported });
    }
  }
  return write(chunk, ...args);
};
process.on('message', (message) => {
  if (message.kind !== 'observe-signal') return;
  observedSignal = message.path;
  // Cross a check phase so a queued predicate check and its continuation can run before observation.
  setImmediate(() => setImmediate(() => {
    process.send({ kind: 'signal-observed', phase: message.phase, present: fs.existsSync(message.path), reported });
  }));
});
`);
  for (const released of ['start', 'continuation']) {
    await t.test(`${released} signal without directory notifications`, async (t) => {
      const directory = join(stateDir(), '.rigger');
      const control = temporaryDirectory('rigger-record-control-', { context: t });
      const go = join(control, 'first');
      const onward = join(control, 'continue');
      const signalPath = released === 'start' ? go : onward;
      writeFileSync(released === 'start' ? onward : go, '');
      const writer = await verbWriter(t, { directory, run: 'A', size: 200, count: null,
        report: true, go, onward, execArgv: ['--import', pathToFileURL(observer).href] });
      if (released === 'continuation') {
        await until(() => writer.messages.some(({ kind }) => kind === 'first-returned'), t);
      }
      const observe = async (phase) => {
        writer.child.send({ kind: 'observe-signal', path: signalPath, phase });
        await until(() => writer.messages.some((message) => message.kind === 'signal-observed' && message.phase === phase), t);
        return writer.messages.find((message) => message.kind === 'signal-observed' && message.phase === phase);
      };
      const waiting = await observe('before');
      assert.equal(waiting.present, false, 'the release file must not exist before the signal');
      assert.equal(waiting.reported, -1, `${released} signal must hold the writer until its file exists`);
      writeFileSync(signalPath, '');
      const observed = await observe('after');
      assert.equal(observed.present, true, 'the writer must see its persisted signal');
      assert.ok(observed.reported >= 0,
        `${released} signal must release a ready writer without a filesystem notification`);
      t.diagnostic(`${released} signal present; last reported emit ${observed.reported}; directory notifications withheld`);
      await until(() => writer.output().split('\n').length > 32, t);
      assert.equal(writer.child.exitCode, null, 'the writer must still be running at the kill');
      process.kill(writer.pid, 'SIGKILL');
      const [code, signal] = await writer.ended;
      assert.equal(code, null);
      assert.equal(signal, 'SIGKILL');
      assert.equal(writer.error(), '');
      // A kill may interrupt the report following the last returned emit. Only a complete report
      // establishes that return; the next emit cannot start until that report's write completes.
      const reports = writer.output().slice(0, writer.output().lastIndexOf('\n') + 1);
      const returned = reports.trimEnd().split('\n').map(Number);
      assert.deepEqual(returned, Array.from({ length: returned.length }, (_, index) => index));
      const later = await verbWriter(t, { directory, run: 'B', size: 200, count: 2, go: join(control, 'second') });
      writeFileSync(join(control, 'second'), '');
      await written(later);

      let events;
      assert.doesNotThrow(() => { events = readEvents(directory); }, 'returned emits and the restarted writer must remain readable');
      const killed = events.filter(({ run }) => run === 'A');
      assert.ok(killed.length >= returned.length, 'every reported return must be found');
      assert.ok(killed.length <= returned.length + 1, 'at most one emit may have returned without its report');
      assert.deepEqual(killed.slice(0, returned.length).map(({ index }) => index), returned);
      assertWriterEvents(events, 'A', 200, Array.from({ length: killed.length }, (_, index) => index));
      assertWriterEvents(events, 'B', 200, [0, 1]);
      assert.deepEqual(events.map(({ run }) => run), [...Array(killed.length).fill('A'), 'B', 'B']);
      t.diagnostic(`SIGKILL pid ${writer.pid}; reported ${returned.length}; recovered ${killed.length}; restarted 2`);
    });
  }
});

/** Two live processes begin on one shared file signal, then each returns from 1000 emits. */
async function concurrentWriters(t, size) {
  const directory = join(stateDir(), '.rigger');
  const control = temporaryDirectory('rigger-record-control-', { context: t });
  const go = join(control, 'start');
  const onward = join(control, 'continue');
  const a = await verbWriter(t, { directory, run: 'A', size, count: 1000, go, onward });
  const b = await verbWriter(t, { directory, run: 'B', size, count: 1000, go, onward });
  assert.notEqual(a.pid, b.pid, 'both writers must be separate live processes');
  writeFileSync(go, '');
  await until(() => a.messages.some(({ kind }) => kind === 'first-returned')
    && b.messages.some(({ kind }) => kind === 'first-returned'), t);
  writeFileSync(onward, '');
  const [aWindow, bWindow] = await Promise.all([written(a), written(b)]);

  const bytes = statSync(join(directory, 'events.jsonl')).size;
  t.diagnostic(`I4 line bytes ${size}; stream bytes ${bytes}; measured emits 1..999; A ${aWindow.first}..${aWindow.last}; B ${bWindow.first}..${bWindow.last}`);
  assert.equal(bytes, 2000 * size, 'all exact-sized event lines must reach the shared stream');
  assert.ok(BigInt(aWindow.first) < BigInt(bWindow.last) && BigInt(bWindow.first) < BigInt(aWindow.last),
    'the two measured emit windows must overlap');
  let events;
  assert.doesNotThrow(() => { events = readEvents(directory); }, 'every complete event from both writers must be readable');
  assert.equal(events.length, 2000, 'every emitted event must be found exactly once');
  t.diagnostic('I4 run switches: ' + events.slice(1).filter(({ run }, index) => run !== events[index].run).length);
  const indices = Array.from({ length: 1000 }, (_, index) => index);
  assertWriterEvents(events, 'A', size, indices);
  assertWriterEvents(events, 'B', size, indices);
  assert.deepEqual(readdirSync(directory), ['events.jsonl']);
}

// OS behaviour: shared-file appends and independently measured process windows need real processes.
// proves R-RECORD-6
test('I4: concurrent verb processes preserve 1000 whole 200-byte events each', { timeout: 180_000 }, async (t) => {
  await concurrentWriters(t, 200);
});

// OS behaviour: the large-line case measures real shared-file writes and reads the full resulting stream.
// proves R-RECORD-6
test('I4: concurrent verb processes preserve 1000 whole 1 MiB events each', { timeout: 180_000 }, async (t) => {
  await concurrentWriters(t, 1_048_576);
});
