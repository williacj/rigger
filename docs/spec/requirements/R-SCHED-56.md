ABOUTME: Requirement R-SCHED-56 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-56 | A card waits on its checks where every configured judge has returned a sound verdict at its pull request's head, against its current acceptance, and not every one of the consumer's own checks at that head has passed. A check's states are in `### R-SCHED-56 — The state of a consumer check`. | the engine | the test suite | |

### R-SCHED-56 — The state of a consumer check

The consumer's own checks are the ones `R-GATE-8` names. The forge owns each check's state, and Rigger reads it there (`D16`).

| What the forge shows for the check at the head | The check's state | Scope |
|---|---|---|
| its latest run completed, with a conclusion of success, neutral or skipped | passed | in |
| its latest run completed, with any other conclusion | failed | in |
| its latest run not yet completed | neither passed nor failed | in |
| a commit status of success | passed | in |
| a commit status of failure or error | failed | in |
| a commit status of pending | neither passed nor failed | in |
| no run and no status | neither passed nor failed | in |
| a run and a commit status of the same name | failed where either failed; otherwise neither where either is neither; otherwise passed | in |
| a check the base branch's rules do not require | — | out: it is none of the consumer's own checks |
| the gate's own check | — | out: `R-GATE-5` to `R-GATE-7` govern what it answers |
