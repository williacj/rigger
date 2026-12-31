ABOUTME: Requirement R-GATE-44 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-44 | `rigger setup-gate` writes no part of any secret the App's creation carries to its standard output, its standard error, or any file under the repository or Rigger's state directory. Those secrets are the confirmation's code, and the App's private key, webhook secret and client secret. | the engine | the test suite | |
