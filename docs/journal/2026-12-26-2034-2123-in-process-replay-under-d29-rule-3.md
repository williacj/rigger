ABOUTME: Card #2123's spike report: whether replaying a recorded card-workflow history in the test
file's own process meets D29 rule 3, answering D45's first "Deferred" row.

# In-process replay of a card-workflow history under D29 rule 3

## Answer

A plain in-process replay does not meet `D29` rule 3. It starts no process and signals no other
process, but each replay arms one timer of 10,000 ms, and rule 3.5 refuses that timer. The same
replay meets rule 3 once the test enables `node:test`'s timer mock for `setTimeout` around the call.
The mock answers that one timer, and rule 3.5 exempts a call the mock answers.

## What was measured

| | |
|---|---|
| Ref | `060e67d6`, `origin/main` with `D45` merged, branch `rigger-2123` |
| Host | the laptop: macOS 27.2.1 on Apple silicon (`arm64`), dependencies from `npm ci` at that ref |
| Node | `v26.13.0` |
| `@temporalio` | `worker`, `client`, `proto`, `common`, `workflow` and `core-bridge` all `1.27.0` |
| `temporal` CLI | `1.10.1` (Server `1.32.2`), used only to record the history |
| Date | 2026-12-26 |

Every run went through `tools/coordinator/suite-slot.sh`. The spike's code is in the worktree's
gitignored `spikes/2123/` directory and does not merge. Paths below are written `<spikes>`
for that directory, `<scratch>` for the session's scratch directory and `<worktree>` for the
worktree.

### The recorded history

`record.mjs` started a worker with three stub activities on the spike's own dev server (port 17923,
pid recorded, stopped by that pid once the recording was done). It ran the card workflow
from `src/scheduling/workflows.mjs` to completion and fetched its history. The history was
written in the encoding `test/card-replay.mjs` reads, `[{ workflowId, history }]`. The same
script built two bundles: the card workflow's, and the bundle of
`test/card-diverging-workflow.mjs`, a `card` whose first command differs.

```text
$ suite-slot.sh --limit 300 2123-record -- node record.mjs 127.0.0.1:17923 <scratch>/out
workflowId card-12 runId 01a2b557-dacf-7956-8c12-25b18a0ba6cb activity types ["decide","removeWorkspace","changeColumn"] events 26 decides 1
```

### How each count was observed

| Count | Tool | What it sees |
|---|---|---|
| Child processes | `<spikes>/observe.cjs`, a `--require` preload wrapping the seven `node:child_process` start functions `test/suite-guard.cjs` wraps | each start through `node:child_process`, in every thread the preload loads in |
| Child processes | `node:diagnostics_channel`, channel `child_process` | each `ChildProcess` Node creates |
| Child processes | `pgrep -P <pid>`, polled by `<spikes>/run.sh` while the replay ran | any child the operating system lists, `node:child_process` or not, between polls |
| Signals | `observe.cjs`, wrapping `process.kill` (a pid other than its own) and `ChildProcess.prototype.kill`, the routes `test/suite-guard.cjs` refuses | each signal sent through those routes |
| Timers with a delay above zero | `observe.cjs`, wrapping the eight APIs `watchTimers` in `test/suite-guard.cjs` wraps, counting `Number(delay) > 0` as it does | each arm, with its API, delay and calling line |
| All three, as `D29` rule 3's check rules | `test/suite-guard.cjs` itself, preloaded in deterministic mode over `<spikes>/guarded.test.mjs` | the refusals it records and the tests it fails |

`observe.cjs` counts and never refuses, so a replay runs to its end under it. `suite-guard.cjs`
refuses, so it gives the check's verdict.

## The in-process replays

`<spikes>/replay.mjs` calls `Worker.runReplayHistories` in its own process, with the options
`test/card-replay.mjs` passes, and with `debugMode` where `SPIKE_DEBUG=1`. The SDK's default runs
the workflow code in one worker thread of the same process. `debugMode` runs it in the main thread.

### A history the bundle replays cleanly

```text
$ suite-slot.sh --limit 300 2123-replay -- sh -c "./run.sh clean-threaded <scratch>/out/card-bundle.js <scratch>/out/histories.json; SPIKE_DEBUG=1 ./run.sh clean-debug <scratch>/out/card-bundle.js <scratch>/out/histories.json; ..."
== clean-threaded: exit 0, pgrep -P polls 27, distinct children seen: 0
replayed {"workflowId":"card-12","runId":"01a2b557-dacf-7956-8c12-25b18a0ba6cb","error":null}
pid <replay> debugMode false elapsed 118 ms
threads loaded: 2 worker threads created: 1
starts (wrapper): 0 starts (diagnostics_channel): 0
signals to other processes: 0
timers delay>0: 1 main thread: 1 worker threads: 0
   1 x main node:timers.setTimeout 10000 at <worktree>/node_modules/@temporalio/worker/lib/worker.js:2035:66
== clean-debug: exit 0, pgrep -P polls 20, distinct children seen: 0
replayed {"workflowId":"card-12","runId":"01a2b557-dacf-7956-8c12-25b18a0ba6cb","error":null}
pid <replay> debugMode true elapsed 42 ms
threads loaded: 1 worker threads created: 0
starts (wrapper): 0 starts (diagnostics_channel): 0
signals to other processes: 0
timers delay>0: 1 main thread: 1 worker threads: 0
   1 x main node:timers.setTimeout 10000 at <worktree>/node_modules/@temporalio/worker/lib/worker.js:2035:66
```

### A history the bundle does not replay cleanly

The same history, replayed against the diverging bundle, fails as the release check reads a
failed replay: a result carrying an error, with the process exiting 0. The error text is cut
after its code here, because the rest quotes an event of the history.

```text
$ (same command, continued) ./run.sh diverge-threaded <scratch>/out/diverging-bundle.js <scratch>/out/histories.json; SPIKE_DEBUG=1 ./run.sh diverge-debug <scratch>/out/diverging-bundle.js <scratch>/out/histories.json
== diverge-threaded: exit 0, pgrep -P polls 27, distinct children seen: 0
replayed {"workflowId":"card-12","runId":"01a2b557-dacf-7956-8c12-25b18a0ba6cb","error":"DeterminismViolationError: Replay failed with a nondeterminism error. [...] [TMPRL1100] Nondeterminism error: [...]"}
pid <replay> debugMode false elapsed 113 ms
threads loaded: 2 worker threads created: 1
starts (wrapper): 0 starts (diagnostics_channel): 0
signals to other processes: 0
timers delay>0: 1 main thread: 1 worker threads: 0
   1 x main node:timers.setTimeout 10000 at <worktree>/node_modules/@temporalio/worker/lib/worker.js:2035:66
== diverge-debug: exit 0, pgrep -P polls 20, distinct children seen: 0
replayed {"workflowId":"card-12","runId":"01a2b557-dacf-7956-8c12-25b18a0ba6cb","error":"DeterminismViolationError: Replay failed with a nondeterminism error. [...] [TMPRL1100] Nondeterminism error: [...]"}
pid <replay> debugMode true elapsed 38 ms
threads loaded: 1 worker threads created: 0
starts (wrapper): 0 starts (diagnostics_channel): 0
signals to other processes: 0
timers delay>0: 1 main thread: 1 worker threads: 0
   1 x main node:timers.setTimeout 10000 at <worktree>/node_modules/@temporalio/worker/lib/worker.js:2035:66
```

### The counts

| Replay | Processes started (wrapper / channel / `pgrep -P`) | Signals to another process | Timers above zero |
|---|---|---|---|
| clean, worker thread | 0 / 0 / 0 | 0 | 1 (`node:timers.setTimeout`, 10,000 ms) |
| clean, `debugMode` | 0 / 0 / 0 | 0 | 1 (same) |
| failed, worker thread | 0 / 0 / 0 | 0 | 1 (same) |
| failed, `debugMode` | 0 / 0 / 0 | 0 | 1 (same) |

The timer is the SDK's, not Rigger's. `parseWorkflowCode` in
`@temporalio/worker/lib/worker.js` calls `setTimeoutUnref(10000)` to hold the parsed bundle
for a debugger. It is armed once each time a replay worker loads a bundle. One call replaying three
histories armed it once:

```text
$ suite-slot.sh --limit 120 2123-replay3 -- ./run.sh clean-x3 <scratch>/out/card-bundle.js <scratch>/out/histories-x3.json
== clean-x3: exit 0, pgrep -P polls 28, distinct children seen: 0
replayed {"workflowId":"card-12","runId":"01a2b557-dacf-7956-8c12-25b18a0ba6cb","error":null}   (three lines)
threads loaded: 2 worker threads created: 1
starts (wrapper): 0 starts (diagnostics_channel): 0
signals to other processes: 0
timers delay>0: 1 main thread: 1 worker threads: 0
```

Building the bundle in the measuring process (`workflowBundle` from `src/substrate/temporal.mjs`,
in `<spikes>/bundle.mjs` under `observe.cjs`) recorded no start, signal or timer: the
observation file held only the preload's own `loaded` line.

### The check's own verdict

`<spikes>/guarded.sh` ran both replays as two `node:test` tests under `test/suite-guard.cjs`. It set
`RIGGER_SUITE_MODE=deterministic`, an allowed `PATH` of `git` and `tar`, and a refusal file, as
`test/suite.sh` does for a deterministic file. With `SPIKE_MOCK=1`, each test calls
`mock.timers.enable({ apis: ['setTimeout'] })` before the replay and `mock.timers.reset()` after it.

```text
$ suite-slot.sh --limit 300 2123-guarded -- sh -c "./guarded.sh plain; SPIKE_MOCK=1 ./guarded.sh mocked"
deterministic tier: spikes/2123/guarded.test.mjs: clean: [...] cannot arm node:timers.setTimeout with delay 10000
clean replay card-12 01a2b557-dacf-7956-8c12-25b18a0ba6cb error null
✖ clean: the card history replays against the card bundle in this process (56.973792ms)
deterministic tier: spikes/2123/guarded.test.mjs: failed: [...] cannot arm node:timers.setTimeout with delay 10000
failed replay card-12 01a2b557-dacf-7956-8c12-25b18a0ba6cb error DeterminismViolationError
✖ failed: the card history meets a non-determinism error against the diverging bundle in this process (20.57475ms)
ℹ tests 2  ℹ pass 0  ℹ fail 2
== plain timer refusals recorded by the guard: 4
{"file":"spikes/2123/guarded.test.mjs","api":"node:timers.setTimeout","delay":10000}
{"file":"spikes/2123/guarded.test.mjs","test":"clean: the card history replays against the card bundle in this process","api":"node:timers.setTimeout","delay":10000}
{"file":"spikes/2123/guarded.test.mjs","api":"node:timers.setTimeout","delay":10000}
{"file":"spikes/2123/guarded.test.mjs","test":"failed: the card history meets a non-determinism error against the diverging bundle in this process","api":"node:timers.setTimeout","delay":10000}
clean replay card-12 01a2b557-dacf-7956-8c12-25b18a0ba6cb error null
✔ clean: the card history replays against the card bundle in this process (54.630083ms)
failed replay card-12 01a2b557-dacf-7956-8c12-25b18a0ba6cb error DeterminismViolationError
✔ failed: the card history meets a non-determinism error against the diverging bundle in this process (20.079375ms)
ℹ tests 2  ℹ pass 2  ℹ fail 0
== mocked timer refusals recorded by the guard: 0
```

The guard writes two lines for each refused arm, one unnamed and one naming the test, so the four
lines are two arms. Neither run printed a `cannot start` or `cannot signal` refusal. Each replay
still finished while refused: the SDK arms that timer inside a promise whose rejection it
discards.

## Does in-process replay meet D29 rule 3?

Not as `test/card-replay.mjs` calls it. Each of the four replays started 0 processes, by three
tools, and signalled 0 other processes, which meets rules 3.1 and 3.2. Each armed 1 timer of
10,000 ms through `node:timers.setTimeout`, which breaks rule 3.5. The guard refused it in both
tests.

Yes, with `node:test`'s timer mock enabled for `setTimeout` around the replay. The guard then
recorded 0 timer refusals and no start or signal refusal. Both the clean replay and the failed
replay passed, and the failed one still answered `DeterminismViolationError`. Rule 3.5 exempts a
call that `node:test`'s timer mock answers.

## What the next card should do

The card that returns `D45`'s first "Deferred" row should replay in the test file's own process with
`Worker.runReplayHistories`. It should enable `mock.timers.enable({ apis: ['setTimeout'] })` before
the call and reset the mock after it. One replay worker should serve all the fixtures for one bundle,
because the timer is armed per bundle load, not per history.

It must not assume these:

- That the replay arms no timer without the mock. It arms one, in the SDK.
- That `debugMode` avoids the timer. It does not, and it changes only where the workflow code runs.
- That the counts hold after an `@temporalio/worker` upgrade. The timer sits in SDK code that a
  release can change, so the upgrade re-measures this.

## What a committed history must pass before `npm test` replays it

A history recorded from a live run and committed as a fixture is data the Service stored. Before
`npm test` may replay it, it must pass the same `R-SAFE-12` checks
`test/card-workflow-host.test.mjs` applies to the histories it makes:

- **Identities:** `onlyRiggerIdentities`. Every non-empty identity in the history, as
  `identitiesIn` collects them, is `rigger-<version>-<code hash>`, and none is or holds the
  recording host's name.
- **Payloads:** `payloadProblems` over `payloadsIn`. Each payload decodes to a kind the file's
  payload schema (`PAYLOAD_KINDS` at its `PAYLOAD_SITES`) declares, holding only what the data rule
  admits.

The fixture must also replay cleanly against the bundle at the head it is committed with. A
workflow change that breaks it is then a failure of `npm test`, which is the point of moving it.

## What would reverse this answer

- An `@temporalio/worker` release that drops the timer in `parseWorkflowCode`. In-process replay
  would then meet rule 3 with no mock.
- A release that moves the timer to an API the mock does not answer. That could be
  `node:timers/promises`, `AbortSignal.timeout` or `setInterval` under `apis: ['setTimeout']`. It
  could also be a timer the main-thread mock cannot reach in the workflow thread. The mocked replay
  would then break rule 3.5.
- A release, or a replay option the next card chooses, that starts a process or sends a signal.
- A change to `test/suite-guard.cjs` or to `D29` rule 3.5 that no longer exempts a call the mock
  answers.

## What this did not settle

- **Native code:** signals that the SDK's native core sends without going through Node. No tool
  here observes them. `D29` rule 3's check does not observe them either, and its notes say the
  bounds still bind such routes. Settling it needs a system call trace, such as `dtruss`, which
  needs root, over one replay.
- **Short-lived children:** `pgrep -P` polled 20 to 28 times per replay. A child that started and
  ended between two polls would be missed. The two in-process start counts cover every start through
  `node:child_process`.

## Files written outside the spikes directory

- This journal entry, the only tracked change.
- `node_modules/` in the worktree, from `npm ci` (gitignored), which the replays needed.
- The session's scratch directory: the recorded history, the two bundles, the observation files,
  the dev server's log and pid, and the guard's refusal files. None of it is tracked.
- `suite-slot.sh`'s own lock and log entries in its slot directory, for each run above.
- The dev server ran in memory with no database file, and was stopped by its recorded pid.

## Commands run, in order

1. `gh issue view 2123`; reads of `D45`, `D29`, `test/card-replay.mjs`, `test/suite-guard.cjs`,
   `test/suite.sh`, `test/card-workflow-host.test.mjs`, `test/temporal-dev-server.mjs` and the SDK's
   `lib/worker.js` and `lib/worker-options.js`.
2. `suite-slot.sh 2123-npmci -- npm ci`, then the versions from each `@temporalio` `package.json`.
3. `temporal server start-dev --ip 127.0.0.1 --port 17923 --ui-port 17924 --headless --log-level error`,
   in the background, with its pid recorded.
4. `suite-slot.sh --limit 300 2123-record -- node record.mjs 127.0.0.1:17923 <scratch>/out`.
5. `kill -TERM` on the recorded dev server pid, after checking the pid's command line.
6. `suite-slot.sh --limit 300 2123-replay -- sh -c "./run.sh ..."`: the four replays above.
7. `suite-slot.sh --limit 300 2123-guarded -- sh -c "./guarded.sh plain; SPIKE_MOCK=1 ./guarded.sh mocked"`.
8. `suite-slot.sh --limit 120 2123-replay3 -- ./run.sh clean-x3 ...`: three histories in one call.
9. `suite-slot.sh --limit 200 2123-bundle -- env SPIKE_OBS=... node --require ./observe.cjs bundle.mjs`.
10. `git status`, the commit, `npm run preflight -- 2123`, and the push, each through `suite-slot.sh`.
    The first push was refused by the pre-push hook, which reported that the suite was not
    green. The hook's run of `npm test` passes `node --test` no file. The cause taken, a judgment
    that the hook's output did not confirm, is that `node --test` also found
    `<spikes>/guarded.test.mjs`, which is gitignored and fails outside the guard's harness. The file
    was renamed to `guarded.test.mjs.measured` after the measurement, and the push was run again.
