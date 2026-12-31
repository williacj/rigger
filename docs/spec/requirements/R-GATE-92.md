ABOUTME: Requirement R-GATE-92 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-92 | A run of `rigger setup-gate` names a ruleset or an Actions event policy where all of the rows below hold. It says it could not keep that fact, and that a later run cannot show `rigger setup-gate` wrote it, and it exits non-zero. The rows are: | the engine | the test suite | |
| R-GATE-96 | — the run sent a request creating that ruleset or policy; | the engine | the test suite | |
| R-GATE-97 | — the forge confirmed that request, as `### R-GATE-106 — The states setup-gate meets` defines it; | the engine | the test suite | |
| R-GATE-98 | — the run cannot keep the fact that it created that ruleset or policy. | the engine | the test suite | |
