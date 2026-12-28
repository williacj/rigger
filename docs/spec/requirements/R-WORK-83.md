ABOUTME: Requirement R-WORK-83 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-83 | Rigger tells at most one maker of a set of kept commits (`R-WORK-82`): the first of the card's makers to run after Rigger recorded the set. It tells that maker nothing where the card's maker before it had a set to be told of. `### R-WORK-83 — Which maker is told of a set` gives the cases. Rigger says that the commits are unfinished and that no judge has ruled on them. Rigger tells every maker how long its dispatch may run, and that commits survive a stop and uncommitted edits do not. | the engine | the test suite | |

### R-WORK-83 — Which maker is told of a set

A maker has run once its command started, however it ended, or where the last row of this table holds. A fresh start begins the card's work again. A continued start is from the head of the card's line of work on the forge, whether or not a pull request is open. A maker's turn is the newest set recorded since the card's last maker ran, where that last maker had no turn. Which sets a card still has is settled as Rigger makes the maker's workspace, so a maker can be told of a set removed after that. A row marked nothing holds wherever it applies.

| The set, as the card's next maker starts | The maker is told |
|---|---|
| its turn, on a fresh start | in: of that set |
| its turn, on a continued start that the set builds on | in: of that set |
| its turn, and since the set was recorded the workspace was made again, Rigger restarted, or a maker was refused before its command started and the event record says so | in: of that set, as the two rows above give |
| its turn, and an older set the card still has | in: of the newer set alone |
| recorded since the last maker ran, and that maker had a turn, whether or not Rigger told it of its set | in: nothing |
| recorded before the last maker ran, whether or not that maker was told of it or left commits | in: nothing |
| its turn, and the starting commit holds every commit of it, as once pushed or merged | in: nothing |
| its turn, on a continued start that it does not build on, as after a rebase or an amended commit | in: nothing |
| recorded where the event record shows no maker of the card that ran before it, as for commits a person made on the card's branch | in: nothing |
| removed by a person before Rigger began to make that maker's workspace | in: nothing |
| its turn, and a maker's start was recorded, but no record that its command never started, as where Rigger was killed at that point or signs of an earlier dispatch's process stopped the start | in: nothing, since that maker counts as one that ran |
