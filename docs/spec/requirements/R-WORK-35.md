ABOUTME: Requirement R-WORK-35 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-35 | Before Rigger moves a card to Done for its merged pull request, whoever merged it, Rigger removes the card's directories. They are its workspace and each directory under `judges/<topic>`, `escalations/<topic>` and `scratch/<topic>` for the card's topic, whichever role it is named for. Rigger removes each only where `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32` lets Rigger replace it, and otherwise names the path and leaves it. Rigger moves the card to Done only once no removal failed, and a path left under those rows is no failure. Where a removal failed, the card stays where it is, and Rigger names each path that remains. The states it covers are in `### R-WORK-35 — When a merged card's directories are removed`. | the engine | the test suite | |

### R-WORK-35 — When a merged card's directories are removed

| Situation | Scope |
|---|---|
| a merge the engine's lane makes, answered merged or already merged | in: removed before the Done move |
| a merge the engine's lane makes, answered refused or not merged | in: nothing removed; removed once a later pull reads the pull request as merged |
| a merge the engine's lane makes that fails | in: nothing removed; removed once a later pull reads the pull request as merged |
| Rigger cannot record the end of a merge the engine's lane makes | in: nothing removed; removed once a later pull reads the merge |
| merged by a person while the engine runs, or while it is stopped | in: removed at the next pull that reads the merge |
| the engine killed between the merge and the removal | in: the card stays where it is; removed at a later pull that reads the merge |
| a removal failing after another of the card's directories was removed | in: the card stays where it is; each remaining path named; a later pull removes them |
| a removal failing partway through one directory | in: the card stays where it is; the path named; a later pull removes it where its row still lets Rigger replace it, and otherwise leaves and names it |
| a check `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32` asks for that Rigger cannot make, because git or the file system gives no answer to it, or does not answer in time | in: a failed removal, not a refusal: the path left and named; the card stays where it is; a later pull removes again |
| a check `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32` asks for that git or the file system answers, finding that the condition does not hold | in: a refusal: the path left and named; it does not hold back the Done move |
| a workspace directory whose `.git` entry is still there after git dropped its registration, as a removal failing partway leaves it | in: a refusal under `R-WORK-13`: the path left and named; it does not hold back the Done move |
| Rigger cannot record an event of the removal | in: the card stays where it is; Rigger says what went unrecorded; a later pull removes again |
| a second removal pass over a card already removed | in: nothing changes, and nothing fails |
| none of the card's directories exists | in: nothing changes, and nothing fails |
| a directory of the card already gone, with or without its registration | in: nothing fails; git then lists no registration of the card's whose directory is gone, unless a person locked it |
| a worktree of the card's that a person locked | in: left as it is, its lock kept, and named; the card stays where it is until the lock is lifted |
| a person moved the card to Done before Rigger read the merge | out: Rigger reads no Done card; `R-WORK-85` answers its directories |
| a Ready or Coding card whose pull request is merged | out: Rigger refuses it under `R-WORK-55`; `R-WORK-85` answers its directories once its issue is closed |
| a pull request closed without merging, and none merged | out: `R-WORK-56` answers it |
| a dispatch of the card by a judge, or by a role an escalation goes to, still running when its pull request merges | in: removed at the first pull that reads the merge once no dispatch of the card runs |
| a process Rigger did not start working in a directory | out: removal proceeds, as it does when Rigger replaces the directory |
| a process Rigger started and could not end, working in a directory | out: removal proceeds, as for a process Rigger did not start |
| a workspace with uncommitted changes or commits not on the forge | in: removed, as `R-WORK-13` replaces it |
| a workspace path named through a symbolic link to the card's worktree, or anything else `R-WORK-13` refuses | in: as `R-WORK-13` answers it: the worktree and the link removed, or the path left and named |
| a symbolic link at the path of a judge's directory, of a scratch directory, or of the directory of a role an escalation goes to, or anything else `R-WORK-20`, `R-WORK-26` or `R-WORK-32` refuses | in: left and named |
| `judges/<topic>`, `escalations/<topic>` and `scratch/<topic>`, once empty | in: removed where each is a directory and not a symbolic link, and so is `judges`, `escalations` or `scratch` above it; otherwise left and named |
| the card's local branch | out: kept |
| output an agent CLI other than Claude Code writes outside the scratch base | out: until that adapter's spike measures it. Claude Code's lies under the dispatch's directory |
