ABOUTME: Requirement R-GATE-79 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-79 | A run of `rigger setup-gate` reads the gate's workflow on the default branch before its first write. A run in which the forge refuses a read before its first write, or whose read finds no gate workflow there, writes no setting, names why, and exits non-zero. `### R-GATE-106 — The states setup-gate meets` defines a refused read and the run's first write. | the engine | the test suite | |
