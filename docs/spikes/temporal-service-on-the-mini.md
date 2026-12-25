ABOUTME: Spike findings for card #1463: the Temporal Service on the mini with PostgreSQL storage, through a backup and
restore by two methods, an upgrade with a schema change, and a restart, measured as plain processes under the owner's ruling.

# The Temporal Service on the mini, on PostgreSQL

[#1894](https://github.com/williacj/rigger/issues/1894) replaced the laptop's home path in this
report and its evidence, and a digest, byte count or statement of exactness here describes the files as they
stood at `f47f4d5f628b681169dadb9d9188942908331309`.

## The answer

Run on the mini with PostgreSQL 16 as its storage, the Temporal Service kept every workflow through a logical backup and
restore (B1-L), a physical backup and restore (B1-C), and a restart (R1). It also kept every workflow through the binary
swap of an upgrade from v1.30.9 to v1.31.5 (U1). Each restored or restarted Service answered for every workflow by id,
under the run id it had before, and listed every one. Every workflow then completed.

**U1 did not observe the schema migration with workflows present.** Both schema updates ran from 17:39:53.355 to
17:39:54.638 (entries 0252 and 0253). U1's workflows were started after that, from 17:39:58.86 (entries 0261 to 0263).
So whether a schema migration loses or disturbs workflows that exist while it runs was not measured. What U1 measured is
the stop of v1.30.9 on the updated schema and the start of v1.31.5, with WA and WT in flight.

The reboot (P1) and every launchd daemon item were not run. The owner ruled that this run takes no administrator step: no
sudo, no launchd daemons, no firewall change and no reboot
([1463#7279476888](https://github.com/williacj/rigger/issues/1463#issuecomment-7279476888)). The eight acceptance items that need those steps
(the authenticated restart's command, the daemons booted out at each window's end, and the six P1 items) moved to #1552
under the owner's ruling at [1463#7295556268](https://github.com/williacj/rigger/issues/1463#issuecomment-7295556268).
PostgreSQL and the Service therefore ran as plain processes the spike started in its own directory on the mini.

What each case cost, measured on a namespace holding a few dozen workflows:

| Case | Unavailable to the probe | What an in-flight card lost |
|---|---|---|
| R1, restart (10 s hold) | 12.241 s (entry 0149) | Nothing recorded. In the counted run the activity's first attempt survived. In the abandoned run 2 a second attempt started while the first ran. |
| U1, binary swap from v1.30.9 to v1.31.5 after both schema updates (10 s hold) | 12.538 s (entry 0270) | A second attempt of the in-flight activity started while the first attempt's agent was alive. The schema migration ran before the workflows existed, so its effect on them was not observed. |
| B1-L, `pg_dump` and `pg_restore` | 5.176 s (entry 0191) | Every event recorded after the backup. WT's timer firing and completion were undone and done again. WA's first attempt was refused and a second started while the first attempt's agent was alive. |
| B1-C, `pg_basebackup` | 3.777 s (entry 0232) | The same as B1-L. |
| P1-plain, P1-auth | not run; moved to #1552 | not run (owner ruling above) |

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

The table gives each run's figures that reached its stop: the four counted runs and R1 run 2, abandoned at its last load reading. R1 run 1 was abandoned at its first reading and started no workflow. Every time is UTC on 2026-11-30. R1 run 2's figures come from its captures, which stay private item p7; only the values are quoted.

| | R1 run 2 (abandoned) | R1 run 3 | U1 run 1 | B1-L run 1 | B1-C run 1 |
|---|---|---|---|---|---|
| Load before, laptop / mini | 11.43 (0106) / 2.03 (0107) | 9.50 (0136) / 1.41 (0137) | 2.49 (0250) / 1.77 (0251), then 2.49 (0256) / 1.95 (0257) | 5.48 (0167) / 1.82 (0168) | 2.76 (0209) / 1.98 (0210) |
| Load after, laptop / mini | 29.34 (0131), above 15, so the run was abandoned; the mini's end reading was never taken | 5.60 (0161) / 1.85 (0162) | 2.34 (0282) / 1.84 (0283) | 1.93 (0203) / 1.49 (0204) | 2.16 (0244) / 1.79 (0245) |
| Sleep check, laptop / mini | not run: the run was abandoned before it | 0.001 / 0.001 s (0163) | 0.001 / 0.003 s (0284) | 0.002 / 0.002 s (0205) | 0.004 / 0.004 s (0246) |
| CI jobs at start / overlapping | 0 (0105) / 0: the listing at 0129 failed, and its rerun at 0132 found only a skipped `nightly` job that never had a runner | 0 (0135) / 0 (0159) | 0 (0249, 0255) / 0 (0280) | 0 (0166) / 0 (0201) | 0 (0208) / 0 (0242) |
| WT `TimerStarted`, due | 17:10:00.071716, 45 s, due 17:10:45.071 (0114) | 17:20:18.939134, 45 s, due 17:21:03.939 (0144) | 17:39:59.238049, 45 s, due 17:40:44.238 (0264) | 17:23:44.433767, 40 s, due 17:24:24.433 (0175) | 17:31:51.673761, 40 s, due 17:32:31.673 (0217) |
| Last ok before / first ok after | 17:10:42.555 / 17:10:54.766 (0119) | 17:20:59.130 / 17:21:11.371 (0149) | 17:40:40.375 / 17:40:52.913 (0270) | 17:24:45.646 / 17:24:50.822 (0191) | 17:32:54.080 / 17:32:57.857 (0232) |
| Unavailable | 12.211 s (0119) | 12.241 s | 12.538 s | 5.176 s | 3.777 s |
| Start command to first ok (derived) | 0.971 s (0118 at 17:10:53.795) | 0.824 s (0148 at 17:21:10.547) | 0.554 s (0269 at 17:40:52.359) | 0.529 s (0190 at 17:24:50.293) | 0.240 s (0231 at 17:32:57.617) |
| Old Service exit, new Service start | 97137 out 17:10:43.739 (0117); 97477 in 17:10:54 (0118) | 97477 out 17:21:00.437; 97805 in 17:21:10 | 98815 out 17:40:41.700; 99268 in 17:40:52 | 97805 out 17:24:47.101; 98313 in 17:24:50 | 98313 out 17:32:55.335; 98815 in 17:32:57 |
| Worker pid and start, first / last reading | 89280, 17:07:36 (0108 / 0130) | 89280, 17:07:36 (0138 / 0160) | 89280, 17:07:36 (0258 / 0281) | 89280, 17:07:36 (0169 / 0202) | 89280, 17:07:36 (0211 / 0243) |

WT's timer was due under two conditions, one per kind of case:

- **R1 and U1 (both R1 runs, and U1 run 1).** The timer fell inside the unavailable span.
- **B1.** The timer fell between the backup's last command (0178 ended 17:23:45.689; 0220 ended 17:31:53.017) and the
  restore's first (0185 at 17:24:47.626; 0227 at 17:32:55.834). So it fired while the original Service still served,
  before its stop, as the card's B1 setup asks. It did not fall inside B1's unavailable span.

In the counted runs, every load reading was at or below 15, and no sleep was seen.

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
- **U1, upgrade.** For the binary swap, the same as R1: 12.5 s here, and a second attempt in its one run. The schema
  steps ran before U1's workflows existed. So the spike measured no downtime from them, and observed nothing about what a
  migration does to workflows in flight.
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

The restore speeds measured here, 3.8 s against 5.2 s unavailable, do not decide it. The backups that produced them were
small: a 5328298-byte compressed base archive (0220), and dumps of 67825 and 44321 bytes (0178). No database size was
read. That is judgment.

**Hosting: the mini can host the Service for E3, on two conditions.** A restart, or an upgrade's binary swap, costs
seconds there and kept every workflow. A schema migration with workflows present was not measured. Running the Service alongside the self-hosted runner's jobs was not measured: every case here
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
  holds every command except those noted. The sources are in `docs/spikes/temporal-service-on-the-mini/source/`, and the masked outputs are bundled by entry number into four files:
  `docs/spikes/temporal-service-on-the-mini/captures-0000-0099.txt`, `docs/spikes/temporal-service-on-the-mini/captures-0100-0199.txt`,
  `docs/spikes/temporal-service-on-the-mini/captures-0200-0299.txt` and `docs/spikes/temporal-service-on-the-mini/captures-0300-0399.txt`.
  Each section of a bundle is one original capture, under a header giving its file name (`<entry>-<host>-<id>.txt`),
  its byte count and its sha256, followed by exactly those bytes. "Capture NNNN" in this report names entry NNNN's section.
  The bundling keeps the pull request under the forge's 300-file diff limit.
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
| R1 run 2 | Abandoned at its last reading: laptop load 29.34 at 17:16:03Z. Everything else in it ran, and its figures are in the cases table | p7 |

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
- **Earlier versions of scripts were not kept.** `docs/spikes/temporal-service-on-the-mini/source/` holds each script as
  it last ran. Every earlier version that ran, and the entries it ran in:

  | Script | Earlier version, and the entries it ran in | What changed, and from which entry |
  |---|---|---|
  | `rec` | v1: 0002 to 0020. v2: 0022 to 0028. v3: 0029 to 0051. v4: 0052 to 0080 | Process-record ingestion and PostgreSQL's environment on the mini, from 0022. The `mini-raw` mode and the plain `mini` host label, from 0029. `TZ=UTC` on both hosts, from 0052. The SSH alias passed to the laptop-side mask, from 0081. Entry 0001 did not run through `rec`: it ran directly, and its record line was written by hand with the time `date -u` printed |
  | `mask` (laptop, and its copy on the mini) | v1: 0002 to 0014, with the alias placeholder `<mini-ssh>`. v2: 0015 to 0041 on the laptop, and on the mini from its copy at 0034 to 0041 | The alias placeholder `<host>`, from 0015. The mini mode taken from the `mini` label, from 0042 (defect 1). The alias's resolved host name masked, from 0081 on the laptop and from 0089 on the mini (defect 2) |
  | `outside-check` | v1: 0022, checking `~/.npm/_cacache` and printing "N matching". v2: 0023, an edit that broke its syntax, so it printed only the error | The changed-since counts and the `~/.npm`, `~/.pgpass` and `~/.psql_history` paths, from 0024 |
  | `make-certs` | v1: 0017. v2: 0057 | Named-curve keys, from 0057. SHA-256 signatures, from 0065 |
  | `spawn` | v1: 0060 | Its own session for the process and its masking process, from 0061 |
  | `case` | v1: 0100 and 0104. v2: 0134 to 0207 | Stand-in run lengths of 150 s and 360 s, from 0134. U1's load readings before the schema step, from 0248 |
  | `ci-jobs-span` | v1: 0129, which failed. v2: 0132 | Skipped jobs that never had a runner left out, from 0159 |
  | `lstop` | v1: 0084, which matched the worker's self-record line and so refused to signal | Matching on the launcher's line only, from 0085 |
  | `docs/spikes/temporal-service-on-the-mini/source/mini/run-temporal.sh` (mini) | v1: 0055 | `TZ=UTC`, from its copy at 0052, first run at 0059 |
  | `docs/spikes/temporal-service-on-the-mini/source/app/worker.js` | v1: worker 81397, started at 0070 | Closing its connection and exiting after `run()` returns, from worker 89280 at 0095 |
  | `docs/spikes/temporal-service-on-the-mini/source/app/common.js`, `docs/spikes/temporal-service-on-the-mini/source/app/activities.js`, `docs/spikes/temporal-service-on-the-mini/source/app/standin.js` | v1: loaded once, without running an activity, by 0020 | Logs written into the archive, before their first run at 0069 |

  `setup` and every other script ran in a single version.

  The earlier texts cannot be produced after the fact, so this is an unrecoverable gap, listed under the standing rule at
  [1453#7087640218](https://github.com/williacj/rigger/issues/1453#issuecomment-7087640218). Its effect on evidence: for
  each entry above, the command record holds the command but not the text of the script version it ran.
- **Commands outside the recorder.** Besides the noted entries (0010, 0021, 0028, 0030, 0294 and 0303), the spike ran
  these laptop commands outside the recorder, without a record of their exact text or time. None ran on the mini or
  connected to it. This is an unrecoverable gap under the same standing rule.
  - **Before entry 0001.** Reads of this worktree (`ls`, `git status`, `grep`, `sed`, `wc`), and forge reads of the cards
    and comments.
  - **Tests of the spike's own helpers.**
    - bin/mask on sample lines, four times.
    - bin/utcnow, bin/t and bin/probe-span on a scratch file.
    - A `perl` clock test.
    - bin/state twice: once refused for permissions, and once printing the laptop's load.
    - `bash -n` syntax checks.
  - **Reads of local tools and files.**
    - `which jq python3`, `python3 --version`, `which temporal node`, `node --version`, and the CLI's `--help` (noted as
      0021).
    - Reads of the downloaded Temporal source with `sed` and `grep`, and of the fetched upgrade page.
    - `ssh -G` of the alias, which reads the local SSH configuration only.
  - **Lookups of the spike's own processes.** `ps` of the tunnel loop 18567 and its SSH 18605, after the task that started
    them was stopped.
  - **Waits.** Background loops of bin/ci-check, which are forge reads; the first is noted as 0030. `sysctl -n
    vm.loadavg` loops before commit retries.
  - **After the window.**
    - Reads of the archive and the published set with `cat`, `grep`, `awk` and `jq`.
    - The scripts that built the published set.
    - `npm ci`, `npm test` through the suite slot, `git` and `gh pr` commands, and `shasum` checks.
- **Process-record lines written late, or not written.**
  - **Exit lines.** The exit lines for the two failed Service starts (96423 and 96495) were written after later mini
    entries, at their first look.
  - **The probe's self-record.** Probe 81264's self-record (start 17:04:30.766) was written at 17:04:31.002, after entry
    0070 began at 17:04:30.970. Its launcher's line, written at 17:04:30.866 during entry 0069, was on time.
  - **The tunnel loop.** The tunnel loop's start (18567) was printed at spawn (capture 0060), but entered by hand before
    entry 0061, because 0060's recorder was stopped.
  - **`spawn`'s masking processes.** For each process `spawn` started (the tunnel loops, the probes, the workers and the
    laptop's `caffeinate`), `spawn` also started a long-running masking process through process substitution, which wrote
    that process's output into its log. None of these masking processes is in the process record.
  - **PostgreSQL's children.** The PostgreSQL server's own children, forked by the postmaster, are counted at each start
    ("postmaster children now: 5") but not recorded one by one.
  - **The SSH forward's remote side.** It was started by `sshd` on the mini and is not recorded.

  These cannot be recorded after the fact, so this is an unrecoverable gap under the same standing rule. The process
  record's claim covers the lines it holds. It does not cover these.

## Items moved, and one item's gap

- **Moved to #1552.** Under the owner's ruling at
  [1463#7295556268](https://github.com/williacj/rigger/issues/1463#issuecomment-7295556268), eight acceptance items moved
  to #1552, unchanged in wording. #1463's acceptance is now 39 items, and the item numbers in this report are that list's.
  The eight items cover:
  - the authenticated restart's command;
  - the daemons booted out at each window's end;
  - the six P1 items: reboot to first answer, no command during the reboot, the console reading, the links for each
    reboot, the cell's result, and what started each process.

  What did not run in this window: no reboot, no authenticated restart, no launchd daemon and no administrator step,
  because the owner approved none in this run
  ([1463#7279476888](https://github.com/williacj/rigger/issues/1463#issuecomment-7279476888)). P1 and the launchd
  daemons are #1552's to measure.
- **WA's history in B1, a gap by the card's design.** The item asks that the export immediately before the stop end at a
  higher event id than the one after the backup. In both B1 runs WA's last event id is 5 in all three exports. Temporal
  writes no history event for an activity in flight: heartbeats are not events, and `ActivityTaskStarted` is written
  when the attempt closes. WT meets it in both runs (5, 5, 10).

## Private items

| Id | Acceptance items it supports |
|---|---|
| p1 | 4 |
| p2 | 4 |
| p3 | 5, 34 |
| p4 | none; setup |
| p5 | none (entry 0096 supersedes it for item 7) |
| p6 | 29 |
| p7 | 10, 11, 20, 21, 22, 29 |
| p8 | 32 |

No file in the archive was found to be an agent session's transcript or log, so rule 7 set none aside.
