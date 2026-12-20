ABOUTME: Requirement R-SCHED-143 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-143 | A blocker holds a card while it is open, or while it is closed for any reason other than completed, and the card is blocked while one does. Rigger never pulls or claims a card in Ready while a blocker holds it, as Rigger's last read of that card's blockers before the claim found them. Its states are in `### R-SCHED-143 — A card and its blockers`. | the engine | the test suite | |

### R-SCHED-143 — A card and its blockers

In this table, "a read" is a read of the card's blockers that Rigger begins. "The last read" is
the last such read before a pull decides on the card. Each row is a card in Ready unless it names
another column.

| The card, and its blockers | What follows | Scope |
|---|---|---|
| no blocker recorded | Rigger pulls it as it pulls any card | in |
| every blocker closed as completed | Rigger pulls it as it pulls any card | in |
| a blocker open, in the card's repository | not pulled; `rigger plan` reports the card as blocked, naming the blocker | in |
| a blocker open, in another repository Rigger's credentials can read | not pulled; `rigger plan` reports the card as blocked, naming the blocker as `owner/repo#n` | in |
| a blocker closed as not planned or as a duplicate | not pulled; `rigger plan` reports the card as blocked, naming the blocker and the close reason the forge shows on it | in |
| a blocker closed with no close reason | not pulled, since only a close as completed releases the card; `rigger plan` reports the card as blocked, naming the blocker and that it closed with no reason | in |
| a blocker closed and then reopened, before the last read | not pulled, as for any open blocker | in |
| a blocker closed as not planned, then reopened and closed as completed | released at its close as completed; Rigger pulls the card as any card once no other blocker holds it | in |
| the relationship removed while its blocker is still open | released; Rigger pulls the card as any card once no other blocker holds it | in |
| a blocker added or reopened after the last read and before the claim | — | out: Rigger answers the card from the last read, and the next read finds the change. A claim made on that read runs on, as the row for a blocker after the claim states |
| the forge refuses or fails the read of the card's blockers | not pulled at that pull only; Rigger escalates nothing and leaves admission as it is; `rigger plan` reports that the card's blockers could not be read, naming the card | in |
| a blocker the forge does not report to Rigger's credentials at all | — | out: no read Rigger makes shows such a blocker, so Rigger answers the card as if it had none. Where the forge refuses the read instead, the row for a refused or failed read governs |
| the card and its blocker block each other, or the card blocks itself | not pulled; `rigger plan` reports each card as blocked, and Rigger breaks no cycle. The outcome is the same whether or not the forge lets a card block itself | in |
| a blocked card ranks above a card no blocker holds | Rigger pulls the card no blocker holds, under `R-SCHED-144` | in |
| a blocked card, when a run with no clock trigger declared has no other card to pull | the card keeps neither `rigger run` nor `rigger once` from ending as they do when the board drains, under `R-SCHED-148` | in |
| a blocked card in a clock-held run, whose last blocker holding it stops holding it | Rigger pulls the card within `R-SCHED-147`'s bound | in |
| a card Rigger claimed, and a blocker added or reopened after the claim | the claim runs on to its end, merge included; a blocker gates only the pull from Ready | in |
| a card outside Ready that Rigger has not claimed, such as after a restart (`R-SCHED-16`), with a blocker that holds it | Rigger answers it as any card in its column, and the card continues; a blocker gates only the pull from Ready | in |
