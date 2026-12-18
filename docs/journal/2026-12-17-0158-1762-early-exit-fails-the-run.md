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
`test/suite.sh` ("The merge with main" below). The commits after `a9a1ad84` change only this
file. Every run below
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
