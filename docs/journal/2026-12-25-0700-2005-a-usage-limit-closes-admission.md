<!-- ABOUTME: Records how a dispatch stopped at a usage limit closes admission, the states it was tested in, the evidence for each acceptance item, and what stays unmeasured. -->
# A provider's usage limit closes admission

Card #2005, acceptance digest `09b76e99c3469ab801558b71a4ba0fef4704e1588e0d1b6112e7d281cb2a135a`, 18
items. Built on `main` at `dc940671`, which holds #2006. The code and tests were run at `2079ec07`; the
commits after it merge `main` at `5a47eb63` (#2021 and #2034, which touch no file this card changes) and add
this entry. The pull request's maker is Claude and its judge is Codex.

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
| the closer cannot be saved | the card is settled, and the pull reports it |
| the sink refuses the dispatch's end | the result still carries the limit |
| a limit falls between two real failures of a judge | the two failures count, and the limit does not |

## Mutations

Each is one `npm run mutation:receipt` run at `2079ec07` over `test/usage-limit.test.mjs`. Every
unmutated run passed, and each killed mutant failed on assertions of the named test.

| Changed | Status | Failing test, or the fact changed |
|---|---|---|
| the closer's words "was stopped at" become "met" | survived, all 28 tests run | the exact words of the reason, which no requirement fixes |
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

`npm run proof:diff -- test/usage-limit.test.mjs` passed at the head and failed at the base. The five
rows that are out pass at both, since they hold today's answer still; five of the mutants above red
them. Every other test fails or reaches no verdict at the base, where no adapter has `usageLimit`.

The comment above each added test in `test/usage-limit.test.mjs` names the defect it catches. These
tests read no fact of the reason's wording that the first mutant changed, and no other unfixed fact:
the row test, the judge that fails twice with no limit, the adapter table and the L1 test.

## Changes to existing tests

- Every line under `test/` that cited `R-LOOP-25` cites `R-LOOP-50`, and changed in no other word. The
  search `git grep -n R-LOOP-25 -- src test ARCHITECTURE.md docs/spec/requirements` finds nothing.
- `test/network-boundary.test.mjs` holds a reviewed copy of each source line that names a dispatch. It
  passed at the base and failed here, so `D33` rule 3.3 reaches it. The entries for the changed lines
  carry their new text, and two lines gained entries. It declares `R-SAFE-11` still, and no check in it
  changed.
- `test/loop-agent.mjs` and `test/in-process-fixtures.mjs` gained lines, and lost none, so a logical
  Codex session can print and exit as its test sets.

## Runs

On macOS, one file at a time. All passed: `usage-limit`, `judge-answer`, `judge-dispatch`, `once`,
`role-dispatch`, `environment-retry`, `hold-notice`, `hold-notice-loop`, `hold-close`,
`hold-dispatch-ids`, `network-boundary`, `layer-boundaries`, `loop`, `dispatch-activities`,
`provider-codex`, `kept-output`, `maker-decisions`, `in-process-fixtures` and `private-free-policy`.
`matrix:check`, `lint:spec-style`, `check:references`, `check:ids`, `check:paths`, `check:words`,
`check:headers`, `budget:package` and `budget:instructions` each exited 0.

The push of `2079ec07` ran the whole deterministic tier, which passed. These host files ran at
`2079ec07` on two other Macs, one file at a time, with no failure:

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
