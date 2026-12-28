ABOUTME: Dispatch resilience and integration observations for #2162.

The E7 relay outage and E8 suspension are resilience proof. Only live traffic refusal
and an OS stop can expose the different ways a worker loses contact. Each keeps its
own interruption and restoration. The Service timer now starts after observing the
cut or stop, alongside observation of the original heartbeat timeout. Previously it
started after that timeout. Both must finish and the interruption must exceed the
timeout. The original E7 pass omission survived mutation:receipt on 1e8b532e.
The test now checks relay mode and worker state on both sides of the interruption.

The live and queued integration tests need actual Service timestamps and scheduling.
The former keeps the same worker across the config change. The latter must schedule
before a worker polls. Neither can reuse the interrupted executions or each other's
scheduling history. Only repeated observations use periodic polling in place of a
continuous stream of descriptions. W2 still polls immediately for readiness.
No title, claim, tolerance, deadline or execution was removed.

## Measurement

On the Mini with macOS 27.2.1, Node v26.13.0, npm 11.20.0 and Temporal CLI
1.10.2, three alternating pairs of
`npm run test:host -- test/dispatch-activities-host.test.mjs` compared 1e8b532e
(tree 909e1c7a) with candidate tree 1329e9f5b472b855fb6dcfc4a28bd64b0249d412
before adding this journal. The harness measured monotonic elapsed and child
user plus system CPU seconds. Each reporter gave 15 passes, no failures, skips,
cancellations or TODOs. No sampled CI overlap, exclusions or reruns.

| Pair in execution order | Elapsed | CPU | Queue seconds |
| --- | ---: | ---: | ---: |
| 1 base | 293.346 | 170.706 | 0.217 |
| 1 candidate | 274.103 | 101.338 | 0.130 |
| 2 candidate | 275.828 | 102.433 | 0.149 |
| 2 base | 293.592 | 169.897 | 0.219 |
| 3 base | 291.971 | 171.713 | 0.223 |
| 3 candidate | 282.676 | 103.423 | 0.130 |

Median elapsed fell 6.0% and CPU fell 40.0%. The first pair reported E7 timeout
10004 to 10004 ms and disappearance 20019 to 10069 ms. E8 timeout went from
10004 to 10003 ms and disappearance after continuation from 64 to 58 ms.
Mean gaps in ms for live-before, live-changed and queued went from 4000, 2001,
4001 to 4003, 2003, 4002.

Three alternating pairs per selection with the same command and
`--test-name-pattern` isolated the effects. Queue waits were 0.129 to 0.224 s.
The E7, E8 selection alone (8197782f) went from 58.025 to 37.962 s elapsed and
9.125 to 8.040 CPU. The two cadence titles alone (23caebba) went from 64.321 to
64.340 s elapsed and 77.884 to 10.823 CPU. All selected checks passed.

Outside timing, a preload counting real describes reported 39996, 19474, 48402
on base and 159, 80, 188 on the cadence tree. The initial instrumentation omitted
returning the handle and failed before measurement. After correcting the preload,
a separate comparison used a second unpaced SDK handle on each execution.
Its 40130, 22231 and 47582 reads found exactly the same six distinct Service
timestamps in each first-to-sixth sample window, compared at nanosecond precision.
