ABOUTME: Requirement R-FAIL-8 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-FAIL-8 | Rigger closes admission, and records why, when a card's second attempt fails in its environment the same way its first did. The ways are in `### R-FAIL-8 — Environment failures and the hold`. | the engine | the event record, by failures counted against the hold | D12 |

### R-FAIL-8 — Environment failures and the hold

Each failure is one of three classes:

- **a host failure:** a second attempt that fails the same way closes admission;
- **card-local:** it escalates under `R-ESCALATE-12` at once, and an attempt pair that includes one escalates rather than stops;
- **out:** neither.

| Failure | Class | The same way when | Scope |
|---|---|---|---|
| the workspace not made, because git or the file system gave no answer, or none in time | host | always | in |
| a continuing workspace's fetch failing or timing out (`R-WORK-25`) | host | always | in |
| a required provisioning step that never started | host | it is the same step | in |
| a required step that exited non-zero or ran past its time | host | it is the same step | in |
| the maker's dispatch never started, its scratch directory made, or its scratch directory not made because the file system gave no answer, or none in time | host | always | in |
| the directory at the card's workspace path, refused under `R-WORK-13` | card-local | — | in: `R-ESCALATE-12` |
| the card's workspace, left by an undelivered exit at which Rigger could not read it (`### R-LOOP-41 — States at an undelivered exit`) | card-local | — | in: `R-ESCALATE-12` |
| a role's scratch directory refused under `R-WORK-26`, the maker's or a judge's | card-local | — | in: `R-ESCALATE-12` |
| a judge's directory refused under `R-WORK-20` | card-local | — | in: `R-ESCALATE-12` |
| the card's branch checked out in a worktree elsewhere (`R-WORK-25`) | card-local | — | in: `R-ESCALATE-12` |
| the forge holding the card's line of work, or a merged pull request from it, under `R-WORK-55` | card-local | — | in: `R-ESCALATE-12` |
| more than one open pull request from the card's line of work | card-local | — | in: `R-ESCALATE-12` |
| a card in the owner's column with no pull request from its line of work | card-local | — | in: `R-ESCALATE-12` |
| a host failure on one attempt and a card-local refusal on the other | card-local | — | in: `R-ESCALATE-12`, never a hold |
| the line of work moved, or deleted, since L2 read it (`R-WORK-25`) | out | — | out: the next pull reads the forge again |
| two attempts failing in different host ways | out | — | out: the card stops, and admission stays open |
| a derived branch name git refuses | out | — | out: the card stops at the attempt that meets it, with no second attempt, and admission stays open |
| a worktree root that is not an absolute path | out | — | out: the card stops at the attempt that meets it, with no second attempt, and admission stays open |
| an optional step that failed or never started | out | — | out: `R-PROV-2` |
| a judge's directory not made, or a required step in a judge's `head` that failed or never started | out | — | out: no second attempt is made in that invocation, and the next invocation tries again |
| a judge's scratch directory not made because the file system gave no answer, or none in time | out | — | out: no second attempt is made in that invocation, and the next invocation tries again |
| a judge's dispatch that never started because its provider has no adapter, or its tier no model in that adapter | out | — | out: the config validator refuses a configuration naming either, and Rigger pulls no card under a configuration the validator refuses |
| a judge's dispatch that never started because its provider's CLI is not found on the host | host | it is the same provider | in |
| a judge's dispatch that never started because its provider's CLI is not executable on the host | host | it is the same provider | in |
| a judge's dispatch that never started because the host refused its command line as too long | host | always | in |
| a judge's dispatch that never started because its command line holds a character the host cannot pass | host | always | in |
| a judge's agent file on the main line that lies outside the repository (`R-SAFE-6`) | host | it is the same file | in |
| a judge's agent file on the main line that is a link that cannot be resolved | host | it is the same file | in |
| a judge's agent file on the main line that cannot be read | host | it is the same file | in |
| Claude Code settings on the main line that are no JSON object Rigger can read, for a judge on Claude Code | host | always | in |
| Claude Code settings on the main line that declare a Bash rule for a compound command line, for a judge on Claude Code | host | always | in |
| a Codex configuration on the main line that cannot be read, for a judge on Codex | host | always | in |
| a path above a judge's `main` that holds a character Claude Code's `CLAUDE.md` exclusions read as a pattern, for a judge on Claude Code | host | it is the same path | in |
| a judge's `head` whose real path holds a character other than a letter, a digit, a space or one of `/._+-`, for a judge on Claude Code | host | it is the same path | in |
| a judge's directory whose real path holds a character Rigger cannot read back from the processes working there | host | it is the same path | in |
| a judge's scratch directory whose real path holds a character Rigger cannot read back from the processes working there | host | it is the same path | in |
| a judge's check of the skills Codex would load that exits non-zero | host | always | in |
| a judge's check of the skills Codex would load that answers nothing Rigger can read | host | always | in |
| a judge's check of the skills Codex would load that names a skill whose real path cannot be read | host | always | in |
| a judge's check of the skills Codex would load that runs past its time | host | always | in |
| a judge's dispatch that never started because its provider adapter set an environment variable Rigger may not set | host | it is the same variable | in |
| a judge's dispatch that never started because Rigger handed it a scratch base or repository that is no absolute path | host | always | in |
| a judge's dispatch that never started because Rigger handed it no dispatch id, or one its record of process groups cannot hold | host | always | in |
| a judge's dispatch that never started because Rigger handed it a time that is no positive number of milliseconds | host | always | in |
| a judge's dispatch that never started because Rigger handed it no way to record its events | host | always | in |
| the file system failing the write of Rigger's record of process groups before a judge's dispatch starts | host | always | in |
| the file system failing to make the Codex home or temporary directory in a judge's scratch directory | host | always | in |
| the file system failing to write a file the Codex home in a judge's scratch directory holds | host | always | in |
| a judge's dispatch that never started because the host could not spare a process or memory for it | host | always | in |
| a judge's dispatch that never started because a directory made for it was gone or unreadable when it started | host | always | in |
| a judge's dispatch that never started because its working directory was replaced, so that its real path lies outside the judge's directory | host | always | in |
| a judge's dispatch that never started because another dispatch's entry in Rigger's record of process groups held the judge's directory | host | always | in |
| Rigger's record of process groups that cannot be read, or that holds no list of entries Rigger can read, when a judge's dispatch is about to start | out | — | out: a sign under `R-STATE-33`, so `R-STATE-39` holds |
| a dispatch that never started because a sign under `R-STATE-30` stood, whatever its role or card | out | — | out: `R-STATE-39`; this row governs over any other row that names the same dispatch |
| Claude Code settings on the main line holding a permission rule Rigger cannot read as text, for a judge on Claude Code | host | always | in |
| the owner's home directory that cannot be found, for a judge on Codex where `CODEX_HOME` is not set | host | always | in |
| a configuration naming, as a judge's agent file, a value that is no string | host | always | in |
| a judge's dispatch that never started because the host had no file descriptor to spare for it | host | always | in |
| a judge's dispatch that never started for any other error the host reported while Rigger started a process or used the file system for it, which no other row names | host | always | in |
| a judge's dispatch that never started because Rigger could not record one of its events | out | — | out: `R-RECORD-9` |
| a maker that ran its first command and then failed | out | — | out: the work's failure, not the environment's |
| two cards each failing once | out | — | out: counted per card |
| a card refused for its acceptance's form (`R-CARD-7`, `R-CARD-8`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its kinds (`R-SCHED-12`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its labels' tiers or providers (`R-LOOP-13`, `R-LOOP-16`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for a hand label (`R-SCHED-46`, `R-SCHED-48`) | out | — | out: it stays a refusal `rigger plan` reports |
