ABOUTME: Card #2003's journal, round two: the affected host runs at 3b10289a, and why the branch could not be brought up to main.

# #2003: host runs at `3b10289a`, and a new file on `main`

Branch `rigger-2003`; maker `engineer` on `claude`, judges on `codex`.

## What blocks the card

`origin/main` at `f47f4d5f` adds `test/failures.test.mjs`, which imports no local module, so no import of it reaches `test/gh-guard.mjs`. A judgment from reading source, not a run of the merged tree: with this branch merged into that `main`, `test/gh-guard-reach.test.mjs` names that file and `npm test` fails. `.github/workflows/ci.yml` tests a pull request's merge commit, so the next `fast` job is expected to be red (acceptance item 15).

The fix is one line, `import './gh-guard.mjs';`, in that file, after `main` is merged into the branch. `git merge` needs an approval this unattended session cannot get, so the branch was not merged and nothing was pushed.

The other test files `main` adds, `card-decide` and `card-workflow-host`, reach the guard through imports: a judgment from their import lines.

Merging `main` moves the merge base, so the bare runs of the report test and the host runs then need measuring again.

## The reviewer's host ruling

All runs are `npm run test:host --` on `macos-27.2.1-arm64-node26`, at the tree of `3b10289a` unless stated, on a host loaded by other work (one-minute load about 19 to 46).

| Files | Tests | Passed | Failed |
|---|---|---|---|
| `mutation-receipt` | 42 | 42 | 0 |
| the reviewer's ten affected files | 392 | 377 | 15 |
| `mutation-receipt`, `proof-diff` | 67 | 62 | 5 |
| the same two, without the change's lines | 67 | 66 | 1 |

- Every failure of the ten-file run is in `mutation-receipt` or `proof-diff`. The other eight files passed.
- "Without the change's lines" is a temporary, uncommitted removal of the guard import in `test/temporary-directory.mjs` and of its copy in `test/proof-repository.mjs`, which are the change's only lines these two files reach. The failure was "a temporary worktree remains", as with them. Both lines were then restored.
- So that failure occurs without this change. One run of each arm compares no rates.
- A judgment, not isolated: `invoke` in `test/proof-repository.mjs` gives each script 15 s, and a script killed at that bound leaves its worktree. The failed tests read about 14 to 27 s, and A9 read exit 137.

The ten-file run has not passed at any run here, so the reviewer's "complete affected host verification" is not met by these runs.
