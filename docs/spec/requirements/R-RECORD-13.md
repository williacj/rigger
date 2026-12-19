ABOUTME: Requirement R-RECORD-13 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-RECORD-13 | A copy of the record that Rigger places beyond the consumer's own machine holds, as of each successful push, every event the original held when that push started. The push states it covers, and the rows governing each, are in `### R-RECORD-13 — Push states`. | the engine | the test suite | |

### R-RECORD-13 — Push states

| Telemetry push | The push | Governing rows | Scope |
|---|---|---|---|
| off | — | `R-SAFE-3`: nothing is copied | in |
| on | succeeds | `R-RECORD-13` | in |
| on | refused by the forge | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18` | in |
| on | runs past its time | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-17`, `R-RECORD-18` | in |
| on | fails on the host before reaching the forge | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18` | in |
| on | the data ref absent before the push | `R-RECORD-13` | in |
| on | an event is recorded while a push is in flight | `R-RECORD-13` | in |
| on | Rigger killed outright during the push | `R-RECORD-13` | in |
| on | any other way the push does not succeed | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18` | in |
