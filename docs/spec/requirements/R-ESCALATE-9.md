ABOUTME: Requirement R-ESCALATE-9 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-ESCALATE-9 | Rigger posts each escalation to the owner as a comment on the card's issue, carrying what `R-ESCALATE-7` lists, and never leaves the escalation label on a card without that comment. A retried escalation may post the comment again, each copy naming the same category and reason. Its edges are in `### R-ESCALATE-9 — An escalation partly written`. | the engine | the test suite | D3 |

### R-ESCALATE-9 — An escalation partly written

| What the forge refused | What the board then shows | What follows | Scope |
|---|---|---|---|
| nothing, on the card's first escalation | the card in the owner's column, labelled, with one comment | — | in |
| nothing, on an escalation retried after a refused move or label | the card in the owner's column, labelled, with one copy of the comment for each invocation that posted it, each naming the same category and reason | — | in |
| the comment | nothing changed | a later invocation escalates the card again | in |
| the move, after the comment | the comment, the card in its column, no label | a later invocation escalates again, and the comment may repeat | in |
| the label, after the comment and the move | the comment, the card in the owner's column, no label | a later invocation escalates again, and the comment may repeat | in |
