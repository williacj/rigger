<!-- ABOUTME: Journal for card #2105: a dispatch's failed read is read again for up to 55 seconds before it stands as a sign. -->

# A failed read is read again before it stands (#2105)

- **Branch:** `rigger-2105`, built by hand on #2104 and #2007, because `ARCHITECTURE.md` needs the owner's marker.
- **Route:** kind `change` and no `maker:codex` label, so `rigger.config.mjs` gives a Claude engineer and two Codex judges, reviewer and architect.

## What changed

L1 holds each dispatch in memory from its start until it settles. A failed read is pending there. L0 reads the
whole dispatch again a second after each try, and the failure stands 55 s after the first failed read began, or
30 s after a stop where that is sooner. Rigger's exit makes it stand at once.

## Budget

`npm run budget:package` counts 15,809 lines at the final code, against 15,940, and 15,249 at the merge base 4d637a35. So
this card adds 560. By the script's per-file counts L0 grows by 270 and L1 by 290: `process.mjs` 1,238 to 1,508,
`run.mjs` 506 to 756 and `groups.mjs` 129 to 169. Their rows rise by 270 and 290, and the package by 530. The figures further
down are of their own rounds.

## Each item and its test

`FR` is `test/failed-read.test.mjs`, `FL` is `test/failed-read-loop.test.mjs`.

| Item | Test |
|---|---|
| 1 | FR "a whole-table read that failed with none succeeding after it" |
| 2 | FR "a read of one part that fails as a dispatch ends", L2 to L5 |
| 3 | FR "a part whose reads keep failing is not settled by good reads of the group" |
| 4 | FR "a process past the bound on its kill", the sign at once; FL, the same case, no claim until t0 + 55 s |
| 5 | FL "while a dispatch's reads fail for 30 s and then succeed" |
| 6 | FR "a failure no read settles stands 55 s after", also with a read that began before that moment and with the clock set back or on; FR "a failure stands in time, and its dispatch settles, wherever in the dispatch's reads the host's clock is set back or on" |
| 7 | FR "a read that fails after a failure was settled has 55 s of its own" |
| 8 | FR "the failure of a stopped dispatch stands 30 s after the stop", "a directory a stop's ending may not search stands 30 s after the stop" and "a stopped dispatch gives up a group L0 cannot confirm 30 s after its stop" |
| 9 | FR item 2's test, L4, the older process and its two rows among them; FR "a group whose id a read or a signal shows has left the dispatch", G1 to G13: FR "G1: once a read made for the dispatch shows another leader", "a read under way as another shows that the group id has left the dispatch", "a whole-table read says whose a group is only for a dispatch it is made for" and "while its command runs, no read shows a dispatch's group to be another's", where each row opens with its id; FR "a dispatch's own child that a late read of the table lists", G13; FR "a pass whose read lists no live leader ends the group where it knows a process there"; FR "a pass whose read hangs signals nothing in a group that took the id meanwhile", "a group ending whose confirming read fails" and "an exit during a pass kills its group only within a second"; for a pass whose read lists no live leader, FR "a pass whose read lists no live leader ends the group where it knows a process there", "a pass whose read lists only exited processes", "an exit just after a pass read only an exited process", "an exited process that only a read listing nothing alive showed", "a pass ends a group it knows only by a read that began before the group was made", "a pass signals nothing in a group whose number another program took before the ending first read" and "no pass signals a group whose number another program took as a stop read it"; for a start whose entry is marked neither `settled` nor `vacated`, FR "a start and the card's group ending end the dispatch's own group whose leader has gone, however Rigger left its entry", whose rows assert how the entry is marked. Five start rows have neither mark: an exit during a stop, twice, a stop that gave up, an exit between passes, and a hard kill |
| 10 | FR "a descendant that left its group", E1 to E3 |
| 11 | FR "a dispatch whose failure was settled hands back"; FL "a card whose failed read was settled goes on"; FR "another dispatch's read under way as a dispatch settles", and "a read under way as Rigger exits, which then shows that the group's number has left" |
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
| `R-STATE-56`, first row in | FR "a process Rigger cannot tell is the dispatch's"; FR "a pass signals nothing in a group whose number another program took before the ending first read", rows "nothing ties it to the dispatch" and "nothing, nor its child outside the group, ties it" |
| the same, second row | FR "a whole-table read says whose a group is only for a dispatch it is made for", G4, and FR "a dispatch's own child that a late read of the table lists", G13 |
| the same, third row | FR item 2's test, L4, for a process older than the leader, with "a process that joins a group between two reads of one step", "a process that left its group before a read shows a member older" and "a start names and signals nothing in a group" |
| The two tests "Claims" adds | FR "a start ends a process of the dispatch's that outlived the kill of Rigger's exit, whatever the exit's reads after that kill list", four rows; for W5, FR "an exited process nothing has reaped, which the dispatch tracked, holds up no ending" |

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

This section, its receipts and its `proof:diff` are round one's. Round two's are in "Round two: runs".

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
- 7d9db976, round one's last change to `src/`, by its hook: 9803 tests, 9801 passed, 0 failed, 2 todo.
- 7e43b859, which changes `test/census-sightings.mjs` alone, by its hook: 129 tests, 129 passed.
  The other four deterministic files that load it: `npm test -- <files>`, with
  that file, 551 of 551.
- 0cf2fd11 and aff27c96, which change `test/failed-read.test.mjs` alone, each by its hook: 411 tests, 411 passed. That is
  round one's last change to code or tests.
- The merge of `main` at 3bd5ae0b, c30fddf1, by its hook: 139 tests, 138 passed, 0 failed, 1 skipped. It
  brings two journal entries and three test files, none of them this card's.
- The push hook runs the whole deterministic tier at the head, and CI runs it on Linux.

Round one was pushed as ccb90cb5, which changes this entry alone after c30fddf1.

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
replacements that keep every named behaviour. They ran at aff27c96, whose tests are round one's last: `FR` 411 and `FL` 10.

The table gives the commit of each receipt. `src/` is the same at all three, and from 7e43b859 to aff27c96 the test files
only gained rows and assertions. A check that is added cannot turn a killed mutation into a surviving one, so a kill at
an earlier commit stands, given that its test passes unmutated at the head. The push hook's run shows that. Round two changes `src/`, and takes a
receipt for each line it changes and each row it adds.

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

## Round two: a fact held and acted on too late

Both judges ruled "needs revision" at ccb90cb5 on three faults of one class: L0 had learned something, and Rigger acted on
it only after a later read, or never. The architect's rule for the class is that what a read or a signal has shown counts
from the moment it is known, before anything else is awaited.

| Fault | What went wrong | Fix |
|---|---|---|
| A | the census saw the group empty, and a later kill still went to its id after another program had taken it | the entry is marked as the read or the signal shows it, and no kill of a pass, a group ending or a start follows |
| B | a stop Rigger was refused became a sign only once the next read answered, so a freed slot took a card meanwhile | L1 is told in the call that is refused |
| C | the name and command line a read gave an unconfirmed member were lost when the later reads failed | L1 keeps each as the read answers |

An independent attack on that build then found two more of the class, both also red at ccb90cb5:

| Fault | What went wrong | Fix |
|---|---|---|
| R16 | a pass read the group as another program's and kept nothing of it. Its leader then ended, and the next pass took the group for ours and killed it | one mark, `vacated`, for every read or signal that shows the id gone. It replaces `empty` |
| R15 | a member both confirmed and listed was recorded with no name, though a read gave one | what a listing said of it is laid over what the confirming read said |

Where each fact is learned, and where it is handed on:

| Where L0 learns it | Fact | Where it goes |
|---|---|---|
| any signal to the group, signal 0 included, finds no process | the id has left | `heard`, in that call |
| a listing shows no process of the group, and signal 0 does not reach it | the id has left | the read, then `heard` |
| a read of start times shows another process at the leader's pid | the id has left | `recorded`; `runFor` for every other such read |
| the same, in the tracker's last whole-table read during the command's own ending | the id has left | `recorded`, as `tracking` calls it |
| a read of start times shows a process of the group older than the recorded leader | the id is given up, since L0 cannot tell another program from our own after the host's clock moved back. Each process listed is named by its number, but not at a start | `recorded`, for the command's own ending, a pass and a card's group ending |
| a stop or a kill of a pid is refused | not ended | `heard`, in that call |
| a group member is alive past the bound on its kill | not ended | `ended`, before the confirming read; taken back where that read says the group is another's |
| a stopped or tracked process is alive past the bound | not ended | `settled`, before the reads that follow |
| a read gives a name or a command line | description | `watched`, as the read answers |
| a group read shows a zombie, or a whole-table read lacks a recorded process | gone | at once |
| a process L0 killed is no longer reached | gone | at the end of the step. Late, it only keeps a name longer |

These do not show the id gone: a start time L0 cannot read, and a tracker table listing no member where signal 0 was not
asked. The kill at Rigger's own exit during a command's own ending does not ask the mark, and stays with #2161.

### Meeting #2117

#2117 empties a directory Rigger has finished with, unless an entry of the record that names it is unsettled or holds a
sign that stands. `vacated` is neither, so it changes no answer. `test/emptying.test.mjs` now has rows for a settled entry
with a failed read of the group or of the dispatch, one whose process is known by its number alone, and an unsettled entry
with no sign, each with the mark and without, for a workspace and for a judge's directory. All are kept.

### The host's clock moves

L0 knows a process by its pid and its start time, as `ps` prints it. On Linux a change to the host's clock moves the start
time each read gives. On any host, a process created after the clock moved back reads as older than the one that made it. So
a process of the group that reads as started before the recorded leader can be the dispatch's own, and L0 cannot tell.

This card takes one step there. L0 signals none of such a group, and Rigger names each process the read listed, by its
number. `fcd8f8c3` gave the group up and said nothing. `main` ends such a process at its command's own ending where no read
failed. This card leaves it running there, names it, and starts no more work.

That naming does not reach every process. A child in a group of its own, which only a late read shows, can be left running with
nothing said, and the next command starts. `main` ends that child. #2170 closes this on Linux only, so it stays on macOS, where
setting the clock back is enough. Round four's "A limit where the host's clock moves" gives the orders.

Three more steps were built on it and taken out again. They named a process that had left its group, asked for one by its
pid alone in a pass's last read, and dropped an old start time from a sign. They were built in increments, and each was sound for the order it was written
for, and each time a further read turned out to compare start times. An attack on the third found four orders more: three
broke this card's own rows, and three did worse than `main`. The class does not close by one read at a time, since its
cause is the start time itself. #2170 takes that cause after this card.

Until then the rest is a known fault, which the card states. `main` has it too. On Linux, with the clock moved, this card
does worse than `main` in three of those four orders: it reads again where `main` has already killed the process or
recorded it.

One of my own mutations survived meanwhile, and showed a condition that lost a process. Where a listing showed a
process that then left the group, and the next read gave the group up, nothing named it. The condition is out, and "a
process that left its group before a read shows a member older" is red with it.

### Elapsed time for asynchronous work, the time of day for the exit

This is not the class above. The start times are the host's, but two bounds this card added were its own, and compared the
time of day. The architect showed both faults on ede26d5b:

- The exit may kill a group only within a second of the read that last confirmed it. With the clock set back while the next
  read hung, that second lasted as long as the clock went back, and the exit killed another program's group.
- A failure stands 55 s after its first failed read. With the clock set back an hour it stood 3,653 s after, and set on, at
  1 s.

Both now use the host clock's `elapsed()`. Two more waits, which `main` has too, had to follow, since the 60 s of
`R-STATE-43` cannot hold without them. The tracker waited as long as the clock went back before its next read, so no later
read ended. And the next read of a step was given that long before L0 gave it up.

The rule is one line: every asynchronous read and wait of L0 runs on elapsed time, and every synchronous one keeps the time
of day, as on `main`. What is left of the time of day in `src/substrate/process.mjs`, by a search for `now`, `clock.now` and
`Date`:

| Where | What it is |
|---|---|
| the exit cleanup's budget (`EXIT_CARE_BOUND`) | the exit's, synchronous |
| `readingNow`, `runNow` | the synchronous reads and their limits |
| `containNow` and its `within` | the exit's end of a group, synchronous |
| `sweptNow`, and the exit's last read of the whole table | the exit's, synchronous |
| `processSigns` | a synchronous read |
| `killedAt` in `sweeping` | written on both paths, and read by `sweptNow` alone |
| the default `now` of `census`, `beforeKill`, `emptied`, `settled`, `reaped` | used by synchronous callers. Each asynchronous one passes `elapsed` |
| `secondsOf`, `lstartOf` | a start time as `ps` prints it, no clock |

`src/execution/run.mjs` has none. Its one other clock times how long a dispatch ran, by `performance.now()`, as on `main`.

**While the computer sleeps.** `elapsed()` counts that time on macOS and not on Linux. Neither does harm. While the host
sleeps no process runs, so none can end, fork or take an id, and an answer is as true on waking as it was before. A second
that does not count the sleep is still a second in which something could change. One that counts it has passed, and the exit
then sends no kill. A failure's 55 s are there for later reads to answer. Where the sleep does not count, they get all of
that time. Where it does, the failure can stand on waking, though never before a later read has ended.

**The sweep.** "A failure stands in time, and its dispatch settles, wherever in the dispatch's reads the host's clock is set
back or on" makes 184 orders. The clock goes back or on an hour at each of the first reads after the failed one: 6 while the
command runs, 40 once it has returned. Every later read then hangs, or answers 4 s late. Each failure that stands does so
at 55 s, and each dispatch whose command has returned settles within 60 s. While the command runs, a late answer settles the
failure, and the reads go on. Without the tracker's change and the read's, the orders with the clock set back fail. The architect's
three sweeps, with a stop among them, passed all 7,827 of their tests: no failure stood later than 60 s.

An attack on the first of these changes made 510 orders of an exit. Without it 42 killed another program more than a second
after the last confirming read, and with it none.

**An older kill this closes.** L0 set the limit of a read of start times by the time of day too, on `main` as well. With the
clock set back and that read held for a minute, the answer it had made at the start was believed, and L0 killed the program
that had taken the id meanwhile. "A read of start times that hangs after the host's clock is set back" is red without the
change. #2161 can leave this one out. What stays there is an answer that comes late within the read's limit.

**Tests whose clocks changed.** The card's "Forced test changes" allows two kinds.

- A clock given to the adapter gains `elapsed`: `test/loop-clock.mjs`, `test/exit-budget-world.mjs`,
  `test/process-host.test.mjs` with its list of required methods, `test/fake-host.test.mjs`, `test/dispatch.test.mjs`,
  `test/contain-now.test.mjs` and `test/exit-cleanup.test.mjs`. In the last two the adapter is synchronous, and their
  `elapsed` fails if it is asked.
- `test/never-stop.test.mjs`: the clock that cuts an asynchronous read short moves elapsed time. It still counts its jumps.

`test/failed-read-world.mjs`, this card's own, starts its two clocks two hours apart. A time of one compared with the other
then turns tests red that say nothing of clocks. With the two alike, a wrong comparison passed every test.

### The attack on the final form

An independent attack ran on this form's `src/` before the push. It found no new wrong kill, and nothing new that is worse
than `main` with the clock still. In 6,324 orders that give a number to another program, the only kills are the two the card
states as limits. 1,200 random orders were clean. Of 1,533 orders swept, 165 were flagged, all of kinds the card leaves out.

### Test premises changed

All are this card's own tests or their fixture, but for the rows added to `test/emptying.test.mjs`.

- `test/failed-read-world.mjs`: an exited member is reaped before a signal as it is before a read. `keepsGroup` and `keeps`
  hold a group open past its command's end, since no pass reads a group once it has emptied.
- `test/failed-read-loop.test.mjs`: the wait for card 12's command holds the test's clock still. Real git makes that card's
  workspace, and the clock had run on meanwhile, so a busy machine let the first card's 55 s pass before card 12 started.
  How the cause was shown: in a scratch clone, with the exit of each real git call held back by
  200 or 2,000 turns of the event loop, the test failed each time before the change ("card 12 did not start while the
  failures were pending") and passed each time after it. With no delay both passed.
- The longest test of `test/failed-read.test.mjs` is four now, one for each act, with the same rows. It takes 37 s on a busy
  host, and under one limit of 240 s for all four acts it timed out once in a commit hook at a load of 24.

## Round two: runs

Each commit ran the deterministic files its change reaches, in its hook.

| Commit | What it is | Tests | Passed | Failed |
|---|---|---|---|---|
| ede26d5b | the three faults, the attack's two and the sign of a group given up | 10,345 | 10,342 | 0 |
| 8876eebb | the card's words on a moved clock | the hook passed, its count was not kept | | 0 |
| a956da8c | the merge of `main` at cba24d70, which changes nothing in L0 or L1 | 9,257 | 9,255 | 0 |
| 1955e125 | the longest test of `failed-read` made four | 509 | 509 | 0 |
| 197ac9b5 | a row for a mark the record refused | the hook passed, its count was not kept | | 0 |
| 7855ed48, 8d68f98c | elapsed time, in two steps. The second is the last change to `src/` | each hook passed, their counts were not kept | | 0 |
| 4dc15107 | rows for each wait on elapsed time | 537 | 537 | 0 |
| 1859b56d | a row for a directory no read failed on, the last change to a test of this card | 541 | 541 | 0 |
| 19dbb087 | the merge of `main` at a46af241: two release test files and a journal entry | 10 | 10 | 0 |

At ede26d5b one more test was skipped and two are "todo", as on `main`. The merge's hook was red once, by the time limit
"Test premises changed" describes. The push hook runs the whole deterministic tier at the head, and CI runs it on Linux.

### Round two: host files

All 47 host files, by `npm run test:host -- <file>`, on three macOS hosts at `src/` of 8d68f98c, the last change to it:
2,898 tests, 2,833 passed, 0 failed, 65 skipped, all in `gh-contract-host`, which runs those only against the live forge.

| File | Host | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|---|
| `once-host` | first | 9 | 9 | 0 | 0 |
| `kill-recorded` | first | 80 | 80 | 0 | 0 |
| `restart-kill` | first | 23 | 23 | 0 | 0 |
| `exit-cleanup` | first | 116 | 116 | 0 | 0 |
| `dispatch` | first | 51 | 51 | 0 | 0 |
| `directory-census` | first | 35 | 35 | 0 | 0 |
| `run` | first | 27 | 27 | 0 | 0 |
| `read-deadline` | first | 7 | 7 | 0 | 0 |
| `process-adapter` | first | 107 | 107 | 0 | 0 |
| `judge-leftovers` | first | 61 | 61 | 0 | 0 |
| `card-workflow-host` | first | 131 | 131 | 0 | 0 |
| `worktrees` | first | 68 | 68 | 0 | 0 |
| `loop-host` | first | 7 | 7 | 0 | 0 |
| `loop-pull-host` | first | 7 | 7 | 0 | 0 |
| `loop-world-host` | first | 7 | 7 | 0 | 0 |
| `maker-dispatch` | first | 13 | 13 | 0 | 0 |
| `merge-activity-host` | first | 6 | 6 | 0 | 0 |
| `escalation-once-host` | first | 4 | 4 | 0 | 0 |
| `restart-concurrency` | first | 7 | 7 | 0 | 0 |
| `step-restart-kill` | first | 1 | 1 | 0 | 0 |
| `verb-forge-kill` | first | 21 | 21 | 0 | 0 |
| `activities-host` | first | 4 | 4 | 0 | 0 |
| `never-stop` | second | 505 | 505 | 0 | 0 |
| `build-test-matrix-host` | second | 19 | 19 | 0 | 0 |
| `call-events` | second | 26 | 26 | 0 | 0 |
| `config-pin-readers` | second | 21 | 21 | 0 | 0 |
| `coordinator-launchers` | second | 162 | 162 | 0 | 0 |
| `dispatch-activities-host` | second | 15 | 15 | 0 | 0 |
| `event-sink` | second | 42 | 42 | 0 | 0 |
| `forge-runners` | second | 76 | 76 | 0 | 0 |
| `forge-spawn` | second | 22 | 22 | 0 | 0 |
| `gh-contract-host` | second | 66 | 1 | 0 | 65 |
| `guard-probe-kill` | second | 20 | 20 | 0 | 0 |
| `hold-close-verbs` | second | 44 | 44 | 0 | 0 |
| `host-contract` | third | 13 | 13 | 0 | 0 |
| `in-process-fixtures-host` | third | 23 | 23 | 0 | 0 |
| `init` | third | 134 | 134 | 0 | 0 |
| `listing-stand-in` | third | 2 | 2 | 0 | 0 |
| `workflow-files` | third | 93 | 93 | 0 | 0 |
| `stand-in-agent` | third | 23 | 23 | 0 | 0 |
| `mutation-receipt` | third | 42 | 42 | 0 | 0 |
| `suite-test-bound` | third | 7 | 7 | 0 | 0 |
| `process-table` | third | 7 | 7 | 0 | 0 |
| `suite-tiers` | third | 575 | 575 | 0 | 0 |
| `suite-reaper` | third | 126 | 126 | 0 | 0 |
| `process-fixtures` | third | 17 | 17 | 0 | 0 |
| `package` | third | 26 | 26 | 0 | 0 |

`once-host` fails on the second host, whose git is 2.56.0, and does so on `main` at b64a8291 too, twice of two. It passes
there with git 2.54.0. So the fault is not this card's, and the row above is from the first host. No host file ran on
Linux, so what Linux does on a real host is unproved here.

### Round two: mutation receipts

`npm run mutation:receipt`, one mutation of `src/` each, and every restored run passed. The table gives each receipt's
commit. FR, FL and EM are `failed-read`, `failed-read-loop` and `emptying`, and PH is `process-host`. The first rows are the
replacements that keep every named behaviour. The receipts of ede26d5b were not repeated where neither the line nor its
test changed since.

| Mutation | What it does | File | Commit | Status | Tests red |
|---|---|---|---|---|---|
| `LONGEST_PAUSE = 50` to `130` | the pause between L0's looks, a judgment nothing fixes | FR | 4dc15107 | survived | none |
| `signs.length === 0` to `signs.length < 1` in `entriesHeld` | the same for every list of signs | EM | 4dc15107 | survived | none |
| `LONGEST_PAUSE = 50` to `130` | the pause between L0's looks, a judgment nothing fixes | FL | 1955e125 | survived | none |
| `LONGEST_PAUSE = 50` to `130` | the pause between L0's looks, a judgment nothing fixes | FR | 1955e125 | survived | none |
| the mark left out as a dispatch settles | a start reads the group | FR | 4dc15107 | killed | "what a read or a signal has shown is kept whatever then ends the ..." |
| `elapsed` left out of the methods `requireHost` asks for | a clock without it fails part way through | PH | 4dc15107 | killed | "a supplied host clock is validated before process operations" |
| `elapsed()` to `now()`: the exit's second, its end | it counts from the time of day | FR | 8d68f98c | killed | "an exit during a pass kills its group only within a second of the ..." |
| `elapsed()` to `now()`: the exit's second, its start | it counts from the time of day | FR | 8d68f98c | killed | "an exit during a pass kills its group only within a second of the ..." |
| `elapsed()` to `now()`: the tracker's wait, its start | it counts from the time of day | FR | 8d68f98c | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ..."; "O6 to O9: an exit after L0 released the call, with a stop's sweep ..."; and 13 more |
| `elapsed()` to `now()`: the start of the tracker's read | it counts from the time of day | FR | 1859b56d | killed | "a failure no read settles stands 55 s after the first failed read ..." |
| `elapsed()` to `now()`: the wait after a group's kill, its start | it counts from the time of day | FR | 4dc15107 | killed | "a process that outlives a pass's kill is a sign 10 s after it, though ..." |
| `elapsed()` to `now()`: the same, its end | it counts from the time of day | FR | 4dc15107 | killed | "a process past the bound on its kill, or that Rigger may not signal, ..."; "the failure of a stopped dispatch stands 30 s after the stop, and ..."; and 4 more |
| `elapsed()` to `now()`: the wait on a process no one reaps, its end | it counts from the time of day | FR | 4dc15107 | killed | "a group a read shows empty once its command returned is never read or ..."; "a whole-table read made for another dispatch leaves no descendant it ..."; and 1 more |
| `elapsed()` to `now()`: the same, its start | it counts from the time of day | FR | 1859b56d | killed | "a failure no read settles stands 55 s after the first failed read ..." |
| `elapsed()` to `now()`: the wait after the kill of a process by pid | it counts from the time of day | FR | 4dc15107 | killed | "a process that outlives a pass's kill is a sign 10 s after it, though ..." |
| `elapsed()` to `now()`: the limit of one read, its end | it counts from the time of day | FR | 8d68f98c | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ..."; "O6 to O9: an exit after L0 released the call, with a stop's sweep ..."; and 58 more |
| `elapsed()` to `now()`: the same, its start | it counts from the time of day | FR | 1859b56d | killed | "a failure stands in time, and its dispatch settles, wherever in the ..." |
| `elapsed()` to `now()`: when a read began | it counts from the time of day | FR | 1859b56d | killed | "a failure no read settles stands 55 s after the first failed read ..." |
| `elapsed()` to `now()`: the limit of a pass's reads of a group | it counts from the time of day | FR | 1859b56d | killed | "a failure no read settles stands 55 s after the first failed read ..." |
| `elapsed()` to `now()`: the wait for two reads that agree | it counts from the time of day | FR | 4dc15107 | killed | "a process Rigger cannot tell is the dispatch's is recorded by its ..."; "the group's end by a pass or a group ending reads until its reads ..." |
| `elapsed()` to `now()`: the last read before a kill | it counts from the time of day | FR | 4dc15107 | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ..."; "O6 to O9: an exit after L0 released the call, with a stop's sweep ..."; and 13 more |
| `elapsed()` to `now()`: the limit of a pass's reads of a directory | it counts from the time of day | FR | 1859b56d | killed | "a failure stands in time, and its dispatch settles, wherever in the ..." |
| `elapsed()` to `now()`: the limit of a read of start times | it counts from the time of day | FR | 1859b56d | killed | "a failure no read settles stands 55 s after the first failed read ..." |
| `elapsed()` to `now()`: when that read began | it counts from the time of day | FR | 1859b56d | killed | "the group's end by a pass or a group ending reads until its reads ..." |
| `elapsed()` to `now()`: a stop's 30 s, its start | it counts from the time of day | FR | 4dc15107 | killed | "acting on one of two dispatches whose groups have the same id leaves ..."; "a stopped dispatch gives up a group L0 cannot confirm 30 s after its ..." |
| `elapsed()` to `now()`: the same, its end | it counts from the time of day | FR | 8d68f98c | killed | "the failure of a stopped dispatch stands 30 s after the stop, and ..."; "an exit at any read of an ending leaves no process running ..."; and 1 more |
| `elapsed()` to `now()`: the 55 s, its end | it counts from the time of day | FR | 8d68f98c | killed | "a whole-table read that failed with none succeeding after it leaves ..."; "a read of one part that fails as a dispatch ends is settled by a ..."; and 46 more |
| `elapsed()` to `now()`: the 55 s, its start | it counts from the time of day | FR | 1859b56d | killed | "a directory a stop's ending may not search stands 30 s after the ..." |
| `elapsed()` to `now()`: the timer of the 55 s | it counts from the time of day | FR | 4dc15107 | killed | "a failure no read settles stands 55 s after the first failed read ..." |
| `elapsed()` to `now()`: the 30 s after a stop, its start | it counts from the time of day | FR | 8d68f98c | killed | "the failure of a stopped dispatch stands 30 s after the stop, and ..." |
| `elapsed()` to `now()`: the pause between passes | it counts from the time of day | FR | 1859b56d | killed | "a failure no read settles stands 55 s after the first failed read ..."; "a read that prints no row, or a blank one, shows no process gone and ..." |
| one word of the reason `entriesHeld` gives | the hold names its reason in other words | EM | 1955e125 | killed | "a finished workspace is emptied or kept whole as the second table of ..."; "a finished judge's directory is emptied or kept whole as the second ..." |
| a standing failed read left out of `entriesHeld` | a directory with an unread sign is emptied | EM | 1955e125 | killed | "a finished directory is kept for an unsettled entry whose workspace ..." |
| an unsettled entry passed over in `entriesHeld` | its directory is emptied | EM | 1955e125 | killed | "a finished workspace is emptied or kept whole as the second table of ..."; "a finished judge's directory is emptied or kept whole as the second ..."; and 1 more |
| `processSigns` left out of `entriesHeld` | a directory whose process still runs is emptied | EM | 1955e125 | killed | "a finished directory is kept for an unsettled entry whose workspace ..."; "a judge's directory is kept whole while a setup step's process stands ..." |
| a `vacated` entry passed over in `entriesHeld` | the mark frees a directory | EM | 1955e125 | killed | "a finished directory is kept for an unsettled entry whose workspace ..." |
| listed members kept only where the group is still ours | one that left before the group was given up is forgotten | FR | ede26d5b | killed | "a process that left its group before a read shows a member older than ..." |
| the events in `recorded` never added | a group given up is left running with nothing said | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a dispatch's own group left running since its host's clock was moved ..." |
| `early` left out of that condition | another program's group has its processes named | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a pass whose read hangs signals nothing in a group that took the id ..."; and 2 more |
| the table read adds events though the mark is set | a program that took the id is named | FR | ede26d5b | killed | "a whole-table read made for another dispatch leaves no descendant it ..." |
| a start given `kills` for its events | a start names processes of a group it cannot tell | FR | ede26d5b | killed | "a start names and signals nothing in a group where a process reads as ..." |
| the first read of a pass given none | a pass says nothing of the group it gives up | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a dispatch's own group left running since its host's clock was moved ..." |
| the confirming read given none | the same, where only that read shows it | FR | 1955e125 | killed | "a process that joins a group between two reads of one step, and reads ..." |
| `ours` left out where signs get start times | a sign of a group given up has a start time | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group whose id a read or a signal shows has left the dispatch is ..."; and 1 more |
| a sign made without what a read showed | it loses its name and command line | FR | ede26d5b | killed | "a sign keeps the name a read gave as a later pass finds the process ..." |
| the mark in `recorded` removed | a group given up is read, and killed, again | FR | 1955e125 | killed | "an ending never signals again a group whose id a read or a signal ..."; "a pass never signals again a group whose id a read or a signal shows ..."; and 3 more |
| the leader's own start not compared | another program's group is taken for the dispatch's | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "no order of failed or hung reads, survivors, a stop and an exit ..."; and 5 more |
| an older member not looked for | a leaderless group of another's is taken for the dispatch's | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group whose id a read or a signal shows has left the dispatch is ..."; and 4 more |
| `told` tells L1 of no listed member | one that left before the next read is forgotten | FR | ede26d5b | killed | "what a read or a signal has shown is kept whatever then ends the ..."; "a member that leaves its group as the census reads it is ended or named"; and 4 more |
| a signal that finds no group sets no mark | a pass kills whoever takes the id | FR | 1955e125 | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group a read shows empty once its command returned is never read or ..."; and 7 more |
| a refused stop or kill not told at once | it is no sign until a later read | FL | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..." |
| a refused stop or kill not told at once | it is no sign until a later read | FR | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..."; "a sign keeps the name a read gave as a later pass finds the process ..." |
| a refused stop not told | the same, for the stop | FR | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..."; "a sign keeps the name a read gave as a later pass finds the process ..." |
| one past the bound told only after the next read | the same, for one that outlives its kill | FR | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..."; "a group whose id another program takes as the last read after its ..."; and 1 more |
| that not taken back | another program's process stays a sign | FR | ede26d5b | killed | "a group whose id another program takes as the last read after its ..." |
| one a directory listing shows past the bound not told at once | it is no sign until a later read | FR | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..." |
| any start at the leader's pid taken for another's | the dispatch's own group is given up | FR | ede26d5b | killed | "O1 to O5: a dispatch keeps its entry until it settles, whatever ..."; "a process past the bound on its kill, or that Rigger may not signal, ..."; and 15 more |
| a start time L0 cannot read sets the mark | the same | FR | 1955e125 | killed | "a start time L0 cannot read at the leader gives up no group, and a ..." |
| `runFor` hears no other leader | a pass kills a group once another's leader has gone | FR | ede26d5b | killed | "a pass whose read hangs signals nothing in a group that took the id ..."; "a process Rigger cannot tell is the dispatch's is recorded by its ..."; and 3 more |
| `runFor` keeps the listed members | another program's process is named | FR | ede26d5b | killed | "a pass whose read hangs signals nothing in a group that took the id ..."; "a process Rigger cannot tell is the dispatch's is recorded by its ..."; and 2 more |
| the table read gives a group up as its command runs | a live dispatch is given up | FR | 1955e125 | killed | "a group whose command still runs is not given up where its start ..." |
| a name not told as it is read | an exit records the process without it | FR | ede26d5b | killed | "a process Rigger cannot tell is the dispatch's is recorded by its ..."; "a member the start-time read confirmed keeps the name a later listing ..." |
| a command line not told as it is read | the same | FR | ede26d5b | killed | "a process Rigger cannot tell is the dispatch's is recorded by its ..."; "a member the start-time read confirmed keeps the name a later listing ..." |
| the first description kept over a later one | the record holds an old one | FR | ede26d5b | killed | "a process Rigger cannot tell is the dispatch's is recorded by its ..." |
| a later reading replaces what is known | a name read before is lost | FR | ede26d5b | killed | "a process Rigger cannot tell is the dispatch's is recorded by its ..."; "a member the start-time read confirmed keeps the name a later listing ..." |
| signal 0 not asked where a listing is empty | an emptied group is read again | FR | ede26d5b | killed | "a pass whose read hangs signals nothing in a group that took the id ..." |
| what a listing shows told though the mark is set | another program's process is named | FR | ede26d5b | killed | "a pass whose read hangs signals nothing in a group that took the id ..."; "a group whose id a read or a signal shows has left the dispatch is ..." |
| the exit does not ask the mark | Rigger's exit during a pass kills another's group | FR | 1955e125 | killed | "a pass never signals again a group whose id a read or a signal shows ..."; "the card's group ending never signals again a group whose id a read ..." |
| the kill does not ask the mark | a pass kills another's group | FR | 1955e125 | killed | "an ending never signals again a group whose id a read or a signal ..."; "a start never signals again a group whose id a read or a signal shows ..."; and 1 more |
| a pass reads a group with the mark | it can take another's for the dispatch's | FR | 1955e125 | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group a read shows empty once its command returned is never read or ..."; and 6 more |
| the confirming read does not ask the mark | the same | FR | ede26d5b | killed | "a pass whose read hangs signals nothing in a group that took the id ..."; "a group whose id a read or a signal shows has left the dispatch is ..." |
| signals of a command's own ending not heard | what they show is lost | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group a read shows empty once its command returned is never read or ..."; and 2 more |
| signals of a pass or a group ending not heard | the same | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a process past the bound on its kill, or that Rigger may not signal, ..."; and 5 more |
| descriptions of one process not merged | a name read once is lost | FR | ede26d5b | killed | "a sign keeps the name a read gave as a later pass finds the process ..." |
| what a confirming read said laid over a listing's | a listed name is lost | FR | ede26d5b | killed | "a member the start-time read confirmed keeps the name a later listing ..." |
| listed members left out of the record | one is not named | FR | ede26d5b | killed | "a process that joins before a read and leaves after it is ended or ..."; "a process Rigger cannot tell is the dispatch's is recorded by its ..."; and 2 more |
| a group ending shows no sign | a slot takes a card beside it | FR | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..."; "a process a card's group ending could not stop or end is a sign in ..." |
| a refusal in a group ending not kept | the same, and an exit loses it | FR | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..."; "a process a card's group ending could not stop or end is a sign in ..." |
| a group ending writes no mark | the next pass reads and kills the group | FR | ede26d5b | killed | "what a read or a signal has shown is kept whatever then ends the ..."; "a group whose id a read or a signal shows has left the dispatch is ..." |
| a pass writes no mark | the same | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group a read shows empty once its command returned is never read or ..."; and 6 more |
| a pass not given the mark | the same, for a pass | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group a read shows empty once its command returned is never read or ..."; and 5 more |
| signs left out of an exit's count | a process Rigger could not end is not recorded | FR | ede26d5b | killed | "a process a card's group ending could not stop or end is a sign in ..." |
| the mark left out of a write after a refused one | it is lost | FR | ede26d5b | killed | "a group a read shows empty once its command returned is never read or ..."; "what a read or a signal has shown is kept whatever then ends the ..."; and 1 more |
| the mark not kept in memory | the same step acts on the group | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a group a read shows empty once its command returned is never read or ..."; and 6 more |
| the mark not written at once | a kill of Rigger loses it | FR | ede26d5b | killed | "what a read or a signal has shown is kept whatever then ends the ..." |
| a reason of a failed read not told from others | one past the bound is no sign at once | FR | ede26d5b | killed | "a process past the bound on its kill, or that Rigger may not signal, ..." |
| members told with no read confirming the group | another program's process is named | FR | ede26d5b | killed | "a pass whose read hangs signals nothing in a group that took the id ..."; "a process Rigger cannot tell is the dispatch's is recorded by its ..."; and 2 more |
| `gone` keeps the sign | it outlives its process | FR | ede26d5b | killed | "a group whose id another program takes as the last read after its ..." |
| `gone` keeps the listed member | the same | FR | ede26d5b | killed | "a member the census listed is named where it left a group since ..." |
| the same in a group ending | the same | FR | ede26d5b | killed | "a member the census listed is named where it left a group since ..." |
| listed members not looked for in the closing read | one that ended stays named | FR | ede26d5b | killed | "a process Rigger cannot tell is the dispatch's is recorded by its ..." |
| signs not looked for there | the same | FR | ede26d5b | killed | "a read of one part that fails as a dispatch ends is settled by a ..."; "a process past the bound on its kill, or that Rigger may not signal, ..."; and 1 more |

**Attempts with another result.** These are the receipts the table leaves out.

- At ede26d5b four survived: the mark left out as a dispatch settles, the confirming read of a pass that names nothing, the
  table read that gives a group up as its command runs, and a start time L0 cannot read that sets the mark. Rows were
  written for each, and the table has each killed by them.
- 25 mutations of the last form ran against the whole file at 8d68f98c.

  Five survived. "`elapsed()` to `now()`" for the wait after the kill of a process by pid, for the timer of the 55 s
  and for the start of a failure an ending found are three. The rows of 4dc15107 and 1859b56d were written for these, and
  the table has each killed by them, but for one: `since ??= clock.elapsed()` in `awaitsReads` of
  `src/execution/run.mjs`. It survives at 4dc15107 too, because nothing reaches it: `take` sets `since` wherever a part or a
  process is left. With a throw in its place 784 tests of four files passed. It is a guard without effect. The other two
  are the start of the 55 s where no read failed, killed since, and the pause, meant to survive.
- Seven gave no verdict, as the mutant broke the controlled clock or the count of tests: the end of the tracker's wait, the
  start of its read, the wait after a group's kill, the limit of one read, of a pass's reads of a group and of a directory, and
  of a read of start times. Each but the first was run again with `--test-name-pattern` until one test gave a verdict, at 4dc15107 or
  1859b56d, and tests that do not reach the line let it survive.
- That one never gave a verdict in eight runs. It is `Math.max(0, 1000 - (elapsed() - tracker.began))` with `now()`.
  The wait is then nothing, and the test's clock refuses it: "clock scheduled more than 100 immediate wakes". So each run is
  red, but not by an assertion. The mutation of that wait's start is killed.

### Round two: `proof:diff`

`npm run proof:diff -- <file> --timeout 600`, `failed-read` at 1859b56d and the others at 4dc15107. The counts include subtests.

| File | Fail at the base | No verdict at the base | Pass at the base |
|---|---|---|---|
| `failed-read` | 392 | 49 | 100 |
| `failed-read-loop` | 9 | 1 | 1 |
| `emptying` | 0 | 0 | 179 |

Each test that claims a requirement of this card is red at the base, itself or through its subtests. Eight tests of
`failed-read` pass there whole, and claim nothing: the five round one names, "a start passes over a directory it may not
search", "a group whose command still runs is not given up where its start times move" and "a start names and signals
nothing in a group where a process reads as started before the recorded leader". Each holds a behaviour of `main` to be
kept, and a receipt shows each red, for two of them round one's. `emptying` is #2117's file. This card's rows there keep its answers, and pass at the
base. The receipts of EM show them red.

## Round three: every read that shows a group's id gone counts

The architect judge ruled "needs revision" at aa0befd7 on item 9. Another dispatch's whole-table read could show that a
group's id had left this dispatch, and nothing kept it. A later read of this dispatch then took the next holder's
later-started members for the dispatch's own, and Rigger killed them.

The rule now has two halves, and each is in one place in `src/substrate/process.mjs`:

- **Whichever read shows the id gone marks the entry `vacated`,** for every watched dispatch on that host (`watchedOn`,
  `markOthers`).
- **No signal of a pass, a group ending or a command's own ending goes to a marked group.** `heard` asks the mark before
  each one.

**Nothing marks while the command's leader is unreaped.** Until Rigger reaps its child the system gives that pid to no
other process, so a read that shows another leader then can only mean a moved clock. `vacate` is the one place L0 marks, and
asks this there. Reads of such a group are not refused either, so its members are still ended (G7).

### Where L0 learns that an id has left, and what it did at aa0befd7

| Where | At aa0befd7 | Now |
|---|---|---|
| a signal to the group finds no process | marks | marks |
| a listing of the group is empty and signal 0 does not reach it | marks | marks |
| a read of start times shows another leader, or a member older than the recorded one | marks | marks |
| a read of the leader's own start, for its own dispatch | marks | marks |
| a tracker's whole-table read shows another leader | marks for an uncontained call alone, also where the read predates the group | marks for every watched dispatch, and never where the leader it shows is the earlier one |
| a tracker's whole-table read shows no process of the group | says nothing | signal 0 is asked, and marks where it reaches none (G2, G5) |
| either of those two, for a dispatch between passes | says nothing | marks (G5, G6) |
| the read a claim makes of what signs name | says nothing | marks where it shows another leader |

An older member that only another dispatch's read shows, between two passes, still marks nothing. The next pass reads the
group itself, and gives it up there.

### Where that is used

| Where | What the mark does | Row |
|---|---|---|
| the tracker, taking a group's members as parents | a marked group makes no process the dispatch's | G1 |
| the first read and the confirming read of a pass, a group ending or a stop | the group is given up, and nothing in it named | G2, G5, G6, G8 |
| the kill, and its repeats until the group empties | not sent | "it shows another leader between two kills of a group" |
| a process past the bound on its kill | named only where the group held it before the kill | "it shows another leader as ... reads, at the bound on its kill" |
| a later pass, and a later start | neither reads nor signals the group | FR "a group a read shows empty" |
| Rigger's exit during a pass | sends no kill | FR "a group whose id a read or a signal shows has left the dispatch" |

### Reads that began before the mark and answer after it

Such a read was taken at one moment and is believed at another. What it lists decides.

| What the read lists | What Rigger does | Row |
|---|---|---|
| the leader at its recorded start | the group was the dispatch's as the read was taken. What it ties to the dispatch is ended, each by its own number | G9 |
| no leader, and the read is the dispatch's own | each process it ties by the group alone, and that is still there, is named by its number and not signalled | G4 |
| the same, where the read began before the group was made | the same. It cannot tell the dispatch's own from another program's that has since lost its leader, so either is named (`R-STATE-56`, second row) | G4, and "it began before the group was made, and answers once the group has emptied and gone to another program whose leader is over" |
| no leader, and the read was made for another dispatch | nothing | "a read made for another dispatch answers after the ending emptied the group" |
| another leader, a member older than the recorded leader where the read began before the group was made, or no process of the group | nothing. It says nothing of a group made after it began | G3 |

### Every signal sent to a group's number

A search for `signal(` and `-group` in `src/substrate/process.mjs`. L0 sends no stop to a group: each `SIGSTOP` and
`SIGCONT` goes to one pid.

| Where | Which ending | Is the mark asked |
|---|---|---|
| `contain`, its first kill | a command's own ending, a pass, a group ending, a start, a stop | in `heard` |
| `ended`, its repeats | the same | in `heard` |
| each signal 0 to a group in those | the same | in `heard`, which answers that no process is there |
| signal 0 after a whole-table read without the group | any watched dispatch | in `heard` |
| `containNow` and its `emptied` and `refusedAcross` | Rigger's exit during a command's own ending | no: #2161 |
| `killedBare` | Rigger's exit past `EXIT_CARE_BOUND` | no: #2161 |

### What stays as it was

- A process a read tied to the dispatch before the mark is ended by its own number and start time after it.
- A kill can go to a group whose id has passed on where no read or signal has yet shown that.
- Rigger's own exit during a command's own ending does not ask the mark (#2161).

### An independent attack, and the sweep

An independent attack ran beside the building. In turn it found that a mark could fall while the command still ran, that a
repeated kill did not ask the mark, and the late read G9 now covers. The architect ruled on each before it was built. On 1f9066eb
it made 21,000 random orders. It found no dispatch that failed to settle, no wrong kill outside the card's stated limits
that `main` does not make, and, with the clock still, no process of the dispatch's left unnamed that it counts as a fault.

G9 for a read begun before the group was made is mine, not the ruling's: 1f9066eb drops one condition of the architect's
trial, because a mutation of it survived. The attack met the same order in two seeds of 48de7eb9. The architect ruled on
the line afterwards, kept it, and wrote the words in `ARCHITECTURE.md` that go with it. His probe of it then found an
order the card had left open. A dispatch starts while a read is under way, its group empties, and the read answers without
the leader. A child that had left the group ran on with nothing naming it, where `main` ends it. His one-line change to
`listed` names it, and is a710309a. The attack made 8,000 more orders for
that line, of which 799 reach it. No signal differs with it and without it. In 4 it names a child of the dispatch that had
run on with no record, and in 27 another program's process, each time in the case the table above names. Where a read had also
failed, that failure's signs stand as long as the named process lives, and the next start clears them once it has gone.

My own sweep on 1f9066eb made 2,400 random orders in which the number of a dispatch's group passes to another program. There
are 400 for each of a run, a restart and an exit, once with the number passing on at once and once after a gap. Outside Rigger's exit it found no signal to a
marked group. It found 27 kills by pid of a process that had by then moved to another program. All 27 were traced: a read
tied each to the dispatch, with its start time, before the mark. At 47a9b3d7 the same generator had shown four orders that killed a marked
group, which d188dc24 closed.

### Tests this round

The rows are in three tests of `test/failed-read.test.mjs`: "a read under way as another shows that the group id has left
the dispatch makes no process the dispatch's", "a whole-table read marks the group of each dispatch it shows to have lost
its id" and "while its command runs, no read shows a dispatch's group to be another's". Each row that proves one of G1 to
G9 opens with its id. One of this card's own rows changed what it expects: "another dispatch" leaves no sign of the group.
`test/network-boundary.test.mjs` holds the copies of the lines that moved or changed.

## Round three: runs

| Commit | What it is | Tests | Passed | Failed |
|---|---|---|---|---|
| 47a9b3d7 | both halves of the rule, the unreaped leader and the rows G1 to G8 | the hook passed, its count was not kept. Its first run had 23 failures, all mended before the commit | | 0 |
| d188dc24 | the mark asked before every signal to a group | the hook passed, its count was not kept | | 0 |
| 48de7eb9 | late reads: G4 and G9 | the hook passed, its count was not kept | | 0 |
| 1f9066eb | G9 for a read begun before the group was made | 10,465 | 10,462 | 0 |
| 2332a9d9 | the merge of `main` at 85b6ef32, which changes nothing in this card's `src/` files | 3,215 | 3,213 | 0 |
| 307bae7a | words of `ARCHITECTURE.md`, replaced by the next | the hook passed, its count was not kept | | 0 |
| a710309a | G4 for a read begun before the group was made, the last change to `src/` and to a test | 10,471 | 10,468 | 0 |

At 1f9066eb and a710309a one test was skipped and two are "todo", and two are "todo" at the merge. The push hook runs the whole
deterministic tier at the head, and CI runs it on Linux.

### Round three: host files

All 47 host files, by `npm run test:host -- <file>`, on one macOS host at a710309a: 2,898 tests, 2,833 passed, 0 failed, 65 skipped.
Those skipped are in `gh-contract-host`, which runs them only against the live forge. An earlier part run at 2332a9d9, ended when
the source changed, passed the ten files it finished.

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `once-host` | 9 | 9 | 0 | 0 |
| `kill-recorded` | 80 | 80 | 0 | 0 |
| `restart-kill` | 23 | 23 | 0 | 0 |
| `exit-cleanup` | 116 | 116 | 0 | 0 |
| `dispatch` | 51 | 51 | 0 | 0 |
| `directory-census` | 35 | 35 | 0 | 0 |
| `run` | 27 | 27 | 0 | 0 |
| `read-deadline` | 7 | 7 | 0 | 0 |
| `process-adapter` | 107 | 107 | 0 | 0 |
| `judge-leftovers` | 61 | 61 | 0 | 0 |
| `card-workflow-host` | 131 | 131 | 0 | 0 |
| `worktrees` | 68 | 68 | 0 | 0 |
| `loop-host` | 7 | 7 | 0 | 0 |
| `loop-pull-host` | 7 | 7 | 0 | 0 |
| `loop-world-host` | 7 | 7 | 0 | 0 |
| `maker-dispatch` | 13 | 13 | 0 | 0 |
| `merge-activity-host` | 6 | 6 | 0 | 0 |
| `escalation-once-host` | 4 | 4 | 0 | 0 |
| `restart-concurrency` | 7 | 7 | 0 | 0 |
| `step-restart-kill` | 1 | 1 | 0 | 0 |
| `verb-forge-kill` | 21 | 21 | 0 | 0 |
| `activities-host` | 4 | 4 | 0 | 0 |
| `never-stop` | 505 | 505 | 0 | 0 |
| `build-test-matrix-host` | 19 | 19 | 0 | 0 |
| `call-events` | 26 | 26 | 0 | 0 |
| `config-pin-readers` | 21 | 21 | 0 | 0 |
| `coordinator-launchers` | 162 | 162 | 0 | 0 |
| `dispatch-activities-host` | 15 | 15 | 0 | 0 |
| `event-sink` | 42 | 42 | 0 | 0 |
| `forge-runners` | 76 | 76 | 0 | 0 |
| `forge-spawn` | 22 | 22 | 0 | 0 |
| `gh-contract-host` | 66 | 1 | 0 | 65 |
| `guard-probe-kill` | 20 | 20 | 0 | 0 |
| `hold-close-verbs` | 44 | 44 | 0 | 0 |
| `host-contract` | 13 | 13 | 0 | 0 |
| `in-process-fixtures-host` | 23 | 23 | 0 | 0 |
| `init` | 134 | 134 | 0 | 0 |
| `listing-stand-in` | 2 | 2 | 0 | 0 |
| `workflow-files` | 93 | 93 | 0 | 0 |
| `stand-in-agent` | 23 | 23 | 0 | 0 |
| `mutation-receipt` | 42 | 42 | 0 | 0 |
| `suite-test-bound` | 7 | 7 | 0 | 0 |
| `process-table` | 7 | 7 | 0 | 0 |
| `suite-tiers` | 575 | 575 | 0 | 0 |
| `suite-reaper` | 126 | 126 | 0 | 0 |
| `process-fixtures` | 17 | 17 | 0 | 0 |
| `package` | 26 | 26 | 0 | 0 |

The one commit after a710309a changes this journal entry alone, so these runs, the receipts and `proof:diff` stand for it:
`git diff --stat a710309a HEAD` names this file and no other.

No host file ran on Linux, so what Linux does on a real host is unproved here.

### Round three: mutation receipts

`npm run mutation:receipt` at a710309a, one mutation of `src/` each, and every restored run passed. Each names the
condition of this round it changes. FR is `failed-read`.

| Mutation | File | Commit | Status | Tests red |
|---|---|---|---|---|
| `closed-kept`: a dispatch let go stays watched | FR | a710309a | survived | none |
| `late-leader-undated`: a leader with no recorded start counts | `descendant-tracker` | a710309a | survived | none |
| `peer-earlier`: an earlier leader marks too | FR | a710309a | survived | none |
| `begun-too`: the check of an earlier holder made for the dispatch's later reads too | FR | a710309a | killed | "G4: it began as the command ran, lists no leader and a member that reads as ..." |
| `command-unwatched`: a command is not watched | FR | a710309a | killed | "G2: it lists no process of the group while the ending waits on a descendant, ..." |
| `emptied-sure`: a group emptied meanwhile still taken as a parent | FR | a710309a | killed | "it began while the group was the dispatch's, and answers once the group has ..." |
| `empty-unasked`: signal 0 not asked there | FR | a710309a | killed | "G3: it began before the group was made, holds no process of the group, and ..." |
| `empty-unmarked`: a table with no process of the group says nothing | FR | a710309a | killed | "a stop's ending: a group shown empty, whose mark the record refuses until ..."; and 2 more |
| `group-child-tracked`: a child tied by the group alone is tracked | FR | a710309a | killed | "it answers after the ending has settled, with the group another's and its ..."; and 8 more |
| `group-kill-unasked`: the mark not asked before a signal | FR | a710309a | killed | "with nothing left to kill"; and 5 more |
| `joined-marked`: a stranger in a marked group counts as having joined | FR | a710309a | killed | "it shows another leader as its own ending reads, at the bound on its kill, a ..."; and 3 more |
| `known-while-runs`: a dispatch whose command runs is watched for the mark | FR | a710309a | killed | "another dispatch's read begun as the command ran shows its leader at a later ..."; and 1 more |
| `late-child-gone`: G4 names one that is over | FR | a710309a | killed | "G4: it began as the command ran, lists no leader, and answers once a group ..."; and 1 more |
| `late-child-peer`: G4 names from another dispatch's read | FR | a710309a | killed | "it began as the command passed its time limit, lists no leader, and answers ..." |
| `late-child-tracked`: G4 names a tracked process | FR | a710309a | killed | "G9: it began as the command ran, lists the recorded leader, and answers once a ..." |
| `late-child-unmarked`: G4 names with no mark | FR | a710309a | killed | "another dispatch's read begun as the command ran shows its leader at a later ..." |
| `late-child-unnamed`: G4 names nothing | FR | a710309a | killed | "it began before the group was made, and answers once the group has emptied and ..."; and 3 more |
| `late-leader-begun`: it counts only where the read began after the group | FR | a710309a | killed | "G9: it began before the group was made, lists its leader, and answers once a ..." |
| `late-leader-emptied`: it does not count once the group has emptied | FR | a710309a | killed | "it began as the command passed its time limit, lists the recorded leader, and ..." |
| `late-leader-unshown`: a listed leader does not count | FR | a710309a | killed | "G9: it began as the command ran, lists the recorded leader, and answers once a ..."; and 2 more |
| `late-read-ours`: a late read of a marked group taken for the dispatch's | FR | a710309a | killed | "a stop's read of the group answers after the ending emptied it, and lists a ..." |
| `marks-while-runs`: the mark made while the command runs | FR | a710309a | killed | "G7: a signal of a group ending finds no process in the group, and the command ..." |
| `one-phase`: the group taken as a parent before the dispatch's own | FR | a710309a | killed | "a read made for another dispatch answers after the ending emptied the group, ..." |
| `others-listed`: the same, for another program's | FR | a710309a | killed | "it answers after the ending has settled, with the group another's"; and 11 more |
| `others-never`: another program's leader not remembered | FR | a710309a | killed | "L4: group, whose id is another's by the later read"; and 19 more |
| `pass-unwatched`: a pass is not watched | FR | a710309a | killed | "another dispatch" |
| `peer-leader-unmarked`: another dispatch's read marks nothing | FR | a710309a | killed | "another dispatch"; and 1 more |
| `peer-now`: the dispatches watched are those as the read ends | FR | a710309a | killed | "another dispatch's read begun as the command ran shows its leader at a later ..."; and 2 more |
| `places-vacated`: a member of a marked group is given a place | `sign-refusal` | a710309a | killed | "a recorded group whose id has since left the dispatch, its new leader gone" |
| `ran-clears`: such a read is judged by the leader's start | FR | a710309a | killed | "a group ending's read begun as the command ran shows its leader at a later ..." |
| `ran-marks`: a read begun as the command ran can mark the group | FR | a710309a | killed | "G4: it began as the command ran, lists no leader and a member that reads as ..."; and 2 more |
| `refuses-while-runs`: a read refused while the command runs | FR | a710309a | killed | "G7: the first read of a group ending shows its leader at a later start"; and 3 more |
| `standing-unmarked`: the read a claim makes marks nothing | FR | a710309a | killed | "the read a claim makes of what signs name shows another leader between two ..." |
| `stuck-confirms`: the group read again though it is gone | FR | a710309a | killed | "it shows another leader as its own ending reads, at the bound on its kill, a ..."; and 3 more |
| `stuck-listed-gone`: one it did hold is not named | FR | a710309a | killed | "it shows another leader as its own ending reads, at the bound on its kill, a ..."; and 3 more |
| `stuck-unlisted-named`: one the group did not hold before the kill is named | FR | a710309a | killed | "it shows another leader as its own ending reads, at the bound on its kill, a ..."; and 1 more |
| `told-dated`: a member not confirmed is told with a start time | FR | a710309a | killed | "a stop's read of the group answers after the ending emptied it, and lists a ..." |
| `told-only-ours`: members told only where the group is confirmed | FR | a710309a | killed | "a stop's read of the group answers after the ending emptied it, and lists a ..." |
| `unbegun-all`: a read begun before the group tells nothing | FR | a710309a | killed | "it began before the group was made, and answers once the group has emptied and ..."; and 2 more |
| `unbegun-earlier`: the same, for its members alone | FR | a710309a | killed | "G3: a read begun before the group was made lists a member of the number's ..." |
| `unbegun-leader`: the same, for the earlier holder's leader alone | FR | a710309a | killed | "G3: a read begun before the group was made lists its leader, at a later start, ..." |
| `unbegun-listed`: a read begun before the group tells what its earlier holder's hold | FR | a710309a | killed | "G3: a read begun before the group was made lists its leader of the number's ..."; and 2 more |
| `unbegun-ours`: a read begun before the group speaks for a running command | FR | a710309a | killed | "G3: a read begun before the group was made lists its leader of the number's ..."; and 2 more |
| `vacated-listed`: a group marked before the read began is told of | FR | a710309a | killed | "G2: it lists no process of the group while the ending waits on a descendant, ..." |
| `vacated-mid-read-ours`: a group marked by the read itself still taken for the dispatch's | FR | a710309a | killed | "it began before the group was made, and answers once the group has emptied and ..."; and 1 more |

`peer-earlier` survives. A peer's read that shows, at the leader's pid, a process that started earlier then marks the
entry too. That differs only where the host's clock moved back. The code leaves such a group to the dispatch's own next read,
which gives it up. No row fixes which of the two marks first.

`late-leader-undated` survives. A command has no recorded start only where its caller asked for no record of its group. With
its leader unlisted, the group is then taken for the command's by the next condition anyway. The two differ only in another
command's read that answers after that group has emptied, and no row covers that.

`closed-kept` survives. A dispatch L1 has let go is then still watched, and a later read can still mark it. Its command is
over and its entry is out of the record, or stands there for the next start, so no row shows a difference.

Earlier in the round other mutations survived: the mark made while the command runs, a group emptied meanwhile still taken
as a parent, the claim's read that marks nothing, and nine of the late-read conditions. Rows were written for each.

### Round three: `proof:diff`

`npm run proof:diff -- <file> --timeout 600` at a710309a, against the merge base 85b6ef32. The counts include subtests.

| File | Fail at the base | Pass at the base | No verdict at the base |
|---|---|---|---|
| `failed-read` | 433 | 112 | 53 |
| `failed-read-loop` | 9 | 1 | 1 |
| `emptying` | 0 | 179 | 0 |

Every test passes at the head. Each test that claims a requirement of this card is red at the base, itself or through its
subtests. Seven tests of `failed-read` pass at the base whole and claim nothing. Each holds a behaviour of `main` to be kept:

- "a process that leaves a directory between two listings of a group ending leaves that directory read"
- "a failed read of when the command's process started rejects at once"
- "an exit signals no process that an earlier step of the ending has shown ended"
- "a process Rigger may not signal leaves no sign once it has gone"
- "a group ending or a start whose read of the group fails, with no process to name, keeps the entry exactly as it was"
- "a group whose command still runs is not given up where its start times move, and a start after Rigger is killed ends it"
- "a start names and signals nothing in a group where a process reads as started before the recorded leader"

`emptying` is #2117's file, and this card's rows there keep its answers.

## Round four: only what is read for a dispatch speaks for it

Round four failed round three's rule, that any dispatch's read can show another's group gone. The three orders it failed on:

- A read under way as a dispatch settled answered after, and wrote the settled entry back into the record. The next command
  in that workspace was refused.
- A read made for one dispatch ended another program's processes as a second dispatch's.
- One dispatch's read held up another's ending.

The coordinator then changed the rule, the architect wrote its text and a trial of the source, and the card's rows G1 to G12
say what follows from it. A read or a signal now speaks only for a dispatch it is made for. What only another dispatch's read
shows is #2174's.

### What the source does

- `tracking` serves the dispatches that run as the read answers and those whose ending waits for its own last read, and no other.
- A read made for the dispatch that lists none of its group has a signal ask whether the group's id has gone (G12).
- A pass whose read lists no live leader takes the group for the dispatch's only by a process it shares, by pid and start
  time, with the last read that confirmed it. Otherwise the group stays unread, and each process is named by its number.
- L1 marks no entry of a dispatch it has let go.
- While Node has not reported the command's exit, no read comes before a kill of its group.

### The 30 cases that failed on it

37 results failed in `test/failed-read.test.mjs`: 30 cases, and the 7 tests that hold them. `main` has no such file.

14 came out, because each had Rigger act on what only another dispatch's read showed, which is #2174's:

- the two late reads of the whole table that showed a child of the group's member, before the kill and after the ending;
- G1's child of a tracked process;
- the child of a tracked process Rigger may not signal, with the group ended, and with its id another's;
- seeds 9061 and 9644 of the first attack;
- the two of `R-STATE-56` first shown through the group alone;
- the late read that listed a child of a tracked process in an emptied group;
- the two that began as the command passed its time limit;
- the two that began while the group was the dispatch's and answered once it had emptied or been ended.

`R-STATE-56` and G1 still need a test of those rows. Both are back, with reads made for the dispatch itself.

16 stayed, or went with a reason:

| Case | What became of it |
|---|---|
| a process that outlives its kill in the group, by a pass | the process is now a member an earlier read listed, so the pass knows the group |
| a group ending whose confirming read fails, the id another dispatch's | the group stays unread, since the other dispatch's read says nothing of it |
| a child of the dispatch's own member, shown before the id left | a read made for the dispatch now shows the other leader |
| G8 | moved to the read before a stop's second kill, as the card says |
| G2, G5, G6 | the entry is not marked, and the next pass signals nothing. That pass can name what it lists |
| another leader between two kills of a group | a card's group ending keeps its case. The command's own ending makes no read between its kills that says whose the group is, so no such read can show it. "Not in this card" gives that limit |
| the read a claim makes | it is made for no dispatch, so it marks nothing, and the pass's own read shows the leader |
| a member that leaves the group at the bound on its kill, four orders by the command's own ending | the same reason as two rows up. The four by a group ending stay |
| three cases of a pass over a group with no leader | the member there is now one an earlier read listed |

### Tests added

| Test | On 035f79a6's source with `main` merged |
|---|---|
| G10, G11, G2, G5, G6 | fail |
| a pass on a group with no live leader, where it knows none there | fail |
| another dispatch's read under way as a dispatch settles | fails: the entry is back |
| G1, G8, G12, and a pass that knows a process there | pass: round three's rule covered these another way |
| a read under way as Rigger exits | added for the refusal to mark a settled dispatch |
| another program's processes a read listed before one showed whose they were | not run there. It holds a known limit, and all eight cases fail on the dropped fix below |
| a dispatch's own child that only its group's number ties to it stays named | not run there. Five of its six cases fail on the dropped fix below |

### Known limits

- A whole-table read that succeeds, lists no process of the group and leaves out a live one, while a signal still reaches the
  group, is still the last read that confirmed it. The next pass then knows no process there, leaves the group running and
  names it. A probe on an injected host showed it; no real `ps` has been seen to do so.
- A read can tie a process to the dispatch by its group's number alone, and a later read made for the dispatch can then show
  another program's leader there. Rigger goes on naming that process, signals none of that program, and starts no new work
  until the process has ended. FR "another program's processes that a read listed at a dispatch's group before one showed
  whose they were…" holds this in four orders, each with one failed read of either directory.

### A fix of that second limit, tried and dropped

An attack on 3f4d2f3f found the second limit. The architect drafted a fix, and it was built here but never committed. It kept
every process that only the group's number tied to the dispatch in one place. It dropped them all, with their signs, once a read
begun after the command returned showed a leader that started later than the recorded one.

It closed the four orders. But the attack then found that it can drop a live process of the dispatch's own. A member joins the
group just before its kill and has a child in a group of its own. A whole-table read is taken once the leader has gone, and
lists both. The member then ends, and another program takes the number. Only the number ties the child to the dispatch, so the
fix dropped it with the other program's processes.

The attack's probe runs 24 orders of this kind over injected hosts. On the draft, 10 left the child running with nothing naming
it, and the next command started in the same workspace beside it. On 3f4d2f3f's source none did. A live process with no warning
is worse than one warning too many, so the source is 3f4d2f3f's, and the limit stands.

FR "a dispatch's own child that only its group's number ties to it stays named…" now runs that order six ways. All six pass on
this source, and five fail on the dropped fix with "the child runs, and nothing names it". The sixth passes on both: no read
fails, and the late read answers before the number is taken.

### A late read that answers after another program's leader is shown

The architect then ran an order in which 3f4d2f3f's source itself dropped a live child. A whole-table read is taken once the
leader has gone, and lists a member and its child. Before it answers, another read shows another program's leader at the
number. The source then took nothing the late read tied to the group by its number, so nothing named the child, and the next
command started beside it.

`tracking` now passes over such a read only where the read itself lists a leader. With none listed, the read was taken before
the other program's leader was there, or after it had gone, so L0 tells L1 of what it lists by pid alone.

An independent attack then ran on this form. It signalled no other program that 3f4d2f3f's source does not, and lost no process
of the dispatch's that 3f4d2f3f's source names. Its one limit is a read that shows both groups at once, where the host builds
its table up over time. A late read that lists the other program's leader itself can then also show a child of the dispatch's
own that no other read has shown. That child runs on and nothing names it. The card states this, and no code changes for it.

| Test in FR | On 3f4d2f3f's source | On this one |
|---|---|---|
| a dispatch's own child that a late read of the table lists is ended or named… | the six cases where the late read answers last, G13's, fail | passes |
| …beside a leader whose start time a moved clock changed is named | passes | passes |
| a late read that lists a tracked process's child in a group that has since emptied has that child ended | passes | passes |

The second guards the form of the condition. Where the read is passed over because it lists a leader, whether or not a read has
shown another program's, all four of its cases fail. The third is for `one-phase` below, which no test killed.

### A limit where the host's clock moves

A clock that moves can change what a read gives as a start time. Then a late read, begun as the command ran, can show the
dispatch's own group with a start time that does not match the record. L0 then knows what it lists by pid alone, and signals
none of it. Where a read has failed, L1 names each such process. Where none has, L1 makes no sign of it, so a live child of the
dispatch can run on with nothing naming it, and the next command starts.

`main` ends that child. The architect's two probes, over injected hosts, ran on this source and on `main`:

| Order | This source | `main` |
|---|---|---|
| each start time moves, the leader's too, and no read fails: 2 rows | the child runs, unnamed, and the next command starts | ends the child |
| the same, and the read of the scratch directory fails once: 2 rows | names the child, and the next command is refused | ends the child, and refuses the next command for the directory it could not read |
| the clock is set back, and a member then joins with a child. The late read lists no leader, and the member ends: 4 rows | the child runs, unnamed, and the next command starts | ends the child |
| the same, and the member lives: 4 rows | names both, and the next command is refused | ends both |
| the clock is set back, and the late read lists the leader: 8 rows | ends the child, and names the member where it lives | ends both |

The first two need a host that works each start time out from its clock. The rest need only a clock set back, so macOS can show
them too.

This card leaves it as it is, as a stated limit. The four cases above, each with one failed read, hold the part where L1 names
the child.

### A zombie's start time on a real host

A pass's reads now take a zombie's start time too, where `main` passes over it. So one that could not be read, or that
changed as the process ended, would fail a read `main` passes, or hide a process the pass knows. On macOS 27.2.1 (26B131) with
Node 26.15.1, on 2026-12-28, a script made a group of two processes whose parent did not reap them. It ran `startsIn` itself,
its group read, and the tracker's whole-table read: with both alive, 3 s after one had ended, and 3 s after the second had.
It did so with the leader ending first and the member first, each by its own exit and by a kill. In all four runs both zombies
were listed as `Z` with the start they had alive, `startsIn` read them, and the whole-table read gave the same second.

Linux is unproved here. From the source `startOf` cites, procps adds the start in the process's own `/proc` entry to the
host's boot time, and that entry lasts until the parent reaps the process.

## Round four: runs

| Commit | What it is | Tests | Passed | Failed |
|---|---|---|---|---|
| 3f4d2f3f | only a dispatch's own reads speak for it | 10,475 | 10,472 | 0 |
| de3deb78 | the test of the limit. The hook ran `failed-read` alone here and at the next | 609 | 609 | 0 |
| 26a9ecb6 | the child that stays named | 616 | 616 | 0 |
| 0c7aad16 | the late read, the last change to what the source does | 10,504 | 10,501 | 0 |
| d5525028 | one comment of `tracking`, the last change under `src/` | 10,504 | 10,501 | 0 |
| 151cd149 | the final text, and G13's rows. The hook ran `failed-read` and the tests of the documents | 635 | 635 | 0 |
| ed59ac45 | `main` merged at 4d637a35. The hook ran the tests of what that merge brought | 173 | 173 | 0 |
| 28f1ae93 | one more row in a table test, the last change to a test | 636 | 636 | 0 |

At the runs of the whole tier one test was skipped and two are "todo". `main` was merged twice since d5525028, at 45c4153e and at ed59ac45,
and neither merge changes a file under `src/`. The push hook runs the whole deterministic tier at the head, and CI runs it on Linux.

### Round four: host files

All 47 host files, by `npm run test:host -- <file>`, on one macOS host at d5525028: 2,848 tests, 2,783 passed, 0 failed, 65 skipped.
Those skipped are in `gh-contract-host`, which runs them only against the live forge. An earlier part run at de3deb78 passed the
36 files it finished.

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `once-host` | 9 | 9 | 0 | 0 |
| `kill-recorded` | 80 | 80 | 0 | 0 |
| `restart-kill` | 23 | 23 | 0 | 0 |
| `exit-cleanup` | 116 | 116 | 0 | 0 |
| `dispatch` | 51 | 51 | 0 | 0 |
| `directory-census` | 35 | 35 | 0 | 0 |
| `run` | 27 | 27 | 0 | 0 |
| `read-deadline` | 7 | 7 | 0 | 0 |
| `process-adapter` | 107 | 107 | 0 | 0 |
| `judge-leftovers` | 61 | 61 | 0 | 0 |
| `card-workflow-host` | 81 | 81 | 0 | 0 |
| `worktrees` | 68 | 68 | 0 | 0 |
| `loop-host` | 7 | 7 | 0 | 0 |
| `loop-pull-host` | 7 | 7 | 0 | 0 |
| `loop-world-host` | 7 | 7 | 0 | 0 |
| `maker-dispatch` | 13 | 13 | 0 | 0 |
| `merge-activity-host` | 6 | 6 | 0 | 0 |
| `escalation-once-host` | 4 | 4 | 0 | 0 |
| `restart-concurrency` | 7 | 7 | 0 | 0 |
| `step-restart-kill` | 1 | 1 | 0 | 0 |
| `verb-forge-kill` | 21 | 21 | 0 | 0 |
| `activities-host` | 4 | 4 | 0 | 0 |
| `never-stop` | 505 | 505 | 0 | 0 |
| `build-test-matrix-host` | 19 | 19 | 0 | 0 |
| `call-events` | 26 | 26 | 0 | 0 |
| `config-pin-readers` | 21 | 21 | 0 | 0 |
| `coordinator-launchers` | 162 | 162 | 0 | 0 |
| `dispatch-activities-host` | 15 | 15 | 0 | 0 |
| `event-sink` | 42 | 42 | 0 | 0 |
| `forge-runners` | 76 | 76 | 0 | 0 |
| `forge-spawn` | 22 | 22 | 0 | 0 |
| `gh-contract-host` | 66 | 1 | 0 | 65 |
| `guard-probe-kill` | 20 | 20 | 0 | 0 |
| `hold-close-verbs` | 44 | 44 | 0 | 0 |
| `host-contract` | 13 | 13 | 0 | 0 |
| `in-process-fixtures-host` | 23 | 23 | 0 | 0 |
| `init` | 134 | 134 | 0 | 0 |
| `listing-stand-in` | 2 | 2 | 0 | 0 |
| `workflow-files` | 93 | 93 | 0 | 0 |
| `stand-in-agent` | 23 | 23 | 0 | 0 |
| `mutation-receipt` | 42 | 42 | 0 | 0 |
| `suite-test-bound` | 7 | 7 | 0 | 0 |
| `process-table` | 7 | 7 | 0 | 0 |
| `suite-tiers` | 575 | 575 | 0 | 0 |
| `suite-reaper` | 126 | 126 | 0 | 0 |
| `process-fixtures` | 17 | 17 | 0 | 0 |
| `package` | 26 | 26 | 0 | 0 |

The merge of `main` at 1f3ee36e changed `rigger.config.mjs` and four worlds the tests share. So the 14 host files that import one of
them directly ran again at 151cd149: 591 tests, 526 passed, 0 failed, 65 skipped. They are `call-events`, `card-workflow-host`, `dispatch-activities-host`, `escalation-once-host`, `gh-contract-host`, `init`, `judge-leftovers`, `loop-host`, `loop-pull-host`, `loop-world-host`, `maker-dispatch`, `once-host`, `workflow-files`, `worktrees`.

The merge at 4d637a35 changed the release workflow, which `workflow-files` reads. It ran again at 28f1ae93: 93 tests, 93 passed.

No host file ran on Linux, so what Linux does on a real host is unproved here.

### Round four: mutations

Round three's 45 mutations were read against this source. 17 no longer matched it. 6 were rewritten to change the same behaviour
in the new lines: `empty-unmarked`, `empty-unasked`, `one-phase`, `group-child-tracked`, `late-child-unnamed` and
`late-child-unmarked`. 11 were dropped, because the code they changed is gone:

| Dropped | Why |
|---|---|
| `peer-leader-unmarked`, `peer-now`, `peer-earlier`, `standing-unmarked` | a read marks only the dispatch it is made for, so no peer's or claim's read marks an entry |
| `pass-unwatched`, `command-unwatched`, `closed-kept`, `known-while-runs` | Rigger keeps no list of watched dispatches |
| `emptied-sure`, `late-leader-emptied`, `late-child-peer` | a read says nothing of a dispatch it is not made for, so no late peer's read has rules of its own |

`settled-marks` and `settled-pass-marks` now cover what `closed-kept` was for: a dispatch L1 has let go is not marked.

In a trial `one-phase` survived, since the cases of another dispatch's read that had killed it came out. A late read that lists
a tracked process's child in the group then left the child running. FR "a late read that lists a tracked process's child in a
group that has since emptied…" was written for it, and it kills the mutation.

`npm run mutation:receipt` at 151cd149, but `table-members-first` at 28f1ae93, one mutation of `src/`
each, and every restored run passed. Between the two commits no file under `src/` changes, and FR gains one row. 49 receipts: 48 killed, 1 survived.

| Mutation | File | Status | Tests red |
|---|---|---|---|
| `late-leader-undated`: a leader with no recorded start counts | `descendant-tracker` | survived | none |
| `begun-too`: the check of an earlier holder made for the dispatch's later reads too | FR | killed | "a whole-table read that began as the command ran, where the read of ..."; and 8 more |
| `empty-unasked`: the entry marked there without a signal | FR | killed | "G3: it began before the group was made, holds no process of the ..." |
| `empty-unmarked`: a signal not asked where a read lists none of the group | FR | killed | "a stop's ending: a group shown empty, whose mark the record refuses ..."; and 1 more |
| `group-child-tracked`: a child tied by the group alone is tracked | FR | killed | "a whole-table read that began as the command ran, where the read of ..."; and 24 more |
| `group-kill-unasked`: the mark not asked before a signal | FR | killed | "with nothing left to kill"; and 2 more |
| `joined-marked`: a stranger in a marked group counts as having joined | FR | killed | "a whole-table read shows another leader as a group ending reads, at ..."; and 1 more |
| `late-child-gone`: G4 names one that is over | FR | killed | "G4: it began as the command ran, lists no leader, and answers once a ..."; and 1 more |
| `late-child-tracked`: G4 names a tracked process | FR | killed | "its leader has gone, and the later read shows a member of the group"; and 5 more |
| `late-child-unmarked`: it names with no mark | FR | killed | "another dispatch's read begun as the command ran shows its leader at ..." |
| `late-child-unnamed`: a late read names nothing at once | FR | killed | "the late read answers before another program takes the number, and ..."; and 8 more |
| `late-leader-begun`: it counts only where the read began after the group | FR | killed | "G9: it began before the group was made, lists its leader, and answers ..." |
| `late-leader-unshown`: a listed leader does not count | FR | killed | "G9: it began as the command ran, lists the recorded leader, and ..."; and 1 more |
| `late-read-ours`: a late read of a marked group taken for the dispatch's | FR | killed | "a stop's read of the group answers after the ending emptied it, and ..." |
| `leader-any-read`: it is passed over wherever it lists a leader, shown another's or not | FR | killed | "a whole-table read that began as the command ran, where the read of ..."; and 7 more |
| `marks-while-runs`: the mark made while the command runs | FR | killed | "G7: a signal of a group ending finds no process in the group, and the ..." |
| `one-phase`: the group taken as a parent before what descends from a tracked process | FR | killed | "a late read that lists a tracked process's child in a group that has ..." |
| `others-leaderless`: a late read is passed over once another leader was shown, whatever it lists | FR | killed | "G13: a stop, where the late read answers after the read that shows ..."; and 5 more |
| `others-listed`: a read that lists another leader still ties by the group's number | FR | killed | "its leader has gone, and the later read shows a member of the group"; and 9 more |
| `others-never`: another program's leader not remembered | FR | killed | "L4: group, whose id is another's by the later read"; and 20 more |
| `pass-check-all-modes`: the check made by a group ending too | FR | killed | "a process that leaves a directory between two listings of a group ..."; and 4 more |
| `pass-check-off`: a pass takes any group with no live leader for the dispatch's | FR | killed | "it knows none"; and 7 more |
| `pass-check-start`: a pid alone tells it the group | FR | killed | "it knows none, though one there has the number of a member" |
| `pass-check-zombie`: a zombie does not tell it the group | FR | killed | "it knows its member, a zombie" |
| `pass-members-untold`: a confirming read of the group does not say who is in it | FR | killed | "it knows one that joined it before an earlier pass, whose read listed it" |
| `places-vacated`: a member of a marked group is given a place | `sign-refusal` | killed | "a recorded group whose id has since left the dispatch, its new leader ..." |
| `ran-clears`: such a read is judged by the leader's start | FR | killed | "a group ending's read begun as the command ran shows its leader at a ..." |
| `ran-marks`: a read begun as the command ran can mark the group | FR | killed | "a whole-table read that began as the command ran, where the read of ..."; and 9 more |
| `recipients-own`: a read speaks for no dispatch that began as it ran | FR | killed | "three dispatches wait, each read running to its deadline"; and 7 more |
| `recipients-settled`: a read speaks for a dispatch whose ending has had its last one | FR | killed | "it answers as the ending waits on its directory, with the group ..."; and 3 more |
| `refuses-while-runs`: a read refused while the command runs | FR | killed | "G7: the first read of a group ending shows its leader at a later start"; and 1 more |
| `settled-marks`: a dispatch L1 has let go is marked | FR | killed | "a running command"; and 2 more |
| `settled-pass-marks`: the same, by a pass or a group ending | FR | killed | "the card's group ending" |
| `stuck-confirms`: the group read again though it is gone | FR | killed | "a whole-table read shows another leader as a group ending reads, at ..."; and 1 more |
| `stuck-listed-gone`: one it did hold is not named | FR | killed | "a whole-table read shows another leader as a group ending reads, at ..."; and 1 more |
| `stuck-unlisted-named`: one the group did not hold before the kill is named | FR | killed | "a whole-table read shows another leader as a group ending reads, at ..." |
| `table-members-first`: a whole-table read says it only where no read has yet | FR | killed | "it knows one that joined it as the command ran, which only a later ..." |
| `told-dated`: a member not confirmed is told with a start time | FR | killed | "it knows none"; and 8 more |
| `told-only-ours`: members told only where the group is confirmed | FR | killed | "it knows none"; and 6 more |
| `unbegun-all`: a read begun before the group tells nothing | FR | killed | "a whole-table read that began as the command ran, where the read of ..."; and 10 more |
| `unbegun-earlier`: the same, for its members alone | FR | killed | "G3: a read begun before the group was made lists a member of the ..." |
| `unbegun-leader`: the same, for the earlier holder's leader alone | FR | killed | "G3: a read begun before the group was made lists its leader, at a ..." |
| `unbegun-listed`: a read begun before the group tells what its earlier holder's hold | FR | killed | "G3: a read begun before the group was made lists its leader of the ..."; and 2 more |
| `unbegun-ours`: a read begun before the group speaks for a running command | FR | killed | "G3: a read begun before the group was made lists its leader of the ..."; and 2 more |
| `unreported-read`: the group read before Node reports the exit | FR | killed | "a command that still runs, whose leader Rigger has not reaped, is ..." |
| `unsure-dated`: its members are told with start times | FR | killed | "it knows none"; and 7 more |
| `unsure-quiet`: a group a pass cannot tell is not left unread | FR | killed | "it knows none"; and 1 more |
| `vacated-listed`: a read begun after the mark still ties by the number | FR | killed | "its leader has gone, and the later read shows a member of the group"; and 3 more |
| `vacated-mid-read-ours`: a group marked by the read itself still taken for the dispatch's | FR | killed | "it began before the group was made, and answers once the group has ..."; and 1 more |

`late-leader-undated` survives for the reason round three gives.

Three runs came before that table, and it holds none of them:

| Attempt | Outcome |
|---|---|
| `table-members-untold`: a whole-table read does not say who is in the group. Run twice at 151cd149, on FR | no verdict both times, "mutant: cancelled named test". In the second run 98 of the 635 tests failed under it, and the tool gives no verdict where one is cancelled |
| `table-members-first` at 151cd149, a narrower mutation of the same line | survived. No test held a pass to the last whole-table read, in place of the first |

FR "it knows one that joined it as the command ran, which only a later read of the whole table listed" was then added, and
`table-members-first` is killed by it at 28f1ae93.

### Round four: `proof:diff`

`npm run proof:diff -- <file> --timeout 600` at 28f1ae93, against the merge base 4d637a35. The counts include subtests.

| File | Fail at the base | Pass at the base | No verdict at the base |
|---|---|---|---|
| `failed-read` | 459 | 114 | 63 |
| `failed-read-loop` | 9 | 1 | 1 |
| `emptying` | 0 | 179 | 0 |

Every test passes at the head. The tests of `failed-read` that pass at the base whole are the seven round three lists, and each
still holds a behaviour of `main` to be kept. Every other test there, but two, is red at the base by a named assertion, its own
or a subtest's. The two fail at the base by a `TypeError`, which the tool counts as no verdict, so `proof:diff` proves nothing of
them:

- "a late read that lists a tracked process's child in a group that has since emptied has that child ended". The base keeps no
  entry for the test to read. The receipt `one-phase` shows what it holds.
- "a start passes over a directory it may not search and begins work, except where its entry holds a sign of a failed read". Its
  subtest for a sign of a group fails at the base, where the start begins work, but with no error message to print. Its other
  three pass there. Round three's sentence, that each test is red at the base, was too strong for this one.

## Round five: a read that lists nothing alive proves nothing about whose a group is

Two judges read 8fcddd8c. One found every item met. The other found item 9 unmet. In a pass, `told` asked for a process shared
with the last read that confirmed the group only where the read listed a live one. A read that listed only an exited process
passed unasked, and what it listed became what the next read was compared with. So where another program's group held an
exited process, and a live one joined after the pass's first read, L0 killed that group. The verdict's two orders did so in both
G5 and G6. Rigger's exit did so too: it kills a group within a second of the read that last confirmed it, and such a read
counted as one.

The rule, by the architect's ruling:

1. After the command has returned, a pass takes a group with no live leader for the dispatch's only where a process it lists has
   the same pid and start time as in the last confirming read. Alive or exited, that process holds the number.
2. In a pass, only a read that lists something alive, confirmed so or by the live leader, refreshes `watch.members` or
   `pass.confirmed`.
3. A read that lists nothing alive says only that nothing there needs ending. No later read or signal rests on it.

In the source that is `members.size > 0` on the two lines of `told` that refresh them. `ARCHITECTURE.md` says it under "A group
whose leader has gone, in a pass", and says under "When the group's id leaves the dispatch" what an exited process shows.

### The form that was refused

The verdict tried `members.all.size > 0` in the test that makes a pass unsure, so that an exited process no read had listed left
the group unread. It mended both orders. In `failed-read`, `failed-read-loop` and `emptying`, 831 tests, it turned two others red:

- FR "a command that prepares a dispatch settles only once its failed read has, and the dispatch then starts": the
  preparation's entry stayed, and the dispatch had none.
- FL "a failure that stands while its command runs has the run claim nothing, let the command end, and exit non-zero naming the
  read": a card was not claimed though its turn had come.

In both, the group held only an exited process of the dispatch's own, and no read had confirmed the group before the pass. So the
group stayed unread at every pass, and new work waited until something reaped a process already over. `R-STATE-38` counts that
process as gone, and `R-STATE-44` settles a failure once a read shows nothing of the dispatch alive.

### Other places a list without exited processes is used

`recorded` is given one too, so another program's exited leader is not in it. `runFor` has by then looked at the leader in the
read as printed, and marked the entry. A probe with an exited and a live leader, each beside a live member, in a pass, a group
ending and a start, had nothing signalled in any of the six.

### Tests added in round five

| Test, all in FR | At 8fcddd8c |
|---|---|
| "a whole-table read says whose a group is only for a dispatch it is made for…": G5 and G6, with an exited process in the group that a live one joins before the pass first reads it | passes |
| the same, where the live one joins after that read | both fail, "another program was signalled" |
| "an exit just after a pass read only an exited process that no read had listed signals nothing in the group", at each of the nine reads after it | all nine fail, the same |
| "a pass whose read lists only exited processes signals nothing in the group and leaves no sign…", knowing one and none | passes. The refused form fails it where the pass knows none |
| "an exited process at the leader's pid with another start marks the entry…", six rows | passes. It holds what the text now says |

### Round five: runs

The first commit of the change was refused by the hook. One test of the tier failed, `network-boundary` "P changed lines", which
pins `runCommand` by its offset in `process.mjs`, and a comment above it had grown. The inventory was refreshed: 46 of its
entries changed, each only in a line number or that offset.

| Commit | What it is | Tests | Passed | Failed |
|---|---|---|---|---|
| 5f4b8343 | the change, its text and tests, the last change under `src/`. The hook ran the whole deterministic tier | 10,535 | 10,532 | 0 |

One test was skipped and two are "todo".

### Round five: mutation receipts

`npm run mutation:receipt` at 5f4b8343 on FR, one mutation of `src/substrate/process.mjs` each. Every restored run passed, and
all five are killed.

| Mutation | Subtests red |
|---|---|
| `zombies-refresh`: a read that lists nothing alive refreshes `watch.members` | G5 and G6, where the live process joins after the read, and "at read 8" and "at read 9" of the exit test |
| `zombies-confirm`: it refreshes `pass.confirmed` | "at read 1" to "at read 7" of the exit test |
| `zombies-unread`: the refused form | "it knows none" |
| `zombie-leader-unmarked`: an exited process at the leader's pid with another start does not mark the entry on a read of the group | "a pass's read of the group lists an exited process at the leader's pid, started later" |
| `older-zombie-marks`: an exited older member does | "a pass's read of the group lists an exited member, started before the leader" |

These five were made again, with round four's for the lines this round touches, at the final form below.

### The same kill through an ending's own reads

An independent attack on 5f4b8343 then found the kill once more. The command returns and its leader is reaped. Another program
takes the group's number before the ending's first read, and an exited process of it is there. The ending's whole-table read
lists that process, and kept it as what a later pass knows the group by. A directory's read fails, so passes follow. A live
process joins, and the next pass kills the group. `main` makes no pass, so it does not.

The attack proposed that the whole-table read keep its listing only where it shares a process with the listing kept before. That
closes this order and leaves another: a stop's first read of the group, answered once the command has returned, kept its listing
the same way. The architect ruled for one rule in place of both, `ties` in `process.mjs`. A read ties the group to the dispatch
where the command ran throughout it, where it lists the leader at its recorded start, or where it shares a process, by pid and
start, with the listing kept before. Both places that keep a listing ask it, and so does the check by which a pass knows the
group. That no member started before the leader ties nothing, since another program's group can look the same.

An ending still acts on a read that ties nothing, as on `main`, so it can still kill a group whose number passed on before its
first read ("Not in this card").

| Test, both in FR | At 5f4b8343 | With the line the attack proposed | With `ties` |
|---|---|---|---|
| "a pass signals nothing in a group whose number another program took before the ending first read, where that read listed only an exited process", four orders | all four fail, "another program was signalled" | pass | pass |
| "no pass signals a group whose number another program took as a stop read it, where only that read listed what is there" | fails, the same | fails, the same | passes |

The second looks only until the dispatch settles. The card's group ending then acts on the entry, and kills the process that
joined, as on `main`.

The fixture's `runsProcess` removes the exited process `keepsGroup` adds, where a live one joins its group. These tests put theirs
at another number, so it stays. The helper is unchanged: without that removal seven tests, counting a parent, turn red, because
they rely on it to empty the group.

The card's row L5 now also says what a pass does where its read shows live processes and does not confirm the group. FR "a pass
whose read lists no live leader…", rows "none" and "none, though one there has the number of a member", show it: nothing is
signalled, the record names the group as unread, and the signs first stand 55 s after the first failed read began, which is L6. The
time is asserted since this round. My first form of that assertion failed, because two parts of the test moved the clock at once. The signs
had stood at 57,200 ms after a first failed read at 2,200 ms, which is the bound.

`R-STATE-56`'s first row was false where an ending's read lists a process and itself confirms the group. It is reworded in a
commit of its own.

### The attack on `ties`

An independent attack compared `main`, the change at 5f4b8343 and `ties`, in 432 built orders each. It found no order in which a pass or
Rigger's exit kills another program outside the limit the card states.

| `ties` against | Killed there, spared by `ties` | Spared there, killed by `ties` |
|---|---|---|
| 5f4b8343 | 28 | 0 |
| `main` | 78 | 3 |

The three come from the card's group ending, inside the limit "Not in this card" states.

- **One loss is new.** A child of the dispatch's own that only the ending's own read listed outlives SIGKILL for more than 10 s, and
  after that forks into the group. The passes no longer kill the group for it. The new process is named and the group held; in
  none of the 10 orders tried was it left unnamed.
- **One combination has only built orders.** The random sweep of a stop followed by Rigger's exit ran out of memory, so it says
  nothing.

The probes build a stop whose first read lists another program's processes, an exited process that only the ending's read lists, an
exit after a read that listed only exited processes, and a child of ours that is new to the ending's read. They are not
committed. The figures are the attacker's report, and I did not make them again.

### Tests the receipts asked for

The first receipts at the rule's commit left three conditions held by no test. The tests below were added for them, and the
source did not change.

| Test, all in FR | What it holds |
|---|---|
| "a pass whose read lists no live leader…", row "one that only a later read of the whole table listed, as the command ran and a moved clock gave each process another start" | the command ran throughout the read |
| "a pass ends a group it knows only by a read that began before the group was made and listed its leader" | the read lists the leader at its recorded start |
| "an exited process that only a read listing nothing alive showed ties the group to the dispatch at no later read, though that read listed one the pass knows" | such a read refreshes nothing, as `ARCHITECTURE.md` says. G5 and G6 had shown it until `ties` covered them. In this order the live process is left running and the group unread |

### Runs of the final form

| Commit | What it is | Tests | Passed | Failed |
|---|---|---|---|---|
| e89f7403 | `ties`, its text and tests, the last change under `src/`. The hook ran the whole deterministic tier | 10,541 | 10,538 | 0 |
| e64e07cc | the time of the sign in row L5's test. The hook ran FR | 666 | 666 | 0 |
| 63b63c56 | the first row of `R-STATE-56`, text alone | | | |
| 97ea4d33 | the three tests above, the last change under `test/`. The hook ran FR | 669 | 669 | 0 |
| 97ea4d33 | `npm test`, the full deterministic suite | 12,228 | 12,225 | 0 |

One test of the tier at e89f7403 was skipped and two are "todo". So were one and two of the full suite. After 97ea4d33 only this journal entry changes.

### Host files of the final form

All 47 host files, by `npm run test:host -- <file>`, on one macOS host at 97ea4d33: 2,848 tests, 2,783 passed, 0 failed, 65 skipped.
Those skipped are in `gh-contract-host`, which runs them only against the live forge.

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `once-host` | 9 | 9 | 0 | 0 |
| `kill-recorded` | 80 | 80 | 0 | 0 |
| `restart-kill` | 23 | 23 | 0 | 0 |
| `exit-cleanup` | 116 | 116 | 0 | 0 |
| `dispatch` | 51 | 51 | 0 | 0 |
| `directory-census` | 35 | 35 | 0 | 0 |
| `run` | 27 | 27 | 0 | 0 |
| `read-deadline` | 7 | 7 | 0 | 0 |
| `process-adapter` | 107 | 107 | 0 | 0 |
| `judge-leftovers` | 61 | 61 | 0 | 0 |
| `never-stop` | 505 | 505 | 0 | 0 |
| `guard-probe-kill` | 20 | 20 | 0 | 0 |
| `dispatch-activities-host` | 15 | 15 | 0 | 0 |
| `card-workflow-host` | 81 | 81 | 0 | 0 |
| `worktrees` | 68 | 68 | 0 | 0 |
| `step-restart-kill` | 1 | 1 | 0 | 0 |
| `suite-tiers` | 575 | 575 | 0 | 0 |
| `config-pin-readers` | 21 | 21 | 0 | 0 |
| `suite-reaper` | 126 | 126 | 0 | 0 |
| `verb-forge-kill` | 21 | 21 | 0 | 0 |
| `gh-contract-host` | 66 | 1 | 0 | 65 |
| `coordinator-launchers` | 162 | 162 | 0 | 0 |
| `mutation-receipt` | 42 | 42 | 0 | 0 |
| `merge-activity-host` | 6 | 6 | 0 | 0 |
| `init` | 134 | 134 | 0 | 0 |
| `hold-close-verbs` | 44 | 44 | 0 | 0 |
| `workflow-files` | 93 | 93 | 0 | 0 |
| `suite-test-bound` | 7 | 7 | 0 | 0 |
| `activities-host` | 4 | 4 | 0 | 0 |
| `in-process-fixtures-host` | 23 | 23 | 0 | 0 |
| `forge-runners` | 76 | 76 | 0 | 0 |
| `restart-concurrency` | 7 | 7 | 0 | 0 |
| `call-events` | 26 | 26 | 0 | 0 |
| `loop-pull-host` | 7 | 7 | 0 | 0 |
| `package` | 26 | 26 | 0 | 0 |
| `maker-dispatch` | 13 | 13 | 0 | 0 |
| `escalation-once-host` | 4 | 4 | 0 | 0 |
| `event-sink` | 42 | 42 | 0 | 0 |
| `loop-host` | 7 | 7 | 0 | 0 |
| `forge-spawn` | 22 | 22 | 0 | 0 |
| `build-test-matrix-host` | 19 | 19 | 0 | 0 |
| `stand-in-agent` | 23 | 23 | 0 | 0 |
| `loop-world-host` | 7 | 7 | 0 | 0 |
| `process-table` | 7 | 7 | 0 | 0 |
| `process-fixtures` | 17 | 17 | 0 | 0 |
| `listing-stand-in` | 2 | 2 | 0 | 0 |
| `host-contract` | 13 | 13 | 0 | 0 |

No host file ran on Linux, so what Linux does on a real host is unproved here.

### Mutation receipts of the final form

`npm run mutation:receipt` at 97ea4d33 on FR, one mutation of `src/substrate/process.mjs` each. Every restored run passed, and all 24
are killed. They take in round five's five, and each line of `told`, of the listing `tracking` keeps and of the exit's limit that a
round-four receipt covers. `ties-not-shared` ran with FR's "a pass whose read lists no live leader…" alone, since the whole file gave
no verdict: a test in it was cancelled at its limit.

| Mutation | What it does | Red, among others |
|---|---|---|
| `ties-ending-read` | the whole-table read keeps any listing | "a pass signals nothing in a group whose number another program took before the ending first read…", all four orders |
| `ties-pass-check` | a pass never asks `ties` | "it knows none", and 23 more |
| `ties-group-read` | a read of the group keeps a listing `ties` refuses | "no pass signals a group whose number another program took as a stop read it…" |
| `proposed-line` | the line the attack proposed, in place of the rule | the same test, and no other |
| `ties-not-running` | that the command ran ties nothing | the row for a moved clock |
| `ties-not-leader` | the leader at its start ties nothing | "a pass ends a group it knows only by a read that began before the group was made…" |
| `ties-not-shared` | a shared process ties nothing | "it knows its member, alive", and the four other rows that end the group |
| `ties-pid-alone` | a shared pid ties, whatever its start | "it knows none, though one there has the number of a member" |
| `pass-check-off` | no group is unsure | "it knows none", and 23 more |
| `pass-check-zombie` | an exited process in the pass's read ties nothing | "it knows its member, a zombie" |
| `pass-check-all-modes` | the check in a group ending too | "a group ending whose confirming read fails…" |
| `pass-members-untold` | a read of the group keeps no listing | "it knows one that joined it before an earlier pass, whose read listed it" |
| `table-members-first` | the whole-table read keeps only its first listing | "it knows one that joined it as the command ran…" |
| `unsure-quiet` | an unsure group is not left unread | "it knows none" |
| `unsure-dated` | L1 is given the start times of an unsure group's processes | "it knows none" |
| `told-dated` | the same, of any group that is not the dispatch's | "it knows none" |
| `told-only-ours` | L1 is told of no process of such a group | "an ending: group, leaving before the next read" |
| `unreported-read` | a group whose command runs waits for its confirming read | "a command that still runs, whose leader Rigger has not reaped, is ended without the read" |
| `zombies-refresh` | a read that lists nothing alive refreshes the listing | "an exited process that only a read listing nothing alive showed…" |
| `zombies-confirm` | it lets the exit kill for a second | "at read 1 after it" and six more |
| `zombies-unread` | round five's refused form | "it knows none", of the test for exited processes |
| `zombie-leader-unmarked` | an exited process at the leader's pid with another start marks nothing | "a pass's read of the group lists an exited process at the leader's pid, started later" |
| `older-zombie-marks` | an exited older member marks the entry | "a pass's read of the group lists an exited member, started before the leader" |
| `exit-any-age` | the exit kills however old the last confirming read | "as the census hangs", and 11 more |

Round four's other receipts were not made again. This round moved the lines they name and edited none of them.

### `proof:diff` of the final form

`npm run proof:diff -- test/failed-read.test.mjs --timeout 600` at 97ea4d33, against the merge base 4d637a35. The counts include
subtests: 488 fail at the base, 114 pass there and 67 have no verdict. All 669 pass at the head. The 114 that pass at the base are as
many as in round four, whose section says what they hold.

What fails at the base says less than the counts do. `main` makes no pass, so there the tests of what a pass must not signal fail on their
premise: the five orders of an ending's or a stop's own read, the exited process that ties nothing, and "it knows none" of the
test for exited processes. The comparison with 5f4b8343 above, and the receipts, show what they hold. The row for a moved clock
and "a pass ends a group it knows only by a read that began before the group was made…" fail there because the dispatch's own
process is left running.

## Round six: what an ending's own read lists is not proved the dispatch's

Round seven took out rules 2 and 3 below, with their tests. This section is the record of what round six built.

Both judges read 54fa02b4 and found item 9 unmet, the other 29 met. An ending acts on its own read of a group whose leader has
gone, though that read may tie the group to nothing. `ties` kept such a listing from telling a later pass whose the group is. But
the read still gave L1 each process it listed with its start time, and any child it found through the group. A pass signals by its
own pid each process L1 holds a start time for. So a process of another program that left the group was killed by the next pass, or
the next start.

I reproduced it before any change to the source: six orders of the ending's read and one of a stop's, each with "another program was
signalled". The architect's own probes found a third place. A card's group ending, or a start, lists the process, the process
leaves, and the next start kills it by its pid.

### The rules, by the architect's rulings

1. **A process is proved the dispatch's** where a read that ties the group lists it, where a read shows it descended from one
   so proved, or where it works in a directory of the dispatch's. L0 adds each to `proved`, and L1 keeps a start time only for
   those (`proven` in `run.mjs`). A pass names any other by its number, and signals it nowhere.
2. **An entry says what its group is known by.** Once the command has returned or Rigger exits, `members` holds the leader and what
   the last tying read listed. A start or a card's group ending on such an entry asks `ties`, as a pass does. An entry without
   `members` was last written before the command returned, so the start times alone confirm its group. That keeps the dispatch's own
   group ended after Rigger is killed outright.
3. **One writer.** `keepEntry` puts `members` and `vacated` in at every write, and `containNow` marks the group `vacated` where
   Rigger's exit shows that nothing in it can run.
4. **An exited process is gone**, though a read lists it until something reaps it (`R-STATE-38`). A sweep that waited for it to show as
   stopped ran out its 5 s, and a start refused all work each time.

Rules 2 to 4 answer independent attacks on the form before each. Those attacks' own reports are not in this repository.

| Fault the attacks found | On `main` | With this change | Test, all in FR |
|---|---|---|---|
| A start after an exit during a stop, or after passes that refused the group, kills another program by the group's number. So does a card's group ending after such passes | spared after the exit. `main` makes no pass, so the other two do not arise | spared | "a start and the card's group ending signal a group whose leader has gone only where its entry says…" |
| A stop gave the group up after 30 s, so the entry has no `members`, and another program then took the number | killed | killed, as ruled: the entry was last written before the command returned | the same, rows "after a stop gave up a group", which show our own group ended there too |
| An exit that ended the whole group left no mark on three of its ways out, so the next start refused to work beside another program | that program killed | spared, and the start goes on | the same, rows "an exit that ended the whole group" and "found empty" |
| A process outside the group outlived the exit, and the group it had ended went unmarked | not run | spared, and the start goes on | the same, row "though a process outside it outlived that for a while" |
| A card's group ending listed a new process and did not write it to `members`, so the next start left the dispatch's own running | the order does not arise: that ending ends the group | ended | the same, rows "after a group ending whose read listed a new process" |
| A start that cannot tell whose the group is ends the last process there by its directory | goes on at once | refuses once, and the next start goes on, as ruled (W5) | the same, "a start that cannot tell whose the group is…" |
| A tracked process has exited and nothing reaps it | not run | each ending goes on at once | "an exited process nothing has reaped, which the dispatch tracked, holds up no ending…" |

### Tests this round

| Test, all in FR | What was added |
|---|---|
| "a pass signals nothing in a group whose number another program took before the ending first read, whether or not that read listed what is there" | renamed: its title ended "where that read listed only an exited process". 12 rows by what ties the process to the dispatch and whether it comes back; two with a child and then a grandchild; two that outlive the ending's kill. It claims `R-STATE-56`'s new row, for a process listed in the group and for one descended through it |
| "no pass signals a group whose number another program took as a stop read it…" | the process leaves the group before the read that would confirm it |
| "a process that joins before a read and leaves after it is ended or named…" | 16 rows for a card's group ending and a start, by what the entry held, and two where Rigger exits meanwhile |
| "a dispatch whose failure is pending is still in the record where Rigger is killed outright…" | three rows: the dispatch's own group, its leader gone, is ended by the next start |
| "a start and the card's group ending signal a group whose leader has gone only where its entry says…" | the table item 9 now asks for, with both controls: an entry with no `members`, and one whose `members` list a live process |
| "an exited process nothing has reaped…" | 12 rows, by what acts and what runs beside it |
| "an exit during a pass signals nothing in a group whose number another program took after the kill of that pass, however lately a read listed it" | a receipt asked for it (below) |

At 54fa02b4, with its own source, 64 of FR's 762 tests at d1438828 fail, five parents among them, and 698 pass. Most rows of the entry
table fail there on their premise, that the entry has `members`. In the first three
tests above, each row that fails there fails because another program was signalled.

### Conditions no test holds

I removed each condition of the rules, one at a time. Five turn no test red. I left them so, with the coordinator's agreement: a test
would only pin the line.

- **`proved` filled from the entry's `unended`.** The start time is merged back from the entry where the process is named again, so
  the outcome is the same. The half filled from `tracked` is held.
- **`pass?.exited` where a read of the group fails.** The next step of the pass throws for the same exit. The condition is older than this
  round.
- **`resume([pid])` where a sweep takes an exited process as gone.** A signal does nothing to it, and the sweep lets it go one round later.
- **`step !== undefined` in the same line.** Rigger's exit gives its own sweep no `step`, so that sweep waits as it did before this round.
  An independent reader confirmed that by reading. Without the condition FR and eight other files still pass: `exit-budget`,
  `descendant-tracker`, `exit-read-bound`, `finished-directory`, `process-census`, `scratch-directory`, `emptying` and `sign-refusal`.
- **The start time left out for a process of a group that is not the dispatch's** (`told`, mutation `told-dated`). `proven` in L1 now drops the
  same start time, so the condition can matter only for a process already proved the dispatch's. I ran a start and a card's group
  ending with it removed: a probe of a listed process that leaves the group, and FR's tests of such listings, of the entry and of
  `R-STATE-56`, 148 tests. The other program was spared in each, and every test passed. The probe is not committed.

The first three reasons come from reading the code.

A sixth condition, `if (unsure) same = false`, survived its first receipt as well, and it matters. It keeps a read that cannot tell whose
the group is from arming the kill Rigger's exit may send for a second. With it removed, an exit after a pass's kill killed another
program that had taken the number. The new test above holds it, and the source did not change.

### Runs of round six

| Commit | What it is | Tests | Passed | Failed |
|---|---|---|---|---|
| 954e9957 | `proved`: rule 1. The hook ran the whole deterministic tier | 10,580 | 10,577 | 0 |
| 4e052e77 | what an entry says its group is known by: rule 2. The same | 10,603 | 10,600 | 0 |
| d1438828 | one writer, and an exited process: rules 3 and 4, the last change under `src/`. The same | 10,637 | 10,634 | 0 |
| d1438828 | `npm test`, the full deterministic suite | 12,321 | 12,318 | 0 |
| d9bff49e | the test of an exit after a pass's kill, the last change under `test/`. The hook ran FR | 763 | 763 | 0 |

One test was skipped and two are "todo" in each run but the last. After d9bff49e only this journal entry changes. So the full suite and the
host files below ran on the final `src/`, and only FR changed after them.

### Host files of round six

All 47 host files, by `npm run test:host -- <file>`, on one macOS host at d1438828: 2,848 tests, 2,783 passed, 0 failed, 65 skipped.
Those skipped are in `gh-contract-host`, which runs them only against the live forge. No host file ran on Linux.

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `once-host` | 9 | 9 | 0 | 0 |
| `kill-recorded` | 80 | 80 | 0 | 0 |
| `restart-kill` | 23 | 23 | 0 | 0 |
| `exit-cleanup` | 116 | 116 | 0 | 0 |
| `dispatch` | 51 | 51 | 0 | 0 |
| `directory-census` | 35 | 35 | 0 | 0 |
| `run` | 27 | 27 | 0 | 0 |
| `read-deadline` | 7 | 7 | 0 | 0 |
| `process-adapter` | 107 | 107 | 0 | 0 |
| `judge-leftovers` | 61 | 61 | 0 | 0 |
| `never-stop` | 505 | 505 | 0 | 0 |
| `guard-probe-kill` | 20 | 20 | 0 | 0 |
| `dispatch-activities-host` | 15 | 15 | 0 | 0 |
| `card-workflow-host` | 81 | 81 | 0 | 0 |
| `worktrees` | 68 | 68 | 0 | 0 |
| `step-restart-kill` | 1 | 1 | 0 | 0 |
| `suite-tiers` | 575 | 575 | 0 | 0 |
| `config-pin-readers` | 21 | 21 | 0 | 0 |
| `suite-reaper` | 126 | 126 | 0 | 0 |
| `verb-forge-kill` | 21 | 21 | 0 | 0 |
| `gh-contract-host` | 66 | 1 | 0 | 65 |
| `coordinator-launchers` | 162 | 162 | 0 | 0 |
| `mutation-receipt` | 42 | 42 | 0 | 0 |
| `merge-activity-host` | 6 | 6 | 0 | 0 |
| `init` | 134 | 134 | 0 | 0 |
| `hold-close-verbs` | 44 | 44 | 0 | 0 |
| `workflow-files` | 93 | 93 | 0 | 0 |
| `suite-test-bound` | 7 | 7 | 0 | 0 |
| `activities-host` | 4 | 4 | 0 | 0 |
| `in-process-fixtures-host` | 23 | 23 | 0 | 0 |
| `forge-runners` | 76 | 76 | 0 | 0 |
| `restart-concurrency` | 7 | 7 | 0 | 0 |
| `call-events` | 26 | 26 | 0 | 0 |
| `loop-pull-host` | 7 | 7 | 0 | 0 |
| `package` | 26 | 26 | 0 | 0 |
| `maker-dispatch` | 13 | 13 | 0 | 0 |
| `escalation-once-host` | 4 | 4 | 0 | 0 |
| `event-sink` | 42 | 42 | 0 | 0 |
| `loop-host` | 7 | 7 | 0 | 0 |
| `forge-spawn` | 22 | 22 | 0 | 0 |
| `build-test-matrix-host` | 19 | 19 | 0 | 0 |
| `stand-in-agent` | 23 | 23 | 0 | 0 |
| `loop-world-host` | 7 | 7 | 0 | 0 |
| `process-table` | 7 | 7 | 0 | 0 |
| `process-fixtures` | 17 | 17 | 0 | 0 |
| `listing-stand-in` | 2 | 2 | 0 | 0 |
| `host-contract` | 13 | 13 | 0 | 0 |

### Mutation receipts of round six

`npm run mutation:receipt` on FR, one mutation of `src/` each, at d1438828 except the two marked †, at d9bff49e. The 65 take in
the conditions of the four rules and round five's 24, but for `proposed-line` and `pass-check-all-modes`, whose code this round replaced.
64 are killed and one survives, and every restored run passed. The first four conditions under "Conditions no test holds" have no receipt: each
survived a plain run of FR with it removed.

Two were run twice. `unsure-dated` survived at d1438828, and is killed by the test added for it. `X-live-too` gave no verdict on the
whole file, in either of two tries, since the run passed its time limit. It then ran with the test for an exited process alone.
`ties-not-shared` ran with FR's "a pass whose read lists no live leader…" alone, as in round five.

| Mutation | What it does | Rows red | One of them |
|---|---|---|---|
| `P1-group-unproved` | a read that ties the group proves no process in it | 2 | "a read of the group its kill did not end that began before it stands ends after it, and no read of a name follows" |
| `P1-untied-group-proved` | an ending's or a stop's own read proves what it lists, tied or not | 7 | "that read lists a live process too, which leaves, and stays away, and nothing ties it to the dispatch" |
| `P2-descent-unproved` | a proved process proves no child | 29 | "L2: descendants, which passes its deadline" |
| `P2-descent-proves-all` | a child is proved whatever its parent is | 6 | "that read lists a live process too, which leaves, and stays away, and nothing, nor its child outside the group, ties it to the dispatch" |
| `P2-through-untied` | a child is proved through a group no read ties | 10 | "that read lists a live process too, which leaves, and stays away, and nothing, nor its child outside the group, ties it to the dispatch" |
| `P2-from-unproved` | a child is proved through any tracked parent | 2 | "that read and the next list a live process, its child and then its grandchild, each outside the group" |
| `P2-from-pid` | a child is proved by its parent's pid, whatever that one's start | 1 | "that read and the next list a live process, its child and then its grandchild, each outside the group, and the child has the number of a member a read had listed as…" |
| `P3-directory-unproved` | a process in the dispatch's directory is not proved | 1 | "by a pass, with its pid another process's since" |
| `P1b-told-unproved` | a read of the group that ties it proves nothing | 4 | "the card's group ending whose first read alone lists a process in a group with its leader, where the reads after it fail, and a start then acts on the entry" |
| `P1b-told-untied-proved` | a read of the group proves what it lists, tied or not | 5 | "the live process that read listed leaves the group before the read that would confirm it" |
| `D-ending-dates` | an ending gives L1 every start time | 4 | "the card's group ending whose first read alone lists a process in a group with no leader, of which the entry holds nothing, where the reads after it fail, and a start…" |
| `D-dispatch-dates` | a dispatch's failure gives L1 every start time | 11 | "that read lists a live process too, which leaves, and stays away, and nothing ties it to the dispatch" |
| `D-take-dates` | a failure taken up gives L1 every start time | 1 | "that read lists a live process too, and its child outside the group, which outlives the ending's kill" |
| `D-tracked-dates` | what is tracked gives L1 every start time | 6 | "that read lists a live process too, which leaves, and stays away, and nothing, nor its child outside the group, ties it to the dispatch" |
| `D-by-pid` | a start time is kept by pid alone | 1 | "that read and the next list a live process, its child and then its grandchild, each outside the group, and the child has the number of a member a read had listed as…" |
| `F-none` | nothing in the entry counts as proved | 1 | "the card's group ending lists a process whose start time the entry holds under tracked, and Rigger exits before the read that would confirm it" |
| `F-no-tracked` | what the entry holds under `tracked` does not | 1 | "the card's group ending lists a process whose start time the entry holds under tracked, and Rigger exits before the read that would confirm it" |
| `S-unproved-unnamed` | a child of an unproved process is not named | 12 | "that read lists a live process too, which leaves, and stays away, and nothing ties it to the dispatch" |
| `K-keep-no-members` | the entry is written without `members` | 24 | "a start after an exit that ended the whole group during a stop, the group another program's" |
| `K-keep-no-vacated` | the entry is written without `vacated` | 74 | "with nothing left to kill" |
| `K-settle-record-entry` | a settling writes the record's older copy of the entry | 6 | "a command's own ending: a group shown empty, whose mark the record refuses until any later read" |
| `K-members-unchecked` | a malformed `members` is accepted | 4 | "a start refuses a record whose entry has the `members` {}" |
| `K-knownby-no-leader` | `members` leaves out the leader | 3 | "a start after an exit that ended the whole group of a preparation command, the group another program's" |
| `K-knownby-leader-only` | `members` holds the leader alone | 11 | "a pass first reads the dispatch's own group, whose leader has gone, as Rigger is killed outright, and the next start ends it" |
| `K-refresh-not-in-entry` | a later tying read does not reach the entry | 3 | "a start after passes whose one good read of the group listed a process that had joined it, beside one they knew, the group still the dispatch's" |
| `K-refresh-while-running` | it reaches the entry while the command runs too | 4 | "a start after a stop gave up a group whose reads failed for 30 s, so the entry has no `members`, the group another program's" |
| `K-not-at-return` | `members` is not written as the command returns | 7 | "a start after passes that refused the group, the group another program's" |
| `K-not-at-exit` | nor at Rigger's exit | 14 | "a start after an exit that ended the whole group during a stop, the group another program's" |
| `K-start-from-none` | a start does not read `members` back | 13 | "a pass first reads the dispatch's own group, whose leader has gone, as Rigger is killed outright, and the next start ends it" |
| `V-not-already-empty` | an exit that finds the group empty does not mark it | 1 | "a start after an exit that found empty the whole group of a preparation command, the group another program's" |
| `V-not-after-kill` | an exit whose kill ended the group does not mark it | 5 | "a start after an exit that ended the whole group during a stop, the group another program's" |
| `V-despite-survivor` | an exit marks the group though a process survived | 5 | "a start after an exit during a stop, whose kill one process outlived, the group another program's" |
| `V-despite-failed-read` | an exit marks the group though its read failed | 2 | "a start after an exit during a stop, whose reads of the group failed, the group another program's" |
| `T-none-at-start-or-ending` | neither a start nor a group ending asks `ties` | 13 | "a start after an exit during a stop, whose kill one process outlived, the group another program's" |
| `T-not-at-start` | a start does not | 10 | "a start after an exit during a stop, whose kill one process outlived, the group another program's" |
| `T-not-at-ending` | a group ending does not | 3 | "the card's group ending after passes that refused the group, the group another program's" |
| `T-older-check-gone` | an entry without `members` is asked `ties` too | 11 | "a stop first reads the dispatch's own group, whose leader has gone, as Rigger is killed outright, and the next start ends it" |
| `T-unsure-throws` | an unsure group stops a start or a group ending at once | 5 | "a start that cannot tell whose the group is, and ends the one process there by its directory, starts no work, and the next start does" |
| `T-any-error-caught` | any failed read of the group is held over | 12 | "giving up a stopped group" |
| `X-exited-waited-on` | a sweep waits for an exited process to show as stopped | 12 | "a start, with a live tracked process beside it" |
| `X-exited-not-killed` | an exited process does not count as ended | 12 | "a start, with a live tracked process beside it" |
| `X-listed-not-asked` | a process that has gone is asked its state | 2 | "a start, with a tracked process that goes as the state of each is read beside it" |
| `X-live-too` † | a live process counts as exited | 4 | "a start, with a live tracked process beside it" |
| `told-only-ours` | L1 is told of no process of a group that is not the dispatch's | 11 | "it knows none, though one there has the number of a member" |
| `told-dated` | L1 is given the start times of such a group's processes | none: it survives, see above | |
| `pass-check-off` | no group is unsure | 40 | "it knows none, though one there has the number of a member" |
| `unreported-read` | a group whose command runs waits for its confirming read | 1 | "a command that still runs, whose leader Rigger has not reaped, is ended without the read" |
| `unsure-quiet` | an unsure group is not left unread | 14 | "it knows none, though one there has the number of a member" |
| `unsure-dated` † | an unsure group counts as the dispatch's after that | 1 | "an exit during a pass signals nothing in a group whose number another program took after the kill of that pass, however lately a read listed it" |
| `table-members-first` | the whole-table read keeps only its first listing | 2 | "it knows one that joined it as the command ran, which only a later read of the whole table listed" |
| `ties-ending-read` | the whole-table read keeps any listing | 14 | "the ending's first read of the whole table lists it, and a live process joins as a pass first reads the group" |
| `ties-pass-check` | the check on a group never asks `ties` | 40 | "it knows none, though one there has the number of a member" |
| `ties-group-read` | a read of the group keeps a listing `ties` refuses | 6 | "the live process that read listed ends, and another joins" |
| `ties-not-running` | that the command ran ties nothing | 1 | "it knows one that only a later read of the whole table listed, as the command ran and a moved clock gave each process another start" |
| `ties-not-leader` | the leader at its start ties nothing | 5 | "a pass ends a group it knows only by a read that began before the group was made and listed its leader" |
| `ties-not-shared` | a shared process ties nothing | 5 | "it knows its member, alive" |
| `ties-pid-alone` | a shared pid ties, whatever its start | 3 | "it knows none, though one there has the number of a member" |
| `pass-check-zombie` | an exited process in the read ties nothing | 2 | "it knows its member, a zombie" |
| `pass-members-untold` | a read of the group keeps no listing | 4 | "it knows one that joined it before an earlier pass, whose read listed it" |
| `zombies-refresh` | a read that lists nothing alive refreshes the listing | 1 | "an exited process that only a read listing nothing alive showed ties the group to the dispatch at no later read, though that read listed one the pass knows" |
| `zombies-confirm` | it lets the exit kill for a second | 7 | "at read 1 after it" |
| `zombies-unread` | a read that lists only exited processes leaves the group unread | 10 | "a command that prepares a dispatch settles only once its failed read has, and the dispatch then starts" |
| `zombie-leader-unmarked` | an exited process at the leader's pid with another start marks nothing | 1 | "a pass's read of the group lists an exited process at the leader's pid, started later" |
| `older-zombie-marks` | an exited older member marks the entry | 1 | "a pass's read of the group lists an exited member, started before the leader" |
| `exit-any-age` | the exit kills however old the last confirming read | 10 | "as the census hangs, with the group still ours" |

### `proof:diff` of round six

`npm run proof:diff -- <file> --timeout 600`, against the merge base 4d637a35. The counts include subtests.

| File | At | Fail at the base | Pass there | No verdict there | Pass at the head |
|---|---|---|---|---|---|
| `test/failed-read.test.mjs` | d9bff49e | 550 | 122 | 91 | 763 of 763 |
| `test/network-boundary.test.mjs` | d1438828 | 5 | 10 | 0 | 15 of 15 |

Eight that pass at the base are new, all rows of the test of what a start and a card's group ending signal. Four are the stop that gave up a
group, which stays as `main` has it. Four are the controls: an entry with no `members`, and one whose `members` list a process alive there. As in
round five, much that fails at the base fails on a premise, since `main` makes no pass and writes no `members`. The receipts show
what those tests hold.

## Round seven: the entry rule is taken out

Both judges read 97f5cc99 and found item 20 unmet. **Round six's rules 2 and 3, `members` and the marks an exit made, were built, repaired once, found
faulty again, and taken out.** Rules 1 and 4 stay. What round six says of rules 2 and 3 is the history of code that is no longer here.

1. **The judges' fault.** `containNow` took a read after the exit's kill that listed no live process for proof that the group had ended. A read can leave
   out a live process. The entry then said `vacated`, though its `members` named the process. The next start read nothing, dropped the entry, and
   began new work beside the dispatch's own process. `main` ends that process at the next start.
2. **The repair,** 7ed1a482 and 8ec5217d: the exit marked the group only where signal 0 no longer reached it.
3. **The second fault,** found by an independent attack on the repaired code, in another place. A start asked `members` only where its read listed a live
   process. Where its first read listed only an exited one, it took the group for its own and killed without another read. Another program that had
   joined the group by then was killed.
4. **The drop,** 1e0cc936. The owner had ruled that another fault of this part would end it. A start and a card's group ending now confirm a group
   by its start times alone, as on `main`.
5. **The text,** 532107ee: `ARCHITECTURE.md` and `R-STATE-56` say what the code now does. That commit also changes two things in FR. The test of the
   dispatch's own group asserts how each row's entry is marked, and the test that holds G4 claims `R-STATE-56`.

The attacks on round six's rules had missed the first fault, and so had my tests. In each of them the exit's reads after its kill either listed what was
there or failed. None left a live process out.

**What the drop gives back.** Where another program has taken the group's number, and nothing there started before the recorded leader, a start or a card's
group ending kills it. `main` has the same check. In four cases the card lists, `main` spares that program all the same, because its record no longer
names the group, and this card's record does. The rows of round six's fault table on such a start and ending no longer hold.

`src/` at 1e0cc936 is 954e9957's, which holds rule 1 alone, with the line of rule 4 in `sweeping`. `git diff 954e9957 1e0cc936 -- src` shows that line and
its comment, and no more.

### Tests changed with it, all in FR

| Test at 8ec5217d | Now | Reason |
|---|---|---|
| "an exit marks its group as gone only where a signal finds nothing in it…", four rows where a process outlived the kill | "a start ends a process of the dispatch's that outlived the kill of Rigger's exit, whatever the exit's reads after that kill list", four rows. It holds both judges' probes: a read that lists nothing, and one that lists an exited process alone | the behaviour stays, and the mark has gone |
| the same, four rows where the group has gone | removed | they prove the mark |
| "a start and the card's group ending signal a group whose leader has gone only where its entry says…", the eight rows with the group still the dispatch's, and the two after a group ending that listed a new process | "a start and the card's group ending end the dispatch's own group whose leader has gone, however Rigger left its entry", ten rows, with what they said of `members` taken out | the older check has to end these groups |
| the same, 17 rows with the group another program's | removed | 15 prove that `members` or the mark spares that program. Two show that an entry without `members` does not, and now no entry has them |
| the same, "a start that cannot tell whose the group is…" | removed | it proves the refusal `members` gave |
| the same, four rows of a malformed `members` | removed | nothing reads the field |
| the same, eight rows of entries written by hand | removed | they prove what `members` decides |

In all, 34 rows went and 14 stay in another form. The pins in `test/network-boundary.test.mjs` follow the lines.

On 97f5cc99's `src/`, the rows for a read that lists nothing and one that lists an exited process alone fail on "the dispatch's own process was left
running". The other 12 pass there.

### What round seven leaves to others

The architect judge also found that a clean ending records nothing for a process that only its own last read of the table listed. `main` does the
same. By the coordinator's ruling it is a stated limit, and #2174 takes it. No test here covers it.

### Runs of round seven

| Commit | What it is | Tests | Passed | Failed |
|---|---|---|---|---|
| 7ed1a482 | the repair, since taken out. The hook ran the whole deterministic tier | 10,647 | 10,644 | 0 |
| 8ec5217d | its tests as a real exit leaves the group, since taken out. The same | 10,647 | 10,644 | 0 |
| 1e0cc936 | the drop, the last change under `src/`. The same | 10,613 | 10,610 | 0 |
| 1e0cc936 | `npm test`, the full deterministic suite | 12,297 | 12,294 | 0 |
| 532107ee | the text, and the last change under `test/`. The hook ran FR | 738 | 738 | 0 |

One test was skipped and two are "todo" in each run but the last. **The receipts, the host files, the full suite and network-boundary's `proof:diff` ran at
1e0cc936, before the text and the two changes in FR.** 532107ee changes nothing under `src/`. FR and its `proof:diff` ran again there. After it only this
journal entry changes.

### Host files of round seven

All 47 host files, by `npm run test:host -- <file>`, on one macOS host at 1e0cc936: 2,848 tests, 2,783 passed, 0 failed, 65 skipped.
Those skipped are in `gh-contract-host`, which runs them only against the live forge. No host file ran on Linux.

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `once-host` | 9 | 9 | 0 | 0 |
| `kill-recorded` | 80 | 80 | 0 | 0 |
| `restart-kill` | 23 | 23 | 0 | 0 |
| `exit-cleanup` | 116 | 116 | 0 | 0 |
| `dispatch` | 51 | 51 | 0 | 0 |
| `directory-census` | 35 | 35 | 0 | 0 |
| `run` | 27 | 27 | 0 | 0 |
| `read-deadline` | 7 | 7 | 0 | 0 |
| `process-adapter` | 107 | 107 | 0 | 0 |
| `judge-leftovers` | 61 | 61 | 0 | 0 |
| `never-stop` | 505 | 505 | 0 | 0 |
| `guard-probe-kill` | 20 | 20 | 0 | 0 |
| `dispatch-activities-host` | 15 | 15 | 0 | 0 |
| `card-workflow-host` | 81 | 81 | 0 | 0 |
| `worktrees` | 68 | 68 | 0 | 0 |
| `step-restart-kill` | 1 | 1 | 0 | 0 |
| `suite-tiers` | 575 | 575 | 0 | 0 |
| `config-pin-readers` | 21 | 21 | 0 | 0 |
| `suite-reaper` | 126 | 126 | 0 | 0 |
| `verb-forge-kill` | 21 | 21 | 0 | 0 |
| `gh-contract-host` | 66 | 1 | 0 | 65 |
| `coordinator-launchers` | 162 | 162 | 0 | 0 |
| `mutation-receipt` | 42 | 42 | 0 | 0 |
| `merge-activity-host` | 6 | 6 | 0 | 0 |
| `init` | 134 | 134 | 0 | 0 |
| `hold-close-verbs` | 44 | 44 | 0 | 0 |
| `workflow-files` | 93 | 93 | 0 | 0 |
| `suite-test-bound` | 7 | 7 | 0 | 0 |
| `activities-host` | 4 | 4 | 0 | 0 |
| `in-process-fixtures-host` | 23 | 23 | 0 | 0 |
| `forge-runners` | 76 | 76 | 0 | 0 |
| `restart-concurrency` | 7 | 7 | 0 | 0 |
| `call-events` | 26 | 26 | 0 | 0 |
| `loop-pull-host` | 7 | 7 | 0 | 0 |
| `package` | 26 | 26 | 0 | 0 |
| `maker-dispatch` | 13 | 13 | 0 | 0 |
| `escalation-once-host` | 4 | 4 | 0 | 0 |
| `event-sink` | 42 | 42 | 0 | 0 |
| `loop-host` | 7 | 7 | 0 | 0 |
| `forge-spawn` | 22 | 22 | 0 | 0 |
| `build-test-matrix-host` | 19 | 19 | 0 | 0 |
| `stand-in-agent` | 23 | 23 | 0 | 0 |
| `loop-world-host` | 7 | 7 | 0 | 0 |
| `process-table` | 7 | 7 | 0 | 0 |
| `process-fixtures` | 17 | 17 | 0 | 0 |
| `listing-stand-in` | 2 | 2 | 0 | 0 |
| `host-contract` | 13 | 13 | 0 | 0 |

### Mutation receipts of round seven

`npm run mutation:receipt` at 1e0cc936 on FR, one mutation of `src/` each. The 47 are round six's, but for those of the rules taken out, with three for the
checks that stand in their place. 46 are killed and one survives. Every restored run passed.

- `told-dated` survives, for the reason round six gives. It could only let L1 keep the start time of a process already proved the dispatch's.
- The other four conditions round six says no test holds are still in the code, and round seven added no test of them.
- `older-check-none` gave no verdict on the whole file, because the mutant ended some tests before their rows ran. It then ran with the two tests this
  round rewrote. `X-live-too` ran with the test for an exited process alone, and `ties-not-shared` with "a pass whose read lists no live leader…" alone,
  as in round six.

| Mutation | What it does | Rows red | One of them |
|---|---|---|---|
| `older-check-none` | a group with no live leader is never confirmed by its start times | 13 | "they list an exited process alone" |
| `settled-mark-lost` | a settling drops the mark that the group has gone | 1 | "a command's own ending: a group shown empty, whose mark the record refuses until any later read" |
| `kept-mark-lost` | a write of the entry drops that mark | 70 | "with nothing left to kill" |
| `P1-group-unproved` | a read that ties the group proves no process in it | 2 | "a read of the group its kill did not end that began before it stands ends after it, and no read of a name follows" |
| `P1-untied-group-proved` | an ending's or a stop's own read proves what it lists, tied or not | 7 | "that read lists a live process too, which leaves, and stays away, and nothing ties it to the dispatch" |
| `P2-descent-unproved` | a proved process proves no child | 29 | "L2: descendants, which passes its deadline" |
| `P2-descent-proves-all` | a child is proved whatever its parent is | 6 | "that read lists a live process too, which leaves, and stays away, and nothing, nor its child outside the group, ties it to the dispatch" |
| `P2-through-untied` | a child is proved through a group no read ties | 10 | "that read lists a live process too, which leaves, and stays away, and nothing, nor its child outside the group, ties it to the dispatch" |
| `P2-from-unproved` | a child is proved through any tracked parent | 2 | "that read and the next list a live process, its child and then its grandchild, each outside the group" |
| `P2-from-pid` | a child is proved by its parent's pid, whatever that one's start | 1 | "that read and the next list a live process, its child and then its grandchild, each outside the group, and the child has the number of a member a…" |
| `P3-directory-unproved` | a process in the dispatch's directory is not proved | 1 | "by a pass, with its pid another process's since" |
| `P1b-told-unproved` | a read of the group that ties it proves nothing | 4 | "the card's group ending whose first read alone lists a process in a group with its leader, where the reads after it fail, and a start then acts on…" |
| `P1b-told-untied-proved` | a read of the group proves what it lists, tied or not | 5 | "the live process that read listed leaves the group before the read that would confirm it" |
| `D-ending-dates` | an ending gives L1 every start time | 4 | "the card's group ending whose first read alone lists a process in a group with no leader, of which the entry holds nothing, where the reads after…" |
| `D-dispatch-dates` | a dispatch's failure gives L1 every start time | 11 | "that read lists a live process too, which leaves, and stays away, and nothing ties it to the dispatch" |
| `D-take-dates` | a failure taken up gives L1 every start time | 1 | "that read lists a live process too, and its child outside the group, which outlives the ending's kill" |
| `D-tracked-dates` | what is tracked gives L1 every start time | 6 | "that read lists a live process too, which leaves, and stays away, and nothing, nor its child outside the group, ties it to the dispatch" |
| `D-by-pid` | a start time is kept by pid alone | 1 | "that read and the next list a live process, its child and then its grandchild, each outside the group, and the child has the number of a member a…" |
| `F-none` | nothing in the entry counts as proved | 1 | "the card's group ending lists a process whose start time the entry holds under tracked, and Rigger exits before the read that would confirm it" |
| `F-no-tracked` | what the entry holds under `tracked` does not | 1 | "the card's group ending lists a process whose start time the entry holds under tracked, and Rigger exits before the read that would confirm it" |
| `S-unproved-unnamed` | a child of an unproved process is not named | 12 | "that read lists a live process too, which leaves, and stays away, and nothing ties it to the dispatch" |
| `X-exited-waited-on` | a sweep waits for an exited process to show as stopped | 12 | "a start, with a live tracked process beside it" |
| `X-exited-not-killed` | an exited process does not count as ended | 12 | "a start, with a live tracked process beside it" |
| `X-listed-not-asked` | a process that has gone is asked its state | 2 | "a start, with a tracked process that goes as the state of each is read beside it" |
| `X-live-too` | a live process counts as exited | 4 | "a start, with a live tracked process beside it" |
| `told-only-ours` | L1 is told of no process of a group that is not the dispatch's | 7 | "it knows none, though one there has the number of a member" |
| `told-dated` | L1 is given the start times of such a group's processes | none: it survives | |
| `pass-check-off` | no group is unsure | 28 | "an exit during a pass signals nothing in a group whose number another program took after the kill of that pass, however lately a read listed it" |
| `unreported-read` | a group whose command runs waits for its confirming read | 1 | "a command that still runs, whose leader Rigger has not reaped, is ended without the read" |
| `unsure-quiet` | an unsure group is not left unread | 7 | "it knows none, though one there has the number of a member" |
| `unsure-dated` | an unsure group counts as the dispatch's after that | 1 | "an exit during a pass signals nothing in a group whose number another program took after the kill of that pass, however lately a read listed it" |
| `table-members-first` | the whole-table read keeps only its first listing | 2 | "it knows one that joined it as the command ran, which only a later read of the whole table listed" |
| `ties-ending-read` | the whole-table read keeps any listing | 14 | "the ending's first read of the whole table lists it, and a live process joins as a pass first reads the group" |
| `ties-pass-check` | the check on a group never asks `ties` | 28 | "an exit during a pass signals nothing in a group whose number another program took after the kill of that pass, however lately a read listed it" |
| `ties-group-read` | a read of the group keeps a listing `ties` refuses | 6 | "the live process that read listed ends, and another joins" |
| `ties-not-running` | that the command ran ties nothing | 1 | "it knows one that only a later read of the whole table listed, as the command ran and a moved clock gave each process another start" |
| `ties-not-leader` | the leader at its start ties nothing | 5 | "a pass ends a group it knows only by a read that began before the group was made and listed its leader" |
| `ties-not-shared` | a shared process ties nothing | 5 | "it knows its member, alive" |
| `ties-pid-alone` | a shared pid ties, whatever its start | 1 | "it knows none, though one there has the number of a member" |
| `pass-check-zombie` | an exited process in the read ties nothing | 2 | "it knows its member, a zombie" |
| `pass-members-untold` | a read of the group keeps no listing | 1 | "it knows one that joined it before an earlier pass, whose read listed it" |
| `zombies-refresh` | a read that lists nothing alive refreshes the listing | 1 | "an exited process that only a read listing nothing alive showed ties the group to the dispatch at no later read, though that read listed one the…" |
| `zombies-confirm` | it lets the exit kill for a second | 7 | "at read 1 after it" |
| `zombies-unread` | a read that lists only exited processes leaves the group unread | 10 | "a command that prepares a dispatch settles only once its failed read has, and the dispatch then starts" |
| `zombie-leader-unmarked` | an exited process at the leader's pid with another start marks nothing | 1 | "a pass's read of the group lists an exited process at the leader's pid, started later" |
| `older-zombie-marks` | an exited older member marks the entry | 1 | "a pass's read of the group lists an exited member, started before the leader" |
| `exit-any-age` | the exit kills however old the last confirming read | 11 | "as the census hangs, with the group still ours" |

### `proof:diff` of round seven

`npm run proof:diff -- <file> --timeout 600`, against the merge base 4d637a35. The counts include subtests.

| File | At | Fail at the base | Pass there | No verdict there | Pass at the head |
|---|---|---|---|---|---|
| `test/failed-read.test.mjs` | 532107ee | 525 | 122 | 91 | 738 of 738 |
| `test/network-boundary.test.mjs` | 1e0cc936 | 5 | 10 | 0 | 15 of 15 |

The four rows on what the exit's reads list pass at the base, and so do three of the ten on the dispatch's own group. `main` ends those processes, and
this card must not lose that. Two of the four fail on 97f5cc99's `src/`, as said above.
