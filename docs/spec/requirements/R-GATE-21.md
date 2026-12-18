ABOUTME: Requirement R-GATE-21 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-21 | `rigger setup-gate` writes no part of the private key it is given to its standard output, its standard error, or any file under the repository or Rigger's state directory. The secret `GATE_APP_PRIVATE_KEY` is the one place it writes the key. | the engine | the test suite | |
