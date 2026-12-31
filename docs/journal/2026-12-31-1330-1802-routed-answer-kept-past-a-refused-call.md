<!-- ABOUTME: Card 1802's journal: a routed role's answer kept for the owner where the forge refuses a comments read, the owner's comment or the board move, with the cells tried, the tests changed, the receipts and D45's times. -->

# #1802 — a routed role's answer reaches the owner though the forge refuses a call

Route: branch `rigger-1802`, the topic rule `rigger-{number}` in `rigger.config.mjs`; kind `change`;
finished by hand after the sixth round, under PV-K129. The kind's judges are `reviewer` and
`architect`, on `codex`. Built against acceptance digest
`887a0a875656c6b57ee1f513269ad23623d54f88f7f272ba926b4d85118f1629`, 19 items. This closes the class of
the sixth round's blockers on item 13, now also items 14 and 15.

## The change

1. **Unread comments.** In `roleSettled`, issue comments the forge will not serve send the card to the
   owner as `ambiguous`, whatever the role's exit. The reason gives the exit and the failed read. A read
   whose record the sink refused still fails the settle (`R-RECORD-9`). This replaces what the entry of
   12:10 left alone.
2. **An unfinished escalation in Review.** `ownerEscalation` records `route`, the role L2 had routed the
   escalation to. `pendingEscalation` retries a Review escalation that names one, and the retry carries it,
   so a second refusal does not lose it.

`ARCHITECTURE.md` holds the card's texts 1 to 16, compared after folding whitespace. No other authored
document changed.

Budget, from `npm run budget:package`: the package is 15,804 lines against 15,830. Its per-file lines put
L2 at 2,417 against 2,420, counting `src/workflow/` without `gate.mjs`, and L3 at 3,288 against 3,300.

## The tests

| Test | Defect it catches |
|---|---|
| `judge-dispatch`, "for each cause a role that ended while its card's issue comments cannot be read …" | Item 14's six cells. The settle fails, so the exit and any note never reach the owner and the maker or judge runs again; or the reason leaves out the role, its exit or the failed read. |
| `judge-dispatch`, "a judge's two failures sent to a role, the comment to the owner or the board move then refused once or twice …" | Item 15's eight cells, each also refused twice. The next start drops the escalation and dispatches the judge, or changes its category or reason. |
| `judge-dispatch`, "an escalation that followed a role's visit, finished and then answered …" | A finished escalation is raised again for ever, because its `route` stays in the record. |
| `escalation-role`, "a role's settle fails where the event sink refused …" | The new path goes on past a refused record. |

The first two failed in every cell before the change, and the first passed with change 1 alone.
The test of a refused routing comment now also checks that its retry names no `route`.

**Tests changed under `D33` rule 3.** Each passed before this change and failed at it, because each gave
the role a non-zero exit and expected a failed comments read to fail its settle.

- **#2109's A2, the settle after each hold.** It now expects the escalation where the forge refuses either
  read, and a refused record of either read to fail the settle.
- **#2109's A2, the worker's log.** It still proves `R-RECORD-9`: a refused record of either read stands
  in for the refused read, and the log still names both `admission.close` and that read.
- **#2109's live R1, the failed comments read.** The run now returns and the card goes to the owner with
  both facts in the reason. The hold and its notice are asserted as before.

An escalation a maker raised passes through the same settle. Its tests in `escalation-role` and rows H1
to H7 in `judge-dispatch` are unchanged but for the one above, and still pass.

## Cells tried and not kept

Three throwaway tables over the same worlds, each run then removed. Every cell ended with the card in
Owner and labelled, with the category and reason it was owed, and no maker or judge dispatched before the
owner answered.

- **The older loop, 144 cells:** each cause, the four role endings, the comment, move or label refused one
  to three times, with the comments readable and not. After the owner's answer nothing was escalated again.
- **The older loop, 40 cells:** ten mixed orders of those three refusals over the four endings, in Review.
- **The card workflow, 32 cells:** each cause, a note or an exit of 7, either read refused, then no write,
  the comment, the move or the label refused once.

## Mutation receipts

By `npm run mutation:receipt` at `0d40c16a`, each anchor found once. Each killed receipt's failures
were assertions, beside the parent tests that hold them. Counts and exits are original, mutant, restored.
"The refusal" is `said.status === 'rejected' && said.reason?.code === EVENT_REFUSED` in
`src/workflow/transitions.mjs`. "The Review line" is `retry.route === undefined ? undefined : { retry }`
in `src/workflow/escalation.mjs`.

| Id | Anchor → replacement | Test | Status | Counts | Exits |
|---|---|---|---|---|---|
| C1 | the refusal → `said.status === 'rejected'` | `judge-dispatch`, item 14 | killed | 7, 7, 7 | 0, 1, 0 |
| C2 | as C1 | `activities`, A2 after each hold | killed | 1, 1, 1 | 0, 1, 0 |
| L1 | as C1 | `card-workflow-host`, R1 | killed | 7, 7, 7 | 0, 1, 0 |
| C3 | the refusal → `false` | `escalation-role`, the refused records | killed | 1, 1, 1 | 0, 1, 0 |
| C4 | the refusal → `false` | `activities`, A2 on the log | killed | 1, 1, 1 | 0, 1, 0 |
| C5 | `exited ${outcome.value.exit}, and its card` → `ended, and its card` | `judge-dispatch`, item 14 | killed | 7, 7, 7 | 0, 1, 0 |
| D1 | the Review line → `undefined` | `judge-dispatch`, item 15 | killed | 17, 17, 17 | 0, 1, 0 |
| D2 | `route` out of `REPEATED` | `judge-dispatch`, item 15 | killed | 17, 17, 17 | 0, 1, 0 |
| D3 | `route` out of what `recordEscalation` keeps | `judge-dispatch`, item 15 | killed | 17, 17, 17 | 0, 1, 0 |
| D4 | the Review line → `{ retry }` | `judge-dispatch`, #1663's row I | killed | 5, 5, 5 | 0, 1, 0 |
| D5 | `{ retry, labelUnread: true }` → `{ retry }` | `judge-dispatch`, the answered escalation | killed | 1, 1, 1 | 0, 1, 0 |
| D6 | every retry given `route: 'pm'` | `judge-dispatch`, the refused routing comment | killed | 3, 3, 3 | 0, 1, 0 |
| S1 | `the forge holds more than one open` → `the forge has more than one open`, in the maker's settle | `judge-dispatch`, items 14 and 15 and the answered one | survived | 25, 25, 25 | 0, 0, 0 |
| S2 | as S1 | `activities`, both A2 | survived | 2, 2, 2 | 0, 0, 0 |
| S3 | as S1 | `escalation-role`, the refused records | survived | 1, 1, 1 | 0, 0, 0 |

C1, C2 and L1 put the first fault back, and D1 the second. D2 fails only where the write is refused
twice, and in the check on `route`. S1 to S3 reword a maker's reason none of these tests reaches.

## `proof:diff`

Base `d2efe5bb`, head `0d40c16a`, by `npm run proof:diff`.

- **`activities`:** A2 after each hold `proves`. A2 on the log passes at the base, as it keeps a proof.
- **`escalation-role`:** the refused records pass at the base, as they guard what must not change. C3
  shows what the test catches.
- **`judge-dispatch`:** no verdict for any test, because the file holds a skipped or todo test. C1, C5 and
  D1 to D6, and the failures seen before the change, stand in its place.

## `D45` rule 3.5's record, the times again

The live R1 case changed, so `test/card-workflow-host.test.mjs` was timed again as in the entry of 16:50:
the macOS host (macOS 27.2.1, arm64, Node 26), the host's one suite slot, base and head alternating, the
runner's `duration_ms`.

| Ref | First run | Second run | Result |
|---|---|---|---|
| base `d2efe5bb` | 122.0 s | 119.1 s | exit 0, 83 of 83 pass, both times |
| head `0d40c16a` | 133.8 s | 132.7 s | exit 0, 85 of 85 pass, both times |

E10 and E11, and E13, still add about 12 s. What that entry says of their layer, need and sharing
stands. R1's case is #2109's own execution and starts no run it did not start before.

## The search for the same fault

`git grep -n "pullRequestsFrom(\|readIssueComments(\|ownerEscalation(" -- src`, each hit read.

- **`roleSettled`:** both reads now keep the role's answer.
- **`routed`:** its failed read already sent the card to the owner, and that escalation now names `route`.
- **`settled`:** a maker's own note is still lost where its pull requests cannot be read. "Not in this
  card" names it.
- **`ownerEscalation`'s two calls with no destination,** a refused merge and a maker that changed only the
  description: no role was named, so they record no `route`.
- **`facts.mjs`:** holds no role's answer.

"Not in this card" also names the next start after a refused event record. Neither gap was built.
