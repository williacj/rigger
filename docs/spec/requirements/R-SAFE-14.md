ABOUTME: Requirement R-SAFE-14 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SAFE-14 | Rigger writes into what the Temporal Service stores only what `### R-SAFE-14 — What may enter the Temporal Service` admits. What the connection itself carries is outside this row. Content stays on the consumer's machine, named by an id. | the engine | the test suite | D41 |

### R-SAFE-14 — What may enter the Temporal Service

| Where in the Service | What may go there | Scope |
|---|---|---|
| a workflow's or activity's input and result, heartbeat details, memos | card, pull request and issue numbers, SHAs, enums, counts, durations, times, and paths relative to Rigger's own roots | in |
| workflow ids, types, task queues, identities | fixed literals, card numbers, trigger names from the configuration, Rigger's package version, and the hash of its bundled workflow code | in |
| search attributes | one, `RiggerStep`, holding an enum with a round number | in |
| an activity's scheduling fields: its id, its type name, its timeouts and its retry policy | The activity's id, made only of fixed literals, card numbers and counts. Its type name, from the closed set of Rigger's activities. Any of its timeouts, as durations. Its retry policy: its count of attempts, its initial and maximum intervals, as durations, and its backoff coefficient, as a coefficient, and no other retry field. Each value is a duration, count, coefficient or name. No consumer content goes there | in |
| failures Rigger's code emits | a type from a closed set, fixed wording with the run's ids, a log id, a mark from a closed set, or more than one of these, with no stack trace and no cause | in |
| a workflow task failure the Temporal SDK's core composes, such as non-determinism | its cause from the Service's closed set, and the core's own wording over activity types, ids and history event ids, and nothing else | in |
| a cancel or terminate reason Rigger gives | a string Rigger composes only from fixed wording, its package version, a failure type from a closed set, and ids | in |
| a trigger's Schedule, and each run it starts | The Schedule's id, and its action's workflow id, made only of fixed literals and a trigger name from the configuration. Its action's workflow type and task queue, as fixed literals, with no input. Its spec: an interval, as a duration, and a phase and a start time, as a duration and a time. Its policies: an overlap policy, a catch-up window, pause on failure and jitter, each an enum, a duration or a flag fixed by Rigger's code. Its state: paused or not, with any note on it made only of fixed wording from Rigger or from the Temporal SDK. Each run's workflow id, made from that workflow id and the occurrence's time. The search attributes the Service sets on each run, naming the Schedule's id and the occurrence. Each run's input and result, and its activity's: times, the occurrence among them, whether the trigger's own Schedule started the run, an outcome from a closed set, and an issue number. No memo or search attribute of Rigger's, and no consumer content, goes there | in |
| anything else the Service stores, wherever it runs | forge text, diffs, prompts, transcripts, agent output, another tool's error text, absolute paths, host names, user names or tokens | out: never admitted |
| what the connection itself carries: the Service's address, the TLS server name, the SDK's own protocol metadata, the Namespace and the credentials | — | out of this row: none of it carries the owner's work, and `R-CONFIG-16` to `R-CONFIG-24` govern it |
| the worker's log on the consumer's machine | — | out: it stays on the machine |
