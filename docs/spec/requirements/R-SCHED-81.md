ABOUTME: Requirement R-SCHED-81 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-81 | On Linux, WSL2 included, `rigger doctor`'s line for the unit neither passes nor fails where all of these hold. The line names each value it could not read, and why: | the engine | the test suite | D39 |
| R-SCHED-87 | — `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-88 | — one or more of the values `R-SCHED-73` lists cannot be read; | the engine | the test suite | D39 |
| R-SCHED-129 | — no value `rigger doctor` read shows a fault `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` or `R-SCHED-98` name, and none of `R-SCHED-99`, `R-SCHED-109`, `R-SCHED-110` and `R-SCHED-141` names a fault. | the engine | the test suite | D39, R-SAFE-5 |
