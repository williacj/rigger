ABOUTME: Requirement R-STATE-50 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-50 | Where the owner cancels or terminates a claim's run on the Temporal Service, Rigger ends every process group that claim started. It does so within the bound `### R-STATE-50 — How soon a cancelled claim's groups end` gives. A cancelled run ends only once those groups have ended. `R-STATE-12`, `R-STATE-13` and `R-STATE-19` apply to each process this row obliges Rigger to end as to one `R-STATE-17` obliges it to end. Where Rigger is killed outright meanwhile, `R-STATE-10` governs instead. | the engine | the test suite | D40 |

### R-STATE-50 — How soon a cancelled claim's groups end

The bound is the later of the times in the rows that apply. Each time counts only while the consumer's machine is awake. A dispatch's last confirmed contact with the Service is the last time its worker is shown to have reached the Service while the dispatch ran.

| Where the worker running the claim's dispatch is | The groups have ended no later than | Scope |
|---|---|---|
| able or unable to reach the Temporal Service | the heartbeat interval in force for the dispatch, plus 60 seconds, after the cancel or terminate | in |
| unable to reach the Temporal Service | the heartbeat timeout plus the heartbeat interval in force for the dispatch, plus 60 seconds, after the dispatch's last confirmed contact with the Service | in |
| in a Rigger killed outright | — | out: `R-STATE-10` governs it |
| on a machine asleep | — | out of each bound: no process of Rigger's runs while the machine sleeps, so time asleep counts toward neither bound |
