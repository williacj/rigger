<!-- ABOUTME: Journal for card #2089, slice 5a2: what keeping a panel's escalation, a decided hold and a routed role's usage-limit hold through a failure beside each taught. -->

# #2089: a panel keeps its decision through a failure beside it

## Branch and route

- Branch `rigger-2089`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names.
- Kind `change`, no `maker:codex` label: the maker is `engineer` on `claude`, so the change kind's
  judges are `reviewer` and `architect`, each on `codex`.

## The panel asks L2 before it reports anything

`panel()` in `src/scheduling/workflows.mjs` awaited the hold notice and threw a rejected peer
before it asked L2 for the panel decision. An escalation L2 had already answered for another
judge was lost, and no event was left for a later claim to retry it. Under the architect's ruling
on this card the workflow now asks `decide` once every try has settled, writes an escalation, then
the hold notice, and only then throws the first failure it kept: a peer's rejection, a failed
decision, a failed escalation write or a failed notice, a cancellation first, all ahead of the
start-to-close failure. L2 still makes the decision; the workflow only sets the order.

## A refused record no longer leaves a decided hold open

`decide` recorded `decide.answered` and closed admission after it. Where the sink refused the
record, L2 had already recorded `attempt.decided` as hold, but admission stayed open.
`answeredHolding` closes admission in a `finally` around the record, for `decide`'s hold and for
the panel's. The search for the class covered every admission close in
`src/scheduling/activities.mjs`; `unmadeJudge`'s close is not an instance, because L2's own halt
there means no hold was recorded.

## A routed role's usage limit closes admission in its settle

`settleRole` now hands the outcome to L2's `usageLimitAnswer` first, and `closed` writes
`limitReason`'s reason for such a hold, naming the provider and the reset time. The settle then
goes on, so the card still reaches the owner as row E5 has it. The same hold is missing from
`settleMaker` and `settleJudge`; ruling 5 gives that to a later card, which extends `limitHeld`.

## The world now records each forge call whole

`test/workers-world.mjs` kept only a call's first four arguments, so row C could count the refused
retry's POST but never read what it posted (`R-CARD-44`). The recorder now keeps the call's body.
Its search, the forge-call recorders in that file, has one hit, line 78, now fixed.

## The defect each added test catches

| Test | Defect it catches |
|---|---|
| P1 to P3, P1 | A rejected peer ends the run before the second failure's escalation is written; a later claim then dispatches the judge again. |
| P1 to P3, P2 | The same, where the second failure is a heartbeat timeout the Service reports. |
| P1 to P3, P3 | The same, where it is a start-to-close timeout and the peer's `judge.failed` is refused, so the start-to-close failure must still come after the escalation. |
| H1 and H2, H1 | A failed hold notice ends the run before another judge's directory refusal escalates. |
| H1 and H2, H2 | A refused `decide.answered` leaves L2's decided hold without admission closed. |
| R1 | A routed role stopped at its provider's usage limit leaves admission open. |
| #1663 row C, its added lines | The refused retry posts a body other than the escalation's category and reason. |

P2 and P3 share P1's fix but not its route: each reaches the panel through `dispatched`'s timeout
settle rather than an ordinary return, which P1 does not exercise.

## Test lines changed under the card's grants

- `test/workers-world.mjs:78`, the forge-call recorder, keeps the whole call.
- `test/workers-process.mjs`, the event-refusal matcher, also matches a rule's `action`, and the
  role double gains a branch for a role whose `<role>.limited` file the test wrote. That branch
  prints Claude Code's `rate_limit_event` refusing the session, as card #2005 recorded it and
  `test/usage-limit.test.mjs` holds it, exits 1, and is read with the provider adapter's own
  `usageLimit`. Two lines of the fixture's option list document both.
- Row C's subtest in `test/card-workflow-host.test.mjs` gains lines and changes none.
