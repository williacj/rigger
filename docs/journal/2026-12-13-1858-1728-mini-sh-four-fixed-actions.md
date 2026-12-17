ABOUTME: Card #1728: tools/coordinator/mini.sh, four fixed actions on the second host behind one
allow rule; how its tests are built, what rounds 1 to 3 of #1737,
its restricted fix, its last fix, the removal of its wording checks, and the round-6, round-7 and
round-8 fixes changed, and the runs that prove it.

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
| The suite summaries named the head's parent, and round 1's red output was not kept | "Round 3's runs" and "Round 3's mutation receipts" below are all from round 3's code commit, and quote each red run's failing assertions. |

## Decisions no test can tell apart

- **`worktree add --detach`.** Adding at a commit id detaches without the flag.
- **`owe` before `worktree add`.** The card's retry for a failed `worktree` install is `remove` then
  `worktree`, which installs anyway, and no test sends that failure through `sync`.

Neither has a mutation claim. `present()` in `remove` was in this list until round 7, whose states git
itself would remove. The "directory already exists" check was in this list until round 2.
The empty-directory case now tells it apart, because git accepts an empty directory.

## Round 3's runs

"Round 8 (PV-U75)" at the end holds the final code's runs. Every run in this section is round 3's, on macOS arm64 27.2.1 with Node v26.13.0, at code commit
`22d42dfa42ad74e05b6150006304c48f9d11e59f`. The commit that added this section, `82f9a97f`, changed only this
journal entry, so `git diff --name-only 22d42dfa 82f9a97f` lists only this file, and the three code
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

## Round 3's mutation receipts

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

## Restricted fix (PV-K65)

The round-3 reviewer found three blocking points at `82f9a97f`. This fix is limited to them. It
changes `mini.sh` again, so item 28's real-host proof is owed at the new head.

| Finding | Change |
|---|---|
| `worktree` failed on first use, because the pending-install record goes in `~/GitHub/rigger-worktrees`, which git had not made yet (items 9 and 10) | `worktree` makes that directory before it writes the record. The fetched-main case runs with the directory there and with it absent. |
| `run` started in an empty directory whose path git still listed as prunable (item 22) | `present()` asks git, at the path, which repository it belongs to, and requires `~/GitHub/rigger`. The case runs `run`, `sync` and `remove` over four states: absent, an unregistered empty directory, a prunable registration with an empty directory, and a stale registration with another repository at the path. Each action must say there is no mini worktree, start no slot run, call no npm and leave the path as it was. |
| The held-run test gave mini.sh 30 seconds to return, which the card does not (item 19, PV-U31) | `RETURN_BOUND` is gone. In both npm modes the test asserts that mini.sh returned before the release, and waits with only the shared hang backstop, `BACKSTOP`. |

`present()` compares the two repository paths as files (`-ef`), not as text. On the second host git
spells one path component with other letter case than `$HOME/GitHub` does, and the file system
ignores case, so a text comparison would refuse a live worktree there.

### Red before the fix

The first two cases ran against `82f9a97f`'s `mini.sh` (blob `1893955c`) through `CODEX_TOOLS_DIR`,
with `sh test/suite.sh --host '--test-name-pattern=worktree makes the mini worktree|where there is no mini worktree' test/coordinator-launchers.test.mjs`:
2 tests, 0 pass, 2 fail, exit 1.

```
✖ worktree makes the mini worktree detached at the fetched origin/main and runs npm ci in it
  AssertionError [ERR_ASSERTION]: first use, with no ~/GitHub/rigger-worktrees: mini.sh: cannot write ~/GitHub/rigger-worktrees/12-engineer-mini.ci-pending
✖ sync, run and remove fail where there is no mini worktree, starting no slot run
  AssertionError [ERR_ASSERTION]: a prunable registration with an empty directory: run 12 -- npm test -- test/a.mjs
```

The third is a fault in the test, so its red is a receipt at `82f9a97f` (`d01` below). The `ssh`
stand-in delivers a successful run's exit 32 seconds late, and the detached launch is otherwise
unchanged. The old test failed on `mini.sh returned while the command was still held`.

An earlier attempt at this red run failed first on the wording of `sync`'s refusal, before it
reached `run`, so the case now tries `run` first. That attempt's green run, over the whole file, had
18 failures, each `the run changed tools/coordinator/`. Those Codex launcher tests require a clean
`tools/coordinator/`, and `mini.sh` was not committed yet. No `mini.sh` test failed in it.

### Runs

These ran at code commit `c8b081174a9d9f5af724b8a7a5369a78477ceede`, on macOS arm64 27.2.1 with Node
v26.13.0. The commit that added this section, `a2ce4857`, changed only this journal entry, so it has
the same three blobs:

| Blob | Path |
|---|---|
| `0dae94bcc6d91fc57521bc2b317143d28b705c46` | `tools/coordinator/mini.sh` |
| `cc757b6537cd275ba92f3e5862ce8b070ee5024a` | `test/coordinator-launchers.test.mjs` |
| `a4f071e61676fd51125b1672512a7093dae558d3` | `test/coordinator-fixtures.mjs` |

The commit hook's `npm test`:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 624332.181167
```

`npm run test:host -- test/coordinator-launchers.test.mjs`, where the one skip is the same gh pin:

```
ℹ tests 62
ℹ suites 0
ℹ pass 61
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ todo 0
ℹ duration_ms 85276.826292
```

### Mutation receipts

All 32 receipts ran at `c8b08117`. Each shows the guards listed under "Round 3's mutation receipts",
except that `d01`'s mutant is meant to survive and exits 0. `m01` to `m24` and `m26` to `m28` are
round 3's mutations, each killed again in the same tests; `m08` and `m11` now fail on the messages
`HEAD is the fetched origin/main` and `mini.sh run 12 -- npm test -- test/a.mjs returned while the
command was still held`. `m25` is replaced by `m30` and `m31`, because the line it changed is gone.

| # | Mutation | Result |
|---|---|---|
| m30 | `present()` back to `82f9a97f`'s `git worktree list` check | killed, absent worktree : a prunable registration with an empty directory: `run 12 -- npm test -- test/a.mjs` |
| m31 | `present()` accepts any repository | killed, absent worktree : a stale registration with another repository: `run 12 -- npm test -- test/a.mjs` |
| m32 | the directory is not made before the record | killed, worktree : first use, with no `~/GitHub/rigger-worktrees` |
| m33 | `run` waits for its command in `test:host` mode only | killed, run : `mini.sh run 12 -- npm run test:host -- test/a.mjs` returned while the command was still held |
| d01 | the `ssh` stand-in delivers a successful run's exit 32 seconds late | survived, as it must: a late, detached return passes. At `82f9a97f` the same mutation was killed. |

## Last fix (PV-U62)

Both round-4 judges asked for revision at `a2ce4857`. This fix is limited to their two points. It
changed `mini.sh` again, and the coordinator ran item 28's real-host proof again at `eb3cd975`.

**The live checkout at the path itself (item 22).** git searches upward, so an empty directory inside
another checkout of the repository passed `present()`, and `run` started there. `present()` still
requires the repository to be `~/GitHub/rigger`, and now also requires git's record of the checkout it
found (the `gitdir` file gitrepository-layout(5) documents) to name this path's own `.git`. Both
comparisons are by file (`-ef`), so the other letter case git uses on the second host does not matter.

The absent-worktree case gains three states: another repository's worktree at the path, an empty
directory inside another checkout of the repository, and another card's checkout moved onto the path.
After each of `run`, `sync` and `remove` it checks that no npm ran, no file came or went beside the
worktree, and no checkout's `HEAD` moved.

**Wording the card does not fix.** Every assertion this pull request adds on text was read for the
same fault. These were corrected:

| Assertion | Was | Is |
|---|---|---|
| absent worktree, stderr | the phrase `no mini worktree for card 12` | removed; status and side effects decide |
| refusal table and host variable, reason | one phrase a row, placed after what was refused | some word beyond the script's name, the invocation's own words and the kinds of argument, anywhere in the line |
| refusal table, what was refused | `no action`, `no card`, `-- with no test path`, `run 12`, `npm ci`, `npm run lint`, `sh -c id`, `1?id` | the refused argument, or the kind of one that is missing |
| unreachable host | `second host could not be reached` | the second host, with reach, connect or contact, in either order |
| accepted forms | stderr never says `refused` | removed; exit 0 decides, since "Terms" defines refused as exit 2 |

These stay, because the card or a tool outside `mini.sh` fixes them: `RIGGER_SECOND_HOST` and
`core.hooksPath` in a message, one line on stderr, the `pid=` and `log=` lines with the log's path as
"Terms" spells it, the slot's `label=` and `pid=` fields, the git subcommands, and the fixture's own
`npm stand-in ran` line. `-l -c` stays too. It is an argument, not a message, and the fixture's login
shell drops `-l` only as its own first argument.

### Red before the fix

The absent-worktree case ran against `a2ce4857`'s `mini.sh` (blob `0dae94bc`) through
`CODEX_TOOLS_DIR`: 1 test, 0 pass, 1 fail, exit 1.

```
✖ sync, run and remove fail where there is no mini worktree, starting no slot run
  AssertionError [ERR_ASSERTION]: an empty directory inside another checkout of the repository: run 12 -- npm test -- test/a.mjs
```

The wording point is a fault in the tests, so its red is the receipts `w01` to `w05` at `a2ce4857`:
each reworded `mini.sh`, its behaviour unchanged, was killed there.

The first attempt to commit was refused by the hook: 6813 tests, 1 fail, `every repository a test
builds is built in the one fixture, and no other route reaches git blind`. The new states called `git
worktree add` directly, and now use the shared `detachedWorktreeAt`.

### Runs

These ran at code commit `36575b48631f23e7b78001e459c051d281c34914`, on macOS arm64 27.2.1 with Node
v26.13.0. The commit that added this section, `eb3cd975`, changed only this journal entry, so it had
the same three blobs:

| Blob | Path |
|---|---|
| `a47ca51dfc66fddc8c88af44b3809afcf64852c1` | `tools/coordinator/mini.sh` |
| `0eee23d31fb345e93f8bbf01b28cf31274c8b936` | `test/coordinator-launchers.test.mjs` |
| `a4f071e61676fd51125b1672512a7093dae558d3` | `test/coordinator-fixtures.mjs` |

The commit hook's `npm test`:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 496941.589916
```

`npm run test:host -- test/coordinator-launchers.test.mjs`. This host's gh is the pinned 2.105.0, so
nothing is skipped:

```
ℹ tests 62
ℹ suites 0
ℹ pass 62
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 100578.53425
```

### Mutation receipts

All 40 receipts ran at `36575b48`, with the guards listed under "Round 3's mutation receipts". The
34 `m` mutations were killed. The other 6 change nothing the card fixes, so each must survive, and
each did. `m01` to `m28`, `m32` and `m33` are the restricted fix's mutations, killed in the same tests.
Two of them now fail elsewhere in the refusal table: `m03` at `src/a.mjs` exit status, and `m14` at
`exec`, `the message gives a reason`.

| # | Mutation | Result |
|---|---|---|
| m30 | `present()` back to `82f9a97f`'s `git worktree list` check | killed, absent worktree : a prunable registration with an empty directory: `run` |
| m31 | `present()` accepts any repository | killed, absent worktree : a stale registration with another repository's worktree: `run` |
| m34 | `present()` back to `a2ce4857`'s repository check alone | killed, absent worktree : an empty directory inside another checkout of the repository: `run` |
| m35 | `sync` without `present()` | killed, absent worktree : a stale registration with another repository: `sync 12` ran no npm and changed no checkout |
| m36 | `run` without `present()` | killed, absent worktree : an unregistered empty directory: `run` |
| w01 | message → `mini worktree missing for card 12 at …` | survived; killed at `a2ce4857` |
| w02 | message → `card 12 has no mini worktree at …` | survived; killed at `a2ce4857` |
| w03 | every refusal gives its reason first, then what it rejects | survived; killed at `a2ce4857` |
| w04 | message → `ssh cannot connect to the second host` | survived; killed at `a2ce4857` |
| w05 | `mini.sh` prints `nothing refused` on an accepted form | survived; killed at `a2ce4857` |
| d01 | the `ssh` stand-in delivers a successful run's exit 32 seconds late | survived |

## Wording checks removed (PV-U64)

Both round-5 judges asked for revision at `eb3cd975`, on tests that judged what a message says. The
owner then narrowed the card: a test proves the exit status, one non-empty line, the rejected text in
it and no ssh call, and for an ssh failure the nonzero exit and a non-empty stderr. A judge reads the
script for the rest. Only `test/coordinator-launchers.test.mjs` and this entry change. `mini.sh` is
still blob `a47ca51d`, the one item 28's real-host proof describes.

**What the tests no longer check:**

- whether a refusal gives a reason, with the word list that check used;
- any name where an argument is missing, since "Naming" says there is nothing to name;
- the whole of a refused command: any one of its arguments names it ("Round 6 (PV-U69)" below corrects how that was matched);
- how the script shows a card holding a newline, a case beyond the card's table, which one line cannot hold literally;
- what the ssh-failure message says, so that test's title now claims only a message on stderr.

### Each refusal's reason, as `mini.sh` states it

The line is `mini.sh: refused <what>: <reason>`, printed by `refuse()` with exit 2.

| Refused | What the line names | Reason |
|---|---|---|
| host variable unset or empty | `RIGGER_SECOND_HOST` | it is unset or empty; it names the second host |
| host variable, any other refused value | `RIGGER_SECOND_HOST=<value>` | not a host name, or user@host |
| no arguments | `no action` | the action is one of worktree, sync, run or remove |
| `exec`, `push` | `action <action>` | the action is one of worktree, sync, run or remove |
| `worktree` with no card | `worktree with no card` | a card is an issue number |
| card `012`, `12a`, `1;id` | `card <card>` | a card is a decimal issue number with no leading zero |
| `worktree`, `sync` or `remove 12 extra` | `argument extra` | `<action>` takes only a card |
| `run 12` with no `--` | `run 12` | run takes -- npm test or -- npm run test:host |
| `run 12 --` with `npm ci`, `npm run lint` or `sh -c id` | `run 12 -- <command>` | run takes -- npm test or -- npm run test:host |
| `run 12 -- npm test extra` | `argument extra` | test paths follow a second -- |
| `run 12 -- npm test --` | `-- with no test path` | a second -- is followed by at least one test path |
| test path `../x`, `src/a.mjs`, `test/a.mjs;id`, `test/a b.mjs`, `test/$x` | `test path <path>` | a test path is test/ then letters, digits, '.', '_', '/' or '-' |
| test path `test/../src/a.mjs` | `test path <path>` | a test path holds no .. segment |

Where ssh exits 255 the script prints `mini.sh: the second host could not be reached (ssh exited 255)`
and exits 3.

### Runs

These ran on macOS arm64 27.2.1 with Node v26.13.0, at code commit
`e1b9012e776c4b6d76f883ce2c5f4fdd610f67f3`. The commit that added this section, `7ec75629`,
changed only this journal entry, so it had the same three blobs:

| Blob | Path |
|---|---|
| `a47ca51dfc66fddc8c88af44b3809afcf64852c1` | `tools/coordinator/mini.sh` |
| `998f2ed5780876a6cc718d4f4636ad6d826102b3` | `test/coordinator-launchers.test.mjs` |
| `a4f071e61676fd51125b1672512a7093dae558d3` | `test/coordinator-fixtures.mjs` |

`npm test`, exit 0. The commit hook's own run just before it had the same counts:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 575983.407167
```

`npm run test:host -- test/coordinator-launchers.test.mjs`, exit 0:

```
ℹ tests 62
ℹ suites 0
ℹ pass 62
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 101851.758125
```

### Mutation receipts

32 receipts ran at `e1b9012e`, with the guards listed under "Round 3's mutation receipts". They cover
every receipt whose test changed here. "Last fix (PV-U62)" holds the others, and neither their tests
nor `mini.sh` has changed since.

What a test must still catch was killed each time:

| # | Mutation | First failing assertion |
|---|---|---|
| k01, k02 | a refusal drops what it names | `exec` : names `exec`; host unset : names `RIGGER_SECOND_HOST` |
| k03, k04 | a refusal adds a second line | no arguments, host unset : one non-empty line |
| k05, k06 | a refusal exits 1 | no arguments, host unset : exit status |
| k07, k08 | a refusal calls ssh first | the shared check after every call : login shell, ssh destination |
| k09 | a refusal prints a blank line | no arguments : one non-empty line |
| k10 | `sh -c id` refused as `a command`, unnamed | `sh -c id` : names an argument of the command |
| k11 | an ssh failure exits 0 | `worktree 12` : exit status |
| k12 | `mini.sh` and ssh print nothing on stderr | `worktree 12` : a message on stderr |
| m01 to m05, m15, m16 | the restricted fix's mutations of the same checks | exit status, one line, or the shared check |

Rewordings a judge now rules on by reading survived, as they must:

| # | Message becomes | At `eb3cd975` |
|---|---|---|
| s01, s02, m14 | `request refused: <what>`; `refusing <what>`; `refused <what>`, each with no reason | s01 and s02 passed, m14 failed |
| s03 | `refused executable sh: run supports only npm` | failed |
| s04 | `refused worktree: missing issue number` | failed |
| s05, s06 | `the second host is inaccessible over ssh`; `… via SSH (ssh exited 255)` | failed |
| s07, s08 | `successfully connected to the second host`; `the second host was reached successfully` | passed |
| w03, w04 | the reason first; `ssh cannot connect to the second host` | passed |

The `eb3cd975` column is the round-5 judges' probes for `s01` to `s08`, and "Last fix (PV-U62)" for the
rest.

Two more survive, because the card now leaves them to a judge's reading. `s09` deletes the script's
own ssh-failure line: ssh's line alone keeps stderr non-empty. `m13` drops the exit 255 branch: the
action still fails, with exit 1 and ssh's line. No test now proves that the script adds its own message.

## Round 6 (PV-U69)

Both round-6 judges asked for revision at `7ec75629`, on tests only. `mini.sh` and the fixtures do not
change, so `mini.sh` is still blob `a47ca51d`.

| Item | Finding | Change |
|---|---|---|
| 3 | `refused sh-based commands: …` failed, because a command's argument had to stand as a whole word | the line names a command by holding any of its arguments literally, after the script's own name at its start, whose `sh` would otherwise name `sh -c id` |
| 24 | a `cleanup.tmp` added before the refusal passed, because only the dirty file was read | both dirty-removal cases compare every entry under the mini worktree, before and after: its name, type, mode, and bytes or link target |

**Nothing under the mini worktree is excluded.** The one thing the script's allowed git reads may
rewrite is the index, which `git status` can refresh. A linked worktree's index is in the main
repository's `.git/worktrees/`, outside the directory compared, and its own `.git` is a small file
those reads do not write. The npm stand-in writes nothing there.

### Class searches

Each is the judges' own search, run over `f8e5ca1f`'s tests:

- `git grep -nE 'holdsWord|names an argument of the command|mini\.sh refuses|RIGGER_SECOND_HOST' -- test/`: the variable's definition and the two refusal tests' titles. `holdsWord` is gone.
- `rg -n 'assertRefused|KIND_WORDS|REFUSALS|result\.stderr|no mini worktree|holdsWord' test/coordinator-launchers.test.mjs`, read over this card's cases: one shared refusal check, called by the two refusal tests. The only other text matched is `core.hooksPath`, which item 11 names. No other instance.
- `rg -n 'remove fails over|coord-mini-remove-dirty|mini\(\[.remove' test/coordinator-*.mjs`: the two generated dirty cases, both fixed by the one comparison. The other five calls of `remove` are the `user@host` case and four that must succeed, so none claims an unchanged directory.

### Runs

These ran on macOS arm64 27.2.1 with Node v26.13.0, at code commit
`f8e5ca1fd89d871f756e04f42d8ce9876e059e28`. The commit that added this section, `3c5aff4e`, changed
only this journal entry, so it had the same three blobs:

| Blob | Path |
|---|---|
| `a47ca51dfc66fddc8c88af44b3809afcf64852c1` | `tools/coordinator/mini.sh` |
| `279fae70308ae958c752497b6756d05b7766028a` | `test/coordinator-launchers.test.mjs` |
| `a4f071e61676fd51125b1672512a7093dae558d3` | `test/coordinator-fixtures.mjs` |

`npm test`, exit 0. The commit hook's own run just before it had the same counts:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 571384.656416
```

`npm run test:host -- test/coordinator-launchers.test.mjs`, exit 0:

```
ℹ tests 62
ℹ suites 0
ℹ pass 62
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 105874.766917
```

### Mutation receipts

32 receipts ran at `f8e5ca1f`, with the guards listed under "Round 3's mutation receipts": 24 killed
and 8 survived. Each `e` mutation acts in a dirty `remove`, just before the refusal, and failed both
dirty cases on `the directory holds the same entries with the same contents`.

| # | Mutation | Result |
|---|---|---|
| s10, s11 | the architect's and the reviewer's `refused sh-based commands: …` | survived; both failed at `7ec75629` |
| k13 | the same message with `command` in place of `sh-based commands` | killed, `sh -c id` : names sh or -c or id |
| e01, e06 | a file, or an empty directory, added | killed, both cases; e01 passed at `7ec75629` |
| e02, e03 | `package-lock.json` removed, or renamed | killed, both cases |
| e04, e05 | `package-lock.json`, or the dirty file, appended to | killed, both cases |
| k01 to k10, m01 to m05, m15, m16 | as under "Wording checks removed (PV-U64)" | killed, on the same checks |
| s01 to s04, m14, w03 | as under "Wording checks removed (PV-U64)" | survived, as there |

The `7ec75629` results are the round-6 judges' own probes. The ssh-failure receipts in the section
above stand: neither that test nor `mini.sh` has changed since.

## Round 7 (PV-U70)

The round-7 reviewer found a fault in `mini.sh` at `3c5aff4e`, under item 22: `present()` accepted a
checkout on a local branch, so `sync` moved that branch, `run` started in it and `remove` deleted the
checkout. This fix changed `mini.sh`, and the coordinator ran item 28's real-host proof at `fc07d7a5`.

### The definition against `present()`

Each part of "Terms"' mini worktree was read against the check, and tried on git 2.54.0:

| The card says | At `3c5aff4e` | Now |
|---|---|---|
| at `~/GitHub/rigger-worktrees/<card>-engineer-mini` | git's record names this path, but a symbolic link there to another worktree passed, and `remove` deleted that worktree | no symbolic link at the path |
| of the second host's main repository `~/GitHub/rigger` | checked | unchanged |
| a worktree | checked, but one git records by a relative path (`worktree.useRelativePaths`) was refused | the record is read from its own directory |
| detached | not checked | `git rev-parse --symbolic-full-name HEAD` prints `HEAD`, and `HEAD` names a commit |
| holds no local branch | not checked | also no unfinished rebase or bisect |

**Why two questions about `HEAD`.** git also prints `HEAD` for a branch with no commit, exiting 128, and
for a detached `HEAD` at a commit the repository lacks, exiting 0. `git rev-parse --verify
'HEAD^{commit}'` fails for both, so an unborn or unreadable `HEAD` is refused. Both are the
`rev-parse` item 26 allows.

**Why a rebase or bisect is refused.** `HEAD` is detached during either, and git still refuses to delete
the branch it began on, as `used by worktree`. After a `reset --hard` there, which is what `sync`
does, `git rebase --continue` moved the branch to the wrong history. One begun on a detached `HEAD` is refused too,
since `present()` asks only whether one is unfinished.

**One state is not refused, because it fits the definition:** a detached checkout holding commits no branch
has. `sync` and `remove` leave such commits unreachable, as "Sync follows the pushed head" implies.

### Red before the fix

The new states ran against `3c5aff4e`'s `mini.sh` (blob `a47ca51d`) through `CODEX_TOOLS_DIR`: 4 tests,
0 pass, 4 fail, exit 1. Each of the three generated tests stops at its first failing state, so a
temporary copy printed every state's exit status and what changed. The seven older states were
refused with nothing changed. The new ones:

| State | `sync` | `run` | `remove` |
|---|---|---|---|
| a checkout on a local branch | 0: the branch and checkout moved | 0: a run started | 0: the checkout deleted |
| a symbolic link to another card's checkout | 0: that checkout moved | 0: a run started | 0: that checkout deleted |
| stopped in a rebase of a local branch, with either backend | 0: the checkout moved | 0: a run started | 0: the checkout deleted |
| bisecting a local branch | 0: the checkout moved | 0: a run started | 0: the checkout deleted |
| on a branch with no commit | 1 | 0: a run started | 1 |
| `HEAD` names a commit the repository lacks | 1 | 0: a run started | 1 |

The fourth failure is the relative record: `sync` exited 1 with `no mini worktree for card 12`.

Each state now checks the exit status, every file and link under `rigger-worktrees` with its contents,
every local branch's tip, `git worktree list` with each checkout's `HEAD`, the npm calls and the slot
log. The one test became one per action, each with a fresh fixture per state, so no action's
effect hides another's.

### Class search

`git grep -nE 'NOT_LIVE|coord-mini-absent|where there is no mini worktree' -- test`, the reviewer's own,
finds one state table and its one consumer, which generates the three tests. `rg -n 'present$'
tools/coordinator/mini.sh` finds the check run first by `sync`, `run` and `remove`.

### Runs

These ran on macOS arm64 27.2.1 with Node v26.13.0, at code commit
`bc1a986d9d03058519861a47a5b13ee566f3c8ec`. The commit that added this section, `fc07d7a5`, changed
only this journal entry, so it had the same three blobs:

| Blob | Path |
|---|---|
| `bb2fdd7788a80df88e2fc03bec8e06b1d37570a8` | `tools/coordinator/mini.sh` |
| `f41e9c3f1cc7751123472ac4a1b7f18aeb348cf8` | `test/coordinator-launchers.test.mjs` |
| `a4f071e61676fd51125b1672512a7093dae558d3` | `test/coordinator-fixtures.mjs` |

`npm test`, exit 0. The commit hook's own run just before it had the same counts:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 549570.965
```

`npm run test:host -- test/coordinator-launchers.test.mjs`, exit 0:

```
ℹ tests 65
ℹ suites 0
ℹ pass 65
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 123492.711625
```

### Mutation receipts

61 receipts ran at `bc1a986d`, with the guards listed under "Round 3's mutation receipts": 58 killed
and 3 survived. `p10` to `p12` drop the check from one action, and only that action's test failed.

| # | Mutation | Result |
|---|---|---|
| p01 | any repository accepted | killed, `sync` and `run` : another repository's worktree |
| p02 | git's record of the path not read | killed, `sync` and `run` : an empty directory inside another checkout |
| p03 | a symbolic link accepted | killed, all three actions |
| p04 | a `HEAD` on a branch accepted | killed, all three actions : a checkout on a local branch |
| p05 | `HEAD` need not name a commit | killed, `run` : a branch with no commit |
| p06, p07, p08 | `rebase-merge`, `rebase-apply` or `BISECT_START` not looked for | killed, all three actions, each at its own state |
| p09 | the record read as a full path | killed, the relative-record test |
| p10, p11, p12 | `sync`, `run` or `remove` without `present()` | killed, that action's test |
| m01 to m12, m15 to m24, m26 to m28, m32, m33 | the earlier rounds' mutations of the rest of the script | killed |
| k01 to k13, e01 to e06 | the last two sections' mutations | killed |
| s10, s11, d01 | the two `sh-based` messages; the late ssh return | survived, as they must |

`remove` without `present()` survived at `36575b48`, when git refused every state the test made. It no
longer does.

## Round 8 (PV-U75)

The round-8 reviewer found a fault in `mini.sh` at `fc07d7a5`, under item 22. `present()` compared
git's record with the path's `.git` as files. A copy of another card's checkout whose `.git` was a hard
or symbolic link to that checkout's is one file by that test, so the copy passed. This fix changes
`mini.sh`, so item 28's real-host proof is owed at the new head.

**The check now.** git's record for a worktree is the path of its `.git`. The directory holding that path
must be the requested directory itself, compared with `-ef`:

```
(cd "$dir" && [ "$(dirname "$(cat gitdir 2>/dev/null)")" -ef "$wt" ])
```

- A copy fails it whatever its `.git` is, because the record names the registered directory.
- Another letter case still passes. On this case-insensitive disk, with git's record spelled `second-home` and `HOME` spelled `SECOND-HOME`, `sync` and `remove` each exited 0.
- A record relative to its own directory still passes, in its own test.

**The reviewer's non-blocking point** is a one-line change. The absent-worktree cases checked only the
last ssh call's destination, which the setup's own `worktree` call could supply. They now check that the last
call carries the action under test.

### Red before the fix

`NOT_LIVE` gains the two link kinds. Against `fc07d7a5`'s `mini.sh` (blob `bb2fdd77`): 3 tests, 1 pass,
2 fail, exit 1. `sync` and `run` each stopped at the hard link's exit status. A temporary copy that
printed every state gave the same result for both link kinds, and every older state was refused with
nothing changed:

| Action | Hard or symbolic link, before | Now |
|---|---|---|
| `sync` | 0: the other checkout's `HEAD` moved, and files changed | 1, nothing changed |
| `run` | 0: a run started in the copy | 1, nothing changed |
| `remove` | 1, nothing changed: git itself refuses the copy | 1, nothing changed |

The reviewer's reproduction script, run as it stands, printed the reviewer's table before the fix. After it, all nine
lines show exit 1, `"moved":false`, an empty status, `"slot":false` and no npm call.

### Class search

`rg -n ' -ef ' tools/coordinator/mini.sh` finds two comparisons: the repository's `.git` directory,
and the one fixed here. `rg -n 'present$' tools/coordinator/mini.sh` finds the check run first by `sync`, `run` and
`remove`.

### Runs

These ran on macOS arm64 27.2.1 with Node v26.13.0, at code commit
`87d92895824bcc4359b89f6b7882ebdc82e7498c`. The commit that adds this section changes only this
journal entry, so `git diff --name-only 87d92895 HEAD` lists only this file, and the head has the
same three blobs:

| Blob | Path |
|---|---|
| `2ad80b7ad239816815732fe2cc119031c4003eb1` | `tools/coordinator/mini.sh` |
| `1741aeb39f8b8a64511b8505575cf5c9591c821c` | `test/coordinator-launchers.test.mjs` |
| `a4f071e61676fd51125b1672512a7093dae558d3` | `test/coordinator-fixtures.mjs` |

`npm test`, exit 0. The commit hook's own run just before it had the same counts:

```
ℹ tests 6813
ℹ suites 0
ℹ pass 6811
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 543053.056542
```

`npm run test:host -- test/coordinator-launchers.test.mjs`, exit 0:

```
ℹ tests 65
ℹ suites 0
ℹ pass 65
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 128699.134583
```

### Mutation receipts

63 receipts ran at `87d92895`, with the guards listed under "Round 3's mutation receipts": 60 killed
and 3 survived. Two are new:

| # | Mutation | Result |
|---|---|---|
| p13 | the record compared with the path's `.git` as files, as before | killed, `sync` and `run` : the hard-linked copy |
| p14 | `mini.sh` stops before ssh, for any action but `worktree`, once ssh has been called | killed, all three actions : it reached the second host |

The other 61 are round 7's, with the same results: `p02` and `p09` mutate the new comparison, the rest
of the `p`, `m`, `k` and `e` mutations were killed, and `s10`, `s11` and `d01` survived, as they must.
