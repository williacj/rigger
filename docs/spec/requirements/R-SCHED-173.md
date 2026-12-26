ABOUTME: Requirement R-SCHED-173 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-173 | Where the forge refuses a merge Rigger asks for, and Rigger, reading the card again, still answers that merge at the same pull request and head, Rigger escalates the card to the owner as ambiguous, quoting the forge's refusal. Its states are in `### R-SCHED-173 — A merge the forge refuses`. | the engine | the test suite | |

### R-SCHED-173 — A merge the forge refuses

A refusal that names several causes is answered as if it named only the one Rigger reads from it.
Where the forge still refuses once that one has cleared, the next refusal is answered in its turn.

A refusal names a check where it holds a whole sentence of GitHub's on it, such as `Required status check "ci" is pending.`, and both of these are true. The sentence starts a line of the message or follows a full stop there. The text beside such sentences leaves no quote open on its line. Of several checks so named, Rigger reads the gate's own, and otherwise the first.

Rigger reads such sentences in any order, on one line or several, beside other sentences whose quotes are all closed. A letter of any script counts as a letter, with its accents, and a space of any kind between sentences counts as a space. An apostrophe in a word or at its end is no quote.

Rigger may misread a refusal where any other punctuation or typography changes where a sentence or a quote ends. The same holds where a check's own name holds a quote mark or a line break. Rigger may then do any of these:

- escalate the card when it need not;
- not ask for the merge again where `R-SCHED-171` has it ask, or ask again where it need not;
- leave the card where it is at every run, with nothing on the board, the card or the pull request to say so.

| What the forge answers the merge call | What Rigger does | Scope |
|---|---|---|
| a refusal for any cause no row below names, one Rigger does not know included, as a 403 or a 422 whose message names no cause Rigger knows | reads the card again, and escalates it where it still answers that merge | in |
| the same, and on the second read Rigger answers other than that merge, without refusing the card, or the pull request is at another head | escalates nothing: a conflict is as `R-CONFLICT-1` has it, and otherwise the card stays where it is and a later pull answers it | in |
| the same, and the second read fails, or Rigger refuses the card on it, as where it cannot read the timeline of an Owner card's issue | escalates nothing, leaves the card where it is, and reports the failure or the refusal, naming the card | in |
| the same, for a card the owner has already answered such an escalation of | escalates it again, once for each merge the forge refuses | in |
| the same, and before it escalates the card Rigger stops, its settle of the merge is ended, or it cannot record the merge's end | leaves the card where it is, and a later run asks for the merge again | out |
| the same, and what the second read showed changes before Rigger has written the escalation | escalates it on that read | out |
| a refusal because the head moved or the base branch changed, or any refusal where the pull request is closed or merged already | leaves the card where it is, and a later pull reads it again | out |
| a refusal for a conflict | as `R-CONFLICT-1` has it | out |
| a refusal because mergeability is unknown | as `R-SCHED-26` has it | out |
| a refusal naming the gate's own check as failing, as pending or as having no record | as `R-SCHED-171` has it, the sixteenth refusal included | out |
| a refusal naming any other check as pending | leaves the card where it is, and a later pull reads it again | out |
| no answer, none in time, a fault of the forge (5xx), or a limit on how many calls it takes. A 429 shows such a limit, and so does a message that holds the words "rate limit" before its first quote mark and names no cause Rigger knows | records the failure, and a later run tries again | out |
