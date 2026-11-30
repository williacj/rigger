ABOUTME: Spike findings for card #1463: the Temporal Service on the mini with PostgreSQL storage, through a backup and
restore by two methods, an upgrade with a schema change, and a restart, measured as plain processes under the owner's ruling.

# The Temporal Service on the mini, on PostgreSQL

## The answer

Run on the mini with PostgreSQL 16 as its storage, the Temporal Service kept every workflow through a logical backup and
restore (B1-L), a physical backup and restore (B1-C), an upgrade from v1.30.9 to v1.31.5 with both schema changes (U1), and
a restart (R1). Each restored or restarted Service answered for every workflow by id, under the run id it had before, and
listed every one. Every workflow then completed.

The reboot (P1) and every launchd daemon item were not run. The owner ruled that this run takes no administrator step: no
sudo, no launchd daemons, no firewall change and no reboot
([1463#7279476888](https://github.com/williacj/rigger/issues/1463#issuecomment-7279476888)). PostgreSQL and the Service
therefore ran as plain processes the spike started in its own directory on the mini.

What each case cost, measured on a namespace holding a few dozen workflows:

| Case | Unavailable to the probe | What an in-flight card lost |
|---|---|---|
| R1, restart (10 s hold) | 12.241 s (entry 0149) | Nothing recorded. In the counted run the activity's first attempt survived. In the abandoned run 2 a second attempt started while the first ran. |
| U1, v1.30.9 to v1.31.5 (10 s hold) | 12.538 s (entry 0270) | A second attempt of the in-flight activity started while the first attempt's agent was alive. |
| B1-L, `pg_dump` and `pg_restore` | 5.176 s (entry 0191) | Every event recorded after the backup. WT's timer firing and completion were undone and done again. WA's first attempt was refused and a second started while the first attempt's agent was alive. |
| B1-C, `pg_basebackup` | 3.777 s (entry 0232) | The same as B1-L. |
| P1-plain, P1-auth | not run | not run (owner ruling above) |

**The decisive finding is the second attempt.** In four of the five runs that reached their stop, Temporal started a second
attempt of the supervisor activity while the first attempt's stand-in agent was still alive. In those runs both lived
together for between 95 and 293 s; R1 run 2 is the abandoned run (private item p7). The first attempt's heartbeat was
answered `NOT_FOUND`, and the second attempt's `ActivityTaskStarted` event carries `lastFailure: activity Heartbeat
timeout`. Unless the supervisor ends its agent when the Service refuses its attempt, every one of these cases runs two
agents on one card.

**The track's research said restored dumps showed namespaces but no workflows. That did not happen here.** Both backup
methods restored every workflow. Both also rewind to the backup's moment, which is the loss an in-flight card pays.

## What ran, and where

| Thing | What it was |
|---|---|
| Storage | PostgreSQL 16.16 built from source into the spike's directory on the mini, with contrib/btree_gin. It listened on `127.0.0.1:15432` and a socket in that directory, with `scram-sha-256` for every role. One cluster at a time: data/A, then the restored data/b1-l-r1, then the restored data/b1-c-r1 |
| Service | `temporal-server` v1.30.9, then v1.31.5, from the release archives, run as bin/run-temporal.sh (`docs/spikes/temporal-service-on-the-mini/source/mini/`) with `--config-file` (`docs/spikes/temporal-service-on-the-mini/source/mini/config.yaml.tmpl`) and `--allow-no-auth`. Every port bound `127.0.0.1`; frontend gRPC 17233 requires a client certificate. The HTTP API, metrics and pprof were off |
| Reach | An SSH local forward from the laptop's `127.0.0.1:17233` to the mini's, kept up by `docs/spikes/temporal-service-on-the-mini/source/laptop/tunnel-loop` |
| Worker | One, on the laptop: `docs/spikes/temporal-service-on-the-mini/source/app/worker.js`, identity `1463-worker@laptop`, task queue and namespace `spike-1463`. It ran from 17:07:36Z to 17:44:45Z as pid 89280 through every counted case |
| Probe | `docs/spikes/temporal-service-on-the-mini/source/app/probe.js` on the laptop, identity `1463-probe@laptop`: `GetSystemInfo` every 500 ms, 1 s deadline |
| Workflows | `docs/spikes/temporal-service-on-the-mini/source/app/workflows.js`. `wa` runs the supervisor activity (`heartbeatTimeout` 20 s, `startToCloseTimeout` 60 min, default retry), `wt` sleeps on one timer, `wc` returns at once |
| Supervisor and stand-in | `docs/spikes/temporal-service-on-the-mini/source/app/activities.js` spawns `docs/spikes/temporal-service-on-the-mini/source/app/standin.js`, heartbeats every second with `{attempt, pid}`, and waits for the stand-in to exit by itself. It never ends the stand-in |
| Driver | `docs/spikes/temporal-service-on-the-mini/source/laptop/case` ran each case; `docs/spikes/temporal-service-on-the-mini/source/laptop/setup` set up the mini. Every host command went through `docs/spikes/temporal-service-on-the-mini/source/laptop/rec` |

#1429's workflow and dispatch activity were reused in shape, changed in three ways. The workflow has no host pick. The
activity spawns one stand-in with no children. It heartbeats every 1 s, where #1429's heartbeated every 2 s.

## Hosts and versions

- **The mini.** macOS 27.2.1, build 26B131, model Mac16,10, arm64 (`sw_vers`, `uname -m`, `sysctl -n hw.model`, entry 0038;
  that capture is private item p3, and only these values are quoted from it).
- **PostgreSQL.** 16.16 (`postgres --version`, entry 0045).
- **Temporal Server.** `temporal version 1.30.9` and `temporal version 1.31.5` (`temporal-server --version`, entry 0046).
  The schema directories reach `temporal` v1.18 and `visibility` v1.13 at v1.30.9, and v1.19 and v1.14 at v1.31.5
  (entry 0046).
- **The laptop.** macOS 27.2.1, build 26B131, arm64. Node v26.13.0. The Temporal CLI
  `temporal version 1.10.1 (Server 1.32.2, UI 2.56.4)`, the same binary as the mini's copy (entry 0046). @temporalio/activity,
  `client`, `common`, `core-bridge`, `nexus`, `proto`, `worker` and `workflow`, all 1.26.0. LibreSSL 3.3.6 (entry 0299).
- **PostgreSQL's major version.** Temporal's persistence page, <https://docs.temporal.io/temporal-service/persistence>,
  read 2026-11-30 03:20:49 UTC, says: "The following versions are used in our test pipelines and actively tested before we
  release any version of Temporal: … PostgreSQL 13.18, 14.15, 15.10 and 16.6" (entry 0012). The spike ran major version 16.

## How it was measured

The choices were posted before the first counted case:
[1463#7285767652](https://github.com/williacj/rigger/issues/1463#issuecomment-7285767652). In summary:

- **Clocks.** Command-record times, probe calls and the laptop's logs use the laptop's UTC wall clock, to the millisecond
  (`docs/spikes/temporal-service-on-the-mini/source/laptop/utcnow`). History events carry the Service's `eventTime`, from the mini's clock. The mini's clock read
  85 to 89 ms ahead of the laptop's midpoint across three SSH round trips of 195 to 220 ms (entry 0098), so the offset is
  bounded by the round trip.
- **Pids and start times.** `ps -o lstart=` at spawn, to the second. A stand-in, the worker and the probe also record
  themselves from Node's `performance.timeOrigin`, to the millisecond.
- **Unavailable.** From the end of the probe's last successful call before its first failure, to the start of its first
  successful call after it (`docs/spikes/temporal-service-on-the-mini/source/laptop/probe-span`). The resolution is about 0.5 s.
- **R1 and U1.** WT is due 45 s after it starts. The Service gets `TERM` 5 s before the timer is due, through its recorded
  pid after a start-time check (`docs/spikes/temporal-service-on-the-mini/source/mini/proc-stop`). After its exit the case holds 10 s, then starts the Service
  again. The unavailable figures therefore include the 10 s hold. The time from the start command to the probe's first
  success is given beside each.
- **B1.** WT is due 40 s after it starts, and the backup follows at once. The Service serves until the later of 60 s after
  the backup and 20 s after WT is due. The case then stops the Service, stops PostgreSQL with `pg_ctl stop -m fast`,
  restores into an empty target, and starts both again.
  - B1-C's method is `pg_basebackup -Ft -z -X stream -c fast`: an online base backup that carries the WAL needed to make
    it consistent (PostgreSQL 16 documentation, "pg_basebackup", and section 26.3, "Continuous Archiving and
    Point-in-Time Recovery").
  - B1-L dumps each database with `pg_dump -Fc` and the roles with `pg_dumpall -g`.
- **Lost events.** Events present in the "before the stop" export and absent from the restored Service's final export,
  matched on event id, type and time.
- **Second attempts.** Read from the stand-ins' own process-record lines (attempt, pid, start, exit), from the supervisor
  log, and from `ActivityTaskStarted`'s `attempt` and `lastFailure`.
- **Thresholds.**
  - A case runs only when the one-minute load on each host is at or below 15, read immediately before it and after its last
    reading; a run over that is abandoned.
  - Sleep: the run's span on the wall clock and on `CLOCK_UPTIME_RAW` must differ by at most 1 s on each host
    (`docs/spikes/temporal-service-on-the-mini/source/laptop/clock-check`).
  - A self-hosted CI job queued or running at the case's start, or overlapping its span, abandons it.
  - One counted run per case.

**Changes after the post, each with its reason:**

1. The stand-in's run length went from 300 s to 150 s for R1 and U1, and from 600 s to 360 s for B1. This was after R1
   run 2 was abandoned on the laptop's load at its end. A shorter case gives other work on the laptop less time to push the
   load over 15. Each run length still exceeds its case's planned stop.
2. U1 also reads both hosts' load before its schema step (entries 0250 and 0251), so the case's first step runs under a
   reading too.
3. The CI overlap listing failed in R1 run 2, because `gh api --jq` takes no `--arg`. It was fixed before R1 run 3, and now
   leaves out skipped jobs that never had a runner.

## The cases

The table gives each counted run's figures. Every time is UTC on 2026-11-30.

| | R1 run 3 | U1 run 1 | B1-L run 1 | B1-C run 1 |
|---|---|---|---|---|
| Load before, laptop / mini | 9.50 (0136) / 1.41 (0137) | 2.49 (0250) / 1.77 (0251), then 2.49 (0256) / 1.95 (0257) | 5.48 (0167) / 1.82 (0168) | 2.76 (0209) / 1.98 (0210) |
| Load after, laptop / mini | 5.60 (0161) / 1.85 (0162) | 2.34 (0282) / 1.84 (0283) | 1.93 (0203) / 1.49 (0204) | 2.16 (0244) / 1.79 (0245) |
| Sleep check, laptop / mini | 0.001 / 0.001 s (0163) | 0.001 / 0.003 s (0284) | 0.002 / 0.002 s (0205) | 0.004 / 0.004 s (0246) |
| CI jobs at start / overlapping | 0 (0135) / 0 (0159) | 0 (0249, 0255) / 0 (0280) | 0 (0166) / 0 (0201) | 0 (0208) / 0 (0242) |
| WT `TimerStarted`, due | 17:20:18.939134, 45 s, due 17:21:03.939 (0144) | 17:39:59.238049, 45 s, due 17:40:44.238 (0264) | 17:23:44.433767, 40 s, due 17:24:24.433 (0175) | 17:31:51.673761, 40 s, due 17:32:31.673 (0217) |
| Last ok before / first ok after | 17:20:59.130 / 17:21:11.371 (0149) | 17:40:40.375 / 17:40:52.913 (0270) | 17:24:45.646 / 17:24:50.822 (0191) | 17:32:54.080 / 17:32:57.857 (0232) |
| Unavailable | 12.241 s | 12.538 s | 5.176 s | 3.777 s |
| Start command to first ok (derived) | 0.824 s (0148 at 17:21:10.547) | 0.554 s (0269 at 17:40:52.359) | 0.529 s (0190 at 17:24:50.293) | 0.240 s (0231 at 17:32:57.617) |
| Old Service exit, new Service start | 97477 out 17:21:00.437; 97805 in 17:21:10 | 98815 out 17:40:41.700; 99268 in 17:40:52 | 97805 out 17:24:47.101; 98313 in 17:24:50 | 98313 out 17:32:55.335; 98815 in 17:32:57 |
| Worker pid and start, first / last reading | 89280, 17:07:36 (0138 / 0160) | 89280, 17:07:36 (0258 / 0281) | 89280, 17:07:36 (0169 / 0202) | 89280, 17:07:36 (0211 / 0243) |

In every run WT's timer fell inside the unavailable span. In B1 it fell between the backup's last command (0178 ended
17:23:45.689; 0220 ended 17:31:53.017) and the restore's first (0185 at 17:24:47.626; 0227 at 17:32:55.834). Every load
reading was at or below 15. No sleep was seen.

### R1, restart

The `TERM` went to the Service's recorded pid at 17:20:59.218, and the process was gone by 17:21:00.437 (0147). After the
10 s hold the start command ran (0148) and the probe answered 0.824 s later.

The counted run had no second attempt. Its history shows one `ActivityTaskStarted`, attempt 1, at 17:20:18.822 (history
`docs/spikes/temporal-service-on-the-mini/histories/r1-r3/wa-final.json`). The single stand-in, 23494, ran its 150 s and exited (0158). The abandoned run 2 measured 12.211 s
unavailable, and there a second attempt did start. The stand-ins were 92485, started 17:10:00.050, and 11155, started
17:10:56.075; the first lived until 17:15:00.414 (private item p7).

**Why one restart refused the attempt and the other did not, as judgment.** The TypeScript SDK throttles heartbeats to
`heartbeatTimeout × 0.8` when a timeout is set (`WorkerOptions.defaultHeartbeatThrottleInterval`, typescript.temporal.io,
read 2026-11-30), which is 16 s here. So the last heartbeat the Service recorded before a stop can be up to 16 s old. Add a
12 s outage and the 20 s heartbeat timeout can expire on the restarted Service. Whether it does depends on where the stop
fell in the throttle window. This premise is untested here; it predicts that any outage longer than `heartbeatTimeout × 0.2`
can start a second attempt.

### U1, upgrade

The upgrade ran these commands, in this order, quoted from the command record:

1. 0252, 17:39:53.355 to 17:39:54.219:
   `SQL_PASSWORD="$(cat secrets/temporal.pw)" temporal/v1.31.5/temporal-sql-tool --plugin postgres12 --ep 127.0.0.1 -p 15432 -u temporal --db temporal update-schema -d temporal/v1.31.5/schema/postgresql/v12/temporal/versioned 2>&1 | grep -v -i password`.
   It applied v1.19/current_chasm_executions.sql.
2. 0253, 17:39:54.265 to 17:39:54.638: the same with `--db temporal_visibility` and `…/visibility/versioned`. It applied
   v1.14/add_external_payload_size_and_count_search_attributes.sql.
3. 0254: `temporal: 1.19|1.0`, `temporal_visibility: 1.14|0.1` (current and minimum compatible versions).
4. 0267: `bin/proc-stop temporal 120`. `TERM` reached v1.30.9's pid 98815 at 17:40:40.438; it was gone by 17:40:41.700.
5. 0268: `ln -sfn v1.31.5 temporal/current && readlink temporal/current && temporal/current/temporal-server --version`,
   which printed `temporal version 1.31.5`.
6. 0269: bin/svc-start, at 17:40:52.359; v1.31.5 started as pid 99268.

Both schema updates finished before the v1.31.5 process started. v1.30.9 served on the updated schema for 46 s. That
followed the upgrade page's order: "Update the persistence schema … Run it on every upgrade, before you roll out the
binary" (<https://docs.temporal.io/self-hosted-guide/upgrade-server>, read 2026-11-30, entry 0027). **The step from
v1.30.9 to v1.31.5 needed a storage schema change in both databases.** That is why the card chose that pair.

The upgrade page also warns that the v1.30 and v1.31 PostgreSQL visibility updates rebuild the whole `executions_visibility`
table, and that a table of tens of millions of rows can take hours to rebuild while listing is slow. This namespace was too
small to show it: 0.37 s for the visibility step.

### B1-L, logical backup and restore

1. **Backup.** Entry 0178, 17:23:44.978 to 17:23:45.689: `pg_dump -Fc` of `temporal` (67825 bytes) and
   `temporal_visibility` (44321 bytes), and `pg_dumpall -g` (942 bytes), while the Service served.
2. **Stop.** The Service's `TERM` went at 17:24:45.869, and it was gone by 17:24:47.101 (0183). PostgreSQL stopped next
   (0184).
3. **Empty target.** A new cluster came up (0185, 0186). The roles were restored; the one error was the existing
   superuser (0187). `temporal` and `temporal_visibility` were created and read 0 user tables each before the restore
   (0188).
4. **Restore.** `pg_restore` brought them to 39 and 3 tables (0189).
5. **Restart.** The Service started at 17:24:50.293 (0190). Its configuration was the original's, unchanged.

### B1-C, physical backup and restore

1. **Backup.** Entry 0220, 17:31:52.176 to 17:31:53.017: `pg_basebackup`, giving base.tar.gz 5328298 bytes,
   pg_wal.tar.gz 26088 bytes and `backup_manifest` 259889 bytes.
2. **Stop.** The Service's `TERM` went at 17:32:54.090, and it was gone by 17:32:55.335 (0225). PostgreSQL stopped next
   (0226).
3. **Empty target.** data/b1-c-r1 was made and read `0` entries (0227).
4. **Restore.** The archive was extracted into it, giving 24 entries (0228). PostgreSQL started on it (0229), and its log
   read (0230):

   ```
   2026-11-30 17:32:57.072 UTC [98744] LOG:  starting backup recovery with redo LSN 0/20000D8, checkpoint LSN 0/2000110, on timeline ID 1
   2026-11-30 17:32:57.073 UTC [98744] LOG:  consistent recovery state reached at 0/2008460
   2026-11-30 17:32:57.081 UTC [98737] LOG:  database system is ready to accept connections
   ```

5. **Restart.** The Service started at 17:32:57.617 (0231).

### What the restored Service lacks

For each B1 run and each of WA and WT, the histories are in `temporal-service-on-the-mini/histories/<run>/` as
`<wf>-prebackup.json`, `<wf>-postbackup.json`, `<wf>-prestop.json` and `<wf>-final.json`.

| Run | Workflow | Last event id: before backup / after backup / before stop / restored final | Events the restored Service lacks |
|---|---|---|---|
| B1-L | WT | 5 / 5 / 10 / 10 | 6 `TIMER_FIRED` 17:24:24.437683, 7 `WORKFLOW_TASK_SCHEDULED`, 8 `WORKFLOW_TASK_STARTED`, 9 `WORKFLOW_TASK_COMPLETED`, 10 `WORKFLOW_EXECUTION_COMPLETED` 17:24:24.464583 |
| B1-L | WA | 5 / 5 / 5 / 11 | none in history |
| B1-C | WT | 5 / 5 / 10 / 10 | 6 `TIMER_FIRED` 17:32:31.677545, 7 to 9 as above, 10 `WORKFLOW_EXECUTION_COMPLETED` 17:32:31.703432 |
| B1-C | WA | 5 / 5 / 5 / 11 | none in history |

**WT.** The restored Service held WT at `TIMER_STARTED`. It fired the overdue timer again on its return (B1-L 17:24:50.804;
B1-C 17:32:58.045), and the worker completed WT a second time, under the same run id. A workflow that had finished, and
whose result a card might already have acted on, ran its last step twice.

**WA.** Its history held no event between the schedule and the close in either Service, so the loss shows in what the
worker's in-flight activity received when it next called the restored Service. Its heartbeat was refused, and the SDK
cancelled the attempt with `CancelledFailure: NOT_FOUND` (B1-L 17:24:51.425; B1-C 17:32:58.371; `docs/spikes/temporal-service-on-the-mini/logs/supervisor.log.txt`).
About a second later the restored Service started attempt 2 with `lastFailure: activity Heartbeat timeout`. Attempt 1's
stand-in kept running:

| Run | Attempt 1's stand-in: pid, start | Attempt 2's stand-in: pid, start | Attempt 1's stand-in exited |
|---|---|---|---|
| B1-L | 51327, 17:23:44.394 | 52014, 17:24:52.949 | 17:29:44.849 (0200) |
| B1-C | 53686, 17:31:51.641 | 54279, 17:32:59.119 | 17:37:52.176 (0241) |

### Every run's workflows after the case

The Service was asked for each workflow by id after the case (`temporal workflow describe`), and the namespace's list was
read (`temporal workflow list`).

| Run | WF | Run id before (from start) | Answer after | Listed |
|---|---|---|---|---|
| R1 run 3 | WC, WA, WT | `01a22d78-c2aa-7ba0-8724-c5f28b49b7fd`, `01a22d78-c357-7261-84b4-22c8f1857852`, `01a22d78-c3df-72a7-9f05-78c2fde5f018` | same run ids, `COMPLETED` (0151–0153) | yes, all three (0154) |
| U1 run 1 | WC, WA, WT | `01a22d8a-c50d-7868-9a4e-36a12035ca1a`, `01a22d8a-c5c2-7887-a95e-00f17d41e651`, `01a22d8a-c65b-7007-9bc4-4b0eb3a65e8c` | same run ids, `COMPLETED` (0272–0274) | yes, all three (0275) |
| B1-L run 1 | WC, WA, WT | `01a22d7b-e57c-73e0-b9f3-46b4d7004347`, `01a22d7b-e61a-7649-bee7-87389783fb7d`, `01a22d7b-e699-7a29-96bb-69d7f4773b76` | same run ids, `COMPLETED` (0193–0195) | yes, all three (0196) |
| B1-C run 1 | WC, WA, WT | `01a22d83-54aa-7c38-b9a1-fdbbcd67f267`, `01a22d83-5564-75c4-9882-9995d7d1f760`, `01a22d83-55e1-7124-8f67-2fce4efd96c5` | same run ids, `COMPLETED` (0234–0236) | yes, all three (0237) |

WA and WT reached completion after the Service returned or the restore in every run, the abandoned R1 run 2 included. The
evidence is each wa-final.json and wt-final.json, ending in `WORKFLOW_EXECUTION_COMPLETED`.

### Second attempts, every run

| Run | Second attempt while the first's stand-in was alive? | Stand-ins: pid, recorded start |
|---|---|---|
| R1 run 1 | no workflows started; abandoned at its first load reading (p6) | none |
| R1 run 2 | yes | 92485, 17:10:00.050 (exited 17:15:00.414); 11155, 17:10:56.075 (p7) |
| R1 run 3 | no | 23494, 17:20:18.903 (0158) |
| U1 run 1 | yes | 56173, 17:39:59.177 (exited 17:42:29.355); 56485, 17:40:53.938 (0279) |
| B1-L run 1 | yes | 51327, 17:23:44.394; 52014, 17:24:52.949 (0200) |
| B1-C run 1 | yes | 53686, 17:31:51.641; 54279, 17:32:59.119 (0241) |

## Refused connections

- **Frontend, no client certificate, from the laptop through the forward** (0071): `TLS handshake failed: server requires
  mTLS, no valid client certificate was provided`. The same holds for a self-signed certificate outside the CA (0072). A
  plaintext call fails with `server expects TLS` (0073). The spike's certificate gets `SERVING` (0074).
- **Frontend, no client certificate, from the mini's loopback** (0075): the same TLS refusal. Plaintext gets
  `server expects TLS` (0076).
- **Every other Service port, and PostgreSQL, from the laptop at the mini's address**, with the Service and PostgreSQL
  running (0096). SSH on port 22 connected. For each of 17233, 17234, 17235, 17239, 16933, 16934, 16935, 16939 and 15432
  the result was `nc: connectx to <mini-host> port <p> (tcp) failed: Connection refused`. On the mini, every listener was
  on `127.0.0.1`, and nothing listened on 17239 (0097).
- **PostgreSQL without the spike's credentials** (0079), each a refusal:
  - over TCP, `fe_sendauth: no password supplied`;
  - over the socket, `fe_sendauth: no password supplied`;
  - with a wrong password, `FATAL: password authentication failed for user "temporal"`.

Each exported history in the published set carries only the identities `1463-worker@laptop` and `1463-ctl@laptop`. Each
quoted answer above carries no identity.

## What an in-flight card loses

- **R1, restart.**
  - About 12 s of unavailability with the 10 s hold. Without the hold it is about 2 s: 1.2 s to exit, then 0.8 s from the
    start command to an answer.
  - Possibly its supervisor's attempt. Outages near the throttle window let the heartbeat timeout fire, and Temporal then
    starts a second attempt while the first agent runs. It happened in one restart of two.
- **U1, upgrade.** The same as R1: 12.5 s here, and a second attempt in its one run. The schema steps cost no downtime on
  a namespace this small.
- **B1-L and B1-C, restore.**
  - Everything after the backup. A workflow that finished after the backup is reopened at the backup's state and runs its
    remaining steps again.
  - The activity attempt in flight is refused and started again, so two agents run. Both restore methods brought every
    workflow back.
- **P1-plain and P1-auth.** Not run: the owner ruled no reboot and no administrator step in this run
  ([1463#7279476888](https://github.com/williacj/rigger/issues/1463#issuecomment-7279476888)).

## Recommendation

**Backup: use the physical method (B1-C, `pg_basebackup` with streamed WAL) for the Service on the mini.** Both methods
restored every workflow. B1-C is preferred for three reasons:

- **One point in time.** Its archive is consistent at one point in time across both databases and the roles. PostgreSQL
  logged "consistent recovery state reached" (0230).
- **The logical method takes three moments.** It dumps `temporal` and `temporal_visibility` in separate `pg_dump` runs
  (0178), so the two can disagree. It also needs the roles taken separately.
- **A path to a smaller loss window.** The physical method is the one that extends to WAL archiving and point-in-time
  recovery, which is the only way to shrink the window in which work after the backup is lost.

The restore speeds measured here, 3.8 s against 5.2 s unavailable, are on databases of under 6 MB and do not decide it.
That is judgment.

**Hosting: the mini can host the Service for E3, on two conditions.** A restart or a one-minor upgrade there costs seconds
and keeps every workflow. Running the Service alongside the self-hosted runner's jobs was not measured: every case here
ran with no CI job on the mini.

1. **E3 must fence stale attempts before it relies on the Service.** In four of five runs a stop or restore produced a
   second attempt while the first agent was alive. The supervisor must end its own agent when the Service refuses its
   heartbeat or attempt. Rigger's writes must check the attempt. This is the owner's item 4 at
   [1453#7267110861](https://github.com/williacj/rigger/issues/1453#issuecomment-7267110861), and the measurement says it
   is needed for routine maintenance, not only for host moves.
2. **P1 must be measured before the mini is called always-on.** Whether the Service and PostgreSQL return after a reboot
   under FileVault with automatic login off, as launchd daemons, is unknown. That needs the daemon installs and the reboots
   the owner did not approve in this run.

**What would reverse each:**

- **Backup.** A restore of a realistically sized database by `pg_basebackup` that fails, or that loses workflows a logical
  dump keeps. Or Temporal publishing a supported backup method that differs.
- **Hosting.**
  - A P1 run in which the Service does not come back without a person, under the authenticated restart too. That makes
    the mini unfit for unattended operation.
  - A measurement that the Service slows or fails the runner's jobs, or they it, when both run together.
  - A heartbeat setting that prevents second attempts on a restart. That would make condition 1 a safeguard rather than a
    necessity.

**Proposals.** No recorded decision, requirement or `ARCHITECTURE.md` section mentions Temporal today (a search of
`docs/spec/decisions.md`, `docs/spec/requirements.md` and `ARCHITECTURE.md` for "temporal" found nothing at origin/main
1f317541). So neither recommendation changes one. These are proposals for E3's requirements, for the owner:

- a requirement that a supervisor ends its agent when the Service refuses its attempt;
- a requirement that a card's writes carry an attempt epoch the receiving side checks;
- a decision on the Service's backup method (physical, with WAL archiving), and on how much history may be lost, which
  the owner listed as open at item 8 of [1453#7267110861](https://github.com/williacj/rigger/issues/1453#issuecomment-7267110861).

## What the next card must not assume

- **PostgreSQL needs `btree_gin`.** The visibility schema's step v1.2 runs `CREATE EXTENSION btree_gin`. A PostgreSQL built
  without `contrib` fails it with `extension "btree_gin" is not available`. The output with that error is private item p4,
  because it carries the mini's time zone; the extension build is entry 0053.
- **LibreSSL 3.3.6's defaults make certificates the Service rejects.** `openssl req -newkey ec -pkeyopt
  ec_paramgen_curve:prime256v1` wrote keys with explicit curve parameters. The Service failed with
  `x509: invalid ECDSA parameters` (0056). Its EC signatures default to SHA-1, which the Service's system worker rejected
  with `x509: cannot verify signature: insecure algorithm ECDSA-SHA1` (0064). The working recipe is `docs/spikes/temporal-service-on-the-mini/source/laptop/make-certs`:
  `ecparam -name prime256v1` keys and `-sha256`. `host join` must not generate certificates with the system `openssl`'s
  defaults.
- **The frontend's membership port binds where its gRPC port binds** (common/membership/ringpop/factory.go, `getListenIP`,
  at v1.30.9). A frontend reachable from other hosts exposes its membership port to them too. This spike kept everything on
  loopback and reached the frontend by SSH forward. A multi-host E3 needs another answer, such as a firewall rule or a
  TLS-terminating relay.
- **The Service's worker role opened no gRPC listener on its configured port 17239** (0097). Nothing needs to reach it.

## Custody

- **Window.** Every command on the mini, and every connection to it, ran between 13:31:11Z (0032, after the forge read 0031)
  and 17:45:17Z (0295), on 2026-11-30. That is inside the window rigger-d1 granted on the terms at
  [1463#7267689285](https://github.com/williacj/rigger/issues/1463#issuecomment-7267689285), under the owner's ruling
  [1463#7279476888](https://github.com/williacj/rigger/issues/1463#issuecomment-7279476888). The window does not span
  03:00 UTC. rigger-ae relayed the window's opening to the spike by message. The window record, naming its grant, its
  pauses, the spike's span and its hand-back, is
  [1463#7289971835](https://github.com/williacj/rigger/issues/1463#issuecomment-7289971835).
- **CI.** Before the window's first mini command, the `nightly` job of run 46423857334 ran on the self-hosted runner from
  12:59:28Z to 13:30:36Z. The spike waited for it to end (entries 0029 and 0030) and started at 13:31:11Z.
  - **Overlap.** No job on a self-hosted runner overlapped the span from 13:31:11Z to 17:45:18Z (entry 0297). Entry 0298
    lists the `full_host` jobs of runs 46453573784 (15:43:31Z to 16:01:12Z), 46453580122 (15:43:37Z to 16:13:09Z) and
    46460010818 (16:21:58Z to 16:55:41Z) under the label `macos-latest`. No spike process ran on the mini during any of
    them; the first, the PostgreSQL build, started at 16:56:40Z (0043).
  - **Hand-back.** The runner read `online`, `busy false` (0296).
- **Administrator steps.** None ran. The owner approved none in this run
  ([1463#7279476888](https://github.com/williacj/rigger/issues/1463#issuecomment-7279476888)). There was no daemon, no
  reboot, no authenticated restart and no firewall allowance.
- **Firewall reads.** On each host the first entry other than a read of the forge is a read-only read of the application
  firewall's state: the laptop's 0001 and the mini's 0032, `socketfilterfw --getglobalstate`. Both outputs are private
  items p1 and p2.
- **Stated intent and installs.** The stated intent:
  [1463#7267824325](https://github.com/williacj/rigger/issues/1463#issuecomment-7267824325). Installs and changes:

  | Host | What | Stated | Removed |
  |---|---|---|---|
  | mini | PostgreSQL 16.16 from source, into the spike directory | 7267824325 | 0295 |
  | mini | contrib/btree_gin into that PostgreSQL (0053); needed by the visibility schema and not named in the intent | not stated | 0295 |
  | mini | Temporal Server v1.30.9 and v1.31.5, with their tags' schema/postgresql | 7267824325 | 0295 |
  | mini | Temporal CLI 1.10.1 | 7267824325 | 0295 |
  | mini | mTLS CA, server and system-worker pairs | 7267824325 | 0295 |
  | mini | PostgreSQL and Service as plain processes, not launchd daemons | owner ruling 7279476888 | stopped 0285 to 0287 |
  | laptop | `@temporalio/*` 1.26.0 into the spike directory | first install 0007 ran before the intent; it was removed at 0008 and reinstalled at 0018, after it | 0304 |
  | laptop | Temporal CLI 1.10.1 into the spike directory (0019) | 7267824325 | 0304 |
  | laptop | mTLS material (0017, 0057, 0065) | 7267824325 | 0304 |

  No host-configuration change was made on either host. Neither the daemon definitions nor the firewall allowance was
  installed.
- **Files outside.** "Files outside" (`docs/spikes/temporal-service-on-the-mini/source/laptop/outside-check`) found:
  - nothing matching the spike's names in `~/Library/LaunchAgents`, `/Library/LaunchDaemons` or `/tmp`, nothing new there,
    and no `~/.config/temporalio`, `~/.temporalio`, `~/.pgpass` or `~/.psql_history`, before and after, on both hosts
    (laptop 0024 and 0300; mini 0037, private item p3, and 0289);
  - one entry under `~/.npm` changed since the spike began, on each host.
    - On the mini the spike ran no npm, so that entry is not the spike's.
    - On the laptop it is `~/.npm/_logs` (0025). The spike's npm runs logged into the spike's own cache (0026); the earlier
      ones' logs went with that cache's removal at 0008. Judgment: the `_logs` changes are other sessions'.
  - **Background items.** Not read: `sfltool dumpbtm` needs administrator rights, which this run did not have. No launchd
    job was submitted, so nothing of the spike's could have registered one. That is judgment.
- **Captures from the mini.** The mini's logs were masked into its capture directory (0292). The captures were copied to
  the archive and checked against hashes made on the mini (0293). One hash differed: `0292` itself, which was still being
  written when its hash was taken. Its archived copy equals the laptop's stream of 0292 (0294). Entry 0295 then removed
  the mini's spike directory, captures included, before any push.
- **Leftover checks**, run after cleanup:
  - **mini** (0291, then 0295 after removal): every recorded pid's start time and "exited"; 0 matching processes; 0
    listeners on any spike port; the spike directory absent;
  - **laptop** (0301): every recorded pid's start time and "exited". One process matched the spike's path; it was not a
    recorded pid, not an ancestor of the check (0302), and already gone when looked up (0303). Judgment: it was a tool
    shell whose arguments named the worktree.
  - The process record gives each exit.

## Records

- **Command record:** `docs/spikes/temporal-service-on-the-mini/command-record.txt`. Entries are in start order. A case
  driver's own entry (0100, 0104, 0134, 0165, 0207 and 0248) starts before, and ends after, the entries it ran. Its text
  holds every command except those noted. The sources are in `docs/spikes/temporal-service-on-the-mini/source/`, and the masked outputs in `docs/spikes/temporal-service-on-the-mini/captures/`, named by
  entry.
- **Process record:** `docs/spikes/temporal-service-on-the-mini/process-record.txt`. Each line carries its host. Lines
  from the mini were written as the command that started or ended the process returned, before the next entry on that
  host.
- **Placeholders.** Captures were masked as they were made: `<laptop-host>`, `<mini-host>`, `<mini-user>`, `<mini-home>`,
  `<uid>`, `<addr>`, `<host>` (the SSH alias) and `<runner>`. In the published set, two more stand in. `<outside>` replaces
  the pid of the one process outside the spike that the laptop's leftover check matched (entries 0302 and 0303). The
  certificate subjects in `docs/spikes/temporal-service-on-the-mini/source/laptop/make-certs` and capture 0064 read
  `<subject-ca>`, `<subject-frontend>`, `<subject-laptop-client>`, `<subject-system-worker>` and `<subject-rogue>`. Each
  unmasked original is private item p8. The pid 98744 in capture 0230 is the recovery process the spike's recorded
  postmaster 98737 forked.
- **Logs:** the laptop's probe, supervisor, worker and tunnel logs are in `docs/spikes/temporal-service-on-the-mini/logs/`. Lines from the abandoned R1 run 2 are
  left out.

## What failed

| Run | Why | Private id |
|---|---|---|
| R1 run 1 | Abandoned at its first reading: laptop load 26.55 (entry 0102), before any workflow started | p6 |
| R1 run 2 | Abandoned at its last reading: laptop load 29.34 at 17:16:03Z. Everything else in it ran, and its figures are quoted only where an item asks for every run | p7 |

The setup also failed three times before the cases, and none of these was a case run:

- **Service, first start** (0055). It exited at once on the CA's explicit-parameter key (0056).
- **Service, second start.** It ran about 60 s, then hit a fatal error on the SHA-1 signature (0063, 0064).
- **Visibility schema setup** (0051). It stopped at `btree_gin`; it was finished at 0054.

## Open gaps, each admitted

- **Collection defect 1.** The masking filter missed the mini's account name and home path in captures 0036 to 0039.
  - Cause: the filter's mini mode was keyed to an argument the wrapper never passed.
  - Fixed: from entry 0042.
  - Under the owner's ruling, the four captures are kept unedited as private item p3.
- **Collection defect 2.** The laptop-side filter missed the mini's network host name in capture 0080, because it masked
  only the SSH alias.
  - Fixed: from entry 0088. The check was rerun with the Service up (0096).
  - Under the owner's ruling (relayed by rigger-ae), capture 0080 is kept unedited as private item p5.
- **Earlier versions of five scripts were not kept.** `docs/spikes/temporal-service-on-the-mini/source/` holds the scripts as they last ran.
  - `rec`: gained `TZ=UTC` from 0052, the mini host mask from 0088, and the mini-raw mode from 0032.
  - `mask`: mini mode from 0042, resolved host from 0088.
  - `make-certs`: named-curve keys from 0057, SHA-256 from 0065.
  - `spawn`: its own session from 0061.
  - `setup`: launchd steps removed before the first mini command.
  - The earlier texts cannot be produced after the fact. They are listed under the standing rule at
    [1453#7087640218](https://github.com/williacj/rigger/issues/1453#issuecomment-7087640218).
- **Commands outside the recorder.**
  - Before the record began (entry 0001), the spike read the repository: `ls`, `git status`, `grep`, `sed` and `wc` of
    files in this worktree, and the card through the forge. The last are forge reads.
  - Four later commands ran outside it, and are noted where they ran: 0010, 0021, 0028 and 0303. Two more are noted as
    0030 and 0294.
- **Process-record lines written late.**
  - The exit lines for the two failed Service starts (96423 and 96495) were written after later mini entries, at their
    first look.
  - The tunnel loop's start (18567) was printed at spawn (capture 0060), but entered by hand before entry 0061, because
    0060's recorder was stopped.
  - The PostgreSQL server's own children, forked by the postmaster, are counted at each start ("postmaster children now:
    5") but not recorded one by one.
  - The SSH forward's remote side, started by `sshd` on the mini, is not recorded.

## Items unmet

- **Unmet by the owner's ruling** ([1463#7279476888](https://github.com/williacj/rigger/issues/1463#issuecomment-7279476888)):
  P1 and the daemons were not run because the administrator steps were not approved in this run.
  - The items about daemons booted out between windows, and about each authenticated restart's command.
  - The six P1 items: reboot to first answer, no command during the reboot, the console reading, the links for each
    reboot, the cell's result, and what started each process.
- **Unmet by the card's design.** For WA, the item asks that the export immediately before the stop end at a higher event
  id than the one after the backup. In both B1 runs WA's last event id is 5 in all three exports. Temporal writes no
  history event for an activity in flight: heartbeats are not events, and `ActivityTaskStarted` is written when the
  attempt closes. WT meets it in both runs (5, 5, 10).

## Private items

| Id | Acceptance items it supports |
|---|---|
| p1 | 4 |
| p2 | 4 |
| p3 | 7, 42 |
| p4 | none; setup |
| p5 | 9 (superseded by entry 0096) |
| p6 | 37 |
| p7 | 12, 29, 30, 37 |
| p8 | 40, 47 |

No file in the archive was found to be an agent session's transcript or log, so rule 7 set none aside.
