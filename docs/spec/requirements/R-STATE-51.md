ABOUTME: Requirement R-STATE-51 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-51 | Before Rigger starts an attempt at a card, it ends every process in a process group it created for an earlier attempt at that card. It also ends every process of its own user working in a directory it made for that earlier attempt's dispatch, and every process descended from that dispatch, except as `### R-STATE-29 — A dispatch's descendants` allows. A process works in a directory, and descends from a dispatch, as `R-STATE-17` and `R-STATE-29` define each. `R-STATE-12`, `R-STATE-13` and `R-STATE-19` apply to each process this row obliges Rigger to end as to one `R-STATE-17` obliges it to end. | the engine | the test suite | D40 |
