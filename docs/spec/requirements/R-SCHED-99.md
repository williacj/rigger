ABOUTME: Requirement R-SCHED-99 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-99 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names the program as the unit gives it, and why its real path could not be resolved: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-107 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-111 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-108 | — it cannot resolve the program's real path. | the engine | the test suite | D39, R-SAFE-5 |
