ABOUTME: Requirement R-LOOP-52 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-52 | Where Rigger escalates a card because its maker delivered nothing (`R-LOOP-21`), the escalation says how many files that maker's workspace holds uncommitted. It also says how many commits on the card's branch were never pushed, as `R-WORK-82` has it. It says both whether it goes to the owner or to a role. Its cases are in `### R-LOOP-52 — What the maker left in its workspace`. | the engine | the test suite | D3 |

### R-LOOP-52 — What the maker left in its workspace

| What Rigger finds | The escalation says |
|---|---|
| tracked files changed, added or deleted since the last commit, or untracked files no `.gitignore` file in the checkout matches | how many such files, each counted once |
| only files a `.gitignore` file in the checkout matches, the maker's escalation note, or files the agent CLI wrote in its own temporary directory | that no file is uncommitted |
| a renamed file | two files, its old path and its new |
| another git checkout inside the workspace, which no `.gitignore` file in the checkout matches | one file, whatever it holds |
| commits on the card's branch never pushed, whatever branch the workspace has checked out | how many |
| no commit on the card's branch, or every one pushed | that no commit is unpushed |
| a count it cannot make, as where the workspace holds a submodule or git does not answer | that it could not make that count, and which of those two is why, with none of git's own words. It gives the other count where it can make it |
| commits the maker made on another branch, or on none | out: not counted |
