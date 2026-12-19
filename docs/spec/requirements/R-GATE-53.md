ABOUTME: Requirement R-GATE-53 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-53 | Whether it exits or ends, no run of `rigger setup-gate` given no App id leaves `gate` holding `GATE_APP_ID` for one App and `GATE_APP_PRIVATE_KEY` for another. So however many times it has run on a repository, that repository's `gate` names at most one gate App. | the engine | the test suite | |
