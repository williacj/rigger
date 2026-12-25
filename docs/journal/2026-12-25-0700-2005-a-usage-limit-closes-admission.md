<!-- ABOUTME: Records how a dispatch stopped at a usage limit closes admission, the states it was tested in, the evidence for each acceptance item, and what stays unmeasured. -->
# A provider's usage limit closes admission

Card #2005, acceptance digest `00d5a39a12eb8d176e048d441d3577575b336f5c108d195949dc604e0913558c`, 21
items. The pull request is #2059; its maker is Claude and its judge is Codex. Round one ruled on
`7466728a` at 18 items. This entry describes the head after it. The code and tests were last changed at
`397a4532`, on `main` at `c3ccefb2`, and the commit after it changes this entry alone.

## What round one changed

- `R-SCHED-172` replaces `R-SCHED-4`, which left no room for a usage limit to close admission, and
  `ARCHITECTURE.md` takes the card's changes 4 to 6.
- The pull said a closer was not saved where only its `admission.close` event had been refused. It now
  counts that closer as saved, as the table "A closer's steps" shows.
- The tests in `test/usage-limit.test.mjs` look for the facts of a reason and of the status issue, and
  not for a label, a line's layout or one sentence.
- A stray heading left `docs/spec/requirements-retired.md`.

## Where it lives

- Each adapter's `usageLimit(stdout)` reads its CLI's own event lines. `src/execution/run.mjs` asks it
  about a dispatch that exited non-zero within its time, and puts `{ provider, resetsAt }` on the result.
- `usageLimitAnswer` in `src/workflow/transitions.mjs` answers `hold`. `dispatchRole` in
  `src/scheduling/loop.mjs` asks it, so one call covers a maker, a judge and an escalation role. It
  closes admission before it hands the outcome back, and so before L2 reads the forge.
- `settledJudge` in `src/workflow/judges.mjs` records no `judge.failed` for a limited judge that left no
  verdict it can read.
- The settle goes on whatever became of the hold. A closer that could not be saved, or a notice that
  failed, is reported once the card's work ends, so the pull then fails.

## The states it must hold in

Each is a test in `test/usage-limit.test.mjs`.

| State | What happens |
|---|---|
| a maker, a judge or an escalation role is stopped | admission closes, naming the provider and the reset time or that it is not known |
| every read of the forge after the dispatch fails | admission still closes, and the pull reports the notice it could not make |
| the status issue cannot be opened, and a later invocation runs | that invocation opens it, with the same facts, and dispatches nothing |
| two cards are stopped in one pull, and the owner paused meanwhile | each card links its own closer, and one status issue names both |
| two judges of one card are stopped | one closer |
| the sink refuses the dispatch's end | the result still carries the limit |
| a limit falls between two real failures of a judge | the two failures count, and the limit does not |

## A closer's steps

What the pull says of a closer must match what the disk holds. `src/scheduling/admission.mjs` saves a
closer by making the directory, listing it, writing a temporary file and linking the closer to that file.
It then removes the temporary file and records `admission.close`. Whatever fails before the link leaves no
closer, so nothing needs reading back. After the link a failure of its own carries the closer to L3. The
fault class is a report about a closer that the disk contradicts. The search
`git grep -nE "not saved|unsaved" -- src/scheduling src/cli` found it at two reports in
`src/scheduling/loop.mjs`, the usage limit's and the hold's after two failures. Both take the closer from
one function, `closing`, so the correction there answers both.

| What fails | Disk | What the pull says and does |
|---|---|---|
| the directory cannot be made, listed or written | no closer | not saved; no status issue; the card is settled |
| the link is refused | no closer | the same |
| the link is made and its call fails | the closer | nothing failed; the status issue opens |
| the temporary file is left | the closer | the same |
| the event is refused, alone or after either row above | the closer | names the event as unrecorded; the status issue opens; the card is settled |
| the event is refused and the closer is gone before its notice | no closer | names the event; no status issue; admission is open |
| the event is refused in a `run` a clock trigger keeps up | the closer | the run polls on, and pulls again once admission reopens |

`test/hold-close.test.mjs`'s test of a closer whose event is refused passes unchanged. The failure for a
card held after two failures now says "an event of its hold went unrecorded", since that event may be the
closer's own.

## Mutations

Each is one `npm run mutation:receipt` run at `397a4532` over `test/usage-limit.test.mjs`. Every
unmutated run passed, and each killed mutant failed on assertions of the named test.

| Changed | Status | Failing test, or the fact changed |
|---|---|---|
| the closer's words "was stopped at" become "met" | survived, all 40 tests run | the exact words of the reason, which no requirement fixes |
| the status issue's label "Limit resets" becomes "The limit lifts" | survived, all 40 tests run | a field's label |
| "its reset time is not known" becomes "when it resets is unknown" | survived, all 40 tests run | the words for a time not known |
| `settledJudge` ignores the limit | killed | twice at one head |
| `settledJudge` excuses every non-zero exit | killed | a judge that exits non-zero twice |
| L1 asks about a dispatch that ran past its time | killed | the "ran past its time" row |
| L1 asks about a zero exit | killed | the "exited successfully" row |
| the Claude Code adapter ignores `status` | killed | the "refuses nothing" row |
| the Claude Code adapter reads the event in an agent's text | killed | the "quoted" row |
| L3 links a closer for each judge | killed | two judges of one card |
| L3 drops a failed notice or closer | killed | the failed reads, and the closer not saved |
| L3 skips a limit met while admission is closed | killed | met while admission is closed |
| L3 asks for makers and judges alone | killed | the role an escalation goes to |
| L3 asks after a read of the forge, without waiting | killed | the failed reads |
| the status issue is written as for two attempts | killed | the status issue |
| the Codex adapter takes any `turn.failed` | killed | each adapter answers from its own events |
| L3 takes a closer saved with its event refused for one not saved | killed | the event refused, the closer gone, and the run kept up |
| L3 notices that closer and still ends the run | killed | the run kept up |
| L3 drops the refused event | killed | the event refused, and the closer gone |
| admission takes a link made with a failed call for none | killed | the link made though its call failed |
| admission takes any failed link for one made | killed | the link refused |

`npm run proof:diff -- test/usage-limit.test.mjs` passed at the head and failed at the base. The five
rows that are out pass at both, since they hold today's answer still; five of the mutants above red
them. Every other test fails or reaches no verdict at the base, where no adapter has `usageLimit`.

The comment above each added test in `test/usage-limit.test.mjs` names the defect it catches. These
tests read no fact the three surviving mutants changed, and no other unfixed fact: the row test, the
judge that fails twice with no limit, the adapter table and the L1 test.

## Changes to existing tests

- Every line under `test/` that cited `R-LOOP-25` cites `R-LOOP-50`, and changed in no other word.
- Every line under `test/` that cited `R-SCHED-4` cites `R-SCHED-172`, and changed in no other word but
  one comment in `test/loop.test.mjs`, which says that `R-SCHED-172` names what changes admission. The
  search `git grep -nwE "R-SCHED-4|R-LOOP-25" -- src test ARCHITECTURE.md docs/spec/requirements` finds
  nothing.
- `test/network-boundary.test.mjs` holds a reviewed copy of each source line that names a dispatch. It
  passed at the base and failed here, so `D33` rule 3.3 reaches it. The entries for the changed lines
  carry their new text, and two lines gained entries. It declares `R-SAFE-11` still, and no check in it
  changed.
- `test/loop-agent.mjs` and `test/in-process-fixtures.mjs` gained lines, and lost none, so a logical
  Codex session can print and exit as its test sets.

## Runs

`test/usage-limit.test.mjs` passes, 40 tests, and so does `test/hold-close.test.mjs`, 21. The push of
this entry runs the whole deterministic tier, and it lands only where that passes. `matrix:check`,
`lint:spec-style`, `check:references`, `check:ids`, `check:paths`, `check:words`, `check:headers`,
`budget:package` and `budget:instructions` each exited 0.

These host files passed at `2079ec07`, before round one, on two other Macs, one file at a time. They run
again at the pushed head, which this entry cannot record; #2059 gives that result.

| File | Tests passed |
|---|---|
| `once-host` | 8 |
| `escalation-loop-host` | 35 |
| `escalation-once-host` | 4 |
| `loop-host` | 7 |
| `loop-pull-host` | 7 |
| `judge-dispatch-host` | 6 |
| `dispatch-activities-host` | 10 |
| `provider-codex-host` | 3 |

The rest of the host tier was not run.

## What stays unproved

- No limit was provoked, and no provider session was started. The Claude Code shape is the card's
  record of 2.1.358. The Codex shape was read in its source at `rust-v0.179.0` and was not measured.
- Neither CLI was measured at a limit reached part-way through a session.
- A limit whose engine dies between the dispatch's end and the closer is lost. The next dispatch meets
  the same limit and closes admission then, and no judge is charged meanwhile.
- `rigger once` prints nothing of its own about the closure on the pull that meets the limit. The
  status issue, the closer and the next pull's output each say it. `src/cli/` is outside "Lands in".
