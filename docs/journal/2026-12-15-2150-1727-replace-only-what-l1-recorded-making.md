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
  stand-in (`listingTrees`) answers that the trees present are detached, unlocked worktrees, so only
  the record can refuse.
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

## Runs at the final code commit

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
