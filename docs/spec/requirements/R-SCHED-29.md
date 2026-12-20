ABOUTME: Requirement R-SCHED-29 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-29 | While a declared clock trigger keeps `rigger run` up and that run holds no claim, Rigger pulls a card in Ready no later than the bound after the card's start. A card's start is the later of when it enters Ready and when `R-SCHED-63` last ended a skip of it. The bound is the poll interval the consumer declares, plus one pull's reads of the board. A poll whose reads fail claims nothing, and the bound then runs from the next poll whose reads succeed. The cards it binds are in `### R-SCHED-29 — The Ready cards a clock-held run pulls`. | the engine | the test suite | |

### R-SCHED-29 — The Ready cards a clock-held run pulls

Each row of this table is one state of the card and of the run. A card is in scope only where its
state matches the in-scope row at every moment from its start under `R-SCHED-29` until its bound
ends. A state matching an out-of-scope row at any moment in that span takes the card out of scope.

| A pull would claim the card | `R-SCHED-63` keeps the card skipped | Admission | A slot | Scope |
|---|---|---|---|---|
| yes | no | open | free | in |
| no | any | any | any | out: `R-CARD-7`, `R-SCHED-11`, `R-SCHED-12` and `R-SCHED-27` govern it |
| yes | yes | any | any | out: `R-SCHED-63` governs it |
| yes | no | closed | any | out: `R-SCHED-3` governs it |
| yes | no | open | none free | out |
