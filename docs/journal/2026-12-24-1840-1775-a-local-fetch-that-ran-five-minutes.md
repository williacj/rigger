ABOUTME: Journal for #1775: a judge-directory test's local `git fetch` ran past L0's 300 s timeout
once at low load; 25 traced runs on the mini did not bring it back, and what would settle it.

# #1775 — a local fetch that ran five minutes

**The occurrence.** On 2026-12-17 a commit hook for #1763's round-3 change, which touched only
`ARCHITECTURE.md` and a journal entry, ran the deterministic suite: 6,875 tests, 6,872 passed and 1
failed. These figures are the card's, taken from that run's output.

- Test: `test/judge-directory.test.mjs:205` at that change's head, `:237` on `main` at `73b15a87`
  and still `:237` at this branch's base `410989a1`: "given a directory at the path holding,
  besides main and head, a plain file, L1 fails naming the path, and the file is byte-identical
  afterwards".
- Command: `git fetch --no-write-fetch-head --end-of-options origin <commit>`, from
  `holdsAfterFetch` in `src/substrate/worktrees.mjs`, run by L0 with its 300,000 ms timeout.
- Duration: the test ran 335,041 ms; the fetch ran past 300,000 ms, and L0 ended it.
- Exit status: 137 (`SIGKILL`, L0's kill at the timeout), with empty stderr. The failure was
  `WORKSPACE_NOT_MADE`.
- Load: the suite slot logged a one-minute load of 4.73 at the start and 6.30 at the end.

**What the exit status says.** L0 marks a call timed out only where its timer expired and the
process then died by a signal (`src/substrate/process.mjs`, `run`: `timedOut = expired && signal
!== null`), and it waits on the process's `exit`, not on its pipes. So the fetch process itself was
alive for 300 s, and did not exit on its own; a held pipe cannot produce this report. Its `origin`
is a bare repository on the same disk, and the fetch writes no ref.

## The trace

A tracing harness in the maker's scratch, outside the repository and not committed, ran each run.
A `git` first on `PATH` execs the real git for every subcommand but `fetch`. For each fetch it sets
`GIT_TRACE2_EVENT` to the run's trace directory, so the fetch and every git it starts write their
events (`start`, `child_start`, `child_exit`, `region_enter`/`region_leave`, `exit`), and sets
`GIT_TRACE2_PARENT_SID` so each fetch's events join its own record. It records the fetch's argv,
working directory, start and end, exit status and stderr, then passes stderr and the exit status on
unchanged. A watcher looked every 2 s at each fetch still running, and for any past 60 s would have
taken a `ps` of git processes (with `stat`, `wchan` and elapsed time) and a 5 s `sample` of the
fetch and its children. Each run's start load was read just before `npm` started, inside the host's
suite slot, and a run whose load was above the core count was not started.

The runs were on the mini (10 cores), from this branch's base `410989a1`. Run 1 used the git its
login `PATH` finds, Homebrew git 2.56.0; runs 2 to 25 used `/usr/bin/git`, Apple git 2.54.0 (Apple
Git-157), the build the laptop's `PATH` finds and the one `test/suite.sh` links as the suite's
allowed git. Node was 26.13.0.

Every run is below, measured by the harness on 2026-12-24 and 2026-12-25 (UTC). Load is the
one-minute load from `sysctl -n vm.loadavg` at the run's start and end; the bound is 10. "Fetches"
counts every fetch the run's tests started through `PATH`, each traced; "slowest" is the longest,
from the wrapper's start to the fetch's exit. Runs 1 to 20 are `npm test --
test/judge-directory.test.mjs`; runs 21 to 25 are a full `npm test`.

| Run | Kind | Start (UTC) | Load start | Load end | Exit | Tests passed / run | Fetches | Slowest (ms) | Past 60 s |
|---|---|---|---|---|---|---|---|---|---|
| 1 | file | 2026-12-24 23:15:54 | 3.31 | 3.29 | 0 | 132 / 132 | 346 | 40 | 0 |
| 2 | file | 2026-12-24 23:29:23 | 5.05 | 3.48 | 0 | 132 / 132 | 346 | 40 | 0 |
| 3 | file | 2026-12-25 00:22:35 | 2.82 | 3.12 | 0 | 132 / 132 | 346 | 42 | 0 |
| 4 | file | 2026-12-25 00:31:21 | 2.94 | 2.88 | 0 | 132 / 132 | 346 | 45 | 0 |
| 5 | file | 2026-12-25 00:32:58 | 2.88 | 2.80 | 0 | 132 / 132 | 346 | 45 | 0 |
| 6 | file | 2026-12-25 00:34:29 | 2.80 | 2.61 | 0 | 132 / 132 | 346 | 56 | 0 |
| 7 | file | 2026-12-25 00:35:59 | 2.61 | 3.27 | 0 | 132 / 132 | 346 | 45 | 0 |
| 8 | file | 2026-12-25 00:37:28 | 3.27 | 3.28 | 0 | 132 / 132 | 346 | 43 | 0 |
| 9 | file | 2026-12-25 00:39:01 | 3.28 | 3.61 | 0 | 132 / 132 | 346 | 41 | 0 |
| 10 | file | 2026-12-25 00:41:49 | 3.46 | 2.66 | 0 | 132 / 132 | 346 | 40 | 0 |
| 11 | file | 2026-12-25 00:43:15 | 2.66 | 2.76 | 0 | 132 / 132 | 346 | 38 | 0 |
| 12 | file | 2026-12-25 00:44:40 | 2.76 | 3.16 | 0 | 132 / 132 | 346 | 41 | 0 |
| 13 | file | 2026-12-25 00:46:07 | 3.16 | 2.81 | 0 | 132 / 132 | 346 | 43 | 0 |
| 14 | file | 2026-12-25 00:47:33 | 2.66 | 2.76 | 0 | 132 / 132 | 346 | 45 | 0 |
| 15 | file | 2026-12-25 00:49:04 | 2.76 | 2.83 | 0 | 132 / 132 | 346 | 44 | 0 |
| 16 | file | 2026-12-25 00:50:57 | 3.19 | 2.80 | 0 | 132 / 132 | 346 | 48 | 0 |
| 17 | file | 2026-12-25 00:52:28 | 2.80 | 2.89 | 0 | 132 / 132 | 346 | 234 | 0 |
| 18 | file | 2026-12-25 00:54:03 | 2.89 | 3.54 | 0 | 132 / 132 | 346 | 43 | 0 |
| 19 | file | 2026-12-25 00:55:35 | 3.42 | 3.52 | 0 | 132 / 132 | 346 | 60 | 0 |
| 20 | file | 2026-12-25 00:57:08 | 3.52 | 3.13 | 0 | 132 / 132 | 346 | 54 | 0 |
| 21 | full | 2026-12-25 00:58:38 | 3.13 | 2.45 | 1 | 8,462 / 8,466 | 785 | 105 | 0 |
| 22 | full | 2026-12-25 01:21:33 | 3.91 | 4.73 | 0 | 8,464 / 8,466 | 785 | 111 | 0 |
| 23 | full | 2026-12-25 01:28:13 | 4.73 | 4.33 | 0 | 8,464 / 8,466 | 785 | 97 | 0 |
| 24 | full | 2026-12-25 01:34:37 | 4.33 | 4.18 | 0 | 8,464 / 8,466 | 785 | 88 | 0 |
| 25 | full | 2026-12-25 01:40:43 | 3.93 | 4.50 | 0 | 8,464 / 8,466 | 785 | 126 | 0 |

Start loads ran from 2.61 to 5.05 and end loads from 2.45 to 4.73.

- **Run 21's two failures were the harness's.** `test/restart.test.mjs:254` and `:261` run git
  under an environment they rebuild, which dropped the variable naming the real git, so the
  wrapper failed with `exec: : not found`. The wrapper was changed to fall back to the next
  `git` on `PATH`, and runs 22 to 25 passed. That run's fetch traces stand: every fetch it traced
  exited, the slowest in 105 ms.
- **No fetch reached 60 s in any run, so the watcher took no `ps` and no `sample`.** All 10,845
  fetches traced had a wrapper record and `GIT_TRACE2_EVENT` records, and every fetch process
  wrote its `exit` event.
- **Durations.** Over runs 1 to 20, 6,920 fetches: median 29 ms, 99th percentile 42 ms, longest
  234 ms. Over runs 21 to 25, 3,925 fetches: median 47 ms, 99th percentile 87 ms, longest 126 ms.
  In the 234 ms fetch (run 17), git's own `fetch-one` region took 34 ms, and 191 ms passed between
  the wrapper's start and git's `start` event, which is `/usr/bin/git`'s launch of the real git.
  No other fetch's launch took longer than 60 ms.
- **Exit status and stderr.** Each run had exactly four fetches that exited 128, the commit
  fetches of the tests that name a commit `origin` does not hold. Their stderr's first line was
  `fatal: git upload-pack: not our ref <commit>` in 85 of the 100, and `fatal: remote error:
  upload-pack: not our ref <commit>` in the other 15: git prints both, in either order. Each
  file run had two branch fetches that exited 0 printing git's `From <origin>` update line, and
  each full run 57. Every other fetch exited 0 with empty stderr. In runs 16, 20 and 25, the
  `git-upload-pack` of one failing commit fetch wrote no `exit` event; each of those fetches
  exited 128 within 41 ms.

## The cause

The evidence does not settle the cause.

**What the trace rules out.** Under these runs a fetch of this test file has no slow path: each of
its phases, `remote_refs`, `fetch_refs` and `fetch-one`, took tens of milliseconds, and the longest
fetch of 10,845 took 234 ms. A run of 300 s is not the far end of that spread at a load near 5.
It is a fetch that made no progress at all: one not scheduled, or one waiting on something that
never came.

**Where L0 sends `SIGSTOP` at this base.** Read at `410989a1` in `src/substrate/process.mjs`:

- The group census sends none. Its comment says L0 never stops the group to read it (`:805`,
  the owner's O62 on #539, after #528 found a stopped group leaving a `setsid` child stopped for
  good). Its group checks send signal 0 only: `occupied` and `answers` (`:529`-`:540`), called
  from the census at `:961`-`:962`.
- The one `SIGSTOP` is `halt` (`:1568`-`:1577`), called only from `sweeping` (`:1741`). Each
  round of the sweep stops every process its list returns, and resumes one only once a later
  round's list no longer returns it (`:1725`-`:1744`). That list is either the processes of
  Rigger's user working in the sweep's directories, read through `lsof`, or, where the sweep is
  given a tracked set, the pids of recorded descendants (`:1721`), whose identities `trackedIn`
  confirms again only while the sweep holds them stopped (`:280`-`:285`). `descendants` hands a
  call's tracked set to the sweep (`:1838`-`:1845`).

A stopped fetch would give the occurrence: no output, no exit, and L0's `SIGKILL` at the timeout
reaching it anyway, for 137. By the code, the directory list cannot return this fetch, which works
in the test's own repository under its own scratch directory, unless some dispatch directory
encloses another test's scratch. The tracked list could return it only if a recorded descendant's
pid had been reused by the fetch. I found no evidence of either, and did not search every test for
the first. L0 is also not the only possible sender: tests send `SIGSTOP` themselves, as
`test/never-stop.test.mjs:939`-`:958` does to a `tail` it then confirms in state `T`. In this file
the tests run one at a time, so only a full suite puts another file's sweep or signal beside the
fetch, as the occurrence's commit hook did.

**Other waits the evidence leaves open.** `/usr/bin/git` launches the real git through Xcode's
tools, which is where run 17's 191 ms went. A wait between `git fetch` and its `git-upload-pack`
is another.

**What the harness's readings can and cannot show.** On a fetch past 60 s, the watcher's `ps`
(`stat`, `wchan`), the `sample` stacks and the fetch's `GIT_TRACE2_EVENT` records show where the
fetch is waiting: a fetch with no trace2 `start` event never reached git, and otherwise the last
region entered and not left names the phase. They do not show why. A `T` state says the fetch is
stopped, not who stopped it, and a fetch stopped from outside during its handshake with
`upload-pack` shows the same `T` and the same last region, `remote_refs`, as one stopped by L0.
So these readings place the wait, and leave its cause open.

**The measurement that would settle it.** Alongside the harness, on every full `npm test` on the
host where the failure happened, until a fetch passes 60 s: a record of every `SIGSTOP` sent
during the run, by L0's `halt` and by every test, each with the sender's pid, the target pid and
the time, and of every `SIGCONT` the same way. A fetch whose pid received a `SIGSTOP` with no
later `SIGCONT` before its timeout names its sender, and the sender's record names the path that
stopped it. A stalled fetch whose pid received none was not stopped, and its trace2 region and
`sample` then place the wait in the launch or in git. The card does not name the occurrence's
host, and these runs were on the mini, so they do not show whether that host differs. Taking that
record means instrumenting the senders in the harness's copy, not in the product.

## The sweep

None applies. The card's sweep item binds only where the named cause is a test fault, and the cause
is not named (above). Its receipt item binds only where the named cause lies under "Lands in", and
none is named, so this branch changes no code and no test; `git diff` against the base adds this
entry alone.
