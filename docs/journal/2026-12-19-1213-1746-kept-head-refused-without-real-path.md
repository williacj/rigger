ABOUTME: Records card 1746: proof that the next make refuses a kept head whose real path was never
read, once its original spelling names something else, and the runs that showed it.

# A kept head refused without its real path

A judge replaces `head` with a detached worktree of its own, which git lists. The sweep keeps it
under a worktree root spelled through a symbolic link, and its read of the head's real path fails.
The entry it keeps then holds the spelling and the device and inode, and no real path. Before #1727,
the next make matched that entry by what the spelling resolved to then. Since #1727 the refusal is
`shownMade`'s digest check, which reads no spelling. This card proves both of its rows against that
check and changes no source.

Each row has a deterministic test in `test/judge-leftovers-sweep.test.mjs`, over the in-process git,
and a host test in `test/judge-leftovers.test.mjs`, with real git. Each test asserts its premises
first: a read of the head's real path failed with `ENOENT`, however many reads L1 made, the kept
entry has no `real`, and its `identity` is the head's device and inode. Then it asserts the next
make, handed the root itself, is refused, and that the message names the head's whole path as
handed, whatever words surround it (`namesPath`). The directory is unchanged. In P1 the link has
come to name another directory holding a `head` of its own, and that directory is unchanged too. In
P2 the link goes from inside the next make's call to the adapter's `listing`. The host tests also
assert that the head's directory and the administrative directory `git rev-parse --absolute-git-dir`
names keep their device and inode, and that git still lists the head.

A `head` L1 made itself is still replaced by the next make while the record names a `head` kept for
that judge earlier. The deterministic test "L1 replaces the head it made itself, though the record
names a head it kept for that judge earlier at another device and inode" proves that decision. It
records the sweep's kept entry through `endRecorded`, in the form L1's dispatch end records it. A
host test shows the same with real git and a real dispatch, and names it as its counterpart. Both
move the earlier directory aside rather than remove it, so no later head can take the kept head's
inode number. Before the next make, both assert that the recorded identity is a fresh `lstat` of
that earlier head, still on disk, and that it differs from the head L1 made.

`realPathUnread`, in `test/judge-record.mjs`, makes the real-path read fail as the file system
answers it. It moves the link away for each such read only. The deterministic and host tests share
it.

## Round 2

Round 1's judges found five faults in the proof at `22b5440d`, and commit `07b90f87` answers them:

- The refusal checks took any message holding `holds <dir>/head`, so `head.bak` passed and a
  change of the verb failed. They now use `namesPath`.
- The deterministic fixtures asked for exactly one failed read. So did the existing S2 row "where
  the head's real path could not be read when it was kept", which round 1 brought into this card
  under `R-CARD-42`. All three now ask that a failed read was `ENOENT`.
- The host test of a head L1 made accepted any other string as the earlier identity. It is now tied
  to a stat of the earlier head.
- That host test named a deterministic counterpart whose record held no kept entry. It now names
  the deterministic test above, which holds one.
- This entry quoted neither failed hook run. Their output follows under "Runs".

The judges' search for each fault class, rerun at `07b90f87` over `test/`:

```text
$ rg -n "includes\(.holds .*join\(path, 'head'" test
$ rg -n -F 'holds ${join(path' test
$ rg -n "assert\.(deepEqual|deepStrictEqual)\([^,]*, \[.ENOENT.\]" test
$ rg -n 'notEqual\(.*\.identity,|keptEarlier' test
test/judge-leftovers.test.mjs:1236:  const keptEarlier = here.events().filter(({ layer, event }) => layer === 'L1' && event === 'dispatch.end')
test/judge-leftovers.test.mjs:1238:  assert.deepEqual(keptEarlier.map((entry) => entry.identity), [earlier]);
```

The first three find nothing. The fourth finds the host test's corrected check, which compares the
identity with the stat. The search for the counterpart pair, `though an earlier make recorded
others|though the record names a head`, finds the new deterministic test, the host test and its
declaration naming it. It also finds the older test that declaration named before, which is left
as it was.

## Runs

Each run went through the coordinator's suite slot on the maker's Mac, with Node v26.13.0, at the
code commit `07b90f87`.

The commit hook's `npm test` on `07b90f87` exited 0. Its summary, whole:

```text
ℹ tests 7138
ℹ suites 0
ℹ pass 7136
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 696129.77
```

`npm run test:host -- test/judge-leftovers.test.mjs` at `07b90f87` exited 0, with the two host P
tests and the host test of a head L1 made each passing. Its summary, whole:

```text
ℹ tests 59
ℹ suites 0
ℹ pass 59
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 114124.592625
```

In round 1, two attempts at the first code commit, `fa67f46e`, were refused by the hook and
committed nothing. Each run's log was later written over by the next attempt, which used the same
file. What follows is what this session read from each before that happened, with the worktree's
path written `<worktree>`.

The first attempt ran in a worktree with no `node_modules`. Its summary, and the first diagnostics
of the files that failed:

```text
ℹ tests 5473
ℹ suites 0
ℹ pass 5084
ℹ fail 388
ℹ cancelled 0
ℹ skipped 0
ℹ todo 1
ℹ duration_ms 220496.596834

Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@temporalio/client' imported from <worktree>/src/substrate/temporal.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@temporalio/activity' imported from <worktree>/src/scheduling/activities.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@temporalio/activity' imported from <worktree>/test/activities.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@temporalio/client' imported from <worktree>/src/substrate/temporal.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@temporalio/workflow' imported from <worktree>/test/activity-workflow.mjs
```

The second attempt, after `npm ci`, failed one test. Its summary, and that test's diagnostic:

```text
ℹ tests 7137
ℹ suites 0
ℹ pass 7134
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 559372.493

test at test/git-environment.test.mjs:591:1
✖ every repository a test builds is built in the one fixture, and no other route reaches git blind (563.593291ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + [
  +   {
  +     forwards: false,
  +     subcommand: 'worktree',
  +     through: 'gitIn',
  +     where: 'test/judge-leftovers.test.mjs:1228'
  +   },
  +   {
  +     forwards: false,
  +     subcommand: 'worktree',
  +     through: 'gitIn',
  +     where: 'test/judge-leftovers.test.mjs:1229'
  +   }
  + ]
  - []

      at TestContext.<anonymous> (file://<worktree>/test/git-environment.test.mjs:612:10)
```

Those two lines were in the host test of a head L1 made, which moved the kept head with
`git worktree move` and removed `main` with `git worktree remove` through `gitIn`. It now moves the
judge's directory aside with `renameSync`.

## Mutation receipts

Each receipt ran `npm run mutation:receipt` at head `07b90f87` with
`--source src/execution/workspace.mjs` and `--count 1`. Every anchor was found once. The unmutated,
mutant and restored runs reported the same number of tests, and none reported a file verdict. Each
restored run passed, and the source's hash after it matched its preimage. "D" is
`test/judge-leftovers-sweep.test.mjs` and "H" is `test/judge-leftovers.test.mjs`.

| Receipt | Test file and pattern | Anchor → replacement | Tests | Status | Mutant's failure |
|---|---|---|---:|---|---|
| D1 | D, `^P1: L1 refuses` | `const changed = names.filter((tree) => now[tree] !== digests[tree]);` → `const changed = names.filter(() => false);` | 1 | killed | assertion at D:432, `Missing expected rejection.` |
| D2 | D, `^P2: L1 refuses` | the same | 1 | killed | assertion at D:455, `Missing expected rejection.` |
| Dpath | D, `^P[12]: L1 refuses` | `holding(changed)` → `holding(changed.map((tree) => tree + '.bak'))` | 2 | killed | assertions at D:432 and D:455, the validation function returned false |
| Dold | D, `^P[12]: L1 refuses` | `holding(changed)` → `holding(changed.map((tree) => tree + '-old'))` | 2 | killed | the same |
| Hpath | H, `^P[12]: a head` | `holding(changed)` → `holding(changed.map((tree) => tree + '.bak'))` | 2 | killed | assertions at H:1159, the message names `head.bak` |
| Dword | D, `^P[12]: L1 refuses` | `` `holds ${trees.map `` → `` `contains ${trees.map `` | 2 | survived | none: the other verb still names the head |
| Hword | H, `^P[12]: a head` | the same | 2 | survived | none |
| Dreads | D, `^P[12]: L1 refuses\|^L1 refuses .*where the root it was kept under` | `return kept;` → `try { realpathSync.native(at); } catch {} return kept;` | 7 | survived | none: a second failed read changes no answer |
| Did | D, `^L1 replaces the head it made itself` | `return { ...kept, real: realpathSync.native(at) };` → the same with `identity: 'unknown'` | 1 | killed | assertion at D:480, the recorded identity is not the earlier head's |
| Hid | H, `^a head L1 made,` | the same | 1 | killed | assertion at H:1238, the same |
| Dparent | D, `^L1 replaces the head it made itself` | `` identity: `${tree.dev}:${tree.ino}` }; `` → the judge's directory's device and inode | 1 | killed | assertion at D:480 |
| Hparent | H, `^a head L1 made,` | the same | 1 | killed | assertion at H:1238 |
| Dveto | D, `^L1 replaces the head it made itself` | `const digests = latest.identities ?? {};` → a throw of `leaves('earlier kept head')` where any end in the record keeps the head, before it | 1 | killed | assertion at D:483, `Got unwanted rejection.` |
| Hveto | H, `^a head L1 made,` | the same | 1 | killed | at H:1241, the make's refusal, not an assertion |

D1 and D2 are the per-row receipts the acceptance asks for. Each kills its row on the assertion that
the next make is refused. Dword, Hword and Dreads survive, as they should: the tests no longer
depend on the verb or on how many reads fail. Dveto kills the deterministic counterpart on its
assertion that the next make does not reject. Its host test fails only on the refusal itself.
