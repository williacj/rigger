<!-- ABOUTME: Why a judge-dispatch test counted one judge's later reads, and the evidence for its repair. -->

# Either judge can start first

L3 starts a card's judges at once, in no fixed order, and reads the issue
and the pull request's comments after a judge's dispatch ends. A window of
reads that ends at one named judge's dispatch therefore takes those in
whenever the other judge starts and ends first. End it at whichever
judge's dispatch is first.

Route: branch `rigger-2225`; kind `change`; maker `engineer` (claude);
judges `reviewer` and `architect` (codex).

## Tests added

Each holds one judge's directory back until the other judge's dispatch has
ended and the comments were read after it, then runs the named test's
assertions. Before the window changed, the architect-first test failed with
`readIssue 3` and a second `readComments 1003`, as the CI run did.

| Test, by judge that ends first | Defect it alone catches |
|---|---|
| architect | the window ends at the reviewer's dispatch |
| reviewer | the window ends at the architect's dispatch |

## Receipts at ba857f48d0c082b9427e3cd26e29421a70d6c0c5

Each is `npm run --silent mutation:receipt -- --count 1`, with
`--test test/judge-dispatch.test.mjs`,
`--test-name-pattern 'in that case, (the fake forge|where the)'` and the
source, anchor and replacement below. Each found its anchor once, exited 0
unmutated and restored, ran three tests in each phase and left the source
clean.

| Source | Anchor | Replacement | Result |
|---|---|---|---|
| `src/workflow/facts.mjs` | `const { open, merged, closed } = await forCards([number], () => reads.readPullRequests(line));` | the anchor, then ` if (review && open.length === 1) await reads.readIssue(number);` | killed: all three tests, by assertion |
| `test/judge-dispatch.test.mjs` | `['reviewer', 'architect'].includes(each.fields.role)` | `each.fields.role === 'reviewer'` | killed: the architect-first test alone, by assertion |
| `test/judge-dispatch.test.mjs` | `['reviewer', 'architect'].includes(each.fields.role)` | `each.fields.role === 'architect'` | killed: the reviewer-first test alone, by assertion |
| `src/workflow/facts.mjs` | `reads.readMergeBase(pull.number), reads.readDiff(pull.number),` | `(async () => { await null; return reads.readMergeBase(pull.number); })(), reads.readDiff(pull.number),` | survived: all three tests pass |

The survived replacement changes the order in which the forge serves the
reads, which both added tests read and nothing fixes.

The first receipt is the one extra read. The named test, "in that case, the
fake forge reads only the settle's pull facts and moved card's acceptance
history before the judges' dispatch", failed with:

```text
Expected values to be strictly deep-equal:
+ actual - expected
... Skipped lines

  [
    [
      'readCheckStates',
      '4444444444444444444444444444444444444444'
    ],
...
    [
+     'readIssue',
+     3
+   ],
+   [
      'readIssueHistory',
      3
    ],
    [
      'readMergeBase',
```

## Fault class searches

The card's search, at the head, finds no line:

```sh
git grep -nE "'dispatch', \(each\) => each\.fields\.role === '(reviewer|architect)'" -- test
```

A wider search for other spellings:

```sh
git grep -nE "fields\.role|findIndex\([^;]*(reviewer|architect)" -- test
```

No line it finds ends a window of recorded reads at one named judge's
dispatch:

- `judge-dispatch.test.mjs`: the named window takes either judge; the
  `engineer` lookup is the maker's; `dispatchOf(role)` and the per-role
  `first` compare one judge's events, not reads; the `workspace.made` lookup
  is a make, and the `refuse` lines are sink refusals.
- `environment-retry.test.mjs:1893`: starts a window of events at the
  reviewer's dispatch, and reads no forge read. Its other hits are refusals.
- `description-answer`, `escalation-loop-host`, `failed-maker`,
  `hold-notice-loop`, `loop`, `mixed-judges`, `maker-world`, `scratch-ends`,
  `judge-world`, `loop-world` and `loop-pull`: record ids or roles, refuse
  appends, or hold a dispatch. None bounds a window of reads.
