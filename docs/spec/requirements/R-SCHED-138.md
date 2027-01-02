ABOUTME: Requirement R-SCHED-138 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-138 | A run with no clock trigger declared does not end when the board drains while a card waits on its checks and all of these hold for it. The run ends at the first drain at which no such card remains. Withdraws R-SCHED-57. Its states are in `### R-SCHED-138 — A no-clock run held up by a card waiting on its checks`: | the engine | the test suite | D41 |
| R-SCHED-58 | — the card carries no escalation label; | the engine | the test suite | |
| R-SCHED-59 | — admission is open; | the engine | the test suite | |
| R-SCHED-60 | — the run has not set the card aside, or the card carried the escalation label when the run set it aside or after, and a read has since found the label gone; | the engine | the test suite | |
| R-SCHED-61 | — the card's wait, as Rigger last read it, has not reached the bound `R-ESCALATE-29` sets. | the engine | the test suite | |

### R-SCHED-138 — A no-clock run held up by a card waiting on its checks

In this table, "the card" is a card waiting on its checks for which `R-SCHED-58` to `R-SCHED-61` hold.

| At a drain of a run with no clock trigger declared | What follows | Scope |
|---|---|---|
| no card waits on its checks | the run ends | in |
| the card | the run stays up, and while it reaches the Temporal Service, reads the board again within its interval (`R-SCHED-137`) | in |
| the card, whose checks then all pass | Rigger merges it under `R-SCHED-137`, and the run ends at the first drain at which no such card remains | in |
| the card, one of whose checks then fails | Rigger escalates it under `R-ESCALATE-28`, and it holds the run up no longer | in |
| the card, whose wait then reaches the bound | Rigger escalates it under `R-ESCALATE-29`, and it holds the run up no longer | in |
| the card, whose head or acceptance then changes | it waits on its checks no longer, and Rigger answers it as any card whose verdicts are stale | in |
| the card, whose escalation the forge then refuses | the run sets it aside, and it holds the run up no longer | in |
| the card, while a read of the board fails | the run stays up until the card's wait, as Rigger last read it, reaches the bound | in |
| the card, while the run cannot reach the Temporal Service | the run stays up, tries the Service at each interval, and reads the board again at the first try that reaches it (`R-SCHED-132`) | in |
| a card waiting on its checks that carries the escalation label, or that the run set aside and that has carried no escalation label since, or any card while admission is closed | it holds the run up not at all | in |
| a card the run set aside that carried the escalation label then or after, whoever added it, once a read of the board finds the label gone | it waits on its checks as any card does, and holds the run up while `R-SCHED-58` to `R-SCHED-61` hold for it | in |
| the card, and a pull while the run stays up finds a card in Ready and a slot free | Rigger claims the Ready card under `R-SCHED-6` | in |
| a signal, or the owner unloading the launchd job | — | out: the signal ends the run, whatever holds it up |
| `rigger once` | — | out: `once` ends after its one card |
| a clock trigger declared | — | out: `R-SCHED-28` keeps the run up |
