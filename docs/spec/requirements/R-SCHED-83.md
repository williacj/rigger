ABOUTME: Requirement R-SCHED-83 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-83 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names each fault the read values show, and each value it could not read and why: | the engine | the test suite | D39 |
| R-SCHED-90 | — `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-91 | — one or more of the values `R-SCHED-73` lists cannot be read; | the engine | the test suite | D39 |
| R-SCHED-131 | — the values `rigger doctor` read show one or more of the faults `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` and `R-SCHED-98` name, or one of `R-SCHED-99`, `R-SCHED-109`, `R-SCHED-110` and `R-SCHED-141` names a fault. | the engine | the test suite | D39, R-SAFE-5 |
