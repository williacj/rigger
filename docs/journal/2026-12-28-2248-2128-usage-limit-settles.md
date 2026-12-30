ABOUTME: Card 2128: a maker or a judge its provider stops at a usage limit closes admission in its settle on the card
workflow, the run's choices over what the settle answers in card-steps.mjs, and the two live executions D45 admits.

# 2128: a maker's or a judge's usage limit closes admission on the card workflow

- **Branch:** `rigger-2128`, from `0cfdc43b`, by `rigger.config.mjs`'s topic rule `rigger-{number}`.
- **Route:** kind `change` (label `type:change`, no `maker:codex` label), so the maker is `engineer` on its
  config provider, Claude, and the judges are `reviewer` and `architect`, each mapped from Claude to Codex
  by the kind's `provider` table: a Claude maker, Codex judges.

## What changed

- `src/scheduling/activities.mjs`: `limitSettled` closes admission through `limitHeld`, gives a saved or
  unrecorded hold its notice, logging a notice that fails, and answers `{ held }` or nothing. `settleRole`
  now calls it in place of its own copy; `settleMaker` calls it first, before `maker(...)` and
  `l2.settled`, only where this run holds the maker's outcome; `settleJudge` calls it once L1's outcome
  is awaited and before `concluded`. Each answers `held` beside its outcome.
- `src/scheduling/card-steps.mjs`:
  - P7, `noticeOwed`: a notice is also owed where any judge's settle answered `closed` or `unrecorded`.
  - P6, `panelNext`: a judge's hold not whole is kept first among the failures, with the type and
    wording `unheldFailure` gives it (`event-refused` for `unrecorded`, `activity-failed` for `unknown`
    and `unsaved`); a failed notice is kept only where a hold other than a limit's owed it, so a notice
    owed only for a limit ends the run as it would with no limit.
  - S3 and S4, `dispatchingNext`: after the maker's settle answers `closed` or `unrecorded`, the step
    `limitNotice` (the `holdNotice` activity), whose failure fails nothing; then the step `settledNext`
    names. Where the maker's hold did not stand whole, every return point of the run throws that hold's
    failure instead, and a failed step's failure comes after it unless it is a cancellation.
  - P4 needs no source change: a try answers its settle's answer whole, `held` included; its test
    proves it.
  - `endedTry`: the try a judge's dispatch answers after the Service ended it by a timeout, the settle's
    `outcome` and `held` beside `ended`. This is the architect's ruling R2 on #2109
    (2109#issuecomment-8174400750). A limited judge whose dispatch timed out passes through that
    branch, so this card built the function rather than let `held` drop there; #2109 uses it.
  - `unheldFailure` takes whose hold it was, so the routed role's wording is unchanged and a maker's and
    a judge's name them.
- `src/scheduling/workflows.mjs`: passes `card` to `panelNext` and `dispatchingNext`, schedules
  `limitNotice` as `holdNotice`, and returns `endedTry`'s answer in the settle-after-timeout branch.

- `ARCHITECTURE.md`, "Budgets": L3's row to 3,160 and the package total to 15,510, with the paragraph
  "The budget" pins, on the owner's ruling at 2128#issuecomment-8185916330. #2130 had not merged, so
  the package row is 100 above 15,410. `npm run budget:package` at `8e4f8f6a`: 15299 against 15510.

#2109 landed first, so this card reconciles with it; see "Reconciling with #2109".

## Tests and the defect each catches

Every test below is new; no existing line under `test/` changes (`git diff -U0 0cfdc43b -- test/` removes
no line). `test/activities-world.mjs` gains `noticeQueue`, the engine's notice queue driving L2's own
notice on the closer L3 hands it, as `notify` in `src/scheduling/loop.mjs` does. `test/card-steps.test.mjs`
gains `limitedRun`, `dispatchingRun` for card #12, since `dispatchingRun` names no card and its line is
not this card's to change.

Deterministic, `test/card-steps.test.mjs` (no `// proves`, as the file's header says of its rows):

| Test | Acceptance | Defect it catches |
|---|---|---|
| P4, a usage limit | judge cells of "The run" (the try's answer) | a try that drops `held` or rejects, whether settled after its dispatch or after the Service ended it |
| P7, a usage limit | judge cells, notice owed | a limit's saved hold given no notice, or a notice owed for one not saved |
| P6, a usage limit: a panel ... | judge cells of "The run", every row | a hold not whole not reported, not first, a limit-only notice's failure failing the run, or its cancellation dropped |
| P6, a usage limit: a cancellation kept ... | judge cells | a hold not whole reported ahead of a cancellation |
| S3 and S4, a usage limit: the maker's settle ... | maker cells of "The run", every row | no notice after the settle, a hold not whole not failing the run where it would return, or a cancelled notice dropped |
| S3 and S4, a usage limit: the maker's hold not whole ... | maker cells | a later step's failure reported ahead of the hold's, or the hold's ahead of a cancellation |
| P3, a usage limit | R2 on #2109 | the settle-after-timeout branch dropping `held` |

Deterministic, `test/dispatch-activities.test.mjs`, the settle activities under Temporal's
`MockActivityEnvironment` over `test/activities-world.mjs`'s world, L1's dispatch doubled with the
results `limitedBy` in `src/execution/run.mjs` leaves (sources named at each double):

| Test | Acceptance item | Defect it catches |
|---|---|---|
| ... the closer's reason naming the provider and the time ... (`R-FAIL-9`) | 1 | a maker's or a judge's settle reading no limit, or a reason without the provider or the time |
| ... close no admission for any row of R-FAIL-9 whose scope is out (`R-FAIL-9`) | 2 | a close for a dispatch L1 did not take as limited |
| given admission closed by another card's hold ... (`R-FAIL-9`, `R-SCHED-25`) | 3 | no closer of the card's own, a second one under the claim, or the open status issue not told |
| two judges of one panel ... (`R-FAIL-9`) | 4 | a closer per judge, in either order |
| ... before L2's first forge read for the settle | 5 | the close after `l2.settled` or `judgeSettle`'s facts read |
| a judge's settle of a dispatch the Service ended by a timeout ... (`R-FAIL-9`) | 6 | a timed-out judge's limit read by nothing |
| ... no judge.failed recorded for it (`R-LOOP-50`) | 7 | a limit counted as a judge's failure |
| ... go on and answer what became of the hold ... | 8 | a hold not whole or a failed notice rejecting the settle, or a failure not logged |

The test of item 5 and the failure-cell test of item 8 claim no requirement: each proves where the settle
closes, or what it answers, which `R-FAIL-9` reaches only through the tests that claim it; the receipts
below show each discriminates.

## Live executions (`D45` rule 3)

Two, each admitted under `D45` rule 3, in `test/card-workflow-host.test.mjs`:

| Execution | Rule 3.1, its layer and claim | Rule 3.2, its new sequence | Rule 3.3 | Rule 3.4 |
|---|---|---|---|---|
| L1, a maker stopped at a usage limit (`limit-maker`) | integration: the workflow schedules the hold's notice after the maker's settle, through a real dispatch, the adapter's read and the Service | `settleMaker` followed by `holdNotice`, which no execution in the file records | no test in the file runs a limited maker; it starts its own | waits out no deadline |
| L2, a judge stopped at a usage limit while a peer still runs (`limit-judge`) | integration: the Service runs one judge's `settleJudge` while the other judge's `dispatchRole` is still open | the limited judge's `settleJudge` completing before the peer's `dispatchRole`, then the limit's `holdNotice` after `decide`; no execution in the file records it | no test in the file runs a limited judge; it starts its own | waits out no deadline: the peer's preparation waits on a file the test writes |

What only the Service shows: the activity order a real worker and the Service record for the maker's
settle and the notice, and a judge's settle scheduled as its own dispatch ends rather than after the
panel's. Each observes, from the same execution, that the history holds neither the provider's name nor
the reset time, in either the CLI's or Rigger's form (rule 3.3): `keepsNoLimit` encodes the history as
the Service stores it and searches the bytes. Both were red at the base: L1's steps ended
`...,dispatchRole,settleMaker` with no notice, and L2 waited its whole bound for a closer.

Rule 3.5, the file's elapsed time, measured on one host through `test/suite.sh --host
test/card-workflow-host.test.mjs` timed by the shell's `date +%s`, base and head run one after the
other in one suite-slot hold. At the merge base `09007839`, 135 s, 81 tests passing, with a one-minute
load of 3.91 at its end. At `14005cda`, whose code and tests the head carries unchanged, 136 s, 83
tests passing, with a load of 4.07 at its end. Two earlier pairs are superseded by later merges of
`main`: `2a2c6c44` at 137 s against `8e4f8f6a` at 134 s, and `0cfdc43b` at 134 s against `46ae28e0`
at 138 s.

## Mutation receipts

Each is `npm run mutation:receipt`, run through the suite slot, its anchor found once as expected, the
source restored byte-exact by its hashes. Receipts at `46ae28e0` unless they say `0fd7af7d`, whose only
change is `reported` in `test/card-steps.test.mjs` asserting a throw before it reads the failure. The
receipts are kept outside the tree, since each holds the host's temporary paths; this table carries
their fields.

| Receipt | Source, what the mutation does | Test run | Status | Failing, on |
|---|---|---|---|---|
| p7 | `card-steps.mjs`: `noticeOwed` drops the limit's clause, so no notice is owed for a saved limit | P7, a usage limit | killed | "decision move, a try held false, limit closed on try 0" |
| p6-unheld (`0fd7af7d`) | `card-steps.mjs`: `panelNext` keeps no hold not whole, so the panel returns | P6, a usage limit: a panel | killed | "the run ends rejected, not {"step":"return",...}" |
| p6-notice | `card-steps.mjs`: a failed notice is kept whatever owed it | P6, a usage limit: a panel | killed | "... decided move, notice fails true ..." |
| s3-notice | `card-steps.mjs`: no `limitNotice` after the maker's settle | S3 and S4, the maker's settle | killed | "held closed, outcome review, notice fails false: the steps" |
| s4-unheld (`0fd7af7d`) | `card-steps.mjs`: `dispatchingNext` never throws the maker's hold not whole | S3 and S4, a usage limit | killed, 2 tests | "the run ends rejected, not ..."; "the hold's failure ahead of the escalation's" |
| s4-order | `card-steps.mjs`: a later step's failure kept ahead of the hold's | S3 and S4, the maker's hold not whole | killed | "the hold's failure ahead of the escalation's" |
| p3-ended | `card-steps.mjs`: `endedTry` drops `held` | P3, a usage limit | killed | "held closed, ended HEARTBEAT, outcome ran" |
| maker-close | `activities.mjs`: `settleMaker` reads no limit | the file's usage-limit tests | killed, 10 | "the settle answers the hold: {"outcome":"set-aside"}" |
| judge-close | `activities.mjs`: `settleJudge` reads no limit | the file's usage-limit tests | killed, 14 | "the settle answers the hold: {"outcome":"ran"}" |
| judge-order | `activities.mjs`: `settleJudge` concludes, reading the forge, before it closes | before L2's first forge read | killed | "a judge: closed before the first read" |
| out-rows | `activities.mjs`: `limitSettled` takes every dispatch but a clean zero exit as limited | whose scope is out | killed, 7 | "no closer linked for the dispatch" |
| notice | `activities.mjs`: `limitSettled` gives no notice | the file's usage-limit tests | killed, 4 | "the open status issue told"; "the worker's log told" |
| one-closer | `activities.mjs`: `closed` closes for every hold of a run | link one closer, another card's hold | killed, 4 | "one closer linked for the card"; "and links no closer of its own" |
| loop50 | `judges.mjs`: a judge's limit counts as its failure | no judge.failed | killed | "no judge.failed" |
| host-notice | `workflows.mjs`: `limitNotice` schedules nothing | L1 and L2 | killed, L1 | "the settle followed by the hold's notice: ...settleMaker" |
| p3-survived (`0fd7af7d`) | `card-steps.mjs`: `endedTry`'s keys in another order, which no caller reads | all of `test/card-steps.test.mjs` | survived, 26 passing | none: it fixes no fact a test reads |
| settle-survived | `activities.mjs`: `limitSettled` answers `{ held: held }`, the same object | the file's usage-limit and out-row tests | survived, 30 passing | none |
| host-survived | the same as settle-survived | L1 and L2 | survived, 2 passing | none |
| later-run (`ade52345`) | `activities.mjs`: `closed()`'s guard `holds.get(card) === undefined`, so a later run's claim answers an earlier run's closer | given admission closed by another card's hold | killed | "the later run links a closer of its own" |
| p6-cancel (`ade52345`) | `card-steps.mjs`: `panelNext` keeps a failed notice only where `holdOwed` says | P6, a usage limit | killed | "held closed, both false, a judge failed false, decided move, notice cancelled, ended false: the notice's cancellation" |
| s3-cancel (`ade52345`) | `card-steps.mjs`: `dispatchingFrom` skips every failed `limitNotice` | S3 and S4, a usage limit | killed | "held closed, outcome review, notice cancelled: the steps" |

Every test this card adds is among those a survived receipt ran, at a commit where its file equals the
head's.

`npm run proof:diff` on `test/dispatch-activities.test.mjs` (base `0cfdc43b`, head `46ae28e0`): 18 of the
added tests fail at the base and pass at the head; three parents report no verdict at the base, their
subtests failing; the out-of-scope rows pass at both, as they should, and the out-rows receipt shows them
discriminate. On `test/card-workflow-host.test.mjs` it reported no verdict at the base for all 83 tests
("cancelled named test"); the base red of L1 and L2 is the run of those two tests against the base's
`src/scheduling/` recorded under "Live executions".

## Round 1: the attacker's findings

The attacker on PR #2185 reported two findings, and the coordinator relayed both to be fixed before round 1.

1. **Item 3's "unless its card already holds one under that claim" was untested** (blocking). The
   item-3 test now goes on into a later run (`runId` `a-later-run`). That run's claim decides, claims,
   dispatches and settles a limited maker, and the test asserts a second closer of the card's own.
   Receipt `later-run` kills `closed()`'s guard turned into `holds.get(card) === undefined`.
2. **A cancelled limit notice was dropped.** `dispatchingFrom` skipped any failed `limitNotice`, and
   `panelNext` kept a failed notice only where `holdOwed` said, so a cancellation of a notice owed
   only for a limit ended the run fulfilled, or with the hold's failure. Each now keeps the notice's
   failure where it is a cancellation, so `firstOf` reports it first, as everywhere else. A cancelled
   run with no limit also ends as the cancellation, so "ends as it would with no limit" holds. The
   S3/S4 and P6 tables gain the cell `cancelled` beside `opened` and `failed` (45 and 720 cases).

The fault class of finding 2 is a step's failure skipped by its step's name without asking whether it is
a cancellation. Searched at `ade52345`:

```text
$ git grep -n -E "failed\((last|noticed|each)\) && .*(!==|step)" -- src/scheduling/
src/scheduling/card-steps.mjs:153:  const failures = [...judged, ...done.filter((each) => failed(each) && each.step !== 'notice')];
src/scheduling/card-steps.mjs:202:  if (failed(last) && !KEPT.includes(last.step)) return { step: 'throw', failure: last.failure };
src/scheduling/card-steps.mjs:351:  if (failed(last) && (last.step !== 'limitNotice' || last.cancellation)) return { step: 'throw', failure: last.failure };
```

Line 153 takes the notice out of `failures` only to add it back, cancellation included, at line 156.
Line 202 is `escalationNext`, which keeps a failed notice in `KEPT` whatever owed it, and `firstOf`
reports a cancellation first, as P8 proves. Line 351 is the fix. No other instance.

The attacker also noted, for whichever of this card and #2109 (PR #2183) lands second, that #2109 defines
`endedTry(settled, ended)` positionally and words its own `held: 'unrecorded'` hold through `unheld` as
a usage limit. Nothing here acts on it; if #2183 merges first, the merge reconciles both.

## Reconciling with #2109

#2109 (PR #2183) merged into `main` first, at `afd0238b`, so `162e1e54` merges `main` at `2a2c6c44` and
adds this card's inputs beside #2109's, as both cards require.

- **`endedTry`.** One function, #2109's positional `endedTry(settled, ended)`. `workflows.mjs` takes
  `main`'s call; this card's P3 test calls it the same way.
- **What tells the two holds apart.** Both put `held: 'unrecorded'` on a judge's try. #2109's comes
  only from `unmadeJudge`, for a judge whose dispatch never started, and that try answers `outcome:
  'held'`. A judge stopped at a usage limit ran, so `concluding` answers it `ran` or `escalate`, never
  `held`. `heldByL2` names that test. `judgeLimit` reads a usage limit only from the other tries, and
  `noticeOwed` and `panelNext` use it. `panelNext` reports #2109's refused record, in #2109's wording,
  only for a try `heldByL2` names.
- **P6's precedence.** A cancellation comes first, as `firstOf` has it. Then come #2109's refused
  record, a judge's usage-limit hold not whole, the judges' failures, a failed `decide` or escalation
  write, and a failed notice, kept where a hold other than a limit's owed it.
- **`settleRole`.** It closes through `limitSettled` and keeps #2109's refused-record failure where the
  settle then fails.
- **Budgets.** `main`'s rows are kept (L0 4,210, L2 2,380), with L3 at 3,160 and the package total at
  15,510, since #2130 (PR #2186) had not merged. #1571's paragraph comes first, then this card's,
  before "#2056 deletes".

#2109's P6 and C3 table is not this card's to change (`D33` rule 3 does not reach it), so the two cards'
inputs are crossed in a new test. "P6, a usage limit beside #2109's refused hold record" takes 180 cases:
#2109's try (ran, held, held with its record refused), each usage-limit hold, both orders, a decided
hold or move, and a notice opened, failed or cancelled. It asserts the refusal is never worded as a
usage limit. `git diff -U0 origin/main -- test/` removes no line.

Receipts at `162e1e54`, guarded as above, the test pattern `P6 and C3|X1 and X2|P7, as|P6, a usage limit`.
The first three add `|beside #2109`. #2109's probes are written again on the reconciled `panelNext`,
whose `reported` became `refused`:

| Probe | Mutation in `card-steps.mjs` | Status | Failing, on |
|---|---|---|---|
| limit-as-refusal-off | `heldByL2` answers false, so #2109's refusal reads as a usage limit | killed, 2 | "P6 and C3 ... tries unrecorded at [null] ..." |
| limit-as-refused | `refused` reads any `held: 'unrecorded'`, so a limit's reads as #2109's | killed, 2 | "P6, a usage limit ... held unrecorded ...: the hold's failure first" |
| refusal-as-limit | `judgeLimit` reads every try | survived | none: equivalent. A try `heldByL2` names with a `held` is #2109's refused one, which is reported first and owes the notice already |
| c3 | no refused record | killed, 3 | "tries unrecorded at [null] ..." |
| solo | a refused record only beside another try | killed | "tries unrecorded at [null] ..." |
| retry | none for a refused retry after `again` | killed | "tries again,unrecorded at [null,0] ..." |
| all | none where every settled try is refused | killed, 2 | "tries unrecorded at [null] ..." |
| t-ended | none where the refused try ended | killed | "tries unrecorded:ended at [null] ..." |
| three | none for three refused beside an ended one | killed | "tries unrecorded,unrecorded,unrecorded:ended ..." |
| u-typed | the typed timeout only where a `ran` try ended | killed | "tries held:ended at [null], decide escalate ... 'return' !== 'throw'" |
| notice | a held try owes its notice only where not ended | killed | "tries held:ended at [null] ..." |

## Merging #2129

#2129 (PR #2184) merged into `main` at `09007839` during round 1, changing `settleMaker`. `14005cda`
merges it: `settleMaker` hands each L2 read #2129's `startBody` and `setAsidePosted`, inside this
card's `settledAfter`. `npm run budget:package` at `14005cda`: 15333 against 15510.

## Round 1 of the judges (PR #2185 at `a761e40b`)

Both Codex judges returned needs revision on items 8, 10, 11 and 13, with three blocking findings
between them. The coordinator relayed all three, and added the reviewer's resume case as a fourth.

1. **A refused `admission.close` was lost behind a later settle failure** (architect B1). Where
   `concluded` or the maker's `l2.settled` failed after the close's record was refused, the settle
   left as that later failure: `activity-failed` for a judge, `maker-work-unreadable` for a maker.
   `settledAfter` now holds the rule `settleRole` already had, for all three settles. Such a settle
   leaves as the refused record, typed `event-refused`, carrying the later failure's message. A
   cancellation leaves as it came. `panelNext` now reports a judge's refused-record failure ahead of
   other judges' failures. The new test drives both roles through the architect's probe and
   hands the result to `panelNext` and `dispatchingNext`. A second test shows a cancellation after
   the refusal still leaves as the cancellation.
2. **A limit after the owner's `resume` left admission open** (reviewer). `closed()` answered a card's
   first close of the run for every later hold. It now answers that close only while it stands, as
   v0's `stands` says: the close failed, admission cannot be read, or its closer is listed. Once
   `resume` removed the closer, the next hold closes admission again. Its hold is new, so `notified`
   gives it a notice of its own. The two-judges test gains the reviewer's resume-between case. That
   case also asserts two notices on two closers.
3. **Item 8 missed "goes on"** (both judges). The failure-cell test now asserts the role's own L2
   settle read among the calls made during the settle: the maker's read of its branch's pull requests,
   and the judge's read of its pull request's comments. Neither `decide` nor a notice makes either.
   The judges' early returns, theirs and the reviewer's, are killed below.
4. **`D45` rule 3.5 timings for the reconciled code** (both judges). See "Live executions".

Fault classes, searched at `8e4f8f6a`:

```text
$ git grep -n "limitSettled(\|closeHold(\|await closed(" -- src/scheduling/
activities.mjs:371 (unmadeJudge's closeHold), 531 (limitHeld), 741 (decide's answeredHolding),
861 (settleRole), 890 (settleJudge), 906 (settleMaker)
$ git grep -n "holds.get(card)" -- src/scheduling/
activities.mjs:499, 501 (closed), 687 (notified), 694 (saved), 825 (holdNotice)
$ git grep -nE 'calls\.some\(.*side.*read|went on to' -- 'test/*.mjs'
dispatch-activities.test.mjs:996, 1025 (settledOn, the fix); coordinator-sweep and temporal-start, unrelated
```

Finding 1's class is a settle that reads after a refused hold and loses the refusal when the read
fails. The three settles that call `limitSettled` now all leave through `settledAfter`.
`unmadeJudge` and `answeredHolding` read nothing after their close, and each already reports a
refused record.

Finding 2's class is a hold kept by card and run alone after its closer is gone. Every hold is made
in `closed()`, which now checks `stands`. `notified` and `holdNotice` read the current hold, so a new
close has its own notice. `saved` asks only whether the current hold's closer was saved.

Finding 3's class has no other instance.

Receipts at `8e4f8f6a`, guarded as above:

| Probe | Mutation | Test | Status | Failing, on |
|---|---|---|---|---|
| shortmaker, the architect's | an unsaved maker returns `left` before L2 | go on and answer | killed, 2 | "a maker, its closer not saved: and went on to its own L2 settle" |
| shortjudge, the architect's | an unsaved judge returns `ran` before `concluded` | go on and answer | killed, 2 | "a judge, its closer not saved: and went on to its own L2 settle" |
| holdmaker, the reviewer's | an unsaved maker returns its hold alone | go on and answer | killed, 2 | as shortmaker |
| holdjudge, the reviewer's | an unsaved judge returns its hold alone | go on and answer | killed, 2 | as shortjudge |
| refusedmaker | the maker's settle ignores its hold's refusal | leave as the refused record | killed | "a maker: ... not maker-work-unreadable" |
| refusedjudge | the judge's settle ignores its hold's refusal | leave as the refused record | killed | "a judge: ... not activity-failed" |
| refusedorder | `panelNext` keeps judges' failures in their order | P6, a judge's failure that is a refused record | killed | "the earlier judge failed" |
| cancelguard | `settledAfter` wraps a cancellation too | then cancelled, leaves as its cancellation | killed | "it leaves as its cancellation, not event-refused" |
| resume | `closed()` answers its earlier close without asking `stands` | two judges of one panel | killed, 2 | "admission closed again: 'open' !== 'closed'" |

## Round 2 of the judges (PR #2185 at `85bca8b9`)

Both Codex judges returned one blocking finding, the same one, on item 9.

**A first close that stood hid a later close's failure after a resume.** Round 1 let a second judge
close admission again once the owner's `resume` removed the first closer. That second close is its
own, so it can be refused, unsaved or unknown where the first stood. `judgeLimit` took the first
defined hold, so with `closed` first the later failure was lost and the run returned normally,
sometimes with admission open.

`reportedLimit` now chooses the hold a run reports: a refused record ahead of any other, then the
first hold not whole, then a closed one. `judgeLimit` uses it, and `noticeOwed` owes the notice where
any judge's closer was saved. A refusal still comes first among panel failures and a cancellation
first of all. A failed notice on its own stays nonfatal.

Tests:

- The P6 table's second judge now takes every hold independently of the first, or is absent, so every
  pair runs in both orders. That is 1,080 cases.
- The two-judges test gains the architect's probe as three subtests, one each for a second close that
  is `unrecorded`, `unsaved` or `unknown`. Each carries the real settles, `decide` and `holdNotice`
  into `panelNext` in both panel orders.

Fault class: a run reports the first of several usage-limit holds. The search, at `ff0d53c5`:

```text
$ git grep -nE 'judgeLimit\(|limitOf\(|reportedLimit\(|both \? .*hold' -- src/scheduling test/card-steps.test.mjs
src/scheduling/card-steps.mjs:138 (judgeLimit, the fix)
src/scheduling/card-steps.mjs:194 (panelNext's kept, the fix)
src/scheduling/card-steps.mjs:247 (escalationNext's limitOf)
src/scheduling/card-steps.mjs:379 (dispatchingNext, the fix)
```

The hits are judged as follows:

- **`dispatchingNext`, line 379: an instance.** A maker's settle answering `review` has `decide` asked
  again, which may dispatch a maker again in the same run. The fix applies there as well. A new S3 and
  S4 test runs every pair of two makers' holds.
- **`escalationNext`, line 247: an instance outside this card.** A routed role's settles keep the first
  hold across tries. Main's P8 test pins that, at `e26cc3e9`, as "keeps the first hold across tries",
  and `D33` rule 3 does not reach it. It is named for its own card, below.

Receipts at `ff0d53c5`, guarded as above:

| Receipt | Mutation | Test | Status | Failing, on |
|---|---|---|---|---|
| firstdefined | `judgeLimit` reverts to the first defined hold | P6, a usage limit | killed | "the run ends rejected, not {"step":"return",...}" |
| firstdefined-host | as firstdefined | two judges of one panel | killed, 4 | "closed first: the run reports the second close's unrecorded" |
| makerfirst | `dispatchingNext` reports the first defined maker's hold | S3 and S4, two makers' settles | killed | "the run ends rejected, not {"step":"return",...}" |
| noticefirst | `noticeOwed` reads only the reported hold | P6, a usage limit | killed | "held closed, second unknown ...: the steps" |
| refusalfirst | `reportedLimit` drops the refusal's precedence | P6 and S3/S4, a usage limit | killed | "held unknown, second unrecorded ...: the hold's failure first" |

The host file's code is unchanged in this round, so `D45` rule 3.5's timings above still stand.

## Searches

The acceptance names no test fault class; the attacker's finding 2 has its search above. One search was made for this card's own fault, a settle's `held` dropped on its way to
the run, at `46ae28e0`:

```text
$ git grep -n "settled.outcome" -- src
src/scheduling/card-steps.mjs:69:export const endedTry = ...
src/scheduling/card-steps.mjs:212:  if (settled.outcome === 'escalate' && owner === undefined) ...
$ git grep -n "limitHeld(" -- src
src/scheduling/activities.mjs:521:    const held = await limitHeld(card, item, role, outcome);
```

The first hit is `endedTry`, which keeps `held`; the second reads `outcome` alone to choose a step, and the
settles it reads keep `held` in `limitOf`. Every settle reaches `limitHeld` through `limitSettled`, the
one call.

## Not met here

Nothing in the acceptance is left. One outside instance is named for its own card: `escalationNext` keeps
a routed role's first usage-limit hold across its tries (main's P8), so a later try's close that is not
whole after a `resume` goes unreported. #2109 landed first, and this card added its input to P6's precedence
beside #2109's (see "Reconciling with #2109").
