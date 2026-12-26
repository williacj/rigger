<!-- ABOUTME: Journal for card #2089, slice 5a2: what keeping a panel's escalation, a decided hold and a routed role's usage-limit hold through a failure beside each taught. -->

# #2089: a panel keeps its decision through a failure beside it

## Branch and route

- Branch `rigger-2089`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names.
- Kind `change`, no `maker:codex` label: the maker is `engineer` on `claude`, so the change kind's
  judges are `reviewer` and `architect`, each on `codex`.

## The panel asks L2 before it reports anything

`panel()` in `src/scheduling/workflows.mjs` awaited the hold notice and threw a rejected peer
before it asked L2 for the panel decision. An escalation L2 had already answered for another
judge was lost, and no event was left for a later claim to retry it. Under the architect's ruling
on this card the workflow now asks `decide` once every try has settled, writes an escalation, then
the hold notice, and only then throws the first failure it kept: a peer's rejection, a failed
decision, a failed escalation write or a failed notice, a cancellation first, all ahead of the
start-to-close failure. L2 still makes the decision; the workflow only sets the order.

## A refused record no longer leaves a decided hold open

`decide` recorded `decide.answered` and closed admission after it. Where the sink refused the
record, L2 had already recorded `attempt.decided` as hold, but admission stayed open.
`answeredHolding` closes admission whether or not the record was refused, for `decide`'s hold and
for the panel's. Where both fail, the refused record stays the failure the run reports, typed
event-refused, and the close's failure goes to the worker's log: round 1's `finally` let the
close's rejection replace it. The search for the class covered every admission close in
`src/scheduling/activities.mjs`; `unmadeJudge`'s close is not an instance, because L2's own halt
there means no hold was recorded.

## A routed role's usage limit closes admission in its settle

`settleRole` now hands the outcome to L2's `usageLimitAnswer` first, and `closed` writes
`limitReason`'s reason for such a hold, naming the provider and the reset time. The settle then
goes on, so the card still reaches the owner as row E5 has it.

The first cut awaited the close before the settle. The pre-round-1 attacker showed that a close
that failed then failed `settleRole`, leaving the card in Coding where the base had sent it to the
owner. As v0's `limited` has it, the settle now goes on whatever became of the hold: the close's
failure is written to the worker's log, `settleRole` answers `held` beside its outcome, and
`escalated()` fails the run with a typed failure once the settle and the escalation it answered
are written.

Round 1's judges found two faults in that. The hold gave no notice, where L2's hold does, so
`escalated()` now runs the `holdNotice` activity for a saved closer after the escalation, which
opens and places the status issue or comments on the open one with the limit's reason. A notice
that fails is kept and thrown after the escalation, as `panel()` keeps it. And a closer saved but
whose `admission.close` record the sink refused was reported as not saved. `held` now answers one
of `HELD`'s four values: `closed`, `unrecorded` (the closer saved, its record refused: the notice
is still given, and the run fails typed event-refused, as `loop.mjs`'s close does), `unsaved` and
`unknown` (each failing the run typed activity-failed, with no notice for a closer that may not
exist). The same hold is missing from
`settleMaker` and `settleJudge`; ruling 5 gives that to a later card, which extends `limitHeld`.

## Round 2: a saved hold has its notice whatever fails after it

Round 2's judges found that a saved hold could still go without its notice, and that a refused
record could be hidden. A decided hold whose `decide.answered` was refused saved its closer, then
failed `decide` before the workflow reached its notice step. A routed role's usage-limit hold
saved its closer and then lost the notice when the settle's later forge read failed. Where both
the close's record and the notice failed, the notice's failure was reported, not the earlier
refused record.

The hold's notice is now made once per hold, by whichever step asks first, and a later ask
answers the same outcome or failure. `answeredHolding` asks for it when the decision record or the
close failed after the closer was saved, as v0's `closing` does, and still reports the first
failure. `settleRole` asks for it before it reads the forge. `holdNotice` asks for it otherwise.
`escalated()` puts a hold that did not stand ahead of what failed after it, so a refused
`admission.close` record stays event-refused. A closer saved beside a refused `admission.close`
record is itself typed event-refused (`R-RECORD-9`); before, it was reported as a failed step
where `decide`'s or a judge's hold ended on it.

`unmadeJudge`'s close is not an instance: the H1 case added for it passed before the fix, because
the panel's decision closes the same hold, and `answeredHolding` gives its notice when that close
fails. Receipt N1 shows the H1 case reading that path.

Each round-2 receipt is `npm run mutation:receipt` at `223f05cb`, `--test test/card-workflow-host.test.mjs`,
under the same guards as the table below.

| Row | Source | Change | Pattern | Tests (unmutated, mutant, restored) | Status | Failed assertions |
|---|---|---|---|---|---|---|
| N1 | `src/scheduling/activities.mjs` | no notice from `answeredHolding` | `^H1 and H2` | 6, 6, 6 | killed | "notice given of the saved hold" in the H1 case and all three H2 cases |
| N2 | `src/scheduling/activities.mjs` | no notice before `settleRole` reads the forge | `^R1:` | 8, 8, 8 | killed | the failed-read case, "notice given of the saved hold, the read failing after it" |
| N3 | `src/scheduling/workflows.mjs` | `escalated()` throws its last failure, not its first | `^R1:` | 8, 8, 8 | killed | the both-refused case, "reporting the earlier refused record, not the notice" |
| N4 | `src/scheduling/activities.mjs` | a refused `admission.close` record not typed event-refused | `^H1 and H2` | 6, 6, 6 | killed | "notice given of the saved hold" in the H1 case and both H2 cases refusing the close's record |

## Round 3: the decided hold's notice is a Writes step after `decide`

Round 3's architect found that round 2's fix gave a decided hold its notice inside `decide` where
its decision or close record was refused. That ran the forge write under `decide`'s deadline and
left no `holdNotice` step in the run's history, where `ARCHITECTURE.md` says `decide` sends no
status notice and the hold's notice runs afterwards as a Writes activity. `decide` still closes
admission at the decision. Failing after the hold's closer was saved, it now marks its failure
with `HOLD_SAVED` (`src/scheduling/failures.mjs`). The workflow's `deciding` and `panel()` then
run `holdNotice` before the failure leaves, and the failure stays event-refused. Every H2 case now
asserts exactly one `holdNotice` step, after the last `decide`.

The PM narrowed the card after round 3. Two findings went to #2109: a judge's hold whose close
record was refused, beside a peer's escalation, and a refused close record hidden by R1's failed
settle read. This card leaves both as they stand.

Of the two cheap non-blocking notes, `escalated()`'s comment is fixed: it now says the R1 notice
comes from the settle, before its read. `src/scheduling/failures.mjs` is outside the card's "Lands
in", so its list of refused events is left as main has it, and the `HOLD_SAVED` mark sits beside
`TOOK` in `activities.mjs`. The workflow cannot load that module, so it reads the mark with its
own `holdSaved`, which H2 checks against the activities' constant.

Each round-3 receipt is `npm run mutation:receipt` at `cf5b3c76`, before the mark moved out of `failures.mjs` in `2f26e80b` with no change of behaviour, `--test test/card-workflow-host.test.mjs`,
pattern `^H1 and H2`, under the same guards as the table below.

| Row | Source | Change | Tests (unmutated, mutant, restored) | Status | Failed assertions |
|---|---|---|---|---|---|
| W1 | `src/scheduling/workflows.mjs` | `deciding` gives no notice after a failed `decide` | 6, 6, 6 | killed | "notice given of the saved hold" in all three H2 cases |
| W2 | `src/scheduling/activities.mjs` | the failure not marked `HOLD_SAVED` | 6, 6, 6 | killed | the same, and the H1 case refusing the close's record |

## Merging #2042's result columns

#2042 made each card-workflow result name as `to` the column it left the card in, and gave
`escalated()` the claim's `placed`. Both met this card's changes in two places. In `escalated()`,
the answer is #2042's, `{ ...decision, ...placed, outcome, ...moved(...) }`, from the settle or the
owner's escalation, and this card's kept failures, hold notice and `held` failure follow it before
the answer is returned. In `decide`, the result keeps #2042's `withheld` and is written through
`answeredHolding`. A run that fails after the owner's escalation still has that escalation's
completed `escalate` activity in its history, so the production claims' `lastPlaced` names the
owner's column. R1's three rejected cases now read their run through `cardClaims` and assert it.

Receipt L, `npm run mutation:receipt` at `5f849973`, drops `escalate` from `lastPlaced`'s list in
`src/scheduling/claims.mjs`, pattern `^R1:`: 6, 6, 6 tests, killed, all three rejected cases
failing "the failed run names the owner's column as the card's". The anchor was found once, and
the source's hash equalled its preimage before and after.

## The world now records each forge call whole

`test/workers-world.mjs` kept only a call's first four arguments, so row C could count the refused
retry's POST but never read what it posted (`R-CARD-44`). The recorder now keeps the call's body.
Its search, the forge-call recorders in that file, has one hit, line 78, now fixed.

## The defect each added test catches

| Test | Defect it catches |
|---|---|
| P1 to P3, P1 | A rejected peer ends the run before the second failure's escalation is written; a later claim then dispatches the judge again. |
| P1 to P3, P2 | The same, where the second failure is a heartbeat timeout the Service reports. |
| P1 to P3, P3 | The same, where it is a start-to-close timeout and the peer's `judge.failed` is refused, so the start-to-close failure must still come after the escalation. |
| H1 and H2, H1 | A failed hold notice ends the run before another judge's directory refusal escalates. |
| H1 and H2, H2 | A refused `decide.answered` leaves L2's decided hold without admission closed. |
| H1 and H2, the hold's `admission.close` record refused as well | The close's rejection replaces the refused decision record as the run's failure. |
| R1, the closer saved, no status issue open | A routed role stopped at its provider's usage limit leaves admission open, or its hold gives no notice. |
| R1, the closer saved, a status issue already open | The hold's notice opens a second status issue, or none, rather than commenting on the open one. |
| R1, the closer saved, its notice refused | A failed notice stops the card reaching the owner, or the run returns as though the notice was given. |
| R1, the closer saved, its admission.close record refused | A saved closer is reported as not saved, or its notice is skipped. |
| R1, the closer saved, its admission.close record and its notice refused | The notice's failure hides the earlier refused record. |
| R1, the closer saved, the role's settle then failing to read the card's comments | A read failing after the closer was saved leaves the hold without its notice. |
| H2, both cases, their added notice lines | A refused decision record or close record ends the run before the saved hold's notice. |
| H2, only the hold's `admission.close` record refused | The same, and the refused record reported as a failed step. |
| H1, a judge never started twice, its hold's `admission.close` record refused | A judge's saved hold goes without notice where its close's record is refused. |
| R1, the admission record refusing the closer | A close that fails stops the role's settle, so the card stays in Coding; or the run returns as though the hold stood. |
| #1663 row C, its added lines | The refused retry posts a body other than the escalation's category and reason. |

P2 and P3 share P1's fix but not its route: each reaches the panel through `dispatched`'s timeout
settle rather than an ordinary return, which P1 does not exercise.

## Mutation receipts

Each is `npm run mutation:receipt` at `b863c5ed`, `--test test/card-workflow-host.test.mjs`, in
its own disposable tree: anchor found as often as expected, the replacement in the diff, the same
test count unmutated, mutant and restored, and the source's hash after the run equal to its
preimage. A `killed` row removes the behaviour; a `survived` row keeps every behaviour and
changes a fact the named tests read. F1, F2 and F3 are round 1's findings.

| Row | Source | Change | Pattern | Tests (unmutated, mutant, restored) | Status | Failed assertions |
|---|---|---|---|---|---|---|
| P1 | `src/scheduling/workflows.mjs` | throw a peer's rejection before `decide` | `^P1 to P3` | 4, 4, 4 | killed | P1, P2 and P3 each "escalated once" |
| H1 | `src/scheduling/workflows.mjs` | the hold notice before `decide`, as the base had it | `^H1 and H2` | 4, 4, 4 | killed | H1 "the refusal escalated" |
| H2 | `src/scheduling/activities.mjs` | no close where the decision record was refused | `^H1 and H2` | 4, 4, 4 | killed | H2 "admission closed"; H2's second case "the hold stands, its closer saved" |
| F3 | `src/scheduling/activities.mjs` | the close's failure thrown over the refused record, as round 1's `finally` had it | `^H1 and H2` | 4, 4, 4 | killed | H2's second case "with an event-refused failure, the decision's" (activity-failed instead) |
| R1 | `src/scheduling/activities.mjs` | the close's failure thrown out of the settle | `^R1:` | 6, 6, 6 | killed | "the card sent to the owner", in the refused-record and not-saved cases |
| R1c | `src/scheduling/activities.mjs` | the usage-limit close skipped | `^R1:` | 6, 6, 6 | killed | all five cases, among them "admission closed" and "the premise: the closer saved" |
| R1r | `src/scheduling/workflows.mjs` | a hold that did not stand never reported | `^R1:` | 6, 6, 6 | killed | "the claim's run ends rejected"; "the claim's run reports the closer not saved" |
| F1 | `src/scheduling/workflows.mjs` | no notice of a usage-limit hold | `^R1:` | 6, 6, 6 | killed | "a status issue opened for the hold"; "the open status issue told of the hold"; "notice.failed recorded"; "notice given of the saved closer" |
| F2 | `src/scheduling/activities.mjs` | a saved closer with its record refused answered as not saved | `^R1:` | 6, 6, 6 | killed | "notice given of the saved closer" |
| C | `src/workflow/transitions.mjs` | post `unrelated` once the record holds two escalations | `^#1663 rows A` | 6, 6, 6 | killed | C "the refused retry's comment names the escalation's category"; A, E and F "the escalation's comment, naming its reason" |
| S1 | `src/scheduling/activities.mjs` | hold reason reworded | `^H1 and H2` | 4, 4, 4 | survived | none |
| S2 | `src/workflow/judges.mjs` | "failed twice at head" reworded, both places | `^P1 to P3` | 4, 4, 4 | survived | none |
| S3 | `src/workflow/status-issue.mjs` | usage-limit reason reworded | `^R1:` | 6, 6, 6 | survived | none |

H1 reads no fact S1 changes beyond the closer count; its refusal text is the fixture's own. R1
reads the failure's type, and the provider and reset time in the closer and the notice, which S3
keeps. Row C's added lines read the posted body. No rewording of that body survives, because the
subtest's existing lines match the comment's opening sentence, which the round-3 reviewer named as
non-blocking.

## Proof against the base

`npm run proof:diff -- test/card-workflow-host.test.mjs` at head `223f05cb`, base `af019904` (main
as this branch last merged it), 118 tests on each side. 15 fail at the base and pass at the head
("proves"): P1, P2, P3, both H1 cases, all three H2 cases and all seven R1 cases. Their three
parents report no verdict at the base, a subtest's failure not being an assertion of their own.
Row C passes at both, as a test fault's fix does: the base's code already posted the right body,
which the base's recorder could not show. Its red was run by restoring the recorder's
`args.slice(0, 4)`, which failed C with the body `undefined`, and the C receipt above shows the
added lines catch a wrong body. The other 99 pass at both.

## Searches for each fault class

Each was run at `b863c5ed`, the code head this branch's later commits leave unchanged under `src/`
and in the fixtures.

- A failure ending the card workflow before a decision L2 already made is written:
  `git grep -n "throw " -- src/scheduling/workflows.mjs`. Hits 38, 39, 57, 63, 64, 66 (`typed` and
  `act`, which carry a failure or a cancellation and hold no decision), 89, 92, 99 (`dispatched`, one
  dispatch with no peer), 172, 181, 182 (`panel`, the fix) and 213 (`escalated()`, thrown after the
  escalation and the notice are written, the fix). No other instance; the routed role's
  start-to-close at 99 is the round-3 reviewer's non-blocking observation, which ends no decision.
- A refused record skipping a hold's admission close:
  `git grep -n "closed(card\|closeHold(" -- src/scheduling/activities.mjs`. Hits 336
  (`unmadeJudge`: L2's halt means no hold was recorded, so not an instance), 466 (`limitHeld`), 634
  (`answeredHolding`, the fix) and 693 (`closeHold`'s definition).
- A dispatch's settle with no usage-limit hold:
  `git grep -n "usageLimitAnswer\|limitHeld(" -- src/scheduling/activities.mjs src/scheduling/workflows.mjs`.
  Hits 24 (the import), 457 and 463 (`limitHeld`) and 748 (`settleRole`). `settleMaker` and
  `settleJudge` have none: outside instances, which the architect's ruling 5 gives to a later card
  for makers and judges on the card workflow.
- A saved hold that gives no notice (round 1, F1):
  `git grep -n "holdNotice" -- src/scheduling/workflows.mjs`. Hits 11 (the step list), 178
  (`panel`), 211 (`escalated()`, the fix) and 250 (`decide`'s hold). The close at `unmadeJudge`
  records no hold, so needs no notice.
- A saved closer reported as not saved (round 1, F2): the close sites above that catch a close's
  failure and answer what became of it. At `b863c5ed` only 466 (`limitHeld`, the fix) did; 336 and
  634 passed the admission record's own failure on untyped, which round 2 corrected: `closed()`
  now types it event-refused for every site.
- A saved hold whose step fails before its notice (round 2): `git grep -n "closed(card\|closeHold(\|notified(card)\|saved(card)" -- src/scheduling/activities.mjs`
  at `223f05cb`. Hits 355 (`unmadeJudge`, not an instance, as above), 489 (`limitHeld`, its
  notice at 794 in `settleRole`, the fix), 677 and 681 (`answeredHolding`, the fix), 737
  (`closeHold`'s definition) and 757 (`holdNotice`).
- An earlier refusal hidden by a later failure (round 2): `git grep -n "firstOf(failures)" -- src/scheduling/workflows.mjs`
  at `223f05cb`. Hits 181 (`panel`, whose failures are its tries', then its decision's, its
  escalation's and its notice's, in the order they happened, so not an instance) and 218
  (`escalated()`, the fix).
- A later failure replacing an earlier typed one (round 1, F3):
  `git grep -n "finally" -- src/scheduling/activities.mjs src/scheduling/workflows.mjs`. Hits 865,
  1088, 1104 and 1292, each a synchronous cleanup (a heartbeat stop, a flag, a listener and fence
  removal, a promise resolve) that cannot throw, so none is an instance. `answeredHolding`, which
  round 1 wrote with a `finally`, now has none.
- The test fault `R-CARD-44` names, the forge-call recorders in `test/workers-world.mjs`:
  `git grep -n "calls.jsonl" -- test/workers-world.mjs`. Hits 52 (its doc), 78 (the recorder, now
  keeping the whole call) and 132 (the reader). Line 78 is the only recorder.

## Test lines changed under the card's grants

- `test/workers-world.mjs:78`, the forge-call recorder, keeps the whole call.
- `test/workers-process.mjs`, the event-refusal matcher, also matches a rule's `action`, and the
  role double gains a branch for a role whose `<role>.limited` file the test wrote. That branch
  prints Claude Code's `rate_limit_event` refusing the session, as card #2005 recorded it and
  `test/usage-limit.test.mjs` holds it, exits 1, and is read with the provider adapter's own
  `usageLimit`. Two lines of the fixture's option list document both.
- Row C's subtest in `test/card-workflow-host.test.mjs` gains lines and changes none.
- `test/workers-process.mjs` gains `refusesRead`, which refuses one forge read matching a pattern
  once a named role was dispatched, for R1's failed-read case. `D33` rule 3.1 reaches it: R1 is a
  test the card's acceptance names, and this is a fixture it loads. The option's parameter is
  added to `run`'s list, its check to `before`, and one doc bullet.
