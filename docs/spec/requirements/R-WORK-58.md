ABOUTME: Requirement R-WORK-58 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-58 | Except as `R-LOOP-32` gives, after an attempt that continues a card's work, where the maker exits successfully, Rigger moves the card to review and decides its judges only at the head the maker left. That head is the commit at the tip of the card's line of work in its workspace when the maker exits. Rigger reads the card's pull request again 5 seconds after each read showing another head, until a read made 60 seconds or more after the first. Where no read shows the head the maker left, the card stays in coding. Rigger then names the card, the head the maker left, and the head the forge last showed. Its states are in `### R-WORK-58 — The head a continuing attempt is judged at`. | the engine | the test suite | |

### R-WORK-58 — The head a continuing attempt is judged at

| The maker | What Rigger reads after the maker exits | Scope |
|---|---|---|
| exits successfully | the pull request at the head the maker left, at the first read | in: moved to review; judges decided at that head |
| exits successfully, having added no commit to the line of work and left its pull request's body as it found it | the pull request at the head the attempt started from, which is the head the maker left | in: escalated as ambiguous under `R-LOOP-32`; not moved to review |
| exits successfully, having added no commit to the line of work and changed its pull request's body | the pull request at the head the attempt started from, which is the head the maker left | in: moved to review; judges decided at that head, under `R-LOOP-33`. Where `R-LOOP-40` holds, escalated as ambiguous under it instead, and not moved to review |
| exits successfully | the pull request at another head, then at the head the maker left at any later read, the last included | in: moved to review; judges decided at the head the maker left |
| exits successfully | the pull request at another head on every read until one made 60 seconds or more after the first | in: stays in coding; Rigger names the card and both heads |
| exits successfully | no tip of the card's line of work Rigger can read in its workspace | in: stays in coding; Rigger names the card and why |
| exits successfully | no open pull request from the card's line of work, or more than one | in: stays in coding, under `R-WORK-18` |
| exits successfully | a read of the card's pull requests that fails | in: stays in coding; Rigger names the card and the read |
| exits unsuccessfully, or never starts | nothing | out: the forge is not read, and the card stays in coding |
| starts the card's work from the beginning | any | out: `R-WORK-18` alone governs it |
