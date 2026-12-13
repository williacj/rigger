ABOUTME: Requirement R-VERDICT-10 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-VERDICT-10 | `rigger verdict` asks for that confirmation on a terminal at its standard input, and posts nothing where its standard input is no terminal. Its edges are in `### R-VERDICT-10 — Who can confirm the owner's verdict`. | the engine | the test suite | D25 |

### R-VERDICT-10 — Who can confirm the owner's verdict

| Who runs the verb | Its standard input | What follows | Scope |
|---|---|---|---|
| the owner, at a shell in a terminal | that terminal | the verb shows the verdict, asks, and posts it once the owner confirms | in |
| the owner, with standard input from a file or a pipe | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a job a scheduler starts, such as the launchd job, the systemd unit or a cron job | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a role Rigger dispatched, or a process under it, with the standard input Rigger started it with | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a provisioning step Rigger runs, or a process under it, with the standard input Rigger started it with | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a process under a Rigger dispatch that opens a terminal of its own | that terminal | — | out: `D35` rule 2 |
| an agent session the owner started, which Rigger did not dispatch, running the verb with its tool's standard input | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| that agent session opening a terminal of its own and running the verb there | that terminal | — | out: `D35` rule 2 |
| an agent session the owner started, which Rigger did not dispatch, handed the owner's terminal | that terminal | — | out: `D35` rule 2, and the question still appears on the owner's terminal |
| any process posting a verdict with `gh` itself | — | — | out: `D35` rule 2 |
