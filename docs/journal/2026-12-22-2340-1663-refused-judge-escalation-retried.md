ABOUTME: Card #1663 makes a judge-failure escalation whose write the forge refused escalate again, not dispatch the judge again.

# A refused judge-failure escalation was forgiven by its own record

[Card #1663](https://github.com/williacj/rigger/issues/1663) fixes a judge-failure escalation that
was lost. L2 records `review.escalate` before it posts the comment. `settledJudge` treats any
recorded `review.escalate` as the point where it starts counting a judge's failures again. So when
the forge refused the comment, the next invocation found no failures to count, dispatched the
judge again and never retried the escalation.

L2 now reads a Review card's events at the pull. Suppose the newest `review.escalate` is a
judge-failure escalation and the record holds no `transition` with cause `escalated` after it.
Then the card is escalated again, with the same category and reason, before any judge is
dispatched or any merge is tried. The record's `transition` is what tells an unfinished
escalation from one the owner answered by moving the card back to Review. The board alone cannot
tell these apart, because both cases show the card in Review with no label.

The facts call already read the record for the owner's answers in v0's verbs. The judge harness
hands only L3 a record, so L3 now hands its record to the facts call at the pull, as it already
does at a judge's settle. Two snags came from the network boundary's name inventory. First, the
inventoried lines of `claiming` could not change, so `loop` wraps the facts call it was handed.
Second, the new answer names the pull request once, which needed one new inventory entry.

Recognising the escalation took three attempts, the last two prompted by review. A panel joins its judges'
reasons a line each. A role may hold a space. A maker may quote a judge-failure reason word for
word. So L2 now retries only a loop-raised escalation, one of whose lines opens as `settledJudge`
writes it for a role, head and digest the record holds two `judge.failed` events of.

The pinned probe, run with
`node --test --test-name-pattern='reviewer probe:' test/judge-dispatch.test.mjs`, at the merge base
`81709dd8` (its `src/` with this change's test file) failed:

```text
✖ reviewer probe: a fresh invocation retries the refused timeout escalation before dispatching again
  AssertionError [ERR_ASSERTION]: the retried escalation met the refusing forge again
    actual: undefined,
    expected: true,
ℹ tests 1
ℹ pass 0
ℹ fail 1
```

The same command at this change's head passed:

```text
✔ reviewer probe: a fresh invocation retries the refused timeout escalation before dispatching again
ℹ tests 1
ℹ pass 1
ℹ fail 0
```

Merging `main` conflicted only in `src/workflow/facts.mjs`: `main` added blocker reads and a `pulled` set to the facts call. The merge keeps both, and this change's per-card hand-over, renamed `handedAt`, now takes its forge facts through `main`'s `factsAt`.

A second merge of `main` conflicted only in the inventory of `test/network-boundary.test.mjs`: `main` replaced the judge-failure reason entry. The merge keeps that entry and this change's two, and the reason's opening, which recognition reads, is unchanged.

A third merge of `main` brought in the installed-plan test fix (#1938) that CI's full host run needed. It merged without conflict.
