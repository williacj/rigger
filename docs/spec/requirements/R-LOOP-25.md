ABOUTME: Requirement R-LOOP-25 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-25 | A judge's dispatch that started, and ended without leaving a verdict Rigger can read at the head and acceptance it was dispatched for, has failed. A judge's dispatch that ran past its time has failed, whatever it left. Either failure spends no round. Its cases are in `### R-LOOP-25 — A judge that leaves no verdict`. | the engine | the test suite | |

### R-LOOP-25 — A judge that leaves no verdict

| How the judge's dispatch ended | What it left at the head and acceptance it was dispatched for | Scope |
|---|---|---|
| it exited non-zero | no verdict | in: failed |
| it exited successfully | no verdict | in: failed |
| it exited, successfully or not | a verdict Rigger cannot read | in: failed |
| it ran past its time (`R-LOOP-15`) | anything | in: failed |
| it exited, successfully or not | a verdict Rigger can read | out: the verdict is read as any other |
| it exited, successfully or not | Rigger cannot read the forge to tell whether it left a verdict | out: not counted; the next read of the forge answers it |
| it never started | — | out: `### R-FAIL-8 — Environment failures and the hold` |
| Rigger killed it at a later start, as a process a dead engine left | — | out: not the judge's failure |
