ABOUTME: Requirement R-CONFIG-5 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-5 | Rigger's verbs and the gate act only on the configuration in force, wherever another row names the consumer's configuration. While a config pin is present, a change to `rigger.config.mjs` that leaves the pin as it was changes nothing either does. | the engine, and the gate | the test suite | D38 |
