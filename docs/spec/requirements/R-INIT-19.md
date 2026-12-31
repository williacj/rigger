ABOUTME: Requirement R-INIT-19 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-INIT-19 | In a repository already holding `rigger.config.mjs`, `rigger init` given the `engineering` starter writes what `R-INIT-24` has it write, whatever the configuration in force holds and whatever wrote it. Its cases are in `### R-INIT-19 — The engineering starter over a configuration already there`. | the engine | nothing yet | |

### R-INIT-19 — The engineering starter over a configuration already there

Each case is `rigger init` given the `engineering` starter, in a repository already holding `rigger.config.mjs`. In each, its output also names each file it left (`R-INIT-12`).

| The configuration in force | Writes into the repository | Output also names | Exit status | Scope |
|---|---|---|---|---|
| importing it throws | each file `R-INIT-24` has it write | that it was not read, and why | non-zero | in: `R-INIT-21` |
| it imports, and its default export is absent or is not plain data | each file `R-INIT-24` has it write | that it was not read, and why | non-zero | in: `R-INIT-21` |
| it imports as plain data, and the config validator refuses it for something other than a placeholder | each file `R-INIT-24` has it write | each refusal the config validator gives | non-zero | in: `R-INIT-21` |
| it holds the core's starter config, its board's project still the placeholder, whatever wrote it | each file `R-INIT-24` has it write | each role the engineering starter config declares that it does not | zero | in: `R-INIT-20`, since `R-INIT-18` has the config validator refuse it for its placeholders alone |
| it imports as plain data, and the config validator refuses it for nothing but placeholders | each file `R-INIT-24` has it write | each role the engineering starter config declares that it does not | zero | in: `R-INIT-20` |
| a config pin is present, and Rigger refuses it under `R-CONFIG-6` | each file `R-INIT-24` has it write | why Rigger refused the pin, as `### R-CONFIG-6 — A config pin Rigger refuses` gives it | non-zero | in: `R-INIT-21` |
| it imports as plain data, and the config validator accepts it | each file `R-INIT-24` has it write | each role the engineering starter config declares that it does not | zero | in: `R-INIT-20` |
| a write `rigger init` attempts fails | — | — | — | out: no row yet states it |
