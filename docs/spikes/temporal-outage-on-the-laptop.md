ABOUTME: Spike findings for card #1536: on the laptop, what a Temporal worker, a heartbeating supervisor activity and
a stand-in agent do through an outage of the Service, with two activity workers standing in for two hosts.

# A worker, its supervisor and a stand-in agent through an outage of the Service

[#1894](https://github.com/williacj/rigger/issues/1894) replaced the laptop's home path in this
report and its evidence, and a digest, byte count or statement of exactness here describes the files as they
stood at `f47f4d5f628b681169dadb9d9188942908331309`.

## The answer

**A worker cut off from the Service is not told that its activity timed out, with one exception.**

- **A killed Service (O1) or a refused path (O2r):** no cancellation or timeout reached the supervisor before the
  outage ended, in any run.
- **A path held open that passes nothing (O2b):** the SDK core's own local heartbeat timer cancelled the activity
  with `TIMED_OUT`, 21.6 s to 24.0 s after the outage began. That is a local inference, not news from the Service,
  and it arrived after the Service had already timed the attempt out.
- **Once the path came back:** the Service answered the stale attempt's first heartbeat with gRPC status 5
  (`invalid activityID or activity already timed out or invoking workflow is completed`). The SDK then cancelled
  it with `NOT_FOUND`.

**The worker survived every outage the spike made.** A killed Service, a refused path and a held path each lasted
60 min. After each, the same worker process ran a new activity from its queue without being restarted. The probe
completed 0.023 s to 0.855 s after it was started.

**A second attempt ran beside the first.** This happened whenever the outage outlasted the heartbeat timeout and
the first attempt's stand-in was still running:

- Routed to the other queue, the second attempt started at once.
- On the same queue, it started as soon as worker A's path came back, in a race the stale attempt sometimes lost.
- It also happened with no outage at all (N2), and after the worker was stalled (T1).

**The supervisor's self-end works, at a bound that is too late.** With no confirmed contact for more than H, it
ended its stand-in 20.0 s to 20.2 s after the last confirmed contact in every long run that had self-end on. But
the last confirmed contact can trail the last heartbeat the Service recorded by up to the heartbeat throttle. So
with the move routing, the second attempt's stand-in started up to 3.0 s before the first stand-in was gone.

**A reap of recorded leftovers at worker start ended what survived `kill -9`,** before the fresh worker's first
poll of its queue.

**I recommend** a supervisor whose lost-contact bound sits well inside the heartbeat timeout, with an explicit
heartbeat throttle; the bound is under "Recommendation". It narrows the overlap but cannot close it, and T1 shows
why. The fence that #1474 designs is still needed. "What would reverse this" follows the recommendation.

This report hands over evidence. It changes no code, requirement, recorded decision or `ARCHITECTURE.md` section.
The throwaway work lived in the spike's gitignored working directory in the maker's worktree. None of
it is in this pull request, except the published copies of its source texts.

## What ran

| Thing | What it was |
|---|---|
| Host | The laptop. Every process ran on it, and every connection stayed on its loopback |
| The Service | `temporal server start-dev --ip 127.0.0.1 --port 17233 --http-port 17243 --metrics-port 17244 --headless --db-filename <spike>/state/rgr1536-service.db --namespace rgr1536 --log-level warn`, kept up across runs except where O1 killed and restarted it on the same file |
| Worker W | Polled the workflow queue `rgr1536-wf`, directly on 127.0.0.1:17233 |
| Worker A | Polled activity queue `rgr1536-A` through the relay on 127.0.0.1:17250. At start it reaped recorded stand-ins still alive |
| Worker B | Polled activity queue `rgr1536-B`, directly |
| The relay | A TCP layer on 17250 that cuts (O2r) or holds (O2b) worker A's connections, in front of an HTTP/2 layer on 17251. The HTTP/2 layer forwards every gRPC call to the Service and records the call, its gRPC status and message, the heartbeat marker in the gzip-decoded request, and the decoded `cancel_requested` of each heartbeat answer. Under O1 it closes worker A's connection when the Service closes its upstream one |
| Workflow `card` | Runs one supervisor activity on queue A, routed **same** (the Service's default retry policy) or **move** (one attempt, then a new supervisor on queue B on a heartbeat timeout). On a `cancel` signal it cancels that activity's scope with `WAIT_CANCELLATION_COMPLETED` and schedules nothing more |
| Supervisor activity | Starts one stand-in and records it for the reap. Calls `heartbeat()` every 1 s and checks contact with `getSystemInfo` on its own worker's connection every 2 s. On any cancellation the SDK delivers, it ends its stand-in and then throws. With self-end on, it ends its stand-in after more than H without confirmed contact and keeps heartbeating |
| Stand-in | A Node process that writes its own process-record entry and then one timed line a second to its own log, for 2 h 5 min unless ended. It writes nothing else and starts no process |
| Driver | One run of one cell. Every step is its own command-record entry: pre-run checks, fresh relay and workers, the workflow, the outage and its end, the last reading, and teardown |

The run tag `rgr1536` is in the argv of every process that outlived its command. The workflows ran in the spike's
own namespace, `rgr1536`. Each workflow's id is `rgr1536-<run>`.

## Hosts and versions

Each value is quoted from command-record entry 1783 (`docs/spikes/temporal-outage-on-the-laptop/bundles/outputs-1723-1810.txt`, member outputs/1783.txt).

| What | Value |
|---|---|
| Host | the laptop |
| macOS | `ProductVersion: 27.2.1`, `BuildVersion: 26B131` |
| Architecture | `arm64` |
| Node | `v26.13.0` (npm `11.20.0`) |
| Temporal command-line tool | `temporal version 1.10.1 (Server 1.32.2, UI 2.56.4)` |
| Development Service | `"serverVersion": "1.32.2"`, from `temporal operator cluster system` against the running Service |
| `@temporalio/*` | activity, client, common, core-bridge, nexus, proto, worker and workflow, all `@1.27.0` |
| Rigger commit | the worktree was made from origin/main at `4330b4f2` |

### The Service listens on loopback only

Two socket reads were each filtered to the running Service's recorded pid, one at the start and one at the end.
Entry 0015 read pid 10320 (full output private item P36; data lines under "Socket reads, quoted without their header line"). Entry 1784 read
pid 67651, the Service the last restart made (the same).
In entry 1784, every `LISTEN` socket is on 127.0.0.1:

```text
temporal 67651 cjwilliams    7u  IPv4 0xdd39c0656835acea      0t0  TCP 127.0.0.1:17244 (LISTEN)
temporal 67651 cjwilliams    8u  IPv4 0x6d07b231ab34c0df      0t0  TCP 127.0.0.1:58040 (LISTEN)
temporal 67651 cjwilliams    9u  IPv4 0xc5d9b9536e6e20e0      0t0  TCP 127.0.0.1:58041 (LISTEN)
temporal 67651 cjwilliams   10u  IPv4 0x7272de049920ca1b      0t0  TCP 127.0.0.1:17233 (LISTEN)
temporal 67651 cjwilliams   11u  IPv4  0xfa28e8e472b0c33      0t0  TCP 127.0.0.1:17243 (LISTEN)
temporal 67651 cjwilliams   12u  IPv4 0xebb969a7cebec1f0      0t0  TCP 127.0.0.1:58042 (LISTEN)
```

Every other line of both reads is an `ESTABLISHED` connection between two 127.0.0.1 ports. The frontend port is
17233, not 7233.

## How it was measured

The choices were posted on the card before the first counted run, at
[1536#issuecomment-7268077473](https://github.com/williacj/rigger/issues/1536#issuecomment-7268077473), at
03:39:05Z. The first counted run's driver entry, 0256, started at 03:39:13.411Z. Each source file is cited as
`file@<12 hex of sha256>`. Each version a command ran is in
`docs/spikes/temporal-outage-on-the-laptop/bundles/source-versions.txt`, and the command record names the version at
the first entry that ran it.

### The supervisor's timing

| Setting | Value | Set by |
|---|---|---|
| `heartbeat()` interval | 1 s | `common.mjs@c7e054745ccf`, line 30 |
| Heartbeat timeout H | 20 s | `common.mjs@c7e054745ccf`, line 31; on the activity at `workflows.mjs@f272acbd9db9`, line 10 |
| Worker A's and B's heartbeat throttle | 4 s, both max and default | `common.mjs@c7e054745ccf`, line 32; `worker.mjs@f3995310784a`, line 47 |
| Contact check | `getSystemInfo` on worker A's own connection, every 2 s, 2 s deadline. A success, or the task's arrival, is a confirmed contact | `common.mjs@c7e054745ccf`, lines 33 to 34; `activities.mjs@f0d53c73438b` |
| Self-end | more than H since the last confirmed contact, checked every 100 ms | `common.mjs@c7e054745ccf`, line 35; `activities.mjs@f0d53c73438b` |
| Other activity options | `startToCloseTimeout` 3 h, `WAIT_CANCELLATION_COMPLETED` | `workflows.mjs@f272acbd9db9`, line 10 |

### Spans, outage points and last readings

| Choice | Value | Set by |
|---|---|---|
| Short span | 8 s intended. Measured from the recorded endpoints, the eight short outages (c03, c04, c31 to c36) lasted 8.374 s to 8.460 s, because the end command runs after the driver's wait. The time since the last recorded heartbeat at the outage's end was 9.348 s to 11.828 s, the largest in c04. That is under H = 20 s. The figures come from each run's `outageStart`, `outageEnd` and `alignment.lastRecordedHeartbeat` in `docs/spikes/temporal-outage-on-the-laptop/analysis.jsonl` | `run.mjs@346481e4fada`, line 77 |
| Long span | 70 s, more than 3 × H | the same line |
| V span | until worker A's process exits or 60 min pass, polled every 1 s | `run.mjs@346481e4fada`, lines 183 to 190 |
| Last reading | 40 s after the outage's end. For N1 and N2, 10 s after the receipt. For K1, 10 s after the retry's stand-in starts | `run.mjs@346481e4fada` |
| O1 start | the checked `SIGKILL` of the Service's recorded pid, at the time the signal tool logs just after `kill()` | `sig.mjs@2d2fae0ad342` |
| O1 end | the restarted Service's process start, its keeper's spawn time. The first `SERVING` health answer is given beside it as "ready". See the listed changes | `launch.mjs@9fc92e07991c` |
| O2r and O2b start and end | the relay's own `cut` and `restore` lines, after `SIGUSR1` or `SIGUSR2`, and after `SIGHUP` | `relay.mjs@8d0a7df889c6` |
| T start and end | the checked `SIGSTOP` of worker A's recorded pid, then its stand-in's. Then the `SIGCONT` of worker A, then its stand-in's | `run.mjs@346481e4fada` |
| The relay under O1 | **passes the Service's closure on to worker A**: when its upstream HTTP/2 session closes, it closes worker A's | `relay.mjs@8d0a7df889c6`, line 97 |
| Alignment, "after" | the driver aims 0.6 s after a recorded heartbeat. A run counts only if the outage starts 0 to 2 s after one | `run.mjs@346481e4fada`; `batch.mjs@ae069e955092` |
| Alignment, "before" | the driver aims 1 s before the next expected heartbeat: the last plus the median gap. A run counts only if the outage starts in the 2 s before that | the same |
| Poll intervals | the driver reads logs every 100 ms. K1's describe runs every 2 s | `run.mjs@346481e4fada` |

### Clocks and resolution

- **UTC wall times** are each writer's `Date.now()`, to the ms, on the laptop's one clock: the recorder, relay,
  workers, supervisors, stand-ins and driver.
- **Service event times** are history `eventTime`s, to the µs.
- **Process start times** are `ps -o lstart`, to the second. A pid and its start time together name a process.
- **A run's span** is read on `CLOCK_REALTIME` and on `CLOCK_UPTIME_RAW` before the run and at its last reading.
  `CLOCK_UPTIME_RAW` does not advance in sleep. Entry 0010 shows it trailing `CLOCK_MONOTONIC_RAW` by about
  88 000 s, the laptop's sleep since boot.
- **A stand-in is gone** at its parent supervisor's `exit` event. An orphan is gone at the first read that does
  not find its pid with its recorded start.
- **"Recorded heartbeat"** means the relay's line for a `RecordActivityTaskHeartbeat` of attempt 1 that the Service
  answered with status 0.

### Counting rules and counts

A counted run needed all of these. The rules are in `run.mjs@346481e4fada` and `batch.mjs@ae069e955092`.

- the suite-slot lock absent;
- a describe of every earlier workflow showing it closed;
- every earlier recorded process other than the Service gone;
- a one-minute load at or below 15, read before the run and after its last reading;
- clock spans within 1 s of each other;
- no recorded process of the run alive after teardown;
- for S1, S2, S3, C1, L8 and L12, the alignment window.

The counted-run count set before the runs was two runs for each of S1, S2, S3, C1, L8 and L12, one "after" and one
"before", and one run for every other cell. All 30 were counted. A run that failed a rule was repeated, and its
full output is a private item.

### Changes after the first counted run

1. **Worker A's socket read before each O2r and O2b outage was missing from the driver.** The plan had it, the code
   did not, and runs c05 to c11 and c16 to c25 ran without it. The read was added at `run.mjs@7f9f32fc1476`, which
   first ran at entry 1171 (c29). Every O2r and O2b run before that was repeated as c31 to c47, and the earlier ones
   are not counted (private items P13 to P29). V2 and V3 had the read from the start.
2. **O1's end point.** I set it first as the restarted Service's first `SERVING` health answer. But that answer's
   time is the end of its recorder entry, which includes the command-line tool's and the recorder's latency. In
   c15, worker A's own first answer arrived 0.04 s before it. For "before the outage ended" and "time from the
   outage's end", O1's end is therefore the restarted Service's process start, and the health answer is given
   beside it. Both times are in each run's summary.json.
3. **Scripts that read the runs after the fact:** analyze.mjs, tables.py, publish.py, withdraw.py,
   idcheck.sh, leftover.mjs and headers.py. None changes what a run did. The repeat's plan was added to
   `batch.mjs@a933114cc3fb`.

## The runs

Every figure in these tables comes from the published logs of the run it sits beside, in
`docs/spikes/temporal-outage-on-the-laptop/bundles/run-<run>.txt` (V1 and V2 span several numbered parts). Each log was written by a process whose launch entry and pid
are in that run's summary.json and in the process record. The figures were derived by analyze.mjs into
[`docs/spikes/temporal-outage-on-the-laptop/analysis.jsonl`](temporal-outage-on-the-laptop/analysis.jsonl).

### Run index

| Run | Cell | Alignment | Driver entry | Workflow start entry | Outage start entry | Outage end entry | Cancel entry | Kill entry |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c01 | N1 |  | 0256 | 0267 |  |  | 0268 |  |
| c02 | N2 |  | 0283 | 0294 |  |  |  |  |
| c03 | S1 | after | 0311 | 0323 | 0324 | 0325, ready 0326 |  |  |
| c04 | S1 | before | 0343 | 0354 | 0355 | 0356, ready 0357 |  |  |
| c31 | S2 | after | 1239 | 1250 | 1253 | 1256 |  |  |
| c32 | S2 | before | 1272 | 1283 | 1285 | 1288 |  |  |
| c33 | S3 | after | 1304 | 1315 | 1317 | 1320 |  |  |
| c34 | S3 | before | 1336 | 1347 | 1349 | 1352 |  |  |
| c35 | C1 | after | 1368 | 1379 | 1381 | 1385 | 1384 |  |
| c36 | C1 | before | 1400 | 1411 | 1413 | 1417 | 1416 |  |
| c37 | C2 |  | 1432 | 1443 | 1445 | 1449 | 1448 |  |
| c12 | L1 |  | 0592 | 0603 | 0604 | 0605, ready 0606 |  |  |
| c13 | L2 |  | 0623 | 0634 | 0635 | 0636, ready 0637 |  |  |
| c14 | L3 |  | 0654 | 0665 | 0666 | 0667, ready 0668 |  |  |
| c15 | L4 |  | 0685 | 0696 | 0697 | 0698, ready 0699 |  |  |
| c38 | L5 |  | 1464 | 1475 | 1477 | 1480 |  |  |
| c39 | L6 |  | 1496 | 1507 | 1509 | 1512 |  |  |
| c40 | L7 |  | 1528 | 1539 | 1541 | 1544 |  |  |
| c41 | L8 | after | 1560 | 1571 | 1573 | 1576 |  |  |
| c42 | L8 | before | 1592 | 1603 | 1605 | 1608 |  |  |
| c43 | L9 |  | 1624 | 1635 | 1637 | 1640 |  |  |
| c44 | L10 |  | 1656 | 1667 | 1669 | 1672 |  |  |
| c45 | L11 |  | 1688 | 1699 | 1701 | 1704 |  |  |
| c46 | L12 | after | 1720 | 1731 | 1733 | 1736 |  |  |
| c47 | L12 | before | 1752 | 1763 | 1765 | 1768 |  |  |
| c26 | T1 |  | 1068 | 1079 | 1080, 1081 | 1082 |  |  |
| c27 | K1 |  | 1099 | 1110 |  |  |  | 1111 |
| c28 | V1 |  | 1136 | 1147 | 1148 | 1152, ready 1153 |  |  |
| c29 | V2 |  | 1171 | 1182 | 1184 | 1188 |  |  |
| c30 | V3 |  | 1205 | 1216 | 1218 | 1221 |  |  |

### Pre-run and counting evidence

| Run | Cell | Describe of every earlier workflow | Earlier processes gone | Load before (entry: value) | Load after (entry: value) | Clock spans (entries: wall / uptime-raw, difference) |
| --- | --- | --- | --- | --- | --- | --- |
| c01 | N1 | 0258: `workflows=10 running=0` | 0259: `listed=78 alive=0` | 0262: 4.37 | 0270: 4.37 | 0261, 0269: 16.417 s / 16.417 s, 0.0001 s |
| c02 | N2 | 0285: `workflows=11 running=0` | 0286: `listed=87 alive=0` | 0289: 4.62 | 0297: 5.27 | 0288, 0296: 47.460 s / 47.460 s, 0.0002 s |
| c03 | S1 | 0313: `workflows=12 running=0` | 0314: `listed=97 alive=0` | 0317: 4.7 | 0329: 3.89 | 0316, 0328: 66.989 s / 66.988 s, 0.0009 s |
| c04 | S1 | 0345: `workflows=13 running=0` | 0346: `listed=106 alive=0` | 0349: 4.29 | 0360: 4.36 | 0348, 0359: 69.257 s / 69.257 s, 0.0003 s |
| c31 | S2 | 1241: `workflows=64 running=0` | 1242: `listed=380 alive=0` | 1245: 3.48 | 1258: 2.33 | 1244, 1257: 65.882 s / 65.882 s, -0.0001 s |
| c32 | S2 | 1274: `workflows=66 running=0` | 1275: `listed=389 alive=0` | 1278: 2.68 | 1290: 2.32 | 1277, 1289: 68.258 s / 68.258 s, -0.0001 s |
| c33 | S3 | 1306: `workflows=68 running=0` | 1307: `listed=398 alive=0` | 1310: 2.34 | 1322: 2.08 | 1309, 1321: 65.723 s / 65.723 s, -0.0001 s |
| c34 | S3 | 1338: `workflows=70 running=0` | 1339: `listed=407 alive=0` | 1342: 2.23 | 1354: 1.95 | 1341, 1353: 68.160 s / 68.160 s, -0.0001 s |
| c35 | C1 | 1370: `workflows=72 running=0` | 1371: `listed=416 alive=0` | 1374: 2.47 | 1387: 2.05 | 1373, 1386: 65.787 s / 65.787 s, -0.0001 s |
| c36 | C1 | 1402: `workflows=74 running=0` | 1403: `listed=425 alive=0` | 1406: 2.04 | 1419: 3.1 | 1405, 1418: 68.153 s / 68.153 s, -0.0001 s |
| c37 | C2 | 1434: `workflows=76 running=0` | 1435: `listed=434 alive=0` | 1438: 2.85 | 1451: 2.44 | 1437, 1450: 127.822 s / 127.822 s, -0.0001 s |
| c12 | L1 | 0594: `workflows=28 running=0` | 0595: `listed=178 alive=0` | 0598: 2.32 | 0609: 2.55 | 0597, 0608: 128.424 s / 128.424 s, 0.0006 s |
| c13 | L2 | 0625: `workflows=29 running=0` | 0626: `listed=188 alive=0` | 0629: 2.58 | 0640: 2.51 | 0628, 0639: 128.399 s / 128.398 s, 0.0011 s |
| c14 | L3 | 0656: `workflows=30 running=0` | 0657: `listed=198 alive=0` | 0660: 2.85 | 0671: 2.96 | 0659, 0670: 128.539 s / 128.539 s, 0.0007 s |
| c15 | L4 | 0687: `workflows=31 running=0` | 0688: `listed=208 alive=0` | 0691: 3.29 | 0702: 2.22 | 0690, 0701: 128.512 s / 128.511 s, 0.0006 s |
| c38 | L5 | 1466: `workflows=78 running=0` | 1467: `listed=443 alive=0` | 1470: 2.53 | 1482: 2.87 | 1469, 1481: 127.732 s / 127.732 s, -0.0001 s |
| c39 | L6 | 1498: `workflows=80 running=0` | 1499: `listed=453 alive=0` | 1502: 2.98 | 1514: 1.83 | 1501, 1513: 127.850 s / 127.851 s, -0.0006 s |
| c40 | L7 | 1530: `workflows=82 running=0` | 1531: `listed=463 alive=0` | 1534: 2.1 | 1546: 2.36 | 1533, 1545: 127.847 s / 127.847 s, -0.0001 s |
| c41 | L8 | 1562: `workflows=84 running=0` | 1563: `listed=473 alive=0` | 1566: 2.23 | 1578: 2.37 | 1565, 1577: 127.880 s / 127.880 s, -0.0001 s |
| c42 | L8 | 1594: `workflows=86 running=0` | 1595: `listed=483 alive=0` | 1598: 2.69 | 1610: 2.44 | 1597, 1609: 130.257 s / 130.258 s, -0.0001 s |
| c43 | L9 | 1626: `workflows=88 running=0` | 1627: `listed=493 alive=0` | 1630: 3.14 | 1642: 2.95 | 1629, 1641: 127.896 s / 127.896 s, -0.0001 s |
| c44 | L10 | 1658: `workflows=90 running=0` | 1659: `listed=503 alive=0` | 1662: 2.81 | 1674: 2.5 | 1661, 1673: 127.891 s / 127.891 s, -0.0001 s |
| c45 | L11 | 1690: `workflows=92 running=0` | 1691: `listed=513 alive=0` | 1694: 2.62 | 1706: 3.14 | 1693, 1705: 127.910 s / 127.910 s, -0.0001 s |
| c46 | L12 | 1722: `workflows=94 running=0` | 1723: `listed=523 alive=0` | 1726: 3.35 | 1738: 2.35 | 1725, 1737: 127.903 s / 127.903 s, 0.0003 s |
| c47 | L12 | 1754: `workflows=96 running=0` | 1755: `listed=533 alive=0` | 1758: 2.45 | 1770: 2.92 | 1757, 1769: 130.222 s / 130.222 s, -0.0001 s |
| c26 | T1 | 1070: `workflows=54 running=0` | 1071: `listed=328 alive=0` | 1074: 2.78 | 1085: 2.38 | 1073, 1084: 128.136 s / 128.136 s, -0.0003 s |
| c27 | K1 | 1101: `workflows=55 running=0` | 1102: `listed=338 alive=0` | 1105: 2.4 | 1122: 2.29 | 1104, 1121: 40.276 s / 40.276 s, 0.0002 s |
| c28 | V1 | 1138: `workflows=56 running=0` | 1139: `listed=350 alive=0` | 1142: 2.63 | 1157: 2.5 | 1141, 1156: 3660.299 s / 3660.293 s, 0.0068 s |
| c29 | V2 | 1173: `workflows=58 running=0` | 1174: `listed=360 alive=0` | 1177: 2.86 | 1191: 2.12 | 1176, 1190: 3658.331 s / 3658.337 s, -0.0060 s |
| c30 | V3 | 1207: `workflows=61 running=0` | 1208: `listed=370 alive=0` | 1211: 3.15 | 1224: 2.29 | 1210, 1223: 3659.267 s / 3659.274 s, -0.0074 s |

### N1 and N2, the positive controls

| Run | Cell | Reason the SDK gave | Cancellation details | Received | Measured time to receipt |
| --- | --- | --- | --- | --- | --- |
| c01 | N1 | `CANCELLED` | cancelRequested | 03:39:31.452 | 2.495 s from the cancel signal's send |
| c02 | N2 | `TIMED_OUT` | notFound, timedOut | 03:40:16.782 | 27.005 s from the last `heartbeat()` call (03:39:49.777); 29.006 s from the last recorded heartbeat (03:39:47.776) |

### Outage runs: what reached the supervisor during and after the outage

| Run | Cell | Outage | Start | End | Start after last recorded heartbeat | Cancellation or timeout before the end | First answer to attempt 1 after the end |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c03 | S1 | O1 | 03:41:10.363 | 03:41:18.823 | 0.974 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=false, 0.321 s after the end (relay call 59) |
| c04 | S1 | O1 | 03:42:29.949 | 03:42:38.402 | 3.375 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=false, 1.342 s after the end (relay call 62) |
| c31 | S2 | O2r | 07:37:56.645 | 07:38:05.032 | 0.961 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=false, 0.661 s after the end (relay call 19) |
| c32 | S2 | O2r | 07:39:16.059 | 07:39:24.444 | 3.368 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=false, 1.504 s after the end (relay call 23) |
| c33 | S3 | O2b | 07:40:30.369 | 07:40:38.754 | 0.981 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=false, 0.003 s after the end (relay call 20) |
| c34 | S3 | O2b | 07:41:49.152 | 07:41:57.526 | 3.404 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=false, 0.003 s after the end (relay call 21) |
| c35 | C1 | O2r | 07:43:05.580 | 07:43:13.966 | 1.001 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=true, 3.245 s after the end (relay call 23) |
| c36 | C1 | O2r | 07:44:21.920 | 07:44:30.308 | 3.387 s | none | `RecordActivityTaskHeartbeat` status 0, cancel_requested=true, 1.036 s after the end (relay call 21) |
| c37 | C2 | O2r | 07:45:35.981 | 07:46:46.368 | 0.992 s | none | `RecordActivityTaskHeartbeat` status 5 `workflow execution already completed`, 0.384 s after the end (relay call 20) |
| c12 | L1 | O1 | 03:53:42.362 | 03:54:52.808 | 0.953 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 2.054 s after the end (relay call 232) |
| c13 | L2 | O1 | 03:56:02.436 | 03:57:12.879 | 0.952 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 0.944 s after the end (relay call 233) |
| c14 | L3 | O1 | 03:58:21.987 | 03:59:32.449 | 0.977 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 1.243 s after the end (relay call 237) |
| c15 | L4 | O1 | 04:00:40.247 | 04:01:50.692 | 0.980 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 0.172 s after the end (relay call 232) |
| c38 | L5 | O2r | 07:47:51.901 | 07:49:02.289 | 0.994 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 1.222 s after the end (relay call 20) |
| c39 | L6 | O2r | 07:50:09.466 | 07:51:19.854 | 0.992 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 0.024 s after the end (relay call 20) |
| c40 | L7 | O2r | 07:52:30.119 | 07:53:40.510 | 0.994 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 0.666 s after the end (relay call 21) |
| c41 | L8 | O2r | 07:54:49.767 | 07:56:00.166 | 0.999 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 2.108 s after the end (relay call 23) |
| c42 | L8 | O2r | 07:57:12.855 | 07:58:23.248 | 3.393 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 0.336 s after the end (relay call 21) |
| c43 | L9 | O2b | 07:59:31.021 | 08:00:41.422 | 0.996 s | `TIMED_OUT` (notFound, timedOut), 24.012 s after the start | none: attempt 1 made no call the Service answered after the end |
| c44 | L10 | O2b | 08:01:50.745 | 08:03:01.137 | 1.002 s | `TIMED_OUT` (notFound, timedOut), 24.006 s after the start | none: attempt 1 made no call the Service answered after the end |
| c45 | L11 | O2b | 08:04:07.414 | 08:05:17.807 | 1.001 s | `TIMED_OUT` (notFound, timedOut), 24.007 s after the start | none: attempt 1 made no call the Service answered after the end |
| c46 | L12 | O2b | 08:06:27.173 | 08:07:37.564 | 0.991 s | `TIMED_OUT` (notFound, timedOut), 24.018 s after the start | none: attempt 1 made no call the Service answered after the end |
| c47 | L12 | O2b | 08:08:46.225 | 08:09:56.618 | 3.399 s | `TIMED_OUT` (notFound, timedOut), 21.610 s after the start | none: attempt 1 made no call the Service answered after the end |
| c26 | T1 | T | 04:31:06.748 | 04:32:17.125 | 0.972 s | none | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already timed out or invoking workflow is completed`, 0.002 s after the end (relay call 21) |

### Cancellation inside an O2r outage (C1, C2)

| Run | Cell | Reason received | Request to receipt | Before the outage ended |
| --- | --- | --- | --- | --- |
| c35 | C1 | `CANCELLED` (cancelRequested) | 8.928 s | no |
| c36 | C1 | `CANCELLED` (cancelRequested) | 6.717 s | no |
| c37 | C2 | `NOT_FOUND` (notFound) | 68.063 s | no |

### A second attempt beside the first (L1 to L12, T1, and N2 and K1 for comparison)

| Run | Cell | First stand-in: workflow, run id, pid, start | Second stand-in: queue, attempt, pid, start | Second started while the first was alive | Together for, or margin | First stand-in's last line after the second started | Attempt 1's calls after the second started, and the Service's answers |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c02 | N2 | rgr1536-c02, 01a22a89-7aab-7612-b3e7-e3aba74dd491, 82867, Mon Nov 30 03:39:42 2026 | A, 2, 85064, Mon Nov 30 03:40:12 2026 (started 03:40:12.884) | yes | 3.906 s | 03:40:15.809 (3 lines) | none |
| c12 | L1 | rgr1536-c12, 01a22a96-13c2-7138-8069-d8cc2e3872eb, 55718, Mon Nov 30 03:53:28 2026 | A, 2, 56526, Mon Nov 30 03:54:53 2026 (started 03:54:53.978) | yes | 0.913 s | 03:54:54.515 (1 lines) | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already t…`; `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already t…` |
| c13 | L2 | rgr1536-c13, 01a22a98-36ea-7105-94f0-303fff874f27, 60417, Mon Nov 30 03:55:48 2026 | B, 1, 61137, Mon Nov 30 03:57:21 2026 (started 03:57:21.245) | no | first gone 7.406 s before | none | none |
| c14 | L3 | rgr1536-c14, 01a22a9a-57f6-7153-8d0a-473f2ab1f3bf, 64972, Mon Nov 30 03:58:07 2026 | A, 2, 65964, Mon Nov 30 03:59:35 2026 (started 03:59:35.711) | no | first gone 55.667 s before | none | none |
| c15 | L4 | rgr1536-c15, 01a22a9c-7409-7a02-ad6b-8bedc38aa6bd, 69940, Mon Nov 30 04:00:26 2026 | B, 1, 71041, Mon Nov 30 04:01:58 2026 (started 04:01:58.450) | no | first gone 60.125 s before | none | none |
| c38 | L5 | rgr1536-c38, 01a22b6c-749e-7a5c-96c1-297f72d89ce2, 34703, Mon Nov 30 07:47:37 2026 | A, 2, 35546, Mon Nov 30 07:49:03 2026 (started 07:49:03.996) | no | first gone 0.438 s before | none | none |
| c39 | L6 | rgr1536-c39, 01a22b6e-8dfb-7dac-9394-bf00dbeadc2f, 39757, Mon Nov 30 07:49:55 2026 | B, 1, 40333, Mon Nov 30 07:50:28 2026 (started 07:50:28.610) | yes | 51.287 s | 07:51:19.590 (51 lines) | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already t…` |
| c40 | L7 | rgr1536-c40, 01a22b70-b365-783d-92a8-927b44549e67, 44811, Mon Nov 30 07:52:16 2026 | A, 2, 45599, Mon Nov 30 07:53:44 2026 (started 07:53:44.607) | no | first gone 54.402 s before | none | none |
| c41 | L8 | rgr1536-c41, 01a22b72-d4dd-7908-b5b0-1cac957330d6, 49856, Mon Nov 30 07:54:35 2026 | B, 1, 50449, Mon Nov 30 07:55:08 2026 (started 07:55:08.915) | yes | 0.918 s | 07:55:09.788 (1 lines) | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already t…`; `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already t…` |
| c42 | L8 | rgr1536-c42, 01a22b74-fa75-715f-855e-a315888aa006, 54926, Mon Nov 30 07:56:56 2026 | B, 1, 55512, Mon Nov 30 07:57:29 2026 (started 07:57:29.614) | yes | 2.990 s | 07:57:32.491 (3 lines) | `RecordActivityTaskHeartbeat` status 5 `invalid activityID or activity already t…` |
| c43 | L9 | rgr1536-c43, 01a22b77-1f87-75ef-b6e9-d2d83bbb313c, 60042, Mon Nov 30 07:59:16 2026 | A, 4, 60821, Mon Nov 30 08:00:41 2026 (started 08:00:41.513) | no | first gone 46.430 s before | none | none |
| c44 | L10 | rgr1536-c44, 01a22b79-4149-7e96-8e63-1de06b977876, 65114, Mon Nov 30 08:01:36 2026 | B, 1, 65721, Mon Nov 30 08:02:09 2026 (started 08:02:09.880) | yes | 4.924 s | 08:02:14.770 (5 lines) | `RecordActivityTaskHeartbeat` status None (no answer: the connection closed at the restore) |
| c45 | L11 | rgr1536-c45, 01a22b7b-572f-7d13-875b-f80f7b14001d, 70222, Mon Nov 30 08:03:53 2026 | A, 4, 71016, Mon Nov 30 08:05:17 2026 (started 08:05:17.899) | no | first gone 50.392 s before | none | none |
| c46 | L12 | rgr1536-c46, 01a22b7d-7927-7927-99b0-d8f7efe200ef, 75339, Mon Nov 30 08:06:13 2026 | B, 1, 75890, Mon Nov 30 08:06:46 2026 (started 08:06:46.318) | yes | 0.962 s | 08:06:47.200 (1 lines) | `RecordActivityTaskHeartbeat` status None (no answer: the connection closed at the restore) |
| c47 | L12 | rgr1536-c47, 01a22b7f-8eea-7052-a836-b16ccfabb91f, 80483, Mon Nov 30 08:08:29 2026 | B, 1, 81049, Mon Nov 30 08:09:02 2026 (started 08:09:02.961) | yes | 3.012 s | 08:09:05.851 (3 lines) | `RecordActivityTaskHeartbeat` status None (no answer: the connection closed at the restore) |
| c26 | T1 | rgr1536-c26, 01a22ab8-52d1-7ecd-b6c4-c0dd1958e82d, 30637, Mon Nov 30 04:30:52 2026 | A, 3, 31960, Mon Nov 30 04:32:17 2026 (started 04:32:17.399) | yes | 0.105 s | none | none |
| c27 | K1 | rgr1536-c27, 01a22aba-73d0-7d6d-be04-8bcfe81fa8bf, 36439, Mon Nov 30 04:33:12 2026 | A, 2, 38009, Mon Nov 30 04:33:39 2026 (started 04:33:39.156) | no | first gone 0.113 s before | none | none |

### Self-end (S1 to S3, the self-end-on L cells, T1)

| Run | Cell | Self-end fired | Last confirmed contact | Contact to stand-in gone | Gone before the second stand-in started |
| --- | --- | --- | --- | --- | --- |
| c03 | S1 | no | 03:41:08.386 | not ended for lost contact | no second attempt |
| c04 | S1 | no | 03:42:29.571 | not ended for lost contact | no second attempt |
| c31 | S2 | no | 07:37:54.675 | not ended for lost contact | no second attempt |
| c32 | S2 | no | 07:39:15.681 | not ended for lost contact | no second attempt |
| c33 | S3 | no | 07:40:28.375 | not ended for lost contact | no second attempt |
| c34 | S3 | no | 07:41:48.746 | not ended for lost contact | no second attempt |
| c14 | L3 | yes, at 03:58:40.013, 20.010 s without contact | 03:58:20.002 | 20.042 s | yes, by 55.667 s |
| c15 | L4 | yes, at 04:00:58.288, 20.023 s without contact | 04:00:38.265 | 20.060 s | yes, by 60.125 s |
| c40 | L7 | yes, at 07:52:50.155, 20.045 s without contact | 07:52:30.110 | 20.095 s | yes, by 54.402 s |
| c41 | L8 | yes, at 07:55:09.781, 20.025 s without contact | 07:54:49.756 | 20.077 s | no: together 0.918 s |
| c42 | L8 | yes, at 07:57:32.552, 20.094 s without contact | 07:57:12.457 | 20.147 s | no: together 2.990 s |
| c45 | L11 | yes, at 08:04:27.450, 20.047 s without contact | 08:04:07.403 | 20.104 s | yes, by 50.392 s |
| c46 | L12 | yes, at 08:06:47.247, 20.074 s without contact | 08:06:27.173 | 20.107 s | no: together 0.962 s |
| c47 | L12 | yes, at 08:09:05.915, 20.092 s without contact | 08:08:45.823 | 20.150 s | no: together 3.012 s |
| c26 | T1 | yes, at 04:32:17.125, 72.358 s without contact | 04:31:04.767 | 72.737 s | no: together 0.105 s |

### O1, O2r and O2b evidence by entry

| Run | Cell | Describe after restart (same run id) | Socket read of worker A (to relay / to Service) | Path probe (exit) | Probe on queue B |
| --- | --- | --- | --- | --- | --- |
| c03 | S1 | 0327: 01a22a8a-9a2f-7e34-b656-04ec022c023d (same) |  |  |  |
| c04 | S1 | 0358: 01a22a8b-c7b1-76b6-bdca-8545b87188e0 (same) |  |  |  |
| c31 | S2 |  | 1251: 1 / 0 | 1254 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1255: completed=True, by worker B |
| c32 | S2 |  | 1284: 1 / 0 | 1286 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1287: completed=True, by worker B |
| c33 | S3 |  | 1316: 1 / 0 | 1318 (exit 1): `Error: program interrupted` | 1319: completed=True, by worker B |
| c34 | S3 |  | 1348: 1 / 0 | 1350 (exit 1): `Error: program interrupted` | 1351: completed=True, by worker B |
| c35 | C1 |  | 1380: 1 / 0 | 1382 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1383: completed=True, by worker B |
| c36 | C1 |  | 1412: 1 / 0 | 1414 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1415: completed=True, by worker B |
| c37 | C2 |  | 1444: 1 / 0 | 1446 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1447: completed=True, by worker B |
| c12 | L1 | 0607: 01a22a96-13c2-7138-8069-d8cc2e3872eb (same) |  |  |  |
| c13 | L2 | 0638: 01a22a98-36ea-7105-94f0-303fff874f27 (same) |  |  |  |
| c14 | L3 | 0669: 01a22a9a-57f6-7153-8d0a-473f2ab1f3bf (same) |  |  |  |
| c15 | L4 | 0700: 01a22a9c-7409-7a02-ad6b-8bedc38aa6bd (same) |  |  |  |
| c38 | L5 |  | 1476: 1 / 0 | 1478 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1479: completed=True, by worker B |
| c39 | L6 |  | 1508: 1 / 0 | 1510 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1511: completed=True, by worker B |
| c40 | L7 |  | 1540: 1 / 0 | 1542 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1543: completed=True, by worker B |
| c41 | L8 |  | 1572: 1 / 0 | 1574 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1575: completed=True, by worker B |
| c42 | L8 |  | 1604: 1 / 0 | 1606 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1607: completed=True, by worker B |
| c43 | L9 |  | 1636: 1 / 0 | 1638 (exit 1): `Error: program interrupted` | 1639: completed=True, by worker B |
| c44 | L10 |  | 1668: 1 / 0 | 1670 (exit 1): `Error: program interrupted` | 1671: completed=True, by worker B |
| c45 | L11 |  | 1700: 1 / 0 | 1702 (exit 1): `Error: program interrupted` | 1703: completed=True, by worker B |
| c46 | L12 |  | 1732: 1 / 0 | 1734 (exit 1): `Error: program interrupted` | 1735: completed=True, by worker B |
| c47 | L12 |  | 1764: 1 / 0 | 1766 (exit 1): `Error: program interrupted` | 1767: completed=True, by worker B |
| c28 | V1 | 1154: 01a22abb-35b5-7947-8ab5-4bb44bfde944 (same) |  |  |  |
| c29 | V2 |  | 1183: 1 / 0 | 1185 (exit 1): `Error: failed connecting to Temporal server at 127.0.0.1:17250: connection refused` | 1186: completed=True, by worker B |
| c30 | V3 |  | 1217: 1 / 0 | 1219 (exit 1): `Error: program interrupted` | 1220: completed=True, by worker B |

### V1 to V3

| Run | Cell | Outage start | Worker A at the end | Probe on queue A after the end |
| --- | --- | --- | --- | --- |
| c28 | V1 | 04:34:15.882 | still running at 3600.504 s | 1155: completed=True by worker A, 0.855 s after it was started |
| c29 | V2 | 05:35:27.116 | still running at 3600.149 s | 1189: completed=True by worker A, 0.026 s after it was started |
| c30 | V3 | 06:36:36.762 | still running at 3600.840 s | 1222: completed=True by worker A, 0.023 s after it was started |

### K1

| Run | Survivor (pid, start) | Fresh worker A started | Survivor gone | Start to gone | Reap done | First poll of queue A | Reap before first poll | Retry's stand-in started | Retry before survivor gone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c27 | 36439, Mon Nov 30 04:33:12 2026 | 04:33:38.726 | 04:33:39.043 | 0.317 s | 04:33:39.043 | 04:33:39.064 | yes | 04:33:39.156 | no |

### What the history and logs add

- **The SDK times an activity out locally.** In N2 and in every O2b long run, the SDK core's log carries `Timing out
  activity due to elapsed local heartbeat timer`. In N2 nothing called `heartbeat()`. In O2b, every heartbeat
  request hung on the held path. Under O1 and O2r a failed heartbeat call fails fast and does not trip that timer:
  no O1 or O2r run received a cancellation before its outage ended, including the 60-minute V1 and V2.
- **Under O2b and T, the Service gave retries to polls that never came back.** It handed attempts 2 and 3 to worker
  A's outstanding polls, which sat on the held connection or in the stopped process. Each then timed out by heartbeat
  in turn, so the attempt that finally ran after the outage was attempt 4 under O2b and attempt 3 in T1. The relay
  shows each of those poll answers carrying the workflow's id while the TCP layer held them.
- **Attempt 1 sends nothing after a local timeout.** In the O2b runs, attempt 1's supervisor threw `TIMED_OUT`, and
  no `RespondActivityTask*` call for it reached the Service. Its last heartbeat request was still in the held
  connection when the restore closed it, unanswered.
- **The Service kept each workflow's run id across an O1 restart.** See the O1 table. Under V1, worker A opened
  8 925 connections through the relay between 2 min after the outage's start and 2 min before its end. The
  `OMITTED` line at the top of `docs/spikes/temporal-outage-on-the-laptop/bundles/run-c28-02.txt` (member runs/c28/relay-part01.jsonl) counts them. It was polling again within a second of the restart.
- **Second attempts also overlapped in V1 and V2,** by 1.956 s and 1.041 s. The card asks for no figure there. Both
  are in `docs/spikes/temporal-outage-on-the-laptop/analysis.jsonl`.

## Answers

**Q1. Does the TypeScript worker learn that its activity was cancelled or timed out while the Service is unreachable,
and when?** N1 and N2 both delivered in their runs, so the controls hold: N1 received `CANCELLED` 2.495 s after the
cancel signal (c01), and N2 received `TIMED_OUT` 27.0 s after the last `heartbeat()` call (c02). When the Service is
unreachable, the answer depends on how. Under a killed Service (O1: c03, c04, c12 to c15, V1) and a refused path
(O2r: c31, c32, c35 to c42, V2), the supervisor learned nothing until the outage ended. That held even when the
outage ran 60 min. Once the path came back, the Service answered the next heartbeat. Its answer was status 0 for a
short outage, and status 5 `invalid activityID or activity already timed out…` for a long one, arriving 0.02 s to
2.1 s after the end. The SDK then delivered `NOT_FOUND`. Under a held path (O2b: c43 to c47, V3), the SDK core's local
heartbeat timer delivered `TIMED_OUT` (notFound, timedOut) 21.6 s to 24.0 s after the outage began, inside the
outage. That is after the Service's own timeout of H = 20 s from the last recorded heartbeat. Under a stall (T1, c26)
the worker learned on resume, 0.002 s after `SIGCONT`. A cancellation requested inside an O2r outage reached the
supervisor only after the end: 6.7 s and 8.9 s after the request in C1 (c35, c36). In C2 (c37) the heartbeat
timeout overtook it, and the supervisor received `NOT_FOUND` 68.1 s after the request.

**Q2. How long does the worker survive an outage?** At least 60 min, for each of O1, O2r and O2b (c28, c29, c30). In
each, worker A was still running when the 60 min cap ended the outage. A probe activity on queue A then completed
without restarting it, 0.855 s, 0.026 s and 0.023 s after the probe was started. Its core logged retries such as
`gRPC call poll_activity_task_queue retried 102 times` and kept going. No run of any cell saw `Worker.run()` reject.

**Q3. Does an outage longer than the heartbeat timeout produce a second attempt beside the first?** Yes, unless the first attempt's stand-in was already gone when the second started. With move routing and self-end off, the second attempt started on queue B about H after the last recorded heartbeat. It ran beside the first for 51.287 s under O2r (L6, c39), where the first stand-in lived until the path returned, and for 4.924 s under O2b (L10, c44), where the SDK's local timeout ended the first. Under O1 (L2, c13) the stopped Service timed nothing out until its restart, so `NOT_FOUND` ended the first stand-in 7.406 s before B's started. With same routing the retry could start only when worker A's path returned, the same moment the stale attempt learned it was stale. The two raced: the overlap was 0.913 s in L1 (c12), and the first stand-in was gone first in L5 (c38, by 0.438 s) and L9 (c43, ended earlier by the local timeout). With self-end on, the move routing still overlapped, by 0.918 s to 3.012 s in L8 and L12 (c41, c42, c46, c47), as Q4 explains. A second attempt also ran beside the first with no outage at all, by 3.906 s when heartbeats paused (N2, c02), and by 0.105 s after a stall (T1, c26).

**Q4. Does the supervisor end its agent on lost contact, and within what bound?** Yes, at the bound it was given, and that bound proved too late for a move to another queue. In every long run with self-end on (L3, L4, L7, L8, L11, L12: c14, c15, c40, c41, c42, c45, c46, c47), the supervisor ended its stand-in 20.010 s to 20.094 s after its last confirmed contact. The stand-in was gone 20.042 s to 20.150 s after that contact. In no short outage (S1 to S3: c03, c04, c31 to c34) did it end its stand-in for lost contact. The Service times out from the last *recorded* heartbeat, but the supervisor's last confirmed contact came up to one throttle interval later. So with move routing the second stand-in started while the first was alive, by 0.918 s and 2.990 s in L8 (c41 "after", c42 "before") and by 0.962 s and 3.012 s in L12 (c46, c47). With same routing (L3, L7, L11) and under O1 (L4, c15), the first stand-in was gone 50.392 s to 60.125 s before the retry. A stalled supervisor cannot act at all: in T1 (c26) it ended its stand-in only on resume, 72.737 s after its last contact.

**Q5. Does a reap of recorded leftovers at worker start end what survived?** Yes, in K1 (c27). The stand-in pid 36439
(start `Mon Nov 30 04:33:12 2026`) survived `kill -9` of worker A. The fresh worker A started at 04:33:38.726. It
found the stand-in in the reap record alive with its recorded start, sent it a checked `SIGTERM`, and read it gone
at 04:33:39.043, 0.317 s after starting. The reap finished at 04:33:39.043, 21 ms before the fresh worker's first
`PollActivityTaskQueue` began (04:33:39.064, relay log). The retry's stand-in started at 04:33:39.156, after the
survivor was gone.

## Bearing on #1474 and #1461

This is input to those designs. It is not a design.

| Row | Cells whose runs bear on it | What no cell covers |
|---|---|---|
| #1474 W3: the earlier attempt's host sleeps or stalls past the fence's expiry and then resumes | T1 (a stall by `SIGSTOP`): on resume, a retry on the same queue started 0.105 s before the stale stand-in was gone. N2: a supervisor that stops heartbeating is timed out and retried while its stand-in lives | **System sleep** (a scope edge): another host taking over while the stalled one sleeps, then resumes and writes. Any write by the resumed attempt. A stall longer than 72 s. A stall on one host while the retry runs on another |
| #1474 W4: the earlier attempt's host loses the scheduler, keeps the store, and goes on writing | O2r and O2b: S2, S3, C1, C2, L5 to L12, V2, V3. Worker A lost the Service while its stand-in ran on. The probe on queue B shows the other "host" kept working. The stand-in kept logging for up to 51 s after the second attempt started (L6) | A stand-in that writes to a forge or a fence store. The fence check itself. A real network partition, where TCP itself eventually gives up (see the judgment below) |
| #1474 W5: the holder cannot renew during an outage of the store, its lease lapses, and a later attempt acquires once the store returns | O1 with the Service as the store: S1, L1 to L4, V1. The heartbeat "lease" lapsed and the Service timed the attempt out only at restart. Same routing then raced the stale attempt (L1, 0.913 s) | A fence store separate from the Service, and its outage. Loss of Service state across a restart. A restart of a Service on PostgreSQL (#1463) |
| #1461: a second attempt beside the first on the same host | Same routing on queue A: L1, L3, L5, L7, L9, L11, N2, T1, V1, V2. K1's reap at worker start | Whole-tree containment of a stand-in with children (#1501). A reap when the supervisor that recorded the stand-in is still alive. Leftovers recorded on another host |

## What should hold for #1463's Service and #1538's mutual-TLS path

This whole section is judgment. Its premise is that the behaviour measured here belongs to the TypeScript SDK's core
and to the Service's timeout logic, not to SQLite or to plain loopback TCP.

- **Expected to hold:**
  - No notification reaches an unreachable worker, and `NOT_FOUND` arrives on the first heartbeat after the path
    returns.
  - The local heartbeat timer fires only when heartbeat calls hang or stop.
  - The worker survives at least 60 min of outage and reconnects without a restart.
  - A second attempt overlaps the first when it is routed elsewhere.
  - Self-end lags the Service's timeout by up to one throttle interval.
  - A reap at worker start ends a recorded survivor.
- **Unproved here:**
  - **A PostgreSQL Service's restart.** O1's timing rested on a SQLite dev Service that answered within a second
    of starting.
  - **TCP's own behaviour in a real partition.** O2b's relay accepted and buffered worker A's bytes, so worker A's
    TCP never timed out. A real partition may end in a reset after minutes, which would turn O2b into O2r partway.
  - **TLS:** a handshake on every reconnect, certificate expiry during an outage, and an mTLS relay's own idle
    timeouts.
  - **Latency and clock skew between two machines.** On one laptop they are zero.
  - **A Service on another host timing out a worker whose host sleeps.**

## Recommendation

For Rigger's supervisor activity, as a judgment from these measurements:

| Setting | Value |
|---|---|
| `heartbeat()` interval | 5 s, on a timer independent of the agent |
| Heartbeat throttle | 10 s, set explicitly as both `maxHeartbeatThrottleInterval` and `defaultHeartbeatThrottleInterval`. The SDK's default is 0.8 × H, capped at 60 s, which at H = 60 s would let 48 s pass between recorded heartbeats |
| Contact confirmation | a cheap RPC on the worker's own connection, such as `getSystemInfo`, every 5 s with a 5 s deadline. `heartbeat()` itself never reports failure to the activity |
| Heartbeat timeout H | 60 s |
| Lost-contact bound | 40 s without a confirmed contact, then end the agent and keep heartbeating until the SDK delivers a cancellation |

**The margin, and what the evidence supports.** The evidence supports no unconditional worst-case margin. The Service times out at R + H, where R is the last recorded heartbeat. The supervisor's agent is gone at C + B + c + e, where:

- C is the last confirmed contact;
- B is the lost-contact bound;
- c is the self-end check's period, 0.1 s here, by construction;
- e is the time from the self-end to the agent being gone.

The margin is then H − B − (C − R) − c − e. Two of its terms have no measured bound:

- **C − R, the contact lag.** It is at most one throttle interval T plus whatever time a contact check succeeds after the last heartbeat that got through. The supervisor takes a contact as confirmed when the RPC's answer arrives, and no measurement here bounds that extra lag. The worst measured C − R was 2.997 s against T = 4 s (c47; 2.995 s in c42), computed from each self-end line's `lastContact` and the run's last recorded heartbeat.
- **e, the ending time.** It was 0.032 s to 0.058 s in the long self-end runs, and 0.379 s in T1, where the stand-in was resumed only after its supervisor. These are observations, not a bound.

**As a conditional bound:** if C − R ≤ T + L and e ≤ E, the margin is at least H − B − T − L − c − E. With the recommended values (H 60 s, B 40 s, T 10 s, c 0.1 s) and assumed L = 0.1 s and E = 0.15 s, that is 9.65 s. It shrinks one-for-one with any larger L or E. T1's 0.379 s already exceeds that E, and a stall lies outside the bound in any case (see below). On this laptop's values (H 20 s, B 20 s, T 4 s) the same conditional bound is −4.35 s. The measured worst, −3.0 s (c42, c47), lies within it. So the recommendation states its margin only under those two assumptions. A deployment that needs a guarantee must bound L and E itself, for example by timing the contact check's answer against the last heartbeat's answer.

**What the margin does not cover.** A stalled or sleeping worker cannot act until it resumes. On resume its pollers
took a retry 0.1 s before the stale stand-in was gone (T1). So the recommendation also needs a worker that, on
resume after a stall longer than B, ends its recorded agents before it polls again. That was not built or measured
here. It also needs #1474's fence for the writes a stale agent makes before it is ended.

## What would reverse this

- **The throttle:** a TypeScript SDK in which recorded heartbeats are not bounded by the throttle, or in which the
  local heartbeat timer fires under a refused path as it does under a held one. Either changes the margin's terms.
- **The contact check:** a contact check that succeeds while heartbeats fail, for example on a different
  connection. The margin then has no bound.
- **Rerouting:** a retry on another host that starts sooner after the timeout than the 0.1 s to 0.5 s measured
  here, or a Service that times attempts out earlier than R + H.
- **Survival:** a worker shown to exit, or to stop polling, during an outage shorter than 60 min, on #1463's Service
  or #1538's mTLS path. The recommendation would then need a supervisor of the worker as well.
- **The fence:** evidence that #1474's fence alone makes stale writes harmless. Self-end would then become a cost
  saving rather than a safety measure.

## What the recommendation would change, as proposals

These are proposals for the owner. This pull request changes none of them.

| Where | What |
|---|---|
| `D11` | Its successor, for E3, would build a lease (the heartbeat timeout) with the self-end bound above, plus the fence (#1474). `D11` builds no lease, no fencing token and no multi-host coordination |
| `R-WORK-2` | "At most one actor mutates a card's board state or its workspace at any moment" does not hold across an outage under Temporal alone: the second attempt overlapped the first in 11 of the runs above. It needs the fence and the self-end bound to hold |
| `R-WORK-4` | Its single-engine premise is what E3 replaces |
| `ARCHITECTURE.md`, "Failure model", "Signs of an earlier dispatch's process" | A reap at worker start, and a resume check after a stall, would extend the signs checked before an attempt |

## Evidence and records

### The command record

[`docs/spikes/temporal-outage-on-the-laptop/command-record.txt`](temporal-outage-on-the-laptop/command-record.txt) holds every
command the recorder ran, in order, entries 0001 to the last, each with its UTC start and end to the ms, its parent
entry and its exit. Each entry also names the version of every source file that changed since the entry before it.
Each published output is in `docs/spikes/temporal-outage-on-the-laptop/bundles/outputs-<first>-<last>.txt`, as member outputs/<entry>.txt, masked as it was
captured. An entry marked `output private` has its output in the archive only.

- **The first entry, 0001,** is the read-only read of the laptop's application firewall state:
  `/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate`. Its output is private item P1. No allowance
  was needed.
- **The notes at the end** record four changes made after capture:
  - entry 0003's output and entry 1795's output were withdrawn as private;
  - entry 1802 replaced Node's install path with `<node>` in the process record, under the owner's ruling;
  - a tool install prefix in entry 1801's own command text is shown as `<tool-prefix>`, under the same ruling.
  - The notes also describe, by kind and without quoting them, four made-up test addresses that the mask replaced
    in entry 0002, where no private identifier stood.
  - Three negative-control tokens of entry 0002's mask self-test embedded the uid's digits. In that entry's command
    and output they are shown as `<control-1>` to `<control-3>`, and the original is private item P35.
- **[`docs/spikes/temporal-outage-on-the-laptop/session-commands.txt`](temporal-outage-on-the-laptop/session-commands.txt)** lists the commands the recorder
  did not run: reading the card, the spike's logs and the repository, editing the throwaway sources, and three
  posts. They are in order, each placed between the recorder entries it fell between.

### The process record

`docs/spikes/temporal-outage-on-the-laptop/process-record-part01.jsonl` to `docs/spikes/temporal-outage-on-the-laptop/process-record-part14.jsonl`, read in order, hold 563
recorded processes and 22 168 helper processes: 20 419 `ps` reads, 1 746 recorder calls and 3 `pgrep` counts. This is the final committed record, counted by parsing all 14 parts. Entry 1798's leftover check printed 22 166 helpers. That is a snapshot taken before the helper reads made while it finished.

- **What each entry gives:** pid, parent pid, start (`lstart`), role, run, argv and the time the entry was written.
  Exits are separate `exit` lines.
- **Who wrote each entry:**
  - the launcher wrote each keeper's entry before its command returned;
  - each keeper wrote its child's entry right after the spawn, before reporting ready;
  - each stand-in wrote its own entry at start, and the supervisor waited for it before going on;
  - helper entries were written as the helper ended, before the process that started it took its next step.
- **The `<node>` placeholder** stands for Node's install path in argv fields, by entry 1802.

### Socket reads, quoted without their header line

Each socket read below is filtered to one recorded pid. Its full output, with lsof's column header, is private item
P36: the repository's content check refuses a process table's header, and the header is not stripped to pass it.
Each block gives the entry and every data line the read printed. For worker A, the one connection goes to the
relay's port, 17250, and none goes to the Service's port, 17233.

Entry 0015, the Service at the start:

```text
temporal 10320 cjwilliams    7u  IPv4 0x7de5929760c0a61e      0t0  TCP 127.0.0.1:17244 (LISTEN)
temporal 10320 cjwilliams    8u  IPv4 0x7ce43ae04880f730      0t0  TCP 127.0.0.1:63994 (LISTEN)
temporal 10320 cjwilliams    9u  IPv4  0x9c9300307b2fef4      0t0  TCP 127.0.0.1:63995 (LISTEN)
temporal 10320 cjwilliams   10u  IPv4 0x8b5fe159abd17dd6      0t0  TCP 127.0.0.1:17233 (LISTEN)
temporal 10320 cjwilliams   11u  IPv4 0x192784d2e5019006      0t0  TCP 127.0.0.1:17243 (LISTEN)
temporal 10320 cjwilliams   12u  IPv4 0x5371aedca1dc89ba      0t0  TCP 127.0.0.1:63996 (LISTEN)
temporal 10320 cjwilliams   13u  IPv4 0x116c1fc282687517      0t0  TCP 127.0.0.1:63998->127.0.0.1:63995 (ESTABLISHED)
temporal 10320 cjwilliams   14u  IPv4 0x1372cc77dd123eed      0t0  TCP 127.0.0.1:63995->127.0.0.1:63998 (ESTABLISHED)
temporal 10320 cjwilliams   15u  IPv4 0xea34f1ddc0fbd230      0t0  TCP 127.0.0.1:63999->127.0.0.1:63995 (ESTABLISHED)
temporal 10320 cjwilliams   16u  IPv4  0xb87219115162693      0t0  TCP 127.0.0.1:63995->127.0.0.1:63999 (ESTABLISHED)
temporal 10320 cjwilliams   19u  IPv4 0x32d6e9e9cf601645      0t0  TCP 127.0.0.1:64004->127.0.0.1:63995 (ESTABLISHED)
temporal 10320 cjwilliams   20u  IPv4 0xef9fa40291a24b5c      0t0  TCP 127.0.0.1:64000->127.0.0.1:17233 (ESTABLISHED)
temporal 10320 cjwilliams   21u  IPv4 0xfbbb16e228c5e479      0t0  TCP 127.0.0.1:17233->127.0.0.1:64000 (ESTABLISHED)
temporal 10320 cjwilliams   22u  IPv4 0x1ac1b5b818582434      0t0  TCP 127.0.0.1:64001->127.0.0.1:63994 (ESTABLISHED)
temporal 10320 cjwilliams   23u  IPv4 0xcee8d82c2e94347d      0t0  TCP 127.0.0.1:63994->127.0.0.1:64001 (ESTABLISHED)
temporal 10320 cjwilliams   25u  IPv4  0x1c33424f67afd32      0t0  TCP 127.0.0.1:63995->127.0.0.1:64004 (ESTABLISHED)
```

Entry 1183, c29 V2:

```text
node    72046 cjwilliams   20u  IPv4 0x28019a06d9a5068c      0t0  TCP 127.0.0.1:58071->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1217, c30 V3:

```text
node    88112 cjwilliams   20u  IPv4 0x1d547e01f655ea78      0t0  TCP 127.0.0.1:51937->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1251, c31 S2:

```text
node    99661 cjwilliams   20u  IPv4 0x8b5fe159abd17dd6      0t0  TCP 127.0.0.1:52603->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1284, c32 S2:

```text
node    5063 cjwilliams   20u  IPv4 0x4b358f3ce98def4c      0t0  TCP 127.0.0.1:52676->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1316, c33 S3:

```text
node    9928 cjwilliams   20u  IPv4 0xf18278075ac1678e      0t0  TCP 127.0.0.1:52753->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1348, c34 S3:

```text
node    14776 cjwilliams   20u  IPv4 0xf93cd49e8269314a      0t0  TCP 127.0.0.1:52775->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1380, c35 C1:

```text
node    19741 cjwilliams   20u  IPv4 0xc6aaad554c231b7a      0t0  TCP 127.0.0.1:52808->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1412, c36 C1:

```text
node    24631 cjwilliams   20u  IPv4 0x63d9b21ff978053f      0t0  TCP 127.0.0.1:52880->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1444, c37 C2:

```text
node    29511 cjwilliams   20u  IPv4 0x9f3ac366a67577bb      0t0  TCP 127.0.0.1:52955->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1476, c38 L5:

```text
node    34504 cjwilliams   20u  IPv4 0xf93cd49e8269314a      0t0  TCP 127.0.0.1:53204->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1508, c39 L6:

```text
node    39558 cjwilliams   20u  IPv4 0x6ac17577e466c7d      0t0  TCP 127.0.0.1:53446->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1540, c40 L7:

```text
node    44610 cjwilliams   20u  IPv4 0x1d547e01f655ea78      0t0  TCP 127.0.0.1:53692->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1572, c41 L8:

```text
node    49653 cjwilliams   20u  IPv4 0x9f3ac366a67577bb      0t0  TCP 127.0.0.1:53929->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1604, c42 L8:

```text
node    54721 cjwilliams   20u  IPv4 0x9f3ac366a67577bb      0t0  TCP 127.0.0.1:54165->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1636, c43 L9:

```text
node    59836 cjwilliams   20u  IPv4 0xf18278075ac1678e      0t0  TCP 127.0.0.1:54416->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1668, c44 L10:

```text
node    64908 cjwilliams   20u  IPv4 0x1d547e01f655ea78      0t0  TCP 127.0.0.1:54448->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1700, c45 L11:

```text
node    70010 cjwilliams   20u  IPv4 0x86af2e23cb79fc8a      0t0  TCP 127.0.0.1:54478->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1732, c46 L12:

```text
node    75130 cjwilliams   20u  IPv4 0xeaa675886663ca3d      0t0  TCP 127.0.0.1:54508->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1764, c47 L12:

```text
node    80267 cjwilliams   20u  IPv4 0x1d547e01f655ea78      0t0  TCP 127.0.0.1:54547->127.0.0.1:17250 (ESTABLISHED)
```

Entry 1784, the Service at the end:

```text
temporal 67651 cjwilliams    7u  IPv4 0xdd39c0656835acea      0t0  TCP 127.0.0.1:17244 (LISTEN)
temporal 67651 cjwilliams    8u  IPv4 0x6d07b231ab34c0df      0t0  TCP 127.0.0.1:58040 (LISTEN)
temporal 67651 cjwilliams    9u  IPv4 0xc5d9b9536e6e20e0      0t0  TCP 127.0.0.1:58041 (LISTEN)
temporal 67651 cjwilliams   10u  IPv4 0x7272de049920ca1b      0t0  TCP 127.0.0.1:17233 (LISTEN)
temporal 67651 cjwilliams   11u  IPv4  0xfa28e8e472b0c33      0t0  TCP 127.0.0.1:17243 (LISTEN)
temporal 67651 cjwilliams   12u  IPv4 0xebb969a7cebec1f0      0t0  TCP 127.0.0.1:58042 (LISTEN)
temporal 67651 cjwilliams   13u  IPv4 0x237d311bebead03b      0t0  TCP 127.0.0.1:58043->127.0.0.1:58041 (ESTABLISHED)
temporal 67651 cjwilliams   14u  IPv4 0x54c948ee3e9da290      0t0  TCP 127.0.0.1:58041->127.0.0.1:58043 (ESTABLISHED)
temporal 67651 cjwilliams   15u  IPv4 0x6be521f1cc736399      0t0  TCP 127.0.0.1:58044->127.0.0.1:58041 (ESTABLISHED)
temporal 67651 cjwilliams   16u  IPv4 0xa95946ef01a60495      0t0  TCP 127.0.0.1:58041->127.0.0.1:58044 (ESTABLISHED)
temporal 67651 cjwilliams   20u  IPv4 0x4bdfc538b341a52a      0t0  TCP 127.0.0.1:58040->127.0.0.1:52586 (ESTABLISHED)
temporal 67651 cjwilliams   21u  IPv4 0x15e3d4c4424ca852      0t0  TCP 127.0.0.1:58049->127.0.0.1:58041 (ESTABLISHED)
temporal 67651 cjwilliams   23u  IPv4 0xfda488e92440a731      0t0  TCP 127.0.0.1:54530->127.0.0.1:17233 (ESTABLISHED)
temporal 67651 cjwilliams   25u  IPv4 0x601b1d1ea943406b      0t0  TCP 127.0.0.1:58041->127.0.0.1:58049 (ESTABLISHED)
temporal 67651 cjwilliams   26u  IPv4 0x9f3ac366a67577bb      0t0  TCP 127.0.0.1:17233->127.0.0.1:54530 (ESTABLISHED)
temporal 67651 cjwilliams   27u  IPv4 0xbc5e909f3444e0c4      0t0  TCP 127.0.0.1:52586->127.0.0.1:58040 (ESTABLISHED)
temporal 67651 cjwilliams   29u  IPv4 0x3926f17c4e854f11      0t0  TCP 127.0.0.1:52588->127.0.0.1:58040 (ESTABLISHED)
temporal 67651 cjwilliams   30u  IPv4 0x2fe12c4dbe5064e9      0t0  TCP 127.0.0.1:58040->127.0.0.1:52588 (ESTABLISHED)
```

### Layout of the published set

GitHub refuses a pull request's file list once it passes 300 files, and the repository's required `self-hosting`
check reads that list. So the per-entry outputs, the per-run logs and the source versions are bundled losslessly
into 42 text files under `docs/spikes/temporal-outage-on-the-laptop/bundles/`:

- `outputs-<first>-<last>.txt`: the published command-record outputs, by entry range, four bundles;
- `run-<run>.txt`: one counted run's logs, history and summary. V1 is in six parts (`docs/spikes/temporal-outage-on-the-laptop/bundles/run-c28-01.txt` to `docs/spikes/temporal-outage-on-the-laptop/bundles/run-c28-06.txt`) and V2 in two;
- `docs/spikes/temporal-outage-on-the-laptop/bundles/source-versions.txt`: every version of every source file a command ran.
- `docs/spikes/temporal-outage-on-the-laptop/bundles/source-session.txt`: the texts the session ran outside the recorder, which the recorder never captured, and two input files it built. See "Source texts run outside the recorder" below.

**How a bundle is built.** Each bundle opens with one `ABOUTME` line. Each member then follows as one line,
`##### member <path> bytes=<n> sha256=<hex>`, then exactly n bytes of the original file and one newline. The path is
the member's original path inside the published set. The extractor is bundle.py, a member of
`docs/spikes/temporal-outage-on-the-laptop/bundles/source-versions.txt`; run `python3 -I bundle.py --extract <bundle> <dir>`. It checks every member's sha256.

**Evidence that it is lossless.** Before removing any original, the bundler checked each member byte for byte.
Extracting all 41 bundles reproduced the 1,440 earlier files exactly (`diff -r`, exit 1 only for the two new
bundle.py versions the recorder captured while bundling). Every bundle is under 490,000 bytes. This was entry
1812, and its output is private item P37, a list of bundle names and sizes. The command record, the session
commands, the process-record parts, `docs/spikes/temporal-outage-on-the-laptop/analysis.jsonl` and `docs/spikes/temporal-outage-on-the-laptop/tables.md.txt` stay as separate files.

### Source texts run outside the recorder

The recorder copies each source file's text as it changes, but only when a recorded command runs. Some scripts
ran only outside the recorder, so `docs/spikes/temporal-outage-on-the-laptop/bundles/source-session.txt` publishes them:

- **sweep.py, all three texts, one per run:**
  - `@dbfb68967ea4` ran first. It found the `svc0` driver log with no id.
  - `@ec3719d50924` ran second. It found its own output with no id.
  - `@c469b29934fe` ran third, with 0 violations.

  The first two are **reconstructed**. I edited the file in place between runs, so they were rebuilt by reversing
  those two edits exactly. The third is the file as it ran.
- **check_sources.py, all four texts, in the order they ran:**
  - `@88fb70268ddf` ran once (round 3). It is reconstructed by reversing an in-place edit.
  - `@b0cf2ea96ce8` ran twice (round 3), as the file was then.
  - `@270eee7e3535` ran once (round 6). It is reconstructed by reversing the edit that fixed its extension boundary;
    it read names ending in jsonl as js.
  - `@4d44077c9408` ran twice (round 6), the second time for the published result below. It is the file as it ran.
- **commit-gated.sh,** the spike directory's script that ran each load-gated commit inside the suite slot. It ran
  unchanged at each of those commits, and is published as it ran.
- **Two input files the session built:** the spike directory's `package.json`, which `npm install` read, and
  state/private-map.json, which withdraw.py and sweep.py read.

Nothing in these texts was masked, because none holds a private value.

**What check_sources.py checks.** It reads all 1,866 commands in the command record and session-commands.txt,
including this round's. It checks two things:

- **Named and present scripts:** every spike script a command names, and every script in the spike's `src/`
  (including those the spike's own code started, such as the worker, relay and stand-in), has its exact text
  published.
- **Executed scripts:** every name a command executes, after `node`, `python3`, `perl`, `bash` or `sh`, or
  invoked directly as a shell-script path, resolves to a published text, wherever it lives. That means a published text of
  a spike script, a published member for a file in the spike directory, or a blob in the repository's history. A
  name that resolves to none is a gap. It is never skipped.

The round-5 text skipped a name it could not find in `src/`, which is how commit-gated.sh went unpublished.

Its counts, from its last run:

- 25 spike scripts checked, with 47 published texts among them;
- 5 repository scripts named, all in the repository at the commit;
- 2 input files named;
- 26 executed script names: 23 resolve to spike `src/` texts, 1 to a published spike-directory file
  (commit-gated.sh), and 2 to the repository's history (the suite-slot script and the repository's own checks);
- gaps: 0.

No new helper script was written after that run. Every later step is a plain command that session-commands.txt
records.

**What it does not cover.** Inline `python3 -` and `node -e` programs typed into a command are commands, not
files, and session-commands.txt describes them rather than quoting them.

### Files split for the repository's size limit

The process record (6 632 651 bytes) and run c28's relay log (673 291 bytes) were over the repository's 500,000-byte
evidence limit, so each was split into parts in order. A trimmed excerpt would have dropped evidence that items rest
on: every process's entry, and V1's connection churn. So each split keeps every line and adds only a header to each
part. The sha256 of each file before the split is:

| File | sha256 before the split | Parts |
|---|---|---|
| the process record | `dee4d152d0700bca09ce02304f49f3066c971aa8883be990de84659b6824b41f` | `docs/spikes/temporal-outage-on-the-laptop/process-record-part01.jsonl` to `docs/spikes/temporal-outage-on-the-laptop/process-record-part14.jsonl` |
| run c28's relay log | `a6eb20c3d5dc1b6bf6dbbe7dbcbde241dbd8c85becb81d0d5c65566d0d6b656a` | members runs/c28/relay-part01.jsonl and runs/c28/relay-part02.jsonl, in `docs/spikes/temporal-outage-on-the-laptop/bundles/run-c28-02.txt` and `docs/spikes/temporal-outage-on-the-laptop/bundles/run-c28-03.txt` |

The parts, without their headers and joined in order, are the file's lines after its own header line.

### Signals

Every signal was sent by one of three processes, after a read showing its target in the process record, alive with
its recorded start:

- sig.mjs, whose `signal-check` line precedes its `signal-sent` line in its entry's output;
- a supervisor, logged in the worker's log;
- the reap, also logged in the worker's log.

No signal went to a target outside the record. No `signal-refused` line appears in any published log or output.

### Identity

Entry 1785 ran idcheck.sh (member source/versions/idcheck.sh@f69597fba533 of `docs/spikes/temporal-outage-on-the-laptop/bundles/source-versions.txt`) over all 382 history and log files of
the 30 counted runs, before any was copied into the published set:

```text
files=382
identity-fields=560 set-by-spike=560 other=0
   60 1536/client/laptop
  160 1536/worker-A/laptop
   84 1536/worker-B/laptop
  256 1536/worker-W/laptop
host-name-terms=3 lines-matching-a-host-name=0 lines-matching-the-uid=2
```

The two uid-pattern lines are stand-in tick counters that reached that number, as private item P31 shows. Neither is
the uid. Entry 1799 repeated the name check over the whole published set and found no host name.

### Leftover check (rule 3)

Two leftover checks ran:

- **Entry 1791, after the last run:** `live processes whose argv carries rgr1536: 2`. Those were the Service and its
  keeper, then still up. Every other recorded process was gone.
- **Entry 1798, after cleanup:** `live processes whose argv carries rgr1536: 0` and
  `recorded processes=563 alive=0; helper processes=22166, each with its exit status recorded=22166`.

Its output lists each recorded process's pid, start time and exit. Two stand-ins have no exit status: pid 76949 (dry
run d007) and pid 36439 (c27). Each was ended by the reap while no recorder was its parent. The reap's `reap-gone`
line gives the time.

### Cleanup, installs and files outside

| Install | Stated-intent comment, made before it | Made at | Removed at |
|---|---|---|---|
| Temporal command-line tool v1.10.1 (darwin arm64 release asset, checksum verified), into spikes/1536-spike-engineer/bin/ | [1536#issuecomment-7267698539](https://github.com/williacj/rigger/issues/1536#issuecomment-7267698539), 03:13:31Z | entry 0005, 03:13:38.987Z | entry 1794 |
| `@temporalio/{client,worker,workflow,activity,common}@1.27.0` and their dependencies, into the spike's gitignored working directory, with npm's cache there too | the same comment | entry 0006, 03:13:50.224Z | entry 1794 |
| The repository's own pinned devDependencies (`acorn@8.18.0`, `saxes@6.0.0`, and `xmlchars` with them), by `npm ci` in the worktree root, with npm's cache in the spike's gitignored working directory, so that `npm test` could run. Allowed by rigger-ae's answer to an `ambiguous` escalation; it adds nothing to the measurements | [1536#issuecomment-7279880250](https://github.com/williacj/rigger/issues/1536#issuecomment-7279880250) | entry 1805, and again at entries 1806 to 1810, each before a commit whose hook needed it | removed after the commit; see the note below |

- **`node_modules` in the worktree root** is removed once the commit hook's suite has passed. That removal comes after this report's commit, so its record is in `docs/spikes/temporal-outage-on-the-laptop/session-commands.txt` and the hand-off, not in this table.
- **The Service** was ended by a checked `SIGTERM` (entry 1792). Its keeper recorded exit code 0 (entry 1793).
- **Its state file,** spikes/1536-spike-engineer/state/rgr1536-service.db, was removed at entry 1794.
- **Files outside the spike's directories:**
  - The spike pointed `TMPDIR` and npm's cache into its own directory before first use.
  - Entry 1797 counted spike-named files written since entry 0001 in eight candidate locations: `~/.config/temporalio`,
    `~/.temporalio`, `~/Library/Application Support/temporalio`, `~/Library/Caches/temporalio`, `~/.npm`, `/tmp`,
    the user temporary directory and the user cache directory. It found 0 in each.
  - The spike's own directories are its gitignored working directory, this published set, and the archive
    `~/rigger-spike-archive/1536/`.
  - **A listed, unrecoverable gap:** entries 0004 and 0005 ran `gh`, which may write its own state file. The same
    tool served the session's GitHub calls throughout, so no read can tell such a write by those entries apart.

## Failed, abandoned and repeated runs

| Runs | Why | Private item |
|---|---|---|
| d001 to d009 | Uncounted dry runs, before the choices were posted. d001 aborted at its Service check: the Service record lacked its run, which I fixed before d002. d004 showed the workflow's bug (`TimeoutType` imported from @temporalio/workflow, which does not export it), fixed before d005. d002 showed the relay misreading gzip-compressed messages, fixed before d003 | P3 to P11 |
| c19 | The load after its last reading was 27.09, above 15. Repeated as c19r1 | P12 |
| c05 to c11, c16 to c18, c19r1, c20 to c25 | No socket read of worker A before the outage, the first listed change. Repeated as c31 to c47 | P13 to P29 |

The driver's pre-run checks aborted no counted run. The gate waited for the load five times before c19r1, by the
`gate-wait` reads in the command record.

## Private items

Each private item is kept in the archive `~/rigger-spike-archive/1536/` on the laptop, held by the owner with
owner-only permissions. Each is named here by its id, the acceptance items it supports, and nothing else (rule 8).
No file was set aside under rule 7.

| Id | Supports |
|---|---|
| P1 | the command record's first entry is the read-only read of the firewall state |
| P2 | none; withdrawn under the owner's ruling |
| P3 to P11 | every run that failed, was abandoned or was repeated |
| P12 | the same |
| P13 to P29 | the same |
| P30 | none; analyses made over runs that do not count |
| P31 | the filtered identity command's count |
| P32 | none; withdrawn under the owner's ruling |
| P33 | the list of files written outside the spike's own directories |
| P34 | the pull request's text and files hold no private content |
| P35 | the command record holds every command the spike ran (entry 0002 as it ran) |
| P36 | the Service's socket reads show every port on loopback; worker A's socket read before each O2r and O2b outage shows its connections going to the relay only |
| P37 | none; the bundling run's summary of bundle names and sizes |
| P38 | none; the failed first bundling run's output |
| P39 | none; the Service's own logs, never published |
| P40 | the counted runs' figures, as the untrimmed originals of the published logs |
| P41 | the captures were masked as they were made (the mask's terms) |
| P42 | the counting rules: the batch's gate waits and counted or repeated decisions |
| P43 | deterministic verification passed before each commit and push (the hook and suite outputs) |
| P44 | none; the recorder's own state and working lists |

### Where each private item comes from

This is not the index above; it names each item's source, so that each archived capture maps to one id.

| Id | Source in the archive |
|---|---|
| P1 | entry 0001's output |
| P2 | entry 0003's output |
| P3 to P11 | the full outputs and run directories of dry runs d001 to d009, one id each |
| P12 | run c19's |
| P13 to P29 | runs c05 to c11, c16 to c18, c19r1 and c20 to c25, one id each, in that order |
| P30 | entries 0295, 0320, 0421, 1027, 1149 and 1150's outputs |
| P31 | entry 1786's output |
| P32 | entry 1795's output |
| P33 | entry 1796's output |
| P34 | entries 1800 and 1801's outputs |
| P35 | the command-record line and output of entry 0002 before its controls were masked |
| P36 | the 21 socket-read outputs listed under "Socket reads, quoted without their header line" |
| P37 | entry 1812's output |
| P38 | entry 1811's output, the bundling run that stopped on an oversized member before removing anything |
| P39 | the Service's logs, kept beside each run that started a Service, and the first Service start's driver log |
| P40 | the counted runs' captured files, of which the bundles publish trimmed copies |
| P41 | the mask's terms file |
| P42 | the batch log |
| P43 | the outputs of the suite runs, the commit hooks, the pushes and the commit gate's load readings |
| P44 | the recorder's entry counter and source-hash list, the archive's working copy of the session-commands list, two interim analysis files, and the sweep's own outputs |

A sweep over the archive checked the mapping mechanically. It was run outside the recorder, so as not to add a
loose output. Its three texts are published in `docs/spikes/temporal-outage-on-the-laptop/bundles/source-session.txt`. Its counts:

- of the 1,812 archived entry outputs, 1,019 are published as bundle members and 793 are private, each in exactly
  one id;
- each of the 7 entries the command record marks `output private` (0001, 1786, 1796, 1800, 1801, 1811, 1812) is
  in exactly one id;
- every other archived capture is either a published copy or in exactly one id;
- all 44 ids have at least one source, and all 44 are in the index above;
- violations: 0.

## Disclosures

- **A redaction before escalating.** Entry 0003's output named the install path of a tool the spike did not make,
  and I withdrew it before escalating. I did the same with entry 1795's output. Rule 11 bars a maker from redacting
  and continuing. The owner accepted both, relayed by rigger-ae on 2026-11-30, and this is that defect, admitted.
- **The capture mask did not cover Node's install path** in the process record's argv fields. That is a defect
  against rule 2's "as it is captured". It was escalated as `critical`, and entry 1802 applied the owner's ruling.
- **Commands outside the recorder.** Some of the spike's commands ran outside the recorder and have no
  millisecond times. They are listed in order in `docs/spikes/temporal-outage-on-the-laptop/session-commands.txt`. Their times cannot be recovered, a gap
  accepted under the standing rule
  ([1453#7087640218](https://github.com/williacj/rigger/issues/1453#issuecomment-7087640218)) as listed here.
- **A command entry's own shell** (`bash -c`) and the programs it ran in the foreground have no process-record entry
  of their own. The entry names them, with its start and end. Every process that outlived its command, and every
  process the spike's code started, has an entry.
- **Logs trimmed for publication:**
  - **Every run:** the relay's `call-start` lines are left out, since each `call` line repeats the start as
    `reqStart`. So are the supervisor's per-second `hb-call` lines, except in N2.
  - **V1 to V3 only:** repetitive retry and connection lines are also left out between 120 s after the outage's
    start and 120 s before its end.
  - **What stays:** each published log's first lines count what was left out, and the full logs are in the archive.
  - **Headers:** each published file other than .json received one `ABOUTME` line, so that the repository's
    header check passes.
- **The stand-in logs were left out at first.** The repository's `.gitignore` excludes `*.log`, so the first head published none of the 50 `standin-*.log` files, which the first-line and last-line figures rest on. They were first published in commit 68fc8d43, added with `git add -f`, and are unchanged from the archived originals except for their `ABOUTME` line. Nothing was rerun.
- **Incidental findings:** none filed. The defects hit on the way were the spike's own harness, fixed in it.
