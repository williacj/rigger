ABOUTME: Card 1922: a refusal names what the forge holds beside an owner's answer that could not be read. The cells, the cell the card left out, the mutations and the runs.

# A refusal names the forge's hold beside an unread answer

Built against acceptance digest `e8e13824290891dcb04008036f8eb9f5d40ec99a424136e57bb9011d49eb8358`, 10 items, from `main` at `410989a1`.
The code and its tests are commit `b90596eb`. The commit that adds this entry changes neither `src/` nor `test/`.

## What changed

`heldWhateverAnswered` (`src/workflow/next-action.mjs`) says why the forge's hold refuses a Ready or Coding card whatever the unread
answer says, and the refusal names it after the failed read. For a Coding card with one open pull request it asks `reviewAnswer` as if
every ruling came before the answer. A fault that must not merge is then continued, so row M6 names nothing of the line of work.

`src/workflow/judges.mjs` is in "Lands in" and is unchanged. A first version changed one line there. It failed four tests in
`test/network-boundary.test.mjs`, because their inventory quotes that line. Asking the question differently needed no change there.

Asking `reviewAnswer` records a `marker.read` event for each marker it reads. So `once` and `run` now record those events for a Coding
card with one open pull request whose answer could not be read, as they do for any other Coding card with one.

## The cell the card left out

The first full run of the cells found one that could not be met: row M1, a Ready card whose blockers could not be read. With the
blockers unread, `gated` turns the escalation into a refusal. `answerReading` (`src/workflow/facts.mjs`) reads the answer for a refusal
only where the text says the line of work is held, and the merged pull request's text does not say that. Rigger never makes the read,
so no failed read exists to name. The refusal already names the merged pull request and the line of work.

The card's author had checked the table by running `nextAction` with a failed answer handed in, which skips that step. The author took
the cell out of item 1. Items 5, 6 and 7 still cover it, and the tests run it for each of them.

## The cells

`test/unread-answer-refusal.test.mjs` builds one board of every cell:

- M1 to M4 in seven states: one merged with its branch deleted; two merged; one merged beside one open; one open; two open; the branch
  alone; the branch with a pull request closed without merging.
- Each of those as a Ready card a blocker holds, one no blocker holds, one whose blockers could not be read, and a blocked one with no
  acceptance. Rows M1, M3 and M4 also as a Coding card.
- M5 and M6 as every pair of two judges' markers, each in eleven forms, with the pair of sound ones both mergeable and conflicting.

The card's table and its sorting of markers give each cell's row. No production code does.

| Item | Test, by how its title opens |
|---|---|
| 1 | "where the owner's answer cannot be read, plan refuses each Ready or Coding card whose line of work refuses it" |
| 2 | "where the owner's answer cannot be read, plan refuses each Ready or Coding card the answer could let be worked" |
| 3, 4 | "where the owner's answer cannot be read, plan reports a blocked card as blocked beside its refusal" |
| 5, 6 | "a pull that cannot read the owner's answers dispatches no maker" |
| 7 | "the first later pull that reads the owner's answer" |

## Mutations

Each is one `npm run mutation:receipt` run at `b90596eb` against that test file. In each, the anchor was found once, 29 tests reported
before the mutation and with it, and the restored source passed. Every failure is a named test's
`AssertionError`, but for item 7's enclosing test, which fails because its subtests do.

| | Replaced in `next-action.mjs`, unless named | What it did | Status | Items whose test failed |
|---|---|---|---|---|
| K1 | `...(refusing === undefined ? [] : [refusing])` by `...[]` | the hold is never named | killed | 1 |
| K2 | `answered: { starts: {} } }` by `answered: undefined }` | a critical ruling's line of work is named | killed | 2 |
| K3 | the `open.length + merged.length === 0` guard removed | the branch alone is named | killed | 2 |
| K4 | `['ready', 'coding']` by `['ready']` | a Coding card's hold is not named | killed | 1 |
| K5 | the acceptance form's reason dropped from `everyReason` | a missing acceptance is not named | killed | 3, 4 |
| K6 | `blockedBy: holding` dropped from a refusal | the blocker is not reported | killed | 3, 4 |
| K7 | `forgeRefusal && escalation` by `false && escalation` | the hold is refused, never escalated | killed | 1, 3 and 4, 5 and 6, 7 |
| K8 | `facts.mjs`: a failed timeline read answers nothing | the failed read counts as no answer | killed | 1, 2, 3 and 4, 5 and 6, 7 |
| K9 | an unread answer let a Coding card with one open pull request be continued | card 139 was pulled | killed | 1, 2, 5 and 6 |
| S1 | "would not start from the beginning" by "would not begin again" | the same refusal in other words | survived | none |

S1 is the behaviour-preserving run for all five tests. The fact it changes is the refusal's wording, which nothing fixes.

`npm run proof:diff` at `b90596eb` exits 0. Item 1's test fails at the merge base and passes at the head. The other four pass at both:
they pin behaviour the card keeps, and K2, K3 and K5 to K9 show what each catches.

The defect each test catches: a hold left unnamed (item 1); a hold named where the card may yet be worked (item 2); a blocked card's
acceptance or blocker lost beside the failed read (items 3 and 4); a card pulled or escalated on an unread answer (items 5 and 6); a
hold never escalated once the answer is read (item 7).

## Host-tier run

Run at `b90596eb` through the suite slot, with exit 0. The one-minute load was 40.52 as it ended.

`npm run test:host -- test/once-host.test.mjs test/loop-host.test.mjs test/loop-pull-host.test.mjs test/escalation-loop-host.test.mjs test/maker-dispatch.test.mjs`

```text
ℹ tests 69
ℹ suites 0
ℹ pass 69
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

These are the files that drive a pull through `once` or the loop on a real host. The live-provider files were not run: this change
reaches no provider. At that commit `src/` is `63f897f7af261e4b51e7feb948d3f072c49012d0` and `test/` is
`0edaf2eab815f1df619a27eb612c7bbb7dde1148`, as `git rev-parse` gives them.

The commit hook ran the full deterministic suite on the same tree: 6221 tests, 6219 passed, 2 TODO, 0 failed. The full run at the head
is CI's `fast` job.
