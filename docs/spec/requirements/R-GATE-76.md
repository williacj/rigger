ABOUTME: Requirement R-GATE-76 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-76 | `rigger setup-gate`, run by a process descended from a dispatch as `R-STATE-29` defines descent, writes no setting in each case `### R-GATE-76 — The dispatch descendants setup-gate refuses` marks in scope. In each such case it says it refuses because its process descends from a dispatch, and exits non-zero. This row gives no outcome to a run in a case that table marks out. The dispatched agent can still write the same settings through `gh` itself (`R-SAFE-4`). | the engine | the test suite | |

### R-GATE-76 — The dispatch descendants setup-gate refuses

Each row is one process that runs `rigger setup-gate`, as it stands when the run starts. A descendant is a process descended from a dispatch, as `R-STATE-29` defines descent. A dispatch's mark is what Rigger gave that dispatch's command to mark the dispatch. A process's environment is replaced where it holds no dispatch's mark, whether the mark is absent from it, empty, or names no dispatch.

A local record is a record of a dispatch's processes, as `### R-STATE-29 — A dispatch's descendants` uses the word, that Rigger keeps in a worktree of the repository the run is in. A local record places a process where it puts that process in a dispatch's process group or among that dispatch's descendants. It places it whether or not Rigger has ended that dispatch.

A live ancestor is one a read of the process table, taken as the run starts, reaches from the process by following the parent it lists for each process. An ancestor that has exited is not live, and neither is any ancestor above one that has exited.

Every process that runs `rigger setup-gate` meets at least one row. The first row it meets decides its scope. So a descendant whose environment was replaced, and that a local record places itself or through a live ancestor, is in, whatever a later row holds of it.

| Descends from a dispatch | Its environment | What a local record places | A worktree of the run's repository holds the dispatching engine's record | Its own record | Its parent | Scope |
|---|---|---|---|---|---|---|
| no | holds a dispatch's mark | — | — | — | — | out: it descends from no dispatch, so `R-GATE-76` does not bind it. This table neither requires nor forbids that `rigger setup-gate` refuse it |
| no | holds no dispatch's mark | — | — | — | — | out: it descends from no dispatch, so `R-GATE-76` does not bind it. The owner's own run of `rigger setup-gate` is one |
| yes | holds its own dispatch's mark | any | any | any | any | in: refused |
| yes | holds another dispatch's mark | any | any | any | any | in: refused |
| yes | replaced | the process, or a live ancestor of it | any | any | any | in: refused |
| yes | replaced | nothing | no | any | any | out: nothing kept in the repository the run is in places the process in a dispatch, so no run there can tell it from a process no dispatch started |
| yes | replaced | neither the process nor a live ancestor of it | any | a read showed it, and no record holds it because Rigger's write of it failed | exited | out: no record holds it, and the parent a record could have linked it through has exited |
| yes | replaced | one or more ancestors of it, none of them live, and not the process | any | any | any | out: the live parent chain reaches none of the ancestors a local record places, so nothing the run can read links the process to a dispatch |
| yes | replaced | nothing. A process the rows of `### R-STATE-29 — A dispatch's descendants` beginning "no read showed it" describe is one, where no local record places the process itself or any ancestor of it. No read may ever have shown it, and a worktree of the run's repository must hold the dispatching engine's record | any | any | any | out: no record kept in a worktree of the repository the run is in places the process or an ancestor of it, so nothing the run can read there tells it from a process no dispatch started |
