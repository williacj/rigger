ABOUTME: Card #1728: tools/coordinator/mini.sh, four fixed actions on the second host behind one
allow rule; how its tests were built, the runs that prove it, and the laptop hook that would not go green.

# mini.sh: four fixed actions on the second host

## What was built

`tools/coordinator/mini.sh` takes `worktree`, `sync`, `run` or `remove` and a card. It checks the
value of `RIGGER_SECOND_HOST`, the card, the `run` command and each test path, and refuses anything
else with exit 2 before any ssh call. Each action is one ssh call whose remote command line holds
only checked words: `"$SHELL" -l -c 'sh -s -- <action> <card> [test|test:host] [paths]'`. The
script those words run is fixed text that mini.sh feeds `sh` on standard input. So the second host
runs it under the user's login shell, and no caller-supplied command reaches it.

The tests are in `test/coordinator-launchers.test.mjs`, in the host tier. The card was first
revised because adding a test file would have changed `test/suite.sh`, whose SHA-256 is pinned in
`.github/workflows/ci.yml`. They run against a fixture second host in `test/coordinator-fixtures.mjs`:

- an `ssh` stand-in whose header cites ssh(1) and sshd(8) of OpenSSH_10.5p1;
- a recording login shell named by `SHELL`;
- an `npm` stand-in;
- the shared recording `git` (`gitRecording` in `test/process-fixtures.mjs`);
- the real `suite-slot.sh`, committed into the fixture's main repository.

## Decisions no test can tell apart

- **The "directory already exists" check.** git itself refuses a non-empty directory, so the marker
  case passes either way.
- **`present()` in `sync`, `run` and `remove`.** The commands after it fail on a missing directory
  anyway.
- **`worktree add --detach`.** Adding at a commit id detaches without the flag.

None of the three has a mutation claim.

## Runs

The laptop's 1-minute load ran between 30 and 125 through the afternoon. The commit hook's
`npm test` on the laptop failed six times in a row. Each time the failures were timing bounds in
`test/loop.test.mjs` (and `test/redo-settle.test.mjs` once), a different test each time: the
#1317 family. Run alone, the first of them passed (tests 4, pass 4). The commit was then made on
the second slot host, macOS arm64 27.2.1, Node v26.13.0, where the hook passed first time.

The commit hook's `npm test` at `4b52175f911175393f1a7e358e5cc6ca9ae63945`, on macOS arm64 27.2.1:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 556296.321083
```

`npm run test:host -- test/coordinator-launchers.test.mjs` at the same head, on the same host. The
one skip is an existing test that pins gh 2.105.0, where that host has gh 2.106.1:

```
ℹ tests 60
ℹ suites 0
ℹ pass 59
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ todo 0
ℹ duration_ms 76167.642583
```

## Mutation receipts

`npm run mutation:receipt` was run at `4b52175f` against `tools/coordinator/mini.sh` and
`test/coordinator-launchers.test.mjs`, one mutation per run.

Every receipt shows the same guards:

- the anchor was found once, as expected;
- the mutated tree ran to a verdict, with the same test count as the unmutated and restored runs and
  no timeout;
- the unmutated and restored runs exit 0;
- the restoration hashes match;
- the status is `killed`.

Each row below names the failing test and its assertion.

| Mutation | Test that failed : assertion |
|---|---|
| host pattern check → `true` | refuses worktree 12 when the variable … is not a host : an ssh call's destination was `-oProxyCommand=id` |
| card pattern → `true` | refuses every action or argument … : `worktree 012` exit status |
| test-path pattern → `true` | refuses every action or argument … : `run … -- src/a.mjs` exit status |
| `..` segment case → never matches | refuses every action or argument … : `run … -- test/../src/a.mjs` exit status |
| extra-argument refusal → `elif false` | refuses every action or argument … : `worktree 12 extra` exit status |
| `core.hooksPath` check → `true` | both hooksPath cases : exit status unexpectedly 0 |
| login option `-l` removed | worktree makes the mini worktree … : a remote step started without the login option |
| fetch before `worktree add` removed | worktree makes the mini worktree … : HEAD not the fetched origin/main |
| clean check in `sync` removed | both sync-dirty cases : exit status unexpectedly 0 |
| `package-lock.json` diff → `if false` | the npm ci failure case (`sync`) and the sync-lock case : no `ci` after the move |
| `&` that detaches `run` removed | run starts the command detached … : mini.sh did not return within its 60 s bound |
| slot label `<card>-engineer` → `<card>-other` | run starts the command detached … : lock lacks `label=12-engineer` |
| exit-255 mapping → `if false` | each action fails, saying the second host could not be reached : `worktree 12` |

## Red before green

The first run, with no `mini.sh` yet, failed every test on `spawnSync … mini.sh ENOENT`. The
second run passed 19 of 20. The case with `core.hooksPath` unset passed `undefined`, which the
fixture's default replaced with `.githooks`. The sentinel became `null`.

The commit hook's first laptop run also caught `test/git-environment.test.mjs`. Its route check
counts any `worktree` subcommand outside `test/git-repository.mjs` as creating a repository, and
the test had called `gitIn(…, 'worktree', 'list')`. The test now reads the list through that
module's `worktreeList`.
