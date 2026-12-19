ABOUTME: Requirement R-CONFIG-24 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-24 | `rigger run` and `rigger once` refuse to start, and exit non-zero, where a file `temporal.tls` names cannot be read. The refusal names the key and the file, and never shows the file's contents. A relative path in `temporal.tls` is taken from the top level of the consumer's repository. | the engine | the test suite | D40 |
