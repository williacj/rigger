ABOUTME: Requirement R-STATE-26 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-26 | Rigger's record of forced ends holds only what its reads of the process table can show. Before Rigger kills a process group, its reads may list none of the group's processes for as long as it reads while the system still reports the group present. Rigger then cannot read which processes the group held, as `R-STATE-12` and `R-STATE-19` put it. After the kill, a read shows the processes it lists, because a process Rigger killed can still be reported present while it exits. A process that no read of its group or of a dispatch's directory showed, while those reads showed which processes the group or directory held, is outside `R-STATE-12`, `R-STATE-13` and `R-STATE-19`, and Rigger need not record it. | the engine | the test suite | |
