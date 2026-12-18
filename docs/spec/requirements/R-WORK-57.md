ABOUTME: Requirement R-WORK-57 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-57 | Rigger dispatches a maker for a card where all of these hold. `R-WORK-66` says where that maker starts, and `### R-WORK-57 — Where an answered card's maker starts` gives its states: | the engine | the test suite | D1 |
| R-WORK-63 | — the card is in Ready, in coding, in review or in the owner's column; | the engine | the test suite |  |
| R-WORK-64 | — the owner has answered the card's latest escalation, and no maker for the card has been dispatched since that answer; | the engine | the test suite |  |
| R-WORK-65 | — the forge holds no open or merged pull request from the card's line of work. | the engine | the test suite |  |

### R-WORK-57 — Where an answered card's maker starts

Each row is a card in Ready, in coding, in review or in the owner's column, whose latest escalation the owner has answered, before any maker for it has been dispatched since that answer.

| What the forge holds of the card's line of work | Pull requests from it | Scope |
|---|---|---|
| nothing | none | in: started from the beginning, under `R-WORK-10` |
| nothing | one or more closed without merging, none open or merged | in: started from the beginning, under `R-WORK-10` |
| the line, at the head of a pull request from it closed without merging | closed without merging, none open or merged | in: started from the beginning; the new line of work replaces the earlier one on the forge, and the closed pull request still holds the earlier head |
| the line, at a head no pull request from it holds | none | in: continued from the line as the forge holds it; the maker opens a pull request from it |
| the line, at a head no pull request from it holds | closed without merging, none open or merged | in: continued from the line as the forge holds it; the maker opens a pull request from it |
| any, on a card in review or in the owner's column | closed without merging, with directories `R-WORK-56` has not yet removed | in: removed first, under `R-WORK-56`, which `R-WORK-37` lets bind this card; the maker follows as `R-WORK-56`'s following action |
| any, on a card in Ready or in coding | closed without merging, with directories of an earlier attempt still at their paths | in: nothing removed under `R-WORK-56`, which `R-WORK-37` does not let bind this card; the maker's attempt replaces the card's directories under `R-WORK-10` or `R-WORK-25`, as `### R-WORK-56`'s Ready-or-coding row gives |
| any | one open | out: judged and continued as any card with an open pull request, under `R-LOOP-30` and `R-ESCALATE-34` |
| any | two or more open | in: refused and escalated under `R-ESCALATE-12`, naming each |
| any, on a card in review or in the owner's column | one merged | out: `R-WORK-35` moves it to Done |
| any, on a card in Ready or in coding | one merged | in: refused under `R-WORK-55` and escalated under `R-ESCALATE-12`; the work has landed, and the owner moves the card to Done |
| a read of the line of work, or of its pull requests, that fails | — | in: no maker dispatched; Rigger names the card and the read, and reads again at a later pull |
| the line, moved or deleted after Rigger read it | any | out: as `### R-FAIL-8 — Environment failures and the hold` answers it, the next pull reads the forge again |
| any, while a dispatch of the card runs | any | out: `R-WORK-2` |
| any, on a card carrying the escalation label | any | out: `R-ESCALATE-10` |
| any, on a card in Done or in no column Rigger works | any | out: Rigger reads no such card |
