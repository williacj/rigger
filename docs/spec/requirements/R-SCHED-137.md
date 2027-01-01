ABOUTME: Requirement R-SCHED-137 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-137 | Where the checks of a card waiting on them all pass while `rigger run` is up, Rigger merges the card no later than the bound after they passed. The bound is the run's interval plus one pull's reads of the board. A run's interval is the poll interval in force, or 60 seconds where the configuration declares none. Where the run's interval changes after the checks pass and before the bound has passed, the bound takes the larger of the two intervals. Its states are in `### R-SCHED-137 — How soon a card whose checks pass merges`. Withdraws R-SCHED-62. | the engine | the test suite | D40, D41 |

### R-SCHED-137 — How soon a card whose checks pass merges

The bound runs from the moment the card's checks have all passed, except where a row below moves its start.

| When the checks all pass | Where the bound runs from | Scope |
|---|---|---|
| the run holds no claim, and no row below applies | the checks passing | in |
| the run holds a claim | the end of the first of its claims to end after the checks pass | in |
| a read of the board fails | the next read of the board that succeeds | in |
| the run cannot reach the Temporal Service, then or later before the merge | as `R-SCHED-139` gives | in |
| the card carries the escalation label | the owner's removal of the label (`R-ESCALATE-11`) | in |
| the forge reads the pull request's mergeability as unknown | — | out: `R-SCHED-26` governs it |
| the forge reads the pull request as conflicting | — | out: `R-CONFLICT-1` governs it |
| admission is closed | — | out: `R-SCHED-3` governs it |
| a clock-held run keeps the card skipped | — | out: `R-SCHED-63` governs it |
| a run with no clock trigger declared set the card aside, the card carried the escalation label then or after, whoever added it, and the owner then removed the label | the run's first pull begun after the removal with admission open and a slot free | in |
| a run with no clock trigger declared set the card aside, and the card has carried no escalation label since | — | out: the card stays skipped for that run's life, and a later invocation reads it again |
| no run is up | — | out: nothing reads the board until the next invocation starts |
| the head or the acceptance changes after the checks pass | — | out: the verdicts are stale (`R-GATE-7`) |
| the forge refuses the merge | — | out: `R-RECORD-10` names why |
| a person merges the pull request | — | out: `R-WORK-35` governs it |
