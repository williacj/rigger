ABOUTME: Requirement R-LOOP-42 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-42 | The escalation for an undelivered exit (`R-LOOP-41`) names each command the maker's provider reported refusing during the dispatch, by its program name and with the count of its refusals. What it names for each provider's report is in `### R-LOOP-42 — Refused commands`. | the engine | the test suite | D3 |

### R-LOOP-42 — Refused commands

Each row is one thing the maker's provider reported, or did not report, during the dispatch. `R-LOOP-43` binds every row.

| The maker's provider | The escalation names |
|---|---|
| reports, during the dispatch, a command it refused | each refused command by its program name, in order of first refusal, once each, with the count of its refusals |
| reports refusals in a form Rigger reads, and refused none | that the provider refused no command |
| does not report refusals in a form Rigger reads | that Rigger did not read the provider's refusals, in words distinct from those for a provider that refused none |
| refused a command whose text carries a secret, in an argument or an environment assignment | as for any refused command: the program name and the count only, so the secret is not quoted |
| refused more commands than one comment on the card's issue holds, named as the first row gives | as the first row gives, for as many as fit within the forge's limit for one comment, in order, then the count of refused programs left out |
| gives a reason for a refusal that quotes the command | as the first row gives, with no text of the reason |
| refused a compound command: a pipe, `;`, `&&`, `\|\|`, a subshell, or a leading `VAR=value` | as the first row gives, for each program the compound runs, in the order written. A leading assignment is no program, and the escalation names neither its name nor its value |
