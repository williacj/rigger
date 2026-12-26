ABOUTME: Journal entry for #1899: R-SAFE-12 landed, what the Service stores of a card run read against it, and what the tests it adds catch.

# The data rule over the card workflow's histories

`R-SAFE-12` lands as `docs/proposals/temporal-rows.md` pins it at `81709dd8`, with two rows changed
as the card gives. The scheduling-fields row now admits the retry policy's initial and maximum
intervals as durations and its backoff coefficient as a coefficient, naming no setter. The
Schedule row lands word for word from the card.

## What a card run stores, measured

Measured on a laptop's `temporal server start-dev`, with `@temporalio/worker` at 1.27.0, from the
host tests' planted card run on 2026-12-25:

- Every `ActivityTaskScheduled` event holds the retry policy `{ initialInterval: 1s,
  backoffCoefficient: 2, maximumInterval: 100s, maximumAttempts: 1 }`, an empty
  `nonRetryableErrorTypes`, an empty header, and for activities of the `rigger` queue
  `useWorkflowBuildId: true`. The test reads that flag as the SDK's own protocol metadata, which
  the table's row for what the connection carries names.
- The only heartbeat details the history holds are on the maker's `ActivityTaskTimedOut` after its
  worker was killed: `{ role: 'engineer', round: 1 }`.
- The core's non-determinism failure reads `[TMPRL1100] Nondeterminism error: Timer machine does
  not handle this event: HistoryEvent(id: 5, UpsertWorkflowSearchAttributes)`, with no stack trace,
  no cause and the cause `WORKFLOW_TASK_FAILED_CAUSE_NON_DETERMINISTIC_ERROR`. The core composes
  it, so Rigger's failure converter never rewrites it. The Service retried the failed workflow task
  about ten seconds later.
- No proof found a value outside the table in `src/scheduling/failures.mjs` or
  `src/scheduling/workflows.mjs`, so neither changes.

## Found outside "Lands in"

- The test client's identity on `WorkflowExecutionStarted` is the SDK's default `<pid>@<host
  name>`. `temporalClient` in `src/substrate/temporal.mjs` sets no identity, so the engine's client
  writes the host's name into every history it starts, cancels or terminates. A host name is
  outside `R-SAFE-12`'s table. That file is outside this card's "Lands in", so it needs its own card.
- The Service's `BuildIds` search attribute holds the SDK's default build id,
  `unversioned:@temporalio/worker@<version>+<hash>`. The table admits one search attribute,
  `RiggerStep`. The Service derives `BuildIds` from the SDK's default, not from anything Rigger
  sets, and it holds no consumer content. Whether the row means to reach it is the owner's call.
- A merge whose heartbeat timeout ends it would store its heartbeat `{ sent }` in the history. The
  payload schema declares the heartbeat kind as exactly `role` and `round`, as the card asks, so a
  history holding such a merge would fail it. No run here holds one.

## The tests this card adds, and the defect each catches

| Test | Defect it catches |
|---|---|
| `test/failures.test.mjs` :: each failure the failure converter emits holds no stack trace and no cause | the converter keeping a stack trace or a cause on any failure it emits |
| `test/card-workflow-host.test.mjs` :: one card run's history holds a failure from Rigger's code and a non-determinism failure | a stored failure of Rigger's holding more than a closed type, fixed words and a log id, or one of the core's failures losing the Service's non-determinism cause or holding more than the core's wording |
| ... :: a card carried to merged with a marker planted | forge text, forge error text or agent output reaching a history, failure, workflow or activity id, search attribute, memo or worker identity |
| ... :: each payload in a card run's history decodes to a kind the payload schema declares | a payload of a kind the schema does not declare, a field outside its kind, or a heartbeat holding a field beside `role` and `round` |
| ... :: each dispatch's heartbeat details in a card run's history hold exactly its role and its round | a dispatch's stored heartbeat holding any other field, such as a process-group id |
| ... :: each activity a card run schedules with one attempt is stored within the scheduling-fields row | a stored activity's id, type, timeout or retry field outside the row, an event field that row or another does not admit, or more than one attempt |

The pull request carries each `npm run mutation:receipt` output.

`test/suite-guard.cjs` fails a host test that starts no process. So each data-rule test makes its
own planted run rather than sharing one, and the non-determinism test runs the card's activities in
a worker process that polls for activities alone, with the card workflow's tasks in workers of its
own. `test/card-worker.mjs` gains
`activitiesOnly` for that, and `fail` for the planted run's forge error.
