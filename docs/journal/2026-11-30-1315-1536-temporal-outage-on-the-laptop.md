ABOUTME: What spike #1536 learned about a Temporal worker, its supervisor and a stand-in agent through an outage of the Service, on the laptop.

# A worker, its supervisor and a stand-in agent through an outage of the Service

The report is [`docs/spikes/temporal-outage-on-the-laptop.md`](../spikes/temporal-outage-on-the-laptop.md).

## What we learned

- **A cut-off worker hears nothing until the path returns, except on a hung path.** Under a killed Service or a
  refused connection, no cancellation reached the activity during the outage, even across 60 min. On a path that
  hangs, the SDK core's local heartbeat timer cancels the activity itself, 21.6 s to 24.0 s into the outage, after
  the Service has already timed the attempt out.
- **The TypeScript worker outlives a 60-minute outage of every kind tried,** and takes work again without a
  restart: a probe activity started after each outage ended completed 0.023 s to 0.855 s later.
- **A second attempt overlaps the first easily.** It does so with the move routing during a long refused or held
  outage, but not when the Service itself is down, since then nothing times out until it restarts (L2 and L4). It
  also does so in a race on the same queue, after a stall, and even with no outage when heartbeats pause.
- **Self-end at "no contact for longer than H" is too late.** The Service times out from the last *recorded*
  heartbeat, and the last confirmed contact trailed it by up to 2.997 s, so a moved attempt overlapped by up to
  3.012 s. The bound must sit inside H, less the throttle and an unmeasured extra contact lag. The throttle must be
  set explicitly, because the SDK's default is 0.8 × H, capped at 60 s.
- **A reap of recorded stand-ins at worker start works,** and it can finish before the worker's first poll.

## What failed

- **The driver lacked a socket read the plan had.** Seventeen counted runs were repeated for it. A plan item with
  no code line is invisible until the evidence is assembled, so the evidence should be assembled after the first
  run of each kind.
- **The capture mask missed Node's install path in the process record's argv fields.** I also withdrew two
  outputs before escalating, which rule 11 bars. The owner ruled the placeholder in and accepted the withdrawals.
  A mask needs testing against every record shape, not just command output.
- **Many inspection commands ran outside the recorder,** so their times are lost. Reading a spike's own logs is a
  spike command, and it belongs inside the recorder too.
- **`TimeoutType` imported from @temporalio/workflow broke the move routing again,** as it did in #1429. It
  lives in @temporalio/common.
- **The relay at first misread gRPC messages.** The SDK and the Service compress them with gzip.
