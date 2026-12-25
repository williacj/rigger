// ABOUTME: Controls process observations to prove the matrix fixture's automatic readiness ordering.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matrixTeardown } from './matrix-teardown.mjs';

test('matrix teardown waits for direct absence after generator close', async () => {
  const directAbsent = Promise.withResolvers();
  const firstObservation = Promise.withResolvers();
  const snapshots = [];
  let directPresent = true;
  let readiness = 'before-exit';
  const teardown = matrixTeardown({
    directPID: () => 42,
    alive: () => directPresent,
    stopDirect: () => {},
    gone: () => {
      firstObservation.resolve();
      return directAbsent.promise;
    },
    generatorRunning: () => false,
    stopGenerator: () => assert.fail('the generator has closed'),
    closed: Promise.resolve(),
    capture() {
      snapshots.push({ directPresent, readiness });
      firstObservation.resolve();
    },
  });
  await firstObservation.promise;
  try {
    assert.deepEqual(snapshots, [], 'readiness was captured while the direct shell was still present');
  } finally {
    directPresent = false;
    readiness = 'at-exit';
    directAbsent.resolve(true);
    await teardown;
  }
  assert.deepEqual(snapshots, [{ directPresent: false, readiness: 'at-exit' }]);
});

test('matrix teardown lets the generator reap its shell and waits for generator close', async () => {
  const directAbsent = Promise.withResolvers();
  const generatorClosed = Promise.withResolvers();
  const stopRequested = Promise.withResolvers();
  const events = [];
  let readiness = 'before-close';
  const teardown = matrixTeardown({
    directPID: () => 42,
    alive: () => true,
    stopDirect: (pid) => events.push(['stop shell', pid]),
    gone: (pid) => {
      events.push(['wait for shell', pid]);
      return directAbsent.promise;
    },
    generatorRunning: () => true,
    stopGenerator: () => {
      events.push(['stop generator']);
      stopRequested.resolve();
    },
    closed: generatorClosed.promise,
    capture: () => events.push(['readiness', readiness]),
  });
  const shellEvents = [['stop shell', 42], ['wait for shell', 42]];
  assert.deepEqual(events, shellEvents, 'the generator can still reap its shell');
  directAbsent.resolve(true);
  await stopRequested.promise;
  assert.deepEqual(events, [...shellEvents, ['stop generator']], 'generator close still holds readiness');
  readiness = 'after-close';
  generatorClosed.resolve();
  await teardown;
  assert.deepEqual(events, [...shellEvents, ['stop generator'], ['readiness', 'after-close']]);
});

test('matrix teardown waits for shell absence when the generator closes during cleanup', async () => {
  const directAbsent = Promise.withResolvers();
  const generatorClosed = Promise.withResolvers();
  let running = true;
  let captures = 0;
  const teardown = matrixTeardown({
    directPID: () => 42,
    alive: () => true,
    stopDirect: () => {},
    gone: () => directAbsent.promise,
    generatorRunning: () => running,
    stopGenerator: () => assert.fail('the generator closed during cleanup'),
    closed: generatorClosed.promise,
    capture: () => { captures += 1; },
  });
  running = false;
  generatorClosed.resolve();
  await generatorClosed.promise;
  assert.equal(captures, 0, 'shell absence still holds readiness');
  directAbsent.resolve(true);
  await teardown;
  assert.equal(captures, 1);
});

test('matrix teardown skips signaling an absent shell or a shell with no recorded PID', async () => {
  for (const pid of [42, null]) {
    const events = [];
    const generatorClosed = Promise.withResolvers();
    await matrixTeardown({
      directPID: () => pid,
      alive: (observed) => {
        events.push(['observe shell', observed]);
        return false;
      },
      stopDirect: () => assert.fail('no present shell to signal'),
      gone: () => assert.fail('shell absence is already established'),
      generatorRunning: () => true,
      stopGenerator: () => {
        events.push(['stop generator']);
        generatorClosed.resolve();
      },
      closed: generatorClosed.promise,
      capture: () => events.push(['capture']),
    });
    const shellEvents = pid === null ? [] : [['observe shell', pid]];
    assert.deepEqual(events, [...shellEvents, ['stop generator'], ['capture']]);
  }
});

test('matrix teardown fails without a snapshot when the shell outlasts the absence bound', async () => {
  const generatorClosed = Promise.withResolvers();
  await assert.rejects(matrixTeardown({
    directPID: () => 42,
    alive: () => true,
    stopDirect: () => {},
    gone: async () => false,
    generatorRunning: () => true,
    stopGenerator: () => generatorClosed.resolve(),
    closed: generatorClosed.promise,
    capture: () => assert.fail('shell absence was never observed'),
  }), /did not observe direct shell 42 disappear/);
});

test('matrix teardown propagates observation and termination failures without a snapshot', async () => {
  const denied = Object.assign(new Error('process access denied'), { code: 'EPERM' });
  for (const operation of ['alive', 'stopDirect', 'gone', 'stopGenerator', 'closed']) {
    const generatorClosed = Promise.withResolvers();
    const fail = () => { throw denied; };
    await assert.rejects(matrixTeardown({
      directPID: () => 42,
      alive: operation === 'alive' ? fail : () => true,
      stopDirect: operation === 'stopDirect' ? fail : () => {},
      gone: operation === 'gone' ? fail : async () => true,
      generatorRunning: () => true,
      stopGenerator: operation === 'stopGenerator' ? fail : () => generatorClosed.resolve(),
      closed: operation === 'closed' ? Promise.reject(denied) : generatorClosed.promise,
      capture: () => assert.fail('failed cleanup cannot complete a snapshot'),
    }), (error) => error === denied, operation);
  }
});

test('matrix teardown rechecks absence when a recorded shell vanishes before its signal', async () => {
  const events = [];
  await matrixTeardown({
    directPID: () => 42,
    alive: () => true,
    stopDirect: () => {
      throw Object.assign(new Error('shell disappeared'), { code: 'ESRCH' });
    },
    gone: async (pid) => {
      events.push(['check absence', pid]);
      return true;
    },
    generatorRunning: () => false,
    stopGenerator: () => assert.fail('the generator already closed'),
    closed: Promise.resolve(),
    capture: () => events.push(['capture']),
  });
  assert.deepEqual(events, [['check absence', 42], ['capture']]);
});

test('matrix teardown leaves a reused PID alone after the fixture observed shell absence', async () => {
  const events = [];
  await matrixTeardown({
    directGone: true,
    directPID: () => {
      events.push('read retired PID');
      return 42;
    },
    alive: () => {
      events.push('observe reused PID');
      return true;
    },
    stopDirect: () => events.push('signal reused PID'),
    gone: async () => true,
    generatorRunning: () => false,
    stopGenerator: () => assert.fail('the generator already closed'),
    closed: Promise.resolve(),
    capture: () => events.push('capture'),
  });
  assert.deepEqual(events, ['capture'], 'a proved-absent shell is outside automatic cleanup');
});
