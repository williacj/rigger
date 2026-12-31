ABOUTME: Requirement R-WORK-80 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-80 | Rigger empties a judge's directory once its settle of that judge has read the judge's verdict, at the head and acceptance the judge was dispatched for, and did not fail. It empties a card's workspace once its settle of the maker has moved the card to Review, and before it makes any judge's directory. To empty a directory is to delete everything in each worktree there but what ties the worktree to its repository. Rigger keeps a directory whole where `### R-WORK-80 — When Rigger empties a directory it has finished with` says so, and wherever it cannot show that no row there keeps it. Where one of those two moments came and Rigger did not empty the directory, it names the directory, its card and the reason, in its output and in the event record, unless Rigger stopped first. No emptying, failed emptying or kept directory changes a verdict, the card's column or what Rigger next does with the card. | the engine | the test suite | |

### R-WORK-80 — When Rigger empties a directory it has finished with

The first table says when the moment to empty a directory comes. The second says what keeps the directory at that moment, and a directory is emptied only where no row of it says kept. In the second, a dash means the situation cannot arise.

| How the work ended | Scope |
|---|---|
| Rigger's settle of the judge read its verdict at the head and acceptance it was dispatched for, and did not fail, whatever the verdict. How the dispatch ended plays no part: successfully, non-zero, past its time (`R-LOOP-15`), stopped by a person, or at a usage limit (`R-FAIL-9`) | in: the judge's directory emptied, without waiting for the card's other judges |
| that verdict leads Rigger to escalate the card | in: the judge's directory emptied, since Rigger reads the verdict before it adds the label |
| the judge left no verdict there, or one Rigger cannot read, an edited one, one naming another provider, or one for another head or acceptance | out: the judge's directory kept |
| Rigger cannot read the forge to tell whether the judge left a verdict | out: the judge's directory kept, whatever a later read shows |
| Rigger's settle of the judge read that verdict and then failed, as where Rigger could not record an event of it or could not read the event record | out: the judge's directory kept |
| the maker's dispatch ended, however it ended, and Rigger's settle of it moved the card to Review and did not fail | in: the card's workspace emptied |
| the maker's dispatch ended and Rigger did not move the card to Review: no pull request, more than one, or an escalation by the maker or by Rigger among the causes | out: the card's workspace kept |
| Rigger moved the card to Review other than in its maker's settle, as after a role an escalation went to or in a later run, or that settle failed after the board took the move | out: the card's workspace kept |
| a person moved the card to Review, or a Rigger that did not meet `R-WORK-80` did | out: the card's directories kept |
| Rigger stopped, or killed outright, after it read the verdict or moved the card, and before the emptying ended | in: what is left is kept, and Rigger does not try again for `R-WORK-80` |
| a card waiting for the owner's verdict or for the forge | out: the wait empties nothing |
| a directory made for a role an escalation goes to, or a dispatch's scratch directory | out: `R-WORK-86` and `R-WORK-78` answer them |

| What Rigger finds at that moment | A judge's directory | A card's workspace |
|---|---|---|
| the card carried the escalation label at Rigger's latest read of its labels, or that read failed | kept | kept |
| a process Rigger started may still be working in the directory or below it, or Rigger cannot read its record of them | kept | kept |
| a change to a tracked file that is not committed, or an untracked file that no `.gitignore` file in the checkout matches, where git shows Rigger the change or the file | emptied | kept |
| only untracked files in the directory Rigger gave the agent CLI for its temporary files | emptied | emptied |
| only files a `.gitignore` file in the checkout matches, whether or not that file is committed, a build's output among them | emptied | emptied |
| an untracked file that only a person's own ignore rules match, or those in the repository's info/exclude file | emptied | kept |
| only a change git does not show Rigger, for whatever reason, where no other row here keeps the directory. Examples are an edit git was told to hide, an edit a clean filter hides, and a new file whose name git takes for a tracked one's | emptied | emptied |
| something that may belong to another repository: the index of the worktree records a submodule, or anything below the worktree's root is named `.git`, in capitals or not, inside an ignored directory or not | emptied | kept |
| a process Rigger did not start working in the directory | emptied, as when Rigger replaces it | emptied, as when Rigger replaces it |
| the tip of the card's line of work there is not the pull request's head Rigger read when it moved the card, whether ahead of it or behind it | — | kept |
| the pull request's head moved after that read | emptied | emptied |
| the directory holds no line of work, as while a rebase is under way | emptied | kept |
| the directory holds another line of work | kept | kept |
| a merge under way that changed a file | emptied | kept |
| a stash, which the repository holds outside the directory | emptied | emptied |
| git gives no answer to a check, or none in time | kept | kept |
| git warns at any read Rigger makes to check the directory | kept | kept |
| Rigger cannot read a directory in the workspace | — | kept |
| the `.git` at a worktree's root is not an ordinary file, as where it is a link | kept | kept |
| the `.git` at a worktree's root is an ordinary file whose text something other than git changed | kept | out: Rigger may empty the workspace, and what is left may be one it can neither use nor replace |
| something other than Rigger changes what is there while Rigger checks or empties it | out: Rigger may delete what it adds and, where it puts a symbolic link in a directory's place, what the link leads to | out: the same |
| a leftover `R-WORK-67` keeps, or anything else `R-WORK-20` refuses | kept | — |
| anything `R-WORK-13` refuses | — | kept |
| a locked worktree in it, whoever locked it | kept | kept |
| the directory's own path, or that of a worktree in it, is a symbolic link | kept | kept |
| the emptying fails, wholly or partway, or runs past its time | what is left kept | what is left kept |
| nothing is at the path | nothing done, printed or recorded | nothing done, printed or recorded |
| Rigger cannot record an event of the emptying once it has deleted anything | nothing put back; Rigger says what went unrecorded, and `R-RECORD-9` binds | the same |

Except where a row above says "out", what is left of a directory, emptied, partly emptied or whole, is still one Rigger may replace where it was one before. It stays until the next dispatch that uses its path replaces it, or until `R-WORK-35`, `R-WORK-56` or `R-WORK-85` removes it.
