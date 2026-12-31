ABOUTME: Requirement R-GATE-18 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-18 | `rigger doctor`'s gate line passes on a repository for which all of these hold: | the engine | the test suite | |
| R-GATE-30 | — `rigger setup-gate` exited 0 on it; | the engine | the test suite | |
| R-GATE-31 | — since that run, nothing `rigger doctor`'s gate line reads on the repository has changed; | the engine | the test suite | |
| R-GATE-32 | — its default branch holds the gate's workflow; | the engine | the test suite | |
| R-GATE-33 | — the App whose id that run was given is installed on it. | the engine | the test suite | |
