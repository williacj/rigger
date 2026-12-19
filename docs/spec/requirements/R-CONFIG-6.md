ABOUTME: Requirement R-CONFIG-6 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-6 | Rigger refuses, naming why, where a config pin is present but names no configuration it can read. The cases are in `### R-CONFIG-6 — A config pin Rigger refuses`. | the engine, and the gate | the test suite | D38 |

### R-CONFIG-6 — A config pin Rigger refuses

| The config pin | What follows | Scope |
|---|---|---|
| not one JSON object whose only key is `config` | refused, naming the pin's form | in |
| `config` not 40 lowercase hexadecimal digits | refused, naming the value | in |
| `config` naming a commit Rigger cannot read in the repository it reads the pin from | refused, naming the commit | in |
| `config` naming a commit holding no `rigger.config.mjs` | refused, naming the missing configuration | in |
| `config` naming a commit whose `rigger.config.mjs` the config validator refuses | — | out: the rows naming the config validator rule on the configuration in force (`R-CONFIG-5`) |
| `config` naming a commit the default branch does not reach | — | out: `D38`'s notes on rule 3 |
| present only on a pull request's head | — | out: `R-CONFIG-4` |
