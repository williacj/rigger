// ABOUTME: Exercise the exit, census and nested ownership harness with controlled observations.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { realpathSync } from 'node:fs';
import { fakeHost } from './fake-host.mjs';
import { containNow, PS } from '../src/substrate/process.mjs';
import { manualClock } from './loop-clock.mjs';
import { BACKSTOP, gone } from './process-fixtures.mjs';
import { prepareSighting } from './census-sightings.mjs';
import { chmodSync, lstatSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import {
  SETTLES_WITHIN,
  eligibleSightingAttempt,
  assertExitTargetsEnded,
  deniedPreparedRoot,
  deniedPreparedRootType,
  answeredSightingRead,
  completePreparedSightingReads,
  syntheticPreparationDirectory,
  prepareNameBytes,
  assertPublishedNonce,
  checkForcedFailure,
  sightingObservation,
  nestedRunControls,
  endNestedDescendant,
  ownedNestedRun,
  assertSupportedEvents,
  finishDirectoryFixture,
  assertRepeatedStateRead,
  controlledNestedChild,
  ownershipEntries,
  nestedEvidenceStatus,
} from './never-stop-fixtures.mjs';

function rawRead(tool, args, raw) {
  return fakeHost({ reads: [{ raw }] }).host.spawnSync(tool, args);
}

function emptyState(order, gone) {
  const table = [{ pid: 401, state: 'S' }];
  const { host } = fakeHost({ table, reads: [{ status: 1 }] });
  return {
    signal(pid) {
      order.push('signal');
      host.signal(pid, 0);
    },
    states(pid) {
      order.push('read');
      if (gone) table.length = 0;
      return host.spawnSync(host.ps, ['-p', String(pid), '-o', 'pid=,stat=']);
    },
  };
}

test('exit cleanup ended oracle requires later ESRCH after a clean empty state answer', () => {
  const order = [];
  assertExitTargetsEnded([401], emptyState(order, true));
  assert.deepEqual(order, ['signal', 'read', 'signal']);
});

test('exit cleanup ended oracle rejects a clean empty read while signal zero still reaches the PID', () => {
  const order = [];
  assert.throws(() => assertExitTargetsEnded([401], emptyState(order, false)), /PID 401.*unconfirmed.*signal zero still reaches/);
  assert.deepEqual(order, ['signal', 'read', 'signal']);
});

test('exit cleanup ended oracle rejects unconfirmed state reads', () => {
  // Literals vary the raw spawnSync result contract observed in the real PS controls above.
  const table = ['Z', 'S', 'T'].map((state, index) => ({ pid: 401 + index, state }));
  const { host, signals } = fakeHost({ table });
  const inspected = [];
  const observations = {
    signal: pid => host.signal(pid, 0),
    states(pid) {
      inspected.push(pid);
      return host.spawnSync(host.ps, ['-p', String(pid), '-o', 'pid=,stat=']);
    },
  };
  assertExitTargetsEnded([401, 404], observations);
  for (const pid of [402, 403]) {
    assert.throws(() => assertExitTargetsEnded([pid], observations), new RegExp('PID ' + pid + ' is still running or stopped'));
  }
  assert.deepEqual(signals, [[401, 0], [404, 0], [402, 0], [403, 0]]);
  assert.deepEqual(inspected, [401, 402, 403]);
  const valid = { status: 0, signal: null, stdout: '401 Z\n', stderr: '' };
  const cases = [
    ['error despite a valid zombie row', { ...valid, error: Object.assign(new Error('read failed'), { code: 'EIO' }) }],
    ['timeout', { status: null, signal: 'SIGTERM', stdout: '', stderr: '', error: Object.assign(new Error('read timed out'), { code: 'ETIMEDOUT' }) }],
    ['signalled', { ...valid, signal: 'SIGTERM' }],
    ['failed status', { ...valid, status: 2 }],
    ['diagnostic standard error', { ...valid, stderr: 'ps: diagnostic\n' }],
    ['empty successful read', { ...valid, stdout: '' }],
    ['wrong PID', { ...valid, stdout: '402 Z\n' }],
    ['multiple PID rows', { ...valid, stdout: '401 Z\n402 Z\n' }],
    ['malformed row', { ...valid, stdout: 'not a process row\n' }],
    ['split row fields', { ...valid, stdout: '401\nZ\n' }],
    ['extra column', { ...valid, stdout: '401 Z extra\n' }],
    ['missing output', { ...valid, stdout: null }],
    ['nonempty absence answer', { ...valid, status: 1 }],
    ['missing result', null],
  ];
  for (const [name, answer] of cases) {
    const { host } = fakeHost({ table: [{ pid: 401, state: 'S' }], reads: [{ raw: answer }] });
    assert.throws(() => assertExitTargetsEnded([401], {
      signal: pid => host.signal(pid, 0),
      states: pid => host.spawnSync(host.ps, ['-p', String(pid), '-o', 'pid=,stat=']),
    }), /PID 401.*unconfirmed/, name);
  }
});

test('exit cleanup ended oracle preserves non-ESRCH signal errors without reading states', () => {
  const { host } = fakeHost({ table: [{ pid: 401, denied: true }] });
  let refused;
  assert.throws(() => assertExitTargetsEnded([401], {
    signal(pid) {
      try { host.signal(pid, 0); }
      catch (error) { refused = error; throw error; }
    },
    states: () => assert.fail('a refused signal must not be called absence'),
  }), (error) => error === refused && error.code === 'EPERM');
});

test('C615 fixture-root-empty-explicit denies before preparation starts', SETTLES_WITHIN, async (t) => {
  assert.ok(process.env.C615_EVIDENCE_ROOT, 'the explicit-empty test needs a valid suite root to challenge fallback');
  await deniedPreparedRoot(t, '', process.env.C615_EVIDENCE_ROOT);
});

test('C615 fixture-root-absent-both denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRoot(t, undefined, undefined);
});

test('C615 fixture-root-empty-suite denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRoot(t, undefined, '');
});

test('C615 fixture-root-type-explicit denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit');
});

test('C615 fixture-root-type-suite denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite');
});

test('C615 fixture-root-symlink-explicit denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'symlink');
});

test('C615 fixture-root-symlink-suite denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'symlink');
});

test('C615 fixture-root-location-explicit-checkout denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'checkout');
});

test('C615 fixture-root-location-suite-checkout denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'checkout');
});

test('C615 fixture-root-location-explicit-nested denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'nested');
});

test('C615 fixture-root-location-suite-nested denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'nested');
});

test('C615 fixture-root-mode-explicit denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'mode');
});

test('C615 fixture-root-mode-suite denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'mode');
});

test('C615 fixture-root-access-explicit denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'access');
});

test('C615 fixture-root-access-suite denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'access');
});

test('C615 fixture-root-canonical-explicit-absent denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'absent');
});

test('C615 fixture-root-canonical-suite-absent denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'absent');
});

test('C615 fixture-root-canonical-explicit-lstat-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'lstat-error');
});

test('C615 fixture-root-canonical-suite-lstat-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'lstat-error');
});

test('C615 fixture-root-canonical-explicit-realpath-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'realpath-error');
});

test('C615 fixture-root-canonical-suite-realpath-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'realpath-error');
});

test('C615 fixture-root-canonical-explicit-checkout-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'checkout-error');
});

test('C615 fixture-root-canonical-suite-checkout-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'checkout-error');
});

test('C615 fixture-root-canonical-explicit-scratch-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'explicit', 'scratch-error');
});

test('C615 fixture-root-canonical-suite-scratch-error denies before preparation starts', SETTLES_WITHIN, async (t) => {
  await deniedPreparedRootType(t, 'suite', 'scratch-error');
});

test('C615 prepared name failure outcomes retain originals without admitting a cache', SETTLES_WITHIN, () => {
  const cases = [
    { label: 'empty-success', status: 0, stdout: '', stderr: '', error: /contained no required row/ },
    { label: 'no-row', status: 1, stdout: '', stderr: '', error: /contained no required row/ },
    { label: 'failed', status: 2, stdout: 'partial   \n', stderr: 'ps failed\n', error: /not a product-equivalent answer/ },
    { label: 'timeout', status: null, stdout: 'partial   \n', stderr: 'interrupted\n',
      readerError: { code: 'ETIMEDOUT' }, error: /not a product-equivalent answer/ },
  ];
  for (const variant of cases) {
    const directory = syntheticPreparationDirectory(`name-return-${variant.label}`);
    let reads = 0;
    const reader = (tool, argv) => {
      assert.equal(tool, PS);
      reads++;
      if (reads === 6) {
        assert.deepEqual(argv, ['-p', '42001', '-o', 'ucomm=']);
        return rawRead(tool, argv, { status: variant.status, stdout: variant.stdout, stderr: variant.stderr, error: variant.readerError });
      }
      return rawRead(tool, argv, { status: 0, stdout: argv.at(-1) === 'lstart=' ? 'Mon Oct 11 10:00:00 2026\n'
        : argv.at(-1) === 'pid=,stat=' ? '42001 S\n42002 S\n42003 S\n'
          : '42001 sh\n42002 sh\n42003 sh\n', stderr: '' });
    };
    assert.throws(() => prepareSighting(directory, { reader, clock: () => 0n }), variant.error);
    assert.equal(reads, 6, `${variant.label}: the name return was not reached`);
    assert.equal(existsSync(join(directory, 'sighting-cache.ready')), false);
    assert.deepEqual(readdirSync(directory).filter((name) => name.startsWith('sighting-cache.')), []);
    for (const stream of ['stdout', 'stderr']) {
      assert.equal(readFileSync(join(directory, `sighting-prepared/006.${stream}.utf8`), 'utf8'),
        variant[stream], `${variant.label}: original ${stream} changed`);
    }
    const receipt = JSON.parse(readFileSync(join(directory, 'sighting-prepared/006.json'), 'utf8'));
    assert.equal(receipt.status, variant.status);
    assert.equal(receipt.error?.code, variant.readerError?.code);
  }
});

test('C615 fixture-preparation-refusal denies a missing fixture state row', SETTLES_WITHIN, () => {
  const directory = syntheticPreparationDirectory('missing-row');
  const calls = [];
  const reader = (tool, argv) => {
    calls.push({ tool, argv });
    const stdout = argv.at(-1) === 'lstart=' ? 'Mon Oct 11 10:00:00 2026\n'
      : argv.at(-1) === 'pid=,stat=' ? '42001 S\n42002 S\n' : '';
    return rawRead(tool, argv, { status: 0, signal: null, error: undefined, stdout, stderr: '' });
  };
  assert.throws(() => prepareSighting(directory, { reader, clock: () => 0n }),
    /controlled group snapshot differed from its three fixture PIDs/);
  assert.equal(calls.length, 4, 'the missing-row return was not reached');
  assert.deepEqual(calls.map(({ tool }) => tool), Array(4).fill(PS));
  assert.equal(existsSync(join(directory, 'sighting-cache.ready')), false, 'an invalid preparation became ready');
  const prepared = join(directory, 'sighting-prepared');
  for (let index = 1; index <= 4; index++) {
    const id = String(index).padStart(3, '0');
    const start = JSON.parse(readFileSync(join(prepared, `${id}.start.json`), 'utf8'));
    const end = JSON.parse(readFileSync(join(prepared, `${id}.json`), 'utf8'));
    assert.equal(start.source, 'synthetic-controlled-return');
    assert.equal(end.source, 'synthetic-controlled-return');
    assert.equal(end.streams.stdout.file, `${id}.stdout.utf8`);
    assert.equal(readFileSync(join(prepared, `${id}.stdout.utf8`), 'utf8'),
      index === 4 ? '42001 S\n42002 S\n' : 'Mon Oct 11 10:00:00 2026\n');
  }
});

test('C615 fixture-preparation-refusal denies invalid rows and start text', SETTLES_WITHIN, () => {
  const ids = [42001, 42002, 42003];
  const birth = 'Mon Oct 11 10:00:00 2026\n';
  const state = '42001 S\n42002 S\n42003 S\n';
  const command = '42001 /bin/sh\n42002 /bin/sh\n42003 /bin/sh\n';
  const answer = [birth, birth, birth, state, command, 'sh\n', 'sh\n', 'sh\n', birth, birth, birth, state];
  const argv = [
    ...ids.map((pid) => ['-p', String(pid), '-o', 'lstart=']),
    ['-ww', '-g', '42001', '-o', 'pid=,stat='],
    ['-ww', '-g', '42001', '-o', 'pid=,command='],
    ...ids.map((pid) => ['-p', String(pid), '-o', 'ucomm=']),
    ...ids.map((pid) => ['-p', String(pid), '-o', 'lstart=']),
    ['-ww', '-g', '42001', '-o', 'pid=,stat='],
  ];
  const cases = [
    { name: 'duplicate-state', index: 3, value: '42001 S\n42001 S\n42003 S\n', error: /snapshot differed/ },
    { name: 'zombie-state', index: 3, value: '42001 S\n42002 Z\n42003 S\n', error: /not live and running/ },
    { name: 'stopped-state', index: 3, value: '42001 S\n42002 T\n42003 S\n', error: /not live and running/ },
    { name: 'malformed-state', index: 3, value: '42001 S\nbad-row\n42003 S\n', error: /row is malformed/ },
    { name: 'omitted-command', index: 4, value: '42001 /bin/sh\n42002 /bin/sh\n', error: /snapshot differed/ },
    { name: 'empty-name', index: 6, value: ' \n', error: /name was empty/ },
    { name: 'empty-start', index: 0, value: '\n', error: /start value was empty/ },
    { name: 'changed-start', index: 9, value: 'Mon Oct 11 10:00:01 2026\n', error: /start value changed/ },
    { name: 'omitted-final-state', index: 11, value: '42001 S\n42002 S\n', error: /snapshot differed/ },
  ];
  for (const variant of cases) {
    const directory = syntheticPreparationDirectory(variant.name, ids);
    const expected = answer.with(variant.index, variant.value);
    let calls = 0;
    const reader = (tool, args) => {
      assert.equal(tool, PS, `${variant.name}: unexpected tool`);
      assert.deepEqual(args, argv[calls], `${variant.name}: unexpected read ${calls + 1}`);
      return rawRead(tool, args, { status: 0, signal: null, error: undefined, stdout: expected[calls++], stderr: '' });
    };
    assert.throws(() => prepareSighting(directory, { reader, clock: () => 0n }), variant.error,
      `${variant.name}: invalid preparation was accepted`);
    assert.ok(calls > variant.index, `${variant.name}: forced return was not read`);
    assert.equal(existsSync(join(directory, 'sighting-cache.ready')), false,
      `${variant.name}: invalid preparation became ready`);
    assert.deepEqual(readdirSync(directory).filter((name) => name.startsWith('sighting-cache.')), [],
      `${variant.name}: an invalid preparation wrote cache values`);
    const prepared = join(directory, 'sighting-prepared');
    for (let index = 0; index < calls; index++) {
      const id = String(index + 1).padStart(3, '0');
      const start = JSON.parse(readFileSync(join(prepared, `${id}.start.json`), 'utf8'));
      const end = JSON.parse(readFileSync(join(prepared, `${id}.json`), 'utf8'));
      assert.equal(start.source, 'synthetic-controlled-return');
      assert.equal(end.source, 'synthetic-controlled-return');
      assert.equal(start.tool, PS);
      assert.deepEqual(start.args, argv[index]);
      assert.deepEqual(end.args, argv[index]);
      assert.equal(readFileSync(join(prepared, `${id}.stdout.utf8`), 'utf8'), expected[index]);
      assert.equal(readFileSync(join(prepared, `${id}.stderr.utf8`), 'utf8'), '');
    }
  }
});

test('C615 fixture-read-refusal retains synthetic failed and incomplete returns', SETTLES_WITHIN, () => {
  const cases = [
    { name: 'failure', result: { status: 2, signal: null, error: undefined, stdout: 'partial\n', stderr: 'ps failed\n' }, error: /not a product-equivalent answer/ },
    { name: 'timeout', result: { status: null, signal: 'SIGTERM', error: { code: 'ETIMEDOUT' }, stdout: 'partial\n', stderr: 'timed out\n' }, error: /not a product-equivalent answer/ },
    { name: 'missing-stdout', result: { status: 0, signal: null, error: undefined, stdout: undefined, stderr: '' }, error: /not a product-equivalent answer/ },
    { name: 'empty-stdout', result: { status: 0, signal: null, error: undefined, stdout: '', stderr: '' }, error: /contained no required row/ },
    { name: 'thrown-before-return', thrown: new Error('synthetic reader failed before return'), error: /threw before returning/ },
  ];
  for (const variant of cases) {
    const directory = syntheticPreparationDirectory(`read-${variant.name}`);
    let calls = 0;
    const reader = (tool, args) => {
      assert.equal(tool, PS);
      assert.deepEqual(args, ['-p', '42001', '-o', 'lstart=']);
      calls++;
      if (variant.thrown) return fakeHost({ reads: [{ thrown: variant.thrown }] }).host.spawnSync(tool, args);
      return rawRead(tool, args, variant.result);
    };
    assert.throws(() => prepareSighting(directory, { reader, clock: () => 0n }), variant.error,
      `${variant.name}: rejected read was admitted`);
    assert.equal(calls, 1, `${variant.name}: unexpected follow-up read`);
    assert.equal(existsSync(join(directory, 'sighting-cache.ready')), false,
      `${variant.name}: a failed read became ready`);
    const prepared = join(directory, 'sighting-prepared');
    const start = JSON.parse(readFileSync(join(prepared, '001.start.json'), 'utf8'));
    const end = JSON.parse(readFileSync(join(prepared, '001.json'), 'utf8'));
    assert.equal(start.source, 'synthetic-controlled-return');
    assert.equal(end.source, 'synthetic-controlled-return');
    assert.equal(start.tool, PS);
    assert.deepEqual(start.args, ['-p', '42001', '-o', 'lstart=']);
    for (const stream of ['stdout', 'stderr']) {
      const expected = variant.result?.[stream];
      const present = variant.result !== undefined && Object.hasOwn(variant.result, stream);
      assert.equal(end.streams[stream].present, present);
      assert.equal(end.streams[stream].type, !present ? 'absent' : expected === null ? 'null' : typeof expected);
      if (typeof expected === 'string') {
        assert.equal(end.streams[stream].file, `001.${stream}.utf8`);
        assert.equal(readFileSync(join(prepared, `001.${stream}.utf8`), 'utf8'), expected,
          `${variant.name}: partial returned ${stream} was lost`);
      } else assert.equal(end.streams[stream].file, null);
    }
    if (variant.thrown) assert.equal(end.error.name, 'Error');
  }
});

test('C615 fixture-read-refusal denies a synthetic deadline overrun after return', SETTLES_WITHIN, () => {
  const directory = syntheticPreparationDirectory('deadline');
  const past = BigInt(2 * BACKSTOP + 1_000) * 1_000_000n;
  const ticks = [0n, 0n, 0n, past, past];
  const clock = () => ticks.shift() ?? past;
  let calls = 0;
  const reader = (tool, argv) => {
    assert.equal(tool, PS);
    assert.deepEqual(argv, ['-p', '42001', '-o', 'lstart=']);
    calls++;
    return rawRead(tool, argv, { status: 0, signal: null, error: undefined,
      stdout: 'Mon Oct 11 10:00:00 2026\n', stderr: '' });
  };
  assert.throws(() => prepareSighting(directory, { reader, clock }), new RegExp(`exceeded its ${2 * BACKSTOP} ms total bound`));
  assert.equal(calls, 1, 'the synthetic clock did not cut the first returned read');
  assert.equal(existsSync(join(directory, 'sighting-cache.ready')), false);
  const prepared = join(directory, 'sighting-prepared');
  const start = JSON.parse(readFileSync(join(prepared, '001.start.json'), 'utf8'));
  const end = JSON.parse(readFileSync(join(prepared, '001.json'), 'utf8'));
  assert.equal(start.clockSource, 'synthetic-clock');
  assert.equal(end.clockSource, 'synthetic-clock');
  assert.equal(readFileSync(join(prepared, '001.stdout.utf8'), 'utf8'), 'Mon Oct 11 10:00:00 2026\n');
  assert.equal(readFileSync(join(prepared, '001.stderr.utf8'), 'utf8'), '');
});

test('C615 fixture-retention denies failed copies missing bytes and unresolved finalizers', SETTLES_WITHIN, () => {
  const outer = realpathSync.native(process.env.C615_EVIDENCE_ROOT);
  const retainedBytes = Buffer.from('retained original\n');
  const retainedFile = { name: 'marker', bytes: retainedBytes.length,
    sha256: createHash('sha256').update(retainedBytes).digest('hex') };
  const ready = {
    attempt: 'synthetic-retention', exit: { state: 'observed' }, close: { state: 'closed' },
    copy: 'byte-complete-at-snapshot', reads: 'settled-returned-originals',
    errors: [], producedThenLost: [], source: [retainedFile], copied: [retainedFile],
  };
  const closed = { attempt: 'synthetic-retention', state: 'pass', scratch: 'removed',
    identities: [{ pid: 42001, disposition: 'absent' }] };
  const cases = [
    { name: 'complete', inventory: ready, finalizer: closed, admitted: true },
    { name: 'failed-copy', inventory: { ...ready, copy: 'partial-or-changed' }, finalizer: closed },
    { name: 'lost-original', inventory: { ...ready, producedThenLost: [{ name: 'stdout' }] }, finalizer: closed },
    { name: 'unsettled-caller', inventory: { ...ready, close: { state: 'not-observed' } }, finalizer: closed },
    { name: 'unsettled-read', inventory: { ...ready, reads: 'partial-or-unresolved' }, finalizer: closed },
    { name: 'missing-retained-original', inventory: ready, finalizer: closed,
      change: (root) => unlinkSync(join(root, 'settled', 'fixture', 'marker')) },
    { name: 'unreadable-retained-original', inventory: ready, finalizer: closed,
      change: (root) => chmodSync(join(root, 'settled', 'fixture', 'marker'), 0),
      restore: (root) => chmodSync(join(root, 'settled', 'fixture', 'marker'), 0o600) },
    { name: 'missing-finalizer', inventory: ready },
    { name: 'failed-finalizer', inventory: ready, finalizer: { ...closed, state: 'fail' } },
    { name: 'identity-mismatch', inventory: ready, finalizer: { ...closed, attempt: 'other' } },
    ...['live', 'zombie', 'unsafe', 'unconfirmed'].map((disposition) => ({
      name: `${disposition}-identity`, inventory: ready,
      finalizer: { ...closed, identities: [{ pid: 42001, disposition }] },
    })),
  ];
  for (const variant of cases) {
    const root = join(outer, `retention-${variant.name}-${randomUUID()}`);
    mkdirSync(root, { mode: 0o700 });
    mkdirSync(join(root, 'settled'), { mode: 0o700 });
    mkdirSync(join(root, 'settled', 'fixture'), { mode: 0o700 });
    writeFileSync(join(root, 'settled', 'fixture', 'marker'), retainedBytes, { flag: 'wx', mode: 0o600 });
    writeFileSync(join(root, 'settled', 'inventory.json'), JSON.stringify(variant.inventory) + '\n', { flag: 'wx', mode: 0o600 });
    if (variant.finalizer) writeFileSync(join(root, 'finalizer.json'), JSON.stringify(variant.finalizer) + '\n', { flag: 'wx', mode: 0o600 });
    try {
      variant.change?.(root);
      if (variant.name === 'unreadable-retained-original') {
        assert.equal(lstatSync(join(root, 'settled', 'fixture', 'marker')).mode & 0o400, 0,
          'the unreadable original was never forced');
      }
      if (variant.admitted) assert.equal(eligibleSightingAttempt(root), true);
      else assert.throws(() => eligibleSightingAttempt(root), undefined,
        `${variant.name}: an unresolved retained attempt earned credit`);
    } finally {
      variant.restore?.(root);
    }
  }
});

function preparedTranscript(second, complete = false) {
  const selected = process.env.C615_EVIDENCE_ROOT;
  assert.ok(selected, 'the negative control needs a private external evidence root');
  const root = realpathSync.native(selected);
  const checkout = realpathSync.native(process.cwd());
  assert.ok(root !== checkout && !root.startsWith(`${checkout}/`) && lstatSync(root).isDirectory()
    && (lstatSync(root).mode & 0o077) === 0, 'the negative-control root is unsafe');
  const directory = join(root, `sighting-block-${randomUUID()}`);
  const reads = join(directory, 'sighting-reads');
  mkdirSync(directory, { mode: 0o700 });
  mkdirSync(reads, { mode: 0o700 });
  const argv = ['-g', '42', '-o', 'pid=,stat='];
  const stdout = '42 S\n';
  const stream = (id, kind, value) => {
    const file = `${id}.${kind}.utf8`;
    writeFileSync(join(reads, file), value, { flag: 'wx', mode: 0o600 });
    return { present: true, type: 'string', file, bytes: Buffer.byteLength(value),
      sha256: createHash('sha256').update(value).digest('hex') };
  };
  const records = [];
  let trace = '';
  const answers = [{ status: 0, signal: null, error: null, stderr: '' }];
  if (second) answers.push(second);
  for (const [i, { status, signal, error, stderr }] of answers.entries()) {
    const id = i ? 'r000002' : 'r000001';
    const args = i ? ['-ww', ...argv] : argv;
    records.push(
      { kind: 'start', id, tool: join(directory, 'ps-sighted'), argv: args,
        startedNs: i ? '3' : '1', callerExitMarked: true },
      { kind: 'end', id, endedNs: i ? '4' : '2', status, signal, error,
        returnedStreams: error ? 'partial-possible' : 'settled-return',
        stdout: stream(id, 'stdout', stdout), stderr: stream(id, 'stderr', stderr) },
    );
    trace += 'READ ' + args.join(' ') + '\nPHASE before-kill\nROW 42 S\n';
    if (complete || i + 1 < answers.length) trace += 'END\n';
  }
  writeFileSync(join(reads, 'trace.jsonl'), records.map((record) => JSON.stringify(record)).join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  writeFileSync(join(directory, 'sighted-ps.log'), trace, { flag: 'wx', mode: 0o600 });
  return { directory, trace, argv };
}

test('C615 prepared sighting rejects an answered read without END', SETTLES_WITHIN, () => {
  const { directory, trace, argv } = preparedTranscript();
  assert.throws(() => answeredSightingRead(directory, trace, argv, 'before-kill'), /END/);
});

test('C615 rejects a second read with a broken log even if its missing END is supplied', () => {
  for (const [answer, refusal] of [
    [{ status: 0, signal: null, error: null, stderr: 'write failed\n' }, /r000002 stderr differed/],
    [{ status: null, signal: 'SIGKILL', error: { code: 'ETIMEDOUT' }, stderr: '' }, /r000002 failed/],
  ]) {
    for (const complete of [false, true]) {
      const { directory, trace } = preparedTranscript(answer, complete);
      assert.throws(() => completePreparedSightingReads(directory, trace), complete ? refusal : /r000002 END/);
    }
  }
  const { directory, trace } = preparedTranscript({ status: 0, signal: null, error: null, stderr: '' }, true);
  completePreparedSightingReads(directory, trace);
});

function observedEnds() {
  const table = [101, 202].map(pid => ({ pid, group: 101, state: 'S', name: 'worker', command: 'worker task' }));
  const { host } = fakeHost({ table });
  const { kills } = containNow(101, { host, readTimeout: 1000 });
  assert.deepEqual(table, []);
  const ends = kills.map(([event, fields]) => {
    assert.equal(event, 'survivor.killed');
    return fields;
  });
  assert.deepEqual(ends.map(({ pid }) => pid).sort((a, b) => a - b), [101, 202]);
  return ends;
}

// proves R-STATE-26
test('C615 event support: the two observed PID records are accepted', () => {
  assertSupportedEvents(observedEnds(), [101, 202]);
});

// proves R-STATE-26
test('C615 event support: an extra unobserved PID record is rejected', () => {
  const ends = observedEnds();
  assert.throws(() => assertSupportedEvents([...ends, { pid: 303 }], [101, 202]), {
    code: 'ERR_ASSERTION',
    message: /the answered group and directory reads did not justify another forced-end event/,
  });
});

// proves R-STATE-26
test('C615 event support: a wrong PID record is rejected', () => {
  const ends = observedEnds();
  assert.throws(() => assertSupportedEvents([ends[0], { pid: 303 }], [101, 202]), {
    code: 'ERR_ASSERTION',
    message: /the group and directory results included an unobserved PID/,
  });
});

// proves R-STATE-26
test('C615 event support: a duplicate PID record is rejected', () => {
  const ends = observedEnds();
  assert.throws(() => assertSupportedEvents([ends[0], ends[0]], [101, 202]), {
    code: 'ERR_ASSERTION',
    message: /the group and directory results included an unobserved PID/,
  });
});

/** Checks synthetic return boundaries without claiming real process-tool or prepared-cell proof. */
test('C615 preparation streams distinguish absent undefined null and empty returns', SETTLES_WITHIN, () => {
  const values = [
    { label: 'absent', present: false, type: 'absent' },
    { label: 'undefined', present: true, type: 'undefined', value: undefined },
    { label: 'null', present: true, type: 'null', value: null },
    { label: 'empty', present: true, type: 'string', value: '' },
    { label: 'partial', present: true, type: 'string', value: 'partial returned text\n' },
  ];
  for (const name of ['stdout', 'stderr']) {
    for (const boundary of values) {
      const result = { status: 2, signal: null, stdout: 'other returned stdout\n', stderr: 'other returned stderr\n' };
      if (boundary.present) result[name] = boundary.value;
      else delete result[name];
      const directory = syntheticPreparationDirectory(`stream-${name}-${boundary.label}`);
      let calls = 0;
      const reader = (tool, argv) => {
        calls++;
        assert.equal(tool, PS);
        assert.deepEqual(argv, ['-p', '42001', '-o', 'lstart=']);
        return rawRead(tool, argv, result);
      };
      assert.throws(() => prepareSighting(directory, { reader, clock: () => 0n }), /not a product-equivalent answer/);
      assert.equal(calls, 1, 'a refused return triggered another preparation read');
      assert.equal(existsSync(join(directory, 'sighting-cache.ready')), false);
      const prepared = join(directory, 'sighting-prepared');
      const end = JSON.parse(readFileSync(join(prepared, '001.json'), 'utf8'));
      assert.equal(end.source, 'synthetic-controlled-return');
      assert.deepEqual({ present: end.streams[name].present, type: end.streams[name].type },
        { present: boundary.present, type: boundary.type }, `${name}/${boundary.label}: return boundary was lost`);
      if (boundary.type === 'string') {
        assert.equal(end.streams[name].file, `001.${name}.utf8`);
        assert.equal(readFileSync(join(prepared, end.streams[name].file), 'utf8'), boundary.value);
      } else {
        assert.equal(end.streams[name].file, null);
        assert.equal(existsSync(join(prepared, `001.${name}.utf8`)), false, 'an unreturned stream gained byte originals');
      }
    }
  }
  const directory = syntheticPreparationDirectory('stream-thrown-before-return');
  assert.throws(() => prepareSighting(directory, { clock: () => 0n, reader: fakeHost({ reads: [{ thrown: new Error('synthetic pre-return failure') }] }).host.spawnSync }),
    /threw before returning/);
  const end = JSON.parse(readFileSync(join(directory, 'sighting-prepared', '001.json'), 'utf8'));
  for (const name of ['stdout', 'stderr']) {
    assert.deepEqual(end.streams[name], { present: false, type: 'absent', file: null });
    assert.equal(existsSync(join(directory, 'sighting-prepared', `001.${name}.utf8`)), false);
  }
});

test('C615 preparation refuses a returned read past its configured deadline', SETTLES_WITHIN, () => {
  const directory = syntheticPreparationDirectory('per-read-deadline');
  const birth = 'Mon Oct 11 10:00:00 2026\n';
  const state = '42001 S\n42002 S\n42003 S\n';
  const answers = [birth, birth, birth, state, '42001 sh\n42002 tail\n42003 tail\n',
    'sh\n', 'tail\n', 'tail\n', birth, birth, birth, state];
  let now = 0n;
  let calls = 0;
  const reader = (tool, argv, settings) => {
    assert.equal(tool, PS);
    assert.equal(settings.timeout, BACKSTOP);
    if (calls === 0) now = BigInt(BACKSTOP + 1) * 1_000_000n;
    return rawRead(tool, argv, { status: 0, signal: null, error: undefined, stdout: answers[calls++], stderr: '' });
  };
  assert.throws(() => prepareSighting(directory, { reader, clock: () => now }), new RegExp(`exceeded its ${BACKSTOP} ms read bound`));
  assert.equal(calls, 1, 'a late returned read started another preparation read');
  assert.equal(existsSync(join(directory, 'sighting-cache.ready')), false);
  const prepared = join(directory, 'sighting-prepared');
  const receipt = JSON.parse(readFileSync(join(prepared, '001.json'), 'utf8'));
  assert.equal(receipt.clockSource, 'synthetic-clock');
  assert.equal(BigInt(receipt.endedNs) - BigInt(receipt.startedNs), BigInt(BACKSTOP + 1) * 1_000_000n);
  assert.equal(readFileSync(join(prepared, '001.stdout.utf8'), 'utf8'), birth);
  assert.equal(readFileSync(join(prepared, '001.stderr.utf8'), 'utf8'), '');
});

// A successful delivery need not mean immediate exit. The observation
// scripts independently decide when the runner closes or the tail becomes Z.
function nestedSignal(onDelivery, signalError) {
  const { host } = fakeHost({ table: [
    { pid: 4242, group: 4242, linger: true, signalError },
    { pid: 4343, linger: true, signalError },
  ] });
  return (pid, name) => {
    const delivered = host.signal(pid, name);
    onDelivery?.(pid, name);
    return delivered;
  };
}

test('nested ownership close cleans only its recorded live descendant and retains status', SETTLES_WITHIN, async (t) => {
  const child = controlledNestedChild();
  const abort = new AbortController();
  const context = { signal: abort.signal };
  const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded payload' };
  const signals = [];
  let state = 'live';
  nestedRunControls.set(context, {
    spawn: () => { queueMicrotask(() => child.close(7)); return child; },
    descendant: () => recorded,
    observe: () => ({ ...recorded, state }),
    signal: nestedSignal(pid => { signals.push(pid); state = 'Z'; }),
    observationSignal: t.signal,
  });
  const result = await ownedNestedRun(context, [], { env: process.env });
  assert.equal(result.status, 7);
  assert.deepEqual(signals, [4343], 'a live recorded descendant must be ended without signalling the closed runner');
  abort.abort();
  assert.deepEqual(signals, [4343], 'a later abort must not signal the former runner identity');
});

test('nested ownership exit before stream close never signals a reaped runner identity', SETTLES_WITHIN, async () => {
  const child = controlledNestedChild();
  const abort = new AbortController();
  const context = { signal: abort.signal };
  const signals = [];
  nestedRunControls.set(context, {
    spawn: () => {
      queueMicrotask(() => {
        child.exitCode = 0;
        child.emit('exit', 0, null);
        abort.abort(new Error('abort after child exit before output close'));
        child.close(0);
      });
      return child;
    },
    signal: nestedSignal(pid => signals.push(pid)),
  });
  await assert.rejects(ownedNestedRun(context, [], { env: process.env }), /abort after child exit/);
  assert.deepEqual(signals, [], 'an exited child cannot authorize signalling its old group identity');
});

test('nested ownership cleanup refusal preserves original cancellation and complete output', SETTLES_WITHIN, async () => {
  const child = controlledNestedChild();
  const abort = new AbortController();
  const context = { signal: abort.signal };
  const original = new Error('original parent cancellation');
  const { host } = fakeHost({ table: [{ pid: child.pid, group: child.pid, denied: true }] });
  let refused;
  nestedRunControls.set(context, {
    spawn: () => {
      queueMicrotask(() => {
        child.stdout.emit('data', 'out before abort');
        child.stderr.emit('data', 'err before abort');
        abort.abort(original);
        child.close(null, 'SIGKILL');
      });
      return child;
    },
    signal(pid, name) {
      try { host.signal(pid, name); }
      catch (error) { refused = error; throw error; }
    },
  });
  await assert.rejects(ownedNestedRun(context, [], { env: process.env }), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(refused.code, 'EPERM');
    assert.deepEqual(error.errors, [original, refused]);
    assert.equal(error.output, 'out before aborterr before abort');
    return true;
  });
});

test('nested ownership refused signal fails without fabricating child close', SETTLES_WITHIN, async () => {
  const child = controlledNestedChild();
  const abort = new AbortController();
  const context = { signal: abort.signal };
  const original = new Error('parent cancelled with live child');
  const refused = new Error('signal refused before any close');
  nestedRunControls.set(context, { spawn: () => child, signal: nestedSignal(undefined, refused) });
  let failure;
  const pending = ownedNestedRun(context, [], { env: process.env }).catch((error) => { failure = error; });
  abort.abort(original);
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  assert.ok(failure instanceof AggregateError, 'signal refusal must fail instead of waiting forever for a close it cannot cause');
  assert.deepEqual(failure.errors, [original, refused]);
  assert.equal(child.exitCode, null, 'a failure is not evidence of reaping');
  await pending;
});

// Independent lifecycle expectations; these literals describe ChildProcess and the ownership
// contract, without claiming that a controlled signal terminated a real OS process.
for (const ending of ['close 0', 'close 7', 'abort']) {
  for (const descendant of ['none', 'absent', 'Z', 'live']) {
    test(`nested ownership controlled table: ${ending}, descendant ${descendant}`, SETTLES_WITHIN, async (t) => {
      const child = controlledNestedChild();
      const abort = new AbortController();
      const context = { signal: abort.signal };
      const original = new Error('controlled parent abort');
      const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded payload' };
      const signals = [];
      const order = [];
      let state = descendant;
      nestedRunControls.set(context, {
        spawn: () => {
          queueMicrotask(() => {
            child.stdout.emit('data', 'complete stdout');
            child.stderr.emit('data', 'complete stderr');
            if (ending === 'abort') { order.push('abort'); abort.abort(original); }
            else { order.push('close'); child.close(Number(ending.slice(6))); }
          });
          return child;
        },
        descendant: () => descendant === 'none' ? undefined : recorded,
        observe: () => ({ ...recorded, state }),
        signal: nestedSignal(pid => {
          signals.push(pid);
          if (pid === -4242) { order.push('group signal'); queueMicrotask(() => { order.push('close'); child.close(null, 'SIGKILL'); }); }
          else { assert.equal(pid, 4343); state = 'Z'; }
        }),
        observationSignal: t.signal,
      });
      const pending = ownedNestedRun(context, [], { env: process.env });
      if (ending === 'abort') {
        await assert.rejects(pending, (error) => error === original);
        assert.deepEqual(order, ['abort', 'group signal', 'close']);
        assert.equal(child.signalCode, 'SIGKILL', 'successful abort cleanup has observed close');
      } else {
        const result = await pending;
        assert.equal(result.status, Number(ending.slice(6)));
        assert.equal(result.output, 'complete stdoutcomplete stderr');
        assert.equal(result.descendantState, descendant === 'live' ? 'Z' : descendant);
        abort.abort();
      }
      assert.deepEqual(signals, [...(ending === 'abort' ? [-4242] : []), ...(descendant === 'live' ? [4343] : [])]);
    });
  }
}

test('nested ownership controlled table: already aborted starts nothing', SETTLES_WITHIN, async () => {
  const abort = new AbortController();
  const original = new Error('already cancelled');
  abort.abort(original);
  const context = { signal: abort.signal };
  let spawns = 0;
  nestedRunControls.set(context, { spawn: () => { spawns += 1; }, signal: () => assert.fail('already-aborted run signalled') });
  await assert.rejects(ownedNestedRun(context, [], { env: process.env }), (error) => error === original);
  assert.equal(spawns, 0);
});

test('nested ownership controlled table: original spawn error needs no close', SETTLES_WITHIN, async () => {
  const child = controlledNestedChild();
  child.pid = undefined;
  const original = Object.assign(new Error('original spawn failure'), { code: 'ENOENT' });
  const context = { signal: new AbortController().signal };
  nestedRunControls.set(context, { spawn: () => { queueMicrotask(() => child.emit('error', original)); return child; }, signal: () => assert.fail('spawn error signalled') });
  await assert.rejects(ownedNestedRun(context, [], { env: process.env }), (error) => error === original);
  assert.equal(child.exitCode, null, 'spawn failure is not a fabricated successful close');
});

for (const observation of ['throws', 'unknown', 'identity changed', 'never ends']) {
  test(`nested ownership controlled cleanup failure: ${observation}`, SETTLES_WITHIN, async () => {
    const child = controlledNestedChild();
    const abort = new AbortController();
    const enclosing = new AbortController();
    const context = { signal: abort.signal };
    const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded payload' };
    const original = new Error('original parent cancellation');
    const failure = new Error('existing enclosing bound expired');
    let logicalTurns = 0;
    const signals = [];
    nestedRunControls.set(context, {
      spawn: () => { queueMicrotask(() => { abort.abort(original); child.close(null, 'SIGKILL'); }); return child; },
      descendant: () => recorded,
      observe: () => {
        if (observation === 'throws') throw new Error('recorded identity observation failed');
        return { ...recorded, state: observation === 'unknown' ? 'unknown' : 'live', ...(observation === 'identity changed' ? { birth: 'another birth' } : {}) };
      },
      signal: nestedSignal(pid => signals.push(pid)),
      observationSignal: enclosing.signal,
      turn: async () => { logicalTurns += 1; enclosing.abort(failure); },
    });
    await assert.rejects(ownedNestedRun(context, [], { env: process.env }), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.errors[0], original);
      if (observation === 'never ends') assert.equal(error.errors[1], failure);
      else assert.match(error.errors[1].message, observation === 'throws' ? /observation failed/ : observation === 'unknown' ? /state unknown/ : /identity changed/);
      return true;
    });
    assert.equal(logicalTurns, observation === 'never ends' ? 1 : 0);
    if (observation !== 'never ends') assert.deepEqual(signals, [-4242], 'an unvalidated descendant must not be signalled');
    else assert.deepEqual(signals, [-4242, 4343], 'the containing observation bound permits no further descendant signal');
  });
}

test('nested ownership missing runner close fails at its enclosing observation bound', SETTLES_WITHIN, async () => {
  const child = controlledNestedChild();
  const abort = new AbortController();
  const enclosing = new AbortController();
  const context = { signal: abort.signal };
  const original = new Error('early parent cancellation');
  const expired = new Error('existing enclosing bound');
  nestedRunControls.set(context, { spawn: () => child, signal: nestedSignal(), observationSignal: enclosing.signal });
  let failure;
  const pending = ownedNestedRun(context, [], { env: process.env }).catch((error) => { failure = error; });
  abort.abort(original);
  enclosing.abort(expired);
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  assert.ok(failure instanceof AggregateError, 'the existing enclosing bound must not leave a missing-close promise pending');
  assert.equal(failure.errors[0], original);
  assert.match(failure.errors[1].message, /4242.*close/);
  assert.equal(failure.errors[1].cause, expired);
  assert.equal(child.exitCode, null, 'an expired observation bound proves no child reaping');
  await pending;
});

for (const [entry, invoke] of ownershipEntries) {
  for (const ending of ['already aborted', 'spawn error', 'normal exit', 'abort live runner', 'close live descendant']) {
    test(`nested ownership wiring: ${entry}, ${ending}`, SETTLES_WITHIN, async (t) => {
      const abort = new AbortController();
      const context = { signal: abort.signal, after: t.after.bind(t), name: t.name };
      const original = new Error(ending);
      const child = controlledNestedChild();
      const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded payload' };
      let state = 'live';
      let spawns = 0;
      const signals = [];
      nestedRunControls.set(context, {
        spawn: (_command, args, options) => {
          spawns += 1;
          assert.ok(args.includes('--test'), 'the actual entry point must provide its existing nested command');
          assert.equal(options.detached, true);
          queueMicrotask(() => {
            if (ending === 'spawn error') child.emit('error', original);
            else if (ending === 'abort live runner') abort.abort(original);
            else { child.stdout.emit('data', 'nested output'); child.close(0); }
          });
          return child;
        },
        descendant: () => ending === 'close live descendant' ? recorded : undefined,
        observe: () => ({ ...recorded, state }),
        signal: nestedSignal(pid => {
          signals.push(pid);
          if (pid === -4242) queueMicrotask(() => child.close(null, 'SIGKILL'));
          else state = 'Z';
        }),
        observationSignal: t.signal,
      });
      if (ending === 'already aborted') abort.abort(original);
      if (['already aborted', 'spawn error', 'abort live runner'].includes(ending)) {
        await assert.rejects(invoke(context), (error) => error === original);
      } else {
        const result = await invoke(context);
        assert.equal(result.status, 0);
        assert.equal(result.output, 'nested output');
      }
      assert.equal(spawns, ending === 'already aborted' ? 0 : 1);
      assert.deepEqual(signals, ending === 'abort live runner' ? [-4242] : ending === 'close live descendant' ? [4343] : []);
    });
  }
}

for (const cleanup of ['signal refused', 'observation failed']) {
  test(`nested ownership retains nonzero outcome when descendant ${cleanup}`, SETTLES_WITHIN, async () => {
    const child = controlledNestedChild();
    const context = { signal: new AbortController().signal };
    const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded payload' };
    const failure = new Error(cleanup);
    nestedRunControls.set(context, {
      spawn: () => { queueMicrotask(() => child.close(7)); return child; },
      descendant: () => recorded,
      observe: () => { if (cleanup === 'observation failed') throw failure; return { ...recorded, state: 'live' }; },
      signal: nestedSignal(undefined, failure),
    });
    await assert.rejects(ownedNestedRun(context, [], { env: process.env }), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.match(error.errors[0].message, /"status":7/);
      assert.equal(error.errors[1], failure);
      return true;
    });
  });
}

// The terminal command is a literal from the retained Linux ps authority observation:
// state Zs, unchanged lstart, command "[node-MainThread] <defunct>" after the live Node command.
for (const at of ['already zombie', 'after signal']) {
  test(`nested ownership terminal zombie accepts its recorded birth, ${at}`, SETTLES_WITHIN, async () => {
    const child = controlledNestedChild();
    const context = { signal: new AbortController().signal };
    const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded live node command' };
    let state = at === 'already zombie' ? 'Z' : 'live';
    const signals = [];
    nestedRunControls.set(context, {
      spawn: () => { queueMicrotask(() => child.close(7)); return child; },
      descendant: () => recorded,
      observe: () => ({ ...recorded, state, command: state === 'Z' ? '[node-MainThread] <defunct>' : recorded.command }),
      signal: nestedSignal(pid => { signals.push(pid); state = 'Z'; }),
    });
    const result = await ownedNestedRun(context, [], { env: process.env });
    assert.equal(result.status, 7);
    assert.equal(result.descendantState, 'Z');
    assert.deepEqual(signals, at === 'already zombie' ? [] : [4343]);
  });
}

test('nested ownership terminal zombie with another birth earns no ended credit', SETTLES_WITHIN, async () => {
  const child = controlledNestedChild();
  const context = { signal: new AbortController().signal };
  const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded live command' };
  nestedRunControls.set(context, {
    spawn: () => { queueMicrotask(() => child.close(0)); return child; },
    descendant: () => recorded,
    observe: () => ({ ...recorded, birth: 'another birth', command: '[node-MainThread] <defunct>', state: 'Z' }),
    signal: () => assert.fail('a terminal observation must never grant a signal'),
  });
  await assert.rejects(ownedNestedRun(context, [], { env: process.env }), (error) => {
    assert.match(error.errors[1].message, /identity changed/);
    return true;
  });
});

test('nested ownership diagnostic records changed live command after SIGKILL without ending credit', SETTLES_WITHIN, async (t) => {
  const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded command' };
  const observations = [];
  let reads = 0;
  await assert.rejects(endNestedDescendant(t, {
    descendant: () => recorded,
    observe: () => ({ ...recorded, state: 'live', command: reads++ ? '(node)' : recorded.command }),
    signal: nestedSignal(),
    onObservation: (observation) => observations.push(observation),
  }), /recorded descendant identity changed after signal/);
  assert.deepEqual(observations.map(({ phase, state, requestedPid }) => [phase, state, requestedPid]), [
    ['before-signal', 'live-matching', 4343],
    ['after-signal', 'live-changed-command', 4343],
  ]);
});

test('nested ownership diagnostic retains repeated live reads through terminal zombie', SETTLES_WITHIN, async (t) => {
  const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded command' };
  const states = ['live', 'live', 'live', 'Z'];
  const observations = [];
  const signalled = [];
  const result = await endNestedDescendant(t, {
    descendant: () => recorded,
    observe: () => ({ ...recorded, state: states.shift() }),
    signal: nestedSignal(pid => signalled.push(pid)),
    onObservation: (observation) => observations.push(observation),
  });
  assert.equal(result, 'Z');
  assert.deepEqual(signalled, [4343, 4343]);
  assert.deepEqual(observations.map(({ sequence, phase, state }) => [sequence, phase, state]), [
    [1, 'before-signal', 'live-matching'],
    [2, 'after-signal', 'live-matching'],
    [3, 'after-signal', 'live-matching'],
    [4, 'after-signal', 'zombie'],
  ]);
});

test('nested ownership diagnostic distinguishes returned and refused SIGKILL without ending credit', SETTLES_WITHIN, async (t) => {
  const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded command' };
  for (const code of [null, 'ESRCH', 'EPERM', 'EIO']) {
    const signals = [];
    let reads = 0;
    const work = endNestedDescendant(t, {
      descendant: () => recorded,
      observe: () => ({ ...recorded, state: reads++ ? 'Z' : 'live' }),
      signal: nestedSignal(undefined, code && Object.assign(new Error('signal refused'), { code })),
      onSignal: (signal) => signals.push(signal),
    });
    if (code) await assert.rejects(work, /signal refused/);
    else assert.equal(await work, 'Z');
    assert.deepEqual(signals, [{ requestedPid: 4343, result: code === null ? 'returned' : code === 'EIO' ? 'other' : code }]);
  }
});

test('nested ownership diagnostic keeps a changed injected PID distinct from targeted ps', SETTLES_WITHIN, async (t) => {
  const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded command' };
  const observations = [];
  let reads = 0;
  await assert.rejects(endNestedDescendant(t, {
    descendant: () => recorded,
    observe: () => ({ ...recorded, pid: reads++ ? 4344 : 4343, state: 'live' }),
    signal: nestedSignal(),
    onObservation: (observation) => observations.push(observation),
  }), /recorded descendant identity changed after signal/);
  assert.equal(observations[1].state, 'changed-pid');
  assert.equal(observations[1].requestedPid, 4343);
  assert.equal(observations[1].pidSource, 'requested');
  assert.equal(Object.hasOwn(observations[1], 'observedPid'), false);
});

test('nested ownership diagnostic marks missing or truncated safe records incomplete', SETTLES_WITHIN, () => {
  const line = (sequence, state) => JSON.stringify({ event: 'nested.identity', caseName: 'nested ownership real close: answered, live descendant', sequence, phase: 'after-signal', requestedPid: 4343, pidSource: 'requested', readOutcome: 'answered', signalResult: 'returned', psStatus: 0, psSignal: null, psError: null, birthMatch: 'match', commandMatch: 'match', state });
  const first = line(1, 'live-matching');
  const second = line(2, 'zombie');
  assert.equal(nestedEvidenceStatus([first, second], 2), 'complete');
  assert.equal(nestedEvidenceStatus([first], 1), 'incomplete', 'a recorded identity alone cannot distinguish cleanup outcomes');
  assert.equal(nestedEvidenceStatus([first], 2), 'incomplete');
  assert.equal(nestedEvidenceStatus([first, second.slice(0, -1)], 2), 'incomplete');
  assert.equal(nestedEvidenceStatus([first, JSON.stringify({ ...JSON.parse(second), psStatus: undefined })], 2), 'incomplete');
});

test('nested ownership evidence admits the dying classes and still refuses an unknown class', SETTLES_WITHIN, () => {
  const line = (fields) => JSON.stringify({ event: 'nested.identity', caseName: 'real close', sequence: 2, phase: 'after-signal', requestedPid: 4343, pidSource: 'requested', readOutcome: 'answered', signalResult: 'returned', state: 'dying', birthMatch: 'match', commandMatch: 'dying-name', psStatus: 0, psSignal: null, psError: null, stat: '?E', ...fields });
  const first = line({ sequence: 1, state: 'live-matching', commandMatch: 'match', stat: 'S' });
  assert.equal(nestedEvidenceStatus([first, line()], 2), 'complete');
  assert.equal(nestedEvidenceStatus([first, line({ state: 'exiting' })], 2), 'incomplete');
  assert.equal(nestedEvidenceStatus([first, line({ commandMatch: 'exiting' })], 2), 'incomplete');
});

test('nested ownership close before same-turn abort retains the nested exit outcome', SETTLES_WITHIN, async () => {
  const child = controlledNestedChild();
  const abort = new AbortController();
  const context = { signal: abort.signal };
  nestedRunControls.set(context, {
    spawn: () => { queueMicrotask(() => { child.close(7); abort.abort(new Error('abort after close')); }); return child; },
    signal: () => assert.fail('close-before-abort must not signal the former runner'),
  });
  const result = await ownedNestedRun(context, [], { env: process.env });
  assert.equal(result.status, 7);
});

for (const where of ['initial read', 'post-signal read']) {
  test('nested ownership observation bound expires before decision: ' + where, SETTLES_WITHIN, async () => {
    const child = controlledNestedChild();
    const context = { signal: new AbortController().signal };
    const enclosing = new AbortController();
    const expired = new Error('containing bound expired before decision');
    const recorded = { pid: 4343, birth: 'recorded birth', command: 'recorded payload' };
    let reads = 0;
    const signals = [];
    nestedRunControls.set(context, {
      spawn: () => { queueMicrotask(() => child.close(7)); return child; },
      descendant: () => recorded,
      observe: async () => {
        reads += 1;
        const terminal = where === 'initial read' || reads > 1;
        if (terminal) queueMicrotask(() => enclosing.abort(expired));
        return { ...recorded, state: terminal ? 'Z' : 'live' };
      },
      signal: nestedSignal(pid => signals.push(pid)),
      observationSignal: enclosing.signal,
    });
    await assert.rejects(ownedNestedRun(context, [], { env: process.env }), (error) => {
      assert.match(error.errors[0].message, /"status":7/);
      assert.equal(error.errors[1], expired);
      return true;
    });
    assert.deepEqual(signals, where === 'initial read' ? [] : [4343]);
  });
}

/** The answers follow native macOS reads (docs/journal/2026-11-02-0412-1075-reaper-native-state.md): ?E and the name alone. */
const exitingRecorded = { pid: 987654321, birth: 'Wed Oct 28 12:00:00 2026', command: '/opt/homebrew/Cellar/node/26.13.0_2/bin/node -e process.send(1)' };

const psAnswer = (stat, command, birth = exitingRecorded.birth) => `${birth} ${stat} ${command}\n`;

const liveAnswer = psAnswer('S', exitingRecorded.command);

const dyingAnswer = psAnswer('?E', '(node)');

const zombieAnswer = psAnswer('Z', '<defunct>');

const absentAnswer = '';

function psAnswerTool(answer) {
  const { host, exit, close } = fakeHost({ starts: [{ pid: 413 }] });
  return {
    spawn(command, args, options) {
      assert.equal(command, PS);
      assert.deepEqual(args, ['-ww', '-p', String(exitingRecorded.pid), '-o', 'lstart=,stat=,command=']);
      const child = host.spawn(command, args, options);
      queueMicrotask(() => {
        if (answer) child.stdout.write(answer);
        exit(child, answer ? 0 : 1);
        close(child);
      });
      return child;
    },
    alive(pid) {
      assert.equal(pid, exitingRecorded.pid);
      assert.equal(answer, absentAnswer);
      assert.throws(() => host.signal(pid, 0), { code: 'ESRCH' });
      return false;
    },
  };
}

/** Gives each targeted read a literal ps answer; an empty answer is ps's status 1 for an absent pid. */
async function exitingReads(t, answers, control = {}) {
  const remaining = [...answers];
  const { host } = fakeHost({ table: [{ pid: exitingRecorded.pid, linger: true }] });
  const observations = [];
  const signals = [];
  let turns = 0;
  const ended = await endNestedDescendant(t, {
    descendant: () => exitingRecorded,
    psTool: () => psAnswerTool(remaining.shift()),
    signal(pid, name) { host.signal(pid, name); signals.push([pid, name]); },
    onObservation: (observation) => observations.push(observation),
    turn: async () => { turns += 1; },
    ...control,
  }).then((outcome) => ({ outcome }), (error) => ({ error }));
  return { ...ended, observations, signals, unread: remaining.length, turns };
}

test('nested ownership identity keeps the raw ps state column for its refusals', SETTLES_WITHIN, async (t) => {
  for (const [answers, message] of [
    [[liveAnswer, psAnswer('R+', '/bin/other')], /identity changed after signal: /],
    [[psAnswer('R+', '/bin/other')], /identity changed: /],
  ]) {
    const { error } = await exitingReads(t, answers);
    assert.match(error.message, message);
    assert.equal(JSON.parse(error.message.slice(error.message.indexOf('{'))).current.stat, 'R+');
  }
});

test('nested ownership diagnostic records each after-signal read state column and command class', SETTLES_WITHIN, async (t) => {
  for (const [answer, stat, state, commandMatch] of [
    [dyingAnswer, '?E', 'dying', 'dying-name'],
    [psAnswer('UEs', '(node)'), 'UEs', 'dying', 'dying-name'],
    [psAnswer('?E', exitingRecorded.command), '?E', 'live-matching', 'match'],
    [psAnswer('S', '(node)'), 'S', 'live-changed-command', 'mismatch'],
    [psAnswer('?E', '(python)'), '?E', 'live-changed-command', 'mismatch'],
    [psAnswer('?E', '<exiting>'), '?E', 'live-changed-command', 'mismatch'],
    [zombieAnswer, 'Z', 'zombie', 'mismatch'],
    [absentAnswer, null, 'absent', 'unavailable'],
  ]) {
    const { observations } = await exitingReads(t, [liveAnswer, answer]);
    assert.deepEqual([observations[0].phase, observations[0].stat], ['before-signal', 'S']);
    assert.deepEqual([observations[1].phase, observations[1].stat, observations[1].state, observations[1].commandMatch],
      ['after-signal', stat, state, commandMatch], answer);
  }
});

test('nested ownership diagnostic records hold no raw command text from any read', SETTLES_WITHIN, async (t) => {
  const recorded = { ...exitingRecorded, command: '/private/unique-secret-token --flag' };
  const live = psAnswer('S', recorded.command);
  for (const answer of [psAnswer('?E', '(unique-secret-token)'), psAnswer('?E', '/private/another-secret-token'), psAnswer('/private/stat-secret-token', 'x'), psAnswer('Sunique-secret-token', 'x')]) {
    const { observations } = await exitingReads(t, [live, answer], { descendant: () => recorded });
    assert.ok(observations.length >= 2);
    assert.doesNotMatch(JSON.stringify(observations), /secret-token|\/private\//);
    assert.equal(observations[1].stat, answer.includes('?E') ? '?E' : 'unrecognized');
  }
});

const dyingAfterSignal = (...reads) => [liveAnswer, dyingAnswer, ...reads];

const sigkill = [exitingRecorded.pid, 'SIGKILL'];

test('nested ownership N1: a dying read straight after SIGKILL returned is no refusal and no credit', SETTLES_WITHIN, async (t) => {
  for (const [end, outcome] of [[absentAnswer, 'absent'], [zombieAnswer, 'Z']]) {
    const reads = await exitingReads(t, dyingAfterSignal(end));
    assert.equal(reads.error, undefined, reads.error?.stack);
    assert.equal(reads.outcome, outcome);
    assert.equal(reads.unread, 0, 'reading went on past the dying read');
    assert.deepEqual(reads.observations.map(({ phase, state }) => [phase, state]).slice(0, 2), [['before-signal', 'live-matching'], ['after-signal', 'dying']]);
  }
});

test('nested ownership N1: a repeated dying read after SIGKILL keeps reading to the end', SETTLES_WITHIN, async (t) => {
  const reads = await exitingReads(t, dyingAfterSignal(dyingAnswer, dyingAnswer, absentAnswer));
  assert.equal(reads.error, undefined, reads.error?.stack);
  assert.equal(reads.outcome, 'absent');
  assert.equal(reads.unread, 0);
  assert.deepEqual(reads.observations.map(({ phase, state }) => [phase, state]), [
    ['before-signal', 'live-matching'], ['after-signal', 'dying'], ['after-signal', 'dying'], ['after-signal', 'dying'], ['after-signal', 'absent'],
  ]);
  assert.equal(reads.turns, 3, 'every dying read yields before the next read');
});

test('nested ownership N2: a dying read before any SIGKILL is no refusal and earns no signal', SETTLES_WITHIN, async (t) => {
  for (const [answers, outcome] of [
    [[dyingAnswer, absentAnswer], 'absent'],
    [[dyingAnswer, zombieAnswer], 'Z'],
    [[dyingAnswer, dyingAnswer, dyingAnswer, absentAnswer], 'absent'],
  ]) {
    const reads = await exitingReads(t, answers);
    assert.equal(reads.error, undefined, reads.error?.stack);
    assert.equal(reads.outcome, outcome);
    assert.equal(reads.unread, 0);
    assert.deepEqual(reads.signals, []);
    assert.ok(reads.observations.every(({ phase }) => phase === 'before-signal'));
    assert.equal(reads.turns, answers.length - 1, 'a dying read at the top of the loop yields before the next read');
  }
});

test('nested ownership dying reads count one SIGKILL after it returned and none before it', SETTLES_WITHIN, async (t) => {
  const after = await exitingReads(t, dyingAfterSignal(dyingAnswer, dyingAnswer, absentAnswer));
  assert.deepEqual(after.signals, [sigkill]);
  const before = await exitingReads(t, [dyingAnswer, dyingAnswer, dyingAnswer, absentAnswer]);
  assert.deepEqual(before.signals, []);
});

test('nested ownership N3: dying reads that never end meet the observation bound without another signal', SETTLES_WITHIN, async (t) => {
  for (const [first, signals] of [[dyingAnswer, []], [liveAnswer, [sigkill]]]) {
    const observation = new AbortController();
    const bound = new Error('controlled observation bound');
    let reads = 0;
    let turns = 0;
    const ended = await exitingReads(t, [], {
      observationSignal: observation.signal,
      psTool: () => psAnswerTool(reads++ === 0 ? first : dyingAnswer),
      turn: async () => { if (++turns === 4) observation.abort(bound); },
    });
    assert.equal(ended.error, bound);
    assert.equal(ended.observations.length, first === dyingAnswer ? 4 : 5);
    assert.deepEqual(ended.signals, signals);
  }
});

test('nested ownership N4: after a dying read, any answer but dying, Z or absent is refused', SETTLES_WITHIN, async (t) => {
  for (const answer of [liveAnswer, psAnswer('?E', exitingRecorded.command), psAnswer('S', '(node)'), psAnswer('?E', '(python)'), psAnswer('?E', '<exiting>'), psAnswer('S', '/bin/other'), psAnswer('?E', '(node)', 'Thu Oct 29 12:00:00 2026')]) {
    for (const [answers, signals] of [[[dyingAnswer, answer], []], [dyingAfterSignal(answer), [sigkill]]]) {
      const reads = await exitingReads(t, answers);
      assert.match(reads.error?.message ?? '', /recorded descendant identity changed/, answer);
      assert.deepEqual(reads.signals, signals, answer);
    }
  }
});

test('nested ownership N5: the recorded command is answered as it always was, whatever its state flags', SETTLES_WITHIN, async (t) => {
  for (const stat of ['S', 'R+', '?E']) {
    const live = psAnswer(stat, exitingRecorded.command);
    const once = await exitingReads(t, [live, live, absentAnswer]);
    assert.equal(once.outcome, 'absent', stat);
    assert.deepEqual(once.signals, [sigkill], stat);
    const twice = await exitingReads(t, [live, live, live, zombieAnswer]);
    assert.equal(twice.outcome, 'Z', stat);
    assert.deepEqual(twice.signals, [sigkill, sigkill], stat);
  }
});

/** Rows whose read is refused at either read in the loop, with no signal following it. */
async function assertRefusedRead(t, answer) {
  const before = await exitingReads(t, [answer]);
  assert.match(before.error?.message ?? '', /recorded descendant identity changed: /, answer);
  assert.deepEqual(before.signals, [], answer);
  const after = await exitingReads(t, [liveAnswer, answer]);
  assert.match(after.error?.message ?? '', /recorded descendant identity changed after signal: /, answer);
  assert.deepEqual(after.signals, [sigkill], answer);
}

test('nested ownership N6: the dying form without the E flag is refused', SETTLES_WITHIN, async (t) => {
  for (const stat of ['S', '?', 'R+', 'E', '?e', 'Ss']) await assertRefusedRead(t, psAnswer(stat, '(node)'));
});

test('nested ownership N7: another program in parentheses is refused', SETTLES_WITHIN, async (t) => {
  for (const command of ['(python)', '(nod)', '(nodes)', '(Cellar)', `(${exitingRecorded.command.split(' ')[0]})`]) await assertRefusedRead(t, psAnswer('?E', command));
});

test('nested ownership N8: any other command is refused, with the E flag or without', SETTLES_WITHIN, async (t) => {
  for (const command of ['<exiting>', '(node) x', '((node))', '(node', 'node)', 'node', '/bin/other']) {
    await assertRefusedRead(t, psAnswer('?E', command));
    await assertRefusedRead(t, psAnswer('S', command));
  }
});

test('nested ownership N9: another birth or pid is refused even in the dying form', SETTLES_WITHIN, async (t) => {
  const otherBirth = 'Thu Oct 29 12:00:00 2026';
  const forms = [['?E', '(node)', 'live'], ['S', exitingRecorded.command, 'live'], ['Z', '<defunct>', 'Z']];
  for (const [stat, command] of forms) await assertRefusedRead(t, psAnswer(stat, command, otherBirth));
  assert.match((await exitingReads(t, [dyingAnswer, psAnswer('Z', '<defunct>', otherBirth)])).error?.message ?? '', /identity changed/);
  for (const [stat, command, state] of forms) {
    const other = { ...exitingRecorded, pid: exitingRecorded.pid + 1, stat, command, state };
    for (const [answers, expected, refused] of [
      [[other], /identity changed: /, []],
      [[{ ...exitingRecorded, stat: 'S', state: 'live' }, other], /identity changed after signal: /, [sigkill]],
    ]) {
      const reads = await exitingReads(t, [], { observe: () => answers.shift() });
      assert.match(reads.error?.message ?? '', expected);
      assert.deepEqual(reads.signals, refused);
    }
  }
});

test('nested ownership N10: Z and absent end the reads, however the Z command reads', SETTLES_WITHIN, async (t) => {
  for (const [answer, outcome] of [[absentAnswer, 'absent'], [zombieAnswer, 'Z'], [psAnswer('Z', '(node)'), 'Z'], [psAnswer('ZE', '(node)'), 'Z'], [psAnswer('Z+', '<defunct>'), 'Z']]) {
    const before = await exitingReads(t, [answer]);
    assert.equal(before.outcome, outcome, answer);
    assert.deepEqual(before.signals, [], answer);
    const after = await exitingReads(t, [liveAnswer, answer]);
    assert.equal(after.outcome, outcome, answer);
    assert.deepEqual(after.signals, [sigkill], answer);
  }
  const otherBirth = await exitingReads(t, [psAnswer('Z', '(node)', 'Thu Oct 29 12:00:00 2026')]);
  assert.match(otherBirth.error?.message ?? '', /identity changed/);
});

// Fixture evidence must keep the first attempt intact when the same root is reused.
test('C615 a second preparation in one private root preserves the first attempt', () => {
  const root = join(realpathSync.native(process.env.C615_EVIDENCE_ROOT), 'root-' + randomUUID());
  mkdirSync(root, { mode: 0o700 });
  const attempts = [];
  for (const name of ['first', 'second']) {
    const directory = syntheticPreparationDirectory(name);
    const { id, target } = sightingObservation(directory, { ps: 'ps-sighted' }, root);
    assert.equal(readFileSync(join(directory, 'sighting-attempt'), 'utf8'), id);
    assert.equal(target, join(root, 'attempt-' + id));
    assert.equal(lstatSync(target).mode & 0o077, 0);
    writeFileSync(join(target, 'marker'), name, { flag: 'wx', mode: 0o600 });
    attempts.push(target);
  }
  assert.equal(readdirSync(root).length, 2);
  assert.deepEqual(attempts.map(path => readFileSync(join(path, 'marker'), 'utf8')), ['first', 'second']);
});

test('C615 name preparation preserves padding and line endings in both retained copies', () => {
  for (const raw of ['tail', 'tail   ', 'tail\n']) {
    const directory = syntheticPreparationDirectory('name-bytes');
    prepareNameBytes(directory, raw);
    for (const path of ['sighting-prepared/008.stdout.utf8', 'sighting-cache.name.42003']) {
      assert.deepEqual(readFileSync(join(directory, path)), Buffer.from(raw), path);
    }
    assert.equal(readFileSync(join(directory, 'sighting-prepared/008.stderr.utf8')).length, 0);
  }
});

// A fixture reporting its first failure twice would hide a missing retry.
test('the state counter requires a second completed call before crediting a failed retry', () => {
  for (const count of [0, 1]) {
    assert.throws(() => assertRepeatedStateRead(count), /the plain failed state read was not reached/);
  }
  assertRepeatedStateRead(2);
  assertRepeatedStateRead(3);
});

// These are decisions about the control's children, independent of the command under test.
test('C615 directory teardown distinguishes reaped, unstarted and unresolved handles', async t => {
  for (const [stage, expected, kills, failure] of [
    ['before setup', ['not-started', 'never-started', 'never-started', 'never-started'], []],
    ['partial setup', ['written', 'never-started', 'never-started', 'never-started'], []],
    ['tail only', ['written', 'reaped', 'never-started', 'never-started'], [411]],
    ['cooperative', ['written', 'reaped', 'reaped', 'absent'], []],
    ['failed release', ['failed', 'reaped', 'reaped', 'absent'], [412], /release could not be written/],
    ['tail error', ['written', 'unresolved', 'never-started', 'never-started'], [], /tail handle was not reaped/],
    ['caller error', ['written', 'reaped', 'unresolved', 'unresolved'], [411], /caller handle was not reaped/],
  ]) {
    await t.test('directory teardown after ' + stage, async () => {
      const directory = stage === 'before setup' ? undefined : syntheticPreparationDirectory('teardown');
      const forced = stage === 'failed release';
      const command = forced || stage === 'cooperative';
      if (forced) mkdirSync(join(directory, 'begin-exit'));
      if (directory && !command) unlinkSync(join(directory, 'group.pid'));
      const errors = {};
      const table = [];
      const { host, signals, exit, close } = fakeHost({
        table, starts: [{ pid: 411 }, { pid: 412 }],
        reads: forced ? [{ stdout: '42001 T\n' }, { status: 1 }] : [{ status: 1 }],
      });
      function handle(role) {
        const child = host.spawn(role, []);
        if (stage === role + ' error') {
          delete child.pid;
          errors[role] = new Error('failed start');
        } else if (role === 'tail' && command) {
          exit(child, 0);
        } else {
          table.push({ pid: child.pid, state: 'S' });
        }
        child.kill = name => {
          host.signal(child.pid, name);
          exit(child, null, name);
          return true;
        };
        return child;
      }
      const tail = directory && stage !== 'partial setup' ? handle('tail') : undefined;
      const caller = command || stage === 'caller error' ? handle('caller') : undefined;
      const requests = [];
      const result = { release: 'not-started', tail: 'not-started', caller: 'not-started', command: 'not-observed', snapshot: 'pending' };
      const finish = () => finishDirectoryFixture(result, {
        directory, tail, caller, errors,
        async waitFor(condition, bound) {
          assert.equal(bound, 3000);
          if (condition()) return true;
          if (stage === 'cooperative' && caller.exitCode === null) exit(caller, 0);
          return condition();
        },
        readTable(tool, args, settings) {
          assert.equal(tool, PS);
          requests.push(args);
          return host.spawnSync(tool, args, settings);
        },
      });
      if (failure) await assert.rejects(finish(), failure);
      else await finish();
      assert.deepEqual([result.release, result.tail, result.caller, result.command], expected);
      assert.deepEqual(signals, kills.map(pid => [pid, 'SIGKILL']));
      assert.deepEqual(requests, Array(forced ? 2 : command ? 1 : 0).fill(['-p', '42001', '-o', 'pid=,stat=']));
      for (const child of [tail, caller]) if (child) close(child);
    });
  }
});

test('C615 group publication accepts only the exact nonce at the final path', () => {
  const directory = syntheticPreparationDirectory('publication');
  const nonce = '8c024de1-d41d-4071-b14f-ad01fc207855';
  writeFileSync(join(directory, 'up.partial'), nonce);
  assert.throws(() => assertPublishedNonce(directory, nonce), { code: 'ENOENT' });
  for (const value of ['', nonce.slice(0, 8), 'wrong-' + nonce, nonce + '\n']) {
    writeFileSync(join(directory, 'up'), value);
    assert.throws(() => assertPublishedNonce(directory, nonce), {
      code: 'ERR_ASSERTION',
      message: /the direct Node fixture did not record the expected nonce/,
    });
  }
  writeFileSync(join(directory, 'up'), nonce);
  assertPublishedNonce(directory, nonce);
});

test('the leader guard waits for disappearance and refuses a survivor at its deadline', async () => {
  for (const [ends, turns, expected] of [[0, 0, true], [1, 1, true], [2, 2, true], [3, 2, false]]) {
    const clock = manualClock(20);
    const table = ends ? [{ pid: 42001, state: 'S' }] : [];
    const { host, signals } = fakeHost({ table });
    const result = await gone(42001, 2, {
      now: clock.now,
      signal: host.signal,
      async turn() {
        assert.ok(clock.now() < 22, 'another poll beyond the deadline');
        await clock.advance(clock.now() + 1);
        if (clock.now() === 20 + ends) table.pop();
      },
    });
    assert.ok(signals.length > 0);
    for (const call of signals) assert.deepEqual(call, [42001, 0]);
    assert.equal(clock.now(), 20 + turns);
    assert.equal(result, expected);
  }
});

test('only the specified failure at the reached forcing may be consumed', () => {
  const error = new Error('the exit took the diagnostic branch');
  for (const [expects, reached, pattern] of [
    [false, true, /diagnostic/],
    [true, false, /diagnostic/],
    [true, true, /different/],
  ]) {
    assert.throws(() => checkForcedFailure(error, expects, reached, pattern), caught => caught === error);
  }
  checkForcedFailure(error, true, true, /diagnostic/);
  checkForcedFailure(undefined, false, true, /diagnostic/);
});
