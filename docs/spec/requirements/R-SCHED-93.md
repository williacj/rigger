ABOUTME: Requirement R-SCHED-93 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-93 | On Linux, WSL2 included, `rigger doctor` prints one line for the unit, which neither passes nor fails and names why, where all of these hold, as where the query for the unit fails before its load state is known: | the engine | the test suite | D39 |
| R-SCHED-94 | — `rigger doctor` does not establish that `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-95 | — it does not establish that no `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-96 | — it does not establish that no systemd user manager runs. | the engine | the test suite | D39 |
