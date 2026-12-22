// ABOUTME: Controls loop time, pauses and scheduled wakes independently in each test.

export const START = Date.parse('2026-10-29T12:00:00.000Z');

export function manualClock(start = START, { onPause } = {}) {
  let now = start;
  let nextId = 0;
  const pending = new Map();
  const schedule = (call, delay) => {
    const id = ++nextId;
    pending.set(id, { at: now + delay, call });
    return { id, unref() {} };
  };
  return {
    now: () => now,
    schedule,
    pause: onPause ?? (delay => delay <= 0 ? Promise.resolve() : new Promise(resolve => schedule(resolve, delay))),
    cancel: ({ id }) => pending.delete(id),
    pending: () => pending.size,
    advance: async (at) => {
      now = at;
      for (let turn = 0; turn < 100; turn += 1) {
        const due = [...pending].filter(([, task]) => task.at <= now).sort((a, b) => a[1].at - b[1].at)[0];
        if (due === undefined) return;
        pending.delete(due[0]);
        await due[1].call();
      }
      throw new Error('clock scheduled more than 100 immediate wakes');
    },
  };
}

// L3 needs only now and pause. Supply L0 handles explicitly so a deliberately
// incomplete clock still exercises the process adapter's refusal.
export function controlledClock(now, pause = async () => {}, timers = {}) {
  return { now, pause, ...timers };
}

export function clockWith(clock, changes) {
  return { ...clock, ...changes };
}

export function immediateClock(clock) {
  return clockWith(clock, { pause: async () => {} });
}
