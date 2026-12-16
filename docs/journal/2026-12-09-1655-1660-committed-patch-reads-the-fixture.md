<!-- ABOUTME: Records why #1363's committed-patch measurement fails under a linked worktree's commit hook, and the repair card 1660 makes. -->
# The committed-patch measurement reads the fixture, not the worktree being committed

At `5d11e7c4`, `measuredCommittedPatch` in `test/preflight.test.mjs` runs its `git diff` with
`env: process.env`. A pre-commit hook in a linked worktree exports `GIT_DIR` and
`GIT_INDEX_FILE`, so under the hook's `npm test` that diff reads the worktree being committed
rather than the fixture. Four tests then fail with `Invalid revision range`, and a commit from a
linked worktree is refused.

#1660's head hands that call `gitEnvironment()` from `src/substrate/git-environment.mjs`, as
`test/git-repository.mjs`'s `gitIn` does for the other fixture git calls. With the head's test
file, the four tests pass with the variables exported and without them, and the head's own
commit, made in a linked worktree, passes the pre-commit hook. The inherited linked-worktree
variables are what trigger the merge-base failure: exported from a terminal, they reproduce it in
a direct run just as the linked-worktree hook does. A test that spawns git with an environment of
its own takes it from `gitEnvironment()`, not from `process.env`.
