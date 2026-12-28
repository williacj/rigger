<!-- ABOUTME: Journal for card #2120, D45 card B: what moving dispatching() and merging()'s choices into src/scheduling/card-steps.mjs taught. -->

# #2120: dispatching() and merging() act on step functions

## Branch and route

- Branch `rigger-2120`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names.
- Kind `change`, no `maker:codex` label: the maker is `engineer` on `claude`, by hand in the
  coordinator's session, so the change kind's judges are `reviewer` and `architect`, each on
  `codex`.
- The branch starts from card A's branch, `rigger-2119`, because this card extends the module and
  the test file card A adds. Card A merged as #2144 at 85b6ef32, and the branch merged that
  `origin/main`, so the base is 85b6ef32 and the diff against it is this card's alone.

## main's emptying of a finished directory

The merge of `origin/main` brought #2117's emptying: at 85b6ef32, `dispatching()` calls
`emptying(card, limits)` after a maker's settle answers `review`, before `decide` is asked again.
That is a choice over S3's input, so it moves with the row: `settledNext` answers `empty` for
`review`, the workflow's step map runs `emptying` for `empty`, and `dispatchingNext` asks `decide`
after it. The activities run in main's order, and `emptying` keeps main's own handling of a failed
removal (`pastEmptying`). S3's test and the failure test expect the emptying; main's own tests of
`judgeFinished` and `pastEmptying` are unchanged.

## One function per row, and one the workflow drives

`D45` rule 2 puts each choice in a pure function. Card A's sequence choices answer the next step
from what every step so far came to, and `workflows.mjs`'s `driven` runs it. This card does the
same for the last two:

| Row | Function | What it answers |
|---|---|---|
| S1 | `decidedSteps` | the steps `decide`'s answer names, in order, given whether the run claimed already |
| S2 | `dispatchedNext` | `settle` or `decide` after a maker's dispatch |
| S3 | `settledNext` | `empty`, `decide`, `escalate` or `return` after the maker's settle |
| S4 | `placedOf` | the column the claim's change or a later `review` settle left the card in |
| S5 | `mergingNext` | the next step of a merge claim, and its answer |

`dispatchingNext` composes S1 to S4 into the next step of a dispatching claim, and
`dispatching()` is now `driven(dispatchingNext, runs)`, as `merging()` is
`driven(mergingNext, runs)`. Each test drives `dispatchingNext` or `mergingNext` with scripted
answers, as `driven` does, rather than calling a row's function alone, so a mutant in the
composition is caught by the same tests as one in a row's function.

The workflow reads no row's input any more: `dispatching()` and `merging()` hold no `if`, `?:`,
`switch`, loop condition or logical operator at all. Each entry of their step maps runs one
activity, or card A's `deciding`, `dispatched`, `panel` or `escalated`, with the values the step
names.

### What stays exactly as it was

- The claim's column change is made once in a run, before the step it precedes; a `remove` before
  a move to Done removes the workspace twice, as at the base.
- A settle answering `review` sets the column to Review, and a later claim's change sets it back;
  `placedOf` keeps the last of these, as the base's `at` did.
- A move's result names `decide`'s own `to` and not the claim's column, as at the base.
- A step's dispatch answer is not read; a role's is read for its outcome. `dispatchedNext` takes
  the answer and reads it only for the role, so a step's dispatch answering nothing still fails
  nothing.

## Rows, functions and the tests that cover them

Each test drives `dispatchingNext` or `mergingNext` with scripted answers to every step, as
`driven` does, and reads the whole sequence of steps and the end. The expected sequence and answer
in each is written from the card's table, never from the functions.

| Row | Test in `test/card-steps.test.mjs` | Combinations |
|---|---|---|
| S1 | "S1: `decide`'s answer has the workspace removed first ..." | `remove` or not, by each of eleven actions (`dispatch`, `continue`, `again`, `settled`, `judge`, `hold`, `escalate`, `move` to Done, `move` to Review, `move` to Merging, and `wait` for any other), by claimed in this run or not, a claim's change answering `moved` or `kept`; for `dispatch` and `continue`, by `prepare` absent, false or true, by a step named or not: 2 × (2 × 3 × 3 × 2 + 9 × 3) = 126 |
| S2 | "S2: a maker's role dispatch that ran ..." | a step or the role, by the dispatch's outcome `ran`, `left` or `redo`: 6 |
| S3 | "S3: the maker's settle answering `review` has the finished directory emptied ..." | the settle's outcome `review`, `unstarted`, `escalate` or `finished`, reached from `settled` or from a dispatch: 8 |
| S4 | "S4: the result names as `to` the column the last of ..." | eight histories before the run's last answer: none, a `review` settle, a claim's change answering `moved` or `kept`, and each of those two before or after a `review` settle; by the run ending on a settle, a panel, a hold, an escalation, a move or any other answer; by that ending's own column named or not: 96, less the 4 where a judge would follow no claim, 92 |
| S5 | "S5: a merge claim settles only ..." | the merge's outcome `merged`, `already merged`, `refused` or `conflicted`, by `unknown` absent, false or true, by `gateBehind` the same, by the settle's column named or not: 72; and a failed merge, removal and settle |
| S1 to S4 | "S1 to S4: a step of a dispatching claim that failed fails the run ..." | each of the ten steps failing |

The S1 to S4 failure test is the one place a failure enters a dispatching run; the other S tests
answer every step with a value.

## Tests this card adds, and the defect each catches

| Test | Defect it catches |
|---|---|
| S1 | The claim's column changed twice in a run, also after a claim that kept the card in place, or not before a judge; a workspace prepared and then dispatched in the same round; a `remove` not run first; a move to Done leaving the directories, or a move elsewhere removing them |
| S2 | A step's dispatch settled as a maker's, or a role's dispatch that did not run settled |
| S3 | A maker that never started ending the run, a `review` settle not emptying the finished directory, or a settle's `escalate` returned instead of written |
| S4 | The claim's column named after a later `review` settle, a `review` named after a later claim kept the card where it was, or either named over a panel's, an escalation's or a move's own column |
| S5 | A refused merge removing the directories, a mark handed the settle where the merge answered it false, or another outcome settled |
| S1 to S4, failures | A failed step not ending the run, or a step after it scheduled |

The tests read only the functions' answers: the steps and their order, what each step is handed,
and the end. A step's name is the key `dispatching()`'s and `merging()`'s step maps run it by, so
renaming one in `card-steps.mjs` alone breaks the workflow; no behaviour-keeping change moves a
fact these tests read, and so no survivor receipt is owed for them.

## Mutations

Each is `npm run mutation:receipt` at 9e908c13, base 85b6ef32, run through the suite slot, with
`--source src/scheduling/card-steps.mjs --count 1 --test test/card-steps.test.mjs` and a
`--test-name-pattern` naming the one test the row's column says. In each, the anchor was found
once of once; the unmutated, mutant and restored runs exited 0, 1, 0, and each counted one
top-level test, passing, failing and passing; and the source's hash was the same before and after
the run. The full receipts stay in the maker's scratch records.

| Row | Function | Mutation | Status | The test failing, at its assertion |
|---|---|---|---|---|
| S1 | `decidedSteps` | `if (!claimed && CLAIMING.includes(action))` to `if (CLAIMING.includes(action))` | killed | S1: "remove false, dispatch, claimed moved, prepare none, step false: the steps" |
| S2 | `dispatchedNext` | `step === undefined && ran.outcome === 'ran'` to `ran.outcome === 'ran'` | killed | S2: "step true, outcome ran: the steps" |
| S3 | `settledNext` | `if (outcome === 'unstarted') return 'decide';` to `if (false) return 'decide';` | killed | S3: "settled, outcome unstarted: the steps" |
| S3 | `settledNext` | `if (outcome === 'review') return 'empty';` to `return 'decide'`, skipping the emptying | killed | S3: "settled, outcome review: the steps" |
| S4 | `placedOf` | a `review` settle's `at = 'review'` to `at = at` | killed | S4: `history ["review"], settled, own column false: the column` |
| S5 | `mergingNext` | `last.step === 'merge' && merged.outcome !== 'refused'` to `last.step === 'merge'` | killed | S5: "outcome refused, unknown none, gateBehind none, settle to false: the steps" |
| S4 | `placedOf` | a claim's `at = each.value.to` to `at = each.value.to ?? at` | killed | S4: `history ["review","kept"], settled, own column false: the column` |
| S1 | `dispatchingNext` | the claim looked for before the last `decide` only where it named a column, `step === 'claim' && value.to !== undefined` | killed | S1: "remove false, dispatch, claimed kept, prepare none, step false: the steps" |
| S1 | `decidedSteps` | the move's removal for `decision.to === 'done'` to `decision.to !== 'review'` | killed | S1: "remove false, move to merging, claimed false, prepare none, step false: the steps" |
| S5 | `mergingNext` | `merged.unknown ?` to `merged.unknown !== undefined ?` | killed | S5: "outcome merged, unknown false, gateBehind none, settle to false: what the settle is handed" |
| S1 | `decidedSteps` | `decision.prepare ?` to `decision.prepare !== undefined ?` | killed | S1: "remove false, dispatch, claimed false, prepare false, step false: the steps" |
| S4 | `dispatchingNext` | the panel's answer `{ ...placed, ...last.value }` to `{ ...last.value, ...placed }` | killed | S4: `history ["moved"], judge, own column true: the column` |
| S1 | `dispatchingNext` | the claim looked for before the last `decide`, `done.slice(0, start).some(`, to anywhere, `done.some(` | killed | S1: "remove false, dispatch, claimed false, prepare none, step false: the steps" |
| S4 | `dispatchingNext` | the move's answer given `...placed` | killed | S4: `history ["review"], move, own column false: the column` |
| S1 to S4 | `dispatchingNext` | the failed step's `throw` removed | killed | S1 to S4: a `TypeError`, "Cannot read properties of undefined (reading 'action')", where a failed `decide` was read as an answer |

The last mutant's test failed by a `TypeError`, not an assertion: with the `throw` gone, a failed
`decide` is read as an answer. The run still counted one test, failing, so it reached a verdict.

The pre-round-one attacker found the `placedOf`, kept-claim and move-to-Merging mutants above
surviving at c354e15a, because a claim's change answering `kept`, which `changeColumn` answers
where nothing moves, was never fed, and no move went elsewhere than Done or Review. aa104e92 adds
those inputs, and the three receipts above show each killed. The attacker's other survivors, its
M2 (`== null`), M8 (`=== true`) and M5 (`!step`), change the answer only for values no activity
returns, so no test is added for them.

## Replay of the base's histories

In a scratch worktree at the base, 85b6ef32, `test/card-workflow-host.test.mjs` ran through the
suite slot with one scratch line added to its replay test, which wrote the card histories it
replays to a file. It passed 131 of 131 tests in 304 seconds on the maker's laptop. The head's
bundle, built by `workflowBundle` from 0c0270b1's `workflows.mjs` and `failures.mjs`, then
replayed those 25 histories through `test/card-replay.mjs`: 25 `replayed` lines for 25 distinct
runs, each with `"error":null`, and the process exited 0. Their activity sequences include merge
claims that removed and settled, that only settled and that settled nothing, and dispatching runs
through the claim, prepared workspaces, dispatches, the maker's settle followed by the emptying,
judges and an escalation.

The replay discriminates: a bundle built with the S3 mutant above that skips the emptying replayed
the same 25 histories with a non-determinism error in 3. Before main's merge, the same replay of
b31de87f's 25 histories against 711dfb5d's bundle had passed in full, and S1's mutant that claims
in every round had failed 7 of them.

## Host files and checks at the head

Each ran on the maker's laptop through the suite slot, the host files with
`npm test -- --host <file>` at 0c0270b1, the merge of main, whose `src/` the head holds. No host
test is added, folded or removed, so no test is named under the grant.

| File | Tests | Passed | Seconds |
|---|---|---|---|
| `test/activities-host.test.mjs` | 4 | 4 | 34 |
| `test/card-workflow-host.test.mjs` | 131 | 131 | 317 |
| `test/dispatch-activities-host.test.mjs` | 15 | 15 | 301 |
| `test/doctor-temporal-host.test.mjs` | 8 | 8 | 4 |
| `test/merge-activity-host.test.mjs` | 6 | 6 | 72 |
| `test/temporal-connection-host.test.mjs` | 8 | 8 | 34 |
| `test/temporal-dev-server-host.test.mjs` | 6 | 6 | 4 |

Each file holds at 0c0270b1 the tests it holds at the base, 85b6ef32: this card changes no file
under `test/` but `test/card-steps.test.mjs`.

`npm test` ran on 9e908c13's tree, with this entry being revised: 11526 tests, 11523 passed with
2 todo, in 619 seconds.
`npm run lint:spec-style`, `check:references`, `check:ids`, `matrix:check`, `budget:instructions`
and `budget:package` each exited 0 on that tree. `npm run preflight -- 2120` passed every
check at the commit of this entry, which changes nothing but the entry. `npm run matrix` changes nothing: no test this card adds declares a requirement, as the
file's header says of all its tests, so `docs/derived/test-matrix.md` is unchanged.

`npm run budget:package` counts 15,249 production lines against the package's 15,410. The files
under `src/scheduling/`, which `ARCHITECTURE.md`'s L3 row covers, count 3,046 by the same tool,
against the row's 3,060.

## Searches

The acceptance's second item is a search of `dispatching()` and `merging()` at 0c0270b1:

```text
$ awk '/^async function (dispatching|merging)/,/^}/' src/scheduling/workflows.mjs | grep -nE "\bif\b|\?|switch|for *\(|while|&&|\|\|"
$ echo $?
1
```

No hit: neither function holds an `if`, `?:`, `switch`, loop or logical operator at all.

`git diff 85b6ef32 9e908c13 -- test/suite.sh` is empty, and `git diff 85b6ef32 9e908c13 -- test/`
removes no line: this card's tests import `dispatchingNext` and `mergingNext` on a line of their
own, and every test the base holds is unchanged.
