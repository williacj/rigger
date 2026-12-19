ABOUTME: Requirement R-SCHED-142 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-142 | Only GitHub's "blocked by" relationship on a card counts as that card's dependency. Each issue that relationship names is one of the card's blockers. Its cases are in `### R-SCHED-142 — What counts as a card's dependency`. | the engine | the test suite | |

### R-SCHED-142 — What counts as a card's dependency

| What the forge or the card holds | Counts as the card's dependency | Scope |
|---|---|---|
| GitHub's "blocked by" relationship on the card | yes: each issue it names is a blocker | in |
| a sub-issue or a parent issue of the card | no | in |
| prose in the card's body, such as "Blocked on #N" | no | in |
| a label on the card, whatever it names | no | in |
| an issue the card blocks | no: that relationship alone never makes the issue the card's blocker. Where GitHub also records the issue as blocking the card, as in a cycle or a card blocking itself, that record makes it one | in |
