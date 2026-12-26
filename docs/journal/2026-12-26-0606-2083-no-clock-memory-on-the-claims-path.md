<!-- ABOUTME: Records how a no-clock run's claims path came to remember the judges its card workflows started, count line stops and set aside a claimed continuation, and the evidence each test discriminates. -->

# #2083 — A no-clock run's claims path remembers what v0's inline path remembers

Branch `rigger-2083`, from `main` at `11edcc54`; it matches `rigger.config.mjs`'s topic rule
`rigger-{number}`. Route, from the card's one label `type:change` and `rigger.config.mjs`'s
`change` kind: the maker is the engineer on `claude`, as no `maker:codex` label is set, and the
judges are the reviewer and the architect, each on `codex` for a `claude` maker.

## What changed

Route (b) of the architect's ruling at 2083#8082196739. `loop()` takes `memory`, a no-clock run's
`{ actions, deferred, barred }`, uses it in place of the one `run` would make, and refuses it where
the config declares a clock trigger. The composer hands the same object to `activities()` and
`dispatchActivities()`. `dispatchRole` adds `${card}:${judgeIdentity(answer)}` once L1 settles a
judge's dispatch with a result, and `decide` filters an L2 `judge` answer through `eligible`, now
exported from `src/scheduling/loop.mjs`. The judge branch of `carried`, which guessed the started
judges from the answer at the pull, is deleted.

`decide` stores `lineStop`, L1's `LINE_MOVED` or `LINE_DELETED`, on a stop whose last attempt
failed so, and `storable` admits it. `carried` counts such a stop through the set-aside memory's
`lineStopped`, as `work` does, so the first is claimed again and the second sets the card aside.

`setAsideBy` takes the claim L2 selected at the pull. A claimed `continue` whose result carries
the maker's settle outcome is set aside, whatever L2 answered after it, as `work` keeps the
continue it claimed. The round-4 reviewer on PR #2061 observed that result as
`{ action: 'dispatch', code: 'work-owed', outcome: 'left' }`.

## The attacker's finding before round 1

At `364454df`, `dispatchRole` recorded a judge only after `beating` returned. On a cancellation,
or on a heartbeat lost and waiting for the cancel, `beating` throws `CancelledFailure` after L1
has settled, so a judge the Service ended was never remembered. `settleJudge` then concluded it
from the pending outcome, and the next pull dispatched it again. The fault class is "a record
made after an await the Service can end by throwing". Searching for it, with
`grep -n "memory\." src/scheduling/activities.mjs`, found that the record line was the only write
to the memory in the activities. `dispatchRole` now records as L1 settles, on the promise that
also feeds `ran.pending`. A third row of the item-2 test cancels the activity once L1 has begun,
and L1 settles with the result of the group it ended. That row failed at `364454df` with
`memory.actions` empty, and it passes after the fix.
At `edbab81b`, `npm run mutation:receipt` with `--count 1` reported `killed`. It replaced
`if (settled.status === 'fulfilled' || settled.reason?.result !== undefined) memory.actions.add`
with a condition that drops a result carrying a signal, and ran `test/dispatch-activities.test.mjs`
with the pattern "adds that judge's identity".

The attacker also noted that `loop()`'s refusal repeats the clock-trigger test `run` makes. I
left both in place. Deciding it once when `loop()` is built made `test/failed-maker.test.mjs`'s
E11 time out, because that test deletes the config's `clock` after it builds the loop and before
`run`.

## Round 1's finding

Both round-1 judges at `44c8fd1b` found the same defect. When `decide` found every judge L2 owed
already remembered, it answered `ignore` coded `judges-owed`. `setAsideBy` exempted only
`panel-ended` among ignores, so that answer set the whole card aside, and the next pull dropped it
before L2 could see a judge owed at a head pushed since. The fault class is "an answer the
memory's filter makes, weighed by the engine as L2's own". Searching for it, with
`grep -n "keptWhy\|judges-owed" src/scheduling/*.mjs`, found `keptWhy` as the only producer of
that answer and `setAsideBy` as the only place that weighs it. `setAsideBy` now leaves an `ignore`
coded `judges-owed` out of the set-aside. An ordinary ignore and a panel ended with a judge
withheld are set aside as before, and the existing set-aside rows still show it.

Two tests show it, each red first:

- `test/claims.test.mjs`, "a no-clock card-<n> run whose panel every judge was remembered from is
  not set aside, so the next pull claims the judge owed at a head pushed since": two starts where
  three are owed before the fix, three after.
- `test/card-workflow-host.test.mjs`, "a no-clock run over the production claims leaves out the
  reviewer it ran at a head, and dispatches the reviewer owed at a head pushed after a run that
  found it remembered". This is the reviewer's reproduction. Before the fix, `judge.failed` had
  heads `[B]`; after it, `[B, E]`.

At `8cb6c5a1`, `npm run mutation:receipt` with `--count 1` reported `killed`. It deleted the
`judges-owed` exemption line from `setAsideBy` and ran `test/claims.test.mjs` with the pattern
"every judge was remembered from".

## The defect each added test catches

| Test | Defect it catches |
|---|---|
| `claims.test.mjs`, the named judges test, its six maker-claim cells | a judge a maker claim's run started being claimed again at the same identity; a newly owed judge (new head, new acceptance digest, a changed governing comment, the merge, the continuation) being left out |
| `claims.test.mjs`, the two set-aside rows | a claimed continuation whose maker left being claimed again; a fresh dispatch that left being set aside |
| `claims.test.mjs`, the line-stop cells | a first line stop setting the card aside; a second not setting it aside; the count not starting again when the skip ends; another stop not set aside at once |
| `claims.test.mjs`, the clock refusal | a clock-held run accepting a no-clock memory |
| `dispatch-activities.test.mjs`, three tests | a judge's start not recorded, including one the Service cancelled after L1 settled, recorded under another identity, or anything else recorded; a withheld or never-started judge recorded |
| `activities.test.mjs`, three tests | `decide` not filtering a remembered judge, not answering `ignore` when every judge is remembered, or filtering with no memory |
| `card-workflow-host.test.mjs`, the memory test | the reviewer dispatched twice in one no-clock invocation over the Service, ending in `judge-failed-twice` |
| `card-workflow-host.test.mjs`, the two line-stop tests | a line stop's result losing `lineStop` across the Service; the production claims claiming the card a third time |

## Searches

Each site that writes the no-clock memory or decides a set-aside, after the change
(`grep -n "setAsideBy(\|lineStopped(\|memory.actions.add(" src/scheduling/*.mjs`):

```
src/scheduling/activities.mjs:1274: dispatchRole's judge record
src/scheduling/loop.mjs:486:        setAsideBy
src/scheduling/loop.mjs:1204:       inline maker record
src/scheduling/loop.mjs:1376:       inline judge record
src/scheduling/loop.mjs:1523:       inline maker record
src/scheduling/loop.mjs:1566:       inline line-stop count
src/scheduling/loop.mjs:1640:       claims-path line-stop count or set-aside
src/scheduling/loop.mjs:1644:       claims-path maker record
```

No claims-path site guesses a judge's start from L2's answer any longer.

## Test lines changed

- `test/claims.test.mjs`'s named judges test: its doubles and setup, under the card's grant.
- `test/claims.test.mjs`'s `heldRun` and its set-aside loop, which item 11 names: each row may
  hand its own cards and world options (`D33` rule 3).
- `test/loop-world.mjs`'s `loop()` call, a helper the named test loads, now handing `memory`
  (`D33` rule 3).
- `test/network-boundary.test.mjs`'s inventory: the `loop()` signature line's text, and the
  deleted judge branch's entry replaced by the one for `setAsideBy`'s new line. Its four tests
  over the real closure pass at the base and fail at the head unless the inventory changes
  (`D33` rule 3.3). They declare no requirement and check what they checked before: each
  reviewed line of the closure is inventoried, and the entry removed names a line this change
  deleted. At `364454df`, `npm run preflight -- 2083` reported the file under `lands-in`. The
  card's author has since added it to "Lands in", in the card's lands-in note.

## Evidence

Measured on December 26 on a laptop, at head `599d094f`, against the base `11edcc54`. These are
historical observations: the later sections record the changes made after `599d094f` and the
evidence for each.

- `npm test`, the deterministic tier, at `037419dd`: 9198 tests, 9195 passed, 2 todo, and 1
  failed: the matrix check, before `npm run matrix` was committed at `599d094f`.
- `npm run proof:diff -- test/card-workflow-host.test.mjs`: the whole host file passed at the
  head. Every new host case failed at the base and passed at the head: S1 and S2, S3 and S6 for
  each code, both production-claims cases, and the memory test. S4 and S5 pass at both, as their
  results were already what the claims double is handed.
- `npm run proof:diff -- test/claims.test.mjs`: the named judges test, the continuation row, the
  line-stop test and the clock refusal fail at the base and pass at the head. The fresh-dispatch
  row passes at both, as it pins today's behaviour.

Each `npm run mutation:receipt` below applied one replacement, `--count 1`, and reported
`killed`: the named tests failed on the mutant and passed on the restored source.

| Receipt | Source | Anchor, replaced by | Test file, pattern |
|---|---|---|---|
| judge memory, recorded | `src/scheduling/activities.mjs` | ``memory.actions.add(`${card}:${judgeIdentity(answer)}`);``, by `void 0;` | `dispatch-activities.test.mjs`, "adds that judge's identity" |
| judge memory, filtered | `src/scheduling/activities.mjs` | `owed.action === 'judge' && memory !== undefined ?`, by `false ?` | `activities.test.mjs`, "handed a memory" |
| judge memory, handed to the loop | `src/scheduling/loop.mjs` | `kept ? undefined : invocationMemory ?? {`, by `kept ? undefined : {` | `claims.test.mjs`, "judges a card-<n> run started" |
| withheld judge | `src/scheduling/activities.mjs` | the withheld check, preceded by a record of the prepared judge | `dispatch-activities.test.mjs`, "withholds as it prepares" |
| judge never started | `src/scheduling/activities.mjs` | the settled-with-a-result condition, by `if (memory !== undefined)` | `dispatch-activities.test.mjs`, "reports not started" |
| continuation set-aside | `src/scheduling/loop.mjs` | `` || began === 'continue'``, by nothing | `claims.test.mjs`, "exiting non-zero" |
| line-stop count | `src/scheduling/loop.mjs` | `: setAsides?.lineStopped(card.number);`, by `: true;` | `claims.test.mjs`, "line of work moved or deleted is claimed again" |
| line stop stored | `src/scheduling/activities.mjs` | `lineStop: next.action === 'stop' &&`, by `lineStop: false &&` | `card-workflow-host.test.mjs`, "returns on the dev server the result" |
| memory with a clock refused | `src/scheduling/loop.mjs` | `if (invocationMemory !== undefined && Object.keys`, by `if (false && Object.keys` | `claims.test.mjs`, "refuses it, naming the memory" |
