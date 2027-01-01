ABOUTME: Requirement R-SCHED-65 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-65 | In a `rigger run` with no clock trigger declared, Rigger acts on the owner's answer to an escalation of a card, as `R-SCHED-140` defines acting on it, at the run's first pull where all of these hold. Where the run begins no such pull, the next invocation's first such pull acts on it: | the engine | the test suite |  |
| R-SCHED-69 | — the pull begins after the owner removes the label; | the engine | the test suite |  |
| R-SCHED-70 | — admission is open; | the engine | the test suite |  |
| R-SCHED-71 | — a slot is free for the pull. | the engine | the test suite |  |
