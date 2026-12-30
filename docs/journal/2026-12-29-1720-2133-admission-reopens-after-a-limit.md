ABOUTME: Journal for #2133: admission reopens by itself after a usage limit resets, with the evidence.

# #2133 — Admission reopens after a usage limit

Branch `rigger-2133`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names. Route, from
`rigger.config.mjs` and the card's one label `type:change`: kind `change`, maker `engineer` on
`claude`, judges `reviewer` and `architect` on `codex`. The base is #2128's branch at `85bca8b9`.

## The proposal

The card's proposal names these checks. Each was run at the base, `85bca8b9`.

| Check | Result at `85bca8b9` |
|---|---|
| `git grep -c "proves R-SCHED-23\|proves R-SCHED-172"`, summed | 120: 119 lines under `test/`, and 1 in `docs/spikes/existing-suite-audit.json`. The same command gives 120 at `bf674e1f` too, so the card's 119 counts `test/` alone. |
| `src/substrate/providers/codex.mjs`, "Codex gives no reset field" | present, at line 149 |
| `R-FAIL-9` built by #2005 | `d6a5675d` merges main into #2071 "with #2005" |
| Claude's and Codex's published limits | not rerun: web pages, read by the card's author on 2026-12-26, which no ref holds |

At the head the same `git grep` gives 1, the spike audit's line, which is outside `test/`, `src/`,
`docs/spec/requirements/` and `docs/guide.md`.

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
- "a trial admits one card and no other…": a second card admitted under one trial; a trial outliving
  its invocation.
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
