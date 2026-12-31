ABOUTME: Requirement R-SCHED-72 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-72 | On Linux, WSL2 included, where `rigger.service` is loaded, `rigger doctor` prints one line for the unit, which passes where all of these hold. The passing line names the unit, its program, its stop timeout and the exit bound that `ARCHITECTURE.md`'s "Supervising `run`" names. | the engine | the test suite | D39 |
| R-SCHED-73 | — every value `doctor`'s check of the unit reads is read: the unit's program, its stop timeout, whether it is enabled, its state and result, and whether the owner's user lingers; | the engine | the test suite | D39 |
| R-SCHED-74 | — the unit is enabled; | the engine | the test suite | D39 |
| R-SCHED-75 | — lingering is on for the owner's user; | the engine | the test suite | D39 |
| R-SCHED-128 | — no other row of `doctor`'s check of the unit names a fault for it: `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79` to `R-SCHED-81`, `R-SCHED-83`, `R-SCHED-97` to `R-SCHED-99`, `R-SCHED-109`, `R-SCHED-110`, `R-SCHED-130` or `R-SCHED-141`. | the engine | the test suite | D39, R-SAFE-5 |
