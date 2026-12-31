ABOUTME: Requirement R-WORK-73 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-73 | Rigger removes or changes no kept edits (`R-WORK-72`) except as the rows of `### R-WORK-73 — What becomes of kept edits` for a merged pull request and for one closed without merging give. | the engine | the test suite | |

### R-WORK-73 — What becomes of kept edits

Each row is one thing that happens to a card after an undelivered exit kept edits for it.

| What happens to the card | Kept edits |
|---|---|
| the escalation stands | kept, and named under `R-WORK-76` |
| the owner or a role answers, and Rigger works the card again | kept, apart from the new workspace; the new attempt starts as `R-WORK-10` or `R-WORK-25` has it |
| a second undelivered exit while earlier kept edits remain | each exit's kept edits kept apart from the others, each named by the escalation that found it |
| the card's pull request merges | removed with the card's directories under `R-WORK-35` |
| the card's pull request closes without merging, where `R-WORK-37` to `R-WORK-40` hold | removed with the card's directories under `R-WORK-56` |
| a person moves the card to Done, or takes it off the board | kept until a person removes them, and named under `R-WORK-76` |
| a later dispatch of the card runs a command outside its own workspace | out: these rows bind what Rigger does to kept edits, not each command a later dispatch runs |
