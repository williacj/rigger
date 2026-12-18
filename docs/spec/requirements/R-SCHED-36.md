ABOUTME: Requirement R-SCHED-36 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-36 | A clock trigger is newly declared until a start under `rigger run` reads it under its name and schedule. It first fires at its first scheduled occurrence after the first such start, and never for an occurrence before that start. | the engine | the test suite | |
