ABOUTME: Requirement R-SCHED-49 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-49 | Outside Ready, Rigger answers a card that carries a hand label as it answers any other card wherever `R-SCHED-48` does not refuse it, its judges and its merge included. This row holds except as `R-ESCALATE-36` gives. An attempt Rigger began before a read of the board found the label runs to its end. Its states are in `### R-SCHED-49 — A hand label over a card's life`. | the engine | the test suite | |

### R-SCHED-49 — A hand label over a card's life

In this table, "a read" is a read of the board that Rigger begins.

| The card | Rigger's next action for it, but for the hand label | What follows | Scope |
|---|---|---|---|
| in Ready, carrying a hand label at a read | any | `R-SCHED-44` to `R-SCHED-47` and their table govern it | in |
| outside Ready, carrying a hand label at a read, claimed or not | begin a maker's attempt, starting its work or continuing it | Rigger refuses it under `R-SCHED-48`; it stays in its column and is not escalated | in |
| outside Ready, carrying a hand label at a read, claimed or not | dispatch its judges, merge it, or move it | Rigger answers it as any other card, under `R-SCHED-49` | in |
| in coding, carrying a hand label at a read | escalate it for the forge's hold on its line of work | Rigger refuses it and escalates nothing, under `R-ESCALATE-36`; it stays in coding | in |
| claimed before the first read that found its hand label, with an attempt running | any | that attempt runs to its end, its steps and its maker included; Rigger's next action after it follows the rows above | in |
| carrying no hand label at a read, because a person removed the label or the configuration stopped declaring it | any | Rigger answers it as any other card from that read on, and pulls it from Ready as any other card | in |
| a label added or removed after Rigger's last read | any | — | out: Rigger answers the card from the last read it made, and the next read finds the change |
