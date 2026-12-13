<!-- ABOUTME: Records how card 1721 reproduced the load rows of main run 49001150565 under 24 spinners, which bound each gave up on, what the head changed, and the two items it escalates. -->
# The load rows of main run 49001150565 take the backstop

#1721 covers seven rows of main run 49001150565 at `fcfd9975`: L1, L2, L3, E1, G1, N1 and D1.
None of the six row files changed between `fcfd9975` and the merge base `624dfa5a`. Line numbers
below are at the merge base unless they say "head".

## How the runs were made

Every loaded run used the load #1659 names, through the laptop's suite slot, on macOS arm64
27.2 with Node v26.13.0 and 12 CPUs. A script started 24 `yes > /dev/null` spinners, recorded
their pids in a local file, waited 65 s, read `sysctl -n vm.loadavg`, ran the command, read the
load again, ended the spinners it had recorded, and counted the survivors with `ps -p`. The pids
stay in local files named `<run>.pids` beside the script and are not quoted. Times are local.
The load figure is the one-minute average; it ran far above 24 because the suite's own processes
add to it.

## The merge base under the load

Each run below is one run of each row's file at `624dfa5a`. The ordinary runs are
`npm test -- test/loop.test.mjs test/environment-retry.test.mjs test/sign-refusal.test.mjs`;
the host runs are `npm run test:host -- test/never-stop.test.mjs test/read-deadline.test.mjs`.

| Run | Spinners started | Load at start | Run | Load at end | Alive after | Result |
|---|---|---|---|---|---|---|
| base-ord-1 | 24 at 17:40:34 | 101.62 | 17:41:39–17:54:05, exit 1 | 148.30 | 0 | 701 tests, 697 pass, 2 fail, 2 cancelled |
| base-ord-2 | 24 at 18:12:09 | 41.62 | 18:13:14–18:20:23, exit 0 | 141.38 | 0 | 701 tests, 701 pass |
| base-ord-3 | 24 at 18:42:54 | 35.37 | 18:43:59–18:51:10, exit 0 | 136.49 | 0 | 701 tests, 701 pass |
| base-ord-4 | 24 at 19:09:03 | 31.95 | 19:10:08–19:17:18, exit 0 | 66.95 | 0 | 701 tests, 701 pass |
| base-ord-5 | 24 at 19:41:31 | 40.12 | 19:42:36–19:49:47, exit 0 | 88.94 | 0 | 701 tests, 701 pass |
| base-host-1 | 24 at 17:56:18 | 45.14 | 17:57:23–18:10:16, exit 1 | 130.47 | 0 | 675 tests, 674 pass, 1 fail |
| base-host-2 | 24 at 18:22:19 | 38.65 | 18:23:24–18:36:18, exit 1 | 80.48 | 0 | 675 tests, 674 pass, 1 fail |
| base-host-3 | 24 at 18:53:08 | 39.99 | 18:54:13–19:07:05, exit 1 | 87.39 | 0 | 675 tests, 674 pass, 1 fail |
| base-host-4 | 24 at 19:18:30 | 47.87 | 19:19:35–19:32:30, exit 1 | 74.54 | 0 | 675 tests, 674 pass, 1 fail |
| base-host-5 | 24 at 19:51:13 | 43.90 | 19:52:18–20:05:34, exit 1 | 117.85 | 0 | 675 tests, 673 pass, 1 fail, 1 skipped |

Each row's outcome, read from each run's spec output:

| Row | Run 1 | Runs 2 to 5 |
|---|---|---|
| L1 | passed | passed in each |
| L2 | **failed** | passed in each |
| L3 | passed | passed in each |
| E1 | passed | passed in each |
| G1 | passed | passed in each |
| N1 | passed | passed in each |
| D1 | passed | passed in each |

Every other failure in these runs is outside the rows; "Found outside the rows" names them.

Two diagnostic runs under the same load, in a scratch worktree at the merge base, never
reproduced a row either. One repeated each row's test alone 15 times. The other declared each row
many times over in one file run: L1, L3 and E1 60 times each, G1 15 times, and N1 and D1
100 times each. All 200 host and 300 ordinary tests passed.

## Each row

### L1 — `test/loop.test.mjs:696`

- **Merge base under the load:** not reproduced in five runs.
- **The bound that gave up:** the CI log names it: `the condition () =>
  built.dispatches.holding().includes(92) did not hold within 5000 ms`. That is the wait at
  `:711`, `positive(…)` with no bound, so `waitFor` (`test/loop-world.mjs:146`) took its default
  `WAIT_WITHIN`, 5 000 ms (`test/loop-world.mjs:139`), and threw at `test/loop-world.mjs:149`.
- **Head:** `:711` passes `BACKSTOP` (head `:712`).

### L2 — `test/loop.test.mjs:3058`

- **Merge base under the load:** **failed** in base-ord-1. Its child printed
  `{"kind":"inner target timeout","status":1,…,"phase":"P",…}`.
- **The bound that gave up:** neither of the row's own. L2 runs the test at `:2785` ("after
  `loop`'s single pull returns, …") in a child, holding its second world's board read, and asserts
  that the child's guard reports before that test's bound and that the child passes. The child
  test takes `SETTLES_WITHIN`, 10 000 ms (`:1168`), and its guard fires at 8 000 ms (`:2803`).
  The guard releases the held read at 8 000 ms. The second world then has to claim, release and
  assert its directory before 10 000 ms. Under the load, the same child test unheld took 4 668 ms
  for its first world alone in base-ord-1. So the child hit its own 10 000 ms bound, and the row
  failed on its child. In main run 49001150565 the same child timeout shows as the provenance
  assertion at `:3007`, because the timed-out world recorded no run.
- **Head:** the row's own bounds, its `{ timeout: 20_000 }` (`:3058`) and its `spawnSync`
  `timeout: 18_000` (`:3071`), take `BACKSTOP`. That does not stop the row failing under load: the
  bound it races is the child test's 10 000 ms, which is not the row's own. The row's assertion
  `report.elapsedMs >= 8_000 && report.elapsedMs < SETTLES_WITHIN.timeout` (`:3109`) states that
  race. "Escalated" below carries it.

### L3 — `test/loop.test.mjs:4104`

- **Merge base under the load:** not reproduced in five runs.
- **What it waited on at the backstop:** `await next` at `:4121`, a pull whose maker stand-in for
  card 83 was held and never released. Argued from the code, and shown by a run:
  - The waits at `:4114` and `:4116` are `positive(…)` with no bound, so each gives up after
    `WAIT_WITHIN`, 5 000 ms.
  - If the first gives up before the pull has dispatched card 83, the `finally` at `:4120` runs
    `releaseAll()` while nothing is held. The pull then dispatches card 83 to a held stand-in that
    nothing releases, so `await next` at `:4121` never settles. The test reaches the backstop, and
    the 5 000 ms message is lost.
  - In a scratch worktree at the merge base, giving `:4114` a bound of 0 ms makes the test end only
    at its timeout: `'test timed out after 30000ms'` under `--test-timeout=30000`, 1 test, 1
    cancelled.
- **Head:** `:4114` and `:4116` pass `BACKSTOP` (head `:4115`, `:4117`). A wait can now give up only
  at the backstop, where the test's own bound ends it too. So the release-before-hold in the
  `finally` can no longer turn an early give-up into a hang. That is why the head leaves the
  `finally` unchanged.

### E1 — `test/environment-retry.test.mjs:891`

- **Merge base under the load:** not reproduced, in five file runs and 75 repeats.
- **Its own waits and bounds:** none. Its declaration has no `timeout` option, and its body calls
  no helper with a bound.
- **The bound that most likely gave up:** CI shows `world.handed` empty. So the run ended before
  L3 asked L2 to decide with the judges' directories, and `ran` discarded why. No wait in the
  harness the row loads has a bound shorter than the backstop:
  - `test/judge-world.mjs:69` waits on `BACKSTOP`;
  - `test/loop-world.mjs` warms the stand-in with no bound.

  That leaves L0's own real deadlines in the maker's dispatch: `READ_TIMEOUT`, 5 000 ms;
  `OUTPUT_BOUND`, 1 000 ms; and `UNREAPED_BOUND`, 1 000 ms (`src/substrate/process.mjs:42`, `:61`,
  `:74`). A census read cut by one of them at the maker's end leaves a sign. The sign stops the run
  before any judge is dispatched, which would leave `world.handed` empty. This is a judgment from
  the code, not a reproduction. If it is right, E1 races a product deadline, which no test bound
  sets. "Escalated" below carries it.
- **Head:** no change.

### G1 — `test/sign-refusal.test.mjs:1105`

- **Merge base under the load:** not reproduced in five runs.
- **The bound that gave up:** the CI log names `test timed out after 20000ms`. That is the row's
  own `{ timeout: 20_000 }` at `:1105`.
- **Its subtests' failures:** they come from that timeout. The subtest that "the premise commands
  did not start" names is `:1243`, in the next test, "S1 S2 S9 S14a S22 verb". That message is
  the cascade the card's table attributes to G1.
- **Head:** `{ timeout: BACKSTOP }` (head `:1106`).

### N1 — `test/never-stop.test.mjs:3449`

- **Merge base under the load:** not reproduced, in five file runs and 115 repeats.
- **What gave up:** neither the row's own wait nor its 20 000 ms bound; CI ended the test at
  6 914 ms. The CI host artifact `host-invocation-full_host-49001150565-1` holds the cell's trace.
  It records `caller.exit`, `caller.close` and the retention phases, and no `census.returned`. So
  `censusExit` threw after `cleanedUp`'s caller had exited, and before `:1158`, which records
  `census.returned` and sets the result.
- **The cause, argued from the code:** the prepared B cell's caller runs `prepareSighting` (CALLER,
  `:291`) before it writes `exiting` (`:292`). `prepareSighting` gives up on real-clock bounds of
  its own: 500 ms for each `ps` read and 6 000 ms in total (`test/census-sightings.mjs:115`,
  `:106`). A throw there ends the caller before `exiting` exists. Then `cleanedUp`'s
  `read(directory, 'exiting')` (`:794`) throws `ENOENT`. `forcedExit` swallowed that failure, and
  destructured the result `censusExit` never set (`:3208`), which is the CI `TypeError`.
- **Shown by a run:** in a scratch worktree at the merge base, with `prepareSighting`'s total bound
  set to 0, the row failed with the CI's exact
  `TypeError [Error]: Cannot destructure property 'exit' of 'exitResults.get(...)' as it is
  undefined`. With the head's `test/never-stop.test.mjs` and the same mutation, it failed with
  `Error: ENOENT: no such file or directory, open '…/exiting'` from `cleanedUp`. The same
  mutation on the fixed code names the failure the old code masked.
- **The defect outside a real-clock bound:** the masking, in `forcedExit`, is fixed at the head.
  - It now rethrows the run's own failure when `censusExit` recorded no result (head `:3209`–`:3210`).
  - The row's declaration takes `{ timeout: BACKSTOP }` (head `:3452`). That line declares every
    cell test the loop generates, so all of them take the backstop.
- **Named for its own card:** `prepareSighting`'s bounds are a shared helper's own, in a file
  outside "Lands in".

### D1 — `test/read-deadline.test.mjs:180`

- **Merge base under the load:** not reproduced, in five file runs and 115 repeats.
- **The bound that gave up:** the CI log names `test timed out after 20000ms`. That is the row's
  own `SETTLES_WITHIN`, 20 000 ms (`:180`, from `:14`).
- **What it waited on:** its two waits are `cut.started()` (`:204`), bounded only by the test's
  signal, and `once(child, 'exit')` (`:205`). I could not establish which one was pending; no run
  reproduced it.
- **Head:**
  - the declaration takes `{ timeout: BACKSTOP }` (head `:181`);
  - the child's command run bound, which the body sets as `timeout: 15_000` (`:198`), takes
    `${BACKSTOP}`;
  - the 300 ms `readTimeout` is the read deadline D1 asserts, and is unchanged.

## The head

- **Changes:**
  - each row file imports `BACKSTOP` from `test/process-fixtures.mjs` on a line of its own;
  - the rows' waits and bounds named above take it;
  - `forcedExit` gains the two lines that rethrow.
- **Assert lines:** `git diff 624dfa5a HEAD -- test/ | grep -cE '^[-+].*assert'` gives `0`.
- **Tests:** no test is added or removed, so no test needs a `// proves` note here.
- **What each change reverts to:** each row was reproduced at most once, so reverting each change
  restores the wait or bound named above:

| Row | Head | Reverting restores |
|---|---|---|
| L1 | `positive(…, BACKSTOP)` | `WAIT_WITHIN`'s 5 000 ms |
| L2 | `{ timeout: BACKSTOP }`, `timeout: BACKSTOP` | 20 000 ms and 18 000 ms; the row's run 1 failure was on the child's 10 000 ms, which neither touches |
| L3 | two `positive(…, BACKSTOP)` | `WAIT_WITHIN`'s 5 000 ms at both |
| G1 | `{ timeout: BACKSTOP }` | 20 000 ms |
| N1 | `{ timeout: BACKSTOP }`, the rethrow | 20 000 ms and the masking `TypeError` |
| D1 | `{ timeout: BACKSTOP }`, `${BACKSTOP}` | 20 000 ms and 15 000 ms |

## The head under the load

Both runs use the same load and script as the merge-base runs.

- **The ordinary files** ran at `ab6d1268`. The only later code commit, `44f2e42d`, changes
  `test/read-deadline.test.mjs` alone, so this run stands for the head.
  - Command: `npm test -- test/loop.test.mjs test/environment-retry.test.mjs test/sign-refusal.test.mjs`
  - Spinners: 24, started at 20:17:34.
  - Load: 55.71 at the start and 119.88 at the end.
  - Run: 20:18:39 to 20:26:25, **exit 0**.
  - Spinners alive afterwards: 0.
  - Result: 701 tests, 701 pass, 0 fail, 0 cancelled. All five ordinary rows passed.
- **The host files** ran at `44f2e42d`.
  - Command: `npm run test:host -- "--test-skip-pattern=^(A0 exit answered control: the after-state
    sighting is confirmed live before the kill|given a census of a dispatch's directory whose
    listing after its kill takes the rest of its read bound)" test/never-stop.test.mjs
    test/read-deadline.test.mjs`
  - Spinners: 24, started at 20:54:10.
  - Load: 34.32 at the start and 63.61 at the end.
  - Run: 20:55:15 to 21:08:35, **exit 1**.
  - Spinners alive afterwards: 0.
  - Result: 673 tests, 672 pass, 1 fail, 0 skipped. 673 is the base's 675 less N2 and N3, so the
    pattern left out those two and nothing else.
  - N1 and D1 passed. The one failure is `test/never-stop.test.mjs:4641`, below.
- **`npm test`** ran in the pre-commit hook of `44f2e42d`: 6727 tests, 6725 pass, 0 fail,
  0 cancelled, 2 todo.

## Escalated

These cannot be met inside the card's scope, so they go back to its author as `ambiguous`.

- **Item 9, the host-file run under load.** Every loaded host run fails on a test that is not a
  row: `test/never-stop.test.mjs:4641`, "an exit-cleanup read whose child exits 0 with its output
  open is reported by runNow as timed out".
  - It failed in all five base runs and at the head, on
    `the command still runs after its exit-cleanup read timed out` (actual `'Rs'`).
  - It reads the killed group's state once, straight after the caller exits.
  - The item leaves out only N2 and N3, and item 11 bars changing that test. So the item cannot
    exit 0 under the load.
- **L2 and item 5.** L2's own bounds now take the backstop, but the row still races its child
  test's 10 000 ms bound, which its assertions state. No item lets this card change that bound or
  that assertion.
- **E1, by judgment.** E1 most likely raced a product deadline. It is reported here rather than
  worked around.

## Found outside the rows

Each needs its own card.

- `test/never-stop.test.mjs:4641`, above.
- `test/loop.test.mjs:1736`, "a no-clock continuing maker runs once per governing comment while
  failure set-aside precedes a new identity". It timed out at its 10 000 ms `SETTLES_WITHIN` in
  base-ord-1, and its subtest at `:1738` was cancelled.
- `test/loop.test.mjs:5223`, "J16: the default clock fires a report while a claim holds run
  open". It gave up on `WAIT_WITHIN`'s 5 000 ms in base-ord-1.
- `test/census-sightings.mjs:106` and `:115`, `prepareSighting`'s 6 000 ms and 500 ms bounds,
  which N1's prepared cells run under.
