ABOUTME: Card 1993: an owner's answer ends a no-clock run's skip. The mutation receipts, the base and head comparison, the text check
and the host run.

# An answer ends a no-clock run's skip

Built against acceptance digest `9419c464157cbd3452d9bad6a17c0cfe80b883c33a88a435e614f600e49fb122`, 18 items. The merge base is
`bcb60693`, and each receipt below ran at `44b5148d`. The commit that adds this entry changes no file under `src/` or `test/`.

## The three mutations the card asks for

`npm run mutation:receipt -- --test test/answered-skip.test.mjs --count 1 --timeout 900`, with the source, anchor, replacement and
`--test-name-pattern` each row gives. Each anchor was found once. Each receipt ran the named test three times: as committed, mutated,
and with the mutation reverted. The file's hash after the revert equalled its hash before, and `git status` for it was clean.

| Row | Source and pattern | Mutation | What the mutant does |
|---|---|---|---|
| E1 | `src/scheduling/loop.mjs`, `^E1:` | `if (before === undefined) return false;` becomes `return false;` | an answered card stays skipped for the run's life |
| A1, A2 | `src/scheduling/loop.mjs`, `^A1:` and `^A2:` | ``if (action.startsWith(`${number}:`)) memory.actions.delete(action);`` becomes ``if (action.startsWith(`${number}:`)) continue;`` | the skip ends, and the action begun before the answer is left out |
| E17 | `src/workflow/transitions.mjs`, `^E17:` | `const work = noClock && exit !== 0 ? { makerWork: … } : {};` becomes `const work = {};` | the settle says nothing of the line of work |

```text
E1   as committed: exit 0, 1 test, pass
     mutated:      exit 1, 1 test, fail   AssertionError: the run claimed 10, 11, 12
                                          + actual - expected  [ 10, 11, + 12 - 10 ]
     reverted:     exit 0, 1 test, pass
A1   as committed: exit 0, 1 test, pass
     mutated:      exit 1, 1 test, fail   AssertionError: S's engineer is dispatched again (actual false, expected true)
     reverted:     exit 0, 1 test, pass
A2   as committed: exit 0, 1 test, pass
     mutated:      exit 1, 1 test, fail   AssertionError: S's reviewer is dispatched again (actual false, expected true)
     reverted:     exit 0, 1 test, pass
E17  as committed: exit 0, 1 test, pass
     mutated:      exit 1, 1 test, fail   AssertionError: Expected values to be strictly equal: 2 !== 1
     reverted:     exit 0, 1 test, pass
```

In E1's test, 10 is card S, 11 is card M and 12 is card L. E17's figure is the makers started for S, so the mutant dispatched a second.

## Two more, for rows that hold at the base too

| Rows | Mutation in `src/scheduling/loop.mjs` | Result, by the same three runs |
|---|---|---|
| E11 | `awaits` drops `&& read.number > cards.get(number).reads` | killed: with the label removed before that read ends, the pull claims 10, not 13. As committed and reverted, 3 of 3 pass |
| E9, E16 | `claimed` takes 0, not the ordinal L2 read, as known | killed: E16's S is claimed again, and E9's S gets a second maker where its issue holds an older answer. As committed and reverted, 6 of 6 pass |

**E11's test first proved nothing about its pull.** At `f6caf53d` that first mutation survived. The pull S's freed slot fired had taken
both slots, so the pull under test had none free and could claim nothing. `44b5148d` takes card N off Ready for that pull, which leaves
a slot. A test that a pull does not claim a card has to show that the pull could claim one.

**One mutation reached no verdict.** With `ordinal <= before` made `ordinal < before`, a skip ends with no new answer. The run then
claimed S without end in the row E6 test, and the receipt stopped it at 900 s. It is no evidence that E6 fails on an assertion.

## A change that keeps every behaviour

One receipt replaced `const run = randomUUID();` in `src/cli/recording.mjs` with a run id that opens `run-`. It is `survived`: all 31
tests pass in each of its three runs. Every test in the file reads the events that carry the run id, and nothing fixes the id's form.

## Base and head

`npm run proof:diff -- test/answered-skip.test.mjs --timeout 900` ran 31 tests on each side: 0 fail at the head.

| At the base | Tests |
|---|---|
| fail on an assertion | E1, E2, E3, E4, E10, E11 with the label removed, E12, E13, E15, E18, E19 in each of its three columns, A1, A2, A3, A4 |
| pass | E5, E6, E16, E7, E8, E9, E11 with the label left on, E14, E17 |

The second row holds what a run must go on doing, so those tests guard it and prove nothing new. The card says so of E17.

## The text against the card

A script took the seven quoted blocks from the card's body, applied edits (a) to (e) to `ARCHITECTURE.md` at the merge base, requiring
each replaced text exactly once, and compared the result with the head, each run of white space read as one space:

```text
base + edits (a) to (e) == head, white space aside: True
```

`git diff bcb60693 -- test/` removes no line, since the only test file changed is new.

## A pinned line of source

`test/network-boundary.test.mjs` pins the text of the settle's escalation `return` in `src/workflow/transitions.mjs`. The first draft
changed that line, and 4 of the file's tests failed. What the forge holds now joins the answer on the line above, so the pinned line is
as it was and the test needed no edit.

## Host-tier run

`npm run test:host -- --test-concurrency=3` ran through the suite slot at `f6caf53d`, over 24 files that start `run`,
`once` or the loop, `test/escalation-loop-host.test.mjs` among them. `src/` is the same tree, `94833a67`, there and at `44b5148d`.

```text
ℹ tests 1043
ℹ pass 1043
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

A second run, at `44b5148d`, took 8 more files that import a changed module or the CLI: 435 tests, 404 pass, 0 fail, 31 skipped. The
skipped ones start a real provider session, which only an opt-in variable allows, so nothing here proves this change under one.

## Known limits

- The card accepts two, under "The known limit" and "A second limit".
- Where two pulls overlap and the run knows no ordinal, the later read can be answered first. An answer given between them then waits for
  the next invocation, within the first of those limits.
