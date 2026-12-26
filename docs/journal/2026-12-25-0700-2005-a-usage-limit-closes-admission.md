<!-- ABOUTME: Records how a dispatch stopped at a usage limit closes admission, the states it was tested in, the evidence for each acceptance item, and what stays unmeasured. -->
# A provider's usage limit closes admission

Card #2005, acceptance digest `c34d1998409d7339c4d2db4dc61ea021a5fcedcf0f2311c1f0e9c16cddd742df`, 21
items. The pull request is #2059; its maker is Claude and its judge is Codex. Round one ruled on
`7466728a` at 18 items, round two on `0fa8cfbc` at 21, and round three on `8a2eeb0e` at 21. This entry
describes the head offered after round three. The card's code was last changed at `1c65a707`. `main` was
merged after that, `8d9a0d54` at `d6910611` and `0b838085` at `b3b8642f`, and one test came last, at
`c445305b`.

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

In round two the code was written before its tests. The tests were then run against the source the
judges had ruled on, which "Runs" reports.

### Why `refusingSink` changed

The item on existing test lines allows a change `D33` rule 3 reaches. Measured with
`test/admission-events.test.mjs`, 12 tests:

| State | Result |
|---|---|
| the base, `bb0aa7e4` | 12 pass |
| the head, the helper as at the base | 12 pass |
| the same, and the engine leaves out the refused event's name | 9 pass; the two tests that look for the name stay green |
| the head, the helper changed | 12 pass |
| the same, and the engine leaves out the name | 7 pass; those two now fail |

- Rule 3.3 does not reach it, since the file passes at the head without the change.
- Rule 3.2 does. The architect's finding 3 names the class, and its search returns that file at the judged
  head, so `R-CARD-42` makes the two tests this card's. Rule 3 extends to a helper such a test loads.
- The file declares the same requirements, and its tests now prove more.

## What an attack before round three changed

An independent architect ran 994 combinations of faults through `rigger once` and `rigger run` at
`209250e9`. The rule for the closer held. Two faults were found and fixed, tests first:

- **A limit met after a `resume` in the same claim left admission open.** L3 remembered a card's hold for
  the whole claim. It now forgets a hold whose closer is gone, so a second judge, or the role a maker's
  escalation goes to, closes admission again. The earlier hold still answers where its closer is listed,
  its close failed, or admission cannot be read. A judge whose environment fails twice after the limit and
  the `resume` goes through the same check.
- **A closer shown to be gone was said to be in doubt** where another entry in the directory could not be
  read. Only the directory's own failure, or an entry named for that hold, now leaves it in doubt.

The first fix must keep the id of a closer its notice could not read. Without it the card's next limit
links a second closer beside the first, and one test covers that.

## What round three changed

- **The card states a limit of the build.** Round three found that a failed read of admission after a
  `resume` loses a later limit under the same claim. The card now says so, and its items 5 to 10 except
  it. No code changed for it. The comment on `stands` in `src/scheduling/loop.mjs`, and one in
  `test/usage-limit.test.mjs`, now agree with it.
- **One import line is as it was at the base.** "Changes to existing tests" gives that.

## A later limit a claim can miss

Until a claim ends, L3 remembers its card's first hold, whether a usage limit or two failures caused it.
It takes that hold as answering a later limit under the claim in two cases where admission may not be
closed:

- The hold's closer has been removed, and admission cannot be read when the later limit is met.
- The hold's closer was not saved, or nobody could tell whether it was.

In both, Rigger links no closer for the later limit, does not report it, and does not tell the owner of
it. Once admission can be read, it is open unless another closer stands. A later dispatch that a usage
limit stops then closes admission, unless one of these cases holds again.

## With an answer that ends a skip

#1993, merged at `b3b8642f`, has a run with no clock trigger take a card up again once the owner answers
its escalation. The two rules meet where a limit holds admission closed:

- **A pull that ends a skip claims nothing past a closed admission.** L3 reads the answers first, then
  admission, and takes its claims in the same turn as that read.
- **The answer is still acted on once admission reopens.** The skip has ended by then, so a later pull
  answers the card as any other. Where the run ended first, the next invocation reads the answer.

#1993's test of an answer during a closed admission uses a closer made by hand, and no test joined its
rule to a limit's. `test/answered-skip.test.mjs` gained one. The card's own escalation role meets the
limit, the owner answers while the closer stands, and the run claims the card only after the closer goes.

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

The card's "What this does not do" leaves out two processes on one state directory while a closer is being
saved, a `resume` between a link that reports a failure and the read after it, and a read of admission
just before printing. The last matters to a hold after two failures (`R-FAIL-8`). The command prints the
closer its notice found once the pull's other cards end, as at the merge base.

`test/hold-close.test.mjs`'s test of a closer whose event is refused passes unchanged.

## Mutations

Each is one `npm run mutation:receipt` run over `test/usage-limit.test.mjs`, unless its row names another
file. Every unmutated run passed, and each killed mutant failed on assertions of the named test. The rows
ran at four heads:

- At `c445305b`: the two over `test/answered-skip.test.mjs`.
- At `d6910611`: every row on `settledJudge`, on a run, and on L3 but one. L3's one closer for each judge
  was first killed at `6f98ada7`, and again here with a changed anchor. The receipt for a dropped notice
  did not apply at first, for the same reason, and ran again with the line as it now stands. The one for a
  saved closer taken for one not saved gave no verdict twice over the whole file, since the mutant cancels
  a test that waits. Its verdict is from three named tests of that file.
- At `614b82f4`: "any failed link for one made", the two on a failed read, and the closer the commands
  print. `src/scheduling/admission.mjs` has not changed since.
- At `6f98ada7`: the rest. The lines they mutate have not changed since.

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
| L3 hands on a closer its notice found gone | killed | the hold after two failures, removed |
| admission's failure leaves out the refused event's name | killed, over `test/admission-events.test.mjs` | that file's checks for the event's name |
| L3 remembers a card's hold for the whole claim, for the next limit | killed | a limit after a `resume` in one claim |
| the same, for a judge whose environment fails twice | killed | the same test's row for that judge |
| L3 keeps only the last close's failures | killed | the pull reports what failed of each close |
| L3 loses the id of a closer its notice could not read | killed | no second closer beside one that stands |
| L3 closes again though the first close failed | killed | no close after a close that failed |
| L3 closes again though admission cannot be read | killed | no close while admission cannot be read |
| L3 is in doubt of a closer for any unreadable entry | killed | another entry that cannot be read |
| L3 is in doubt only for the directory's own failure | killed | the closer not read again |
| a no-clock run claims past a closed admission | killed, over `test/answered-skip.test.mjs` | an answer while a limit holds admission closed |
| a no-clock run's skip outlasts the answer that ends it | killed, over `test/answered-skip.test.mjs` | the same |

At `614b82f4` the mutant that hands on a closer its notice found gone survived, since a usage limit prints
no such field. The test of a hold after two failures was added for it, and kills it.

`npm run proof:diff -- test/usage-limit.test.mjs` ran at two heads, and every test passed at each:

- At `614b82f4` against `1ae84cf1`, 25 tests prove, seven pass at both, and the other 96 reach no verdict
  at the base, where no adapter has `usageLimit`. The seven are the rows that are out, and the Codex
  message that is no string. They hold today's answer still, and six of the mutants above red them.
- At `d6910611` against `8d9a0d54`, no test reaches a verdict at the base. Tests added since wait there
  for a closer that never comes, so one is cancelled and the tool gives the whole run no verdict. The
  mutants above are the evidence for those tests.

Over `test/answered-skip.test.mjs`, `proof:diff` at `c445305b` against `0b838085` passes all 56 at the head.
The added test fails at the base, on the admission directory that no closer has made there, which the tool
counts as no verdict. The other 55 pass at both.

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
- `test/answered-skip.test.mjs` gained an import on a line of its own and one test. `8a2eeb0e` had
  rewritten its import line instead, which the architect found in round three.
- `git diff -U0 origin/main...HEAD -- test`, read hunk by hunk after that fix, shows no other existing
  line changed beyond those this section and "Why `refusingSink` changed" name.
- `test/loop-agent.mjs` and `test/in-process-fixtures.mjs` gained lines, and lost none, so a logical
  Codex session can print and exit as its test sets.

## Runs

The commit hooks run only the test files a change touches. At the merge `b3b8642f` they ran 5,433 tests:
5,431 passed, 0 failed and 2 were marked todo. `test/usage-limit.test.mjs` passes, 145 with its rows, and
so do `test/hold-close.test.mjs`, 21, and `test/answered-skip.test.mjs`, 56.

Against the source round two judged, 51 of the 128 tests the first file then held failed, and none of
them in the rows where the closer was never made. Against the source the attack ran on, the tests added
for its two faults failed, save the two that a second limit makes no close. Those guard the fix, and its
mutants red them.

`matrix:check`, `lint:spec-style`, `check:references`, `check:ids`, `check:paths`, `check:words`,
`check:headers`, `budget:package` and `budget:instructions` each exited 0.

The push of `8a2eeb0e` ran the whole deterministic tier there: 9,023 tests, 9,021 passed, 0 failed and 2
marked todo.

These host files passed at `8a2eeb0e` on two other Macs, 80 tests and 0 failed. Under `src/`,
only the comment on `stands` has changed since.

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
