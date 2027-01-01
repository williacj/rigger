<!-- ABOUTME: Card 2043's journal: rigger run and rigger once claim through the Temporal Service, the claim's report to its verb, the restart path, the network boundary check and the budget rows. -->

# #2043 — `rigger run` and `rigger once` claim through the Temporal Service

Route: branch `rigger-2043`, by the topic rule `rigger-{number}` in `rigger.config.mjs`. The kind is
`change` (label `type:change`). The maker is `engineer` (claude), working by hand in the
coordinator's session. The judges are `reviewer` and `architect` (codex), as the `change` kind
routes a claude maker. The changes to `ARCHITECTURE.md`, `README.md`, `docs/spec/` and
`.github/workflows/ci.yml` need the owner's marker at merge.

## What changed

- **Claims.** `once.mjs` builds the engine over the Service (`serviceEngine`, `workers.mjs`), so
  each claim starts `card-<n>` and the process hosts the `rigger` and `rigger-merge` workers.
  `loop.mjs` takes up the open claims at a start, up to what the start may run, and ends those
  beyond it with `release <version>: beyond-concurrency` ("Open claims beyond what a start may
  run"). Without the `temporal` key both verbs refuse to start, naming `temporal.namespace`. v0's
  inline path stays reachable only from tests (`inline: true`).
- **What a claim reports to its verb.** `claimReporter` in `activities.mjs` keeps each claim's
  facts in the engine's memory, keyed by card and run id. Those facts are: what the claim reached,
  later moves, judges in L2's order, holds, and the original failure with its log id. `workers.mjs`
  `result` merges them into the claim's result. `loop.mjs`'s `carried` hands them on as v0's path
  does. None of it enters what the Service stores.
- **A claim a start takes up** (the PM's ruling at 2043#8269909426). `settleJudge` answers `left`
  where this process never held the claim's panel. `card-steps.mjs`'s `dispatchingFrom` runs the
  panel again where `decide` answers `judge`. Each change has a deterministic test that failed
  first. The four kill tests in `test/judge-leftovers.test.mjs` pass on the host.
- **The demo** runs on a dev server. `test/demo-world.sh` starts one or uses the one given, makes
  its own Namespace and search attribute, and records the server's pid. The CI demo job installs
  the temporal CLI.
- **Docs.** `ARCHITECTURE.md` carries the pinned deltas word for word, and each #1602 mention
  names its card. `README.md` carries the three pinned passages and "Watching and steering". The
  requirements are `R-WORK-68` and `R-STATE-60`, and `D40` and `D41` are changed. The starter
  configs gain the `temporal` key, and the validator refuses the Namespace placeholder.

## The network boundary check

This follows the architect's ruling at 2043#8269974483. I wrote three fixture tests first, each
`// proves R-SAFE-11`, and watched all three fail:

- `node:worker_threads` is admitted only in `src/config/live.mjs`, under `rereadImport`.
- A workflow-only module is exempt from Table P, but not from N1, N4 or P8.
- A module loaded by `new URL` that the closure does not reach is refused.

Then:

- `src/scheduling/workflows.mjs` joins `ENTRY_POINTS`.
- `pathLoads` asserts that every relative JavaScript module loaded by `new URL` over
  `import.meta.url` is one the closure reaches. It skips a file of another kind, such as
  `process-table.sh`, which `host.mjs` locates that way. The third fixture tests that case too.
- The workflow closure is exempt from `mentionReport`. N1 refuses any import of a Node built-in
  anywhere in it.
- `node:worker_threads` joins `BUILTINS` and is admitted only where `rereadImport` holds.
- `AbortController` joins `GLOBALS`.
- The adapter's worker import text names `DefaultLogger`.

**The inventory.** No line under `src/` changes for the check, as the card says. I generated the
entries and counted the reasons with a scratch script; the result is a measurement at this commit.
The entries were regenerated until `packageReport()` found no unreviewed line, which took seven
passes.

- **Mention counts.** 33 existing entries changed in place: the 9 stale entries the ruling names,
  plus the count or line of entries whose lines gained a newly protected name.
- **New entries.** There are 556.
- **Their reasons.** Every line N8 counts a start has its own reason, except 70. Those 70 use
  `countedStart`, which composes a reason from the callee's name, as the ruling allows. Lines with
  no start use `mentionsOnly`.

The ruling estimated about 198 new entries. The real count is larger because the wrapper model
(P7) cascades:

- A reviewed line's call to a wrapper name makes every function enclosing it a wrapper, and that
  function's name becomes protected too.
- `thread.once` in `live.mjs` collides with the CLI's `once`. That makes `readInThread` a wrapper,
  then the heartbeat's `read`, and so every `read` in the package.
- The reporter's `judged` collides with L3's `judged`. That makes `paneled` and the `activities`
  factory wrappers.

This leaves 70 lines that N8 counts as starts only by name, such as `admissionRecord.read()`. Each
declares the whole closed set of programs, since the model names no narrower one.

- **Measured alternative.** Three renames of names this card adds, with `live.mjs` using `on` for
  its two terminal events, cut the inventory to about 280 entries. That alternative was measured
  and then reverted, because it changes lines under `src/` and `live.mjs` is outside "Lands in".
- **Other changes to the file.** Eight Table S anchors quote `once.mjs`'s import line, which now
  also imports `EVENT_REFUSED`, and are updated in place (`D33` rule 3.3).

## Tests rewritten under `D33` rule 3.3

- **`hold-close-verbs`**, "where a hold's close rejects and its closer is not saved": the `EACCES`
  line now ends with the log id the Service's failure names.
- **`test/restart-kill.test.mjs`**: the refused escalation comment line ends in that log id. The
  test strips one trailing ` (log-<uuid>)`, asserts it was there, and compares the rest exactly.
- **`test/once-event-world.mjs` `makerSpan`**: on the Service path the claim goes on past the
  maker's settle. The settle's span now ends at the last event carrying the maker's dispatch id,
  or at the next L3 dispatch. Each read is still asserted under the maker's dispatch.
- **`test/restart-concurrency.test.mjs`**, "given four pullable cards and N 2 …": its world is
  brisk, with a heartbeat of 10 s. Item 12 now asserts no pull in the restart's record and exactly
  one card whose maker the restart dispatched, since the restart takes up one open claim rather
  than pulling. The title's "pulls one card" becomes "works one card".

No fact is dropped. The wording changes are the log id on a failure line and the later move
printed as its own line.

## Readings

- **#1602 mentions.** The mentions at workers and at the judge timeout stay #1602's, since card 5a
  landed them.
- **A failure line.** It carries the log id the Service's failure names, and a settle failure the
  run also reports is printed once.
- **Order and logging.** Judges print in L2's named order, not in completion order. The SDK's
  logger is kept to errors.

## Budgets

`npm run budget:package` at this commit, summed per row by directory, against the merge base's
rows:

| Row | Measured | Base row | Excess |
|---|---|---|---|
| L0 | 4,237 | 4,220 | +17 |
| L1 | 2,121 | 2,125 | — |
| L2 | 2,395 | 2,395 | — |
| L3 | 3,473 | 3,285 | +188 |
| L5 | 529 | 530 | — |
| CLI and config | 3,247 | 3,190 | +57 |

The rows rise at the rebase onto the merge base, as the budget item gives them.
