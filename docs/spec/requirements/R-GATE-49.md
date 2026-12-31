ABOUTME: Requirement R-GATE-49 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-49 | A run of `rigger setup-gate` that asks the owner to confirm names, in its output, the address where they confirm. It waits for the confirmation at most one hour from asking, the limit GitHub's "Registering a GitHub App from a manifest" sets on the whole flow. Where none arrives in that time, or GitHub refuses to create the App from it, the run writes no setting, names why, and exits non-zero. | the engine | the test suite | |
