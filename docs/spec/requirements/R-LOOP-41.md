ABOUTME: Requirement R-LOOP-41 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-41 | An undelivered exit is a maker's exit for which Rigger escalates its card under `R-LOOP-21` or `R-LOOP-32`. The escalation for an undelivered exit names which delivery step the maker left undone: committing, pushing, or opening a pull request. What it names for each state, and what becomes of the kept edits (`R-WORK-72`), are in `### R-LOOP-41 — States at an undelivered exit`. | the engine | the test suite | D3 |

### R-LOOP-41 — States at an undelivered exit

Each row is one state of the maker's workspace and of the forge at an undelivered exit. The escalation also names what `R-LOOP-21` or `R-LOOP-32` has it name.

| The workspace holds | The forge holds of the line of work | The escalation names | Kept edits |
|---|---|---|---|
| nothing changed since the maker started | nothing, or the head the maker started from | that the maker changed nothing | none to keep |
| uncommitted changes, and no local commit the forge lacks | nothing, or the head the maker started from | that the changes are uncommitted, with the count of their paths | kept |
| local commits the forge lacks, and no uncommitted change | nothing, or the head the maker started from | that the commits are unpushed, with their count | kept |
| uncommitted changes, and local commits the forge lacks | nothing, or the head the maker started from | both: the uncommitted changes with the count of their paths, and the unpushed commits with their count | kept |
| anything, at an exit from a start from the beginning only, since a continuing exit needs an open pull request | the line pushed, with no pull request from it | that no pull request was opened, naming the line's head | kept as the four rows above give for what the forge lacks |
| anything, at an exit from a start from the beginning only | the line pushed, with a closed or merged pull request from it and none open | that no open pull request exists, naming the closed or merged one | kept as the first four rows give for what the forge lacks |
| a state Rigger cannot read | any | that Rigger could not read the workspace, and why | none kept; Rigger refuses the card's next attempt as card-local under `R-ESCALATE-12`, naming the workspace |
| anything | Rigger's read of the pull requests from the line fails, as `R-LOOP-24` has it, and its read of the line succeeds | that the read of the pull requests failed | kept as the first four rows give |
| anything | Rigger's read of the line fails, as well as its read of the pull requests from it | that both reads failed, and that Rigger could not read the forge's line | every local commit past the head the maker started from, every uncommitted change and every untracked file outside the ignore rules, kept |
