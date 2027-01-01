// ABOUTME: Wakes L3 through one timer on an injectable clock: at each clock occurrence, and, while
// L3 polls, at each poll of the board.

import { schedule } from '../config/validate.mjs';
import { whenElapsed } from '../substrate/process.mjs';

/**
 * Arms the occurrences of each of `triggers` that `armings` names, each `{ armed, fired }`:
 * the instant of its newest arming and the occurrence of its last firing. An occurrence is due
 * after both, and, under `catchUp: 'skip'`, after `started`, the instant the run's start read the
 * record, too, so a missed one fires once
 * at the start's wake under `fire` and never under `skip`. A wake keeps only the newest due
 * occurrence per trigger, and, from each `poll()` on, a poll `interval` milliseconds later. One timer
 * serves both, and it holds the process open. Firings run one at a time, earlier first and then
 * by name, each through `fire`, which answers whether it settled the occurrence. Polls run one
 * at a time independently of firings, so an opening cannot hold back the board. A due poll
 * calls `polled`, which answers whether to poll again, `interval` milliseconds after it settled.
 * `readPoll`, where given, is asked for that interval each time a poll is set, and `interval` is
 * what it last answered; a poll already set keeps its time, and an answer of none sets no poll.
 * Answers `{ poll, stop, started }`: `poll` starts polling, `stop` cancels the timer for good, and
 * `started` settles once the start's wake has fired what was missed. `stop` also answers the
 * settling of callbacks already in flight.
 */
export function clockWakes({ triggers, poll } = {}, clock = {}, { fire, polled, readPoll }, { armings = new Map(), started } = {}) {
  let interval = poll;
  const entries = Object.entries(triggers ?? {}).filter(([name]) => armings.has(name));
  const now = clock.now ?? Date.now;
  const last = new Map(entries.map(([name, trigger]) => {
    const { armed, fired } = armings.get(name);
    return [name, Math.max(armed, fired, trigger.catchUp === 'skip' ? started : -Infinity)];
  }));
  let cancel = () => {};
  let active = true;
  const callbacks = new Set();
  let waking = false;
  let polling = false;
  let pollAt;
  let retryAt;
  const arm = () => {
    cancel();
    cancel = () => {};
    if (!active) return;
    const occurrence = waking ? Infinity : Math.min(...entries.map(([, trigger]) => schedule(trigger, now()).next ?? Infinity));
    const next = Math.min(occurrence, polling ? Infinity : pollAt ?? Infinity, waking ? Infinity : retryAt ?? Infinity);
    if (next !== Infinity) cancel = whenElapsed(Math.max(0, next - now()), wake, { schedule: clock.schedule, cancel: clock.cancel, hold: true });
  };
  /** Sets the next poll an interval from now, the interval read as it is set. */
  const setPoll = () => {
    const from = now();
    const set = (read) => {
      interval = read;
      pollAt = read === undefined ? undefined : from + read;
      arm();
    };
    if (readPoll === undefined) return set(interval);
    const setting = readPoll().then(set);
    callbacks.add(setting);
    setting.then(() => callbacks.delete(setting), () => callbacks.delete(setting));
    return setting;
  };
  const tick = async () => {
    if (!active) return;
    const firing = !waking;
    if (firing) waking = true;
    try {
      if (firing) {
        try {
          const current = now();
          retryAt = undefined;
          const due = entries.flatMap(([name, trigger]) => {
            const occurrence = schedule(trigger, current).newest;
            return occurrence !== null && occurrence > last.get(name) ? [{ name, occurrence }] : [];
          }).sort((a, b) => a.occurrence - b.occurrence || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
          arm();
          for (const entry of due) if (active) {
            if (await fire(entry)) last.set(entry.name, entry.occurrence);
            else retryAt = now() + interval;
          }
        } finally {
          waking = false;
        }
      }
      if (active && !polling && pollAt !== undefined && pollAt <= now()) {
        polling = true;
        pollAt = undefined;
        arm();
        try {
          if (await polled()) await setPoll();
        } finally {
          polling = false;
        }
      }
    } finally {
      arm();
    }
  };
  const wake = () => {
    const pending = tick();
    callbacks.add(pending);
    pending.then(() => callbacks.delete(pending), () => callbacks.delete(pending));
    return pending;
  };
  return {
    started: wake(),
    poll: () => { setPoll(); },
    stop: () => {
      active = false;
      cancel();
      return Promise.allSettled([...callbacks]);
    },
  };
}
