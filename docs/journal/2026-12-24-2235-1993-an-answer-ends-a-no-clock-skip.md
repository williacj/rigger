ABOUTME: Card 1993: an owner's answer ends a no-clock run's skip. The mutation receipts, the base and head comparison, the text check
and the host run.

# An answer ends a no-clock run's skip

Built against acceptance digest `9419c464157cbd3452d9bad6a17c0cfe80b883c33a88a435e614f600e49fb122`, 18 items. The merge base is
`bcb60693`, and each receipt below ran at `0a0c6104`. The commits after it change this entry alone.

## The three mutations the card asks for

`npm run mutation:receipt -- --test test/answered-skip.test.mjs --count 1 --timeout 600`, with the source, anchor, replacement and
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

## An older pull could claim S after a newer one ended its skip

Both judges found this at `c9fac969`. Two pulls overlap: the older begins its board read before S escalates, the newer after. The newer
read the answer and removed the skip. The older read, answered after that, found no skip and claimed S from the board as it was before the
escalation. The guard on a read's number said which pull may *end* a skip, not which may claim the card.

The invariant is that no pull claims S from a board read begun before S's latest setting aside. While S is set aside, the skip holds it.
As the skip ends, every such read still in flight is now marked to pass S over, so nothing of S outlives its skip. The test "E11 orders"
runs these orders, with the older pull always left a free slot:

| Order | With the mark removed |
|---|---|
| the newer pull has ended the skip and is still deciding as the older read is answered | the older pull claims S |
| the older read is answered before the escalation, and its pull goes on once the newer has ended the skip | still passes: S was claimed as that read ended, which already rules S out |
| the newer pull has ended the skip and gone, with no slot for S | the older pull claims S |
| the older read began after S's first escalation and before its second | the older pull claims S |

The case "E11" already covers an older read answered before any pull has ended the skip.

**Two pulls that both began after the setting aside, where the run knows no ordinal, are not covered.** Each reads the board after the
escalation, so the invariant holds. If the read that shows the answer is answered first, its ordinal is the first the run learns, and the
answer waits for the next invocation. That is the card's first accepted limit, word for word: the answer came before that read.

**The class: a skip is removed while a read begun before the setting aside is in flight.** `rg -n "cards\.delete\(" src/scheduling/loop.mjs`
finds two places. Line 152 is this fix. Line 124, in `done`, ends a clock-held run's skip where the board shows the card moved, and marks
no older read. By reading, an older pull of a clock-held run could claim the card the same way; no test here shows it. It is on `main`
already, and the card leaves clock-held runs as they are, so it is named on #1993 and not changed.

## Rows, for the judges' other two findings

- **E10** now starts from the pull-time escalation E1 names. S's maker first starts at the third pull, and its work escalates S again.
- **E13** read only the order of the claims, so one pull overfilling the slot looked like two. Each one-slot row now also shows that its
  first claims came one to a pull, at successive pulls. The class is a one-slot test that infers a later pull from the order of claims
  alone. `rg -n "claimsFirst\(world" test` finds the helper and 11 uses, all in one file, and each now has that check where N is 1.

## Five more, for the overlap and for rows that hold at the base too

| Rows | Mutation in `src/scheduling/loop.mjs` | Result, by the same three runs |
|---|---|---|
| E11 | `awaits` drops `&& read.number > cards.get(number).reads` | killed: with the label removed before that read ends, the pull claims 10, not 13. As committed and reverted, 3 of 3 pass |
| E11 orders | the line that has a marked read pass the card over is removed | killed: three of the four orders claim 10 where the test wants 12. As committed and reverted, 5 of 5 pass |
| E13 | an answered card is claimed past N | killed: the claims' pulls are 1, 2, 3, 3, not 1, 2, 3, 4. As committed and reverted, it passes |
| E10 | an ordinal above 1 ends no skip | killed: the sixth claim is 14, not 10. As committed and reverted, it passes |
| E9, E16 | `claimed` takes 0, not the ordinal L2 read, as known | killed: E16's S is claimed again, and E9's S gets a second maker where its issue holds an older answer. As committed and reverted, 6 of 6 pass |

**E11's test first proved nothing about its pull.** At `f6caf53d` that first mutation survived. The pull S's freed slot fired had taken
both slots, so the pull under test had none free and could claim nothing. `44b5148d` takes card N off Ready for that pull, which leaves
a slot. A test that a pull does not claim a card has to show that the pull could claim one.

**One mutation reached no verdict, at `f6caf53d`.** With `ordinal <= before` made `ordinal < before`, a skip ends with no new answer. The run then
claimed S without end in the row E6 test, and the receipt stopped it at 900 s. It is no evidence that E6 fails on an assertion. Both
judges bounded that mutation to once a card, and E6 then failed on one.

## A change that keeps every behaviour

One receipt replaced `const run = randomUUID();` in `src/cli/recording.mjs` with a run id that opens `run-`. It is `survived`: all 36
tests pass in each of its three runs. Every test in the file reads the events that carry the run id, and nothing fixes the id's form.

## Base and head

`npm run proof:diff -- test/answered-skip.test.mjs --timeout 600` ran 36 tests on each side: 0 fail at the head.

| At the base | Tests |
|---|---|
| fail on an assertion | E1, E2, E3, E4, E10, E11 with the label removed, each order of E11 orders, E12, E13, E15, E18, E19 in each of its three columns, A1, A2, A3, A4 |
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

`npm run test:host` ran at `0a0c6104` on a second test host, through its suite slot, and exited 0. It took 32 files: 24 that start `run`,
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
- Where two pulls overlap and the run knows no ordinal, the later read can be answered first. "An older pull could claim S" above says why
  the first of those limits still covers it.
