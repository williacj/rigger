ABOUTME: Card #1728: tools/coordinator/mini.sh, four fixed actions on the second host behind one
allow rule; how its tests are built, what rounds 1 to 3 of #1737 changed, and the runs that prove it.

# mini.sh: four fixed actions on the second host

## What was built

`tools/coordinator/mini.sh` takes `worktree`, `sync`, `run` or `remove` and a card. It checks the
value of `RIGGER_SECOND_HOST`, the card, the `run` command and each test path, and refuses anything
else with exit 2 before any ssh call. Each action is one ssh call whose remote command line holds
only checked words: `"$SHELL" -l -c 'sh -s -- <action> <card> [test|test:host] [paths]'`. The
script those words run is fixed text that mini.sh feeds `sh` on standard input. So the second host
runs it under the user's login shell, and no caller-supplied command reaches it.

The tests are in `test/coordinator-launchers.test.mjs`, in the host tier. They run against a fixture
second host in `test/coordinator-fixtures.mjs`:

- an `ssh` stand-in whose header cites ssh(1) and sshd(8) of OpenSSH_10.5p1;
- a recording login shell named by `SHELL`;
- an `npm` stand-in and a `git` stand-in that record each call's arguments one per line;
- the real `suite-slot.sh`, committed into the fixture's main repository.

The `git` stand-in is the fixture's own because `gitRecording` in `test/process-fixtures.mjs`
records `$*` on one line, and so loses argument boundaries.

## Round 1 of #1737

| Finding | Change |
|---|---|
| A refusal could span lines, and the tests passed without its reason | `refuse` shows what it refused with every non-printable byte as `?`, cut at 120 characters. Each refusal row now names its reason, and the helper requires the reason after what was refused and exactly one line. Rows with an embedded newline (host and card) were added. |
| The user part of the destination could start with `-` | `HOST_FORM` admits no leading `-` in the user part. `-z@…` is refused, and a `user@host` value is shown reaching ssh as the destination. |
| Sync overwrote an untracked file when `status.showUntrackedFiles=no` | The clean check uses `status --porcelain --untracked-files=all`. The untracked case sets that display option, tracks the same path on the branch, and checks the file survives. |
| Sync used a stale tracking ref after the branch was deleted on origin | Sync fetches only `rigger-<card>`, which fails where origin lacks it. The absent-branch case adds a fetched-then-deleted branch. |
| A retried sync after a failed `npm ci` reported success | A failed install leaves `<card>-engineer-mini.ci-pending` beside the worktree, and sync installs again while it exists. The npm-failure case retries once failing and once succeeding. |
| `run` printed its receipt when the log could not be opened | `run` opens the log before launching. The run case first blocks the log path with a directory, and expects a failure, no receipt and no slot entry. |
| Accepted forms relied on detached run order, and npm records lost argument boundaries | Each run ends before the next form starts, and npm records are compared as argument vectors. |
| The git oracle split a flattened record, and refused a harmless option | It reads the recorded argument vector, skips `-C`'s operand, refuses only `-c` before the subcommand, and admits other options. |
| The main-checkout oracle compared only around each call | Every call, and each case after its detached runs end, is compared with the state before the case began. |
| A fixture header line was rewritten | Restored. The second host is named on a new third header line. |

## Round 2: the revised card's three cases

The card's author revised it on six points from round 1. Three needed new tests, and none needed a
change to `mini.sh`, whose blob is still `cc31d651f3087b26ad98523126a2becb5f9f6944`, the blob the
coordinator's live proof ran at `4a94c128`.

- **Accepted forms (items 4 and 21).** `run 12 -- npm run test:host -- test/a.mjs
  test/b/c.test.mjs` is an accepted form, and the npm double records its paths. The held-run case
  also runs `npm run test:host -- test/a.mjs`, and checks the record, the log and the main checkout.
- **Existing directory (item 12).** The "already exists" case runs for an empty directory and for
  one holding a marker. Each refuses, leaves the contents unchanged, and is named by no
  `git worktree list` entry.
- **Failed install (item 13).** After `worktree` fails on `npm ci`, the worktree is still there and
  listed. Once npm succeeds, `remove` and then `worktree` each exit 0.

## Round 3: the round-2 reviewer's findings

Round 3 changes `mini.sh`, so the coordinator's live proof at `4a94c128` no longer covers its blob.

| Finding | Change |
|---|---|
| `run` started in a directory git does not list as a worktree | `present()` requires the directory's real path in `git worktree list --porcelain`. The absent-worktree case now also runs over an empty, unregistered directory: `sync`, `run` and `remove` each fail, no slot run starts, npm records nothing, and the directory is left empty. |
| A sync that could not write its pending-install record moved `HEAD` first, and the next sync skipped `npm ci` | The record is written before the change that owes the install: before `worktree add`, and before the `reset` when `package-lock.json` differs. It is cleared only after `npm ci` succeeds. A new case makes the directory beside the worktree read-only for one sync, then checks the next sync installs the advanced lock and exits 0. |
| The successful retry was credited with the failing retry's `npm ci` | The case counts the npm records before the succeeding sync, and requires exactly one new `ci` record from it. |
| The held run's release could be lost before npm opened the pipe | The test holds the pipe open for reading and writing from its creation (`holdPipe`), so a release written early is kept, and teardown removes then closes it, so a held call ends. The run is started without waiting, and the test asserts mini.sh's process has gone within `RETURN_BOUND` while the command is held. A run that waits for its command now fails on that named assertion. |
| `run` printed a receipt when the slot could not start | `run` fails, with no receipt, unless the main checkout's `suite-slot.sh` is an executable file. The run case makes it mode `0644` first, with `core.fileMode=false` so the main checkout's status is unchanged, and expects a failure, no receipt and no slot entry. |
| The suite summaries named the head's parent, and round 1's red output was not kept | "Runs" and "Mutation receipts" below are all from round 3's code commit, and quote each red run's failing assertions. |

## Decisions no test can tell apart

- **`present()` in `sync` and `remove`.** The commands after it fail on a missing or unregistered
  directory anyway. In `run` it is told apart by the unregistered-directory case.
- **`worktree add --detach`.** Adding at a commit id detaches without the flag.

Neither has a mutation claim. The "directory already exists" check was in this list until round 2.
The empty-directory case now tells it apart, because git accepts an empty directory.

## Runs

Every run below is round 3's, on macOS arm64 27.2.1 with Node v26.13.0, at code commit
`22d42dfa42ad74e05b6150006304c48f9d11e59f`. The commit that adds this section changes only this
journal entry, so `git diff --name-only 22d42dfa HEAD` lists only this file, and the three code
files are these blobs at both:

| Blob | Path |
|---|---|
| `1893955c58bcc786f196890d587486aff0147d96` | `tools/coordinator/mini.sh` |
| `dcca1256fcbc1ad281caec883d2046c7f82bee3f` | `test/coordinator-launchers.test.mjs` |
| `a4f071e61676fd51125b1672512a7093dae558d3` | `test/coordinator-fixtures.mjs` |

The commit hook's `npm test` at `22d42dfa`:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 627139.979209
```

`npm run test:host -- test/coordinator-launchers.test.mjs` at `22d42dfa`. The one skip is an
existing test that pins gh 2.105.0, where that host has gh 2.106.1:

```
ℹ tests 62
ℹ suites 0
ℹ pass 61
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ todo 0
ℹ duration_ms 79306.813667
```

### Red before the fix

Round 3's tests ran against the reviewed `mini.sh` (blob `cc31d651`, from `f692f61e`), through
`CODEX_TOOLS_DIR`, with
`sh test/suite.sh --host '--test-name-pattern=mini|mini worktree|sync|worktree|run starts|ssh exits|accepted form' test/coordinator-launchers.test.mjs`:
20 tests, 17 pass, 3 fail. The fixture paths below are shortened to `…`.

```
✖ a sync that cannot record its pending install fails, and the next sync installs
  AssertionError [ERR_ASSERTION]: the next sync installed the advanced lock
  + []
  - [ { args: [ 'ci' ], cwd: '…/second-home/GitHub/rigger-worktrees/12-engineer-mini', lock: '{ "lock": 2 }\n' } ]
✖ run starts the command detached through the second host slot, prints its pid and log, and remove follows
  AssertionError [ERR_ASSERTION]: a run whose slot cannot start fails
    actual: 0, expected: 0, operator: 'notStrictEqual'
✖ sync, run and remove fail where there is no mini worktree, starting no slot run
  AssertionError [ERR_ASSERTION]: an empty directory git does not list: run 12 -- npm test -- test/a.mjs
```

The same command against `22d42dfa`'s `mini.sh` passed: 20 tests, 20 pass.

The two test faults do not red against the reviewed `mini.sh`, because it has neither defect they
miss. Receipts `m27` and `m11` below show each test now reds on that defect.

## Mutation receipts

`npm run mutation:receipt` ran each of the 28 mutations below, one per run, at `22d42dfa` on the
same host, against `tools/coordinator/mini.sh` and `test/coordinator-launchers.test.mjs`. They
replace the receipts of rounds 1 and 2, which ran at earlier commits.

Every receipt shows the same guards:

- the anchor was found once, as expected;
- the unmutated, mutated and restored runs reported the same test count, with no timeout;
- the unmutated and restored runs exit 0, and the mutant exits 1;
- the preimage, before-run and after-run hashes of the file are equal;
- the status is `killed`.

Each row names the failing test and its assertion, as the receipt records them.

| # | Mutation | Test that failed : assertion |
|---|---|---|
| m01 | host pattern check → `true` | host refusal : each ssh call that reached the second host ran under its login shell |
| m02 | card pattern → `true` | refusal table : `["worktree","012"]` exit status |
| m03 | test-path pattern → `true` | refusal table : `../x` the message gives the reason after what was refused |
| m04 | `..` segment case → never matches | refusal table : `test/../src/a.mjs` exit status |
| m05 | extra-argument refusal → `elif false` | refusal table : `worktree 12 extra` exit status |
| m06 | `core.hooksPath` check → `true` | both hooksPath cases : exit status unexpectedly 0 |
| m07 | login option `-l` removed | worktree : a remote step started without the login option |
| m08 | fetch before `worktree add` removed | worktree : HEAD not the fetched `origin/main` |
| m09 | clean check in `sync` removed | both sync-dirty cases : exit status unexpectedly 0 |
| m10 | `package-lock.json` diff → `true` | npm failure : `sync`; sync-lock : npm call count |
| m11 | `&` that detaches `run` removed | run : mini.sh returned while the command was still held |
| m12 | slot label → `<card>-other` | run : lock lacks `label=12-engineer` |
| m13 | exit-255 mapping → `if false` | unreachable : `worktree 12` |
| m14 | refusal reason dropped from the message | refusal table : `[]` the message gives the reason after what was refused |
| m15 | non-printable replacement removed | refusal table : `worktree 1\nid` one line on stderr |
| m16 | user part may start with `-` again | host refusal : each ssh call that reached the second host ran under its login shell |
| m17 | `--untracked-files=all` removed | untracked sync : exit status unexpectedly 0 |
| m18 | one-branch fetch → fetch all | absent branch : a branch deleted on origin |
| m19 | install only on a lock change, ignoring the pending record | npm failure : a retried sync while npm ci still fails |
| m20 | log open check → `true` | run : a run whose log cannot be opened fails |
| m21 | `"$@"` → `"$*"` for test paths | accepted forms : npm argument vectors differ |
| m22 | host-suite paths dropped | accepted forms and run : npm argument vectors differ |
| m23 | "already exists" check → `true` | existing directory : an empty directory |
| m24 | failed `worktree` install removes the worktree | npm failure : a failed install leaves the mini worktree in place |
| m25 | worktree-list check in `present()` → `true` | absent worktree : an empty directory git does not list: `run 12 -- npm test -- test/a.mjs` |
| m26 | pending record written after the move | unrecordable install : the next sync installed the advanced lock |
| m27 | a failing retry deletes the pending record | npm failure : the sync that succeeds ran npm ci itself |
| m28 | slot check → `true` | run : a run whose slot cannot start fails |

`m11` was the round-2 `ETIMEDOUT`; it now fails on a named assertion, and its teardown ends the held
command, so the mutant run ends without a timeout. `m27` is the round-2 reviewer's surviving
mutation, in this code's shape; that reviewer's receipt recorded its form surviving the earlier
`.at(-1)` assertion.
