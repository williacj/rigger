ABOUTME: Requirement R-STATE-56 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-56 | As Rigger ends a dispatch, its reads can show a process that Rigger cannot tell is the dispatch's. `### R-STATE-56 — A process Rigger cannot tell is the dispatch's` marks each such process in. Rigger sends a process so marked no signal by its own number. A kill of the whole group reaches it only where Rigger ends that group as the one it created. Rigger records that process as not ended, by its number, and by name and command line where Rigger still holds them, and waits on it no further. The record never lacks the number, but it can lack a name or a command line that a read gave. | the engine | the test suite | |

### R-STATE-56 — A process Rigger cannot tell is the dispatch's

Each row is one process. A read here is one Rigger makes for the dispatch before Rigger's own exit begins, and one read can be made for several dispatches. The system can give the number of a process or a group to another program once it is free. A read that began before the dispatch's command returned does not show that the group is another program's, since a clock that moved can look the same.

A read shows a process only through the group where it lists the process in the dispatch's group, or shows it descended from the dispatch, and nothing but the group's number ties it to the dispatch.

A read ties the group to the dispatch where any of these holds:

- the command runs throughout the read;
- the read lists the group's leader at the start time Rigger recorded;
- the read lists a process, by number and start time, that the last read to tie the group listed there.

A read made after the command's own ending that lists nothing alive there does not count as one that tied the group.

A later row bounds the rows above it.

| What the reads showed | Scope |
|---|---|
| reads showed it only through the group, and none of them tied the group to the dispatch. The first of them answered before any read or signal had shown the group empty or another program's. The ending that made them left it running, and Rigger has begun no group ending and no start since. A failed read made for the dispatch is not settled | in |
| a read of the whole process table was the first to show it, only through the group, and lists no leader there. As that read began, no read or signal had shown the group empty or another program's. As it answered, one had | in, whether or not a read failed |
| a read begun once the command had returned lists it in the group, and lists there a process that started before the leader Rigger recorded. The read does not list that leader at its recorded start. As it answered, no read or signal had shown the group empty or another program's. No read gives this process another start time, and Rigger is not starting | in, whether or not a read failed: a clock moved back can show the dispatch's own group so |
| the first row's but not the third row's, and a read shows that the group is another program's | out: the group's number no longer says whose it is |
| any of the above, and a read shows it working in a directory Rigger made for the dispatch | out: Rigger ends it as `R-STATE-17` obliges |
| any of the above, and a read shows no process with its number, or only one that has exited | out: it is gone, as `R-STATE-38` has it |
| any other process | out |

This requirement never gives Rigger leave to signal a process. Rigger can still record as not ended, by its number, a process that a read showed only through the group and that this table marks out, until a read shows it gone.
