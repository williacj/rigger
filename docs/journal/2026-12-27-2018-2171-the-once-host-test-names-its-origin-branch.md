ABOUTME: Card 2171: the once-host test names its origin's branch `main`. The cause, the runs under three git settings, and the search for others like it.

# The once-host test names its origin's branch

Built by hand on branch `rigger-2171`, from `main` at `a46af241`, against acceptance digest
`3983bbab2528f2c6b7e19e205d403e05e76d1b461d7864bdecd7a00869e7a44f`, 4 items. Its route: kind `change`, a
Claude maker, so Codex judges it as reviewer and as architect.

## The cause

`consumerRepository` runs `git init` and then makes `origin.git` as a bare clone, so the branch takes the name
git's `init.defaultBranch` gives. The stand-in `gh pr create` takes `main` as its base where it is given none,
finds no such branch in `origin.git`, and the stand-in maker exits 1.

The fault first showed on a second macOS host with git 2.56.0, and looked like a change in that version. It is
not one. At `cba24d70`, with only `init.defaultBranch` changed, git 2.56.0 passed with `main`, and git 2.54.0
failed with `master`. Apple's git names `main` in its system config, which hid the fault where #2117 was built.

The test now renames the branch in `origin.git` to `main`, as other tests here do. No assertion changes.

## The runs

With git 2.54.0 (Apple Git-157) on macOS, each through the test slot. `M` stands for
`GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=init.defaultBranch`. Each command is its environment, then
`npm run test:host -- test/once-host.test.mjs`.

| Head | Environment | Tests | Passed | Failed | Skipped | Exit |
|---|---|---|---|---|---|---|
| `a46af241`, before the fix | `M GIT_CONFIG_VALUE_0=main` | 9 | 9 | 0 | 0 | 0 |
| `a46af241`, before the fix | `M GIT_CONFIG_VALUE_0=master` | 9 | 8 | 1 | 0 | 1 |
| `a46af241`, before the fix | `GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null` | 9 | 8 | 1 | 0 | 1 |
| `ad6e6405`, with the fix | `M GIT_CONFIG_VALUE_0=main` | 9 | 9 | 0 | 0 | 0 |
| `ad6e6405`, with the fix | `M GIT_CONFIG_VALUE_0=master` | 9 | 9 | 0 | 0 | 0 |
| `ad6e6405`, with the fix | `GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null` | 9 | 9 | 0 | 0 | 0 |

The failing run under `master`, in full as the environment and the command:

```sh
GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=init.defaultBranch GIT_CONFIG_VALUE_0=master npm run test:host -- test/once-host.test.mjs
```

```
✖ rigger once, taking a card from its maker to two sound verdicts, leaves nothing but .git in the workspace and in each judge's main and head, and the card's local branch where the maker left it
  AssertionError [ERR_ASSERTION]: rigger once: claimed #10 from board 3; its maker exited 1, in its workspace, <tmp>/widgets-worktrees/rigger-10
  1 !== 0
```

Only this entry follows `ad6e6405`.

## Other tests with the same fault

The search was a run, because a fixture can reach `git init` through several helpers. At `cba24d70`, on the
second macOS host with git 2.56.0 and `init.defaultBranch` not set, these ran:

- `npm test`: 11,507 tests, 11,504 passed, 0 failed, 1 skipped, 2 todo, exit 0.
- `npm run test:host -- <file>` for each of 62 host files whose imports reach `git init` or `git clone`. 61
  exited 0. `test/once-host.test.mjs` had the one failure above.

The eight live-agent files were left out, because they can reach a real agent. Eight host files that reach
neither command were left out too. `test/gh-contract-host.test.mjs` skipped 65 of its 66 tests, which ask the
real forge.
