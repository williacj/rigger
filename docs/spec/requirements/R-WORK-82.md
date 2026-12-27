ABOUTME: Requirement R-WORK-82 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-82 | Before Rigger makes a card's workspace, it keeps the commits on the card's local branch that were never pushed and that the workspace's starting commit does not hold. It keeps them in the repository it works, outside every workspace, and names them in its output and in the event record. It never pushes or removes them. Where it cannot keep or record them, it leaves that branch and the card's earlier workspace as they are, and fails the attempt. Its cases are in `### R-WORK-82 — Commits a maker left unpushed`. | the engine | the test suite | D1 |

### R-WORK-82 — Commits a maker left unpushed

A set is what Rigger keeps at one making of a workspace. Commits kept again after another maker has run are a new set, even at the same commit. `R-WORK-83` says which maker is told of it. Commits are kept once git answers that it has written their name. Until then they are still on the card's branch, which Rigger has not changed.

`R-WORK-82` and `R-WORK-83` hold in a repository where all of these are true. Its fetches write no local branch. Its history is whole, with no shallow boundary, graft or replacement. Each of its remotes is another repository. No other ref has the name of the card's branch or of a kept set in another spelling, as in letter case or accents, and none that is not a local branch holds that branch's full ref name. In any other repository, Rigger can keep nothing, count or announce the wrong commits, or not tell the maker, and commits can be lost.

| What Rigger finds as it makes the card's next workspace | Kept |
|---|---|
| commits never pushed, however the last maker ended, and whether or not the card already has a set | in: kept, apart from any other set |
| no commit to keep, as where every commit was pushed | in: nothing |
| commits never pushed, and uncommitted edits | in: the commits alone |
| commits never pushed, and git does not answer that it kept them, as where it refuses, runs out of time or is killed, even just after it wrote the name | in: the branch and the earlier workspace unchanged, and the attempt failed as a workspace not made (`R-FAIL-8`); the next attempt tries again |
| commits never pushed, and Rigger cannot record the set | in: the set kept, the branch and the earlier workspace unchanged, and `R-RECORD-9` binds; the next attempt keeps and records it as the same set |
| commits pushed that neither the starting commit nor the repository's own record of the forge's branches holds, as once a deleted branch is pruned | out: kept, as if never pushed |
| a card that merged, closed or left the board | out: its sets stay until a person removes them |
| commits made on the card's branch after Rigger reads it to keep its commits and before it resets it, as by a process that outlived the maker | out: nothing; they can be lost |
