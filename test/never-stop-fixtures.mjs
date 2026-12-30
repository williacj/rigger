// ABOUTME: Share the real containment harness between controlled observations and native process tests.

import assert from 'node:assert/strict';
import { fakeHost } from './fake-host.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { LSOF, PS } from '../src/substrate/process.mjs';
import { TAIL, alive, fixture, holdFile, holding, leave, processState, read, shellQuote } from './process-fixtures.mjs';
import { BACKSTOP } from './process-fixtures.mjs';
import { ended } from './process-fixtures.mjs';
import { warmed } from './process-fixtures.mjs';
import { signalStandIn } from './signal-stand-in.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { prepareSighting, sightingPs } from './census-sightings.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { chmodSync, closeSync, cpSync, lstatSync, openSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { symlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { running } from './process-fixtures.mjs';
import { appendFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { constants as traceFiles, fstatSync } from 'node:fs';

// Bounds on the tests alone, so that a call which never settles fails here rather than holding
// the suite: nothing waits on them when the call settles. The longer is for a call that waits out
// `KILL_BOUND`.
const { 20_000: SETTLES_WITHIN, 60_000: OUTLASTS_KILL_BOUND } = BOUNDS;

/** The exit cleanup's own bound in these tests: the read timeout its caller gives the call. */
const CLEANUP_BOUND = 1_000;

/**
 * The exit cells whose ordinary test may take a traced real-deadline cutoff in place of its
 * answered scenario, as owner ruling O268 allows, and the state that carries that branch: forcing
 * for a controlled cell, the controlled tests that require an answered confirmation, each exit's
 * classification, and the result of each exit that took the cutoff.
 */
const CUTOFF_CELLS = ['U1', 'U2', 'C1', 'C2', 'B', 'A', 'X'];

const exitForcings = new WeakMap();

const exitAnswerRequired = new WeakSet();

const exitResults = new WeakMap();

const exitCutoffs = new Set();

/** The pid a fixture in `directory` wrote to `<name>.pid`, or nothing before it has. */
const pidIn = (directory, name) => (existsSync(join(directory, `${name}.pid`)) ? Number(read(directory, `${name}.pid`)) : undefined);

/**
 * A command that writes its pid, its group's id, to `$here/group.pid`, leaves two `tail`s in its
 * group, `one` and `two`, and marks `$here/up`. Normally it waits for release or a kill.
 * Only the two-tail census exit awaits a kill unconditionally. Open both ends after
 * starting the tails so the shell alone owns the unlinked FIFO.
 */
const holdingTwo = (directory, { park = false } = {}) => fixture(directory, 'command', [
  'echo $$ > "$here/group.pid"',
  leave(TAIL, 'one'),
  leave(TAIL, 'two'),
  ...(park ? [
    '/usr/bin/mkfifo "$here/park" || exit 1',
    'exec 8<> "$here/park" || exit 1',
    '/bin/rm "$here/park" || exit 1',
  ] : []),
  ': > "$here/up"',
  park ? 'IFS= read -r unused <&8' : 'while [ ! -f "$here/release" ]; do :; done',
].join('\n'));

/**
 * A signal call for a test in `directory`: `signalStandIn`'s, with the pid `$here/<refused>.pid`
 * names refused, the one `$here/<unkept>.pid` names unkept, and the one `$here/<flickers>.pid` names
 * flickering, each once it is there, the time of
 * its first kill of a group in `first.at`, and `killedAt(target)`, when it first sent `target` the
 * kill, or nothing where it never did.
 */
function standIn(directory, { refused, unkept, flickers, outlasts, pairs = [] } = {}) {
  const first = {};
  const kills = new Map();
  const kill = signalStandIn({ pairs, refused: () => refused && pidIn(directory, refused), unkept: () => unkept && pidIn(directory, unkept), flickers: () => flickers && pidIn(directory, flickers), outlasts: () => outlasts && pidIn(directory, outlasts) });
  return {
    pairs,
    first,
    killedAt: (target) => kills.get(target),
    kill: (target, name) => {
      if (name === 'SIGKILL' && !kills.has(target)) kills.set(target, Date.now());
      if (target < 0 && name === 'SIGKILL') first.at ??= Date.now();
      return kill(target, name);
    },
  };
}

/**
 * A Node process of its own, whose arguments are a scratch directory and a JSON object of options:
 * it starts `$here/command` through L0's adapter with the `ps` stand-in `ps` names where it names
 * one, the `lsof` stand-in `lsof` names where it names one, read timeout `readTimeout`, dispatch
 * directory `directory` where given, and `signalStandIn`'s
 * signal call refusing `refused` and leaving `unkept`, as `standIn` does. It appends each `L0`
 * event, and each signal sent, to `events` and `pairs` as lines of JSON. Where `hangAfter` names a
 * pid file, or `group` for `group.pid`'s group, it marks `hang` as it first sends that target the
 * kill, so that `hanging`'s reads hang from then on. `flickers` names a pid file whose pid
 * flickers, as `signalStandIn` has it. The step it hands the adapter for the exit writes how the
 * command ended to `ending` as JSON. It waits until the command
 * marks `up`, then exits 0 while the call is still running, so its exit cleanup ends the group.
 */
const CALLER = [
  `import { runCommand } from ${JSON.stringify(new URL('../src/substrate/process.mjs', import.meta.url).href)};`,
  `import { realHost } from ${JSON.stringify(new URL('../src/substrate/host.mjs', import.meta.url).href)};`,
  `import { signalStandIn } from ${JSON.stringify(new URL('./signal-stand-in.mjs', import.meta.url).href)};`,
  `import { prepareSighting } from ${JSON.stringify(new URL('./census-sightings.mjs', import.meta.url).href)};`,
  "import { appendFileSync, existsSync, readFileSync } from 'node:fs';",
  "import { mkdirSync as sightingMkdir, writeFileSync as sightingWrite } from 'node:fs';",
  "import { createHash as sightingHash } from 'node:crypto';",
  "import child from 'node:child_process';",
  "import { syncBuiltinESMExports as syncPostKillBuiltinESMExports } from 'node:module';",
  "import { join } from 'node:path';",
  'const here = process.argv[2];',
  'const options = JSON.parse(process.argv[3]);',
  "if (process.env.C615_SIGHTING_EVIDENCE_ROOT && options.ps === 'ps-sighted') {",
  "  const reads = join(here, 'sighting-reads'); sightingMkdir(reads, { mode: 0o700 });",
  "  const attempt = readFileSync(join(here, 'sighting-attempt'), 'utf8');",
  "  const originalRead = child.spawnSync; let serial = 0;",
  "  const note = (row) => { try { appendFileSync(join(reads, 'trace.jsonl'), JSON.stringify({ attempt, ...row }) + '\\n'); } catch {} };",
  "  const encode = (value) => typeof value === 'number' && !Number.isFinite(value) ? { type: 'number', value: String(value) } : value === undefined ? { type: 'undefined' } : value;",
  "  const stream = (result, name, id) => { const present = Object.hasOwn(result, name); const value = result[name]; const type = !present ? 'absent' : value === null ? 'null' : typeof value; if (type !== 'string') return { present, type, file: null }; const file = `${id}.${name}.utf8`; const bytes = Buffer.from(value, 'utf8'); sightingWrite(join(reads, file), bytes, { flag: 'wx', mode: 0o600 }); return { present, type, file, bytes: bytes.length, sha256: sightingHash('sha256').update(bytes).digest('hex') }; };",
  "  child.spawnSync = function observedSighting(tool, argv, settings) {",
  "    if (tool !== join(here, 'ps-sighted')) return originalRead.apply(this, arguments);",
  "    const id = `r${String(++serial).padStart(6, '0')}`; const startedNs = process.hrtime.bigint().toString();",
  "    try { note({ kind: 'start', id, startedNs, tool, argv, options: Object.fromEntries(Object.entries(settings ?? {}).map(([key, value]) => [key, encode(value)])), remainingMs: settings?.timeout, callerExitMarked: existsSync(join(here, 'exiting')) }); } catch { note({ kind: 'observer-error', id, stage: 'start' }); }",
  "    let result; try { result = originalRead.apply(this, arguments); } catch (error) { note({ kind: 'threw', id, endedNs: process.hrtime.bigint().toString(), error: { name: error.name, message: error.message, code: error.code ?? null } }); throw error; }",
  "    try { note({ kind: 'end', id, endedNs: process.hrtime.bigint().toString(), status: encode(result.status), signal: encode(result.signal), error: result.error ? { name: result.error.name, message: result.error.message, code: result.error.code ?? null, errno: result.error.errno ?? null, syscall: result.error.syscall ?? null, path: result.error.path ?? null, spawnargs: result.error.spawnargs ?? null } : null, returnedStreams: result.error || result.signal ? 'partial-possible' : 'settled-return', stdout: stream(result, 'stdout', id), stderr: stream(result, 'stderr', id) }); } catch (error) { note({ kind: 'observer-error', id, stage: 'return', code: error.code ?? error.name }); }",
  "    return result;",
  "  };",
  "  syncPostKillBuiltinESMExports();",
  "}",
  "globalThis.trace = (operation, fields = {}) => { if (options.postKillTrace) appendFileSync(join(here, 'post-kill-trace'), `${JSON.stringify({ at: new Date().getTime(), operation, ...fields })}\\n`); };",
  "if (options.postKillTrace) {",
  "  const originalRead = child.spawnSync;",
  "  child.spawnSync = function observedRead(tool, argv, settings) {",
  "    const named = existsSync(join(here, 'hang')) && (tool === join(here, options.ps) || tool === join(here, options.lsof));",
  "    const which = tool === join(here, options.ps) ? 'ps' : 'lsof';",
  "    if (named) trace('read-start', { tool: which, argv, timeout: settings?.timeout });",
  "    try {",
  "      const result = originalRead.apply(this, arguments);",
  "      if (named) trace('read-end', { tool: which, argv, status: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr, error: result.error?.code ?? null });",
  "      return result;",
  "    } catch (error) {",
  "      if (named) trace('read-threw', { tool: which, argv, code: error.code ?? null });",
  "      throw error;",
  "    }",
  "  };",
  "  syncPostKillBuiltinESMExports();",
  "}",
  "if (options.postKillCut) { const realNow = Date.now; let held; Date.now = () => { if (!existsSync(join(here, 'hang'))) return realNow(); held ??= realNow(); const caller = new Error().stack?.split('\\n').find((line) => line.includes('at readingNow (') || line.includes('at reaped (')) ?? ''; if (caller.includes('at readingNow (') && existsSync(join(here, 'clock-cut'))) { appendFileSync(join(here, 'clock-jumps'), 'J'); return held + 20_000; } return held; }; }",
  "if (options.postKillTerminal) { const realNow = Date.now; let held; Date.now = () => { if (!existsSync(join(here, 'hang'))) return realNow(); held ??= realNow(); const caller = new Error().stack?.split('\\n').find((line) => line.includes('at readingNow (') || line.includes('at reaped (')) ?? ''; if (caller.includes('at reaped (') && existsSync(join(here, 'clock-cut'))) { appendFileSync(join(here, 'clock-terminal'), 'T'); trace('terminal-live', { logical: held + options.readTimeout }); return held + options.readTimeout; } return held; }; }",
  "if (options.postKillTrace) {",
  "  const underlyingNow = Date.now; let began; let killedAt; let held;",
  "  Date.now = () => {",
  "    const stack = new Error().stack?.split('\\n') ?? [];",
  "    const plainFailures = !options.postKillCut && !options.postKillTerminal;",
  "    if (plainFailures && existsSync(join(here, 'hang'))) held ??= underlyingNow();",
  "    const afterLaterFailure = plainFailures && held !== undefined && existsSync(join(here, 'state-count')) && Number(readFileSync(join(here, 'state-count'), 'utf8')) >= 2 && stack[2]?.includes('at readingNow (');",
  "    const now = afterLaterFailure ? held + 20_000 : held ?? underlyingNow();",
  "    if (afterLaterFailure) appendFileSync(join(here, 'clock-jumps'), 'J');",
  "    if (stack[2]?.includes('at sweptNow (') && began === undefined) { began = now; trace('census-bound', { logical: now, remaining: options.readTimeout }); }",
  "    if (stack[2]?.includes('at sweeping (') && existsSync(join(here, 'hang')) && killedAt === undefined) { killedAt = now; trace('kill-clock', { logical: now }); }",
  "    if (stack[2]?.includes('at readingNow (') && existsSync(join(here, 'hang'))) { const wait = existsSync(join(here, 'post-kill-listing')); trace('read-boundary', { logical: now, phase: wait ? 'wait' : 'census', remaining: (wait ? killedAt : began) + options.readTimeout - now }); }",
  "    return now;",
  "  };",
  "}",
  "if (options.censusElapsed) { const realNow = Date.now; Date.now = () => { const caller = new Error().stack?.split('\\n')[2] ?? ''; if (!globalThis.censusCut && caller.includes('at sweptNow (')) { globalThis.censusCut = true; appendFileSync(join(here, 'census-clock-cut'), 'C'); return realNow() - options.censusElapsed; } return realNow(); }; }",
  "const pidIn = (name) => (name && existsSync(join(here, `${name}.pid`)) ? Number(readFileSync(join(here, `${name}.pid`), 'utf8')) : undefined);",
  'const signalled = signalStandIn({ refused: () => pidIn(options.refused), unkept: () => pidIn(options.unkept), flickers: () => pidIn(options.flickers), outlasts: () => pidIn(options.outlasts) });',
  "const hangs = () => (options.hangAfter === 'group' ? -pidIn('group') : pidIn(options.hangAfter));",
  "const kill = (target, name) => { appendFileSync(join(here, 'pairs'), `${JSON.stringify([target, name, Date.now()])}\\n`); if (name === 'SIGKILL' && options.hangAfter && target === hangs()) { appendFileSync(join(here, 'hang'), ''); trace('named-kill', { target }); } if (options.postKillTrace) { try { const answer = signalled(target, name); if (name === 0) trace('signal-0', { target, answer: 'yes' }); return answer; } catch (error) { if (name === 0) trace('signal-0', { target, answer: error.code ?? error.message }); throw error; } } return signalled(target, name); };",
  "const emitter = { emit: (event, fields) => { appendFileSync(join(here, 'events'), `${JSON.stringify({ event, ...fields })}\\n`); trace('event', { event, ...fields }); } };",
  "const onExit = (group, ending) => appendFileSync(join(here, 'ending'), JSON.stringify(ending));",
  "if (options.ps === 'ps-sighted') {",
  "  const exitTrace = join(here, 'exit-trace.jsonl');",
  "  const exitPlan = existsSync(join(here, 'exit-forcing.json')) ? JSON.parse(readFileSync(join(here, 'exit-forcing.json'), 'utf8')) : { signals: [] };",
  "  let exitSeq = 0;",
  "  const exitNote = (row) => appendFileSync(exitTrace, JSON.stringify({ seq: ++exitSeq, ns: process.hrtime.bigint().toString(), ...row }) + '\\n');",
  "  const exitFrames = ['within', 'readingNow', 'runNow', 'census', 'beforeKill', 'emptied'];",
  "  const exitCounts = new Map(); let exitStep = 0; const exitClock = Date.now;",
  "  Date.now = () => {",
  "    const caller = new Error().stack?.split('\\n')[2] ?? '';",
  "    const frame = exitFrames.find((name) => caller.includes(`at ${name} (`));",
  "    if (frame === undefined) return exitClock();",
  "    if (frame === 'within') exitStep += 1;",
  "    const key = `${exitStep}:${frame}`; const nth = (exitCounts.get(key) ?? 0) + 1; exitCounts.set(key, nth);",
  "    const at = exitClock();",
  "    exitNote({ kind: 'clock', step: exitStep, frame, nth, at });",
  "    return at;",
  "  };",
  "  const exitSpawn = child.spawnSync;",
  "  child.spawnSync = function exitObservedRead(tool, argv, settings) {",
  "    if (tool !== join(here, 'ps-sighted')) return exitSpawn.apply(this, arguments);",
  "    exitNote({ kind: 'spawn', argv, timeout: settings?.timeout ?? null });",
  "    let result;",
  "    try { result = exitSpawn.apply(this, arguments); } catch (error) { exitNote({ kind: 'threw', code: error.code ?? null, message: error.message }); throw error; }",
  "    exitNote({ kind: 'returned', status: result.status, signal: result.signal, error: result.error?.code ?? null, stdout: typeof result.stdout === 'string' ? result.stdout : null, stderr: typeof result.stderr === 'string' ? result.stderr : null });",
  "    return result;",
  "  };",
  "  syncPostKillBuiltinESMExports();",
  "  const exitSignal = process.kill; const exitSignals = new Map();",
  "  process.kill = function exitObservedSignal(target, name) {",
  "    const key = `${exitStep}:${target}:${name}`; const nth = (exitSignals.get(key) ?? 0) + 1; exitSignals.set(key, nth);",
  "    const fault = exitPlan.signals.find((rule) => rule.step === exitStep && rule.name === name && rule.nth === nth && target === -Number(readFileSync(join(here, 'group.pid'), 'utf8')));",
  "    try {",
  "      if (fault) throw Object.assign(new Error(`kill ${fault.code}`), { code: fault.code, syscall: 'kill' });",
  "      const answer = exitSignal.apply(process, arguments);",
  "      exitNote({ kind: 'signal', target, name, ok: true });",
  "      return answer;",
  "    } catch (error) { exitNote({ kind: 'signal', target, name, ok: false, code: error.code ?? null, message: error.message, forced: Boolean(fault) }); throw error; }",
  "  };",
  "}",
  "runCommand({ command: join(here, 'command'), args: [], cwd: here, env: {}, timeout: 600_000, emitter, host: { ...realHost, signal: kill, ps: options.ps ? join(here, options.ps) : realHost.ps, lsof: options.lsof ? join(here, options.lsof) : realHost.lsof }, onExit, readTimeout: options.readTimeout, directory: options.directory });",
  "while (!existsSync(join(here, 'up'))) await new Promise((resolve) => setImmediate(resolve));",
  "prepareSighting(here);",
  "appendFileSync(join(here, 'exiting'), String(Date.now()));",
  'process.exit(0);',
].join('\n');

const sightingEvidenceRoot = () => process.env.C615_SIGHTING_EVIDENCE_ROOT ?? process.env.C615_EVIDENCE_ROOT;

const sightingAttempts = new Map();

const sightingRootFaults = new Map();

const hostTestFile = fileURLToPath(new URL('./never-stop.test.mjs', import.meta.url));
const sightingSource = createHash('sha256').update(readFileSync(hostTestFile)).digest('hex');

/** One private writer namespace; fixture teardown never owns this external record. */
function sightingTrace(t, observation, family) {
  const path = process.env.RIGGER_1194_CAPTURE || join(observation.target, 'trace.jsonl');
  const identity = {
    source: sightingSource, run: createHash('sha256').update(observation.root).digest('hex'),
    result: process.env.RIGGER_1194_RESULT || observation.id, context: observation.id,
    family, caseName: t.name, writer: process.pid,
  };
  const explicitLocation = path !== join(observation.target, 'trace.jsonl');
  const traceLocator = `attempt-${identity.context}/${explicitLocation ? 'trace-location.json' : 'trace.jsonl'}`;
  const directory = (path) => {
    const entry = lstatSync(path);
    assert.ok(entry.isDirectory() && !entry.isSymbolicLink() && entry.uid === process.getuid()
      && (entry.mode & 0o077) === 0 && (entry.mode & 0o300) === 0o300
      && realpathSync.native(path) === resolve(path));
  };
  const failure = (reason) => t.diagnostic(JSON.stringify({ event: 'never-stop.evidence.failure', context: identity.context, reason }));
  try {
    for (const parent of [observation.root, observation.target, dirname(path)]) directory(parent);
    assert.ok(resolve(path).startsWith(`${observation.root}/`));
    const fd = openSync(path, traceFiles.O_CREAT | traceFiles.O_EXCL | traceFiles.O_WRONLY | traceFiles.O_NOFOLLOW, 0o600);
    closeSync(fd);
    if (explicitLocation) writeFileSync(join(observation.target, 'trace-location.json'), JSON.stringify({
      schema: 1, source: identity.source, context: identity.context, trace: resolve(path),
      inventory: join(observation.target, 'trace-inventory.json'),
    }) + '\n', { flag: 'wx', mode: 0o600 });
  } catch {
    failure('enrollment');
    throw new Error('never-stop evidence enrollment refused');
  }
  const access = (flags, action) => {
    directory(dirname(path));
    const fd = openSync(path, flags | traceFiles.O_NOFOLLOW);
    try {
      const entry = fstatSync(fd);
      assert.ok(entry.isFile() && entry.uid === process.getuid() && (entry.mode & 0o077) === 0);
      return action(fd);
    } finally { closeSync(fd); }
  };
  let sequence = 0;
  let serial = 0;
  let lastRead = 0;
  let finished = false;
  const pending = new Set();
  const retentions = [];
  const retaining = new Set();
  const written = [];
  const errors = [];
  const fail = (reason) => { errors.push(reason); failure(reason); };
  const check = () => { if (errors.length) throw new Error('never-stop evidence failure: ' + errors[0]); };
  const record = (event, payload = {}) => {
    if (finished) { failure('closed-write'); throw new Error('never-stop evidence failure: closed-write'); }
    if (errors.length) return false;
    const line = JSON.stringify({ ...identity, sequence: ++sequence, event, payload }) + '\n';
    try { access(traceFiles.O_WRONLY | traceFiles.O_APPEND, (fd) => appendFileSync(fd, line)); }
    catch { fail('write'); return false; }
    written.push(line);
    if (event === 'retention.start') retaining.add(payload.phase);
    if (event === 'retention') { retentions.push(payload); retaining.delete(payload.phase); }
    const bounded = (value, choices) => choices.includes(value) ? value : 'unknown';
    const classification = event === 'attempt.finish' ? {
      evidenceAvailability: bounded(payload.availability, ['returned', 'partial-or-unresolved', 'unreturned', 'evidence-failure']),
    } : event === 'retention' ? {
      retainedReads: bounded(payload.reads, ['settled-returned-originals', 'partial-or-unresolved', 'no-observed-spawn-reason-unknown']),
      retainedCopy: bounded(payload.copy, ['byte-complete-at-snapshot', 'partial-or-changed', 'partial']),
      lostOriginals: Array.isArray(payload.producedThenLost) ? payload.producedThenLost.length : null,
      retainedOriginalStates: [...new Set((Array.isArray(payload.expected) ? payload.expected : []).map(({ state }) => bounded(state,
        ['produced', 'produced-empty', 'not-present-at-snapshot', 'produced-then-lost', 'unknown-source-inventory', 'unknown-copy-inventory'])))].sort(),
    } : {};
    t.diagnostic(JSON.stringify({ event: 'never-stop.evidence', source: identity.source, run: identity.run,
      result: createHash('sha256').update(identity.result).digest('hex'), context: identity.context,
      caseName: identity.caseName, family, writer: identity.writer, sequence, phase: event,
      ...classification,
      readId: Number.isSafeInteger(payload.readId) ? payload.readId : null,
      bytes: Buffer.byteLength(line), sha256: createHash('sha256').update(line).digest('hex'),
      locator: traceLocator, availability: 'private-local-provider-raw-unconfirmed' }));
    if (event === 'retention' && payload.errors?.length) fail('retention');
    return true;
  };
  const aborted = () => record('context.abort', { pending: [...pending], state: 'aborted' });
  const trace = {
    path, identity, record, check,
    get lastRead() { return lastRead; },
    tool(extra = {}) {
      let readId;
      return {
        ...extra,
        onStart(input) { readId = ++serial; pending.add(readId); record('ps.start', { readId, ...input }); check(); extra.onStart?.(input); },
        onSpawn(child) { record('ps.spawn', { readId, pid: child.pid ?? null }); extra.onSpawn?.(child); },
        onClose(observation) {
          if (!Number.isSafeInteger(readId) || !pending.has(readId)) { fail('read-correlation'); return; }
          record('ps.returned', { readId, observation: { ...observation, error: observation.error ? { name: observation.error.name, message: observation.error.message, code: observation.error.code } : null } });
          pending.delete(readId); lastRead = readId; extra.onClose?.(observation);
        },
      };
    },
    finish() {
      if (finished) return;
      let bytes;
      try {
        try { bytes = access(traceFiles.O_RDONLY, (fd) => readFileSync(fd)); }
        catch { fail('read'); }
        if (bytes && !bytes.equals(Buffer.from(written.join('')))) fail('trace-bytes');
        if (retaining.size) fail('retention-unreturned');
        const availability = errors.length ? 'evidence-failure' : pending.size ? 'unreturned'
          : retentions.some(({ reads, copy, producedThenLost }) => reads !== 'settled-returned-originals' || copy !== 'byte-complete-at-snapshot' || producedThenLost?.length) ? 'partial-or-unresolved' : 'returned';
        record('attempt.finish', { availability, pending: [...pending] });
        if (!errors.length) bytes = access(traceFiles.O_RDONLY, (fd) => readFileSync(fd));
        try {
          directory(observation.target);
          writeFileSync(join(observation.target, 'trace-inventory.json'), JSON.stringify({ ...identity,
            availability: errors.length ? 'evidence-failure' : availability, pending: [...pending], retentions,
            closed: true, otherContexts: 'uninspected', errors,
            bytes: bytes?.length ?? null, sha256: bytes ? createHash('sha256').update(bytes).digest('hex') : null,
          }) + '\n', { flag: 'wx', mode: 0o600 });
        } catch { fail('inventory'); }
      } finally { t.signal.removeEventListener('abort', aborted); finished = true; }
      check();
    },
  };
  observation.trace = trace;
  record('attempt.start', { censusOriginals: family === 'census' ? observation.id : null });
  check();
  t.signal.addEventListener('abort', aborted, { once: true });
  if (family === 'nested') t.after(() => t.after(() => trace.finish()));
  return trace;
}

/** Forces a named validator read to fail only for one test-selected root. */
function selectedRootRead(requested, stage, read) {
  if (sightingRootFaults.get(requested) === `${stage}-error`) throw new Error(`forced ${stage} failure`);
  return read();
}

/** Retains one conditional exit-sighting attempt outside the suite scratch. */
function sightingObservation(directory, options, requested = sightingEvidenceRoot()) {
  if (!requested || options.ps !== 'ps-sighted') return null;
  const entry = selectedRootRead(requested, 'lstat', () => lstatSync(requested));
  assert.ok(entry.isDirectory() && !entry.isSymbolicLink(), 'the sighting evidence root is unsafe');
  const root = selectedRootRead(requested, 'realpath', () => realpathSync.native(requested));
  const checkout = selectedRootRead(requested, 'checkout', () => realpathSync.native(process.cwd()));
  const scratch = selectedRootRead(requested, 'scratch', () => realpathSync.native(process.env.TMPDIR));
  assert.ok(root !== checkout && !root.startsWith(`${checkout}/`) && root !== scratch && !root.startsWith(`${scratch}/`) && (lstatSync(root).mode & 0o077) === 0, 'the sighting evidence root must be private and outside checkout and suite scratch');
  const id = randomUUID();
  const target = join(root, `attempt-${id}`);
  mkdirSync(target, { mode: 0o700 });
  writeFileSync(join(directory, 'sighting-attempt'), id, { flag: 'wx', mode: 0o600 });
  const observation = { id, root, target, stderr: [], exit: { state: 'not-observed' }, close: { state: 'not-observed' }, finalSnapshot: false };
  sightingAttempts.set(directory, observation);
  return observation;
}

/** Inventories every regular original without following a link. */
function sightingFiles(directory) {
  const files = [];
  const visit = (path, prefix = '') => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const name = `${prefix}${entry.name}`;
      const file = join(path, entry.name);
      assert.ok(!entry.isSymbolicLink(), 'the sighting snapshot contains a link');
      if (entry.isDirectory()) visit(file, `${name}/`);
      else {
        assert.ok(entry.isFile(), 'the sighting snapshot contains a special file');
        const bytes = readFileSync(file);
        files.push({ name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
      }
    }
  };
  visit(directory);
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

/** Copies produced bytes even when the caller or an outer read is unresolved. */
function retainSighting(observation, directory, phase) {
  observation.trace?.record('retention.start', { phase });
  const output = join(observation.target, phase);
  mkdirSync(output, { mode: 0o700 });
  const report = { attempt: observation.id, phase, callerPid: observation.callerPid ?? null, exit: observation.exit, close: observation.close, finalizer: 'pending', source: [], copied: [], producedThenLost: [], expected: [], copy: 'partial', reads: 'unknown', writer: 'unknown', errors: [] };
  const stderrBytes = Buffer.concat(observation.stderr);
  report.stderr = { state: observation.close.state === 'closed' ? stderrBytes.length ? 'produced' : 'produced-empty' : 'partial-produced', bytes: stderrBytes.length, sha256: createHash('sha256').update(stderrBytes).digest('hex') };
  try { writeFileSync(join(output, 'caller.stderr'), stderrBytes, { flag: 'wx', mode: 0o600 }); }
  catch (error) { report.stderr.state = 'produced-then-lost'; report.errors.push({ stage: 'stderr', code: error.code ?? error.name }); }
  try { report.source = sightingFiles(directory); }
  catch (error) { report.errors.push({ stage: 'source-inventory', code: error.code ?? error.name }); }
  try { cpSync(directory, join(output, 'fixture'), { recursive: true, force: false, errorOnExist: true }); privateSightingCopy(join(output, 'fixture')); }
  catch (error) { report.errors.push({ stage: 'fixture-copy', code: error.code ?? error.name }); }
  try { report.copied = sightingFiles(join(output, 'fixture')); }
  catch (error) { report.errors.push({ stage: 'copy-inventory', code: error.code ?? error.name }); }
  if (!report.errors.length && JSON.stringify(report.source) === JSON.stringify(report.copied)) report.copy = 'byte-complete-at-snapshot';
  else report.copy = 'partial-or-changed';
  try {
    const trace = join(output, 'fixture', 'sighting-reads', 'trace.jsonl');
    if (existsSync(trace)) {
      const records = readFileSync(trace, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
      const starts = records.filter((row) => row.kind === 'start');
      const ends = records.filter((row) => row.kind === 'end' || row.kind === 'threw');
      const settled = records.every((row) => ['start', 'end', 'threw'].includes(row.kind)) && starts.length === ends.length && starts.every((start) => ends.filter((end) => end.id === start.id).length === 1);
      const streams = ends.filter((row) => row.kind === 'end').flatMap((row) => [row.stdout, row.stderr]).filter((value) => value?.type === 'string');
      const complete = streams.every((value) => {
        const found = report.copied.find((row) => row.name === `sighting-reads/${value.file}`);
        return found && found.bytes === value.bytes && found.sha256 === value.sha256;
      });
      report.reads = !starts.length ? 'no-observed-spawn-reason-unknown' : settled && complete ? 'settled-returned-originals' : 'partial-or-unresolved';
      report.writer = observation.close.state === 'closed' && starts.length > 0 && settled && complete ? 'caller-and-observed-reads-settled-other-writers-unconfirmed' : 'unknown';
    } else report.reads = 'no-observed-spawn-reason-unknown';
  } catch (error) { report.errors.push({ stage: 'read-trace', code: error.code ?? error.name }); }
  if (!report.errors.some((error) => error.stage === 'source-inventory' || error.stage === 'copy-inventory')) report.producedThenLost = report.source.filter((row) => !report.copied.some((copy) => copy.name === row.name));
  report.expected = ['sighting-attempt', 'caller.mjs', 'command', 'ps-sighted', 'sighting-reads/trace.jsonl', 'sighted-ps.log', 'sighted-live', 'pairs', 'events', 'ending', 'exiting'].map((name) => {
    const source = report.source.find((row) => row.name === name);
    const copied = report.copied.find((row) => row.name === name);
    const state = report.errors.some((error) => error.stage === 'source-inventory') ? 'unknown-source-inventory'
      : !source ? 'not-present-at-snapshot'
        : report.errors.some((error) => error.stage === 'copy-inventory') ? 'unknown-copy-inventory'
          : !copied ? 'produced-then-lost' : copied.bytes ? 'produced' : 'produced-empty';
    return { name, state };
  });
  writeFileSync(join(output, 'inventory.json'), JSON.stringify(report) + '\n', { flag: 'wx', mode: 0o600 });
  observation.trace?.record('retention', { phase, inventory: `${phase}/inventory.json`, reads: report.reads, copy: report.copy, expected: report.expected, producedThenLost: report.producedThenLost, errors: report.errors });
  return report;
}

/** Retained originals are data; no retained executable or link gains authority. */
function privateSightingCopy(directory) {
  chmodSync(directory, 0o700);
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    assert.ok(!entry.isSymbolicLink());
    const path = join(directory, entry.name);
    if (entry.isDirectory()) privateSightingCopy(path);
    else { assert.ok(entry.isFile()); chmodSync(path, 0o600); }
  }
}

/** Admits a prepared attempt only after its retained copy and finalizer are both closed. */
function eligibleSightingAttempt(root) {
  const report = JSON.parse(readFileSync(join(root, 'settled', 'inventory.json'), 'utf8'));
  assert.equal(report.exit?.state, 'observed', 'the exit caller never settled');
  assert.equal(report.close?.state, 'closed', 'the exit caller never closed');
  assert.equal(report.copy, 'byte-complete-at-snapshot', 'the private fixture copy was incomplete');
  assert.equal(report.reads, 'settled-returned-originals', 'an observed outer read did not settle with originals');
  assert.deepEqual(report.errors, [], 'private retention reported an error');
  assert.deepEqual(report.producedThenLost, [], 'a produced original was lost');
  assert.deepEqual(report.copied, report.source, 'the private copy differed from its source inventory');
  for (const { name } of report.copied) {
    assert.ok((lstatSync(join(root, 'settled', 'fixture', name)).mode & 0o400) !== 0,
      `retained original ${name} is not owner-readable`);
  }
  assert.deepEqual(sightingFiles(join(root, 'settled', 'fixture')), report.copied,
    'a retained original is missing or differs from its frozen inventory');
  const finalizer = JSON.parse(readFileSync(join(root, 'finalizer.json'), 'utf8'));
  assert.equal(finalizer.attempt, report.attempt, 'the finalizer names another attempt');
  assert.equal(finalizer.state, 'pass', 'the fixture finalizer did not pass');
  assert.equal(finalizer.scratch, 'removed', 'fixture scratch remained at finalization');
  assert.ok(Array.isArray(finalizer.identities) && finalizer.identities.length > 0,
    'the finalizer contains no observed identities');
  for (const identity of finalizer.identities) {
    assert.ok(Number.isSafeInteger(identity.pid) && identity.pid > 0, 'the finalizer identity has no recorded PID');
    assert.equal(identity.disposition, 'absent', `identity ${identity.pid} remains live, zombie, unsafe or unconfirmed`);
  }
  return true;
}

/** Records a final returned process-table answer for each identity named by the retained fixture. */
function finalizedSightingIdentities(observation) {
  const copied = join(observation.target, 'settled', 'fixture');
  const identities = [
    { source: 'caller', pid: observation.callerPid },
    ...['group', 'one', 'two'].map((source) => ({
      source,
      pid: existsSync(join(copied, `${source}.pid`)) ? Number(readFileSync(join(copied, `${source}.pid`), 'utf8').trim()) : null,
    })),
  ];
  const originals = join(observation.target, 'finalizer-reads');
  mkdirSync(originals, { mode: 0o700 });
  return identities.map(({ source, pid }) => {
    if (!Number.isSafeInteger(pid) || pid <= 0) return { source, pid, disposition: 'unconfirmed' };
    const args = ['-p', String(pid), '-o', 'pid=,stat='];
    const answer = spawnSync(PS, args, { env: process.env, timeout: 500, maxBuffer: 1024 * 1024 });
    const stdout = answer.stdout ?? Buffer.alloc(0);
    const stderr = answer.stderr ?? Buffer.alloc(0);
    const base = `finalizer-reads/${source}`;
    writeFileSync(join(observation.target, `${base}.stdout`), stdout, { flag: 'wx', mode: 0o600 });
    writeFileSync(join(observation.target, `${base}.stderr`), stderr, { flag: 'wx', mode: 0o600 });
    const original = `${base}.json`;
    const record = {
      tool: PS, args, status: answer.status, signal: answer.signal,
      error: answer.error ? { code: answer.error.code ?? answer.error.name, message: answer.error.message } : null,
      stdout: { file: `${base}.stdout`, bytes: stdout.length, sha256: createHash('sha256').update(stdout).digest('hex'), produced: answer.stdout !== null },
      stderr: { file: `${base}.stderr`, bytes: stderr.length, sha256: createHash('sha256').update(stderr).digest('hex'), produced: answer.stderr !== null },
    };
    writeFileSync(join(observation.target, original), JSON.stringify(record) + '\n', { flag: 'wx', mode: 0o600 });
    const disposition = !answer.error && !answer.signal && answer.status === 1 && stdout.length === 0 && stderr.length === 0
      ? 'absent' : answer.error || answer.signal ? 'unconfirmed' : /\bZ/.test(stdout.toString('utf8')) ? 'zombie' : 'live';
    return { source, pid, disposition, original };
  });
}

/** Lines of JSON a caller in `directory` appended to `name`, each parsed, or none. */
const linesOf = (directory, name) => (existsSync(join(directory, name)) ? readFileSync(join(directory, name), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []);

/**
 * Runs `CALLER` in `directory` under `options`, and settles once it has ended, on its exit status,
 * its events, the signals it sent, and when it began to exit and when it had ended.
 */
async function cleanedUp(directory, options) {
  const observation = sightingAttempts.get(directory) ?? sightingObservation(directory, options);
  observation?.trace?.record('caller.start');
  observation?.trace?.check();
  const caller = join(directory, 'caller.mjs');
  writeFileSync(caller, CALLER);
  const run = spawn(process.execPath, [caller, directory, JSON.stringify({ readTimeout: CLEANUP_BOUND, ...options })], { stdio: ['ignore', 'ignore', 'pipe'], ...(observation ? { env: { ...process.env, C615_SIGHTING_EVIDENCE_ROOT: observation.root } } : {}) });
  if (observation) observation.callerPid = run.pid ?? null;
  observation?.trace?.record('caller.spawn', { pid: run.pid ?? null });
  let stderr = '';
  run.stderr.on('data', (chunk) => { stderr += chunk; });
  if (observation) {
    run.stderr.on('data', (chunk) => { observation.stderr.push(Buffer.from(chunk)); });
    run.once('exit', (code, signal) => { observation.exit = { state: 'observed', code, signal }; observation.trace?.record('caller.exit', observation.exit); });
    run.once('error', (error) => { observation.exit = { state: 'error', code: error.code ?? error.name }; observation.trace?.record('caller.error', observation.exit); });
    observation.closed = new Promise((resolveClose) => run.once('close', (code, signal) => { observation.close = { state: 'closed', code, signal }; observation.trace?.record('caller.close', observation.close); resolveClose(); }));
  }
  try {
  const [status] = await once(run, 'exit');
  const ended = Date.now();
  return { status, stderr, events: linesOf(directory, 'events'), pairs: linesOf(directory, 'pairs'), exiting: Number(read(directory, 'exiting')), ended };
  } finally {
    if (observation) {
      let timer;
      await Promise.race([observation.closed, new Promise((resolveClose) => { timer = setTimeout(resolveClose, 2_000); })]);
      clearTimeout(timer);
      try { const retained = retainSighting(observation, directory, 'settled'); observation.finalSnapshot = true; observation.snapshotResult = retained.copy; observation.snapshotReport = retained; }
      catch (error) { observation.snapshotError = error.code ?? error.name; }
    }
  }
}

/** How many of `pairs` send `SIGKILL` to the group `group`. */
const groupKills = (pairs, group) => pairs.filter(([target, name]) => target === -group && name === 'SIGKILL').length;

/** Each event's name, pid, name and command line, and reason where it has one. */
const shown = (events) => events.map(({ event, pid, name, cmd, reason }) => ({ event, pid, name, cmd, ...(reason === undefined ? {} : { reason }) }));

/** Requires positive absence or one successful exact-PID zombie state; unknown reads reject. */
function assertExitTargetsEnded(pids, {
  signal = (pid) => process.kill(pid, 0),
  states = (pid) => spawnSync(PS, ['-p', String(pid), '-o', 'pid=,stat='], { encoding: 'utf8', env: process.env }),
} = {}) {
  for (const pid of pids) {
    try { signal(pid); }
    catch (error) { if (error.code === 'ESRCH') continue; throw error; }
    const answer = states(pid);
    const detail = `PID ${pid} has an unconfirmed state read: ${JSON.stringify({ status: answer?.status, signal: answer?.signal, error: answer?.error?.code ?? answer?.error?.message, stdout: answer?.stdout, stderr: answer?.stderr })}`;
    assert.ok(answer && !answer.error && answer.signal === null
      && typeof answer.stdout === 'string' && answer.stderr === '', detail);
    if (answer.status === 1 && answer.stdout === '') {
      try { signal(pid); }
      catch (error) { if (error.code === 'ESRCH') continue; throw error; }
      assert.fail(detail + '; signal zero still reaches it after the empty read');
    }
    // Exactly one integer PID and one nonempty stat field; no extra rows or columns qualify.
    const row = /^[ \t]*(\d+)[ \t]+(\S+)[ \t]*\n?$/.exec(answer.stdout);
    assert.ok(answer.status === 0 && row && row[0] === answer.stdout && Number(row[1]) === pid, detail);
    assert.ok(row[2].startsWith('Z'), `PID ${pid} is still running or stopped: ${JSON.stringify(row[2])}`);
  }
}

/** A parent outside the group that reaps its joined child once a state read releases it. */
function reapingJoiner(directory) {
  const program = join(directory, 'reaping-joiner');
  writeFileSync(program, [
    'my ($here, $group) = @ARGV;',
    'setpgrp(0, 0) or die "leave: $!";',
    'my $child = fork() // die "fork: $!";',
    'if ($child == 0) {',
    '  setpgrp(0, $group) or die "join: $!";',
    '  open my $pid, ">", "$here/two.pid.tmp" or die; print $pid $$; close $pid;',
    '  rename "$here/two.pid.tmp", "$here/two.pid" or die;',
    '  1 until -e "$here/release-two";',
    '  exit 0;',
    '}',
    'waitpid($child, 0);',
    'open my $mark, ">", "$here/reaped-two" or die; close $mark;',
  ].join(' '));
  return program;
}

/** Starts a member whose parent can prove reaping before L0's confirming read and kill. */
function reapingCommand(directory, hold) {
  const joiner = reapingJoiner(directory);
  return fixture(directory, 'command', [
    ...(hold ? ['echo $$ > "$here/group.pid"'] : []),
    leave(TAIL, 'one'),
    '/usr/bin/perl "' + joiner + '" "$here" $$ >/dev/null 2>&1 &',
    'while [ ! -f "$here/two.pid" ]; do :; done',
    ...(hold ? [': > "$here/up"', 'while [ ! -f "$here/release" ]; do :; done'] : []),
  ].join('\n'));
}

/** Runs the same stand-in through synchronous exit containment. */
async function censusExit(t, cell, afterKill = 'omit', prepare = holding) {
  const prepared = ['B', 'A', 'U2'].includes(cell);
  let selectedRoot;
  let directory;
  let enrolled;
  try {
    selectedRoot = sightingEvidenceRoot();
    if (prepared) assert.ok(selectedRoot, 'prepared sighting needs private returned-read originals');
    directory = prepare(t);
    if (prepared) sightingObservation(directory, { ps: 'ps-sighted' }, selectedRoot);
    enrolled = sightingAttempts.get(directory) ?? sightingObservation(directory, { ps: 'ps-sighted' }, selectedRoot);
  } catch (error) {
    t.diagnostic(JSON.stringify({ event: 'never-stop.evidence.failure', reason: 'enrollment' }));
    throw error;
  }
  if (!enrolled) { t.diagnostic(JSON.stringify({ event: 'never-stop.evidence.failure', reason: 'enrollment' })); throw new Error('never-stop evidence enrollment refused'); }
  const traceRecord = sightingTrace(t, enrolled, 'census');
  traceRecord.record('fixture.start', { cell, afterKill, forcing: exitForcings.get(t) ?? null });
  if (selectedRoot) {
    t.signal.addEventListener('abort', () => {
      const observation = sightingAttempts.get(directory);
      if (observation && !observation.finalSnapshot) {
        try { retainSighting(observation, directory, 'unsettled'); }
        catch (error) { observation.snapshotError = error.code ?? error.name; }
      }
    }, { once: true });
    t.after(() => {
      const unfinished = sightingAttempts.get(directory);
      if (unfinished && !unfinished.finalSnapshot) {
        try { const retained = retainSighting(unfinished, directory, 'teardown'); unfinished.finalSnapshot = true; unfinished.snapshotResult = retained.copy; unfinished.snapshotReport = retained; }
        catch (error) { unfinished.snapshotError = error.code ?? error.name; }
      }
      t.after(() => {
        const observation = sightingAttempts.get(directory);
        if (!observation) return;
        const scratch = existsSync(directory) ? 'present' : 'removed';
        const identities = finalizedSightingIdentities(observation);
        const state = scratch === 'removed' && observation.snapshotResult === 'byte-complete-at-snapshot'
          && !observation.snapshotError && identities.every(({ disposition }) => disposition === 'absent') ? 'pass' : 'fail';
        writeFileSync(join(observation.target, 'finalizer.json'), JSON.stringify({ attempt: observation.id, state, scratch,
          snapshot: observation.snapshotResult ?? 'unresolved', snapshotError: observation.snapshotError ?? null,
          identities }) + '\n', { flag: 'wx', mode: 0o600 });
        sightingAttempts.delete(directory);
        traceRecord.record('fixture.finalized', { state, scratch });
        traceRecord.finish();
      });
    });
  }
  if (cell === 'X') reapingCommand(directory, true);
  else if (afterKill === 'zombie') joinedLate(directory);
  else holdingTwo(directory, { park: true });
  sightingPs(directory, { cell, afterKill, prepared });
  const forcing = exitForcings.get(t);
  if (forcing) forceExit(directory, forcing);
  const { status, stderr, events, pairs } = await cleanedUp(directory, { ps: 'ps-sighted', hangAfter: 'group' });
  if (CUTOFF_CELLS.includes(cell)) {
    const exit = exitSighting(directory, pidIn(directory, 'group'));
    traceRecord.record('census.returned', { branch: exit.branch, C: exit.C, N: exit.N, F: exit.F, statuses: exit.statuses });
    exitResults.set(t, { exit, events, directory });
    t.diagnostic(JSON.stringify({ exitSighting: exitSummary(exit) }));
    if (exitAnswerRequired.has(t) || process.env.EXIT_SIGHTING_REQUIRES === 'answered') {
      assert.equal(exit.branch, 'answered', `the controlled answered exit took the ${exit.branch} branch`);
      assert.equal(exit.partialCensus, false, 'the controlled answered exit returned a partial census, which carries no cache proof');
    }
    assert.ok(exit.branch === 'answered' || exit.branch === 'cutoff', `the exit took the ${exit.branch} branch, which earns neither the answered scenario nor the cutoff: ${JSON.stringify(exitSummary(exit))}`);
    if (exit.branch === 'answered') {
      const two = pidIn(directory, 'two');
      assert.ok(exit.probes.some(({ target, argv, end, start }) => target === two && argv === `-p ${two} -o stat=` && end >= start), `no real per-pid probe of the member was recorded for the answered confirmation: ${JSON.stringify(exit.probes)}`);
    }
    if (exit.branch === 'cutoff') return exitCutoff(directory, exit, { prepared, status, stderr, events });
  }
  if (prepared) {
    const observation = sightingAttempts.get(directory);
    const retained = observation?.snapshotReport;
    assert.equal(retained?.close.state, 'closed', 'the exit caller did not close before private retention');
    assert.equal(retained.copy, 'byte-complete-at-snapshot', 'the private fixture copy was incomplete');
    assert.equal(retained.reads, 'settled-returned-originals', 'an outer read original was missing or unresolved');
    assert.deepEqual(retained.errors, [], 'private retention reported an error');
    if (!(cell === 'A' && exitResults.get(t)?.exit.partialCensus)) assertPreparedCache(join(observation.target, 'settled', 'fixture'), cell);
    else t.diagnostic(JSON.stringify({ exitSighting: 'partial census: O270 C3 window, no prepared-cache proof claimed' }));
  }
  const group = pidIn(directory, 'group');
  const two = pidIn(directory, 'two');
  const trace = read(directory, 'sighted-ps.log');
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(directory, 'sighted-first-stat')), 'the first census state read did not happen');
  if (prepared && !existsSync(join(directory, 'sighted-live'))) {
    const probe = join(directory, 'sighted-state-probe');
    const answer = existsSync(probe) ? readFileSync(probe, 'utf8') : '';
    const result = /^PER-PID \d+ status=(\d+) stat=([A-Za-z+<> ]*)\n$/.exec(answer);
    const state = result?.[2].trim();
    t.diagnostic(JSON.stringify({ sightingState: state === undefined ? 'unavailable'
      : state === '' ? 'empty' : state.startsWith('Z') ? 'zombie' : 'nonzombie',
      sightingStatus: result ? Number(result[1]) : null }));
  }
  if (cell !== 'X') assert.ok(existsSync(join(directory, 'sighted-live')), 'the last read before the kill did not find the member alive');
  assert.ok(groupKills(pairs, group) > 0, 'no group kill was sent');
  if (prepared) {
    const beforeRows = sightingReads(trace).filter(({ args, rows }) => args === `-g ${group} -o pid=,stat=` && rows.includes('PHASE before-kill'));
    assert.ok(beforeRows.length > 0, 'no answered before-kill outer read reached');
    const beforeReads = beforeRows.map((_, occurrence) => answeredSightingRead(directory, trace, ['-g', String(group), '-o', 'pid=,stat='], 'before-kill', occurrence));
    const postKill = sightingReads(trace).filter(({ args, rows }) => args === `-g ${group} -o pid=,stat=,xstat=` && rows.includes('PHASE after-kill'));
    assert.ok(postKill.length > 0, 'no answered post-kill outer read reached');
    const shown = new RegExp(`^\\s*${two} Z`, 'm');
    let previous = beforeReads.at(-1).end;
    let sawZombie = false;
    for (let occurrence = 0; occurrence < postKill.length; occurrence++) {
      const after = answeredSightingRead(directory, trace, ['-g', String(group), '-o', 'pid=,stat=,xstat='], 'after-kill', occurrence);
      assert.ok(BigInt(after.start.startedNs) > BigInt(previous.endedNs), 'a post-kill outer read preceded its prior answer');
      if (afterKill === 'zombie') {
        const target = new RegExp(`^\\s*${two}(?:\\s|$)`, 'm').test(after.stdout);
        if (target) assert.match(after.stdout, shown, 'an answered post-kill read showed a non-zombie member');
        sawZombie ||= target;
      } else assert.doesNotMatch(after.stdout, new RegExp(`^\\s*${two}(?:\\s|$)`, 'm'), 'an answered post-kill read named the omitted member');
      previous = after.end;
    }
    if (afterKill === 'zombie') assert.ok(sawZombie, 'no answered post-kill read showed the zombie');
  }
  const mark = cell === 'X' ? 'reaped-two:' + existsSync(join(directory, 'reaped-two'))
    : afterKill === 'zombie' ? 'state:' + processState(two)
      : 'live-before-kill:' + existsSync(join(directory, 'sighted-live'));
  t.diagnostic(JSON.stringify({ cell: `${cell}-exit-${afterKill}`, group, members: [pidIn(directory, 'one'), two], mark, trace, kills: pairs, events }));
  if (afterKill === 'omit' && cell !== 'X') assertPostKillOmission(trace, group, two, 'exit');
  return { directory, events, group, two, trace };
}

/**
 * The lines `forceExit` puts at the head of an exit cell's `ps` stand-in, below its warming exit.
 * Each pre-kill read is counted by kind, and a `force.<kind>.<n>` file in the cell's directory
 * makes the nth read of that kind hang until L0 kills it, answer with no rows, fail with standard
 * error, answer with no rows and status 1 (an empty answer `runOnce` also accepts), answer as the
 * stand-in does without the group leader, end the target and wait until it is
 * reaped or (its parent stopped) a zombie before answering, stop X0's reaping parent before the
 * X-reap read waits on it, or answer as the stand-in does and then fail or hang. Every forced read
 * is logged to `forced`.
 */
const EXIT_FORCING = [
  'case "$*" in',
  '  "-ww -g "*" -o pid=,stat=") force_kind=state ;;',
  '  "-ww -g "*" -o pid=,command=") force_kind=command ;;',
  '  "-p "*" -o ucomm=") force_kind=name ;;',
  '  "-g "*" -o pid=,stat=") force_kind=confirm ;;',
  '  "-p "*" -o pid=,stat=") force_kind=fallback ;;',
  '  *) force_kind=other ;;',
  'esac',
  'if [ -z "$EXIT_FORCE_PASS" ] && [ ! -f "$here/hang" ]; then',
  '  force_n=$(( $(/bin/cat "$here/force-count.$force_kind" 2>/dev/null || echo 0) + 1 ))',
  '  printf "%s" "$force_n" > "$here/force-count.$force_kind"',
  '  if [ -f "$here/force.$force_kind.$force_n" ]; then',
  '    force_action=$(/bin/cat "$here/force.$force_kind.$force_n")',
  '    printf "%s %s %s\\n" "$force_kind" "$force_n" "$force_action" >> "$here/forced"',
  '    case "$force_action" in',
  '      hang) exec /usr/bin/tail -f /dev/null ;;',
  '      empty) exit 0 ;;',
  '      empty-status-1) exit 1 ;;',
  '      fail) printf "forced failure\\n" >&2; exit 2 ;;',
  '      omit-leader) force_answer=$(EXIT_FORCE_PASS=1 "$0" "$@") || exit $?; printf "%s\\n" "$force_answer" | /usr/bin/awk -v pid="$(/bin/cat "$here/group.pid")" \'$1 != pid\'; exit 0 ;;',
  '      end-target-absent) force_target=$(/bin/cat "$here/two.pid"); /bin/kill -9 "$force_target" 2> /dev/null; while /bin/ps -p "$force_target" > /dev/null 2>&1; do :; done; printf "target %s absent\\n" "$force_target" >> "$here/forced"; EXIT_FORCE_PASS=1 exec "$0" "$@" ;;',
  '      end-target-zombie) force_target=$(/bin/cat "$here/two.pid"); force_parent=$(/bin/ps -o ppid= -p "$force_target" | /usr/bin/tr -d " "); /bin/kill -STOP "$force_parent"; /bin/kill -9 "$force_target" 2> /dev/null; until /bin/ps -p "$force_target" -o stat= | /usr/bin/grep -q "^Z"; do :; done; printf "target %s %s parent %s stopped\\n" "$force_target" "$(/bin/ps -p "$force_target" -o stat= | /usr/bin/tr -d " ")" "$force_parent" >> "$here/forced"; force_answer=$(EXIT_FORCE_PASS=1 "$0" "$@"); force_status=$?; /bin/kill -CONT "$force_parent"; printf "%s\\n" "$force_answer"; exit $force_status ;;',
  '      hold-reaper) force_parent=$(/bin/ps -o ppid= -p "$(/bin/cat "$here/two.pid")" | /usr/bin/tr -d " "); printf "%s" "$force_parent" > "$here/held-reaper"; /bin/kill -STOP "$force_parent"; printf "reaper %s stopped\\n" "$force_parent" >> "$here/forced"; EXIT_FORCE_PASS=1 exec "$0" "$@" ;;',
  '      answer-then-fail) EXIT_FORCE_PASS=1 "$0" "$@" > /dev/null; printf "forced failure\\n" >&2; exit 2 ;;',
  '      answer-then-hang) EXIT_FORCE_PASS=1 "$0" "$@" > /dev/null; exec /usr/bin/tail -f /dev/null ;;',
  '    esac',
  '  fi',
  'fi',
];

/**
 * Puts `forcing` in place for the exit cell in `directory`: `reads` names the stand-in reads to
 * force, as `EXIT_FORCING` does; `signals` has the `nth` signal `name` to the group in L0's `step`th
 * bounded step throw `code`; `probe` makes the confirming read's real per-pid probe `fail` with no
 * state, or `hang` until its read is ended (`sightingPs`). Each changes what L0 or the stand-in is
 * given; the exit trace records it. No forcing moves a clock.
 */
function forceExit(directory, { reads = [], signals = [], probe }) {
  const path = join(directory, 'ps-sighted');
  const lines = readFileSync(path, 'utf8').split('\n');
  lines.splice(3, 0, ...EXIT_FORCING);
  writeFileSync(path, lines.join('\n'), { mode: 0o755 });
  warmed(path);
  for (const { kind, nth, action } of reads) writeFileSync(join(directory, `force.${kind}.${nth}`), action);
  writeFileSync(join(directory, 'exit-forcing.json'), JSON.stringify({ signals }));
  if (probe !== undefined) writeFileSync(join(directory, `probe-${probe}`), probe === 'hang' ? PROBE_HELD : '');
}

/**
 * The `probe-hang` program the stand-in runs in place of its own per-pid probe (`sightingPs`): it
 * fills a FIFO until a write would block, then starts the real `/bin/ps -p <target> -o stat=` with
 * its output into that FIFO, so the real probe runs and cannot hand its answer back. It records the
 * probe's pid and executable once the exec has happened, waits for the stand-in to be ended by L0,
 * then ends the probe, removes the FIFO and records how the probe ended. Its arguments are the target, the stand-in's pid and
 * the cell's directory. The FIFO and its record, `<directory>.probe-held`, sit beside the directory
 * rather than in it, since the program outlives the read L0 ends and the directory's retained copy.
 */
const PROBE_HELD = [
  'use strict; use Fcntl;',
  'my ($target, $standin, $here) = @ARGV;',
  'my $fifo = "$here.probe-fifo";',
  'open(my $log, ">>", "$here.probe-held") or die "log: $!"; $log->autoflush(1);',
  'system("/usr/bin/mkfifo", $fifo) == 0 or die "mkfifo: $?";',
  'open(my $hold, "+<", $fifo) or die "hold: $!";',
  'my $flags = fcntl($hold, F_GETFL, 0) or die "flags: $!";',
  'fcntl($hold, F_SETFL, $flags | O_NONBLOCK) or die "nonblock: $!";',
  'my $filled = 0;',
  'while (defined(my $wrote = syswrite($hold, "x" x 4096))) { $filled += $wrote; }',
  '$!{EAGAIN} or die "fill: $!";',
  'my $probe = fork() // die "fork: $!";',
  'if ($probe == 0) { open(STDOUT, ">", $fifo) or die "probe output: $!"; exec("/bin/ps", "-p", $target, "-o", "stat=") or die "exec: $!"; }',
  'my $comm = "";',
  'while (kill(0, $standin) && $comm !~ m{(^|/)ps$}) { $comm = `/bin/ps -o comm= -p $probe`; chomp $comm; }',
  'print $log "started $probe $comm filled=$filled\n";',
  '1 while kill(0, $standin);',
  'my $before = `/bin/ps -o stat= -p $probe`; $before =~ s/\\s+//g;',
  'kill("KILL", $probe); waitpid($probe, 0);',
  'close($hold); unlink($fifo) or die "unlink: $!";',
  'print $log "cut $probe before=$before signal=" . ($? & 127) . " exit=" . ($? >> 8) . "\n";',
].join('\n');

/** L0's words for a read it gave up on, or could not use, in an exit cleanup bounded at `CLEANUP_BOUND`. */
const EXIT_WORDS = {
  late: `the reads of the process table did not finish within ${CLEANUP_BOUND} ms`,
  timeout: `the process-table read timed out after ${CLEANUP_BOUND} ms`,
  refused: `the process-table read timed out after ${CLEANUP_BOUND} ms earlier in the exit cleanup, which does not wait on it again`,
  spent: `the reads of the group just before its kill listed no process for ${CLEANUP_BOUND} ms while signal 0 still reached it`,
  confirmFailed: 'the read of the group just before its kill failed while signal 0 still reached it: ',
  fallbackAnswered: ', so the kill of the group may have ended a process the census had not named',
  fallbackFailed: ", and the read of the census's processes by pid failed too: ",
};

/** The rows of a returned read by pid, as L0 reads them, or the failure L0 makes of one it cannot. */
function exitRows(printed) {
  const rows = new Map();
  for (const line of printed.split('\n').filter(Boolean)) {
    const row = /^\s*(\d+) (.*)$/.exec(line);
    if (!row) throw new Error(`the process table held a row the census cannot read: ${JSON.stringify(line)}`);
    rows.set(Number(row[1]), row[2]);
  }
  return rows;
}

/**
 * The exit trace's rows as an ordered timeline: each read L0 asked for, with the time it asked, and
 * what the stand-in returned where L0 started one, beside the clock calls and signals.
 */
function exitTimeline(directory) {
  const items = [];
  let asking;
  let current;
  for (const row of linesOf(directory, 'exit-trace.jsonl')) {
    if (row.kind === 'clock' && row.frame === 'readingNow') {
      if (asking) items.push({ ...asking, kind: 'reading' });
      asking = row;
      continue;
    }
    if (row.kind === 'clock' && row.frame === 'runNow' && asking) {
      current = { kind: 'request', seq: asking.seq, step: asking.step, at: asking.at, spawned: false };
      items.push(current);
      asking = undefined;
      continue;
    }
    if (asking) {
      items.push({ ...asking, kind: 'reading' });
      asking = undefined;
    }
    if (row.kind === 'spawn') Object.assign(current, { spawned: true, argv: row.argv, timeout: row.timeout });
    else if (row.kind === 'returned') Object.assign(current, { status: row.status, signal: row.signal, error: row.error, stdout: row.stdout, stderr: row.stderr });
    else if (row.kind === 'threw') Object.assign(current, { threw: row.code, message: row.message });
    else if (row.kind !== 'clock' || row.frame !== 'runNow') items.push(row);
  }
  if (asking) items.push({ ...asking, kind: 'reading' });
  return items;
}

/** What one read gave L0: an answer, or the failure L0 makes of it, with `deadline` its read deadline. */
function exitOutcome(request, deadline, tool) {
  if (!request.spawned) return deadline - request.at <= 0 ? { kind: 'late', message: EXIT_WORDS.late } : { kind: 'refused', message: EXIT_WORDS.refused };
  if (request.error === 'ETIMEDOUT') return { kind: 'timeout', message: EXIT_WORDS.timeout };
  if (request.threw !== undefined || request.error) return { kind: 'failed', message: request.message ?? String(request.error) };
  if (request.stderr) return { kind: 'failed', message: `the process-table read failed: ${request.stderr.trim()}` };
  if (request.status !== 0 && !(request.status === 1 && request.stdout === '')) return { kind: 'failed', message: `${tool} ${request.argv.join(' ')} ended with ${request.status ?? request.signal}` };
  // A name read's whole output is one process's name, which `namesOf` takes as printed.
  if (request.argv.at(-1) === 'ucomm=') return { kind: 'answered', printed: request.stdout, status: request.status };
  try { return { kind: 'answered', rows: exitRows(request.stdout), status: request.status }; }
  catch (error) { return { kind: 'failed', message: error.message }; }
}

/** Whether signal `name` to `target` reached it, from the first such record in `items`, as `answers` counts one. */
function exitAnswers(items, target) {
  const record = items.find((item) => item.kind === 'signal' && item.target === target && item.name === 0);
  if (record === undefined) return undefined;
  return record.ok || record.code === 'EPERM';
}

/**
 * Classifies the exit cleanup of the cell in `directory`, whose group is `group`, from L0's own
 * received originals in the exit trace: how the census ended (C), the `unseen` it kept (N), each
 * returned-empty confirmation (E), how the confirmation loop ended (F), its fallback (B), the kill
 * and the first read after it (K), and the complete reason L0 must give the group's kill. The
 * branch is `answered` only where a confirming read with rows reached L0; `cutoff` only where the
 * real deadline left no such answer; anything else is `diagnostic`, and a trace that cannot be
 * read in source order is `unknown`.
 */
function exitSighting(directory, group) {
  const tool = join(directory, 'ps-sighted');
  const items = exitTimeline(directory);
  const result = { group, branch: 'unknown', C: undefined, N: 'N0', n: 0, statuses: [], F: undefined, B: undefined, reason: undefined, named: [], identities: new Map(), kill: undefined, postKill: undefined, cut: undefined, why: [] };
  const fail = (why) => { result.why.push(why); return result; };
  const withins = items.filter((item) => item.kind === 'clock' && item.frame === 'within');
  if (withins.length === 0) return fail('no bounded step was traced');
  const censusDeadline = withins[0].at + CLEANUP_BOUND;
  result.censusDeadline = censusDeadline;
  const killAt = items.findIndex((item) => item.kind === 'signal' && item.target === -group && item.name === 'SIGKILL');
  const beforeKill = killAt < 0 ? items : items.slice(0, killAt);
  const confirmAt = withins.length > 1 ? items.indexOf(withins[1]) : -1;
  const censusEnd = confirmAt >= 0 ? confirmAt : (() => { const reading = beforeKill.findIndex((item, index) => index > items.indexOf(withins[0]) && item.kind === 'reading'); return reading < 0 ? beforeKill.length : reading; })();
  const censusItems = items.slice(items.indexOf(withins[0]) + 1, censusEnd);
  // Every name and command line a returned read gave L0, by pid.
  for (const item of items) {
    if (item.kind !== 'request' || !item.spawned || item.error || item.stderr || (item.status !== 0 && item.status !== 1)) continue;
    const args = item.argv.join(' ');
    const known = (pid) => result.identities.get(pid) ?? result.identities.set(pid, { names: new Set(), commands: new Set() }).get(pid);
    if (/^-p \d+ -o ucomm=$/.test(args)) {
      const name = (item.stdout ?? '').replace(/ *\n$/, '');
      if (name !== '') known(Number(item.argv[1])).names.add(name);
    } else if (args.endsWith('-o pid=,command=')) {
      let rows;
      try { rows = exitRows(item.stdout ?? ''); } catch { continue; }
      for (const [pid, cmd] of rows) known(pid).commands.add(cmd);
    }
  }
  // The census, replayed in source order over the reads it made.
  const live = (state) => !state.startsWith('Z');
  const sightings = new Map();
  let last;
  let unseen;
  let round = { position: 'before' };
  let thrown;
  let returnedBy;
  let timedOut = false;
  const censusRequests = censusItems.filter((item) => item.kind === 'request');
  result.stateReads = 0;
  // Each completed census round in order: `changed`, `settled`, or the anomalous N1/N2 it kept.
  result.rounds = [];
  for (const request of censusRequests) {
    const outcome = exitOutcome(request, censusDeadline, tool);
    request.outcome = outcome.kind;
    if (outcome.kind === 'timeout') timedOut = true;
    if (outcome.kind !== 'answered') {
      result.censusCut = { step: 'census', request: request.seq, kind: outcome.kind, at: request.at, deadline: censusDeadline, remaining: censusDeadline - request.at, timeout: request.timeout ?? null };
      result.cut = result.censusCut;
      if (last !== undefined && (outcome.kind === 'late' || outcome.kind === 'timeout')) returnedBy = outcome.kind === 'late' ? 'C3' : 'C4';
      else thrown = { kind: outcome.kind, message: unseen ? `the census's reads ${unseen}: ${outcome.message}` : outcome.message };
      break;
    }
    const { rows } = outcome;
    if (round.position === 'before' || round.position === 'after') result.stateReads += 1;
    if (round.position === 'before') round = { position: 'lines', before: rows, names: new Map(), pending: [...rows].filter(([, state]) => live(state)).map(([pid]) => pid) };
    else if (round.position === 'lines') { round.lines = rows; round.position = round.pending.length ? 'names' : 'commands'; }
    else if (round.position === 'names') {
      const pid = round.pending.shift();
      const name = request.stdout.replace(/ *\n$/, '');
      if (name !== '') round.names.set(pid, name);
      if (round.pending.length === 0) round.position = 'commands';
    } else if (round.position === 'commands') { round.commands = rows; round.position = 'after'; }
    else {
      const { before, lines, names, commands } = round;
      const after = rows;
      for (const pid of new Set([...before.keys(), ...lines.keys(), ...commands.keys(), ...after.keys()])) {
        if (!sightings.has(pid)) sightings.set(pid, undefined);
        if (names.has(pid) && commands.has(pid)) sightings.set(pid, { pid, name: names.get(pid), cmd: commands.get(pid) });
      }
      const following = censusItems.slice(censusItems.indexOf(request) + 1);
      const nextRequest = following.findIndex((item) => item.kind === 'request');
      const between = nextRequest < 0 ? following : following.slice(0, nextRequest);
      unseen = after.size === 0 && exitAnswers(between, -group) ? 'named no process of the group while it still had one'
        : !after.has(group) && exitAnswers(between, group) ? `left out the group's leader, ${group}, while signal 0 still reached its pid`
          : undefined;
      if (unseen === undefined) {
        const living = [...after].filter(([, state]) => live(state)).map(([pid]) => pid);
        last = living.filter((pid) => names.has(pid) && commands.has(pid)).map((pid) => ({ pid, name: names.get(pid), cmd: commands.get(pid) }));
        // As `census` settles a round: no unknown state, the same pids, and every live one named alike.
        const settled = [before, after].every((states) => [...states.values()].every((state) => !state.startsWith('?')))
          && before.size === after.size && [...before.keys()].every((pid) => after.has(pid))
          && living.every((pid) => names.has(pid) && commands.has(pid) && lines.get(pid) === commands.get(pid));
        result.rounds.push(settled ? 'settled' : 'changed');
      }
      result.N = unseen === undefined ? 'N0' : unseen.startsWith('named') ? 'N1' : 'N2';
      if (unseen !== undefined) result.rounds.push(result.N);
      round = { position: 'before' };
    }
  }
  if (thrown !== undefined) {
    if (confirmAt >= 0) return fail('a read the census could not keep was followed by the confirmation step');
    const cutoff = thrown.kind === 'late' || thrown.kind === 'timeout';
    result.C = cutoff ? (unseen ? 'C2u' : 'C2') : last !== undefined ? 'C5' : 'C1';
    result.reason = thrown.message;
    result.unnamed = true;
    result.branch = cutoff ? 'cutoff' : 'diagnostic';
  } else {
    if (confirmAt < 0) return fail('the census returned no traced end');
    result.C = returnedBy ?? 'C0';
    if (last === undefined) return fail('the census returned without a completed round');
    const known = [...new Map([...sightings.values()].filter(Boolean).concat(last).map((member) => [member.pid, member])).values()];
    const decision = withins[1].at + CLEANUP_BOUND;
    const readDeadline = decision + CLEANUP_BOUND;
    result.decisionDeadline = decision;
    result.readDeadline = readDeadline;
    const loop = beforeKill.slice(confirmAt + 1);
    const emptiedAt = loop.findIndex((item) => item.kind === 'reading');
    const steps = emptiedAt < 0 ? loop : loop.slice(0, emptiedAt);
    let at = 0;
    let why;
    const next = (predicate) => { while (at < steps.length && !predicate(steps[at])) at++; return steps[at++]; };
    for (;;) {
      const occupied = next((item) => (item.kind === 'signal' && item.target === -group && item.name === 0) || item.kind === 'request');
      if (occupied?.kind !== 'signal') return fail('the confirmation step made no occupancy check');
      if (!occupied.ok && occupied.code === 'ESRCH') { result.F = `F0${result.n ? 'e' : 'z'}`; break; }
      if (!occupied.ok && occupied.code !== 'EPERM') {
        result.F = `F6${result.n ? 'e' : 'z'}`;
        result.reason = occupied.message ?? `kill ${occupied.code}`;
        result.unnamed = true;
        break;
      }
      const check = next((item) => (item.kind === 'clock' && item.frame === 'beforeKill') || item.kind === 'request');
      if (check?.kind !== 'clock') return fail('the confirmation step made no deadline check');
      if (check.at >= decision) {
        result.F = `F1${result.n ? 'e' : 'z'}`;
        result.spentAt = check.at;
        result.confirmCut = { step: 'confirm', kind: 'spent', at: check.at, deadline: decision, remaining: decision - check.at, timeout: null };
        result.cut = result.confirmCut;
        why = EXIT_WORDS.spent;
        break;
      }
      const request = next((item) => item.kind === 'request');
      if (request === undefined) return fail('the confirmation step asked for no read before its deadline');
      const outcome = exitOutcome(request, readDeadline, tool);
      request.outcome = outcome.kind;
      if (outcome.kind === 'answered' && outcome.rows.size > 0) { result.F = `F3${result.n ? 'e' : 'z'}`; break; }
      if (outcome.kind === 'answered') { result.n += 1; result.statuses.push(outcome.status); continue; }
      if (outcome.kind === 'refused' && !timedOut) return fail('a confirming read was refused with no earlier timeout');
      if (outcome.kind === 'timeout') timedOut = true;
      result.confirmCut = { step: 'confirm', request: request.seq, kind: outcome.kind, at: request.at, deadline: readDeadline, remaining: readDeadline - request.at, timeout: request.timeout ?? null };
      result.cut = result.confirmCut;
      result.F = { late: `F5L${result.C === 'C4' ? '4' : result.n ? 'e' : 'z'}`, timeout: `F5T${result.n ? 'e' : 'z'}`, refused: 'F2z', failed: `F4${result.n ? 'e' : 'z'}` }[outcome.kind];
      why = EXIT_WORDS.confirmFailed + outcome.message;
      break;
    }
    if (why !== undefined) {
      if (sightings.size === 0) {
        result.B = 'B0';
        result.reason = why + EXIT_WORDS.fallbackAnswered;
      } else {
        const request = next((item) => item.kind === 'request');
        if (request === undefined) return fail('no read of the census sightings by pid followed the confirmation');
        const outcome = exitOutcome(request, readDeadline, tool);
        request.outcome = outcome.kind;
        if (outcome.kind === 'refused' && !timedOut) return fail('the read by pid was refused with no earlier timeout');
        if (outcome.kind === 'answered') {
          result.B = outcome.rows.size > 0 ? 'B1' : 'B2';
          const after = steps.slice(at);
          result.named = known.filter(({ pid }) => (outcome.rows.has(pid) ? live(outcome.rows.get(pid)) : exitAnswers(after, pid))).map(({ pid }) => pid);
          result.reason = why + EXIT_WORDS.fallbackAnswered;
        } else {
          if (outcome.kind === 'timeout') timedOut = true;
          result.B = { failed: 'B3', late: 'B4', timeout: 'B5', refused: 'B6' }[outcome.kind];
          result.reason = why + EXIT_WORDS.fallbackFailed + outcome.message;
          result.unnamed = true;
        }
      }
    }
    const cutoff = /^F(1|2|5)/.test(result.F) && (result.F !== 'F2z' || result.C === 'C4');
    result.branch = result.F.startsWith('F3') ? 'answered' : cutoff ? 'cutoff' : 'diagnostic';
  }
  const kill = killAt < 0 ? undefined : items[killAt];
  result.kill = kill === undefined ? { sent: false } : { sent: true, ok: kill.ok, code: kill.code ?? null };
  // The stand-in's own record of each real per-pid probe it ran inside a confirming read, and of
  // when each marker was written; neither is an answer L0 received.
  const probeLog = existsSync(join(directory, 'probe-log')) ? readFileSync(join(directory, 'probe-log'), 'utf8').split('\n').filter(Boolean) : [];
  result.probes = probeLog.map((line) => /^PROBE pid=(\d+) argv=(-p (\d+) -o stat=) start=(\S+) end=(\S+) status=(\d+) stat=(.*) stderr=(.*) member-before=(\S+) member-after=(\S+)$/.exec(line)).filter(Boolean)
    .map(([, standIn, argv, target, start, end, status, stat, stderr, before, after]) => ({ standIn: Number(standIn), argv, target: Number(target), start: Number(start), end: Number(end), status: Number(status), stat: stat.trim(), stderr, before, after }));
  result.markers = probeLog.map((line) => /^MARKER (\S+) (\S+)$/.exec(line)).filter(Boolean).map(([, name, at]) => ({ name, at: Number(at) }));
  result.kills = items.filter((item) => item.kind === 'signal' && item.target === -group && item.name === 'SIGKILL').map(({ ok, code }) => ({ ok, code: code ?? null }));
  // O270's ordinary-A0 window: round 1 completed, a later census read cut before it started, fewer
  // than three state reads returned, and a confirming answer with rows still reached L0.
  result.partialCensus = result.C === 'C3' && result.censusCut?.kind === 'late' && result.stateReads < 3 && /^F3/.test(result.F ?? '');
  if (kill !== undefined) {
    const readings = items.slice(0, killAt).filter((item) => item.kind === 'reading');
    const deadline = readings.length ? readings.at(-1).at + CLEANUP_BOUND : undefined;
    const first = items.slice(killAt + 1).find((item) => item.kind === 'request');
    result.postKill = first === undefined ? { kind: 'none' } : { ...exitOutcome(first, deadline ?? Infinity, tool), argv: first.argv ?? null, rows: undefined, timedOutBefore: timedOut };
    // The members L0 could not end, as `emptied` decides them from its reads of the group after the
    // kill: each member the last answered read found alive, where a later read was cut by the bound
    // (late, or timed out). An answer with none alive ends the reads; a failed one is read again.
    let living;
    result.unended = [];
    for (const request of items.slice(killAt + 1).filter((item) => item.kind === 'request' && item.argv?.join(' ') === `-g ${group} -o pid=,stat=,xstat=`)) {
      const outcome = exitOutcome(request, deadline ?? Infinity, tool);
      if (outcome.kind === 'answered') {
        living = [...outcome.rows].filter(([, state]) => live(state)).map(([pid]) => pid);
        if (living.length === 0) break;
      } else if (outcome.kind === 'late' || outcome.kind === 'timeout') {
        result.unended = living ?? [];
        break;
      }
    }
  }
  return result;
}

/** What `exitSighting` found, as one JSON-ready record for a diagnostic. */
const exitSummary = (exit) => ({ ...exit, identities: Object.fromEntries([...exit.identities].map(([pid, { names, commands }]) => [pid, { names: [...names], commands: [...commands] }])) });

/**
 * The traced real-deadline cutoff of an exit cell: the exit caller ended, its private retention is
 * whole, the census or confirmation was cut at its real bound with no confirming answer, L0 sent
 * the group's kill and it reached the group, and L0 recorded exactly one kill of the group with
 * the complete reason its branch gives, and named no process by an identity no read returned.
 */
function exitCutoff(directory, exit, { prepared, status, stderr, events }) {
  assert.equal(status, 0, stderr);
  if (prepared) {
    const retained = sightingAttempts.get(directory)?.snapshotReport;
    assert.equal(retained?.close.state, 'closed', 'the exit caller did not close before private retention');
    assert.equal(retained.copy, 'byte-complete-at-snapshot', 'the private fixture copy was incomplete');
    assert.deepEqual(retained.errors, [], 'private retention reported an error');
  }
  const observation = sightingAttempts.get(directory);
  if (observation?.snapshotReport) {
    // Every read the stand-in started has a settled original, and no other does: a read L0 cut
    // before it started, or refused, has none, and a timed-out one keeps its partial original.
    assert.equal(observation.snapshotReport.reads, 'settled-returned-originals', 'an outer read original was missing or unresolved');
    const retained = linesOf(join(observation.target, 'settled', 'fixture'), 'sighting-reads/trace.jsonl');
    const starts = retained.filter(({ kind }) => kind === 'start');
    const ends = retained.filter(({ kind }) => kind === 'end' || kind === 'threw');
    const spawned = exitTimeline(directory).filter((item) => item.kind === 'request' && item.spawned);
    assert.deepEqual(starts.map(({ argv }) => argv.join(' ')), spawned.map(({ argv }) => argv.join(' ')), 'the retained originals differ from the reads L0 started');
    assert.deepEqual(ends.map(({ id }) => id), starts.map(({ id }) => id), 'a started read has no retained end');
    assert.deepEqual(ends.map(({ error }) => error?.code === 'ETIMEDOUT'), spawned.map(({ error }) => error === 'ETIMEDOUT'), 'a timed-out read was retained as answered, or the reverse');
  }
  const { group } = exit;
  // The decisive real deadline of each bounded step that cut: the census step for C2, C2u, C3 and
  // C4, the confirmation step for F1, F2 and F5. A C4 census timeout stays asserted after its
  // refused confirmation.
  const deadlineCut = (cut, step, bound) => {
    assert.ok(cut, `the ${step} step names no read or deadline that its real bound cut`);
    assert.equal(cut.step, step);
    assert.equal(cut.deadline - cut.remaining, cut.at, `the ${step} cut's remaining time is not measured from its deadline`);
    if (cut.kind === 'timeout') assert.ok(cut.timeout > 0 && cut.timeout === cut.remaining && cut.timeout <= bound, `the timed-out ${step} read was not bounded by its real deadline: ${JSON.stringify(cut)}`);
    else if (cut.kind === 'late' || cut.kind === 'spent') assert.ok(cut.remaining <= 0, `the ${step} read cut before it started, or the spent deadline, had time left: ${JSON.stringify(cut)}`);
    else if (cut.kind === 'refused') assert.ok(cut.remaining > 0 && cut.timeout === null, `the refused ${step} read had no time left or started: ${JSON.stringify(cut)}`);
    else assert.fail(`the ${step} cut is a ${cut.kind}, not a real-deadline cut: ${JSON.stringify(cut)}`);
  };
  if (['C2', 'C2u', 'C3', 'C4'].includes(exit.C)) {
    deadlineCut(exit.censusCut, 'census', CLEANUP_BOUND);
    assert.equal(exit.censusCut.deadline, exit.censusDeadline, 'the census cut is not at the census step\'s 1,000 ms deadline');
    if (exit.C === 'C4') assert.equal(exit.censusCut.kind, 'timeout', 'a C4 return was not cut by a started census timeout');
    if (exit.C === 'C3') assert.equal(exit.censusCut.kind, 'late', 'a C3 return was not cut before its read started');
  }
  if (exit.F !== undefined) {
    deadlineCut(exit.confirmCut, 'confirm', 2 * CLEANUP_BOUND);
    if (/^F1/.test(exit.F)) assert.ok(exit.spentAt >= exit.decisionDeadline, 'the confirmation deadline was not spent');
    if (exit.F === 'F2z') assert.equal(exit.censusCut?.kind, 'timeout', 'a refused confirmation followed no census timeout');
  }
  assert.deepEqual(exit.kill, { sent: true, ok: true, code: null }, 'the group kill was not sent, or did not reach the group');
  const kills = events.filter(({ event, group: id }) => event === 'group.killed' && id === group);
  assert.equal(kills.length, 1, `the group kill was not recorded once: ${JSON.stringify(events)}`);
  assert.equal(kills[0].census, exit.reason, 'the group kill does not carry the reason its cutoff branch gives');
  // Every event, exactly, against the multiset the exit's reads support: each supported event is
  // its kind and its whole field set, each field with the values a read gave L0 for it, so an event
  // with a field added, changed or missing, or one more event of any kind, matches none.
  const unendedPids = new Set(exit.unended ?? []);
  const named = (pid) => exit.identities.get(pid) ?? { names: new Set(), commands: new Set() };
  // A member's name and command line, where a read returned one, as `described` and the census give them.
  const identified = (pid, required) => {
    const { names, commands } = named(pid);
    return { ...(required || names.size ? { name: [...names] } : {}), ...(required || commands.size ? { cmd: [...commands] } : {}) };
  };
  const supported = [
    { event: 'group.killed', group: [group], census: [exit.reason] },
    ...(exit.unnamed ? [] : exit.named.filter((pid) => !unendedPids.has(pid)).map((pid) => ({ event: 'survivor.killed', pid: [pid], ...identified(pid, true) }))),
    ...[...unendedPids].map((pid) => ({ event: 'survivor.unended', pid: [pid], ...identified(pid, false), reason: [`still alive when the exit cleanup's read bound of ${CLEANUP_BOUND} ms ran out`] })),
  ];
  const fits = (record, spec) => {
    const keys = Object.keys(record).sort();
    const wanted = Object.keys(spec).sort();
    return JSON.stringify(keys) === JSON.stringify(wanted) && record.event === spec.event && wanted.filter((key) => key !== 'event').every((key) => spec[key].includes(record[key]));
  };
  const unmatched = [...supported];
  const unsupported = events.filter((record) => {
    const at = unmatched.findIndex((spec) => fits(record, spec));
    if (at < 0) return true;
    unmatched.splice(at, 1);
    return false;
  });
  assert.deepEqual({ unsupported, unmatched }, { unsupported: [], unmatched: [] }, `the exit's events differ from those its reads support: ${JSON.stringify(events)}`);
  for (const record of events.filter(({ pid }) => pid !== undefined)) {
    if (record.name === undefined && record.cmd === undefined) continue;
    const returned = exit.identities.get(record.pid);
    assert.ok(returned?.names.has(record.name) && returned.commands.has(record.cmd), `an identity no read returned was recorded: ${JSON.stringify(record)}`);
  }
  const ended = events.filter(({ event }) => event === 'survivor.killed').map(({ pid }) => pid).sort();
  const unended = new Set(events.filter(({ event }) => event === 'survivor.unended').map(({ pid }) => pid));
  assert.deepEqual(ended, exit.unnamed ? [] : exit.named.filter((pid) => !unended.has(pid)).sort(), 'the named kills differ from what the read by pid returned');
  if (exit.postKill?.timedOutBefore) assert.notEqual(exit.postKill.kind, 'answered', 'a post-kill read answered through a ps already timed out');
  const trace = existsSync(join(directory, 'sighted-ps.log')) ? read(directory, 'sighted-ps.log') : '';
  const result = { directory, events, group, two: pidIn(directory, 'two'), trace, exit };
  exitCutoffs.add(directory);
  exitCutoffs.add(events);
  return result;
}

/** Confirms a refused prepared root leaves no fixture scratch or caller process to account for. */
async function deniedPreparedRoot(t, explicit, suite) {
  const prior = {
    explicit: process.env.C615_SIGHTING_EVIDENCE_ROOT,
    suite: process.env.C615_EVIDENCE_ROOT,
  };
  const assign = (name, value) => {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  };
  assert.ok(process.env.TMPDIR, 'a prepared-root refusal needs the suite scratch root');
  const priorTmpdir = process.env.TMPDIR;
  const isolated = temporaryDirectory('c615-refused-root-', { context: t });
  try {
    process.env.TMPDIR = isolated;
    const sentinel = temporaryDirectory('c615-refused-sentinel-', { context: t });
    assert.equal(resolve(sentinel, '..'), resolve(isolated), 'the refusal scratch root did not follow TMPDIR');
    const before = readdirSync(isolated).sort();
    assign('C615_SIGHTING_EVIDENCE_ROOT', explicit);
    assign('C615_EVIDENCE_ROOT', suite);
    await assert.rejects(censusExit(t, 'U2'), /prepared sighting needs private returned-read originals/);
    assert.deepEqual(readdirSync(isolated).sort(), before, 'a refused root started fixture scratch');
  } finally {
    process.env.TMPDIR = priorTmpdir;
    assign('C615_SIGHTING_EVIDENCE_ROOT', prior.explicit);
    assign('C615_EVIDENCE_ROOT', prior.suite);
  }
}

/** Retains a rejected root input and the pre-process scratch made by the exit fixture. */
async function deniedPreparedRootType(t, route, kind = 'file') {
  const prior = {
    explicit: process.env.C615_SIGHTING_EVIDENCE_ROOT,
    suite: process.env.C615_EVIDENCE_ROOT,
  };
  const root = realpathSync.native(prior.suite || prior.explicit);
  const checkout = realpathSync.native(process.cwd());
  const priorTmpdir = process.env.TMPDIR;
  const scratch = realpathSync.native(temporaryDirectory('c615-refused-type-', { context: t }));
  process.env.TMPDIR = scratch;
  assert.ok(root !== checkout && !root.startsWith(`${checkout}/`) && root !== scratch && !root.startsWith(`${scratch}/`) && (lstatSync(root).mode & 0o077) === 0,
    'the type refusal needs a private outer evidence root');
  const attempt = join(root, `root-type-${randomUUID()}`);
  mkdirSync(attempt, { mode: 0o700 });
  let selected = join(attempt, 'selected-file');
  if (kind === 'symlink') {
    const destination = join(attempt, 'valid-directory');
    mkdirSync(destination, { mode: 0o700 });
    symlinkSync(destination, selected);
    assert.equal(realpathSync.native(selected), destination, 'the selected link did not target the valid directory');
    assert.ok(lstatSync(selected).isSymbolicLink(), 'the selected root was not a link');
  } else if (kind === 'file') {
    writeFileSync(selected, '', { flag: 'wx', mode: 0o600 });
    assert.ok(lstatSync(selected).isFile(), 'the selected root was not a regular file');
  } else if (kind === 'checkout') {
    selected = checkout;
  } else if (kind === 'nested') {
    selected = scratch;
  } else if (kind === 'mode') {
    mkdirSync(selected, { mode: 0o700 });
    chmodSync(selected, 0o755);
    assert.equal(lstatSync(selected).mode & 0o077, 0o055, 'the selected root does not expose group/other mode bits');
  } else if (kind === 'access') {
    mkdirSync(selected, { mode: 0o700 });
    chmodSync(selected, 0o500);
    assert.equal(lstatSync(selected).mode & 0o077, 0, 'the selected root is not private');
  } else if (kind === 'absent') {
    assert.equal(existsSync(selected), false, 'the selected root unexpectedly exists');
  } else if (kind === 'lstat-error' || kind === 'realpath-error'
    || kind === 'checkout-error' || kind === 'scratch-error') {
    mkdirSync(selected, { mode: 0o700 });
    sightingRootFaults.set(selected, kind);
  } else {
    assert.fail(`unknown refused-root fixture: ${kind}`);
  }
  const before = new Set(readdirSync(scratch));
  let refusal;
  try {
    if (route === 'explicit') {
      process.env.C615_SIGHTING_EVIDENCE_ROOT = selected;
      process.env.C615_EVIDENCE_ROOT = root;
    } else {
      delete process.env.C615_SIGHTING_EVIDENCE_ROOT;
      process.env.C615_EVIDENCE_ROOT = selected;
    }
    try { await censusExit(t, 'U2', 'omit', controlledDirectory); }
    catch (error) { refusal = error; }
  } finally {
    try {
      sightingRootFaults.delete(selected);
      if (kind === 'access') chmodSync(selected, 0o700);
      const added = readdirSync(scratch).filter((name) => !before.has(name));
      writeFileSync(join(attempt, 'refusal.json'), JSON.stringify({ route, scratchEntries: added.length }) + '\n', { flag: 'wx', mode: 0o600 });
      if (added.length === 1) cpSync(join(scratch, added[0]), join(attempt, 'scratch'), { recursive: true, force: false, errorOnExist: true });
    } finally {
      if (priorTmpdir === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = priorTmpdir;
      if (prior.explicit === undefined) delete process.env.C615_SIGHTING_EVIDENCE_ROOT;
      else process.env.C615_SIGHTING_EVIDENCE_ROOT = prior.explicit;
      if (prior.suite === undefined) delete process.env.C615_EVIDENCE_ROOT;
      else process.env.C615_EVIDENCE_ROOT = prior.suite;
    }
  }
  assert.deepEqual(readdirSync(join(attempt, 'scratch')).sort(), ['hold'], 'the refused root allowed a fixture process or script to start');
  assert.match(refusal?.message ?? '', kind === 'absent' ? /ENOENT/ : kind.endsWith('-error') ? /forced .* failure/ : kind === 'access' ? /EACCES/ : kind === 'mode' || kind === 'checkout' || kind === 'nested'
    ? /the sighting evidence root must be private/ : /the sighting evidence root is unsafe/, 'the selected root did not produce the required refusal');
}

/** The ordered arguments and response rows of the stand-in's complete read log. */
function sightingReads(trace) {
  return trace.split(/(?=READ )/).filter(Boolean).map((block) => {
    const [first, ...rows] = block.trimEnd().split('\n');
    return { args: first.slice(5), rows };
  });
}

/** Binds every prepared log block to one complete, ordered outer returned read. */
function completePreparedSightingReads(directory, trace) {
  const original = readFileSync(join(directory, 'sighted-ps.log'), 'utf8');
  assert.ok(trace === original || trace === original.trim(),
    'prepared sighting log differs from the consumed trace');
  assert.ok(original.endsWith('\n'), 'prepared sighting log is partial');
  const lines = original.slice(0, -1).split('\n');
  const blocks = [];
  for (let at = 0; at < lines.length;) {
    const read = lines[at++];
    assert.match(read, /^READ .+$/, 'prepared sighting READ is missing or malformed');
    const phase = lines[at++];
    assert.match(phase, /^PHASE (before-kill|after-kill)$/, 'prepared sighting PHASE is missing or malformed');
    const rows = [];
    while (at < lines.length && lines[at].startsWith('ROW ')) rows.push(lines[at++].slice(4));
    assert.ok(rows.length > 0, 'prepared sighting ROW is missing');
    const id = `r${String(blocks.length + 1).padStart(6, '0')}`;
    assert.equal(lines[at++], 'END', `prepared read ${id} END is missing or malformed`);
    blocks.push({ args: read.slice(5), phase: phase.slice(6), stdout: rows.join('\n') + '\n' });
  }
  const readRoot = join(directory, 'sighting-reads');
  const raw = readFileSync(join(readRoot, 'trace.jsonl'), 'utf8');
  assert.ok(raw.endsWith('\n'), 'prepared outer read trace is partial');
  const records = raw.slice(0, -1).split('\n').map((line) => JSON.parse(line));
  assert.equal(records.length, blocks.length * 2, 'prepared log and outer read counts differ');
  const files = new Set(['trace.jsonl']);
  const tool = join(directory, 'ps-sighted');
  blocks.forEach((block, index) => {
    const start = records[2 * index];
    const end = records[2 * index + 1];
    const id = `r${String(index + 1).padStart(6, '0')}`;
    assert.equal(start.kind, 'start', `prepared read ${id} has no start`);
    assert.equal(end.kind, 'end', `prepared read ${id} did not return`);
    assert.equal(start.id, id);
    assert.equal(end.id, id);
    assert.equal(start.tool, tool);
    assert.ok(Array.isArray(start.argv) && start.argv.every((arg) => typeof arg === 'string'));
    assert.equal(start.argv.join(' '), block.args, `prepared read ${id} argv differs from log`);
    assert.equal(start.callerExitMarked, true);
    assert.ok(BigInt(end.endedNs) >= BigInt(start.startedNs), `prepared read ${id} ended before start`);
    if (index > 0) assert.ok(BigInt(start.startedNs) >= BigInt(records[2 * index - 1].endedNs), `prepared read ${id} began before its predecessor ended`);
    assert.equal(end.status, 0, `prepared read ${id} failed`);
    assert.equal(end.error, null, `prepared read ${id} returned an error`);
    assert.equal(end.signal, null, `prepared read ${id} was interrupted`);
    assert.equal(end.returnedStreams, 'settled-return', `prepared read ${id} returned partial streams`);
    for (const stream of ['stdout', 'stderr']) {
      const value = end[stream];
      const file = `${id}.${stream}.utf8`;
      assert.equal(value?.present, true, `prepared read ${id} ${stream} was absent`);
      assert.equal(value.type, 'string', `prepared read ${id} ${stream} was not a string`);
      assert.equal(value.file, file, `prepared read ${id} ${stream} original was misnamed`);
      const bytes = readFileSync(join(readRoot, file));
      files.add(file);
      assert.equal(value.bytes, bytes.length, `prepared read ${id} ${stream} byte count changed`);
      assert.equal(value.sha256, createHash('sha256').update(bytes).digest('hex'), `prepared read ${id} ${stream} digest changed`);
      assert.deepEqual(bytes, Buffer.from(stream === 'stdout' ? block.stdout : ''),
        `prepared read ${id} ${stream} differed from the complete log answer`);
    }
  });
  assert.deepEqual(new Set(readdirSync(readRoot)), files, 'prepared outer read file inventory differs');
}

/** Requires one settled outer answer with the exact read ID, argv and returned strings. */
function answeredSightingRead(directory, trace, argv, phase, occurrence = 0) {
  completePreparedSightingReads(directory, trace);
  const records = linesOf(directory, 'sighting-reads/trace.jsonl');
  const tool = join(directory, 'ps-sighted');
  const reads = sightingReads(trace);
  const matches = reads.flatMap((row, index) => row.args === argv.join(' ') && row.rows.includes(`PHASE ${phase}`) ? [index] : []);
  assert.ok(matches.length > occurrence, `no ${phase} fixture response at occurrence ${occurrence} with exact argv`);
  const index = matches[occurrence];
  const expected = reads[index].rows.filter((row) => row.startsWith('ROW ')).map((row) => row.slice(4)).join('\n') + '\n';
  const start = records[2 * index];
  assert.equal(start.kind, 'start');
  assert.equal(start.tool, tool);
  assert.deepEqual(start.argv, argv);
  assert.equal(start.id, `r${String(index + 1).padStart(6, '0')}`);
  assert.equal(start.callerExitMarked, true, 'the sighting read began before caller exit');
  const ends = records.filter((row) => row.id === start.id && row.kind !== 'start');
  assert.equal(ends.length, 1, `outer read ${start.id} did not settle exactly once`);
  const [end] = ends;
  assert.equal(end.kind, 'end');
  assert.equal(end.status, 0);
  assert.equal(end.error, null);
  assert.equal(end.signal, null);
  assert.equal(end.returnedStreams, 'settled-return');
  assert.ok(BigInt(end.endedNs) >= BigInt(start.startedNs), 'the outer read ended before it started');
  const returned = (name) => {
    const value = end[name];
    assert.equal(value?.present, true);
    assert.equal(value.type, 'string');
    assert.ok(typeof value.file === 'string');
    const bytes = readFileSync(join(directory, 'sighting-reads', value.file));
    assert.equal(bytes.length, value.bytes, `outer read ${start.id} ${name} byte count changed`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), value.sha256, `outer read ${start.id} ${name} digest changed`);
    return bytes.toString('utf8');
  };
  const stdout = returned('stdout');
  assert.ok(stdout.length > 0, `outer read ${start.id} returned no state rows`);
  assert.equal(returned('stderr'), '', `outer read ${start.id} returned stderr`);
  assert.equal(stdout, expected, `outer read ${start.id} differs from the completed fixture response`);
  return { start, end, stdout };
}

/** Requires an answered post-kill read that omitted the target, not just a fixture label. */
function assertPostKillOmission(trace, group, two, path) {
  const args = `-g ${group} -o pid=,stat=${path === 'exit' ? ',xstat=' : ''}`;
  const after = sightingReads(trace).filter(({ args: readArgs, rows }) => readArgs === args && rows.includes('PHASE after-kill'));
  assert.ok(after.length > 0, `no post-kill response for the omitted member: ${trace}`);
  assert.ok(after.every(({ rows }) => rows.every((row) => !new RegExp(`^ROW\\s+${two}(?:\\s|$)`).test(row))), `a post-kill response listed the omitted member: ${trace}`);
}

/** Checks each accepted cache byte against the complete original from its own real preparatory read. */
function assertPreparedCache(retained, cell) {
  const prepared = join(retained, 'sighting-prepared');
  const ids = ['group', 'one', 'two'].map((name) => Number(readFileSync(join(retained, `${name}.pid`), 'utf8')));
  assert.equal(new Set(ids).size, 3, 'the prepared PIDs were not distinct');
  const expectedArgv = [
    ...ids.map((pid) => ['-p', String(pid), '-o', 'lstart=']),
    ['-ww', '-g', String(ids[0]), '-o', 'pid=,stat='],
    ['-ww', '-g', String(ids[0]), '-o', 'pid=,command='],
    ...ids.map((pid) => ['-p', String(pid), '-o', 'ucomm=']),
    ...ids.map((pid) => ['-p', String(pid), '-o', 'lstart=']),
    ['-ww', '-g', String(ids[0]), '-o', 'pid=,stat='],
  ];
  const records = expectedArgv.map((argv, index) => {
    const id = String(index + 1).padStart(3, '0');
    const start = JSON.parse(readFileSync(join(prepared, `${id}.start.json`), 'utf8'));
    const end = JSON.parse(readFileSync(join(prepared, `${id}.json`), 'utf8'));
    assert.equal(start.source, ('real-' + PS), `preparation read ${id} was not the real tool`);
    assert.equal(end.source, ('real-' + PS), `preparation return ${id} was not the real tool`);
    assert.equal(start.clockSource, 'real-monotonic-clock', `preparation read ${id} used a synthetic clock`);
    assert.equal(end.clockSource, 'real-monotonic-clock', `preparation return ${id} used a synthetic clock`);
    assert.equal(start.tool, PS, `preparation read ${id} did not identify its tool`);
    assert.equal(end.tool, PS, `preparation return ${id} did not identify its tool`);
    assert.deepEqual(start.args, argv, `preparation read ${id} used different argv`);
    assert.deepEqual(end.args, argv, `preparation return ${id} used different argv`);
    assert.equal(end.status, 0, `preparation read ${id} failed`);
    assert.equal(end.error, null, `preparation read ${id} returned an error`);
    assert.equal(end.signal, null, `preparation read ${id} was interrupted`);
    assert.ok(start.timeout > 0 && start.timeout <= BACKSTOP, `preparation read ${id} exceeded its ${BACKSTOP} ms admission timeout`);
    assert.ok(BigInt(end.endedNs) >= BigInt(start.startedNs), `preparation read ${id} ended before start`);
    assert.ok(BigInt(end.endedNs) - BigInt(start.startedNs) <= BigInt(start.timeout) * 1_000_000n,
      `preparation read ${id} exceeded its actual admission deadline`);
    const returned = {};
    for (const stream of ['stdout', 'stderr']) {
      assert.equal(end.streams[stream].type, 'string', `preparation read ${id} had no returned ${stream}`);
      assert.equal(end.streams[stream].file, `${id}.${stream}.utf8`);
      returned[stream] = readFileSync(join(prepared, end.streams[stream].file), 'utf8');
    }
    assert.equal(returned.stderr, '', `preparation read ${id} returned stderr`);
    assert.ok(returned.stdout.length > 0, `preparation read ${id} returned no required answer`);
    return { start, end, ...returned };
  });
  assert.ok(BigInt(records.at(-1).end.endedNs) - BigInt(records[0].start.startedNs) <= BigInt(2 * BACKSTOP) * 1_000_000n,
    `the prepared answer exceeded its ${2 * BACKSTOP} ms admission deadline`);
  assert.equal(readFileSync(join(retained, 'sighting-cache.state'), 'utf8'), records[3].stdout);
  assert.equal(readFileSync(join(retained, 'sighting-cache.command'), 'utf8'), records[4].stdout);
  ids.forEach((pid, index) => {
    assert.equal(readFileSync(join(retained, `sighting-cache.name.${pid}`), 'utf8'), records[5 + index].stdout,
      `prepared name for ${pid} differs from its returned original`);
    assert.equal(readFileSync(join(retained, `sighting-cache.birth.${pid}`), 'utf8'), records[index].stdout.replace(/\n$/, ''),
      `prepared start text for ${pid} differs from its first return`);
    assert.equal(records[8 + index].stdout, records[index].stdout, `prepared start text for ${pid} changed`);
  });
  assert.deepEqual(new Set(readdirSync(prepared).filter((name) => name.endsWith('.start.json'))),
    new Set(expectedArgv.map((_, index) => `${String(index + 1).padStart(3, '0')}.start.json`)));
  assert.equal(readFileSync(join(retained, 'sighting-cache.ready'), 'utf8'), '');
  const minimumReads = {
    B: { state: 2, command: 2 },
    U2: { state: 2, command: 2 },
    A: { state: 3, command: 2 },
  }[cell];
  assert.ok(minimumReads, `unknown prepared cache cell ${cell}`);
  const group = ids[0];
  const target = ids[2];
  const count = { state: 0, command: 0 };
  const log = readFileSync(join(retained, 'sighted-ps.log'), 'utf8');
  assert.ok(log.endsWith('\n'), 'the consumed fixture log is partial');
  for (const block of sightingReads(log).filter(({ rows }) => rows.includes('PHASE before-kill'))) {
    let source;
    let cut = false;
    if (block.args === `-ww -g ${group} -o pid=,stat=`) {
      cut = cell === 'A' ? count.state !== 1 : count.state > 0;
      count.state++;
      source = records[3].stdout;
    } else if (block.args === `-ww -g ${group} -o pid=,command=`) {
      cut = cell === 'A' || count.state >= 2 || (cell === 'U2' && count.command > 0);
      count.command++;
      source = records[4].stdout;
    } else {
      const name = /^-p (\d+) -o ucomm=$/.exec(block.args);
      if (name) {
        const index = ids.indexOf(Number(name[1]));
        assert.ok(index >= 0, 'a prepared name read used an unknown PID');
        source = records[5 + index].stdout;
      }
    }
    if (source === undefined) continue;
    const sourceRows = source.replace(/\n+$/, '').split('\n');
    const expectedRows = cut ? sourceRows.filter((row) => !new RegExp(`^\\s*${target}(?:\\s|$)`).test(row)) : sourceRows;
    const observedRows = block.rows.filter((row) => row.startsWith('ROW ')).map((row) => row.slice(4));
    assert.deepEqual(observedRows, expectedRows,
      `consumed cached answer differed from its preparatory original: ${block.args}`);
  }
  assert.ok(count.state >= minimumReads.state, 'the prepared state cache read count changed');
  assert.ok(count.command >= minimumReads.command, 'the prepared command cache read count changed');
  return { ids, records };
}

function prepareNameBytes(directory, raw) {
  const reader = (tool, argv) => {
    assert.equal(tool, PS);
    const stdout = argv.at(-1) === 'lstart=' ? 'Mon Oct 11 10:00:00 2026\n'
      : argv.at(-1) === 'pid=,stat=' ? '42001 S\n42002 S\n42003 S\n'
        : argv.at(-1) === 'pid=,command=' ? '42001 sh\n42002 sh\n42003 sh\n' : raw;
    return fakeHost({ reads: [{ stdout }] }).host.spawnSync(tool, argv);
  };
  prepareSighting(directory, { reader, clock: () => 0n });
}

/** Makes one private, labelled synthetic preparation input without starting a fixture process. */
function syntheticPreparationDirectory(name, ids = [42001, 42002, 42003]) {
  const outer = realpathSync.native(process.env.C615_EVIDENCE_ROOT);
  const directory = join(outer, `preparation-${name}-${randomUUID()}`);
  mkdirSync(directory, { mode: 0o700 });
  writeFileSync(join(directory, 'sighting-prepare'), '', { flag: 'wx', mode: 0o600 });
  ['group', 'one', 'two'].forEach((part, index) => {
    writeFileSync(join(directory, `${part}.pid`), String(ids[index]), { flag: 'wx', mode: 0o600 });
  });
  return directory;
}

/** Overrides only the nested command boundary in ownership regressions. */
const nestedRunControls = new WeakMap();

// The deterministic guard refuses process starts. Only the real fixtures need a process sweep.
function controlledDirectory(t) {
  return holdFile(temporaryDirectory('rigger-process-', { context: t }));
}

function nestedDirectory(t) {
  return nestedRunControls.has(t) ? controlledDirectory(t) : holding(t);
}

const nestedSpawn = (t, ...args) => (nestedRunControls.get(t)?.spawn ?? spawn)(...args);

/**
 * Reads only one recorded PID. The tool seam belongs to cancellation regressions; normal reads
 * retain ps's exact argv and returned fields.
 */
async function nestedPs(pid, fields, signal, tool = {}) {
  signal.throwIfAborted();
  const command = tool.command ?? PS;
  const args = tool.args ?? ['-ww', '-p', String(pid), '-o', fields];
  tool.onStart?.({ requestedPid: pid, command, args });
  const child = (tool.spawn ?? spawn)(command, args, {
    env: { ...process.env, LC_ALL: 'C', TZ: 'UTC0' },
    stdio: ['ignore', 'pipe', 'pipe'], signal, killSignal: 'SIGKILL',
  });
  let stdout = '';
  let stderr = '';
  let error;
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  child.on('error', (failure) => { error = failure; });
  const closed = new Promise((resolve) => child.once('close', (status, signal) => resolve({ status, signal })));
  tool.onSpawn?.(child);
  const ending = await closed;
  const observed = { pid: child.pid, command, args, ...ending, error, stdout, stderr };
  tool.onClose?.(observed);
  return observed;
}

/** Reads only the explicitly recorded payload PID, retaining the OS birth and full command. */
async function nestedProcessIdentity(pid, signal, tool) {
  const result = await nestedPs(pid, 'lstart=,stat=,command=', signal, tool);
  const report = () => tool?.onIdentity?.({
    psStatus: Number.isInteger(result.status) ? result.status : null,
    psSignal: ['SIGKILL', 'SIGTERM', 'SIGINT', 'SIGABRT'].includes(result.signal) ? result.signal : result.signal ? 'other' : null,
    psError: result.error ? (['ABORT_ERR', 'ETIMEDOUT', 'ESRCH', 'EPERM', 'EACCES'].includes(result.error.code) ? result.error.code : 'other') : null,
  });
  const fail = (error) => {
    report();
    error.observation = { ...result, error: result.error ? { name: result.error.name, message: result.error.message, code: result.error.code } : undefined };
    throw error;
  };
  if (signal.aborted) fail(result.error ?? new Error('recorded process observation aborted', { cause: signal.reason }));
  if (result.status === 1 && !result.stdout.trim() && !(tool?.alive ?? alive)(pid)) { report(); return { pid, state: 'absent' }; }
  if (result.error) fail(result.error);
  const fields = /^(.+? \d{4})\s+(\S+)\s+(.+)$/.exec(result.stdout.trim());
  if (result.status !== 0 || !fields) fail(new Error('cannot observe recorded descendant ' + pid + ': ' + JSON.stringify(result)));
  const [, birth, stat, command] = fields;
  report();
  return { pid, birth, command, stat, state: stat.startsWith('Z') ? 'Z' : 'live' };
}

/**
 * A dying read is the recorded process trying to exit: ps has lost its arguments and prints the
 * name alone, with the E flag after a run state other than Z. It earns no credit and no signal.
 */
function nestedDyingRead(recorded, current) {
  const name = recorded.command.split(' ')[0].split('/').at(-1);
  return current.pid === recorded.pid && current.birth === recorded.birth && current.command === `(${name})`
    && typeof current.stat === 'string' && !current.stat.startsWith('Z') && current.stat.slice(1).includes('E');
}

/** A ps state column for the safe records: a known run state, then known flags; any other token could be command text. */
function nestedStateColumn(stat) {
  if (stat === undefined) return null;
  return /^[DIRSTUWXZt?][+<>AELNSsVWXl]*$/.test(stat) ? stat : 'unrecognized';
}

/** Classifies one answer without copying its command or birth into diagnostic output. */
function nestedObservationState(recorded, current) {
  if (current.state === 'absent') return 'absent';
  if (current.pid !== recorded.pid) return 'changed-pid';
  if (current.birth !== recorded.birth) return 'birth-mismatch';
  if (current.state === 'Z') return 'zombie';
  if (current.state === 'live') return current.command === recorded.command ? 'live-matching' : nestedDyingRead(recorded, current) ? 'dying' : 'live-changed-command';
  return 'unconfirmed';
}

function nestedMatchClass(answer, recorded) {
  return typeof answer === 'string' ? answer === recorded ? 'match' : 'mismatch' : 'unavailable';
}

/** A recorded descendant's PID never grants permission to signal a different birth or command. */
async function endNestedDescendant(t, control) {
  const recorded = await control?.descendant?.();
  if (!recorded) return 'none';
  let psResult;
  const observe = control.observe ?? ((pid) => nestedProcessIdentity(pid, control.observationSignal ?? t.signal, {
    ...control.psTool?.(), onIdentity: (result) => { psResult = result; },
  }));
  const signal = control.signal ?? process.kill;
  let sequence = 0;
  let signalled = false;
  let dying = false;
  /** Once a read is dying, only a dying, Z or absent read can be the same process. */
  const sameProcess = (read) => {
    const dyingRead = nestedDyingRead(recorded, read);
    const same = read.pid === recorded.pid && read.birth === recorded.birth
      && (read.state === 'Z' || dyingRead || (!dying && read.command === recorded.command));
    dying ||= dyingRead;
    return same;
  };
  const observeRead = async (phase) => {
    const readSequence = ++sequence;
    psResult = undefined;
    let current;
    try { current = await observe(recorded.pid); }
    catch (error) {
      const observationSignal = control.observationSignal ?? t.signal;
      const refusalClass = observationSignal.aborted
        ? observationSignal.reason?.code === 'ETIMEDOUT' ? 'timeout' : 'aborted'
        : psResult?.psStatus === 0 ? 'malformed' : 'read-error';
      control.onObservation?.({ phase, sequence: readSequence, requestedPid: recorded.pid, pidSource: 'requested', readOutcome: 'refused', refusalClass, state: 'unconfirmed', birthMatch: 'unavailable', commandMatch: 'unavailable', psStatus: null, psSignal: null, psError: 'unavailable', ...psResult });
      throw error;
    }
    control.onObservation?.({
      phase, sequence: readSequence, requestedPid: recorded.pid, pidSource: 'requested', readOutcome: 'answered', state: nestedObservationState(recorded, current),
      birthMatch: nestedMatchClass(current.birth, recorded.birth),
      commandMatch: nestedDyingRead(recorded, current) ? 'dying-name' : nestedMatchClass(current.command, recorded.command),
      stat: nestedStateColumn(current.stat),
      ...psResult,
    });
    return current;
  };
  try {
  for (;;) {
    (control.observationSignal ?? t.signal).throwIfAborted();
    const current = await observeRead(signalled ? 'after-signal' : 'before-signal');
    (control.observationSignal ?? t.signal).throwIfAborted();
    if (current.state === 'absent') return 'absent';
    if (!sameProcess(current)) {
      throw new Error(`recorded descendant identity changed: ${JSON.stringify({ recorded, current })}`);
    }
    if (current.state === 'Z') return 'Z';
    if (current.state !== 'live') throw new Error(`recorded descendant state unknown: ${JSON.stringify(current)}`);
    if (!dying) {
    try { signal(recorded.pid, 'SIGKILL'); }
    catch (error) {
      control.onSignal?.({ requestedPid: recorded.pid, result: ['ESRCH', 'EPERM'].includes(error.code) ? error.code : 'other' });
      throw error;
    }
    signalled = true;
    control.onSignal?.({ requestedPid: recorded.pid, result: 'returned' });
    const after = await observeRead('after-signal');
    (control.observationSignal ?? t.signal).throwIfAborted();
    if (after.state === 'absent') return 'absent';
    if (!sameProcess(after)) {
      throw new Error(`recorded descendant identity changed after signal: ${JSON.stringify({ recorded, current: after })}`);
    }
    if (after.state === 'Z') return 'Z';
    if (after.state !== 'live') throw new Error(`recorded descendant state unknown: ${JSON.stringify(after)}`);
    }
    const signalForObservation = control.observationSignal ?? t.signal;
    signalForObservation.throwIfAborted();
    await (control.turn ?? (() => new Promise((resolve) => setImmediate(resolve))))();
  }
  } finally {
    control.onObservationEnd?.({ expectedReads: sequence });
  }
}

/** Owns one recorded child/group until close; cancellation initiates cleanup before it returns. */
async function ownedNestedRun(t, args, options) {
  t.signal.throwIfAborted();
  const control = nestedRunControls.get(t);
  const run = nestedSpawn(t, process.execPath, args, { ...options, detached: true });
  let output = '';
  run.stdout.on('data', (chunk) => { output += chunk; });
  run.stderr.on('data', (chunk) => { output += chunk; });
  let live = true;
  let cancelled = false;
  let rejectClosed;
  const closed = new Promise((resolve, reject) => {
    rejectClosed = reject;
    run.once('error', reject);
    run.once('close', (status, signal) => {
      live = false;
      resolve({ status, signal });
    });
  });
  const abandoned = () => {
    if (!live) return;
    cancelled = true;
    if (run.exitCode !== null || run.signalCode !== null || !Number.isInteger(run.pid)) return;
    try { (control?.signal ?? process.kill)(-run.pid, 'SIGKILL'); }
    catch (error) {
      if (error.code !== 'ESRCH') {
        rejectClosed(new AggregateError([t.signal.reason, error], 'nested runner cancellation cleanup failed'));
      }
    }
  };
  t.signal.addEventListener('abort', abandoned, { once: true });
  // Only the containing regression's existing signal bounds post-cancellation observation.
  const observationSignal = control?.observationSignal;
  const observationEnded = () => rejectClosed(new AggregateError([
    cancelled ? t.signal.reason : new Error('nested runner still pending'),
    new Error(`recorded runner ${run.pid} did not report close before its enclosing bound`, { cause: observationSignal.reason }),
  ], 'nested runner close unconfirmed'));
  observationSignal?.addEventListener('abort', observationEnded, { once: true });
  if (observationSignal?.aborted) observationEnded();
  // Abort can be requested by an injected spawn boundary itself.
  if (t.signal.aborted) abandoned();
  try {
    const result = await closed;
    let descendantState;
    try { descendantState = await endNestedDescendant(t, control); }
    catch (error) {
      throw new AggregateError([cancelled ? t.signal.reason : new Error(`nested runner outcome ${JSON.stringify(result)}`), error], 'nested runner descendant cleanup failed');
    }
    if (cancelled) throw t.signal.reason;
    return { ...result, output, descendantState };
  } catch (error) {
    // This is an aggregate capture, not evidence of ordering between the two output streams.
    error.output = output;
    throw error;
  } finally {
    t.signal.removeEventListener('abort', abandoned);
    observationSignal?.removeEventListener('abort', observationEnded);
  }
}

/** Runs this file's test `title` alone, in its own runner, with every exit required to answer. */
async function answeredRun(t, title) {
  const pattern = `^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
  const env = { ...process.env, EXIT_SIGHTING_REQUIRES: 'answered' };
  delete env.NODE_TEST_CONTEXT;
  const { status: code, output } = await ownedNestedRun(t, ['--test', '--test-reporter=tap', `--test-name-pattern=${pattern}`, hostTestFile], { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  if (nestedRunControls.has(t)) return { status: code, output };
  t.diagnostic(output.split('\n').filter((line) => /^# (tests|pass|fail)|exitSighting/.test(line)).join('\n'));
  assert.equal(code, 0, output);
  // Node 20 counts the tests the pattern skips (CI run 38755885716); Node 26 does not. Either way exactly
  // one test passed, it is the one named, and none failed or was cancelled.
  assert.match(output, /^# pass 1$/m, output);
  assert.match(output, /^# fail 0$/m, output);
  assert.match(output, /^# cancelled 0$/m, output);
  assert.match(output, new RegExp(`^ok \\d+ - ${pattern.slice(1, -1)}$`, 'm'), output);
}

/** Accepts exactly the two process identities justified by the reached census reads. */
function assertSupportedEvents(events, expectedPids) {
  assert.equal(events.length, 2, 'the answered group and directory reads did not justify another forced-end event');
  assert.deepEqual(new Set(events.map(({ pid }) => pid)), new Set(expectedPids),
    'the group and directory results included an unobserved PID');
}

/**
 * The C615 directory listing observer (#757), a module every Node process of a nested C615
 * directory run loads first, through `NODE_OPTIONS`. Each step it sees is one append to one trace
 * file, so the trace's order is the order the steps happened across the parent, the caller and the
 * hold controller. In the parent it records the tail and caller handles, each `.kill` call and its
 * answer, the release writes, the command reads and the private copy. In the caller it records each
 * real `lsof` and `ps` read, with the budget it was given, how long it took and how the control's
 * `listsTail` reads a full listing, and then reads the tail's actual working directory itself.
 *
 * `C757_MODE` forces one state the control can meet. `hold-2000` holds the first full listing's
 * real `lsof` stopped before it runs until a controller has seen it held 2,000 ms, then lets it run
 * with its own arguments; `hold-until-gone` holds it until the caller's read timeout ends it.
 * `stderr` and `codeless-error` hand the first full listing back with a line on standard error, or
 * with an error carrying no code. The rest stop the control at one setup or teardown step. Run as
 * a script with `c757-hold-controller`, it is that controller.
 */
const C757_LISTING_OBSERVER = String.raw`
import fs from 'node:fs';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';
const tracePath = process.env.C757_TRACE;
const mode = process.env.C757_MODE ?? 'observe';
if (tracePath && !globalThis.c757Observer) {
  globalThis.c757Observer = true;
  const real = { ...fs };
  const realSpawn = childProcess.spawn;
  const realSpawnSync = childProcess.spawnSync;
  const targetDirectory = /\/c615-mac-directory-[^/]+$/;
  const nameOf = (path) => path.slice(path.lastIndexOf('/') + 1);
  const parentOf = (path) => path.slice(0, path.lastIndexOf('/'));
  const inTarget = (path) => typeof path === 'string' && targetDirectory.test(parentOf(path));
  const script = process.argv[1] ?? '';
  const role = process.argv[2] === 'c757-hold-controller' ? 'controller'
    : inTarget(script) && nameOf(script) === 'caller.mjs' ? 'caller'
    : process.env.NODE_TEST_CONTEXT && process.argv.some((arg) => typeof arg === 'string' && arg.endsWith('never-stop.test.mjs')) ? 'parent' : 'other';
  let sequence = 0;
  const mark = (event, fields = {}) => real.appendFileSync(tracePath, JSON.stringify({ role, pid: process.pid, sequence: ++sequence, ns: String(process.hrtime.bigint()), mode, event, ...fields }) + '\n');
  const errorOf = (error) => (error ? { name: error.name, code: error.code ?? null, message: error.message } : null);
  const pidClass = (pid) => (pid === undefined ? 'undefined' : Number.isSafeInteger(pid) && pid > 0 ? 'positive-safe' : 'defined-invalid');
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
  const forced = (what) => Object.assign(new Error('c757 forced ' + what), { code: 'C757_FORCED' });
  if (role === 'controller') {
    const held = process.argv[3];
    const caller = Number(process.argv[4]);
    const turn = () => new Promise((resolve) => setImmediate(resolve));
    let heldPid;
    while (heldPid === undefined) {
      const text = real.existsSync(held + '.pid') ? real.readFileSync(held + '.pid', 'utf8').trim() : '';
      if (text !== '') heldPid = Number(text);
      else if (!alive(caller)) { mark('hold-abandoned', { why: 'the caller ended before the hold began' }); process.exit(0); }
      else await turn();
    }
    while (!realSpawnSync(${JSON.stringify(PS)}, ['-o', 'stat=', '-p', String(heldPid)], { encoding: 'utf8' }).stdout.trim().startsWith('T')) {
      if (!alive(heldPid)) { mark('hold-abandoned', { why: 'the held read ended before it stopped', heldPid }); process.exit(0); }
      await turn();
    }
    const heldAt = process.hrtime.bigint();
    const heldFor = () => Number(process.hrtime.bigint() - heldAt) / 1e6;
    mark('held', { heldPid });
    for (;;) {
      if (!alive(heldPid)) { mark('held-ended-unreleased', { heldPid, heldMs: heldFor() }); process.exit(0); }
      if (!alive(caller)) { process.kill(heldPid, 'SIGKILL'); mark('held-killed-after-caller', { heldPid, heldMs: heldFor() }); process.exit(0); }
      if (mode === 'hold-2000' && heldFor() >= 2000) { process.kill(heldPid, 'SIGCONT'); mark('released', { heldPid, heldMs: heldFor() }); process.exit(0); }
      await turn();
    }
  }
  if (role === 'parent') {
    const handles = {};
    let targetDir;
    let stoppedCommand;
    const groupOf = (directory) => { try { return Number(real.readFileSync(directory + '/group.pid', 'utf8')); } catch { return undefined; } };
    const stopNewWork = () => { real.writeFileSync(process.env.C615_STOP_MARKER, ''); mark('stop-marker-written'); };
    const watch = (who, child) => {
      handles[who] = child;
      mark('handle-returned', { who, handlePid: child.pid ?? null, pidClass: pidClass(child.pid) });
      child.once('error', (error) => mark('handle-error', { who, error: errorOf(error) }));
      child.once('exit', (code, signal) => mark('handle-exit', { who, code, signal }));
      const kill = child.kill;
      child.kill = function (signal) {
        mark('handle-kill-call', { who, signal, handlePid: child.pid ?? null, pidClass: pidClass(child.pid), ended: child.exitCode !== null || child.signalCode !== null });
        try {
          const answer = kill.apply(this, arguments);
          mark('handle-kill-answer', { who, signal, answer });
          return answer;
        } catch (error) {
          mark('handle-kill-threw', { who, signal, error: errorOf(error) });
          throw error;
        }
      };
    };
    childProcess.spawn = function (command, args, options) {
      const tail = command === '/usr/bin/tail' && typeof options?.cwd === 'string' && targetDirectory.test(parentOf(options.cwd));
      const caller = Array.isArray(args) && inTarget(args[0]) && nameOf(args[0]) === 'caller.mjs';
      if (!tail && !caller) return realSpawn.apply(this, arguments);
      const who = tail ? 'tail' : 'caller';
      targetDir = parentOf(tail ? options.cwd : args[0]);
      let program = command;
      let given = options;
      if (tail && mode === 'tail-elsewhere') {
        given = { ...options, cwd: targetDir + '/elsewhere' };
        real.mkdirSync(given.cwd);
      }
      if ((tail && mode === 'tail-unstartable') || (caller && mode === 'caller-unstartable')) program = targetDir + '/c757-absent-program';
      mark('handle-spawn-call', { who, program, cwd: given?.cwd ?? null });
      const child = realSpawn.call(this, program, args, given);
      watch(who, child);
      if (caller && (mode === 'tail-ends' || mode === 'begin-exit-fails')) {
        process.kill(handles.tail.pid, 'SIGKILL');
        mark('tail-killed-by-forcing', { tailPid: handles.tail.pid });
      }
      return child;
    };
    childProcess.spawnSync = function (tool, args) {
      const result = realSpawnSync.apply(this, arguments);
      const command = targetDir && groupOf(targetDir);
      if (tool === ${JSON.stringify(PS)} && Array.isArray(args) && args.length === 4 && args[0] === '-p' && args[2] === '-o' && args[3] === 'pid=,stat=' && command !== undefined && args[1] === String(command)) {
        mark('command-read', { command, status: result.status, error: errorOf(result.error), stdout: result.stdout, stderr: result.stderr });
        if (stoppedCommand === command) {
          process.kill(command, 'SIGCONT');
          stoppedCommand = undefined;
          mark('command-continued', { command });
        }
      }
      return result;
    };
    fs.writeFileSync = function (path, data, ...rest) {
      const name = typeof path === 'string' ? nameOf(path) : '';
      if (inTarget(path) && name === 'release' && mode === 'begin-exit-fails') {
        stoppedCommand = groupOf(parentOf(path));
        process.kill(stoppedCommand, 'SIGSTOP');
        mark('command-stopped', { command: stoppedCommand });
      }
      if (inTarget(path) && name === 'begin-exit' && mode === 'begin-exit-fails') {
        mark('write-failed-by-forcing', { name });
        throw forced('begin-exit write failure');
      }
      const result = real.writeFileSync(path, data, ...rest);
      if (inTarget(path) && ['release', 'begin-exit', 'tail-birth.json', 'caller-birth.json'].includes(name)) mark('write', { name });
      if (['finalizer.json', 'inventory.json'].includes(name) && typeof path === 'string' && nameOf(parentOf(path)) === 'directory') mark('write', { name, bytes: Buffer.byteLength(String(data)) });
      if (inTarget(path) && name === 'tail-birth.json' && mode === 'stop-at-caller') stopNewWork();
      return result;
    };
    // A tail the forcing killed is reported ended only once its handle's exit has been seen, so
    // the parent's wait on the command boundary holds until then, and its still-running guard
    // then finds the tail ended.
    fs.existsSync = function (path) {
      const result = real.existsSync(path);
      const tail = handles.tail;
      if (result && (mode === 'tail-ends' || mode === 'begin-exit-fails') && inTarget(path) && nameOf(path) === 'up' && tail && tail.exitCode === null && tail.signalCode === null) return false;
      return result;
    };
    fs.readdirSync = function (path, ...rest) {
      const result = real.readdirSync(path, ...rest);
      if (mode === 'stop-after-root' && typeof path === 'string' && nameOf(path) === 'directory' && result.length === 0 && !real.existsSync(process.env.C615_STOP_MARKER)) stopNewWork();
      return result;
    };
    fs.mkdirSync = function (path, ...rest) {
      if (mode === 'work-unmade' && inTarget(path) && nameOf(path) === 'work') {
        mark('mkdir-failed-by-forcing', { name: 'work' });
        throw forced('work directory failure');
      }
      return real.mkdirSync(path, ...rest);
    };
    fs.cpSync = function (from, to, ...rest) {
      if (typeof from !== 'string' || !targetDirectory.test(from)) return real.cpSync(from, to, ...rest);
      mark('copy-start');
      try {
        real.cpSync(from, to, ...rest);
      } catch (error) {
        mark('copy-error', { error: errorOf(error) });
        throw error;
      }
      mark('copy-returned');
    };
  }
  if (role === 'caller') {
    const directory = process.argv[2];
    const work = directory + '/work';
    let tailPid;
    try { tailPid = JSON.parse(real.readFileSync(directory + '/tail-birth.json', 'utf8')).pid; } catch { /* No tail was recorded. */ }
    let fullListings = 0;
    const listsTail = (stdout) => {
      if (typeof stdout !== 'string') return { type: stdout === null ? 'null' : typeof stdout };
      const rows = stdout.split('\n');
      const first = rows.indexOf('p' + tailPid);
      const next = rows.findIndex((row, index) => index > first && row.startsWith('p'));
      const fields = rows.slice(first, next < 0 ? undefined : next);
      const p = first >= 0;
      const u = p && fields.includes('u' + process.getuid());
      const n = p && fields.includes('n' + work);
      // C615 directory cells encode the first missing field: process, owner or path.
      const directoryCell = !p ? 3 : !u ? 4 : !n ? 5 : 0;
      return { type: 'string', bytes: Buffer.byteLength(stdout), pRows: rows.filter((row) => row.startsWith('p')).length, tailFields: p ? fields : null, p, u, n, cell: 'D' + directoryCell };
    };
    const independently = (ordinal) => {
      if (tailPid === undefined) return mark('tail-state', { ordinal, cwd: 'unproved', why: 'no tail was recorded' });
      const cwd = realSpawnSync(${JSON.stringify(LSOF)}, ['-w', '-n', '-P', '-a', '-p', String(tailPid), '-d', 'cwd', '-F', 'n'], { encoding: 'utf8', cwd: '/' });
      const state = realSpawnSync(${JSON.stringify(PS)}, ['-o', 'stat=', '-p', String(tailPid)], { encoding: 'utf8' });
      const named = cwd.status === 0 && !cwd.error ? cwd.stdout.split('\n').find((row) => row.startsWith('n'))?.slice(1) : undefined;
      mark('tail-state', { ordinal, tailPid, cwd: named === undefined ? 'unproved' : named === work ? 'work' : 'different', named: named ?? null, cwdStatus: cwd.status, state: state.status === 0 ? state.stdout.trim() : state.status === 1 ? 'absent' : 'unproved' });
    };
    const shell = (body, label, args, options) => realSpawnSync('/bin/sh', ['-c', body + ${JSON.stringify('; exec ' + shellQuote(LSOF) + ' "$@"')}, directory + '/' + label, ...args], options);
    const held = (args, options) => {
      const controller = realSpawn(process.execPath, [fileURLToPath(import.meta.url), 'c757-hold-controller', directory + '/c757-held', String(process.pid)], { cwd: '/', env: { PATH: process.env.PATH, C757_TRACE: tracePath, C757_MODE: mode }, stdio: 'ignore' });
      mark('hold-controller', { controller: controller.pid ?? null });
      return shell('echo $$ > "$0.pid"; kill -STOP $$', 'c757-held', args, options);
    };
    childProcess.spawnSync = function (tool, args, options) {
      if (tool !== ${JSON.stringify(LSOF)} && tool !== ${JSON.stringify(PS)}) return realSpawnSync.apply(this, arguments);
      const full = tool === ${JSON.stringify(LSOF)} && args.includes('-u') && !args.includes('-p');
      const ordinal = full ? ++fullListings : undefined;
      const first = ordinal === 1;
      mark('read-start', { tool, args, full, ordinal, remaining: options?.timeout ?? null });
      const begun = process.hrtime.bigint();
      let result;
      try {
        if (first && (mode === 'hold-2000' || mode === 'hold-until-gone')) result = held(args, options);
        else if (first && mode === 'stderr') result = shell("echo 'c757 forced stderr' >&2", 'c757-stderr', args, options);
        else result = realSpawnSync.apply(this, arguments);
      } catch (error) {
        mark('read-threw', { tool, args, full, ordinal, error: errorOf(error) });
        throw error;
      }
      if (first && mode === 'codeless-error') result = { ...result, error: new Error('c757 forced error with no code') };
      const ms = Number(process.hrtime.bigint() - begun) / 1e6;
      const l0 = result.error?.code === 'ETIMEDOUT' ? 'timed-out' : result.error ? 'error-rejected' : result.stderr !== '' ? 'stderr-rejected' : result.status === 0 ? 'accepted' : result.status === 1 && result.stdout === '' ? 'accepted-empty' : 'exit-rejected';
      mark('read-end', { tool, args, full, ordinal, ms, status: result.status, signal: result.signal, error: errorOf(result.error), stderr: result.stderr, stdoutBytes: typeof result.stdout === 'string' ? Buffer.byteLength(result.stdout) : null, l0, selected: result.status === 0 && !result.error?.code, parse: full ? listsTail(result.stdout) : undefined });
      if (full) independently(ordinal);
      return result;
    };
    process.on('exit', (code) => mark('caller-exit', { code }));
  }
  if (role === 'parent' || role === 'caller') {
    syncBuiltinESMExports();
    mark('observer-installed', { argv: process.argv.slice(1, 3) });
  }
}
`;

/**
 * Runs `C615 Mac directory full tool exit census` alone in a nested runner, every Node process of
 * which loads the listing observer in `mode`, and answers its exit status, its output, its ordered
 * trace, its private evidence and the fixture scratch it left. Every process the run starts names
 * the test's scratch directory, so the scratch teardown ends whichever the run's own did not.
 * `admission` gives the run a focused admission contract whose stop marker the observer writes;
 * `shared` leaves the private evidence root readable by others.
 */
async function listingRun(t, mode, { admission = false, shared = false } = {}) {
  const directory = nestedDirectory(t);
  const observer = join(directory, 'observer.mjs');
  assert.ok(!/\s/.test(observer), 'NODE_OPTIONS cannot name an observer path holding whitespace');
  writeFileSync(observer, C757_LISTING_OBSERVER);
  const scratchTmp = join(directory, 'tmp');
  mkdirSync(scratchTmp);
  const evidence = join(directory, 'evidence');
  mkdirSync(evidence, { mode: 0o700 });
  if (shared) chmodSync(evidence, 0o755);
  const tracePath = join(directory, 'trace.jsonl');
  const { NODE_TEST_CONTEXT, C615_WORK_DEADLINE_NS, C615_STOP_MARKER, C615_SIGHTING_EVIDENCE_ROOT, ...inherited } = process.env;
  const focused = admission ? { C615_WORK_DEADLINE_NS: String(process.hrtime.bigint() + 600_000_000_000n), C615_STOP_MARKER: join(realpathSync.native(evidence), 'stop-new-work') } : {};
  const env = { ...inherited, ...focused, TMPDIR: scratchTmp, C615_EVIDENCE_ROOT: evidence, C757_TRACE: tracePath, C757_MODE: mode, NODE_OPTIONS: [inherited.NODE_OPTIONS, `--import=${observer}`].filter(Boolean).join(' ') };
  const { status, output } = await ownedNestedRun(t, ['--test', '--test-reporter=spec', '--test-name-pattern=^C615 Mac directory full tool exit census$', hostTestFile], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] });
  if (nestedRunControls.has(t)) return { status, output };
  const retained = retainNestedRun(t, { mode, admission, shared, status, output, tracePath, evidence });
  assert.deepEqual(running(directory), [], `a process the nested C615 directory run started outlived its own teardown:\n${output}`);
  const trace = readFileSync(tracePath, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  const root = join(evidence, 'directory');
  const json = (name) => (existsSync(join(root, name)) ? JSON.parse(readFileSync(join(root, name), 'utf8')) : undefined);
  const scratchLeft = readdirSync(scratchTmp).filter((name) => name.startsWith('c615-mac-directory-'));
  return { status, output, trace, evidence, root, retained, finalizer: json('finalizer.json'), inventory: json('inventory.json'), scratchLeft, events: linesOf(join(root, 'fixture'), 'events') };
}

/**
 * Keeps a nested run's complete output, its ordered observer trace and its private C615 evidence,
 * with a record of where the nested control first stopped, among the C615 directory control's
 * private originals: `C615_EVIDENCE_ROOT/directory/nested/<test>`, outside the checkout and the
 * test's scratch, so each nested invocation can be reopened after its scratch is removed (#757).
 */
function retainNestedRun(t, { mode, admission, shared, status, output, tracePath, evidence }) {
  assert.ok(process.env.C615_EVIDENCE_ROOT, 'a nested C615 directory run needs a private C615_EVIDENCE_ROOT to keep its originals in');
  const outer = realpathSync.native(process.env.C615_EVIDENCE_ROOT);
  assert.equal(lstatSync(outer).mode & 0o077, 0, 'the private evidence root for nested runs is accessible to other users');
  const kept = join(outer, 'directory', 'nested', t.name.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 80));
  mkdirSync(kept, { recursive: true, mode: 0o700 });
  assert.equal(readdirSync(kept).length, 0, 'a nested run would overwrite another run of the same control');
  writeFileSync(join(kept, 'output.txt'), output);
  if (existsSync(tracePath)) cpSync(tracePath, join(kept, 'trace.jsonl'));
  cpSync(evidence, join(kept, 'evidence'), { recursive: true });
  const stopped = /at (?:async )?TestContext\.<anonymous> \(file:\/\/[^)]*never-stop\.test\.mjs:(\d+):\d+\)/.exec(output);
  const passed = /^✔ C615 Mac directory full tool exit census /m.test(output);
  const digest = (path) => (existsSync(path) ? { bytes: lstatSync(path).size, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') } : null);
  const record = { test: t.name, mode, admission, shared, status, firstStop: passed ? 'passed' : stopped ? `never-stop.test.mjs:${stopped[1]}` : 'not-reached', output: digest(join(kept, 'output.txt')), trace: digest(join(kept, 'trace.jsonl')) };
  writeFileSync(join(kept, 'record.json'), JSON.stringify(record));
  return { directory: kept, record };
}

/** The finalizer's record of each teardown step. */
const steps = ({ finalizer }) => ({ release: finalizer.release, tail: finalizer.tail, caller: finalizer.caller, command: finalizer.command, snapshot: finalizer.snapshot });

/**
 * The lines of the C615 group publication observer, a module every Node process of a nested C615
 * run loads first, through `NODE_OPTIONS`. Each fixture, caller and parent step on the group
 * fixture's files is appended to one trace opened for append, so the trace's order is the order
 * those steps happened across the processes: an entry appended after one step returned, ahead of
 * one appended before another began, puts the first step before the second. In a forcing mode it
 * holds the fixture's nonce write open, empty, part-written or fully written, until the parent has
 * looked at `up` and found nothing or read it; or it completes that write with other bytes (#753).
 */
const C615_PUBLICATION_OBSERVER = [
  "import fs from 'node:fs';",
  "import childProcess from 'node:child_process';",
  "import { syncBuiltinESMExports } from 'node:module';",
  "const tracePath = process.env.C753_TRACE;",
  "const mode = process.env.C753_MODE ?? 'observe';",
  "if (tracePath && !globalThis.c753Observer) {",
  "  globalThis.c753Observer = true;",
  "  const real = { ...fs };",
  "  const fixtureDirectory = /\\/c615-mac-group-[^/]+$/;",
  "  const name = (path) => path.slice(path.lastIndexOf('/') + 1);",
  "  const within = (path) => typeof path === 'string' && fixtureDirectory.test(path.slice(0, path.lastIndexOf('/'))) && name(path) !== 'control.trace.jsonl';",
  "  const script = process.argv[1] ?? '';",
  "  const role = within(script) && name(script) === 'fixture.mjs' ? 'fixture' : within(script) && name(script) === 'caller.mjs' ? 'caller' : 'parent';",
  "  const shown = new Set(['up', 'group-birth.json', 'fixture-identity.json']);",
  "  let sequence = 0;",
  "  const mark = (event, fields = {}) => real.appendFileSync(tracePath, `${JSON.stringify({ role, pid: process.pid, sequence: ++sequence, ns: String(process.hrtime.bigint()), event, ...fields })}\\n`);",
  "  const held = `${tracePath}.held`;",
  "  const observed = `${tracePath}.observed`;",
  "  const holding = () => mode.startsWith('hold-') && real.existsSync(held) && !real.existsSync(observed);",
  "  const observe = (op, result) => {",
  "    mark('parent-observed-while-held', { op, result });",
  "    real.writeFileSync(observed, '');",
  "  };",
  "  const checks = new Map();",
  "  fs.existsSync = (path) => {",
  "    const result = real.existsSync(path);",
  "    if (within(path) && ['up', 'group-birth.json', 'begin-exit'].includes(name(path))) {",
  "      const key = name(path);",
  "      const prior = checks.get(key);",
  "      if (!prior || prior.result !== result) {",
  "        mark('exists', { path: key, result, priorChecks: prior?.count ?? 0 });",
  "        checks.set(key, { result, count: 1 });",
  "      } else prior.count += 1;",
  "      if (role === 'parent' && key === 'up' && !result && holding()) observe('exists', result);",
  "    }",
  "    return result;",
  "  };",
  "  fs.readFileSync = (path, ...rest) => {",
  "    if (!within(path)) return real.readFileSync(path, ...rest);",
  "    const key = name(path);",
  "    mark('read-start', { path: key });",
  "    let value;",
  "    try {",
  "      value = real.readFileSync(path, ...rest);",
  "    } catch (error) {",
  "      mark('read-error', { path: key, code: error.code ?? null });",
  "      throw error;",
  "    }",
  "    const text = Buffer.isBuffer(value) ? value.toString('utf8') : String(value);",
  "    mark('read-returned', { path: key, bytes: Buffer.byteLength(text), ...(shown.has(key) ? { text } : {}) });",
  "    if (role === 'parent' && key === 'up' && holding()) observe('read', text);",
  "    return value;",
  "  };",
  "  const hold = () => {",
  "    const release = `${process.argv[2]}/release-${process.argv[3]}`;",
  "    mark('hold-start');",
  "    real.writeFileSync(held, '');",
  "    let by;",
  "    while (by === undefined) {",
  "      if (real.existsSync(observed)) by = 'parent-observation';",
  "      else if (real.existsSync(release)) by = 'release';",
  "    }",
  "    mark('hold-released', { by });",
  "  };",
  "  const publish = (path, nonce) => {",
  "    const bytes = Buffer.from(mode === 'complete-empty' ? '' : mode === 'complete-wrong' ? `wrong-${nonce}` : nonce);",
  "    const key = name(path);",
  "    mark('publish-start', { path: key });",
  "    const descriptor = real.openSync(path, 'w');",
  "    mark('publish-opened', { path: key });",
  "    if (mode === 'hold-empty') hold();",
  "    let at = 0;",
  "    const writeTo = (end) => {",
  "      while (at < end) at += real.writeSync(descriptor, bytes, at, end - at);",
  "      mark('publish-wrote', { path: key, bytes: at });",
  "    };",
  "    if (mode === 'hold-prefix') {",
  "      writeTo(8);",
  "      hold();",
  "    }",
  "    writeTo(bytes.length);",
  "    if (mode === 'hold-exact') hold();",
  "    real.closeSync(descriptor);",
  "    mark('publish-returned', { path: key, bytes: at });",
  "  };",
  "  fs.writeFileSync = (path, data, ...rest) => {",
  "    if (role === 'fixture' && typeof data === 'string' && data === process.argv[3]) return publish(path, data);",
  "    if (typeof path !== 'string' || (!within(path) && !['finalizer.json', 'inventory.json'].includes(name(path)))) return real.writeFileSync(path, data, ...rest);",
  "    const key = name(path);",
  "    mark('write-start', { path: key });",
  "    try {",
  "      real.writeFileSync(path, data, ...rest);",
  "    } catch (error) {",
  "      mark('write-error', { path: key, code: error.code ?? null });",
  "      throw error;",
  "    }",
  "    mark('write-returned', { path: key });",
  "  };",
  "  fs.renameSync = (from, to) => {",
  "    if (!within(to)) return real.renameSync(from, to);",
  "    mark('rename-start', { from: name(from), to: name(to) });",
  "    real.renameSync(from, to);",
  "    mark('rename-returned', { from: name(from), to: name(to) });",
  "  };",
  "  fs.cpSync = (from, to, ...rest) => {",
  "    if (typeof from !== 'string' || !fixtureDirectory.test(from)) return real.cpSync(from, to, ...rest);",
  "    mark('copy-start');",
  "    try {",
  "      real.cpSync(from, to, ...rest);",
  "    } catch (error) {",
  "      mark('copy-error', { code: error.code ?? null });",
  "      throw error;",
  "    }",
  "    mark('copy-returned');",
  "  };",
  "  if (role === 'parent') {",
  "    const spawn = childProcess.spawn;",
  "    childProcess.spawn = function (command, args, ...rest) {",
  "      const child = spawn.call(this, command, args, ...rest);",
  "      if (Array.isArray(args) && within(args[0]) && name(args[0]) === 'caller.mjs') {",
  "        mark('caller-spawned', { child: child.pid ?? null });",
  "        child.on('error', (error) => mark('caller-error', { code: error.code ?? null }));",
  "        child.on('exit', (code, signal) => mark('caller-exit', { code, signal }));",
  "      }",
  "      return child;",
  "    };",
  "  }",
  "  if (role === 'caller') {",
  "    const spawnSync = childProcess.spawnSync;",
  "    childProcess.spawnSync = function (command, args, ...rest) {",
  ("      if (command !== " + JSON.stringify(PS) + ") return spawnSync.call(this, command, args, ...rest);"),
  "      mark('tool-start', { tool: command, args });",
  "      const answer = spawnSync.call(this, command, args, ...rest);",
  "      mark('tool-returned', { tool: command, status: answer.status, error: answer.error?.code ?? null });",
  "      return answer;",
  "    };",
  "  }",
  "  syncBuiltinESMExports();",
  "}",
];

/**
 * Runs the C615 group test alone in a nested runner, every Node process of which loads the
 * publication observer in `mode`, and answers its exit status, its output, its ordered trace, its
 * private evidence and the nonce its fixture was given. Every process the run starts names the
 * test's scratch directory, so the scratch teardown ends whichever the run's own did not.
 */
async function publicationRun(t, mode) {
  const directory = nestedDirectory(t);
  const observer = join(directory, 'observer.mjs');
  assert.ok(!/\s/.test(observer), 'NODE_OPTIONS cannot name an observer path holding whitespace');
  writeFileSync(observer, C615_PUBLICATION_OBSERVER.join('\n'));
  const scratchTmp = join(directory, 'tmp');
  mkdirSync(scratchTmp);
  const evidence = join(directory, 'evidence');
  mkdirSync(evidence, { mode: 0o700 });
  const tracePath = join(directory, 'trace.jsonl');
  const { NODE_TEST_CONTEXT, C615_WORK_DEADLINE_NS, C615_STOP_MARKER, C615_SIGHTING_EVIDENCE_ROOT, ...inherited } = process.env;
  const env = { ...inherited, TMPDIR: scratchTmp, C615_EVIDENCE_ROOT: evidence, C753_TRACE: tracePath, C753_MODE: mode, NODE_OPTIONS: [inherited.NODE_OPTIONS, `--import=${observer}`].filter(Boolean).join(' ') };
  const { status, output } = await ownedNestedRun(t, [`--import=${observer}`, '--test', '--test-reporter=spec', '--test-name-pattern=^C615 Mac group full tool exit census$', hostTestFile], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] });
  if (nestedRunControls.has(t)) return { status, output };
  assert.deepEqual(running(directory), [], 'a process the nested C615 run started outlived its own teardown');
  const trace = readFileSync(tracePath, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  const finalizer = JSON.parse(readFileSync(join(evidence, 'group', 'finalizer.json'), 'utf8'));
  const { nonce } = JSON.parse(readFileSync(join(evidence, 'group', 'fixture', 'fixture-identity.json'), 'utf8'));
  return { status, output, trace, finalizer, nonce };
}

/**
 * The lines of a test file holding one test for each teardown cell #753 names: a pass and an
 * assertion failure, each with no process started, with every started process already ended, and
 * with a started process and its descendant still live. Each test makes its scratch through
 * `holding`, as `publicationRun` does, and records what was live when its teardown began.
 */
const TEARDOWN_CELLS = [
  "import { test } from 'node:test';",
  "import assert from 'node:assert/strict';",
  "import { spawn } from 'node:child_process';",
  "import { appendFileSync, existsSync } from 'node:fs';",
  "import { join } from 'node:path';",
  `import { TAIL, alive, fixture, holding, leave, read, until } from ${JSON.stringify(new URL('./process-fixtures.mjs', import.meta.url).href)};`,
  "const record = (entry) => appendFileSync(process.env.C753_CELL_LOG, JSON.stringify(entry) + '\\n');",
  "for (const result of ['pass', 'fail']) for (const state of ['none', 'ended', 'live']) test(`${result} ${state}`, async (t) => {",
  '  const cell = `${result} ${state}`;',
  '  const pids = [];',
  "  t.after(() => record({ cell, stage: 'teardown', live: pids.filter((pid) => alive(pid)) }));",
  '  const directory = holding(t);',
  "  record({ cell, stage: 'scratch', directory });",
  "  if (state !== 'none') {",
  "    const holder = spawn(fixture(directory, 'holder', [leave(TAIL, 'descendant'), ': > \"$here/left\"', 'wait'].join('\\n')), [], { stdio: 'ignore' });",
  "    await until(() => existsSync(join(directory, 'left')), t);",
  "    pids.push(holder.pid, Number(read(directory, 'descendant.pid')));",
  "    record({ cell, stage: 'started', pids });",
  "    if (state === 'ended') {",
  "      process.kill(pids[1], 'SIGKILL');",
  '      await until(() => holder.exitCode !== null && !alive(pids[1]), t);',
  '    }',
  '  }',
  "  if (result === 'fail') assert.equal(cell, 'a cell that passes', `the ${cell} cell fails here by design`);",
  '});',
];

/** Runs the existing six teardown cells through the same nested ownership boundary. */
async function teardownCellsRun(t, directory) {
  const cells = join(directory, 'cells.test.mjs');
  writeFileSync(cells, TEARDOWN_CELLS.join('\n'));
  const log = join(directory, 'cells.jsonl');
  const scratchTmp = join(directory, 'tmp');
  mkdirSync(scratchTmp);
  const { NODE_TEST_CONTEXT, ...inherited } = process.env;
  const { status, output } = await ownedNestedRun(t, ['--test', '--test-reporter=spec', cells], { cwd: directory, env: { ...inherited, TMPDIR: scratchTmp, C753_CELL_LOG: log }, stdio: ['ignore', 'pipe', 'pipe'] });
  return { status, output, log, scratchTmp };
}

/**
 * A perl program in `directory`, `joiner`, run with the scratch directory and a group's id: it
 * leaves its own group and forks a child that joins the group named and runs `tail`, writes that
 * child's pid to `$here/two.pid` once it has joined, and then blocks for good without ever reaping
 * it. So once the child is killed it stays a zombie in that group while the program lives. The
 * program names the scratch directory in its command line, so its test's teardown ends it.
 */
function zombieJoiner(directory) {
  // Perl, not a `fixture`: perl hands a file whose `#!` line names another interpreter to it.
  writeFileSync(join(directory, 'joiner'), [
    'my ($here, $group) = @ARGV;',
    'setpgrp(0, 0) or die "leave: $!";',
    'my $child = fork() // die "fork: $!";',
    'if ($child == 0) { setpgrp(0, $group) or die "join: $!"; exec "/usr/bin/tail", "-f", "$here/hold"; }',
    '1 until `/bin/ps -o pgid=,ucomm= -p $child` =~ /^\\s*$group\\s+tail/;',
    'open(my $f, ">", "$here/two.tmp") or die; print $f $child; close $f;',
    'rename("$here/two.tmp", "$here/two.pid") or die;',
    'select(undef, undef, undef, undef);',
  ].join('\n'));
  return join(directory, 'joiner');
}

/** Lines of a command that start `zombieJoiner`'s program for the command's own group, and wait until its child has joined. */
const joining = (directory) => [
  `/usr/bin/perl "${zombieJoiner(directory)}" "$here" $$ >/dev/null 2>&1 &`,
  'while [ ! -f "$here/two.pid" ]; do :; done',
].join('\n');

/**
 * A command that writes its pid, its group's id, to `$here/group.pid`, leaves a `tail` in its group,
 * `one`, starts `zombieJoiner`'s program for its group, whose child joins it as `two`, marks
 * `$here/up`, and runs until the test writes `release`, or until killed.
 */
const joinedLate = (directory) => fixture(directory, 'command', ['echo $$ > "$here/group.pid"', leave(TAIL, 'one'), joining(directory), ': > "$here/up"', 'while [ ! -f "$here/release" ]; do :; done'].join('\n'));

/** A child double follows ChildProcess's error/close and nullable exit status contracts. */
function controlledNestedChild() {
  const { host } = fakeHost({ starts: [{ pid: 4242 }] });
  const child = host.spawn('nested', []);
  child.close = (status = 0, signal = null) => {
    child.exitCode = status;
    child.signalCode = signal;
    child.emit('close', status, signal);
  };
  return child;
}

/** The four real callers retain their normal parsers; only these regression contexts replace payloads. */
const ownershipEntries = [
  ['answered', (t) => answeredRun(t, 'ownership payload')],
  ['listing', (t) => listingRun(t, 'ownership payload')],
  ['publication', (t) => publicationRun(t, 'ownership payload')],
  ['cells', (t) => teardownCellsRun(t, nestedDirectory(t))],
];

/** Crosses each caller's actual lifecycle with a tiny OS payload, without invoking Mac tools. */
function nestedEvidenceStatus(lines, expected) {
  if (lines.length !== expected || expected < 2) return 'incomplete';
  for (let index = 0; index < lines.length; index += 1) {
    let record;
    try { record = JSON.parse(lines[index]); } catch { return 'incomplete'; }
    if (record.event !== 'nested.identity' || typeof record.caseName !== 'string' || record.sequence !== index + 1
        || !['recorded', 'before-signal', 'after-signal', 'final'].includes(record.phase)
        || !Number.isInteger(record.requestedPid) || record.requestedPid <= 0 || record.pidSource !== 'requested'
        || !['answered', 'refused'].includes(record.readOutcome)
        || !(record.signalResult === null || ['returned', 'ESRCH', 'EPERM', 'other'].includes(record.signalResult))
        || !['absent', 'live-matching', 'live-changed-command', 'dying', 'zombie', 'birth-mismatch', 'changed-pid', 'unconfirmed'].includes(record.state)
        || !['match', 'mismatch', 'unavailable'].includes(record.birthMatch)
        || !['match', 'mismatch', 'dying-name', 'unavailable'].includes(record.commandMatch)
        || !(record.psStatus === null || Number.isInteger(record.psStatus))
        || !(record.psSignal === null || ['SIGKILL', 'SIGTERM', 'SIGINT', 'SIGABRT', 'other'].includes(record.psSignal))
        || !(record.psError === null || ['ABORT_ERR', 'ETIMEDOUT', 'ESRCH', 'EPERM', 'EACCES', 'other', 'unavailable'].includes(record.psError))) return 'incomplete';
  }
  return 'complete';
}

export {
  SETTLES_WITHIN,
  OUTLASTS_KILL_BOUND,
  CLEANUP_BOUND,
  exitForcings,
  exitAnswerRequired,
  exitResults,
  exitCutoffs,
  pidIn,
  holdingTwo,
  standIn,
  CALLER,
  sightingEvidenceRoot,
  sightingAttempts,
  sightingTrace,
  sightingObservation,
  sightingFiles,
  retainSighting,
  eligibleSightingAttempt,
  linesOf,
  cleanedUp,
  groupKills,
  shown,
  assertExitTargetsEnded,
  reapingCommand,
  censusExit,
  exitSummary,
  exitCutoff,
  deniedPreparedRoot,
  deniedPreparedRootType,
  sightingReads,
  completePreparedSightingReads,
  answeredSightingRead,
  assertPostKillOmission,
  assertPreparedCache,
  syntheticPreparationDirectory,
  prepareNameBytes,
  assertPublishedNonce,
  checkForcedFailure,
  nestedRunControls,
  nestedPs,
  nestedProcessIdentity,
  nestedObservationState,
  nestedMatchClass,
  endNestedDescendant,
  ownedNestedRun,
  answeredRun,
  assertSupportedEvents,
  finishDirectoryFixture,
  assertRepeatedStateRead,
  listingRun,
  steps,
  publicationRun,
  teardownCellsRun,
  zombieJoiner,
  joining,
  joinedLate,
  controlledNestedChild,
  ownershipEntries,
  nestedEvidenceStatus,
};

function assertRepeatedStateRead(reads) {
  assert.ok(reads >= 2, 'the plain failed state read was not reached');
}

// Read each handle error at the time of the observation. The child may
// report a failed start while teardown waits for it.
async function finishDirectoryFixture(result, { directory, tail, caller, errors, waitFor, readTable = spawnSync }) {
  let releaseError;
  const ended = (child) => child.exitCode !== null || child.signalCode !== null;
  if (directory) {
    try {
      writeFileSync(join(directory, 'release'), '');
      writeFileSync(join(directory, 'begin-exit'), '');
      result.release = 'written';
    } catch (error) {
      releaseError = error;
      result.release = 'failed';
    }
  }
  if (tail && !ended(tail) && tail.pid !== undefined) tail.kill('SIGKILL');
  const tailReaped = !tail || await waitFor(() => ended(tail) || errors.tail !== undefined, 3_000);
  result.tail = !tail ? 'never-started' : tailReaped && !errors.tail && ended(tail) ? 'reaped' : 'unresolved';
  if (caller && !ended(caller)) {
    await waitFor(() => ended(caller) || errors.caller !== undefined, 3_000);
    if (!ended(caller) && caller.pid !== undefined) caller.kill('SIGKILL');
  }
  const callerReaped = !caller || await waitFor(() => ended(caller) || errors.caller !== undefined, 3_000);
  result.caller = !caller ? 'never-started' : callerReaped && !errors.caller && ended(caller) ? 'reaped' : 'unresolved';
  const command = directory && pidIn(directory, 'group');
  const commandEnded = !caller || (command !== undefined && await waitFor(() => {
    const read = readTable(PS, ['-p', String(command), '-o', 'pid=,stat='], { env: process.env, encoding: 'utf8' });
    assert.ok(!read.error && (read.status === 0 || (read.status === 1 && read.stdout === '' && read.stderr === '')), 'the command finalizer could not read the process table');
    return read.status === 1;
  }, 3_000));
  result.command = !caller ? 'never-started' : commandEnded ? 'absent' : 'unresolved';
  assert.ok(!releaseError, 'the command release could not be written');
  assert.ok(tailReaped && !errors.tail && (!tail || ended(tail)), 'the recorded tail handle was not reaped');
  assert.ok(callerReaped && !errors.caller && (!caller || ended(caller)), 'the recorded caller handle was not reaped');
  assert.ok(commandEnded, 'the caller command remained present after cooperative release');
}

function assertPublishedNonce(directory, nonce) {
  assert.equal(readFileSync(join(directory, 'up'), 'utf8'), nonce, 'the direct Node fixture did not record the expected nonce');
}

function checkForcedFailure(failure, expectsFailure, reached, specified) {
  if (failure && (!expectsFailure || !reached || !specified.test(failure.message))) throw failure;
}
