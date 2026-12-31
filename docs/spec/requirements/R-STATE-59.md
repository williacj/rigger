ABOUTME: Requirement R-STATE-59 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-59 | A dispatch is running once its command has started. A dispatch running when a sign arises runs to its own end, whatever role or card it is for. A Rigger that finds a sign while running claims no card after it, and ends its run once no dispatch it started still runs. `### R-STATE-59 — Work beside a sign` bounds this. | the engine | the test suite | |

### R-STATE-59 — Work beside a sign

Each row is one piece of work other than the dispatch whose process is the sign. A panel's judges run together, so each judge of a panel is a row here, as a step or another card's maker is.

| The other work | Scope |
|---|---|
| a dispatch Rigger would start in the same run while the sign stands, or after the run has found it. It can be for any role or card: the same card's next attempt, its next round, a judge, a provisioning step, or an escalation's role | in: not started |
| a dispatch whose start Rigger recorded, and whose command had not started when the sign arose | in: its command does not start, and `R-STATE-39` holds |
| a judge's dispatch whose start Rigger recorded, and whose command never started because of a sign | out of `R-LOOP-50`, which covers a judge's dispatch that started: it is no judge failure, and counts toward no escalation under `R-LOOP-26` |
| a dispatch whose command had started when the sign arose, for any role or card, a judge of the same panel among them | out of the refusal: it runs to its own end |
| a card Rigger would claim while the sign stands, or after the run has found it, in the same run | in: not claimed |
| the same, where the run found the sign and what the sign names has gone since | in: neither claimed nor started, since the run looks for no end of a sign it has found |
| the same, where Rigger showed gone what the sign names before the run found the sign | out of the refusal: claimed or started as any is |
| a dispatch or a claim beside a failed read of the whole process table that is not yet a sign, as `### R-STATE-57 — Signs Rigger stops on` has it | out: no sign has arisen, so claims and dispatches go on |
| a board move, an escalation note or a merge for a card already claimed, that is not a dispatch | out of the refusal: the rows refuse dispatches and claims only |
| a dispatch Rigger would start in a later run, where a sign still stands once the start has tried again to end each process a sign names | in: not started, since the start starts no work |
| a dispatch Rigger would start in a later run, where the start has shown every sign gone | out: started as any dispatch is |
| `rigger plan` while a sign stands | out: `plan` reads no process table, so it lists cards a start held by a sign will not pull |
