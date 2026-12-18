ABOUTME: Requirement R-SCHED-80 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-80 | On Linux, WSL2 included, where the loaded `rigger.service` has failed at systemd's start limit, `rigger doctor`'s line for the unit fails. The line names the unit's result, and that a start after the limit's interval, or `systemctl --user reset-failed`, lets it start again. | the engine | the test suite | D39 |
