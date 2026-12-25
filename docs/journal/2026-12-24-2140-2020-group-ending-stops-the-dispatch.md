<!-- ABOUTME: Journal for card #2020: why a maker's dispatch started its command after the card's group ending (W2 while prepared), the trace that settled it, the fix in the activity layer, and the evidence. -->

# #2020: the card's group ending stops the dispatch

## The root cause

A maker's dispatch stopped only on two signals: the SDK delivering a cancel, which it learns
from a heartbeat's response, or its own tick seeing the heartbeat timeout pass with no confirmed
contact (`beating` in `src/scheduling/activities.mjs`). In W2 while prepared, the Service times
the dispatch out about 20 s after the cut, the relay passes, and the run's group ending and its
cancelled close follow within a second. Under `PREPARED` (timeout 20,000 ms, interval
18,000 ms) the worker's own tick sees its timeout only at about 36 s. So when the test releases
the preparation, the dispatch has heard neither signal unless the retried heartbeat's answer
has already come back. Where it has not, `stopping` is not aborted, L1's check before its
command passes, and the command starts after group ending, a group nothing ends. The card's
hypothesis is confirmed.

The settling trace is run `zs4oK3Ya`, at `fd1bd55e` (on `rigger-2020`, before the fix), on a
one-slot macOS host. Its lines, in order:

```
# w2-prepared {"at":"2026-12-25T03:11:29.235Z","what":"group ending starts"}
# w2-prepared {"at":"2026-12-25T03:11:29.264Z","what":"group ending settles"}
# w2-prepared {"at":"2026-12-25T03:11:29.271Z","what":"the run closed cancelled","serviceAt":"2026-12-25T03:11:29.270Z"}
# w2-prepared {"at":"2026-12-25T03:11:29.271Z","what":"the preparation returns","stopped":false,"cancelDelivered":false}
# w2-prepared {"at":"2026-12-25T03:11:29.348Z","what":"recorded","ts":"2026-12-25T03:11:29.272Z","layer":"L1","event":"dispatch.start",...}
# w2-prepared {"at":"2026-12-25T03:11:29.348Z","what":"after-ending","present":true,"written":"2026-12-25T03:11:29.278Z"}
```

The line that settles it is "the preparation returns" with `stopped: false` and
`cancelDelivered: false`, after group ending settled and the run closed. Every passing run
before the fix instead logs "the SDK delivered the cancel" before group ending.

## The fix

`dispatchActivities` keeps the stop of each running dispatch by card. `endGroups` aborts each
for its card before it reads the record, so a command started before is recorded and ended, and
none starts after: L1's check and L0's prepared stop already refuse once `stopping` is aborted.
A dispatch stopped this way leaves as `CancelledFailure` and never completes as `ran`. The
architect's placement holds: group ending runs in the same process as the dispatch it fences,
and L1 does not change.

## The evidence

- Commit before the fix where the W2 test failed the W2-while-prepared assertion: `fd1bd55e`.
  Of 15 runs there, 2 failed it (`zs4oK3Ya`, `8gLU7kq8`) and 13 passed.
- Deterministic tier: two tests in `test/dispatch-activities.test.mjs`, one per ordering, each
  `// proves R-STATE-50`. `npm run proof:diff` shows each passes at the head and fails with the
  merge base's `src/`, on "a command of the dispatch started after the card's group ending".
- The listed break "The fix undone", on throwaway branch `rigger-2020-break` (`83c2b3a9`): 11
  runs, every one failing. The first four and the last six failed on the cut-off-throughout
  variant's `after-ending` assertion; the fifth failed earlier, on the relay-passing variant's.
- The fix at the judged head: the PR body quotes 10 consecutive runs of the W2 test on a one-slot
  macOS host, a full-file `node --test` run, and the CI host jobs at that head.
