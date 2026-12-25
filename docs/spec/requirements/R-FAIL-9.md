ABOUTME: Requirement R-FAIL-9 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-FAIL-9 | Rigger closes admission, and records why, when a provider stops a dispatch at a usage limit. The reason names the provider, and the time the limit resets where the provider's CLI gave one. Its cases are in `### R-FAIL-9 — A provider's usage limit`. | the engine | the test suite | |

### R-FAIL-9 — A provider's usage limit

| The dispatch | What its CLI reported | Scope |
|---|---|---|
| any role's, exited non-zero | a usage limit refused it, with a reset time | in: admission closes, and the reason names the provider and the time |
| any role's, exited non-zero | a usage limit refused it, with no reset time | in: admission closes, and the reason names the provider and says the time is not known |
| any role's, exited non-zero, admission already closed | a usage limit refused it | in: admission stays closed; `R-SCHED-25` answers the open status issue |
| any role's, exited successfully | a usage limit, at any point | out: the dispatch finished its work |
| any role's, ran past its time (`R-LOOP-15`) | anything | out: it is answered as any dispatch that ran past its time |
| any role's | a usage status that refuses nothing | out: nothing stopped it |
| any role's, exited non-zero | nothing Rigger recognises as a usage limit | out: it is answered as any other non-zero exit |
| any role's, once the limit has reset | — | out: admission reopens only as `R-SCHED-23` has it |
