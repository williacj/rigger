<!-- ABOUTME: Records how card 1721 reproduced the load rows of main run 49001150565 under 24 spinners, which bound each gave up on, what the head changed, and how the card's revision placed the rest. -->
# The load rows of main run 49001150565 take the backstop

#1721 began with seven rows of main run 49001150565 at `fcfd9975`: L1, L2, L3, E1, G1, N1 and D1.
Its revision on this entry's first escalation moved E1 to #1723, so the card's rows are now L1, L2,
L3, G1, N1 and D1. E1's evidence below is kept as the record that moved it.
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
  race. "Placed by the card's revision" below says where it went.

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

### E1 — `test/environment-retry.test.mjs:891`, now #1723's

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
  sets. "Placed by the card's revision" below says where it went.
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
  - The row's declaration takes `{ timeout: BACKSTOP }` (head `:3453`). The loop registers every
    generated cell from that one line, so the option is conditional, `name === 'B0' &&
    title.startsWith('F6z:')`, and every other cell keeps `SETTLES_WITHIN`.
  - **The search for that fault class** ("a generated test's timeout changed outside N1"): the loop
    at head `:3448`–`:3453` registers `${name} exit ${title}` for each `EXIT_RUNS` name and each
    applicable `CELL_CASES` row. It skips the names in `controlledCensusExits`, which holds no F6z
    entry. `CELL_CASES` holds one title starting `F6z:` (`:3330`), so the condition selects exactly
    one registration, `B0 exit F6z: an occupancy check that fails with another error`.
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
  - the 300 ms `readTimeout` is the read deadline D1 asserts, and is unchanged;
  - the child's exit is observed from its spawn (head `:204`) and awaited after readiness (head
    `:208`). Round 1's reviewer found that the base subscribed only after `cut.started()`.
- **The order fault, fixed:** a child that exits before the parent sees the fixture's marker
  emits `exit` before anything listens. At the base, `once(child, 'exit')` (`:205`) then waits
  until the test's bound.
  - **Class:** a test that installs its only exit observer for a spawned child after awaiting the
    fixture's readiness.
  - **Reviewer's search:** `rg -n -U "await cut\.started\(\);\n\s+const \[status\] = await
    once\(child, 'exit'\)" test` finds `test/read-deadline.test.mjs:204`–`:205` at the base and
    nothing at the head.
  - **Broader search:** `rg -n "await once\([^,]+, '(exit|close)'\)" test` gives 16 hits at the head.
    Reading the lines between each spawn and its `once`, D1 was the only one with an `await` between
    them:
    - `test/suite-reaper.test.mjs:221` and `:227`;
    - `test/process-adapter.test.mjs:443`, `:784` and `:1369`;
    - `test/stand-in-agent.test.mjs:98`;
    - `test/kill-recorded.test.mjs:144`;
    - `test/step-restart-kill.test.mjs:107`;
    - `test/process-fixtures.mjs:609`;
    - `test/never-stop.test.mjs:793`, `:966`, `:3852`, `:3955` and `:4994`;
    - `test/restart-kill.test.mjs:539` and `:558`.
  - **Both orders, by probe** (see "Probes" for the method):
    - **D1-head-exit-before-readiness:** at the head, with `await until(() => child.exitCode !==
      null, t)` inserted before `cut.started()`, the child has exited before readiness is awaited.
      D1 passed: 1 test, 1 pass.
    - **The normal order:** D1 passed in every head run below.
    - **D1-base-order-exit-before-readiness:** the same forcing with the base's late `once` and
      its 20 000 ms bound. D1 was cancelled with `'test timed out after 20000ms'`.

## The head

- **Changes:**
  - each row file imports `BACKSTOP` from `test/process-fixtures.mjs` on a line of its own;
  - the rows' waits and bounds named above take it;
  - `forcedExit` gains the two lines that rethrow;
  - D1 observes its child's exit from the spawn.
- **Assert lines:** `git diff 624dfa5a HEAD -- test/ | grep -cE '^[-+].*assert'` gives `0`.
- **Tests:** no test is added or removed, so no test needs a `// proves` note here.
- **Item 10, the proof that each change mattered.** No row failed under the load at the merge
  base on a bound of its own: L2's one failure was on its child's bound, which #1726 owns. So
  every row is proved by argument, as the revised item allows. "Probes" below gives the method of
  each run.

| Row | Old value, merge base | What it governs | With only it restored | Not #1726's bound |
|---|---|---|---|---|
| L1 | `positive(…)` with no bound at `test/loop.test.mjs:711`, so `WAIT_WITHIN` 5 000 ms (`test/loop-world.mjs:139`, thrown at `:149`) | the wait for card 92's maker to be held | **Run, injected clock** (`positive`'s `now`, reading 0 and then 5 001 ms). Restored: red, `the condition () => built.dispatches.holding().includes(92) did not hold within 5000 ms`. Head with the same clock: passed. | n/a |
| L2 | `{ timeout: 20_000 }` at `test/loop.test.mjs:3058` | the parent test | **Argued; no clock can be injected** into a test's timeout or a `spawnSync`. The capture is synchronous and the child holds at least its 8 000 ms guard, plus start-up. If the capture plus the parse runs past 20 000 ms, node's timer fires once the loop resumes, and the test ends `test timed out after 20000ms` before its assertions read the report. | The changed lines are the parent's declaration and its capture. `:1168`, the child's 10 000 ms `SETTLES_WITHIN`, is unchanged in `git diff 624dfa5a HEAD`. |
| L2 | `timeout: 18_000` at `test/loop.test.mjs:3071` | the `spawnSync` capture of the child | **Argued.** A child run past 18 000 ms is killed with `ETIMEDOUT`. `childOutcome` classes that `parent timeout`, and the provenance assertion fails before the child's report exists. Round 1's reviewer showed that path with a 1 ms capture: `kind: "parent timeout"`, then `recorded stand-in provenance needs both worlds exactly once`. | as above |
| L3 | `positive(…)` with no bound at `test/loop.test.mjs:4114`, so 5 000 ms | the wait for the pull to hold card 83 or settle | **Run, injected clock**, with the `finally` waiting for the hold so the message is not lost to the hang `:4120`–`:4121` cause. Restored: red, `the condition () => done() \|\| built.dispatches.heldNow(83) did not hold within 5000 ms`. Head with the same clock: passed. | n/a |
| L3 | `positive(…)` with no bound at `test/loop.test.mjs:4116`, so 5 000 ms | the wait for card 83 still held | **Argued.** It runs only after `:4114` has returned. If card 83 was held, its condition holds at its first check, so its bound never elapses. If the pull settled without holding 83, the assertion at `:4115` fails first. Restored alone, it cannot make the row give up; it changed only because item 5 counts every own wait. | n/a |
| G1 | `{ timeout: 20_000 }` at `test/sign-refusal.test.mjs:1105` | the parent test and its seven subtests | **Run, forced slow:** each subtest's `beforeAgent` burns 4 s of real time, as a busy wait, because the deterministic tier refuses timers and the world mocks `Date` and `performance`. Restored: red at 23 145 ms, `test timed out after 20000ms`, with `refused stop` cancelled (8 tests, 6 pass, 2 cancelled). Head with the same slowing: 8 of 8 passed. | n/a |
| N1 | `SETTLES_WITHIN`, 20 000 ms, at `test/never-stop.test.mjs:3449` | the cell test | **Run, forced slow:** the N1 cell awaits a 21 000 ms delay before its body. Restored: cancelled at 20 006 ms, `test timed out after 20000ms`. Head with the same delay: passed. | `prepareSighting`'s bounds (`test/census-sightings.mjs:106`, `:115`) are unchanged by the head and by both runs. |
| D1 | `SETTLES_WITHIN`, 20 000 ms, at `test/read-deadline.test.mjs:180` (from `:14`) | the test | **Run, forced slow:** a 21 000 ms delay before the readiness wait. Restored: cancelled at 20 120 ms, `test timed out after 20000ms`. Head with the same delay: passed. | n/a |
| D1 | `timeout: 15_000` at `test/read-deadline.test.mjs:198` | the child's `runCommand` run of `tail -f` | **Argued.** The start-time read is cut at 300 ms, and the command is killed then. The 15 000 ms bound fires only on a host some fifty times slower. If it fires, `runCommand` rejects with a timeout message that the row's `/timed out\|ETIMEDOUT/` also matches. So restored, it does not make the row give up: it lets the row pass on the wrong bound. The change keeps the timeout the row asserts the start read's own. | n/a |

### Probes

- **Where they ran:** `probes.py`, a local script beside the load script, ran each probe through
  the laptop slot at `4a753ad5`, on macOS arm64 27.2 with Node v26.13.0 and no spinners.
- **The guards on each probe:**
  - it required the tree to be clean;
  - it applied its edits to one row file, each anchor occurring exactly once;
  - it checked that the edit landed and kept `git diff` of it;
  - it ran the named row with `--test-name-pattern`, `--host` for N1 and D1;
  - it restored the file with `git checkout`, and checked the restored bytes' hash and a clean
    `git status`.
- **Every probe restored its file.** Each restored run's count is 1 test for the rows without
  subtests, and 8 tests for G1.

| Probe | Exit | Tests, pass, fail, cancelled |
|---|---|---|
| L1-restored-forced-slow | 1 | 1, 0, 1, 0 |
| L1-head-forced-slow | 0 | 1, 1, 0, 0 |
| L3-restored-forced-slow | 1 | 1, 0, 1, 0 |
| L3-head-forced-slow | 0 | 1, 1, 0, 0 |
| G1-restored-forced-slow | 1 | 8, 6, 0, 2 |
| G1-head-forced-slow | 0 | 8, 8, 0, 0 |
| N1-restored-forced-slow | 1 | 1, 0, 0, 1 |
| N1-head-forced-slow | 0 | 1, 1, 0, 0 |
| D1-restored-forced-slow | 1 | 1, 0, 0, 1 |
| D1-head-forced-slow | 0 | 1, 1, 0, 0 |
| D1-head-exit-before-readiness | 0 | 1, 1, 0, 0 |
| D1-base-order-exit-before-readiness | 1 | 1, 0, 0, 1 |

## The head under the load

These runs use the same load and script as the merge-base runs. The revised card names exactly
which tests each run may leave out. The commands are quoted as the patterns reached `node --test`;
the scripts that ran them escape the backtick in `:2785`'s title for the shell.

- **Where they ran:** both runs ran at `4a753ad5` on 2026-12-13, local time; `4a753ad5` is the last
  commit that changes code. Every later
  commit changes only this journal, so `git diff 4a753ad5 HEAD -- test src package.json` is
  empty at the head.
- **The ordinary files**, for the deterministic load item.
  - Command:

    ```
    npm test -- "--test-skip-pattern=^(the target guard reports a held second-world board read before its shared bound|after `loop`'s single pull returns, the state directory holds nothing but the event stream|a no-clock continuing maker runs once per governing comment while failure set-aside precedes a new identity|J16: the default clock fires a report while a claim holds run open|L2 is handed a judge's scratch directory not made apart from one refused under R-WORK-26 and one whose dispatch never started for another cause, and withholds only the first)$" test/loop.test.mjs test/environment-retry.test.mjs test/sign-refusal.test.mjs
    ```

  - The pattern leaves out L2, `test/loop.test.mjs:2785`, `:1736`, J16 at `:5223` and E1.
  - Spinners: 24, started at 00:52:52.
  - Load: 112.68 at the start and 144.14 at the end.
  - Run: 00:53:57 to 01:01:22, **exit 0**.
  - Spinners alive afterwards: 0.
  - Result: 693 tests, 693 pass, 0 fail, 0 cancelled, 0 skipped.
  - What it left out: I compared this run's reported test names with those of the unskipped head
    run at `ab6d1268` (701 tests). The 8 missing are the five named tests and the three subtests of
    `:1736` (`unchanged`, `new comment`, `failed continuation`). No name is added or otherwise
    missing.
- **The host files**, for item 9.
  - Command:

    ```
    npm run test:host -- "--test-skip-pattern=^(B0 exit F6z: an occupancy check that fails with another error|A0 exit answered control: the after-state sighting is confirmed live before the kill|given a census of a dispatch's directory whose listing after its kill takes the rest of its read bound.*|an exit-cleanup read whose child exits 0 with its output open is reported by runNow as timed out)$" test/never-stop.test.mjs test/read-deadline.test.mjs
    ```

  - The pattern leaves out N1, N2, N3 and `test/never-stop.test.mjs:4641`.
  - Spinners: 24, started at 01:04:10.
  - Load: 72.42 at the start and 106.02 at the end.
  - Run: 01:05:15 to 01:18:56, **exit 0**.
  - Spinners alive afterwards: 0.
  - Result: 671 tests, 671 pass, 0 fail, 0 cancelled, 0 skipped.
  - What it left out: I compared names with the head host run at `44f2e42d`, which left out only N2
    and N3 (673 tests). The two missing are N1 and `:4641`. D1 passed.
- **`npm test`** ran in the pre-commit hook of `4a753ad5`: 6727 tests, 6725 pass, 0 fail,
  0 cancelled, 2 todo.

### Earlier head runs

These ran before round 2, and the runs above supersede them:

- At `67c31ba6`, with the revised patterns, the ordinary run exited 0 with 693 of 693 passing,
  under a load of 44.90 at the start and 104.96 at the end. The host run exited 0 with 671 of 671,
  under a load of 51.91 at the start and 180.99 at the end.

- At `ab6d1268`, the ordinary files with nothing left out exited 0, with 701 of 701 passing. That run
  began at 20:17:34, with load 55.71 at the start and 119.88 at the end.
- At `44f2e42d`, the host files with only N2 and N3 left out exited 1. That run began at 20:54:10,
  with load 34.32 at the start and 63.61 at the end. It ran 673 tests, of which 672 passed. The one
  failure was `test/never-stop.test.mjs:4641`, on `the command still runs after its exit-cleanup
  read timed out`. It failed on that assertion in all five base host runs; "Found outside the
  rows" quotes it.

## Placed by the card's revision

The first version of this entry escalated three points as `ambiguous`. The author revised the card on
[1721#issuecomment-7665307424](https://github.com/williacj/rigger/issues/1721#issuecomment-7665307424):

- **E1** moved to #1723 under PV-K32, as most likely an L0 deadline race. `:4641` moved with it.
- **L2's residual race** with its child's 10 000 ms bound moved to #1726. So did **N1's** with
  `prepareSighting`, together with `test/loop.test.mjs:1736` and J16. #1721 claims for L2 and N1
  only their own waits and bounds, which the head gives the backstop.
- **The two loaded-run items** now name exactly which tests each run may leave out. Both runs above
  exit 0 with those tests left out.

No code changed for the revision.

## Found outside the rows

**base-ord-1's failures and cancellations.** The run reported 2 failed and 2 cancelled. This is
its `failing tests` section, quoted from the spec reporter with only the file paths shortened. L2 is
the row; the other three are outside the rows.

```
test at test/loop.test.mjs:1738:13
✖ failed continuation (776.387375ms)
  'test did not finish before its parent and was cancelled'

test at test/loop.test.mjs:1736:1
✖ a no-clock continuing maker runs once per governing comment while failure set-aside precedes a new identity (10646.181417ms)
  'test timed out after 10000ms'

test at test/loop.test.mjs:3058:1
✖ the target guard reports a held second-world board read before its shared bound (11324.302583ms)
  AssertionError [ERR_ASSERTION]: {"kind":"inner target timeout","status":1,"errorCode":null,"signal":null,"phase":"P","guardBeforeInnerBound":"before","incompleteEvidence":"none"}

  1 !== 0

      at TestContext.<anonymous> (…/test/loop.test.mjs:3129:10)

test at test/loop.test.mjs:5223:1
✖ J16: the default clock fires a report while a claim holds run open (6950.767208ms)
  Error: the condition () => built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job') did not hold within 5000 ms
      at waitFor (…/test/loop-world.mjs:149:40)
      at async TestContext.<anonymous> (…/test/loop.test.mjs:5228:5)
```

- **The two cancelled tests** are `loop:1736`, which timed out at its 10 000 ms `SETTLES_WITHIN`,
  and its subtest `failed continuation` at `:1738`.
- **The two failed tests** are L2, which failed on `assert.equal(target.status, 0, …)` at `:3129`,
  and J16.
- **Where each went:**
  - `loop:1736` and J16 belong to #1726.
  - `test/never-stop.test.mjs:4641` failed in every base host run, and belongs to #1723. Its output:

    ```
    test at test/never-stop.test.mjs:4641:1
    ✖ an exit-cleanup read whose child exits 0 with its output open is reported by runNow as timed out (1365.41375ms)
      AssertionError [ERR_ASSERTION]: the command still runs after its exit-cleanup read timed out
          at TestContext.<anonymous> (…/test/never-stop.test.mjs:4662:10)
        actual: 'Rs',
        expected: /^(?:Z|$)/,
        operator: 'match',
    ```

    That is base-host-1's output. Base-host-2 to base-host-5 failed on the same assertion: three
    with actual `'Rs'`, and base-host-4 with actual `'?E'`.

  - `prepareSighting`'s bounds (`test/census-sightings.mjs:106`, `:115`) are N1's residual, and
    belong to #1726.

## Round 1

Both judges ruled "needs revision" at `729a5651`. Round 2 answers each point:

- **N1's timeout** now reaches N1 alone; "N1" above gives the search.
- **D1** now keeps its child's exit across readiness; "D1" above gives the class search and both
  orders.
- **"Found outside the rows"** now quotes base-ord-1's failed and cancelled output.
- **The loaded receipts** now run at the last commit that changes code.
- **Item 10**, which the author revised on the verdicts, is met by argument and by the probe runs
  in "The head".
