ABOUTME: Requirement R-STATE-56 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-56 | As Rigger ends a dispatch, it cannot always tell whether a process its reads showed is the dispatch's. `### R-STATE-56 — A process Rigger cannot tell is the dispatch's` marks each such process in. Rigger does not signal a process so marked. It records that process as not ended, by its number, and by name and command line where Rigger still holds them, and waits on it no further. The record never lacks the number, but it can lack a name or a command line that a read gave. | the engine | the test suite | |

### R-STATE-56 — A process Rigger cannot tell is the dispatch's

Each row is one process that Rigger's reads showed as Rigger ended a dispatch. A read here is one Rigger makes for that dispatch, and one read can be made for several. A read that began before the dispatch's command returned does not show that the group is another program's, since a clock that moved can look the same. The system can give the number of a process or a group to another program once it is free. A read shows descent only through the group where nothing but the group's number ties the process to the dispatch. A later row bounds the rows above it.

| What the reads showed | Scope |
|---|---|
| a read listed it in the dispatch's process group, and neither that read nor a later one that listed it confirmed the group as the one Rigger created | in |
| a read was the first to show it descended from the dispatch, and showed that only through the group. That read began before any read had shown the group empty. It answered once another read or a signal had shown the group empty | in |
| only reads that confirmed the group by nothing but when its processes started listed it there, or showed it descended through the group. The ending that made them left it running, and Rigger has begun no group ending and no start since | in |
| any of the above, and a read shows that the group is another program's | out: the group's number no longer says whose it is. This row gives Rigger no leave to signal it on that number. Rigger can still record it as not ended, where a read that began before that one listed it |
| the same, that read shows a process of the group as started before the leader Rigger recorded, it lists this process or lists no live leader, no read gives this process another start time, and Rigger is not starting | in: a clock moved back can show the dispatch's own group so |
| any of the above but the second row's, in the ending of a command that has returned or been stopped, or at Rigger's own exit. The process had left the group, or was never in it, by the time Rigger ended the group or found it empty. No failed read made for the dispatch was then unsettled | out: Rigger can record it, and need not. This row gives Rigger no leave to signal it |
| any of the above, and a read shows it working in a directory Rigger made for the dispatch | out: Rigger ends it as `R-STATE-17` obliges |
| any of the above, and a read shows no process with its number, or only one that has exited | out: it is gone, as `R-STATE-38` has it |
| any other process | out |
