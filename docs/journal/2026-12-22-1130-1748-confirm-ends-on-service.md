ABOUTME: Journal entry for card #1748, after round 7's judges: the merge's confirm wait ends only on
the Service's answer, and a stall never leaves its write short of the forge's timeout unless the
attempt's own deadline is the limit.

# The confirm wait ends on the Service's answer

**The faults.** Both round-7 judges ruled item 2 unmet at `b9dcfca1`.

- The Codex reviewer's F1: the fence's confirm wait could end on an older heartbeat's deadline, the
  `ending(held) > now()` exit. A busy worker that held the merge until that deadline was past left
  the write refused for want of time, even though the Service was still about to hold the fresh
  heartbeat.
- The reviewer's F2 and the architect's F1: a stall after the confirmation, before the PUT, shrank
  the write's allowance below the forge's 60 s while only the heartbeat deadline was cutting it
  short. A fresh heartbeat would have restored the whole timeout.

The rule (a) test holds each ordering as a case. At `b9dcfca1`, F1's case (the first case's timings,
the worker busy from 3,527.9 s to 3,606 s) failed with "this activity has no time left for a write,
so its write was not made". F2's case (the second case's timings, busy from 5.9 s to 51.2 s) failed
on "the merge call has the forge's whole timeout". So did a third case, which adds a second stall
from 52.5 s to 98 s, after the second confirmation.

**The fix, the owner's choice.** The wait, now `confirming`, sends a heartbeat and reads the Service
every `HEARD` until it holds that heartbeat or a later one. It also stops when a read answers false
or does not answer, or when the activity's cancellation (TIMED_OUT, NOT_FOUND) has ended it. It no
longer ends on any deadline of its own. `ending` now answers the attempt's deadline and the
heartbeat's deadline separately. Back in the fence, `confirming` runs again whenever three things
all hold:

- the heartbeat's deadline is earlier than the attempt's;
- the heartbeat's deadline leaves the write less than the forge's timeout;
- the Service still awaits the activity.

Two things are unchanged. The write is still capped at the earlier of both deadlines less the
margin, and each rule (b) refusal still follows in its old order. A shortened PUT happens only when
the attempt's deadline is the limit. The wait is bounded by the Service's attempt lifetime and the
per-read deadline: the Service ends the attempt at its own timeouts, and each re-confirmation is
needed only while the attempt's deadline is still later than the heartbeat's.

**The case world.** `caseWorld` now takes `stalls`, extra spans in which the worker runs no timer,
beside `busy`. The fence's `pause` now goes through the same delayed `schedule`, so a stall delays
the wait between reads as it delays the heartbeat timer.

**The renewal bound, found by the host run.** The first host run of the fix at the merge
`defe574e` held the laptop slot for 2 h 43 min. The coordinator ended it. The in-flight host test
schedules the merge under a 30 s heartbeat timeout, so a fresh heartbeat leaves 30 - 16 = 14 s.
That is always short of the forge's 60 s, and the attempt's deadline is two hours off. The re-confirmation
therefore ran until the attempt's start-to-close. The test's 60 s timeout fired, but its merge
worker lived on, so the file never ended and the two tests after it could not start their workers.
The fence now confirms again only where the heartbeat timeout less the margin covers the write's
whole timeout. Elsewhere no heartbeat could give the whole timeout, so the write takes what the one
confirmed leaves. Under the merge's own limits (120 s heartbeat timeout, 104 s after the margin)
the re-confirmation runs as before. A new deterministic test holds the bound: a 30 s heartbeat
timeout, and a Service that stops answering after 20 reads. At `defe574e` it failed with the merge
ended `activity-ended`, refused once the Service stopped answering, after confirming over and over.
With the bound it reads the Service once and writes with what that heartbeat leaves.

**Existing tests changed, all added by this pull request.** The write-window test's Service double
now answers false once the attempt is past either of its timeouts, as the real Service does. Its
cases with heartbeats lost after the first had relied on the old deadline exit to leave the wait.
Without it, a double that never ends the attempt would leave the fence reading it for good, which
is the behaviour reviewer F1 asks for. Each of those cases still makes no write.

## Evidence

All of it ran on this laptop through the shared slot, except the host files, which ran on the second
macOS host through `tools/coordinator/mini.sh`, its own slot.

- Red. At `b9dcfca1` with the three new cases and the fake's change alone, the rule (a) test failed
  as stated above, one case at a time.
- Green. With the fix, `test/merge-activity.test.mjs` and `test/activities.test.mjs` gave 28 tests,
  28 passed, in 4.7 s; with the bound and its test, 29 tests, 29 passed.
- `npm test`, the hooks' full runs: at `5bf5b975`, 7450 tests, 7448 passed, 0 failed, 2 todo; at
  the merge `defe574e` of main at `76a2ef64`, 7453 tests, 7451 passed; at `b14f5180`, the push
  hook's, 7454 tests, 7452 passed, 0 failed, 2 todo. `test/suite.sh` is unchanged by the merge, so
  `.github/workflows/ci.yml`'s pin of it stands.
- `npm run test:host` at `b14f5180` on the second host, macOS 27.2.1: 50 tests, 50 passed, in
  159 s. The in-flight test took 14.2 s, the late-entry test 22.2 s and the two-merges test 4.2 s.
  The files were `merge-activity-host`, `activities-host`, `temporal-connection-host`,
  `temporal-dev-server-host` and `check-host-declarations-host`. Linux is unproved until CI runs it.

`mutation:receipt` ran at `b14f5180`. Each receipt found its anchor once and read the mutant back.
The hashes before and after matched the preimage. The control passed, the mutant failed, and the
restored run passed: native exits 0, 1, 0.

```sh
m() { npm run --silent mutation:receipt -- --source src/scheduling/activities.mjs --anchor "$2" --count 1 --replacement "$3" --test test/merge-activity.test.mjs --test-name-pattern "$4" --timeout 400; }
m old-deadline-exit "!(ending(beat) !== undefined && beat.details.sent >= sent)" "!(ending(beat) !== undefined && (beat.details.sent >= sent || Math.min(ending(beat).attempt, ending(beat).beat) <= now()))" "each case of rule"
m short-write "while (confirmed && renewable && beat !== false" "while (false && beat !== false" "each case of rule"
m unbounded-renewal "const renewable = heartbeatTimeoutMs - MARGIN >= via.timeout;" "const renewable = true;" "confirms its heartbeat once"
```

| Break | Mutation | Status | The assertion that failed |
|---|---|---|---|
| The confirm wait ends on the older heartbeat's deadline again | `old-deadline-exit` | killed | reviewer F1's case, "the run's length": 3,618,000 ms, not 3,614,000 |
| A stall leaves the write short, and it is sent short | `short-write` | killed | architect F1's case, "the merge call has the forge's whole timeout": `57600 !== 60000` |
| The fence confirms again for a timeout no heartbeat could give | `unbounded-renewal` | killed | the bound's test: the merge ended `activity-ended`, refused once its Service stopped answering after 20 reads |

**Why `old-deadline-exit` dies on the run's length.** With the old exit restored, the wait leaves on
the older heartbeat's deadline. The fence's re-confirmation then finds the heartbeat's deadline
short and confirms again. The merge is made, but one 4 s read of the Service later than the fix
makes it. The refusal F1 reported does not come back, because the second half of the fix catches it. Each
half is still under test on its own: the mutant changes the run's length, and `short-write` changes
the PUT's timeout.
