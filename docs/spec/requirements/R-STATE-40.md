ABOUTME: Requirement R-STATE-40 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-40 | While a sign stands in its record, Rigger starts no dispatch for the repository it works on that host, whatever role or card the dispatch is for. `### R-STATE-40 — Signs Rigger stops on` bounds each sign. A sign is one `R-STATE-46` names, or any of these, each until the condition it names: | the engine | nothing yet | |
| R-STATE-31 | — a process of a dispatch that Rigger could not end, as `R-STATE-19` has it, until Rigger shows it gone; | the engine | the test suite | |
| R-STATE-33 | — Rigger's record of the processes it must still clean up, where Rigger cannot read it, until Rigger reads it; | the engine | the test suite | |
| R-STATE-34 | — a write of that record that failed or did not complete, and left it without a process the write would have named, until Rigger shows that process gone. | the engine | the test suite | |

### R-STATE-40 — Signs Rigger stops on

Each row is one thing Rigger knows of an earlier dispatch's process, or of its record, at the moment it would start a dispatch. A read of a dispatch is a read of its process group, of each of its directories, and of each process Rigger recorded as descended from it. A read that fails shows nothing. A survivor is as `### R-STATE-41 — A failed read of a running dispatch` defines it.

| What Rigger has | Scope |
|---|---|
| a process of a dispatch that Rigger could not end, and a later read shows a process at its pid that is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, and a later read cannot tell whether the process at its pid is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, where the sink refused the event recording it | in: a sign, as any process Rigger could not end |
| a process of a dispatch that Rigger could not end, and a later read lists no process at its pid, or one that is not the one Rigger recorded | out: shown gone, so no sign |
| a process of a dispatch that Rigger could not end, now exited and not yet reaped by its parent | out: shown gone, so no sign |
| a descendant a later start cannot confirm is still the one recorded because a read shows it is another process, recorded as not ended under `### R-STATE-29 — A dispatch's descendants` | out: shown gone, so no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read while Rigger runs, whose failure neither stands nor is settled under `R-STATE-41` | out: not yet a sign. `### R-STATE-41 — A failed read of a running dispatch` gives the run's outcome |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, whose failure stands under `R-STATE-41` or that a start found recorded, and every later read of it failed | in: a sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and a later read of it succeeded and showed no process of its dispatch alive, as `R-STATE-44` has it, whatever its identity | out: no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and a later read of it succeeded while its dispatch's command still ran in the run that started it | out: settled, as `R-STATE-44` has it, so no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, still the one recorded, and a later read of it succeeded once its dispatch's command had returned and showed processes of it alive | in: a sign, once its failure stands. A start ends those processes, as `R-STATE-35` has it, and a running Rigger does, as `R-STATE-48` has it. The sign stands until a later read shows no process of the dispatch alive, every survivor among them, whatever that read shows of the group's or directory's identity |
| a group recorded in place of the processes Rigger could not read, whose id a later read shows is now another group's. That read showed no other process of its dispatch alive, every survivor among them | out: no longer the one recorded, so no sign |
| a directory recorded in place of the processes Rigger could not read, gone from its path or replaced there. A later read showed that, and showed no other process of its dispatch alive, every survivor among them | out: no longer the one recorded, so no sign |
| a group or directory recorded in place of the processes Rigger could not read, no longer the one recorded. The read showing that came once its dispatch's command had returned, and showed a process of its dispatch alive, or did not show every survivor gone | in: a sign, once its failure stands, as for processes alive; it stands until a later read shows no process of the dispatch alive, every survivor among them |
| a process still working in such a directory after it left its path | out: no read can find it there, as no read showed it |
| a record Rigger cannot read, at a start or while it runs | in: a sign, and at a start `R-STATE-11` holds as well |
| a recorded group Rigger cannot confirm is the one it recorded | out of `R-STATE-40`: `R-STATE-11` governs alone, and has the start start no work |
| a write of the record that failed while Rigger runs, leaving the record without a process the write would have named | in: a sign, until that process is shown gone |
| at a start, a write of the record that did not complete, where Rigger can read what that write would have named | in: a sign, until each process it named and the record does not is shown gone |
| at a start, a write of the record that did not complete, where Rigger cannot read what that write would have named | in: a record Rigger cannot read |
| a write of the record that failed outright, after which Rigger was killed outright | out: the next start has nothing to read the failure from |
| a write that left the record without a process the write would have named, where each later write of it failed, no unfinished write remained at Rigger's own exit, and Rigger had not shown the process gone by then | out: the next start has nothing to read the failure from. Rigger names the sign on standard error at that exit, as `R-STATE-37` names it |
| a process Rigger saw and had not yet recorded when it was killed outright, as `### R-STATE-29 — A dispatch's descendants` has it | out: no record of it survives |
| a dispatch's start in the event record with no end, whose process group Rigger was killed outright before recording | out: the start event names no group and no directory identity, so no read could show the sign gone |
| a process no read showed, where no read failed; an immediate double fork's grandchild is the known case | out: a known escape, which `### R-STATE-29 — A dispatch's descendants` names |
| a process that started after the last read before Rigger ended its dispatch's process group | out: no read could show it |
| a record removed by anyone but Rigger | out: Rigger cannot tell it from no record |
| a process of a command that is not a dispatch, which Rigger could not end | out: it belongs to no dispatch. `R-STATE-19` still records it |
| a sign another engine holds, for another repository on the same host | out: each engine stops on the signs in its own record |
| a dispatch on another host | out: `D11` keeps one engine per repository, and `D13` makes macOS v0's only host |
