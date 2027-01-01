ABOUTME: Requirement R-SCHED-139 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-139 | While `rigger run` is in an outage of the Temporal Service, as `R-SCHED-132` defines one, no bound runs within which another row requires Rigger to act. That holds for each bound measured from a change to a card, its issue or its pull request, or from an action there. Each such bound starts again, in full, from the first try that reaches the Service. A bound on a card Rigger held a claim on when the outage began is outside this row. So is a wait a row compares with a threshold at a read, such as `R-ESCALATE-29`'s. | the engine | the test suite | D41 |
