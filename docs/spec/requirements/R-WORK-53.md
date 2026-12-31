ABOUTME: Requirement R-WORK-53 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-53 | A maker Rigger dispatches, on any provider Rigger ships and on each host Rigger supports, can replace the body of the open pull request from its card's line of work, under the settings Rigger gives a consumer for that provider. Its states are in `### R-WORK-53 — Replacing a pull request's body`. | the engine | the test suite | |

### R-WORK-53 — Replacing a pull request's body

In this table, "the pull request" is the open pull request from the card's line of work.

| Situation | Scope |
|---|---|
| the forge accepts the body | in: the pull request holds the body the maker wrote, and nothing else of it changes |
| the forge refuses the edit | in: the maker escalates the card as ambiguous (`R-ESCALATE-19`), naming the refusal |
| the edit fails, or the maker ends it unanswered | in: the maker escalates the card as ambiguous, naming the edit and how it failed, whatever body the forge then holds |
| the edit still unanswered when the dispatch's time runs out | in: the dispatch has failed under `R-LOOP-15` |
| more than one open pull request from the card's line of work | in: the maker replaces no body, and escalates the card as ambiguous naming each pull request |
| a pull request from another line of work, or of another repository | in: the maker replaces no body there, under `R-WORK-54` |
| no open pull request from the card's line of work | out: the maker has no body to replace, and `R-WORK-18` answers the card |
| what a replaced body changes in judging, in rounds or at the gate | out: this row states nothing of it |
| a provider Rigger does not ship, or a host Rigger does not support | out |
