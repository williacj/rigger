ABOUTME: Requirement R-VERDICT-13 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-VERDICT-13 | `rigger verdict` posts nothing, and names the reason, where the owner's input or the forge's state cannot make a verdict the gate reads at the pull request's head. The cases are in `### R-VERDICT-13 — When the owner's verdict is posted`. | the engine | the test suite | D25 |

### R-VERDICT-13 — When the owner's verdict is posted

| Case | What follows | Scope |
|---|---|---|
| a sound verdict ruling an item unmet | nothing posted, naming `R-VERDICT-4` | in |
| a sound verdict given a line naming what would make it sound | nothing posted | in |
| a verdict other than sound given no line naming what would make it sound | nothing posted, naming `R-VERDICT-3` | in |
| that line, or the reason for an insufficient coverage ruling, empty or holding a line break | nothing posted | in |
| an insufficient coverage ruling given no reason | nothing posted | in |
| a verdict outside the three `R-VERDICT-2` fixes | nothing posted | in |
| a ruling on an item number the acceptance does not hold, or on one item twice | nothing posted | in |
| no consumer config in the directory the verb runs in | nothing posted, naming the missing config | in |
| a consumer config there that Rigger refuses | nothing posted, naming the refusal | in |
| that config naming a repository other than the one the default branch's config names | nothing posted, naming both | in |
| no pull request at the number given, or one closed or merged | nothing posted | in |
| a pull request whose head is in another repository | nothing posted | in |
| a pull request whose branch names no card, or names a number that is no issue | nothing posted | in |
| a card whose acceptance holds no item the form check counts (`R-CARD-7`) | nothing posted | in |
| a read of the forge failing | nothing posted, naming the read | in |
| the head or the acceptance changed between the verb showing the verdict and posting it | nothing posted, naming the change | in |
| the post failing | the verb says the post failed, and posts no second time | in |
| a card whose kind names no owner judge | posted, as on any other card | in |
| a card no kind selects, or one carrying the epic label | posted, as on any other card | in |
| an owner's verdict already posted at the same head and acceptance | posted as a new verdict, leaving the earlier one as it was | in |
| the head or the acceptance changed after the verb last read them, before its comment landed | — | out: `R-GATE-7` |
| the Rigger the gate or the self-hosting check runs reading the card's acceptance differently from the Rigger the owner installed | — | out: `ARCHITECTURE.md`'s "The gate", `AGENTS.md`'s "Self-hosting" and `D35` rule 7 |
| an owner's account without write access to the repository | — | out: `ARCHITECTURE.md`'s "The gate" |
