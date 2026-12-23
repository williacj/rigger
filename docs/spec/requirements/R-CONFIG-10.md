ABOUTME: Requirement R-CONFIG-10 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-10 | `temporal.heartbeat.timeout` is how long the Temporal Service lets a dispatch's heartbeat lapse before it counts the dispatch dead. It is a whole number of milliseconds from 10,000 to 86,400,000, and 60,000 where the configuration gives none. Rigger refuses a value outside that range, naming the key. | the config validator | the test suite | D40 |
