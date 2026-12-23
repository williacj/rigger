ABOUTME: Requirement R-CONFIG-21 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-21 | `rigger doctor` reports whether it reaches the Temporal Service its configuration names, whether that Service holds the configured Namespace, and whether the Namespace registers the search attribute `RiggerStep`. A failure of any of the three fails `doctor`'s exit status and names which failed. Where the Service refuses to list search attributes, `doctor` prints the third check as unknown, and that check leaves its exit status as it is. A start that `R-CONFIG-20`, `R-CONFIG-23` or `R-CONFIG-24` would refuse is reported as the first check's failure, with the refusal's reason. | the engine | the test suite | D40 |
