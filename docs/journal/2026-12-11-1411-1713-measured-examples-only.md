ABOUTME: Records card 1713's round-3 fixes to `### R-SCHED-141`'s Examples, and the lesson: a binding Example names
only what a measurement observed, and refers to the report for the rest.

# Examples name only what was measured

#1713 superseded #1671 after PR #1709 reached the three-round cap. Round 3 accepted the outcome the owner ruled
([1671#issuecomment-7631064224](https://github.com/williacj/rigger/issues/1671#issuecomment-7631064224)), and
returned items 3, 7 and 9 on wording. The argument for the rows is in
`docs/journal/2026-12-11-0831-1671-one-off-runner-layouts-keep-the-unit-line.md`, kept under its first name.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull request and that
pull request merges (`docs/spec/requirements.md`, preamble).

## What round 3 found, and the fix

| Finding | Fix at the head |
|---|---|
| Row 7 named a `yarn dlx` `rigger` "where its path through the zip archive resolves". The report measured that resolution inside Yarn's process, and left the `package.json` read after it unmeasured, so such a program could meet row 3 instead | Row 7 names no `yarn dlx` case. Row 2 names YW 0042's path read outside the run's process, which the report measured. The unmeasured case meets whatever row the conditions give |
| Row 2 restated the report's archive kind and its cleanup after exit | Row 2 refers to the layout the report measured, and states neither fact |
| The journal called the pnpm entry that survived a rerun "unexpired". Entry 0028 forced the age to 0, so that entry had expired; it survived the rerun and the prune removed it | The journal states the forced setting and both observed file states |
| The journal's header named `### R-SCHED-122` as deciding the layouts | The header names `### R-SCHED-141`, which replaces it |

## The lesson

An Examples cell binds as its row does, so it is a claim about Rigger, not a summary of the evidence. Each Example
has to satisfy its row's condition on measured facts alone. Where a measurement stops short of a condition, as
YW's measured real-path read did before the unmeasured `package.json` read, the Example stops there too, and the rows' conditions decide the rest. A fact the
report owns, such as what a runner leaves after exit, is referred to and never restated.
