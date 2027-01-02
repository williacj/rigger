ABOUTME: Requirement R-SCHED-136 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-136 | While a declared clock trigger keeps `rigger run` up and that run holds no claim, Rigger pulls a card in Ready no later than the bound after the card's start. A card's start is the later of when it enters Ready and when `R-SCHED-63` last ended a skip of it. The bound is the poll interval in force, plus one pull's reads of the board. A poll whose reads fail claims nothing, and the bound then runs from the next poll whose reads succeed. `R-SCHED-139` gives the bound through an outage of the Temporal Service. Where the poll interval in force changes after a card's start and before its bound has passed, the bound takes the larger of the two intervals. The cards it binds are in `### R-SCHED-136 — The Ready cards a clock-held run pulls`. Withdraws R-SCHED-29. | the engine | the test suite | D40, D41 |

### R-SCHED-136 — The Ready cards a clock-held run pulls

Each row of this table is one state of the card and of the run. A card is in scope only where its
state matches the in-scope row at every moment from its start under `R-SCHED-136` until its bound
ends. A state matching an out-of-scope row at any moment in that span takes the card out of scope.

| A pull would claim the card | `R-SCHED-63` keeps the card skipped | Admission | A slot | Scope |
|---|---|---|---|---|
| yes | no | open | free | in |
| no | any | any | any | out: `R-CARD-7`, `R-SCHED-11`, `R-SCHED-12` and `R-SCHED-27` govern it |
| yes | yes | any | any | out: `R-SCHED-63` governs it |
| yes | no | closed | any | out: `R-SCHED-3` governs it |
| yes | no | open | none free | out |
