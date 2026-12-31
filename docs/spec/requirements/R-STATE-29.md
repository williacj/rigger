ABOUTME: Requirement R-STATE-29 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-29 | A process's parent is the process that started it. A process descends from a dispatch while its parent is in the process group Rigger created for that dispatch, or descends from that dispatch. Once it has descended, it stays the dispatch's after its parent exits, whatever process group or working directory it moves to. Whenever `R-STATE-17`, `R-STATE-28` or `R-STATE-10` obliges Rigger to end a dispatch's processes, Rigger also ends every process descended from that dispatch, except as `### R-STATE-29 — A dispatch's descendants` allows. `R-STATE-12`, `R-STATE-13` and `R-STATE-19` apply to such a process as to one `R-STATE-17` obliges Rigger to end. For `R-STATE-26`, a read that showed it is a read of its dispatch's process group. | the engine | the test suite | |

### R-STATE-29 — A dispatch's descendants

Each row is one process that descended from a dispatch and left its process group. A read is one read of the process table that Rigger takes while the dispatch's command runs, or as it ends the dispatch.

In these rows, a process's parent is the process that started it, as the `R-STATE-29` row defines the word. A process that has exited is not descended from the dispatch at a read taken after it exits. A process that has descended stays the dispatch's after its parent exits, as the `R-STATE-29` row has it.

| What the reads showed | How Rigger ends the dispatch | Scope |
|---|---|---|
| a read showed it while its parent was in the dispatch's process group or descended from the dispatch, whatever a later read showed or whether a later read failed | as `R-STATE-17` obliges | in: ended |
| the same, and Rigger's next start confirms the process is still the one a read showed | Rigger's own exit runs past the fixed time of `R-STATE-28` | in: ended by Rigger's next start |
| the same, Rigger recorded it, and Rigger's next start confirms the process is still the one recorded | Rigger is killed outright | in: ended by Rigger's next start, as `R-STATE-10` has it |
| the same, and Rigger's next start cannot confirm the process at that pid is still the one recorded | Rigger is killed outright, or its own exit runs past the fixed time of `R-STATE-28` | out: the next start ends nothing at that pid, and records the process as not ended |
| the same, and Rigger had not yet recorded it | Rigger is killed outright | out: no record of it survives |
| no read showed it while its parent was in the dispatch's process group or descended from the dispatch, and a read failed while the dispatch ran that no later read settled, as `R-STATE-58` has it | any | out: Rigger records the dispatch and why in its place, as `R-STATE-19` records a group it cannot read |
| the same, and a later read settled that failure | any | out: a known escape, and no sign |
| no read showed it while its parent was in the dispatch's process group or descended from the dispatch, and no read failed | any | out: a known escape. An immediate double fork is the known case: a descendant starts a process that leaves the dispatch's process group, starts this one, and exits at once |
| it started after the last read before Rigger ended the dispatch's process group | any | out: no read could show it |
