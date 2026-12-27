ABOUTME: Journal for #2007: which test shows each row and each acceptance item, every way out of a
dispatch against every reason to keep its directory, the changed tests, the mutations and the runs.

# Each dispatch gets its own scratch directory, and it goes as the dispatch ends (#2007)

## What was learned

- **A removal wired above what it reads fails every verb.** `src/cli/once.mjs` first built the
  removal above the `state` it names, so each `once` and `run` threw a `ReferenceError`. Every L1 and
  L3 test was green. Only the tests that start a verb showed it.
- **A refusal now concerns the scratch base, not a role's path.** Nothing at a dispatch's own path
  refuses it, so tests that refused one judge of a panel by a file at `<base>/<role>` refused no one.
  They now put a link, or a directory that cannot be searched, where that judge's base goes.
- **Git reads after a judge arm the host's clock.** The removal's git runs under the deterministic
  tier's timer refusal, so the two tests that end a judge there mock `setTimeout`.
- **Rule 2 of the layer boundaries reads names.** L3 keeps the latest answer of the label read, and
  a variable called `labels` for it broke the rule. L3 holds only what L2 answered.

- **A recursive removal empties a mounted volume.** With a disk image mounted in the scratch directory,
  or at its path, the removal deleted the volume's files and failed only at the mount point. The
  architect's probe found it. L1 now compares devices before it removes anything.
- **What git was asked about can change before the deletion.** The answers take a queued call each, and a
  checkout that came meanwhile was in none of them. L1 now reads everything there again, last.
- **Told no git directory, git looks above.** Asking it in the checkout was not enough: L0 names the `.git`.
- **Working out where a `.git` leads deleted another repository's checkout.** Both judges found it. Git
  resolves a relative `gitdir:` from the checkout, and L1 resolved it from the file its `.git` linked
  to. L1 now asks git, and works nothing out for itself.
- **Git's own prune takes a worktree it cannot read for one that is gone.** It drops the registration,
  and a commit held only by that worktree's detached `HEAD` is then reachable from nothing. Letting the
  next dispatch past an unreadable leftover would have had its own make do that.

## The order of the work

This is the order before round one. After it, each new test was seen to fail first, except the one of a
merged card's removal, which K52 stands in for.

The tests of the path and the event of the make failed before the code that passes them. **The tests
of the removal itself were written after its first draft**, so none of them was seen red first. The
mutations below stand in for that red: each takes one guard or one step away, and a named test fails.
The test of a mounted volume did fail first: "inside: the file on the volume is gone". So did the locks
of another reason and of none, over #2012's `unlock`: "so L0 leaves its lock in place".

## The rows, and the test of each

"SD" is `test/scratch-directory.test.mjs`, which calls L1 directly. "SE" is
`test/scratch-ends.test.mjs`, which ends dispatches through L3. "JL" is
`test/judge-leftovers.test.mjs`, in the host tier.

| Row | Test |
|---|---|
| a dispatch of any role | SE, "removed whichever way its dispatch ends", for a maker and a judge; JL |
| a command that never started | SE, the same test, cases "its command never starts" and "its preparation fails" |
| a git repository inside | SD, "a removal takes each leftover"; SE, "a git repository a process outside the dispatch puts in"; JL |
| a worktree of the repository | SD, "a removal takes each leftover", six cases, three of them locked; JL |
| a locked worktree a live `git worktree add` may be making | SD, "a locked worktree in the scratch directory that a live git worktree add may be making" and "L0 removes a lock of another reason, or of none" |
| a checkout Rigger does not take | SD, "a git checkout in a directory L1 cannot show it made", an unread make event among its cases |
| a leftover Rigger cannot read | `test/judge-directory.test.mjs`, "given a worktree an earlier dispatch of the card, or of another card, left" |
| a worktree of another repository | SD, "a checkout whose git directory lies outside" and "L1 deletes a checkout in the scratch directory only where git" |
| a symbolic link, a verdict, what Rigger made, anything else | SD, "a removal takes each leftover" |
| a removal that fails | SD, "where a removal fails partway" and "a check the file system or git gives no answer to" |
| a mounted volume | JL, "a volume mounted inside a dispatch's scratch directory, or at its path", on macOS, as the dispatch ends and as the card's directories are removed |
| an event Rigger cannot record | SD and SE, "an event of the removal the sink refuses"; `test/once.test.mjs`, "once prints what a dispatch left" |
| an obliged process | SE, "a process the session leaves running in its group" |
| a sign | SD, "L1 retains a dispatch's scratch directory while its record" and "a process a failed write left out" |
| a dispatch its provider stopped at a usage limit, for `R-FAIL-9` | SE, "given a maker stopped at a usage limit", three tests: the read of the labels fails, the removal fails, and the other ends |
| the escalation label | SD, "a card carrying the escalation label"; SE, both label tests |
| a leftover from before | SD, "a git checkout at scratch/<topic>/<role>" |
| two dispatches of one card and role | SE, "given a judge's session that made a git repository" |
| judges of one panel | SD, "removing one judge's scratch directory" |

## Every way out against every reason to keep

SE runs the whole table through `src/scheduling/activities.mjs`: 11 ways out, each with no reason to
keep the directory for a maker and a judge, then each with every one of 7 reasons. Each case checks
what stays, the row named, and the outcome the activity settles with. The 11 run for a routed role too, with
no reason to keep the directory.

| Ways out | Reasons to keep it |
|---|---|
| exits 0; exits 1; ends by a signal; runs past its time | the escalation label |
| cancelled while its command runs; its card's groups ended meanwhile | an unsettled entry in the group record |
| cancelled during its preparation; its preparation fails | a sign naming it |
| its command never starts | a group record that cannot be read |
| the sink refuses the event of the make | another directory, holding a checkout, at its path |
| another dispatch's sign stops its command | a checkout whose git directory is elsewhere |
| | a path that cannot be removed |

**Rigger's own exit is not in the table.** Nothing is removed then, and #2041 builds the retry.

For `src/scheduling/loop.mjs`, SE covers an exit 0, an exit 1, a failed preparation, a refused make
event and another dispatch's sign, and each order of label reads.

## Tests changed under `D33` rule 3

Every changed test passes at the merge base and fails at the head without its change. It expected the
path `scratch/<topic>/<role>`, a make without a dispatch's id, the old exports of L1, or a reviewed
source line. That was measured by running the merge base's tests over the head's source, in full or
file by file, and reading each failure. The other edits under `test/` are in helpers a reached test
loads: `test/activities-world.mjs`, `test/maker-world.mjs` and `judgedRun` in
`test/printable-closer-verbs.test.mjs`. These tests went:

| File | Gone | Why, or the test that now checks it |
|---|---|---|
| `test/role-dispatch.test.mjs` | "given a directory already at <scratch>/<role> …" | Nothing is replaced now. SD, "given anything already at a dispatch's path" |
| the same | "given a worktree of the repository registered at <scratch>/<role> or inside it …" | Such a worktree refuses no dispatch now (`R-WORK-45`). SD, the same test, and SD, "a git checkout at scratch/<topic>/<role>" |
| the same | "given a worktree of another repository at <scratch>/<role> holding a directory of mode 000 …" | As above |
| the same | "given a worktree of the repository whose .git entry has been moved out of it …" (`R-WORK-29`) | As above. `R-WORK-29` stays declared by the tests of a base inside a worktree |
| the same | "given a worktree of another repository … at <scratch>/<role> …" (`R-WORK-28`) | As above. `R-WORK-28` stays declared in the same file |
| `test/environment-retry.test.mjs` | "run withholds a judge whose scratch directory was not made because the file system would not list it …" (`R-FAIL-8`) | L1 lists no directory at a make now. "… because the file system answered EACCES …" checks the same withholding |

Round one changed three more:

| File | Change | Why |
|---|---|---|
| `test/workspace.test.mjs`, "a card with no directories …" | the git calls of a removal, five to six | each prune first asks git what it lists. It failed with "6 !== 5" |
| `test/process-fixtures.mjs`, loaded by `test/workspace.test.mjs` | it hides rows that speak of an add | "Three test faults beside the findings", below |
| `test/git-repository.mjs`, `test/unresolved-trees.mjs` | a lock with no reason, a commit and a leftover worktree can be made | the new tests load them, and every earlier call answers as it did |

Round three changed one more. `test/role-dispatch.test.mjs`, "given a worktree of the repository registered
inside the dispatch's scratch directory's path whose directory is gone", expected the path itself. L1 takes
the next digit there now, and the test's id `d-role` has none, so it failed. Its id is longer now, and it
expects the next digit. The commit hook found it.

`test/worktrees.test.mjs` gains an import and a call, and no line it had is changed for that.

The searches that found them, over `test/`: `makeScratch(`, `'scratch', …, 'reviewer'` and the same
for `engineer`, `architect` and `pm`, `<scratch>/<role>`, and `makerScratch`. Paths left spelled that
way are `test/workspace.test.mjs`, whose directories stand for ones from before this change, and
`test/directory-census.test.mjs`, which hands L0 a path of its own.

## Round one, and what changed

Both judges found that a removal could delete what was not the dispatch's, and that one unreadable
leftover stopped later dispatches. The architect ruled on the design before it was built, and the card
was revised at digest `953fb180`.

| Finding, and its class | What holds now | Test |
|---|---|---|
| A checkout whose git directory lies outside was deleted. **Working out by hand what git answers** | Git, asked about the `.git` there, must name its git directory and its common directory inside | SD, "L1 deletes a checkout in the scratch directory only where git", 20 ways, each compared with git's answer |
| Another dispatch's directory at the same path was deleted. **Deleting by path, not by whose directory it is** | L1 remembers its newest make at each path, and deletes only where that names the dispatch, the device and inode match, and no newer event names another. No `await` lies between that check and the deletion | SD, "a git checkout in a directory L1 cannot show", 6 cases, with a checkout and without |
| An unreadable leftover stopped the next judge and other cards. **Refusing over a registration that cannot be in the way** | A make passes over a worktree git lists under `scratch/` that L1 cannot resolve. One elsewhere still refuses, as #1727 ruled | `test/judge-directory.test.mjs`, "given a worktree an earlier dispatch of the card, or of another card, left" |
| Found while fixing it: a make's prune dropped that leftover's registration | L0 prunes nothing while git lists an unlocked worktree that L1 tells it to spare: one under `scratch/` whose `.git` L1 cannot resolve | SD, "L0 forgets no registration while git lists a worktree it cannot read that its caller spares" and "the removal of a merged card's directories leaves git listing" |
| A fixture's empty `.git` stood for a repository. **A premise git does not recognise** | SE's session and its "another directory" case make real repositories | SE, "given a judge's session that made a git repository" |
| A fixture removed a refused file unread. **A refusal not shown to change nothing** | `test/once.test.mjs` reads the file's bytes before it takes it away | "once keeps a Review peer verdict beside a real scratch refusal" |
| Retained directories were checked only for being there | Each case that retains reads a witness file afterwards | SD and SE |
| A failed label read's outcome was not compared | Each order of reads is compared with a pull whose reads all answered no label | SE, "L3's loop keeps the scratch directory" |
| The old-path row had no `R-WORK-78` proof | The test claims it | SD, "a git checkout at scratch/<topic>/<role>" |

**One case loses its witness, as the card has it.** Where only the directory itself will not go, its
contents are already gone by then. That is the row's "partway", and what remains is named.

### An independent attack before the push

A session that did not write this change attacked it at `5642541a`, with the probes it wrote. It
found the first three things below. The maker found the fourth while correcting the third. Each test failed
on the source of `5642541a`, or of the step before it, and passes now.

| What went wrong | What holds now | Test |
|---|---|---|
| A checkout, or a volume, that came while git was being asked about another was deleted unchecked | L1 reads the whole directory again after git's last answer, with no `await` before the deletion. It keeps the directory if any directory, `.git` or `commondir` there came, went or changed, or lies on another device | SD, "a checkout that comes, or changes", 4 ways; JL, "a volume mounted inside", a third case |
| Where git could not follow a checkout's `.git`, it looked above. A bare repository there, or one with `core.worktree`, answered as if the checkout were its top, and the checkout was deleted | L0 names the git directory to git, so git never looks above | SD, the 20 ways. The expected answer is written beside each, and is git's under `GIT_CEILING_DIRECTORIES`, which L1 does not use |
| An unreadable worktree outside `scratch/` stopped every prune, so a maker whose workspace was deleted was refused. The merge base does not refuse it | Only one under `scratch/` stops a prune. L1 says which, and L0 names no path | `test/judge-directory.test.mjs`, "given a worktree outside every scratch directory that L1 cannot read" |
| A leftover worktree whose own directory cannot be searched still resolves, so nothing spared it. Git's prune asks after its `.git`, and forgot it | L1 asks after the same `.git` | `test/judge-directory.test.mjs`, "given a worktree an earlier dispatch", now with both kinds of leftover |
| A volume kept as the dispatch ended was emptied when the card's directories were removed. The attacker's second reading, at `6816a692`, found it | That removal compares devices too, before it removes anything | JL, "a volume mounted inside", in all three cases |

### Round two: where a repository says its working tree is

Both judges found that `core.worktree` changed what a removal did, and drew opposite conclusions. The
architect ruled for the whole class, and the card was revised at digest `afdb06aa`, 24 items.

- **The fault is taking where a working tree lies for a sign of whose the repository is.** A repository
  that names its own root was kept, because git, asked in its `.git`, answered with a place below the
  top. One that names a tree outside was removed, because git then answers with no place at all.
- **What holds now.** L0 tells git the tree is the checkout, with `--work-tree=.`, and asks only for the
  git directory and the common directory. Both inside: removed. A path git lists as a worktree, whose
  common directory is the repository's and whose own git directory is another: removed, with its
  registration. Anything else: kept.
- **A case neither judge had.** A worktree of the repository whose own config names a tree elsewhere was
  kept, and stayed registered, because `isWorktree` asks git for the top. L1 no longer calls it here.
- **Tests, in SD.** "A removal takes each leftover" has 12 cases of a repository: six places for the tree,
  each said in the config and in a worktree's config. It has six of a worktree of the
  repository, a bare repository, and a repository holding a deleted submodule's git directory. Each
  compares every file outside before and after. "A checkout whose git directory lies outside" has four
  more cases, three of them at a path git lists as a worktree, and each stays.
- **A listed worktree whose `.git` names another worktree of the repository is removed.** All three
  conditions hold of it. The other one keeps its files, its registration, its lock and its commit: SD, "a
  worktree of the repository in the scratch directory whose .git names another worktree of it".
- **Thirteen of those cases failed on the source of `c6e66c28`**, and pass now. Six
  more, with the setting in an included file, passed before too: git 2.54.0 takes no notice of it there.
  They tested nothing, so they are gone.
- **The search.** `--show-prefix`, `--show-toplevel` and `isWorktree` over `src/`: the first is gone. The
  other two are left in L0's `isWorktree` and `topLevel` and in `src/cli/doctor.mjs`, whose callers ask
  about a judge's directory, a workspace or the main checkout. The card leaves `isWorktree` to them. Over `test/`, the oracle of the 20
  ways used `--show-prefix`, and no longer does.
- **A claim was wrong.** `test/judge-directory.test.mjs`, "given a worktree outside every scratch directory",
  claimed `R-WORK-13`, whose condition is a directory at the path. The test deletes it. It claims none now.

An architect attacked that change at `47f78cd4` and found one fault, in the row above on a card's
removal. Its check for a volume ran before its check for a checkout, and read every directory. Where the
kept directory held another repository's worktree and a directory nobody can read, the removal then
failed. The merge base leaves such a directory and settles. The check for a volume now runs second. SD,
"the removal of a card's directories settles beside another repository's worktree", failed before that.

### A usage limit, after #2005 merged

#2005 has L3 close admission where a provider stopped a dispatch at a usage limit. Its text had L2 answer
the limit before any read of the forge for that dispatch. `R-WORK-78` has the scratch directory removed
before Rigger acts on the outcome, and L2 reads the card's labels before that removal. The two orders
could not both hold.

An architect ruled that the removal comes first, because closing admission is acting on the outcome and
`R-FAIL-9` sets no time. The card was revised at digest `d357a444`, 25 items, with the text for
`ARCHITECTURE.md`. Neither a failed read of the labels nor a failed removal keeps the limit from L2.

The price is that admission closes later. A throwaway test timed L1's real removal with real git, three
times on one Mac, at a one-minute load of about 28 to 40. Each cell gives the whole time, then the longest
the event loop was blocked:

| Scratch directory | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| empty | 21 ms, 12 ms | 17 ms, 2 ms | 17 ms, 2 ms |
| 20,000 folders | 14.9 s, 14.9 s | 6.1 s, 6.1 s | 5.1 s, 5.1 s |
| 20,000 folders, a file in each | 15.2 s, 15.1 s | 8.7 s, 8.7 s | 6.2 s, 6.2 s |
| 20 git repositories | 1.0 s, 0.2 s | 0.7 s, 0.1 s | 0.6 s, 0.1 s |
| 200 git repositories | 7.5 s, 1.3 s | 6.1 s, 1.0 s | 15.4 s, 6.0 s |

A blocked engine claims no card, so another card can be claimed only during the read of the labels and the
calls to git. Three reads of one issue through `gh` took 0.34 to 0.49 s.

### The merges of #2042 and #1919, and what they resolved

`d3f8bedf` merges `main` at `72950104`, with #2042. `58d6f70a` merges #1919 (PR #2091) at `39a10a4a`, which had not
merged yet. `5fe746f9` merges `main` at `af019904`, with #1919 merged from that same commit, version 0.3.0 and
#1912's test work, and had nothing to resolve. Resolved by hand:

- **The parameters of `loop()`** in `src/scheduling/loop.mjs` take this card's `removeScratch` beside #2042's
  `claims: runs`. That is the only line of source either merge left to resolve.
- **Its row in `test/network-boundary.test.mjs`** pins that same line, with six mentions, as this card had it.
- **The test matrix** was regenerated, for both merges.

#1919 merged into `loop.mjs` with no conflict. The file at `5fe746f9` differs from `main`'s by this
card's lines alone: `scratchEnded`, its call in `dispatchRole`, `latestReads`, that parameter and a comment.

**A removal never runs inside a pull's turn.** A turn covers `take`: the trigger, the holds' closers, the reads
and the claims. `dispatchRole` calls `scratchEnded` in a claim's work, which begins once `take` has answered, and
nothing in a turn waits for a claim's work. A new test in `test/scratch-ends.test.mjs` holds one card's removal
open while a second pull takes its whole turn and claims the next card. The first card stays claimed until its
removal ends, so that pull does not offer it. K73 has a turn last while any claim is held, and the test fails.
Two things remain:

- The deletion itself blocks the whole process, a pull in its turn among the rest, for the times measured above.
- A sign a dispatch's end raises is noted once its removal has ended. A pull whose turn comes before that can
  record its trigger and read the board, but it claims nothing, because `take` reads the signs again first.

**A run adopted by #2042 has its scratch directories removed as its dispatches end, by the run and not by the
engine.** By reading: the engine only describes, starts and awaits a `card-<n>` run, and dispatches no role for it.
The run's dispatches are `dispatchRole` activities, and `roleRun` removes the directory there, whoever awaits the
run. K72 and the tests of every way out cover that code. No test runs an adopted run with a real scratch
directory. Where the worker itself died, its dispatch's directory stays for #2041, as for any killed Rigger. The
run's next dispatch gets a directory of its own.

### The merge of #2067, and what it resolved

#2067 gave L3's activities one run for a maker, a judge and the role an escalation is routed to
(`roleRun` in `src/scheduling/activities.mjs`), and a settle that waits for a judge's outcome. It
conflicted with this card there and in the generated test matrix, which was regenerated. The merge is
`dbc88986`. What was resolved by hand:

- **The signature of `dispatchActivities`** takes #2067's `escalationDirectory` beside this card's
  `removeScratch` and `l2`.
- **The body of `dispatchRole`** is #2067's. This card's removal moved into `roleRun`, inside what
  `beating` runs, so heartbeats go on around it and a cancel still throws only once it has ended.
- **The removal comes before the outcome is handed to a waiting settle.** #2067 handed it over as soon as
  L1 settled. That settle can close admission, so it now gets the outcome after the labels are read and
  the directory is removed.
- **A routed role's scratch directory is removed too**, since `roleRun` runs that role.
- **What the latest read of the labels showed has a name of its own, `labelReads`, and is kept for the
  whole run.** Both sides had used `held.escalation`, #2067 for the answer that routed a role. The text
  merged with no conflict there. It also mends a defect of this card's: `decide` replaced what it was kept
  in, so a second attempt whose read failed forgot that the first had seen the escalation label, and
  deleted the directory. The card has L3 keep it for the claim.

Three tests are added in `test/scratch-ends.test.mjs`, for the routed role, the waiting settle and the
second attempt; K70 to K72 show each fail without its line. The recorded defect behind them is the merge
itself. One table there now gives a judge that never started the outcome #2067 answers for it, `withheld`
or `again`, in place of `ran`.

**A large removal can starve #2067's heartbeats.** L1 deletes without giving way, so no heartbeat of any
dispatch in the process leaves meanwhile. A throwaway script timed the longest gap between ticks of a timer
during L1's real removal, at `dbc88986`, three runs each on one Mac at a one-minute load of about 12 to 25:

| Folders in the scratch directory | Longest gap |
|---|---|
| 2,000, a file in each | 0.6 to 0.7 s |
| 20,000, a file in each | 4.7 to 5.1 s |
| 50,000, a file in each | 11.7 to 12.0 s |
| 50,000, empty | 8.6 to 9.1 s |

By default a heartbeat is due every 48 seconds under a timeout of 60, which leaves 12. The shortest timeout
the config admits, 10 seconds, leaves 2 at the default interval. By reading the code, not by a run against
the Service, a gap longer than that can have the Service end a dispatch by its heartbeat timeout, and what
follows depends on which one:

- A maker's is decided again, though its command may have finished, so its work may be paid for twice.
- A judge's is settled with the outcome L1 had, so nothing is lost.
- A routed role's fails its run.
- Another card's dispatch still running in the process is stopped, and then follows its own line above.

**A git call that hangs in the removal can end a dispatch too.** The read of the labels and the removal fall
in the five minutes a dispatch has beyond its role's own timeout (`BEYOND` in `src/scheduling/activities.mjs`),
and one git call may take all five. Where a role ran its whole timeout and git then hangs, the Service can end
the dispatch by its start-to-close timeout. The run then fails, a judge's once it is settled, though `R-WORK-78`
has a failed removal fail no dispatch. An attacker found this by reading the code, and no run has shown it.
The comment on `BEYOND` now lists both steps. The limit itself is unchanged.

Nothing was redesigned for either, at the coordinator's direction. No verb starts these workers yet: `riggerWorkers` is called only by tests at `dbc88986`.

### Round five: when a scratch directory's name is free

One judge found that a name stayed held after nothing could use it, and #1664 had merged to `main`. The
card and `ARCHITECTURE.md` do not change.

**What went wrong.** Round four had a make pass over each path this process had made, until its own
dispatch's removal took the directory. An escalation keeps the directory, and the removal of the card's
directories then clears it. Nothing freed the name, so the next dispatch with the same digits got one more
digit, and its `TMPDIR` was 23 bytes longer and not 22.

**The rule.** A name stays held while its dispatch, a process, a sign or a registration can still use the
path. It is free as soon as none can and nothing is there.

**What holds now.** No removal frees a name. Each make asks whether anything may still use the path
(`stillUsed` in `src/execution/workspace.mjs`), so whoever cleared the directory plays no part. A path is in
use in any of these cases:

- This process made a directory there for a dispatch whose removal has not ended.
- L1's record of process groups names that dispatch or that path by an unsettled entry or a standing sign.
- The record cannot be read, and this process made a directory there.

As before, a make also passes over a path where anything is, or where git lists a worktree at or under it.
Both callers of `roleDispatch` now hand it the state directory, where that record is.

**The life of a name.** "Held" means that the next dispatch with the same digits gets one more digit.

| How the directory comes to be gone, or not | The name | Why |
|---|---|---|
| its own removal, whole | free once that removal has ended | the dispatch ended, and no entry or sign names it |
| another process, or the card's removal, while the dispatch runs | held until its own removal has ended | it may still run with the path as its `TMPDIR` |
| its own removal, partway | held while anything is there, then free | the path is taken until somebody clears it |
| its own removal, whole, with git still listing a worktree there | held until git lists none | the registration names the path (`R-WORK-45`) |
| kept for the escalation label, then cleared by the card's removal, after a merge or a close | free once cleared | the dispatch had ended |
| the same, with #1664's escalation tried again in between | free once cleared | the removal comes before the escalation |
| kept for the escalation label, then deleted by a person | free once deleted | as above |
| kept for a checkout from elsewhere | held through the card's removal, which leaves it, then free once a person deletes it | the directory is there |
| kept for an unsettled entry or a sign, naming the path or the dispatch alone, then cleared by the card's removal | held until the entry settles and the sign ends | its processes are not shown gone, and `R-WORK-35` clears the directory all the same |
| kept because the record cannot be read, then cleared | held until it can be read and names nothing | nothing shows its processes gone |
| kept because its scratch base had become a link, then cleared | free once cleared | its removal ended, though it looked at another path |
| Rigger exits and starts again, with nothing there and nothing recorded | free | nothing is left that could use it |
| the same, with the directory there | held | the path is taken |
| the same, with an unsettled entry or a sign naming the path | held until neither does | as before the exit |
| the same, with a record nothing can read | free, but no command starts | L1 starts no command while it cannot read the record |

SD, "a scratch directory's name goes to no other dispatch", walks every row up to the exit, with the root direct and
linked. SD, "once Rigger starts again", has the rows after it but the last, which rests on `startingGroups` in
`src/execution/run.mjs`. The judge's probe is the row for the card's removal, and its measure of `TMPDIR`
is in SD, "for each role the config names", for a base that was cleared as for a fresh one. SE,
"L3's activity and L3's loop each give", shows that both hand over the state directory.

**Where #1664 and this card meet.** A card's kept directories go before its unfinished escalation is tried
again, and only where neither the board nor the issue's timeline shows the label. Where the timeline cannot
be read, #1664 leaves the card untouched, so they stay. L2 reads the labels at a dispatch's end from the
issue, so a board that is behind changes nothing here. `test/judge-dispatch.test.mjs`, "scratch directories
the escalation label kept go", runs it through L3's loop with L1's real removals: two kept, both gone before the comment
of the second try, and the maker that does the card again gets the first one's name.

`cb2bc479` merges `main` at `b6c66d50`, with #1664. Two assertions conflicted, in `test/environment-retry.test.mjs`
and `test/once.test.mjs`. Each keeps this card's path and #1664's spelling of the home directory. No line
of source conflicted.

**Where #2083 and this card meet.** #2083 merged while this round's evidence was taken, and `066d8004` merges it.
Both sides had added parameters to `loop()` and `dispatchActivities`, and both are kept. The two also met in
behaviour. #2083 has a no-clock run remember a judge as L1 settles it, so that the run starts it only once, even
where the Service ends the dispatch then. This card hands L1's outcome on only after the judge's scratch
directory is removed, and a long removal could lose that memory. The judge is now remembered before the
removal. SE, "a no-clock run remembers a judge as its command settles", failed on the plain merge, with
nothing remembered at the removal, for a judge that ends and for one that is cancelled.

**Where #2071 and this card meet.** `a6e2e06d` merges `main` at `d35f8e46`, with #2071, #2101 and #1587. One line
of `src/workflow/transitions.mjs` conflicted, and both sides are kept. A merge the forge refuses may now
escalate its card. The refusal starts no command and removes nothing: L3 removes a card's directories only
after a merge or a close. So a directory kept for the label stays through each refusal and goes with the
merge the owner's answer leads to, which frees its name, as the table has it.
`test/refused-merge.test.mjs`, "a scratch directory kept for the escalation label stays", shows it on real
directories, through two refusals and the merge.

**Where #2000, #2089 and #2104 and this card meet.** `732a5745` merges `main` at `de491254`, with all three. Three
files conflicted:

- `src/scheduling/activities.mjs`, in its imports alone. Both sides' names are imported: `limitReason` and
  `usageLimitAnswer` from #2089, and this card's `scratchEnded`.
- `test/network-boundary.test.mjs`, in the reviewed text of whole statements. This card's text is kept for
  `roleDispatch`, and `main`'s for `runCommand`, `dispatch` and `process-table.sh`.
- The generated test matrix, which was regenerated.

The code that merged by itself was read for behaviour. With #2089 a settle closes admission at a provider's usage limit. It
acts on the outcome `roleRun` hands on, so the order this card set still holds: the outcome is remembered, then the scratch
directory is removed, then the settle closes admission. A long removal therefore puts off that close too, as it does
every other step of the settle. The labels a run read are still kept through each of #2089's decisions, since each goes
through the one `keep`. #2104 changes which signs L1 keeps of a dispatch's processes, and `dispatchHeld` reads them as it
did, so a directory stays while any stands. No line of source was changed beyond the imports.

**What it ended.** Round four's limit is gone: a directory a person deletes no longer costs a later dispatch
a digit until Rigger restarts.

**The fault class is a hold on a path that is released on one way out and not on another.** The search was
`grep -rn "newestMakes" src`. It has one hold, asked about at each make, and one mark that a removal ended, set after every
way out of `removeScratch`. `scratchEnded` calls that for every dispatch with a scratch directory.

`test/maker-git.test.mjs`, "a Claude maker invocation is byte-identical", hands its second make the state directory now.
With none, L1 cannot read the record, and holds the name.

### Round four: two dispatches at one path

One judge found that a running judge could lose its verdict. An architect ruled on it. The card and
`ARCHITECTURE.md` do not change.

**What went wrong.** The first judge's directory was moved away while its dispatch was being prepared. The
second judge's id had the same eight digits, so its make found the path free and took it, and both ran
with one `TMPDIR`. The worktree root was reached through a link. The second judge's removal asked the
record of process groups about the path as it was handed in. The first judge's entry holds the real path, so
nothing matched, and the removal deleted the first judge's files.

**The loss needs both a shared prefix and the first directory gone before its own removal.** While that
directory is there, the second make fails at it and takes the next digit. L1 removes it only once its
dispatch is shown ended, so another process has to move or delete it. **A link alone loses nothing.** A
dispatch's own entry is matched by its id, however the root is spelled.

**What holds now**, both in `src/execution/workspace.mjs`:

- **A make passes over a path this process made for a dispatch whose removal has not ended**, whether or
  not anything is there. So two dispatches in progress never share a path.
- **The removal looks in the record by the directory's real path**, which is how the record names it.

Both are needed. The first knows only the makes of its own process. The second protects a directory named
by an entry an earlier Rigger left. By itself, the second would leave two judges with one `TMPDIR`.

**What it cost.** A name was held for as long as Rigger ran, where a removal kept the directory and somebody
else then cleared it. Round five ended that.

**The judge's two probes were run unchanged.** At `cb5fb1e8` both failed as reported. At `7e9eded7` the one
on the sign passes. The one on the panel stops before either command starts, because the first judge
refuses to start in a directory that was moved: "the role's dispatch did not start: the codex adapter sets
CODEX_HOME, which is set to a path that cannot be resolved (ENOENT)". That is the ruled outcome, and no
verdict is lost. SD, "given two dispatches whose ids share their first digits", shows the isolation instead.
It compares the two paths, with the root direct and linked. It and "L1 retains a dispatch's scratch
directory while its record" both failed before the change.

**The fault class is a path compared with a recorded one when only one of the two is a real path.** The search was
`grep -rnE "scratch\??\.path|\.scratch\b|scratch:|entry\.(cwd|path|directory|workspace)|dispatchHeld"` over
`src/execution`, `src/substrate`, `src/scheduling` and `src/cli`. Four places compare such paths:

- `dispatchHeld` in `src/execution/groups.mjs` was the fault. The removal is its only caller.
- `dispatchPlacement` in `src/execution/run.mjs` compares two workspaces, both real paths.
- The ending of recorded processes in `src/substrate/process.mjs` compares two paths of one record entry.
- The removal's own check of whose directory it is, in `src/execution/workspace.mjs`, uses the real path.

**Tests of this card that changed.** SD's cases of a directory L1 cannot show lose the two in which this
process made two directories at one path, which it no longer does. Two replace them: another process's make
at the path, and another dispatch's make in this process whose event was refused. The second came after K41
survived at `7e9eded7`: nothing reached L1's check that the newest make at the path is the dispatch's own.
`test/maker-git.test.mjs`, "a Claude maker invocation is byte-identical", dispatches twice at
one path. This card had added a line that deleted the first directory by hand, and the second make now passes
over that path. The commit hook found it. The first dispatch now ends through the removal, as Rigger ends one.

### Round three: two ways a guard was passed

Both judges found one fault each, and each could lose a person's work. An architect ruled on both. The
card and `ARCHITECTURE.md` do not change.

- **A link at `scratch` hid a person's worktree.** So that an unreadable leftover stops no make, L1 leaves
  out of its guards a worktree it cannot read under `scratch/`. Where `scratch` was a link to the
  directory about to be replaced, to one above it or to one inside it, that let L1 delete a worktree a
  person had made in the directory. A worktree in the directory being replaced is no longer left out, by
  real paths on both sides. The three uses without such a directory delete nothing on that answer.
- **A dispatch could take over an older registration.** Where a person had moved a worktree out of a
  scratch directory by hand, git still listed it there. A later dispatch whose id has the same eight
  digits then got that path, and its removal unlocked and forgot the worktree, with what was staged in
  it. Such a path now counts as taken, and L1 takes the next digit. It asks once the directory is made,
  because a disk that folds letter case gives a listed path its real spelling only then.

Three tests cover them. Two are new in SD, "given a registration older than the make" and "given a
registration at each path". One is new in `test/workspace.test.mjs`, "given an unreadable worktree a
person made". On the source of `9e301c04` all three failed, the last at its first linked case.

**The fault class is an exception that switches off a guard, or a match by path that takes an older
thing for the dispatch's.** The search was `grep -n "hiddenLeftover\|registered\|listing()\|taken: true"
src/execution/workspace.mjs`, and each hit was read:

- `hiddenLeftover` is asked in six places. Two are the guards above. Three are the `spared` callbacks,
  which only skip a prune. The last is the check of the scratch base, which deletes nothing.
- `taken: true` is passed once, by the removal after a dispatch, over the registrations at or under a
  directory that dispatch made. None can be older than the make now.
- The other readings of git's list refuse, or compare one path, and take nothing.

### The searches

- **What the removal works out for itself.** Every `lstat`, `realpath`, `readdir`, `.git` and path
  comparison from `removeScratch` to `unregistered` was read. Three hits were git's or the file
  system's to answer. `gitDirectoryAt` parsed `gitdir:`, and is gone. The name `.git` was matched with
  its case folded, and the file system is now asked whether `.git` is there. A directory shaped like a
  bare repository was taken as its own git directory, and is now only a place to ask git. The rest ask
  already: `isWorktree` as it was then, git's listing, device and inode, and the real path.
- **Where a registration L1 cannot resolve stops a make.** `unplaced`, `within(`, `unregistered(` and
  `nearestReal(` give three places: a judge's or escalation role's directory, a workspace that is
  replaced, and the scratch make. All three pass over a leftover under `scratch/`. A merged card's
  removal uses the same checks, is handed no exemption, and refuses as before.
- **Every prune.** `'worktree', 'prune'` gives three calls in `src/substrate/worktrees.mjs`, now one.
  `workspaces(` in `src/execution/workspace.mjs` gives the three adapters whose makes or removals reach
  it: a workspace's, a detached directory's and a merged card's. Each says what to spare.
- **What is read before an `await` and trusted after it.** In `removeScratch`, three things: the record
  of process groups, the escalation label and git's listing. The dispatch has settled by the first two.
  A worktree added after the listing is a change the second reading finds.
- **A `.git` made by hand in a fixture.** `mkdirSync(…'.git')` and `writeFileSync(…'.git')` over the
  tests this change adds: two empty ones stood for repositories, both in SE, and are real now. The others are
  the subject of their case, or stand above a scratch base, where any `.git` refuses.
- **A refused path the fixture removes.** `workspace.failed` beside `rmSync` over `test/`: one, corrected.

### Three test faults beside the findings

- **SE printed "cannot signal" 11 times as it ended.** After a judge, L1 sweeps the judge's own
  directory, and that sweep's git runs on the real host, whose groups the deterministic tier lets
  nothing signal. SE is not about that sweep, so its judges now run without it. `judge-leftovers` has it.
- **`test/worktrees.test.mjs` took another suite's `git worktree add` for its own.** L0 looks for a live
  add whose command line holds the last name of the path, in any repository. The file now hides other
  suites' adds, by the helper that `workspace` and `judge-directory` already use.
- **That helper left in rows that only speak of an add.** L0 counts such a process where it ends before
  its own name can be read. This is the likely cause of a failure a judge met at
  `test/workspace.test.mjs:1180`. **It was not reproduced.** The helper now hides those rows too.

L0's own matching is unchanged. An add in another repository costs one attempt, and no lock is lost.

## Limits

- **While a leftover L1 cannot read stands under `scratch/`, no stale registration is cleared.** A
  worktree whose directory somebody deleted, or whose `git worktree add` was interrupted, stays
  registered. A judge's or a maker's make that needs its path or branch then fails, naming it, until a
  person clears the leftover. Nothing is lost.
- **A kept worktree that has the card's own branch checked out stops the maker's next attempt.** Git
  holds a branch in one worktree at a time. The refusal names the worktree, and nothing is lost.
- **After a restart L1 remembers no make, so it keeps the directory.** #2041 removes it then.

- **Four checkouts are kept that a stricter reading might remove.** A plain copy of a worktree, and a
  submodule's checkout inside a worktree of the repository, have a git directory outside. A `.git` that
  leads nowhere, and an empty one, get no answer from git.
- **A registration a person locked, whose directory was already gone, stays registered.**
- **What an outside process writes there while L1 scans and deletes the directory can be lost.** That is
  no instant for a large tree. One run each, on a Mac busy with other suites at a load of about 30: 1.9
  seconds for 2,000 directories, and 15.8 for 20,000. In a third run of 20,000, a separate process added
  another repository's worktree once the deletion had begun, and its uncommitted file was deleted. The
  engine does nothing else meanwhile: its longest pause was 1.5 seconds and 14. Another dispatch of the
  same engine cannot come between.
- **A `.git` that links to a file, whose text is overwritten in place while git is asked, is missed.** L1
  compares the link and not the file it leads to. A `.git` or a `commondir` overwritten itself is caught.
- **A worktree copied into the directory can take the original's registration.** Where a session copies one
  and runs `git worktree repair` in the copy, git lists the copy. L1 then removes it. The original keeps
  its files, and git no longer works there.
- **A submodule checked out in a worktree of the repository keeps the directory**, since its git directory
  is outside. It stops no later dispatch, and is named.
- **A card's removal does not see a checkout whose `.git` is spelled `.GIT`**, on a disk that takes the two
  for one. The merge base does not either, and #2041's draft covers it. As a dispatch ends, it is seen.
- **A checkout outside the directory loses its repository, where that repository lay inside**, whatever
  ties the two. Its files stay, and L1 does not look for one. The card has a repository the session made deleted.
- **While one card has a leftover L1 cannot read, removing another card's directories fails.** Its checks
  are handed no exemption, so the settle after that card's merge is skipped until a person clears it. The
  merge base does the same, and #2041 ends it.
- **A volume mounted there stops the removal of the card's directories** until it is unmounted, and the
  scratch directory is named.
- **A very large scratch directory pauses the engine while it is removed**, by the times measured above.
  L1 deletes without giving way, so that no make in the same process comes between its last look and the
  deletion. The loop sends no heartbeats, so nothing is ended for it. The Temporal activities do, and a
  removal of about 50,000 folders can cost a dispatch its heartbeat ("The merge of #2067", above).
- **Rigger can delete a person's worktree it refused to touch before.** A person can move a worktree made
  under `scratch/` by hand into a directory Rigger later replaces. Where Rigger cannot read the folder it
  was moved from, git still lists the worktree at the old place, and Rigger cannot tell that it is gone
  from there, whether or not a link was left. Rigger then replaces the directory, and deletes the
  worktree with any uncommitted files in it. This holds for the maker, a judge and an escalation. Before
  this card Rigger refused that make. An attacker reproduced it at `26b6efc0`, six times in six with a
  link left and six in six with none. Where the old folder can be read and no link was left, `main`
  deletes the worktree already. Outside `scratch/` the make is still refused. On an architect's reading,
  `R-WORK-17`, `R-WORK-23` and `R-WORK-32` give way there to `R-WORK-45`. That was a choice between
  ratified requirements, so it was the owner's. The owner accepted the limit in PV-U116
  (https://github.com/williacj/rigger/issues/1542#issuecomment-8094912383).
- **A path git still lists, with nothing at it, costs one more digit**, so the adapter's path is a byte
  longer there.
- **No live check ran, so no real Codex or Claude session has used the shorter path.** The 22-byte
  test measures the path the adapter hands it.

## Mutations

Each is one `npm run mutation:receipt`. Those that change what a make passes over, and
those of L3's part, were taken again for round five at `c4638a51`: K1, K2, K23, K38 to K41, K63 to
K65, K69, K74 to K82 and K85. Those that change `src/scheduling/activities.mjs` or `src/scheduling/loop.mjs`,
or are killed by SE, were taken at `066d8004`, after #2083 merged: K13 to K18, K25 to K29, K60 to K62, K70 to K73,
K83, K84 and K86. K87 was taken at `a6e2e06d`. The others:

- K3 to K12, K21, K22, K24, K32 to K37, K45, K47 to K50, K52 and K56 to K59 at `7e9eded7`, for round four.
- K66 to K68 at `a62bd3d0`.
- K19 and K20 at `4f54c987`, after #2005 merged.
- K43, K44, K46, K51 and K54 at `26b6efc0`, after round three.
- K30, K31, K53 and K55 at `d2b67994`, after round two.
- K42 at `26476599`.

K68 had survived at `26b6efc0`, and an attacker found that K69 did too, because no
case reached the root through a link. One of each test does now.
The lines those mutate,
and the cases they fail on, have not changed since.
Each anchor occurred once, the replacement was
read back, the mutant ran as many tests as the unmutated file, and the restored source was clean and
green. K41 survived once, at `7e9eded7`, as said above. All 87 were killed by what the row describes. That is
an assertion of the test, except K51, a failed git call, and K54 and K59, a refused make and a failed removal.  "W" is `src/execution/workspace.mjs`,
"T" `src/substrate/worktrees.mjs`, "A" `src/scheduling/activities.mjs`, "L" `src/scheduling/loop.mjs`,
"G" `src/execution/groups.mjs`, "O" `src/cli/once.mjs` and "JD" `test/judge-directory.test.mjs`.

| | What was taken away or changed | A test that failed, and what it said |
|---|---|---|
| K1 | W: nine digits in place of eight | SD, "a dispatch's scratch directory lies at": the path differs. The 22-byte test failed too |
| K2 | W: whatever is at the path is used as it is | SD, "given anything already at a dispatch's path": "a retained git checkout", the path differs |
| K3 | W: the group record keeps nothing | SD, "L1 retains a dispatch's scratch directory while": "an unsettled entry of the dispatch", 0 !== 1 |
| K4 | W: the escalation label keeps nothing | SD, "a card carrying the escalation label": "escalated", 0 !== 1 |
| K5 | W: any make at the path counts as this dispatch's | SD, "a git checkout in a directory L1 cannot show": "a newer make at the path naming another dispatch", the row named is the one for a failed removal, not the one for a checkout |
| K6 | W: device and inode are not compared | the same test: "another directory put at the path", the same |
| K7 | W: a checkout from elsewhere is taken | SD, "a checkout whose git directory lies outside": "a worktree of another repository", 0 !== 1; and "L1 deletes a checkout" |
| K8 | W: git is not told to forget a removed worktree | SD, "a removal takes each leftover": "a worktree of the repository", the listing differs |
| K9 | W: the make's event carries no device | SD, "the event of a scratch directory's make": `device: undefined` |
| K10 | W: the role is not read from the event | SD, "removing a card's directories names the role": the roles differ |
| K11 | W: a refused event of the removal throws | SD, "an event of the removal the sink refuses": the directory is retained |
| K12 | W: a path that would not go is not named | SD, "where a removal fails partway": 0 !== 1 |
| K13 | `src/execution/role.mjs`: a failure carries no path | SE, both tables and both loop tests: "its preparation fails" |
| K14 | A: the failure's path is not read | SE, both tables: "its preparation fails" |
| K15 | L: the failure's path is not read | SE, both loop tests: "its preparation fails: no removal ran" |
| K16 | L: a failed read forgets the label | SE, "L3's loop keeps": true, then no answer, 1 !== 2 |
| K17 | L: a failed read counts as the label | the same test: no answer twice, 2 !== 0 |
| K18 | `src/workflow/transitions.mjs`: L2 answers no label | SE, "L2 reads a card's labels anew": false !== true |
| K19 | O: the lines are not printed | `test/once.test.mjs`, "once prints what a dispatch left": 0 lines |
| K20 | O: L3 is handed no removal | JL, the new host test: the directory still exists |
| K21 | G: an entry is matched by its path alone | SD, "L1 retains a dispatch's scratch directory while": "an unsettled entry", 0 !== 1 |
| K22 | G: a process a failed write left out keeps nothing | SD, "a process a failed write left out": "retained as undefined" |
| K23 | W: the directory goes under `scratch/<topic>/<role>` | SD, "a git checkout at scratch/<topic>/<role>": its contents differ |
| K24 | W: a listing git does not answer counts as empty | SD, "a check the file system or git gives no answer to": 0 !== 1 |
| K25 | L: the made path is not kept | SE, "given a sign naming another dispatch": 0 !== 1 |
| K26 | A: an unrecorded event is not logged | SE, "an event of the removal the sink refuses" |
| K27 | A: the removal does not wait for the dispatch to settle | SE, "a process the session leaves running": what was seen differs |
| K28 | W: a repository inside is not taken | SE, "a git repository a process outside the dispatch puts in": true !== false |
| K29 | W: every dispatch has the same digits | SE, "given a judge's session that made a git repository": the two paths are equal |
| K30 | W: devices are not compared | JL, "a volume mounted inside": "inside: the file on the volume is gone" |
| K31 | W: the directory's own device is the one compared with | the same test: "at the path: the file on the volume is gone" |
| K32 | W: the removal does not say it took the worktree | SD, "a removal takes each leftover": "locked with another reason", the worktree is retained |
| K33 | `src/substrate/worktrees.mjs`: a taken worktree's path is not looked at | SD, "L0 removes a lock of another reason, or of none": a missing rejection, "it stands" |
| K34 | the same: a live add is not looked for where the worktree was taken | SD, "a locked worktree in the scratch directory that a live git worktree add": nothing is retained |
| K35 | the same: any lock goes once the path is empty | SD, "L0 removes a lock of another reason, or of none": a missing rejection, "nobody took it" |
| K36 | W: the common directory is not looked at | SD, "L1 deletes a checkout": "a git directory inside whose commondir leads outside", 0 !== 1 |
| K37 | T: git is not told the tree | SD, "a removal takes each leftover": "a repository whose tree is one that does not exist, by its config", the directory is retained |
| K38 | W: whose directory it is is not looked at | SD, "a git checkout in a directory L1 cannot show": "a newer make at the path naming another dispatch", 0 !== 1 |
| K39 | W: a newer event naming another dispatch is passed over | the same test and case, 0 !== 1 |
| K40 | W: device and inode are not compared with the make's | the same test: "another directory put at the path", 0 !== 1 |
| K41 | W: any make in this process counts as the dispatch's | the same test: "another dispatch's make in this process at the path, whose event was refused", 0 !== 1 |
| K42 | W: the scratch make refuses over an unreadable leftover | JD, "given a worktree an earlier dispatch", "the next judge": no judge ran, 0 !== 1 |
| K43 | W: a detached directory's make refuses over one | the same test, "the next judge": the reviewer's directory was not made |
| K44 | W: a workspace's make refuses over one | the same test, "the maker's next attempt": no maker ran |
| K45 | T: a prune spares nothing | SD, "L0 forgets no registration": the listing lacks the worktree |
| K46 | W: an unreadable worktree anywhere is passed over | JD, "the next make of a judge's directory whose trees are as L1 made them": fulfilled, not rejected |
| K47 | W: the second reading is not compared with the first | SD, "a checkout that comes, or changes": "a worktree of another repository", 0 !== 1 |
| K48 | W: a `.git` is not read for a change | the same test: "written over what the .git", 0 !== 1 |
| K49 | W: a `commondir` is not read for a change | the same test: "written over what the commondir", 0 !== 1 |
| K50 | T: git is told no git directory | SD, "L1 deletes a checkout": "a .git linked to a directory that is away, in a repository inside", 0 !== 1 |
| K51 | W: the leftover's own path is asked after, not its `.git` | JD, "given a worktree an earlier dispatch", each route, "that is a directory nobody can search": git no longer knows the worktree |
| K52 | W: a merged card's removal spares nothing | SD, "the removal of a merged card's directories": the listing lacks the worktree |
| K53 | W: there is no second reading | JL, "a volume mounted inside": "once git was asked about a repository there: the file on the volume is gone" |
| K54 | W: K46's change, for a maker | JD, "given a worktree outside every scratch directory": the workspace is refused |
| K55 | W: a card's removal compares no devices | JL, the same test: "the removal of the card's directories took the file on the volume" |
| K56 | W: a listed path that names the repository's own git directory is taken | SD, "a checkout whose git directory lies outside": "a .git naming the repository itself where it has a worktree", 0 !== 1 |
| K57 | W: a listed path of any repository is taken | the same test: "a .git of a worktree of another repository where the repository has one", 0 !== 1 |
| K58 | W: a checkout of the repository git does not list there is taken | the same test: "a copy of a worktree of the repository", 0 !== 1 |
| K59 | W: a card's removal looks for a volume first | SD, "the removal of a card's directories settles": the removal fails |
| K60 | L: the limit is answered before the removal | SE, the three tests "given a maker stopped at a usage limit": admission closed with no removal ended, 0 where 1 is expected |
| K61 | L: a removal that keeps something fails the dispatch's settling | the same, where the removal fails and where the label keeps the directory: admission never closed |
| K62 | L: a failed read of the labels does | the same, where the read of the labels fails: admission never closed |
| K63 | W: a make passes over no older registration | SD, "given a registration older than the make": the path has eight digits, not nine |
| K64 | W: it compares the path as git spells it | SD, "given a registration older than the make": the same, for the case in another letter case |
| K65 | W: it leaves the directory it passes over | SD, "given a registration older than the make": the directory passed over is still there |
| K66 | W: a judge's or an escalation's guard has the exception as before | `test/workspace.test.mjs`, "given an unreadable worktree a person made": the judge's worktree is gone |
| K67 | W: a maker's guard has it as before | `test/workspace.test.mjs`, "given an unreadable worktree a person made": the maker's is gone |
| K68 | W: the directory being replaced is compared by the path handed in | `test/workspace.test.mjs`, "given an unreadable worktree a person made": the maker's is gone, with the root through a link |
| K69 | W: a make compares the path under the base as handed in | SD, "given a registration older than the make": the same, for the root handed through a link |
| K70 | A: a waiting settle is handed the outcome before the removal | SE, "a settle of a judge's dispatch that waits": the directory is still there |
| K71 | A: what the labels showed is kept for one answer of L2's | SE, "a second attempt in one run": one directory is kept, not two |
| K72 | A: a routed role's directory is left | SE, "the role a card's escalation is routed to": the directory is there |
| K73 | L: a pull's turn lasts while any claim is held | SE, "while a maker's scratch directory is being removed": the second pull never answered |
| K74 | W: a path still in use is not passed over | SD, "given two dispatches whose ids share their first digits": the second make gets the first one's path |
| K75 | W: the record is asked about the path as handed in | SD, "L1 retains a dispatch's scratch directory while": "an entry naming the directory by its real path", 0 !== 1 |
| K76 | W: a make looks for the path in use as handed in | SD, "given two dispatches whose ids share their first digits": the same, with the root handed through a link |
| K77 | W: a name is held though its dispatch's removal has ended | SD, "for each role the config names": 23 bytes, "once an earlier directory was cleared"; and SD, "a scratch directory's name goes to no other dispatch": "its own removal, whole", the name is still held |
| K78 | W: a name is free though its dispatch's removal has not ended | SD, "a scratch directory's name goes to no other dispatch": "another process, while its dispatch runs", step 1, the name went to the next dispatch |
| K79 | W: a make does not ask the record | SD, "a scratch directory's name goes to no other dispatch": "once an unsettled entry kept it", step 2, the same; and SD, "once Rigger starts again" |
| K80 | W: a record nothing can read holds no name | SD, "a scratch directory's name goes to no other dispatch": "once a record nothing can read kept it", step 2, the same |
| K81 | W: a removal's end is marked at the path and not for the dispatch | SD, "a scratch directory's name goes to no other dispatch": "once its scratch base was moved behind a link and back", step 2, the name is still held |
| K82 | W: a make asks the record for the path alone | SD, "a scratch directory's name goes to no other dispatch": "once a sign naming its dispatch alone kept it", step 2, the name went to the next dispatch |
| K83 | A: the make is handed no state directory | SE, "L3's activity and L3's loop each give": the name is `0a1b2c3d`, which the record names |
| K84 | L: the make is handed no state directory | the same test and words, for the loop |
| K85 | W: as K77 | `test/judge-dispatch.test.mjs`, "scratch directories the escalation label kept go": the maker's name has nine digits |
| K86 | A: a judge is not remembered before its removal | SE, "a no-clock run remembers a judge as its command settles": 0 remembered at the removal, and not 1 |
| K87 | `src/scheduling/lane.mjs`: a merge refused for a person to clear removes the card's directories | `test/refused-merge.test.mjs`, "a scratch directory kept for the escalation label stays": the kept file was gone after refusal 1 |

### The defect each other added test is for

The mutations name the defect for most tests of SD, SE, JL and `test/once.test.mjs`. For the other
added or retitled tests, this is the defect each is written to catch. No mutation was run for these.

| Test | Defect |
|---|---|
| SD, "given a worktree an earlier dispatch left where the file system will not resolve it" | one unreadable leftover refuses every later dispatch |
| SD, "a worktree of the repository in the scratch directory whose .git names another worktree of it" | removing one worktree unregisters, unlocks or deletes another |
| `test/workspace.test.mjs`, "given an unreadable worktree a person made" | the exception for an unreadable leftover lets a replacement delete a person's worktree |
| SD, "a link or a file put at the scratch path" | the removal follows a link and deletes what it leads to, or takes for its own what it did not make |
| `test/role-dispatch.test.mjs`, the makes before the adapter is asked, and where no base exists | the adapter is handed a directory that is not there |
| the same, "L1 records under the card the scratch directory it made for each dispatch" | two dispatches share a path, or the event lacks the role |
| the same, a link at the base, or a base that cannot be searched | L1 makes a directory through a link, or reports the wrong refusal |
| the same, "a refused workspace.made or workspace.failed" | a dispatch starts with its make unrecorded |
| the same, a worktree that cannot be resolved, one whose directory is gone, a base inside a worktree, a `.git` above it, an ancestor that cannot be read | L1 makes a directory inside someone's checkout, or refuses over a worktree that is gone |
| `test/judge-dispatch.test.mjs`, "for each judge" | L3 hands L1 a path other than the base, or the make comes after the start |
| `test/maker-decisions.test.mjs`, "given a maker's second attempt" | a second attempt sees the first one's files |
| `test/environment-retry.test.mjs` and `test/verbs-judges.test.mjs`, a base that cannot be searched | a host fault costs the card its judge for good |

### Changes that keep every behaviour

Each added or retitled test stays green under one of these, so it does not fix that fact. The receipts of the
mode and of every wording for SD, JD, `environment-retry`, `judge-dispatch` and `once` were taken at
`c4638a51`, those for SE at `066d8004`, those for JL at `a62bd3d0` or `d2b67994`, and
those for `test/role-dispatch.test.mjs` at `ef1e9aa3`. The others were taken at `7be1f688` or `26476599`, whose copies of those test files are the head's.

| Fact changed | Tests, all green |
|---|---|
| the mode of the directory L1 makes, 0700 in place of the umask's | SD 32, SE 19, the two tests of JD, `test/role-dispatch.test.mjs` 102, and the new or retitled test of `environment-retry`, `judge-dispatch`, `maker-decisions`, `once` and JL |
| how the failure of a make words the role and the card | SD 32, `test/role-dispatch.test.mjs` 102, `test/verbs-judges.test.mjs` 3, and the retitled test of `environment-retry` |
| how the reason for the escalation label is worded | SD 32 |
| how the reason for a mounted volume is worded | JL, "a volume mounted inside" |
| how the refusal over a worktree L1 cannot resolve is worded | `test/workspace.test.mjs`, "given an unreadable worktree a person made" |
| how the refusal of a lock is worded | SD 32 |
| how an unanswered issue is worded | SE, "L2 reads a card's labels anew" |

### `proof:diff`

It reports no verdict at the base for every test of SD, SE and, since round five, `test/judge-dispatch.test.mjs`,
because each file imports what this change adds. "once prints what a dispatch left" had no verdict there either: it threw rather than
failed an assertion. The new test of JL fails an assertion at the base, so the report says it proves
its claim. At the head all of them pass.

## Runs

### After #2000, #2089 and #2104 merged

All at `732a5745`, one file at a time on this Mac.

- **Files of the deterministic tier**, none failed: `activities` 25, `dispatch-activities` 25,
  `scratch-ends` 19, `scratch-directory` 32, `whole-table-settlement` 59, `descendant-tracker` 116,
  `network-boundary` 15, `judge-dispatch` 171, `merge-activity` 11, `sign-refusal` 173.
- **Host files**, none failed: `card-workflow-host` 132, `merge-activity-host` 6,
  `dispatch-activities-host` 15, `activities-host` 4, `judge-leftovers` 61, `worktrees` 68,
  `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `loop-host` 7, `run` 27,
  `hold-close-verbs` 44, `printable-closer-verbs` 18, `provider-codex-host` 3, `dispatch` 51,
  `exit-cleanup` 116, `process-adapter` 107, `process-fixtures` 17, `never-stop` 505, `kill-recorded`
  80, `process-table` 7.
- **The commit hook** ran 8,247 tests, and none failed. The whole tier runs in the push that carries
  this entry.
- **`npm run preflight -- 2007`** reported all seven steps passed. `npm run budget:package` counts 14,688
  lines against 14,740.

### After #2083 and #2071 merged

- **Host files at `a6e2e06d`**, one at a time on this Mac, none failed: `judge-leftovers` 61, `worktrees`
  68, `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 15,
  `card-workflow-host` 114, `activities-host` 4, `merge-activity-host` 6, `loop-host` 7, `run` 27,
  `hold-close-verbs` 44, `printable-closer-verbs` 18, `provider-codex-host` 3.
- **The commit hooks** ran 9,855 tests at `066d8004` and 5,792 at `a6e2e06d`, and none failed. The whole tier runs in the push that carries
  this entry.
- **`npm run preflight -- 2007`** exited 0 at `a6e2e06d`.

### After round five

- **Host files at `c4638a51`**, one at a time on this Mac, none failed: `judge-leftovers` 61, `worktrees`
  68, `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 15,
  `card-workflow-host` 100, `activities-host` 4, `merge-activity-host` 6, `loop-host` 7, `run` 27,
  `hold-close-verbs` 44, `printable-closer-verbs` 18, `provider-codex-host` 3.
- **The commit hooks** ran 7,600 tests at `cb2bc479`, the merge of #1664, and 7,225 at `c4638a51`, and none failed.
  The second first refused a `git worktree` call that a test of this card made for itself, and it goes
  through the fixture now.
- **`npm run preflight -- 2007`** exited 0 at `c4638a51`.

### After round four

- **Host files at `5f460239`**, one at a time on this Mac, none failed: `judge-leftovers` 61, `worktrees`
  68, `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 15,
  `card-workflow-host` 100, `activities-host` 4, `merge-activity-host` 6, `loop-host` 7, `run` 27,
  `hold-close-verbs` 44, `printable-closer-verbs` 18, `provider-codex-host` 3.
- **The commit hook** ran 7,110 tests at `7e9eded7` and the 30 of SD at `5f460239`, and none failed. Its first run
  failed one, in `test/maker-git.test.mjs`, as said above. The whole tier ran in the push of
  `262a6142`, 9,728 tests, and none failed.
- **`npm run preflight -- 2007`** exited 0 at `5f460239`.

### After #2042 and #1919 merged

- **The files either merge meets**, none failed: `scratch-ends` 17, `pull-turns` 33, `claims` 28,
  `network-boundary` 15.
- **Host files at `5fe746f9`**, one at a time on this Mac, none failed: `judge-dispatch-host` 6, `once-host`
  8, `escalation-once-host` 4, `escalation-directory-host` 15, `escalation-loop-host` 35,
  `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 15, `card-workflow-host` 100,
  `activities-host` 4, `merge-activity-host` 6, `loop-host` 7, `run` 27, `hold-close-verbs` 44,
  `printable-closer-verbs` 18, `worktrees` 68, `judge-leftovers` 61, `provider-codex-host` 3.
- **The commit hooks** ran 5,277 tests at `d3f8bedf`, 5,581 at `58d6f70a` and 9,727 at `5fe746f9`, and none
  failed. The whole tier ran in the push of `cb5fb1e8`, 9,727 tests, and none failed.
- **`npm run preflight -- 2007`** exited 0 at `5fe746f9`.

### After #2067 merged

- **Host files at `dbc88986`**, one at a time on this Mac, none failed: `dispatch-activities-host` 15,
  `card-workflow-host` 94, `activities-host` 4, `merge-activity-host` 6, `once-host` 8, `loop-host` 7,
  `in-process-fixtures-host` 23. The other host files listed below do not reach what the merge or its
  resolution changed.
- **The commit hook** ran 7,714 tests at `dbc88986`, and none failed. The whole tier ran in the push of
  `e9a542df`, 9,215 tests, and none failed.
- **`npm run preflight -- 2007`** exited 0 at `dbc88986`.

### After round three

- **Host files at `a62bd3d0`**, one at a time on this Mac, none failed: `judge-leftovers` 61, `worktrees`
  68, `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 10,
  `loop-host` 7, `run` 27, `hold-close-verbs` 44, `printable-closer-verbs` 18, `provider-codex-host` 3.
- **The commit hook** ran 7,048 tests at `26b6efc0`, and none failed. The whole tier ran in the push of `84aece53`,
  9,205 tests, and none failed.
- **`npm run preflight -- 2007`** exited 0 at `a62bd3d0`. The budget there is 14,183 production lines of
  14,740.

### After #2005 merged

- **Host files at `4f54c987`**, one at a time on this Mac, none failed: `judge-leftovers` 61, `worktrees`
  68, `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 10,
  `loop-host` 7, `run` 27, `hold-close-verbs` 44, `printable-closer-verbs` 18, `provider-codex-host` 3.
- **By file there**, none failed: `scratch-ends` 13, `usage-limit` and `network-boundary`.
- **The whole tier** ran in the push of `9e301c04`, 9,202 tests, and none failed.
- **`npm run preflight -- 2007`** exited 0 at `4f54c987`. The budget there is 14,174 production lines of
  14,740. The change to `ARCHITECTURE.md` is the revised card's text word for word.

### After round two

- **Host files at `d2b67994`**, one at a time on this Mac, none failed: `judge-leftovers` 61, `worktrees`
  68, `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 10,
  `loop-host` 7, `run` 27, `hold-close-verbs` 44, `printable-closer-verbs` 18, `provider-codex-host` 3.
- **The whole tier** ran in the push of `7796960a`, 9,053 tests, and none failed.
- **`npm run preflight -- 2007`** exited 0 at `d2b67994`. The budget there is 14,071 production lines of
  14,740. The change to `ARCHITECTURE.md` was still the card's text word for word.

### After round one

- **The whole tier** ran in the commit hook at `ec89a48b`, 6,714 tests, and at `26476599`, 6,715. None
  failed. It runs again in the push.
- **Host files at `26476599`**, one at a time on this Mac, none failed: `worktrees` 68, `judge-leftovers`
  61, `judge-dispatch-host` 6, `once-host` 8, `escalation-once-host` 4, `escalation-directory-host` 15,
  `escalation-loop-host` 35, `maker-dispatch` 12, `restart-kill` 23, `dispatch-activities-host` 10,
  `loop-host` 7, `hold-close-verbs` 44, `printable-closer-verbs` 18, `run` 27, `provider-codex-host` 3.
- **After `main` with #1993 was merged in, at `7be1f688`**, the hook ran 5,336 tests, none failed. These host
  files were green again: `judge-leftovers` 61, `once-host` 8, `loop-host` 7, `run` 27, `restart-kill` 23,
  `escalation-once-host` 4, `escalation-loop-host` 35, `maker-dispatch` 12 and `dispatch-activities-host`
  10. `npm run preflight -- 2007` exited 0 there.
- **`workspace.test.mjs` failed once on the way**, on the git calls it counts ("6 !== 5"), and passed
  once its two counts said six.
- **Static checks** report nothing: the matrix, the reviewed git and network sites, and the budget, at
  14,004 production lines of 14,740 at `7be1f688`. The change to `ARCHITECTURE.md` is the card's text word for word.
- **At `dd44d932`, before the findings**, 11 host files were green on a second Mac: `judge-leftovers` 61,
  `worktrees` 68, `once-host` 8, `escalation-once-host` 4, `escalation-loop-host` 35, `maker-dispatch` 12,
  `restart-kill` 23, `provider-codex-host` 3, `run` 27, `exit-cleanup` 116 and
  `in-process-fixtures-host` 22.

What follows was measured before round one.

### The deterministic tier and the static checks

- **The whole tier** ran in the hook of each push: 8,632 tests at `5e273e59` and at `ff741d28`, none
  failed. It runs again in the push that carries this entry.
- **By file at the merge of `main` with #2012 and #2003**, none failed: `scratch-directory` 21,
  `scratch-ends` 10, `network-boundary` 15, `judge-directory` 136, `maker-git` 34, `git-environment` 19
  and `gh-guard-reach` 3.
- **`npm run preflight -- 2007`** at `5e273e59` failed one step, `added-timer`: six retitled tests of
  `test/role-dispatch.test.mjs` armed git's real bounds. They run git under a manual clock since
  `aeacf67d`, and it exited 0 at `7d27aa20`.
- **Static checks**: `npm run matrix:check`, the package budget, spec-style, references, paths, ids, words
  and headers report nothing. The change to `ARCHITECTURE.md` is the card's text word for word.
### Host files

Each ran by itself on a second Mac. **At `5e273e59`, 42 files ran and 40 were green.** The two others
failed because of this change, on what their tests expected, and `aeacf67d` corrected both:

| File | At `5e273e59` | Rerun at `7d27aa20` |
|---|---|---|
| `maker-dispatch` | 1 of 12 failed: it named the old path | 12, none failed |
| `restart-kill` | 3 of 23 failed: it lists every event of a maker, and the removal adds four | 23, none failed |

The 40 green files: `activities-host`, `call-events`, `card-workflow-host`,
`check-host-declarations-host`, `config-pin-readers`, `demo`, `directory-census`, `dispatch`,
`dispatch-activities-host`, `escalation-directory-host`, `escalation-loop-host`,
`escalation-once-host`, `event-sink`, `exit-cleanup`, `guard-probe-kill`, `hold-close-verbs`,
`in-process-fixtures-host`, `init`, `judge-dispatch-host`, `judge-leftovers`, `kill-recorded`,
`listing-stand-in`, `loop-host`, `loop-pull-host`, `loop-world-host`, `never-stop`, `once-host`,
`package`, `path-spelling`, `printable-closer-verbs`, `process-adapter`, `process-fixtures`,
`provider-codex-host`, `record-commit`, `restart-concurrency`, `run`, `stand-in-agent`,
`step-restart-kill`, `verb-forge-kill` and `worktrees`.

An earlier run, at `dd644aec`, failed 5 tests in `printable-closer-verbs`, `provider-codex-host` and
`worktrees`, which expected the old path or L1's old exports. `9e01d209` corrected them.

**At `d7f9559f`, with #2012 merged in**, 11 affected files ran one at a time on this Mac: `judge-leftovers`
61, `worktrees` 68, `once-host` 8, `escalation-once-host` 4, `escalation-loop-host` 35, `maker-dispatch`
12, `restart-kill` 23, `printable-closer-verbs` 18, `dispatch-activities-host` 10, `loop-host` 7 and
`hold-close-verbs` 44. Ten were green at once.

`worktrees` failed 1 of 68, "unlocking a locked registration whose directory is gone", and passed all 68
when run again alone. L0 had refused the unlock because a live process looked like a `git worktree add`
of the test's `rigger-1`. That #2012 test reads this Mac's real process table, and other suites ran
beside it. The process was not identified, so a neighbour's add is the likely cause, not a shown one.

**Not run**: the live files, which start real agent sessions.
