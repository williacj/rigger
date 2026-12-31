ABOUTME: Journal for #2133: admission reopens by itself after a usage limit resets, with the evidence.

# #2133 — Admission reopens after a usage limit

Branch `rigger-2133`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names. Route, from
`rigger.config.mjs` and the card's one label `type:change`: kind `change`, maker `engineer` on
`claude`, judges `reviewer` and `architect` on `codex`. The base is #2128's branch at `85bca8b9`.

## The proposal

The card's proposal, as #2133 gives it:

> **The problem.** A provider's usage limit closes admission (`R-FAIL-9`, built by #2005). Admission then reopens only when the owner acts (`R-SCHED-23`, `R-SCHED-172`). A limit resets by itself, so a `rigger run` a clock trigger keeps up stays idle from the reset until the owner notices. Both providers Rigger ships document a five-hour window and a weekly limit, read on 2026-12-26:
>
> - Claude's Pro and Max plans have "a five-hour session limit and a weekly limit" (support.claude.com, "Using Claude Code with your Pro or Max plan").
> - Codex counts "messages per five-hour period", and "Weekly limits may also apply" (learn.chatgpt.com, "Pricing").
>
> A limit met overnight can therefore leave Rigger idle for most of a night. The owner ruled that admission reopens by itself.
>
> **What must be true, and why.**
>
> - A reset time the provider's CLI gave is when the limit ends, so admission reopens at the first trigger after it (`R-SCHED-177`).
> - Codex gives no reset time (`src/substrate/providers/codex.mjs`, "Codex gives no reset field"), and Claude's CLI may omit it. Rigger then admits one trial card after a fixed wait. A dispatch on the limited provider that meets no limit shows that limit has reset (`R-SCHED-178`, `R-SCHED-179`). Only a dispatch on that provider counts, so a Codex dispatch never ends a Claude limit.
> - The owner's early reopening and `rigger pause` keep working. `R-SCHED-23` and `R-SCHED-172` are restated with the exception and take new ids (`R-SCHED-174`, `R-SCHED-175`).
> - Only usage limits reopen by themselves. A hold after two failures (`R-FAIL-8`) needs a person, as today (`R-SCHED-176`).
>
> **A run with no clock trigger is not helped.** It ends at its drain, as today, so nothing runs at the reset. Its next invocation reopens admission, or admits a trial, at its first trigger.
>
> **The wait with no reset time backs off,** under the owner's ruling at [2133#8108153186](https://github.com/williacj/rigger/issues/2133#issuecomment-8108153186). The first trial comes an hour after the limit's close. Each trial the limit refuses doubles the next wait, to 2, 4, 8 and 16 hours, and then 24 hours, where it stays. A dispatch on that provider that meets no limit, or the owner's reopening, sets it back to an hour. A five-hour limit is thus tried at one hour and three hours after its close. A weekly limit with no reset time costs five trials in its first 31 hours, then one a day. Each trial is a claim, a workspace with its provisioning steps, and a dispatch the provider refuses. Rigger comments on the status issue only at the first refused trial after a limit.
>
> **Out of scope.**
>
> - **A configurable wait.** The owner ruled a fixed wait.
> - **A reset time days ahead,** such as a weekly limit's. Rigger takes the time as given.
> - **A hold after two failures (`R-FAIL-8`).** It still needs a person, since nothing shows it has cleared.
> - **A run with no clock trigger staying up until a reset.** That would reverse the architect's ruling, below.
> - **`rigger plan` and `rigger doctor` naming when admission reopens.** They show what `R-SCHED-18` and `R-SCHED-17` have them show.
>
> **What it costs.** At `bf674e1f`, 119 test lines declare `R-SCHED-23` or `R-SCHED-172` (`git grep -c "proves R-SCHED-23\|proves R-SCHED-172"`, summed). Each moves to its replacement id. The weekly-limit trials above. Rigger also runs unattended again after a limit, so spending the owner wanted the limit to stop goes on; `rigger pause` stops it.

The proposal names these checks. Each was run at the base the work began from, #2128's branch at
`85bca8b9`, and the first again at the merge base with `main`, `ff84bb8d`, and at `bf674e1f`, the
ref the proposal names.

| Check | Result at `85bca8b9` | At `ff84bb8d` and `bf674e1f` |
|---|---|---|
| `git grep -c "proves R-SCHED-23\|proves R-SCHED-172"`, summed | 120: 119 lines under `test/`, and 1 in `docs/spikes/existing-suite-audit.json` | the same, 120 and 119, at each; so the card's 119 counts `test/` alone |
| `src/substrate/providers/codex.mjs`, "Codex gives no reset field" | present, at line 149 | the same, at line 149, at each |
| `R-FAIL-9` built by #2005 | `d6a5675d` merges main into #2071 "with #2005" | not rerun: a fact of history, not of a ref |
| Claude's and Codex's published limits | not rerun: web pages, read by the card's author on 2026-12-26, which no ref holds | not rerun |

At the head the same `git grep` matches the spike audit's line, outside `test/`, `src/`,
`docs/spec/requirements/` and `docs/guide.md`, and this entry's own lines that quote the command.

## What was built

- `src/scheduling/admission.mjs` answers `limitsAt(closers, time)`: the limits' closers whose reset
  time has passed, and whether a trial is due. A provider's wait is `min(2^n hours, 24 hours)`, `n`
  being its closers a trial's dispatch met, counted from the latest of its closers. The handle holds
  the trial in memory (`trial`, `admit`, `endTrial`), marks a closer a trial's in `close`, opens by
  reset (`reset`, recording `admission.open` with `by: 'reset'`), and removes a provider's closers
  linked before a dispatch that met no limit started (`unlimited`).
- `src/workflow/transitions.mjs` answers `limitCleared(outcome)`, L2's reading of whether a dispatch
  is evidence of no limit: it names a provider, did not time out and met no usage limit.
- `src/execution/run.mjs` puts the role's `provider` on every result it was handed one for.
- `src/scheduling/loop.mjs`: `follow` removes the closers that have reset before `take` reads
  admission; `claim` admits one trial card, the first whose answer dispatches a role, where a trial
  is due; its `pull` event carries `trial`; `limited` hands L2's answer to `unlimited`. Where
  admission is then open, L3 has the notice function close every status issue.
- `src/scheduling/activities.mjs`: `limitHeld` does as `limited` does over the handle the workers
  share; `routedRole` and `dispatchRole` record when the dispatch started.
- `src/workflow/status-issue.mjs` says when Rigger admits cards again, comments differently for a
  trial, stays quiet for a trial refused after the first, and posts "Rigger reopened admission" as
  it closes an issue at a reset.

## Choices the card left open

- A dispatch is evidence of no limit only where it started after the closer was linked (`time <
  started`), so a dispatch running across the close answers nothing.
- The status issue is closed only where admission is open, which is stricter than "no closer left
  names that issue": with admission open, no closer is left at all.
- `R-SCHED-23` and `R-SCHED-172` are entered in `docs/spec/requirements-retired.md` as withdrawn on
  2026-12-29. The card says "on the day of merge"; the date wants moving if the merge falls later.

## Test changes outside the added tests

- **Declarations.** Each `// proves` line that named `R-SCHED-23` or `R-SCHED-172` names
  `R-SCHED-175` or `R-SCHED-174`, and nothing else in the line changed: the card's test-line grant.
- **Comments.** Seven comment lines cited `R-SCHED-23` and one cited `R-SCHED-172`
  (`escalation-loop-host` 351 and 437, `hold-close-verbs` 826, `hold-notice-loop` 1307, 1445, 1549
  and 1718, `loop` 2959). The acceptance's fourth item names every file under `test/` that cites
  either, so these are tests the acceptance names (`D33` rule 3.1). Only the id changed.
- **`test/network-boundary.test.mjs`.** It passes at the base and failed at the head (`D33` rule
  3.3). The reviewed inventory names five source lines this card changed and three it added, and
  the `dispatch` pin's offset moved with `run.mjs`'s doc comment. Each entry now holds the head's
  text and line, and the three new ones each a reason. Its protection is unchanged: each line is
  still matched by its exact text and counted mentions. Two names the card first used, `ended` and
  `cleared`, are reviewed wrapper names elsewhere; the source names them `endTrial` and `unlimited`
  instead, rather than admit them.
- **`test/loop-admission-observer.mjs`.** The helper re-exports `admission.mjs`'s names to the
  loop it observes; it also re-exports `limitsAt` and `refusedAgain`, which `loop.mjs` now imports,
  or every test loading it fails at import (`D33` rule 3, a helper of a failing test).

## Each added test's defect

`test/usage-limit.test.mjs`, on v0's inline path with the manual clock:

- "an hour after a limit with no reset time, one trial card is admitted…": a trial never admitted,
  or admitted before the hour; a trial that met no limit leaving admission closed or the issue open.
- "each row of R-SCHED-176 one pull answers…": per row, a closer removed before its reset time or
  kept after it, a trial admitted where another closer holds admission, a wait not doubled or not
  capped, the issue closed while a closer still names it.
- "across separate invocations… 1, 2, 4, 8, 16, 24 and 24 hours…": a backoff held in memory, so
  lost between invocations; a comment on each refused trial instead of the first.
- "after the owner reopens admission, the next limit… waits an hour again": a backoff counted from
  trials before the owner's reopening.
- "a limit met by the dispatch of a card admitted before the close…": a refusal outside a trial
  doubling the wait.
- "a dispatch on the limited provider of a card admitted before the close…": a dispatch that started
  before the close taken as evidence of no limit.
- "a trial's dispatch that meets a limit with a reset time…": that refusal doubling a wait.
- "a trial whose card ran only a dispatch on another provider…": another provider's dispatch ending
  the limit, or the trial never ending: across invocations, and within one engine, whose handle
  holds the trial until the claim's release ends it.
- "a trial due with no card a pull would admit…": admission opened, or a non-dispatching card taken.
- "a trial admits one card and no other…, though the owner reopens admission": a second card
  admitted under one trial, with admission closed or reopened by the owner.
- "a trial held by an engine that is gone…": a trial outliving its invocation.
- "a limit that resets while the status issue's close is refused…": admission left closed, or the
  issue left open unnamed.
- "a limit that resets while the admission record cannot be read…": admission opened over an
  unreadable record, or the record unnamed.
- "the status issue of a limit with a reset time names that time…": `R-SCHED-177`'s text missing.
- "once admission reopens after a limit, every open issue carrying the status label is closed…":
  only the closer's own issue closed (`R-SCHED-180`).
- "rigger once and rigger run, invoked after a limit has reset or its hour has run…": the verbs
  not reaching the reopening or the trial.

`test/dispatch-activities.test.mjs`, over one admission handle shared with the engine, for a maker
and a judge:

- "…met no limit reopens admission, ends the trial and closes the status issue": `limitHeld` not
  handing L2's answer to the handle, or the issue not closed.
- "…a dispatch that answers nothing for the limit leaves admission closed, and the trial held": a
  dispatch started before the close, on another provider, or past its time taken as evidence.
- "…met the limit again marks its closer a trial's only where the trial's card dispatched it…": every
  refusal marked a trial's, so the wait doubling for non-trial cards.

`test/activities.test.mjs`: "a routed role's settle answers a trial as a maker's does…", with the
rows the maker's and the judge's cases have: no limit, the limit again, past its time, started
before the close, another provider, another card's limit, and a trial's limit with a reset time.
It catches `routedRole` not recording when the dispatch started, or the routed settle taking a
dispatch that started before the close as evidence.

`test/loop.test.mjs`: "a trial due while the card first in pull order answers merge…": a trial taking a
merge, which dispatches no role and so can never answer it.

### Receipts

Each was taken with `npm run mutation:receipt` at a commit where the test file equals the head's:
over `test/usage-limit.test.mjs` and `test/activities.test.mjs` at `120c94a5`, over
`test/dispatch-activities.test.mjs` at `3f31aebc`, and over `test/loop.test.mjs` at `189c6dff`.

| Source, and what changed | Tests run | Status | The fact it changes, which nothing fixes |
|---|---|---|---|
| `admission.mjs`: a closer's `limit` written `{ trial?, resetsAt?, provider }` in place of `{ provider, resetsAt?, trial? }` | every test in `test/usage-limit.test.mjs`, `test/dispatch-activities.test.mjs` and `test/activities.test.mjs` | `survived`, each | the order of a closer file's `limit` fields, which each added test reads through the file |
| `loop.mjs`: the `pull` event written `{ trial?, kind, queueDepth, inFlight }` | `test/loop.test.mjs`, the trial-and-merge test | `survived` | the order of the pull event's fields, which the test reads |

Two receipts show a test catching its break. The attacker before round 1 found both mutants
surviving at `ede2227c`.

| Source, and what changed | Test run | Status | Assertion that failed |
|---|---|---|---|
| `loop.mjs`: `release` no longer calls `admitting().endTrial(card.number)` | `test/usage-limit.test.mjs`, "a trial whose card ran only a dispatch on another provider…" | `killed` | "a trial card at each trigger of one engine", 1 !== 2 |
| `activities.mjs`: `settleRole` hands `started: Number.POSITIVE_INFINITY` in place of `held.role.started` | `test/activities.test.mjs`, "a routed role's settle…" | `killed` | "started before the close", `'open' !== 'closed'` |

The added tests in `test/usage-limit.test.mjs` read the `pull` events too, and ran under the first
receipt, which is their receipt.

### Proof reports

`npm run proof:diff` against the merge base with `main`, `ff84bb8d`, which holds #2128:

| File, at | Added tests that prove | Added tests with no verdict at the base, and why |
|---|---|---|
| `test/usage-limit.test.mjs`, `120c94a5` | 21: every added top-level test without subtests, and each subtest | the three parents of subtests, as a parent whose subtests fail has no verdict of its own |
| `test/dispatch-activities.test.mjs`, `6f61e1d1` | the four "another's" subtests | the "trial's" subtests and their parents: the base's handle has no `admit`, `trial` or `unlimited`, so they throw a `TypeError` |
| `test/activities.test.mjs`, `120c94a5` | "another card's, the limit again"; "started before the close" passes at the base, as the base reopens nothing | the routed test and its five trial subtests, for the same `TypeError` |
| `test/loop.test.mjs`, `6f61e1d1` | the trial-and-merge test | none |

At the first run against `ff84bb8d`, two added tests in `test/usage-limit.test.mjs` waited for a
trial's dispatch that the base never makes, ran to the test timeout, and left the whole file with
no verdict. `dbe3f536` bounds those waits at 20 s of the host's clock, then asserts; at the head the
condition holds at once. `70fc34ae` has the owner-reopen test read a closer with no `limit` as no
trial, so its premise fails as an assertion at the base.

## Round 1

The reviewer and the architect judged `e346fdf5` needs revision. The coordinator merged their
findings into twelve items. Each fix below began with a test that failed for the defect.

| Item | What was wrong | The fix | Test, failing before the fix |
|---|---|---|---|
| 1 | A settle's close of the status issues ran outside the engine's notice order, and a refused close reached the worker's log alone | `reopened` in `activities.mjs` hands the close to `notices.close`, the engine's queue of notice calls, and records `notice.failed` naming each issue left open | `dispatch-activities` and `activities`: "…closes the status issues through the engine's queue of notice calls…", for a maker, a judge and a routed role |
| 2 | A reset's removal whose `admission.open` record the sink refused was dropped from `opened`, so the status issue stayed open | `open` rejects carrying what it removed as `opened`; `reset` keeps it and reports the refusal | `usage-limit`: "a limit that resets while the sink refuses its admission.open record…" |
| 3 | A held trial was consulted only on a closed read; the owner's reopening let a peer in, and the trial's next refusal doubled a lifted limit's wait; a trial ran after an unreadable status issue | `claim` takes nothing while the handle holds a trial; `close` marks a trial's refusal only while a closer of that limit stands; `follow` answers `unread`, and `claim` admits no trial then | `usage-limit`: "a trial admits one card and no other…" (both subtests run a second pull on the same engine), "a trial's dispatch that meets the limit after the owner reopened admission…", "a trial due while the status issue cannot be read…" |
| 4 | A card's first hold answered for both causes, so a limit's reset removed the closer of a hold after two failures | `loop.mjs` keeps holds by card and cause (`heldAs`); `activities.mjs` does the same in `closed` | `usage-limit`: the panel case "…keep both holds past the reset"; `dispatch-activities`: "a judge stopped at a usage limit, and then another whose dispatch twice never starts…" |
| 5 | A trial's closer took any closed issue as its notice's close, label or not, and a quiet refusal missed a close and reopen between triggers | the shortcut is gone; a trial's closer follows the notice of the closers `beside` it on the issue, as the trigger listed them | `usage-limit`: "the close of the status issue reopens admission after refused trials only where the issue carried the status label…", both orders, one and two refusals |
| 6 | A notice retried at a later trigger lost when Rigger admits cards again | `holdBody` takes the closer's `limit` where no hold answer is at hand | `usage-limit`: "where the status issue could not be opened…" now also asserts the admission time |
| 7 | `unlimited` cleared from a partial read of an unreadable record | `unlimited` rejects naming the record and removes nothing; the loop reports it, the settles log it | `usage-limit`, `dispatch-activities` and `activities`: "…while the admission record cannot be read removes nothing…" |
| 8 | Both ordinary closes at one instant | card 8 meets the limit a minute after card 7: no trial at the earlier close's hour, one at the later's | `usage-limit`: "a limit met by the dispatch of a card admitted before the close…" |
| 9 | The exclusion test never completed a second admission decision | see item 3 | as item 3 |
| 10 | No test of the first-only trial comment on the activity path | — | `dispatch-activities` and `activities`: "…comments on the status issue at the first such trial only…" |
| 11 | "The proposal" lacked the proposal | the card's text is carried above, with its checks at three refs | — |
| 12 | The guide gave the wrong outcome for a dated refusal and none for another provider | the paragraph states each outcome of a trial for both kinds of `run` | — |

The orphan heading the reviewer and the architect both noted in `docs/spec/requirements-retired.md`
is gone.

### Round 1's receipts

Each was taken with `npm run mutation:receipt` at `d81f4025`, whose test files are the head's, with
`--test-name-pattern` naming the test the second column gives. Each is `killed`.

| Mutant | Test run | Assertion that failed |
|---|---|---|
| `loop.mjs`: `heldAs` keys by card alone | `usage-limit`, "a usage limit met after a resume in the same claim…" | "…keep both holds past the reset": a hold after two failures read as the limit's |
| `activities.mjs`: `heldAs` keys by card alone | `dispatch-activities`, "…twice never starts…" | "a closer for each hold": one closer |
| `admission.mjs`: `reset` drops a removal whose record was refused | `usage-limit`, "…refuses its admission.open record…" | "the status issue is closed" |
| `loop.mjs`: `claim`'s held-trial check removed | `usage-limit`, "a trial admits one card and no other…" | "no other card while the trial is held": `[7, 8]` |
| `admission.mjs`: `close` marks every refusal of the trial's card a trial's | `usage-limit`, "…after the owner reopened admission while it ran…" | "no trial is counted against it" |
| `loop.mjs`: `claim` ignores `unread` | `usage-limit`, "a trial due while the status issue cannot be read…" | "no trial card", 2 !== 1 |
| `status-issue.mjs`: a trial's closer follows its own id alone | `usage-limit`, "…only where the issue carried the status label…" | "2 refused, the issue closed and reopened…", `'closed' !== 'open'` |
| `status-issue.mjs`: any closed issue closes a trial's notice | the same | "1 refused, the label taken off…": a closer gone |
| `status-issue.mjs`: `holdBody` reads the answer's limit alone | `usage-limit`, "where the status issue could not be opened…" | the admission time missing |
| `admission.mjs`: `unlimited`'s unreadable check removed | `usage-limit`, `dispatch-activities` and `activities`, "…while the admission record cannot be read removes nothing…", one receipt each | "no closer is removed" or the directory listing |
| `activities.mjs`: the close made directly, not through `notices.close` | `dispatch-activities` and `activities`, "…queue of notice calls…" | "the close went through the queue", 0 !== 1 |
| `activities.mjs`: no `notice.failed` for an issue left open | the same | the events name no issue |
| `activities.mjs`: a trial's notice never quiet | `dispatch-activities` and `activities`, "…at the first such trial only…" | "a trial refused after another": a comment made |
| `activities.mjs`: every trial's notice quiet | the same | "the first trial refused", 0 !== 1 |
| `admission.mjs`: the wait runs from the earliest ordinary close | `usage-limit`, "a limit met by the dispatch of a card admitted before the close…" | "no trial an hour after the earlier close" |

A first set at `504dbc1f` gave the same, except that both "every trial's notice quiet" receipts
failed on a `TypeError` from an assertion's message; `d81f4025` makes that message a string.

### Round 1's proof reports

`npm run proof:diff` at `d81f4025` against `ff84bb8d`, for this round's tests:

| File | Prove | No verdict at the base, and why |
|---|---|---|
| `usage-limit` | the retried notice, the mixed panel hold, the four notice-history subtests, the latest close, both exclusion subtests, the next invocation, the unreadable status issue, the refused `admission.open` record | the parents of subtests; "…after the owner reopened admission while it ran…" and "…while the admission record cannot be read removes nothing…", whose trial the base never admits, so their bounded wait throws |
| `dispatch-activities` | "…twice never starts…" | the queue, unreadable and first-only tests: the base's handle has no `admit` |
| `activities` | — | the same, for the routed role |

At `504dbc1f` the whole of `usage-limit` had no verdict: the exclusion test's three bounded waits
ran its parent past its time at the base. `d81f4025` makes the next-invocation case a test of its own.

### Round 1's checks

At `d81f4025`: the commit hook's deterministic suite passed at `504dbc1f` (7935 pass, 0 fail);
`npm run matrix:check`, `check:ids`, `check:references`, `lint:spec-style` and `budget:package` each
exit 0; the host files `activities-host`, `card-workflow-host`, `dispatch-activities-host`,
`escalation-loop-host`, `loop-world-host` and `merge-activity-host` pass, 150 of 150; and
`npm run preflight -- 2133` passes every check but `clean`, which named this entry and
`docs/guide.md`, uncommitted then. The entry's own commit is rerun through preflight before push.

### The classes, searched

- **A hold answered by another cause's closer** (item 4): `git grep -n "holds\.\(get\|set\|has\|delete\)" -- src`.
  Hits: `loop.mjs`'s `holding`, `stands` and the release, and `activities.mjs`'s `closed`, `notified`,
  `saved` and `holdNotice`. The first four now key by cause. `notified`, `saved` and `holdNotice` read
  the card's latest hold, which `closed` sets to the hold that answered; they give that hold's notice
  and need no cause.
- **A change made whose record refusal drops what it did** (item 2): `git grep -n "record('admission\." -- src/scheduling/admission.mjs`.
  Hits: `close`, which carries the closer as `closed`; `rename`, which carries `renamed`; `resume`,
  which carries `removed`; and `open`, now carrying `opened`. No other.
- **A removal from a partial read** (item 7): `git grep -n "read()" -- src/scheduling/admission.mjs src/scheduling/loop.mjs src/scheduling/activities.mjs`,
  each traced to whether it removes or renames. `resume` refuses an unreadable record; `follow`
  returns before removing unless the read says closed; `stands` takes unreadable as standing; `close`'s
  new read only decides a trial's mark. `unlimited` was the instance.
- **A notice body rebuilt without its answer** (item 6): `git grep -n "hold?\.\|hold\." -- src/workflow/status-issue.mjs`.
  `holdBody` alone reads the answer; a hold after two failures retried at a later trigger has lost its
  attempts there since before this card, which `R-FAIL-8`'s notice has and this card does not change.
- **A trial check behind another condition** (item 3): `git grep -n "trial()" -- src`. Hits: `claim`,
  now first, and the tests.
- **A close made outside the notice order** (item 1): `git grep -n "notice\.close(" -- src`. Hits:
  `loop.mjs`'s `reopened`, on the `noticing` chain with every other call; `activities.mjs`'s, now
  through `notices.close`; and `rigger resume`'s, a separate process with no queue, outside the class.

### Test changes outside the added tests, this round

- `test/activities-world.mjs`'s `noticeQueue` and `test/activities.test.mjs`'s `QUEUE` gain a
  `close` member that makes the close as it comes. `activities` now hands its reset close to the
  queue, so every settle test whose dispatch reopens admission fails at the base of this round
  without it (`D33` rule 3, a helper of a failing test).
- `test/network-boundary.test.mjs`: the two `status-issue.mjs` lines naming `holdBody`'s parameters
  hold the head's text and line (`D33` rule 3.3), as before.
- Tests this card added and this round changed: "an hour after a limit with no reset time…" runs on
  the world that reads issue states, since a trial no longer runs where the status issue cannot be
  read; the exclusion test and the latest-close test as items 8 and 9 say; `trialScene` and
  `routedTrial` take what the new cases need.

### Lands in

The round's fixes reach functions "Lands in" does not name: `holding` and `stands` in `loop.mjs`
(item 4) and `noticed`'s hand-over of `beside` (item 5); `closed` in `activities.mjs` (item 4); and
`holdBody` and `noticeIn` in `status-issue.mjs` (items 5 and 6). Each is a file "Lands in" lists,
and each change is the fix for a finding the coordinator relayed.

## Round 2

The reviewer and the architect judged `e4b47036` needs revision. The coordinator relayed three
findings, A to C, and the architect's third. Each fix below began with a test that failed for the
defect, at `c0f19b05`.

| Finding | What was wrong | The fix | Test, failing before the fix |
|---|---|---|---|
| A | A close made before a trial's refusal released it: the trial's closer followed the notice of the closers beside it on the issue, which a close and reopen during the trial had already closed | in `status-issue.mjs`, a trial's closer whose own notice reached the issue follows that notice alone, and the notice beside it only where its own never reached it. A refusal L3 hands as quiet comments where the notice standing on the issue was closed since it was last written, so it has a notice of its own | `usage-limit`, "…only where the issue carried the status label…": "0 refused" and "1 refused, the issue closed and reopened while the next trial ran, before its limit" |
| B | A failed L2 read of the followed issue or its timeline let a trial in, since only L3's state read set `unread` | L2's notice answers `unread` where the step that failed read the followed issue, its timeline or its opener's permission; `follow` takes it as it takes a failed state read, and `claim` admits no trial | `usage-limit`, "a trial due while the status issue cannot be read…": the issue, and its timeline, by L2; the closer is kept, and the next trigger that reads it admits a trial |
| C | A reset's close dropped what `notice.close` answers beside `left`: a write made whose record the sink refused, and a failed listing of the labelled issues | `loop.mjs`'s `reopened` reports each unrecorded write in the pull's answer and the listing as a `notice.failed` step; `activities.mjs`'s logs the first and records and logs the second. The changes made and the reopened admission stand | `usage-limit`, "a limit that resets while a close's record is refused, or the labelled issues cannot be listed…"; `dispatch-activities` and `activities`, "…queue of notice calls…": the close made, its record refused, and the labelled issues not listed |
| Architect 3 | An automatic reset commented on and closed an issue its closer named after the status label was removed | `notice.close` with `reset` leaves a named issue that no longer carries the label; `rigger resume` still closes it | `usage-limit`, "once admission reopens after a limit, an issue its closer named that no longer carries the status label is left open, without a comment" |

### Round 2's design note

Finding A's fix for a quiet refusal reads the status issue's timeline when L2 links the refusal, and
comments where the issue was closed, while labelled, after the last comment naming a hold. The
timeline holds no mark of when a quiet refusal was linked, so its order cannot tell a close before
the refusal from one after it. A comment gives the refusal a mark of its own. `R-SCHED-176` has
Rigger comment "only at the first such trial after a limit". The owner's close is the owner's
reopening (`R-SCHED-175`), so a refusal after it is the first since, and its comment is that one.

### Round 2's receipts

Each was taken with `npm run mutation:receipt` at `c0f19b05`, with `--test-name-pattern` naming
the test the second column gives. Each is `killed`.

| Mutant | Test run | Assertion that failed |
|---|---|---|
| `status-issue.mjs`: a trial's closer follows the notice beside it though its own reached the issue | `usage-limit`, "…only where the issue carried the status label…" | "0 refused…while the next trial ran…": "the close before the refusal does not reopen admission" |
| `status-issue.mjs`: `closedSince` never finds a close | the same | "1 refused…while the next trial ran…": the same |
| `status-issue.mjs`: no failed read answers `unread` | `usage-limit`, "a trial due while the status issue cannot be read…" | "the issue, by L2": "no trial card", 2 !== 1 |
| `loop.mjs`: `follow` ignores L2's `unread` | the same | the same |
| `loop.mjs`: `reopened` drops unrecorded writes | `usage-limit`, "…a close's record is refused, or the labelled issues cannot be listed…" | "the close made, its record refused": the pull fulfilled |
| `loop.mjs`: `reopened` drops a failed listing | the same | "the labelled issues not listed": no `notice.failed`, 0 !== 1 |
| `activities.mjs`: `reopened` drops unrecorded writes | `dispatch-activities` and `activities`, "…queue of notice calls…", one receipt each | "the close made, its record refused": the log names no refused record |
| `activities.mjs`: `reopened` drops a failed listing | the same, one receipt each | "the labelled issues not listed": no `notice.failed`, 0 !== 1 |
| `status-issue.mjs`: a reset closes a named issue whatever its labels | `usage-limit`, "…no longer carries the status label…" | "the labelled copy is closed, and the formerly labelled issue left open" |

### Round 2's proof reports

`npm run proof:diff` at `c0f19b05` against `ff84bb8d`:

| File | Prove | No verdict at the base, and why |
|---|---|---|
| `usage-limit` | 37, this round's among them: "1 refused…while the next trial ran…", the issue and its timeline by L2, the close made with its record refused, the labelled issues not listed, the unlabelled issue left open | the parents of subtests; "0 refused…while the next trial ran…", whose trial the base never admits, so its bounded wait throws |
| `hold-notice` | the two tests whose expected answer gains `unread` | — |
| `dispatch-activities` and `activities` | — this round | this round's subtests: the base's handle has no `admit` |

The no-verdict tests rest on the receipts above.

### Round 2's checks

At `c0f19b05`: the commit hook's deterministic suite passed (7167 pass, 0 fail); `npm run
matrix:check`, `check:ids`, `check:references`, `lint:spec-style` and `budget:package` each exit 0;
and the host files `activities-host`, `card-workflow-host`, `dispatch-activities-host`,
`escalation-loop-host`, `loop-world-host` and `merge-activity-host` pass, 150 of 150.

The push hook's full suite then failed one test, `test/launchd.test.mjs`'s "the launchd exit bound
is EXIT_BOUND…", which holds `loop.mjs`'s import of `DEFAULT_CONCURRENCY` to its text. `c0f19b05`
had added the status label to that import; the next commit restores it and imports the label
beside `schedule`. No receipt's mutated line moved.

### The classes, searched

The searches and their hits, at `c0f19b05`:

- **A close counted from before the closer's own notice** (A): `grep -rn "noticeIn(\|closedSince(" src`.
  Hits: `noticeIn`'s and `closedSince`'s definitions; `followed`'s `standing`, the instance, fixed;
  and `written`'s quiet link, the fix.
- **A failed read of the followed issue that admits a trial** (B): `grep -rn "ended?.failed\|notify(" src`.
  Hits in `loop.mjs`: the hold's own call (line 1005), at a settle, which admits nothing; `follow`'s
  call (1196 to 1197), the instance, fixed; and the hand-over's call (1856 to 1857), for a closer
  naming no issue, which L2 never follows, so no issue read is in it.
- **A caller of `notice.close` reading `left` alone** (C): `grep -rn "notice.close(\|notices.close(" src`.
  Hits: `activities.mjs` (569 to 570) and `loop.mjs` (1052), the instances, fixed; and `rigger
  resume` (`resume.mjs`, 76), which already reports `closed`, `left`, `unrecorded` and `unread`.
- **A reset closing what the status label no longer marks** (architect 3): `grep -rn "reset: true" src`.
  Hits: the two reset closes above, which reach `notice.close`, fixed there; and `admission.mjs`'s
  `open(name, { reset: true })`, the record's cause and not a close.

### Test changes outside the added tests, this round

- `test/hold-notice.test.mjs`: "an issue whose read or timeline read is refused…counts as
  unreadable…" and "a notice step that throws a value no template can print…" expect L2's answer
  with `unread: true`. Each passes at the base and fails at the head without it (`D33` rule 3.3), and
  now asserts more than before.
- `test/network-boundary.test.mjs`: the inventory holds the head's text and line for the three
  changed lines naming `step`, and an entry for each of the three new ones (`D33` rule 3.3).
- Tests this card added and this round changed: the unreadable-issue test runs each way the issue
  cannot be read as a subtest; the refused-trials test gains the close-during-trial subtests.

### Lands in

The round's fixes reach `noticed`'s answer through `noticeAnswer`, `follow` and `reopened` in
`loop.mjs`; `reopened` in `activities.mjs`; and `notice`, `followed`, `written` and `notice.close`
in `status-issue.mjs`. Each is in a file "Lands in" lists, and each change fixes a finding the
coordinator relayed.

## Round 3 and round 4

Both judges ruled `7eef9efe` needs revision on three findings. Under the three-round cap the PM
narrowed the card ([2133#8214813981](https://github.com/williacj/rigger/issues/2133#issuecomment-8214813981)).
Two findings went to #2213: the doubled wait after the owner's labelled close, and a reset time a
later refusal first gives. The owner allowed a fourth round for the first finding: a refusal's hold
lifted by an owner close made before it, where the refusal's notice failed.

That finding has three cases. One went to #2213 by the owner's ruling, with the fix that reorders
step 4 of "A hold runs in this order": a refusal after one refused trial whose comment fails. Its
closer names the issue with no notice of its own. That leaves the same record as a refusal
linked silently before a later close, so no rule over the record tells the two apart. Round 4
fixed the other two cases, each from a test that failed first, at `b3d00fb7`:

| Case | What was wrong | The fix | Test, failing before the fix |
|---|---|---|---|
| No refused trial before it, its comment refused | Any trial's closer with no notice of its own followed the notices beside it, so the owner's earlier close lifted it | `followed` follows the notices beside a closer only where L3 hands it as `quiet`. `follow` decides that from the trigger's listing with `refusedAgain`. Any other closer follows its own notice, makes the one it owes, and only a close after that lifts it | "…only where the issue carried the status label…": "0 refused, the issue closed and reopened while the next trial ran, and the refusal's notice failed at its comment" |
| One refused trial before it, its timeline read refused | The read that decides whether a refusal comments came after the closer named the issue, so a failed read left it attached and silent | `written` reads the timeline before L3 renames the closer, so a failed read leaves `hold-<id>.json`, which the trigger's notice call makes again. Step 3 already reads before the rename; step 4's rename-then-comment order is unchanged | the same test: "1 refused…and the refusal's notice failed at its read of the timeline" |

Each case shows admission closed, no dispatch, the refusal's closer kept and its notice made again,
and then a close after it reopening admission. "2 refused, the issue closed and reopened before the
next trigger" is unchanged and passes.

`4018e0aa`'s case "2 refused, listed in the order they were refused, the issue closed after the
second was linked without a comment" gives the closers fixed names. The trigger lists closers in
directory order, so with the random ids of the case above, whether the first trial's closer goes
before the silent refusal is followed is left to chance. With the names fixed, the case shows the
refusal is called silent from the trigger's listing.

The retired rows of `R-SCHED-23` and `R-SCHED-172` take 2026-12-30, the merge day the coordinator gave.

### Round 4's receipts

Each was taken with `npm run mutation:receipt` at the head the second column gives, with
`--test-name-pattern` naming "…only where the issue carried the status label…". Each is `killed`.

| Mutant | Head | Assertion that failed |
|---|---|---|
| `status-issue.mjs`: any trial's closer follows the notices beside it | `b3d00fb7` | "0 refused…failed at its comment": "the close before the refusal does not reopen admission" |
| `status-issue.mjs`: the timeline read after the rename | `b3d00fb7` | "1 refused…failed at its read of the timeline": the same |
| `loop.mjs`: `quiet` from the closers left after this trigger's removals | `4018e0aa` | "2 refused, listed in the order they were refused…": "the close after the silent refusal reopens admission" |

At `b3d00fb7` the third mutant survived, the order of the random ids letting it pass; the named
closers above are the test that catches it.

### Round 4's checks

At `4018e0aa`: the commit hook's suite passed (7154 pass, 0 fail at `b3d00fb7`); `npm run
matrix:check`, `check:ids`, `check:references`, `lint:spec-style` and `budget:package` each exit 0;
and the host files `activities-host`, `card-workflow-host`, `dispatch-activities-host`,
`escalation-loop-host`, `loop-world-host` and `merge-activity-host` pass, 150 of 150.

### Round 4's proof report

`npm run proof:diff -- test/usage-limit.test.mjs` against `ff84bb8d`. At `4018e0aa` the whole file
had no verdict at the base: at the base no trial is admitted, so each of the test's four bounded
waits for one ran its full 20 s, and the test ran past its 60 s bound. `d189ce63` ends each wait
when the pull settles, so the premise fails at once where no trial runs. At `d189ce63`, 41 tests
prove, this round's three cases and the round-2 case "0 refused…before its limit" among them; 10
are parents of subtests or tests whose trial the base never admits, with no verdict at the base.

### The classes, searched

- **A closer borrowing notices it did not follow**:
  `grep -n "standing(\|quiet" src/workflow/status-issue.mjs src/scheduling/loop.mjs`, at `d189ce63`.
  Hits in `status-issue.mjs`: the doc comment (154), `notice`'s parameter (164), `followed`'s
  `standing` calls (205 to 206), the instance, fixed, and its owed comment (210); and `written`'s
  silent link (266), which reads before the rename now. In `loop.mjs`: the doc comment (1090),
  `noticed`'s `quiet` (1113), the trigger's where it follows an issue, and `follow`'s (1199 to 1200).
- **A read whose failure leaves a closer attached**: `grep -n "renamed(" src/workflow/status-issue.mjs`.
  Hits: the definition (174); the after scan's rename (219), after the reads that found the issue;
  `written`'s rename to the issue (267), now after the timeline read; its rename to `after` (270),
  after the read of the newest number; and the rename after opening an issue (272), which no read
  follows.

## Round 5

Round 4's reviewer found a regression that round 4's own fix made. The timeline read that decides
whether a refusal comments now comes before the rename, so a refusal whose read fails stays at
`hold-<id>.json`. `follow` skips a closer that names no issue. A pull that took a trial returned
no closed admission record, so the trigger's retry of an owed notice found no closers. The owner's
later close then lifted only the attached closers, and the next pull was still a trial.

`721fa669` keeps both round-4 protections. A pull that takes a trial now carries the closers it was
admitted on, and the trigger makes each unattached closer's notice again before it carries the
trial. The close-history test gains the reviewer's case, with no early owner action. One trial is
refused; the next refusal's timeline read fails; a day later a trial is taken and refused again;
then the owner closes the issue. The case asserts three things: the refusal is attached to the
issue, `admission.open` records only `issue`, and the next pull is an ordinary one.

### Round 5's receipts

At `721fa669`, `npm run mutation:receipt` against `test/usage-limit.test.mjs`, pattern "only where
the issue carried the status label". Each receipt is killed:

| Mutant | Killed by |
|---|---|
| The trigger retries only a closed admission record's closers (`closed?.closers ?? []`) | "1 refused, the next refusal's read of the timeline refused, and a trial a day later…" |
| Round 4's borrow-any-trial, retaken | "0 refused, the issue closed and reopened while the next trial ran…" |
| Round 4's read-after-rename, retaken | "1 refused, the issue closed and reopened while the next trial ran…" |
| Round 4's quiet-after-removals, retaken | "2 refused, listed in the order they were refused…" |

### Round 5's proof report

`npm run proof:diff -- test/usage-limit.test.mjs --timeout 900` at `721fa669`, against the base
`390ecac5`. 42 tests prove, this round's case among them, failing at the base and passing at the
head. 152 pass at the base, and 10 have no verdict there, as in round 4.

### Round 5's checks

At `721fa669`:

- `matrix:check`, `check:ids`, `check:references`, `lint:spec-style` and `budget:package` exit 0.
- `budget:package` measures 15,676 production lines against 15,790. `src/scheduling/` measures
  3,273 lines against L3's 3,275, unchanged, because the one line added is a comment.
- The commit hook's suite passes 6,972 tests and fails none.
- The affected host files, `activities-host`, `card-workflow-host`, `dispatch-activities-host`,
  `escalation-loop-host`, `loop-world-host` and `merge-activity-host`, pass 152 of 152.

### The class, searched

- **A pull that admits work but carries no closers for the trigger's retry**:
  `grep -n "return { claims\|return boardHeld" src/scheduling/loop.mjs`, at `721fa669`.
  - Hits 334, 338 and 363 return the closed admission record. 323 and 331 return it in the board.
  - 365 is the instance. It is fixed and now carries the closers where a trial is taken.
  - 308 (halted), 419 (not due), 420 (signs) and 432 (a poll whose write went unrecorded) claim
    nothing and read no admission, so the next trigger makes the retry. None of them is an
    instance.

## Merge of main at b324f8d3

PR #2210 conflicted with `main` at `b324f8d3`, so this merge resolves only the conflicts, keeping
both sides' intent: the Budgets table, the retired-requirement rows and sections, R-FAIL-9's two
renamed references, `claiming`'s destructure in `src/scheduling/loop.mjs`, the network-boundary
inventory entries for the lines that moved, and the regenerated test matrix. Merged, `npm run
budget:package` measured `src/scheduling/` at 3,283 lines, 8 over L3's 3,275, because `main` had
added L3 lines since `390ecac5`. On the owner's ruling at 2133#8230465199, L3's row rises by 10 to
3,285 and L6's row gives the 10, so the package total stays 15,790.

## Round 6

Both round-5 judges found a defect that round 5's own retry introduced. A pull that takes a trial
hands the trigger closers but no closed admission record, so `closed` is undefined. The trigger had
already turned the pull's notices into failures before it retried each unattached closer's notice,
so a retry that failed was recorded as `notice.failed` and never reached the caller or the verb's
output. `R-SCHED-175`'s refused-opening row and the "Failure model" require both.

`32e3b934` moves that conversion after the retries, so each failed retry is reported once, beside the
trial card's result and its event; where `closed` is defined, its notices still go with the answer
as before. Each reproduction became a case that failed first:

- In "rigger once and rigger run, invoked…", the cases "rigger once" and "rigger run, no reset time,
  and the status issue's opening refused at the trial" check that the verb says the refusal once,
  naming the hold and the step, beside card #10's result.
- The delayed close-history case runs twice: once with the retry made, as before, and once with its
  timeline read refused ("…its notice's read of the timeline refused again"). The second checks that
  the caller is told once, naming the hold and the step.

The Temporal path in `activities.mjs` has no loss of its own. Its settles log a failed notice and
leave the hold for the engine's next trigger (`notified`, `limitSettled`), and that trigger is the
shared one fixed here. Both judges probed the maker, judge and routed settles and found the same.

### Round 6's receipts

At `32e3b934`, `npm run mutation:receipt` against `test/usage-limit.test.mjs`:

| Mutant | Pattern | Result |
|---|---|---|
| A trial's notices never become failures (`closed === undefined && closers === undefined`) | "rigger once and rigger run, invoked" | killed |
| The same | "only where the issue carried the status label" | killed |
| Each notice reported twice | "only where the issue carried the status label" | killed |
| Each notice reported twice | "rigger once and rigger run, invoked" | survived: the verb prints a repeated failure once, so the verb case cannot see a doubled report; the close-history case checks it at the caller |

### Round 6's checks

At `32e3b934`, the commit hook's suite passes 7,059 tests and fails none. `budget:package` measures
15,772 production lines against 15,790, and `src/scheduling/` at 3,283 against L3's 3,285: the fix
moves lines and adds none.

### The class, searched

- **A notice failure turned into a failure before the step that can add one**:
  `grep -n "notices.map(noticeFailure)\|notices.push" src/scheduling/loop.mjs`, at `32e3b934`.
  The trigger's conversion now follows its retries, and its throw adds the notices only where
  `closed` carries them, so each is reported once. The other hits are no instance: `follow`'s and
  `reopened`'s pushes (1071, 1194 to 1206) run before the take returns; the take's catch (438), the
  limit settle (1033) and the run's hand-over (2161) each convert after every push in their scope.

## Round 7

Round 6's architect found that a trial could still lose its retried notice. L0 answers an opening
that returned an issue number without the label asked for as `made` (`ARCHITECTURE.md`, "L0's call
events"), and L2 returns that step with its cause and mark but no `unrecorded` list. `noticeFailure`
named a refused record for every made step and listed `unrecorded`, so it threw on that answer.
Round 6 sends a trial's retried notice through it before `boundary.carryClaim`, so the throw lost
the opening's cause and the trial, whose slot was already reserved.

`707516f8` fixes the formatter, the root: a made step names a refused record only where `unrecorded`
is given, as `once` already says a made step (`src/cli/once.mjs`), and the notice it carries holds
`unrecorded` only where one was given. The trial dispatches and releases as before.

"rigger once and rigger run, invoked…" gains "rigger once" and "rigger run, no reset time, and the
status issue opened at the trial without its label". Each failed first, with no trial admitted. Each
checks that the trial runs and its card's result is said, that no `notice.failed` is recorded, and
that the verb says "openIssue created issue #90 without label rigger:status" once, after "hold a
made its step to open the status issue", naming no unrecorded events. The round-6 refusal and
timeline cases stay green. The network-boundary inventory takes the formatter's new line text.

### Every caller of `noticeFailure`

`grep -n "noticeFailure" src/scheduling/*.mjs`, at `707516f8`: 438 (the take's catch), 1033 (a
limit's reopening), 1040 (a usage-limit hold's notice), 1893 and 1916 (the trigger) and 2162 (the
run's hand-over), all in `loop.mjs`. Each hands the notice through to the formatter unchanged, and
`noticeFailed` (55) passes `unrecorded` through as L2 gave it, so each now says a made step with no
`unrecorded` list without throwing. 1033's notices come from `notice.close`'s failures, which carry
no `made`. `activities.mjs` does not call it; `once.mjs` says the closed path's notices itself and
already handles a made step with none.

### Round 7's receipt

At `707516f8`, `npm run mutation:receipt` with a made step always naming a refused record
(`unrecorded === undefined ?` replaced by `false ?`), against "rigger once and rigger run, invoked":
killed by "rigger once, no reset time, and the status issue opened at the trial without its label".

### Round 7's checks

At `707516f8`, the commit hook's suite passes 7,076 tests and fails none. `budget:package` measures
15,772 production lines against 15,790, and `src/scheduling/` at 3,283 against L3's 3,285.

## Searches

- Citations (acceptance items 3 and 4):
  `git grep -n -P "R-SCHED-(23|172)(?!\d)" -- src test docs/spec/requirements docs/guide.md ARCHITECTURE.md`.
  At the head: no hits.
- Timers and the dev server in the added test lines (item 15): `git diff -U0 <base> -- test`, its
  added lines searched for `setTimeout|setInterval|devServer|dev-server|startDevServer|TestWorkflowEnvironment|createLocal|sleep(`,
  case ignored. At the head: no hits. The added tests run on `test/loop-clock.mjs`'s manual clock
  or `MockActivityEnvironment`.
- Changed existing test lines (item 17): `git diff -U0 <base> -- test`, its removed lines not
  matching `R-SCHED-(23|172)(?!\d)`. At the head: the six `test/network-boundary.test.mjs`
  inventory lines and the observer's re-export line set out above.

## Preflight

`npm run preflight -- 2133` at `6f61e1d1` passes every check, `lands-in` among them, once the card's
"Lands in" listed each requirement file by its full path. At `3f31aebc` it had failed `lands-in`
on the range "`R-SCHED-174.md` to `R-SCHED-176.md`" and the deleted files' bare names.

Within `src/scheduling/loop.mjs` and `activities.mjs`, the change reaches beyond the functions "Lands
in" names: `claiming`'s arguments and `start`, the hold's `close` call, and when a dispatch started,
in `loop.mjs`; `closed`, `notified`, `routedRole` and `dispatchRole` in `activities.mjs`. Each carries
what the named functions need: the closer's `limit` and card, the time a dispatch started, and the
quiet notice of a refused trial.
