ABOUTME: Requirement R-WORK-50 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-50 | A maker Rigger dispatches, on any provider Rigger ships and on each host Rigger supports, can bring its card's line of work up to date, under the settings Rigger gives a consumer for that provider. A line of work is up to date where it contains the head commit of the repository's main line, as the forge held it when the maker read it. Its states are in `### R-WORK-50 — Bringing a line of work up to date`. | the engine | the test suite | |

### R-WORK-50 — Bringing a line of work up to date

In this table, "the head" is the head commit of the repository's main line as the forge held it when the maker read it. "The forge's line" is the card's line of work as the forge holds it once the maker's dispatch ends.

| Situation | Scope |
|---|---|
| the card's line of work already contains the head | in: nothing changes on the forge |
| the head joins the line of work with no conflict | in: the forge's line contains the head and every commit it held when the maker began |
| a conflict the maker resolves | in: the forge's line contains the head, the maker's resolution, and every commit it held when the maker began |
| a conflict the maker cannot resolve | in: the maker escalates the card as ambiguous (`R-ESCALATE-19`), naming each path in conflict; the forge's line gains no commit that leaves a conflict unresolved |
| reading the main line from the forge fails, or the maker ends that read unanswered | in: the maker escalates the card as ambiguous, naming the read and how it failed; the forge's line gains no commit of the unfinished update |
| that read still unanswered when the dispatch's time runs out | in: the dispatch has failed under `R-LOOP-15`; the forge's line gains no commit of the unfinished update |
| the forge refuses the push of the updated line, or the push fails | in: the maker escalates the card as ambiguous, naming the push and how it failed |
| the forge's line moved after the maker's workspace was made | in: the maker replaces none of the forge's commits; it brings them into its line, or escalates the card as ambiguous naming both heads |
| the main line moves on after the maker read it | in: the forge's line contains the head the maker read; whether it conflicts with the later head is read again, as `### R-SCHED-26 — Unknown mergeability at a merge` answers |
| a provider Rigger does not ship, or a host Rigger does not support | out |
