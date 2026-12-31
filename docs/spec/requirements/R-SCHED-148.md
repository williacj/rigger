ABOUTME: Requirement R-SCHED-148 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-148 | A blocked card never keeps a run with no clock trigger declared from ending. Where every card a pull would otherwise claim is blocked, `rigger once`, and `rigger run` with no clock trigger declared, end as they do when the board drains. | the engine | the test suite | |
