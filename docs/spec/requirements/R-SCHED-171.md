ABOUTME: Requirement R-SCHED-171 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-171 | Where the forge refuses a merge Rigger's lane asks for because the gate's own check has not passed at the pull request's head, Rigger asks for that merge again. It asks again 30 seconds after each such refusal, at most 15 times for one merge. It gives up only at the gate refusal that follows the fifteenth. Its states are in `### R-SCHED-171 — A merge the gate has not yet passed`. | the engine | the test suite | |

### R-SCHED-171 — A merge the gate has not yet passed

In this table, "a gate refusal" is the forge's refusal of the merge call that names the gate's own check, as failing, as pending or as having no record. "Not merged" and "refused" are the outcomes Rigger records for the merge's end.

| What Rigger meets, from its first merge call | Scope |
|---|---|
| the forge makes the merge | in: Rigger asks no more |
| any of the first 15 gate refusals of one merge | in: Rigger waits 30 seconds, reads the card again, and asks again only where it still answers a merge at the pull request and head it pulled |
| a gate refusal, then the forge makes the merge at any later call, the last included | in: merged |
| the sixteenth gate refusal of one merge | in: refused, naming the gate's check. The card stays where it is, and the next invocation reads it again |
| a gate refusal, then a read on which Rigger answers other than a merge, for whatever reason | in: not merged, with no further merge call; `R-RECORD-10` names the answer |
| a gate refusal, then the pull request at another head | in: not merged, with no further merge call |
| a gate refusal, then a read that fails | in: not merged, with no further merge call, and the card stays where it is |
| a gate refusal, then the pull request merged | in: not merged by Rigger; a later pull reads the merge, under `R-WORK-35` |
| a gate refusal, then a refusal for any other reason | in: Rigger answers that refusal as it would a first one |
| another merge queued behind this one | in: it waits until this merge ends, under `R-SCHED-15` |
| admission closes after the first merge call | in: Rigger goes on asking, since the card is already running (`R-SCHED-3`) |
| mergeability unknown, at a read or a merge call | out: `R-SCHED-26` governs it, its 60 seconds running from the first unknown answer since the merge's last gate refusal, or since its start where it has had none |
| a refusal naming any other check, or the gate's check as set by another app | out: Rigger does not ask again, and `R-RECORD-10` names why |
| a signal that ends the run | out: the signal ends it, whatever it waits on |
| a merge a person makes | out: Rigger makes no merge call |
