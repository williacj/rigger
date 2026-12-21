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

## Evidence

Filled in below as each run ends.
