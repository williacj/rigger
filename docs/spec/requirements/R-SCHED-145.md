ABOUTME: Requirement R-SCHED-145 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-145 | Where no other row of this register reaches a blocked card in Ready, `rigger plan` reports it as blocked, never as refused, and names each blocker that holds it. Being blocked is never a reason `rigger plan` reports a card as refused. Where another row also reaches the card, `### R-SCHED-145 — A blocked card that another row also reaches` states which row governs and what `rigger plan` reports. | the engine | the test suite | |

### R-SCHED-145 — A blocked card that another row also reaches

Each row is a blocked card in Ready that another row of this register also reaches. Which rows
govern is decided in this order, and the first step that reaches the card decides it:

1. Where one of the first three rows reaches the card, the first of them that does governs alone.
   `rigger plan` reports the card as that row states.
2. Where the card carries a hand label, the fourth row governs, beside the last two rows where
   they reach it. `rigger plan` reports the card as each of those rows states.
3. Otherwise, each other row that reaches the card governs as it does without the blocker.
   `rigger plan` reports the card as each of those rows states.

Being blocked is no refusal reason, so the cells of `### R-SCHED-44 — A card in Ready carrying a
hand label` that name no other reason hold as they stand.

| The card also | The row that governs | What `rigger plan` reports | Scope |
|---|---|---|---|
| carries the status label (`R-SCHED-27`) | `R-SCHED-27` | nothing | in |
| carries the escalation label (`R-ESCALATE-10`) | `R-ESCALATE-10` | the card as escalated, never as refused or blocked | in |
| carries the epic label, or no kind of work selects it (`R-SCHED-11`) | `R-SCHED-11` | nothing | in |
| carries a hand label (`R-SCHED-44` to `R-SCHED-47`) | `R-SCHED-44` to `R-SCHED-47` | both: refused, naming each hand label it carries and no other reason, and blocked, naming each blocker | in |
| has no acceptance, or one that only restates its title (`R-CARD-7`, `R-CARD-8`) | `R-CARD-7` or `R-CARD-8` | both: refused for its acceptance, and blocked, naming each blocker | in |
| is selected by two or more kinds of work (`R-SCHED-12`) | `R-SCHED-12` | both: refused, naming each kind, and blocked, naming each blocker | in |
| carries labels selecting different tiers or providers for its maker (`R-LOOP-13`, `R-LOOP-16`) | `R-LOOP-13` or `R-LOOP-16` | both: refused, naming the role and each label, and blocked, naming each blocker | in |
| has its line of work, or a merged pull request from it, on the forge (`R-WORK-55`) | `R-WORK-55`, as it governs without the blocker; being blocked adds no escalation | both: refused, naming what the forge holds, and blocked, naming each blocker | in |
| is set aside by a clock-held run (`R-SCHED-63`) | both: the run never claims the card | blocked, naming each blocker | in |
| is in Ready while admission is closed, or its record cannot be read (`R-SCHED-3`, `R-SCHED-18`) | `R-SCHED-3`, beside `R-SCHED-18` for what the next run would pull | blocked, naming each blocker, in every state of admission | in |
