ABOUTME: Requirement R-WORK-85 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-85 | At each drain, Rigger removes the directories it made for each card whose issue is closed, as `R-WORK-35` names them. It does so however the issue closed, whatever column or label the card has, on the board or off it, and whichever run made them. It removes no commit on the card's branch. It keeps, and names in its output with the reason, what `### R-WORK-85 — A closed card's directories` keeps. | the engine | the test suite | |

### R-WORK-85 — A closed card's directories

Each row is one thing Rigger finds when it looks. "Kept" with no more said is all of the card's directories, and Rigger looks again the next time it looks.

This requirement and its rows hold except for the known gaps that `ARCHITECTURE.md`, "A closed card's directories", lists.

| What Rigger finds | Outcome |
|---|---|
| the issue closed by a merge, by a person, or as not planned | removed |
| the closed card carries the escalation label | removed |
| the issue open, or its state not read | kept, and not named |
| the workspace holds a changed tracked file, or an untracked file no `.gitignore` file in the checkout matches, where git shows Rigger the change or the file | kept |
| a tracked file missing from the workspace, as `R-WORK-80` leaves an emptied one | no edit, so removed |
| only files a `.gitignore` file in the checkout matches, a local settings file or database among them, or files Rigger or its agent CLI wrote for itself | removed, and not named |
| a submodule, or anything named `.git` below the workspace's root, outside the agent CLI's temporary directory | kept |
| a commit on the card's branch that the forge lacks | the directories removed; the branch, and so the commit, kept |
| a process working in any of the card's directories, whoever started it | kept |
| a dispatch of the card whose end Rigger's record does not show | kept |
| Rigger cannot read which processes work there, or what the workspace holds | kept |
| a workspace Rigger's event record does not show Rigger made, one whose own `.git` file is younger than that record of its make, or a record it cannot read | kept |
| a worktree a person locked, or anything `R-WORK-35` does not let Rigger remove | that path kept |
| an uncommitted change, or a commit on no branch, in a judge's or an escalation's directory | no work of the card's, so removed, and not named |
| a git checkout in a scratch directory | that path kept, as `R-WORK-26` has it |
| kept edits (`R-WORK-72`) | out: `R-WORK-73` answers them |
| the issue reopened after Rigger read it closed | in: nothing restored; the next attempt makes its workspace as `R-WORK-10` or `R-WORK-25` has it |
| a file open in a directory by a process working elsewhere | out: Rigger does not look for it |
| a removal that fails, or an event of it Rigger cannot record | what is left kept and named; no card's work changes |
