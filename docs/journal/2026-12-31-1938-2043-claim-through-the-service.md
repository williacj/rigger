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
  later moves, judges in L2's order, holds, each dispatch's signs, and the first original failure
  with its log id. `workers.mjs`
  `claimEnded`, which `result` calls, merges them into the claim's result. `loop.mjs`'s `carried` hands them on as v0's path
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
entries and counted the reasons with a scratch script. The entries were regenerated until
`packageReport()` found no unreviewed line.

- **Against `716a1d69`.** `git diff` of the file adds 607 entry lines and removes 48. The removed
  lines are entries changed in place and the six dropped at the rebase. An entry changed in place
  is one of the 9 stale entries the ruling names, or one whose line gained a newly protected name.
- **Their reasons.** Every line N8 counts a start has its own reason, except 74. Those 74 use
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

This leaves 74 lines that N8 counts as starts only by name, such as `admissionRecord.read()`. Each
declares the whole closed set of programs, since the model names no narrower one.

- **Measured alternative.** Three renames of names this card adds, with `live.mjs` using `on` for
  its two terminal events, cut the inventory to about 280 new entries, measured over `2d893297`.
  It was reverted, because it changes lines under `src/` and `live.mjs` is outside "Lands in".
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

`npm run budget:package` on the tree of the attacker's fixes, summed per row by directory. The merge base is `716a1d69`,
the merge of #2236, and the rows there come from `ARCHITECTURE.md`'s "Budgets" table.

| Row | Measured | Base row | Head row |
|---|---|---|---|
| L0 | 4,236 | 4,220 | 4,240 (+20) |
| L1 | 2,121 | 2,125 | 2,125 |
| L2 | 2,422 | 2,425 | 2,425 |
| The gate | 43 | 45 | 45 |
| L3 | 3,510 | 3,310 | 3,510 (+200) |
| L5 | 529 | 530 | 530 |
| CLI and config | 3,247 | 3,190 | 3,250 (+60) |
| Package | 16,108 | 15,845 | 16,125 (+280) |

Each rise is the row's excess rounded up to the next ten, within the caps: L3 +200, CLI and config
+160, L0 +30. The attacker's fixes took L3 from 3,498 to its cap, 3,510; no fact was dropped to fit.

## The pre-round-1 attacker's six defects

The coordinator relayed six defects the attacker found at `ce2391f8`. Each fix started from the
attacker's probe as a failing case. Each case went into the test file of the invariant it breaks.
The reporter had no test of its own, so its cases are new tests in `test/activities.test.mjs`, beside
the wrapper's.

1. **A trial's first pull left the open claims open.** The loop over open claims in `claiming`'s
   `take` read `trying ? [] : openOrder(...)`. It now ends every open claim at a trial's pull, and
   takes none up, since the trial admits its one card alone (`R-SCHED-179`). The attacker's probe is
   the case "a first pull that admits a usage limit's trial card ends each open card-<n> run" in
   `test/claims.test.mjs`. It observed `ended: []` before the fix.
2. **A second throw replaced the first.** `take` now keeps the first original and answers false for
   each later one, so the wrapper logs it. `claimEnded` in `workers.mjs`, which `result` now calls,
   gives the verb the original only where the run's failure names its log id. Otherwise the verb gets
   the run's failure in Rigger's words, and the first original goes to the workers' log.
3. **A terminated run's late activity replaced the next run's report.** `told` now refuses to add to
   another run's report. `start` seeds the report with the id of the run it started, so a late
   activity finds the card's entry taken before the new run's first activity writes.
   `runStarted` (L0) answers that id in place of `true`.
4. **A judge's hold lost its notice's failure.** `holdNotice`'s catch now carries the failure on
   the closer of each hold the notice was owed for, the card's and each judge's, as v0's `closing`
   does. The notice's original, which the judges' failure replaces, goes to the workers' log.
5. **The engine missed signs.** Every dispatch passes `beating`, which now adds the signs of L1's
   outcome, settled or stopped, to the claim's report. `claimEnded` puts them on the result or the
   failure, and `carried` observes them as v0 observes each `dispatchRole` and `dispatchStep`.
6. **A failure the workflow made reached the verb as the SDK's words.** Where no original is named,
   `claimEnded` gives the verb the innermost `ApplicationFailure`'s message, with the run's failure
   as its cause. A refused record keeps `EVENT_REFUSED` as its code, so `R-RECORD-9`'s halt reads it.
   A cancellation or a termination passes through unchanged, as `carried` reads its `ended`.

Writing the fixes showed that `logged`, called from `result`, wrote nothing: the SDK's activity
`log` throws outside an activity, and `reading` swallowed the throw. So the "went on" original the
earlier head logged never reached a log. `logged` now takes its log. `claimEnded` hands it the
workers' logger, `QUIET` in `temporal.mjs`, which the runtime writes the workers' entries to.

### Searches for other instances

Each search ran on the working tree at these fixes.

- **Class 1: a pull that starts a claim before it settles the open claims.** The search was
  `grep -n "openOrder(\|return { claims: \[\]" src/scheduling/loop.mjs`. It returned 9 lines.
  - The early returns at 320, 346 and 350 start nothing.
  - The early returns at 450, 451 and 463 are the pull trigger's guards, before `take`.
  - The return at 393 follows the open-claims loop.
  - Workers poll only from the first start or result. So none of these lets a worker carry an open
    claim beside a started one. No other instance.
- **Class 2: a report field a later write replaces where the first must stand.** The search was
  `grep -n "report?\.\(told\|reached\|judged\|take\|signed\)(\|report\.\(told\|of\)(" src/scheduling/activities.mjs`.
  It returned 15 lines.
  - `reached` at 983 keeps the first (`=== undefined`).
  - `held` at 986 is written once, since a run ends at its hold.
  - `judged` replaces a judge's earlier try, as v0's `judges` does.
  - No other instance.
- **Class 3: a per-card map an activity of another run can write.** The search was
  `grep -n "= new Map()" src/scheduling/activities.mjs src/scheduling/workers.mjs`, and each hit's
  writes were read.
  - `holds` and `causes` are keyed by each hold's `run`, and `keptIn` checks the run.
  - `running` holds fences, and any run's group ending is meant to stop them.
  - **Two instances lie outside this card.** `answers`, written by `keep` (`activities.mjs` 514),
    and `left`, written by `workerActivities` (`workers.mjs` 37), both predate #2043. A terminated
    run's late activity can replace the entry its card's next run reads.
    - A late `decide` makes the next run's activity fail with "has no answer of L2's from this run".
    - A late maker dispatch hands the next run's maker settle the earlier dispatch's work.
    - These are named here for a card of their own, not fixed: they are outside this card's work,
      and L3 stands at its cap.
- **Class 4: a hold whose notice's failure is not carried on its closer.** The search was
  `grep -n "notice: notice.failed\|notice: failure.answer.failed\|closer.notice\|\.notice = " src/scheduling/*.mjs`.
  - It returned v0's `closing` (`loop.mjs` 1047) and its reader (1074), and `holdNotice`.
  - No other notice runs on the Service path.
- **Class 5: an outcome whose signs the engine does not observe.** The searches were
  `grep -n "observeSigns(\|\.signs\b"` over `loop.mjs`, `activities.mjs` and `workers.mjs`, and
  `grep -n "beating(\|dispatch({" src/scheduling/activities.mjs`.
  - Every L1 dispatch, of maker, judge, routed role and step, runs inside `beating`.
  - No other instance.
- **Class 6: a run's failure reaching the verb in the SDK's words.** The search was
  `grep -n "runResult\|\.result(card\|ended.failure\|runs.result" src/scheduling/*.mjs src/cli/*.mjs`.
  - Only `carried` awaits a run's result, through `result`.
  - The `ended.failure` hits at `loop.mjs` 1848 and 1855 are a claim's own outcome.
  - No other instance.

## The rebase

The branch was rebased from `2d893297`, #2213's head, onto `716a1d69`.

- **`src/scheduling/loop.mjs`.** Its conflicts were resolved by taking #2213's merged `noticed`,
  with this card's `notice` parameter. `carried` keeps main's `takenAgain` beside this card's
  `!merge`.
- **`test/network-boundary.test.mjs`.** Its conflicts were resolved by taking main's entries, and
  the inventory was regenerated to a fixpoint. Six entries for lines main no longer holds were
  dropped.
- **`test/inline-rigger.mjs`.** Main now fails a test file whose process exits non-zero with no test
  trace. This card's command helper ran `rigger` with no words under the runner, so it now does
  nothing when run that way (`6a2f9a12`).

## Evidence

The code before the attacker's fixes is at `6a2f9a12`; `43be5f01` adds the budget rows. The
subsection "At the attacker's fixes" holds the evidence at `f9692252`. The rest of this section is of
the earlier heads.

### Suites

- **`npm test`**, in the suite slot, on the tree of `6a2f9a12` before that commit: 12,258 tests, 1
  failure. The failure was `test/inline-rigger.mjs`, fixed by that commit.
- **Pre-commit hook.** It ran the deterministic suite at `71264969`: 10,031 tests, 0 failures.
- **Affected host files**, one at a time under the host tier's dev server, on the same tree: 668
  tests, 650 pass, 0 fail, the rest skipped. There are 25 files:
  - `activities-host`, `card-workflow-host`, `demo`
  - `dispatch-activities-host`, `doctor-temporal-host`, `escalation-once-host`
  - `guard-probe-kill`, `hold-close-verbs`, `init`
  - `judge-leftovers`, `loop-host`, `maker-dispatch`
  - `merge-activity-host`, `once-host`, `package`
  - `printable-closer-verbs`, `provider-claude-live`, `restart-concurrency`
  - `restart-kill`, `run`, `step-restart-kill`
  - `temporal-connection-host`, `temporal-dev-server-host`, `verb-forge-kill`, `worktrees`
- **`npm run preflight -- 2043`** at `43be5f01`: every check passed (clean, lands-in, matrix,
  spec-style, paths, added-timer).
- **Host files not run.** The host tier's other files were not run here and stay unproved until CI
  runs them.

### At the attacker's fixes

The fixes are at `f9692252`. The last commit adds this subsection and the receipts' lines alone.

- **`npm test`**, in the suite slot, on the tree of `f9692252` before it was committed: 12,264
  tests, 4 failures.
  - One was the test matrix, which a `// proves` line split across two lines made stale. The line
    was joined and the matrix regenerated before the commit.
  - Three were in `test/fake-gh.test.mjs`: "E-C P2-A4r", "E-C P1/P2/P3-A1" and "the fake gh and
    adapter command inventories agree". Each probes the real `gh`, which this session's shell
    replaces with a function. The same three fail at the merge base `716a1d69` under
    `sh test/suite.sh test/fake-gh.test.mjs` in a scratch worktree, 51 of 54 passing. They are this
    host's, not the change's, and stay unproved here until CI runs them.
- **Pre-commit hook** at `f9692252`: 7,326 tests, 0 failures, 2 todo.
- **Affected host files**: the same 25 files under the host tier's dev server, at `f9692252`, in three runs.
  - **The first run** reached the first 17 files before the suite slot's 1,750-second bound ended
    it, during `restart-concurrency`: 487 pass and 1 fail.
  - **The second run** covered the last 8 files and `provider-claude-live` again: 180 pass and 1 fail.
  - **The one failure** both times was `provider-claude-live`'s "the live Claude fixture answers the
    pull request lookup". `test/maker-git-live.mjs` clones to `$TMPDIR/origin.git` and leaves it
    there, and this session's runs reuse one `TMPDIR`, so the clone found the earlier one.
    - Once that leftover was removed, the file ran alone: 3 pass, 0 fail, 18 skipped.
    - The suite gives each run a fresh `TMPDIR`, so the suite never meets this. The file's line
      predates #2043.
  - **Across the 25 files** no test of the change failed.
- **Mutation receipts** (`npm run mutation:receipt`, `--count 1`) at `f9692252`. Each mutant was
  killed, and each test passed unmutated.
  8. **Defect 1.** In `loop.mjs`, `if (trying || (limit` became `if ((limit`. Against "trial card
     ends each open" in `test/claims.test.mjs`: killed.
  9. **Defect 2, the first original kept.** In `claimReporter`, `const first = card !== undefined
     && of(card)?.failure === undefined;` became `const first = card !== undefined;`. Against
     "claim's report keeps the first": killed.
  10. **Defect 3, the run guard.** `if (!reports.has(card) || of(card)) reports.set` became
      `reports.set`. Against the same test: killed.
  11. **Defect 4.** `holding` lost the judges' failures. Against "notice the forge refuses is
      given": killed.
  12. **Defect 5, the activity side.** `report?.signed(card, outcome);` was deleted. Against "signs
      L1 settles a dispatch": killed.
  13. **Defect 5, the engine side.** `observeSigns(signs);` in `carried` was deleted. Against "hands
      the engine a dispatch" in `test/claims.test.mjs`: killed.
  14. **Defect 6.** `inner?.name === 'ApplicationFailure' ?` became `false ?` in `claimEnded`.
      Against "card workflow made is given": killed.
  15. **Defect 2, the original only where named.** The log-id term was dropped from `claimEnded`'s
      original branch. Against "claim's report keeps the first": killed.
- **The start's seed has no receipt.** The line `if (run) reports.set(card, ...)` in `serviceEngine`'s
  `start` runs only over a real Service. The deterministic test seeds the map as that line does.
  Nothing kills a mutant of the line itself outside the host tier.
- **Proof reports** (`npm run proof:diff`) at `f9692252` against `716a1d69`:
  - `test/activities.test.mjs`: 62 tests pass at the head, with no verdict at the base. The file
    does not load there, since it imports `claimEnded` and `claimReporter`.
  - `test/claims.test.mjs`: 50 tests pass at the head, with no verdict at the base, as before.
  - The receipts above stand for the new tests' discrimination.

### Mutation receipts

`npm run mutation:receipt` at `43be5f01`. Each mutant was killed, and each test passed unmutated.

1. **The first item** (`test/temporal-start.test.mjs`, no `// proves`, since `R-WORK-69` lands with
   #1603). In `src/cli/once.mjs`, `if (config.temporal === undefined) return` became
   `if (false) return`: killed.
2. **`settleJudge` leaves a dispatch this process never held.** `const ran = ours(card)?.panel?.[role];`
   became `const ran = kept(card).panel?.[role];`. Against `test/activities.test.mjs`,
   "never held the claim": killed.
3. **The panel runs again where `decide` answers `judge`.** In `dispatchingFrom`,
   `return last.value?.action === 'judge' ? ...` became `return false`. Against
   `test/card-steps.test.mjs`, "runs the panel again": killed.
4. **N1 admits `node:worker_threads` only under `rereadImport`.** The refusal's term became
   `false`. Against "worker_threads in src/config/live": killed.
5. **N1 refuses a built-in anywhere in the workflow closure.** `if (workflow.has(file))` became
   `if (false)`. Against "workflow code is walked": killed.
6. **A module loaded by path must be one the closure reaches.** `if (!modules.has(loaded))` became
   `if (false)`. Against "by path, new URL": killed.
7. **The exemption covers only modules no other root reaches.** The filter lost
   `|| elsewhere.has(file)`. Against "workflow code is walked": killed.

### Proof reports

`npm run proof:diff` at `43be5f01` against `716a1d69`:

| File | Pass at both | Fail at base, pass at head | Other |
|---|---|---|---|
| `test/card-steps.test.mjs` | 36 | 1 | — |
| `test/activities.test.mjs` | 57 | 1 | — |
| `test/network-boundary.test.mjs` | 13 | 5 | — |
| `test/claims.test.mjs` | — | — | 48 pass at the head and have no verdict at the base, where the file does not load |

- **Host tests.** The new host tests' proof reports were not run, because they need the host tier's
  dev server. The suite runs above stand for them.
