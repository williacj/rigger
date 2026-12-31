ABOUTME: Requirement R-WORK-26 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-26 | Where a directory is at the path of a role's scratch directory for a card, and any condition below does not hold, Rigger dispatches no role with that directory, names the path, and changes nothing. Rigger replaces that directory only when all of these hold: | the engine | the test suite | |
| R-WORK-27 | — it is a directory and not a symbolic link, and so are the card's directory above it and the directory named `scratch` under the worktree root; | the engine | the test suite | |
| R-WORK-28 | — it lies in no git checkout, and no git checkout lies in it; | the engine | the test suite | |
| R-WORK-29 | — it is no worktree of the repository Rigger works, lies in none, and holds none. | the engine | the test suite | |
