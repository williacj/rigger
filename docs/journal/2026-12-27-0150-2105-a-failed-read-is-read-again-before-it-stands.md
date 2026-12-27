<!-- ABOUTME: Journal for card #2105: a dispatch's failed read is read again for up to 55 seconds before it stands as a sign. -->

# A failed read is read again before it stands (#2105)

- **Branch:** `rigger-2105`, built by hand on #2104 and #2007, because `ARCHITECTURE.md` needs the owner's marker.
- **Route:** kind `change` and no `maker:codex` label, so `rigger.config.mjs` gives a Claude engineer and two Codex judges, reviewer and architect.

## What changed

L1 holds each dispatch in memory from its start until it settles. A failed read is pending there. L0 reads the
whole dispatch again a second after each try, and the failure stands 55 s after the first failed read began, or
30 s after a stop where that is sooner. Rigger's exit makes it stand at once.

## Budget

`npm run budget:package` counts 15389 lines at 7e43b859, against 15,430. This card's own 525 lines are L0's 237 and L1's
288, by the script's per-file counts at 66bfbcb5 against `main` at 38a17190. So their rows rise by 240 and 290, and the
package by 530, the ceiling the architect set. #2100 raised the same rows on `main`, and the table holds both rises.

## Each item and its test

`FR` is `test/failed-read.test.mjs`, `FL` is `test/failed-read-loop.test.mjs`.

| Item | Test |
|---|---|
| 1 | FR "a whole-table read that failed with none succeeding after it" |
| 2 | FR "a read of one part that fails as a dispatch ends", L2 to L5 |
| 3 | FR "a part whose reads keep failing is not settled by good reads of the group" |
| 4 | FR "a process past the bound on its kill", the sign at once; FL, the same case, no claim until t0 + 55 s |
| 5 | FL "while a dispatch's reads fail for 30 s and then succeed" |
| 6 | FR "a failure no read settles stands 55 s after", also with a read that began before that moment |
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
| 24 | FR "what a read or a signal has shown is kept whatever then ends the step", "an exit during a start leaves no process stopped", "an exit during a pass leaves no process stopped", "an exit at any read of an ending", "an exit at any moment a pass waits", "an exit during a command's own ending" and "an exit signals no process that an earlier step of the ending has shown ended" |
| 25 | FR "a dispatch whose failure is pending is still in the record" |
| 26 | FR "a start that finds a recorded failure begins work only", "a start passes over a directory it may not search" |
| 27 | FL "a failure that stands while its command runs" |
| 28 | `test/directory-census.test.mjs` "a directory listing that passes L0's read deadline once" |
| 29 | the diff against the merge base; "Existing tests changed" |
| 30 | `docs/derived/test-matrix.md`; `npm run matrix:check` exits 0 |
| `R-STATE-56`, its two rows marked in | FR "a process Rigger cannot tell is the dispatch's" |

Each added test's defect stands in the comment above it. `R-STATE-41` is claimed by none: a comment names #2106.

## Existing tests changed

`D33` rule 3.3: each passes at the base and fails at the head.

| Test | Behaviour kept | What changed |
|---|---|---|
| `sign-refusal`, "S9" and its verb row, `dispatch` | a dispatch whose descendants cannot be read stops the run | the descendants' start-time reads fail too |
| `maker-read-deadline` | no judge starts while the maker's directory stays unread | every listing hangs, so the scratch directory is named as well |
| `whole-table-settlement`, A2, B2, B2 at its time limit, the empty last reads, and "then both last reads fail" | the event names the failed read | no sign: later reads show no process alive (F2, E3) |
| `whole-table-settlement`, the two "leaving directory" rows with the sweep over first | the directory's sign and the dispatch's | the directory keeps failing |
| `network-boundary` | every reviewed line | copies of moved and changed lines, and entries for new ones |
| `dispatch-activities`, the Dispatch limits | group ending has a start-to-close alone, past 60 s | 300 s in place of 120 s, as the card has it |
| `never-stop`, "B0 call" and "N0 call", through `test/census-sightings.mjs` | the events of a member the census does not list | the stand-in `ps` prints nothing where no row is left, as `ps` does |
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
- Round one's first commit, cc16b8dc, by its hook: 8745 tests, 8743 passed, 0 failed, 2 todo.
- 66bfbcb5, by its hook: 8857 tests, 8855 passed, 0 failed, 2 todo.
- The merge of `main` at b31de87f, 14d8d9a3, by its hook: 9399 tests, 9397 passed, 0 failed, 2 todo.
- 7d9db976, the last commit that changes `src/`, by its hook: 9803 tests, 9801 passed, 0 failed, 2 todo.
- 7e43b859, which changes `test/census-sightings.mjs` alone, by its hook: 129 tests, 129 passed.
  The other four deterministic files that load it: `npm test -- <files>`, with
  that file, 551 of 551.
- 0cf2fd11 and aff27c96, which change `test/failed-read.test.mjs` alone, each by its hook: 411 tests, 411 passed. That is
  the last commit of this card that changes code or tests.
- The merge of `main` at 3bd5ae0b, c30fddf1, by its hook: 139 tests, 138 passed, 0 failed, 1 skipped. It
  brings two journal entries and three test files, none of them this card's.
- The push hook runs the whole deterministic tier at the head, and CI runs it on Linux.

Every later commit of this card changes this entry alone, so c30fddf1 holds the head's code and tests.

### Host files

macOS, each by `npm run test:host -- <file>`: every host file that names a module this card changes. Two macOS hosts ran
them, as the Host column says. They ran at 7e43b859, and the six whose commit reads c30fddf1 there:
five name a test file that changed after 7e43b859, and `card-workflow-host` had not run on that commit alone.

| File | Tests | Passed | Failed | Skipped | Host | Commit |
|---|---|---|---|---|---|---|
| `dispatch` | 51 | 51 | 0 | 0 | first | 7e43b859 |
| `exit-cleanup` | 116 | 116 | 0 | 0 | first | 7e43b859 |
| `kill-recorded` | 80 | 80 | 0 | 0 | first | 7e43b859 |
| `never-stop` | 505 | 505 | 0 | 0 | first | 7e43b859 |
| `once-host` | 8 | 8 | 0 | 0 | first | 7e43b859 |
| `restart-kill` | 23 | 23 | 0 | 0 | first | 7e43b859 |
| `activities-host` | 4 | 4 | 0 | 0 | second | 7e43b859 |
| `build-test-matrix-host` | 19 | 19 | 0 | 0 | second | 7e43b859 |
| `call-events` | 26 | 26 | 0 | 0 | second | 7e43b859 |
| `coordinator-launchers` | 162 | 162 | 0 | 0 | second | 7e43b859 |
| `escalation-once-host` | 4 | 4 | 0 | 0 | second | 7e43b859 |
| `event-sink` | 42 | 42 | 0 | 0 | second | 7e43b859 |
| `forge-runners` | 76 | 76 | 0 | 0 | second | 7e43b859 |
| `forge-spawn` | 22 | 22 | 0 | 0 | second | 7e43b859 |
| `gh-contract-host` | 66 | 1 | 0 | 65 | second | 7e43b859 |
| `guard-probe-kill` | 20 | 20 | 0 | 0 | second | 7e43b859 |
| `hold-close-verbs` | 44 | 44 | 0 | 0 | second | 7e43b859 |
| `host-contract` | 13 | 13 | 0 | 0 | second | 7e43b859 |
| `in-process-fixtures-host` | 23 | 23 | 0 | 0 | second | 7e43b859 |
| `init` | 134 | 134 | 0 | 0 | second | 7e43b859 |
| `judge-leftovers` | 61 | 61 | 0 | 0 | second | 7e43b859 |
| `listing-stand-in` | 2 | 2 | 0 | 0 | second | 7e43b859 |
| `loop-host` | 7 | 7 | 0 | 0 | second | 7e43b859 |
| `loop-pull-host` | 7 | 7 | 0 | 0 | second | 7e43b859 |
| `loop-world-host` | 7 | 7 | 0 | 0 | second | 7e43b859 |
| `maker-dispatch` | 12 | 12 | 0 | 0 | second | 7e43b859 |
| `merge-activity-host` | 6 | 6 | 0 | 0 | second | 7e43b859 |
| `mutation-receipt` | 42 | 42 | 0 | 0 | second | 7e43b859 |
| `package` | 26 | 26 | 0 | 0 | second | 7e43b859 |
| `process-adapter` | 107 | 107 | 0 | 0 | second | 7e43b859 |
| `process-fixtures` | 17 | 17 | 0 | 0 | second | 7e43b859 |
| `process-table` | 7 | 7 | 0 | 0 | second | 7e43b859 |
| `read-deadline` | 7 | 7 | 0 | 0 | second | 7e43b859 |
| `restart-concurrency` | 7 | 7 | 0 | 0 | second | 7e43b859 |
| `run` | 27 | 27 | 0 | 0 | second | 7e43b859 |
| `stand-in-agent` | 23 | 23 | 0 | 0 | second | 7e43b859 |
| `step-restart-kill` | 1 | 1 | 0 | 0 | second | 7e43b859 |
| `suite-reaper` | 126 | 126 | 0 | 0 | second | 7e43b859 |
| `suite-test-bound` | 7 | 7 | 0 | 0 | second | 7e43b859 |
| `workflow-files` | 93 | 93 | 0 | 0 | second | 7e43b859 |
| `worktrees` | 68 | 68 | 0 | 0 | second | 7e43b859 |
| `card-workflow-host` | 129 | 129 | 0 | 0 | first | c30fddf1 |
| `config-pin-readers` | 21 | 21 | 0 | 0 | first | c30fddf1 |
| `directory-census` | 35 | 35 | 0 | 0 | first | c30fddf1 |
| `dispatch-activities-host` | 15 | 15 | 0 | 0 | first | c30fddf1 |
| `suite-tiers` | 575 | 575 | 0 | 0 | first | c30fddf1 |
| `verb-forge-kill` | 21 | 21 | 0 | 0 | first | c30fddf1 |

`gh-contract-host` skips 65 because they need a live forge, which this card does not touch.

Not run: the host files whose names end in `-live`, which start real agent sessions, and any host file on Linux. CI runs
the deterministic suite there and no host file. Whether the wait is long enough under
a busy Linux disk stays unproved, as the card says.

### Mutation receipts

`npm run mutation:receipt`, one mutation of `src/` each, and every restored run passed. The first two rows are the
replacements that keep every named behaviour. They ran at aff27c96, whose tests are the head's: `FR` 411 and `FL` 10.

The table gives the commit of each receipt. `src/` is the same at all three, and from 7e43b859 to aff27c96 the test files
only gained rows and assertions. A check that is added cannot turn a killed mutation into a surviving one, so a kill at
an earlier commit stands, given that its test passes unmutated at the head. The push hook's run shows that.

| Mutation | What it does | File | Commit | Status | Tests red |
|---|---|---|---|---|---|
| `LONGEST_PAUSE = 50` to `130` | the pause between L0's looks, a judgment nothing fixes, whose times these tests' clock shows | FR | aff27c96 | survived | none |
| `LONGEST_PAUSE = 50` to `130` | the pause between L0's looks, a judgment nothing fixes, whose times these tests' clock shows | FL | aff27c96 | survived | none |
| the stop removed from `bound` | a stopped dispatch's failure waits the full 55 s | FR | 7e43b859 | killed | "the failure of a stopped dispatch stands 30 s after the stop, and never before a later read ..." |
| `stands()` to `pending()` in `view` | a failed read is a sign at once | FR | 7e43b859 | killed | "Rigger's exit makes a pending failure stand at once, reads nothing more for it, and records ..."; "a command that prepares a dispatch settles only once its failed read has, and the dispatch ..."; "a descendant that left its group is ended where a read showed it, and the event of the ..."; "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a later whole-table read that prints two processes on one line shows neither gone"; "a part whose reads keep failing is not settled by good reads of the group, and stands with ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..."; "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "a read that fails after a failure was settled has 55 s of its own"; "a read that prints no row, or a blank one, shows no process gone and settles nothing"; "a recorded descendant that leaves a directory between two listings of a pass is ended by a ..."; "a whole-table read that failed with none succeeding after it leaves no sign once every other ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled"; "the failure of a stopped dispatch stands 30 s after the stop, and never before a later read ..." |
| `stands()` to `pending()` in `view` | a failed read is a sign at once | FL | 7e43b859 | killed | "a failure that stands while its command runs has the run claim nothing, let the command end, ..."; "two passes that cannot read a live descendant's start time, and one that can, leave no sign ..."; "while a dispatch's reads fail for 30 s and then succeed, the run claims another Ready card, ..." |
| `!unshown(reason)` removed from `take` | a process that would not end waits as a failed read does | FR | 7e43b859 | killed | "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..." |
| the exit's step on the entry removed | Rigger's exit records no failure | FR | 7e43b859 | killed | "O6 to O9: an exit after L0 released the call, with a stop's sweep still running, keeps the ..."; "Rigger's exit makes a pending failure stand at once, reads nothing more for it, and records ..."; "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..."; "an exit at any read of an ending leaves no process running unrecorded, none stopped, each ..."; "an exit during a pass leaves no process stopped, and the record names each survivor the pass ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..."; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| the wait on `done` to `break` | a group ending begins beside a dispatch still read | FR | 7e43b859 | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ending of its card's groups ..."; "O6 to O9: an exit after L0 released the call, with a stop's sweep still running, keeps the ..."; "an exit at any read of an ending leaves no process running unrecorded, none stopped, each ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled"; "ending three dispatches of one card settles within group ending's start-to-close, with reads ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| the line on `seen.size` removed from `awaitsReads` | an ending settles beside a process not shown gone | FR | 7e43b859 | killed | "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| the `try` round `reaped`'s pause removed | an exit at that pause loses the kill | FR | 7e43b859 | killed | "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| `dispatch` removed from `sameEntry` | an entry is matched by its group id alone | FR | 7e43b859 | killed | "acting on one of two dispatches whose groups have the same id leaves the other's entry as it was" |
| the body of `markEmpty` removed | an emptied group is read again | FR | 7e43b859 | killed | "a group a read shows empty once its command returned is never read or signalled again, by a ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| the write in `markEmpty` removed | the mark waits in memory for a later write | FR | 7e43b859 | killed | "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| `empty` left out of `keepEntry` | a mark the record refused is not in the next write | FR | 7e43b859 | killed | "a group a read shows empty once its command returned is never read or signalled again, by a ..."; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| a stop's ending given a copy of the entry | a mark the record refused is lost with the copy | FR | 7e43b859 | killed | "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| `replaced` never asked in `list` | a listing of another's directory is taken as the dispatch's | FR | 7e43b859 | killed | "a directory whose path another takes as it is listed has nothing in it signalled or named, ..." |
| the failure of `replaced` ignored | a directory whose identity cannot be read is taken as read | FR | 7e43b859 | killed | "a directory whose path another takes as it is listed has nothing in it signalled or named, ..." |
| `confirms` left out in `contain` | a pass names a member no confirming read showed | FR | 7e43b859 | killed | "a group whose id another program takes as the last read after its kill begins has nothing in ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..." |
| `left()` left out of `endEntries` | a start or a group ending forgets a process that left | FR | 7e43b859 | killed | "a directory whose path another takes as it is listed has nothing in it signalled or named, ..."; "a member that leaves its group as the census reads it is ended or named"; "a member the census listed is named where it left a group since empty, and not where a later ..."; "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a process that joins before a read and leaves after it is ended or named, at each read of an ..."; "a start that finds a recorded failure begins work only where a read after its kill shows no ..."; "an exit during a start leaves no process stopped, and the start settles where Rigger runs on"; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| a start's step for an exit made to do nothing | an exit leaves stopped what a start had stopped | FR | 7e43b859 | killed | "a pid another program takes between a listing and the stop is not killed, by a pass, a group ..."; "an exit during a start leaves no process stopped, and the start settles where Rigger runs on"; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| the tracker tells of no read that lists nothing | a pending failure never stands | FR | 7e43b859 | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a read that prints no row, or a blank one, shows no process gone and settles nothing" |
| a start's first write of the merged entries removed | a mark replaces the unfinished write | FR | 7e43b859 | killed | "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| `refused` left out of `sweeping`'s failure | a process Rigger may not signal is no sign at once | FL | 7e43b859 | killed | "a process past the bound on its kill, or that Rigger may not signal, stops the run claiming ..." |
| `refused` left out of `sweeping`'s failure | a process Rigger may not signal is no sign at once | FR | 7e43b859 | killed | "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..." |
| `gone` left out for the members a kill ended | a start keeps a sign of a process it killed | FR | 7e43b859 | killed | "a start that finds a recorded failure begins work only where a read after its kill shows no ..." |
| the check of `answers` before that `gone` removed | a member that left the group just before its kill is forgotten | FR | 7e43b859 | killed | "a member the census listed is named where it left a group since empty, and not where a later ..."; "a process that joins before a read and leaves after it is ended or named, at each read of an ..."; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| `told` tells L1 of no listed member | a member that leaves before the confirming read is forgotten | FR | 7e43b859 | killed | "a member that leaves its group as the census reads it is ended or named"; "a member the census listed is named where it left a group since empty, and not where a later ..."; "a process that joins before a read and leaves after it is ended or named, at each read of an ..."; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| `watch.listed` made afresh in each step | a pass forgets what the pass before it listed | FR | 7e43b859 | killed | "a group whose id another program takes as the last read after its kill begins has nothing in ..."; "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a process that joins before a read and leaves after it is ended or named, at each read of an ..." |
| `members.size === 0` removed from `told` | a member that left a group since empty is forgotten | FR | 7e43b859 | killed | "a member the census listed is named where it left a group since empty, and not where a later ..." |
| the condition in `told` removed | another program's group has its members named | FR | 7e43b859 | killed | "a group whose id another program takes as the last read after its kill begins has nothing in ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..." |
| `step` left out of `contain`'s name read | a member's name is read once the failure stands | FR | 0cf2fd11 | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..." |
| `watch.listed` left out of `alsoListed` | a member listed in a group no read answers for is not named | FR | 0cf2fd11 | killed | "a group whose id another program takes as the last read after its kill begins has nothing in ..."; "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a process that joins before a read and leaves after it is ended or named, at each read of an ..." |
| `gone` leaves the pid in `watch.listed` | a pass goes on naming a process shown gone or killed | FR | 0cf2fd11 | killed | "a member the census listed is named where it left a group since empty, and not where a later ..." |
| the same, in a group ending's watch | a group ending names one a read showed ended | FR | 0cf2fd11 | killed | "a member the census listed is named where it left a group since empty, and not where a later ..." |
| the closing read of a pass passes over `watch.listed` | a listed process no longer there stays named, and one still there lacks its name | FR | 0cf2fd11 | killed | "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..." |
| the child of a tracked process not tracked in turn | it is known by pid alone, and no pass ends it | FR | 0cf2fd11 | killed | "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for" |
| `!lost` removed | what the group shows is told though its leader is another's | FR | 0cf2fd11 | killed | "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for" |
| every process a late read adds is tracked | one shown through the group alone has a start time, and is signalled | FR | 0cf2fd11 | killed | "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for" |
| `ending` left out of the calls `tracking` serves | another dispatch's read tells a dispatch still ending nothing | FR | 0cf2fd11 | killed | "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for" |
| the wait on `tableRead` removed | a dispatch settles before a read in flight answers | FR | 0cf2fd11 | killed | "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for" |
| `started` always told | a process shown through another's group has a start time, and is signalled | FR | 0cf2fd11 | killed | "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for" |
| the further listing of a refused process removed | its sign outlives it | FR | 0cf2fd11 | killed | "a process Rigger may not signal leaves no sign once it has gone" |
| a process a second listing lacks told as gone | a descendant that left a directory is dropped | FR | 0cf2fd11 | killed | "a directory whose path another takes as it is listed has nothing in it signalled or named, ..."; "a process that joins before a read and leaves after it is ended or named, at each read of an ..."; "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "a recorded descendant that leaves a directory between two listings of a pass is ended by a ..."; "a start that finds a recorded failure begins work only where a read after its kill shows no ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..."; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..." |
| `returned &&` added to `stands` | no failure stands while the command runs | FR | 0cf2fd11 | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a failure that stood while the command ran goes from the record as an ending reads every ..."; "a read that fails after a failure was settled has 55 s of its own"; "a read that prints no row, or a blank one, shows no process gone and settles nothing" |
| `returned &&` added to `stands` | no failure stands while the command runs | FL | 0cf2fd11 | killed | "a failure that stands while its command runs has the run claim nothing, let the command end, ..." |
| a process a second listing lacks fails the census | a process leaving a directory makes it unread | FR | 0cf2fd11 | killed | "a process that leaves a directory between two listings of a group ending leaves that ..." |
| the failed start read returns 0 | a failed read of the start time is taken as one | FR | 0cf2fd11 | killed | "a failed read of when the command's process started rejects at once" |
| a start time told as it is read | another program's start time is kept for a pid it took | FR | 0cf2fd11 | killed | "a directory whose path another takes as it is listed has nothing in it signalled or named, ..."; "a pid another program takes between a listing and the stop is not killed, by a pass, a group ..."; "an exit during a pass leaves no process stopped, and the record names each survivor the pass ..." |
| `settled: true` added to what `keep` writes | an entry with a pending failure is marked settled | FR | 0cf2fd11 | killed | "a dispatch whose failure is pending is still in the record where Rigger is killed outright, ..."; "a pass whose read hangs lets another dispatch reach its time limit, and makes no read that ..."; "an exit during a pass kills its group only within a second of the read that confirmed it"; "where the record refuses the write that settles a dispatch, the signs that stand are those ..." |
| the confirming read after the bound on a kill removed | another program's process is named as one that outlived the kill | FR | 0cf2fd11 | killed | "a group whose id another program takes as the last read after its kill begins has nothing in ..." |
| `watch === undefined` in `shownSigns` to `true` | a pass reads the table with a read that blocks | FR | 0cf2fd11 | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a later whole-table read that prints two processes on one line shows neither gone"; "a pass whose read hangs lets another dispatch reach its time limit, and makes no read that ..."; "an ending waiting for its second whole-table read is not answered by another dispatch's ..."; "ending three dispatches of one card settles within group ending's start-to-close, with reads ..." |
| `!held.closed && !stands()` in the wait to `false` | no later read is made | FL | 0cf2fd11 | killed | "a card whose failed read was settled goes on as one with no failed read, its next dispatch ..."; "a failure that stands while its command runs has the run claim nothing, let the command end, ..."; "a process past the bound on its kill, or that Rigger may not signal, stops the run claiming ..."; "two passes that cannot read a live descendant's start time, and one that can, leave no sign ..."; "while a dispatch's reads fail for 30 s and then succeed, the run claims another Ready card, ..." |
| `starting` removed there | a start refuses work over a directory it cannot check | FR | 0cf2fd11 | killed | "a directory whose path another takes as it is listed has nothing in it signalled or named, ..."; "a start passes over a directory it may not search and begins work, except where its entry ..." |
| `if (!written) return` to `return` | a failure that stood stays in the record | FR | 0cf2fd11 | killed | "a failure that stood while the command ran goes from the record as an ending reads every ..." |
| `unread.length === 0` removed there | a start drops a recorded sign no read settled | FR | 0cf2fd11 | killed | "a start passes over a directory it may not search and begins work, except where its entry ..." |
| `unread` left out of what a start keeps | a start begins work past a read that failed | FR | 0cf2fd11 | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ending of its card's groups ..."; "a directory whose path another takes as it is listed has nothing in it signalled or named, ..."; "a group ending whose confirming read fails signals nothing in a group that took the id ..."; "a start passes over a directory it may not search and begins work, except where its entry ..."; "a start that finds a recorded failure begins work only where a read after its kill shows no ..."; "an exit at any read of an ending leaves no process running unrecorded, none stopped, each ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled" |
| the entry always given `unended` | an ending that failed rewrites the entry it keeps | FR | 0cf2fd11 | killed | "a group ending or a start whose read of the group fails, with no process to name, keeps the ..." |
| `!held.closed && !stands()` in the wait to `false` | no later read is made | FR | 0cf2fd11 | killed | "Rigger's exit makes a pending failure stand at once, reads nothing more for it, and records ..."; "a command that prepares a dispatch settles only once its failed read has, and the dispatch ..."; "a descendant that left its group is ended where a read showed it, and the event of the ..."; "a directory whose path another takes as it is listed has nothing in it signalled or named, ..."; "a dispatch whose failure is pending is still in the record where Rigger is killed outright, ..."; "a dispatch whose failure was settled hands back the exit and output of one with no failed ..."; "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a group a read shows empty once its command returned is never read or signalled again, by a ..."; "a group whose id another program takes as the last read after its kill begins has nothing in ..."; "a later whole-table read that prints two processes on one line shows neither gone"; "a member that leaves its group as the census reads it is ended or named"; "a member the census listed is named where it left a group since empty, and not where a later ..."; "a part whose reads keep failing is not settled by good reads of the group, and stands with ..."; "a pass whose read hangs lets another dispatch reach its time limit, and makes no read that ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "a pid another program takes between a listing and the stop is not killed, by a pass, a group ..."; "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..."; "a process that joins before a read and leaves after it is ended or named, at each read of an ..."; "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "a read that prints no row, or a blank one, shows no process gone and settles nothing"; "a recorded descendant that leaves a directory between two listings of a pass is ended by a ..."; "a scratch directory stays while its dispatch's failure is pending or stands, and goes once a ..."; "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for"; "a whole-table read that failed with none succeeding after it leaves no sign once every other ..."; "an ending waiting for its second whole-table read is not answered by another dispatch's ..."; "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..."; "an exit during a pass kills its group only within a second of the read that confirmed it"; "an exit during a pass leaves no process stopped, and the record names each survivor the pass ..."; "ending an earlier attempt whose failure is pending begins only once that attempt has settled"; "ending three dispatches of one card settles within group ending's start-to-close, with reads ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..."; "the failure of a stopped dispatch stands 30 s after the stop, and never before a later read ..."; "what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ..."; "where the record refuses the write that settles a dispatch, the signs that stand are those ..." |
| `confirm` made undefined | L0 kills on its first read of the group | FR | 0cf2fd11 | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a group ending whose confirming read fails signals nothing in a group that took the id ..."; "a group whose id another program takes as the last read after its kill begins has nothing in ..."; "a member that leaves its group as the census reads it is ended or named"; "a member the census listed is named where it left a group since empty, and not where a later ..."; "a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles"; "a process Rigger cannot tell is the dispatch's is recorded by its number and never ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| group ending's `startToCloseTimeout` to 120 s | three stuck dispatches outlast it | FR | 0cf2fd11 | killed | "ending three dispatches of one card settles within group ending's start-to-close, with reads ..." |
| `sure` made true | the exit kills however old the group's last confirming read is | FR | 0cf2fd11 | killed | "an exit during a pass kills its group only within a second of the read that confirmed it" |
| `whole: true` removed from a pass | a pass stops at its first failed part | FR | 0cf2fd11 | killed | "an exit at any moment a pass waits on a process it killed leaves none stopped, and records ..." |
| `call.watch === watch` to `call.child.pid === group` | any running child with the id excuses the failed read | FR | 0cf2fd11 | killed | "a group ending whose confirming read fails signals nothing in a group that took the id ..." |
| `since = undefined` removed from `settledNow` | a later failure keeps the first one's time | FR | 0cf2fd11 | killed | "a read that fails after a failure was settled has 55 s of its own" |
| the check of `told` made true | each pass records its events again | FL | 0cf2fd11 | killed | "two passes that cannot read a live descendant's start time, and one that can, leave no sign ..." |
| the call of `letGo` removed | the exit resumes nothing an ending holds | FR | 0cf2fd11 | killed | "an exit during a command's own ending leaves no process stopped, and the call settles on the ..."; "no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, ..." |
| `refusedSettles.set` removed | W6 loses the signs | FR | 0cf2fd11 | killed | "where the record refuses the write that settles a dispatch, the signs that stand are those ..." |
| `call.letGo = undefined` removed | the exit signals a process already shown ended | FR | 0cf2fd11 | killed | "an exit signals no process that an earlier step of the ending has shown ended" |
| `linesOf` drops a blank line | a blank row is taken for nothing | FR | 0cf2fd11 | killed | "a read that prints no row, or a blank one, shows no process gone and settles nothing" |
| `...killed` removed from `letGo` | one that outlives its kill stays stopped | FR | 0cf2fd11 | killed | "an exit during a command's own ending leaves no process stopped, and the call settles on the ..." |
| the refusal in `wholeRowsOf` removed | a table that lists nothing shows every process gone | FR | 0cf2fd11 | killed | "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "a read that prints no row, or a blank one, shows no process gone and settles nothing" |
| `STANDS_AFTER` 55 s to 45 s | the failure stands 10 s early | FR | 0cf2fd11 | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..."; "a part whose reads keep failing is not settled by good reads of the group, and stands with ..."; "a process past the bound on its kill, or that Rigger may not signal, is a sign at once ..."; "a read that fails after a failure was settled has 55 s of its own"; "a read that prints no row, or a blank one, shows no process gone and settles nothing"; "ending an earlier attempt whose failure is pending begins only once that attempt has settled" |
| `STANDS_AFTER` 55 s to 45 s | the failure stands 10 s early | FL | 0cf2fd11 | killed | "a failure that stands while its command runs has the run claim nothing, let the command end, ..."; "a process past the bound on its kill, or that Rigger may not signal, stops the run claiming ..." |
| that read told as failed | a read that ended starts a failure | FR | 0cf2fd11 | killed | "a read that prints no row, or a blank one, shows no process gone and settles nothing" |
| `rowsOf` skips a row it cannot read | a joined row hides the process | FR | aff27c96 | killed | "a read of one part that fails as a dispatch ends is settled by a later read that shows none ..."; "a read that prints no row, or a blank one, shows no process gone and settles nothing" |
| `dispatchHeld` reads no entry | a scratch directory's removal does not ask L1's record | FR | aff27c96 | killed | "a scratch directory stays while its dispatch's failure is pending or stands, and goes once a ..." |
| `watch` left out of `shownSigns`' name read | a name is read once the failure stands | FR | aff27c96 | killed | "a failure no read settles stands 55 s after the first failed read began, once a later read ..." |
| `await nextScan(call)` removed | the ending takes no second read of the table | FR | aff27c96 | killed | "a whole-table read made for another dispatch leaves no descendant it shows unaccounted for"; "a whole-table read that failed with none succeeding after it leaves no sign once every other ..."; "an ending waiting for its second whole-table read is not answered by another dispatch's ..." |
| its failure taken as a confirmation | the same, where that read fails | FR | aff27c96 | killed | "a group whose id another program takes as the last read after its kill begins has nothing in ..." |
| the condition on `absent` and `starting` removed | a group ending drops an entry whose directory it could not check | FR | aff27c96 | killed | "a directory whose path another takes as it is listed has nothing in it signalled or named, ..."; "a start passes over a directory it may not search and begins work, except where its entry ..." |

Each added test is killed by at least one row, and each was among those the two surviving rows ran. No mutant timed out.
Where the machine was so busy that the unmutated run passed its limit, `mutation:receipt` mutated nothing and gave no
verdict; those were run again.

At 7e43b859 the two mutations that drop the watch from a read of names had come to survive. This round's fixes name a process
sooner, so "a read of ... that began before it stands" no longer reached either read. Two rows of the same test now do,
"a read of the whole table" and "a read of the group its kill did not end", where no earlier read could name the process. At 0cf2fd11 a third survived, in which L0
says it could not end a process of another program that it had never listed. "A group whose id another program takes"
now gives that program a second process. Each of the three is killed since.

### `proof:diff`

`npm run proof:diff -- <file> --timeout 300` at aff27c96. Both files fail at the base and pass at the head. The counts
include subtests. "No verdict" there is a parent whose subtests fail.

| File | Fail at the base | No verdict at the base | Pass at the base |
|---|---|---|---|
| `failed-read` | 293 | 38 | 80 |
| `failed-read-loop` | 8 | 1 | 1 |

Each of the ten tests that claim a requirement is red there: one itself, and nine through their subtests. Five tests that
claim nothing pass at the base, each for behaviour to be kept, and the receipts show each red: "a process that leaves a
directory between two listings of a group ending", "a failed read of when the command's process started", "an exit
signals no process that an earlier step of the ending has shown ended", "a process Rigger may not signal leaves no sign"
and "a group ending or a start whose read of the group fails".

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

## Round one: three classes of fault the judges found at a7f6cbbf

Both judges ruled "needs revision". Every probe of theirs became a row that failed before the fix. The architect ruled
one place for each class, and a table in `test/failed-read.test.mjs` covers each.

| Class | Fix | Table |
|---|---|---|
| a process acted on or named with no read showing it the dispatch's | `sweeping` asks after each listing whether the path is still the recorded directory. A pass names a group's member only from a read that confirms the group | "a directory whose path another takes as it is listed": two directories, three moments, a pass, a group ending and a start; "a pass whose read hangs", its two rows for a leader the census lists |
| what a read or signal showed lost as its step ends | `markEmpty` writes at once and `keepEntry` carries a refused mark. `sweeping` hands back a refused stop where the census then fails. `underHolds` gives a start the memory a group ending has, and both check each process in it before dropping an entry | "what a read or a signal has shown is kept whatever then ends the step" |
| a read that lists nothing taken as an answer, or not counted as ended | the tracker counts it as ended and nothing more; `wholeRowsOf` refuses it everywhere else; `linesOf` keeps a blank line for its reader to refuse | "a read that prints no row, or a blank one"; "a read of one part", its L5 rows |

Five more came with them:

- A read of names and command lines began after the failure stood. Every read a pass makes is now held past that
  moment in turn, in "a failure no read settles stands 55 s after", its rows "a read of ... that began before".
- This entry had taken a changed timing row in `whole-table-settlement` as one `D33` rule 3.3 reaches. It was not.
  The row is as at the base, and passes.
- A stop's ending marked a copy of the entry empty, so a mark the record refused was lost at Rigger's exit.
- A start that Rigger's exit cut off left stopped what it had stopped (`R-STATE-18`), as on `main`. The exit now has
  it let go, in "an exit during a start leaves no process stopped".
- With a start holding what it had seen, a killed group's members stayed held, so a failing read of the whole table
  kept a sign of them (`once`, "1437 B1", refused the commit). L1 is now told of each member that signal 0 no longer
  reaches. One that left the group just before the kill still answers, and stays held.

The searches over `src/substrate/process.mjs`, `src/execution/` and `src/scheduling/`, and their hits:

| Class | Search | Hits |
|---|---|---|
| listed by path | `grep -nE "workingIn\(\|listing\(" ` | one use that acts, `sweeping`'s `list`. The exit cleanup and a command's own ending use it with no `replaced`: their directory is the running call's own |
| kept as learned | `grep -nE "onEmpty\|forbidden\|seen\(" ` | `onEmpty`: a pass and `endEntries`, both through `markEmpty`. `forbidden`: both returns of `sweeping` |
| nothing listed | `grep -nE "rowsOf\(\|split\('.n'\)" ` | whole tables: the tracker, `standingRows` and `processTable`. `commandLines` fails unless it lists Rigger itself. Each other read is of a group, a pid or a directory, where nothing is an answer |
| read after it stands | `grep -nE "reading\(\|runFor\(" ` | each call in a pass now hands over its watch |

Two limits stay, on the architect's ruling. Where Rigger is killed outright after a process left its directory and
before that step ends, no record names the process: `R-STATE-18` excepts that end, and the entry stays unsettled. A
directory swapped away and back within one listing is not seen.

### What an independent attack then found

Each order has rows in `test/failed-read.test.mjs` that were red before its fix, for each of a pass, a group ending and
a start that can meet it. The architect gave one rule for the last four: what a read confirms as the dispatch's stays
with L1 until a read shows it gone or another's, whichever read showed it.

| Order | Went wrong | Fix | Rows |
|---|---|---|---|
| another program takes a pid between a directory's listing and the stop | the next pass, or the next start after an exit, killed it by its own start time | L0 tells when a process started only once a later listing still shows it there | "a pid another program takes between a listing and the stop is not killed" |
| a member outlives its kill, and another program takes the group's id as the last read begins | the record named that program's process | a confirming read comes before `ended` names anyone; where it fails, only members listed before the kill are named | "a group whose id another program takes as the last read after its kill begins" |
| a group ending cannot read a directory's identity before its first listing | the entry went, with a process still there, as on `main` | that is a failed read. An entry that never held a device and inode keeps only the signs it had, since no read could clear one. A start is under "What the host files then found" | "a directory whose path another takes as it is listed", its last moment |
| a process joins the group before one of the census's reads, and leaves before the read that confirms the group | it ran on with no record | `watch.listed` holds each listed member until a read says whose the group is. Ours or empty: L1 is told. Another's: dropped. No answer: the entry names it by pid beside the unread group | "a member that leaves its group as the census reads it", "a member the census listed", "a process that joins before a read and leaves after it" |
| a dispatch's own whole-table reads fail, and one made for another dispatch lists its live descendant (seeds 9061 and 9644) | L0 gave that row to nobody, and the dispatch settled with the process running | `tracking` tells L1 of each process such a read shows of a dispatch still ending, and L1 waits for a read in flight before it settles | "a whole-table read made for another dispatch" |
| that read answers once the group's id is another's | with the first form of that fix, the next pass would have killed the other program | nothing is told where the group's leader has another start time; once L0 has emptied the group, a new process is told by pid alone | the same test, its two rows "with the group another's" |
| Rigger may not signal a process in a directory, so no second listing confirmed its start time | its sign outlived it, for whatever took its pid | one more listing of it | "a process Rigger may not signal leaves no sign once it has gone" |

"A process that joins before a read and leaves after it" is a cross: each read of an ending, a pass, a group ending and
a start, over the group and both directories, with the process leaving before the next read or the next of that place,
which fails or not.

Expectations that changed with the architect's rulings, all in this card's own rows:

- Item 24's "its start time read before the exit" expects the pid alone. The start time was read and not yet confirmed,
  and the card excludes a process that left "before L0 could confirm its start time". The next start keeps its sign and
  does not end it.
- "It answers after the ending has settled" accepts a sign in place of a kill, since such a process is known by its pid
  alone.
- "A group whose id another program takes", for a pass whose confirming read fails, expects that pid named with no start
  time, and the program not signalled. The card states that limit. A group ending names nobody there: it still holds the
  old leader's start time, and its last check of the signs shows another process at that pid.

The attack's sweep ran 1575 orders: a directory swapped, removed or unreadable, an exit, and a failed or a blank read,
at each read of a pass, a group ending and a start. At the final code 174 leave a process running that the record does not
name, and none signals another program. In 144 the directory was swapped or removed before a listing showed the process.
In the other 30 a start could not read the directory's identity, so it listed nothing there and went on, as below. Its
504 orders that hand a pid on, and its 771 that leave a group and then exit, give none.

Its random orders flagged ten seeds that this card's code does not cause. Correcting two faults in the generator cleared
all ten. Nine were traced one by one; 12435 was not.

| Seeds | Cause |
|---|---|
| 1178, 1200, 2718, 9054, 9810, 11173 and 12435 | the generator counted a process as shown to its dispatch by a listing of the other dispatch's directory. L0 asked about one directory, so that listing shows nothing of the other's |
| 2861, 9350 and 9858 | the generator's table leaves a child under a parent that has ended, which no real system does |

One whole-table read serves every dispatch, so what it shows counts for each: that is the late read above. With the two
corrections, seeds 1 to 2776, and 9001 to 10000 with refused writes, gave no flag at 14d8d9a3. Three more, 13038, 13074
and 13158, end with a process running and no sign, and no read failed in any of them, so no failure of this card's is there.

### A process Rigger cannot tell is the dispatch's

`R-STATE-56` is new, and "a process Rigger cannot tell is the dispatch's" has a row for each line of its table. Those
rows found one more fault: in a pass whose group's read keeps failing, the record went on naming a listed process after
Rigger had killed it, or after a read showed it gone, and never by its name and command line. `gone` and a pass's
closing read of the table now keep `watch.listed` as they keep `seen`.

### Three orders left as they are

The attack found these last. The architect ran each on `main` at b31de87f and on this card's code: both do the same.
#2161 takes the second, a kill at Rigger's own exit, and #2107 the other two. No test here covers them, because each would
fail.

- Rigger exits with two dispatches in flight. The first one's whole-table read fails and a member outlives its kill. The
  exit's next read, made for the second, shows a child of that member, and the record does not name the child.
- An ending has emptied its group and is listing a directory when another program takes the group's id. Rigger's exit
  then kills that group by its number, though its leader is alive with another start time.
- No read of a dispatch fails. A member that outlives its kill starts a child after the dispatch's last whole-table read.
  A read made for another dispatch shows the child, and nothing ends or names it.

### What the host files then found

The host files had not run since the fixes began. At 14d8d9a3 `kill-recorded` failed 18 of 80 and `restart-kill` 3 of 23,
each passing at add6ea4d.

| Fault | Fix | Row |
|---|---|---|
| a group ending or a start that failed before it learned anything gave the entry it kept an empty `unended` (20 of the 21) | `endEntries` adds `unended` only where there is a process to name | "a group ending or a start whose read of the group fails, with no process to name, keeps the entry exactly as it was" |
| a start refused work over a directory it may not search (`restart-kill`, "whose directory's device and inode cannot be read at its path") | a start records `directory.skipped` and goes on, as on `main`. Where its entry holds the sign of a failed read, that sign stays, since no read settled it (`R-STATE-46`) | "a start passes over a directory it may not search and begins work, except where its entry holds a sign of a failed read" |

At 7d9db976 `never-stop` then failed 2 of 505, and its stand-in was at fault:

- "B0 call: a member named by the first census round remains recorded after later reads omit it"
- "N0 call: a member every read omits has no pid event or group fallback"

Both pass at the merge base, b31de87f, and fail at 7d9db976. `sightingPs`, in `test/census-sightings.mjs`, stands in for
`ps` and leaves one member out of its answer. Where that member was the only row, it printed one blank line with status 0.
The real `ps`, asked by `-g` for a group with no process, prints nothing and exits 1, and L0 reads that as no rows. A
blank row is now one L0 cannot read, so the stand-in's answer was a failed read.

The stand-in now prints nothing and exits 1 there. `D33` rule 3.3 allows that change, and rule 3 reaches the helper. No
test, assertion or `// proves` line changed, and the two tests still check the same events, now against the answer the real
tool gives. The seven test files that load the helper, directly or through `test/never-stop-fixtures.mjs`, all pass with it.
