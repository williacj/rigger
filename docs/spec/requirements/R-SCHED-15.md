ABOUTME: Requirement R-SCHED-15 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-15 | Rigger never makes two merges at the same moment. Its bound is in `### R-SCHED-15 — Merges Rigger serializes`. | the engine | the event record, by overlapping merge intervals | |

### R-SCHED-15 — Merges Rigger serializes

| Merge | Scope |
|---|---|
| two merges the engine's lane makes | in |
| a person's merge while the lane merges | out: P5. The forge serializes ref updates, and Rigger cannot |
| merges by two engines on one repository | out: `D11`, `R-WORK-4` |
