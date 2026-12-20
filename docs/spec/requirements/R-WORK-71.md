ABOUTME: Requirement R-WORK-71 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-71 | Once a dispatch has ended, and before Rigger acts on its outcome, Rigger removes the dispatch's scratch directory and every leftover in it, whatever role the dispatch was for. A leftover is anything under that directory, a git repository among them, that was not there when the dispatch began. Rigger removes a git checkout, or a worktree of the repository Rigger works, only where it shows that the dispatch made it. A dispatch has ended once Rigger has ended its processes, or recorded those it could not end, as `R-STATE-17`, `R-STATE-19` and `R-STATE-29` oblige. Rigger retains only what a row of `### R-WORK-71 — A dispatch's scratch directory once it ends` retains. | the engine | the test suite | |

### R-WORK-71 — A dispatch's scratch directory once it ends

Each row is one thing under a dispatch's scratch directory once the dispatch has ended, or one way that end or its removal goes. Each row that retains a leftover names the event that removes it.

| Situation | Scope |
|---|---|
| a dispatch of any role, on any provider Rigger ships, whose command exits on its own, runs past its time, or ends by a signal | in: its scratch directory removed, every leftover with it, before Rigger acts on the outcome |
| a dispatch whose command never started, its scratch directory made | in: its scratch directory removed; `### R-FAIL-8 — Environment failures and the hold` classes the failure as it otherwise would |
| a git repository whose git directory lies inside the scratch directory, which Rigger shows the dispatch made, with or without commits, a remote or alternates | in: removed |
| a worktree of the repository Rigger works, which Rigger shows the dispatch added under the scratch directory | in: removed, with the repository's registration of it; any branch it held kept |
| a git checkout, or a worktree of the repository Rigger works, under the scratch directory, that Rigger cannot show the dispatch made, a process outside the dispatch having put it there or Rigger being unable to tell | in: `R-WORK-26`'s outcome holds for it: Rigger dispatches no role with that directory, names the path, and changes nothing in the checkout. The scratch directory holding it is retained and left for a person, whose removal of it ends the retention. It is named under `R-WORK-46` and `R-WORK-49` |
| a worktree of another repository, or any other git checkout whose git directory lies outside the scratch directory | in: retained and left for a person, whose removal of it ends the retention; named under `R-WORK-46` and `R-WORK-49` |
| a symbolic link the session made | in: the link removed, never what it points to |
| a file a judge wrote holding its verdict | in: removed with the rest; the verdict Rigger reads is the judge's marker on the pull request |
| what Rigger made in the scratch directory for the dispatch, before or while it ran | in: removed with the rest |
| anything other than a git checkout or a worktree of the repository Rigger works, put under the scratch directory by a process outside the dispatch while the dispatch ran | in: a leftover, since it was not there when the dispatch began; removed or retained as the rows above answer it |
| a git checkout, or a worktree of the repository Rigger works, at or under the scratch directory's path before the dispatch began | out of `R-WORK-71`: `R-WORK-26` answers it, so no role is dispatched with that directory, the path is named, and nothing changes |
| a removal that fails wholly or partway through, or a check that git or the file system gives no answer to, or none in time | in: each remaining path retained and named under `R-WORK-46`, and Rigger acts on the outcome as it otherwise would. The next dispatch of that card and role proceeds under `R-WORK-45`, and Rigger removes again at each event `R-WORK-46` names. The failure fails no dispatch, and counts toward no hold under `R-FAIL-8` |
| Rigger cannot record an event of the removal | in: Rigger says in its output what went unrecorded, and acts on the outcome as it otherwise would |
| a process `R-STATE-17` or `R-STATE-29` obliges Rigger to end, working in a leftover, which Rigger ends | in: the dispatch ends once that process is ended, and the leftover is then removed |
| a failed read under `R-STATE-41` of the dispatch, its process group or its scratch directory, which neither stands nor is settled | in: retained as for a sign in the row below, since its removal would settle that failure with no read showing its processes gone |
| a sign under `R-STATE-31` or `R-STATE-46` naming a process of the dispatch, its process group, its scratch directory or the dispatch, because Rigger could not end a process under `R-STATE-19` or could not read which processes worked there | in: the scratch directory retained and named, since its removal would end a sign with no read showing its processes gone. Rigger removes it at the first event `R-WORK-46` names once neither a sign nor such a failure names it, as `R-STATE-35`'s start or a read under `R-STATE-44` shows. Where `R-WORK-35` or `R-WORK-56` removes the card's directories first, `### R-WORK-35`'s table answers it as a process in a directory |
| a process `R-STATE-17` does not oblige Rigger to end, working in a leftover | out: removal proceeds, as `### R-WORK-35`'s table has it for a process Rigger did not start |
| Rigger stopped, or killed outright, while the dispatch ran or after it ended and before its scratch directory was removed | in: the leftovers stay until Rigger next starts; that start ends what remains of the dispatch as `R-STATE-10` and `R-STATE-35` have it; Rigger then removes them at the first event `R-WORK-46` names |
| Rigger's own exit running past the fixed time of `R-STATE-28` before the removal | in: as for Rigger killed outright |
| a card carrying the escalation label when its dispatch ends, whoever added it | in: the scratch directory retained and named, since `R-ESCALATE-10` and `D27` rule 1 have Rigger act on no such card; removed at the first event `R-WORK-46` names after the owner removes the label, or when `R-WORK-35` removes the card's directories |
| a leftover a dispatch left before Rigger met `R-WORK-44` | in: retained and left for a person, since Rigger cannot show which dispatch made it; named under `R-WORK-49`. No later dispatch uses its directory, and `R-WORK-45` refuses none for it. `R-WORK-35` and `R-WORK-56` answer it as `R-WORK-26` lets them |
| two dispatches of one card and role, one after the other | in: the later dispatch's scratch directory holds nothing the earlier one left, under `R-WORK-45` |
| judges of one panel running together | in: removing one judge's scratch directory changes nothing in another's |
| a file the session wrote outside its scratch directory | out: `R-WORK-31` bounds where it lands, and `R-WORK-71` removes nothing outside the scratch directory |
| anything in the directory the dispatch ran in: the card's workspace, a judge's directory, or an escalation directory | out: `R-WORK-13`, `R-WORK-20`, `R-WORK-32`, `R-WORK-35` and `R-WORK-56` answer it |
