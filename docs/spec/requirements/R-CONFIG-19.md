ABOUTME: Requirement R-CONFIG-19 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-19 | Rigger refuses a configuration that gives `temporal.apiKeyEnv` while `temporal.tls` is `false`, and the refusal names both keys. Where TLS is on, `apiKeyEnv` is optional, and Rigger authenticates to the Service with the key held in the variable it names. | the config validator, and the engine | the test suite | D40 |
