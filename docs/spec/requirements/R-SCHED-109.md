ABOUTME: Requirement R-SCHED-109 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-109 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names why the `package.json` could not be read or parsed: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-112 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-113 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-114 | — the program's real path resolves; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-120 | — a directory above that real path is the nearest one `R-SCHED-105` names; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-115 | — that directory's `package.json` cannot be read or parsed. | the engine | the test suite | D39, R-SAFE-5 |
