<!-- ABOUTME: #2235 measures private second-host commands sharing read-only script bodies. -->
# Prepare the three fixed scripts once per launcher worker

The launcher tests repeatedly paid the first execution cost for identical second-host scripts. A hard link gives each host a private command path. The script still locates controls and call records beside the path the shell invoked. A worker checks the prepared identity, contents and mode at installation and teardown. Only hostsFromSeed uses this installer. Other constructors still prepare their own scripts.

At d2efe5bb only coordinator-launchers.test.mjs calls hostsFromSeed. The existing callers write control files beside these scripts. None changes a shared body or its mode. The new diagnostic unlinks a host's names before writing replacements. It failed on repeated git preparation before the fixture change. It checks both host orders, private records and controls, arguments with spaces, installation output and artifacts, and execution by a peer and a later host.

With RIGGER_779_TRACE=1 on the same two-host test selected by `--test-name-pattern=^mini.sh pick queries each login shell`, git, npm and login-shell each started warming twice on base and once on the measured candidate. Every return was zero. A separate private probe saw six distinct device and inode pairs across two live workers. A warm exit of 31, a missing file, mode 0444 and a collision each failed setup before a host returned.

## Mini measurements

On December 31, 2026 the coordinator slot ran `npm run test:host -- test/coordinator-launchers.test.mjs` without tracing on Node 26.13.0, npm 11.20.0 and Git 2.56.0. The base was d2efe5bb628eee7fa6ac90ebea6eb30dd4fc123b. The first candidate was staged tree a8f8bd8285c9207b29be12075a850234028886a6 before adding this journal. Python time.monotonic measured startup through exit. getrusage on reaped children summed user and system time per invocation. Seconds below include all six attempts in order. No sampled Actions or external suite overlap, failures, cancellations or skips. All 162 existing titles passed on both sides and the diagnostic passed on the candidate.

| Pair | Tree | Queue | Elapsed | CPU |
|---|---|---:|---:|---:|
| 1 | Base | 1144.602 | 169.745 | 95.279 |
| 1 | Candidate | 2795.542 | 136.538 | 93.038 |
| 2 | Base | 2886.442 | 208.356 | 102.427 |
| 2 | Candidate | 2891.416 | 150.815 | 92.383 |
| 3 | Base | 2866.950 | 196.678 | 98.819 |
| 3 | Candidate | 0.105 | 145.909 | 91.434 |

The initial file median fell from 196.678 to 145.909 seconds elapsed and from 98.819 to 92.383 CPU seconds. Queue time measures enqueue to slot acquisition separately. The full host comparison occupied the same slot between attempts.

The full deterministic tier rejected that diagnostic because its subprocess call inherited the parent Git environment. The corrected diagnostic passes gitEnvironment() to keep the repository it names authoritative. The named environment checks and the corrected diagnostic passed. The second series below replaces the first for admission. It used the same command, tools and base with corrected staged tree 5718271d5b4e46e75e37122a40fb68f613868ec4 before adding this journal.

| Pair | Tree | Queue | Elapsed | CPU |
|---|---|---:|---:|---:|
| 1 | Base | 543.885 | 174.721 | 99.908 |
| 1 | Candidate | 505.557 | 140.790 | 94.491 |
| 2 | Base | 1805.389 | 178.722 | 101.687 |
| 2 | Candidate | 524.885 | 148.568 | 97.309 |
| 3 | Base | 25.464 | 195.070 | 103.519 |
| 3 | Candidate | 116.388 | 153.350 | 96.694 |

All six corrected runs qualified with the same title inventories as the initial series and zero failures, cancellations, skips or sampled overlap. Median elapsed fell from 178.722 to 148.568 seconds and median CPU from 101.687 to 96.694 seconds. These are file measurements only.

## Coverage under D33 rule 3

Every existing test, including each claimless test, retains its own title, assertions and declarations. The same tests in each direct importer still check the following behaviour.

| Test under test/ | Behaviour retained |
|---|---|
| coordinator-launchers.test.mjs | Maker and judge checkout, prompts, logs, remote dispatch, shell routing, holds, failures and installation effects |
| coordinator-fixtures.test.mjs | Private writable Git state in seeded worlds |
| config-pin-readers.test.mjs | Config pin handling by real readers |
| coordinator-suite-slot.test.mjs | Shell slot checks, tooling integrity and temporary directory handling |
| coordinator-sweep.test.mjs | Sweep removal and retention with local repositories and command doubles |

Two indirect references retain their existing coverage. coordinator-sweep-decisions.test.mjs substitutes the helper for sweep decisions. provider-contract.test.mjs inspects the source for the provider contract. Neither imports the helper directly.

## Independent review and repeated comparison

The architect created a second factory in the same worker. This warmed all three bodies a second time at 2bf276d2. The diagnostic now creates the peer through another factory in each construction order. It first failed with repeated preparation of git. Sharing the installer across factory calls in the worker made it pass. The two factories retain independent Git seeds.

The same Mini command and runtime above measured d2efe5bb against staged tree 2b5e1f72a609eeb131f83d386347cd2e63a1d8a2 with the stronger diagnostic. Only the journal changed after measurement. One control overlapped other verification and was excluded before timing its candidate.

| Attempt | Tree | Queue s | Elapsed s | CPU s | Overlap samples |
|---|---|---:|---:|---:|---:|
| 0-0-0 | 192fe537 | 0.131 | 210.650 | 106.663 | 0 |
| 0-0-1 | 2b5e1f72 | 1631.396 | 152.563 | 101.114 | 0 |
| 1-0-0 | 192fe537 | 86.504 | 198.298 | 102.935 | 193 |
| 1-1-0 | 192fe537 | 0.144 | 201.184 | 105.547 | 0 |
| 1-1-1 | 2b5e1f72 | 0.145 | 158.315 | 101.641 | 0 |
| 2-0-0 | 192fe537 | 0.134 | 206.571 | 108.245 | 0 |
| 2-0-1 | 2b5e1f72 | 0.134 | 159.206 | 102.571 | 0 |

All runs passed. The three eligible pairs matched on all existing titles and skips. Median elapsed fell from 206.571 to 158.315 seconds and CPU from 106.663 to 101.641 seconds. This comparison applies to the launcher file alone.

## Worker lifetime after the second review

The two-test host probe first prepared the commands inside a test, then used them
from another test in the same worker. At 1e388864 the second use failed with
ENOENT after the first test cleaned up. Creating the scratch directory at module
scope keeps its lifetime with the worker. Preparation remains lazy. The same
probe passed with one preparation per command. The installed command check
requires owner read and execute permission and rejects write permission without
pinning unrelated mode bits.

The same launcher measurement compared d2efe5bb with staged tree 2cb33d87
before this journal update. The #2066 baseline repair interrupted collection.
The resumed comparison kept the eligible first pair and excluded both halves
of pair 1-0 because its candidate overlapped other work.

| Attempt | Tree | Queue s | Elapsed s | CPU s | Overlap samples |
|---|---|---:|---:|---:|---:|
| 0-0-0 | 192fe537 | 595.818 | 198.934 | 104.525 | 0 |
| 0-0-1 | 2cb33d87 | 545.782 | 151.973 | 103.055 | 0 |
| 1-0-0 | 192fe537 | 3588.034 | 203.653 | 107.399 | 0 |
| 1-0-1 | 2cb33d87 | 3785.342 | 153.156 | 99.212 | 22 |
| 1-1-0 | 192fe537 | 0.118 | 195.871 | 103.680 | 0 |
| 1-1-1 | 2cb33d87 | 0.120 | 155.517 | 97.625 | 0 |
| 2-0-0 | 192fe537 | 0.140 | 199.408 | 102.057 | 0 |
| 2-0-1 | 2cb33d87 | 0.142 | 147.475 | 95.161 | 0 |

All existing outcomes matched. The three eligible pairs reduced the file median
from 198.934 to 151.973 seconds elapsed and 103.680 to 97.625 CPU seconds.
