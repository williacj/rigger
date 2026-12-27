ABOUTME: Card 2121: the D45 rule 3 audit of six dev-server host files. One row for each test at the base, the one shared execution, the mutation receipt, and each file's time at the base and the head.

# The six dev-server host files under D45 rule 3

Card #2121 brings `test/activities-host.test.mjs`, `test/dispatch-activities-host.test.mjs`,
`test/doctor-temporal-host.test.mjs`, `test/merge-activity-host.test.mjs`,
`test/temporal-connection-host.test.mjs` and `test/temporal-dev-server-host.test.mjs` under `D45`
rule 3. The owner's ruling 4 at 1453#8105003036 is the grant. The work was built by hand on branch
`rigger-2121`, from `main` at `060e67d6`. Its route: kind `change`, a Claude maker, so Codex judges it
as reviewer and as architect (`rigger.config.mjs`, `kinds.change`).

## What the audit found

Each of the 43 tests at the base keeps its place. None makes a claim that a deterministic test holds.
Each has an "Ordinary decision counterpart" or "Rigger decision" line naming the deterministic test of
the decision it rests on. What each live test asserts beyond that decision is what the Service, the
operating system, a TLS stack or the helper's own process does. That is the integration or resilience
layer's claim under `ARCHITECTURE.md`, "Testing Temporal components", or the test reaches no dev
server and names no real deadline.

One pair of tests broke the acceptance's fifth item: two tests in
`test/dispatch-activities-host.test.mjs` each started a first attempt whose worker SIGKILL ended. Both
used the default scene, the same steps and the same kill, to the same end: a dispatch the Service ends
by its heartbeat timeout, in a run no worker polls again. These were the killed-worker row of the E7
test and the step row of the second-attempt test. At the head, the file starts that execution once,
through `firstAttemptKilled`. Each of the two tests observes it and reads its own facts from it: the
E7 test reads the run's history and the contact record, and the second-attempt test reads the pids
left behind and starts its second attempt. Whichever test reaches it first starts it. Its processes
outlive that test, so the file's `after` ends them. Both tests are marked kept, because each still
starts executions of its own on other inputs.

The search for executions, run on each file at the head:

```text
grep -nE "started\(|startedByCli\(|elapsed\(|killedAttempt\(|firstAttemptKilled\(|workflow\.start|'workflow', 'start'" <file>
```

It finds none in `test/doctor-temporal-host.test.mjs`, `test/temporal-connection-host.test.mjs` or
`test/temporal-dev-server-host.test.mjs`. Those files open connections and run the CLI, and start no
workflow execution. In the other three, each call site starts a run on its own task queue and
inputs, except as follows:

- `elapsed` starts a clock run: an empty run that the Service times out after the given time. In
  `test/merge-activity-host.test.mjs`, the killed-worker test and the two-merges test each wait
  `RUNNING_FOR` this way, under workflow ids `killed-clock` and `serial-clock`. Each run is a wait
  timed from the moment it starts, inside the test that needs that wait. One test observing the other's
  would not wait, so they are not the same execution.
- Within the second-attempt test, the role row starts its own killed first attempt, because the step
  row's second attempt ends the first attempt's processes. The acceptance's fifth item binds two tests,
  so this is not an instance of it.

## One row for each test at the base

Layers are those of `ARCHITECTURE.md`, "Testing Temporal components", at the head.

### `test/activities-host.test.mjs`

| Test | Layer | Disposition | Claim it holds |
|---|---|---|---|
| a run cancelled while its column change holds a forge write closes only once that write has ended, and none starts after | integration | kept | The Service's cancel of a real run waits for the activity holding a write. |
| a column change held at a read makes no forge write once its run has closed, whether the Service timed it out or a person terminated the run | integration and resilience | kept | The real Service's answer about a run it timed out at a start-to-close deadline, or a person terminated, stops the write. |
| the Service ends a killed worker's activity within its start-to-close timeout of the kill | resilience | kept | The Service enforces the start-to-close deadline on an activity whose worker SIGKILL ended. |
| a polling worker's identity on its task queue is Rigger's version and the hash of the bundle it loaded | integration | kept | The identity the Service reports for a polling worker is the one Rigger set. |

### `test/dispatch-activities-host.test.mjs`

| Test | Layer | Disposition | Claim it holds |
|---|---|---|---|
| E1 and E2: a dispatch whose run is cancelled or terminated leaves no process of its groups within the interval and 60 seconds | resilience | kept | The Service's cancel and terminate reach a real worker, whose dispatch ends its real processes within `R-STATE-50`'s bound. |
| E3 to E6: a dispatch cut off from the Service, by a relay refusing or holding, whose run is cancelled or terminated, leaves no process of its groups within its bound | resilience | kept | A worker cut off from the Service ends its dispatch's real processes within its bound. |
| E7, E8 and a killed worker: the Service ends the dispatch by its heartbeat timeout no later than that timeout, the interval and 60 seconds after its last contact, and the worker that comes back leaves no process of its groups within its bound | resilience | kept; its killed-worker row observes `firstAttemptKilled`, shared with the second-attempt test | The Service enforces the heartbeat deadline on a dispatch its worker cannot reach, is stopped, or is killed. |
| E9: a worker process sent SIGTERM leaves no process of its dispatch's groups within EXIT_BOUND | resilience | kept | A real worker process's exit cleanup ends its dispatch's real processes on SIGTERM. |
| W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended | resilience | kept | The run closes only after real processes slower than the heartbeat deadline have ended. |
| W3 and W4: a run cancelled during a workspace preparation or removal closes only after the workspace's last change is made | integration | kept | The Service's cancel waits for an activity with no heartbeat until its workspace change is made. |
| a card's second attempt starts no process until the first attempt's process in its group, the one outside it working in its directory, and the one descended from it outside both, have all ended | resilience | kept; its step row observes `firstAttemptKilled`, shared with the E7 test | A second attempt ends the real processes a killed first attempt left before it starts one. |
| a judge's dispatch starting while another judge of the same card runs in the same attempt ends no process of that other dispatch, and a later run's judges on the same worker start only once an earlier run's maker has ended | resilience | kept | A dispatch activity's effect on real processes: an earlier run's maker's processes have ended before the judges start, and a running judge's processes stay alive while another judge's dispatch starts. It runs under Temporal's mock activity environment and reaches no dev server, but its claim is what the operating system did. Its counterpart in `test/dispatch-activities.test.mjs` compares attempt ids, and cannot show either. |
| a change to the heartbeat values in the config file a running worker process reads schedules its next dispatch under the new timeout, heartbeating at the new interval | integration | kept | A running worker process's change of config reaches the Service's scheduling and heartbeat record. |
| a dispatch scheduled on a queue no worker polls, whose heartbeat values change before a worker takes it, runs under the values `decide` read | integration | kept | The Service holds a dispatch under the values `decide` read until a worker takes it. |
| under the workers `src/scheduling/workers.mjs` builds, an event the sink refuses during an attempt's workspace preparation, a judge's directory, a routed role's escalation directory or the removal of the card's directories reaches the worker's log on the host, with its fields and the refusal | none: it reaches no dev server and names no real deadline | kept | It runs under Temporal's mock activity environment, against real git worktrees. |

### `test/doctor-temporal-host.test.mjs`

| Test | Layer | Disposition | Claim it holds |
|---|---|---|---|
| S3: the dev server reached, the Namespace present and RiggerStep registered report each present, and leave the exit status as the other checks set it | integration | kept | The real Service's answers for a present Namespace and search attribute. |
| S4: nothing listening at the configured address reports the Service unreachable, naming the address, with the connection's reason | none: it reaches no dev server and names no real deadline | kept | The operating system's refusal of a connection to a closed port. |
| S4b: a host name in temporal.address that does not resolve reports the Service unreachable, naming the address, with the connection's reason | none: it reaches no dev server and names no real deadline | kept | The resolver's failure for a name that cannot resolve. |
| S4c: tls false against a TLS listener reports the Service unreachable, naming the address, with the connection's reason | integration | kept | The transport's failure against a TLS listener, and its control reaching the dev server through it. |
| S4d: tls true against the shared helper's plain-text dev server reports the Service unreachable, naming the address, with the connection's reason | integration | kept | The TLS failure against the plain-text dev server, and its control reaching it without TLS. |
| S5: a TLS endpoint on loopback whose certificate the configured caFile did not issue reports the Service unreachable with the handshake's refusal, and carries no API key | integration | kept | A real handshake's refusal, and its control reaching the dev server through the endpoint. |
| S6: the Namespace absent on the dev server reports it missing, naming it, prints no RiggerStep line, and exits non-zero | integration | kept | The real Service's answer for an absent Namespace. |
| S7: the Namespace present on the dev server without RiggerStep reports RiggerStep missing and exits non-zero | integration | kept | The real Service's search attributes for a Namespace without `RiggerStep`. |

### `test/merge-activity-host.test.mjs`

| Test | Layer | Disposition | Claim it holds |
|---|---|---|---|
| a run cancelled during its merge's head check closes only once the merge has ended, and no forge call of the merge is in progress at its close or starts after it | integration | kept | The Service's cancel of a real run waits for the merge. |
| a merge whose head check is held past its start-to-close timeout makes no forge write once its run has closed, its worker alive | resilience | kept | The Service enforces the merge's start-to-close deadline while its worker lives on. The merge's fence reads the real Service's record of an activity it timed out, which is a heartbeating activity's path in `guarded`. |
| a merge whose heartbeats stop reaching the Service while its merge call is held has that call ended before its run closes, and the forge merges nothing after | resilience | kept | The Service enforces the merge's heartbeat deadline while its call is in flight. |
| a merge whose code begins late in its attempt makes no forge write the Service's start-to-close timeout outlives, and the forge merges nothing after its run closes | resilience | kept | The Service counts the start-to-close deadline from the attempt's start, before the worker's code began. |
| after SIGKILL ends the worker, the Service ends its merge by heartbeat timeout | resilience | kept | The Service enforces the heartbeat deadline on a merge whose worker SIGKILL ended. |
| two merges started at once on the `rigger-merge` worker run one after the other: the second begins only once the first has ended | integration | kept | The Service hands the one-slot worker a second merge only once the first has ended. |

### `test/temporal-connection-host.test.mjs`

| Test | Layer | Disposition | Claim it holds |
|---|---|---|---|
| Table C, local: a loopback address with tls false reaches the dev server directly, by client and worker connection | integration | kept | Both connections reach the real dev server over plain text. |
| Table C, API key: tls naming the test's authority, beside apiKeyEnv, reaches the dev server through the TLS endpoint | integration | kept | Both connections complete a real handshake and reach the dev server. |
| Table C, client certificates: tls with caFile, certFile and keyFile reaches through an endpoint requiring one, which receives the certificate in certFile | integration | kept | A real endpoint receives the certificate in `certFile`. |
| Table C, private authority by another name: tls with caFile and serverName reaches where the certificate names serverName and not the address's host | integration | kept | A real handshake checks the certificate against `serverName`. |
| Table C, an IP address, by name: an address naming the endpoint by its loopback IP address, with tls naming caFile and serverName, reaches where the certificate names serverName | integration | kept | A real handshake to an IP address offers `serverName`. |
| Table C, built-in authorities: tls true is refused at the handshake for the certificate an authority outside them issued, by client and worker connection | integration | kept | A real handshake refuses a certificate outside the built-in authorities. |
| Table C, the wrong name: tls with caFile and a serverName the certificate does not carry is refused at the handshake, by client and worker connection | integration | kept | A real handshake refuses a certificate that does not carry `serverName`. |
| two configurations naming two Namespaces on one dev server each read their own Namespace's description | integration | kept | The real Service answers each Namespace's own description. |

### `test/temporal-dev-server-host.test.mjs`

| Test | Layer | Disposition | Claim it holds |
|---|---|---|---|
| a host test reads the dev server's address from the variable the helper sets, and reaches the dev server there | integration | kept | The run's one dev server is reached at the address the helper hands each file ("Isolation"). |
| the run's dev server listens on a free loopback port the helper chose, never 7233 or 8233 | integration | kept | The run's real dev server listens on the port the helper chose. |
| the teardown's check, handed a dev server still running, a second server started under the run, or files that read another address, records it and fails the run | integration | kept | The check sees the real server's live process group and listener. |
| with no temporal on PATH the run's own setup, clearing a server and refusal it inherited, throws naming temporal, and the run reports the test failed, not skipped | none: it reaches no dev server and names no real deadline | kept | A real `node --test` run with no CLI on PATH. |
| a run under an enclosing run whose dev server is live takes that server and starts none of its own | integration | kept | A nested run reaches the enclosing run's live dev server. |
| the helper passes over a directory and a file that cannot run named temporal on PATH, and a candidate that cannot be started fails the run's tests through the setup's refusal | none: it reaches no dev server and names no real deadline | kept | The kernel's refusal to start a candidate. |

## The killed-worker row's proof

No test is folded or removed, so the acceptance's second to fourth items bind none. The killed-worker
row of the E7 test no longer starts its own execution. It is not a whole test, but `D45` rule 3.3 and
the owner's ruling 4 are met for it as for a fold.

- `D33` rule 3: the E7 test declares no requirement, and the second-attempt test still declares
  `R-STATE-51` and passes at the head. Each row asserts what it asserted at the base.
- The deterministic test of the decision it rests on:
  `test/dispatch-activities.test.mjs` :: "each Dispatch activity is scheduled with one attempt and a
  cancellation that waits for it, a dispatch under the heartbeat timeout `decide` read and a
  start-to-close past its step's or role's, and group ending under a start-to-close past 60 seconds
  alone". It is the row's own "Ordinary decision counterpart".
- The guarded receipt, which drops the heartbeat timeout from a dispatch's limits:

`npm run mutation:receipt -- --source src/scheduling/activities.mjs --anchor "  return { ...limits, startToCloseTimeout: timeout + limits.startToCloseTimeout, heartbeatTimeout };" --count 1 --replacement "  return { ...limits, startToCloseTimeout: timeout + limits.startToCloseTimeout };" --test test/dispatch-activities.test.mjs --test-name-pattern "each Dispatch activity is scheduled"`, run through the suite slot at `56506c3f`. Its fields, as it printed them, with the read-back cut to the one line the mutation changed and each run cut to its exit, count and outcomes:

```json
{
  "tool": "mutation:receipt",
  "head": "56506c3f0704c503bf97da4ac2ed97c4415a302d",
  "base": "060e67d678d56df52d1280c0d302fa8768aa40fe",
  "mutated": true,
  "status": "killed",
  "anchor": {
    "text": "  return { ...limits, startToCloseTimeout: timeout + limits.startToCloseTimeout, heartbeatTimeout };",
    "expected": 1,
    "found": 1
  },
  "readBackLine": "  return { ...limits, startToCloseTimeout: timeout + limits.startToCloseTimeout };",
  "diff": "diff --git a/src/scheduling/activities.mjs b/src/scheduling/activities.mjs\nindex 0d7e90e2..cf55556c 100644\n--- a/src/scheduling/activities.mjs\n+++ b/src/scheduling/activities.mjs\n@@ -101,7 +101,7 @@ export const DISPATCH_LIMITS = Object.freeze({\n export function dispatchLimits(name, { heartbeatTimeout, timeout } = {}) {\n   const limits = DISPATCH_LIMITS[name];\n   if (name !== 'dispatchStep' && name !== 'dispatchRole') return limits;\n-  return { ...limits, startToCloseTimeout: timeout + limits.startToCloseTimeout, heartbeatTimeout };\n+  return { ...limits, startToCloseTimeout: timeout + limits.startToCloseTimeout };\n }\n \n /** The closed set of types a failure leaves an activity with, which the failure converter owns. */\n",
  "unmutated": {
    "exit": 0,
    "timedOut": false,
    "tests": 1,
    "outcomes": [
      "pass"
    ]
  },
  "mutant": {
    "exit": 1,
    "timedOut": false,
    "tests": 1,
    "outcomes": [
      "fail"
    ]
  },
  "failures": [
    {
      "name": "each Dispatch activity is scheduled with one attempt and a cancellation that waits for it, a dispatch under the heartbeat timeout `decide` read and a start-to-close past its step's or role's, and group ending under a start-to-close past 60 seconds alone",
      "error": "AssertionError",
      "message": "dispatchStep: the heartbeat timeout decide read\n+ actual - expected\n\n+ undefined\n- 23000\n"
    }
  ],
  "restored": {
    "exit": 0,
    "timedOut": false,
    "tests": 1,
    "outcomes": [
      "pass"
    ]
  },
  "restoration": {
    "preimageHash": "aa019e1bde8fc98633aeeac825f425863ff14d024a45c078edf8c99004b4e5e2",
    "beforeRunHash": "aa019e1bde8fc98633aeeac825f425863ff14d024a45c078edf8c99004b4e5e2",
    "afterRunHash": "aa019e1bde8fc98633aeeac825f425863ff14d024a45c078edf8c99004b4e5e2",
    "status": ""
  }
}
```

The mutant makes `dispatchLimits` answer no heartbeat timeout for `dispatchStep` and `dispatchRole`. The receipt shows only that the deterministic test catches that helper losing the field. `src/scheduling/workflows.mjs` and `test/activity-workflow.mjs` each schedule a dispatch under `decide`'s heartbeat timeout directly, so it says nothing about either workflow. The one test the pattern selects ran in each run and failed on its first heartbeat assertion, not as a file. The source was restored byte for byte, and the test passed again.

## Each file's time

Measured on one host, a macOS 27.2.1 arm64 laptop with Node v26.13.0, one file to a run, through the
suite slot. The command is `sh test/suite.sh --host test/<file>`. Wall time is taken around it with
`Date.now()`, in milliseconds. Each run exited 0.

The base is `060e67d6` and the head `56506c3f`, the commit that changes the test file. Each run reported every test passing, with the same count at both refs: 4, 15, 8, 6, 8 and 6, where the 15 of `test/dispatch-activities-host.test.mjs` are its 11 top-level tests and the 4 subtests of its `R-RECORD-9` test.

| File | Base, ms | Head, ms |
|---|---|---|
| `test/activities-host.test.mjs` | 33642 | 33504 |
| `test/dispatch-activities-host.test.mjs` | 301444 | 297681 |
| `test/doctor-temporal-host.test.mjs` | 5416 | 3866 |
| `test/merge-activity-host.test.mjs` | 73843 | 72037 |
| `test/temporal-connection-host.test.mjs` | 33959 | 34207 |
| `test/temporal-dev-server-host.test.mjs` | 4263 | 4178 |

Only `test/dispatch-activities-host.test.mjs` changes. It saves one scene and its setup, about 4 seconds in one run on each side, a difference within what one run of the file varies by. That is a judgment from these two runs alone. The other five files are unchanged, so their differences are run-to-run variation.

## The runs

At `56506c3f`, through the suite slot:

- `npm test` exited 0: 9867 tests, 9865 passing, none failing, and 2 marked `todo`.
- `lint:spec-style`, `check:references`, `check:ids` and `matrix:check` each exited 0. No declaration changed, so `docs/derived/test-matrix.md` needed no regeneration.
- Each of the six host files passed alone at the head, as the table above records. The two tests sharing the killed first attempt also passed together, and the second-attempt test passed alone, where it starts that execution itself.

An earlier run of the changed file failed one test: the scene registered its directory on the test running, so the directory went at the end of the E7 test while the second-attempt test still needed it. The scene now registers its directory on the scope it is handed, as it already did its processes.

`git diff 060e67d6` changes `test/dispatch-activities-host.test.mjs` and this entry alone, so no line of `test/suite.sh` changes. The second-attempt test still declares `R-STATE-51`, and every other declaration in the six files is unchanged.
