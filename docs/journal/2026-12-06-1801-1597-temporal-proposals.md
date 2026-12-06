ABOUTME: Records card 1597's proposals for the Temporal re-platform, phase 1: the ARCHITECTURE.md delta, D40, D41, D28's rule 3 and the loop.mjs inventory.

# Temporal re-platform proposals

Card 1597 states done as its acceptance items. The architect made the card: the `ARCHITECTURE.md`
delta, the decisions and the pinned rows in the pull request's body. A subagent listed
`loop.mjs`'s functions and the tests that import the scheduler, and the architect checked its fates
against the delta.

The delta keeps the eight layers. The card and trigger workflows and the activities are L3's,
because carrying out L2's next actions for one claim is what `loop.mjs` does today, so no boundary
rule changes its vocabulary. L0 gains one adapter for the Service, and boundary rule 2 gains the
data rule as a table.

Three placements were the architect's own call, and each carries what would reverse it:

- The release check runs at every start of `run` and `once`, not as a command. A release already
  redoes each dispatch in flight, so a replay that passes costs nothing, and the owner's release
  keeps its three launchd steps.
- A dispatch heartbeats on its own timer, with the worker's throttle at the smallest admitted
  interval, so a live interval change needs no worker restart.
- The redo causes are `heartbeat`, `failure`, `release` and `cancel`. A killed `run` and a host
  asleep both show as `heartbeat`, because both reach the Service as a lapsed heartbeat.

Reading the requirements against the delta found three rows the card's table does not list:
`R-SAFE-2`, which allows no network call but through the owner's tools; `R-STATE-4`, whose list of
what Rigger persists leaves out a claim's history; and `R-SCHED-37`, which cites `R-SCHED-36`. The
pull request pins a successor or an edit for each, for the owner to take or leave.

`D10` is superseded by `D41` rule 8, because a claim's run continues across a restart of `run`,
which `D10`'s first rule forbade. `R-STATE-2` still cites `D10`, and the retired heading keeps that
citation resolving until #1602 edits the row's `from` column.
