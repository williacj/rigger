ABOUTME: Requirement R-STATE-19 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-19 | Where Rigger cannot end a process `R-STATE-17` or `R-STATE-10` obliges it to end, it records the process by name and command line as not ended, and waits on it no further. That holds only where Rigger may not signal the process, where the process outlives Rigger's kill for a bound Rigger sets, or where `R-STATE-56` allows. Except as `R-STATE-26` allows, where Rigger cannot read which processes a group or a dispatch's directory held, it records that group or directory in their place, and waits on it no further. | the engine | the test suite | |
