ABOUTME: Card 2012: Rigger clears an interrupted `git worktree add`'s lock only once no such add can be at work. What each acceptance item rests on, the runs, the receipts and the limits.

# #2012: an interrupted add's lock goes only once the add is dead

Kind `change`, built by hand by a Claude engineer, so its judge is Codex. No path it changes needs the owner's marker.

Built against acceptance digest `25ac6e17bbd6a2f039ab4c1ac02d6df45a3cce804f7aaa31bff5f8bea5cf88af`, 17 items.

## What changed

- `src/substrate/process.mjs`: `commandLines` reads the command line of every process of the user's with one `ps`, through the bounded read
  the file already has. A row it cannot read, or a table without Rigger's own process, is a failed read. `commandName` reads one
  process's own command name the same way.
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
| 2, 3, 4 | ws, the same four starts under a topic holding U+1FAE9, each then recovering once the add has ended | a name `ps` prints another way hides a live add |
| 3 | ws, a git at a path holding a space, its command name read and then unreadable | such a git is not recognised |
| 2 | ws, live add started from another linked worktree, naming the directory through a symbolic link | the add is looked for only by its working directory or whole path |
| 3 | ws, an option between `git` and `worktree` | the add is recognised only as `git worktree` |
| 4 | ws, the workspace path is a symbolic link to a directory of another name | only the name git lists is compared |
| 5 | ws, three shells working in the directory, whose arguments speak of the add by `git`, `/usr/bin/git` and a git at a path holding a space | any process that names the add, or works there, counts as one |
| 6 | ws, non-ASCII repository path, directory there; the same, gone | the name does not read back, so the lock stays for ever |
| 7 | ws, the read of the processes fails | an unread table counts as an empty one |
| 8 | ws, the add ends between the read and the unlock; the lock goes as git is asked to remove it | a lock that has gone fails the attempt |
| 9 | jd, a judge's directory and an escalation role's: live add, and failed read | a directory unlocked with no check |
| 9 | ws, a merged card's workspace under a topic holding U+1FAE9: live add | the same as items 2 to 4 |
| 9 | ws, a merged card's workspace, judge's `main` and escalation role's `main`: live add, and failed read with the directory there and gone | the removal unlocks with no check |
| 10 | wt, three host tests: a workspace, one under a topic holding U+1FAE9, and a judge's `main` | an add that outlives the killed engine undoes the workspace made after it |
| 11 | ws, directory there, any other reason; ws, a person locks it again between the read and the unlock | a person's lock is removed |
| 12 | ws, branch checked out in another worktree, fresh and continuing | a fresh attempt closes admission |
| 13 | ws, that folder gone, entry not locked, fresh and continuing | an entry the next prune clears refuses the card |
| 14 | ws, that folder gone, entry locked by a person, fresh and continuing | a worktree on an unplugged disk is taken for a gone one |
| 15 | "Existing test lines that change", below | |
| 16 | `npm run matrix:check`, "Runs", below | |
| 17 | `git diff --name-only`, "Runs", below | |

`test/maker-git.test.mjs` holds one more: the table of names and command lines under "The first round", below. It is the deterministic test the host tests' declaration names (`D29` rule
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

## The first round

Both judges, at `516d75fc`, found two faults in the guard, and the reviewer the second again in a test helper.

1. **A live add's lock was removed.** A name was compared with what `ps` prints wherever Unicode calls each of its characters a letter, mark,
   number, punctuation or symbol. The `ps` of macOS 27.2.1 prints U+1FAE9 as `^AM-zM-i`, so the name was not found.
2. **Recovery stopped.** A shell that only mentions `/usr/bin/git worktree add` counted as git, because text holding spaces could come before `/git`.
3. `hidingOtherAdds` in `test/process-fixtures.mjs` had the second fault, and hid such a shell's row.

The class of the first is that what `ps` prints for a character is the host's choice. No list of characters settles it, so L0 now relies on printable
ASCII alone, and where either name holds anything else every live `git worktree add` counts. The class of the second is that a command line
alone does not say where the program's own name ends. Where text holding a space comes before `/git`, L0 now asks `ps` for that process's own
command name, and one it cannot read counts as git. The architect ruled both, and the PM put the text on the card. No acceptance item changed.

For the third, the helper now imports L0's own pattern for a command that is surely an add, so the two cannot drift. A line L0 would ask more
about stays shown. A fault in that pattern cannot hide a test's own add, because a row that holds the name of one of the file's directories is
always shown.

**Search for other instances.** `rg -n -F 'worktree add(?:' src test scripts` finds the two patterns in `src/substrate/worktrees.mjs` and no other.
`rg -n '\\p\{' src test/process-fixtures.mjs` finds no use of a Unicode category to judge what `ps` prints.

### Names and command lines

`test/maker-git.test.mjs` runs `unlock` over real worktrees and this table of process rows. Each name is tried with each row that fits it. It failed
over the first round's source.

| Directory name | Row | Lock |
|---|---|---|
| `rigger-44`, `two words`, all ASCII punctuation but `/`, `"` and `:`, `a\\012b` | an add of that name, in either letter case | stays |
| the same | an add of `../rigger-5` or of `main` | goes |
| holding U+1FAE9, e and o with accents composed, e with a combining accent, U+212A (Kelvin sign), Japanese, U+200B, U+2028, tab, DEL, U+00A0 | an add of `rigger-^AM-zM-i-44` or of `main` | stays |
| a symbolic link and its target, both ASCII | an add of either name | stays |
| the same, where only one of the two is ASCII | an add of `main` | stays |
| any | no add, only the rows of the second table marked "not" | goes |

| Row | Counts as |
|---|---|
| `git`, `GIT` or `/usr/bin/git`, then `worktree add` | git |
| the same with `-c` options, an empty argument, or U+2028 in an option | git |
| `/Applications/My Tools/git`, own name the same; the same with `-c a=/b/git` | git |
| `/My Tools/git`, own name `git-2.54`; `/Applications/My Tools/git`, own name unreadable | git |
| `/bin/sh -c` mentioning `git`, `/usr/bin/git` or `/My Tools/git -c a=b`, then `worktree add` | not git |
| `/srv/git repos/sh -c /usr/bin/git worktree add` | not git |
| `-zsh -c x/git worktree add`, `node /x/git worktree add` | not git |
| another user's `git worktree add`, whose uid is `0` or `-2` | not the user's |
| the same with uid `-2` where Rigger runs as that user | git |
| `git worktree remove`, `git worktree lock add`, `git commit -m worktree adds`, `gitk worktree add` | not an add |

### Two faults the revision's own checks found

- **A process of the user `nobody` stopped every recovery.** `ps` on macOS prints a uid as a signed number, so that of `nobody` is `-2`, and L0
  failed the whole read on such a row. It loses no work, but no interrupted lock would ever have been cleared on such a host. This host ran no such
  process. Another did, and at `ec8655b1` five tests of `test/worktrees.test.mjs` failed there. L0 now reads a signed uid as the number
  Node gives for the same user. The table's `-2` row failed first, and so did an add by that user where Rigger runs as it.
- **A test of mine proved nothing.** The test of a git at a path holding a space passed over two mutants made to break it. It started
  `/usr/bin/git` through a link, and that program starts the real git under another path, so the row held no space. The test now links to
  the real git, and `heldWorktreeAdd` checks the row begins with the path given. In the same test, the attempt that cannot read command names once named
  another process than the held add. I did not establish which it was; with no names, any row that speaks of an add counts. The test now asks there only that
  the attempt is refused for a live process and the lock stays.

### Trying to defeat it

These ran against the real `/bin/ps` on macOS 27.2.1, with a shell given git's name and arguments as the live row, outside the test table:

- 54 cases of `unlock` on a throwaway repository gave the right answer. 24 were names: among them ligatures, a joined emoji, U+0085, escape,
  newline, U+202E, private-use characters, doubled, leading and trailing spaces, quotes, `-dash`, `$(x)` and `^AM-zM-i` itself. 12 were
  spellings of git: relative paths, and directories holding a space, a tab, a newline, U+2003 or U+1FAE9. 18 were shells and paths
  that only mention git.
- `U+212A` came out right there only because this `ps` prints it as itself. The code then folded a name before checking it, and U+212A folds to
  `k`. The table's row for it failed first, and the check now reads the name as given.
- One row for every code point but NUL and the surrogates, 1,112,063 of them, each beside `git`, `worktree add` and a plain name: `ps` printed
  the text around the character whole in every case. The four that my script miscounted held the `@` it split on. Only 275,642 were printed as themselves.
- 133 byte strings that are not valid UTF-8, just before a plain name: the name stayed readable after each.

What still goes unseen follows from the card's rule, which compares the last name. A person's own `git worktree add .` from inside the
card's directory, or an add through a link whose last name differs from both, does not hold the name. Rigger's own add always gives the whole path.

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
- Where a name holds a character outside printable ASCII, any live `git worktree add` of the user's delays the attempt. The PM has widened the
  card's limit to say so.
- A process not git whose own name ends in a part that holds `git`, and whose arguments then read as `/git worktree add`, counts as git.
- Not run: Linux, whose `ps` may show git otherwise, and the host files that start live Claude or Codex sessions.

## Runs

At commit `69037a5b`, on `main` at `c3b1be49`, on macOS 27.2.1 with git 2.54.0. Then `main` was merged in, at `1616fb65`,
with one conflict, in `test/judge-directory.test.mjs`: `main` hands the fixture's clone its agent files, and this branch adds the line above it, so both
stay. The merge changes no line of the three source files, `test/workspace.test.mjs` or `test/worktrees.test.mjs`. It brings lines of `main`'s own into
`test/judge-directory.test.mjs` and `test/maker-git.test.mjs`, so their receipts and `proof:diff` below are from `1616fb65`. Nothing after it
changes a file outside this entry.

- `npm run preflight -- 2012` exits 0. It includes `lands-in`, `matrix` and `added-timer`, each passed.
- `npm run budget:package`: 13626 production lines, against a budget of 13980.
- The full deterministic tier, in the hook that pushed `69037a5b`: 8,604 tests, 8,602 passed, 0 failed, 2 todo. At the merge commit the pre-commit hook ran 8,646, with 8,644 passed, 0 failed, 2 todo. It runs again in the hook that pushes this
  entry. CI's `fast` and macOS smoke passed at `69037a5b`.
- Preflight failed first at `ec8655b1`, on the test described under "Two faults the revision's own checks found".
- I have no clean run of the whole tier at the base: I edited the source while that run was going in the same worktree. The base runs of
  `proof:diff` below show every older test of the four files passing over the base's source.

Host tests, by `npm run test:host`, each run at `69037a5b`, on two other hosts of macOS 27.2.1 with nothing failing but what is named:

| Host | Files | Tests | Passed | Failed |
|---|---|---|---|---|
| the one with a process of `nobody` | all 28 | 810 | 810 | 0 |
| a second, first half | the first 14 | 277 | 277 | 0 |
| the same, second half | the last 14 | 533 | 532 | 1 |
| the same, that file alone | `dispatch-activities-host` | 10 | 10 | 0 |

The one failure was "W2 while prepared: the maker wrote after the Service closed the cancelled run". #2020 describes that fault and is on `main`
after this branch's base. This change does not touch that path.

The first 14 files are `worktrees`, `escalation-directory-host`, `escalation-once-host`, `escalation-loop-host`, `judge-leftovers`, `restart-kill`,
`step-restart-kill`, `restart-concurrency`, `loop-host`, `loop-world-host`, `loop-pull-host`, `once-host`, `process-table` and `directory-census`. The last 14 are
`process-adapter`, `host-contract`, `process-fixtures`, `in-process-fixtures-host`, `maker-dispatch`, `exit-cleanup`, `kill-recorded`,
`dispatch-activities-host`, `read-deadline`, `stand-in-agent`, `call-events`, `run`, `dispatch` and `package`.

At the merge commit, `worktrees` ran again on the machine this was made on: 68 tests, 68 passed.

### `npm run proof:diff`

It runs each test file of this branch over the base's source and over the head's.

| File | Tests | New and proved | No verdict at the base | Pass at both |
|---|---|---|---|---|
| `test/workspace.test.mjs` | 307 | 22 | 8 | 277 |
| `test/judge-directory.test.mjs` | 136 | 4 | 0 | 132 |
| `test/maker-git.test.mjs` | 34 | 1 | 0 | 33 |
| `test/worktrees.test.mjs` | 68 | 3 | 0 | 65 |

Eight added tests fail at the base with the error the card reports, not with an assertion, so the tool gives them no verdict there: the
fresh workspaces of items 1, 5 and 6 (directory there) and 8, with git's refusal to remove a locked worktree; the two fresh attempts of
items 12 and 14, with admission's closing; and the continuing attempt of item 13, with the refusal it no longer meets.

Four added tests pass at the base: items 6 (directory gone), 11 (another reason), 13 (fresh) and 14 (continuing). Each guards the new code
instead, and a receipt below kills each.

## Receipts

`npm run mutation:receipt`, each at the head it names. A killed one shows the named tests catch that fault. A survived one shows its tests do not depend
on a fact none of them fixes: the wording at the end of a failure message they read. Between them the four survived receipts ran all 42 added
tests. The tests that end in a workspace, and the six about a branch elsewhere, read no failure message of `unlock`, and I found no fact they
read that nothing fixes.

### path-dropped: killed

L0 looks only for the name git lists.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern symbolic link to a directory of another name
anchor found 1, expected 1
-        adding = await queued(() => addAtWork([path, held.at], host));
+        adding = await queued(() => addAtWork([held.at], host));
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a live git worktree add of card 44's workspace path, where that path is a symbolic link to a directory of another name, an attempt at card 44 fails and leaves the lock and the files as they were
    the attempt made a workspace
```

### listed-dropped: killed

L0 looks only for the name Rigger was given.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-        adding = await queued(() => addAtWork([path, held.at], host));
+        adding = await queued(() => addAtWork([path], host));
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: git worktree add target
```

### separator-add: killed

An add with U+2028 before `worktree` is not recognised.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-export const WORKTREE_ADD = /^(?:[^ ]*\/)?git(?: -.*)? worktree add(?: |$)/is;
+export const WORKTREE_ADD = /^(?:[^ ]*\/)?git(?: -.*)? worktree add(?: |$)/i;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: "git -c user.name=a b worktree add ../rigger-44"
```

### separator-row: killed

A row holding U+2028 is one L0 cannot read.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/process.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-    const row = /^\s*(\d+)\s+(-?\d+) (.*)$/s.exec(line);
+    const row = /^\s*(\d+)\s+(-?\d+) (.*)$/.exec(line);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 533f7554a1ffd900, restored 533f7554a1ffd900, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    "git -c user.name=a b worktree add ../rigger-44"
```

### guard-off: killed

L0 removes the lock whatever adds are live.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern live git worktree add of card 44|live git worktree add of a merged
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 13 run, 0 failed; mutant 13 run, 13 failed; restored 13 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a live git worktree add of card 44's workspace path on rigger-44, started from the repository and locked with the reason git worktree add writes, an attempt at card 44 leaves the lock in place
    the attempt made a workspace
failed (assertion): given a live git worktree add of card 44's workspace, started from another linked worktree of the repository and naming the directory through a symbolic link, an attempt at card 44 fails and leaves the lock, the directory and its files as they were
    the attempt made a workspace
failed (assertion): given a live git worktree add of card 44's workspace whose command line has an option between git and worktree, an attempt at card 44 fails and leaves the lock
    the attempt made a workspace
failed (assertion): given a live git worktree add of card 44's workspace path, where that path is a symbolic link to a directory of another name, an attempt at card 44 fails and leaves the lock and the files as they were
    the attempt made a workspace
failed (assertion): given a live git worktree add of card 44's workspace by a git whose path holds a space, an attempt at card 44 fails and leaves the lock, whether or not the process's own command name can be read
    the attempt made a workspace
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case repository, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case linked, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case option, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case link, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a live git worktree add of a merged card's workspace, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
failed (assertion): given a live git worktree add of a merged card's workspace under a topic ps prints another way, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
failed (assertion): given a live git worktree add of a merged card's judge's main, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
failed (assertion): given a live git worktree add of a merged card's escalation role's main, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
```

### guard-off-judge: killed

The same.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/judge-directory.test.mjs
name pattern live git worktree add
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a live git worktree add of the main of the directory for judge reviewer, started from the repository, L1 fails naming the directory and leaves the lock, the directory and its files as they were
    L1 made the judge's directory
failed (assertion): given a live git worktree add of the main of the directory for escalation role reviewer, started from the repository, L1 fails naming the directory and leaves the lock, the directory and its files as they were
    L1 made the judge's directory
```

### guard-off-det: killed

The same.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: "git worktree add --quiet --detach rigger-44"
```

### option: killed

An option between `git` and `worktree` hides the add.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern option between git
anchor found 1, expected 1
-    if (WORKTREE_ADD.test(line)) return pid;
-    if (!PERHAPS_WORKTREE_ADD.test(line)) continue;
+    if (!/git worktree add/.test(line)) continue;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a live git worktree add of card 44's workspace whose command line has an option between git and worktree, an attempt at card 44 fails and leaves the lock
    the attempt made a workspace
```

### signed-uid: killed

A row whose uid is negative is one L0 cannot read.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/process.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-    const row = /^\s*(\d+)\s+(-?\d+) (.*)$/s.exec(line);
+    const row = /^\s*(\d+)\s+(\d+) (.*)$/s.exec(line);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 533f7554a1ffd900, restored 533f7554a1ffd900, git status ''
failed (not an assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    <tmp>/rigger-suite.ma228F/rigger-worktree-lock-ABv4z5/rigger-44 is locked by `git worktree add`, and L0 could not read whether one is still at work, so it leaves the lock in place: the process table held a row L0 cannot read
```

### unsigned-uid: killed

A negative uid is not the one Node gives for the same user.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/process.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-    return { pid: Number(row[1]), uid: Number(row[2]) >>> 0, line: row[3] };
+    return { pid: Number(row[1]), uid: Number(row[2]), line: row[3] };
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 533f7554a1ffd900, restored 533f7554a1ffd900, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection.
```

### any-user: killed

Another user's add counts.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/process.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-  return rows.filter(({ uid }) => uid === host.uid());
+  return rows;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 533f7554a1ffd900, restored 533f7554a1ffd900, git status ''
failed (not an assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    <tmp>/rigger-suite.3AhNLc/rigger-worktree-lock-jQVLXT/rigger-44 is locked by `git worktree add`, and process <pid> is a live one that may be making it, so L0 leaves the lock in place
```

### path-mentioned: killed

Text holding a space before `/git` counts as git, the fault of the first round.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern a shell working in it
anchor found 1, expected 1
-export const WORKTREE_ADD = /^(?:[^ ]*\/)?git(?: -.*)? worktree add(?: |$)/is;
+export const WORKTREE_ADD = /^(?:.*\/)?git(?: -.*)? worktree add(?: |$)/is;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and a shell working in it whose command line names a git worktree add of it, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.Nsdaib/rigger-process-PnZAgM/worktrees/rigger-44: <tmp>/rigger-suite.Nsdaib/rigger-process-PnZAgM/worktrees/rigger-44 is locked by `git worktree add`, and process <pid> i
```

### path-mentioned-det: killed

The same.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-export const WORKTREE_ADD = /^(?:[^ ]*\/)?git(?: -.*)? worktree add(?: |$)/is;
+export const WORKTREE_ADD = /^(?:.*\/)?git(?: -.*)? worktree add(?: |$)/is;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (not an assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    <tmp>/rigger-suite.Lo2ri9/rigger-worktree-lock-lmpodW/rigger-44 is locked by `git worktree add`, and process <pid> is a live one that may be making it, so L0 leaves the lock in place
```

### name-unasked: killed

Such a line counts as git whatever the process is.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern a shell working in it
anchor found 1, expected 1
-    if (name === '' || /git[^/]*$/i.test(name)) return pid;
+    return pid;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and a shell working in it whose command line names a git worktree add of it, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.Id8urz/rigger-process-b64eZt/worktrees/rigger-44: <tmp>/rigger-suite.Id8urz/rigger-process-b64eZt/worktrees/rigger-44 is locked by `git worktree add`, and process <pid>
```

### spaced-missed: killed

Such a line never counts as git.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern git whose path holds a space
anchor found 1, expected 1
-    if (!PERHAPS_WORKTREE_ADD.test(line)) continue;
+    continue;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a live git worktree add of card 44's workspace by a git whose path holds a space, an attempt at card 44 fails and leaves the lock, whether or not the process's own command name can be read
    the attempt made a workspace
```

### unread-name: killed

A command name that cannot be read counts as another program.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern git whose path holds a space
anchor found 1, expected 1
-    const name = await commandName(pid, host).catch(() => '');
+    const name = await commandName(pid, host).catch(() => 'sh');
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a live git worktree add of card 44's workspace by a git whose path holds a space, an attempt at card 44 fails and leaves the lock, whether or not the process's own command name can be read
    the attempt made a workspace
```

### empty-name: killed

A process with no command name counts as another program.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-    if (name === '' || /git[^/]*$/i.test(name)) return pid;
+    if (/git[^/]*$/i.test(name)) return pid;
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: {"line":"/Applications/My Tools/git worktree add rigger-44"}
```

### unicode-trusted: killed

`ps` is relied on for every character Unicode calls printable, the fault of the first round.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern ps prints another way
anchor found 1, expected 1
-const PLAIN = /^[ -~]+$/;
+const PLAIN = /^[\p{L}\p{M}\p{N}\p{P}\p{S} ]+$/u;
tests: unmutated 5 run, 0 failed; mutant 5 run, 5 failed; restored 5 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case repository, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case linked, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case option, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case link, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace
    the attempt made a workspace
failed (assertion): given a live git worktree add of a merged card's workspace under a topic ps prints another way, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were
    Missing expected rejection.
```

### unicode-trusted-host: killed

The same.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/worktrees.test.mjs
name pattern is killed while
anchor found 1, expected 1
-const PLAIN = /^[ -~]+$/;
+const PLAIN = /^[\p{L}\p{M}\p{N}\p{P}\p{S} ]+$/u;
tests: unmutated 3 run, 0 failed; mutant 3 run, 1 failed; restored 3 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): an engine making a card's workspace under a topic ps prints another way is killed while its git worktree add checks out: attempts fail while that add lives, and once one succeeds, nothing the add still does takes an edit, the directory or its registration away
    Missing expected rejection.
```

### one-name-plain: killed

One printable name is enough to compare by.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-  const named = (line) => names.some((name) => !PLAIN.test(name) || line.toLowerCase().includes(name.toLowerCase()));
+  const named = (line) => names.some((name) => names.every((each) => !PLAIN.test(each)) || line.toLowerCase().includes(name.toLowerCase()));
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: git worktree add main
```

### folded-first: killed

A name is folded before it is checked, so U+212A passes for `k`.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-  const names = paths.map((path) => basename(path));
+  const names = paths.map((path) => basename(path).toLowerCase());
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
    Missing expected rejection: ["rigger-K44","git worktree add --quiet --detach rigger-^AM-zM-i-44"]
```

### read-failure: killed

A failed read counts as an empty process table.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern read of the processes that fails
anchor found 1, expected 1
-  for (const { pid, line } of await commandLines(host)) {
+  for (const { pid, line } of await commandLines(host).catch(() => [])) {
tests: unmutated 7 run, 0 failed; mutant 7 run, 7 failed; restored 7 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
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
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/judge-directory.test.mjs
name pattern read of the processes that fails
anchor found 1, expected 1
-  for (const { pid, line } of await commandLines(host)) {
+  for (const { pid, line } of await commandLines(host).catch(() => [])) {
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given the main of the directory for judge reviewer locked with Rigger's own reason initializing, and a read of the processes that fails, L1 fails naming the directory and leaves the lock
    L1 made the judge's directory
failed (assertion): given the main of the directory for escalation role reviewer locked with Rigger's own reason initializing, and a read of the processes that fails, L1 fails naming the directory and leaves the lock
    L1 made the judge's directory
```

### reread: killed

L0 does not look at the lock again after the read.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern locks card 44.s workspace again
anchor found 1, expected 1
-      if (await lockAt() === undefined) return;
+
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): given a person who locks card 44's workspace again between the read of the processes and the unlock, an attempt at card 44 fails naming the path and the reason, and leaves their lock
    the attempt made a workspace
```

### tolerance: killed

A lock gone as git removes it fails the attempt.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern lock that goes as git|ends between the read
anchor found 1, expected 1
-      if (result.exit !== 0 && await lockAt() !== undefined) throw failed(git, result, timeout);
+      if (result.exit !== 0) throw failed(git, result, timeout);
tests: unmutated 2 run, 0 failed; mutant 2 run, 1 failed; restored 2 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (not an assertion): given a lock that goes as git is asked to remove it, an attempt at card 44 does not fail for the missing lock
    L1 could not make card #44's workspace at <tmp>/rigger-suite.xHX9mH/rigger-process-jNfiyD/worktrees/rigger-44: `git worktree unlock <tmp>/rigger-suite.xHX9mH/rigger-process-jNfiyD/worktrees/rigger-44` exited 128: fatal: '<tmp>/rig
```

### ends-between: killed

L0 neither looks again nor allows for a lock that has gone.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern ends between the read
anchor found 1, expected 1
-      if (await lockAt() === undefined) return;
-      if (result.exit !== 0 && await lockAt() !== undefined) throw failed(git, result, timeout);
+      if (result.exit !== 0) throw failed(git, result, timeout);
tests: unmutated 1 run, 0 failed; mutant 1 run, 1 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (not an assertion): given a git worktree add that ends between the read of the processes and the unlock, and so takes its own lock with it, an attempt at card 44 does not fail for the missing lock
    L1 could not make card #44's workspace at <tmp>/rigger-suite.V2mJbY/rigger-process-Ba6Qhb/worktrees/rigger-44: `git worktree unlock <tmp>/rigger-suite.V2mJbY/rigger-process-Ba6Qhb/worktrees/rigger-44` exited 128: fatal: '<tmp>/rig
```

### no-unlock: killed

L1 never asks for the unlock while the directory is there.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern no live git worktree add|a shell working|any other reason
anchor found 1, expected 1
-  await unlockedIfAdding(adapter, path, branch);
tests: unmutated 8 run, 0 failed; mutant 8 run, 3 failed; restored 8 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and no live git worktree add, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.5iBcxN/rigger-process-niwPdQ/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.5iBcxN/rigger-process-niwPdQ/worktrees/rigger-44` exited 128: fatal: ca
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and a shell working in it whose command line names a git worktree add of it, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.5iBcxN/rigger-process-F8744E/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.5iBcxN/rigger-process-F8744E/worktrees/rigger-44` exited 128: fatal: ca
failed (not an assertion): given a repository path holding a non-ASCII character, and card 44's workspace locked with the reason git worktree add writes, its directory there, and no live git worktree add, an attempt at card 44 makes a fresh workspace
    L1 could not make card #44's workspace at <tmp>/rigger-suite.5iBcxN/rigger-process-nvow9T/dépôt^/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.5iBcxN/rigger-process-nvow9T/dépôt^/worktrees/rigger-44` exited
```

### fresh-elsewhere: killed

A fresh attempt does not look for the branch elsewhere.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/execution/workspace.mjs  test test/workspace.test.mjs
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
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/execution/workspace.mjs  test test/workspace.test.mjs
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
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/execution/workspace.mjs  test test/workspace.test.mjs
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
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern no live git worktree add
anchor found 1, expected 1
-      if (await lockAt() === undefined) return;
+      if (await lockAt() !== null) return;
tests: unmutated 3 run, 0 failed; mutant 3 run, 3 failed; restored 3 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (not an assertion): given card 44's own workspace locked with the reason git worktree add writes, and no live git worktree add, an attempt at card 44 makes a fresh workspace there
    L1 could not make card #44's workspace at <tmp>/rigger-suite.ySyLIn/rigger-process-0qSOA1/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.ySyLIn/rigger-process-0qSOA1/worktrees/rigger-44` exited 128: fatal: ca
failed (not an assertion): given a repository path holding a non-ASCII character, and card 44's workspace locked with the reason git worktree add writes, its directory there, and no live git worktree add, an attempt at card 44 makes a fresh workspace
    L1 could not make card #44's workspace at <tmp>/rigger-suite.ySyLIn/rigger-process-GtfZfX/dépôt^/worktrees/rigger-44: `git worktree remove --force <tmp>/rigger-suite.ySyLIn/rigger-process-GtfZfX/dépôt^/worktrees/rigger-44` exited
failed (not an assertion): given a repository path holding a non-ASCII character, and card 44's workspace locked with the reason git worktree add writes, its directory gone, and no live git worktree add, an attempt at card 44 makes a fresh workspace
    L1 could not make card #44's workspace at <tmp>/rigger-suite.ySyLIn/rigger-process-5povkd/dépôt^/worktrees/rigger-44: `git worktree add --quiet --no-track -B rigger-44 <tmp>/rigger-suite.ySyLIn/rigger-process-5povkd/dépôt^/worktre
```

### prunable-off: killed

An entry whose folder is gone still counts.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/execution/workspace.mjs  test test/workspace.test.mjs
name pattern whose entry is not locked
anchor found 1, expected 1
-      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));
+      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && nearestReal(each.at, () => {}) !== nearestReal(path));
tests: unmutated 2 run, 0 failed; mutant 2 run, 2 failed; restored 2 run, 0 failed
source hash before 06392bb1aa32908d, restored 06392bb1aa32908d, git status ''
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry is not locked, a fresh attempt at card 42 makes the workspace
    L1 could not make card #42's workspace at <tmp>/rigger-suite.xmq9ms/rigger-process-NBWQ76/worktrees/rigger-42: rigger-42 is checked out at <tmp>/rigger-suite.xmq9ms/rigger-process-NBWQ76/elsewhere, not <tmp>/rigger-suite.xmq9ms/ri
failed (not an assertion): given card 42's branch in another worktree whose folder is gone and whose entry is not locked, a continuing attempt at card 42 makes the workspace
    L1 could not make card #42's workspace at <tmp>/rigger-suite.xmq9ms/rigger-process-871MpQ/worktrees/rigger-42: rigger-42 is checked out at <tmp>/rigger-suite.xmq9ms/rigger-process-871MpQ/elsewhere, not <tmp>/rigger-suite.xmq9ms/ri
```

### prunable-lock: killed

A person's locked entry whose folder is gone is passed over.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/execution/workspace.mjs  test test/workspace.test.mjs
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
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/workspace.test.mjs
name pattern live git worktree add of (card 44|a merged)|no live git worktree add|a shell working|read of the processes|lock that goes as git|ends between the read|locks card 44.s workspace again|its directory there, locked with any other|branch checked out in another|branch in another
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 34 run, 0 failed; mutant 34 run, 0 failed; restored 34 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
```

### survive-jd: survived

The same.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/judge-directory.test.mjs
name pattern live git worktree add|read of the processes that fails
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 4 run, 0 failed; mutant 4 run, 0 failed; restored 4 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
```

### survive-mg: survived

The same.

```text
head 1616fb65c5aa5309b9ad0aec60ca149e88241803  source src/substrate/worktrees.mjs  test test/maker-git.test.mjs
name pattern worktree lock git
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 1 run, 0 failed; mutant 1 run, 0 failed; restored 1 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
```

### host-guard-off: killed

The same.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/worktrees.test.mjs
name pattern is killed while
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (false) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
tests: unmutated 3 run, 0 failed; mutant 3 run, 3 failed; restored 3 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
failed (assertion): an engine making a card's workspace is killed while its git worktree add checks out: attempts fail while that add lives, and once one succeeds, nothing the add still does takes an edit, the directory or its registration away
    Missing expected rejection.
failed (assertion): an engine making a card's workspace under a topic ps prints another way is killed while its git worktree add checks out: attempts fail while that add lives, and once one succeeds, nothing the add still does takes an edit, the directory or its registration away
    Missing expected rejection.
failed (assertion): an engine making a judge's main is killed while its git worktree add checks out: attempts fail while that add lives, and once one succeeds, nothing the add still does takes an edit, the directory or its registration away
    Missing expected rejection.
```

### survive-host: survived

The same.

```text
head 69037a5b6cdd836ae120cbf129ca01904806cf1b  source src/substrate/worktrees.mjs  test test/worktrees.test.mjs
name pattern is killed while
anchor found 1, expected 1
-      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
+      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, and the lock stays where it is`);
tests: unmutated 3 run, 0 failed; mutant 3 run, 0 failed; restored 3 run, 0 failed
source hash before 28fb61bd17fab91e, restored 28fb61bd17fab91e, git status ''
```
