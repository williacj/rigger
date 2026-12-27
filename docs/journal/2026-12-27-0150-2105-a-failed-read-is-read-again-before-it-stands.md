<!-- ABOUTME: Journal for card #2105: a dispatch's failed read is read again for up to 55 seconds before it stands as a sign. -->

# A failed read is read again before it stands (#2105)

- **Branch:** `rigger-2105`, built by hand on #2104 and #2007, because `ARCHITECTURE.md` needs the owner's marker.
- **Route:** kind `change` and no `maker:codex` label, so `rigger.config.mjs` gives a Claude engineer and two Codex judges, reviewer and architect.

## What changed

L1 holds each dispatch in memory from its start until it settles. A failed read is pending there. L0 reads the
whole dispatch again a second after each try, and the failure stands 55 s after the first failed read began, or
30 s after a stop where that is sooner. Rigger's exit makes it stand at once.

## Budget

`npm run budget:package` counts 14601 lines at the merge 54491b75, and 15145 with this card's work and the
merge of `main`, against 15,210. This card's own 457 lines are L0's 173 and L1's 284, so their rows rise by 180
and 290, and the package by 470.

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
| 9 | FR item 2's test, L4 |
| 10 | FR "a descendant that left its group", E1 to E3 |
| 11 | FR "a dispatch whose failure was settled hands back"; FL "a card whose failed read was settled goes on" |
| 12 | FR "a command that prepares a dispatch settles only once" |
| 13 | FR "a scratch directory stays while its dispatch's failure is pending" |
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
| 24 | FR "an exit during a pass leaves no process stopped", "an exit at any read of an ending" and "an exit at any moment a pass waits" |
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
- Not run yet, and waiting for #2007 to reach `main`: the whole deterministic tier, the other host files, the
  mutation receipts, `proof:diff` and preflight.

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

"no order of failed reads, survivors, a stop and an exit" runs 300 orders from fixed seeds. With each of the three
fixes taken out in turn it fails, at seeds 93, 38 and 13.

Two more points went to the architect, and the card then gained them: a settle the record refuses (W6), and group
ending's 300 s. Three stuck dispatches of one card took 195.6 s under the test's clock.
