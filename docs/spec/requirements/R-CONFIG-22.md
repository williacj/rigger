ABOUTME: Requirement R-CONFIG-22 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-22 | Rigger refuses a configuration whose `temporal.address` names its host by an IP address while TLS is on, unless `temporal.tls` is an object that gives `serverName`. TLS is on where `temporal.tls` is `true` or an object, whatever else the object gives. The refusal names `temporal.address` and `temporal.tls.serverName`. | the config validator | the test suite | D40 |
