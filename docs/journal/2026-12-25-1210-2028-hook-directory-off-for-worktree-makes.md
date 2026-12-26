<!-- ABOUTME: Records how Rigger's worktree makes were shown to run no hook from the hook directory, and what stays unproved. -->

# #2028 — A counted setting turns the hook directory off for the adapter's git calls

L0's workspace adapter now appends one pair to the settings `GIT_CONFIG_COUNT` counts:
`core.hooksPath` naming `/dev/null`. The git arguments are as they were, and no configuration
file is written. In the tests in `test/workspace.test.mjs` it stopped all three hooks.

The new tests declare no requirement. No row states which hooks Rigger runs. The sentences the
card pins in `ARCHITECTURE.md` and `README.md` are what they check.

## Red, then green

On December 25 the tests ran on macOS with git 2.54.0 (Apple Git-157), through
`npm test -- test/workspace.test.mjs`.

- With the source at 1ae84cf1: 310 passed and 9 failed of 319. The control passed, so an ordinary
  `git fetch` and `git worktree add` ran `post-checkout`, `post-index-change` and
  `reference-transaction`. The eight tests of the four makes failed. The four with failing hooks
  reported Git's "update aborted by the reference-transaction hook". The inherited-setting test
  failed on its last assertion, that no hook ran.
- With the change: 319 passed.

`npm run proof:diff -- test/workspace.test.mjs`, at head e8f4e8be and base 1ae84cf1, ran 319 tests
on each side. Five are "proves": the four "runs no hook" tests and the inherited-setting test. Four
are "no verdict at the base": the make throws there, which the tool does not count as an assertion.
The control, the `--show-scope` test and the commit-and-push test pass at the base. They guard
what the card says stays as it is.

## What each test catches

| Test | Defect |
|---|---|
| ordinary fetch and `git worktree add` | a fixture whose hooks never run, which would leave the next four empty |
| four makes run no hook | an adapter call that still runs one, for that make |
| four makes with hooks exiting 1 | a hook's failure still stopping that make |
| `--show-scope` | the setting written into the repository's configuration |
| commit and push | a made workspace whose own hooks no longer run |
| inherited setting | the caller's counted settings overwritten |

## Mutations

Each ran through `npm run mutation:receipt` at e8f4e8be, with
`--source src/substrate/worktrees.mjs --test test/workspace.test.mjs --count 1` and
`--test-name-pattern 'hook|GIT_CONFIG_COUNT'`. Each run reported all 12 new tests, and each
restored run exited 0.

| Mutation of `src/substrate/worktrees.mjs` | Receipt | Tests that failed |
|---|---|---|
| `call` passes `gitEnvironment()` alone | killed | the eight makes, and the inherited setting |
| the count starts at 0, so the pair overwrites the caller's first | killed | the inherited setting, where `git ls-remote` found no repository at the address only the setting maps |
| each `git worktree` call first adds `.githooks` to `core.hooksPath` in the repository | killed | `--show-scope` alone |
| a further pair, `rigger.probe`, follows the adapter's own | survived | none |

The survivor changes how many settings the child environment counts. The tests read that
environment through git, and nothing fixes the number. No mutation was run against the
commit-and-push test, so its power to fail is argued and not shown.

## Host runs, and what is not proved

The adapter's host files ran on a MacBook, macOS with git 2.54.0 (Apple Git-157), at 7e21197f,
whose `src/` equals the head's. `npm run test:host -- test/worktrees.test.mjs` passed 68 of 68, and
`npm run test:host -- test/call-events.test.mjs` passed 26 of 26.

At 7e21197f the push hook's `npm test` passed 8,662 of 8,664, with two TODOs and no failure, and
`npm run preflight -- 2028` passed.

Not run: Linux, and any git other than 2.54.0. The card's note on Git LFS was not run either.
