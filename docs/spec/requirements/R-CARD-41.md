ABOUTME: Requirement R-CARD-41 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CARD-41 | The card's author writes the acceptance. The author is the owner for a card the owner files, and the decomposing role for a card it produced. For a card Rigger opens from a clock trigger, the author is the one that trigger's configuration names, and the owner where it names none. Its cases are in `### R-CARD-41 — The author a clock trigger names`. | the card's author | the test suite | D2 |

### R-CARD-41 — The author a clock trigger names

A clock trigger whose work is a card may name, in the configuration, the author of the cards it
opens. In this table, that name is the trigger's author setting.

| The author setting on a clock trigger whose work is a card | The card's author | Scope |
|---|---|---|
| absent | the owner | in |
| `owner` | the owner | in |
| a role the configuration declares | that role | in |
| a name that is no declared role | none: Rigger refuses the configuration, under `R-SCHED-42` | in |
| a value that is not a string | none: Rigger refuses the configuration, under `R-SCHED-42` | in |
| any value not named above | none: Rigger refuses the configuration, under `R-SCHED-42` | in |
| any author setting on a trigger whose work is not a card | none from these rows | out: `R-SCHED-10` refuses it wherever the configuration offers no author on such a trigger |
