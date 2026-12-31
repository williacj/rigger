ABOUTME: Requirement R-GATE-54 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-54 | `rigger doctor`'s gate line passes on a repository for which all of these hold: | the engine | the test suite | |
| R-GATE-61 | — `rigger setup-gate`, given no App id, exited 0 on it; | the engine | the test suite | |
| R-GATE-62 | — since that run, nothing `rigger doctor`'s gate line reads on the repository has changed; | the engine | the test suite | |
| R-GATE-63 | — its default branch holds the gate's workflow; | the engine | the test suite | |
| R-GATE-64 | — the App `GATE_APP_ID` named at that run's end is installed on it. | the engine | the test suite | |
