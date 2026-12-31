ABOUTME: Requirement R-LOOP-26 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-26 | Rigger escalates a card as ambiguous, naming the judge and each failure, where all of these hold for one of the card's judges: | the engine | the test suite | D3 |
| R-LOOP-27 | — the judge's dispatch has failed under `R-LOOP-50` twice at one head and one acceptance; | the engine | the test suite | |
| R-LOOP-28 | — the judge left no verdict between the two failures, counting a verdict left by a dispatch that failed by running past its time; | the engine | the test suite | |
| R-LOOP-29 | — Rigger raised no escalation for the card between the two failures. | the engine | the test suite | D3 |
