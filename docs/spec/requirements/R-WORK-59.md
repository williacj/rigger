ABOUTME: Requirement R-WORK-59 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-59 | In a no-clock `run`, Rigger defers a removal under `R-WORK-56`, and its following action, to the next invocation where any one of these holds: | the engine | the test suite |  |
| R-WORK-60 | — Rigger already began that same removal action in this invocation. A new closed pull request number, a changed head, or an owner's answer given since Rigger began it makes a different removal action; | the engine | the test suite |  |
| R-WORK-61 | — `R-LOOP-19` bars the following maker; | the engine | the test suite |  |
| R-WORK-62 | — Rigger could not read whether a prior non-zero maker left its line or a pull request on the forge. | the engine | the test suite |  |
