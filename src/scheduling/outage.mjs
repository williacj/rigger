// ABOUTME: The engine's one outage boundary, `R-SCHED-132`'s outage: opened by a try that fails to
// reach the Temporal Service, closed by the next that reaches it, with the waits between tries.

import { whenElapsed } from '../substrate/process.mjs';

/**
 * The boundary over `reach()`, which answers whether a try reached the Service. `lost()` and
 * `found()` are called once as each outage begins and ends. `interval` is the run's interval in
 * milliseconds, timed on `clock`.
 *
 * - `probe()` tries once, moves the boundary by what it finds and answers it; tries that overlap
 *   share one.
 * - `failed()` opens the boundary where it is closed, for a call of the engine's that never reached
 *   the Service, which the next try that reaches it closes.
 * - `rest()` settles one interval from now, or at `rouse()`, which settles every rest.
 * - `back(given)` tries at each interval until one reaches the Service, answering true, or until
 *   `given()` says to give up, answering false.
 */
export function serviceOutage({ reach, interval, clock = {}, lost, found }) {
  let open = false;
  let trying;
  const resting = new Set();
  // A try or a call that reaches closes an open boundary, and one that fails opens a closed one.
  const move = (reached) => {
    if (reached === open) {
      open = !reached;
      (reached ? found : lost)();
    }
    return reached;
  };
  const probe = () => {
    trying ??= reach().then(move).finally(() => { trying = undefined; });
    return trying;
  };
  const rest = () => new Promise((resolve) => {
    let cancel;
    const rise = () => {
      resting.delete(rise);
      cancel();
      resolve();
    };
    cancel = whenElapsed(interval, rise, { schedule: clock.schedule, cancel: clock.cancel, hold: true });
    resting.add(rise);
  });
  return {
    probe,
    failed: () => move(false),
    rest,
    rouse: () => { for (const rise of [...resting]) rise(); },
    back: async (given) => {
      while (!given()) {
        await rest();
        if (!given() && await probe()) return true;
      }
      return false;
    },
  };
}
