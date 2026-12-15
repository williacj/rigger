ABOUTME: Requirement R-SCHED-26 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-26 | Before Rigger's lane gives up on a merge because the forge reads the pull request's mergeability as unknown, Rigger reads that mergeability again. It reads again 5 seconds after each read that answers unknown. It gives up only at an unknown read made 60 seconds or more after the first. Its states are in `### R-SCHED-26 — Unknown mergeability at a merge`. | the engine | the test suite | |

### R-SCHED-26 — Unknown mergeability at a merge

In this table, "not merged" is the outcome Rigger records for the merge's end, `not merged`.

| The lane's reads of the pull request's mergeability, from the first | Scope |
|---|---|
| the first answers mergeable | in: Rigger reads it no more, and the merge goes on |
| the first answers conflicting | in: Rigger reads it no more, and the card's maker continues on it, under `R-CONFLICT-1` |
| unknown, then mergeable at any later read, the last included | in: the merge goes on at the pull request and head Rigger pulled |
| unknown, then conflicting at any later read, the last included | in: the card's maker continues on it, under `R-CONFLICT-1` |
| unknown on every read until one made 60 seconds or more after the first | in: not merged, and the card stays where it is |
| unknown, then a read on which Rigger answers other than a merge for another reason | in: not merged; `R-RECORD-10` names the answer |
| unknown, then a read that fails | in: not merged, and the card stays where it is |
| unknown, then the pull request at another head | in: not merged, and the card stays where it is |
| unknown, then the pull request merged | in: not merged; a later pull reads the merge, under `R-WORK-35` |
| the forge refuses the merge call because the mergeability is unknown | in: Rigger counts the refusal as a read that answers unknown. Where that read is the last, the merge ends `refused`, naming the refusal |
| another merge queued behind this one | in: it waits until this merge ends, under `R-SCHED-15` |
| unknown at a pull, before any merge starts | out: no merge starts, and a later pull reads it again |
| a merge a person makes | out: Rigger makes no merge call |
