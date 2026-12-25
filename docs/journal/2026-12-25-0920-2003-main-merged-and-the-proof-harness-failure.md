ABOUTME: Card #2003's journal: main merged into the branch, the measurements repeated on the merged code, and what makes the proof-harness host tests fail under load.

# #2003: main merged, and the proof-harness failure traced

- Branch `rigger-2003`, finished by hand after the escalation. Maker on `claude`, judges `reviewer` and `architect` on `codex`.
- Merge base: `5a47eb63ff3770c47f097bb1a7a8680ed14709ab`. Code head for every run below: `857b67507a6421d7c70c45d8274efdfec4cc9255`. The commit that adds this entry changes `docs/journal/` only.
- Hosts A and B are two Macs, both `macos-27.2.1-arm64-node26`. "Load" is the one-minute load average.

## The merge

With `origin/main` merged and nothing else changed, `npm test -- test/gh-guard-reach.test.mjs` failed and named one file, `test/failures.test.mjs`. That file gained `import './gh-guard.mjs';`, in the merge commit itself, because the merge hook refused the merged tree without it. The reach check then passed. It is a 62nd import line: the card counted 61 files at `410989a1`, before `main` had this one.

The commit hook ran the deterministic tests on the merged tree and passed, and the push hook accepted that tree as already passed.

The mutation receipts in the first entry were taken at `46c8aa09` and were not repeated. `git diff 46c8aa09 857b6750` over the guard, the refusing `gh`, the reach check and its test, `bare-run`, `stub-gh`, `forge-spawn`, `temporary-directory`, `process-fixtures`, `proof-repository` and both proof scripts is empty. `test/suite.sh`, which `s3` changes, gained one line from `main`.

## Bare runs of the report test

The same test and the same environment as the first entry: a recording fake first on `PATH`, then a directory holding only `node`, `/usr/bin` and `/bin`, none of which holds a `gh`; an empty `GH_CONFIG_DIR`; no token. The script refuses to start where another `gh` stands on that `PATH`. Host A. Each call below is cut to its first words.

At the merge base:

```
load 36.23
--test-timeout=450: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 450ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 4 call(s)
  gh api repos/williacj/rigger/issues -X POST -f title=Rigger closed admission -f body=Rigger closed admission: card #5 was held
  (the other three are the same request)

load 36.23
--test-timeout=900: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 900ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 4 call(s)
  gh api repos/williacj/rigger/issues -X POST -f title=Rigger closed admission -f body=Rigger closed admission: card #5 was held
  (the other three are the same request)
```

At the head:

```
load 19.54
--test-timeout=450: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 450ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 0 call(s)

load 19.54
--test-timeout=900: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 900ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 0 call(s)
```

Every run made, with the calls the fake recorded. The pairs were run one after the other at a load of about 12:

| Run | Merge base, 450 ms | Merge base, 900 ms | Head, 450 ms | Head, 900 ms |
|---|---|---|---|---|
| Quoted above | 4 | 4, and 4 in a second run | 0 | 0 |
| Pair 1 | 3 | 0 | 0 | 0 |
| Pair 2 | 8 | 4 | 0 | 0 |

So the merge base at 900 ms does not record a call every time, as the first entry found.

## Host runs

`npm run test:host -- test/forge-spawn.test.mjs`, the one host file this card adds tests to, exit 0 on host A:

```
macos-27.2.1-arm64-node26
ℹ tests 22
ℹ suites 0
ℹ pass 22
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 8261.441625
```

The reviewer's ten affected files, each in a run of its own, `npm run test:host -- test/<file>.test.mjs`, one at a time. Every run exited 0 on both hosts, with none failed, cancelled or skipped:

| File | Tests passed | Host A: load, seconds | Host B: load, seconds |
|---|---|---|---|
| `mutation-receipt` | 42 of 42 | 9.95 to 6.07, 83 | 7.40 to 4.33, 122 |
| `proof-diff` | 25 of 25 | 6.07 to 5.89, 53 | 4.33 to 3.77, 74 |
| `forge-spawn` | 22 of 22 | 5.89 to 5.53, 9 | 3.77 to 3.60, 11 |
| `maker-dispatch` | 12 of 12 | 5.53 to 5.32, 7 | 3.60 to 3.48, 12 |
| `process-fixtures` | 17 of 17 | 5.32 to 5.94, 3 | 3.48 to 3.28, 5 |
| `suite-reaper` | 126 of 126 | 5.94 to 7.08, 58 | 3.10 to 2.58, 81 |
| `stand-in-agent` | 23 of 23 | 7.08 to 6.67, 8 | 2.45 to 2.30, 8 |
| `forge-runners` | 76 of 76 | 6.67 to 6.20, 20 | 2.20 to 2.34, 27 |
| `run` | 23 of 23 | 6.20 to 12.79, 85 | 2.34 to 2.78, 91 |
| `package` | 26 of 26 | 12.79 to 17.13, 15 | 2.78 to 2.76, 15 |

## The ten files in one command, under load

This is the reviewer's command, run three times at the head and three at the merge base, alternating, on host A while it was busy with other work. The merge base has five tests fewer, the five this card adds.

| Order | Tree | Load at start and end | Seconds | Passed | Failed |
|---|---|---|---|---|---|
| 1 | head | 47.42, 60.79 | 706 | 380 of 392 | 12 |
| 2 | merge base | 61.29, 35.61 | 525 | 387 of 387 | 0 |
| 3 | head | 35.61, 42.04 | 772 | 392 of 392 | 0 |
| 4 | merge base | 42.04, 24.02 | 417 | 387 of 387 | 0 |
| 5 | head | 24.02, 28.60 | 452 | 392 of 392 | 0 |
| 6 | merge base | 28.60, 32.67 | 810 | 382 of 387 | 5 |

- **Run 6 is the reviewer's failure, without this change.** At the untouched merge base, `mutation-receipt` tests A2, A3, A8 and A9 failed with "a temporary worktree remains". They took 16.3 to 20.6 s. The fifth failure was P2-A4r in `forge-runners`, whose inner `npm run test:host` command failed.
- **Run 1 is a different failure.** All 12 are in `suite-reaper`. Ten are the test's own `/usr/sbin/lsof` read ending in `ETIMEDOUT`. The other two, R1 and R6, read `false` where they expect `true`, and their cause was not traced. No run at the merge base showed any of the 12. This change edits neither `suite-reaper` nor the reaper, and both judges met `suite-reaper` failures at `3b10289a`. That load causes them is a judgment. The file passed alone on both hosts and in runs 3 and 5.

## What makes "a temporary worktree remains"

`invoke` in `test/proof-repository.mjs` ends each proof script at 15 s. The scripts remove their worktree in their own cleanup, so a script killed at the bound leaves it.

To test that, the bound alone was shortened at the merge base, in an uncommitted edit since restored, and `mutation-receipt` and `proof-diff` were run on host A:

| Bound | Load at start and end | Passed | Failed | Failed with "a temporary worktree remains" |
|---|---|---|---|---|
| 1.5 s | 31.25, 18.89 | 39 of 67 | 28 | 27 |
| 15 s, as committed | 18.89, 32.03 | 67 of 67 | 0 | 0 |

- Reaching the bound is enough to give that failure, with none of this change present.
- On the quiet host, the slowest test of either file took 6.7 s. Under load, the four that failed in run 6 each took more than 15 s.
- Not reproduced here: A9's exit 137, which the reviewer saw. 137 is the status of a process ended by `SIGKILL`; that the bound sent it is a judgment.
- The bound is not changed. It is not this card's, and whether 15 s is right for a host this busy is reported to the coordinator.

## A red `fast` at `857b6750`

The `fast` job failed there. One file failed, `test/answered-escalation.test.mjs`: "its process ended by signal SIGABRT; it wrote no test trace". No test in it was named as failed, and the log gives no reason for the abort. The macOS job passed.

The cause is not known. The same file passed three times at `857b6750` on host A, 124 of 124 each time, which is another operating system than the job's. #1365 looked into an earlier unexplained `SIGABRT` in the same job, and found no cause. Under `test/suite.sh`, as in that job, the guard changes nothing.
