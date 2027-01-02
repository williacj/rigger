ABOUTME: Requirement R-ESCALATE-28 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-ESCALATE-28 | Rigger escalates a card waiting on its checks as ambiguous at the first read that finds one of the consumer's own checks at its head failed, and dispatches no maker for it. Its comment on the card's issue (`R-ESCALATE-9`) names the pull request, its head and each failed check. It says Rigger cannot tell whether the work or its environment failed them. Rigger never escalates it as a fault that must not merge. Its states are in `### R-ESCALATE-28 — A card waiting on its checks`. | the engine | the test suite | D3 |

### R-ESCALATE-28 — A card waiting on its checks

In this table, a check's state is as `### R-SCHED-56 — The state of a consumer check` gives it, and "the bound" is the one `R-ESCALATE-29` sets.

| The consumer's checks at the card's head, as Rigger reads them | What follows | Scope |
|---|---|---|
| every one passed | Rigger merges the card under `R-SCHED-137` | in |
| one failed, whatever the others' states | Rigger escalates the card under `R-ESCALATE-28` at that read | in |
| none failed, some neither passed nor failed, and the wait is below the bound | the card stays where it is, and Rigger reads its checks again at its next read of the board | in |
| none failed, some neither passed nor failed, and the wait has reached the bound | Rigger escalates the card under `R-ESCALATE-29` | in |
| the read fails, or times out | the card stays where it is. Rigger names the read in its output and its record, and reads again at its next read of the board. A failed read escalates nothing | in |
| one failed, then passed on a re-run before Rigger read it | Rigger reads it passed, and the rows above answer the card | in |
| one failed and Rigger escalated the card, then it passed on a re-run, with the label still on | Rigger dispatches nothing for the card (`R-ESCALATE-10`) | in |
| one failed and Rigger escalated the card, then it passed on a re-run, and the owner removed the label | Rigger merges the card under `R-SCHED-137`, in the owner's column or in Review, whichever holds it | in |
| one failed and Rigger escalated the card, and the owner removed the label while it still fails | Rigger escalates the card again at its next read | in |
| one failed and Rigger escalated the card, then a re-run still running when the owner removed the label | the card waits on its checks, and its wait runs as `R-ESCALATE-29` gives it, the re-run's start counting as a start of one of those checks | in |
| the card's head or acceptance changed after its verdicts | — | out: it waits on its checks no longer, and its judges rule again (`R-LOOP-31`) |
| a judge has returned no sound verdict at the head and acceptance | — | out: it waits on no checks |
| the base branch's rules require no check but the gate's own | — | out: a card whose judges are all sound has no consumer check to wait on |
| the forge refuses a write of the escalation | — | out: `### R-ESCALATE-9 — An escalation partly written` governs it |
