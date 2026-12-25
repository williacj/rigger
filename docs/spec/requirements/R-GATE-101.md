ABOUTME: Requirement R-GATE-101 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-101 | In a run of `rigger setup-gate` for which all of these hold, the output tells the owner what an earlier App is, as `### R-GATE-127 — Creating the gate App` defines one. It says that one or more may exist on GitHub, and that the run cannot tell whether any does. It says so before the run asks the owner to confirm the gate App's creation, and whatever earlier runs did. Its states are under that heading: | the engine | the test suite | |
| R-GATE-103 | — the run was given no App id; | the engine | the test suite | |
| R-GATE-104 | — the run asks the owner to confirm the gate App's creation; | the engine | the test suite | |
| R-GATE-105 | — a user owns the repository the config names. | the engine | the test suite | |
