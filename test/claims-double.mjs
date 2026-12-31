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
 * `open(card)` opens a run of `card` the engine did not start, as a run open at a start is, and
 * answers `{ close(result), fail(failure) }`, which close it. `started` holds each start the double
 * made, `{ card, ...target }`, `refused` each start it refused because a run was open, and
 * `awaited` each card whose run's result was asked for.
 */
export function claimsDouble({ answer = () => ({ action: 'ignore', code: null }) } = {}) {
  const runs = new Map();
  const started = [];
  const refused = [];
  const awaited = [];
  const counts = new Map();
  const opened = (card, settled) => {
    const run = { open: true };
    run.result = Promise.resolve(settled).finally(() => { run.open = false; });
    run.result.catch(() => {});
    runs.set(card, run);
    return run;
  };
  return {
    started,
    refused,
    awaited,
    open: (card) => {
      let close;
      let fail;
      opened(card, new Promise((resolve, reject) => { close = resolve; fail = reject; }));
      return { close, fail };
    },
    describe: async (card) => runs.get(card)?.open === true,
    start: async (card, target) => {
      if (runs.get(card)?.open === true) {
        refused.push(card);
        return;
      }
      const claim = (counts.get(card) ?? 0) + 1;
      counts.set(card, claim);
      started.push({ card, ...target });
      opened(card, (async () => answer({ card, target, claim }))());
    },
    result: (card) => {
      awaited.push(card);
      const run = runs.get(card);
      if (run === undefined) throw new Error(`the double holds no run of card-${card}`);
      return run.result;
    },
  };
}
