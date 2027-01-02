ABOUTME: The carve list for cards 5 and 6 of the Temporal epic: each function of loop.mjs and each test importing the scheduler, with its fate.

# The `loop.mjs` inventory

This is the inventory for card #1597, part of epic #1596. It lists what `src/scheduling/loop.mjs`
does at commit `9e973055`, and gives each piece a fate under the re-platform onto Temporal. It
binds nothing. Card 5 (#1602, "Carve loop.mjs") carves against it, and the `ARCHITECTURE.md` delta
of card #1597 is what places each target. The clock-trigger path follows the mechanism on Schedules
that `ARCHITECTURE.md`'s "Clock triggers on Temporal" sets out, as card #2256 re-pinned it, and card
6 (#1601) builds it, so its pieces carry the fates below with card 6.

## Fates

| Fate | Where it lands | Card |
|---|---|---|
| engine | Client code in `rigger run` and `rigger once`, staying in `src/scheduling/loop.mjs`: admission, pull order, N claims, holds and their closers, set-asides and their memory, drain, the board poll, signs stopping a run, and the outcomes handed to the verb. A claim starts the card workflow `card-<n>`. | 5 |
| card workflow | Orchestration in `card-<n>`, in `src/scheduling/workflows.mjs`. It calls activities and acts on their typed results, and holds no I/O. | 5 |
| activity: decide | The `decide` activity in `src/scheduling/activities.mjs`. It reads the card's facts itself and returns an action, ids and a reason code. | 5 |
| activity: writes | A writes activity: a column change, the status notice, an escalation or a merge's settle. | 5 |
| activity: merge | The merge activity, run one at a time on the `rigger-merge` worker with one slot. It replaces `src/scheduling/lane.mjs`. | 5 |
| activity: dispatch | `dispatchStep` or `dispatchRole`, heartbeated, or an L1 call that prepares a workspace or removes a card's directories. | 5 |
| engine: reconcile | Client code at each start of `rigger run`, staying in `src/scheduling/loop.mjs`: the reconcile the trigger decision plans, carried out through L0's Schedule calls before the `rigger-trigger` worker polls ("A start under `run`"). Until card 6 merges, v0's clock path stays as v0 has it. | 6 |
| trigger decision | Functions of plain inputs in `src/scheduling/triggers.mjs`: a firing's answer from the firing table, and the reconcile's plan for each Schedule. | 6 |
| firing activity | The answer activity and the firing activity in `src/scheduling/activities.mjs`, of the class Firing, on the `rigger-trigger` worker. The answer activity answers an occurrence from the trigger decision and writes nothing; the trigger workflow keeps its first answer. The firing activity is one try at firing that answer, which records its clock `trigger` start, has L2 find or open the card, or runs `report`, and records `trigger.outcome`. | 6 |
| removed | Gone from card 6's merge, with nothing in its place, because no firing reads the event record and no engine meets an occurrence. | 6 |
| deleted | Gone. Each row names what replaces it. | 5 |

## How the lists were made

**Functions.** A scratch script walked the syntax tree of `src/scheduling/loop.mjs` at `9e973055`
with `acorn` 8.18.0, the version `package-lock.json` holds. It names every function declaration,
and every function or arrow expression bound directly to a variable, a property, a method or an
assignment, at any depth. It found 101.

A by-hand check of every `const` line holding `=>` or `function` found two more, bound to a
variable through an operator the script does not follow:

- `reap`, line 554, bound through a conditional.
- `pause`, line 578, bound through `??`.

A reviewer's walk of assignment patterns found six more: default values of parameters, which the
script does not follow. They are `readRecord` at line 542, `stamp` at line 659, `freed`,
`settlePending` and `taken` at line 1380, and `handOver` at line 1468.

The inventory therefore counts 109 named functions. Four counting rules settle the edge cases:

1. The short arrows at lines 382 to 386 (`instant`, `named`, `whole`, `admits`) are bound to
   variables, so each counts once.
2. The arrows at lines 396 to 398 are values of `CLOCK_EVENTS` properties. Each counts under its
   key: `name` three times, `after` once and `outcome` once. A property whose value is a call
   (`admits('interval')`) or a reference (`occurrence: instant`) is no new function.
3. The anonymous arrows that `whole` and `admits` return are unnamed, so neither counts.
   `refused` at line 208 is an alias of `noOutcome`, not a new function.
4. The script names the arrow at line 568 `value`, its key in a property descriptor. It is the
   `mergeEnded` that `laneL2` overrides.

**Test files.** This command found 42 candidates under `test/`:

```sh
grep -rlE "scheduling/(loop|lane|clock)(\.mjs)?['\"]|\./(loop|lane|clock)\.mjs" test/
```

Five of them hold the path only as text and import nothing, so they are dropped. Each still
reads the source, so the carve must keep it true or update it:

| File | What it reads |
|---|---|
| `test/launchd.test.mjs` | That `loop.mjs` imports `DEFAULT_CONCURRENCY` and defines none of its own |
| `test/layer-boundaries.mjs` | `loop.mjs`'s export `loop` in its rule 8 table |
| `test/layer-boundaries.test.mjs` | Fixture module text naming `loop.mjs` |
| `test/network-boundary.test.mjs` | Allow-listed source lines of `lane.mjs` and `clock.mjs` |
| `test/notice-placement.test.mjs` | That `loop.mjs` is the one module calling `rename` |

That leaves 37 files, each confirmed by a static `import` or a dynamic `import()` line. Many more
tests reach `loop.mjs` through the helpers `test/loop-world.mjs` and `test/judge-world.mjs`; they
move with those helpers and are not listed.

## Table 1: the functions of `loop.mjs`

"Line" is the line the function starts on at `9e973055`. "In" names the enclosing named function,
or `-` at the top level.

| Line | Name | In | What it does | Fate | Card |
|---|---|---|---|---|---|
| 34 | `noOutcome` | - | Builds an error that names a failure and keeps the producer's cause | engine, for sink refusals; a judge's missing outcome becomes a typed failure in the card workflow | 5 |
| 40 | `noticeAnswer` | - | Selects the fields L3 keeps from L2's notice answer | engine | 5 |
| 49 | `noticeFailed` | - | Makes a failed notice step printable, keeping its made mark | engine | 5 |
| 59 | `noticeFailure` | - | Turns a hold's failed notice into an error carrying the notice | engine | 5 |
| 64 | `eventsOf` | - | Lists unrecorded events' names as one printable string | engine | 5 |
| 69 | `eligible` | - | Filters L2's answer through a no-clock run's memory of actions and deferrals | engine at the pull; inside a claim, `decide` reads the run's memory for itself in the engine's process, since a dispatching claim's workflow carries only the card number and a redo's cause, and a merge claim's only its target | 5 |
| 91 | `setAside` | - | Builds a run's memory of set-aside cards, compared columns and line stops | engine | 5 |
| 101 | `read` | `setAside` | Begins a read of the board, numbering it and snapshotting compared columns | engine | 5 |
| 113 | `done` | `setAside` | Ends a read, removing each skip a comparison of it ended | engine | 5 |
| 122 | `claimed` | `setAside` | Takes a claimed card's column, and changes the read overlapped, as compared columns | engine | 5 |
| 127 | `placed` | `setAside` | Takes the target of an accepted run-owned change as the card's compared column | engine | 5 |
| 133 | `add` | `setAside` | Sets a card aside at the current read count | engine | 5 |
| 143 | `skips` | `setAside` | Decides whether a read skips a set-aside card, or ends its skip | engine | 5 |
| 161 | `lineStopped` | `setAside` | Counts stops for a moved or deleted line of work, answering whether it is a second | engine | 5 |
| 181 | `claiming` | - | Builds N, the claims and slots, and the steps that take, start and release a claim | engine | 5 |
| 196 | `killed` | `claiming` | Runs the start's kill of a dead engine's process groups once, and reports its failure | engine | 5 |
| 205 | `record` | `claiming` | Appends one of L3's events through the sink | engine | 5 |
| 215 | `claim` | `claiming` | Reads the board, awaits L2's facts call, orders pulls, reads admission and takes claims | engine | 5 |
| 219 | `available` | `claim` | Whether a board item is neither claimed nor skipped by the set-aside memory | engine | 5 |
| 290 | `take` | `claiming` | Fires the pull trigger's read: records it, follows hold closers, then claims | engine | 5 |
| 327 | `start` | `claiming` | Records the claim's `pull` event, then has L2 make the claim move | engine records `pull` and starts `card-<n>`; the claim move becomes the workflow's first writes activity | 5 |
| 344 | `release` | `claiming` | Ends a claim and its slot, and records `slot.release` | engine, once the condition `ARCHITECTURE.md`'s "Releasing a claim" gives holds, not at the close of `card-<n>` alone; it records `slot.release` for a dispatching claim and `merge.release` for a merge claim, which holds no slot. #1602 owns the mechanism | 5 |
| 357 | `refuseLimit` | - | Refuses a claim limit that is not a positive whole number | engine | 5 |
| 369 | `released` | - | Releases a claim and joins a refused release to the work's failure | engine | 5 |
| 382 | `instant` | - | Whether a value is an ISO 8601 instant as the sink writes one | removed | 6 |
| 383 | `named` | - | Whether a value is a non-empty string | removed | 6 |
| 384 | `whole` | - | Makes a check for a safe integer at or above a floor | removed | 6 |
| 386 | `admits` | - | Makes a check that an arming's schedule key passes the config validator | removed | 6 |
| 396 | `name` | - | `CLOCK_EVENTS`: the check on a `trigger.armed` event's name | removed | 6 |
| 397 | `name` | - | `CLOCK_EVENTS`: the check on a clock firing's name | removed | 6 |
| 397 | `after` | - | `CLOCK_EVENTS`: the check on a card firing's `after` | removed | 6 |
| 398 | `name` | - | `CLOCK_EVENTS`: the check on a `trigger.outcome` event's name | removed | 6 |
| 398 | `outcome` | - | `CLOCK_EVENTS`: the check on a `trigger.outcome` event's outcome | removed | 6 |
| 407 | `unlikeEvent` | - | Says why a recorded event is not a well-formed clock event | removed | 6 |
| 427 | `triggerRecord` | - | Reads each trigger's arming, last firing and pending firing from the event record | removed; no firing reads the event record | 6 |
| 430 | `of` | `triggerRecord` | Gets or makes one trigger's entry in that read | removed | 6 |
| 542 | `loop` | - | L3's entry point: builds the engine and answers `pull` and `run` | engine | 5 |
| 542 | `readRecord` | `loop` | The default read of the event record, answering no events where the verb hands no reader | deleted; `decide` reads the event record for itself in the engine's process (card 5). No trigger reads the record (card 6) | 5, 6 |
| 546 | `observeSigns` | `loop` | Merges newly reported process signs into the run's stopped signs | engine; it reads each sign from L1's record on the host, never through a history | 5 |
| 547 | `stopped` | `loop` | Builds the sign-stop failure once and records `sign.stopped` | engine | 5 |
| 554 | `reap` | `loop` | Wraps the start's kill so that a sign failure stops the run | engine | 5 |
| 561 | `hasSigns` | `loop` | Whether any stopped sign stands | engine | 5 |
| 561 | `readAdmission` | `loop` | Reads admission through the loop's one handle | engine | 5 |
| 561 | `follow` | `loop` | Hands `claiming` the loop's `follow` | engine | 5 |
| 561 | `halted` | `loop` | Reads standing signs and says whether a hold or a sign halts claims | engine | 5 |
| 564 | `endedAt` | `loop` | Keeps the column a merge's end left its card in, for the set-aside memory | engine, reading the column from the workflow's result | 5 |
| 568 | `value` | `loop` | `laneL2.mergeEnded`: L2's merge settle, keeping the column even on failure | activity: writes, the merge's settle, run after workspace removal once `merge.end` is accepted; it returns the column in its typed result | 5 |
| 578 | `pause` | `loop` | Waits a delay on the injected clock, or on a held timer | deleted; each wait between forge reads runs inside the activity that reads, the writes activity's settle or the merge activity, so the card workflow holds no timer | 5 |
| 603 | `answerFrom` | `loop` | Calls an L2 answer and marks a halting refusal it throws | card workflow, acting on the decide activity's typed `halt` | 5 |
| 610 | `refusedStart` | `loop` | Builds the halting failure for a dispatch start the sink refused | activity: dispatch, as a typed failure | 5 |
| 615 | `recordingRefusal` | `loop` | Whether a failure, or any cause of it, is a recording refusal | card workflow, as a check of the failure's type | 5 |
| 618 | `defer` | `loop` | Adds a card's action identity to a no-clock run's deferred set | engine, from the identity the workflow's result reports | 5 |
| 630 | `dispatchStep` | `loop` | Records a step's `dispatch` event and runs the step through L1 | activity: dispatch (`dispatchStep`) | 5 |
| 659 | `dispatchRole` | `loop` | Records a role's `dispatch` event, runs the role through L1 and keeps its output | activity: dispatch (`dispatchRole`) | 5 |
| 659 | `stamp` | `dispatchRole` | The default stamp of a role's answer with its dispatch id, handing the answer back unchanged | activity: dispatch (`dispatchRole`), as its default | 5 |
| 666 | `run` | `dispatchRole` | Has the provider adapter build the role's command, then has L1 run it | activity: dispatch (`dispatchRole`) | 5 |
| 694 | `holding` | `loop` | Gives each card's first `hold` one closer, and later holds that same close | engine, called by activity: decide in the engine's process as `decide` answers the hold, before it returns; the closer is linked there and its notice is sent afterwards by activity: writes | 5 |
| 704 | `closing` | `loop` | Links a hold's closer, then awaits L2's notice for it | engine links the closer, called by activity: decide before it returns; the notice runs afterwards as activity: writes | 5 |
| 727 | `notify` | `loop` | Queues L2's notice calls so they run one at a time | engine: activity: writes, running a hold's notice after `decide` returns, queues its calls here in the engine's process, so they still run one at a time | 5 |
| 743 | `noticed` | `loop` | Runs one notice call, making each rename L2 asks and opening on a closed notice | engine | 5 |
| 786 | `stateOf` | `loop` | Reads one issue's state, tagged readable or not | engine | 5 |
| 807 | `follow` | `loop` | At a trigger, reads each issue a hold's closer names and hands L2 the notices | engine | 5 |
| 840 | `heldJudge` | `loop` | Closes admission for a held judge and builds the held failure | engine, called by activity: decide in the engine's process as `decide` answers the hold, before it returns | 5 |
| 853 | `made` | `loop` | Has L1 make an attempt's workspace, or asks L2 about a failure to make it | activity: dispatch (workspace preparation), which records a failure to make it in the card's event record; the card workflow calls activity: decide with only the card number and a redo's cause, and `decide` reads that failure from the event record | 5 |
| 890 | `attempt` | `loop` | Drives a card's attempts: workspace, steps, maker, settle, escalation role and judges | card workflow | 5 |
| 893 | `askAttempt` | `attempt` | Asks L2 for the attempt's next action | card workflow, calling activity: decide | 5 |
| 894 | `escalated` | `attempt` | Remembers an escalation and has L2 write it | card workflow, calling activity: writes | 5 |
| 900 | `ended` | `attempt` | Builds the failure naming a held or stopped card and each attempt's failure | card workflow, as a typed failure | 5 |
| 909 | `advance` | `attempt` | Follows L2's `again`, `hold` or `stop` answer | card workflow | 5 |
| 954 | `settling` | `attempt` | Has L2 settle the maker's outcome | activity: writes; it reads the forge again until the settle stops waiting, waiting between reads inside the activity | 5 |
| 1052 | `ask` | `attempt` | Asks L2 with the facts the settle answered | card workflow, calling activity: decide with only the card number and a redo's cause; `decide` reads the facts for itself | 5 |
| 1063 | `named` | `loop` | Finds the judge an L2 answer names by role | card workflow | 5 |
| 1088 | `judgeWork` | `loop` | Drives one judge: its directory, its steps, its dispatch and L2's ruling on it | card workflow | 5 |
| 1140 | `judged` | `loop` | Runs `judgeWork`, deferring the judge on a recording refusal | card workflow | 5 |
| 1172 | `judges` | `loop` | Runs every named judge at once, retries one, and settles escalations and failures | card workflow | 5 |
| 1182 | `repeat` | `judges` | Asks L2 again with the first failure attached to a retried judge | card workflow, calling activity: decide with only the card number and a redo's cause; `decide` reads the first failure from the event record | 5 |
| 1238 | `work` | `loop` | One claim's work: start, the action L2 answered, set-aside and release | engine for start, set-aside and release; card workflow for the action, whose removal of the card's directories under the claim is activity: dispatch (workspace removal) | 5 |
| 1246 | `placed` | `work` | Takes a column an L2 change answered into the set-aside memory | engine, from the columns the workflow's result reports | 5 |
| 1248 | `remember` | `work` | Marks the card for setting aside on an escalate, stop, set-aside or withheld answer | engine, from the workflow's final answer, or from the Writes activity settling a judge's dispatch the Service timed out, in the engine's process | 5 |
| 1277 | `kept` | `work` | Keeps what the card reached, for the verb | card workflow result | 5 |
| 1330 | `merged` | `loop` | One merge claim's work: start, the lane's merge, set-aside | engine for start and set-aside; activity: merge for the merge, given the claim's target, the pull request number and head SHA it was claimed for; the activity reads the card fresh through L2, waits and re-reads while mergeability is unknown under `R-SCHED-26`'s bound, merges only a known merge of that pull request at that head, and otherwise returns `not merged` with no merge call, recording `merge.end` before it returns; once `merge.end` is accepted, and only where L2's merge call answered merged, already merged or refused, the workflow runs activity: dispatch (workspace removal) for merged or already merged, then the merge's settle as activity: writes, and only then returns; a merge whose call rejected with its write marked made records `merge.end` with the forge's result and SHA, ends its claim with the reporting failure, and removes and settles nothing; a merge with no call, or whose call failed, settles nothing; where `merge.end` is refused it removes and moves nothing | 5 |
| 1380 | `trigger` | `loop` | Fires the pull trigger once, works each claim, and records a drain | engine | 5 |
| 1380 | `freed` | `trigger` | The default run at each slot release, doing nothing | engine | 5 |
| 1380 | `settlePending` | `trigger` | The default settling of pending firings before a pull, doing nothing | removed | 6 |
| 1380 | `taken` | `trigger` | The default note of how many cards a pull claimed, doing nothing | engine | 5 |
| 1427 | `pull` | `loop` | `rigger once`'s single pull | engine | 5 |
| 1468 | `run` | `loop` | `rigger run`: refills on each slot release, polls, and fires clock triggers | engine; at its start it runs engine: reconcile, and its `rigger-trigger` worker runs the firing activity. Its clock arming, firing and recovery are removed | 5, 6 |
| 1468 | `handOver` | `run` | The default hand-over of what settled to the verb, doing nothing | engine | 5 |
| 1476 | `ending` | `run` | Whether the run is stopping | engine | 5 |
| 1477 | `active` | `run` | Whether the run goes on | engine | 5 |
| 1479 | `clockFailed` | `run` | Hands a clock failure over | firing activity; a failed try hands its failure to the engine in its own process, as "What a claim reports to its verb" gives | 6 |
| 1480 | `drain` | `run` | Calls L5's drain push without waiting | engine | 5 |
| 1484 | `rememberIssue` | `run` | Keeps the newest issue a firing opened | removed | 6 |
| 1487 | `clockOutcome` | `run` | Records `trigger.outcome` and clears the pending firing | firing activity; it records `trigger.outcome` in the form v0 reads, and no pending firing exists to clear | 6 |
| 1491 | `settleReports` | `run` | Settles each pending `report` firing as abandoned | removed | 6 |
| 1500 | `settleFirings` | `run` | Settles each pending card firing, opening its card or abandoning it | removed | 6 |
| 1520 | `serialized` | `run` | Runs clock work one at a time, never overlapping a firing | removed | 6 |
| 1521 | `guarded` | `serialized` | Runs clock work only while the run goes on | removed | 6 |
| 1530 | `settlePending` | `run` | Queues the settling of pending firings before a pull | removed | 6 |
| 1546 | `starting` | `run` | Reads the record, arms each declared trigger, and finds pending firings | engine: reconcile; reading the record, arming and finding pending firings are removed | 6 |
| 1591 | `fireOccurrence` | `run` | Fires one occurrence: opens its card or runs `report` | firing activity; it opens the card after L2's look by the mark, or runs `report`, for an occurrence the trigger decision answers as firing | 6 |
| 1642 | `fire` | `run` | Fires a pull, refiring on each slot release, and gathers its outcomes | engine | 5 |
| 1658 | `since` | `run` | Takes what settled since the last hand-over, in the run's answer shapes | engine | 5 |
| 1670 | `ended` | `run` | The run's final answer, or its failure | engine | 5 |
| 1687 | `settled` | `run` | Ends a first or polled pull: hands over, or ends the run | engine | 5 |
| 1699 | `pulled` | `run` | Fires a first or polled pull and counts it in flight | engine | 5 |
| 1704 | `polled` | `run` | One poll of the board, settling once it claims or claims nothing | engine | 5 |
| 1706 | `taken` | `polled` | Notes how many cards a poll claimed | engine | 5 |
| 1716 | `stopped` | `run` | Stops the clock on `stop`'s abort | engine; it stops only the poll timer | 5 |

`src/scheduling/lane.mjs` is replaced whole. Its `named`, `beside`, `lane`, `merged`, `rerun` and
`merge` become the merge activity, and the `rigger-merge` worker's one slot replaces the queue
`merge` keeps. `src/scheduling/clock.mjs` keeps `clockWakes`'s poll timer. The occurrence half of
its `cancel`, `arm`, `tick`, `wake`, `poll` and `stop` is removed, since no timer wakes L3 for an
occurrence (card 6). L2's `openClockCard` stays in `src/workflow/transitions.mjs`, and leaves a card
a person placed in its column. L2's look for a card by its mark replaces `clockCardAfter`'s read
above `k` (card 6). The firing table in "Clock triggers on Temporal" is a trigger decision (card 6).

## Table 2: the test files

The four files that `test/suite.sh` lists as host tier are marked "(host)". Every other file is
deterministic today.

| File | What it covers | Fate | Card |
|---|---|---|---|
| `test/attempt.test.mjs` | A card's attempt under one claim: workspace, steps one at a time, refusals, then the maker | rewritten as a host workflow test; step event recording moves to a deterministic dispatch activity test | 5 |
| `test/card-local-world.mjs` | Helper: a judge world's owner writes and board labels | moved with `test/judge-world.mjs` into the workflow test helpers | 5 |
| `test/clock-arming-world.mjs` | Helper: a loop over a written record and a shared clock, for arming tests | removed: no start arms a trigger. The reconcile's tests use the double of L0's Temporal adapter's Schedule calls ("Testing Temporal components", "Doubles") | 6 |
| `test/clock-firing-world.mjs` | Helper: card firings over one record, a controllable clock and the in-memory forge | firing activity: kept as a test helper of the firing activity, handing it an occurrence and the time its run was first picked up, over the in-memory forge | 6 |
| `test/drain-push.test.mjs` | Drain-time stream pushes of a clock-held run, and their queue | kept as an engine test | 5 |
| `test/environment-retry.test.mjs` | Retries and holds after a maker or judge cannot start, and no-clock action memory | split: L2's answers move to deterministic decide activity tests; the retry under one claim is rewritten as a host workflow test; the memory stays an engine test | 5 |
| `test/escalation-causes.test.mjs` | The failure class recorded at each L2 escalation site | moved to deterministic decide and writes activity tests | 5 |
| `test/escalation-loop-host.test.mjs` (host) | Escalation roles through real L1 dispatches under one claim | rewritten as a host workflow test | 5 |
| `test/facts-pull.test.mjs` | The pull over L2's facts call, and card answers settled at the pull | split: the pull stays an engine test; per-card outcomes are rewritten as host workflow tests | 5 |
| `test/failed-maker.test.mjs` | Failed-maker memory across releases and polls, through L1, L2 and L3 | split: the memory stays an engine test; the maker's settle paths are rewritten as host workflow tests | 5 |
| `test/forge-read.test.mjs` | The forge adapter's read side; one pull over failing card reads | kept; the pull case stays an engine test | 5 |
| `test/hold-close-verbs.test.mjs` (host) | `rigger once` and `rigger run` through the bin on a held card | rewritten as a host workflow test through the Temporal engine | 5 |
| `test/hold-close.test.mjs` | One closer and one `admission.close` per held card, at the maker's and judges' asks | kept as an engine test, the hold arriving from `decide` at the decision, before the claim's result. Its two cases requiring the closer to exist before the outstanding judge is released keep that order | 5 |
| `test/hold-notice-loop.test.mjs` | L2's notice calls for a hold's closer, renames and the calls at a trigger | kept as an engine test | 5 |
| `test/judge-dispatch.test.mjs` | A card's judges under one claim: directories, steps, concurrency and how a judge ends | rewritten as a host workflow test; directory and dispatch cases move to deterministic dispatch activity tests. v0's judge settle and panel tests, in `test/judge-dispatch.test.mjs` and `test/judge-answer.test.mjs`, carry over to the Temporal path with #1602 | 5 |
| `test/judge-world.mjs` | Helper: the judge harness wired into a loop | rewritten as a workflow test helper | 5 |
| `test/kept-output.test.mjs` | Local retention of role CLI output under its dispatch id | moved to a deterministic dispatch activity test | 5 |
| `test/lane.test.mjs` | The repo lane: merge claims with no slot, merge events, merges one at a time | split: merge outcomes move to deterministic merge activity tests; one at a time is rewritten as a host workflow test on the `rigger-merge` worker; the claim with no slot stays an engine test. Its cases where re-reading the card changes the action (changed mergeability answers `continue`, a moved head answers `judge`) and record `merge.end` `not merged` with no dispatch are kept, rewritten as host workflow tests of a merge claim whose known answer is other than its target. Four target cases are kept as workflow proof: the unchanged target merges; a first read after admission that is unknown, followed by the wait `R-SCHED-26` requires, after which the original target merges; a different head on the same pull request, and a different pull request at the same head, each end `not merged` with no merge call and no dispatch | 5 |
| `test/loop-admission-observer.mjs` | Helper: imports `loop.mjs` with its admission observed | kept as an engine test helper | 5 |
| `test/loop-world.mjs` | Helper: the board, L2, a stand-in maker and a sink wired into a loop | split: the engine harness is kept; the maker half is rewritten as a workflow test helper | 5 |
| `test/loop.test.mjs` | The whole loop: N, claims before any await, refills, failures, set-asides and clock triggers | split: engine cases kept; per-card cases rewritten as host workflow tests (card 5); clock arming, catch-up and recovery cases removed, and the firing cases rewritten as tests of the firing activity and the trigger decision (card 6) | 5, 6 |
| `test/maker-dispatch.test.mjs` (host) | The maker's dispatch through L1: start event, environment, refusals, outcome | moved to a dispatch activity test, host tier since it runs real processes | 5 |
| `test/maker-git.test.mjs` | The maker-only git directory handoff through L1 and the provider adapters | moved to a deterministic dispatch activity test | 5 |
| `test/merge-decided.test.mjs` | L2's merge decision event at the lane boundary | moved to a deterministic merge activity test | 5 |
| `test/mid-dispatch-engine.mjs` | Helper: a stand-in Rigger killed mid-dispatch, for the restart-kill test | rewritten as a worker running the dispatch activity, for a host workflow test | 5 |
| `test/owner-turn.test.mjs` | Owner-last routing and report counts through L2 and L3 | moved to a deterministic decide activity test | 5 |
| `test/printable-closer.test.mjs` | Unreadable admission entries handed up as data, and printed by `once.mjs` | kept as an engine test | 5 |
| `test/private-free-policy.test.mjs` | The private-Free refusal through L0, L2 and one pull | split: L0 and L2 cases are untouched; the pull case stays an engine test | 5 |
| `test/process-fixtures.mjs` | Helper: real-process fixtures, one of which builds a sign-loop world | the sign-loop fixture follows `test/sign-refusal.test.mjs` | 5 |
| `test/provider-claude-live.test.mjs` (host) | A gated live `claude` session, one case through an L3 role dispatch | the role dispatch case moves to a dispatch activity test, host tier and gated as now | 5 |
| `test/pull-outcomes.test.mjs` | A single pull reporting every claimed card's outcome | kept as an engine test, outcomes coming from each workflow's result | 5 |
| `test/report.test.mjs` | `rigger report` over real event streams | kept; its fixture that builds streams through `loop` is rewritten as a host workflow test | 5 |
| `test/retry.test.mjs` | An attempt tried once more in a fresh workspace when anything before the maker fails | split: L2's retry decision moves to a deterministic decide activity test; the attempt again is rewritten as a host workflow test | 5 |
| `test/set-aside-memory.test.mjs` | A run's set-aside memory: when a read ends a skip, and line-moved stops | kept as an engine test | 5 |
| `test/sign-refusal.test.mjs` | Process signs refusing later dispatches and stopping claims | split: stopping claims stays an engine test; refusing a dispatch moves to a dispatch activity test | 5 |
| `test/step-engine.mjs` | Helper: a stand-in Rigger dispatching one required step | rewritten as a worker running the dispatch activity, for a host workflow test | 5 |
| `test/write-made-callers.test.mjs` | L2's column changes and the lane given a write marked made | moved to deterministic writes and merge activity tests | 5 |
