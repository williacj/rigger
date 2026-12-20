ABOUTME: Records card 1754: the judge-leftovers sweep tests now keep each original alive while its
replacement is written, so the two cannot share an inode number, and the runs that showed it.

# Keep the original alive while its replacement is written

Five tests in `test/judge-leftovers-sweep.test.mjs` removed a path, made a `spacer` entry meant to
take the freed inode number, and wrote the replacement at the same path. Nothing makes the spacer
take that number. CI's `fast` job twice saw the sweep remove the replacement `notes.txt`, as the
card's table shows, which fits the replacement getting the old number back. That cause is read
from the test and was not reproduced here.

A path that still exists keeps its inode number, so each test now moves its original aside into
the temporary directory above the judge's, and the replacement cannot share its number. Each
asserts the replacement's device and inode pair differs from the original's before it reads the
sweep's result. The `notes.txt` test also asserts the replacement still exists before it reads it,
so a sweep that removes it fails on that assertion, not on an `ENOENT`. Two tests further down
defined the same device-and-inode reader locally; with these five uses it is one helper.

## Search

The card's search, `spacer` in the test file, at the merge base `78fbda51`:

```text
test/judge-leftovers-sweep.test.mjs:67:  mkdirSync(join(path, 'spacer'));
test/judge-leftovers-sweep.test.mjs:468:  mkdirSync(join(path, 'spacer'));
test/judge-leftovers-sweep.test.mjs:471:  rmdirSync(join(path, 'spacer'));
test/judge-leftovers-sweep.test.mjs:653:  mkdirSync(join(path, 'spacer'));
test/judge-leftovers-sweep.test.mjs:656:  rmdirSync(join(path, 'spacer'));
test/judge-leftovers-sweep.test.mjs:721:      writeFileSync(join(path, 'spacer'), 'holds the old inode number\n');
test/judge-leftovers-sweep.test.mjs:930:  mkdirSync(join(path, 'spacer'));
test/judge-leftovers-sweep.test.mjs:934:  rmdirSync(join(path, 'spacer'));
```

Five tests, whose `test(` lines are 57, 464, 649, 712 and 926. The same search at the head finds
nothing. A word search for `spacer` or `old inode` over the whole tree at the head finds only an
October journal entry, `docs/journal/2026-10-01-1225-356-dir-census.md:51`, which is no test.

## Runs

Each run went through the coordinator's suite slot on the maker's Mac, with Node v26.13.0.

The commit hook's `npm test` on commit `4ebaa87b`, which holds the test change, exited 0. Its
summary, whole:

```text
ℹ tests 7135
ℹ suites 0
ℹ pass 7133
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 535869.981
```

`npm run mutation:receipt` at head `4ebaa87b`, against
`src/execution/workspace.mjs`, `--count 1`, with the test pattern "L1 keeps a leftover whose
device or inode changes while git is asked". The anchor ran from the inode clause of `judgeSwept`'s
`unchanged` to the inode clause of the comparison it makes once git has answered, and the
replacement dropped both clauses. Its report read `status: killed`, with anchor `expected: 1`,
`found: 1`, and this diff:

```diff
-      return listed !== undefined && String(held.dev) === listed.device && String(held.ino) === listed.inode;
+      return listed !== undefined && String(held.dev) === listed.device;
...
-      if (was?.device !== is?.device || was?.inode !== is?.inode) doubts.set(join(path, relativePath), changed);
+      if (was?.device !== is?.device) doubts.set(join(path, relativePath), changed);
```

The unmutated run reported one test, passed, exit 0. The mutant run reported one test, exit 1, no
file verdicts, and this one failure:

```text
name: L1 keeps a leftover whose device or inode changes while git is asked, and names it, while it removes the plain file beside it
kind: assertion
AssertionError [ERR_ASSERTION]: L1 removed the replacement notes.txt
    at TestContext.<anonymous> (test/judge-leftovers-sweep.test.mjs:741:10)
actual: false, expected: true
```

The restored run reported one test, passed, exit 0, and the source's hash before the run and after
it matched its preimage. With both inode clauses gone, L1 compares only the device, which the
replacement shares, so it removes the replacement, and the test's own assertion says so.

## Round 1

Both judges asked that the three tests replacing `main` or `head` share that setup. Commit
`30859d96` moves it into one helper, `replaceTree(path, tree)`, which keeps the original's identity,
moves it aside, makes a new directory holding a `.git` file, and asserts the identities differ.
Each test keeps its own sweep and outcome checks. The architect's probe,
`git grep -n -E "const original = identity\(join\(path, '(main|head)'\)\);" HEAD -- test`, finds
nothing at that commit and exits 1.

The commit hook's `npm test` on `30859d96` exited 0. Its summary, whole:

```text
ℹ tests 7135
ℹ suites 0
ℹ pass 7133
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 535526.685833
```

The same mutation receipt, rerun at head `30859d96` with the same anchor and replacement, read
`status: killed`, anchor expected 1 and found 1, and the same diff as above. The unmutated run
reported one test, passed, exit 0. The mutant run reported one test, exit 1, no file verdicts, and
this one failure:

```text
name: L1 keeps a leftover whose device or inode changes while git is asked, and names it, while it removes the plain file beside it
kind: assertion
AssertionError [ERR_ASSERTION]: L1 removed the replacement notes.txt
    at TestContext.<anonymous> (test/judge-leftovers-sweep.test.mjs:744:10)
actual: false, expected: true
```

The restored run reported one test, passed, exit 0, and the source's hash before the run and after
it matched its preimage.
