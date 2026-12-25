ABOUTME: Requirement R-SCHED-149 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-149 | `rigger plan` names each card on the board that meets all of these, and for each names who acts next and why, as `### R-SCHED-149 — Cards nothing would pull` gives: | the engine | the test suite | |
| R-SCHED-152 | — the card is in a column Rigger works; | the engine | the test suite | |
| R-SCHED-153 | — the next run would neither pull nor refuse it; | the engine | the test suite | |
| R-SCHED-154 | — it carries no escalation label; | the engine | the test suite | |
| R-SCHED-155 | — it does not carry a hand label (`R-SCHED-44`) together with either the epic label or no kind of work selecting it; | the engine | the test suite | |
| R-SCHED-156 | — `rigger plan` names it under no other requirement; | the engine | the test suite | |
| R-SCHED-157 | — it is not a card in Ready that a blocker holds (`R-SCHED-143`) and that either carries the epic label or is selected by no kind of work, for which `R-SCHED-145` has `rigger plan` report nothing. | the engine | the test suite | |

### R-SCHED-149 — Cards nothing would pull

| Row | The card, as L2 reads it at the head | Who acts next | What `plan` names |
|---|---|---|---|
| T1 | its acceptance returned at its pull request's head and current acceptance (`coverage-returned`) | its author | the pull request, the judge and the judge's reason |
| T2 | every agent judge sound, and the owner's marker at its head absent, naming a provider, edited or unreadable (`owner-owed`) | the owner | the pull request, its head, and which of those holds |
| T3 | its judges sound, the gate refusing only for consumer checks still running (`gate-refuses`) | no one yet: the forge | the pull request and each check it waits on |
| T4 | its judges sound, the gate refusing for a consumer check that failed (`gate-refuses`) | the owner | the pull request and each failed check |
| T6 | its judges sound, the forge reading its mergeability as other than mergeable (`mergeability-unknown`) | no one yet: the forge | the pull request and the mergeability read |
| T7 | the forge refusing its pull request's diff to a judge (`diff-refused`) | no one yet: the forge | the pull request and the refusal |
| T8 | its kind naming no agent judge, or no agent judge owing a marker at its head (`judges-settled`) | no one yet: Rigger, at its next pull | the pull request and that reason |
| T9 | an epic, or no kind of work selecting it (`no-kind`), carrying no hand label and, in Ready, with its blockers read and none holding it | no one: not Rigger's work | the card and that reason |
| T10 | the board holds no card in a column Rigger works | — | that the board holds no work, with no count |

A card in T3 and T4 at once takes each row's line. A card with an escalation label stays as `R-ESCALATE-10` names it. A refused card stays as `R-SCHED-46` and `R-SCHED-12` report it. A card in Ready that a blocker holds, or whose blockers Rigger could not read, stays as `R-SCHED-143` and `R-SCHED-145` report it.
