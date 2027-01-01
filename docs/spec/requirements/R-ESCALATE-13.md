ABOUTME: Requirement R-ESCALATE-13 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-ESCALATE-13 | The set of categories is Rigger's, and a consumer adds none. A consumer may name each category's destination, the owner or one of its roles. Its bound is in `### R-ESCALATE-13 — Escalation destinations`. | the engine | the config validator, for the destinations it refuses | D3, D49 |

### R-ESCALATE-13 — Escalation destinations

| What the configuration says | What Rigger does | Scope |
|---|---|---|
| no `escalate` key | every category goes to the owner | in |
| a category's key absent | that category goes to the owner | in |
| a category's destination `owner` | it goes to the owner | in |
| `ambiguous` to a declared role | a maker-raised ambiguity goes to that role; every other goes to the owner, except as `R-ESCALATE-37` gives | in |
| `ambiguous` to the kind's maker or one of its judges | the card goes to the owner | in |
| `critical` or `recorded-decision` to a declared role | refused, naming the category | in |
| any category to a role the configuration does not declare | refused, naming the role | in |
| any category to a value that is not a string | refused, naming the category | in |
| a key that is no category | refused, naming the key | in |
| `escalate` as a list of categories | refused, naming the key | in |
