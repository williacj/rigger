ABOUTME: Requirement R-SCHED-147 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-147 | While a declared clock trigger keeps `rigger run` up and that run holds no claim, Rigger pulls a card in Ready no later than `R-SCHED-29`'s bound after the card's release. A card's release is the moment the last blocker holding it stops holding it, as follows. For a blocker closed as completed, it is the time the forge shows for that close. For a relationship removed, it is the first read of the card's blockers that finds it gone. A poll whose read of the card's blockers fails claims nothing, and the bound then runs from the next poll whose reads succeed. Where the card's start under `R-SCHED-29` falls after its release, `R-SCHED-29` binds the card instead. The cards it binds are in `### R-SCHED-147 — The released cards a clock-held run pulls`. | the engine | the test suite | |

### R-SCHED-147 — The released cards a clock-held run pulls

Each row of this table is one state of the card and of the run. A card is in scope only where it
is in Ready at its release, and its state matches the in-scope row at every moment from its release
until its bound ends. A state matching an out-of-scope row at any moment in that span takes the
card out of scope. A card whose start under `R-SCHED-29` falls after its release is outside this
table, and `R-SCHED-29` binds it from that start, as `R-SCHED-29` defines it.

| A blocker holds the card | A pull would claim the card | `R-SCHED-63` keeps the card skipped | Admission | A slot | Scope |
|---|---|---|---|---|---|
| no | yes | no | open | free | in |
| yes | any | any | any | any | out: `R-SCHED-143` governs it, and the card's next release starts a new span |
| no | no | any | any | any | out: the row that keeps a pull from claiming it governs it |
| no | yes | yes | any | any | out: `R-SCHED-63` governs it |
| no | yes | no | closed | any | out: `R-SCHED-3` governs it |
| no | yes | no | open | none free | out |
