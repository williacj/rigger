<!-- ABOUTME: Records how card 1727 made L1 replace or remove a judge's main and head only where the event record shows L1 made them, and holds the card's evidence. -->
# A judge's directory is replaced or removed only where the record shows L1 made what is there

## What changed and why

A judge can swap the `head` worktree L1 made for one of its own. Until now the next make learned of
that only from `judgeLeft` on the dispatch's `dispatch.end` event. A run ended by SIGKILL writes no
such event, so the next make took the judge's `head` for L1's and cleared it. The removal of a merged
or closed card's directories never asked at all.

L1 now records what it made, when it makes it (`makeDetachedDirectory`, `src/execution/workspace.mjs`):

- `workspace.making`, once the old directory is cleared and before `main` is added. The look at the
  path and the record of the start are one synchronous step, so the event says that nothing was at
  the path and no judge has run there since.
- `workspace.made`, now with `identities`: for each of `main` and `head` a SHA-256 of its own device
  and inode, its `.git` file's device, inode and nanosecond status-change time, and that file's
  bytes. A tree L1 cannot read at that moment gets no digest. It is a digest so that no path a
  `.git` file names enters the record.

Both events hold the directory's real path as `path`, so the next make finds them whatever spelling
of the root it is handed.

The make and the removal share one check, `judgeChecked`, which now asks in a fixed order: a
person's lock anywhere at or inside the directory; any entry other than `main` and `head`;
`R-WORK-21` to `R-WORK-23`; then the record (`shownMade`). The latest of the two events for the
directory's real path decides. After a `workspace.making` the trees are ones an unfinished make left,
so they may go. After a `workspace.made` each tree present must match its digest. A record or tree L1
cannot read is a check it could not make, so a merged card stays where it is until a later pull.

The order matters because a merged card may move to Done past a refusal but not past a person's lock.
When the first entry listed decided the answer, a refusal could hide a lock.

The status-change time is in the digest because a file system may give a re-added worktree the inode
the old one had. `git worktree add` writes the `.git` file anew, so that time moves even then.

`judgeLeft` is still recorded, and leftovers are still named from it. The make no longer reads it.

### Choices a reader may question

- The verb hands L1 its read of the event record, and L1 picks the latest event itself. The
  architect's seventh ruling (issue #1727, comment 7774501770) says so, and replaces steps 1 and 2 of
  "How a restart reads it" in the first, which had the verb hand over the latest identities.
- The make takes its git adapter as an optional argument, `worktrees`, as `judgeSwept` does. The same
  ruling puts it there. The two handles the verb uses neither take it nor pass it on.
- The entries `judgeLeft` holds keep `identity` and `real`. No production code reads those two now.
  The card keeps the sweep test's assertions on them, so they stay.
- A directory made before this change has no digest in the record, so its next make is refused and the
  card escalates (cell C5).

## Tests changed, and why each may be

- Named by the card, "Hand-built trees": the four tests that build a judge's trees by hand, and the
  three that rule 3.3 of `D33` reaches. Each fixture records a start (`startRecorded`,
  `test/judge-record.mjs`); titles, claims and assertions stay.
- Named by the card, "Tests that hand over what was kept": the seven tests that used `kept`. Each is
  handed the `workspace.made` L1's own make recorded before the judge's change, so their directories
  have the real layout, `judges/<topic>/<role>`. The git
  stand-in (`readingAdapter`) answers as git does for what is there, where the judge's `head` is a
  detached, unlocked worktree too, so only the record can refuse.
- Reached by `D33` rule 3.3, found by running the host file at the first commit: "once a judge's
  dispatch left evidence and a file and they were removed …" and "… and failed …" in
  `test/judge-leftovers.test.mjs`. Each makes the directory twice, and the make was handed no record:
  `ℹ tests 56`, `ℹ pass 54`, `ℹ fail 2`, `code: 'WORKSPACE_REFUSED'`. The file's `make` helper now
  hands it. Nothing the tests assert changes.
- The same helper change in `test/judge-directory.test.mjs` and in `mergedRemoval` in
  `test/workspace.test.mjs`, and the first merged-removal test there, for the same reason.
- `test/network-boundary.test.mjs` pins the text of reviewed source lines. Its entries follow the
  lines that moved, and three are added for calls the check now makes through L0. In round 1 the three
  `step` entries and the detached make's declaration follow their new text. The entry for that make's
  adapter line goes, since the line now calls `worktrees`, which the check does not protect; the
  declaration's entry covers the default, `workspaces`. No check changes, and the `R-SAFE-11` claims stay.

Search for another caller that makes or removes a directory without the record:
`grep -rnE 'judgeChecked\(|makeJudgeDirectory\(|judgeDirectoryHandle\(|removeCardDirectories\(' src test --include='*.mjs'`.
In `src/` the two callers are the verb's two handles, and both hand it. In `test/`, the callers that
hand none are in `test/workspace.test.mjs`, `test/loop.test.mjs`, `test/environment-retry.test.mjs`,
`test/escalation-loop-host.test.mjs`, `test/claude-folder-live.test.mjs`, `test/step-engine.mjs` and
`test/mid-dispatch-engine.mjs`. They make a judge's directory once in a root of their own, or remove
directories that hold no judge's trees, or expect a refusal or failure that comes before the record
is asked.

## The evidence run that corrected a fixture

At the first commit, `66662c330c3ac12b8dca530f9fe30b6de4b70753`, three mutants survived. Receipts M4
and M6 change L1's rule on a tree it cannot identify. The fixture (`whileUnreadable`) failed every
look at the tree's `.git` file, so at a removal L0's own worktree check failed first and L1's rule
was never asked. `f389f48d` makes it fail only the read L1 makes for the digest, and both mutants now
die. M13 had been aimed at a test whose first event is a start, which its mutant let pass; it was
aimed again at the earliest `workspace.made`. The same commit has the removal tables assert that the
directory is still there before reading it, so at the base they fail an assertion and not a file
read.

## The timer check that refused the new tests

CI's `fast` job failed at the first push, `bcecd215`, with `npm test` green. The added-timer step
refused 19 new tests, 11 in `test/judge-directory.test.mjs` and 8 in `test/workspace.test.mjs`, and
preflight said the same. Both files are on the conversion list, where `D30` rule 6 bars an added test
from arming a real timer. The tests run real git through L0, whose command deadline arms one. Each
now mocks `setTimeout` (`t.mock.timers.enable`), which `D29` rule 3.5 admits. Git and the file system
stay real, and no assertion changed. This is `85533d1b`, and preflight passes every check there,
`added-timer` included.

## Round 1: what both judges found, and the searches

Both judges asked for revision at `b8922d61`. Neither found that L1 removes something it should not.
Each class, the search of `test/` for it, and what changed:

1. **The SIGKILL cases' counterpart sat on the conversion list** (`D29` rule 11.2).
   `grep -n 'judge-directory.test.mjs ::' test/judge-leftovers.test.mjs` had three hits, the
   declarations this card adds, and now none; every other counterpart in that file is in the sweep's.
   They now name a test in `test/judge-made-trees.test.mjs`, which is on no list: an unchanged
   directory is made again, then the status-change time alone changes and the make is refused. A
   second test there changes each other thing the digest covers alone.
2. **Two local copies of a failed detached `worktree add`.** `grep -rn 'No space left on device'
   test/judge-*.mjs test/workspace.test.mjs` had two hits, one in each file, and now none. Both use
   `gitFailingDetachedAdd` in `test/process-fixtures.mjs`, whose answer git gave and whose comment
   records the command.
3. **Tests that copied the digest, pinned wording or claimed too much.** `grep -n 'treeDigest\|madeNow'
   test/*.mjs` now has no hit: no test knows the digest's form. `grep -n 'not what L1 made there'
   test/*.mjs` had five hits, all in the sweep's file, and now none. `R-FAIL-8` is gone from the two
   tests that did not exercise it. The test of what the events hold now goes on to a make that
   accepts L1's trees and one that refuses a replaced `head`, and the test of a missing digest goes on
   to the refusal and says what it proves.
4. **Preservation looked at only part of an operation.** `grep -n 'snapshot(' test/judge-leftovers-sweep.test.mjs`:
   each of the seven tests now compares what was there before each sweep, exit and refusal with what
   is there after it, both links and both directories included. The later-pull table compares the
   whole directory after its first pull.
5. **The person's-lock rows dropped their unreadable tree.** `grep -n 'unread' test/workspace.test.mjs`:
   the table discarded the field in one place. The read now fails during the pull, the fixture checks
   that it does, and the row asks for no read, since the lock is answered first.

The reviewer's two other findings were the architect's to rule on. Who picks the latest event is as
the branch had it, above. L1 measured 1,426 production lines at `b8922d61` against its row of 1,400
in `ARCHITECTURE.md`, and 1,374 at `3d83405e`. It measures **1,389** at `d93ed61a`, by
`countProductionLines` in `scripts/package-budget.mjs` summed over `src/execution/`. All of it is
code `src/execution/workspace.mjs` repeated: one runner for the three makes' steps (`steps`), one
read that says why it failed (`readOr`), and `nearestReal`, `lstatOrAbsent` and `underOrAt` where
their bodies were written out again. A failed real path in `judgeChecked` can now name the entry
where it named that entry's parent, as the ruling notes.

## Round 2: doubles that answered otherwise than L0

Both judges asked for revision at `2af78b00`, on tests and helpers only, and no line of `src/` changes
in this round. Each finding, the search of `test/` for its class, and what changed:

1. **The setup adapter answered otherwise than L0.** It left the branch out of `fetchMainLine`'s answer,
   took a branch's name for a commit and added into a full directory.
   `git grep -nE 'fetchMainLine:|holdsAfterFetch:|makeDetached:' -- 'test/*.mjs'` hits one definition,
   `inProcessGit` in `test/judge-record.mjs`, which replaces it.
2. **The sweep's read helper left the repository's own worktree off git's list** (the reviewer's F2).
   `git grep -nE 'listing: |listingTrees|registered: async|inProcessWorktrees' -- 'test/*.mjs'` had two
   more instances beside `listingTrees`: the sweep stand-in's `registered`, which answered no worktree
   at all by default, and the hand-built `.git` files of the tests #1704 wrote. `readingAdapter` now
   picks its three reads from the model, the sweep stand-in lists the repository and the judge's trees,
   and the judge's replacement is made through the model.
3. **The exit test's refusal did not come from the record** (F1). The directory's own name held a
   newline, and L0 answers that such a path is no worktree. The newline and tab are now in the name of
   a link the root is configured through. Git's answers pass, and only the record refuses: with
   `shownMade` skipped the test fails (probe `R-exit`).
4. **A second sink refusal in the H6 row.** `git grep -nE 'the record is full|const refusing(Made)? = ' --
   test/workspace.test.mjs` also returned two older copies of it, in "an unrecordable removal event …"
   and "a refused workspace.left record …". All three now use the file's own `refusing`, and no
   assertion changes. The two other inline refusals in that file refuse one path's event or for a time,
   and the one in `test/judge-directory.test.mjs` acts as an event is taken, which `refusing` does not do.
5. **The unreadable tree's error had no source.** `git grep -nE "code: 'E[A-Z]+'" -- 'test/judge-*.mjs'`:
   the two made-up errors, this one and the exit test's `EPIPE`, now hold the message, `errno`, `code`,
   `syscall` and `path` captured from Node, and the comment at each gives the capture. Beyond the
   architect's search, which returned one line, the same pattern finds errors with made-up wording in
   `test/judge-start-source.test.mjs` and `test/judge-start-verb.mjs`. Neither file is this card's.
6. **The identity test compared a path as a string.** `git grep -nE '\bat === |asked !== path' --
   'test/judge-*.mjs'`: no mock decides by a path's spelling now. The identity test tells the file by its
   device and inode; the others read the path in any form Node takes (`pathOf`). The same holds for
   `gitFailingDetachedAdd`, which read its arguments by position and now finds them in any order.

The hand-written `workspace.making` and `workspace.made` events are now written through a real sink
(`recordOf`). Running the sweep's stand-in beside L0 found three canned git answers in #1704's tests that
git does not give there: an unreadable working directory where `.git` is an ordinary file, a gitfile named
by the path asked and not by its real path, and "not a git repository" inside a `.git` directory of mode
000, where L0 starts no git. Two now take the stand-in's default and one names the real path. What the
tests assert does not change.

### A listed path L1 cannot resolve

The truthful list showed that L1 read the real path of every path git lists before it looked at the
directory's entries. A `head` linked to itself has none, so the next make failed as `WORKSPACE_NOT_MADE`
where the base, after a judge's normal end, refuses it. The architect's eighth ruling (issue #1727, comment
7795141093) settles it, and the card's cells U1 to U6 state it.

`judgeChecked` now takes such a path by where it stands, the real path of its nearest parent that resolves,
joined to the rest. `nearestReal` hands it each failed read instead of throwing. The checks then answer in
their order, and where none does, the failed read is thrown as before. Where a person locked such a path, any
refusal keeps a merged card where it is. `present` is not asked of such a path inside the directory, since it
could not answer.

The tests were written first. At `a95839f14054d884dbbc8f295f441a287170430f` with them added, 35 of 51
failed, each because L1 failed where it must refuse, but for one test that named a constant its file does not
import. The ways a judge leaves such a path, in
`test/unresolved-trees.mjs`, are the classes of the ruling's "Other paths in the class". Each is made after an
end that recorded what was left and after one that recorded nothing, and is removed with a merged card's
directories. An escalation directory goes through the same check: with `head` linked to itself, its next make
is refused, and a merged card's removal leaves and names it and passes.

### Open: the same `head`, with a scratch directory beside it

The first removal fails, and the card stays for one more pull, where the judge's role also has a scratch
directory. The scratch removal has its own check, `unregistered`, which stops at any listed path it cannot
resolve, and this card does not change it. Whether cells U1 and U4 cover it is with the architect. The steps,
on real git 2.54.0:

1. Make a repository with one commit on `main`, and clone it, so the clone's `origin` is the first.
2. Through `makeJudgeDirectory`, make card 42's directory for `reviewer` under a root, at the clone's `HEAD`.
3. Through `makeScratch`, make `reviewer`'s scratch directory at base `<root>/scratch/rigger-42`.
4. Delete `head` and put there a symbolic link to its own path. `git worktree list` still names it.
5. Call `removeCardDirectories` for card 42 twice, with the same record.

The first call rejects, with `<root>/scratch/rigger-42/reviewer may lie in or hold the worktree git lists at
<root>/judges/rigger-42/reviewer/head, which L1 could not resolve, so L1 leaves it as it is: ELOOP: too many
symbolic links encountered`. The second passes, since the first pruned the registration, and removes the
scratch directory. Without step 3 the first call passes.

### Every double, beside what it stands for

Lines are in `src/substrate/worktrees.mjs`. "Compared" says how the two were run side by side: the test
"the in-process git answers each request of L1's judge make and check as L0's adapter does on real git"
(`T`) puts 45 requests to both in one order, refusals included, and compares each answer, or each
refusal's message, exit status and standard error.

| Double | Request | L0's answer and refusals | The double's | Compared |
|---|---|---|---|---|
| `inProcessGit` | `topLevel()`, :455 | the real path of the worktree's top | the same | `T` |
| | `fetchMainLine()`, :191 | `{ branch, commit }` | the same | `T` |
| | `holdsAfterFetch(commit)`, :328 | `{ held: true }`; not held, with why, for a branch's name, an abbreviation, capitals, or a commit `origin` lacks | the same | `T`, the last from `not our ref` on, since git words its start by version |
| | `listing()`, :428 | the repository's own worktree first, then linked ones by path, each with path, branch, detachment and lock, gone directories included | the same; no lock | `T` |
| | `isWorktree(path)`, :373 | yes for a linked worktree, through a link to it or moved away; no for nothing there, the repository, a directory above, a plain directory, a `.git` file naming no registration, a link to nothing or to itself, or a newline in the real path | the same | `T` |
| | `makeDetached(path, commit)`, :305 | prunes, adds and writes the `.git` file, with a number where the name is taken, also in an empty directory or through a link; exit 128 for a commit it lacks, a full directory, a file, a worktree, or a link to nothing or to itself | the same | `T` |
| | `remove(path)`, :348 | removes it with what it holds; forgets one whose directory is gone; exit 128 for an unlisted path or the repository | the same; stops the test where another tree stands at a listed path, which no test asks | `T` |
| | `prune()`, :441 | forgets registrations whose directories are gone | the same | `T` |
| | `unlock`, `registration`, `rejectFailedChecks` | not asked: no tree here is locked, and escalation makes run real L0 | throws | none |
| `readingAdapter` | `topLevel()`, `listing()`, `isWorktree(path)` | as above | `inProcessGit`'s own three, and no method that writes | `T` |
| `gitStandIn`, the sweep's | `registered()`, :436 | every worktree's path, the repository's first, gone directories included | the same for the repository and the judge's two trees, with what a test adds | by reading, and `T` for the list it is drawn from |
| | `topLevel()`, :455 | a repository's top; exit 128 `not a git repository` for none, an empty `.git` directory included; `invalid gitfile format` for a `.git` that is no gitfile; `not a git repository: (null)` for one naming nothing; `NOT_STARTED` from the process adapter for a directory it may not enter | the same (`onDisk`) | a throwaway copy of the file put each request of its whole run to real L0 as well: 29 requests, 9 in tests with no handler of their own and 14 a handler passed on, all 23 the same in every field |
| | a test's own rejections of `topLevel()` | as above; a timeout and an exit at :512 and :513, each with `exit` and the whole `stderr` | the same wording and fields | the same run: 3 of the 6 the same; the other three are the failure the test is about, a timeout and two diagnostics that only hold git's plain answer |
| | a test's own rejections of `registered()` | the same two, with the same fields | the same, the exit's line being what git says outside a repository | both caught from L0: message, `exit` and `stderr`, the timeout's with a command in git's place |
| `gitFailingDetachedAdd` | `git worktree add --detach <path>` | in a directory git may not write in: exit 128, `could not create leading directories of '<path>/.git': Permission denied`, nothing left | the same; other calls reach real git | both through L0's `makeDetached`: same message, exit status and standard error |
| `whileUnreadable` | L1's read of a tree's `.git` for its identity, in big integers: `lstatSync`, `statSync`, or `fstatSync` of a descriptor opened there | below a directory of mode 000, Node's `EACCES` for the first two; for a descriptor it cannot read, `EBADF` | the same; every other look at the path succeeds | each caught: same message, `errno`, `code`, `syscall` and, where it has one, `path` |
| `refusing`, both files | `emit(event, fields)` | the real sink throws where it cannot append (`src/observation/sink.mjs`) | throws for the one named event; all else reaches the real sink | by reading |
| the identity test's mocks | `lstatSync`, `statSync`, `fstatSync`, `readFileSync` | Node's answers | Node's own, with one field or the bytes changed for the one file | each row's control: the same make passes unaltered |
| the exit test's mocks | `writeSync(2, …)` | the bytes written; `EPIPE` where the reader has gone | the same | `EPIPE` caught from Node |

Every double in the changed test files that rejects, by
`grep -nE 'Object.assign\(new Error|new Error\(' test/judge-*.mjs` read over those files: `inProcessGit`,
`gitFailed`, `onDisk`, `unsearchable` and the exit test's `EPIPE` carry each own field the real failure
carries, checked by running. `T` compares every field a refusal carries, not a chosen few. `refusing` throws
a plain error where the real sink's failed append throws the file system's; L1 reads only its message and
keeps it as the cause (by reading).

### The comparison test declares no requirement

`T` has no `// proves` line. Its assertions compare a test's double with L0. `R-WORK-20` to `R-WORK-23` say
when Rigger replaces a judge's directory, and `R-WORK-67` what it does with one's leftovers. `T` asks L1
neither. What calls for it is `D16` rule 2: code that carries a copy of an authority's answer, here git's,
ties the copy to the authority with a test that asks it. A `// proves` line names requirements only, so it
cannot name a decision. Leaving the line out needs the card author's admission, which has been asked for.
`T`'s bounded mutations are the thirteen named below.

### Git versions

`T` ran on git 2.54.0. CI's `fast` job last ran 2.56.1, which I could not run here, so this part is from git's
source at the two tags, `builtin/worktree.c`, `worktree.c`, `setup.c` and `upload-pack.c`. The messages `T`
compares are the same in both: `invalid reference: %s`, `'%s' already exists`, `'%s' is not a working tree`,
`'%s' is a main working tree`, and `not our ref %s`, whose start `T` leaves out. One line the sweep's stand-in
gives has changed: a `.git` file that names no repository gets `not a git repository: (null)` from 2.54.0 and
`gitfile does not point to a valid repository: <path>` from 2.56.1. No test compares that line with git, and
each comment names the version. CI is where `T` first meets 2.56.1.

### Runs at `6a004392`

With `6a004392d6fe8383f0c6658a7501b5846a27a0f0` checked out, on macOS arm64 27.2.1. The source change
for a listed path L1 cannot resolve is not in it, so the final commit has its own runs.

- `npm test`: exit 0; `ℹ tests 7006`, `ℹ pass 7004`, `ℹ fail 0`, `ℹ skipped 0`, `ℹ todo 2`.
- `npm run test:host -- test/judge-leftovers.test.mjs`: exit 0; `ℹ tests 56`, `ℹ pass 56`, `ℹ fail 0`.
- `npm run preflight -- 1727`: exit 0, every check passed.
- `npm run proof:diff` for each of the five test files in "Proof reports": exit 0.
- `npm run mutation:receipt`: M1 to M24 and N1 to N20 below are killed again. So is each change in both
  round-2 verdicts that should fail a test.
- Changes that must leave the tests green, and do: the digest in another encoding, the refusal in other
  words, and L1's reads of a tree handed a `Buffer` path. The last failed the identity test before.
- Thirteen changes to `inProcessGit`, each one answer or refusal made unlike L0's (no branch, a branch's
  name taken as a commit, an add into a full directory, no repository in the list and so on), are each
  killed by `T`.

## Runs at round 1's final code commit

Each with `d93ed61a73b1d21ce22292bc009a3c57d4d7cb75` checked out, on macOS arm64 27.2.1, with an empty
`git status --porcelain` before and after:

- `npm test`: `npm-test-exit=0`; `ℹ tests 7005`, `ℹ pass 7003`, `ℹ fail 0`, `ℹ skipped 0`, `ℹ todo 2`.
- `npm run test:host -- test/judge-leftovers.test.mjs`, the one host file this card changes:
  `host-file-exit=0`; `ℹ tests 56`, `ℹ pass 56`, `ℹ fail 0`, `ℹ skipped 0`. The test that runs
  `git worktree remove` then `git worktree add --detach` at one path ran on APFS.
- `npm run test:host`, the whole tier: exit 0; `ℹ tests 3125`, `ℹ pass 3020`, `ℹ fail 0`, `ℹ skipped 105`.
  102 of the skips ask for a live opt-in this run did not give, two need a case-sensitive volume, and
  one wants the `gh` version it knows, which this host does not have.
- `npm run preflight -- 1727`: `preflight-exit=0`, every check passed.

Before round 1 the whole host tier ran once, over `66662c33`'s tree before it was committed:
`ℹ tests 3125`, `ℹ pass 3020`, `ℹ fail 1`, `ℹ skipped 104`. The failure was `test/package.test.mjs`, "a
tarball packed from the head …", which holds only at a committed head.

## Receipts

Each is `npm run mutation:receipt -- --source <file> --anchor <text> --count 1 --replacement <text>
--test <file> --test-name-pattern <pattern> --timeout 600` at `d93ed61a`, base `3d83405e`. Every one
reports `"mutated": true`, `"status": "killed"`, the unmutated and restored runs exiting 0 and the
mutant run exiting 1 with `"timedOut": false`. `--source` is `src/execution/workspace.mjs`, except for
M14 and M15, where it is `src/cli/once.mjs`, and N14, where it is `src/scheduling/loop.mjs`.

M1 is the one the acceptance asks for. `--anchor ':${git.ctimeNs}:' --replacement ':'`,
`--test test/judge-made-trees.test.mjs`, leaves the status-change time out of the digest. It fails
"a judge's directory L1 made is made again while its trees are the ones it recorded, and refused,
naming head …" with `AssertionError [ERR_ASSERTION]: Missing expected rejection.`

| Receipt | What the mutant does | What fails |
|---|---|---|
| M2 | lets a make with no record pass | the refused-makes table: C8, and C3 and C4, whose fixture is handed no read |
| M3 | lets an unreadable record pass | merged removal, R4 record: `L1 removed the directory` |
| M4 | an unreadable identity no longer keeps the card where it is | merged removal, the three R4 identity rows; the later pull, "identity" |
| M5 | an unreadable record no longer keeps the card where it is | merged removal, R4 record |
| M6 | an unreadable identity counts as a changed tree | the same as M4 |
| M7 | a tree with no digest passes where the other has one | merged removal, R3 with one digest missing, both rows |
| M8 | a start no longer vouches for what is there | the unfinished-makes table, H5 and H6 |
| M9 | skips the look at the path before the start | "something at a judge's directory's path …", all 15 rows |
| M10 | skips the first step, a person's lock | the person's-lock table, all 13 rows |
| M11 | a judge's directory is removed under the escalation rule | closed removal, 13 rows |
| M12 | a gone worktree on a branch, locked as by an add, passes | "a gone worktree inside a judge's tree …" |
| M13 | the earliest `workspace.made` decides | "a judge's directory made twice …" |
| M14 | the verb hands the make no record | the SIGKILL host test whose judge left `head` in place |
| M15 | the verb hands the removal no record | "once removes a person-merged card's real worktrees …" |
| M16 | a changed digest passes | both SIGKILL host tests whose judge replaced `head` |
| M17 | the start holds the path as configured | "… each hold the directory's real path as path …" |
| M18 | asks the record about an empty directory | "an absent or empty judge's directory is made …" |
| M19 | a refused `workspace.made` is swallowed | "given a sink that refuses a judge's workspace.made …" |
| M20 | as M8 | "… an unfinished make or clear left before the card moves to Done" |
| M21 | no recorded digest is read | "each judge's directory of a merged or closed card …" |
| M22 | an escalation make is asked the judge's rules | "an escalation directory L1 may replace …" |
| M23 | an escalation removal is asked the judge's rules | the same |
| M24 | skips the step for other entries | "something at a judge's directory's path …", `extra` after a start |
| N1 to N5 | leaves the tree's device, its inode, the `.git` file's device, its inode, or its bytes out of the digest | "a judge's directory is refused, naming head, where … is alone not what L1 recorded", that row |
| N6 | refuses whatever the digests say | the counterpart's unchanged directory |
| N7 | changes `head`'s `.git` file before the refusal, where the judge left no sentinel | "on Rigger's exit L1 writes …", the second directory |
| N8 | the refusal deletes a linked `head` | "L1 names main or head where the judge changed it …" |
| N9 | the sweep deletes a file from a replacement directory | "where the judge's directory is replaced while git is asked …" |
| N10 | gives both trees one digest | "… each hold the directory's real path as path …" |
| N11 | records a digest for an unreadable tree | "… holds no digest for a tree …" |
| N12 | a tree with no digest passes | the same |
| N13 | reads a tree's identity before answering a person's lock | the person's-lock table, the unreadable rows |
| N14 | the card moves to Done before its directories go | "… an unfinished make or clear left before the card moves to Done" |
| N15 | puts the `.git` file's contents in `workspace.made` | as N10 |
| N16 | takes no worktree to lie inside a card's workspace | "… registered two directories deep inside …" (`within`, which now shares its path check) |
| N17 | takes nothing to lie inside a judge's directory | `test/judge-directory.test.mjs` (`judgeChecked`, the same) |
| N18 | compares git's spelling of a path and not its real path | `test/judge-directory.test.mjs` |
| N19 | a changed digest passes | the sweep's file: every test there that expects a refusal from the digest |
| N20 | the earliest `workspace.made` decides | "L1 does not refuse a judge's directory whose trees are the ones the latest make recorded …" |

N6 to N15 are the judges' own probes or the same defect. Seven were also run at `b8922d61`, where the
tests missed them: N7, N8, N9, N12, N13, N14, and M16's change against the test of what the events hold.
Two kinds of probe must leave the tests green: another wording of the refusal, and the digest in
another encoding. Both failed tests at `b8922d61`, and neither does now.

M18, M22, N6 and N18, and one row of M23, fail on the error L1's wrong refusal throws, `L1 could not make …` or
the pull's `AggregateError`, and not on an assertion. The tests do not catch it, since a refusal there
is the defect.

## Proof reports

`npm run proof:diff -- <file> --timeout 1500` at `d93ed61a`, base `3d83405e`, exit 0 for each:

| File | proves | passes at the base | no verdict at the base |
|---|---|---|---|
| `test/judge-directory.test.mjs` | 29 | 61 | 3 |
| `test/workspace.test.mjs` | 29 | 184 | 4 |
| `test/judge-made-trees.test.mjs` | 0 | 0 | 7 |
| `test/judge-leftovers-sweep.test.mjs` | 0 | 32 | 10 |
| `test/judge-leftovers.test.mjs` | 4 | 52 | 0 |

The 17 with no verdict in the made-trees and sweep files cannot run at the base. They get their record
from L1's own make through the new `worktrees` argument. The base's make ignores it and starts real
git, and the deterministic tier refuses the timer that arms. So the proof that each can fail is its
receipt: M1 and N1 to N6 for the first file, N7 to N9, N19 and N20 for the second.

The other seven are parents of tables, whose own failure is only `subtestsFailed`; the rows under them
carry the verdicts. The new tests and rows that pass at the base hold behaviour the base already had
and this card must keep: a directory L1 made is made again or removed, a person's lock holds, an entry
L1 does not make is refused. M8, M10, M12, M13 and M18 to M24 show that those tests can fail.
