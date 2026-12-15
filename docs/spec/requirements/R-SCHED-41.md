ABOUTME: Requirement R-SCHED-41 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-41 | Rigger refuses a configuration in which a clock trigger's card template carries labels that `### R-SCHED-41 — The template labels Rigger refuses` marks refused. The refusal names the trigger and the labels. | the config validator | the test suite | |

### R-SCHED-41 — The template labels Rigger refuses

In this table, "the labels" are the labels a clock trigger's card template carries.

| The labels | What follows | Scope |
|---|---|---|
| no kind of work would select the template's card by them | Rigger refuses the configuration | in |
| two or more kinds of work would select the template's card by them | Rigger refuses the configuration | in |
| they include the status label | Rigger refuses the configuration | in |
| exactly one kind of work would select the template's card by them, and they exclude the status label | this row refuses nothing | in |
