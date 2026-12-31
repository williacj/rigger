ABOUTME: Requirement R-CONFIG-11 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-11 | `temporal.heartbeat.interval` is the time between two heartbeats of a dispatch, as the Temporal Service observes them within the tolerance `D40` rule 6 states. It is a whole number of milliseconds from 1,000, and four fifths of the timeout, rounded down, where the configuration gives none. Rigger refuses a value below 1,000, naming the key. It refuses an interval at or above the timeout, naming both keys. | the engine, and the config validator | the test suite | D40 |
