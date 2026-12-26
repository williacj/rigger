ABOUTME: Requirement R-LOOP-51 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-51 | Where a card's kind names no owner judge, an owner's verdict at its pull request's head and current acceptance stops Rigger merging it as `### R-LOOP-51 — An owner's verdict no kind asked for` gives. The owner is asked for no verdict by this row, and the absence of one stops nothing. | the engine | the test suite | |

### R-LOOP-51 — An owner's verdict no kind asked for

| The owner's verdict | What Rigger does | Scope |
|---|---|---|
| none | nothing on its account | in |
| sound, with every item met and the coverage covered | nothing on its account | in |
| a fault that must not merge, no owner's answer to an escalation following it | escalates the card in that category, whatever its other judges rule | in |
| a fault that must not merge, ruled before an owner's answer to an escalation | is answered as needs revision, as `R-ESCALATE-34` has it | in |
| needs revision, or sound with an item unmet, every other judge sound | continues the card's maker, given that verdict, whatever rounds are spent | in |
| the same, another judge also needing revision, and none owing a verdict or returning the acceptance | continues the card's maker, given each of those verdicts, within the bound of `R-LOOP-9` | in |
| the same, another judge owing a verdict or returning the acceptance | does first what that judge's state asks, and merges nothing meanwhile | in |
| sound, with the coverage ruled insufficient, every other judge sound | returns the acceptance to its author, as for any judge | in |
| edited, unreadable or naming a provider, every other judge sound | merges nothing, and names which of those holds | in |
| either of those two, another judge not sound | does what that judge's state asks, and merges nothing meanwhile | in |
| at an earlier head or an earlier acceptance | nothing on its account | out: `R-GATE-7` |
| posted after Rigger's last read before the merge | — | out: the merge was already decided |
