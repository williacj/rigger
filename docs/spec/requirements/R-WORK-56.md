ABOUTME: Requirement R-WORK-56 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-56 | Except as `R-WORK-59` defers it, before Rigger acts on a closed card satisfying `R-WORK-37` to `R-WORK-40`, it removes the card's directories as `R-WORK-35` names them. It leaves and names each directory that `R-WORK-35` does not let it remove. Where removal fails, Rigger names each remaining path and performs the following action. The states it covers are in `### R-WORK-56 — When a closed card's directories are removed`, and it binds a card where all of these hold: | the engine | the test suite | |
| R-WORK-37 | — the card is in review or in the owner's column; | the engine | the test suite | |
| R-WORK-38 | — the card carries no escalation label; | the engine | the test suite | |
| R-WORK-39 | — the forge holds a pull request from the card's line of work closed without merging, and none from it open or merged; | the engine | the test suite | |
| R-WORK-40 | — no dispatch of the card runs. | the engine | the test suite | |

### R-WORK-56 — When a closed card's directories are removed

For an in-scope row, the no-clock deferrals in `R-WORK-59` apply before Rigger claims removal. When Rigger defers it, neither removal nor its following action occurs in that invocation.

Each row is a card the forge holds a pull request for, from its line of work, closed without merging.

| Situation | Scope |
|---|---|
| a card in review, its line of work still on the forge | in: removed; where `R-WORK-57` binds the card, Rigger then answers it as that row gives. Otherwise Rigger then refuses the card and escalates it under `R-ESCALATE-12` |
| a card in review, its line of work deleted | in: removed; Rigger then does the card again from the beginning under `R-WORK-24` |
| a card in the owner's column | in: removed; where `R-WORK-57` binds the card, Rigger then answers it as that row gives. Otherwise Rigger then refuses the card and escalates it under `R-ESCALATE-12` |
| a card carrying the escalation label | out: `R-ESCALATE-10`; its directories stay until the owner removes the label or the card's issue closes, when `R-WORK-85` answers them, and a later pull that finds every condition removes them |
| two or more pull requests closed, none open or merged | in: removed |
| a pull request from the line of work open beside the closed one | in: nothing removed |
| a pull request from the line of work merged beside the closed one | out: `R-WORK-35` answers it |
| the pull request reopened before Rigger reads it | in: nothing removed |
| the pull request reopened after Rigger read it closed | in: nothing restored; each later dispatch's directory is made as `R-WORK-20`, `R-WORK-25`, `R-WORK-26` or `R-WORK-32` requires |
| an attempt from the beginning, started after the removal | in: nothing of the attempt's removed under this row while the card is in coding |
| a card that is Ready or in coding | out: its next attempt replaces its directories under `R-WORK-10` or `R-WORK-25`, or `R-WORK-55` refuses it, except where `R-WORK-57` binds the card |
| a dispatch of the card running when Rigger reads the pull request closed | in: removed at the first pull that finds every condition once no dispatch of the card runs |
| a person moved the card to Done | out: Rigger reads no Done card; `R-WORK-85` answers its directories |
| the card's issue closed while the card stays in review or in the owner's column | in: as the rows above answer it; the issue's state is no condition |
| a removal that fails, wholly or partway through one directory | in: each remaining path named; Rigger acts on the card as it otherwise would; a later pull that finds every condition removes again |
| Rigger cannot record an event of the removal | in: Rigger says what went unrecorded, and acts on the card as it otherwise would |
| a second removal pass over a card already removed, or none of its directories exists | in: nothing changes, and nothing fails |
| a check, a lock, a symbolic link, a process in a directory, a workspace's contents, or a topic directory once empty | in or out as `### R-WORK-35`'s table answers that situation |
| the card's local branch | out: kept |
