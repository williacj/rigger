ABOUTME: Requirement R-SCHED-174 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-174 | The owner closes admission. Rigger closes it on a repeated infrastructure failure, and at a provider's usage limit as `R-FAIL-9` has it. Only the owner reopens it, except where `R-SCHED-176` has Rigger reopen it after a usage limit. Nothing else closes it. | the engine | the event record, by what raised each change of admission | |
