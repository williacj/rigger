<!-- ABOUTME: Journal for card #2105: a dispatch's failed read is read again for up to 55 seconds before it stands as a sign. -->

# A failed read is read again before it stands (#2105)

- **Branch:** `rigger-2105`, built by hand on #2104 and #2007, because `ARCHITECTURE.md` needs the owner's marker.
- **Route:** kind `change` and no `maker:codex` label, so `rigger.config.mjs` gives a Claude engineer and two Codex judges, reviewer and architect.

## What changed

L1 holds each dispatch in memory from its start until it settles. A failed read is pending there. L0 reads the
whole dispatch again a second after each try, and the failure stands 55 s after the first failed read began, or
30 s after a stop where that is sooner. Rigger's exit makes it stand at once.

## Budget

`npm run budget:package` counts 15145 lines at d485dbc3 and 15181 with the work below it, 36 more, all in L0. This
card's own 493 lines are L0's 209 and L1's 284, so their rows rise by 210 and 290, and the package by 500.
With `main` merged at 38a17190 the count is 15208, against 15,240.

## Each item and its test

`FR` is `test/failed-read.test.mjs`, `FL` is `test/failed-read-loop.test.mjs`.

| Item | Test |
|---|---|
| 1 | FR "a whole-table read that failed with none succeeding after it" |
| 2 | FR "a read of one part that fails as a dispatch ends", L2 to L5 |
| 3 | FR "a part whose reads keep failing is not settled by good reads of the group" |
| 4 | FR "a process past the bound on its kill", the sign at once; FL, the same case, no claim until t0 + 55 s |
| 5 | FL "while a dispatch's reads fail for 30 s and then succeed" |
| 6 | FR "a failure no read settles stands 55 s after" |
| 7 | FR "a read that fails after a failure was settled has 55 s of its own" |
| 8 | FR "the failure of a stopped dispatch stands 30 s after the stop" |
| 9 | FR item 2's test, L4; FR "a pass whose read hangs signals nothing in a group that took the id meanwhile", "a group ending whose confirming read fails" and "an exit during a pass kills its group only within a second" |
| 10 | FR "a descendant that left its group", E1 to E3 |
| 11 | FR "a dispatch whose failure was settled hands back"; FL "a card whose failed read was settled goes on" |
| 12 | FR "a command that prepares a dispatch settles only once" |
| 13 | FR "a scratch directory stays while its dispatch's failure is pending or stands" |
| 14 | FL "two passes that cannot read a live descendant's start time" |
| 15 | FR "a failure that stood while the command ran goes from the record"; W6, FR "where the record refuses the write that settles a dispatch" |
| 16 | FR "ending an earlier attempt whose failure is pending" |
| 17 | FR "O1 to O5" and "O6 to O9"; FR "ending three dispatches of one card settles within group ending's start-to-close" |
| 18 | FR "a pass whose read hangs lets another dispatch reach its time limit" |
| 19 | FR "acting on one of two dispatches whose groups have the same id" |
| 20 | FR "a group a read shows empty" |
| 21 | FR "an ending waiting for its second whole-table read" |
| 22 | FR "a failed read of when the command's process started rejects at once" |
| 23 | FR "Rigger's exit makes a pending failure stand at once" |
| 24 | FR "an exit during a pass leaves no process stopped", "an exit at any read of an ending", "an exit at any moment a pass waits", "an exit during a command's own ending" and "an exit signals no process that an earlier step of the ending has shown ended" |
| 25 | FR "a dispatch whose failure is pending is still in the record" |
| 26 | FR "a start that finds a recorded failure begins work only" |
| 27 | FL "a failure that stands while its command runs" |
| 28 | `test/directory-census.test.mjs` "a directory listing that passes L0's read deadline once" |
| 29 | the diff against the merge base; "Existing tests changed" |
| 30 | `docs/derived/test-matrix.md`; `npm run matrix:check` exits 0 |

Each added test's defect stands in the comment above it. `R-STATE-41` is claimed by none: a comment names #2106.

## Existing tests changed

`D33` rule 3.3: each passes at the base and fails at the head.

| Test | Behaviour kept | What changed |
|---|---|---|
| `sign-refusal`, "S9" and its verb row, `dispatch` | a dispatch whose descendants cannot be read stops the run | the descendants' start-time reads fail too |
| `maker-read-deadline` | no judge starts while the maker's directory stays unread | every listing hangs, so the scratch directory is named as well |
| `whole-table-settlement`, A2, B2, B2 at its time limit, the empty last reads, and "then both last reads fail" | the event names the failed read | no sign: later reads show no process alive (F2, E3) |
| `whole-table-settlement`, the two "leaving directory" rows with the sweep over first | the directory's sign and the dispatch's | the directory keeps failing |
| `whole-table-settlement`, three endings together | at most 5 s later than one last read | each wait has its own clock time; the base was measured again at 5050, 10050 and 15050 ms, with `process.mjs` as b6c66d50 has it |
| `network-boundary` | every reviewed line | copies of moved and changed lines, and entries for new ones |
| `dispatch-activities`, the Dispatch limits | group ending has a start-to-close alone, past 60 s | 300 s in place of 120 s, as the card has it |
| `directory-census`, four tests whose directory never answers | what each proves | `standsAfter` of 1 s |

## Runs

- Deterministic baseline, the merge commit's hook at 54491b75, which runs the test files the change
  reaches and not the whole tier: 204 files, 8458 tests, 8456 passed, 0 failed, 2 todo.
- The first commit of the work was refused: 194 files, 8394 tests, 8391 passed, 1 failed, 2 todo.
  The failure is the last of the defects below.
- Red: the O1 to O9 tests against the merge's sources: 22 tests, 3 passed, 19 failed.
- The commit 6f5fd960, by its hook: 194 files, 8394 tests, 8392 passed, 0 failed, 2 todo.
- The merge of `main` at 6151cffa, by its hook: 8 files, 118 tests, 118 passed.
- Host, macOS, `npm run test:host -- test/directory-census.test.mjs` at 6151cffa: 35 tests, 35 passed, 0 skipped.
- The commit 0965319b, by its hook: 8431 tests, 8429 passed, 0 failed, 2 todo.
- The merge of `main` at 439e5976, ecf73de3, by its hook: 10167 tests, 10165 passed, 0 failed, 2 todo.
- The merge of `main` at d7e0997c, 2672c69a, by its hook: 7446 tests, 7444 passed, 0 failed, 2 todo.
- The whole deterministic tier, `npm test` at 2672c69a: 10168 tests, 10166 passed, 0 failed, 2 todo.
- c932a469, which changes `failed-read` and `failed-read-loop` alone, by its hook: 196 tests, 196 passed, 0 failed, 0 todo.
- The merge of `main` at 38a17190, add6ea4d, by its hook: 8648 tests, 8646 passed, 0 failed, 2 todo.
- **The whole deterministic tier, `npm test` at add6ea4d: 10333 tests, 10331 passed, 0 failed, 2 todo.**
- `npm run preflight -- 2105` at c932a469: every check passed.

Every later commit of this card changes this entry alone, so add6ea4d holds the head's code and tests.

### Host files

macOS, each by `npm run test:host -- <file>` at 2672c69a: every host file that names a module this card changes. After
that commit, `src/` changed only by #2135's merge. The files that read or end processes ran again at add6ea4d, and the
last column marks them: each passed, with the same counts.

| File | Tests | Passed | Failed | Skipped | Again at add6ea4d |
|---|---|---|---|---|---|
| `kill-recorded` | 80 | 80 | 0 | 0 | yes |
| `restart-kill` | 23 | 23 | 0 | 0 | yes |
| `exit-cleanup` | 116 | 116 | 0 | 0 | yes |
| `never-stop` | 505 | 505 | 0 | 0 | yes |
| `dispatch` | 51 | 51 | 0 | 0 | yes |
| `directory-census` | 35 | 35 | 0 | 0 | yes |
| `activities-host` | 4 | 4 | 0 | 0 |  |
| `build-test-matrix-host` | 19 | 19 | 0 | 0 |  |
| `call-events` | 26 | 26 | 0 | 0 |  |
| `card-workflow-host` | 132 | 132 | 0 | 0 |  |
| `config-pin-readers` | 21 | 21 | 0 | 0 |  |
| `coordinator-launchers` | 162 | 162 | 0 | 0 |  |
| `dispatch-activities-host` | 15 | 15 | 0 | 0 |  |
| `escalation-once-host` | 4 | 4 | 0 | 0 |  |
| `event-sink` | 42 | 42 | 0 | 0 |  |
| `forge-runners` | 76 | 76 | 0 | 0 |  |
| `forge-spawn` | 22 | 22 | 0 | 0 |  |
| `gh-contract-host` | 65 | 1 | 0 | 64 |  |
| `guard-probe-kill` | 20 | 20 | 0 | 0 |  |
| `hold-close-verbs` | 44 | 44 | 0 | 0 |  |
| `host-contract` | 13 | 13 | 0 | 0 |  |
| `in-process-fixtures-host` | 23 | 23 | 0 | 0 |  |
| `init` | 134 | 134 | 0 | 0 |  |
| `judge-leftovers` | 61 | 61 | 0 | 0 | yes |
| `listing-stand-in` | 2 | 2 | 0 | 0 |  |
| `loop-host` | 7 | 7 | 0 | 0 |  |
| `loop-pull-host` | 7 | 7 | 0 | 0 |  |
| `loop-world-host` | 7 | 7 | 0 | 0 |  |
| `maker-dispatch` | 12 | 12 | 0 | 0 |  |
| `merge-activity-host` | 6 | 6 | 0 | 0 |  |
| `mutation-receipt` | 42 | 42 | 0 | 0 |  |
| `once-host` | 8 | 8 | 0 | 0 |  |
| `package` | 26 | 26 | 0 | 0 |  |
| `process-adapter` | 107 | 107 | 0 | 0 | yes |
| `process-fixtures` | 17 | 17 | 0 | 0 |  |
| `process-table` | 7 | 7 | 0 | 0 | yes |
| `read-deadline` | 7 | 7 | 0 | 0 |  |
| `restart-concurrency` | 7 | 7 | 0 | 0 |  |
| `run` | 27 | 27 | 0 | 0 | yes |
| `stand-in-agent` | 23 | 23 | 0 | 0 |  |
| `step-restart-kill` | 1 | 1 | 0 | 0 | yes |
| `suite-reaper` | 126 | 126 | 0 | 0 |  |
| `suite-test-bound` | 7 | 7 | 0 | 0 |  |
| `suite-tiers` | 575 | 575 | 0 | 0 |  |
| `verb-forge-kill` | 21 | 21 | 0 | 0 |  |
| `workflow-files` | 93 | 93 | 0 | 0 |  |
| `worktrees` | 68 | 68 | 0 | 0 | yes |

`gh-contract-host` skips 64 because they need a live forge, which this card does not touch.

Not run: the host files whose names end in `-live`, which start real agent sessions, and Linux, which CI proves.

### Mutation receipts

`npm run mutation:receipt`, at add6ea4d, one mutation of `src/` each. `FR` runs 190 tests and `FL` 9 in each, and every
restored run passed. The first two rows are the replacements that keep every named behaviour.

| Mutation | What it does | File | Status | Tests red |
|---|---|---|---|---|
| `LONGEST_PAUSE = 50` to `130` | the pause between L0's looks, a judgment nothing fixes, whose times these tests' clock shows | FR | survived | none |
| `LONGEST_PAUSE = 50` to `130` | the pause between L0's looks, a judgment nothing fixes, whose times these tests' clock shows | FL | survived | none |
| `confirm` made undefined | L0 kills on its first read of the group | FR | killed | "a group ending whose confirming read fails signals nothing in a group that took the id ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| `sure` made true | the exit kills however old the group's last confirming read is | FR | killed | "an exit during a pass kills its group only within a second of the read that confirmed it" |
| `call.watch === watch` to `call.child.pid === group` | any running child with the id excuses the failed read | FR | killed | "a group ending whose confirming read fails signals nothing in a group that took the id ..." |
| the call of `letGo` removed | the exit resumes nothing an ending holds | FR | killed | "an exit during a command's own ending leaves no process stopped, and the call settles on the ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| `call.letGo = undefined` removed | the exit signals a process already shown ended | FR | killed | "an exit signals no process that an earlier step of the ending has shown ended" |
| `...killed` removed from `letGo` | one that outlives its kill stays stopped | FR | killed | "an exit during a command's own ending leaves no process stopped, and the call settles on the ..." |
| `STANDS_AFTER` 55 s to 45 s | the failure stands 10 s early | FR | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a part whose reads keep failing is not settled by good reads of the group, and stands with ..."; "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..."; "a read that fails after a failure was settled has 55 s of its own"; "ending an earlier attempt whose failure is pending begins only once that attempt has settled" |
| `STANDS_AFTER` 55 s to 45 s | the failure stands 10 s early | FL | killed | "a failure that stands while its command runs has the run claim nothing, let the command end, ..."; "a process past the bound on its kill, or that Rigger may not signal, stops the run claiming ..." |
| the stop removed from `bound` | a stopped dispatch's failure waits the full 55 s | FR | killed | "the failure of a stopped dispatch stands 30 s after the stop, and never before a later read ..." |
| `stands()` to `pending()` in `view` | a failed read is a sign at once | FR | killed | "Rigger's exit makes a pending failure stand at once, reads nothing more for it, and records ..."; "a command that prepares a dispatch settles only once its failed read has, and the dispatch ..."; "a descendant that left its group is ended where a read showed it, and the event of the ..."; "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a later whole-table read that prints two processes on one line shows neither gone"; "a part whose reads keep failing is not settled by good reads of the group, and stands with ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..."; "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "a read that fails after a failure was settled has 55 s of its own"; "a recorded descendant that leaves a directory between two listings of a pass is ended by a ..."; "a whole-table read that failed with none succeeding after it leaves no sign once every other ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled"; "the failure of a stopped dispatch stands 30 s after the stop, and never before a later read ..." |
| `stands()` to `pending()` in `view` | a failed read is a sign at once | FL | killed | "a failure that stands while its command runs has the run claim nothing, let the command end, ..."; "two passes that cannot read a live descendant's start time, and one that can, leave no sign ..."; "while a dispatch's reads fail for 30 s and then succeed, the run claims another Ready card, ..." |
| `!unshown(reason)` removed from `take` | a process that would not end waits as a failed read does | FR | killed | "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..." |
| the exit's step on the entry removed | Rigger's exit records no failure | FR | killed | "O6 to O9: an exit after L0 released the call, with a stop's sweep still running, keeps the ..."; "Rigger's exit makes a pending failure stand at once, reads nothing more for it, and records ..."; "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..."; "an exit at any read of an ending leaves no process running unrecorded, none stopped, each ..."; "an exit during a pass leaves no process stopped, and the record names each survivor the pass ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| the wait on `done` to `break` | a group ending begins beside a dispatch still read | FR | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ending of its card's groups ..."; "O6 to O9: an exit after L0 released the call, with a stop's sweep still running, keeps the ..."; "an exit at any read of an ending leaves no process running unrecorded, none stopped, each ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled"; "ending three dispatches of one card settles within group ending's start-to-close, with reads ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| the line on `seen.size` removed from `awaitsReads` | an ending settles beside a process not shown gone | FR | killed | "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| the `try` round `reaped`'s pause removed | an exit at that pause loses the kill | FR | killed | "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| `undated` made to mark the process gone | a process that left a directory is dropped | FR | killed | "a recorded descendant that leaves a directory between two listings of a pass is ended by a ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| `undated` removed from a group ending's watch | a process leaving a directory makes it unread | FR | killed | "a process that leaves a directory between two listings of a group ending leaves that ..." |
| `dispatch` removed from `sameEntry` | an entry is matched by its group id alone | FR | killed | "acting on one of two dispatches whose groups have the same id leaves the other's entry as it was" |
| `onEmpty` made to do nothing | an emptied group is read again | FR | killed | "a group a read shows empty once its command returned is never read or signalled again, by a ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles" |
| `refusedSettles.set` removed | W6 loses the signs | FR | killed | "where the record refuses the write that settles a dispatch, the signs that stand are those ..." |
| the check of `told` made true | each pass records its events again | FL | killed | "two passes that cannot read a live descendant's start time, and one that can, leave no sign ..." |
| `since = undefined` removed from `settledNow` | a later failure keeps the first one's time | FR | killed | "a read that fails after a failure was settled has 55 s of its own" |
| `whole: true` removed from a pass | a pass stops at its first failed part | FR | killed | "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..." |
| group ending's `startToCloseTimeout` to 120 s | three stuck dispatches outlast it | FR | killed | "ending three dispatches of one card settles within group ending's start-to-close, with reads ..." |
| `unread` left out of what a start keeps | a start begins work past a read that failed | FR | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ending of its card's groups ..."; "a group ending whose confirming read fails signals nothing in a group that took the id ..."; "a start that finds a recorded failure begins work only where a read after its kill shows no ..."; "an exit at any read of an ending leaves no process running unrecorded, none stopped, each ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled" |
| `if (!written) return` to `return` | a failure that stood stays in the record | FR | killed | "a failure that stood while the command ran goes from the record as an ending reads every ..." |
| `!held.closed && !stands()` in the wait to `false` | no later read is made | FR | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ending of its card's groups ..."; "Rigger's exit makes a pending failure stand at once, reads nothing more for it, and records ..."; "a command that prepares a dispatch settles only once its failed read has, and the dispatch ..."; "a descendant that left its group is ended where a read showed it, and the event of the ..."; "a dispatch whose failure is pending is still in the record where Rigger is killed outright, ..."; "a dispatch whose failure was settled hands back the exit and output of one with no failed ..."; "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a group a read shows empty once its command returned is never read or signalled again, by a ..."; "a later whole-table read that prints two processes on one line shows neither gone"; "a part whose reads keep failing is not settled by good reads of the group, and stands with ..."; "a pass whose read hangs lets another dispatch reach its time limit, and makes no read that ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..."; "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "a recorded descendant that leaves a directory between two listings of a pass is ended by a ..."; "a scratch directory stays while its dispatch's failure is pending or stands, and goes once a ..."; "a whole-table read that failed with none succeeding after it leaves no sign once every other ..."; "an ending waiting for its second whole-table read is not answered by another dispatch's ..."; "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..."; "an exit during a pass kills its group only within a second of the read that confirmed it"; "an exit during a pass leaves no process stopped, and the record names each survivor the pass ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled"; "ending three dispatches of one card settles within group ending's start-to-close, with reads ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..."; "the failure of a stopped dispatch stands 30 s after the stop, and never before a later read ..."; "where the record refuses the write that settles a dispatch, the signs that stand are those ..." |
| `!held.closed && !stands()` in the wait to `false` | no later read is made | FL | killed | "a card whose failed read was settled goes on as one with no failed read, its next dispatch ..."; "a failure that stands while its command runs has the run claim nothing, let the command end, ..."; "a process past the bound on its kill, or that Rigger may not signal, stops the run claiming ..."; "two passes that cannot read a live descendant's start time, and one that can, leave no sign ..."; "while a dispatch's reads fail for 30 s and then succeed, the run claims another Ready card, ..." |
| `watch === undefined` in `shownSigns` to `true` | a pass reads the table with a read that blocks | FR | killed | "a later whole-table read that prints two processes on one line shows neither gone"; "a pass whose read hangs lets another dispatch reach its time limit, and makes no read that ..."; "an ending waiting for its second whole-table read is not answered by another dispatch's ..."; "ending three dispatches of one card settles within group ending's start-to-close, with reads ..." |
| `settled: true` added to what `keep` writes | an entry with a pending failure is marked settled | FR | killed | "a dispatch whose failure is pending is still in the record where Rigger is killed outright, ..."; "a pass whose read hangs lets another dispatch reach its time limit, and makes no read that ..."; "an exit during a pass kills its group only within a second of the read that confirmed it"; "where the record refuses the write that settles a dispatch, the signs that stand are those ..." |
| the failed start read returns 0 | a failed read of the start time is taken as one | FR | killed | "a failed read of when the command's process started rejects at once" |
| `returned &&` added to `stands` | no failure stands while the command runs | FR | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a failure that stood while the command ran goes from the record as an ending reads every ..."; "a read that fails after a failure was settled has 55 s of its own" |
| `returned &&` added to `stands` | no failure stands while the command runs | FL | killed | "a failure that stands while its command runs has the run claim nothing, let the command end, ..." |
| `await nextScan(call)` removed | the ending takes no second read of the table | FR | killed | "a whole-table read that failed with none succeeding after it leaves no sign once every other ..."; "an ending waiting for its second whole-table read is not answered by another dispatch's ..." |
| `dispatchHeld` reads no entry | a scratch directory's removal does not ask L1's record | FR | killed | "a scratch directory stays while its dispatch's failure is pending or stands, and goes once a ..." |
| `rowsOf` skips a row it cannot read | a joined row hides the process | FR | killed | "a later whole-table read that prints two processes on one line shows neither gone"; "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..." |

Each added test is killed by at least one row, and each was among those the two surviving rows ran. No mutant timed out.
Two more were tried and claim nothing, because each left dispatches that never settle: `stands` made false, and
the wait's loop made endless. The cleanup guard of `FR` failed on both, and `FL` ran past its two minutes on the first,
so none of those receipts gives a verdict.

The first set, at 2672c69a, showed two tests that did not prove what they say:

- FL "a failure that stands while its command runs" passed with no failure standing while a command runs. The card
  that freed the slot had a failure as old, and its sign alone held the claims back. A card that started 30 s later
  now frees it, and the test asserts that only card 10 has an entry left.
- FR "a dispatch whose failure is pending is still in the record" passed with the entry marked settled. It moved the
  clock 10 s in one step, so the ending had made no read when the record was copied. The search for the rest of the
  class, `grep -nE "advance\(" test/failed-read.test.mjs`, found two more: "a dispatch whose failure was settled hands
  back" and "a command that prepares a dispatch settles only once". All three now move a step at a time and assert
  that later reads failed. No other jump there is longer than 1 s.

### `proof:diff`

`npm run proof:diff -- <file> --timeout 300` at add6ea4d. Both files fail at the base and pass at the head. The counts
include subtests. "No verdict" there is a parent whose subtests fail.

| File | Fail at the base | No verdict at the base | Pass at the base |
|---|---|---|---|
| `failed-read` | 131 | 25 | 34 |
| `failed-read-loop` | 7 | 1 | 1 |

Of the nine tests that claim a requirement, one is red at the base itself and seven through their subtests. The ninth,
"a start that finds a recorded failure begins work only", passes there: item 26 keeps what a start already did, and the
receipts show it red. Three tests that claim nothing pass at the base too, each for behaviour to be kept: "a process
that leaves a directory between two listings of a group ending", "a failed read of when the command's process started"
and "an exit signals no process that an earlier step of the ending has shown ended".

## Defects the tests found while building

- An ending that left a process unshown with no read told as failed lost that process at Rigger's exit
  (`exit-budget`). The failure now starts its time there.
- L1's record of the names it has told wrapped L0's emitter in one that always had an `emit`, so a
  dispatch given none was no longer refused before it started (`judge-start-source`, R24). One with
  no `emit` now goes to L0 as it is.

## Faults an independent attack found at c10491e2

Each has a test that was red before its fix, in `test/failed-read.test.mjs`.

| Order | Went wrong | Fix | Search for the rest of its class |
|---|---|---|---|
| a read fails and the ending itself reads it again; a process a listing showed has left the directory | the failure settled with the process running | an ending settles no failure while a process a read showed is not shown gone | every call of `settledNow`: a pass checks each such process, and a read as the command runs settles by L1 of the card's table |
| Rigger exits as a pass waits between two looks at a process it killed | the kill's events were lost and the process stayed stopped | the wait ends as a failed read does | every `yield` of a pause: `sweeping`'s is inside its `try`; `census` and `beforeKill` stop no process, and `contain` has its own step for an exit |
| no read of the recorded descendants succeeds, and one leaves a directory a pass listed it in | no later pass ended it, and it stood as a sign | leaving a directory takes back the start time that listing gave, and no longer marks the process ended | every call of `gone`: each other one follows a read that shows the process ended, or its pid another's |

While fixing the third, a group ending's own watcher lacked the new step, so a process that left a directory made
that directory unread. "a process that leaves a directory between two listings of a group ending" covers it.

The seeded test, "no order of failed or hung reads", runs 300 orders from fixed seeds. The seeds that catch each fix
taken out are under the recheck below.

Two more points went to the architect, and the card then gained them: a settle the record refuses (W6), and group
ending's 300 s. Three stuck dispatches of one card took 195.6 s under the test's clock.

## Faults the recheck and the seeded orders found at d485dbc3

Each is red in `test/failed-read.test.mjs` without its fix.

| Order | Went wrong | Fix |
|---|---|---|
| a read hangs in a pass or a group ending, and the group's id passes to another program or dispatch meanwhile | L0 killed the other group on the answer it had from before | L0 reads the group's start times again just before each kill, and a read that fails sends none. A leader that is this dispatch's own child, not reaped, needs no read |
| Rigger exits while such a read hangs | the exit killed the group on the same old answer | the exit kills only within a second of a read that confirmed the group |
| Rigger exits during a command's own ending, which holds a process stopped that has left the directory, or that the exit's failed read cannot find | the process stayed stopped, on `main` too | the exit first has that ending resume each process it holds, and each it has killed and not yet waited on |

The search for the rest of the class, every signal of L0 and L1 that acts on an identity read before some other
read or wait: `grep -nE "\bsignal\(|\bsent\(|\bhalt\(|killChild\(" src/substrate/process.mjs src/execution/*.mjs`.

| Signal | Its identity |
|---|---|
| the group's kill in `contain`, `ended` and a pass's exit step | the confirming read above |
| the group's kill at Rigger's start, and at the ending as a command returns | as on `main`; the card's "Not in this card" leaves both |
| the group's kill in the exit cleanup (`killedBare`, `containNow`) | a running call's own group |
| the census's stop, resume and kill of one pid | a stopped process keeps its pid, and a second listing confirms it. The recorded pid that another program took is the limit the card states |
| the kill of a read's own process | L0's own child |

"no order of failed or hung reads" now has reads that hang and a group's id that passes on. Three mistakes in it were
the test's own: it counted a read the exit cut as failed, it let a process leave a directory after a listing had
confirmed it stopped, and it let one that outlived its kill run on once freed. It fails with the confirming read taken
out, at seed 29; with the exit's resuming out, at 284; and with each of the three earlier fixes out, at 30, 194 and
177. Seeds 301 to 2300 pass as well as the 300 it runs.

## Joined with #2007, #2008 and #2135

`main` at 439e5976 brings both. #2007 has L3 remove a dispatch's scratch directory once L1 has settled, and keep it
where L1's record holds an unsettled entry or a sign for that dispatch. FR "a scratch directory stays while its
dispatch's failure is pending or stands" shows the joined behaviour. The directory stays while the failure is pending,
where it stands, and where the record refused the settling write. It goes once a later read has settled the failure.
The one conflict was in `test/network-boundary.test.mjs`, over the pinned text of two functions this card changes.

`main` at 38a17190 brings #2135: a line that holds U+2028 or U+2029 fails the read, except in a name or a command line,
for which `rowsOf` takes a second argument. The reads this card adds are of a group's states and start times, the whole
table's, and the start times of processes a directory's listing found. Each leaves that argument off, by
`grep -nE "rowsOf\(|standingRows\(" src/substrate/process.mjs`. The command lines a later read names go through
#2135's own `described`. FR "a later whole-table read that prints two processes on one line shows neither gone" covers it.
