ABOUTME: Requirements Rigger no longer holds, kept so a citation to a withdrawn id still resolves and so its id is never allocated again.

# Retired requirements

**Nothing here binds.** A row reaches this file when what it required stopped being true of
Rigger. It is kept for two reasons only:

1. A document still citing its id resolves to an explanation rather than to nothing.
2. The id is never allocated again.

`docs/spec/requirements.md` states when a requirement arrives here, and `docs/spec/requirements/`
holds every requirement that binds. A reader looking for what must be true reads those files and
not this one. Only the owner withdraws a requirement.

**The `requirement` column holds the row's exact text, unchanged.** A citation has to resolve to
what the row said, not to a later summary of it, so this file never paraphrases. `from` comes
across with it, because a withdrawn requirement's decision is the thread back to
`docs/spec/decisions.md`, and that decision may itself have been superseded. `made true by` and
`checked by` are dropped deliberately: a row that binds nobody is made true by nobody and is
checked by nothing.

`replaced by` names the requirement that took over, and is empty when a requirement was withdrawn
outright rather than superseded.

Ids allocated here still count as allocated. The duplicate-id check reads both files.

| id | requirement | from | withdrawn | replaced by |
|---|---|---|---|---|
| R-CARD-3 | The card's author writes the acceptance: the owner for a card the owner files, the decomposing role for a card it produced. | D2 | 2026-10-27 | R-CARD-41 |
| R-CARD-11 | Work found during a card and outside its acceptance becomes its own card, and is not added to the acceptance of the card that found it. | D2 | 2026-12-07 | R-CARD-42 |
| R-CARD-15 | — a fenced code block opens at a line indented at most three spaces that opens with three or more backticks or three or more tildes; | D2 | 2026-09-25 | R-CARD-35 |
| R-CARD-16 | — a fenced code block closes at the next line indented at most three spaces that holds only a run of at least as many of the same character; | D2 | 2026-09-25 | R-CARD-26 |
| R-CARD-25 | — a task-list item, whose text opens with `[ ]`, `[x]` or `[X]`, and a bullet whose text is empty or only whitespace, are never items. | D2 | 2026-09-25 | R-CARD-37, R-CARD-38 |
| R-SCHED-9 | Two cards never merge at the same moment. | | 2026-10-11 | R-SCHED-15 |
| R-SCHED-21 | Rigger never works an item carrying the status label as a card: it never claims it, dispatches nothing for it, and never reports it as refused. An issue a person removes the label from is no longer the status issue. | | 2026-10-21 | R-SCHED-27 |
| R-WORK-1 | A card's work happens in a workspace nothing else is using. No two dispatches share one, whether they are working one card or two. | | 2026-09-29 | R-WORK-12 |
| R-WORK-11 | Rigger never removes or changes a directory at a card's workspace path unless that directory is a workspace of the repository Rigger works. Finding one that is not, it fails the attempt and names the path. | | 2026-09-30 | R-WORK-13, R-WORK-14, R-WORK-15, R-WORK-16 |
| R-WORK-30 | Before Rigger moves a card to Done for its merged pull request, whoever merged it, Rigger removes the card's directories. They are its workspace and each directory under `judges/<topic>` and `scratch/<topic>` for the card's topic, whichever role it is named for. Rigger removes each only where `R-WORK-13`, `R-WORK-20` or `R-WORK-26` lets Rigger replace it, and otherwise names the path and leaves it. Rigger moves the card to Done only once no removal failed, and a path left under those rows is no failure. Where a removal failed, the card stays where it is, and Rigger names each path that remains. The states it covers are in `### R-WORK-30 — When a merged card's directories are removed`. | | 2026-10-17 | R-WORK-33 |
| R-WORK-33 | Before Rigger moves a card to Done for its merged pull request, whoever merged it, Rigger removes the card's directories. They are its workspace and each directory under `judges/<topic>`, `escalations/<topic>` and `scratch/<topic>` for the card's topic, whichever role it is named for. Rigger removes each only where `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32` lets Rigger replace it, and otherwise names the path and leaves it. Rigger moves the card to Done only once no removal failed, and a path left under those rows is no failure. Where a removal failed, the card stays where it is, and Rigger names each path that remains. The states it covers are in `### R-WORK-33 — When a merged card's directories are removed`. |  | 2026-10-22 | R-WORK-35 |
| R-LOOP-18 | Rigger dispatches no maker again, in the invocation that ran it, for a card whose maker ran, exited non-zero, and left the forge holding nothing of the card's line of work. The next invocation dispatches the card as it would any other. | | 2026-11-02 | R-LOOP-19 |
| R-ESCALATE-1 | Every escalation to the owner is one of the configured categories. A card escalated to the owner proceeds no further until the owner answers it. | D3 | 2026-10-17 | R-ESCALATE-20 |
| R-ESCALATE-2 | The set of categories is Rigger's. A consumer chooses which of them are the owner's to decide, and adds none. All are the owner's unless the consumer says otherwise. | D3 | 2026-10-17 | R-ESCALATE-13 |
| R-ESCALATE-3 | The set holds exactly three: a change to a recorded decision, a fault that must not merge — the same fault a verdict names — and an ambiguity no role could resolve. | D3 | 2026-10-17 | R-ESCALATE-19 |
| R-STATE-5 | Rigger ends every process it started, and records any it had to end by force. A process that outlives its dispatch never changes a result. | | 2026-09-27 | R-STATE-6, R-STATE-7, R-STATE-8, R-STATE-9, R-STATE-10, R-STATE-11, R-STATE-12, R-STATE-13, R-STATE-14, R-STATE-15, R-STATE-16 |
| R-STATE-6 | A process that has left its process group is outside this rule. Rigger ends every process still in a process group it created, whenever any of these holds: | | 2026-10-01 | R-STATE-17 |
| R-STATE-20 | A process can join a process group Rigger created after Rigger's last read of that group before a kill, be ended by that kill, and be reaped before Rigger reads the group again. No read can show such a process, so Rigger records nothing for it, and `R-STATE-12`, `R-STATE-13` and `R-STATE-19` do not reach it. |  | 2026-10-04 | R-STATE-26 |
| R-FAIL-3 | A second failure of the same kind, without a success between them, closes admission and records why. | D12 | 2026-10-17 | R-FAIL-5 |
| R-FAIL-5 | Rigger closes admission, and records why, when a card's second attempt fails in its environment the same way its first did. The ways are in `### R-FAIL-5 — Environment failures and the hold`. | D12 | 2026-10-22 | R-FAIL-6 |
| R-FAIL-6 | Rigger closes admission, and records why, when a card's second attempt fails in its environment the same way its first did. The ways are in `### R-FAIL-6 — Environment failures and the hold`. | D12 | 2026-10-24 | R-FAIL-7 |
| R-FAIL-7 | Rigger closes admission, and records why, when a card's second attempt fails in its environment the same way its first did. The ways are in `### R-FAIL-7 — Environment failures and the hold`. | D12 | 2026-10-26 | R-FAIL-8 |
| R-RECORD-8 | A copy of the record placed anywhere else holds every event the original holds. | | 2026-10-27 | R-RECORD-13 |
| R-WORK-36 | Before Rigger acts on a card it reads where all of these hold, it removes the card's directories, as `R-WORK-35` names them. It removes each only where `R-WORK-35` lets it remove that directory, and otherwise names the path and leaves it. Where a removal fails, Rigger names each path that remains, and acts on the card as it otherwise would. The states it covers are in `### R-WORK-36 — When a closed card's directories are removed`: | | 2026-10-30 | R-WORK-41 |
| R-WORK-34 | After an attempt that continues a card's work, where the maker exits successfully, Rigger moves the card to review and decides its judges only at the head the maker left. That head is the commit at the tip of the card's line of work in its workspace when the maker exits. Rigger reads the card's pull request again 5 seconds after each read showing another head, until a read made 60 seconds or more after the first. Where no read shows the head the maker left, the card stays in coding. Rigger then names the card, the head the maker left, and the head the forge last showed. Its states are in `### R-WORK-34 — The head a continuing attempt is judged at`. | | 2026-11-06 | R-WORK-43 |
| R-LOOP-8 | A change to the work, or to the acceptance, sends every judge back. Either spends one round. | D2, D3 | 2026-11-28 | R-LOOP-31 |
| R-LOOP-20 | A maker continuing a card that exits successfully and leaves its head as it found it answers nothing. Rigger then escalates the card as ambiguous, whatever rounds remain, and dispatches no maker for it until the owner answers. | D3 | 2026-11-28 | R-LOOP-32 |
| R-WORK-19 | Rigger never starts a card's work from the beginning while the forge holds the card's line of work, or a merged pull request from it. It refuses the card, naming it and what the forge holds. | D10 | 2026-11-28 | R-WORK-55 |
| R-WORK-41 | Before Rigger acts on a closed card satisfying `R-WORK-37` to `R-WORK-40`, it removes the card's directories as `R-WORK-35` names them. It leaves and names each directory that `R-WORK-35` does not let it remove. Where removal fails, Rigger names each remaining path and performs the following action. In a no-clock `run`, Rigger defers removal and its following action to the next invocation when it already began that same removal action in this invocation. It also defers both when `R-LOOP-19` bars the following maker. Rigger likewise defers both when it could not read whether a prior non-zero maker left its line or a pull request on the forge. A new closed pull request number or changed head is a different removal action. The states it covers are in `### R-WORK-41 — When a closed card's directories are removed`: |  | 2026-11-28 | R-WORK-56 |
| R-WORK-43 | Except as `R-LOOP-20` gives, after an attempt that continues a card's work, where the maker exits successfully, Rigger moves the card to review and decides its judges only at the head the maker left. That head is the commit at the tip of the card's line of work in its workspace when the maker exits. Rigger reads the card's pull request again 5 seconds after each read showing another head, until a read made 60 seconds or more after the first. Where no read shows the head the maker left, the card stays in coding. Rigger then names the card, the head the maker left, and the head the forge last showed. Its states are in `### R-WORK-43 — The head a continuing attempt is judged at`. |  | 2026-11-28 | R-WORK-58 |
| R-SCHED-43 | While a declared clock trigger keeps `rigger run` up, that run skips each card it has set aside, and never claims a skipped card. A run sets a card aside when, having claimed it, it leaves it out of its later pulls. The skip ends when a read of the board that Rigger begins after setting the card aside finds the card in a column other than the one Rigger last knew it in. That column is the one Rigger read when it claimed the card, as changed by each of the run's own column changes of it that the board accepted. A read begun after setting the card aside that finds it in Ready ends the skip where the column Rigger last knew it in is another. A column change undone before Rigger next reads the board can go unseen, and the card then stays skipped. |  | 2026-11-28 | R-SCHED-63 |
| R-GATE-16 | Every run of `rigger setup-gate` names, in its output, the two steps it leaves to the owner: creating the gate App, and installing it on the repository. | | 2026-12-03 | R-GATE-55 |
| R-GATE-17 | Every run of `rigger setup-gate` says, in its output, that it cannot tell whether the App id it was given names an App installed on the repository. | | 2026-12-03 | R-GATE-56 |
| R-GATE-10 | `rigger setup-gate`, given the gate App's id and the file holding its private key, makes these settings hold on the repository the config names, and changes no other setting. What it does in each state it meets is in `### R-GATE-10 — The states setup-gate meets`: |  | 2026-12-08 | R-GATE-70 |
| R-GATE-27 | However many times `rigger setup-gate` has run on a repository, the repository holds at most one ruleset and at most one Actions event policy that `rigger setup-gate` wrote. |  | 2026-12-08 | R-GATE-74 |
| R-GATE-38 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-38 — Creating the gate App`: |  | 2026-12-08 | R-GATE-73 |
| R-GATE-51 | A run of `rigger setup-gate` that `R-GATE-22`, `R-GATE-23`, `R-GATE-29` or `R-GATE-36` has write no setting opens no browser, asks the owner for no confirmation, and creates no App. |  | 2026-12-08 | R-GATE-72 |
| R-SCHED-78 | On Linux, WSL2 included, where the loaded `rigger.service`'s program lies inside the target, `rigger doctor`'s line for the unit fails and names that it does. The target is the repository `rigger doctor` runs against. | D39, R-SAFE-5 | 2026-12-08 | R-SCHED-97 |
| R-SCHED-82 | On Linux, WSL2 included, where `rigger.service` is loaded and the values `rigger doctor` read show two or more of the faults `R-SCHED-76` to `R-SCHED-80` name, its line for the unit fails and names each of them. | D39 | 2026-12-08 | R-SCHED-102 |
| R-SCHED-86 | — no other row of `doctor`'s check of the unit, from `R-SCHED-76` to `R-SCHED-83`, names a fault for it. | D39 | 2026-12-08 | R-SCHED-100 |
| R-SCHED-89 | — no value `rigger doctor` read shows a fault `R-SCHED-76` to `R-SCHED-80` name. | D39 | 2026-12-08 | R-SCHED-101 |
| R-SCHED-92 | — the values `rigger doctor` read show one or more of the faults `R-SCHED-76` to `R-SCHED-80` name. | D39 | 2026-12-08 | R-SCHED-103 |
| R-SCHED-100 | — no other row of `doctor`'s check of the unit names a fault for it: `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79` to `R-SCHED-81`, `R-SCHED-83`, `R-SCHED-97` to `R-SCHED-99`, `R-SCHED-102`, `R-SCHED-109` or `R-SCHED-110`. | D39 | 2026-12-09 | R-SCHED-128 |
| R-SCHED-101 | — no value `rigger doctor` read shows a fault `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` or `R-SCHED-98` name, and none of `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110` names a fault. | D39 | 2026-12-09 | R-SCHED-129 |
| R-SCHED-102 | On Linux, WSL2 included, where `rigger.service` is loaded and two or more faults hold, `rigger doctor`'s line for the unit fails and names each of them. The faults counted are those the values `rigger doctor` read show under `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` and `R-SCHED-98`, and those `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110` name. | D39 | 2026-12-09 | R-SCHED-130 |
| R-SCHED-103 | — the values `rigger doctor` read show one or more of the faults `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` and `R-SCHED-98` name, or one of `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110` names a fault. | D39 | 2026-12-09 | R-SCHED-131 |
| R-SCHED-122 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold, and names that the unit's program lies in no installed Rigger package. The program's path here is its real path, every symbolic link resolved. The arguments the unit's `ExecStart` passes the program do not change whether this fault holds. Its cases are in `### R-SCHED-122 — A unit's program in no installed Rigger package`: | D39, R-SAFE-5 | 2026-12-11 | R-SCHED-141 |
| R-INIT-1 | A starter config is the `rigger.config.mjs` that `rigger init` writes into a repository holding none. `rigger init` with no starter named writes one starter config, and each starter it offers writes its own. |  | 2026-12-10 | R-INIT-22 |
| R-INIT-2 | After `rigger init` with no starter named, the repository holds the core. The core is `rigger.config.mjs`, `.claude/settings.json`, `.claude/hooks/refuse-reserved-git-commands.mjs`, `.githooks/pre-push`, `.codex/config.toml`, and the agent file of each role its starter config declares. |  | 2026-12-10 | R-INIT-23 |
| R-INIT-9 | `rigger init --starter engineering` writes each file `R-INIT-2` and `R-INIT-3` name, with its own starter config as the one they name. It also writes each skill Rigger ships. |  | 2026-12-10 | R-INIT-24 |
| R-INIT-13 | In a repository where an earlier `rigger init` wrote the core, `rigger init --starter engineering` writes each file `R-INIT-9` names that is absent. Its output names each role its starter config declares that the repository's `rigger.config.mjs` does not. | | 2026-12-10 | R-INIT-19, R-INIT-20, R-INIT-21 |
| R-INIT-22 | A starter config is the `rigger.config.mjs` that `rigger init` writes into a repository holding none. `rigger init` with no starter argument among its arguments writes one starter config, and each starter it offers writes its own. |  | 2026-12-25 | R-INIT-26 |
| R-INIT-23 | After `rigger init` with no starter argument among its arguments, the repository holds the core. The core is `rigger.config.mjs`, `.claude/settings.json`, `.claude/hooks/refuse-reserved-git-commands.mjs`, `.githooks/pre-push`, `.codex/config.toml`, and the agent file of each role its starter config declares. |  | 2026-12-25 | R-INIT-27 |
| R-GATE-22 | `rigger setup-gate`, run by a process descended from a dispatch as `R-STATE-29` defines descent, writes no setting, says it refuses because its process descends from a dispatch, and exits non-zero. The dispatched agent can still write the same settings through `gh` itself (`R-SAFE-4`). |  | 2026-12-09 | R-GATE-76 |
| R-GATE-70 | `rigger setup-gate`, given the gate App's id and the file holding its private key, makes these settings hold on the repository the config names, and changes no other setting. What it does in each state it meets is in `### R-GATE-70 — The states setup-gate meets`: |  | 2026-12-13 | R-GATE-77 |
| R-GATE-36 | A run of `rigger setup-gate` in which the forge refuses a read, or in which the default branch holds no gate workflow, writes no setting, names why, and exits non-zero. |  | 2026-12-13 | R-GATE-79, R-GATE-82, R-GATE-84, R-GATE-87, R-GATE-88, R-GATE-91 |
| R-GATE-26 | Where a run of `rigger setup-gate` ends with a setting `R-GATE-70` names for the repository's visibility not holding, its output names that setting and why. Where the forge refused the write, the why is the forge's reason. |  | 2026-12-13 | R-GATE-81 |
| R-GATE-73 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-73 — Creating the gate App`: |  | 2026-12-13 | R-GATE-78 |
| R-GATE-72 | No run of `rigger setup-gate` opens a browser, asks the owner for a confirmation or creates an App in a state whose row in `### R-GATE-70 — The states setup-gate meets` has a run write no setting. |  | 2026-12-13 | R-GATE-80 |
| R-GATE-47 | A run of `rigger setup-gate` that creates an App and exits non-zero says, in its output, that the App remains on GitHub, and whether a later run given no App id keeps it. |  | 2026-12-13 | R-GATE-86 |
| R-GATE-48 | A run of `rigger setup-gate` that creates an App, and exits with `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming it, names in its output a page on GitHub where the owner can install that App. It tells the owner to install the App on the repository the config names alone. |  | 2026-12-13 | R-GATE-85, R-GATE-89, R-GATE-93, R-GATE-94, R-GATE-95 |
| R-GATE-39 | The confirmation `rigger setup-gate` asks for creates the gate App under the account that owns the repository the config names, a user or an organization. Where the App it creates is owned by any other account, it writes no setting, names both accounts, and exits non-zero. |  | 2026-12-13 | R-GATE-90 |
| R-GATE-75 | A run of `rigger setup-gate` that creates a ruleset or an Actions event policy, and cannot keep the fact that it created it, names that ruleset or policy. It says it could not keep that fact, and that a later run cannot show `rigger setup-gate` wrote it, and it exits non-zero. |  | 2026-12-13 | R-GATE-92, R-GATE-96, R-GATE-97, R-GATE-98 |
| R-GATE-67 | — `R-GATE-72` does not apply to the run; |  | 2026-12-14 | R-GATE-99 |
| R-SAFE-2 | Rigger makes no network call except through those same tools. | | 2026-12-10 | R-SAFE-11 |
| R-GATE-78 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-78 — Creating the gate App`: |  | 2026-12-15 | R-GATE-100 |
| R-GATE-77 | `rigger setup-gate`, given the gate App's id and the file holding its private key, makes these settings hold on the repository the config names, and changes no other setting. What it does in each state it meets is in `### R-GATE-77 — The states setup-gate meets`: |  | 2026-12-16 | R-GATE-106 |
| R-GATE-100 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-100 — Creating the gate App`: |  | 2026-12-16 | R-GATE-107 |
| R-GATE-107 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-107 — Creating the gate App`: |  | 2026-12-17 | R-GATE-119 |
| R-STATE-30 | While a sign below stands in its record, Rigger starts no dispatch for the repository it works on that host, whatever role or card the dispatch is for. `### R-STATE-30 — Signs Rigger stops on` bounds each sign. A sign is any of these, each until the condition it names: | | 2026-12-20 | R-STATE-40 |
| R-STATE-32 | — a process group, a dispatch's directory, or a dispatch, recorded in place of processes Rigger could not read, until a later read of it shows none of them alive, or shows it is not the one recorded; | | 2026-12-20 | R-STATE-46, R-STATE-41 to R-STATE-45, R-STATE-48 |
| R-STATE-36 | A dispatch is running once its command has started. A dispatch running when a sign arises runs to its own end, whatever role or card it is for. A Rigger that finds a sign while running claims no card after it, and ends its run once no dispatch it started still runs. `### R-STATE-36 — Work beside a sign` bounds this. | | 2026-12-20 | R-STATE-47, R-STATE-48 |
| R-WORK-44 | Once a dispatch has ended, and before Rigger acts on its outcome, Rigger removes the dispatch's scratch directory and every leftover in it, whatever role the dispatch was for. A leftover is anything under that directory, a git repository among them, that was not there when the dispatch began. Rigger removes a git checkout, or a worktree of the repository Rigger works, only where it shows that the dispatch made it. A dispatch has ended once Rigger has ended its processes, or recorded those it could not end, as `R-STATE-17`, `R-STATE-19` and `R-STATE-29` oblige. Rigger retains only what a row of `### R-WORK-44 — A dispatch's scratch directory once it ends` retains. | | 2026-12-20 | R-WORK-71 |
| R-WORK-47 | Once each dispatch of a card has ended, Rigger keeps no more under the worktree root for that card than what follows, however many dispatches the card has had. That is its workspace, one directory for each judge role and each escalation role dispatched for it, and the leftovers `### R-WORK-71 — A dispatch's scratch directory once it ends` retains. The directories on the path to each of them count among it. | | 2026-12-23 | R-WORK-77 |
| R-GATE-119 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-119 — Creating the gate App`: |  | 2026-12-24 | R-GATE-127 |
| R-GATE-66 | — the run was given no App id; |  | 2026-12-24 | R-GATE-129 |
| R-GATE-99 | — `R-GATE-80` does not apply to the run; |  | 2026-12-24 | R-GATE-130 |
| R-GATE-68 | — `R-GATE-52` does not apply to the run. |  | 2026-12-24 | R-GATE-131 |
| R-GATE-111 | — every setting `R-GATE-106` names for the repository's visibility holds for that App, as the forge's answers to the run show; |  | 2026-12-24 | R-GATE-126 |
| R-WORK-71 | Once a dispatch has ended, and before Rigger acts on its outcome, Rigger removes the dispatch's scratch directory and every leftover in it, whatever role the dispatch was for. A leftover is anything under that directory, a git repository among them, that was not there when the dispatch began. Rigger removes a git checkout, or a worktree of the repository Rigger works, only where it shows that the dispatch made it. A dispatch has ended once Rigger has ended its processes, or recorded those it could not end, as `R-STATE-17`, `R-STATE-19` and `R-STATE-29` oblige. Rigger retains only what a row of `### R-WORK-71 — A dispatch's scratch directory once it ends` retains. | | 2026-12-24 | R-WORK-78 |
| R-WORK-66 | Where the forge holds no line of work for a card `R-WORK-57` binds, or holds it at the head of a pull request from it closed without merging, its maker starts the card's work from the beginning. Its line of work then replaces the earlier one on the forge. Otherwise the maker continues from the line of work as the forge holds it, and opens a pull request from it. | D1 | 2026-12-27 | R-WORK-84 |
| R-LOOP-25 | A judge's dispatch that started, and ended without leaving a verdict Rigger can read at the head and acceptance it was dispatched for, has failed. A judge's dispatch that ran past its time has failed, whatever it left. Either failure spends no round. Its cases are in `### R-LOOP-25 — A judge that leaves no verdict`. | | 2026-12-25 | R-LOOP-50 |
| R-SCHED-4 | The owner closes admission, and Rigger closes it on a repeated infrastructure failure. Only the owner reopens it, and nothing else closes it. | | 2026-12-25 | R-SCHED-172 |
| R-WORK-48 | Where a card stops being worked in a way `### R-WORK-48 — A card's directories once it stops being worked` names, Rigger removes or retains each directory it made for the card as that table states. Rigger keeps a retained one only until the event that table names. | | 2026-12-26 | R-WORK-79 |
| R-SAFE-12 | Rigger writes into what the Temporal Service stores only what `### R-SAFE-12 — What may enter the Temporal Service` admits. What the connection itself carries is outside this row. Content stays on the consumer's machine, named by an id. | D41 | 2026-12-27 | R-SAFE-14 |
| R-STATE-40 | While a sign stands in its record, Rigger starts no dispatch for the repository it works on that host, whatever role or card the dispatch is for. `### R-STATE-40 — Signs Rigger stops on` bounds each sign. A sign is one `R-STATE-46` names, or any of these, each until the condition it names: |  | 2026-12-29 | R-STATE-57 |
| R-STATE-41 | While Rigger runs, a read of a running dispatch that fails, whether it timed out or failed otherwise, stands as a sign only as these hold. Once a later read has settled a failure, the next read of that dispatch that fails is a first failed read again. `### R-STATE-41 — A failed read of a running dispatch` bounds them: |  | 2026-12-29 | R-STATE-58 |
| R-STATE-42 | — Rigger reads that dispatch again, and at least one later read of it ends within 60 s of the first failed read; |  | 2026-12-29 |  |
| R-STATE-43 | — except as `R-STATE-45` has it, the failure stands no earlier than the end of a later read that did not settle it. Unless a later read settled it first, it stands no later than 60 s after the first failed read; |  | 2026-12-29 |  |
| R-STATE-44 | — a later read settles the failure where it succeeds while the dispatch's command still runs in the run that started it, or where it shows no process of the dispatch alive. Once the command has returned, a read shows that only where each process a read since then showed alive is gone or not the one recorded. A group or directory no longer the one recorded holds none of the dispatch's processes; |  | 2026-12-29 | R-STATE-58 |
| R-STATE-45 | — where Rigger's own exit begins before the failure stands or is settled, the failure stands as a sign at once, and that exit keeps the fixed time of `R-STATE-28`. |  | 2026-12-29 | R-STATE-58 |
| R-STATE-46 | A process group, a dispatch's directory, or a dispatch, recorded in place of processes Rigger could not read, is a sign under `R-STATE-40`. It is one from when its failure stands under `R-STATE-41`, or from a start that finds it recorded. It stays one until a later read of it settles the failure as `R-STATE-44` has it. At a start, the command of a dispatch an earlier run started counts as returned, whether or not it still runs. |  | 2026-12-29 | R-STATE-58 |
| R-STATE-47 | A dispatch is running once its command has started. A dispatch running when a sign arises runs to its own end, whatever role or card it is for. A Rigger that finds a sign while running claims no card while a sign stands. It claims again from the first claim it would make once no sign stands. It ends its run once no dispatch it started still runs while a sign still stands. `### R-STATE-47 — Work beside a sign` bounds this. |  | 2026-12-29 | R-STATE-59 |
| R-STATE-48 | While a sign under `R-STATE-46` stands in a run, Rigger reads again what it names at least once every 60 s while a dispatch Rigger started still runs, and once more before it ends the run. Where such a read shows processes alive of a dispatch whose command has returned, still the ones recorded, Rigger ends them. |  | 2026-12-29 |  |
| R-STATE-49 | Rigger names each sign that arises while it runs in its output and in the event record as the sign arises, with what `R-STATE-37` requires for that sign's kind. It names the sign before any other dispatch running when the sign arose ends, and before the run ends. |  | 2026-12-29 |  |
| R-SCHED-23 | Admission that Rigger closed reopens when the owner runs `rigger resume` while the admission record can be read, or when the status issue is closed. Any close of the issue but `resume`'s counts as the owner's under `R-SCHED-172`, whoever or whatever made it. Closing the issue never lifts the owner's own `rigger pause`: only `rigger resume` does. Admission reopens on nothing else, except that losing Rigger's state directory leaves it open. Its states are in `### R-SCHED-23 — The status issue and admission`. |  | 2026-12-30 | R-SCHED-175 |
| R-SCHED-172 | The owner closes admission. Rigger closes it on a repeated infrastructure failure, and at a provider's usage limit as `R-FAIL-9` has it. Only the owner reopens it, and nothing else closes it. |  | 2026-12-30 | R-SCHED-174 |
| R-WORK-46 | Rigger names each leftover it retains under `R-WORK-78`, with its card, its role and the row that retains it, in its output and in the event record at the end of the dispatch that left it. Except for one that the row retaining it leaves for a person, Rigger tries again to remove each such leftover before it next dispatches any role for that card. It also tries again before `R-WORK-35` or `R-WORK-56` removes the card's directories. |  | 2026-12-29 | R-WORK-87 |
| R-WORK-77 | Once each dispatch of a card has ended, Rigger keeps no more under the worktree root for that card than what follows, however many dispatches the card has had. That is its workspace, one directory for each judge role and each escalation role dispatched for it, and the leftovers `### R-WORK-78 — A dispatch's scratch directory once it ends` retains. It is also the kept edits `R-WORK-73` keeps for the card. The directories on the path to each of them count among it. |  | 2026-12-29 |  |
| R-WORK-79 | Where a card stops being worked in a way `### R-WORK-79 — A card's directories once it stops being worked` names, Rigger removes or retains, as that table states, each directory it made for the card that is still there. `R-WORK-80` says which it empties before that. Rigger keeps a retained one only until the event that table names. |  | 2026-12-29 | R-WORK-86 |
| R-LOOP-41 | An undelivered exit is a maker's exit for which Rigger escalates its card under `R-LOOP-21` or `R-LOOP-32`. The escalation for an undelivered exit names which delivery step the maker left undone: committing, pushing, or opening a pull request. What it names for each state, and what becomes of the kept edits (`R-WORK-72`), are in `### R-LOOP-41 — States at an undelivered exit`. | D3 | 2026-12-31 | R-LOOP-52 |
| R-LOOP-42 | The escalation for an undelivered exit (`R-LOOP-41`) names each command the maker's provider reported refusing during the dispatch, by its program name and with the count of its refusals. What it names for each provider's report is in `### R-LOOP-42 — Refused commands`. | D3 | 2026-12-31 | R-LOOP-53 |
| R-LOOP-43 | The escalation for an undelivered exit (`R-LOOP-41`) never quotes a refused command's arguments or environment assignments. It never quotes any text the maker's provider gave for a refusal either. | D3 | 2026-12-31 | R-LOOP-53 |
| R-LOOP-44 | Where Rigger keeps edits at an undelivered exit (`R-LOOP-41`, `R-WORK-72`), the escalation for that exit names where they are. | D3 | 2026-12-31 |  |
| R-WORK-72 | Rigger keeps an undelivered exit's kept edits outside every dispatch's workspace and scratch directory. An undelivered exit is the one `R-LOOP-41` defines. Its kept edits are what the maker's workspace then holds that the forge does not: uncommitted changes to tracked files, untracked files outside the ignore rules, and local commits not on the forge's line of work. Which are kept in each state is in `### R-LOOP-41 — States at an undelivered exit`. |  | 2026-12-31 |  |
| R-WORK-73 | Rigger removes or changes no kept edits (`R-WORK-72`) except as the rows of `### R-WORK-73 — What becomes of kept edits` for a merged pull request and for one closed without merging give. |  | 2026-12-31 |  |
| R-WORK-74 | Rigger never pushes kept edits (`R-WORK-72`) to the forge, and never opens a pull request from them. |  | 2026-12-31 |  |
| R-WORK-75 | Keeping edits under `R-WORK-72` never moves the forge's line of work. Where the forge holds the line at a newer head than the one the maker started from, the line keeps that newer head. |  | 2026-12-31 |  |
| R-WORK-76 | `rigger doctor` names where each undelivered exit's kept edits are while Rigger keeps them under `R-WORK-73`. It names them only while no dispatch of their card runs, with the card where the board holds it and the row of `### R-WORK-73 — What becomes of kept edits` that keeps them. Kept edits it names leave `doctor`'s exit status as it is. |  | 2026-12-31 |  |
| R-SCHED-29 | While a declared clock trigger keeps `rigger run` up and that run holds no claim, Rigger pulls a card in Ready no later than the bound after the card's start. A card's start is the later of when it enters Ready and when `R-SCHED-63` last ended a skip of it. The bound is the poll interval the consumer declares, plus one pull's reads of the board. A poll whose reads fail claims nothing, and the bound then runs from the next poll whose reads succeed. The cards it binds are in `### R-SCHED-29 — The Ready cards a clock-held run pulls`. |  | 2027-01-01 | R-SCHED-136 |
| R-SCHED-39 | A start that cannot read the record still pulls cards. |  | 2027-01-01 | R-SCHED-132 |
| R-SCHED-57 | A run with no clock trigger declared does not end when the board drains while a card waits on its checks and all of these hold for it. The run ends at the first drain at which no such card remains. Its states are in `### R-SCHED-57 — A no-clock run held up by a card waiting on its checks`: |  | 2027-01-01 | R-SCHED-138 |
| R-SCHED-62 | Where the checks of a card waiting on them all pass while `rigger run` is up, Rigger merges the card no later than the bound after they passed. The bound is the run's interval plus one pull's reads of the board. A run's interval is the poll interval the consumer declares, or 60 seconds where it declares none. Its states are in `### R-SCHED-62 — How soon a card whose checks pass merges`. |  | 2027-01-01 | R-SCHED-137 |
| R-SCHED-64 | While a declared clock trigger keeps `rigger run` up, Rigger acts on the owner's answer to an escalation of a card no later than `R-SCHED-29`'s bound, counted from the owner's removal of the label. Acting on it is answering the card as Rigger answers any card in its column. The bound runs only while all of these hold: |  | 2027-01-01 | R-SCHED-140 |

### R-WORK-36 — When a closed card's directories are removed

Each row is a card the forge holds a pull request for, from its line of work, closed without merging.

| Situation | Scope |
|---|---|
| a card in review, its line of work still on the forge | in: removed; Rigger then refuses the card and escalates it under `R-ESCALATE-12`, as it would otherwise |
| a card in review, its line of work deleted | in: removed; Rigger then does the card again from the beginning under `R-WORK-24` |
| a card in the owner's column | in: removed; Rigger then refuses the card and escalates it under `R-ESCALATE-12`, as it would otherwise |
| a card carrying the escalation label | out: `R-ESCALATE-10`; its directories stay until the owner removes the label, and a later pull that finds every condition removes them |
| two or more pull requests closed, none open or merged | in: removed |
| a pull request from the line of work open beside the closed one | in: nothing removed |
| a pull request from the line of work merged beside the closed one | out: `R-WORK-35` answers it |
| the pull request reopened before Rigger reads it | in: nothing removed |
| the pull request reopened after Rigger read it closed | in: nothing restored; each later dispatch's directory is made as `R-WORK-20`, `R-WORK-25`, `R-WORK-26` or `R-WORK-32` requires |
| an attempt from the beginning, started after the removal | in: nothing of the attempt's removed under this row while the card is in coding |
| a card that is Ready or in coding | out: its next attempt replaces its directories under `R-WORK-10` or `R-WORK-25`, or `R-WORK-19` refuses it |
| a dispatch of the card running when Rigger reads the pull request closed | in: removed at the first pull that finds every condition once no dispatch of the card runs |
| a person moved the card to Done | out: Rigger reads no Done card, and its directories stay |
| the card's issue closed while the card stays in review or in the owner's column | in: as the rows above answer it; the issue's state is no condition |
| a removal that fails, wholly or partway through one directory | in: each remaining path named; Rigger acts on the card as it otherwise would; a later pull that finds every condition removes again |
| Rigger cannot record an event of the removal | in: Rigger says what went unrecorded, and acts on the card as it otherwise would |
| a second removal pass over a card already removed, or none of its directories exists | in: nothing changes, and nothing fails |
| a check, a lock, a symbolic link, a process in a directory, a workspace's contents, or a topic directory once empty | in or out as `### R-WORK-35`'s table answers that situation |
| the card's local branch | out: kept |

### R-WORK-30 — When a merged card's directories are removed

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
| a check `R-WORK-13`, `R-WORK-20` or `R-WORK-26` asks for that Rigger cannot make, because git or the file system gives no answer to it, or does not answer in time | in: a failed removal, not a refusal: the path left and named; the card stays where it is; a later pull removes again |
| a check `R-WORK-13`, `R-WORK-20` or `R-WORK-26` asks for that git or the file system answers, finding that the condition does not hold | in: a refusal: the path left and named; it does not hold back the Done move |
| a workspace directory whose `.git` entry is still there after git dropped its registration, as a removal failing partway leaves it | in: a refusal under `R-WORK-13`: the path left and named; it does not hold back the Done move |
| Rigger cannot record an event of the removal | in: the card stays where it is; Rigger says what went unrecorded; a later pull removes again |
| a second removal pass over a card already removed | in: nothing changes, and nothing fails |
| none of the card's directories exists | in: nothing changes, and nothing fails |
| a directory of the card already gone, with or without its registration | in: nothing fails; git then lists no registration of the card's whose directory is gone, unless a person locked it |
| a worktree of the card's that a person locked | in: left as it is, its lock kept, and named; the card stays where it is until the lock is lifted |
| a person moved the card to Done before Rigger read the merge | out: Rigger reads no Done card, and its directories stay |
| a Ready or Coding card whose pull request is merged | out: Rigger refuses it under `R-WORK-19`, and its directories stay |
| a pull request closed without merging | in: nothing removed |
| a judge's dispatch of the card still running when its pull request merges | in: removed at the first pull that reads the merge once no dispatch of the card runs |
| a process Rigger did not start working in a directory | out: removal proceeds, as it does when Rigger replaces the directory |
| a process Rigger started and could not end, working in a directory | out: removal proceeds, as for a process Rigger did not start |
| a workspace with uncommitted changes or commits not on the forge | in: removed, as `R-WORK-13` replaces it |
| a workspace path named through a symbolic link to the card's worktree, or anything else `R-WORK-13` refuses | in: as `R-WORK-13` answers it: the worktree and the link removed, or the path left and named |
| a symbolic link at a judge's or a scratch directory's path, or anything else `R-WORK-20` or `R-WORK-26` refuses | in: left and named |
| `judges/<topic>` and `scratch/<topic>`, once empty | in: removed where each is a directory and not a symbolic link, and so is `judges` or `scratch` above it; otherwise left and named |
| the card's local branch | out: kept |
| output an agent CLI other than Claude Code writes outside the scratch base | out: until that adapter's spike measures it. Claude Code's lies under the dispatch's directory |

### R-WORK-33 — When a merged card's directories are removed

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
| a person moved the card to Done before Rigger read the merge | out: Rigger reads no Done card, and its directories stay |
| a Ready or Coding card whose pull request is merged | out: Rigger refuses it under `R-WORK-19`, and its directories stay |
| a pull request closed without merging | in: nothing removed |
| a dispatch of the card by a judge, or by a role an escalation goes to, still running when its pull request merges | in: removed at the first pull that reads the merge once no dispatch of the card runs |
| a process Rigger did not start working in a directory | out: removal proceeds, as it does when Rigger replaces the directory |
| a process Rigger started and could not end, working in a directory | out: removal proceeds, as for a process Rigger did not start |
| a workspace with uncommitted changes or commits not on the forge | in: removed, as `R-WORK-13` replaces it |
| a workspace path named through a symbolic link to the card's worktree, or anything else `R-WORK-13` refuses | in: as `R-WORK-13` answers it: the worktree and the link removed, or the path left and named |
| a symbolic link at the path of a judge's directory, of a scratch directory, or of the directory of a role an escalation goes to, or anything else `R-WORK-20`, `R-WORK-26` or `R-WORK-32` refuses | in: left and named |
| `judges/<topic>`, `escalations/<topic>` and `scratch/<topic>`, once empty | in: removed where each is a directory and not a symbolic link, and so is `judges`, `escalations` or `scratch` above it; otherwise left and named |
| the card's local branch | out: kept |
| output an agent CLI other than Claude Code writes outside the scratch base | out: until that adapter's spike measures it. Claude Code's lies under the dispatch's directory |

### R-FAIL-5 — Environment failures and the hold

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
| the maker's dispatch never started, its scratch directory made | host | always | in |
| the directory at the card's workspace path, refused under `R-WORK-13` | card-local | — | in: `R-ESCALATE-12` |
| a role's scratch directory refused under `R-WORK-26`, the maker's or a judge's | card-local | — | in: `R-ESCALATE-12` |
| a judge's directory refused under `R-WORK-20` | card-local | — | in: `R-ESCALATE-12` |
| the card's branch checked out in a worktree elsewhere (`R-WORK-25`) | card-local | — | in: `R-ESCALATE-12` |
| the forge holding the card's line of work, or a merged pull request from it, under `R-WORK-19` | card-local | — | in: `R-ESCALATE-12` |
| more than one open pull request from the card's line of work | card-local | — | in: `R-ESCALATE-12` |
| a card in the owner's column with no pull request from its line of work | card-local | — | in: `R-ESCALATE-12` |
| a host failure on one attempt and a card-local refusal on the other | card-local | — | in: `R-ESCALATE-12`, never a hold |
| the line of work moved, or deleted, since L2 read it (`R-WORK-25`) | out | — | out: the next pull reads the forge again |
| two attempts failing in different host ways | out | — | out: the card stops, and admission stays open |
| an optional step that failed or never started | out | — | out: `R-PROV-2` |
| a judge's directory not made, or a required step in a judge's `head` that failed or never started | out | — | out: no second attempt is made in that invocation, and the next invocation tries again |
| a maker that ran its first command and then failed | out | — | out: the work's failure, not the environment's |
| two cards each failing once | out | — | out: counted per card |
| a card refused for its acceptance's form (`R-CARD-7`, `R-CARD-8`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its kinds (`R-SCHED-12`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its labels' tiers or providers (`R-LOOP-13`, `R-LOOP-16`) | out | — | out: it stays a refusal `rigger plan` reports |

### R-FAIL-6 — Environment failures and the hold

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
| a role's scratch directory refused under `R-WORK-26`, the maker's or a judge's | card-local | — | in: `R-ESCALATE-12` |
| a judge's directory refused under `R-WORK-20` | card-local | — | in: `R-ESCALATE-12` |
| the card's branch checked out in a worktree elsewhere (`R-WORK-25`) | card-local | — | in: `R-ESCALATE-12` |
| the forge holding the card's line of work, or a merged pull request from it, under `R-WORK-19` | card-local | — | in: `R-ESCALATE-12` |
| more than one open pull request from the card's line of work | card-local | — | in: `R-ESCALATE-12` |
| a card in the owner's column with no pull request from its line of work | card-local | — | in: `R-ESCALATE-12` |
| a host failure on one attempt and a card-local refusal on the other | card-local | — | in: `R-ESCALATE-12`, never a hold |
| the line of work moved, or deleted, since L2 read it (`R-WORK-25`) | out | — | out: the next pull reads the forge again |
| two attempts failing in different host ways | out | — | out: the card stops, and admission stays open |
| a derived branch name git refuses | out | — | out: the card stops at the attempt that meets it, with no second attempt, and admission stays open |
| a worktree root that is not an absolute path | out | — | out: the card stops at the attempt that meets it, with no second attempt, and admission stays open |
| an optional step that failed or never started | out | — | out: `R-PROV-2` |
| a judge's directory not made, or a required step in a judge's `head` that failed or never started | out | — | out: no second attempt is made in that invocation, and the next invocation tries again |
| a maker that ran its first command and then failed | out | — | out: the work's failure, not the environment's |
| two cards each failing once | out | — | out: counted per card |
| a card refused for its acceptance's form (`R-CARD-7`, `R-CARD-8`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its kinds (`R-SCHED-12`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its labels' tiers or providers (`R-LOOP-13`, `R-LOOP-16`) | out | — | out: it stays a refusal `rigger plan` reports |

### R-FAIL-7 — Environment failures and the hold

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
| a role's scratch directory refused under `R-WORK-26`, the maker's or a judge's | card-local | — | in: `R-ESCALATE-12` |
| a judge's directory refused under `R-WORK-20` | card-local | — | in: `R-ESCALATE-12` |
| the card's branch checked out in a worktree elsewhere (`R-WORK-25`) | card-local | — | in: `R-ESCALATE-12` |
| the forge holding the card's line of work, or a merged pull request from it, under `R-WORK-19` | card-local | — | in: `R-ESCALATE-12` |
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
| a maker that ran its first command and then failed | out | — | out: the work's failure, not the environment's |
| two cards each failing once | out | — | out: counted per card |
| a card refused for its acceptance's form (`R-CARD-7`, `R-CARD-8`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its kinds (`R-SCHED-12`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its labels' tiers or providers (`R-LOOP-13`, `R-LOOP-16`) | out | — | out: it stays a refusal `rigger plan` reports |

### R-WORK-34 — The head a continuing attempt is judged at

| The maker | What Rigger reads after the maker exits | Scope |
|---|---|---|
| exits successfully | the pull request at the head the maker left, at the first read | in: moved to review; judges decided at that head |
| exits successfully, having added no commit to the line of work | the pull request at the head the attempt started from, which is the head the maker left | in: moved to review; judges decided at that head |
| exits successfully | the pull request at another head, then at the head the maker left at any later read, the last included | in: moved to review; judges decided at the head the maker left |
| exits successfully | the pull request at another head on every read until one made 60 seconds or more after the first | in: stays in coding; Rigger names the card and both heads |
| exits successfully | no tip of the card's line of work Rigger can read in its workspace | in: stays in coding; Rigger names the card and why |
| exits successfully | no open pull request from the card's line of work, or more than one | in: stays in coding, under `R-WORK-18` |
| exits successfully | a read of the card's pull requests that fails | in: stays in coding; Rigger names the card and the read |
| exits unsuccessfully, or never starts | nothing | out: the forge is not read, and the card stays in coding |
| starts the card's work from the beginning | any | out: `R-WORK-18` alone governs it |

### R-WORK-41 — When a closed card's directories are removed

For an in-scope row, the no-clock deferrals in `R-WORK-41` apply before Rigger claims removal. When Rigger defers it, neither removal nor its following action occurs in that invocation.

Each row is a card the forge holds a pull request for, from its line of work, closed without merging.

| Situation | Scope |
|---|---|
| a card in review, its line of work still on the forge | in: removed; Rigger then refuses the card and escalates it under `R-ESCALATE-12`, as it would otherwise |
| a card in review, its line of work deleted | in: removed; Rigger then does the card again from the beginning under `R-WORK-24` |
| a card in the owner's column | in: removed; Rigger then refuses the card and escalates it under `R-ESCALATE-12`, as it would otherwise |
| a card carrying the escalation label | out: `R-ESCALATE-10`; its directories stay until the owner removes the label, and a later pull that finds every condition removes them |
| two or more pull requests closed, none open or merged | in: removed |
| a pull request from the line of work open beside the closed one | in: nothing removed |
| a pull request from the line of work merged beside the closed one | out: `R-WORK-35` answers it |
| the pull request reopened before Rigger reads it | in: nothing removed |
| the pull request reopened after Rigger read it closed | in: nothing restored; each later dispatch's directory is made as `R-WORK-20`, `R-WORK-25`, `R-WORK-26` or `R-WORK-32` requires |
| an attempt from the beginning, started after the removal | in: nothing of the attempt's removed under this row while the card is in coding |
| a card that is Ready or in coding | out: its next attempt replaces its directories under `R-WORK-10` or `R-WORK-25`, or `R-WORK-19` refuses it |
| a dispatch of the card running when Rigger reads the pull request closed | in: removed at the first pull that finds every condition once no dispatch of the card runs |
| a person moved the card to Done | out: Rigger reads no Done card, and its directories stay |
| the card's issue closed while the card stays in review or in the owner's column | in: as the rows above answer it; the issue's state is no condition |
| a removal that fails, wholly or partway through one directory | in: each remaining path named; Rigger acts on the card as it otherwise would; a later pull that finds every condition removes again |
| Rigger cannot record an event of the removal | in: Rigger says what went unrecorded, and acts on the card as it otherwise would |
| a second removal pass over a card already removed, or none of its directories exists | in: nothing changes, and nothing fails |
| a check, a lock, a symbolic link, a process in a directory, a workspace's contents, or a topic directory once empty | in or out as `### R-WORK-35`'s table answers that situation |
| the card's local branch | out: kept |

### R-WORK-43 — The head a continuing attempt is judged at

| The maker | What Rigger reads after the maker exits | Scope |
|---|---|---|
| exits successfully | the pull request at the head the maker left, at the first read | in: moved to review; judges decided at that head |
| exits successfully, having added no commit to the line of work | the pull request at the head the attempt started from, which is the head the maker left | in: escalated as ambiguous under `R-LOOP-20`; not moved to review |
| exits successfully | the pull request at another head, then at the head the maker left at any later read, the last included | in: moved to review; judges decided at the head the maker left |
| exits successfully | the pull request at another head on every read until one made 60 seconds or more after the first | in: stays in coding; Rigger names the card and both heads |
| exits successfully | no tip of the card's line of work Rigger can read in its workspace | in: stays in coding; Rigger names the card and why |
| exits successfully | no open pull request from the card's line of work, or more than one | in: stays in coding, under `R-WORK-18` |
| exits successfully | a read of the card's pull requests that fails | in: stays in coding; Rigger names the card and the read |
| exits unsuccessfully, or never starts | nothing | out: the forge is not read, and the card stays in coding |
| starts the card's work from the beginning | any | out: `R-WORK-18` alone governs it |

### R-GATE-10 — The states setup-gate meets

"Its settings" are the ones `R-GATE-10` names for the repository's visibility. The gate's workflow is the one `rigger init` forks, at the path it forks it to. Whether the gate App is installed is a fact neither `rigger setup-gate` nor `rigger doctor` can read (#659). Each row whose outcome exits 0, with the gate's workflow on the default branch and the App installed, is one where `R-GATE-18` holds.

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| every setting absent, the gate's workflow on the default branch, the App installed | makes its settings hold and exits 0 | `R-GATE-10`, `R-GATE-18`, `R-GATE-24` | in |
| the gate's workflow not on the default branch | writes no setting, names why, and exits non-zero | `R-GATE-19`, `R-GATE-36` | in |
| any read the forge refuses, of the workflow, the default branch, the visibility, a ruleset, branch protection, an Actions event policy, or a setting the verb writes | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a setting already holding what the run makes hold | leaves it holding that, with no second ruleset or event policy of its own | `R-GATE-10`, `R-GATE-27` | in |
| `gate` present with `can_admins_bypass` true | leaves `gate` as `R-GATE-11` names it | `R-GATE-11` | in |
| `gate` present with a deployment-branch policy admitting protected branches, every branch, another branch, a tag, or more than one branch | leaves `gate`'s policy as `R-GATE-37` names it | `R-GATE-37` | in |
| `GATE_APP_ID` present, holding another value | leaves it holding the App id given | `R-GATE-12` | in |
| `GATE_APP_PRIVATE_KEY` already present, its value unreadable | leaves it holding the key file's content | `R-GATE-13` | in |
| a ruleset `rigger setup-gate` wrote in an earlier run, not active, or requiring "rigger/gate" pinned to another App | leaves that ruleset active and pinned to the App id given, and writes no second one | `R-GATE-14`, `R-GATE-27` | in |
| an Actions event policy `rigger setup-gate` wrote in an earlier run, no longer as `R-GATE-15` names it | leaves that policy as `R-GATE-15` names it, and writes no second one | `R-GATE-15`, `R-GATE-27` | in |
| a ruleset or branch protection `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves it unchanged, names the rule, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-34` | in |
| a ruleset or branch protection `rigger setup-gate` did not write, requiring "rigger/gate" and holding no such conflict | leaves it unchanged and makes its settings hold | `R-GATE-10`, `R-GATE-28` | in |
| an Actions event policy `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves the policy unchanged, names it, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-35` | in |
| an Actions event policy `rigger setup-gate` did not write, holding no such conflict | leaves it unchanged and makes its settings hold | `R-GATE-10`, `R-GATE-28` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a read with 403 | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a write with 403 | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-26` | in |
| a private repository | writes no Actions event policy, finds no conflict in one, and exits 0 where its other settings hold | `R-GATE-15`, `R-GATE-24`, `R-GATE-35` | in |
| a public repository owned by an organization whose own policy covers the gate's workflow | writes the repository's own Actions event policy all the same | `R-GATE-15` | in |
| `rigger.config.mjs` absent, or one Rigger cannot read or refuses | refused: writes no setting, names the config and why, and exits non-zero | `R-GATE-23` | in |
| the key file named absent or unreadable | refused: writes no setting, names the file and why, and exits non-zero | `R-GATE-23` | in |
| the App id given not decimal digits | refused: writes no setting, names the App id and why, and exits non-zero | `R-GATE-23` | in |
| the App id given naming no App installed on the repository | makes its settings hold as for an installed App, and says it cannot tell whether the App is installed; `R-GATE-33` does not hold, so `R-GATE-18` does not apply | `R-GATE-56` | in |
| a token whose reads the forge refuses | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a token that can read the repository's settings and cannot write them | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-26` | in |
| a run that ended partway, through a refused write or a fault | a later run makes its settings hold again, as a run in the state the repository then holds, with no second ruleset or event policy of its own | `R-GATE-26`, `R-GATE-27` | in |
| a run by a process descended from a dispatch | writes no setting, names why, and exits non-zero | `R-GATE-22` | in |
| anything `rigger doctor`'s gate line reads, changed after a run that exited 0 | — | — | out: `R-GATE-31` does not hold; a later run makes the settings hold for the repository as it then stands |
| a read `rigger doctor` makes that the forge refuses | — | — | out: the line names the refused read, which is no setting `rigger setup-gate` makes hold |
| two runs at once on one repository | — | — | out: one owner runs it by hand |
| `internal` visibility | — | — | out: GitHub offers it only to enterprise organizations |

### R-GATE-38 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-10` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further.

The first two rows hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row applies, it decides the outcome over those two.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-38`, `R-GATE-69`, `R-GATE-39`, `R-GATE-48`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-38`, `R-GATE-69`, `R-GATE-39`, `R-GATE-48`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-39`, `R-GATE-46`, `R-GATE-47`, `R-GATE-48` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-38`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-10 — The states setup-gate meets` holds what it does | `R-GATE-10`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | writes no setting, names GitHub's reason, and exits non-zero | `R-GATE-49` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. A later run asks for a new confirmation | `R-GATE-38`, `R-GATE-46` | in |
| the run ending after it requests the App's creation and before its output names an App, GitHub finishing that creation after the run has stopped | the App exists on GitHub, no output names it, and `gate` is as the run found it. A later run asks for a new confirmation and creates another App. No run can name the earlier App, since none kept a record of it, so the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after GitHub creates the App and before its output names it, whether or not the run received GitHub's answer | as in the row above: the App exists on GitHub, no output names it, `gate` is as the run found it, and the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. A later run creates another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-26`, `R-GATE-47`, `R-GATE-48`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero | `R-GATE-26`, `R-GATE-47`, `R-GATE-48`, `R-GATE-60` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the App created and its settings holding, and the owner not installing it | exits 0, having named where to install it; `R-GATE-64` does not hold, so `R-GATE-54` does not apply | `R-GATE-24`, `R-GATE-48`, `R-GATE-54` | in |
| the App installed on repositories beyond the one the config names | reports nothing of it: the owner installs after the run, which told them to choose that repository alone | `R-GATE-48` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run by a process descended from a dispatch | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-22`, `R-GATE-51` | in |
| a refused input, a conflict, or a refused read, as `### R-GATE-10 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-36`, `R-GATE-51` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

### R-SCHED-122 — A unit's program in no installed Rigger package

The rows below are an ordered list. A program meets the first row whose condition it satisfies, and takes that row's outcome; no later row is read. The last row meets every program the rows above it leave, so every program meets exactly one row.

Each row has `rigger.service` loaded. `R-SCHED-84`, `R-SCHED-85` and `R-SCHED-93` govern the line where the unit is not loaded or no systemd user manager runs. They also govern it where the unit's load state is not known, or the platform is not Linux, and `R-SCHED-122` names no fault there.

"Holds" means `R-SCHED-122`'s fault holds, and the line fails. "Does not hold" means `R-SCHED-122` names no fault, and the line takes the outcome the other rows give it. The program is the loaded unit's program, and its path is its real path, every symbolic link resolved. The arguments the unit's `ExecStart` passes the program do not change which row it meets.

"The candidate" is the nearest directory above the program's real path whose last three path segments are `node_modules`, `@williacj` and `rigger`. Only the candidate decides; a farther directory with those segments is never consulted. Whether the candidate is an installed Rigger package is as `R-SCHED-105` defines it.

An example under a row is a program that satisfies no condition above that row. A like program that satisfies an earlier condition meets that earlier row.

| Order | Condition | Outcome | Examples |
|---|---|---|---|
| 1 | the unit's program cannot be read | in: does not hold; `R-SCHED-81` or `R-SCHED-83` governs the line | — |
| 2 | its real path cannot be resolved | in: does not hold; the line fails as `R-SCHED-99` gives | — |
| 3 | there is a candidate, and its `package.json` cannot be read or parsed | in: does not hold; the line fails as `R-SCHED-109` gives | the same where the candidate's path has an `_npx` segment |
| 4 | there is a candidate, and its `package.json` parses to `null` | in: does not hold; the line fails as `R-SCHED-110` gives | the same where the candidate's path has an `_npx` segment |
| 5 | there is a candidate, and a segment of its path is `_npx` | in: holds | npm's one-off run cache; a checkout whose nearest candidate's path has an `_npx` segment, its `package.json` naming `"@williacj/rigger"`; a valid outer package behind an `_npx` candidate whose `package.json` parses to a value other than `null` |
| 6 | there is a candidate, and its `package.json` parses to anything but an object whose `name` is exactly the string `"@williacj/rigger"` | in: holds | an array, a string, a number or a boolean; an object with no `name`, or a `name` that is not a string; a `name` differing only in case |
| 7 | there is a candidate | in: does not hold | a project's `<project>/node_modules/@williacj/rigger`; a global install's `<prefix>/lib/node_modules/@williacj/rigger`; pnpm's `node_modules/.pnpm/<entry>/node_modules/@williacj/rigger`; `<prefix>/bin/rigger` linking into one of those. Also a git checkout cloned to `<dir>/node_modules/@williacj/rigger`, that candidate's path having no `_npx` segment; a one-off run cache other than npm's, such as `pnpm dlx`, `yarn dlx` or `bunx`, as below |
| 8 | every program the rows above leave: its real path resolves and there is no candidate | in: holds | a git checkout; a link `npm link` or `npm install <folder>` left, resolving into a checkout; a launcher or interpreter, such as `/usr/bin/env` in `ExecStart=/usr/bin/env rigger run`, or `node`; any other program, such as `/usr/bin/sleep` |

The target changes no row's outcome. Beside the order, the line's faults combine as these two rules give:

- Where row 5, 6 or 8 holds and the program lies inside the target, the line fails and names `R-SCHED-97`'s fault and `R-SCHED-122`'s fault, each once.
- Where row 5, 6 or 8 holds and the program does not lie inside the target, `R-SCHED-97` names no fault, wherever the target lies.

Row 7 gives a one-off run cache other than npm's no fault, because the rows decide by the candidate's path and `package.json` alone. `_npx` is the only cache segment they name, and whether other caches should fail the line is out of scope here.

### R-GATE-70 — The states setup-gate meets

"Its settings" are the ones `R-GATE-70` names for the repository's visibility. The gate's workflow is the one `rigger init` forks, at the path it forks it to. Whether the gate App is installed is a fact neither `rigger setup-gate` nor `rigger doctor` can read (#659). Each row whose outcome exits 0, with the gate's workflow on the default branch and the App installed, is one where `R-GATE-18` holds.

`rigger setup-gate` gives each ruleset it creates a name it fixes, and each Actions event policy it creates a name it fixes. A run keeps the fact that it created a ruleset or a policy, for later runs to read. A run can show `rigger setup-gate` wrote a ruleset or policy where, and only where, what earlier runs kept, read in this run, names it.

The states are in two tables. The second holds the rulesets, branch protection and Actions event policies the run finds, one column to each condition. Where a run meets more than one row of either, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives, whatever else holds of it.
2. A run meeting any row whose outcome writes no setting writes no setting and exits non-zero. It names what each such row has it name, for every such row whose state it could read. It need not name a state it could not read for one of these reasons:
   - the config was refused;
   - the key file was refused;
   - the App id was refused;
   - the forge refused a read;
   - what earlier runs kept could not be read.
3. Any other run does what each row it meets gives. Where those rows differ over its exit status, it exits non-zero. Where they differ over whether a setting is written or changed, the run neither writes nor changes it.

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| every setting absent, the gate's workflow on the default branch, the App installed | makes its settings hold and exits 0 | `R-GATE-70`, `R-GATE-18`, `R-GATE-24` | in |
| the gate's workflow not on the default branch | writes no setting, names why, and exits non-zero | `R-GATE-19`, `R-GATE-36` | in |
| any read the forge refuses, of the workflow, the default branch, the visibility, a ruleset, branch protection, an Actions event policy, or a setting the verb writes | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a setting other than a ruleset or Actions event policy, already holding what the run makes hold | leaves it holding that | `R-GATE-70` | in |
| `gate` present with `can_admins_bypass` true | leaves `gate` as `R-GATE-11` names it | `R-GATE-11` | in |
| `gate` present with a deployment-branch policy admitting protected branches, every branch, another branch, a tag, or more than one branch | leaves `gate`'s policy as `R-GATE-37` names it | `R-GATE-37` | in |
| `GATE_APP_ID` present, holding another value | leaves it holding the App id given | `R-GATE-12` | in |
| `GATE_APP_PRIVATE_KEY` already present, its value unreadable | leaves it holding the key file's content | `R-GATE-13` | in |
| a ruleset or branch protection `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves it unchanged, names the rule, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-34` | in |
| an Actions event policy `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves the policy unchanged, names it, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-35` | in |
| an Actions event policy `rigger setup-gate` did not write, holding no such conflict | leaves it unchanged and makes its settings hold | `R-GATE-70`, `R-GATE-28` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a read with 403 | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a write with 403 | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-26` | in |
| a private repository | writes and changes no Actions event policy, finds no conflict in one, and exits 0 where its other settings hold | `R-GATE-15`, `R-GATE-24`, `R-GATE-35` | in |
| a public repository owned by an organization whose own policy covers the gate's workflow | writes the repository's own Actions event policy all the same | `R-GATE-15` | in |
| `rigger.config.mjs` absent, or one Rigger cannot read or refuses | refused: writes no setting, names the config and why, and exits non-zero | `R-GATE-23` | in |
| the key file named absent or unreadable | refused: writes no setting, names the file and why, and exits non-zero | `R-GATE-23` | in |
| the App id given not decimal digits | refused: writes no setting, names the App id and why, and exits non-zero | `R-GATE-23` | in |
| the App id given naming no App installed on the repository | makes its settings hold as for an installed App, and says it cannot tell whether the App is installed; `R-GATE-33` does not hold, so `R-GATE-18` does not apply | `R-GATE-56` | in |
| a token whose reads the forge refuses | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a token that can read the repository's settings and cannot write them | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-26` | in |
| a run that ended partway, through a refused write or a fault | a later run does what the rows give for the state the repository then holds, and for what that run reads of what earlier runs kept. Whether it can show `rigger setup-gate` wrote a ruleset or policy the earlier run created follows from that read alone | `R-GATE-26`, `R-GATE-74` | in |
| a checkout holding nothing that runs of `rigger setup-gate` kept of what they wrote, whether none was ever kept there or what was kept has since been lost, as in a fresh clone of a repository earlier runs set up | finds no kept fact, which is no refusal. It does what the other rows give, each ruleset and Actions event policy it finds being one it cannot show `rigger setup-gate` wrote. It exits 0 where no row it meets refuses and its settings hold | `R-GATE-70`, `R-GATE-24` | in |
| what earlier runs of `rigger setup-gate` kept of what they wrote, existing and unreadable | writes no setting, names what it cannot read and why, and exits non-zero | `R-GATE-71` | in |
| a ruleset or Actions event policy the run created, the forge having accepted the write, and the run unable to keep the fact that it created it | names that ruleset or policy, says it could not keep that fact and that a later run cannot show `rigger setup-gate` wrote it, and exits non-zero | `R-GATE-75`, `R-GATE-74` | in |
| a run `R-GATE-76` covers | writes no setting, names why, and exits non-zero | `R-GATE-76` | in |
| anything `rigger doctor`'s gate line reads, changed after a run that exited 0 | — | — | out: `R-GATE-31` does not hold; a later run makes the settings hold for the repository as it then stands |
| a read `rigger doctor` makes that the forge refuses | — | — | out: the line names the refused read, which is no setting `rigger setup-gate` makes hold |
| two runs at once on one repository | — | — | out: one owner runs it by hand |
| `internal` visibility | — | — | out: GitHub offers it only to enterprise organizations |

In the second table, "any" means the row holds whatever that column holds, and "—" means the column does not apply to that object. The table reads each ruleset, branch protection and policy as the run finds it before its first write. One the run creates in that run meets none of its rows. Where the run could not keep the fact that it created one, the row above for that case decides. A ruleset, branch protection or policy holding a conflict `### R-GATE-29 — Conflicts with the gate` names also meets the conflict rows above.

| Object | Source | Visibility | Written by `rigger setup-gate` | The run can show `rigger setup-gate` wrote it | Holds the name `rigger setup-gate` gives what it creates | Requires "rigger/gate" | Holds a conflict `### R-GATE-29 — Conflicts with the gate` names | Holds what the run makes hold | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|---|---|---|---|---|---|---|---|
| a ruleset | the repository's own | any | yes | yes | any | any | any | yes | leaves it holding that, and writes no second ruleset | `R-GATE-14`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | yes | yes | any | any | any | no: not active, or requiring "rigger/gate" pinned to another App | leaves that ruleset active and pinned to the App id given, and writes no second one | `R-GATE-14`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | yes | leaves it holding that, and writes no second policy | `R-GATE-15`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | no | leaves that policy as `R-GATE-15` names it, and writes no second one | `R-GATE-15`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | yes | any | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | any | yes, whatever its enforcement and whatever branches it targets | no | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | yes | any | any | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold; the name decides nothing, since `rigger setup-gate` writes no inherited ruleset | `R-GATE-70`, `R-GATE-28` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | any | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-70`, `R-GATE-28` | in |
| classic branch protection | — | any | no | — | — | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-70`, `R-GATE-28` | in |
| an Actions event policy | the repository's own | public | any | no | yes | — | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | private | any | no | yes | — | any | — | leaves it unchanged, writes and changes no Actions event policy, and exits 0 where its other settings hold; the name decides nothing, since `rigger setup-gate` writes no policy in a private repository | `R-GATE-15`, `R-GATE-24`, `R-GATE-28` | in |
| a ruleset | the repository's own | any | yes | no | no | no | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a ruleset. The run may write a second one. `R-GATE-74` leaves this one out of its count from then on, whatever it holds later and whichever checkout a later run is in |
| an Actions event policy | the repository's own | any | yes | no | no | — | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a policy. An event policy a run in another checkout wrote, renamed since, is one. The run may write a second one, and `R-GATE-74` leaves this one out of its count from then on |

### R-GATE-73 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-70` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further.

The first two rows hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row applies, it decides the outcome over those two. A run `R-GATE-76` covers does what that row gives, whatever else holds of it. Among the later rows, one whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-67` and `R-GATE-72` have it.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-73`, `R-GATE-69`, `R-GATE-39`, `R-GATE-48`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-73`, `R-GATE-69`, `R-GATE-39`, `R-GATE-48`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-39`, `R-GATE-46`, `R-GATE-47`, `R-GATE-48` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-73`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-70 — The states setup-gate meets` holds what it does | `R-GATE-70`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | writes no setting, names GitHub's reason, and exits non-zero | `R-GATE-49` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. A later run asks for a new confirmation | `R-GATE-73`, `R-GATE-46` | in |
| the run ending after it requests the App's creation and before its output names an App, GitHub finishing that creation after the run has stopped | the App exists on GitHub, no output names it, and `gate` is as the run found it. A later run asks for a new confirmation and creates another App. No run can name the earlier App, since none kept a record of it, so the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after GitHub creates the App and before its output names it, whether or not the run received GitHub's answer | as in the row above: the App exists on GitHub, no output names it, `gate` is as the run found it, and the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. A later run creates another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-26`, `R-GATE-47`, `R-GATE-48`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero | `R-GATE-26`, `R-GATE-47`, `R-GATE-48`, `R-GATE-60` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the App created and its settings holding, and the owner not installing it | exits 0, having named where to install it; `R-GATE-64` does not hold, so `R-GATE-54` does not apply | `R-GATE-24`, `R-GATE-48`, `R-GATE-54` | in |
| the App installed on repositories beyond the one the config names | reports nothing of it: the owner installs after the run, which told them to choose that repository alone | `R-GATE-48` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-72` | in |
| a refused input, a conflict, or a refused read, as `### R-GATE-70 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-36`, `R-GATE-72` | in |
| a state whose row in `### R-GATE-70 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-72` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

### R-GATE-78 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-77` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further. A refused read, the run's first write and an unconfirmed write are as `### R-GATE-77 — The states setup-gate meets` defines them. From sending its request to create the App until GitHub's answer names an App, a run sends no read: `R-GATE-83` holds while the request awaits its answer, and a refused or unconfirmed request ends the run's requests.

The first two rows hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row applies, it decides the outcome over those two. Where a run meets more than one later row, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives.
2. A run that stops unsure, as `R-GATE-82` defines it, does what the row for that state gives, below or in `### R-GATE-77 — The states setup-gate meets`. So does a run in which the forge refuses a read after it asks the owner to confirm. That row decides whether the run opens a browser, asks for a confirmation, writes a setting or creates an App, and its exit status.
3. A row whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-99` and `R-GATE-80` have it.
4. Any other run does what each row it meets gives.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-78`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-78`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-90`, `R-GATE-46`, `R-GATE-86`, `R-GATE-85` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-78`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-77 — The states setup-gate meets` holds what it does | `R-GATE-77`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | sends no further request, writes no setting, names GitHub's reason, and exits non-zero | `R-GATE-49` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. A later run asks for a new confirmation | `R-GATE-78`, `R-GATE-46` | in |
| the run ending after it requests the App's creation and before its output names an App, GitHub finishing that creation after the run has stopped | the App exists on GitHub, no output names it, and `gate` is as the run found it. A later run asks for a new confirmation and creates another App. No run can name the earlier App, since none kept a record of it, so the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after GitHub creates the App and before its output names it, whether or not the run received GitHub's answer | as in the row above: the App exists on GitHub, no output names it, `gate` is as the run found it, and the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. A later run creates another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-60` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the forge refusing a read after the run asks the owner to confirm and before it sends its request to create the App | sends no request to create the App. Where every write the run sent was refused, or it sent none, the read comes before the run's first write: the run writes no setting, names the refused read, and exits non-zero. Where the forge confirmed a write, or left one unconfirmed, the run stops unsure: it does what `R-GATE-84` and `R-GATE-91` give. Nothing Rigger does afterwards creates an App from this run's confirmation | `R-GATE-79`, `R-GATE-80`, `R-GATE-82`, `R-GATE-87`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the run's request to create the App unconfirmed, as where no answer comes by one hour from asking | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the account's GitHub Apps, where the owner finds and deletes any App the request created | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the forge refusing a read after GitHub's answer names the App the run created, whatever the forge answered to the run's writes of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the App and where its owner deletes it | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-46` | in |
| the App created and its settings holding, and the owner not installing it | exits 0, having named where to install it; `R-GATE-64` does not hold, so `R-GATE-54` does not apply | `R-GATE-24`, `R-GATE-85`, `R-GATE-54` | in |
| the App installed on repositories beyond the one the config names | reports nothing of it: the owner installs after the run, which told them to choose that repository alone | `R-GATE-85` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-80` | in |
| a refused input or a conflict, as `### R-GATE-77 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them, or a read the forge refuses before the run asks the owner to confirm | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-79`, `R-GATE-80` | in |
| a state whose row in `### R-GATE-77 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-80` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

### R-GATE-77 — The states setup-gate meets

"Its settings" are the ones `R-GATE-77` names for the repository's visibility. The gate's workflow is the one `rigger init` forks, at the path it forks it to. Whether the gate App is installed is a fact neither `rigger setup-gate` nor `rigger doctor` can read (#659). Each row whose outcome exits 0, with the gate's workflow on the default branch and the App installed, is one where `R-GATE-18` holds.

`rigger setup-gate` gives each ruleset it creates a name it fixes, and each Actions event policy it creates a name it fixes. A run keeps the fact that it created a ruleset or a policy, for later runs to read. A run can show `rigger setup-gate` wrote a ruleset or policy where, and only where, what earlier runs kept, read in this run, names it.

The run's first write is the first of these the forge or GitHub carried out for the run: a setting the forge accepted, or the App GitHub created for it. It counts whether or not the run received the forge's or GitHub's answer. A write the forge refused, or never carried out, is not one.

The forge refuses a read where it answers with an error status, as 403, a 5xx or a rate limit, or gives no answer before the run stops waiting. A 404 is no refusal where a row reads it as the resource's absence, or where it answers a read of a setting the run wrote. An answer showing absent a setting the run wrote is one `R-GATE-24` and `R-GATE-81` hold.

The forge confirms a write where it answers it with a success status, and refuses it where it answers with a 4xx status. A write is unconfirmed where the answer holds any other status, or none comes before the run stops waiting. The run's request to create the App is a write here, and GitHub answers it. The run stops waiting for that answer at most one hour from asking the owner to confirm, the limit `R-GATE-49` cites for the whole flow.

The states are in two tables. The second holds the rulesets, branch protection and Actions event policies the run finds, one column to each condition. Where a run meets more than one row of either, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives, whatever else holds of it.
2. A run that stops unsure, as `R-GATE-82` defines it, does what `R-GATE-84` and `R-GATE-91` give. It also says what each other row it meets has it say, so far as `R-GATE-91` permits.
3. A run meeting any row whose outcome writes no setting writes no setting and exits non-zero. It names what each such row has it name, for every such row whose state it could read. It need not name a state it could not read for one of these reasons:
   - the config was refused;
   - the key file was refused;
   - the App id was refused;
   - the forge refused a read;
   - what earlier runs kept could not be read.
4. Any other run does what each row it meets gives. Where those rows differ over its exit status, it exits non-zero. Where they differ over whether a setting is written or changed, the run neither writes nor changes it.

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| every setting absent, the gate's workflow on the default branch, the App installed | makes its settings hold and exits 0 | `R-GATE-77`, `R-GATE-18`, `R-GATE-24` | in |
| the gate's workflow not on the default branch | writes no setting, names why, and exits non-zero | `R-GATE-19`, `R-GATE-79` | in |
| any read the forge refuses before the run's first write, of the workflow, the default branch, the visibility, a ruleset, branch protection, an Actions event policy, or a setting the verb writes | writes no setting, names the refused read, and exits non-zero | `R-GATE-79` | in |
| any read the row above names, the forge refusing it after the run's first write, in a run given an App id or one `R-GATE-60` has keep an App | stops unsure: does what `R-GATE-84` and `R-GATE-91` give | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91` | in |
| a write the run sends that stays unconfirmed | stops unsure: does what `R-GATE-84` and `R-GATE-91` give | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| a setting other than a ruleset or Actions event policy, already holding what the run makes hold | leaves it holding that | `R-GATE-77` | in |
| `gate` present with `can_admins_bypass` true | leaves `gate` as `R-GATE-11` names it | `R-GATE-11` | in |
| `gate` present with a deployment-branch policy admitting protected branches, every branch, another branch, a tag, or more than one branch | leaves `gate`'s policy as `R-GATE-37` names it | `R-GATE-37` | in |
| `GATE_APP_ID` present, holding another value | leaves it holding the App id given | `R-GATE-12` | in |
| `GATE_APP_PRIVATE_KEY` already present, its value unreadable | leaves it holding the key file's content | `R-GATE-13` | in |
| a ruleset or branch protection `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves it unchanged, names the rule, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-34` | in |
| an Actions event policy `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves the policy unchanged, names it, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-35` | in |
| an Actions event policy `rigger setup-gate` did not write, holding no such conflict | leaves it unchanged and makes its settings hold | `R-GATE-77`, `R-GATE-28` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a read with 403 before the run's first write | writes no setting, names the refused read, and exits non-zero | `R-GATE-79` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a write with 403 | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-81` | in |
| a private repository | writes and changes no Actions event policy, finds no conflict in one, and exits 0 where its other settings hold | `R-GATE-15`, `R-GATE-24`, `R-GATE-35` | in |
| a public repository owned by an organization whose own policy covers the gate's workflow | writes the repository's own Actions event policy all the same | `R-GATE-15` | in |
| `rigger.config.mjs` absent, or one Rigger cannot read or refuses | refused: writes no setting, names the config and why, and exits non-zero | `R-GATE-23` | in |
| the key file named absent or unreadable | refused: writes no setting, names the file and why, and exits non-zero | `R-GATE-23` | in |
| the App id given not decimal digits | refused: writes no setting, names the App id and why, and exits non-zero | `R-GATE-23` | in |
| the App id given naming no App installed on the repository | makes its settings hold as for an installed App, and says it cannot tell whether the App is installed; `R-GATE-33` does not hold, so `R-GATE-18` does not apply | `R-GATE-56` | in |
| a token whose reads the forge refuses, the first of them before the run's first write | writes no setting, names the refused read, and exits non-zero | `R-GATE-79` | in |
| a token that can read the repository's settings and cannot write them | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-81` | in |
| a run that ended partway, through a refused write or a fault | a later run does what the rows give for the state the repository then holds, and for what that run reads of what earlier runs kept. Whether it can show `rigger setup-gate` wrote a ruleset or policy the earlier run created follows from that read alone | `R-GATE-81`, `R-GATE-74` | in |
| a checkout holding nothing that runs of `rigger setup-gate` kept of what they wrote, whether none was ever kept there or what was kept has since been lost, as in a fresh clone of a repository earlier runs set up | finds no kept fact, which is no refusal. It does what the other rows give, each ruleset and Actions event policy it finds being one it cannot show `rigger setup-gate` wrote. It exits 0 where no row it meets refuses and its settings hold | `R-GATE-77`, `R-GATE-24` | in |
| what earlier runs of `rigger setup-gate` kept of what they wrote, existing and unreadable | writes no setting, names what it cannot read and why, and exits non-zero | `R-GATE-71` | in |
| a ruleset or Actions event policy that `R-GATE-92` reaches | names that ruleset or policy, says it could not keep that fact and that a later run cannot show `rigger setup-gate` wrote it, and exits non-zero. | `R-GATE-92`, `R-GATE-74` | in |
| a run `R-GATE-76` covers | writes no setting, names why, and exits non-zero | `R-GATE-76` | in |
| the gate's workflow leaving the default branch after the run's read found it there | — | — | out: the repository changing during a run, as for two runs at once; `R-GATE-19` and `R-GATE-79` hold of the read the run made |
| anything `rigger doctor`'s gate line reads, changed after a run that exited 0 | — | — | out: `R-GATE-31` does not hold; a later run makes the settings hold for the repository as it then stands |
| a read `rigger doctor` makes that the forge refuses | — | — | out: the line names the refused read, which is no setting `rigger setup-gate` makes hold |
| two runs at once on one repository | — | — | out: one owner runs it by hand |
| `internal` visibility | — | — | out: GitHub offers it only to enterprise organizations |

In the second table, "any" means the row holds whatever that column holds, and "—" means the column does not apply to that object. The table reads each ruleset, branch protection and policy as the run finds it before its first write. One the run creates in that run meets none of its rows. Where the run could not keep the fact that it created one, the row above for that case decides. A ruleset, branch protection or policy holding a conflict `### R-GATE-29 — Conflicts with the gate` names also meets the conflict rows above.

| Object | Source | Visibility | Written by `rigger setup-gate` | The run can show `rigger setup-gate` wrote it | Holds the name `rigger setup-gate` gives what it creates | Requires "rigger/gate" | Holds a conflict `### R-GATE-29 — Conflicts with the gate` names | Holds what the run makes hold | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|---|---|---|---|---|---|---|---|
| a ruleset | the repository's own | any | yes | yes | any | any | any | yes | leaves it holding that, and writes no second ruleset | `R-GATE-14`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | yes | yes | any | any | any | no: not active, or requiring "rigger/gate" pinned to another App | leaves that ruleset active and pinned to the App id given, and writes no second one | `R-GATE-14`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | yes | leaves it holding that, and writes no second policy | `R-GATE-15`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | no | leaves that policy as `R-GATE-15` names it, and writes no second one | `R-GATE-15`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | yes | any | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | any | yes, whatever its enforcement and whatever branches it targets | no | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | yes | any | any | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold; the name decides nothing, since `rigger setup-gate` writes no inherited ruleset | `R-GATE-77`, `R-GATE-28` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | any | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-77`, `R-GATE-28` | in |
| classic branch protection | — | any | no | — | — | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-77`, `R-GATE-28` | in |
| an Actions event policy | the repository's own | public | any | no | yes | — | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | private | any | no | yes | — | any | — | leaves it unchanged, writes and changes no Actions event policy, and exits 0 where its other settings hold; the name decides nothing, since `rigger setup-gate` writes no policy in a private repository | `R-GATE-15`, `R-GATE-24`, `R-GATE-28` | in |
| a ruleset | the repository's own | any | yes | no | no | no | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a ruleset. The run may write a second one. `R-GATE-74` leaves this one out of its count from then on, whatever it holds later and whichever checkout a later run is in |
| an Actions event policy | the repository's own | any | yes | no | no | — | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a policy. An event policy a run in another checkout wrote, renamed since, is one. The run may write a second one, and `R-GATE-74` leaves this one out of its count from then on |

### R-GATE-100 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-77` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further. A run that ends does what the row for a run ending at that point gives, over a row for a run that exits. A refused read, the run's first write and an unconfirmed write are as `### R-GATE-77 — The states setup-gate meets` defines them. From sending its request to create the App until GitHub's answer names an App, a run sends no read: `R-GATE-83` holds while the request awaits its answer, and a refused or unconfirmed request ends the run's requests.

The App table is the three tables below. The first holds what a run does. The second holds a run that left its request to create the App interrupted. The third holds what a run tells the owner of earlier Apps.

The first two rows of the first table hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row of that table, or any row of the second table, applies, it decides the outcome over those two. Where a run meets more than one of those rows, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives.
2. A run that stops unsure, as `R-GATE-82` defines it, does what the row for that state gives, below or in `### R-GATE-77 — The states setup-gate meets`. So does a run in which the forge refuses a read after it asks the owner to confirm. That row decides whether the run opens a browser, asks for a confirmation, writes a setting or creates an App, and its exit status.
3. A row whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-99` and `R-GATE-80` have it.
4. Any other run does what each row it meets gives.

An earlier run is one on the same repository, in any checkout. It left its request interrupted where it ended after it requested the App's creation and before its output named an App.

An earlier App is an App that exists on GitHub under the user who owns the repository the config names, and that GitHub created from an earlier run's request for that repository. An App under any other account is not one. Whether any run's output named an App does not decide whether it is one.

A later run is one given no App id. Where a row says what a later run does, the rows that run's own state meets decide over it. A later run that one of those rows has refuse before it asks the owner to confirm asks for no confirmation and creates no App. One that asks, and then creates no App, keeps the outcome its own row gives.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-100`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-100`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-90`, `R-GATE-46`, `R-GATE-86`, `R-GATE-85` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-100`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-77 — The states setup-gate meets` holds what it does | `R-GATE-77`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | sends no further request, writes no setting, names GitHub's reason, and exits non-zero | `R-GATE-49` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. Where a later run creates an App, it asks for a new confirmation first | `R-GATE-100`, `R-GATE-46` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. Where a later run creates an App, it is another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-60` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the forge refusing a read after the run asks the owner to confirm and before it sends its request to create the App | sends no request to create the App. Where every write the run sent was refused, or it sent none, the read comes before the run's first write: the run writes no setting, names the refused read, and exits non-zero. Where the forge confirmed a write, or left one unconfirmed, the run stops unsure: it does what `R-GATE-84` and `R-GATE-91` give. Nothing Rigger does afterwards creates an App from this run's confirmation | `R-GATE-79`, `R-GATE-80`, `R-GATE-82`, `R-GATE-87`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the run's request to create the App unconfirmed, as where no answer comes by one hour from asking | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the account's GitHub Apps, where the owner finds and deletes any App the request created | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the forge refusing a read after GitHub's answer names the App the run created, whatever the forge answered to the run's writes of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the App and where its owner deletes it | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-46` | in |
| the App created and its settings holding, and the owner not installing it | exits 0, having named where to install it; `R-GATE-64` does not hold, so `R-GATE-54` does not apply | `R-GATE-24`, `R-GATE-85`, `R-GATE-54` | in |
| the App installed on repositories beyond the one the config names | reports nothing of it: the owner installs after the run, which told them to choose that repository alone | `R-GATE-85` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-80` | in |
| a refused input or a conflict, as `### R-GATE-77 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them, or a read the forge refuses before the run asks the owner to confirm | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-79`, `R-GATE-80` | in |
| a state whose row in `### R-GATE-77 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-80` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

Each row of the second table is a run given no App id that ends after it requests the App's creation and before its output names an App. Each holds whether or not the run received GitHub's answer.

| When GitHub creates the App | The account that owns the App | What holds | Governing rows | Scope |
|---|---|---|---|---|
| never: the request never reaches GitHub, or GitHub refuses it | — | no App from that request exists on GitHub, and `gate` is as the run found it. A later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-100`, `R-GATE-101`, `R-GATE-102` | in |
| after the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before or after the run has stopped | the organization that owns the repository | — | — | out: where GitHub lists an App an organization owns is unmeasured, so nothing here says what a later run tells the owner of it. The spike report `docs/spikes/app-manifest-flow-on-loopback.md` lists such an App under "Scope edges, unproved" |
| before or after the run has stopped | an account other than the one owning the repository | — | — | out: where GitHub lists such an App is unmeasured, since that spike created every App under the account owning its scratch repository. It is not an earlier App, so what `R-GATE-101` and `R-GATE-102` have a later run say does not cover it |

Each row of the third table is a run given no App id on a repository a user owns. It says only what the run tells the owner of earlier Apps, and decides nothing else: the order above does not read it. "Any" means the row holds whatever that column holds. An unsure request is one to create the App that stayed unconfirmed, the earlier run stopping unsure. Two kinds of run are in no row:

- A run on a repository an organization owns is out of scope here, since where GitHub lists an App an organization owns is unmeasured.
- A run that a fault or a signal ends before it asks the owner to confirm prints nothing further.

Every other run has exactly one value in the column "This run":

- **asks**: it asks the owner to confirm the gate App's creation, whatever happens afterwards;
- **keeps an App**: `R-GATE-52` applies to it, and it does not refuse before asking;
- **exits without asking**: every other run that exits without asking the owner to confirm, whatever the reason. A run that refuses before it asks is one, where a row of the first table or of `### R-GATE-77 — The states setup-gate meets` has it write no setting.

| Requests earlier runs left interrupted | Unsure requests of earlier runs | This run | What its checkout holds of what earlier runs kept | What it tells the owner | Governing rows | Scope |
|---|---|---|---|---|---|---|
| none | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| one | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| two or more | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | one or more | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | asks | nothing, as in a fresh clone | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | exits without asking | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-80`, `R-GATE-104` | in |
| any | any | keeps an App | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |

### R-GATE-107 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-106` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further. A run that ends does what the row for a run ending at that point gives, over a row for a run that exits. A refused read, the run's first write and an unconfirmed write are as `### R-GATE-106 — The states setup-gate meets` defines them. From sending its request to create the App until GitHub's answer names an App, a run sends no read: `R-GATE-83` holds while the request awaits its answer, and a refused or unconfirmed request ends the run's requests.

The App table is the four tables below. The first holds what a run does. The second holds a run that left its request to create the App interrupted. The third holds what a run tells the owner of earlier Apps. The fourth holds what a run does about the App's installation.

A run that meets a row of the fourth table does what that row gives, as well as what the order below gives it.

The first two rows of the first table hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row of that table, or any row of the second table, applies, it decides the outcome over those two. Where a run meets more than one of those rows, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives.
2. A run that stops unsure, as `R-GATE-82` defines it, does what the row for that state gives, below or in `### R-GATE-106 — The states setup-gate meets`. So does a run in which the forge refuses a read after it asks the owner to confirm. That row decides whether the run opens a browser, asks for a confirmation, writes a setting or creates an App, and its exit status.
3. A row whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-99` and `R-GATE-80` have it.
4. Any other run does what each row it meets gives.

An earlier run is one on the same repository, in any checkout. It left its request interrupted where it ended after it requested the App's creation and before its output named an App.

An earlier App is an App that exists on GitHub under the user who owns the repository the config names, and that GitHub created from an earlier run's request for that repository. An App under any other account is not one. Whether any run's output named an App does not decide whether it is one.

A later run is one given no App id. Where a row says what a later run does, the rows that run's own state meets decide over it. A later run that one of those rows has refuse before it asks the owner to confirm asks for no confirmation and creates no App. One that asks, and then creates no App, keeps the outcome its own row gives.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and does what the fourth table gives, its exit status included | `R-GATE-107`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and does what the fourth table gives, its exit status included | `R-GATE-107`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-90`, `R-GATE-46`, `R-GATE-86`, `R-GATE-85` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-107`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-106 — The states setup-gate meets` holds what it does | `R-GATE-106`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | sends no further request, writes no setting, names GitHub's reason, and exits non-zero | `R-GATE-49` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. Where a later run creates an App, it asks for a new confirmation first | `R-GATE-107`, `R-GATE-46` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. Where a later run creates an App, it is another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero. Whether it first waits and checks turns on whether its settings hold, and not on the refused write. Where every one still holds, it does what the fourth table gives a run whose settings hold. Where one does not, it does what that table gives a run with a setting that does not hold | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-60`, `R-GATE-111`, `R-GATE-117` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the forge refusing a read after the run asks the owner to confirm and before it sends its request to create the App | sends no request to create the App. Where every write the run sent was refused, or it sent none, the read comes before the run's first write: the run writes no setting, names the refused read, and exits non-zero. Where the forge confirmed a write, or left one unconfirmed, the run stops unsure: it does what `R-GATE-84` and `R-GATE-91` give. Nothing Rigger does afterwards creates an App from this run's confirmation | `R-GATE-79`, `R-GATE-80`, `R-GATE-82`, `R-GATE-87`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the run's request to create the App unconfirmed, as where no answer comes by one hour from asking | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the account's GitHub Apps, where the owner finds and deletes any App the request created | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the forge refusing a read after GitHub's answer names the App the run created, whatever the forge answered to the run's writes of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the App and where its owner deletes it | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-46` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-80` | in |
| a refused input or a conflict, as `### R-GATE-106 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them, or a read the forge refuses before the run asks the owner to confirm | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-79`, `R-GATE-80` | in |
| a state whose row in `### R-GATE-106 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-80` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a setting changing during a waiting run's wait for the installation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

Each row of the second table is a run given no App id that ends after it requests the App's creation and before its output names an App. Each holds whether or not the run received GitHub's answer.

| When GitHub creates the App | The account that owns the App | What holds | Governing rows | Scope |
|---|---|---|---|---|
| never: the request never reaches GitHub, or GitHub refuses it | — | no App from that request exists on GitHub, and `gate` is as the run found it. A later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-107`, `R-GATE-101`, `R-GATE-102` | in |
| after the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before or after the run has stopped | the organization that owns the repository | — | — | out: where GitHub lists an App an organization owns is unmeasured, so nothing here says what a later run tells the owner of it. The spike report `docs/spikes/app-manifest-flow-on-loopback.md` lists such an App under "Scope edges, unproved" |
| before or after the run has stopped | an account other than the one owning the repository | — | — | out: where GitHub lists such an App is unmeasured, since that spike created every App under the account owning its scratch repository. It is not an earlier App, so what `R-GATE-101` and `R-GATE-102` have a later run say does not cover it |

Each row of the third table is a run given no App id on a repository a user owns. It says only what the run tells the owner of earlier Apps, and decides nothing else: the order above does not read it. "Any" means the row holds whatever that column holds. An unsure request is one to create the App that stayed unconfirmed, the earlier run stopping unsure. Two kinds of run are in no row:

- A run on a repository an organization owns is out of scope here, since where GitHub lists an App an organization owns is unmeasured.
- A run that a fault or a signal ends before it asks the owner to confirm prints nothing further.

Every other run has exactly one value in the column "This run":

- **asks**: it asks the owner to confirm the gate App's creation, whatever happens afterwards;
- **keeps an App**: `R-GATE-52` applies to it, and it does not refuse before asking;
- **exits without asking**: every other run that exits without asking the owner to confirm, whatever the reason. A run that refuses before it asks is one, where a row of the first table or of `### R-GATE-106 — The states setup-gate meets` has it write no setting.

| Requests earlier runs left interrupted | Unsure requests of earlier runs | This run | What its checkout holds of what earlier runs kept | What it tells the owner | Governing rows | Scope |
|---|---|---|---|---|---|---|
| none | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| one | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| two or more | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | one or more | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | asks | nothing, as in a fresh clone | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | exits without asking | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-80`, `R-GATE-104` | in |
| any | any | keeps an App | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |

Each row of the fourth table is one run. A run that stops unsure or ends is in no row unless it is a waiting run. `R-GATE-117` governs a run in no row, and the other tables give the rest of what it does. "Any" means the row holds whatever that column holds, and "—" that the run does not wait. These terms hold in the table and in `R-GATE-112` to `R-GATE-116`:

- **Its settings** hold where the forge's answers to the run show each one holding, as `R-GATE-111` has it. A setting no answer shows holding is one that does not hold.
- **The wait's start.** A waiting run's wait begins at the later of two things the run observes: the answer that leaves every one of its settings shown to hold, and its own output finishing what `R-GATE-113` gives.
- **The wait's end.** The wait ends at the first of these, and at nothing else:
  - the run sees the installation;
  - the run stops unsure;
  - the run ends;
  - `R-GATE-114`'s hour passes.
- **Seeing the installation.** A waiting run sees the installation where a read it makes in its wait shows that App installed on the repository the config names. It sees none in any other answer that is not a refusal.
- **A read unanswered at the hour.** A read of the installation that still has no answer when the hour passes is one the forge refused, so the run stops unsure.
- **Where the App is installed** is read as the wait ends.

The spike report `docs/spikes/app-owner-and-installation-read.md`, under "Scope edges, unproved", holds the limits of what was measured.

| The run | Who owns the repository | Its settings | Where the App is installed | The run sees the installation | What stops the run | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|---|---|---|---|---|
| a waiting run | a user | every one holds | on the configured repository alone | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | on the configured repository and others | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | nowhere, or on other repositories alone | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | on the configured repository alone | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | on the configured repository and others | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | on other repositories alone | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | nowhere | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | any | no | a read the forge refuses | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It also says it saw no installation, and gives no cause for that | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-116` | in |
| a waiting run | a user | every one holds | any | yes | a read the forge refuses | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It also says it saw the App installed on the repository the config names | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-115` | in |
| a waiting run | a user | every one holds | any | any | a fault or a signal | prints nothing further. `gate` holds both credentials naming the App, and its other settings hold. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-53`, `R-GATE-60`, `R-GATE-117` | in |
| creates the App | any | one or more do not hold, and both credentials name the App | any | — | — | neither waits nor checks. It names where to install the App, says it did not check whether the App is installed, and exits non-zero | `R-GATE-81`, `R-GATE-85`, `R-GATE-117`, `R-GATE-118` | in |
| creates the App | an organization | every one holds | any | — | — | neither waits nor checks. It names where to install the App, says it did not check whether the App is installed, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-24`, `R-GATE-85`, `R-GATE-117`, `R-GATE-118` | in |
| keeps an App, as `R-GATE-60` has it | any | any | any | — | — | neither waits nor checks, since it holds no key of that App. It says it cannot tell whether the App is installed, and can exit 0 with the App not installed | `R-GATE-60`, `R-GATE-117` | in |
| is given an App id and key file | any | any | any | — | — | neither waits nor checks, since it did not create that App, which may belong to any account, an organization included, and may have been installed long before. It says it cannot tell whether the App is installed, and can exit 0 with the App not installed | `R-GATE-55`, `R-GATE-56`, `R-GATE-117` | in |

### R-STATE-30 — Signs Rigger stops on

Each row is one thing Rigger knows of an earlier dispatch's process, or of its record, at the moment it would start a dispatch. A read of a dispatch is a read of its process group, of each of its directories, and of each process Rigger recorded as descended from it. A read that fails shows nothing.

| What Rigger has | Scope |
|---|---|
| a process of a dispatch that Rigger could not end, and a later read shows a process at its pid that is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, and a later read cannot tell whether the process at its pid is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, where the sink refused the event recording it | in: a sign, as any process Rigger could not end |
| a process of a dispatch that Rigger could not end, and a later read lists no process at its pid, or one that is not the one Rigger recorded | out: shown gone, so no sign |
| a process of a dispatch that Rigger could not end, now exited and not yet reaped by its parent | out: shown gone, so no sign |
| a descendant a later start cannot confirm is still the one recorded because a read shows it is another process, recorded as not ended under `### R-STATE-29 — A dispatch's descendants` | out: shown gone, so no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and every later read of it failed | in: a sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and a later read of it succeeded and showed none of its processes alive | out: no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, still the one recorded, and a later read of it succeeded and showed processes of it alive | in: a sign. A start ends those processes, as `R-STATE-35` has it, and the sign stands until a later read shows none of them alive |
| a group recorded in place of the processes Rigger could not read, whose id a later read shows is now another group's | out: no longer the one recorded, so no sign |
| a directory recorded in place of the processes Rigger could not read, gone from its path or replaced there | out: no longer the one recorded, so no sign |
| a process still working in such a directory after it left its path | out: no read can find it there, as no read showed it |
| a record Rigger cannot read, at a start or while it runs | in: a sign, and at a start `R-STATE-11` holds as well |
| a recorded group Rigger cannot confirm is the one it recorded | out of `R-STATE-30`: `R-STATE-11` governs alone, and has the start start no work |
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

### R-STATE-36 — Work beside a sign

Each row is one piece of work other than the dispatch whose process is the sign. A panel's judges run together, so each judge of a panel is a row here, as a step or another card's maker is.

| The other work | Scope |
|---|---|
| a dispatch Rigger would start after the sign arose, in the same run, for any role or card: the same card's next attempt, its next round, a judge, a provisioning step, or an escalation's role | in: not started |
| a dispatch whose start Rigger recorded, and whose command had not started when the sign arose | in: its command does not start, and `R-STATE-39` holds |
| a judge's dispatch whose start Rigger recorded, and whose command never started because of a sign | out of `R-LOOP-25`, which covers a judge's dispatch that started: it is no judge failure, and counts toward no escalation under `R-LOOP-26` |
| a dispatch whose command had started when the sign arose, for any role or card, a judge of the same panel among them | out of the refusal: it runs to its own end |
| a card Rigger would claim after the sign arose, in the same run | in: not claimed |
| a board move, an escalation note or a merge for a card already claimed, that is not a dispatch | out of the refusal: the rows refuse dispatches and claims only |
| a dispatch Rigger would start in a later run, where a sign still stands once the start has tried again to end each process a sign names | in: not started, since the start starts no work |
| a dispatch Rigger would start in a later run, where the start has shown every sign gone | out: started as any dispatch is |
| `rigger plan` while a sign stands | out: `plan` reads no process table, so it lists cards a start held by a sign will not pull |

### R-WORK-44 — A dispatch's scratch directory once it ends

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
| a file a judge wrote holding its verdict, of which the verdict file M8-U192 kept by hand is an instance | in: removed with the rest; the verdict Rigger reads is the judge's marker on the pull request |
| what Rigger made in the scratch directory for the dispatch, before or while it ran | in: removed with the rest |
| anything other than a git checkout or a worktree of the repository Rigger works, put under the scratch directory by a process outside the dispatch while the dispatch ran | in: a leftover, since it was not there when the dispatch began; removed or retained as the rows above answer it |
| a git checkout, or a worktree of the repository Rigger works, at or under the scratch directory's path before the dispatch began | out of `R-WORK-44`: `R-WORK-26` answers it, so no role is dispatched with that directory, the path is named, and nothing changes |
| a removal that fails wholly or partway through, or a check that git or the file system gives no answer to, or none in time | in: each remaining path retained and named under `R-WORK-46`, and Rigger acts on the outcome as it otherwise would. The next dispatch of that card and role proceeds under `R-WORK-45`, and Rigger removes again at each event `R-WORK-46` names. The failure fails no dispatch, and counts toward no hold under `R-FAIL-8` |
| Rigger cannot record an event of the removal | in: Rigger says in its output what went unrecorded, and acts on the outcome as it otherwise would |
| a process `R-STATE-17` or `R-STATE-29` obliges Rigger to end, working in a leftover, which Rigger ends | in: the dispatch ends once that process is ended, and the leftover is then removed |
| a sign under `R-STATE-31` or `R-STATE-32` naming a process of the dispatch, its process group, its scratch directory or the dispatch, because Rigger could not end a process under `R-STATE-19` or could not read which processes worked there | in: the scratch directory retained and named, since its removal would end a sign with no read showing its processes gone. Rigger removes it at the first event `R-WORK-46` names once no sign names it, as `R-STATE-35`'s start shows. Where `R-WORK-35` or `R-WORK-56` removes the card's directories first, `### R-WORK-35`'s table answers it as a process in a directory |
| a process `R-STATE-17` does not oblige Rigger to end, working in a leftover | out: removal proceeds, as `### R-WORK-35`'s table has it for a process Rigger did not start |
| Rigger stopped, or killed outright, while the dispatch ran or after it ended and before its scratch directory was removed | in: the leftovers stay until Rigger next starts; that start ends what remains of the dispatch as `R-STATE-10` and `R-STATE-35` have it; Rigger then removes them at the first event `R-WORK-46` names |
| Rigger's own exit running past the fixed time of `R-STATE-28` before the removal | in: as for Rigger killed outright |
| a card carrying the escalation label when its dispatch ends, whoever added it | in: the scratch directory retained and named, since `R-ESCALATE-10` and `D27` rule 1 have Rigger act on no such card; removed at the first event `R-WORK-46` names after the owner removes the label, or when `R-WORK-35` removes the card's directories |
| a leftover a dispatch left before Rigger met `R-WORK-44`, of which the git repositories under a reviewer's temporary directory for card 95 of the Emend engine on 2026-11-27 are an instance | in: retained and left for a person, since Rigger cannot show which dispatch made it; named under `R-WORK-49`. No later dispatch uses its directory, and `R-WORK-45` refuses none for it. `R-WORK-35` and `R-WORK-56` answer it as `R-WORK-26` lets them |
| two dispatches of one card and role, one after the other | in: the later dispatch's scratch directory holds nothing the earlier one left, under `R-WORK-45` |
| judges of one panel running together | in: removing one judge's scratch directory changes nothing in another's |
| a file the session wrote outside its scratch directory | out: `R-WORK-31` bounds where it lands, and `R-WORK-44` removes nothing outside the scratch directory |
| anything in the directory the dispatch ran in: the card's workspace, a judge's directory, or an escalation directory | out: `R-WORK-13`, `R-WORK-20`, `R-WORK-32`, `R-WORK-35` and `R-WORK-56` answer it |

### R-GATE-119 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-106` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further. A run that ends does what the row for a run ending at that point gives, over a row for a run that exits. A refused read, the run's first write and an unconfirmed write are as `### R-GATE-106 — The states setup-gate meets` defines them. From sending its request to create the App until GitHub's answer names an App, a run sends no read: `R-GATE-83` holds while the request awaits its answer, and a refused or unconfirmed request ends the run's requests.

The App table is the four tables below. The first holds what a run does. The second holds a run that left its request to create the App interrupted. The third holds what a run tells the owner of earlier Apps. The fourth holds what a run does about the App's installation.

A run that meets a row of the fourth table does what that row gives, as well as what the order below gives it.

The first two rows of the first table hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row of that table, or any row of the second table, applies, it decides the outcome over those two. Where a run meets more than one of those rows, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives.
2. A run that stops unsure, as `R-GATE-82` defines it, does what the row for that state gives, below or in `### R-GATE-106 — The states setup-gate meets`. So does a run in which the forge refuses a read after it asks the owner to confirm. That row decides whether the run opens a browser, asks for a confirmation, writes a setting or creates an App, and its exit status.
3. A row whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-99` and `R-GATE-80` have it.
4. Any other run does what each row it meets gives.

An earlier run is one on the same repository, in any checkout. It left its request interrupted where it ended after it requested the App's creation and before its output named an App.

An earlier App is an App that exists on GitHub under the user who owns the repository the config names, and that GitHub created from an earlier run's request for that repository. An App under any other account is not one. Whether any run's output named an App does not decide whether it is one.

A later run is one given no App id. Where a row says what a later run does, the rows that run's own state meets decide over it. A later run that one of those rows has refuse before it asks the owner to confirm asks for no confirmation and creates no App. One that asks, and then creates no App, keeps the outcome its own row gives.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and does what the fourth table gives, its exit status included | `R-GATE-119`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and does what the fourth table gives, its exit status included | `R-GATE-119`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-90`, `R-GATE-46`, `R-GATE-86`, `R-GATE-85` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-119`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-106 — The states setup-gate meets` holds what it does | `R-GATE-106`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | sends no further request, writes no setting, names the status GitHub answered with, and exits non-zero. Where GitHub's reason is one Rigger recognises, it names that reason. Otherwise it says it withholds GitHub's reason, and that the reason could carry part of a secret `R-GATE-44` names | `R-GATE-49`, `R-GATE-44` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. Where a later run creates an App, it asks for a new confirmation first | `R-GATE-119`, `R-GATE-46` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. Where a later run creates an App, it is another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero. Whether it first waits and checks turns on whether its settings hold, and not on the refused write. Where every one still holds, it does what the fourth table gives a run whose settings hold. Where one does not, it does what that table gives a run with a setting that does not hold | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-60`, `R-GATE-111`, `R-GATE-117` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the forge refusing a read after the run asks the owner to confirm and before it sends its request to create the App | sends no request to create the App. Where every write the run sent was refused, or it sent none, the read comes before the run's first write: the run writes no setting, names the refused read, and exits non-zero. Where the forge confirmed a write, or left one unconfirmed, the run stops unsure: it does what `R-GATE-84` and `R-GATE-91` give. Nothing Rigger does afterwards creates an App from this run's confirmation | `R-GATE-79`, `R-GATE-80`, `R-GATE-82`, `R-GATE-87`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the run's request to create the App unconfirmed, as where no answer comes by one hour from asking | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the account's GitHub Apps, where the owner finds and deletes any App the request created | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the forge refusing a read after GitHub's answer names the App the run created, whatever the forge answered to the run's writes of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the App and where its owner deletes it | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-46` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-80` | in |
| a refused input or a conflict, as `### R-GATE-106 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them, or a read the forge refuses before the run asks the owner to confirm | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-79`, `R-GATE-80` | in |
| a state whose row in `### R-GATE-106 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-80` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a setting changing during a waiting run's wait for the installation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

Each row of the second table is a run given no App id that ends after it requests the App's creation and before its output names an App. Each holds whether or not the run received GitHub's answer.

| When GitHub creates the App | The account that owns the App | What holds | Governing rows | Scope |
|---|---|---|---|---|
| never: the request never reaches GitHub, or GitHub refuses it | — | no App from that request exists on GitHub, and `gate` is as the run found it. A later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-119`, `R-GATE-101`, `R-GATE-102` | in |
| after the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before or after the run has stopped | the organization that owns the repository | — | — | out: where GitHub lists an App an organization owns is unmeasured, so nothing here says what a later run tells the owner of it. The spike report `docs/spikes/app-manifest-flow-on-loopback.md` lists such an App under "Scope edges, unproved" |
| before or after the run has stopped | an account other than the one owning the repository | — | — | out: where GitHub lists such an App is unmeasured, since that spike created every App under the account owning its scratch repository. It is not an earlier App, so what `R-GATE-101` and `R-GATE-102` have a later run say does not cover it |

Each row of the third table is a run given no App id on a repository a user owns. It says only what the run tells the owner of earlier Apps, and decides nothing else: the order above does not read it. "Any" means the row holds whatever that column holds. An unsure request is one to create the App that stayed unconfirmed, the earlier run stopping unsure. Two kinds of run are in no row:

- A run on a repository an organization owns is out of scope here, since where GitHub lists an App an organization owns is unmeasured.
- A run that a fault or a signal ends before it asks the owner to confirm prints nothing further.

Every other run has exactly one value in the column "This run":

- **asks**: it asks the owner to confirm the gate App's creation, whatever happens afterwards;
- **keeps an App**: `R-GATE-52` applies to it, and it does not refuse before asking;
- **exits without asking**: every other run that exits without asking the owner to confirm, whatever the reason. A run that refuses before it asks is one, where a row of the first table or of `### R-GATE-106 — The states setup-gate meets` has it write no setting.

| Requests earlier runs left interrupted | Unsure requests of earlier runs | This run | What its checkout holds of what earlier runs kept | What it tells the owner | Governing rows | Scope |
|---|---|---|---|---|---|---|
| none | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| one | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| two or more | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | one or more | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | asks | nothing, as in a fresh clone | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | exits without asking | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-80`, `R-GATE-104` | in |
| any | any | keeps an App | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |

Each row of the fourth table is one run. A run that stops unsure or ends is in no row unless it is a waiting run. `R-GATE-117` governs a run in no row, and the other tables give the rest of what it does. "Any" means the row holds whatever that column holds, and "—" that the run does not wait. These terms hold in the table and in `R-GATE-112` to `R-GATE-116`:

- **Its settings** hold where the forge's answers to the run show each one holding, as `R-GATE-111` has it. A setting no answer shows holding is one that does not hold.
- **The wait's start.** A waiting run's wait begins at the later of two things the run observes: the answer that leaves every one of its settings shown to hold, and its own output finishing what `R-GATE-113` gives.
- **The wait's end.** The wait ends at the first of these, and at nothing else:
  - the run sees the installation;
  - the run stops unsure;
  - the run ends;
  - `R-GATE-114`'s hour passes.
- **Seeing the installation.** A waiting run sees the installation where a read it makes in its wait shows that App installed on the repository the config names. It sees none in any other answer that is not a refusal.
- **A read unanswered at the hour.** A read of the installation that still has no answer when the hour passes is one the forge refused, so the run stops unsure.
- **Where the App is installed** is read as the wait ends.

The spike report `docs/spikes/app-owner-and-installation-read.md`, under "Scope edges, unproved", holds the limits of what was measured.

| The run | Who owns the repository | Its settings | Where the App is installed | The run sees the installation | What stops the run | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|---|---|---|---|---|
| a waiting run | a user | every one holds | on the configured repository alone | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | on the configured repository and others | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | nowhere, or on other repositories alone | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | on the configured repository alone | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | on the configured repository and others | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | on other repositories alone | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | nowhere | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | any | no | a read the forge refuses | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It also says it saw no installation, and gives no cause for that | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-116` | in |
| a waiting run | a user | every one holds | any | yes | a read the forge refuses | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It also says it saw the App installed on the repository the config names | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-115` | in |
| a waiting run | a user | every one holds | any | any | a fault or a signal | prints nothing further. `gate` holds both credentials naming the App, and its other settings hold. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-53`, `R-GATE-60`, `R-GATE-117` | in |
| creates the App | any | one or more do not hold, and both credentials name the App | any | — | — | neither waits nor checks. It names where to install the App, says it did not check whether the App is installed, and exits non-zero | `R-GATE-81`, `R-GATE-85`, `R-GATE-117`, `R-GATE-118` | in |
| creates the App | an organization | every one holds | any | — | — | neither waits nor checks. It names where to install the App, says it did not check whether the App is installed, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-24`, `R-GATE-85`, `R-GATE-117`, `R-GATE-118` | in |
| keeps an App, as `R-GATE-60` has it | any | any | any | — | — | neither waits nor checks, since it holds no key of that App. It says it cannot tell whether the App is installed, and can exit 0 with the App not installed | `R-GATE-60`, `R-GATE-117` | in |
| is given an App id and key file | any | any | any | — | — | neither waits nor checks, since it did not create that App, which may belong to any account, an organization included, and may have been installed long before. It says it cannot tell whether the App is installed, and can exit 0 with the App not installed | `R-GATE-55`, `R-GATE-56`, `R-GATE-117` | in |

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

### R-LOOP-25 — A judge that leaves no verdict

| How the judge's dispatch ended | What it left at the head and acceptance it was dispatched for | Scope |
|---|---|---|
| it exited non-zero | no verdict | in: failed |
| it exited successfully | no verdict | in: failed |
| it exited, successfully or not | a verdict Rigger cannot read | in: failed |
| it ran past its time (`R-LOOP-15`) | anything | in: failed |
| it exited, successfully or not | a verdict Rigger can read | out: the verdict is read as any other |
| it exited, successfully or not | Rigger cannot read the forge to tell whether it left a verdict | out: not counted; the next read of the forge answers it |
| it never started | — | out: `### R-FAIL-8 — Environment failures and the hold` |
| Rigger killed it at a later start, as a process a dead engine left | — | out: not the judge's failure |

### R-WORK-48 — A card's directories once it stops being worked

A card stops being worked when no dispatch of it runs, and Rigger starts none for it until a person, the forge or the board changes something. Each row is one such way. A card's directories are the ones `R-WORK-35` names. The table states only what becomes of them, never what Rigger next does with the card.

| How the card stops being worked | Scope |
|---|---|
| its pull request merged, and Rigger reads the merge | in: removed under `R-WORK-35`. A path `R-WORK-35` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-35`'s table names, while the card stays where it is. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| its pull request closed without merging, where `R-WORK-37` to `R-WORK-40` hold | in: removed under `R-WORK-56`. A path `R-WORK-56` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-56`'s table names. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| a person, or the forge acting on a person's merge or close, moves the card to Done before Rigger reads a merge, or with none | in: retained, since Rigger reads no Done card; kept until a person removes them, or until the card leaves Done for a column Rigger works and its next attempt replaces them; named under `R-WORK-49` |
| the card carries the escalation label, in any column, whatever its category or raiser, a refusal under `R-WORK-55` or `R-ESCALATE-12` among them | in: retained under `R-ESCALATE-10` and `D27` rule 1; kept until the owner removes the label and Rigger works the card again, or until `R-WORK-35` removes them for a merged pull request; named under `R-WORK-49` |
| the card's issue closed with no pull request from its line of work | in: the issue's state is no condition; the row for the card's column, its label, or its place on the board answers it |
| the card taken off the board | in: retained, since Rigger reads only the board's cards; kept until a person removes them, or until the card returns to the board and its next attempt replaces them; named under `R-WORK-49` |
| admission closed, by a hold under `R-FAIL-8` or by the owner's pause | in: retained while admission stays closed; once it reopens, the row for the card's state answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card Rigger refuses for its acceptance's form, its kinds, or its labels' tiers or providers (`R-CARD-7`, `R-CARD-8`, `R-SCHED-12`, `R-LOOP-13`, `R-LOOP-16`) | in: retained while the refusal stands; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card that stops after two attempts fail in different host ways, or at an attempt meeting a branch name git refuses or a worktree root that is no absolute path (`### R-FAIL-8 — Environment failures and the hold`) | in: retained; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card in the owner's column awaiting the owner's verdict: every agent judge sound at its head, no escalation label, and no owner marker there | in: retained; kept until the owner's marker lets Rigger act on the card again, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card whose judges are sound and whose merge waits on the forge: its required checks still running or not passing, or its mergeability unknown (`R-SCHED-26`) | in: retained; kept until a later pull reads the forge changed, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card a run held up by a clock trigger has set aside (`R-SCHED-63`) | in: retained while the skip lasts; kept until the column change that ends the skip, or that run's end, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card with a dispatch still running | out: it is still being worked, and `R-WORK-78` answers each dispatch as it ends |

### R-SAFE-12 — What may enter the Temporal Service

| Where in the Service | What may go there | Scope |
|---|---|---|
| a workflow's or activity's input and result, heartbeat details, memos | card, pull request and issue numbers, SHAs, enums, counts, durations, times, and paths relative to Rigger's own roots | in |
| workflow ids, types, task queues, identities | fixed literals, card numbers, trigger names from the configuration, Rigger's package version, and the hash of its bundled workflow code | in |
| search attributes | one, `RiggerStep`, holding an enum with a round number | in |
| an activity's scheduling fields: its id, its type name, its timeouts and its retry policy | The activity's id, made only of fixed literals, card numbers and counts. Its type name, from the closed set of Rigger's activities. Any of its timeouts, as durations. Its retry policy: its count of attempts, its initial and maximum intervals, as durations, and its backoff coefficient, as a coefficient, and no other retry field. Each value is a duration, count, coefficient or name. No consumer content goes there | in |
| failures Rigger's code emits | a type from a closed set, fixed wording with the run's ids, a log id, or more than one of these, with no stack trace and no cause | in |
| a workflow task failure the Temporal SDK's core composes, such as non-determinism | its cause from the Service's closed set, and the core's own wording over activity types, ids and history event ids, and nothing else | in |
| a cancel or terminate reason Rigger gives | a string Rigger composes only from fixed wording, its package version, a failure type from a closed set, and ids | in |
| a trigger's Schedule, and each run it starts | The Schedule's id, and its action's workflow id, made only of fixed literals and a trigger name from the configuration. Its action's workflow type and task queue, as fixed literals, with no input. Its spec: an interval, as a duration, and a phase and a start time, as a duration and a time. Its policies: an overlap policy, a catch-up window, pause on failure and jitter, each an enum, a duration or a flag fixed by Rigger's code. Its state: paused or not, with any note on it made only of fixed wording from Rigger or from the Temporal SDK. Each run's workflow id, made from that workflow id and the occurrence's time. The search attributes the Service sets on each run, naming the Schedule's id and the occurrence. Each run's input and result, and its activity's: times, the occurrence among them, whether the trigger's own Schedule started the run, an outcome from a closed set, and an issue number. No memo or search attribute of Rigger's, and no consumer content, goes there | in |
| anything else the Service stores, wherever it runs | forge text, diffs, prompts, transcripts, agent output, another tool's error text, absolute paths, host names, user names or tokens | out: never admitted |
| what the connection itself carries: the Service's address, the TLS server name, the SDK's own protocol metadata, the Namespace and the credentials | — | out of this row: none of it carries the owner's work, and `R-CONFIG-16` to `R-CONFIG-24` govern it |
| the worker's log on the consumer's machine | — | out: it stays on the machine |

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

### R-STATE-41 — A failed read of a running dispatch

Each row is one dispatch that was running when a read of it first failed while Rigger ran, and what the later reads of that dispatch in the same run showed. A read of a dispatch is as `### R-STATE-40 — Signs Rigger stops on` defines it. Where a row's first column names both, its outcome is the same whether the first failed read timed out or failed otherwise. Rigger's claiming is as `R-STATE-47` has it, and its dispatches as `R-STATE-40` has them. A survivor is a process of the dispatch that a read since the dispatch's command returned showed alive.

| The first failed read | The later reads of that dispatch in the same run | The failure | Claiming | The run's end |
|---|---|---|---|---|
| timed out | none has ended yet | does not yet stand | as with no failure | as with no failure |
| failed otherwise | none has ended yet | does not yet stand | as with no failure | as with no failure |
| timed out, or failed otherwise | before the failure stands, a read succeeds and shows no process of the dispatch alive, every survivor among them, whatever it shows of the group's or directory's identity | settled, so it never stands | as with no failure | as with no failure |
| timed out, or failed otherwise | after the failure stood, a read succeeds and shows no process of the dispatch alive, every survivor among them, whatever it shows of the group's or directory's identity | the sign ends at that read | none from when the sign arose; Rigger claims again from that read, where no other sign stands | the run does not end on that sign |
| timed out, or failed otherwise | before the failure stands, a read succeeds while the dispatch's command still runs, and shows processes of it alive, still the ones recorded | settled, so it never stands. Those processes are the dispatch's, and Rigger ends them as `R-STATE-17` and `R-STATE-29` oblige | as with no failure | as with no failure |
| timed out, or failed otherwise | after the failure stood, a read succeeds while the dispatch's command still runs, and shows processes of it alive, still the ones recorded | the sign ends at that read. Rigger ends those processes as `R-STATE-17` and `R-STATE-29` oblige | none from when the sign arose; Rigger claims again from that read, where no other sign stands | the run does not end on that sign |
| timed out, or failed otherwise | before the failure stands, a read succeeds once the dispatch's command has returned, and shows processes of it alive, still the ones recorded, or does not show every survivor gone. That holds whatever it shows of the group's or directory's identity | not settled. Rigger ends those processes as `R-STATE-17` obliges. Only a later read that shows no process of the dispatch alive, every survivor among them, settles it; otherwise it stands as `R-STATE-43` has it | as with no failure until it stands; then as in the row after this one | as with no failure where it is settled; otherwise as in the row after this one |
| timed out, or failed otherwise | after the failure stood, a read succeeds once the dispatch's command has returned, and shows processes of it alive, still the ones recorded, or does not show every survivor gone. That holds whatever it shows of the group's or directory's identity | the sign stands. Rigger ends those processes as `R-STATE-48` has it. Only a later read that shows no process of the dispatch alive, every survivor among them, ends the sign | none while the sign stands; Rigger claims again from the read that ends it, where no other sign stands | the run ends as in the row where every later read fails, unless a read ends the sign first |
| timed out, or failed otherwise | before the failure stands, a read shows the group or directory is no longer the one recorded, and shows no other process of the dispatch alive, every survivor among them | settled, so it never stands | as with no failure | as with no failure |
| timed out, or failed otherwise | after the failure stood, a read shows the group or directory is no longer the one recorded, and shows no other process of the dispatch alive, every survivor among them | the sign ends at that read | none from when the sign arose; Rigger claims again from that read, where no other sign stands | the run does not end on that sign |
| timed out, or failed otherwise | before or after the failure stood, a read once the dispatch's command has returned shows the group or directory is no longer the one recorded. It shows a process of the dispatch alive, or does not show every survivor gone | not settled by the changed identity. The failure goes as in the two rows for processes alive once the command has returned | as in those two rows | as in those two rows |
| timed out, or failed otherwise | a later read settled the failure, and a read of the same dispatch after it fails | a new failure, whose first failed read is that read: `R-STATE-42` and `R-STATE-43` run from it, and it goes as in these rows | as for a first failed read | as for a first failed read |
| timed out, or failed otherwise | every later read in the run fails | stands no earlier than the end of the first later read, and no later than 60 s after the first failed read, as `R-STATE-43` has it | none from when it stands | the run ends once no dispatch Rigger started still runs, and the read `R-STATE-48` has Rigger make then fails too. The verb exits non-zero, naming each sign as `R-STATE-37` has it. The next start tries again under `R-STATE-35` |
| timed out, or failed otherwise | Rigger's own exit begins before the failure stands and before any later read settles it | stands at once, as `R-STATE-45` has it | none, since Rigger is exiting | the exit keeps the fixed time of `R-STATE-28`, and the next start tries again under `R-STATE-35` |
| a read that fails at a start, of a dispatch an earlier run recorded | any | out of `R-STATE-41`: a sign at once, as `R-STATE-46` has it | the start starts no work, as `R-STATE-35` has it | not reached: the start stops, as `R-STATE-37` has it |
| any | a process a read showed descended from the dispatch, as `R-STATE-29` has it, whatever happened to it between the first failed read and a later read that settled the failure | in: still the dispatch's, and Rigger ends it as the row of `### R-STATE-29 — A dispatch's descendants` for a process a read showed has it, with `R-STATE-12`, `R-STATE-13` and `R-STATE-19` applying to it. Settling the failure changes nothing Rigger owes that process | as with no failure | as with no failure |
| any | a process no read showed descended from the dispatch, which left the group, and whose parent exited, between the first failed read and a later read that settled the failure. A later read of a directory Rigger made for the dispatch shows it working there | in: Rigger ends it as `R-STATE-17` obliges for a process working in a dispatch's directory, with `R-STATE-12` and `R-STATE-19` applying to it. A read of that directory showed it, so `R-STATE-26` does not place it outside them. Settling the failure changes nothing Rigger owes that process | as with no failure | as with no failure |
| any | a process no read showed descended from the dispatch, which left the group, and whose parent exited, between the first failed read and a later read that settled the failure. No later read of the group or of a directory Rigger made for the dispatch shows it | out: no read showed that process, so `R-STATE-26` places it outside `R-STATE-12` and `R-STATE-19`, and it is no sign under `R-STATE-46`. It is a known escape, as an immediate double fork is under `### R-STATE-29 — A dispatch's descendants` | as with no failure | as with no failure |

### R-STATE-47 — Work beside a sign

Each row is one piece of work other than the dispatch whose process is the sign. A panel's judges run together, so each judge of a panel is a row here, as a step or another card's maker is.

| The other work | Scope |
|---|---|
| a dispatch Rigger would start after the sign arose and while a sign stands, in the same run, for any role or card: the same card's next attempt, its next round, a judge, a provisioning step, or an escalation's role | in: not started |
| a dispatch whose start Rigger recorded, and whose command had not started when the sign arose | in: its command does not start, and `R-STATE-39` holds |
| a judge's dispatch whose start Rigger recorded, and whose command never started because of a sign | out of `R-LOOP-50`, which covers a judge's dispatch that started: it is no judge failure, and counts toward no escalation under `R-LOOP-26` |
| a dispatch whose command had started when the sign arose, for any role or card, a judge of the same panel among them | out of the refusal: it runs to its own end |
| a card Rigger would claim after the sign arose and while a sign stands, in the same run | in: not claimed |
| a card Rigger would claim, or a dispatch it would start, in the same run once no sign stands | out of the refusal: claimed or started as any is |
| a read of a running dispatch that failed, whose failure neither stands nor is settled under `R-STATE-41` | out: no sign has arisen, so claims and dispatches go on |
| a board move, an escalation note or a merge for a card already claimed, that is not a dispatch | out of the refusal: the rows refuse dispatches and claims only |
| a dispatch Rigger would start in a later run, where a sign still stands once the start has tried again to end each process a sign names | in: not started, since the start starts no work |
| a dispatch Rigger would start in a later run, where the start has shown every sign gone | out: started as any dispatch is |
| `rigger plan` while a sign stands | out: `plan` reads no process table, so it lists cards a start held by a sign will not pull |

### R-SCHED-23 — The status issue and admission

| What closed admission | The status issue | What follows | Scope |
|---|---|---|---|
| Rigger | open | admission stays closed | in |
| Rigger | closed by the owner | admission reopens, and Rigger records the issue's close as what reopened it | in |
| Rigger | closed by another account with write or triage access | admission reopens, as the owner's act | in |
| Rigger | closed by a closing keyword in a merged pull request | admission reopens, as the owner's act | in |
| Rigger | closed by a board workflow, such as "Auto-close issue" | admission reopens, as the owner's act | in |
| Rigger | deleted, transferred to another repository, or never opened | admission stays closed, and Rigger opens another | in |
| Rigger | unreadable, or its read timed out | admission stays closed; Rigger claims nothing, names the issue, and reads again at the next trigger | in |
| Rigger | its opening refused, or timed out | admission stays closed; Rigger names the failure in its output and its event, and tries again at the next trigger | in |
| Rigger | opened, and adding it to the board or setting its column refused | admission stays closed; Rigger names the failure, and places it again at the next trigger | in |
| Rigger | the status label missing from the repository | — | out: these rows hold only where the repository has the status label, however it came to lack it |
| Rigger, then the owner runs `rigger resume` | open | admission reopens, and Rigger closes the issue | in |
| Rigger, then `rigger resume`, whose close of the issue is refused | open | admission reopens; `rigger resume` exits non-zero, naming the issue left open | in |
| Rigger, then `rigger resume` while the admission record cannot be read | open | admission stays closed; `rigger resume` names the record and changes nothing, and the issue stays open | in |
| Rigger, then the owner's `rigger pause` | open | admission stays closed until `rigger resume`; closing the issue alone reopens nothing | in |
| the owner's `rigger pause`, then a card's second failure the same way | opened, naming that card | admission stays closed by the owner; closing the issue reopens nothing; `rigger resume` reopens it and closes the issue | in |
| Rigger, then a second card's hold | open | admission stays closed; Rigger comments on the open issue, naming the second card | in |
| Rigger, and Rigger's state directory then lost | open | admission is open; the issue is stale, and a later hold comments on it, naming the new card | in |
| any, and an issue reopened by a person while admission is open | open | a reopened issue changes nothing while admission is open | in |
| any, and the status label copied onto another issue by a person | open | that issue is never worked, and `rigger resume` closes it too | in |
| the owner's `rigger pause` | none is opened | admission stays closed until `rigger resume` | in |
| any, and a board workflow setting the issue's column after Rigger set Owner | — | — | out: the consumer's board setting |
| any, and a notification beside the issue | — | — | out: optional, M6-11d |

### R-WORK-79 — A card's directories once it stops being worked

A card stops being worked when no dispatch of it runs, and Rigger starts none for it until a person, the forge or the board changes something. Each row is one such way. A card's directories are the ones `R-WORK-35` names. The table states only what becomes of them, never what Rigger next does with the card.

| How the card stops being worked | Scope |
|---|---|
| its pull request merged, and Rigger reads the merge | in: removed under `R-WORK-35`. A path `R-WORK-35` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-35`'s table names, while the card stays where it is. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| its pull request closed without merging, where `R-WORK-37` to `R-WORK-40` hold | in: removed under `R-WORK-56`. A path `R-WORK-56` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-56`'s table names. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| a person, or the forge acting on a person's merge or close, moves the card to Done before Rigger reads a merge, or with none | in: retained, since Rigger reads no Done card; kept until a person removes them, or until the card leaves Done for a column Rigger works and its next attempt replaces them; named under `R-WORK-49` |
| the card carries the escalation label, in any column, whatever its category or raiser, a refusal under `R-WORK-55` or `R-ESCALATE-12` among them | in: retained under `R-ESCALATE-10` and `D27` rule 1; kept until the owner removes the label and Rigger works the card again, or until `R-WORK-35` removes them for a merged pull request; named under `R-WORK-49` |
| the card's issue closed with no pull request from its line of work | in: the issue's state is no condition; the row for the card's column, its label, or its place on the board answers it |
| the card taken off the board | in: retained, since Rigger reads only the board's cards; kept until a person removes them, or until the card returns to the board and its next attempt replaces them; named under `R-WORK-49` |
| admission closed, by a hold under `R-FAIL-8` or by the owner's pause | in: retained while admission stays closed; once it reopens, the row for the card's state answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card Rigger refuses for its acceptance's form, its kinds, or its labels' tiers or providers (`R-CARD-7`, `R-CARD-8`, `R-SCHED-12`, `R-LOOP-13`, `R-LOOP-16`) | in: retained while the refusal stands; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card that stops after two attempts fail in different host ways, or at an attempt meeting a branch name git refuses or a worktree root that is no absolute path (`### R-FAIL-8 — Environment failures and the hold`) | in: retained; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card in the owner's column awaiting the owner's verdict: every agent judge sound at its head, no escalation label, and no owner marker there | in: retained; kept until the owner's marker lets Rigger act on the card again, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card whose judges are sound and whose merge waits on the forge: its required checks still running or not passing, or its mergeability unknown (`R-SCHED-26`) | in: retained; kept until a later pull reads the forge changed, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card a run held up by a clock trigger has set aside (`R-SCHED-63`) | in: retained while the skip lasts; kept until the column change that ends the skip, or that run's end, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card with a dispatch still running | out: it is still being worked, and `R-WORK-78` answers each dispatch as it ends |

### R-LOOP-41 — States at an undelivered exit

Each row is one state of the maker's workspace and of the forge at an undelivered exit. The escalation also names what `R-LOOP-21` or `R-LOOP-32` has it name.

| The workspace holds | The forge holds of the line of work | The escalation names | Kept edits |
|---|---|---|---|
| nothing changed since the maker started | nothing, or the head the maker started from | that the maker changed nothing | none to keep |
| uncommitted changes, and no local commit the forge lacks | nothing, or the head the maker started from | that the changes are uncommitted, with the count of their paths | kept |
| local commits the forge lacks, and no uncommitted change | nothing, or the head the maker started from | that the commits are unpushed, with their count | kept |
| uncommitted changes, and local commits the forge lacks | nothing, or the head the maker started from | both: the uncommitted changes with the count of their paths, and the unpushed commits with their count | kept |
| anything, at an exit from a start from the beginning only, since a continuing exit needs an open pull request | the line pushed, with no pull request from it | that no pull request was opened, naming the line's head | kept as the four rows above give for what the forge lacks |
| anything, at an exit from a start from the beginning only | the line pushed, with a closed or merged pull request from it and none open | that no open pull request exists, naming the closed or merged one | kept as the first four rows give for what the forge lacks |
| a state Rigger cannot read | any | out of scope | out of scope |
| anything | Rigger's read of the pull requests from the line fails, as `R-LOOP-24` has it, and its read of the line succeeds | that the read of the pull requests failed | kept as the first four rows give |
| anything | Rigger's read of the line fails, as well as its read of the pull requests from it | that both reads failed, and that Rigger could not read the forge's line | every local commit past the head the maker started from, every uncommitted change and every untracked file outside the ignore rules, kept |

### R-LOOP-42 — Refused commands

Each row is one thing the maker's provider reported, or did not report, during the dispatch. `R-LOOP-43` binds every row.

| The maker's provider | The escalation names |
|---|---|
| reports, during the dispatch, a command it refused | each refused command by its program name, in order of first refusal, once each, with the count of its refusals |
| reports refusals in a form Rigger reads, and refused none | that the provider refused no command |
| does not report refusals in a form Rigger reads | that Rigger did not read the provider's refusals, in words distinct from those for a provider that refused none |
| refused a command whose text carries a secret, in an argument or an environment assignment | as for any refused command: the program name and the count only, so the secret is not quoted |
| refused more commands than one comment on the card's issue holds, named as the first row gives | as the first row gives, for as many as fit within the forge's limit for one comment, in order, then the count of refused programs left out |
| gives a reason for a refusal that quotes the command | as the first row gives, with no text of the reason |
| refused a compound command: a pipe, `;`, `&&`, `\|\|`, a subshell, or a leading `VAR=value` | as the first row gives, for each program the compound runs, in the order written. A leading assignment is no program, and the escalation names neither its name nor its value |

### R-WORK-73 — What becomes of kept edits

Each row is one thing that happens to a card after an undelivered exit kept edits for it.

| What happens to the card | Kept edits |
|---|---|
| the escalation stands | kept, and named under `R-WORK-76` |
| the owner or a role answers, and Rigger works the card again | kept, apart from the new workspace; the new attempt starts as `R-WORK-10` or `R-WORK-25` has it |
| a second undelivered exit while earlier kept edits remain | each exit's kept edits kept apart from the others, each named by the escalation that found it |
| the card's pull request merges | removed with the card's directories under `R-WORK-35` |
| the card's pull request closes without merging, where `R-WORK-37` to `R-WORK-40` hold | removed with the card's directories under `R-WORK-56` |
| a person moves the card to Done, or takes it off the board | kept until a person removes them, and named under `R-WORK-76` |
| a later dispatch of the card runs a command outside its own workspace | out: these rows bind what Rigger does to kept edits, not each command a later dispatch runs |

### R-SCHED-29 — The Ready cards a clock-held run pulls

Each row of this table is one state of the card and of the run. A card is in scope only where its
state matches the in-scope row at every moment from its start under `R-SCHED-29` until its bound
ends. A state matching an out-of-scope row at any moment in that span takes the card out of scope.

| A pull would claim the card | `R-SCHED-63` keeps the card skipped | Admission | A slot | Scope |
|---|---|---|---|---|
| yes | no | open | free | in |
| no | any | any | any | out: `R-CARD-7`, `R-SCHED-11`, `R-SCHED-12` and `R-SCHED-27` govern it |
| yes | yes | any | any | out: `R-SCHED-63` governs it |
| yes | no | closed | any | out: `R-SCHED-3` governs it |
| yes | no | open | none free | out |

### R-SCHED-57 — A no-clock run held up by a card waiting on its checks

In this table, "the card" is a card waiting on its checks for which `R-SCHED-58` to `R-SCHED-61` hold.

| At a drain of a run with no clock trigger declared | What follows | Scope |
|---|---|---|
| no card waits on its checks | the run ends | in |
| the card | the run stays up, and reads the board again within its interval (`R-SCHED-62`) | in |
| the card, whose checks then all pass | Rigger merges it under `R-SCHED-62`, and the run ends at the first drain at which no such card remains | in |
| the card, one of whose checks then fails | Rigger escalates it under `R-ESCALATE-28`, and it holds the run up no longer | in |
| the card, whose wait then reaches the bound | Rigger escalates it under `R-ESCALATE-29`, and it holds the run up no longer | in |
| the card, whose head or acceptance then changes | it waits on its checks no longer, and Rigger answers it as any card whose verdicts are stale | in |
| the card, whose escalation the forge then refuses | the run sets it aside, and it holds the run up no longer | in |
| the card, while a read of the board fails | the run stays up until the card's wait, as Rigger last read it, reaches the bound | in |
| a card waiting on its checks that carries the escalation label, or that the run set aside and that has carried no escalation label since, or any card while admission is closed | it holds the run up not at all | in |
| a card the run set aside that carried the escalation label then or after, whoever added it, once a read of the board finds the label gone | it waits on its checks as any card does, and holds the run up while `R-SCHED-58` to `R-SCHED-61` hold for it | in |
| the card, and a pull while the run stays up finds a card in Ready and a slot free | Rigger claims the Ready card under `R-SCHED-6` | in |
| a signal, or the owner unloading the launchd job or stopping the systemd unit | — | out: the signal ends the run, whatever holds it up |
| `rigger once` | — | out: `once` ends after its one card |
| a clock trigger declared | — | out: `R-SCHED-28` keeps the run up |

### R-SCHED-62 — How soon a card whose checks pass merges

The bound runs from the moment the card's checks have all passed, except where a row below moves its start.

| When the checks all pass | Where the bound runs from | Scope |
|---|---|---|
| the run holds no claim, and no row below applies | the checks passing | in |
| the run holds a claim | the end of the first of its claims to end after the checks pass | in |
| a read of the board fails | the next read of the board that succeeds | in |
| the card carries the escalation label | the owner's removal of the label (`R-ESCALATE-11`) | in |
| the forge reads the pull request's mergeability as unknown | — | out: `R-SCHED-26` governs it |
| the forge reads the pull request as conflicting | — | out: `R-CONFLICT-1` governs it |
| admission is closed | — | out: `R-SCHED-3` governs it |
| a clock-held run keeps the card skipped | — | out: `R-SCHED-63` governs it |
| a run with no clock trigger declared set the card aside, the card carried the escalation label then or after, whoever added it, and the owner then removed the label | the run's first pull begun after the removal with admission open and a slot free | in |
| a run with no clock trigger declared set the card aside, and the card has carried no escalation label since | — | out: the card stays skipped for that run's life, and a later invocation reads it again |
| no run is up | — | out: nothing reads the board until the next invocation starts |
| the head or the acceptance changes after the checks pass | — | out: the verdicts are stale (`R-GATE-7`) |
| the forge refuses the merge | — | out: `R-RECORD-10` names why |
| a person merges the pull request | — | out: `R-WORK-35` governs it |
