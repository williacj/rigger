ABOUTME: Requirement R-GATE-29 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-29 | A run of `rigger setup-gate` that finds a conflict with the gate writes no setting, names each conflict it found, and exits non-zero. `### R-GATE-29 — Conflicts with the gate` names what is a conflict, of these two kinds: | the engine | the test suite | |
| R-GATE-34 | — a rule requiring "rigger/gate" that `rigger setup-gate` did not write, in a ruleset or in branch protection; | the engine | the test suite | |
| R-GATE-35 | — an Actions event policy that `rigger setup-gate` did not write. | the engine | the test suite | |

### R-GATE-29 — Conflicts with the gate

Each source is one `rigger setup-gate` did not write. A rule is pinned to no integration where it names none.

| Source | A conflict where | No conflict where |
|---|---|---|
| a ruleset with `enforcement: active`, of the repository's own or inherited from its organization or enterprise | a rule in it requires "rigger/gate" on the default branch, pinned to an integration other than the App's id | every such rule is pinned to the App's id or to no integration |
| a ruleset whose enforcement is not active | — | always |
| classic branch protection on the default branch | it requires "rigger/gate" pinned to an integration other than the App's id | the check is pinned to the App's id or to no integration |
| in a public repository, an Actions event policy of the repository's own with `enforcement: active` | it may cover the gate's workflow and lacks one of the gate's events, as `### R-GATE-15 — An event policy and the gate's workflow` defines both terms | it cannot cover the workflow, or lacks none of the gate's events |
| an Actions event policy whose enforcement is not active, or any in a private repository | — | always |
