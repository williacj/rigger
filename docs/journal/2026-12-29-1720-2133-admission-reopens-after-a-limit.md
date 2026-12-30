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
