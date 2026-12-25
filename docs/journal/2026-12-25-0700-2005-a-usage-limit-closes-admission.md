<!-- ABOUTME: Records how a dispatch stopped at a usage limit closes admission, the states it was tested in, the evidence for each acceptance item, and what stays unmeasured. -->
# A provider's usage limit closes admission

Card #2005, acceptance digest `00d5a39a12eb8d176e048d441d3577575b336f5c108d195949dc604e0913558c`, 21
items. The pull request is #2059; its maker is Claude and its judge is Codex. Round one ruled on
`7466728a` at 18 items, and round two on `0fa8cfbc` at 21. This entry describes the head after round two.
The code under `src/` was last changed at `6f98ada7`, on `main` at `1ae84cf1`, and the tests at `9c3c2821`.
`main` at `bb0aa7e4` was merged after that.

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

## What round two changed

Each finding names a fault class. These are the searches of the whole head, run at `6f98ada7`, and what
became of each hit.

- **A failed check taken as proof of absence.** `git grep -nE "catch \{|return false" --
  src/scheduling/admission.mjs` finds four places. Two turn a thrown value into words, and one answers
  "gone" on `ENOENT` alone. The fourth is the removal of the temporary file, which called that file left
  whenever the call failed. It now reads the file. The faulty check itself is gone.
- **A closer handed on after a read found it gone.** `git grep -nE "await notify\(" --
  src/scheduling/loop.mjs` finds three calls. `closing` hands a closer on and now drops one its notice did
  not find. The other two carry only failures.
- **A double that supplies the name a refused admission event is checked for.** The architect's search,
  `git grep -nF -e admission.close -e 'admission\.close' -- test`, mostly finds checks of recorded events,
  which take nothing from a refusal. These hits check a report's words:
  - Two in `test/usage-limit.test.mjs` had the fault. Their refusals now say only `EIO`.
  - One in `test/admission-events.test.mjs` had it, through `refusingSink` in `test/admission-world.mjs`.
    So did that file's two checks for `admission.open`. `R-CARD-42` makes them this card's, and
    `refusingSink` now says only `EIO`.
  - Those in `test/hold-close.test.mjs` and `test/pause-resume.test.mjs` need the engine's own words
    before the name, so they are no instances.
  - Doubles for other layers' events were not examined.
- **A field read without its type.** Of the fields the two `usageLimit` functions read, only Codex's
  `message` was converted. The adapter test now gives each field of both adapters a wrong type.

The check that a reason claims no second attempt also refused the true words "one attempt". It now
refuses only a claim of two.

## A closer's steps

What Rigger says and does after it tries to save a closer follows from what the disk shows when it looks,
and not from which call failed. A link whose call failed proves nothing, so `src/scheduling/admission.mjs`
then reads the closer's name once. That one read replaces a comparison of two files' identities. The
notice reads admission again before it writes.

Each row ran through `rigger once` and through a `rigger run` its clock trigger keeps up, over a real
directory. Each checks the closers on disk, the status issues, the printed words and whether the run goes
on. "Made" means that the call took effect and still failed.

| What the disk shows | Rows | What Rigger says and does |
|---|---|---|
| the closer is there | nothing fails; the link made; the removal of the temporary file fails, or is made; the event refused, or made; the link made and the event refused, with and without the temporary file left | saved: the status issue opens, a refused event is named, a run goes on |
| the closer was never made | the temporary file's opening, write or close fails or is made; the link fails | not saved; no status issue; a run ends |
| `resume` removed the closer | before the removal of the temporary file, the event, each read for the notice, or its first rename, each with the event taken and refused | nothing says it closes admission or was not saved; a refused event is named; a run goes on |
| the link failed, and the closer's opening, status, read or close fails too | the link made or not; the read failing once or for good | whether it was saved cannot be told; no status issue; a run ends |
| the closer is made, and the notice cannot read it again | the directory's status or listing, or the closer's opening or read, failing once or for good | whether it still closes admission cannot be told; a run goes on, and its next pull that can read the closer makes the notice |

Two choices follow from the card and from "Failure model":

- **A run ends where Rigger cannot tell.** The card lets a run go on for a closer that is saved. "Failure
  model" has a run that could not save one pull no further card, and a pull while admission may be open
  would dispatch into the limit. The next invocation reads the closer, claims nothing and makes the
  notice, which has a test of its own.
- **A closer removed between a failed link and the read is reported as not saved.** The disk then looks
  as it does where the closer was never made, and nothing tells the two apart.

One ordering is not covered. A hold after two failures (`R-FAIL-8`) keeps the closer its notice found, and
the command prints that closer once the pull's other cards end. A `resume` between the two is not read
again, as at the merge base. A closer gone by its notice is not printed, which a test shows.

`test/hold-close.test.mjs`'s test of a closer whose event is refused passes unchanged.

## Mutations

Each is one `npm run mutation:receipt` run over `test/usage-limit.test.mjs`, unless its row names another
file. They ran at `6f98ada7`, or, from "any failed link for one made" on, at `614b82f4`, which changes no
file under `src/`, unless the row names another commit. Every
unmutated run passed, and each killed mutant failed on assertions of the named test.

| Changed | Status | Failing test, or the fact changed |
|---|---|---|
| the closer's words "was stopped at" become "met" | survived, all 128 tests run | the exact words of the reason, which no requirement fixes |
| the status issue's label "Limit resets" becomes "The limit lifts" | survived, all 128 tests run | a field's label |
| "its reset time is not known" becomes "when it resets is unknown" | survived, all 128 tests run | the words for a time not known |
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
| the Codex adapter converts a message that is no string | killed | the array message, and each adapter |
| L3 takes a closer saved with its event refused for one not saved | killed | the closer there, the closer removed, and the run kept up |
| L3 notices that closer and still ends the run | killed | the closer there, the closer removed, and the run kept up |
| L3 drops the refused event | killed | the closer there, and the closer removed |
| admission's failure leaves out the refused event's name | killed | the closer there, whose refusal says only `EIO` |
| L3 reports only the sink's own words | killed | the same |
| admission takes any failed link for none made | killed | the closer there |
| admission takes any failed link for one made | killed | the closer never made |
| admission takes a failed read for absence | killed | neither claimed |
| admission takes a failed read for a closer | killed | neither claimed |
| L3 says "not saved" where nobody can tell | killed | neither claimed |
| a run goes on where nobody can tell | killed | neither claimed |
| admission's failure carries the closer where the commands print it as standing | killed | the closer removed |
| L3 says nothing where the notice cannot read the closer again | killed | the closer not read again |
| L3 hands on a closer its notice found gone | killed, at `9c3c2821` | the hold after two failures, removed |
| admission's failure leaves out the refused event's name | killed, over `test/admission-events.test.mjs` | that file's checks for the event's name |

At `614b82f4` the mutant that hands on a closer its notice found gone survived, since a usage limit prints
no such field. The test of a hold after two failures was added for it, and kills it.

`npm run proof:diff -- test/usage-limit.test.mjs` exited 0 at `614b82f4` against `1ae84cf1`: every test
passed at the head. The rows that are out, and the Codex message that is no string, pass at both, since
they hold today's answer still; six of the mutants above red them. Every other test fails or reaches no
verdict at the base, where no adapter has `usageLimit`. The test added at `9c3c2821` was not in that run;
the mutant above is its evidence.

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

The commit hooks run only the test files a change touches. At the merge `6f98ada7` they ran 7,575 tests:
7,573 passed, 0 failed and 2 were marked todo. The whole deterministic tier has not run at this head. The
push runs it, and lands only where it passes. `test/usage-limit.test.mjs` passes, 133 with its rows, and
so does `test/hold-close.test.mjs`, 21. Against the source round two judged, 51 of the 128 it then held
failed, and none of them in the rows where the closer was never made. `matrix:check`, `lint:spec-style`,
`check:references`, `check:ids`, `check:paths`, `check:words`, `check:headers`, `budget:package` and
`budget:instructions` each exited 0.

These host files passed at `0fa8cfbc`, before round two, on another Mac, one file at a time. They run again
at the pushed head, which this entry cannot record; #2059 gives that result.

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
