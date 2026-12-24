<!-- ABOUTME: Trace the merge heartbeat deadline from Temporal's last recorded beat to its history event. -->
# When does the Service record a heartbeat timeout?

Keep the strict check in [#1991](https://github.com/williacj/rigger/issues/1991) visible.
The Service schedules expiry from a heartbeat. It assigns the history timestamp
when it builds the timeout event. The interval between those operations can
exceed the configured duration. The code examined gives no upper bound on
that excess.

## Versions and reproducibility

The [CI workflow at 633a9465](https://github.com/williacj/rigger/blob/633a9465/.github/workflows/ci.yml#L888-L903)
pins the macOS CLI. The [two CLI version reports](https://github.com/williacj/rigger/issues/1991#issuecomment-8047795247)
agree with the public module declarations.

| CLI distribution | Server module |
|---|---|
| [CI 1.10.1](https://github.com/temporalio/cli/blob/v1.10.1/go.mod#L23) | 1.32.2 |
| [Local 1.10.2](https://github.com/temporalio/cli/blob/v1.10.2/go.mod#L23) | 1.32.3 |

To reproduce the source comparison, open each pair below under the tagged
Server releases and compare the complete files byte for byte. All six pairs
matched. The module declarations and version reports identify releases.
They do not establish reproducible builds or exclude differences elsewhere
in the binaries, scheduling or local configuration.

## How the Service times a single attempt

Paths below are relative to the Server's service/history directory.

| Step | Server 1.32.2 | Server 1.32.3 | Observation |
|---|---|---|---|
| Receive | [api/recordactivitytaskheartbeat/api.go](https://github.com/temporalio/temporal/blob/v1.32.2/service/history/api/recordactivitytaskheartbeat/api.go#L80-L90) | [api/recordactivitytaskheartbeat/api.go](https://github.com/temporalio/temporal/blob/v1.32.3/service/history/api/recordactivitytaskheartbeat/api.go#L80-L90) | The handler passes the request to UpdateActivityProgress. |
| Record | [workflow/mutable_state_impl.go](https://github.com/temporalio/temporal/blob/v1.32.2/service/history/workflow/mutable_state_impl.go#L2101-L2114) | [workflow/mutable_state_impl.go](https://github.com/temporalio/temporal/blob/v1.32.3/service/history/workflow/mutable_state_impl.go#L2101-L2114) | The Service stores its current time with the heartbeat details. |
| Schedule | [workflow/timer_sequence.go](https://github.com/temporalio/temporal/blob/v1.32.2/service/history/workflow/timer_sequence.go#L415-L446) | [workflow/timer_sequence.go](https://github.com/temporalio/temporal/blob/v1.32.3/service/history/workflow/timer_sequence.go#L415-L446) | Expiry is the later of start and last heartbeat plus the heartbeat duration. |
| Process | [timer_queue_active_task_executor.go](https://github.com/temporalio/temporal/blob/v1.32.2/service/history/timer_queue_active_task_executor.go#L249-L360) | [timer_queue_active_task_executor.go](https://github.com/temporalio/temporal/blob/v1.32.3/service/history/timer_queue_active_task_executor.go#L249-L360) | The executor tests expiry and handles retries before adding a terminal timeout event. |
| Build | [historybuilder/history_builder.go](https://github.com/temporalio/temporal/blob/v1.32.2/service/history/historybuilder/history_builder.go#L407-L422) | [historybuilder/history_builder.go](https://github.com/temporalio/temporal/blob/v1.32.3/service/history/historybuilder/history_builder.go#L407-L422) | The builder hands the timeout to the event factory. |
| Stamp | [historybuilder/event_factory.go](https://github.com/temporalio/temporal/blob/v1.32.2/service/history/historybuilder/event_factory.go#L317-L335) | [historybuilder/event_factory.go](https://github.com/temporalio/temporal/blob/v1.32.3/service/history/historybuilder/event_factory.go#L317-L335) | The factory reads its clock when creating the timed-out event. |

## What the worker experiment establishes

[The test at d54621fc](https://github.com/williacj/rigger/blob/d54621fc/test/merge-activity-host.test.mjs#L267-L289)
records a timestamp before requesting SIGKILL. It checks the signal that
ended the worker and compares the Service event time with that earlier
timestamp. The Server timer calculation has no input for worker death.

In the [kernel measurements](https://github.com/williacj/rigger/issues/1991#issuecomment-8044422364),
two of 30 original-phase observations crossed the request-based bound
while remaining within 4,000 ms of kernel exit. Moving the kill phase
4 ms earlier produced two events out of 15 more than 4,000 ms after
kernel exit, assuming comparable clocks. Both would have passed if timed
from the delayed exit callback. These are diagnostic counts. They do
not estimate an occurrence rate or locate the delay within the Server.

Aligning versions makes comparisons easier. The matching code gives
no reason to expect alignment alone to enforce the deadline. A more
precise request clock can reduce rounding error but cannot explain the
late kernel observations. Keep the real worker, pending merge, SIGKILL
confirmation, timeout type and exact limit. Retain the early-kill challenge
when evaluating any correction. Reconsider a version change if a traced
implementation provides a bound and repeated real-host observations
support it across both phases. A change to the promised bound or to a
dependency remains an owner decision.

## Evidence inventory

No private items support this report. No files were set aside under rule 7
of the host bootstrap guide.
