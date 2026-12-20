ABOUTME: Requirement R-STATE-47 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-47 | A dispatch is running once its command has started. A dispatch running when a sign arises runs to its own end, whatever role or card it is for. A Rigger that finds a sign while running claims no card while a sign stands. It claims again from the first claim it would make once no sign stands. It ends its run once no dispatch it started still runs while a sign still stands. `### R-STATE-47 — Work beside a sign` bounds this. | the engine | the test suite | |

### R-STATE-47 — Work beside a sign

Each row is one piece of work other than the dispatch whose process is the sign. A panel's judges run together, so each judge of a panel is a row here, as a step or another card's maker is.

| The other work | Scope |
|---|---|
| a dispatch Rigger would start after the sign arose and while a sign stands, in the same run, for any role or card: the same card's next attempt, its next round, a judge, a provisioning step, or an escalation's role | in: not started |
| a dispatch whose start Rigger recorded, and whose command had not started when the sign arose | in: its command does not start, and `R-STATE-39` holds |
| a judge's dispatch whose start Rigger recorded, and whose command never started because of a sign | out of `R-LOOP-25`, which covers a judge's dispatch that started: it is no judge failure, and counts toward no escalation under `R-LOOP-26` |
| a dispatch whose command had started when the sign arose, for any role or card, a judge of the same panel among them | out of the refusal: it runs to its own end |
| a card Rigger would claim after the sign arose and while a sign stands, in the same run | in: not claimed |
| a card Rigger would claim, or a dispatch it would start, in the same run once no sign stands | out of the refusal: claimed or started as any is |
| a read of a running dispatch that failed, whose failure neither stands nor is settled under `R-STATE-41` | out: no sign has arisen, so claims and dispatches go on |
| a board move, an escalation note or a merge for a card already claimed, that is not a dispatch | out of the refusal: the rows refuse dispatches and claims only |
| a dispatch Rigger would start in a later run, where a sign still stands once the start has tried again to end each process a sign names | in: not started, since the start starts no work |
| a dispatch Rigger would start in a later run, where the start has shown every sign gone | out: started as any dispatch is |
| `rigger plan` while a sign stands | out: `plan` reads no process table, so it lists cards a start held by a sign will not pull |
