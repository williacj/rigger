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
At round 1's fixes (`e5d54027`) every row measures the same, L3 at 3,510 again; no fact was
dropped to fit.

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

## Round 1's findings

Both judges ruled "needs revision" at `e2a6ca8f`. Their verdicts were the architect's and the
reviewer's round-1 files. Each fix below started from the judge's probe, added as a failing case to
the existing test of the invariant it breaks. The searches ran on the tree of `0084891b`.

1. **Live tests ran identical executions** (architect A, reviewer B1). The invariant is `D45`:
   a host test is added only where a layer's wiring or the host requires it, and tests that reach
   the same end share one execution.
   - `test/hold-close-verbs.test.mjs`: the two `once` tests that reached the same hold are now one
     test, asserting the printed closer line and the closer's run together.
   - `test/once-host.test.mjs`: the Namespace test and the merge-claim test are now one test. Its
     first `once` is the Namespace test's, and its second takes the merge.
   - `test/run.test.mjs`: the same pair for `run` is now one test, the same way.
   - The table under "Live tests" below gives each remaining live addition.
2. **A merge the owner ended was set aside** (architect B, reviewer B2). The invariant is
   `R-STATE-60`: a run the owner cancelled or terminated leaves its card to the board's next
   decision. `carried`'s merge branch set aside a merge whose failure carried `ended`. It now sets
   aside none with `ended`, as the branch for other claims already did. The clock-held recovery
   case in `test/claims.test.mjs` now runs for cancel and for terminate, with a mergeable pull
   request. It failed before the fix, and passes after it, the card claimed again.
3. **A merge lane's `continue` lost its maker** (architect C). The invariant is `R-CONFLICT-1`: a
   merge whose lane answered `continue` at its re-read leaves its maker to the next pull. The
   claim's result carries the lane's answer as `reached.merge.action`, not as `result.action`.
   `carried` now reads either. The R-CONFLICT-1 case in `test/claims.test.mjs` now runs for
   `refused` and for this result shape. The `continue` case hung at its wait before the fix. Its
   wait is now bounded at twenty polls of the run's clock, so the mutant fails in under a second.
4. **An unsaved hold let the next card start** (architect D, reviewer B3). The invariant is
   `R-FAIL-8` and "Failure model": a hold whose closer was not saved, or not known to be, stops the
   invocation. On the Service path the hold's activity closed admission through the engine's
   handle, which did not set `unsaved`. The engine now hands out a handle whose `close` sets it,
   the same function `closing` uses. The not-saved case in `test/hold-close-verbs.test.mjs` now has
   card 20 waiting behind card 10 at N 1, saved and not saved. Before the fix the not-saved case
   claimed card 20. After it, neither case claims card 20.
5. **A late run's original went unlogged** (architect E, reviewer B4). My fix for the attacker's
   defect 3 introduced this. The invariant is `R-RECORD-9`'s rule that each original is logged
   exactly once. `take` answered true where `told` refused another run's write, so the wrapper
   never logged it. `take` now answers true only where the report holds that log id. The two-run
   case in `test/activities.test.mjs` now runs the late activity through the wrapper. It asserts
   one log entry with the original, and the new run's report unchanged.
6. **A refused tip event bypassed the wrapper** (architect G, reviewer B5). The invariant is
   `R-RECORD-9`: a refused record leaves as `EVENT_REFUSED`, keeping its original and log id.
   `workerActivities` awaited the maker callback before the wrapped settle. `settleMaker` now
   awaits it inside the wrapper, and `workerActivities` passes the callback through. A row in the
   "leaves under the type" table of `test/activities.test.mjs` now has the maker throw
   `EVENT_REFUSED`. Before the fix it failed, its throw escaping as an unhandled rejection. After
   it, it leaves under `FAILURE_TYPES.unrecorded`.
7. **A status close during a trial left old limits standing** (architect F). The invariant is
   `R-SCHED-175`: a close of the owner's lifts every hold naming that status issue. The engine's
   `notices.follow` always rejected. It now follows the issue as the trigger's `follow` does: it
   reads the state, then notifies each hold naming the issue, those with a reset time last, until a
   notice fails. Row 6g in `test/activities.test.mjs` now also runs on the engine's queue and
   admission handle. Before the fix three closers stood; after it, only the current closer.
8. **Ending open claims could skip the due trial** (reviewer B6). My fix for the attacker's defect
   1 introduced this. The invariant is `R-SCHED-176`, "Admission after a usage limit" step 2: the
   trial's card is the first eligible card in pull order. The trial's pull ranked only the unclaimed
   cards, so a card whose open run it had just ended could not be the trial. After ending open runs,
   the pull now ranks every offered card again. The trial case in `test/claims.test.mjs` now runs
   with card 1 alone and with [1, 2]. It failed before the fix. After it, both start card 1.

### Searches for other instances

- **Class 1: two live tests whose executions reach the same end.** I read the live additions of
  the four files in the diff against `716a1d69`, listed in the table below. The three pairs above
  were the only ones whose fixture and verb matched, apart from the assertion.
- **Class 2: a claim the owner ended that L3 sets aside.** The search was
  `grep -n "setAsides?\.add(" src/scheduling/loop.mjs`. It returned 5 lines.
  - 1821 and 1908 act on a run's result, which no ended run has.
  - 1923 already excludes `ended`.
  - 1931 is this fix.
  - 1858 is v0's merge lane, which no owner ends.
  - No other instance.
- **Class 3: a result field read where the claim's report carries it elsewhere.** The search was
  `grep -n "result\.action\|result?\.action\|reached?\." src/scheduling/loop.mjs`.
  - 550 and 551 read an L2 answer, not a claim's result.
  - 1818 and 1890 read `reached` directly.
  - 1853 is v0's merge lane, which reads `reached.merge`.
  - 1930 is this fix.
  - No other instance.
- **Class 4: a hold's close that does not set `unsaved`.** The search was
  `grep -n "admissionRecord\.close(\|admission\.close(\|heldClose(" src/scheduling/*.mjs`.
  - `activities.mjs` 579 is the hold's activity, which now gets `heldClose` as `admission.close`.
  - `loop.mjs` 984 and 1040 are `heldClose` and v0's `closing`.
  - `src/cli/once.mjs` 652 is the only place that hands out the handle, `engine.admission`.
  - No other instance.
- **Class 5: a wrapper's report that answers "taken" without holding the original.** The search
  was `grep -n "take:\|report?\.take\|\.take(" src/scheduling/activities.mjs`. It returned the
  wrapper's one call (272) and `take` itself (302). No other instance.
- **Class 6: an activity that awaits a callback outside the wrapper.** The search was
  `grep -n "^    [a-zA-Z]*: async\|bounded(" src/scheduling/workers.mjs src/scheduling/activities.mjs`.
  - Every activity of `activities` and `dispatchActivities` is wrapped at 1307 and 1698.
  - `workers.mjs` no longer defines one of its own.
  - No other instance.
- **Class 7: a handle the card workflow takes that always refuses.** The search was
  `grep -n "async () => { throw new Error" src/scheduling/*.mjs src/cli/*.mjs`. It returned no
  line. `test/workers-world.mjs` holds a refusing `follow` of its own, a test double whose tests
  call no status notice.
- **Class 8: a pull that chooses from a list made before it ended runs.** The search was
  `grep -n "unclaimed\|offered" src/scheduling/loop.mjs`.
  - Only the ranking at 319 and its re-rank at 380 choose a card.
  - 335 and 339 weigh cards set aside, before any run ends.
  - No other instance.

### Live tests

Elapsed times are measurements by `$S/timing.sh`, which is not committed. It used `date +%s` around
`node --test` over one file at a time, under the host tier's dev server. It ran on this maker's host
on 2027-01-01, at `716a1d69` and then at `e5d54027`. Every file passed at both.

| File | Base: tests, seconds | Head: tests, seconds |
|---|---|---|
| `test/run.test.mjs` | 27, 180 | 33, 292 |
| `test/once-host.test.mjs` | 9, 28 | 11, 123 |
| `test/hold-close-verbs.test.mjs` | 44, 108 | 46, 151 |
| `test/restart-concurrency.test.mjs` | 7, 29 | 17, 171 |

`test/once-host.test.mjs` gained round 2's settle-failure case at `e3f581ff`, after these timings.
`$S/timing-d.sh` timed it alone, as above, on this maker's host on 2027-01-01, at `d3516501` on a
clean tree: 14 tests, 14 pass, 0 fail, in 135 seconds. The commit after `d3516501` adds this journal
alone.

The live additions at the head, with their layer, what requires a live run, and whether they share
an execution. "Alone" means no other test reaches the same end, so none can share.

| File: test | Layer | Requires a live run | Execution |
|---|---|---|---|
| `run`: no scratch directory left after the dispatch (`R-WORK-78`) | L1 under the verb | The file system the real dispatch leaves | Alone: it observes mid-dispatch |
| `run`: SIGTERM exits within `EXIT_BOUND` | CLI, L1 | A real signal and a real deadline | Alone: the signal ends the run |
| `run`: claims in its Namespace, then takes a merge claim (`R-WORK-68`) | CLI, L3 | The Service's record of the runs and queues | Shared, by this round |
| `run`: an owner's cancel is claimed again (`R-STATE-60`) | L3 | The `temporal` CLI as a client of its own | Alone: the board then owes work |
| `run`: an owner's cancel with `hand-work` is not (`R-STATE-60`) | L3 | As above | Alone: the board's label differs before the cancel |
| `run`: the owner's answer reaches the maker (`R-ESCALATE-31`) | CLI, L3 | The wiring from the verb to the maker | Alone |
| `once-host`: claims in its Namespace, then takes a merge claim (`R-WORK-68`) | CLI, L3 | As `run`'s | Shared, by this round |
| `once-host`: the owner's answer reaches the maker (`R-ESCALATE-31`) | CLI, L3 | As `run`'s | Alone |
| `hold-close-verbs`: `once` prints the closer and its run (`R-FAIL-8`) | CLI, L3 | The verb's events and output | Shared, by this round |
| `hold-close-verbs`: an unsaved closer stops `run`, saved and not (`R-FAIL-8`) | CLI, L3 | The verb's exit and pulls | Two executions: the saving differs |
| `restart-concurrency`: four cards, N 2, killed, restart at N 1 (`R-SCHED-2`, `R-STATE-10`, `R-STATE-12`) | L3, L1 | A real kill and its orphaned processes | Alone; rewritten for the Service |
| `restart-concurrency`: two open claims, a restart at N 1 (`R-SCHED-2`) | L3 | The Service's record of each run | Alone |
| `restart-concurrency`: `once` after the kill starts one card | CLI, L3 | As above | Alone: the verb differs |
| `restart-concurrency`: stopped by SIGTERM or SIGKILL in each of four steps | L3 | A real signal and the Service's record | Eight executions: each stops at a different step or by a different signal |

### CI's `full_host` failure

CI run 53099839454 failed only `suite-slot.test.sh passes every check it holds`, in
`test/coordinator-suite-slot.test.mjs`. It runs `tools/coordinator/suite-slot.test.sh` with stubs.
`git diff --stat 716a1d69 e5d54027 -- tools/ test/coordinator-suite-slot.test.mjs test/coordinator-fixtures.mjs test/suite.sh`
shows no change. So this card does not reach it. It is unrelated and pre-existing, as #2066 and
#2214 track.

## Round 2's findings

Both judges ruled "needs revision" at `617552c9`, agreeing on four findings. Each fix started from the
judges' probe, added as a failing case to the existing test of the invariant it breaks. The fixes are
at `e3f581ff`, and the searches ran on its tree.

1. **A no-clock run gave a failed maker a second turn after the owner's answer** (architect A,
   reviewer B1). The invariant is `R-LOOP-19`, with "An answer ends a skip" and "After a non-zero
   maker exit": a maker whose settle found no work on the forge bars the card's makers for the rest
   of a no-clock invocation, and an answer does not lift that bar. The Service path remembered only
   the action, which the answer forgets. `carried` now reads the maker work the claim's report
   carries (`reached.settled`). It bars the card where that work is absent or unreadable, as the
   inline `attempt` does. Work the forge holds bars nothing, so the answer still gets the card a
   maker there.
   - The case is a new test beside the no-clock maker-memory test in `test/claims.test.mjs`, with
     subtests absent, unreadable and present. The absent and unreadable subtests started the card
     twice before the fix. After it they start it once; present starts it twice.
   - The case stands in for the owner's answer by clearing the memory's actions, as `endSkips`
     does. It does not drive an answer through the forge.
   - **Edge: unreadable work is barred, not deferred.** The bar matches the inline `attempt`, which
     bars any maker work other than `present` (`loop.mjs`, the settle in `attempt`). So a card whose
     work the forge could not read gets no maker again in that invocation, on either path. Its
     `halt` deferral is unchanged.
2. **A trial after ending open runs chose from a stale board** (architect B, reviewer B2). The
   invariant is `R-SCHED-176` and "The card workflow": a card whose run was ended is claimed again
   only on a read made after the ending, and the trial takes the first eligible card. My round-1 fix
   ranked again the list and L2 facts read before the ending. `claim` now calls itself once more
   after ending the runs, marked `again`. That read takes the board, L2's facts, the open runs and
   admission afresh, and chooses from it. The round-1 re-rank is removed.
   - The trial case in `test/claims.test.mjs` gains [1, 2] with card 1 moved to Done while its run
     is ended. It started card 1 before the fix and starts card 2 after it. The unchanged-board
     cases still start card 1.
   - **Edge: L2's facts are read twice.** A trial's pull that ended runs reads L2's facts once
     before the ending and once after. Only the second read chooses. Each read is a real read of
     the board, as "The card workflow" requires after an ending.
3. **A late original after collection was lost** (architect C, reviewer B3). The invariant is
   `R-RECORD-9`, with "The wrapper" and "What a claim reports to its verb": every original reaches
   the verb or the log exactly once, under its id. `result` deleted the report, and a late activity
   of the collected run then filled the empty slot, so `take` answered true and nothing logged it.
   My round-1 fix had the same shape in `start`, which deleted the slot before starting.
   - A new `collect(reports, card)` in `activities.mjs` takes the report. It leaves the slot naming
     the runs collected from it, and no run holding it.
   - `told` fills a slot no run holds only for a run not yet collected.
   - `start` in `workers.mjs` keeps the collected runs rather than deleting the slot. So a late
     activity in the start's window is refused too.
   - The existing report test in `test/activities.test.mjs` now covers the judges' sequence: the
     activity entered, then the report collected, then the throw. It asserts one log entry under
     the id. It also asserts that the card's next run takes the slot, and the collected run still
     adds nothing.
   - **Edge: an adopted run that reported nothing before collection.** Its slot had no run id to
     record, so a late write of that run is still taken and lost. This predates round 2: the
     round-0 design accepted any write into an empty slot. It is #2251's class (a per-card map a
     terminated run's late activity can write), and I leave it for that card.
4. **A refused maker settle lost the Service's log id** (architect D, reviewer B4). The invariant is
   "What a claim reports to its verb" and the reporting ruling (2043#8268019505): the verb names the
   original once with the log id the Service's failure names. The settle's failure reached the verb
   as the maker's failure line, which printed the message alone. That line, shared by both verbs in
   `src/cli/once.mjs`, now adds the failure's `logId` where it has one, as the verbs' held-failure
   line already did.
   - The case is a new host test in `test/once-host.test.mjs`, with two subtests: the transition
     record refused by a preload, and the read of the issue's comments failed by a `gh` wrapper.
   - Each subtest reads the settle's failure from the run's history. It asserts the verb names the
     failure on one line, with that id.
   - Both failed before the fix and pass after it.
   - No deterministic verb test drives the Service path, so the case is a host test. Its layer is
     the CLI over L3, and it is live because it needs the Service's stored failure and its log id.
     It shares no execution, since the two refusals differ.

### Searches for other instances

- **Class 1: a no-clock memory the Service path does not keep as the inline path does.** The search
  was `grep -n "barred\.add\|makerWork" src/scheduling/loop.mjs`.
  - 1500–1503 and 1533 are the inline `attempt`.
  - 1936–1937 are this fix.
  - `actions` is kept on both paths: the maker's in `carried` (1911) and each judge's in
    `dispatchActivities` (`activities.mjs` 1679).
  - `deferred` is written by the inline path alone (`defer`, 882). Every use is at a refused record,
    the halt. On the Service path a refused record reaches L3 as `EVENT_REFUSED`, which halts the
    invocation (`R-RECORD-9`), so no later pull of that invocation reads a deferral.
  - No other instance.
- **Class 2: a claim chosen from a read made before an ending.** The search was
  `grep -n "await end(\|Promise.all(beyond" src/scheduling/loop.mjs`.
  - It returned 371 alone, the ending this fix follows with a fresh read.
  - Adopted claims are chosen before the ending and are not ended.
  - No other instance.
- **Class 3: a report slot emptied while a run's activity may still write.** The search was
  `grep -n "reports\.\(delete\|set\|get\)(" src/scheduling/*.mjs`.
  - `collect` (291–292), `told` (298–302) and the start's seeding (`workers.mjs` 122–126) are this
    fix.
  - No `reports.delete` is left.
  - The adopted-run edge above is the one case left.
- **Class 4: a failure line that drops the log id the failure carries.** The search was
  `grep -n "failure.message\|held.message" src/cli/once.mjs`.
  - 460 is this fix, and 472 already names the id.
  - 430 and 432 are judge failures. The verb is given those wrapped in the judges' `AggregateError`,
    not the original, so `claimEnded` logs the original under its id.
  - 163, 252, 367 and 671 are failures of the verb's own setup, with no claim's run behind them.
  - No other instance.

### Budget

The owner raised L3's row and the package total by 10 more, at 2043#8282171970. `ARCHITECTURE.md`'s
L3 row is 3,520 and the package total 16,135. `npm run budget:package` at `e3f581ff`, summed per
row, measures:

| Row | Measured | Row |
|---|---|---|
| L0 | 4,236 | 4,240 |
| L1 | 2,121 | 2,125 |
| L2 | 2,422 | 2,425 |
| The gate | 43 | 45 |
| L3 | 3,518 | 3,520 |
| L5 | 529 | 530 |
| CLI and config | 3,247 | 3,250 |

No fact was dropped to fit.

## The merge of main at `c541fd5a`

Main moved from `716a1d69` to `c541fd5a`, taking in #2238, #2235 and #2066. I merged it into
`rigger-2043` with a merge commit, `606ed457`. Five files conflicted.

- **`ARCHITECTURE.md`, the budget table.** #2238 raised L0's row by 20, L1's by 35 and L2's by 20, and
  the package total by 75. This card raises L0's by 20, L3's by 210 and the CLI and config row by 60,
  and the package total by 290. The rows combine both, as #2236's merge did:

  | Row | Base | Head |
  |---|---|---|
  | L0 | 4,220 | 4,260 |
  | L1 | 2,125 | 2,160 |
  | L2 | 2,425 | 2,445 |
  | L3 | 3,310 | 3,520 |
  | CLI and config | 3,190 | 3,250 |
  | Package | 15,845 | 16,210 |

  This card's dated paragraph now gives the head's measurements, with #2238's rises beside them.
- **`src/cli/once.mjs`.** `loop()` takes #2238's `workspaceLeft`, beside this card's `claims` and
  `memory`.
- **`src/scheduling/activities.mjs`.** The maker's settle awaits the `maker` callback, as this card
  has it. It reads the `left` counts from that callback, as #2238 has it.
- **`test/network-boundary.test.mjs`.** I kept both sides' entries, and regenerated the inventory to a
  fixpoint. That dropped the surplus entries.
- **`docs/derived/test-matrix.md`.** I took main's file and regenerated it.

**One conflict git did not show.** #2238's `test/restart-kill.test.mjs` expects L1's eight git reads
of what a maker that delivered nothing left. On the Service path no one made those reads: #2238 left
a comment saying #2056 would have `maker` answer `left`. This card switches the verbs to the Service
path, so three restart-kill cases failed at the merge. Without the reads, the verbs would also drop
`R-LOOP-52`'s line from a real escalation.

So `24f801f2` completes the merge:
- `settleMaker` hands `maker` the branch and start of a maker that started from the beginning.
- The verbs' `maker` callback answers L1's `workspaceLeft` read of them as `left`, as v0's `attempt`
  does.

No fact was dropped.

Checks at the merge:
- **Pre-commit hooks.** The merge's ran 9,465 tests, with 0 failing. `24f801f2`'s ran 2,915, with 0
  failing.
- **`npm run budget:package` at `24f801f2`, summed per row.**

  | Row | Measured |
  |---|---|
  | L0 | 4,256 |
  | L1 | 2,145 |
  | L2 | 2,445 |
  | The gate | 43 |
  | L3 | 3,519 |
  | L5 | 529 |
  | CLI and config | 3,248 |

  Every row is within the table above.
- **`npm run matrix:check`** and **`npm run lint:spec-style`** pass.
- **`test/network-boundary.test.mjs`** passes 18 of 18, after the regeneration.
- **The 25 affected host files**, run as above on `24f801f2`'s code, in two runs.
  - The first run held 18 files: 491 pass, 1 fail, 18 skipped. The failure was in `package`, which
    needs a clean tree; the tree still held the wiring uncommitted.
  - The second run, on the clean committed tree, held `package` again and the last seven files: 186
    pass, 0 fail.
- **`npm run preflight -- 2043`** on the clean tree at `24f801f2`: every check passed.

## Round 3's findings

Both judges ruled "needs revision" at `0516441e`. The owner ruled a fourth round for four findings
alone, at 2043#8288048636. Each behaviour fix started from the judges' probe, added as a failing case
beside the existing test of the invariant it breaks. The searches ran on `d3516501`'s tree.

1. **An adopted claim gave a failed maker a second turn** (finding A, both judges). The invariant is
   round 2's first: `R-LOOP-19`, with "An answer ends a skip". A maker whose settle found its work
   absent or unreadable bars the card's makers for the rest of a no-clock invocation. Round 2's bar
   in `carried` reads the claim's `scope`, and only a claim the run takes fresh carried one. A claim
   open at the run's start, which the run takes up ("adopted"), carried none. So its maker's settle
   never reached the bar, and the owner's answer let a second maker start. Adopted claims now carry
   the invocation's memory as fresh claims do (`deb276d0`).
   - The E17 claims test in `test/claims.test.mjs` now runs each of absent, unreadable and present
     twice: with the claim taken fresh, and with it open at the start through the double's `open`.
     It counts the starts of the maker's own run and the starts after the answer apart.
   - **Red before the fix**, `node --test` over that test with A's fix not yet made:

     ```
     ℹ pass 4
     ℹ fail 3
     ✖ absent, its claim open at the start
       AssertionError [ERR_ASSERTION]: the maker's run alone: [{"card":6}]
     ✖ unreadable, its claim open at the start
       AssertionError [ERR_ASSERTION]: after the answer: [{"card":6}]
     ```

     With absent work the same invocation started card 6 again before any answer. The double leaves
     the card unlabelled, so only the bar keeps it from a second claim; an adopted claim carries no
     `next`, so `carried` remembers no maker action for it, before or after the fix. Both failures are
     the missing bar. After the fix all seven pass.
2. **An answer given before the run first read an adopted card again was never acted on** (finding
   B, reviewer). The invariants are `R-SCHED-65` and `R-SCHED-69` to `R-SCHED-71`: a no-clock run
   acts on the owner's answer at its first pull that began after the answer, with admission open and
   a slot free. The adoption told the run's set-aside memory of the claim, but dropped the answer
   ordinal L2 read at that pull, which a fresh claim passes. So the run knew no ordinal for the card.
   Its first read then took the answer as the first ordinal, which ends nothing. The adoption now
   passes the ordinal L2 read (`65b6ad8b`). Where L2 read none, the wait "Cards this run set aside"
   documents for the next invocation stands, as that paragraph's "the read at its claim failed or L2
   made none there" now covers adoption too.
   - The case is a new test beside E17 in `test/claims.test.mjs`, from the reviewer's probe. A claim
     of card 6 is open at the start; its maker escalates through real L2 while card 7 holds the only
     slot. The owner answers either before or after the run first reads card 6 again. A maker that
     exited 0 is started again either way; one that exited 1 with no work is not.
   - **Red before the fix**, at `deb276d0` (A's fix made):

     ```
     ℹ pass 3
     ℹ fail 2
     ✖ exit 0, answered before the first read again
       AssertionError [ERR_ASSERTION]: [{"card":7}]
     ```

     After the fix all four pass.
3. **The dated CLI and config measurement was one line short** (finding C). The paragraph said
   3,247; `npm run budget:package` measured 3,248 since the merge's `24f801f2`. It now says 3,248
   (`0a781790`). A and B each changed an existing line, so no row moved.
4. **`test/once-host.test.mjs` had no elapsed time at a revision holding round 2's settle-failure
   case** (finding D, `D45` rule 3.5). The file is timed at `d3516501` under "Live tests".

The test matrix and the boundary inventory were regenerated for these changes (`d3516501`).

### Searches for other instances

- **Class A: a claim entry that lacks what the engine reads of a claim it took fresh.** The search
  was `git grep -n "order: order++" -- src`, the two places a pull makes a claim, and
  `git grep -nE "claim\.scope|scope:" -- src`, every reader of the scope.
  - 368 (adopted) and 394 (fresh) both carry `scope` now.
  - 1912–1913 (the remembered maker action) and 1939 (the bar) are the readers. The bar now sees
    both. The remembered action also needs the claim's `next`, which an adopted claim does not carry,
    since the run that opened it decided it; that is unchanged.
  - Round 2's class-1 search looked for paths that do not keep the memory, and missed the adopted
    entry because the bar's line was the Service path's.
  - No other instance.
- **Class B: a set-aside claim that drops the ordinal L2 read.** The search was
  `git grep -nE "setAsides\??\.claimed\(" -- src`.
  - 367 (adopted) and 393 (fresh) both pass `decide.ordinals?.get(card.number)` now.
  - No other caller.

### Budget

`npm run budget:package` at `d3516501`, summed per row:

| Row | Measured | Row |
|---|---|---|
| L0 | 4,256 | 4,260 |
| L1 | 2,145 | 2,160 |
| L2 | 2,445 | 2,445 |
| The gate | 43 | 45 |
| L3 | 3,519 | 3,520 |
| L5 | 529 | 530 |
| CLI and config | 3,248 | 3,250 |
| Package | 16,185 | 16,210 |

No fact was dropped to fit.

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

### At round 1's fixes

The fixes are at `0084891b`, and `e5d54027` bounds the conflict case's wait. The last commit adds
round 1's sections of this journal alone.

- **Pre-commit hook.** It ran the deterministic suite at `0084891b`: 7,321 tests, 7,319 pass, 0
  fail. At `e5d54027` it ran the 52 tests of the file it changed: 0 fail.
- **Live test files**, at `e5d54027`, as the "Live tests" table gives: every file passed.
- **`npm run preflight -- 2043`** at `e5d54027`, with this entry's edit uncommitted: every check
  passed except `clean`, which that uncommitted edit failed.
- **`npm run preflight -- 2043`** at `e5d54027` with this entry uncommitted: every check passed but
  `clean`, which this entry's own edit failed.
- **The other affected host files**, the 21 of the 25 above, at `e5d54027`: 560 tests, 542 pass, 0 fail, 18 skipped.
- **`test/network-boundary.test.mjs`**: the inventory was regenerated to a fixpoint for the changed
  lines. Its 18 tests pass.

`npm run mutation:receipt` at `e5d54027`, with the mutant and the test each ran. Each mutant was
killed, and each test passed unmutated.

1. Finding 5: `take`'s answer became `card !== undefined`. Against "claim's report keeps the
   first": killed.
2. Finding 2: the merge branch lost `failure?.ended === undefined &&`. Against "owner cancelled is
   claimed": killed.
3. Finding 3: `(result.action ?? reached?.merge?.action)` became `result.action`. Against "whose
   card needs its maker": killed.
4. Finding 8: the trial's re-rank was deleted. Against "first eligible card in pull order":
   killed.
5. Finding 4: the engine's handle became `admissionRecord`. Against "closer is not saved, rigger
   run", a host test: killed.
6. Finding 6: `...(await maker(card, left))` became `...maker(card, left)`. Against "leaves under
   the type of what the engine acts on": killed.
7. Finding 7: the engine follow's loop ran over no hold. Against "rows 1a": killed.

`npm run proof:diff` gives no verdict at `716a1d69` for the changed deterministic files:
`test/activities.test.mjs` and `test/claims.test.mjs` do not load there, as above. The receipts
stand for the new cases' discrimination.

### At round 2's fixes

The fixes are at `e3f581ff`. The last commit adds round 2's sections of this journal alone.

- **Pre-commit hook.** It ran the deterministic suite at `e3f581ff`: 7,325 tests, 0 fail.
- **Affected host files**, the 25 above, at `e3f581ff`, one at a time under the host
  tier's dev server, in two runs: 687 tests, 662 pass, 0 fail, 18 skipped. The first run's bound ended
  it before its last seven files, `restart-kill` to `worktrees`, and the second ran those seven.
- **`test/network-boundary.test.mjs`**: the inventory was regenerated to a fixpoint for the changed
  lines. Its 18 tests pass.

`npm run mutation:receipt` at `e3f581ff`, with the mutant and the test each ran. Each mutant was
killed, and each test passed unmutated.

1. Finding 1: the Service path's bar was deleted. Against "no work on the forge": killed.
2. Finding 2: the fresh read after the ending became `if (false)`. Against "first eligible card in
   pull order as the trial": killed.
3. Finding 3: `told`'s refusal of a collected run was deleted, leaving `holder === undefined`.
   Against "keeps the first original": killed.
4. Finding 4: the failure line lost its log id. Against "names the failure once with the log id", a
   host test: killed.

### At round 3's fixes

The fixes are at `deb276d0`, `65b6ad8b` and `0a781790`, and the regenerated files at `d3516501`. The
last commit adds round 3's sections of this journal alone.

- **Pre-commit hooks.** `65b6ad8b`'s ran the deterministic suite: 7,344 tests, 7,342 pass, 0 fail.
  `d3516501`'s ran 18 tests, 0 fail. `0a781790`'s ran no test, as it touches no test file.
  `deb276d0`'s passed; its output was cut before the count.
- **`test/claims.test.mjs`** at `65b6ad8b`: 64 tests, 0 fail.
- **`npm run matrix:check`** and **`npm run lint:spec-style`** pass at `d3516501`.
- **`test/network-boundary.test.mjs`**: the inventory was regenerated to a fixpoint for the changed
  line 368, dropping its old entry. Its 18 tests pass.
- **The 25 affected host files**, at `d3516501` on a clean committed tree, one at a time under the
  host tier's dev server, in two runs.
  - The first held 18 files: 510 tests, 492 pass, 0 fail, 18 skipped.
  - The second held the last seven, `restart-kill` to `worktrees`: 160 tests, 160 pass, 0 fail.
- **`npm run preflight -- 2043`** at `d3516501` on the clean tree: every check passed.

`npm run mutation:receipt` at `d3516501`, with the mutant and the test each ran. Each mutant was
killed, and each test passed unmutated.

1. Finding A: the adopted claim's `scope` was deleted. Against "no work on the forge": killed.
2. Finding B: the adoption's ordinal was deleted from `setAsides.claimed`. Against "took up
   card-<n>": killed.

`npm run proof:diff -- test/claims.test.mjs` at `d3516501` against `c541fd5a` gives no verdict at the
base, where the file does not load, as above. The receipts stand for the new cases' discrimination.
