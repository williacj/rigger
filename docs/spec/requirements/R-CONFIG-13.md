ABOUTME: Requirement R-CONFIG-13 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-13 | `clock.poll` is live. Rigger reads it again as it sets the time of each poll, so a change made while `rigger run` runs sets the time of each poll after it, without a restart. A poll whose time is already set keeps it. `clock.poll` is a whole number of milliseconds from 1 to 86,400,000, and Rigger refuses a value outside that range, naming the key. The poll interval in force is the value of `clock.poll` that Rigger last read from a valid configuration. Its absence stays as `R-SCHED-30` and `R-SCHED-137` give. `R-SCHED-136` and `R-SCHED-137` bound a pull and a merge across a change. | the engine | the test suite | D40 |
