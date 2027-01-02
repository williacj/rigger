// ABOUTME: A double of the engine's claims dependency for its deterministic tests: it stands at L3's
// claim boundary and answers as the card workflow `card-<n>` would, never as the Temporal Service.

/**
 * The claims dependency `loop()` takes, answering as the card workflow. Its source is the card
 * workflow's own contract: `card` in `src/scheduling/workflows.mjs` returns one result per run, and a
 * run stays open until it returns; `ARCHITECTURE.md`, "The card workflow", has a start refused while
 * a run of `card-<n>` is open, and describe find the latest run open or closed.
 *
 * `answer({ card, target, claim })` is what the run the engine starts for `card` returns, or a
 * promise of it: `target` is the merge target the engine handed, `{}` for a dispatching claim, and
 * `claim` counts this card's runs from 1. A run whose answer rejects closes failed with that failure,
 * which names as `to` the column the run last moved the card to, as `cardClaims` names it.
 *
 * `open(card, target)` opens a run of `card` the engine did not start, as a run open at a start is,
 * a merge claim's where `target` names its pull request, and answers `{ close(result), fail(failure) }`,
 * which close it. `describe(card)` answers an open run as `cardClaims` does, `{ merge }`, and false
 * where none is open. `end(card, open)` terminates the open run `describe` answered, which then
 * closes failed, its failure named `ended` `terminated`, as `cardClaims` names a run the Service
 * terminated. `started` holds each start the double made, `{ card, ...target }`, `refused` each
 * start it refused because a run was open, `awaited` each card whose run's result was asked for, and
 * `ended` each card whose run it terminated.
 */
export function claimsDouble({ answer = () => ({ action: 'ignore', code: null }) } = {}) {
  const runs = new Map();
  const started = [];
  const refused = [];
  const awaited = [];
  const ended = [];
  const counts = new Map();
  const opened = (card, settled, target = {}) => {
    const run = { open: true, merge: target.pull !== undefined };
    run.result = Promise.resolve(settled).finally(() => { run.open = false; });
    run.result.catch(() => {});
    runs.set(card, run);
    return run;
  };
  return {
    started,
    refused,
    awaited,
    ended,
    open: (card, target) => {
      let close;
      let fail;
      const run = opened(card, new Promise((resolve, reject) => { close = resolve; fail = reject; }), target);
      run.fail = fail;
      return { close, fail };
    },
    describe: async (card) => (runs.get(card)?.open === true ? { merge: runs.get(card).merge } : false),
    end: async (card) => {
      ended.push(card);
      runs.get(card)?.fail?.(Object.assign(new Error(`card-${card} was terminated`), { ended: 'terminated' }));
    },
    start: async (card, target) => {
      if (runs.get(card)?.open === true) {
        refused.push(card);
        return;
      }
      const claim = (counts.get(card) ?? 0) + 1;
      counts.set(card, claim);
      started.push({ card, ...target });
      opened(card, (async () => answer({ card, target, claim }))(), target);
    },
    result: (card) => {
      awaited.push(card);
      const run = runs.get(card);
      if (run === undefined) throw new Error(`the double holds no run of card-${card}`);
      return run.result;
    },
  };
}

/**
 * `claimsDouble` over a Service the test takes away and gives back by `service.down`, answering as
 * `serviceEngine`'s claims do (`src/scheduling/workers.mjs`): `address` is the Service's, `reach()`
 * whether a try reaches it, counted in `service.tries`, and a call about a claim made or answered
 * while it is down rejects marked `unreached`, as `cardClaims` documents for a call the Service
 * never answered.
 */
export function outageClaims(options) {
  const double = claimsDouble(options);
  const service = { down: false, tries: 0 };
  const answered = (act) => async (...args) => {
    const lost = () => Object.assign(new Error('14 UNAVAILABLE: No connection established'), { code: 14, unreached: true });
    if (service.down) throw lost();
    const value = await act(...args);
    if (service.down) throw lost();
    return value;
  };
  return {
    ...double,
    service,
    address: '127.0.0.1:7233',
    reach: async () => { service.tries += 1; return !service.down; },
    describe: answered(double.describe),
    start: answered(double.start),
    result: answered(double.result),
  };
}
