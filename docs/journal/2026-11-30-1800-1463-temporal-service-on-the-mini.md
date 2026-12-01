ABOUTME: Journal for #1463: what the spike on the Temporal Service on the mini, on PostgreSQL, learned and what failed.

# #1463 — The Temporal Service on the mini, on PostgreSQL

The report is [`docs/spikes/temporal-service-on-the-mini.md`](../spikes/temporal-service-on-the-mini.md).

## What we learned

- **Both backup methods brought every workflow back.** This contradicts the research report that restored dumps showed
  namespaces but no workflows. What a restore costs is the work done after the backup. A workflow that finished after the
  backup ran its last step again, under the same run id.
- **Routine maintenance can start a second agent.** A restart, an upgrade and both restores each refused the in-flight
  activity's attempt in four of five runs, and Temporal started a second attempt while the first agent still ran.
  - The heartbeat timeout was 20 s and the outages were 12 s. The SDK throttles heartbeats to 80 % of the timeout, which
    explains why only some stops trip it. That explanation is a premise, not a measurement.
  - E3's fencing of stale attempts is needed for maintenance, not only for host moves.
- **The Service restarts in under a second once started.** A restart's real cost was about 2 s.
- **The upgrade measured less than it seemed to.** The schema steps ran before U1's workflows existed. So the spike saw
  what an upgrade's binary swap costs, and nothing about what a migration does to workflows already in flight. That
  measurement is owed to a later card.
- **The Service's own prerequisites bit twice.**
  - The PostgreSQL visibility schema needs the `btree_gin` extension from `contrib`.
  - The Service rejects LibreSSL's default EC certificates: explicit curve parameters, and SHA-1 signatures.

## What failed

- **The masking filter failed twice.** Once it never received its mini mode, so the mini's account name and home path
  reached four captures. Once it masked the SSH alias but not the host name it resolves to. Each time the spike stopped
  and escalated. The owner ruled the captures kept as private items, and the filter was fixed before work went on. A
  filter's coverage needs a test on a line that holds each private value before the first capture, not after.
- **Two R1 runs were abandoned on the laptop's load.** Other work on the laptop drove its one-minute load to 26 and 29.
  Shortening the stand-in's run length shortened each case, so it held its loads for a smaller span.
- **The reboot and the launchd daemons were not measured.** The administrator steps were not approved in this run.
  Whether the mini brings the Service back after a reboot under FileVault is still unknown, and it is the question that
  decides whether the mini is always-on.
- **A stopped background task took its process group with it.** The tunnel loop died with the recorder that started it.
  Spawning each long-running process in its own session fixed that.
