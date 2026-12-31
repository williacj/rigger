ABOUTME: Requirement R-WORK-86 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-86 | Where a card stops being worked in a way `### R-WORK-86 — A card's directories once it stops being worked` names, Rigger removes or retains, as that table states, each directory it made for the card that is still there. `R-WORK-80` says which it empties before that. Rigger keeps a retained one only until the event that table names. | the engine | the test suite | |

### R-WORK-86 — A card's directories once it stops being worked

A card stops being worked when no dispatch of it runs, and Rigger starts none for it until a person, the forge or the board changes something. Each row is one such way. A card's directories are the ones `R-WORK-35` names. The table states only what becomes of them, never what Rigger next does with the card.

Where the card's issue is closed, `R-WORK-85` answers its directories at the next drain, whatever row here names the card. A row's "retained" holds while the issue is open.

| How the card stops being worked | Scope |
|---|---|
| its pull request merged, and Rigger reads the merge | in: removed under `R-WORK-35`. A path `R-WORK-35` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-35`'s table names, while the card stays where it is. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| its pull request closed without merging, where `R-WORK-37` to `R-WORK-40` hold | in: removed under `R-WORK-56`. A path `R-WORK-56` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-56`'s table names. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| a person, or the forge acting on a person's merge or close, moves the card to Done before Rigger reads a merge, or with none | in: removed under `R-WORK-85` where the card's issue is closed; otherwise retained, since Rigger reads no Done card. They are kept until the issue closes, a person removes them, or the card leaves Done for a column Rigger works and its next attempt replaces them; named under `R-WORK-49` |
| the card carries the escalation label, in any column, whatever its category or raiser, a refusal under `R-WORK-55` or `R-ESCALATE-12` among them | in: retained under `R-ESCALATE-10` and `D27` rule 1 while its issue is open. They are kept until the owner removes the label and Rigger works the card again, until `R-WORK-35` removes them for a merged pull request, or until the issue closes, when `R-WORK-85` answers them; named under `R-WORK-49` |
| the card's issue closed with no pull request from its line of work | in: removed under `R-WORK-85` |
| the card taken off the board | in: removed under `R-WORK-85` where the card's issue is closed; otherwise retained, since Rigger reads only the board's cards. They are kept until the issue closes, a person removes them, or the card returns to the board and its next attempt replaces them; named under `R-WORK-49` |
| admission closed, by a hold under `R-FAIL-8` or by the owner's pause | in: retained while admission stays closed; once it reopens, the row for the card's state answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card Rigger refuses for its acceptance's form, its kinds, or its labels' tiers or providers (`R-CARD-7`, `R-CARD-8`, `R-SCHED-12`, `R-LOOP-13`, `R-LOOP-16`) | in: retained while the refusal stands; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card that stops after two attempts fail in different host ways, or at an attempt meeting a branch name git refuses or a worktree root that is no absolute path (`### R-FAIL-8 — Environment failures and the hold`) | in: retained; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card in the owner's column awaiting the owner's verdict: every agent judge sound at its head, no escalation label, and no owner marker there | in: retained; kept until the owner's marker lets Rigger act on the card again, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card whose judges are sound and whose merge waits on the forge: its required checks still running or not passing, or its mergeability unknown (`R-SCHED-26`) | in: retained; kept until a later pull reads the forge changed, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card a run held up by a clock trigger has set aside (`R-SCHED-63`) | in: retained while the skip lasts; kept until the column change that ends the skip, or that run's end, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card with a dispatch still running | out: it is still being worked, and `R-WORK-78` answers each dispatch as it ends |
