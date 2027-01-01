ABOUTME: Requirement R-LOOP-53 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-53 | Where Rigger escalates a card because its maker delivered nothing (`R-LOOP-21`), the escalation says what that maker's provider reports refusing it, and how many times. It says so whether it goes to the owner or to a role. It quotes nothing of a refused call but what `### R-LOOP-53 — What the maker's provider refused` gives, and nothing of the provider's reason. | the engine | the test suite | D3 |

### R-LOOP-53 — What the maker's provider refused

A command's first word is its text up to the first space, tab or line break. A plain word is one to 20 characters: a lower-case ASCII letter, then lower-case ASCII letters, digits, `.`, `_` or `-`. A plain tool name is one to 32 ASCII letters and nothing else.

| What the provider reports | The escalation says |
|---|---|
| a refused call of a tool that is not its shell, whose name is plain | the tool's name, and how many of its calls were refused |
| a refused call of any other tool, as one a connector supplies | how many such calls, with no name |
| a refused shell command whose first word is plain | that word, and how many refused commands start with it |
| a refused shell command whose first word is not plain, as a path, an assignment or a quoted word is not | how many such commands, with none of their text |
| several commands joined in one shell command | as the rows on a shell command give for the first word of the whole, so `cd x && npm test` gives `cd` |
| one refusal reported more than once under one id | it counts once |
| a refusal reported with no id | it counts by itself |
| no refusal | that the provider reported refusing nothing |
| nothing Rigger can read, as where the output holds no report or a broken one | that Rigger could not read what was refused |
| anything, where Rigger does not read that provider's refusals | that Rigger does not read them, naming the provider |
| a refused shell command whose first word is plain and is itself a secret | out: the word is given |
