ABOUTME: Card 2012: Rigger clears an interrupted `git worktree add`'s lock only once no such add can be at work. What each acceptance item rests on, the runs, the receipts and the limits.

# #2012: an interrupted add's lock goes only once the add is dead

Kind `change`, built by hand by a Claude engineer, so its judge is Codex. No path it changes needs the owner's marker.

Built against acceptance digest `25ac6e17bbd6a2f039ab4c1ac02d6df45a3cce804f7aaa31bff5f8bea5cf88af`, 17 items.

## What changed

- `src/substrate/process.mjs`: `commandLines` reads the command line of every process of the user's with one `ps`, through the bounded read
  the file already has. A row it cannot read, or a table without Rigger's own process, is a failed read.
- `src/substrate/worktrees.mjs`: `unlock` holds the whole guard, so no caller can skip it. It refuses any reason but `initializing`, reads
  the processes in the one git queue, refuses where a live `git worktree add` could be making the directory, looks at the lock again, and
  only then asks git. A lock that has gone by then is no failure.
- `src/execution/workspace.mjs`: a workspace whose directory is there is unlocked too, just before its removal. The check for the branch in
  another worktree runs there for fresh and continuing attempts, and passes over an entry whose folder is gone and that nobody locked.

## Where each acceptance item is proved

Titles are shortened. "ws" is `test/workspace.test.mjs`, "jd" `test/judge-directory.test.mjs`, "wt" `test/worktrees.test.mjs`.

| Item | Test | The defect it catches |
|---|---|---|
| 1 | ws, own workspace locked, no live add: fresh workspace | the lock left by an interrupted add blocks every later attempt |
| 2 | ws, live add started from the repository | the lock is removed under a live add |
| 2 | ws, live add started from another linked worktree, naming the directory through a symbolic link | the add is looked for only by its working directory or whole path |
| 3 | ws, an option between `git` and `worktree` | the add is recognised only as `git worktree` |
| 4 | ws, the workspace path is a symbolic link to a directory of another name | only the name git lists is compared |
| 5 | ws, a shell working in the directory, whose own arguments speak of the add | any process that names the add, or works there, counts as one |
| 6 | ws, non-ASCII repository path, directory there; the same, gone | the name does not read back, so the lock stays for ever |
| 7 | ws, the read of the processes fails | an unread table counts as an empty one |
| 8 | ws, the add ends between the read and the unlock; the lock goes as git is asked to remove it | a lock that has gone fails the attempt |
| 9 | jd, a judge's directory and an escalation role's: live add, and failed read | a directory unlocked with no check |
| 9 | ws, a merged card's workspace, judge's `main` and escalation role's `main`: live add, and failed read with the directory there and gone | the removal unlocks with no check |
| 10 | wt, two host tests, a workspace and a judge's `main` | an add that outlives the killed engine undoes the workspace made after it |
| 11 | ws, directory there, any other reason; ws, a person locks it again between the read and the unlock | a person's lock is removed |
| 12 | ws, branch checked out in another worktree, fresh and continuing | a fresh attempt closes admission |
| 13 | ws, that folder gone, entry not locked, fresh and continuing | an entry the next prune clears refuses the card |
| 14 | ws, that folder gone, entry locked by a person, fresh and continuing | a worktree on an unplugged disk is taken for a gone one |
| 15 | "Existing test lines that change", below | |
| 16 | `npm run matrix:check`, "Runs", below | |
| 17 | `git diff --name-only`, "Runs", below | |

`test/maker-git.test.mjs` holds one more: given a process table by hand, `unlock` refuses for each spelling of a live add and for either name
of a linked path, and unlocks where the rows only resemble one. It is the deterministic test the host tests' declaration names (`D29` rule
11), and catches a match on the wrong rows.

## Existing test lines that change

- ws, "given a live worktree at card 44's workspace path on rigger-44 ...": the pinned test the card names. It now holds a real
  `git worktree add` partway, and its name says so. It still checks that the attempt leaves the lock in place, and now also that it fails
  naming the path and the live process, and that nothing in the directory changed.
- wt, "unlocking a locked registration whose directory is gone leaves it listed with no lock" and "the recognition, the top-level question
  and the unlock never run at once with another git call ...": each now locks with the reason `initializing`, since `unlock` refuses a
  lock with no reason. Every assertion stays, so the first still checks that the entry stays listed without its lock, and the second that
  no two git calls overlap.
- `test/network-boundary.test.mjs`: the inventory entries of source lines this card changes. No check changes.

## Rows hidden from two test files

`npm test` runs files side by side, and others add worktrees named `main` and `head`. While the suite ran, 7 of 1,323 reads of this host's
real process table showed another file's add naming `main` or `head`, and 9 one naming `rigger-42`. Each would have made a test here fail
for no fault. `hidingOtherAdds` in `test/process-fixtures.mjs` therefore hides from the tests of ws and jd each row that is a
`git worktree add` and does not hold the name of one of the file's own temporary directories. It acts only where a test file calls it,
touches only that one read, and leaves every other row alone. The host tests read the real table.

It first dropped any row that spoke of a `git worktree add`. That took out the test process itself when it was started with a test's name
as an argument, and the read then failed, as it should. The rule now matches only a command that is `git worktree add`.

## Added tests arm no real timer

ws and jd are on `D30`'s conversion list, and rule 2 exempts only their older tests from arming real timers. CI's added-timer step refused
the first push for the bounds L0 arms on each git call. The added tests now run L0's git calls through `controlGitHost`, the manual clock
other tests already use. Git and `ps` stay real.

## The row of the process table that stopped the check

A host test failed once, in a receipt's restored run: "the process table held a row L0 cannot read". `ps` prints U+2028 and U+2029 as
themselves, and a dot in a JavaScript pattern stops at them, so one process with such an argument, of any user's, would have kept every
interrupted lock in place. Another suite on this host starts such processes. I started `/bin/sleep` with each of these in its name and read
`ps -ww -o pid=,ruid=,command=` back, on macOS 27.2.1:

| Character | As `ps` prints it | Row read before the fix |
|---|---|---|
| U+2028, U+2029 | itself | no |
| newline | `\012` | yes |
| carriage return, vertical tab, form feed | `^M`, `^K`, `^L` | yes |
| U+0085 | `M^E` | yes |

`test/maker-git.test.mjs` holds the row now. It failed first, and the receipts `separator-row` and `separator-add` show both patterns need it.

## Limits

- The card's "Limits to accept" all stand. The likeliest: an unrelated live add whose command line holds the same last name makes Rigger
  leave the lock, which costs time and never work.
- A merged card's workspace whose folder is gone, and which git holds locked on another branch, was unlocked before. L1 now leaves it, and
  the card waits out of Done, since the guard's first condition is that the branch is the card's own.
- No test shows that the process read waits its turn in the git queue. Without that wait an add of the engine's own for another card could be
  taken for the one that left the lock, which delays an attempt and loses nothing.
- What a caller does with a refused unlock was read from the code, not run, for a judge's dispatch and an escalation role's: a judge's
  directory waits for the next invocation, and an escalation role's goes to the owner at its second failure.
- Not run: Linux, whose `ps` may show git otherwise, and the host files that start live Claude or Codex sessions.

## Runs

At commit `0d4e5b9a`, on `main` at `c3b1be49`, on macOS 27.2.1 with git 2.54.0. Nothing after it changes a file outside this entry.

- `npm run preflight -- 2012` exits 0. It includes `lands-in`, `matrix` and `added-timer`, each passed.
- `npm run budget:package`: 13406 production lines, against a budget of 13980.
- The full deterministic tier ran at the first push, `55f65a6a`: 8,598 tests, 8,596 passed, 0 failed, 2 todo. It runs again in the hook that
  pushes this entry, and in CI's `fast`.
- I have no clean run of the whole tier at the base: I edited the source while that run was going in the same worktree. The base runs of
  `proof:diff` below show every older test of the four files passing over the base's source.

Host files, one at a time with `npm run test:host -- <file>`:

```text
worktrees exit=0 tests 67 pass 67 fail 0 skipped 0 todo 0 load=22.98
escalation-directory-host exit=0 tests 15 pass 15 fail 0 skipped 0 todo 0 load=21.21
escalation-once-host exit=0 tests 4 pass 4 fail 0 skipped 0 todo 0 load=19.57
escalation-loop-host exit=0 tests 35 pass 35 fail 0 skipped 0 todo 0 load=16.56
judge-leftovers exit=0 tests 59 pass 59 fail 0 skipped 0 todo 0 load=13.05
restart-kill exit=0 tests 23 pass 23 fail 0 skipped 0 todo 0 load=9.54
step-restart-kill exit=0 tests 1 pass 1 fail 0 skipped 0 todo 0 load=9.02
restart-concurrency exit=0 tests 7 pass 7 fail 0 skipped 0 todo 0 load=8.04
loop-host exit=0 tests 7 pass 7 fail 0 skipped 0 todo 0 load=7.34
loop-world-host exit=0 tests 7 pass 7 fail 0 skipped 0 todo 0 load=6.91
loop-pull-host exit=0 tests 7 pass 7 fail 0 skipped 0 todo 0 load=5.79
once-host exit=0 tests 8 pass 8 fail 0 skipped 0 todo 0 load=5.59
process-table exit=0 tests 2 pass 2 fail 0 skipped 0 todo 0 load=5.59
process-adapter exit=0 tests 107 pass 107 fail 0 skipped 0 todo 0 load=4.11
host-contract exit=0 tests 13 pass 13 fail 0 skipped 0 todo 0 load=4.11
process-fixtures exit=0 tests 17 pass 17 fail 0 skipped 0 todo 0 load=4.02
in-process-fixtures-host exit=0 tests 22 pass 22 fail 0 skipped 0 todo 0 load=4.04
maker-dispatch exit=0 tests 12 pass 12 fail 0 skipped 0 todo 0 load=3.80
exit-cleanup exit=0 tests 116 pass 116 fail 0 skipped 0 todo 0 load=3.85
kill-recorded exit=0 tests 80 pass 80 fail 0 skipped 0 todo 0 load=3.52
dispatch-activities-host exit=0 tests 10 pass 10 fail 0 skipped 0 todo 0 load=35.59
read-deadline exit=0 tests 7 pass 7 fail 0 skipped 0 todo 0 load=34.59
stand-in-agent exit=0 tests 23 pass 23 fail 0 skipped 0 todo 0 load=34.70
call-events exit=0 tests 26 pass 26 fail 0 skipped 0 todo 0 load=31.23
run exit=0 tests 23 pass 23 fail 0 skipped 0 todo 0 load=15.90
dispatch exit=0 tests 51 pass 51 fail 0 skipped 0 todo 0 load=19.33
package exit=0 tests 26 pass 26 fail 0 skipped 0 todo 0 load=23.88
directory-census exit=0 tests 34 pass 34 fail 0 skipped 0 todo 0 load=21.16
```

### `npm run proof:diff`

It runs each test file of this branch over the base's source and over the head's.

| File | Tests | New and proved | No verdict at the base | Pass at both |
|---|---|---|---|---|
| `test/workspace.test.mjs` | 301 | 13 | 8 | 280 |
| `test/judge-directory.test.mjs` | 136 | 4 | 0 | 132 |
| `test/maker-git.test.mjs` | 34 | 1 | 0 | 33 |
| `test/worktrees.test.mjs` | 67 | 2 | 0 | 65 |

Eight added tests fail at the base with the error the card reports, not with an assertion, so the tool gives them no verdict there: the
fresh workspaces of items 1, 5 and 6 (directory there) and 8, with git's refusal to remove a locked worktree; the two fresh attempts of
items 12 and 14, with admission's closing; and the continuing attempt of item 13, with the refusal it no longer meets.

Seven pass at the base, which removes no lock at all while the workspace's directory is there: items 2 (linked worktree), 3, 4, 6 (directory gone),
11, 13 (fresh) and 14 (continuing). Each guards the new code instead, and a receipt below kills each.

## Receipts

`npm run mutation:receipt`, at `0d4e5b9a`. A killed one shows the named tests catch that fault. A survived one shows its tests do not depend
on a fact none of them fixes: the wording at the end of a failure message they read. Between them the four survived receipts ran all 35 added
tests. The tests that end in a workspace, and the six about a branch elsewhere, read no failure message of `unlock`, and I found no fact they
read that nothing fixes.

### path-dropped: killed

L0 looks only for the name git lists.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern symbolic link to a directory of another name
anchor found 1, expected 1
-      const adding = lines.find(({ line }) => couldBeAdding(line, [path, held.at]));
+      const adding = lines.find(({ line }) => couldBeAdding(line, [held.at]));
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): given a live git worktree add of card 44's workspace path, where that path is a symbolic link to a directory of another name, an attempt at card 44 fails and leaves the lock and the files as they were
    the attempt made a workspace
```

### listed-dropped: killed

L0 looks only for the name Rigger was given.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-      const adding = lines.find(({ line }) => couldBeAdding(line, [path, held.at]));
+      const adding = lines.find(({ line }) => couldBeAdding(line, [path]));
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: git worktree add rigger-44
```

### separator-add: killed

An add with U+2028 before `worktree` is not recognised.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-const WORKTREE_ADD = /^(?:.*\/)?git(?: -.*)? worktree add(?: |$)/s;
+const WORKTREE_ADD = /^(?:.*\/)?git(?: -.*)? worktree add(?: |$)/;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: git -c user.name=a b worktree add ../rigger-44
```

### separator-row: killed

A row holding U+2028 is one L0 cannot read.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/process.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-    const row = /^\s*(\d+)\s+(\d+) (.*)$/s.exec(line);
+    const row = /^\s*(\d+)\s+(\d+) (.*)$/.exec(line);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 8309658b7599d451, restored 8309658b7599d451, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    git -c user.name=a b worktree add ../rigger-44
```

### guard-off: killed

L0 removes the lock whatever adds are live.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern live git worktree add of card 44|live git worktree add of a merged
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 7 run, 0 failed; mutant 7 run, 7 failed; restored 7 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): given a live git worktree add of card 44's workspace path on rigger-44, started from the repository and locked with the reason git worktree add writes, an attempt at card 44 leaves the lock in place
    the attempt made a workspace
failed (assertion): given a live git worktree add of card 44's workspace, started from another linked worktree of the repository and naming the directory through a symbolic link, an attempt at card 44 fails and leaves the lock, the directory and its files as they were
    the attempt made a workspace
failed (assertion): given a live git worktree add of card 44's workspace whose command line has an option between git and worktree, an attempt at card 44 fails and leaves the lock
    the attempt made a workspace
failed (assertion): given a live git worktree add of card 44's workspace path, where that path is a symbolic link to a directory of another name, an attempt at card 44 fails and leaves the lock and the files as they were
    the attempt made a workspace
failed (assertion): given a live git worktree add of a merged card's workspace, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
failed (assertion): given a live git worktree add of a merged card's judge's main, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
failed (assertion): given a live git worktree add of a merged card's escalation role's main, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
```

### guard-off-judge: killed

The same.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/judge-directory.test.mjs
name pattern live git worktree add
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): given a live git worktree add of the main of the directory for judge reviewer, started from the repository, L1 fails naming the directory and leaves the lock, the directory and its files as they were
    L1 made the judge's directory
failed (assertion): given a live git worktree add of the main of the directory for escalation role reviewer, started from the repository, L1 fails naming the directory and leaves the lock, the directory and its files as they were
    L1 made the judge's directory
```

### guard-off-det: killed

The same.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: git worktree add --quiet -B rigger-44 <tmp>/rigger-suite.nuLVQH/rigger-worktree-lock-tOUdPl/rigger-44
```

### option: killed

An option between `git` and `worktree` hides the add.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern option between git
anchor found 1, expected 1
-const WORKTREE_ADD = /^(?:.*\/)?git(?: -.*)? worktree add(?: |$)/s;
+const WORKTREE_ADD = /^(?:.*\/)?git worktree add(?: |$)/s;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): given a live git worktree add of card 44's workspace whose command line has an option between git and worktree, an attempt at card 44 fails and leaves the lock
    the attempt made a workspace
```

### unanchored: killed

Any process whose arguments speak of an add counts as one.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern a shell working in it
anchor found 1, expected 1
-const WORKTREE_ADD = /^(?:.*\/)?git(?: -.*)? worktree add(?: |$)/s;
+const WORKTREE_ADD = /git(?: -.*)? worktree add(?: |$)/s;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and a shell working in it whose command line names a git worktree add of it, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.jOXOut/rigger-process-Lt52Xp/worktrees/rigger-44: <tmp>/rigger-suite.jOXOut/rigger-process-Lt52Xp/worktrees/rigger-44 is locked by `git worktree add`, and process 89796 
```

### read-failure: killed

A failed read counts as an empty process table.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern read of the processes that fails
anchor found 1, expected 1
-        lines = await queued(() => commandLines(host));
+        lines = await queued(() => commandLines(host)).catch(() => []);
tests: unmutated 7 run, 0 failed; mutant 7 run, 7 failed; restored 7 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): given card 44's own workspace locked with the reason git worktree add writes, and a read of the processes that fails, an attempt at card 44 fails and leaves the lock
    the attempt made a workspace
failed (assertion): given a merged card's workspace, its directory there, locked with the reason git worktree add writes, and a read of the processes that fails, the removal of its directories fails and leaves the lock
    Missing expected rejection.
failed (assertion): given a merged card's workspace, its directory gone, locked with the reason git worktree add writes, and a read of the processes that fails, the removal of its directories fails and leaves the lock
    Missing expected rejection.
failed (assertion): given a merged card's judge's main, its directory there, locked with the reason git worktree add writes, and a read of the processes that fails, the removal of its directories fails and leaves the lock
    Missing expected rejection.
failed (assertion): given a merged card's judge's main, its directory gone, locked with the reason git worktree add writes, and a read of the processes that fails, the removal of its directories fails and leaves the lock
    Missing expected rejection.
failed (assertion): given a merged card's escalation role's main, its directory there, locked with the reason git worktree add writes, and a read of the processes that fails, the removal of its directories fails and leaves the lock
    Missing expected rejection.
failed (assertion): given a merged card's escalation role's main, its directory gone, locked with the reason git worktree add writes, and a read of the processes that fails, the removal of its directories fails and leaves the lock
    Missing expected rejection.
```

### read-failure-judge: killed

The same.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/judge-directory.test.mjs
name pattern read of the processes that fails
anchor found 1, expected 1
-        lines = await queued(() => commandLines(host));
+        lines = await queued(() => commandLines(host)).catch(() => []);
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): given the main of the directory for judge reviewer locked with Rigger's own reason initializing, and a read of the processes that fails, L1 fails naming the directory and leaves the lock
    L1 made the judge's directory
failed (assertion): given the main of the directory for escalation role reviewer locked with Rigger's own reason initializing, and a read of the processes that fails, L1 fails naming the directory and leaves the lock
    L1 made the judge's directory
```

### reread: killed

L0 does not look at the lock again after the read.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern locks card 44.s workspace again
anchor found 1, expected 1
-      if (await lockAt() === undefined) return;
+      
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): given a person who locks card 44's workspace again between the read of the processes and the unlock, an attempt at card 44 fails naming the path and the reason, and leaves their lock
    the attempt made a workspace
```

### tolerance: killed

A lock gone as git removes it fails the attempt.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern lock that goes as git|ends between the read
anchor found 1, expected 1
-      if (result.exit !== 0 && await lockAt() !== undefined) throw failed(git, result, timeout);
+      if (result.exit !== 0) throw failed(git, result, timeout);
tests: unmutated 2 run, 0 failed; mutant 2 run, 1 failed; restored 2 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (not an assertion): given a lock that goes as git is asked to remove it, an attempt at card 44 does not fail for the missing lock
    L1 could not make card #44's workspace at <tmp>/rigger-suite.hRMjnR/rigger-process-B62cS7/worktrees/rigger-44: `git worktree unlock <tmp>/rigger-suite.hRMjnR/rigger-process-B62cS7/worktrees/rigger-44` exited 128: fatal: '<tmp>/rig
```

### ends-between: killed

L0 neither looks again nor allows for a lock that has gone.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern ends between the read
anchor found 1, expected 1
-      if (await lockAt() === undefined) return;
-      if (result.exit !== 0 && await lockAt() !== undefined) throw failed(git, result, timeout);
+      if (result.exit !== 0) throw failed(git, result, timeout);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (not an assertion): given a git worktree add that ends between the read of the processes and the unlock, and so takes its own lock with it, an attempt at card 44 does not fail for the missing lock
    L1 could not make card #44's workspace at <tmp>/rigger-suite.F6wgRO/rigger-process-WE3Bde/worktrees/rigger-44: `git worktree unlock <tmp>/rigger-suite.F6wgRO/rigger-process-WE3Bde/worktrees/rigger-44` exited 128: fatal: '<tmp>/rig
```

### no-unlock: killed

L1 never asks for the unlock while the directory is there.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern no live git worktree add|a shell working|any other reason
anchor found 1, expected 1
-  await unlockedIfAdding(adapter, path, branch);
tests: unmutated 8 run, 0 failed; mutant 8 run, 3 failed; restored 8 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and no live git worktree add, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.oFiEgR/rigger-process-Dy3aB2/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.oFiEgR/rigger-process-Dy3aB2/worktrees/rigger-44` exited 128: fatal: ca
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and a shell working in it whose command line names a git worktree add of it, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.oFiEgR/rigger-process-zGHDSt/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.oFiEgR/rigger-process-zGHDSt/worktrees/rigger-44` exited 128: fatal: ca
failed (not an assertion): given a repository path holding a non-ASCII character, and card 44's workspace locked with the reason git worktree add writes, its directory there, and no live git worktree add, an attempt at card 44 makes a fresh workspace
    L1 could not make card #44's workspace at <tmp>/rigger-suite.oFiEgR/rigger-process-F1Tpbq/dépôt^/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.oFiEgR/rigger-process-F1Tpbq/dépôt^/worktrees/rigger-44` exited 
```

### fresh-elsewhere: killed

A fresh attempt does not look for the branch elsewhere.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern branch checked out in another worktree, a|a person locked, a
anchor found 1, expected 1
-      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));
+      const elsewhere = (await adapter.listing()).find((each) => head !== undefined && each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));
tests: unmutated 4 run, 0 failed; mutant 4 run, 2 failed; restored 4 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (not an assertion): given card 42's branch checked out in another worktree, a fresh attempt at card 42 escalates the card, closes no admission, and leaves that worktree alone
    1 failures across the 1 cards this pull claimed
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry a person locked, a fresh attempt at card 42 escalates the card and leaves the entry
    1 failures across the 1 cards this pull claimed
```

### continuing-elsewhere: killed

A continuing attempt does not look for the branch elsewhere.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern branch checked out in another worktree, a|a person locked, a
anchor found 1, expected 1
-      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));
+      const elsewhere = (await adapter.listing()).find((each) => head === undefined && each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));
tests: unmutated 4 run, 0 failed; mutant 4 run, 2 failed; restored 4 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (not an assertion): given card 42's branch checked out in another worktree, a continuing attempt at card 42 escalates the card, closes no admission, and leaves that worktree alone
    1 failures across the 1 cards this pull claimed
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry a person locked, a continuing attempt at card 42 escalates the card and leaves the entry
    1 failures across the 1 cards this pull claimed
```

### reason-unnamed: killed

The failure does not give the reason of the lock.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern its directory there, locked with any other reason
anchor found 1, expected 1
-    throw new Error(`${path} is registered as a worktree on ${on}, locked with the reason ${JSON.stringify(held.locked)}, so L1 leaves its lock in place`);
+    throw new Error(`${path} is registered as a worktree on ${on}, locked, so L1 leaves its lock in place`);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (assertion): given card 44's own workspace, its directory there, locked with any other reason, an attempt at card 44 fails naming the path and the reason, and changes nothing
    The input did not match the regular expression /kept by a person/. Input:
```

### never-unlocked: killed

The check passes and the lock is never removed.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern no live git worktree add
anchor found 1, expected 1
-      if (await lockAt() === undefined) return;
+      if (await lockAt() !== null) return;
tests: unmutated 3 run, 0 failed; mutant 3 run, 3 failed; restored 3 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and no live git worktree add, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.EdAQ71/rigger-process-auVSB6/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.EdAQ71/rigger-process-auVSB6/worktrees/rigger-44` exited 128: fatal: ca
failed (not an assertion): given a repository path holding a non-ASCII character, and card 44's workspace locked with the reason git worktree add writes, its directory there, and no live git worktree add, an attempt at card 44 makes a fresh workspace
    L1 could not make card #44's workspace at <tmp>/rigger-suite.EdAQ71/rigger-process-jJIQKW/dépôt^/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.EdAQ71/rigger-process-jJIQKW/dépôt^/worktrees/rigger-44` exited 
failed (not an assertion): given a repository path holding a non-ASCII character, and card 44's workspace locked with the reason git worktree add writes, its directory gone, and no live git worktree add, an attempt at card 44 makes a fresh workspace
    L1 could not make card #44's workspace at <tmp>/rigger-suite.EdAQ71/rigger-process-WzDTiy/dépôt^/worktrees/rigger-44: `git worktree add --quiet --no-track -B rigger-44 <tmp>/rigger-suite.EdAQ71/rigger-process-WzDTiy/dépôt^/worktre
```

### prunable-off: killed

An entry whose folder is gone still counts.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern whose entry is not locked
anchor found 1, expected 1
-      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));
+      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && nearestReal(each.at, () => {}) !== nearestReal(path));
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry is not locked, a fresh attempt at card 42 makes the workspace
    L1 could not make card #42's workspace at <tmp>/rigger-suite.wb06yM/rigger-process-ofv5DY/worktrees/rigger-42: rigger-42 is checked out at <tmp>/rigger-suite.wb06yM/rigger-process-ofv5DY/elsewhere, not <tmp>/rigger-suite.wb06yM/ri
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry is not locked, a continuing attempt at card 42 makes the workspace
    L1 could not make card #42's workspace at <tmp>/rigger-suite.wb06yM/rigger-process-MvzOYi/worktrees/rigger-42: rigger-42 is checked out at <tmp>/rigger-suite.wb06yM/rigger-process-MvzOYi/elsewhere, not <tmp>/rigger-suite.wb06yM/ri
```

### prunable-lock: killed

A person's locked entry whose folder is gone is passed over.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern whose entry a person locked
anchor found 1, expected 1
-  if (locked !== undefined) return false;
+  
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry a person locked, a fresh attempt at card 42 escalates the card and leaves the entry
    1 failures across the 1 cards this pull claimed
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry a person locked, a continuing attempt at card 42 escalates the card and leaves the entry
    1 failures across the 1 cards this pull claimed
```

### survive-ws: survived

The end of one failure message is reworded.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern live git worktree add of (card 44|a merged)|no live git worktree add|a shell working|read of the processes|lock that goes as git|ends between the read|locks card 44.s workspace again|its directory there, locked with any other|branch checked out in another|branch in another
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 28 run, 0 failed; mutant 28 run, 0 failed; restored 28 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
```

### survive-jd: survived

The same.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/judge-directory.test.mjs
name pattern live git worktree add|read of the processes that fails
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 4 run, 0 failed; mutant 4 run, 0 failed; restored 4 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
```

### survive-mg: survived

The same.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 1 run, 0 failed; mutant 1 run, 0 failed; restored 1 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
```

### host-guard-off: killed

The same.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/worktrees.test.mjs
name pattern is killed while
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
failed (assertion): an engine making a card's workspace is killed while its git worktree add checks out: attempts fail while that add lives, and once one succeeds, nothing the add still does takes an edit, the directory or its registration away
    Missing expected rejection.
failed (assertion): an engine making a judge's main is killed while its git worktree add checks out: attempts fail while that add lives, and once one succeeds, nothing the add still does takes an edit, the directory or its registration away
    Missing expected rejection.
```

### survive-host: survived

The same.

```text
head 0d4e5b9a744a3a42f23dd7e68701c7f451a5e93a  source src/substrate/worktrees.mjs  test test/worktrees.test.mjs
name pattern is killed while
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding.pid} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 2 run, 0 failed; mutant 2 run, 0 failed; restored 2 run, 0 failed
source hash before 31e154f2447c4452, restored 31e154f2447c4452, git status ''
```
