ABOUTME: Card 1993: an owner's answer ends a no-clock run's skip. The mutation receipts, the base and head comparison, the text check
and the host run.

# An answer ends a no-clock run's skip

Built against acceptance digest `9419c464157cbd3452d9bad6a17c0cfe80b883c33a88a435e614f600e49fb122`, 18 items. Each receipt, comparison
and host run below was made at `a4f3c8d4`, whose merge base is `bcb60693`. `651f5d72` then merged `main` at `3008433e`, which touches none
of this card's four source files or two test files. The commits after it change this entry
and one comment line in `test/set-aside-memory.test.mjs`.

## The three mutations the card asks for

`npm run mutation:receipt -- --test test/answered-skip.test.mjs --count 1 --timeout 600`, with the source, anchor, replacement and
`--test-name-pattern` each row gives. Each anchor was found once. Each receipt ran the named test three times: as committed, mutated,
and with the mutation reverted. The file's hash after the revert equalled its hash before, and `git status` for it was clean.

| Row | Source and pattern | Mutation | What the mutant does |
|---|---|---|---|
| E1 | `src/scheduling/loop.mjs`, `^E1:` | `if (ordinal <= entry.known) return false;` becomes `return false;` | an answered card stays skipped for the run's life |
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

## A pull claims S only on its own evidence

Two rounds of judging found two faults of one class: **a pull acts on a skip that another pull ended.** The skip was one record that every
pull shared, so once any pull removed it, nothing told the others to keep off S.

- **Round 1, at `c9fac969`.** An older pull, whose board read began before S escalated, claimed S after a newer pull had ended the skip.
- **Round 2, at `ba065d0c`.** Both pulls began after S was set aside. One failed to read S's timeline and refused S. The other read the answer
  and ended the skip, and then the first claimed S.

The first fix marked the older reads as the skip ended, so it closed one order only. The architect then ruled the invariant that this
change builds: in a no-clock run, a pull may offer or claim a card set aside when its read began, or during it, only where its own timeline
read, from a board read begun after the latest setting aside, shows an answer above the one the run knew when it set the card aside.

So each board read now holds cards of its own. It holds every card set aside as it begins, and every card set aside while it is in flight.
Only that pull's own read of a new answer lifts a hold, and nothing lifts one put on during the read. The mark of the first fix is gone.
A simpler rule, that the pull ending a skip makes every other pull pass S over, was tried and not kept: a second pull that read the answer
too would leave S for lower-ranked work, against `R-SCHED-65`.

Every case leaves the pull under test a slot for S. "At `ba065d0c`" is this file's tests on that head's `loop.mjs`.

| Test | Order | At `ba065d0c` |
|---|---|---|
| E15 orders | the older pull's read fails, and it refuses S, before the newer ends the skip | passes |
| E15 orders | the newer ends the skip once the older's read has failed, before it refuses S | the older claims S |
| E15 orders | the newer ends the skip before the older's read fails, with one card waiting and with two | the older claims S |
| E15 orders | the older ends the skip before the newer's read fails, with one card waiting and with two | the newer claims S |
| E15 orders | the older's timeline read was answered before the removal, and the newer ends the skip | the older claims S |
| E1 orders | both read the answer, and the one that ended the skip is still deciding, for each of the two | passes |
| E1 orders | both read the answer, and the next read of S by the one that ended the skip fails | passes |
| E1 once | a pull reads the answer after S's judge has already run for it | passes |
| E11 orders | the four orders of an older pull whose read began before S's latest escalation | passes |

The rows that pass there are guards. "E1 orders" catches the rule that is too strict, and "E1 once" a second pull that forgets the actions
begun since the answer.

**One line has no test.** A pull that claims S also carries the ordinal it read into the one the run knows. It matters only where a person
labels and answers S again between two pulls' reads, and S is then set aside before any maker or judge starts. The run would otherwise use
that second answer up a second time. A receipt that drops it, over the whole file, is `survived`.

**Two pulls that both began after the setting aside, where the run knows no ordinal.** The first ordinal read lifts no hold, so if the read
that shows the answer is answered first, the answer waits for the next invocation. That is the card's first accepted limit.

**The class search.** `rg -n "cards\.(get|has|delete|set)\(" src/scheduling/loop.mjs` finds each use of the shared record:

| Hit | What it is |
|---|---|
| lines 128 and 129, in `done` | a clock-held run's skip, ended where the board shows the card moved |
| lines 164 and 166, in `answered` | the shared skip, ended once for one setting aside. Each other pull keeps its own hold |
| line 182, in `add` | the setting aside, which now puts the hold on each read in flight |
| line 197, in `skips` | asked only after the read's own holds |

**A clock-held run had the first fault too, on `main` already.** An older pull could claim a card in its free slot once another pull had
seen the card moved back to Ready and ended the skip. `ARCHITECTURE.md`'s table forbids it: a read begun before the setting aside holds the
skip, whatever column it shows. A setting aside now marks each read in flight whatever the run's kind, so the same line closes it. "S1 with
the skip ended by another pull" in `test/set-aside-memory.test.mjs` shows it, and fails at the merge base and at `ba065d0c`. A clock-held
read begins holding nothing, so nothing else about such a run changes.

## Rows, for the judges' other two findings

- **E10** now starts from the pull-time escalation E1 names. S's maker first starts at the third pull, and its work escalates S again.
- **E13** read only the order of the claims, so one pull overfilling the slot looked like two. Each one-slot row now also shows that its
  first claims came one to a pull, at successive pulls. The class is a one-slot test that infers a later pull from the order of claims
  alone. `rg -n "claimsFirst\(world" test` finds the helper and 11 uses, all in one file, and each now has that check where N is 1.

## The other receipts

Each is a mutation of `src/scheduling/loop.mjs`, killed on an assertion, and passed as committed and reverted.

| Rows | Mutation | What the mutant does |
|---|---|---|
| E11 | `awaits` drops `&& read.number > read.holds.get(number).reads` | with the label removed before that read ends, the pull claims 10, not 13 |
| E11 orders | a setting aside puts no hold on the reads in flight | three of the four orders claim 10 where the test wants 12 |
| S1 with the skip ended by another pull | the same | the older pull claims card 12, so it is pulled twice, not once |
| E15 orders | a new answer lifts every pull's hold | every order but the first claims 10 again, not 13 alone |
| E1 orders | an answer is compared with the ordinal the run knows now, not the one it knew at the setting aside | all three: the second pull never claims 10 |
| E1 once | every pull that reads the answer forgets the begun actions | S's judge runs twice, not once |
| E13 | an answered card is claimed past N | the claims' pulls are 1, 2, 3, 3, not 1, 2, 3, 4 |
| E10 | an ordinal above 1 ends no skip | the sixth claim is 14, not 10 |
| E9, E16 | `claimed` takes 0, not the ordinal L2 read, as known | E16's S is claimed again, and E9's S gets a second maker where its issue holds an older answer |

**E11's test first proved nothing about its pull.** At `f6caf53d` that first mutation survived. The pull S's freed slot fired had taken
both slots, so the pull under test had none free and could claim nothing. `44b5148d` takes card N off Ready for that pull, which leaves
a slot. A test that a pull does not claim a card has to show that the pull could claim one.

**One mutation reached no verdict, at `f6caf53d`.** With `ordinal <= before` made `ordinal < before`, a skip ends with no new answer. The run then
claimed S without end in the row E6 test, and the receipt stopped it at 900 s. It is no evidence that E6 fails on an assertion. Both
judges bounded that mutation to once a card, and E6 then failed on one.

## A change that keeps every behaviour

One receipt replaced `const run = randomUUID();` in `src/cli/recording.mjs` with a run id that opens `run-`. It is `survived`: all 49
tests pass in each of its three runs. Every test in the file reads the events that carry the run id, and nothing fixes the id's form.
For the test added to `test/set-aside-memory.test.mjs`, `const lineStops = new Map();` became `new Map([])` in `loop.mjs`: also `survived`.

## Base and head

`npm run proof:diff -- test/answered-skip.test.mjs --timeout 600` ran 49 tests on each side: 0 fail at the head.
The same command on `test/set-aside-memory.test.mjs` ran 182, and 0 fail at the head. At the base only the added test fails.

| At the base | Tests |
|---|---|
| fail on an assertion | E1, E2, E3, E4, E10, E11 with the label removed, each order of E1 orders, E11 orders and E15 orders, E1 once, E12, E13, E15, E18, E19 in each of its three columns, A1, A2, A3, A4 |
| pass | E5, E6, E16, E7, E8, E9, E11 with the label left on, E14, E17 |

The second row holds what a run must go on doing, so those tests guard it and prove nothing new. The card says so of E17.

## The text against the card

A script took the seven quoted blocks from the card's body, applied edits (a) to (e) to `ARCHITECTURE.md` at the merge base, requiring
each replaced text exactly once, and compared the result with the head, each run of white space read as one space:

```text
base + edits (a) to (e) == head, white space aside: True
```

It answers the same against `3008433e`, after the merge.

`git diff --numstat bcb60693 -- test/` counts no removed line: one file is new, and the other gains one test at its end.

## A pinned line of source

`test/network-boundary.test.mjs` pins the text of the settle's escalation `return` in `src/workflow/transitions.mjs`. The first draft
changed that line, and 4 of the file's tests failed. What the forge holds now joins the answer on the line above, so the pinned line is
as it was and the test needed no edit.

## Host-tier run

`npm run test:host` ran at `a4f3c8d4` through the suite slot, and exited 0. It took 32 files: 24 that start `run`,
`once` or the loop, `test/escalation-loop-host.test.mjs` among them, and 8 more that import a changed module or the CLI.

```text
ℹ tests 1478
ℹ pass 1447
ℹ fail 0
ℹ cancelled 0
ℹ skipped 31
```

The skipped tests start a real provider session, which only an opt-in variable allows, so nothing here proves this change under one.

## Known limits

- The card accepts two, under "The known limit" and "A second limit".
- Where two pulls overlap and the run knows no ordinal, the later read can be answered first. "A pull claims S only on its own evidence" says
  why the first of those limits still covers it.
- A pull whose board read began before another pull claimed S can still read S's timeline, and print a refusal where that read fails. It cannot
  claim S, so this costs one read and one line.
