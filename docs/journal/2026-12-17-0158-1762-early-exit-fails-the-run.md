<!-- ABOUTME: Records #1762's change: a test file whose process exits 0 before all its tests have reported now fails the suite run and is named, with the runs each acceptance item asks for. -->
# A test file that exits 0 before its tests have reported fails the run

Node's test runner judges a file by the results it received and the process's exit code. A worker
that exits 0 partway leaves the runner nothing to fail, so the run was green. Now each test
worker holds a marker until its root test's report stream has ended. The runner process reads how
each of its own workers ended from Node's `child_process` diagnostics channel. `test/suite.sh`
then fails the run with one line per file whose worker exited 0 still holding a marker:

```
npm test: <file>: its process ended before all its tests had reported
```

The code is commit `d046b050`, and `4e9402f3` after round 1's judging, which changed only the
new tests ("Round 2" below). `a9a1ad84` then merged `main` and re-pinned the merged
`test/suite.sh` ("The merge with main" below). For round 3, `527b02c0` merges `main` again and
`8df8fb75` changes only the new tests ("Round 3" below). The commits after `8df8fb75` change
only this file. Every run below
is on macOS 27.2.1, arm64, Node v26.13.0, and every suite run went through
`tools/coordinator/suite-slot.sh`. Paths under a temporary directory are shown as `<tmp>`, and
fixture files outside the checkout as `<scratch>`.

## Why a crashed file gets no line

The card accepts either outcome for a file that ends with a nonzero code or a signal. Where the
line appears, it must be true of that file. A marker alone cannot meet that: a file can crash
after its last test has reported. Two throwaway probes showed it. Each ran plain `node --test`
with the marker half of the design preloaded, and no channel, on one file holding
`test('a', () => {})` and a file-level `after` hook that waits two turns and then ends the
process.

With `process.exit(1)` in the hook:

```
✔ a (0.20275ms)
MARK k3afterexit1.test.mjs code=1 signal=null
✖ f/k3afterexit1.test.mjs (85.681916ms)
ℹ tests 2
ℹ pass 1
ℹ fail 1
```

With `process.kill(process.pid, 'SIGKILL')` in the hook:

```
✔ a (0.167209ms)
MARK k5aftersignal.test.mjs code=null signal=SIGKILL
✖ f/k5aftersignal.test.mjs (84.564625ms)
ℹ tests 2
ℹ pass 1
ℹ fail 1
```

In both, the file's only test reported, and the marker was still held when the process ended. A
line from the marker alone would have said the process ended before all its tests had reported,
which was false. A worker cannot see its own `SIGKILL`, so the exit status is read in the runner
instead. A file that crashes is left to the failure it already causes (#1675).

## The channel

Node's documentation of `diagnostics_channel` lists `child_process`, "Emitted when a new process
is created", with a `ChildProcess` payload, under "Built-in Channels". It does so in the docs for
v24.0.0, v24.x, v25.x and v26.13.0, read from `nodejs.org/docs/<version>/api/diagnostics_channel.md`
on 2026-12-16. `package.json` asks for Node `>=24`, so every supported version documents it. The
module itself is marked `Stability: 2 - Stable` in all four. The built-in channels are marked
`Stability: 1 - Experimental` in all four: as a section in v24.0.0, and under "Process" in the
later three.

The probe above, with the channel half added, named the early end for X1 to X9 on Node v24.22.2 as
well as v26.13.0. That is a probe, not the committed tests.

The channel reports only processes that the subscribing process creates. In the probe, the runner
saw an exit for each of its workers, and none for a process that a test file started itself
(`spawn(process.execPath, ['-e', 'process.exit(0)'])`). The runner's other children, such as the
host tier's Temporal dev server, hold no marker, so they are ignored.

## The committed tests

Three tests at the end of `test/suite-tiers.test.mjs`, in the host tier. Each writes its fixture
files at run time and runs `npm test` over them. None declares `// proves`. Each is a harness
diagnostic: it checks how this repository's own suite reports a test file's run. A search of
`docs/spec/requirements.md` for `npm test`, `test file`, `node --test` and `suite.sh` found
no requirement about the suite's own reporting; its rows bind Rigger the product.

- `a test file whose process exits 0 before all its tests have reported fails the suite, which
  names it` checks that an early exit fails the run and is named, with one subtest for each of
  X1 to X9.
- `a test file that runs to its end is not called ended early, and passes the suite unless a test
  failed` checks that a file that ends normally is never named, with C1 to C4 and the card's file
  with one passing and one failing test. That last one must exit nonzero.
- `a run over a file that ends early and a file that does not names only the first` checks that
  the line names the right file in a run of two.

No existing line under `test/` changed outside `test/suite.sh` and `test/suite-guard.cjs`.
`git diff c46405f8 d046b050 -- test/suite-tiers.test.mjs` only adds lines. So no rewritten test
is owed a note under `D33` rule 3, condition 2.

## The tests at the head

`npm run test:host -- test/suite-tiers.test.mjs test/suite-test-bound.test.mjs`, with the change
as committed in `d046b050`, exit 0:

```
  ✔ X1: process.exit(0) in the second of three tests (769.365667ms)
  ✔ X2: process.exit(0) in a second subtest (754.952375ms)
  ✔ X3: process.exit(0) as the file loads (751.842125ms)
  ✔ X4: process.exit(0) in a file-level before hook (748.828542ms)
  ✔ X5: process.exit(0) in a file-level after hook (750.743667ms)
  ✔ X6: process.exit(0) in a microtask a throwing test queued (747.714792ms)
  ✔ X7: process.reallyExit(0) in the second of three tests (746.7365ms)
  ✔ X8: process.exit() with no code in the second of three tests (748.877125ms)
  ✔ X9: process.exit(0) in a file-level after hook behind a failed test (748.709667ms)
▶ a test file that runs to its end is not called ended early, and passes the suite unless a test failed
  ✔ C1: three passing tests (745.584667ms)
  ✔ C2: a subtest, a skipped test and a todo test (744.980625ms)
  ✔ C3: a name pattern that matches one of three tests (754.443708ms)
  ✔ C4: a worker thread that calls process.exit(0) (758.068958ms)
  ✔ one passing and one failing test (752.057709ms)
✔ a test file that runs to its end is not called ended early, and passes the suite unless a test failed (3755.414334ms)
✔ a run over a file that ends early and a file that does not names only the first (755.556875ms)
ℹ tests 577
ℹ pass 577
ℹ fail 0
```

## The tests with the suite restored to the merge base

At `d046b050`, `test/suite.sh` and `test/suite-guard.cjs` were checked out from the merge base
`c46405f8`. Then `npm run test:host -- --test-name-pattern='process exits 0 before|runs to its end
is not called|names only the first' test/suite-tiers.test.mjs` was run, and it exited 1. Each of
X1 to X9 failed on the assertion that its run exits nonzero:

```
✖ X1: process.exit(0) in the second of three tests (714.528666ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X2: process.exit(0) in a second subtest (707.308792ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X3: process.exit(0) as the file loads (709.038708ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X4: process.exit(0) in a file-level before hook (708.647292ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X5: process.exit(0) in a file-level after hook (699.3385ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X6: process.exit(0) in a microtask a throwing test queued (700.795875ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X7: process.reallyExit(0) in the second of three tests (709.089125ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X8: process.exit() with no code in the second of three tests (712.89175ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ X9: process.exit(0) in a file-level after hook behind a failed test (706.669333ms)
  AssertionError [ERR_ASSERTION]: the run must exit nonzero
✖ a run over a file that ends early and a file that does not names only the first (726.298ms)
ℹ tests 17
ℹ pass 6
ℹ fail 11
```

C1 to C4 and the failing-test file passed. The two-file run failed on its own first assertion,
that the run exits nonzero; its output reported `pass 4`. Both files were then checked out from
`d046b050` again, and `git status` was clean.

## An edit to a file on the converting list

At `d046b050`, X1's last two tests were appended to `test/stand-in-warming.test.mjs`:

```
+test('exits', async () => { await new Promise((resolve) => setImmediate(resolve)); process.exit(0); });
+test('never reached', () => { throw new Error('unreported failure'); });
```

`npm test -- test/stand-in-warming.test.mjs` exited 1. The runner reported the file's ten tests
before them and nothing of the two:

```
ℹ tests 10
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
...
npm test: test/stand-in-warming.test.mjs: its process ended before all its tests had reported
```

The file was then checked out from `d046b050` again, so the edit is not at the head.

## An edit to a file on the host list

`test/process-table.test.mjs` is on `host_tests`, and it starts no suite of its own: it names
neither `suite.sh`, `test:host`, `npm` nor `--test`. At `d046b050`, X1's same two tests were
appended to it. `npm run test:host -- test/process-table.test.mjs` exited 1:

```
✔ the process table selects one process group without selecting its session (25.135916ms)
✔ the process table reports an unreaped command exit as a hexadecimal wait status (6.448125ms)
ℹ tests 2
ℹ pass 2
ℹ fail 0
...
npm test: test/process-table.test.mjs: its process ended before all its tests had reported
```

The file was then checked out from `d046b050` again, so the edit is not at the head.

An earlier try used `test/path-spelling.test.mjs`, the file the card's PM used. That file starts
suites of its own, so the item does not take it. It also exited 1 and named the file.

## Mutations

Each receipt is `npm run mutation:receipt` at `d046b050`, against `test/suite-tiers.test.mjs`
with `--test-name-pattern 'process exits 0 before|runs to its end is not called|names only the
first'` and `--timeout 300`. For each, the anchor was found once as expected, the diff shows the
replacement, and the unmutated run passed all 17 tests. The file's hash after the run equals its
preimage, `b0dc7740...9169`.

**Nothing published on the channel.** The runner subscribes to a channel Node never publishes
on: anchor `subscribe('child_process',`, replacement `subscribe('child_process.silent',`. Status
`killed`. Each of X1 to X9 failed on `the run must exit nonzero`, and so did the two-file test.
C1 to C4 and the failing-test file passed. So the check cannot go quiet unseen if Node stops
publishing on the channel.

**No marker ever removed.** The worker keeps its marker whatever it reports: anchor
`  rootTest().reporter.once('end', () => unlinkSync(marker));`, replacement `  rootTest();`.
Status `killed`. C1 to C4 failed, as did their parent test with `'4 subtests failed'` and the
two-file test. X1 to X9 passed, and so did the failing-test file, whose run already exits 1.

## Two runs at once, and a run after a killed one

The script ran at `d046b050` with every run under one shared `TMPDIR` in `<scratch>`. It ran
`sh test/suite.sh` on three fixtures outside the checkout:
- `endless.test.mjs`: a passing test, then one that waits a turn forever;
- `whole.test.mjs`: one passing test;
- `early.test.mjs`: X1's last two tests.

```
-- endless running
marker held by endless.test.mjs
beside=0 lines=0
marker held by endless.test.mjs
-- endless killed status=137
marker held by endless.test.mjs
after=0 lines=0
pair-early=1 lines=1
pair-whole=0 lines=0
left=       0
```

Read from the top:
1. `whole` ran beside the endless run while its marker was held, and exited 0 with no early-end
   line.
2. The endless run's shell was then sent `SIGKILL`. Its marker was still there.
3. `whole` ran again after that and still exited 0 with no line.
4. `early` and `whole` were then started together. `early` exited 1 with its one line, and
   `whole` exited 0 with none.
5. No process naming the fixtures was left.

Each run keeps its markers in the directory `test/suite.sh` makes with `mktemp` for that run, and
sets the variables naming them afresh. So no run reads another's markers. The early run's line:

```
npm test: <scratch>/early.test.mjs: its process ended before all its tests had reported
```

## The pins

`.github/workflows/ci.yml` changes only the two `projectSources` lines. `shasum -a 256` at
`d046b050`:

```
8578d0e95f95932e383ab92650e3e2e7dbc5a7db3cdf983a3a03245413ccfe67  test/suite.sh
b0dc77406a515521d11ec805a30bf2e2fb6323a495d794302229fa0109309169  test/suite-guard.cjs
```

Those are the values the two lines now hold.

## The whole suite

The baseline was measured at `b3ff6b53`, before any change. `main` then moved to `c46405f8`,
changing only files under `docs/`. `npm test` exited 0 with 6875 tests, 6873 passed and 2 todo.
`npm run test:host` exited 0 with 3122 tests, 3017 passed and 105 skipped.

At `d046b050`, on the second Mac (macOS 27.2.1, arm64, Node v26.13.0):

`npm test` exited 0:

```
ℹ tests 6875
ℹ suites 0
ℹ pass 6873
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

`npm run test:host` exited 0:

```
ℹ tests 3139
ℹ suites 0
ℹ pass 3034
ℹ fail 0
ℹ cancelled 0
ℹ skipped 105
ℹ todo 0
```

Neither run printed an early-end line, so no test file on `main` ends early in either tier. The
host tier holds 17 more tests than the baseline: the three added here and their 14 subtests.

## Round 2

The architect judged round 1 at `1b0129ba` and found item 9 unmet. The X cases and the two-file
test decided which file the line named by a substring of its relative spelling. So a line naming
`early.test.mjs.other.test.mjs`, a file never given, passed. A line naming the same fixture by
its absolute path failed, although it names the same file.

`4e9402f3` changes only those assertions in `test/suite-tiers.test.mjs`, by adding lines.
`namedFiles` takes every run of characters between whitespace and colons in the line, resolves
it from where `npm test` ran, keeps those that are existing files, and returns their real paths.
- Each X case requires exactly the early fixture's real path.
- The two-file test requires exactly the early fixture's, which also excludes the completed one.

`git grep -n -F 'endedEarly[0].includes(' -- test` now finds nothing. No other test checks the
line. The guard and `test/suite.sh` are unchanged, so the pins in `ci.yml` still hold.

### Receipts at `4e9402f3`

Both use the architect's command: `npm run mutation:receipt -- --source test/suite-guard.cjs
--anchor 'writeFileSync(marker, file);' --count 1 --replacement <below> --test
test/suite-tiers.test.mjs --test-name-pattern 'process exits 0 before|names only the first'
--timeout 300`. For each, the anchor was found once as expected, the diff shows the replacement,
the unmutated run passed all 11 tests, and the file's hash after the run equals its preimage,
`b0dc7740...9169`.

**A longer path sharing the prefix:** `writeFileSync(marker, file + '.other.test.mjs');`. Status
`killed`. The mutant run exited 1, and every selected test failed on the new assertion:

```
fail  X1: process.exit(0) in the second of three tests | that line must name <tmp>/.../rigger-early-end-Bg94bc/early.test.mjs and no other file
...
fail  X9: process.exit(0) in a file-level after hook behind a failed test | that line must name <tmp>/.../rigger-early-end-49gRPq/early.test.mjs and no other file
fail  a test file whose process exits 0 before all its tests have reported fails the suite, which names it | '9 subtests failed'
fail  a run over a file that ends early and a file that does not names only the first | the line must name <tmp>/.../rigger-early-end-ajscIi/early.test.mjs, not <tmp>/.../rigger-early-end-ajscIi/whole.test.mjs
```

X2 to X8 failed the same way.

**The same file by its absolute path:** `writeFileSync(marker,
require('node:path').resolve(file));`. Status `survived`, as it should. The mutant run exited 0,
and all 11 tests passed.

### Runs at `4e9402f3`

`npm run test:host -- --test-name-pattern='process exits 0 before|runs to its end is not
called|names only the first' test/suite-tiers.test.mjs` exited 0. X1 to X9, C1 to C4, the
failing-test file and the two-file test all passed:

```
ℹ tests 17
ℹ pass 17
ℹ fail 0
```

With `test/suite.sh` and `test/suite-guard.cjs` checked out from the merge base `c46405f8`, the
same command exited 1. Each of X1 to X9 failed on `the run must exit nonzero`, and the two-file
test failed on its own first assertion that the run exits nonzero:

```
  ✖ X1: process.exit(0) in the second of three tests (871.991375ms)
  ✖ X2: process.exit(0) in a second subtest (815.46175ms)
  ✖ X3: process.exit(0) as the file loads (799.664208ms)
  ✖ X4: process.exit(0) in a file-level before hook (796.330292ms)
  ✖ X5: process.exit(0) in a file-level after hook (798.449625ms)
  ✖ X6: process.exit(0) in a microtask a throwing test queued (801.482042ms)
  ✖ X7: process.reallyExit(0) in the second of three tests (821.670666ms)
  ✖ X8: process.exit() with no code in the second of three tests (802.466292ms)
  ✖ X9: process.exit(0) in a file-level after hook behind a failed test (792.727041ms)
✖ a run over a file that ends early and a file that does not names only the first (824.013208ms)
ℹ tests 17
ℹ pass 6
ℹ fail 11
```

Nine of the failures were `AssertionError [ERR_ASSERTION]: the run must exit nonzero`. Both files
were checked out from `4e9402f3` again, and `git status` was clean.

The converting-list and host-list edits above ran at `d046b050`. Their result depends only on
`test/suite.sh` and `test/suite-guard.cjs`, which are byte-identical at `4e9402f3`.

On this laptop, macOS 27.2.1, arm64, Node v26.13.0, at `4e9402f3`:

`npm test` exited 0:

```
ℹ tests 6875
ℹ suites 0
ℹ pass 6873
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

`npm run test:host` exited 0:

```
ℹ tests 3139
ℹ suites 0
ℹ pass 3035
ℹ fail 0
ℹ cancelled 0
ℹ skipped 104
ℹ todo 0
```

Neither run printed an early-end line.

## The merge with main

`main` had moved on: `1eddd505` added `test/activities-host.test.mjs` to `host_tests` and
re-pinned `test/suite.sh`. `a9a1ad84` merges `origin/main` without rebasing, and Git merged
`test/suite.sh` and `test/suite-tiers.test.mjs` cleanly. The only conflict was the
`test/suite.sh` pin in `.github/workflows/ci.yml`. It now holds the merged file's SHA-256, and
the guard keeps this card's pin. `shasum -a 256` at `a9a1ad84`:

```
c9bb64ea7382cb51aa7307555c7e636b5434ca0b1116109862326793f695dc87  test/suite.sh
b0dc77406a515521d11ec805a30bf2e2fb6323a495d794302229fa0109309169  test/suite-guard.cjs
```

The first try at the merge commit ran its hook's `npm test` while the laptop slept, and failed.
Tests that spanned the sleep hit the per-test bound. `test/activities.test.mjs`, new on `main`,
failed to load: this worktree's dependencies predated `@temporalio/testing`, which `main` added.
That file's process exited nonzero, so it got no early-end line, as intended. After `npm ci`,
the commit's hook passed. All of the runs below are on this laptop, macOS 27.2.1, arm64, Node
v26.13.0, at `a9a1ad84`.

`npm test` exited 0:

```
ℹ tests 6904
ℹ suites 0
ℹ pass 6902
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

`npm run test:host -- test/suite-tiers.test.mjs test/activities-host.test.mjs` exited 0:

```
ℹ tests 574
ℹ suites 0
ℹ pass 574
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

`npm run test:host` exited 0:

```
ℹ tests 3168
ℹ suites 0
ℹ pass 3064
ℹ fail 0
ℹ cancelled 0
ℹ skipped 104
ℹ todo 0
```

None of the three runs printed an early-end line, so no test file on the merged `main` ends
early in either tier.

### The failed first try at the merge commit

The log of that try is kept, and its failure output is quoted below. The try committed the
merge of `c2f8bd3a` and `e44fa7db` that became `a9a1ad84`, and ran on this laptop through the
slot, with hooks on. The slot queued it from 2026-12-17 21:53Z, behind three other jobs. The
hook's `npm test` was running when the laptop slept, from about 01:35Z to 06:50Z on
2026-12-18. The commit ended at 07:19:14Z with status 143, a SIGTERM. Nothing recorded which
process sent the signal. The commit was not made, and the merge stayed staged.

The log has 14596 lines and ends inside the runner's failure list, with no summary lines. The
quote omits two kinds of line:
- The run's passing progress.
- The progress lines for failed tests, which the failure list repeats. Three of them are
  missing from the list because the list is cut off, and they are given after the quote.

The quote gives, in log order:
1. Every line the suite itself printed about a test.
2. The load failure of `test/activities.test.mjs`.
3. The whole failure list.

The quote stands for each private detail with a placeholder:
- `<worktree>` for the worktree.
- `<tmp>` for the temporary directory.
- `<pid>` for a process id.
- `<addr>` for a local socket's protocol, address and port.
- `<prefix>` for where Node is installed.

Lines holding only whitespace are shown empty. The rest of the text is as the run printed it.

````
deterministic tier: test/acceptance-merge.test.mjs: once leaves the pull unmerged when a sound judge counts too few items cannot arm setTimeout with delay 300000
node:internal/test_runner/harness:124
      throw err;
      ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@temporalio/testing' imported from <worktree>/test/activities.test.mjs
    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:343:9)
    at packageResolve (node:internal/modules/esm/resolve:751:25)
    at moduleResolve (node:internal/modules/esm/resolve:840:18)
    at defaultResolve (node:internal/modules/esm/resolve:973:11)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:708:20)
    at #resolveAndMaybeBlockOnLoaderThread (node:internal/modules/esm/loader:728:38)
    at ModuleLoader.resolveSync (node:internal/modules/esm/loader:766:56)
    at #resolve (node:internal/modules/esm/loader:690:17)
    at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:610:35)
    at ModuleJob.syncLink (node:internal/modules/esm/module_job:277:33) {
  code: 'ERR_MODULE_NOT_FOUND'
}

Node.js v26.13.0
✖ test/activities.test.mjs (202.046209ms)
npm test: test/answered-escalation.test.mjs: "every in-scope row of where an answered card's maker starts holds in each column it names, through once" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
deterministic tier: test/answered-escalation.test.mjs: fresh, then continuing cannot arm setTimeout with delay 1000
deterministic tier: test/answered-escalation.test.mjs: fresh, then continuing cannot arm setTimeout with delay 300000
npm test: test/answered-escalation.test.mjs: "every maker dispatched after the answers, fresh, continuing, after provisioning or retried, is given each answered escalation its composition read holds, oldest first, recorded before its dispatch, and no comment outside an answer" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "an answered Review card whose rounds were all spent before the answer is continued, the rounds ruled before its maker exited spend none, and each round after spends one up to the bound" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "an answered card's ruling under a marker with no dispatch id, or one whose id has no start in the record, comes before the answer: it spends no round, and a critical one escalates nothing" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "an answered card in review, in coding or in the owner's column whose fault that must not merge was ruled before the answer is continued, given that verdict, and escalates nothing" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "an answered card in the owner's column whose agent judge ruled a fault that must not merge before the answer has its maker given that judge's verdict and required action" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "an answered card in the owner's column whose owner marker names a provider, beside a reviewer's revision, moves to review as with no owner marker, escalating nothing, and the maker a later pull dispatches is given no part of that marker" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "an answered Review card whose judges are all sound at its head is answered as a sound card at the merge base" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "where the owner's answer cannot be read, a card that would be refused, in coding too, or whose rounds are spent gets no maker, names the card and the read, escalates and holds nothing, and is read again at a later pull" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "an answered card whose line of work moves or is gone after its maker's composition read gets no maker at that pull, and the next pull reads the forge again" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/answered-escalation.test.mjs: "a Ready card that reaches the board after an answered card's line of work moves, or is deleted, at its maker's composition is pulled later in the same run and has its maker dispatched" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/attempt.test.mjs: "given a kind listing steps a then b, step b's dispatch.start comes after step a's dispatch.end in the event stream" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/attempt.test.mjs: "given a card's attempt, every step's dispatch has an id L3 allocated, and no two dispatches in the event stream share one" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/attempt.test.mjs: "settled is called once for a card whose maker the stand-in ran" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/attempt.test.mjs: "given three cards attempted at once, every dispatch.start in the run names a workspace" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/clock-firing.test.mjs: "F1: every known issue remains the scan floor through refused and successful later steps" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/data-ref.test.mjs: "P1: with refs/rigger/events absent on origin, the push creates it with a commit that has no parent, and answers pushed with no parent" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/data-ref.test.mjs: "P16: where origin holds refs/remotes/refs/rigger/events/HEAD, with the data ref absent and present, the push answers failed naming it, writes nothing, and leaves origin's refs unchanged" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/data-ref.test.mjs: "I2: where another writer's push lands after the push side's git ls-remote and before its git push, the push answers refused with git's non-fast-forward text, and origin's ref names the other writer's commit" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/data-ref.test.mjs: "P20: with origin's push URL set to a second bare repository in the pushing repository's own config, the push answers pushed to that repository, and the data ref at origin's URL is unchanged" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/data-ref.test.mjs: "P24: where origin's URL holds the branch refs/heads/refs/rigger/events and the push URL holds no colliding ref, the push answers pushed, because the fetch URL is not read, and origin's URL is unchanged" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/doctor.test.mjs: "when the configured board cannot be read, the reachability line fails, carrying the read side's message naming the board, its owner and gh's first line" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/environment-retry.test.mjs: "run holds a maker failure after two attempts while another maker frees a slot" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/environment-retry.test.mjs: "run dispatches a judge whose scratch directory was made, as it did before a judge's scratch directory not made was withheld" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/environment-retry.test.mjs: "for a judge withheld because its scratch directory was not made, L2 answers neither again nor hold" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/environment-retry.test.mjs: "each judge entry point and directory refusal retains every panel outcome before one escalation" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/environment-retry.test.mjs: "source cause R18 probe-skill-path comes from the Codex probe and is carried by L1" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/environment-retry.test.mjs: "a panel containing an R38 scratch event refusal performs no retry of its other judge" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/environment-retry.test.mjs: "source inventory covers each unreadable Codex skill answer shape" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/facts-pull.test.mjs: "given a Review card with no pull request and no line of work on the forge, L3 makes its workspace and dispatches its steps and maker, and the card is in coding while its maker runs" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/fake-gh.test.mjs: "the fake gh reads a card issue’s comments separately from its pull request comments" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/fake-gh.test.mjs: "each write the real adapter issues through the fake gh appears in the fake board's write record, in order" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/fake-gh.test.mjs: "a diff the fake gh declines to serve is rejected by the repository read, naming the pull request and the reason" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/fake-gh.test.mjs: "gh pr create on the fake gh opens a pull request from a branch the local origin holds, at that branch's head, which the repository reads then see" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/fake-gh.test.mjs: "an agent command the fake gh does not model fails, printing itself, and changes nothing" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/fake-gh.test.mjs: "the repository read answers each issue the fake gh holds: every label past one page in order, a closed one as an open one, an empty body, and null for an issue in another repository, a pull request and nothing" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "postIssueComment preserves existing issue state on a scripted HTTP refusal" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "check run completed/cancelled answers failed" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "check run pending/none answers pending" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "a check run success and commit status pending under one context answer pending" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "effective rules: rules on a second page" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "a failed pinned check wins when another pinned check passes" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "comment author permission maintain is read from the forge" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "a deleted comment is absent from the read" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/forge-contract.test.mjs: "a successful merge sends the expected SHA and merge method" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/hand-label.test.mjs: "L2 refuses a Ready card carrying a hand label before it settles a kind, the acceptance form or a role" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/hand-label.test.mjs: "every in-scope row of a card in Ready carrying a hand label holds through plan, once and run" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
deterministic tier: test/hand-label.test.mjs: a card carrying `Hand-Work` under a declared `hand-work` carries a hand label cannot arm setTimeout with delay 1000
npm test: test/hand-label.test.mjs: "under a config declaring no hand label, four cards carrying `hand-work`, one per column, are answered as at the merge base" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/hand-label.test.mjs: "a card claimed before the first read that found its hand label runs its attempt to its end, its step and its maker included" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/judge-directory.test.mjs: "given a root spelled in another case than the directory on disk, on a volume that folds case, a second make through that root replaces the judge's directory at this attempt's commits" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/judge-directory.test.mjs: "given a judge directory holding, besides main and head, a symbolic link to a detached worktree of the repository outside it, L1 fails naming the path, and that worktree, its registration and its files are unchanged afterwards" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/judge-dispatch.test.mjs: "1437 unreadable record: once records the second failure without escalation and names the unreadable stream" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/kept-output.test.mjs: "O9: provisioning output is excluded while the following agent output is kept" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/loop.test.mjs: "given concurrency 2 and cards A, B and C, where A's dispatch returns before B's, C's dispatch starts before B's returns" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/loop.test.mjs: "a card whose dispatch throws frees its slot, and its hold leaves the next pullable card unclaimed" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/loop.test.mjs: "given a board that refuses every claim move, cards 1, 2 and 3 in ready and concurrency 2, the board receives no read after the first refused claim move during one run" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/loop.test.mjs: "given concurrency 3 and four cards L2 would dispatch, the most cards in flight at any moment is exactly 3" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/loop.test.mjs: "a continuing maker stays in coding after the forge shows the old head through the read at 60 seconds" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/loop.test.mjs: "a merge answer takes a claim, records its pull and holds no slot, leaving the sole slot for a Ready maker under pull and run" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/maker-git.test.mjs: "a Claude maker dispatch equals the merge base whole, prompt included" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/maker-no-pull-request.test.mjs: "N5: a pull request the maker opened that L2's one read after the exit does not show escalates the card, after one read and no read again" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/maker-no-pull-request.test.mjs: "a continuing maker that exits 0 and leaves no open pull request is not escalated under R-LOOP-21, and its card stays in Coding" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/maker-no-pull-request.test.mjs: "a fresh maker that exits 0 where L2 reads one open pull request from its line of work is not escalated under R-LOOP-21, and its card moves to review" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/mixed-judges.test.mjs: "row 2: pulled for its judges alone, reviewer Fs: the pull's failure carries card #7 with each judge in L2's order, by role and outcome, failure or withholding, and names each judge that failed and why" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/mixed-judges.test.mjs: "row 21: claimed for its maker, then its judges, reviewer H, architect Fl: the pull's failure carries card #3 with each judge in L2's order, by role and outcome, failure or withholding, and names each judge that failed and why" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/mixed-judges.test.mjs: "row 22: claimed for its maker, then its judges, reviewer H, architect W: the pull settles, and its answer for card #3 carries only the judges that handed back" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
npm test: test/mixed-judges.test.mjs: "row 32: two cards in two pulls at concurrency 1, both mixed: run's failure carries each pull's own failure, each with its own card's judges under that card's number" exceeded the per-test bound of 406000 ms; traces are kept at <tmp>/rigger-suite-trace.drG0Ev
✖ failing tests:

test at test/acceptance-merge.test.mjs:73:1
✖ once leaves the pull unmerged when a judge leaves an item unmet (1033740.267875ms)
  'test timed out after 60000ms'

test at test/acceptance-merge.test.mjs:82:1
✖ once leaves the pull unmerged when a sound judge counts too few items (685.574875ms)
  AssertionError [ERR_ASSERTION]: rigger once: deterministic tier: test/acceptance-merge.test.mjs: once leaves the pull unmerged when a sound judge counts too few items cannot arm setTimeout with delay 300000

  1 !== 0

      at judged (file://<worktree>/test/acceptance-merge.test.mjs:62:12)
      at async TestContext.<anonymous> (file://<worktree>/test/acceptance-merge.test.mjs:83:17)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/activities.test.mjs:1:1
✖ test/activities.test.mjs (202.046209ms)
  'test failed'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | none / Ready (1032421.317791ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:213:1
✖ every in-scope row of where an answered card's maker starts holds in each column it names, through once (1032421.962792ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:320:11
✖ fresh, then continuing (3159.687875ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /This is a continuing attempt on its open pull request/. Input:

  'Rigger dispatched this session, unattended, as the maker for card #10.\n' +
    "This workspace is on the card's line of work, the branch `rigger-10`.\n" +
    'Once your work meets every acceptance item below, open a pull request from `rigger-10`.\n' +
    'Never switch this workspace off `rigger-10`, never detach `HEAD`, and never add a worktree inside this workspace.\n' +
    'Where you cannot meet an acceptance item, write this block to `.rigger-escalation.md` in the directory this session started in, filling each field:\n' +
    '```rigger-escalation\n' +
    'category: <recorded-decision, critical, or ambiguous>\n' +
    'item: <the item ordinal>\n' +
    'reason: <one line naming why>\n' +
    'dispatch: d-6e74bc75-023c-4e76-8e4b-af8184491b6d\n' +
    '```\n' +
    'Count the item ordinal from 1 over the acceptance items in the evidence below, in order.\n' +
    'Write the note once, never edit it, then run exactly `gh issue comment 10 --body-file .rigger-escalation.md` from the directory this session started in and end your session after posting it.\n' +
    'The owner has answered escalations of this card. Each follows, oldest first, with what the owner answered; act on every answer.\n' +
    'Escalation 1 (ambiguous): Which colour should the widget turn?\n' +
    "The owner's answer, comment 1:\n" +
    'Blue.\n' +
    'Escalation 2 (critical): The widget overheats.\n' +
    "The owner's answer, comment 1:\n" +
    'Cap it at 40 degrees; keep $& and $$ as written.\n' +
    '\n' +
    'Card #10: Card 10\n' +
    '\n' +
    'Acceptance:\n' +
    '- The widget turns blue when pressed.\n'

      at TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:329:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:320:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: "Rigger dispatched this session, unattended, as the maker for card #10.\nThis workspace is on the card's line of work, the branch `rigger-10`.\nOnce your work meets every acceptance item below, open a pull request from `rigger-10`.\nNever switch this workspace off `rigger-10`, never detach `HEAD`, and never add a worktree inside this workspace.\nWhere you cannot meet an acceptance item, write this block to `.rigger-escalation.md` in the directory this session started in, filling each field:\n```rigger-escalation\ncategory: <recorded-decision, critical, or ambiguous>\nitem: <the item ordinal>\nreason: <one line naming why>\ndispatch: d-6e74bc75-023c-4e76-8e4b-af8184491b6d\n```\nCount the item ordinal from 1 over the acceptance items in the evidence below, in order.\nWrite the note once, never edit it, then run exactly `gh issue comment 10 --body-file .rigger-escalation.md` from the directory this session started in and end your session after posting it.\nThe owner has answered escalations of this card. Each follows, oldest first, with what the owner answered; act on every answer.\nEscalation 1 (ambiguous): Which colour should the widget turn?\nThe owner's answer, comment 1:\nBlue.\nEscalation 2 (critical): The widget overheats.\nThe owner's answer, comment 1:\nCap it at 40 degrees; keep $& and $$ as written.\n\nCard #10: Card 10\n\nAcceptance:\n- The widget turns blue when pressed.\n",
    expected: /This is a continuing attempt on its open pull request/,
    operator: 'match',
    diff: 'simple'
  }

test at test/answered-escalation.test.mjs:334:11
✖ after a provisioning step (1047490.200083ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:319:1
✖ every maker dispatched after the answers, fresh, continuing, after provisioning or retried, is given each answered escalation its composition read holds, oldest first, recorded before its dispatch, and no comment outside an answer (1050650.3605ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:402:1
✖ an answer given or edited after a maker's composition read is not given to that maker, and the next maker is given it as its own composition read holds it (3622.508792ms)
  AssertionError [ERR_ASSERTION]: a fresh maker, then a continuing one

  1 !== 2

      at TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:424:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 2,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/answered-escalation.test.mjs:496:13
✖ rounds 3 (1004296.657125ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:494:1
✖ an answered Review card whose rounds were all spent before the answer is continued, the rounds ruled before its maker exited spend none, and each round after spends one up to the bound (1004303.606125ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:538:15
✖ no dispatch id, needs revision (3228.709084ms)
  AssertionError [ERR_ASSERTION]: no dispatch id, needs revision: the maker continued the card: rigger once: continued #10 on pull request #101 at 28cf501ac0c4730526d4aae82896aecc05883ee1; its maker exited 0 and pull request #101 is open from rigger-10, so the card is in review, in its workspace, <tmp>/rigger-suite.qSTXpK/rigger-optional-config-JgtGSm/widgets-worktrees/rigger-10
  rigger once: card #10's judge `reviewer` exited 0
  rigger once: card #10's judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it

  2 !== 1

      at TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:543:16)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:538:7)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 2,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/answered-escalation.test.mjs:538:15
✖ a dispatch id with no start, needs revision (677.268375ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:529:1
✖ an answered card's ruling under a marker with no dispatch id, or one whose id has no start in the record, comes before the answer: it spends no round, and a critical one escalates nothing (978746.535667ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:560:13
✖ review, an agent judge (3290.495958ms)
  AssertionError [ERR_ASSERTION]: review, an agent judge: the maker continued the card: rigger once: continued #10 on pull request #101 at fc32c727e768fb2911a37a74c1cbb1f9c870de5b; its maker exited 0 and pull request #101 is open from rigger-10, so the card is in review, in its workspace, <tmp>/rigger-suite.qSTXpK/rigger-optional-config-cnpviS/widgets-worktrees/rigger-10
  rigger once: card #10's judge `reviewer` exited 0
  rigger once: card #10's judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it

  2 !== 1

      at TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:565:14)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:560:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 2,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/answered-escalation.test.mjs:560:13
✖ coding, an agent judge (902289.088625ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:552:1
✖ an answered card in review, in coding or in the owner's column whose fault that must not merge was ruled before the answer is continued, given that verdict, and escalates nothing (905580.058959ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:648:1
✖ an answered card in the owner's column whose agent judge ruled a fault that must not merge before the answer has its maker given that judge's verdict and required action (763388.102584ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:685:13
✖ an owner marker naming a provider (950631.973958ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:682:1
✖ an answered card in the owner's column whose owner marker names a provider, beside a reviewer's revision, moves to review as with no owner marker, escalating nothing, and the maker a later pull dispatches is given no part of that marker (952470.761333ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:733:11
✖ Review, after the continuing maker exits (1978.810875ms)
  AssertionError [ERR_ASSERTION]: rigger once: continued #10 on pull request #101 at 0a1b046ecd3d2fc06463f33b8fb7503ad80a13ee; its maker exited 0 and pull request #101 is open from rigger-10, so the card is in review, in its workspace, <tmp>/rigger-suite.qSTXpK/rigger-optional-config-KSZqUg/widgets-worktrees/rigger-10
  rigger once: card #10's judge `reviewer` exited 0
  rigger once: card #10's judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it

  0 !== 1

      at TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:738:12)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:733:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/answered-escalation.test.mjs:752:13
✖ answered (924452.350583ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:750:1
✖ an answered Review card whose judges are all sound at its head is answered as a sound card at the merge base (924452.7755ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:782:13
✖ rounds spent (902819.012ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:780:1
✖ where the owner's answer cannot be read, a card that would be refused, in coding too, or whose rounds are spent gets no maker, names the card and the read, escalates and holds nothing, and is read again at a later pull (905782.076375ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:811:11
✖ the label changes read (1166.375917ms)
  AssertionError [ERR_ASSERTION]: dispatched as at the merge base

  0 !== 1

      at TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:817:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async TestContext.<anonymous> (file://<worktree>/test/answered-escalation.test.mjs:811:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/answered-escalation.test.mjs:906:15
✖ continues the line, moves (862101.548625ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:903:1
✖ an answered card whose line of work moves or is gone after its maker's composition read gets no maker at that pull, and the next pull reads the forge again (862101.776ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:997:13
✖ is deleted (1016467.007167ms)
  'test did not finish before its parent and was cancelled'

test at test/answered-escalation.test.mjs:995:1
✖ a Ready card that reaches the board after an answered card's line of work moves, or is deleted, at its maker's composition is pulled later in the same run and has its maker dispatched (1019291.688791ms)
  'test timed out after 406000ms'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | none / Coding (1529.185542ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:344:11
✖ fresh, its first answer given after the facts read (1573.520958ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:496:13
✖ rounds 1 (1011004.418ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:538:15
✖ a dispatch id with no start, critical (2007.419042ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:560:13
✖ the owner's column, the owner, with no dispatch id (575825.441542ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:752:13
✖ never escalated (723.766584ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:906:15
✖ continues the line, is gone (3959.153084ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | none / Review (85929.072583ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:364:11
✖ retried after a maker that never started (1041.859375ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:560:13
✖ the owner's column, an agent judge (2783.716375ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:906:15
✖ replaces a line a closed pull request holds, moves (5454.064459ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | none / Owner (1051605.236584ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:560:13
✖ the owner's column, an agent judge and the owner (2005.285083ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:906:15
✖ replaces a line a closed pull request holds, is gone (2237.571625ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | one or more closed without merging, none open or merged / Ready (1566.118834ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:925:11
✖ continues its open pull request, moves, in a run (1392.871833ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | one or more closed without merging, none open or merged / Coding (1585.630083ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | one or more closed without merging, none open or merged / Review (1675.471458ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ nothing | one or more closed without merging, none open or merged / Owner (1562.428417ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at the head of a pull request from it closed without merging | closed without merging, none open or merged / Ready (1052117.079458ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at the head of a pull request from it closed without merging | closed without merging, none open or merged / Coding (1778.417458ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at the head of a pull request from it closed without merging | closed without merging, none open or merged / Review (961035.438458ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at the head of a pull request from it closed without merging | closed without merging, none open or merged / Owner (1924.226833ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | none / Ready (1731.365ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | none / Coding (1010886.5975ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | none / Review (1811.8155ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | none / Owner (1696.58075ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | closed without merging, none open or merged / Ready (1018142.523083ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | closed without merging, none open or merged / Coding (1884.705208ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | closed without merging, none open or merged / Review (2067.535167ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ the line, at a head no pull request from it holds | closed without merging, none open or merged / Owner (918805.927208ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any, on a card in review or in the owner's column | closed without merging, with directories `R-WORK-56` has not yet removed / Review (1622.837584ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any, on a card in review or in the owner's column | closed without merging, with directories `R-WORK-56` has not yet removed / Owner (1639.3995ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any, on a card in Ready or in coding | closed without merging, with directories of an earlier attempt still at their paths / Ready (1714.175125ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any, on a card in Ready or in coding | closed without merging, with directories of an earlier attempt still at their paths / Coding (486476.846209ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any | two or more open / Ready (782.115333ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any | two or more open / Coding (650.782458ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any | two or more open / Review (675.936125ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any | two or more open / Owner (1867.797084ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any, on a card in Ready or in coding | one merged / Ready (294.95875ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ any, on a card in Ready or in coding | one merged / Coding (304.158125ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ a read of the line of work, or of its pull requests, that fails | — / Ready (1554.66975ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ a read of the line of work, or of its pull requests, that fails | — / Coding (1817.135333ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ a read of the line of work, or of its pull requests, that fails | — / Review (1660.324083ms)
  'test could not be started because its parent finished'

test at test/answered-escalation.test.mjs:216:15
✖ a read of the line of work, or of its pull requests, that fails | — / Owner (1528.149625ms)
  'test could not be started because its parent finished'

test at test/attempt.test.mjs:166:1
✖ given a kind listing steps a then b, step b's dispatch.start comes after step a's dispatch.end in the event stream (1032027.307208ms)
  'test timed out after 406000ms'

test at test/attempt.test.mjs:202:1
✖ given a card's attempt, every step's dispatch has an id L3 allocated, and no two dispatches in the event stream share one (1047305.041417ms)
  'test timed out after 406000ms'

test at test/attempt.test.mjs:258:1
✖ given every selected step exits 0, the maker stand-in exits 0 and the forge holds no pull request, the card is in the owner column afterwards (156480.51625ms)
  AggregateError [Error]: 1 failures across the 1 cards this pull claimed
      at trigger (file://<worktree>/src/scheduling/loop.mjs:1449:27)
      at async TestContext.<anonymous> (file://<worktree>/test/attempt.test.mjs:261:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    reached: [ { card: 5, workspace: '<tmp>/rigger-suite.qSTXpK/rigger-attempt-V7XXvv/workspaces/rigger-5', outcome: [Object], settled: [Object], category: 'ambiguous', dispatch: undefined, line: 'rigger-5', reason: "card #5's maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-5", action: 'escalate', raiser: 'loop', destination: 'owner' } ],
    [errors]: [
      Error: signs of an earlier dispatch's process: [{"kind":"read","reason":"the process-table read timed out after 5000 ms","directory":"<tmp>/rigger-suite.qSTXpK/rigger-attempt-V7XXvv/workspaces/rigger-5"}]
          at signFailure (file://<worktree>/src/execution/groups.mjs:149:53)
          at stopped (file://<worktree>/src/scheduling/loop.mjs:549:16)
          at trigger (file://<worktree>/src/scheduling/loop.mjs:1444:69)
          at async TestContext.<anonymous> (file://<worktree>/test/attempt.test.mjs:261:3)
          at async Test.run (node:internal/test_runner/test:1409:7)
          at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
    ]
  }

test at test/attempt.test.mjs:351:1
✖ settled is called once for a card whose maker the stand-in ran (973712.55675ms)
  'test timed out after 406000ms'

test at test/attempt.test.mjs:598:1
✖ given three cards attempted at once, every dispatch.start in the run names a workspace (761400.93225ms)
  'test timed out after 406000ms'

test at test/clock-firing.test.mjs:552:39
✖ fresh found transition (1046062.856875ms)
  'test did not finish before its parent and was cancelled'

test at test/clock-firing.test.mjs:548:1
✖ F1: every known issue remains the scan floor through refused and successful later steps (1046240.538334ms)
  'test timed out after 406000ms'

test at test/clock-firing.test.mjs:552:39
✖ fresh found outcome (7.092083ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ fresh placed outcome (6.160917ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ fresh closed outcome (7.65525ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery opened addIssue (5.960875ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery opened made addIssue (7.37825ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery opened moveItem (6.194417ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery opened made moveItem (7.143ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery opened transition (6.217709ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery opened outcome (7.5185ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery found readItems (9.53075ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery found addIssue (8.735208ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery found made addIssue (7.534708ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery found moveItem (8.942542ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery found made moveItem (7.737541ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery found transition (6.17725ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery found outcome (6.653208ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery placed outcome (12.146917ms)
  'test could not be started because its parent finished'

test at test/clock-firing.test.mjs:552:39
✖ recovery closed outcome (12.444625ms)
  'test could not be started because its parent finished'

test at test/data-ref.test.mjs:204:1
✖ P1: with refs/rigger/events absent on origin, the push creates it with a commit that has no parent, and answers pushed with no parent (1046800.09ms)
  'test timed out after 406000ms'

test at test/data-ref.test.mjs:304:1
✖ P16: where origin holds refs/remotes/refs/rigger/events/HEAD, with the data ref absent and present, the push answers failed naming it, writes nothing, and leaves origin's refs unchanged (1001164.666041ms)
  'test timed out after 406000ms'

test at test/data-ref.test.mjs:571:1
✖ I2: where another writer's push lands after the push side's git ls-remote and before its git push, the push answers refused with git's non-fast-forward text, and origin's ref names the other writer's commit (973670.698917ms)
  'test timed out after 406000ms'

test at test/data-ref.test.mjs:647:1
✖ P20: with origin's push URL set to a second bare repository in the pushing repository's own config, the push answers pushed to that repository, and the data ref at origin's URL is unchanged (901668.981834ms)
  'test timed out after 406000ms'

test at test/data-ref.test.mjs:712:1
✖ P24: where origin's URL holds the branch refs/heads/refs/rigger/events and the push URL holds no colliding ref, the push answers pushed, because the fetch URL is not read, and origin's URL is unchanged (762258.374083ms)
  'test timed out after 406000ms'

test at test/doctor.test.mjs:1194:1
✖ when the configured board cannot be read, the reachability line fails, carrying the read side's message naming the board, its owner and gh's first line (902773.031416ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:136:1
✖ a real judge directory refused as a file is reported apart from not made and escalates without changing it (156283.191916ms)
  AggregateError [Error]: 1 failures across the 1 cards this pull claimed
      at trigger (file://<worktree>/src/scheduling/loop.mjs:1449:27)
      at async TestContext.<anonymous> (file://<worktree>/test/environment-retry.test.mjs:147:21)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    reached: [ { card: 7, judges: [Array] } ],
    [errors]: [
      Error: signs of an earlier dispatch's process: [{"kind":"read","reason":"the process-table read timed out after 5000 ms","directory":"<tmp>/rigger-suite.qSTXpK/rigger-judges-scratch-LynmW3/workspaces/scratch/rigger-7/architect"}]
          at signFailure (file://<worktree>/src/execution/groups.mjs:149:53)
          at stopped (file://<worktree>/src/scheduling/loop.mjs:549:16)
          at trigger (file://<worktree>/src/scheduling/loop.mjs:1444:69)
          at async TestContext.<anonymous> (file://<worktree>/test/environment-retry.test.mjs:147:21)
          at async Test.run (node:internal/test_runner/test:1409:7)
          at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
    ]
  }

test at test/environment-retry.test.mjs:581:3
✖ run holds a maker failure after two attempts while another maker frees a slot (973404.208709ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:849:1
✖ run dispatches a judge whose scratch directory was made, as it did before a judge's scratch directory not made was withheld (762684.687458ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:943:1
✖ for a judge withheld because its scratch directory was not made, L2 answers neither again nor hold (948830.962959ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:990:15
✖ Review pull / scratch / both refused (924286.197792ms)
  'test did not finish before its parent and was cancelled'

test at test/environment-retry.test.mjs:987:1
✖ each judge entry point and directory refusal retains every panel outcome before one escalation (927396.276458ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:1353:1
✖ source cause R18 probe-skill-path comes from the Codex probe and is carried by L1 (862117.369042ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:1928:1
✖ a panel containing an R38 scratch event refusal performs no retry of its other judge (1009044.305584ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:2040:66
✖ malformed line (573964.792334ms)
  'test did not finish before its parent and was cancelled'

test at test/environment-retry.test.mjs:2032:1
✖ source inventory covers each unreadable Codex skill answer shape (575850.204625ms)
  'test timed out after 406000ms'

test at test/environment-retry.test.mjs:990:15
✖ Review pull / scratch / host withheld (1066.694875ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:2040:66
✖ unbound root (939.470791ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ Review pull / scratch / no outcome (451.066333ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / directory / verdict (1050685.572834ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / directory / both refused (1371.779542ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / directory / host withheld (1269.60425ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / directory / no outcome (1350.998834ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / scratch / verdict (2257.948459ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / scratch / both refused (1241.569542ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / scratch / host withheld (1214.204416ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:990:15
✖ after maker / scratch / no outcome (1175.469042ms)
  'test could not be started because its parent finished'

test at test/environment-retry.test.mjs:1:1
✖ test/environment-retry.test.mjs (18562487.220708ms)
  'Promise resolution is still pending but the event loop has already resolved'

test at test/facts-pull.test.mjs:209:1
✖ given a Review card with no pull request and no line of work on the forge, L3 makes its workspace and dispatches its steps and maker, and the card is in coding while its maker runs (1000515.976958ms)
  'test timed out after 406000ms'

test at test/facts-pull.test.mjs:1:1
✖ test/facts-pull.test.mjs (18560914.633959ms)
  'Promise resolution is still pending but the event loop has already resolved'

test at test/fake-gh.test.mjs:186:1
✖ the fake gh reads a card issue’s comments separately from its pull request comments (1000333.540458ms)
  'test timed out after 406000ms'

test at test/fake-gh.test.mjs:200:1
✖ a completed successful check run answers passed through the fake forge (436.202458ms)
  Error: readCheckStates on board 6 failed: reading checks at aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa in williacj/rigger, gh: refused under npm test, which reaches no real forge (#276): gh api repos/williacj/rigger/commits/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/statuses?per_page=100&page=1 -X GET
      at fail (file://<worktree>/src/substrate/forge/read.mjs:44:19)
      at restRead (file://<worktree>/src/substrate/forge/read.mjs:321:26)
      at async commitPages (file://<worktree>/src/substrate/forge/read.mjs:366:29)
      at async checkStates (file://<worktree>/src/substrate/forge/read.mjs:377:20)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async onPath (file://<worktree>/test/fake-gh.test.mjs:47:12)
      at async TestContext.<anonymous> (file://<worktree>/test/fake-gh.test.mjs:205:18)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/fake-gh.test.mjs:319:1
✖ each write the real adapter issues through the fake gh appears in the fake board's write record, in order (974143.229292ms)
  'test timed out after 406000ms'

test at test/fake-gh.test.mjs:346:1
✖ adding a column through the fake gh keeps every card in its column, and a card can then be moved to the new one (947.248541ms)
  Error: the schema-write runner refuses updateProjectV2Field on Status (PVTSSF_Status), which does not send the held option Owner (option-3) with its id, and did not send it
      at refuse (file://<worktree>/src/substrate/forge/runners.mjs:65:9)
      at checkOptionsWrite (file://<worktree>/src/substrate/forge/runners.mjs:379:5)
      at async schemaWriteRunner (file://<worktree>/src/substrate/forge/runners.mjs:405:37)
      at async written (file://<worktree>/src/substrate/forge/write-made.mjs:17:12)
      at async write (file://<worktree>/src/substrate/forge/schema-write.mjs:39:32)
      at async Object.createColumn (file://<worktree>/src/substrate/forge/schema-write.mjs:61:7)
      at async file://<worktree>/test/fake-gh.test.mjs:359:5
      at async onPath (file://<worktree>/test/fake-gh.test.mjs:47:12)
      at async TestContext.<anonymous> (file://<worktree>/test/fake-gh.test.mjs:356:29)
      at async Test.run (node:internal/test_runner/test:1409:7)

test at test/fake-gh.test.mjs:500:1
✖ the fake gh and adapter command inventories agree except the refused unflagged diff, which the adapter never issues (8514463.236208ms)
  AssertionError [ERR_ASSERTION]: forge-runners.test.mjs did not run and pass while it was recorded:
  TAP version 13
  # Subtest: the repository-write runner appends an issue comment without requiring a pull-request read
  ok 1 - the repository-write runner appends an issue comment without requiring a pull-request read
    ---
    duration_ms: 2.658792
    type: 'test'
    ...
  # Subtest: the repository-write runner admits exactly one issue-label addition by shape, not workflow meaning
  ok 2 - the repository-write runner admits exactly one issue-label addition by shape, not workflow meaning
    ---
    duration_ms: 0.433291
    type: 'test'
    ...
  # Subtest: issue comment and label request-shape refusals send no request
  ok 3 - issue comment and label request-shape refusals send no request
    ---
    duration_ms: 1.159583
    type: 'test'
    ...
  # Subtest: the read runner sends `gh auth status`, which its read allowlist names
  ok 4 - the read runner sends `gh auth status`, which its read allowlist names
    ---
    duration_ms: 0.341
    type: 'test'
    ...
  # Subtest: the read runner refuses a subcommand its read allowlist does not name, naming it, and sends nothing
  ok 5 - the read runner refuses a subcommand its read allowlist does not name, naming it, and sends nothing
    ---
    duration_ms: 0.22125
    type: 'test'
    ...
  # Subtest: the read runner sends `gh api <path>` given an explicit GET and nothing else
  ok 6 - the read runner sends `gh api <path>` given an explicit GET and nothing else
    ---
    duration_ms: 0.132291
    type: 'test'
    ...
  # Subtest: the read runner sends `gh api <path> -X GET` carrying the header that asks for a pull request's diff
  ok 7 - the read runner sends `gh api <path> -X GET` carrying the header that asks for a pull request's diff
    ---
    duration_ms: 0.09075
    type: 'test'
    ...
  # Subtest: the read runner refuses `gh api <path>` carrying any header but the diff media type or the policy API version, or either header anywhere but alone after `-X GET`, and sends nothing
  ok 8 - the read runner refuses `gh api <path>` carrying any header but the diff media type or the policy API version, or either header anywhere but alone after `-X GET`, and sends nothing
    ---
    duration_ms: 0.47625
    type: 'test'
    ...
  # Subtest: the read runner sends `gh api <path> -X GET` carrying the API version the Actions policy endpoints are read at
  ok 9 - the read runner sends `gh api <path> -X GET` carrying the API version the Actions policy endpoints are read at
    ---
    duration_ms: 0.091208
    type: 'test'
    ...
  # Subtest: npm test puts its refusing gh first on the path every test inherits
  ok 10 - npm test puts its refusing gh first on the path every test inherits
    ---
    duration_ms: 0.431459
    type: 'test'
    ...
  # Subtest: real gh refuses an ESC byte diff without the flag and readDiff preserves it byte for byte
  ok 11 - real gh refuses an ESC byte diff without the flag and readDiff preserves it byte for byte
    ---
    duration_ms: 97.186541
    type: 'test'
    ...
  # Subtest: the forge adapter's version read is the release on real gh's own first line, and a gh at the minimum takes the diff read's flag
  ok 12 - the forge adapter's version read is the release on real gh's own first line, and a gh at the minimum takes the diff read's flag
    ---
    duration_ms: 113.664333
    type: 'test'
    ...
  # Subtest: the gh version check reaches gh only through the forge read runner, which records the read as a forge call
  ok 13 - the gh version check reaches gh only through the forge read runner, which records the read as a forge call
    ---
    duration_ms: 34.025333
    type: 'test'
    ...
  # Subtest: the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body
  ok 14 - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body
    ---
    duration_ms: 884.337875
    type: 'test'
    ...
  # Subtest: repository-write comment and one-label forms match installed gh JSON, and an empty label array is refused
  ok 15 - repository-write comment and one-label forms match installed gh JSON, and an empty label array is refused
    ---
    duration_ms: 205.42
    type: 'test'
    ...
  # Subtest: status-issue request forms match installed gh methods, payloads and encoded label paths
  ok 16 - status-issue request forms match installed gh methods, payloads and encoded label paths
    ---
    duration_ms: 603.205125
    type: 'test'
    ...
  # Subtest: P1-S: fake then real gh runs the live method and body probe through real gh
  not ok 17 - P1-S: fake then real gh runs the live method and body probe through real gh
    ---
    duration_ms: 926996.639666
    type: 'test'
    location: '<worktree>/test/forge-runners.test.mjs:680:1'
    failureType: 'testCodeFailure'
    error: |-

      > @williacj/rigger@0.1.0 test:host
      > sh test/suite.sh --host --test-reporter=tap --test-name-pattern=the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body test/forge-runners.test.mjs

      macos-27.2.1-arm64-node26
      TAP version 13
      # Subtest: the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body
      not ok 1 - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body
        ---
        duration_ms: 924593.410542
        type: 'test'
        location: '<worktree>/test/forge-runners.test.mjs:466:1'
        failureType: 'testCodeFailure'
        error: |-
          gh api rate_limit -F a=b: Command failed: <tmp>/rigger-suite.qSTXpK/rigger-gh-cell-T1olIM/real/gh api rate_limit -F a=b
          read <addr>-><addr>: read: connection reset by peer

        code: 'ERR_TEST_FAILURE'
        stack: |-
          file://<worktree>/test/forge-runners.test.mjs:331:27
          ChildProcess.exithandler (node:child_process:427:5)
          ChildProcess.emit (node:events:514:20)
          maybeClose (node:internal/child_process:1156:16)
          Socket.<anonymous> (node:internal/child_process:526:11)
          Socket.emit (node:events:514:20)
          Pipe.<anonymous> (node:net:362:12)
        ...
      1..1
      # tests 1
      # suites 0
      # pass 0
      # fail 1
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 925057.959333
      temporal dev server: did not start: the `temporal` CLI is not on PATH, so no Temporal dev server can start for this test (https://docs.temporal.io/cli)
      test/suite.sh: line 435: ls: command not found

      + actual - expected

      + Error: Command failed: <prefix>/Cellar/node/26.13.0_2/bin/node <prefix>/lib/node_modules/npm/bin/npm-cli.js run test:host -- --test-reporter=tap --test-name-pattern=the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body test/forge-runners.test.mjs
      + temporal dev server: did not start: the `temporal` CLI is not on PATH, so no Temporal dev server can start for this test (https://docs.temporal.io/cli)
      + test/suite.sh: line 435: ls: command not found
      + 
      +     at genericNodeError (node:internal/errors:999:15)
      +     at wrappedFn (node:internal/errors:544:14)
      +     at ChildProcess.exithandler (node:child_process:420:12)
      +     at ChildProcess.emit (node:events:514:20)
      +     at maybeClose (node:internal/child_process:1156:16)
      +     at ChildProcess._handle.onexit (node:internal/child_process:334:5) {
      +   cmd: '<prefix>/Cellar/node/26.13.0_2/bin/node <prefix>/lib/node_modules/npm/bin/npm-cli.js run test:host -- --test-reporter=tap --test-name-pattern=the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body test/forge-runners.test.mjs',
      +   code: 1,
      +   killed: false,
      +   signal: null
      + }
      - null

    code: 'ERR_ASSERTION'
    name: 'AssertionError'
    expected: ~
    actual:
      killed: false
      signal: ~
      cmd: '<prefix>/Cellar/node/26.13.0_2/bin/node <prefix>/lib/node_modules/npm/bin/npm-cli.js run test:host -- --test-reporter=tap --test-name-pattern=the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body test/forge-runners.test.mjs'
    error: |-
      Command failed: <prefix>/Cellar/node/26.13.0_2/bin/node <prefix>/lib/node_modules/npm/bin/npm-cli.js run test:host -- --test-reporter=tap --test-name-pattern=the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body test/forge-runners.test.mjs
      temporal dev server: did not start: the `temporal` CLI is not on PATH, so no Temporal dev server can start for this test (https://docs.temporal.io/cli)
      test/suite.sh: line 435: ls: command not found

    code: 1
    stack: |-
      genericNodeError (node:internal/errors:999:15)
      wrappedFn (node:internal/errors:544:14)
      ChildProcess.exithandler (node:child_process:420:12)
      ChildProcess.emit (node:events:514:20)
      maybeClose (node:internal/child_process:1156:16)
      ChildProcess._handle.onexit (node:internal/child_process:334:5)
    operator: 'strictEqual'
    stack: |-
      successfulGhCell (file://<worktree>/test/forge-runners.test.mjs:652:10)
      process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      async Test.run (node:internal/test_runner/test:1409:7)
      async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
    ...
  # Subtest: P1-X: fake then real gh reports a real spawn failure without probing fake gh
  ok 18 - P1-X: fake then real gh reports a real spawn failure without probing fake gh
    ---
    duration_ms: 2404.288625
    type: 'test'
    ...
  # Subtest: P1-Y: fake then real gh reports a failed local proxy request without probing fake gh
  ok 19 - P1-Y: fake then real gh reports a failed local proxy request without probing fake gh
    ---
    duration_ms: 903452.74775
    type: 'test'
    ...
  # Subtest: P2-S control: real then fake gh runs the live method and body probe through real gh
  ok 20 - P2-S control: real then fake gh runs the live method and body probe through real gh
    ---
    duration_ms: 3540.556458
    type: 'test'
    ...
  # Subtest: P2-X: real then fake gh reports a real spawn failure without probing fake gh
  ok 21 - P2-X: real then fake gh reports a real spawn failure without probing fake gh
    ---
    duration_ms: 866750.473458
    type: 'test'
    ...
  # Subtest: P2-Y: real then fake gh reports a failed local proxy request without probing fake gh
  ok 22 - P2-Y: real then fake gh reports a failed local proxy request without probing fake gh
    ---
    duration_ms: 2251.260166
    type: 'test'
    ...
  # Subtest: P3-S control: real gh alone runs the live method and body probe
  ok 23 - P3-S control: real gh alone runs the live method and body probe
    ---
    duration_ms: 6910.556667
    type: 'test'
    ...
  # Subtest: P3-X: real gh alone reports a spawn failure
  ok 24 - P3-X: real gh alone reports a spawn failure
    ---
    duration_ms: 2330.36625
    type: 'test'
    ...
  # Subtest: P3-Y: real gh alone reports a failed local proxy request
  ok 25 - P3-Y: real gh alone reports a failed local proxy request
    ---
    duration_ms: 1016645.238334
    type: 'test'
    ...
  # Subtest: P4-N: fake gh alone leaves the live probe skipped and the file passing
  ok 26 - P4-N: fake gh alone leaves the live probe skipped and the file passing
    ---
    duration_ms: 4895.824666
    type: 'test'
    ...
  # Subtest: P5-N: no gh after the refusing gh leaves the live probe skipped and the file passing
  ok 27 - P5-N: no gh after the refusing gh leaves the live probe skipped and the file passing
    ---
    duration_ms: 7935.733959
    type: 'test'
    ...
  # Subtest: P2-A4r: a resolver change after selection keeps the selected real gh callable
  ok 28 - P2-A4r: a resolver change after selection keeps the selected real gh callable
    ---
    duration_ms: 3313.2955
    type: 'test'
    ...
  # Subtest: P2-A4m: a selected real gh that disappears fails with its path and spawn error
  ok 29 - P2-A4m: a selected real gh that disappears fails with its path and spawn error
    ---
    duration_ms: 2418.922916
    type: 'test'
    ...
  # Subtest: P2-A5-F: replacing the selected real gh with identifiable fake gh is detected
  ok 30 - P2-A5-F: replacing the selected real gh with identifiable fake gh is detected
    ---
    duration_ms: 1011401.12
    type: 'test'
    ...
  # Subtest: P2-A5-refusing: replacing the selected real gh with refusing gh is detected
  ok 31 - P2-A5-refusing: replacing the selected real gh with refusing gh is detected
    ---
    duration_ms: 2520.567458
    type: 'test'
    ...
  # Subtest: P2-A3: outer real gh selection gives no live credit when inner selection finds none
  ok 32 - P2-A3: outer real gh selection gives no live credit when inner selection finds none
    ---
    duration_ms: 576303.594833
    type: 'test'
    ...
  # Subtest: P1-A3: an inner first lookup with no real gh has only the O102 skip
  ok 33 - P1-A3: an inner first lookup with no real gh has only the O102 skip
    ---
    duration_ms: 2951.08775
    type: 'test'
    ...
  # Subtest: P1-A4r: resolver state changes but the selected real gh completes every form
  ok 34 - P1-A4r: resolver state changes but the selected real gh completes every form
    ---
    duration_ms: 89170.426708
    type: 'test'
    ...
  # Subtest: P1-A4m: selected real gh loss reports path, form and ENOENT
  ok 35 - P1-A4m: selected real gh loss reports path, form and ENOENT
    ---
    duration_ms: 6966.99
    type: 'test'
    ...
  # Subtest: P1-A5-F: identifiable fake replacement fails the live probe
  ok 36 - P1-A5-F: identifiable fake replacement fails the live probe
    ---
    duration_ms: 1053495.154791
    type: 'test'
    ...
  # Subtest: P1-A5-refusing: refusing replacement fails the live probe
  ok 37 - P1-A5-refusing: refusing replacement fails the live probe
    ---
    duration_ms: 2696.310709
    type: 'test'
    ...
  # Subtest: P3-A3: an inner first lookup with no real gh has only the O102 skip
  ok 38 - P3-A3: an inner first lookup with no real gh has only the O102 skip
    ---
    duration_ms: 2793.722834
    type: 'test'
    ...
  # Subtest: P3-A4r: resolver state changes but the selected real gh completes every form
  ok 39 - P3-A4r: resolver state changes but the selected real gh completes every form
    ---
    duration_ms: 3507.96075
    type: 'test'
    ...
  # Subtest: P3-A4m: selected real gh loss reports path, form and ENOENT
  ok 40 - P3-A4m: selected real gh loss reports path, form and ENOENT
    ---
    duration_ms: 2373.506958
    type: 'test'
    ...
  # Subtest: P3-A5-F: identifiable fake replacement fails the live probe
  ok 41 - P3-A5-F: identifiable fake replacement fails the live probe
    ---
    duration_ms: 1052810.753583
    type: 'test'
    ...
  # Subtest: P3-A5-refusing: refusing replacement fails the live probe
  ok 42 - P3-A5-refusing: refusing replacement fails the live probe
    ---
    duration_ms: 2540.557375
    type: 'test'
    ...
  # Subtest: the read runner refuses `gh api <path>` in any other form, naming it, and sends nothing
  ok 43 - the read runner refuses `gh api <path>` in any other form, naming it, and sends nothing
    ---
    duration_ms: 0.40175
    type: 'test'
    ...
  # Subtest: the read runner sends a GraphQL query, whatever its strings and comments say
  ok 44 - the read runner sends a GraphQL query, whatever its strings and comments say
    ---
    duration_ms: 0.284584
    type: 'test'
    ...
  # Subtest: the read runner sends a GraphQL query with its variables as fields
  ok 45 - the read runner sends a GraphQL query with its variables as fields
    ---
    duration_ms: 0.12125
    type: 'test'
    ...
  # Subtest: the read runner refuses a GraphQL mutation that changes an item's title, naming it, and sends nothing
  ok 46 - the read runner refuses a GraphQL mutation that changes an item's title, naming it, and sends nothing
    ---
    duration_ms: 0.28025
    type: 'test'
    ...
  # Subtest: the read runner refuses a GraphQL request carrying more than one operation, naming them, and sends nothing
  ok 47 - the read runner refuses a GraphQL request carrying more than one operation, naming them, and sends nothing
    ---
    duration_ms: 0.080208
    type: 'test'
    ...
  # Subtest: the read runner refuses a GraphQL request whose document it cannot see or read, naming it, and sends nothing
  ok 48 - the read runner refuses a GraphQL request whose document it cannot see or read, naming it, and sends nothing
    ---
    duration_ms: 0.17475
    type: 'test'
    ...
  # Subtest: the schema-write runner sends creating a field and creating a label, which its allowlist holds
  ok 49 - the schema-write runner sends creating a field and creating a label, which its allowlist holds
    ---
    duration_ms: 0.34525
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses an operation its allowlist does not hold, naming it, and sends nothing
  ok 50 - the schema-write runner refuses an operation its allowlist does not hold, naming it, and sends nothing
    ---
    duration_ms: 0.1365
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a field-value write that names a board item and sets Priority, and sends nothing
  ok 51 - the schema-write runner refuses a field-value write that names a board item and sets Priority, and sends nothing
    ---
    duration_ms: 0.074209
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses an allowlisted operation whose arguments name a board item, decided by the name
  ok 52 - the schema-write runner refuses an allowlisted operation whose arguments name a board item, decided by the name
    ---
    duration_ms: 0.113292
    type: 'test'
    ...
  # Subtest: the schema-write runner sends way B, every held Status option with its id and a new one without, after reading the options
  ok 53 - the schema-write runner sends way B, every held Status option with its id and a new one without, after reading the options
    ---
    duration_ms: 0.728958
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses way C, every held Status option sent without its id, naming the request and each option, and sends nothing
  ok 54 - the schema-write runner refuses way C, every held Status option sent without its id, naming the request and each option, and sends nothing
    ---
    duration_ms: 0.301916
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses an options write that leaves out one held Status option, naming it, and sends nothing
  ok 55 - the schema-write runner refuses an options write that leaves out one held Status option, naming it, and sends nothing
    ---
    duration_ms: 0.38225
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a held Status option sent with its id but not its own name, colour and description
  ok 56 - the schema-write runner refuses a held Status option sent with its id but not its own name, colour and description
    ---
    duration_ms: 0.64775
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a new option carrying an id the field does not hold, naming it
  ok 57 - the schema-write runner refuses a new option carrying an id the field does not hold, naming it
    ---
    duration_ms: 0.202208
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a new option that is not a name, colour and description alone, naming it, and sends nothing
  ok 58 - the schema-write runner refuses a new option that is not a name, colour and description alone, naming it, and sends nothing
    ---
    duration_ms: 0.843041
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a held option whose id, colour or description is written as the wrong kind of value
  ok 59 - the schema-write runner refuses a held option whose id, colour or description is written as the wrong kind of value
    ---
    duration_ms: 0.348458
    type: 'test'
    ...
  # Subtest: the schema-write runner sends a field created with, or a column added in, each colour of the enum
  ok 60 - the schema-write runner sends a field created with, or a column added in, each colour of the enum
    ---
    duration_ms: 1.330208
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a field created with an option whose colour is no value of the enum, naming it, and sends nothing
  ok 61 - the schema-write runner refuses a field created with an option whose colour is no value of the enum, naming it, and sends nothing
    ---
    duration_ms: 0.44225
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a field created with its options written any way but one list of options each giving each field once, and sends nothing
  ok 62 - the schema-write runner refuses a field created with its options written any way but one list of options each giving each field once, and sends nothing
    ---
    duration_ms: 0.175792
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses a column added with a colour that is no value of the enum, naming it, and sends nothing
  ok 63 - the schema-write runner refuses a column added with a colour that is no value of the enum, naming it, and sends nothing
    ---
    duration_ms: 1.282417
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses an options write that adds no option, and sends it nothing
  ok 64 - the schema-write runner refuses an options write that adds no option, and sends it nothing
    ---
    duration_ms: 0.1315
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses an options write whose input carries more than way B's field ID and options, naming what
  ok 65 - the schema-write runner refuses an options write whose input carries more than way B's field ID and options, naming what
    ---
    duration_ms: 0.934459
    type: 'test'
    ...
  # Subtest: the schema-write runner refuses an options write on any field but the one holding the columns, naming it
  ok 66 - the schema-write runner refuses an options write on any field but the one holding the columns, naming it
    ---
    duration_ms: 0.2555
    type: 'test'
    ...
  # Subtest: the schema-write runner sends no options write when it cannot read the options the field holds
  ok 67 - the schema-write runner sends no options write when it cannot read the options the field holds
    ---
    duration_ms: 0.19525
    type: 'test'
    ...
  # Subtest: the item-write runner sends the column move, a field-value write on the field holding the columns
  ok 68 - the item-write runner sends the column move, a field-value write on the field holding the columns
    ---
    duration_ms: 0.290375
    type: 'test'
    ...
  # Subtest: the item-write runner refuses a field-value write on any field but the one holding the columns, naming it
  ok 69 - the item-write runner refuses a field-value write on any field but the one holding the columns, naming it
    ---
    duration_ms: 0.094625
    type: 'test'
    ...
  # Subtest: the item-write runner refuses a request that archives a board item, naming it, and sends nothing
  ok 70 - the item-write runner refuses a request that archives a board item, naming it, and sends nothing
    ---
    duration_ms: 0.053625
    type: 'test'
    ...
  # Subtest: the item-write runner refuses deletion, clearing, reordering and schema writes, naming them and sending nothing
  ok 71 - the item-write runner refuses deletion, clearing, reordering and schema writes, naming them and sending nothing
    ---
    duration_ms: 0.145167
    type: 'test'
    ...
  # Subtest: the item-write runner refuses a write on the columns field that sets anything but an option, naming it
  ok 72 - the item-write runner refuses a write on the columns field that sets anything but an option, naming it
    ---
    duration_ms: 0.118125
    type: 'test'
    ...
  # Subtest: the item-write runner sends no write when it cannot read which field holds the columns
  ok 73 - the item-write runner sends no write when it cannot read which field holds the columns
    ---
    duration_ms: 0.091834
    type: 'test'
    ...
  # Subtest: a write runner refuses a request carrying more than one operation, naming them, and sends nothing
  ok 74 - a write runner refuses a request carrying more than one operation, naming them, and sends nothing
    ---
    duration_ms: 0.123792
    type: 'test'
    ...
  # Subtest: a write runner refuses a request whose operation it cannot name from the document alone, and sends nothing
  ok 75 - a write runner refuses a request whose operation it cannot name from the document alone, and sends nothing
    ---
    duration_ms: 0.384833
    type: 'test'
    ...
  # Subtest: a three-label opening through the write side reaches installed gh as one ordered labels array
  ok 76 - a three-label opening through the write side reaches installed gh as one ordered labels array
    ---
    duration_ms: 70.527958
    type: 'test'
    ...
  1..76
  # tests 76
  # suites 0
  # pass 75
  # fail 1
  # cancelled 0
  # skipped 0
  # todo 0
  # duration_ms 7561412.702666
  (node:<pid>) [DEP0205] DeprecationWarning: `module.register()` is deprecated. Use `module.registerHooks()` instead.
  (Use `node --trace-deprecation ...` to show where the warning was created)

      at commandsIssuedBy (file://<worktree>/test/fake-gh.test.mjs:451:10)
      at Array.flatMap (<anonymous>)
      at TestContext.<anonymous> (file://<worktree>/test/fake-gh.test.mjs:507:40)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at test/fake-gh.test.mjs:670:1
✖ a diff the fake gh declines to serve is rejected by the repository read, naming the pull request and the reason (1009333.653292ms)
  'test timed out after 406000ms'

test at test/fake-gh.test.mjs:731:1
✖ gh pr create on the fake gh opens a pull request from a branch the local origin holds, at that branch's head, which the repository reads then see (1017096.267667ms)
  'test timed out after 406000ms'

test at test/fake-gh.test.mjs:748:1
✖ gh pr create on the fake gh refuses a branch the local origin does not hold, and a second pull request from the same branch, and opens nothing (1673.855333ms)
  Error: readPullRequests on board 6 failed: reading the pull requests from branch rigger-215 in williacj/rigger, gh: refused under npm test, which reaches no real forge (#276): gh api graphql -f query=query { repository(owner: "williacj", name: "rigger") { pullRequests(headRefName: "rigger-215", states: [OPEN, MERGED, CLOSED], first: 100) { pageInfo { hasNextPage endCursor } nodes { number state headRefOid baseRefName headRepository { nameWithOwner } } } } }
      at answerOf (file://<worktree>/src/substrate/forge/read.mjs:31:32)
      at asked (file://<worktree>/src/substrate/forge/read.mjs:40:3)
      at async everyPage (file://<worktree>/src/substrate/forge/read.mjs:76:37)
      at async read (file://<worktree>/src/substrate/forge/read.mjs:621:22)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async file://<worktree>/test/fake-gh.test.mjs:761:22
      at async onPath (file://<worktree>/test/fake-gh.test.mjs:47:12)
      at async TestContext.<anonymous> (file://<worktree>/test/fake-gh.test.mjs:759:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/fake-gh.test.mjs:802:1
✖ an agent command the fake gh does not model fails, printing itself, and changes nothing (918150.113875ms)
  'test timed out after 406000ms'

test at test/fake-gh.test.mjs:894:1
✖ the repository read answers each issue the fake gh holds: every label past one page in order, a closed one as an open one, an empty body, and null for an issue in another repository, a pull request and nothing (485359.261ms)
  'test timed out after 406000ms'

test at test/fake-gh.test.mjs:917:1
✖ the repository read answers each pull request the fake gh holds by number, from this repository, a fork or a deleted repository, open, merged or closed, and rejects a number it lacks (1170.185334ms)
  Error: readPullRequestByNumber on board 6 failed: reading pull request #302 in williacj/rigger, gh: refused under npm test, which reaches no real forge (#276): gh api graphql -f query=query { repository(owner: "williacj", name: "rigger") { pullRequest(number: 302) { number state headRefOid headRefName baseRefName headRepository { nameWithOwner } } } }
      at answerOf (file://<worktree>/src/substrate/forge/read.mjs:31:32)
      at asked (file://<worktree>/src/substrate/forge/read.mjs:40:3)
      at async read (file://<worktree>/src/substrate/forge/read.mjs:905:61)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async file://<worktree>/test/fake-gh.test.mjs:932:22
      at async onPath (file://<worktree>/test/fake-gh.test.mjs:47:12)
      at async TestContext.<anonymous> (file://<worktree>/test/fake-gh.test.mjs:930:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/forge-contract.test.mjs:66:3
✖ postIssueComment preserves existing issue state on a scripted HTTP refusal (999865.589ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:99:3
✖ check run completed/cancelled answers failed (973607.352542ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:99:3
✖ check run completed/timed_out answers failed (519.686666ms)
  Error: readCheckStates on board 6 failed: reading checks at aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa in williacj/rigger, gh: refused under npm test, which reaches no real forge (#276): gh api repos/williacj/rigger/commits/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/statuses?per_page=100&page=1 -X GET
      at fail (file://<worktree>/src/substrate/forge/read.mjs:44:19)
      at restRead (file://<worktree>/src/substrate/forge/read.mjs:321:26)
      at async commitPages (file://<worktree>/src/substrate/forge/read.mjs:366:29)
      at async checkStates (file://<worktree>/src/substrate/forge/read.mjs:377:20)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async onFake (file://<worktree>/test/forge-contract.test.mjs:30:16)
      at async TestContext.<anonymous> (file://<worktree>/test/forge-contract.test.mjs:101:20)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/forge-contract.test.mjs:99:3
✖ check run pending/none answers pending (901222.113667ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:107:3
✖ commit status success answers passed and its creator under an integration pin (463.660875ms)
  Error: readCheckStates on board 6 failed: reading checks at aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa in williacj/rigger, gh: refused under npm test, which reaches no real forge (#276): gh api repos/williacj/rigger/commits/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/statuses?per_page=100&page=1 -X GET
      at fail (file://<worktree>/src/substrate/forge/read.mjs:44:19)
      at restRead (file://<worktree>/src/substrate/forge/read.mjs:321:26)
      at async commitPages (file://<worktree>/src/substrate/forge/read.mjs:366:29)
      at async checkStates (file://<worktree>/src/substrate/forge/read.mjs:377:20)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async onFake (file://<worktree>/test/forge-contract.test.mjs:30:16)
      at async TestContext.<anonymous> (file://<worktree>/test/forge-contract.test.mjs:110:20)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/forge-contract.test.mjs:140:3
✖ a check run success and commit status pending under one context answer pending (761698.464791ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:140:3
✖ a check run success and commit status success under one context answer passed (666.516042ms)
  Error: readCheckStates on board 6 failed: reading checks at aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa in williacj/rigger, gh: refused under npm test, which reaches no real forge (#276): gh api repos/williacj/rigger/commits/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/statuses?per_page=100&page=1 -X GET
      at fail (file://<worktree>/src/substrate/forge/read.mjs:44:19)
      at restRead (file://<worktree>/src/substrate/forge/read.mjs:321:26)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async commitPages (file://<worktree>/src/substrate/forge/read.mjs:366:29)
      at async checkStates (file://<worktree>/src/substrate/forge/read.mjs:377:20)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async onFake (file://<worktree>/test/forge-contract.test.mjs:30:16)
      at async TestContext.<anonymous> (file://<worktree>/test/forge-contract.test.mjs:142:19)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/forge-contract.test.mjs:167:3
✖ effective rules: rules on a second page (948476.29ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:173:1
✖ a ruleset pin survives classic protection allowing any App for the same context (375.82475ms)
  Error: readEffectiveRules on board 6 failed: reading effective rules for branch main in williacj/rigger, gh: refused under npm test, which reaches no real forge (#276): gh api repos/williacj/rigger/branches/main/protection -X GET
      at fail (file://<worktree>/src/substrate/forge/read.mjs:44:19)
      at effectiveRules (file://<worktree>/src/substrate/forge/read.mjs:437:5)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async onFake (file://<worktree>/test/forge-contract.test.mjs:30:16)
      at async TestContext.<anonymous> (file://<worktree>/test/forge-contract.test.mjs:175:20)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/forge-contract.test.mjs:212:1
✖ a failed pinned check wins when another pinned check passes (924357.195042ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:259:3
✖ comment author permission maintain is read from the forge (901523.382209ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:259:3
✖ comment author permission write is read from the forge (384.736042ms)
  Error: readComments on board 6 failed: reading pull request #12's comments in williacj/rigger, permission for writer: gh: refused under npm test, which reaches no real forge (#276): gh api repos/williacj/rigger/collaborators/writer/permission -X GET
      at fail (file://<worktree>/src/substrate/forge/read.mjs:44:19)
      at permissionOf (file://<worktree>/src/substrate/forge/read.mjs:524:5)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async commentsOf (file://<worktree>/src/substrate/forge/read.mjs:545:98)
      at async labelled (file://<worktree>/src/substrate/forge/read.mjs:458:12)
      at async onFake (file://<worktree>/test/forge-contract.test.mjs:30:16)
      at async TestContext.<anonymous> (file://<worktree>/test/forge-contract.test.mjs:261:20)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/forge-contract.test.mjs:288:1
✖ a deleted comment is absent from the read (861726.157041ms)
  'test timed out after 406000ms'

test at test/forge-contract.test.mjs:363:1
✖ a successful merge sends the expected SHA and merge method (1014429.579292ms)
  'test timed out after 406000ms'

test at test/gate-check.test.mjs:497:1
✖ the gate rule gives the same answer for every mapped workflow event and actor with admitting and refusing markers (4980954.342125ms)
  AssertionError [ERR_ASSERTION]: admitting, pull_request_target.synchronize, rigger-gate[bot]: # rigger/gate on pull request #12

  head: cccccccccccccccccccccccccccccccccccccccc
  base: main
  config: `rigger.config.mjs` on the default branch, main at 6a87a32f6ac03f40b77f281fb8b12c55a6301cce
  card: #7
  judges: reviewer on codex, architect on codex
  refused: the read of pull request #12's comments failed: readComments on board none failed: reading pull request #12's comments in williacj/rigger, permission for judge: gh ran past its timeout of 60000 ms, and L0 ended it
  {"ts":"2026-12-18T06:25:28.244Z","run":"3dbeb4f7-8afb-4bf7-b981-a5793d5b65b6","layer":"L0","event":"call.end","system":"forge","side":"read","ms":213.742125,"outcome":"ok"}
  {"ts":"2026-12-18T06:25:28.469Z","run":"3dbeb4f7-8afb-4bf7-b981-a5793d5b65b6","layer":"L0","event":"call.end","system":"forge","side":"read","ms":223.19074999999998,"outcome":"ok"}
  {"ts":"2026-12-18T06:25:28.726Z","run":"3dbeb4f7-8afb-4bf7-b981-a5793d5b65b6","layer":"L0","event":"call.end","system":"forge","side":"read","ms":257.124584,"outcome":"ok"}
  {"ts":"2026-12-18T06:25:28.945Z","run":"3dbeb4f7-8afb-4bf7-b981-a5793d5b65b6","layer":"L0","event":"call.end","system":"forge","side":"read","ms":213.7433749999999,"outcome":"ok"}
  {"ts":"2026-12-18T06:25:29.167Z","run":"3dbeb4f7-8afb-4bf7-b981-a5793d5b65b6","layer":"L0","event":"call.end","system":"forge","side":"read","ms":220.274042,"outcome":"ok"}
  {"ts":"2026-12-18T06:40:45.923Z","run":"3dbeb4f7-8afb-4bf7-b981-a5793d5b65b6","layer":"L0","event":"timeout.killed","pid":"<pid>","name":"node","cmd":"<prefix>/Cellar/node/26.13.0_2/bin/node <tmp>/rigger-suite.qSTXpK/rigger-gate-gh-tY17NN/gh api repos/williacj/rigger/collaborators/judge/permission -X GET"}
  {"ts":"2026-12-18T06:40:45.923Z","run":"3dbeb4f7-8afb-4bf7-b981-a5793d5b65b6","layer":"L0","event":"call.end","system":"forge","side":"read","ms":916752.664958,"outcome":"timed-out"}


  1 !== 0

      at TestContext.<anonymous> (file://<worktree>/test/gate-check.test.mjs:567:14)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/hand-label.test.mjs:65:1
✖ L2 refuses a Ready card carrying a hand label before it settles a kind, the acceptance form or a role (927280.34925ms)
  'test timed out after 406000ms'

test at test/hand-label.test.mjs:308:13
✖ carries labels selecting different providers for its maker (901459.380333ms)
  'test did not finish before its parent and was cancelled'

test at test/hand-label.test.mjs:306:1
✖ every in-scope row of a card in Ready carrying a hand label holds through plan, once and run (905873.735167ms)
  'test timed out after 406000ms'

test at test/hand-label.test.mjs:396:1
✖ a card carrying `Hand-Work` under a declared `hand-work` carries a hand label (447.895083ms)
  Error: deterministic tier: test/hand-label.test.mjs: a card carrying `Hand-Work` under a declared `hand-work` carries a hand label cannot arm setTimeout with delay 1000
      at boundedTimer (<worktree>/test/suite-guard.cjs:280:27)
      at arm (file://<worktree>/src/substrate/process.mjs:2420:13)
      at whenElapsed (file://<worktree>/src/substrate/process.mjs:2423:3)
      at file://<worktree>/src/substrate/process.mjs:2432:52
      at new Promise (<anonymous>)
      at outlasts (file://<worktree>/src/substrate/process.mjs:2432:18)
      at runCommand (file://<worktree>/src/substrate/process.mjs:2045:13)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async file://<worktree>/src/substrate/worktrees.mjs:97:16

test at test/hand-label.test.mjs:448:13
✖ Review (771.371625ms)
  'test did not finish before its parent and was cancelled'

test at test/hand-label.test.mjs:427:1
✖ under a config declaring no hand label, four cards carrying `hand-work`, one per column, are answered as at the merge base (867903.37225ms)
  'test timed out after 406000ms'

test at test/hand-label.test.mjs:557:13
✖ its judges (4772.990875ms)
  AssertionError [ERR_ASSERTION]: its judges: the hand-labelled card is answered as the other
  + actual - expected

    {
      column: 'Review',
      merged: false,
      roles: [
        'reviewer'
      ],
      text: 'rigger once: claimed #10 from board 3 for its judges alone\n' +
  +     "rigger once: card #10's judge `reviewer` exited 1\n" +
  -     "rigger once: card #10's judge `reviewer` exited 0\n" +
        "rigger once: card #10's judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it"
    }

      at TestContext.<anonymous> (file://<worktree>/test/hand-label.test.mjs:565:14)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async TestContext.<anonymous> (file://<worktree>/test/hand-label.test.mjs:557:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: { roles: [ 'reviewer' ], column: 'Review', text: "rigger once: claimed #10 from board 3 for its judges alone\nrigger once: card #10's judge `reviewer` exited 1\nrigger once: card #10's judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it", merged: false },
    expected: { roles: [ 'reviewer' ], column: 'Review', text: "rigger once: claimed #10 from board 3 for its judges alone\nrigger once: card #10's judge `reviewer` exited 0\nrigger once: card #10's judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it", merged: false },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at test/hand-label.test.mjs:581:1
✖ a card claimed before the first read that found its hand label runs its attempt to its end, its step and its maker included (1018428.277125ms)
  'test timed out after 406000ms'

test at test/hand-label.test.mjs:308:13
✖ has its line of work on the forge (1731.815833ms)
  'test could not be started because its parent finished'

test at test/hand-label.test.mjs:448:13
✖ Owner (2346.684625ms)
  'test could not be started because its parent finished'

test at test/hand-label.test.mjs:308:13
✖ has a merged pull request from its line of work on the forge (617.028083ms)
  'test could not be started because its parent finished'

test at test/hand-label.test.mjs:308:13
✖ is one a pull would not claim, the first out-of-scope row of R-SCHED-29 (441.788084ms)
  'test could not be started because its parent finished'

test at test/hand-label.test.mjs:308:13
✖ is in Ready while admission is closed (422.581417ms)
  'test could not be started because its parent finished'

test at test/hand-label.test.mjs:308:13
✖ is in Ready while admission cannot be read (465.81525ms)
  'test could not be started because its parent finished'

test at test/hand-label.test.mjs:308:13
✖ is set aside by a clock-held run (577.572209ms)
  'test could not be started because its parent finished'

test at test/judge-directory.test.mjs:270:1
✖ given a root spelled in another case than the directory on disk, on a volume that folds case, a second make through that root replaces the judge's directory at this attempt's commits (1009351.941875ms)
  'test timed out after 406000ms'

test at test/judge-directory.test.mjs:336:1
✖ given a judge directory holding, besides main and head, a symbolic link to a detached worktree of the repository outside it, L1 fails naming the path, and that worktree, its registration and its files are unchanged afterwards (574190.3ms)
  'test timed out after 406000ms'

test at test/judge-dispatch.test.mjs:132:1
✖ no judge's stand-in reads on its standard input any text of the maker stand-in's output (1009157.546208ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:207:1
✖ for each judge, L3 hands roleDispatch the card's scratch base from the judge directory make, and L1 makes <scratch>/<role> fresh after L3's dispatch event and before the judge's dispatch.start, which L1's record names as its scratch directory (574898.343375ms)
  Error: the condition () => built.agent.held(7, 'reviewer') did not hold within 20000 ms
      at waitFor (file://<worktree>/test/loop-world.mjs:149:41)
      at async TestContext.<anonymous> (file://<worktree>/test/judge-dispatch.test.mjs:213:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/judge-dispatch.test.mjs:272:1
✖ each judge's dispatch.start and its record entry name its judge directory, <root>/judges/<topic>/<role>, as the dispatch's directory (85167.183417ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:341:1
✖ given a card whose maker L3 dispatches, the maker's dispatch.start records the SHA-256 digest of the evidence L2 composed for it (1050881.536125ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:477:1
✖ given a claim in which the maker exits 0 and opens a pull request, and a judge's L3 dispatch event is then refused under the same claim, the pull rejects, its failure's reached holds the card with the maker's result, and its failure names the card and the judge (1051321.153459ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:518:1
✖ given one judge's dispatch that runs past its time, the other judges' outcomes still reach L3, and the pull's answer names that judge and its timeout (960050.427833ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:619:1
✖ 1437 B6: a readable verdict between two fresh failure invocations restarts the count (1009436.073334ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:675:1
✖ 1437 B2: a fresh timeout invocation completes an earlier exit failure pair (1017264.474166ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:728:53
✖ B7 (917849.396667ms)
  Error: the condition () => built.agent.held(7, 'reviewer') did not hold within 20000 ms
      at waitFor (file://<worktree>/test/loop-world.mjs:149:41)
      at async timedJudge (file://<worktree>/test/judge-dispatch.test.mjs:667:3)
      at async TestContext.<anonymous> (file://<worktree>/test/judge-dispatch.test.mjs:735:19)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async TestContext.<anonymous> (file://<worktree>/test/judge-dispatch.test.mjs:728:45)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at test/judge-dispatch.test.mjs:728:53
✖ B12 (204.804292ms)
  'test did not finish before its parent and was cancelled'

test at test/judge-dispatch.test.mjs:727:1
✖ 1437 B7 B12: a readable timeout verdict separates failures in either position (918055.029667ms)
  'test timed out after 60000ms'

test at test/judge-dispatch.test.mjs:801:1
✖ 1437 unreadable record: once records the second failure without escalation and names the unreadable stream (485712.070292ms)
  'test timed out after 406000ms'

test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (292.176375ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length
        <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold within 406000 ms
      at waitFor (file://<worktree>/test/loop-world.mjs:149:41)
      at async TestContext.<anonymous> (file://<worktree>/test/judge-world.mjs:69:5)
      at async TestHook.run (node:internal/test_runner/test:1409:7)
      at async Test.runHook (node:internal/test_runner/test:1289:9)
      at async after (node:internal/test_runner/test:1342:9)
      at async Test.run (node:internal/test_runner/test:1428:7)

test at test/kept-output.test.mjs:250:1
✖ O9: provisioning output is excluded while the following agent output is kept (1009100.200708ms)
  'test timed out after 406000ms'

test at test/loop-world.test.mjs:171:1
✖ given a world in which L3 makes a dispatch the test says it should not, a settling wait lets that dispatch start before the assertion that nothing happened reads, and the assertion fails (1051282.940667ms)
  AggregateError [Error]: 1 failures across the 1 cards this pull claimed
      at trigger (file://<worktree>/src/scheduling/loop.mjs:1449:27)
      at processTicksAndRejections (node:internal/process/task_queues:104:5)
      at runNextTicks (node:internal/process/task_queues:69:3)
      at process.processTimers (node:internal/timers:615:9) {
    reached: [ { card: 8, workspace: '<tmp>/rigger-suite.qSTXpK/rigger-loop-scratch-Xp5urO/workspaces/rigger-8', outcome: [Object], settled: [Object] } ],
    [errors]: [
      Error: signs of an earlier dispatch's process: [{"kind":"read","reason":"the process-table read timed out after 5000 ms","directory":"<tmp>/rigger-suite.qSTXpK/rigger-loop-scratch-Xp5urO/workspaces/scratch/rigger-8/engineer"}]
          at signFailure (file://<worktree>/src/execution/groups.mjs:149:53)
          at stopped (file://<worktree>/src/scheduling/loop.mjs:549:16)
          at trigger (file://<worktree>/src/scheduling/loop.mjs:1444:69)
          at processTicksAndRejections (node:internal/process/task_queues:104:5)
          at runNextTicks (node:internal/process/task_queues:69:3)
          at process.processTimers (node:internal/timers:615:9)
    ]
  }

test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (363.57625ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => inFlight() === 0 did not hold within 406000 ms
      at waitFor (file://<worktree>/test/loop-world.mjs:149:41)
      at async TestContext.<anonymous> (file://<worktree>/test/loop-world.mjs:431:7)
      at async TestHook.run (node:internal/test_runner/test:1409:7)
      at async Test.runHook (node:internal/test_runner/test:1289:9)
      at async after (node:internal/test_runner/test:1342:9)
      at async Test.run (node:internal/test_runner/test:1428:7)

test at test/loop.test.mjs:151:1
✖ given concurrency 2 and cards A, B and C, where A's dispatch returns before B's, C's dispatch starts before B's returns (1050456.139292ms)
  'test timed out after 406000ms'

test at test/loop.test.mjs:243:3
✖ a card whose dispatch throws frees its slot, and its hold leaves the next pullable card unclaimed (1050665.507292ms)
  'test timed out after 406000ms'

test at test/loop.test.mjs:397:1
✖ given a board that refuses every claim move, cards 1, 2 and 3 in ready and concurrency 2, the board receives no read after the first refused claim move during one run (1009481.618541ms)
  'test timed out after 406000ms'

test at test/loop.test.mjs:412:1
✖ given concurrency 3 and four cards L2 would dispatch, the most cards in flight at any moment is exactly 3 (1017563.576208ms)
  'test timed out after 406000ms'

test at test/loop.test.mjs:537:1
✖ a continuing maker stays in coding after the forge shows the old head through the read at 60 seconds (917373.9535ms)
  'test timed out after 406000ms'

test at test/loop.test.mjs:612:1
✖ a merge answer takes a claim, records its pull and holds no slot, leaving the sole slot for a Ready maker under pull and run (486781.109958ms)
  'test timed out after 406000ms'

test at test/maker-acceptance.test.mjs:24:1
✖ once hands the maker every source acceptance item in order (1051915.784417ms)
  'test timed out after 60000ms'

test at test/maker-git.test.mjs:496:1
✖ a Claude maker dispatch equals the merge base whole, prompt included (959293.217542ms)
  'test timed out after 406000ms'

test at test/maker-no-pull-request.test.mjs:161:1
✖ N5: a pull request the maker opened that L2's one read after the exit does not show escalates the card, after one read and no read again (959779.653375ms)
  'test timed out after 406000ms'

test at test/maker-no-pull-request.test.mjs:331:1
✖ a continuing maker that exits 0 and leaves no open pull request is not escalated under R-LOOP-21, and its card stays in Coding (1010379.582ms)
  'test timed out after 406000ms'

test at test/maker-no-pull-request.test.mjs:398:1
✖ a fresh maker that exits 0 where L2 reads one open pull request from its line of work is not escalated under R-LOOP-21, and its card moves to review (1017613.277667ms)
  'test timed out after 406000ms'

test at test/mixed-judges.test.mjs:130:3
✖ row 2: pulled for its judges alone, reviewer Fs: the pull's failure carries card #7 with each judge in L2's order, by role and outcome, failure or withholding, and names each judge that failed and why (959269.621958ms)
  'test timed out after 406000ms'

test at test/mixed-judges.test.mjs:130:3
✖ row 21: claimed for its maker, then its judges, reviewer H, architect Fl: the pull's failure carries card #3 with each judge in L2's order, by role and outcome, failure or withholding, and names each judge that failed and why (1018032.467ms)
  'test timed out after 406000ms'

test at test/mixed-judges.test.mjs:143:3
✖ row 22: claimed for its maker, then its judges, reviewer H, architect W: the pull settles, and its answer for card #3 carries only the judges that handed back (917711.671667ms)
  'test timed out after 406000ms'

test at test/mixed-judges.test.mjs:192:1
✖ row 32: two cards in two pulls at concurrency 1, both mixed: run's failure carries each pull's own failure, each with its own card's judges under that card's number (485988.616542ms)
  'test timed out after 406000ms'

test at test/once.test.mjs:136:1
✖ once sends a maker escalation to the owner where the config has no escalate key or none for its category, recording the owner as its destination (487241.283625ms)
  AssertionError [ERR_ASSERTION]: no escalate key: rigger once: card #10's move from ready to coding (Coding) was refused: moveItem on board 3 failed: gh ran past its timeout of 60000 ms, and L0 ended it


  1 !== 0

      at TestContext.<anonymous> (file://<worktree>/test/once.test.mjs:144:12)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }
````

The failure list does not reach these three failed tests from the progress:

```
✖ an answered card's fault that must not merge from a judge started after the answer's first record escalates it as critical, before or after the continuing maker exits (4018.146416ms)
✖ a never-escalated Ready card the forge holds nothing for is dispatched where its timeline read fails and its label changes show no escalation label, and waits where both reads fail (2756.615166ms)
✖ a card in review with one open pull request, carrying a hand label, has its judges dispatched and its merge answered as for any other card (6441.294083ms)
```

Most failures are the per-test bound of 406000 ms, or `gh` and timer limits exceeded by tests
that ran across the sleep. `test/activities.test.mjs` failed to load. Its process exited
nonzero, so it got no early-end line, as the card allows for a crash.

## Round 3

Both judges ruled item 9 unmet at `b3645925`, and the reviewer also ruled item 11 unmet. The
merged-main runs above now have their failed first try quoted, which answers item 11.

For item 9, `namedFiles` split the line at whitespace and colons and kept every word that was an
existing file. That gave two wrong results:
- A line naming `<fixture> copy.test.mjs`, a file never given, still passed, because the word
  before the space is the fixture.
- A correct path under a directory holding a space split into words that name no file, so the
  test failed.

`527b02c0` merges `origin/main` (`0c0342f7`) without rebasing. Git merged it cleanly, and it
touched none of `test/suite.sh`, `test/suite-guard.cjs`, `test/suite-tiers.test.mjs` or
`.github/workflows/ci.yml`, so both pins still equal `shasum -a 256` of their files:

```
c9bb64ea7382cb51aa7307555c7e636b5434ca0b1116109862326793f695dc87  test/suite.sh
b0dc77406a515521d11ec805a30bf2e2fb6323a495d794302229fa0109309169  test/suite-guard.cjs
```

The commit's hook ran `npm test`, which exited 0:

```
ℹ tests 6919
ℹ suites 0
ℹ pass 6917
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

`8df8fb75` changes only lines this branch added to `test/suite-tiers.test.mjs`. `namedFile` now
takes the line's whole path, between its fixed prefix `npm test: ` and fixed suffix `: its
process ended before all its tests had reported`. It resolves that path from where `npm test`
ran. Where the path is an existing file, the result is its real path; otherwise it is the
resolved path, which equals no fixture. A line without the prefix and suffix is returned whole,
so it matches no fixture either. Each X case, and the two-file test, require that result to
equal the early fixture's real path.

### Searches for the fault class at `8df8fb75`

The fault class is an early-end assertion that takes a file's identity from fragments of the
line. Each search and its hits:

- `git grep -nF 'split(/[\s:]+/)' 8df8fb75 -- test`: no hits.
- `git grep -nE 'namedFiles?\(|endedEarly\[0\]\.includes\(' 8df8fb75 -- test`: three hits, all
  in `test/suite-tiers.test.mjs`. They are the new function at line 2285 and its two callers, at
  lines 2348 and 2387.
- `git grep -nF 'process ended before all its tests had reported' 8df8fb75 -- test`: three hits.
  - `test/suite-tiers.test.mjs` lines 2275 and 2278: the filter and the suffix constant.
  - `test/suite.sh` line 473: the line itself.

  No other test reads the line.

### The code commit's `npm test`

The hook of `8df8fb75` ran `npm test`, which exited 0 with no early-end line:

```
ℹ tests 6919
ℹ suites 0
ℹ pass 6917
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

`npm run test:host -- test/suite-tiers.test.mjs`, the changed host file whole, exited 0 at
`8df8fb75` with no early-end line:

```
ℹ tests 570
ℹ suites 0
ℹ pass 570
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

### The whole host tier at `8df8fb75`

The unfiltered `npm run test:host` ran at `8df8fb75`, the code commit, through the slot under
`caffeinate`. It ran on this laptop, macOS 27.2.1, arm64, Node v26.13.0. It exited 0, and no
early-end line appeared:

```
ℹ tests 3169
ℹ suites 0
ℹ pass 3065
ℹ fail 0
ℹ cancelled 0
ℹ skipped 104
ℹ todo 0
```

Only the journal separates `8df8fb75` from this entry's last commit:
`git diff --name-only 8df8fb75 HEAD -- . ':!docs/journal'` prints nothing.

The quoted failure log above holds no process id or socket address. The round-3 judges' probe
for those, a `git grep -nE` over `docs/journal/*-1762-*` at `HEAD`, prints nothing. It searches
for a TCP read error's text, a Node warning's `(node:` prefix followed by digits, and a `"pid":`
key followed by digits. Its pattern is not written here, because this file would then match it.

### Receipts at `8df8fb75`

Each receipt ran through the slot, as `npm run mutation:receipt -- --count 1 --test
test/suite-tiers.test.mjs --timeout 300 --source <file> --anchor <anchor> --replacement
<replacement> --test-name-pattern <pattern>`.
- Every receipt but the last used the pattern `'process exits 0 before|names only the first'`,
  which selects 11 tests.
- The last used `'names only the first'`, which selects 1.

Every receipt shows the same checks:
- Its head was `8df8fb75`.
- The anchor was found once.
- The diff shows the replacement.
- The source's hash before and after the run equals its preimage.
- The unmutated and restored runs exited 0, with every selected test passing.

| # | Source | Anchor | Replacement | Status | Mutant run |
|---|---|---|---|---|---|
| 1 | `test/suite-guard.cjs` | `writeFileSync(marker, file);` | `writeFileSync(marker, file + ' copy.test.mjs');` | `killed` | exit 1; all 11 failed |
| 2 | `test/suite-guard.cjs` | `writeFileSync(marker, file);` | `writeFileSync(marker, file + '.other.test.mjs');` | `killed` | exit 1; all 11 failed |
| 3 | `test/suite-tiers.test.mjs` | `temporaryDirectory('rigger-early-end-',` | `temporaryDirectory('rigger early-end-',` | `survived` | exit 0; all 11 passed |
| 4 | `test/temporary-directory.mjs` | `join(tmpdir(), prefix)` | `join(tmpdir(), 'space ' + prefix)` | `survived` | exit 0; all 11 passed |
| 5 | `test/suite-guard.cjs` | `writeFileSync(marker, file);` | `writeFileSync(marker, require('node:path').resolve(file));` | `survived` | exit 0; all 11 passed |
| 6 | `test/suite-guard.cjs` | `if (!existsSync(marker)) return;` | `if (!existsSync(marker)) { if (code === 0) appendFileSync(earlyEnds, child.spawnargs.at(-1) + '\n'); return; }` | `killed` | exit 1; the one selected test failed |

These are the six rows round 3 asks for:
1. The runner names a different file that continues after a space. Killed.
2. It names a file with a dotted suffix. Killed.
3. The fixture directory holds a space. Survived.
4. Every test directory holds a space. Survived.
5. It names the fixture by its absolute path. Survived.
6. The two-file run names the completed file as well. Killed.

At `b3645925`, the judges' receipts for the changes in rows 3 and 4 were killed.

The killed runs failed as follows. `<tmp>` stands for the receipt's run directory, and `XXXXXX`
for a temporary suffix. Some printed paths were relative to where `npm test` ran, and `<tmp>`
replaces their directory part too.
- **Receipts 1 and 2:** X1 to X9 failed on `that line must name <tmp>/rigger-early-end-XXXXXX/early.test.mjs
  and no other file`. Their parent failed with `9 subtests failed`. The two-file test failed on
  `the line must name <tmp>/rigger-early-end-XXXXXX/early.test.mjs, not
  <tmp>/rigger-early-end-XXXXXX/whole.test.mjs`. The lines the mutants printed were these:

  ```
  npm test: <tmp>/rigger-early-end-XXXXXX/early.test.mjs copy.test.mjs: its process ended before all its tests had reported
  npm test: <tmp>/rigger-early-end-XXXXXX/early.test.mjs.other.test.mjs: its process ended before all its tests had reported
  ```

- **Receipt 6:** the two-file test failed on its line count. Its run printed one line for each
  file:

  ```
  npm test: <tmp>/rigger-early-end-XXXXXX/early.test.mjs: its process ended before all its tests had reported
  npm test: <tmp>/rigger-early-end-XXXXXX/whole.test.mjs: its process ended before all its tests had reported
  ```
