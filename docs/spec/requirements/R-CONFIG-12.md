ABOUTME: Requirement R-CONFIG-12 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-12 | Both heartbeat settings are live. Rigger reads them again as it decides each dispatch, so a change saved while `rigger run` runs applies without a restart. A change saved before that read applies to the dispatch, and one saved after it applies from the next dispatch Rigger decides. A dispatch keeps both values read for it, even where a worker starts it after a later change. | the engine | the test suite | D40 |
