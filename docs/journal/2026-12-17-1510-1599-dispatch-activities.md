ABOUTME: Journal entry for card #1599: the Dispatch activities, how each way a dispatch ends leaves
no process behind, the live heartbeat settings, the measured times of each row, and the departures.

# The Dispatch activities and the live heartbeat settings

**L1 ends the group, not L0.** The card's "Lands in" named `src/substrate/process.mjs` for ending a
running command's group when its caller asks. A change there moves lines the network-boundary
inventory pins whole (`runCommand`), so L1's `dispatch` does it instead: once the `stopping` signal
it is handed is aborted, it ends its own recorded entry as `killRecordedGroups` ends a dead engine's,
with the tracked descendants and the directory sweep, while L0 still awaits the command. L0 then
sees the command exit killed and settles as it would on its own. `process.mjs` is unchanged.

**A dispatch ends its own group when it loses the Service.** Each heartbeat tick also reads the
Service on the worker's connection (`serviceContact`, deadline one interval). Once no read has
reached it for longer than the heartbeat timeout, the activity aborts `stopping`, so the groups end
whether or not the SDK ever hears of the cancel. It throws only once the SDK delivers the end, so the
activity's result never claims an outcome the Service already gave up on. A cancel or a terminate the
SDK delivers aborts `stopping` at once. Either way the activity heartbeats on while L1 ends the
group, which is what lets W1's slow end outlast the heartbeat timeout without the Service timing it
out.

**`round` and the attempt are kept in-process.** The grant forbids adding to `decide`'s result
anything but the two heartbeat values and the timeout, so `round` (the attempt's number for the
maker and its steps, the count of judge answers in the run for a judge) and the attempt's id live in
the answer `decide` keeps. A judge's dispatch names its run as its attempt, so judges of one run share
one, and `R-STATE-51`'s end of an earlier attempt's groups leaves the other judge alone. The entry's
field is `attemptId`, not `attempt`: the network-boundary check treats the bare name `attempt` as a
protected wrapper's (L0's exit cleanup has a function of that name).

**The test-only workflow computes the limits itself.** It is bundled for the workflow sandbox and
cannot import `activities.mjs`, so it schedules a dispatch under `decide`'s heartbeat timeout and its
`timeout` plus `beyond`, which the host tests pass as `DISPATCH_LIMITS`'s own start-to-close. The
deterministic limits test is what proves `dispatchLimits`; the host tests prove the Service and the
workers. After group ending, a cancelled run's workflow throws a cancellation, so the run closes
cancelled rather than failed.

**The relay had to resume a socket it unpiped.** Unpiping leaves a socket explicitly paused, so the
holding relay first counted no bytes until a new connection arrived, ten seconds later. With the
socket resumed, E5 and E6 measure what they describe.

## Measured times

Measured with `node --test --test-concurrency=1 --test-global-setup=test/temporal-dev-server.mjs
test/dispatch-activities-host.test.mjs`, run through the suite slot on macOS on 2026-12-17, with
the heartbeat timeout 10,000 ms and the interval 1,000 ms. Linux behaviour rests on CI.

"Took" counts from the row's own start:
- the end request, for E1 to E6;
- the last contact, for E7;
- the continue, for E8;
- the signal, for E9.

Each row's bound counts from the same point.

| Row | Took (ms) | Bound (ms) |
|---|---|---|
| E1 | 1,113 | 61,000 |
| E2 | 1,117 | 61,000 |
| E3 | 9,941 | 70,811 |
| E4 | 9,950 | 70,817 |
| E5 | 9,127 | 69,999 |
| E6 | 9,142 | 69,999 |
| E7 | 20,021 | 71,000 |
| E8 | 156 | 61,000 |
| E9 | 278 | 55,000 |

**The Service's end of the dispatch** is checked against row E7's bound: the heartbeat timeout, plus
the interval, plus 60 s. The bound counts from the dispatch's last contact with the Service that
the worker recorded before the cut, the stop or the kill. In each case the run's history gives the
timeout type as heartbeat.

| Case | End after last contact (ms) | Bound (ms) |
|---|---|---|
| E7, the relay refusing | 10,006 | 71,000 |
| E8, `SIGSTOP` | 10,007 | 71,000 |
| `SIGKILL` | 10,007 | 71,000 |

The item first counted this end from the cut, with the heartbeat timeout as its bound. Under that
count, two runs through the slot measured 9,989 to 9,992 ms. One run outside the slot, on a host
loaded by other work, measured 10,854 ms and failed. That is why the card's author revised the
item.

W1's groups took 13,254 ms to end from the cancel, and W2's took 22,197 ms. Each is past the
10,000 ms heartbeat timeout, and each run closed only after the last process had ended.

The heartbeats' mean gap was:
- 4,000 ms for an interval of 4,000;
- 2,000 ms for 2,000, after the change;
- 4,000 ms for the dispatch queued before the change, whose `decide` read 4,000.

## Departures from the card

- `ARCHITECTURE.md`'s Dispatch row splits the card's replacement text into two sentences at "and
  group ending. Group ending has L1 end ...". As one sentence the cell is 43 words, and
  `npm run lint:spec-style` (run by `npm test`) refuses a sentence over its ceiling. The words are
  the card's, from its own "The Dispatch class" paragraph.
- `src/substrate/process.mjs` is not changed (above).
- Under `D33` rule 3.3, three existing tests change because the card's code makes them fail at the
  head otherwise, none weakened:
  - `test/network-boundary.test.mjs` gains reviewed sites for each new line of `src/execution/run.mjs`
    that names a protected wrapper, replaces the two rows whose text changed, adds the programs of
    each new call into L0's cleanup, and pins `dispatch`'s statement anew.
  - `test/verdict-surface.test.mjs` admits `node:worker_threads` in the one module
    `test/layer-boundaries.mjs`'s `rereadImport` admits, by the same check, so the live re-read does
    not count as a possible importer of the verdict verb.
  - `test/layer-boundaries.mjs`'s reviewed activity import line gains `heartbeat`.
- `test/activities-world.mjs`, the world card 3a's tests load, takes a heartbeat read and builds the
  Dispatch activities beside the others (`D33` rule 3, helper); `test/activity-workflow.mjs` is
  extended as the card's "The test-only workflow" asks.
