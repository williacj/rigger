<!-- ABOUTME: Records why #1363's committed-patch measurement broke commits from a linked worktree, and the one-line fix card 1660 made. -->
# The committed-patch measurement reads the fixture, not the worktree being committed

#1363 added `measuredCommittedPatch` to `test/preflight.test.mjs`, and its `git diff` ran with
`env: process.env`. A pre-commit hook in a linked worktree exports `GIT_DIR` and
`GIT_INDEX_FILE`, so under the hook's `npm test` that diff read the worktree being committed
rather than the fixture, and four tests failed with `Invalid revision range`. Commits from every
linked worktree went red until #1660 merged.

The fix hands the call `gitEnvironment()` from `src/substrate/git-environment.mjs`, as
`test/git-repository.mjs`'s `gitIn` already does for every other fixture git call. A test that
spawns git with an environment of its own needs that function, not `process.env`: the hook
environment is the one the suite runs under in this repository's own workflow, and a direct run
from a terminal does not have it, so the fault passed review and CI.
