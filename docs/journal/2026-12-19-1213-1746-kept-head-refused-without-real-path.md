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
first: the real-path read failed with `ENOENT`, the kept entry has no `real`, and its `identity` is
the head's device and inode. Then it asserts the next make, handed the root itself, is refused with
`holds <the directory as handed>/head`, and the directory is unchanged. In P1 the link has come to
name another directory holding a `head` of its own, and that directory is unchanged too. In P2 the
link goes from inside the next make's call to the adapter's `listing`. The host tests also assert
that the head's directory and the administrative directory `git rev-parse --absolute-git-dir` names
keep their device and inode, and that git still lists the head.

A third host test shows that a `head` L1 made itself is still replaced by the next make, and the
judge dispatched, while the record names a `head` kept for that judge earlier at another device and
inode. It moves the earlier directory aside rather than removing it, so no later head can take the
kept head's inode number.

`realPathUnread`, in `test/judge-record.mjs`, makes the real-path read fail as the file system
answers it. It moves the link away for that one read only. The deterministic and host tests share
it.

## Runs

Each run went through the coordinator's suite slot on the maker's Mac, with Node v26.13.0, at the
code commit `fa67f46e`.

The commit hook's `npm test` on `fa67f46e` exited 0. Its summary, whole:

```text
ℹ tests 7137
ℹ suites 0
ℹ pass 7135
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 533491.947125
```

Two earlier attempts at that commit were refused by the hook, and committed nothing. The first ran
in a worktree with no `node_modules`. The second failed one test, "every repository a test builds
is built in the one fixture, and no other route reaches git blind": the item-6 host test called
`git worktree` through `gitIn` outside `test/git-repository.mjs`. That test now moves the directory
aside with `renameSync` instead.

`npm run test:host -- test/judge-leftovers.test.mjs` at `fa67f46e` exited 0. Its summary, whole:

```text
ℹ tests 59
ℹ suites 0
ℹ pass 59
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 100805.213875
```

The P1 test, the P2 test and the item-6 test each passed in it.

## Mutation receipts

Each receipt ran `npm run mutation:receipt` at head `fa67f46e` with
`--source src/execution/workspace.mjs`, `--count 1`, and this replacement in `shownMade`, which
passes every tree:

```diff
-  const changed = names.filter((tree) => now[tree] !== digests[tree]);
+  const changed = names.filter(() => false);
```

With `--test test/judge-leftovers-sweep.test.mjs --test-name-pattern "^P1: L1 refuses"`, the
receipt read `status: killed`, anchor expected 1 and found 1. The unmutated run reported one test,
P1's, passed, exit 0. The mutant run reported one test, exit 1, no file verdicts, and this one
failure:

```text
name: P1: L1 refuses a judge's directory whose head the judge replaced and its sweep kept under a symbolic link to the root without reading its real path, where the link now names another directory holding a head of its own, naming head, and changes nothing there or in the other directory
kind: assertion
AssertionError [ERR_ASSERTION]: Missing expected rejection.
    at async TestContext.<anonymous> (test/judge-leftovers-sweep.test.mjs:432:3)
```

With `--test-name-pattern "^P2: L1 refuses"`, the receipt read `status: killed`, anchor expected 1
and found 1. The unmutated run reported one test, P2's, passed, exit 0. The mutant run reported one
test, exit 1, no file verdicts, and this one failure:

```text
name: P2: L1 refuses a judge's directory whose head the judge replaced and its sweep kept under a symbolic link to the root without reading its real path, where the link is there when the next make is called and goes from inside its call to the adapter's listing, naming head, and changes nothing there
kind: assertion
AssertionError [ERR_ASSERTION]: Missing expected rejection.
    at async TestContext.<anonymous> (test/judge-leftovers-sweep.test.mjs:455:5)
```

Line 432 and line 455 are each test's `assert.rejects` that the next make is refused. In both
receipts the restored run reported one test, passed, exit 0, and the source's hash before the run
and after it matched its preimage.
