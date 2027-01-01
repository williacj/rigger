ABOUTME: Requirement R-SCHED-44 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-44 | A hand label is a card label the consumer's configuration declares as marking work that no maker Rigger dispatches does. Rigger never pulls or claims a card in Ready that carries a hand label. Its edges beside other rows are in `### R-SCHED-44 — A card in Ready carrying a hand label`. | the engine | the test suite | |

### R-SCHED-44 — A card in Ready carrying a hand label

Each row is a card in Ready that carries a hand label and that another row of this register also
reaches. Where one of the first three rows reaches the card, the first of them that does governs.
Where none of them does, `R-SCHED-44` to `R-SCHED-47` govern, beside any other row that reaches it.

| The card also | The row that governs | What `rigger plan` reports | Scope |
|---|---|---|---|
| carries the status label (`R-SCHED-27`) | `R-SCHED-27` | nothing: the item is never reported as refused | in |
| carries the escalation label (`R-ESCALATE-10`) | `R-ESCALATE-10` | the card as escalated, never as refused | in |
| carries the epic label, or no kind of work selects it (`R-SCHED-11`) | `R-SCHED-11` | nothing: the card is never reported as refused | in |
| is reached by no other row | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries | in |
| has no acceptance, or one that only restates its title (`R-CARD-7`, `R-CARD-8`) | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries and no other reason | in |
| is selected by two or more kinds of work (`R-SCHED-12`) | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries and no other reason | in |
| carries labels selecting different tiers or providers for its maker (`R-LOOP-13`, `R-LOOP-16`) | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries and no other reason | in |
| has its line of work, or a merged pull request from it, on the forge (`R-WORK-55`) | `R-SCHED-44` to `R-SCHED-47`, so Rigger escalates nothing for it | the card as refused, naming each hand label it carries and no other reason | in |
| is one a pull would not claim, the first out-of-scope row of `### R-SCHED-136 — The Ready cards a clock-held run pulls` | `R-SCHED-44` to `R-SCHED-47`, and the card is outside `R-SCHED-136`'s bound | the card as refused, naming each hand label it carries | in |
| is in Ready while admission is closed, or its record cannot be read (`R-SCHED-3`, `R-SCHED-18`) | `R-SCHED-44` to `R-SCHED-47`, beside `R-SCHED-18` for what the next run would pull | the card as refused, in every state of admission | in |
| is set aside by a clock-held run (`R-SCHED-63`) | both: the run never claims the card | the card as refused, naming each hand label it carries | in |
