ABOUTME: Requirement R-SCHED-110 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-110 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names why the package's name could not be read: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-116 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-117 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-118 | — the program's real path resolves; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-121 | — a directory above that real path is the nearest one `R-SCHED-105` names; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-119 | — that directory's `package.json` parses to `null`. | the engine | the test suite | D39, R-SAFE-5 |
