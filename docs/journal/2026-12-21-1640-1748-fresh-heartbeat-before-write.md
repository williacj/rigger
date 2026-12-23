ABOUTME: Journal entry for card #1748, after the Codex architect's round 6: the merge's write sends
a heartbeat of its own and waits for the Service to hold it, so a late heartbeat timer costs the
write nothing.

# A fresh heartbeat before the merge's write

**The fault.** The architect's round 6 F1 found that a busy worker could run the merge's 24 s
heartbeat timer late. In that ordering, the Service holds only the heartbeat sent at 0 when the
write reads it at 46.2 s. The fence capped the PUT at that heartbeat's deadline less the margin:
120 - 16 - 46.4 = 57.6 s, short of the forge's 60 s. Every heartbeat was visible within 500 ms,
inside the card's one-second bound; what was late was the send. The rule (a) test now holds this
ordering as its sixth case. At `924a3e82` it failed with `57600 !== 60000` on the assertion that
the merge call has the forge's whole timeout.

**The fix, the owner's choice.** Just before a confirmed write, the fence sends a heartbeat. It
uses `beating`'s own `beat`, which now answers when it sent the heartbeat and restarts the timer
from it. The fence then reads the Service as before, every `HEARD`, until it holds a heartbeat whose
`details.sent` is at least that one's, and bases the cap on it. The wait ends early, as it did
before, on a read answering false or unanswered, or once the cancellation says the Service no
longer awaits the merge. It also ends once the older heartbeat it holds has no time left, and the
write is then refused for that. So every way out of the wait is one of the existing refusals, or
the newer heartbeat. In the new case the Service holds the write's heartbeat at 46.7 s. The fence
reads it at 47.4 s and the PUT gets 60 s.

**Existing tests changed, all added by this pull request.**

- The write-window test's case "heartbeats lost after the first, the write a minute in" made the
  write with what the first heartbeat left. The Service now never holds the write's own heartbeat
  there, so the fence waits out the first heartbeat's deadline and makes no write. The case now
  expects no write. That is the behaviour the chosen fix gives and rule (b) asks for.
- The heartbeat deadline still binds the cap only when the Service holds the write's heartbeat more
  than 44 s after it was sent, outside the card's one-second assumption. A new case, "each heartbeat
  held 50 s after it is sent", keeps that bound under test as a safety check.
- That test's Service double now answers the newest heartbeat the case lets it hold, and the
  deadline it checks against is from the heartbeat the Service answered.
- The in-flight host test's comment now says the write's heartbeat reaches the Service too.
- The host file's merge worlds now run on the activity's own wait, through a shared `onService`.
  The shared world's `pause` throws, and the write now waits a second between reads of the
  Service. At `cbadde9a` three host tests failed with "this world waits only as its test says":
  the cancelled head check, the in-flight call and the two merges.

**Main merged.** `e083bf69` merges main at `ce4790f3`. `test/suite-tiers.test.mjs` keeps both new
host files, `merge-activity-host` and main's `once-host`. `.github/workflows/ci.yml` pins the merged
`test/suite.sh` at `15fa209b...`, its `shasum -a 256`.

## Evidence

All of it ran on this laptop through the shared slot. Loads are one-minute `sysctl -n vm.loadavg`
readings.

- Red. At `924a3e82` with the new case alone, the rule (a) test failed on "the merge call has the
  forge's whole timeout": `57600 !== 60000`.
- Green. The same test passed once the fix was in. `test/merge-activity.test.mjs` and
  `test/activities.test.mjs` gave 28 tests, 28 passed.
- `npm test`, the hooks' runs:
  - at `cbadde9a`: 7187 tests, 7185 passed, 0 failed, 2 todo;
  - at the merge `e083bf69`: 7361 tests, 7359 passed, 0 failed, 2 todo, load 8.49 at the start;
  - at `427fcfd9`: 7361 tests, 7359 passed, 0 failed, 2 todo, load 11.63 at the start.
- `npm run test:host` at `427fcfd9`: 50 tests, 50 passed, on macOS, load 9.89 to 5.64. The files
  were `merge-activity-host`, `activities-host`, `temporal-connection-host`,
  `temporal-dev-server-host` and `check-host-declarations-host`. Linux is unproved until CI runs it.
- `node .github/scripts/check-host-declarations.mjs --added-timer` at `427fcfd9` exited 0. It ran
  over the record of that commit's hook run. It was given a push event on `rigger-1748` whose base
  is main at `ce4790f3`.
- `npm run preflight -- 1748` at `427fcfd9` exits 0.

`mutation:receipt` ran at `cbadde9a`. `src/scheduling/activities.mjs` and
`test/merge-activity.test.mjs` are the same at `427fcfd9`. Each receipt found its anchor once and
read the mutant back. The hashes before and after the run matched the preimage, and the file's
status was clean. The control passed, the mutant failed and the restored run passed: native exits
0, 1, 0.

```sh
m() { npm run --silent mutation:receipt -- --source src/scheduling/activities.mjs --anchor "$2" --count 1 --replacement "$3" --test test/merge-activity.test.mjs --test-name-pattern "each case of rule" --timeout 170; }
m no-fresh-beat "      const sent = confirmed?.();" "      const sent = now();"
m older-beat "ending(held) === undefined || (held.details.sent < sent && ending(held) > now())" "ending(held) === undefined"
```

| Break | Mutation | Status | The assertion that failed |
|---|---|---|---|
| The write sends no heartbeat of its own, but still waits for one sent no earlier than it | `no-fresh-beat` | killed | rule (a)'s first case, "the run's length": 3,624,000 ms, not 3,605,000. The write waited 19 s for the timer's next heartbeat. |
| The write takes its cap from an older heartbeat the Service holds | `older-beat` | killed | the late-timer case, "the merge call has the forge's whole timeout": `57600 !== 60000` |
