ABOUTME: Requirement R-CONFIG-15 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-15 | Where Rigger reads the configuration again for a live setting and finds a setting that is not live changed, it keeps the value it started with until the next start of `rigger run`. The `temporal` key's connection settings, `address`, `namespace`, `tls` and `apiKeyEnv`, are among them. It records the change once, naming the key. | the engine | the test suite | D40 |
