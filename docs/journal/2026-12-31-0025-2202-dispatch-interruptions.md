<!-- ABOUTME: Live dispatch interruption isolation, failure probes and cost for #2202. -->
# Dispatch interruptions on the host

The Service owns the heartbeat expiry, relay traffic, worker suspension,
CLI cancellation and termination, and process death observations. Each
combination has its own worker, run and process records. The four cut
scenarios can wait together, as can the two recovery scenarios. The killed
attempt still runs after recovery and supplies the second-attempt test.
The two host titles, their decision counterparts and claims stay in place.

## File measurements

On the M4 Mini, macOS 27.2.1, Node 26.13.0 and npm 11.20.0, run
`npm run test:host -- test/dispatch-activities-host.test.mjs` in the
coordinator slot. A is f46a198a, B is its staged test tree
f3f0c08158fe55cb69e21806176560035a802fd8. Each pair ran A then B.
Python monotonic time covers npm through Service teardown. Child
getrusage supplies user and system seconds including the Service and
maximum resident bytes for the largest child. The two title durations
in seconds are from the Node reporter. Queue seconds precede execution.

| Run | Queue | Wall | User | System | Peak bytes | E3–6 | E7–8 with kill |
|---|---:|---:|---:|---:|---:|---:|---:|
| A1 | 2774.75 | 289.440 | 59.851 | 63.277 | 1411153920 | 60.200 | 35.030 |
| B1 | 2865.63 | 243.099 | 56.536 | 60.270 | 1679638528 | 23.299 | 23.516 |
| A2 | 2976.84 | 288.995 | 59.855 | 63.036 | 1251753984 | 59.863 | 35.116 |
| B2 | 3057.84 | 243.076 | 55.202 | 59.945 | 1437204480 | 23.118 | 23.541 |
| A3 | 3082.81 | 288.685 | 59.514 | 63.038 | 1664794624 | 59.936 | 35.070 |
| B3 | 486.47 | 247.557 | 57.530 | 59.306 | 1544634368 | 23.079 | 23.516 |

Two admissions before A1 deferred without starting tests after 2806.58
and 101.09 seconds in the queue. Process sampling found no Actions or
outside suite overlap in the six runs. All 17 titles passed each time,
with zero failures, skips, cancellations, todos or retries. Median wall
time fell from 288.995 to 243.099 seconds. Median summed CPU fell from
122.891 to 116.806 seconds. Median maximum resident bytes rose from
1411153920 to 1544634368.

## Private challenges

Run `npm run test:host -- '--test-name-pattern=^(E3 to E6:|E7, E8 and a killed worker:)' test/dispatch-activities-host.test.mjs`
with temporary traces at the two anchors in each row. For single-group
faults select just that prefix. On A the interval check failed with
`E3 had no peer during interruption`. On B the workers' spawn arguments
matched their own queues and contact files. Each handle supplied its run
ID to history. The CLI used the same workflow ID as that row's handle.

One forward probe recorded these millisecond offsets from Unix time
1798697213982. The first four start after observing blocked traffic,
immediately before that row's synchronous CLI call, and end at observed
death. The last two start at refusal or confirmed STOP and end at the
recovery request.

| Row | Start | End |
|---|---:|---:|
| E3 | 29 | 9926 |
| E4 | 0 | 9882 |
| E5 | 834 | 9883 |
| E6 | 811 | 9869 |
| E7 | 22689 | 32703 |
| E8 | 22693 | 32708 |

Gating settlement after timed observations and teardown gave E3 E4 E5
E6 E7 E8 and E4 E6 E3 E5 E8 E7. Both runs passed. The following private
edits each failed as intended. The harness restored and compared the
original bytes after every command.

- Returning no E3 result reported `undefined` against E3. Exchanging the
  E7 and E8 contact paths failed strict equality in both rows.
- Asking for the opposite terminal event failed E3 and E5 at `and the run
  closed cancelled` and E4 and E6 at `the run was terminated while the
  worker was cut off`. Attempting recovery without the clocks failed E7
  and E8 at `interruption must outlast the heartbeat timeout`.
- Throwing `FAULT-E5` while held left E3, E4 and E6 observed. Throwing
  `FAULT-E8` after STOP left E7 observed. Simultaneous throws reported
  both `FAULT-E4` and `FAULT-E5`, then both `FAULT-E7` and `FAULT-E8`.
  Throwing `FAULT-setup` just after E4 launch still joined E3, E5 and E6.
- Replacing either clock with a rejection triggered by its sibling's
  pending history page reported `FAULT-heartbeat` or `FAULT-timer`
  with each row's name and `1 CANCELLED: Cancelled on client` from the
  sibling. An initial abort probe fired E8 during setup. Arming it only
  after confirmed STOP exercised the intended interval. Aborting the
  row signal during pending history reads cancelled E5 under hold and
  both E8 reads under STOP. The final trace recorded 11 and 5 ms from
  abort to settlement respectively, within the original 600000 ms test
  bound including setup.
- Across the disposal replay of these faults and a green forward run,
  all 44 row teardowns observed worker exit, relay closure where used,
  workspace removal and zero recorded jobs reachable by signal 0.
  Adding `|.*second attempt starts no process` to the selection confirmed
  the same SIGKILL worker PID 77533 in both observations. Its workspace
  was present at reuse and gone with its recorded jobs at file teardown.
