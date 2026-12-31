ABOUTME: Requirement R-GATE-121 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-121 | A run that gives the advice `R-GATE-120` describes names, in its output, each App id it read before it asked the owner to confirm. Those are the value of `GATE_APP_ID` in `gate`, and each App id that a rule requiring "rigger/gate" is pinned to. The rules are those in the rulesets and branch protection the run read, as `### R-GATE-106 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` read them. The run says it advises deleting no App with one of those App ids. Where it read none, it says so. | the engine | the test suite | |
