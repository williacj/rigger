ABOUTME: Card 1638's measurements of how a Temporal dev server runs a Schedule, which the ARCHITECTURE.md delta
and D43 cite as J1 to J16.

# How the dev server runs a Schedule, measured for #1638

Card #1638 rests each claim about how the Service runs a Schedule on a measurement made here. Each
was run once, on 2026-12-23 between 05:31Z and 05:38Z, and the figures are measurements unless a
line says otherwise.

## Where and on what

- **Host:** a Rigger macOS host bootstrapped as `docs/host-bootstrap.md` sets out, one of the
  owner's test hosts, reached over ssh. It is the first of the two hosts the card's "Host" names,
  not a personal machine.
- **Operating system:** `sw_vers` answered `ProductName: macOS`, `ProductVersion: 27.2.1`,
  `BuildVersion: 26B131`. `uname -m` answered `arm64`.
- **The `temporal` CLI:** the version `TEMPORAL_CLI_VERSION` pins in `.github/workflows/ci.yml` at
  `81709dd8`, downloaded and checked as that workflow's install step does, into a scratch directory
  made for this card:

```sh
curl -fsSL -o t.tgz https://github.com/temporalio/cli/releases/download/v1.10.1/temporal_cli_1.10.1_darwin_arm64.tar.gz
printf "%s  %s\n" 94f7f982b26438e8abbde6000ba471b694be6a2413b31f6162f87a9f9c48c738 t.tgz | shasum -a 256 -c -
tar -xzf t.tgz temporal
./temporal --version
```

```text
t.tgz: OK
temporal version 1.10.1 (Server 1.32.2, UI 2.56.4)
```

- **The dev server:** that CLI's `temporal server start-dev`, Server 1.32.2, which `temporal
  --version` reports as the build it runs. It ran on a free loopback port with a SQLite file in the
  scratch directory, so that it kept its Schedules across the stop in J2. `srv.sh` below started
  it and recorded its pid, and stopped only that pid. Other dev servers already running on the host
  were not touched. The host's own `temporal` on `PATH` is another version and was not used.
- **The SDK probe in J4** used `@temporalio/client` 1.27.0, the version `package-lock.json` holds,
  installed into the same scratch directory, with Node 26.15.1.
- **Cleanup:** the server was stopped at 05:38:02Z, and the scratch directory removed. One marker
  file the setup wrote in the account's home directory, holding the scratch directory's path, was
  removed at once. Nothing else was written outside the scratch directory.

## Index

| J | What it shows | Where below |
|---|---|---|
| J1 | A Schedule's defaults: overlap `Skip`, catch-up window 31,536,000 s (365 days), pause on failure off, jitter 0 | `m1.sh`, M1 |
| J2 | After the Service was stopped 40 s, it started each missed occurrence late, within the window, under `BufferAll` and `AllowAll`; the oldest one alone under `Skip`; and only those within 10 s under a 10 s window | `m2.sh` |
| J3 | An interval under one second is refused as too small; 1,500 ms and 2,500 ms are stored, and the planned times fall on whole seconds | `m1.sh`, M2 |
| J4 | The largest interval: 2562047h, the CLI's largest duration, stored with no next action; 110 to 130 years plan one, 140 years and more none; 100 years with a phase of 57 years none, with 7 years one; the SDK stores up to 10,000 years and refuses more; 365 days plans one anchored a minute ahead and a year back | `m1.sh` M4, `m4.sh`, `m5.sh`, `m6.sh` |
| J5 | The catch-up window: 5 s is raised to 10 s, and 10 years is kept | `m1.sh`, M5 |
| J6 | With no worker, at 3 s over about 15 s: `Skip` one run and 5 skipped; `BufferOne` one run, one buffered, 4 skipped; `BufferAll` one run, 5 buffered; `AllowAll` 6 runs, and no running run tracked. Each started within half a second of its time | `m1.sh`, M6 |
| J7 | A run timing out: under `Skip` with pause on failure on, the Schedule paused itself with a note naming the run; off, it did not. Under `AllowAll` it paused neither way | `m7.sh`, `m1.sh` M7 |
| J8 | A scheduled run's id is the action's id, a hyphen and the time in whole seconds; it carries `TemporalScheduledById` and `TemporalScheduledStartTime` | `m1.sh`, M8 |
| J9 | A trigger by hand starts a run whose time is the moment of the trigger in whole seconds; one landing on the second of a scheduled run started nothing | `m3.sh` R5, `m1.sh` M9 |
| J10 | A backfill starts a run for each occurrence in its range, at once, named by the occurrence | `m1.sh`, M10 |
| J11 | A pause by hand: no run while it stood, and none afterwards for the paused span | `m1.sh`, M11 |
| J12 | A delete by hand: the Schedule is gone, and its open run carries on | `m1.sh`, M12 |
| J13 | An edit by hand of the spec changes the planned times | `m1.sh`, M13 |
| J14 | Actions in time: 1,500 ms acted every second, 2,500 ms every two; a phase of 1.5 s acted on the whole second; a start time 250 ms past a second acted at that second; an anchor as start time with its phase acted at the anchor and each interval after; a start time an hour back started no run and planned the next occurrence | `m3.sh` R1 to R3, `m1.sh` M3 |
| J15 | A terminate: under `BufferAll` the next buffered occurrence started at once; under `Skip` nothing started until the next occurrence | `m3.sh`, R4 |
| J16 | A 1-day interval starting in 2099 planned its actions, and one starting in 2111 planned none | `m6.sh` |

Every figure in the index is a measurement from the outputs below, except "within half a second",
which reads the `recent` pairs of J6 and J14.

## The scripts and their outputs

Each script ran in the scratch directory as `zsh -lc '<dir>/<script>'`, with the path elided here.

### `srv.sh`

```sh
#!/bin/zsh
# ABOUTME: Starts or stops this card's own Temporal dev server in the scratch directory, recording its pid.
set -e
D=${0:A:h}
cd $D
case $1 in
  start)
    if [[ ! -f ports ]]; then
      node -e 'const n=require("net");const g=()=>new Promise(r=>{const s=n.createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>r(p))})});(async()=>{console.log([await g(),await g(),await g()].join(" "))})()' > ports
    fi
    read P H M < ports
    nohup ./temporal server start-dev --ip 127.0.0.1 --port $P --http-port $H --metrics-port $M --headless \
      --db-filename $D/db.sqlite --log-level error --namespace m > server.log 2>&1 &
    echo $! > server.pid
    for i in {1..60}; do ./temporal operator namespace describe -n m --address 127.0.0.1:$P >/dev/null 2>&1 && break; sleep 0.5; done
    echo "started pid $(cat server.pid) at $(date -u +%FT%TZ)"
    ;;
  stop)
    kill $(cat server.pid) && while kill -0 $(cat server.pid) 2>/dev/null; do sleep 0.2; done
    echo "stopped pid $(cat server.pid) at $(date -u +%FT%TZ)"
    ;;
esac
```

### `m1.sh`

```sh
#!/bin/zsh
# ABOUTME: Card 1638's first measurement: a Schedule's defaults, interval and anchor resolution, overlap with no
# worker, the search attributes a scheduled run carries, and a trigger, backfill, pause, delete and edit by hand.
D=${0:A:h}; cd $D; read P H M < ports
t() { ./temporal --address 127.0.0.1:$P -n m "$@"; }
iso() { node -e "console.log(new Date(Date.now()+($1)).toISOString())"; }
# The parts of a describe the measurement reads.
show() { t schedule describe -s $1 -o json | node -e '
  const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const s=d.schedule, i=d.info??{};
  console.log(JSON.stringify({spec:s.spec, policies:s.policies, paused:s.state?.paused??false, notes:s.state?.notes,
    actionCount:i.actionCount, overlapSkipped:i.overlapSkipped, bufferSize:i.bufferSize, bufferDropped:i.bufferDropped,
    missedCatchupWindow:i.missedCatchupWindow,
    running:(i.runningWorkflows??[]).map(w=>w.workflowId),
    recent:(i.recentActions??[]).map(a=>({scheduleTime:a.scheduleTime, actualTime:a.actualTime, id:a.startWorkflowResult?.workflowId})),
    future:(i.futureActionTimes??[]).slice(0,3)}))'; }
mk() { local id=$1; shift; t schedule create -s $id --task-queue nq --type trigger --workflow-id $id "$@" 2>&1 | tail -1; }
echo "== now $(date -u +%FT%TZ)"
echo "== M1 defaults"; mk def --interval 10s; show def
echo "== M2 interval resolution"
for iv in 1500ms 500ms 2500ms 10s/1500ms; do id=iv-${iv//\//-}; echo "-- --interval $iv"; mk $id --interval $iv; show $id; done
echo "== M3 anchor as start time"
st=$(node -e 'const t=Math.ceil(Date.now()/10000)*10000+30000+250; console.log(new Date(t).toISOString())')
echo "-- start time $st (future, fractional)"; mk st-future --interval 10s --start-time $st; show st-future
past=$(iso -3600000); echo "-- start time $past (past)"; mk st-past --interval 10s/3s --start-time $past; show st-past
echo "== M4 largest interval"
for iv in 2562047h 2562048h; do echo "-- --interval $iv"; mk big-$iv --interval $iv; show big-$iv 2>&1 | head -c 600; echo; done
echo "== M5 catch-up window bounds"
for cw in 5s 10s 8760h 87600h; do echo "-- --catchup-window $cw"; mk cw-$cw --interval 10s --catchup-window $cw; show cw-$cw | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log(JSON.stringify(d.policies))'; done
echo "== M6 overlap with no worker polling nq, interval 3s"
for ov in Skip BufferOne BufferAll AllowAll; do mk ov-$ov --interval 3s --overlap-policy $ov; done
mk pf-on --interval 3s --overlap-policy AllowAll --pause-on-failure --execution-timeout 2s
mk pf-off --interval 3s --overlap-policy AllowAll --execution-timeout 2s
echo "created at $(date -u +%FT%TZ)"; sleep 16
for ov in Skip BufferOne BufferAll AllowAll; do echo "-- $ov"; show ov-$ov; done
echo "== M7 pause on failure, runs timing out after 2s"; for p in pf-on pf-off; do echo "-- $p"; show $p; done
echo "== M8 a scheduled run's id and search attributes"
w=$(t workflow list --query "TemporalScheduledById='ov-AllowAll'" -o json | node -e 'const l=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(l[l.length-1].execution.workflowId)')
echo "workflow $w"
t workflow describe -w $w -o json | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const e=d.workflowExecutionInfo; console.log(JSON.stringify({type:e.type, startTime:e.startTime, taskQueue:e.taskQueue, searchAttributes:e.searchAttributes}))'
echo "== M9 trigger by hand on ov-AllowAll at $(date -u +%FT%T.%3NZ 2>/dev/null || date -u +%FT%TZ)"
t schedule trigger -s ov-AllowAll; sleep 2
t workflow list --query "TemporalScheduledById='ov-AllowAll'" -o json | node -e 'const l=JSON.parse(require("fs").readFileSync(0,"utf8")); for (const x of l.slice(0,4)) console.log(x.execution.workflowId, x.startTime, JSON.stringify(x.searchAttributes?.indexedFields?.TemporalScheduledStartTime ?? x.searchAttributes))'
echo "== M10 backfill on ov-AllowAll for [now-60s, now-50s]"
t schedule backfill -s ov-AllowAll --start-time $(iso -60000) --end-time $(iso -50000) --overlap-policy AllowAll; sleep 2
t workflow list --query "TemporalScheduledById='ov-AllowAll'" -o json | node -e 'const l=JSON.parse(require("fs").readFileSync(0,"utf8")); for (const x of l.slice(0,6)) console.log(x.execution.workflowId, x.startTime)'
echo "== M11 pause by hand on ov-BufferAll and ov-AllowAll for 10s"
show ov-AllowAll | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log("before pause actionCount", d.actionCount)'
for s in ov-AllowAll ov-BufferAll; do t schedule toggle -s $s --pause --reason measuring; done
echo "paused at $(date -u +%FT%TZ)"; show ov-AllowAll | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log(JSON.stringify({paused:d.paused,notes:d.notes,actionCount:d.actionCount,bufferSize:d.bufferSize}))'
show ov-BufferAll | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log("BufferAll paused", JSON.stringify({actionCount:d.actionCount,bufferSize:d.bufferSize}))'
sleep 10
show ov-AllowAll | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log("after 10s paused actionCount", d.actionCount)'
show ov-BufferAll | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log("BufferAll after 10s paused", JSON.stringify({actionCount:d.actionCount,bufferSize:d.bufferSize}))'
for s in ov-AllowAll ov-BufferAll; do t schedule toggle -s $s --unpause --reason measuring; done
echo "unpaused at $(date -u +%FT%TZ)"; sleep 4
show ov-AllowAll | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log("4s after unpause actionCount", d.actionCount, JSON.stringify(d.recent.slice(-3)))'
echo "== M12 delete by hand ov-Skip, whose run is still open"
show ov-Skip | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log("running before delete", JSON.stringify(d.running))'
t schedule delete -s ov-Skip
t schedule describe -s ov-Skip 2>&1 | tail -1
t workflow list --query "TemporalScheduledById='ov-Skip' AND ExecutionStatus='Running'" -o json | node -e 'const l=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("still running after delete:", l.map(x=>x.execution.workflowId).join(" "))'
echo "== M13 edit by hand: iv-10s-1500ms to every 20s"
t schedule update -s iv-10s-1500ms --interval 20s --task-queue nq --type trigger --workflow-id iv-10s-1500ms 2>&1 | tail -1
show iv-10s-1500ms
echo "== done $(date -u +%FT%TZ)"
```

Output:

```text
== now 2026-12-23T05:31:28Z
== M1 defaults
{"spec":{"interval":[{"interval":"10s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"running":[],"recent":[],"future":["2026-12-23T05:31:30Z","2026-12-23T05:31:40Z","2026-12-23T05:31:50Z"]}
== M2 interval resolution
-- --interval 1500ms
{"spec":{"interval":[{"interval":"1.500s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"running":[],"recent":[],"future":["2026-12-23T05:31:29Z","2026-12-23T05:31:30Z","2026-12-23T05:31:31Z"]}
-- --interval 500ms
Error: Invalid schedule spec: interval is too small
Error: workflow not found for ID: temporal-sys-scheduler:iv-500ms
-- --interval 2500ms
<anonymous_script>:1


SyntaxError: Unexpected end of JSON input
    at JSON.parse (<anonymous>)
    at [eval]:2:16
    at runScriptInThisContext (node:internal/vm:219:10)
    at node:internal/process/execution:485:12
    at [eval]-wrapper:6:24
    at runScriptInContext (node:internal/process/execution:483:60)
    at evalFunction (node:internal/process/execution:317:30)
    at evalTypeScript (node:internal/process/execution:329:3)
    at node:internal/main/eval_string:71:3

Node.js v26.15.1
{"spec":{"interval":[{"interval":"2.500s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"running":[],"recent":[],"future":["2026-12-23T05:31:30Z","2026-12-23T05:31:32Z","2026-12-23T05:31:34Z"]}
-- --interval 10s/1500ms
{"spec":{"interval":[{"interval":"10s","phase":"1.500s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"running":[],"recent":[],"future":["2026-12-23T05:31:31Z","2026-12-23T05:31:41Z","2026-12-23T05:31:51Z"]}
== M3 anchor as start time
-- start time 2026-12-23T05:32:00.250Z (future, fractional)
{"spec":{"interval":[{"interval":"10s","phase":"0s"}],"startTime":"2026-12-23T05:32:00.250Z","jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"running":[],"recent":[],"future":["2026-12-23T05:32:00Z","2026-12-23T05:32:10Z","2026-12-23T05:32:20Z"]}
-- start time 2026-12-23T04:31:28.920Z (past)
{"spec":{"interval":[{"interval":"10s","phase":"3s"}],"startTime":"2026-12-23T04:31:28.920Z","jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"running":[],"recent":[],"future":["2026-12-23T05:31:33Z","2026-12-23T05:31:43Z","2026-12-23T05:31:53Z"]}
== M4 largest interval
-- --interval 2562047h
{"spec":{"interval":[{"interval":"9223369200s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"running":[],"recent":[],"future":[]}

-- --interval 2562048h
Error: invalid interval: time: invalid duration "2562048h"
Error: workflow not found for ID: temporal-sys-scheduler:big-2562048h
<anonymous_script>:1


SyntaxError: Unexpected end of JSON input
    at JSON.parse (<anonymous>)
    at [eval]:2:16
    at runScriptInThisContext (node:internal/vm:219:10)
    at node:internal/process/execution:485:12
    at [eval]-wrapper:6:24
    at runScriptInContext (node:internal/process/execution:483:60)
    at evalFunction (node:internal/process/execution:317:30)
    at evalTypeScript (node:internal/process/execution:329:3)
    at node:internal/main/eval_string:71:3

Node.js v26.15.1

== M5 catch-up window bounds
-- --catchup-window 5s
{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"10s"}
-- --catchup-window 10s
{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"10s"}
-- --catchup-window 8760h
{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"}
-- --catchup-window 87600h
{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"315360000s"}
== M6 overlap with no worker polling nq, interval 3s
created at 2026-12-23T05:31:29Z
-- Skip
{"spec":{"interval":[{"interval":"3s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"actionCount":"1","overlapSkipped":"5","running":["ov-Skip-2026-12-23T05:31:30Z"],"recent":[{"scheduleTime":"2026-12-23T05:31:30Z","actualTime":"2026-12-23T05:31:30.375943Z","id":"ov-Skip-2026-12-23T05:31:30Z"}],"future":["2026-12-23T05:31:48Z","2026-12-23T05:31:51Z","2026-12-23T05:31:54Z"]}
-- BufferOne
{"spec":{"interval":[{"interval":"3s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_BUFFER_ONE","catchupWindow":"31536000s"},"paused":false,"actionCount":"1","overlapSkipped":"4","bufferSize":"1","running":["ov-BufferOne-2026-12-23T05:31:30Z"],"recent":[{"scheduleTime":"2026-12-23T05:31:30Z","actualTime":"2026-12-23T05:31:30.397396Z","id":"ov-BufferOne-2026-12-23T05:31:30Z"}],"future":["2026-12-23T05:31:48Z","2026-12-23T05:31:51Z","2026-12-23T05:31:54Z"]}
-- BufferAll
{"spec":{"interval":[{"interval":"3s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_BUFFER_ALL","catchupWindow":"31536000s"},"paused":false,"actionCount":"1","bufferSize":"5","running":["ov-BufferAll-2026-12-23T05:31:30Z"],"recent":[{"scheduleTime":"2026-12-23T05:31:30Z","actualTime":"2026-12-23T05:31:30.425954Z","id":"ov-BufferAll-2026-12-23T05:31:30Z"}],"future":["2026-12-23T05:31:48Z","2026-12-23T05:31:51Z","2026-12-23T05:31:54Z"]}
-- AllowAll
{"spec":{"interval":[{"interval":"3s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_ALLOW_ALL","catchupWindow":"31536000s"},"paused":false,"actionCount":"6","running":[],"recent":[{"scheduleTime":"2026-12-23T05:31:30Z","actualTime":"2026-12-23T05:31:30.452079Z","id":"ov-AllowAll-2026-12-23T05:31:30Z"},{"scheduleTime":"2026-12-23T05:31:33Z","actualTime":"2026-12-23T05:31:33.041245Z","id":"ov-AllowAll-2026-12-23T05:31:33Z"},{"scheduleTime":"2026-12-23T05:31:36Z","actualTime":"2026-12-23T05:31:36.053128Z","id":"ov-AllowAll-2026-12-23T05:31:36Z"},{"scheduleTime":"2026-12-23T05:31:39Z","actualTime":"2026-12-23T05:31:39.039105Z","id":"ov-AllowAll-2026-12-23T05:31:39Z"},{"scheduleTime":"2026-12-23T05:31:42Z","actualTime":"2026-12-23T05:31:42.034067Z","id":"ov-AllowAll-2026-12-23T05:31:42Z"},{"scheduleTime":"2026-12-23T05:31:45Z","actualTime":"2026-12-23T05:31:45.060823Z","id":"ov-AllowAll-2026-12-23T05:31:45Z"}],"future":["2026-12-23T05:31:48Z","2026-12-23T05:31:51Z","2026-12-23T05:31:54Z"]}
== M7 pause on failure, runs timing out after 2s
-- pf-on
{"spec":{"interval":[{"interval":"3s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_ALLOW_ALL","catchupWindow":"31536000s","pauseOnFailure":true},"paused":false,"actionCount":"6","running":[],"recent":[{"scheduleTime":"2026-12-23T05:31:30Z","actualTime":"2026-12-23T05:31:30.480159Z","id":"pf-on-2026-12-23T05:31:30Z"},{"scheduleTime":"2026-12-23T05:31:33Z","actualTime":"2026-12-23T05:31:33.062068Z","id":"pf-on-2026-12-23T05:31:33Z"},{"scheduleTime":"2026-12-23T05:31:36Z","actualTime":"2026-12-23T05:31:36.056058Z","id":"pf-on-2026-12-23T05:31:36Z"},{"scheduleTime":"2026-12-23T05:31:39Z","actualTime":"2026-12-23T05:31:39.050127Z","id":"pf-on-2026-12-23T05:31:39Z"},{"scheduleTime":"2026-12-23T05:31:42Z","actualTime":"2026-12-23T05:31:42.057327Z","id":"pf-on-2026-12-23T05:31:42Z"},{"scheduleTime":"2026-12-23T05:31:45Z","actualTime":"2026-12-23T05:31:45.045514Z","id":"pf-on-2026-12-23T05:31:45Z"}],"future":["2026-12-23T05:31:48Z","2026-12-23T05:31:51Z","2026-12-23T05:31:54Z"]}
-- pf-off
{"spec":{"interval":[{"interval":"3s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_ALLOW_ALL","catchupWindow":"31536000s"},"paused":false,"actionCount":"6","running":[],"recent":[{"scheduleTime":"2026-12-23T05:31:30Z","actualTime":"2026-12-23T05:31:30.507566Z","id":"pf-off-2026-12-23T05:31:30Z"},{"scheduleTime":"2026-12-23T05:31:33Z","actualTime":"2026-12-23T05:31:33.035347Z","id":"pf-off-2026-12-23T05:31:33Z"},{"scheduleTime":"2026-12-23T05:31:36Z","actualTime":"2026-12-23T05:31:36.068660Z","id":"pf-off-2026-12-23T05:31:36Z"},{"scheduleTime":"2026-12-23T05:31:39Z","actualTime":"2026-12-23T05:31:39.053061Z","id":"pf-off-2026-12-23T05:31:39Z"},{"scheduleTime":"2026-12-23T05:31:42Z","actualTime":"2026-12-23T05:31:42.040225Z","id":"pf-off-2026-12-23T05:31:42Z"},{"scheduleTime":"2026-12-23T05:31:45Z","actualTime":"2026-12-23T05:31:45.050468Z","id":"pf-off-2026-12-23T05:31:45Z"}],"future":["2026-12-23T05:31:48Z","2026-12-23T05:31:51Z","2026-12-23T05:31:54Z"]}
== M8 a scheduled run's id and search attributes
workflow ov-AllowAll-2026-12-23T05:31:30Z
{"type":{"name":"trigger"},"startTime":"2026-12-23T05:31:30.450505Z","taskQueue":"nq","searchAttributes":{"indexedFields":{"TemporalScheduledById":{"metadata":{"encoding":"anNvbi9wbGFpbg==","type":"S2V5d29yZA=="},"data":"Im92LUFsbG93QWxsIg=="},"TemporalScheduledStartTime":{"metadata":{"encoding":"anNvbi9wbGFpbg==","type":"RGF0ZXRpbWU="},"data":"IjIwMjYtMTItMjNUMDU6MzE6MzBaIg=="}}}}
== M9 trigger by hand on ov-AllowAll at 2026-12-23T05:31:45.3NZ
Trigger request sent
ov-AllowAll-2026-12-23T05:31:45Z 2026-12-23T05:31:45.057448Z {"metadata":{"encoding":"anNvbi9wbGFpbg==","type":"RGF0ZXRpbWU="},"data":"IjIwMjYtMTItMjNUMDU6MzE6NDVaIg=="}
ov-AllowAll-2026-12-23T05:31:42Z 2026-12-23T05:31:42.027822Z {"metadata":{"encoding":"anNvbi9wbGFpbg==","type":"RGF0ZXRpbWU="},"data":"IjIwMjYtMTItMjNUMDU6MzE6NDJaIg=="}
ov-AllowAll-2026-12-23T05:31:39Z 2026-12-23T05:31:39.031316Z {"metadata":{"encoding":"anNvbi9wbGFpbg==","type":"RGF0ZXRpbWU="},"data":"IjIwMjYtMTItMjNUMDU6MzE6MzlaIg=="}
ov-AllowAll-2026-12-23T05:31:36Z 2026-12-23T05:31:36.048253Z {"metadata":{"encoding":"anNvbi9wbGFpbg==","type":"RGF0ZXRpbWU="},"data":"IjIwMjYtMTItMjNUMDU6MzE6MzZaIg=="}
== M10 backfill on ov-AllowAll for [now-60s, now-50s]
Backfill request sent
ov-AllowAll-2026-12-23T05:31:48Z 2026-12-23T05:31:48.035713Z
ov-AllowAll-2026-12-23T05:30:57Z 2026-12-23T05:31:47.985403Z
ov-AllowAll-2026-12-23T05:30:54Z 2026-12-23T05:31:47.978542Z
ov-AllowAll-2026-12-23T05:30:51Z 2026-12-23T05:31:47.972355Z
ov-AllowAll-2026-12-23T05:30:48Z 2026-12-23T05:31:47.964110Z
ov-AllowAll-2026-12-23T05:31:45Z 2026-12-23T05:31:45.057448Z
== M11 pause by hand on ov-BufferAll and ov-AllowAll for 10s
before pause actionCount 11
paused at 2026-12-23T05:31:50Z
{"paused":true,"notes":"measuring","actionCount":"11"}
BufferAll paused {"actionCount":"1","bufferSize":"6"}
after 10s paused actionCount 11
BufferAll after 10s paused {"actionCount":"1","bufferSize":"6"}
unpaused at 2026-12-23T05:32:00Z
4s after unpause actionCount 12 [{"scheduleTime":"2026-12-23T05:30:57Z","actualTime":"2026-12-23T05:31:47.987365Z","id":"ov-AllowAll-2026-12-23T05:30:57Z"},{"scheduleTime":"2026-12-23T05:31:48Z","actualTime":"2026-12-23T05:31:48.037714Z","id":"ov-AllowAll-2026-12-23T05:31:48Z"},{"scheduleTime":"2026-12-23T05:32:03Z","actualTime":"2026-12-23T05:32:03.057028Z","id":"ov-AllowAll-2026-12-23T05:32:03Z"}]
== M12 delete by hand ov-Skip, whose run is still open
running before delete ["ov-Skip-2026-12-23T05:31:30Z"]
Schedule deleted
Error: schedule not found
still running after delete: ov-Skip-2026-12-23T05:31:30Z
== M13 edit by hand: iv-10s-1500ms to every 20s
{"spec":{"interval":[{"interval":"20s","phase":"0s"}],"jitter":"0s"},"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"actionCount":"1","overlapSkipped":"3","running":["iv-10s-1500ms-2026-12-23T05:31:31Z"],"recent":[{"scheduleTime":"2026-12-23T05:31:31Z","actualTime":"2026-12-23T05:31:31.023219Z","id":"iv-10s-1500ms-2026-12-23T05:31:31Z"}],"future":["2026-12-23T05:32:20Z","2026-12-23T05:32:40Z","2026-12-23T05:33:00Z"]}
== done 2026-12-23T05:32:04Z

[exited with code 0]
```

### `m2.sh`

```sh
#!/bin/zsh
# ABOUTME: Card 1638's second measurement: what a Schedule starts after its Service was stopped for 40 s, under each
# overlap policy and two catch-up windows. Each run times out after 1 s, so no earlier run is open at the outage.
D=${0:A:h}; cd $D; read P H M < ports
t() { ./temporal --address 127.0.0.1:$P -n m "$@"; }
for ov in Skip BufferAll AllowAll; do
  t schedule create -s co-$ov --interval 5s --overlap-policy $ov --catchup-window 8760h --execution-timeout 1s --task-queue nq2 --type trigger --workflow-id co-$ov | tail -1
done
t schedule create -s co-cw10 --interval 5s --overlap-policy AllowAll --catchup-window 10s --execution-timeout 1s --task-queue nq2 --type trigger --workflow-id co-cw10 | tail -1
echo "created at $(date -u +%FT%TZ)"; sleep 12
$D/srv.sh stop
sleep 40
$D/srv.sh start
sleep 15
for s in co-Skip co-BufferAll co-AllowAll co-cw10; do
  echo "-- $s"
  t schedule describe -s $s -o json | node -e '
    const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const i=d.info;
    console.log(JSON.stringify({actionCount:i.actionCount, missedCatchupWindow:i.missedCatchupWindow, overlapSkipped:i.overlapSkipped, bufferDropped:i.bufferDropped}));
    for (const a of i.recentActions??[]) console.log("  scheduled", a.scheduleTime, "started", a.actualTime)'
done
echo "== done $(date -u +%FT%TZ)"
```

Output:

```text
created at 2026-12-23T05:34:56Z
stopped pid (recorded) at 2026-12-23T05:35:09Z
started pid (recorded) at 2026-12-23T05:35:50Z
-- co-Skip
{"actionCount":"6","overlapSkipped":"8"}
  scheduled 2026-12-23T05:35:00Z started 2026-12-23T05:35:00.104802Z
  scheduled 2026-12-23T05:35:05Z started 2026-12-23T05:35:05.075658Z
  scheduled 2026-12-23T05:35:10Z started 2026-12-23T05:35:50.332983Z
  scheduled 2026-12-23T05:35:55Z started 2026-12-23T05:35:55.092427Z
  scheduled 2026-12-23T05:36:00Z started 2026-12-23T05:36:00.131532Z
  scheduled 2026-12-23T05:36:05Z started 2026-12-23T05:36:05.078959Z
-- co-BufferAll
{"actionCount":"14"}
  scheduled 2026-12-23T05:35:20Z started 2026-12-23T05:35:52.560818Z
  scheduled 2026-12-23T05:35:25Z started 2026-12-23T05:35:53.793886Z
  scheduled 2026-12-23T05:35:30Z started 2026-12-23T05:35:54.892414Z
  scheduled 2026-12-23T05:35:35Z started 2026-12-23T05:35:55.940546Z
  scheduled 2026-12-23T05:35:40Z started 2026-12-23T05:35:56.981098Z
  scheduled 2026-12-23T05:35:45Z started 2026-12-23T05:35:58.005706Z
  scheduled 2026-12-23T05:35:50Z started 2026-12-23T05:35:59.035044Z
  scheduled 2026-12-23T05:35:55Z started 2026-12-23T05:36:00.124871Z
  scheduled 2026-12-23T05:36:00Z started 2026-12-23T05:36:01.150581Z
  scheduled 2026-12-23T05:36:05Z started 2026-12-23T05:36:05.036013Z
-- co-AllowAll
{"actionCount":"14"}
  scheduled 2026-12-23T05:35:20Z started 2026-12-23T05:35:51.003506Z
  scheduled 2026-12-23T05:35:25Z started 2026-12-23T05:35:51.260377Z
  scheduled 2026-12-23T05:35:30Z started 2026-12-23T05:35:51.561165Z
  scheduled 2026-12-23T05:35:35Z started 2026-12-23T05:35:51.836796Z
  scheduled 2026-12-23T05:35:40Z started 2026-12-23T05:35:52.135812Z
  scheduled 2026-12-23T05:35:45Z started 2026-12-23T05:35:52.360899Z
  scheduled 2026-12-23T05:35:50Z started 2026-12-23T05:35:52.631594Z
  scheduled 2026-12-23T05:35:55Z started 2026-12-23T05:35:55.159976Z
  scheduled 2026-12-23T05:36:00Z started 2026-12-23T05:36:00.067479Z
  scheduled 2026-12-23T05:36:05Z started 2026-12-23T05:36:05.090649Z
-- co-cw10
{"actionCount":"8","missedCatchupWindow":"6"}
  scheduled 2026-12-23T05:35:00Z started 2026-12-23T05:35:00.085755Z
  scheduled 2026-12-23T05:35:05Z started 2026-12-23T05:35:05.030726Z
  scheduled 2026-12-23T05:35:40Z started 2026-12-23T05:35:50.228398Z
  scheduled 2026-12-23T05:35:45Z started 2026-12-23T05:35:50.595305Z
  scheduled 2026-12-23T05:35:50Z started 2026-12-23T05:35:50.929501Z
  scheduled 2026-12-23T05:35:55Z started 2026-12-23T05:35:55.131886Z
  scheduled 2026-12-23T05:36:00Z started 2026-12-23T05:36:00.081816Z
  scheduled 2026-12-23T05:36:05Z started 2026-12-23T05:36:05.051643Z
== done 2026-12-23T05:36:05Z

[exited with code 0]
```

### `m3.sh`

```sh
#!/bin/zsh
# ABOUTME: Card 1638's third measurement: the times a Schedule acts at for a non-whole-second interval, phase and
# start time, an anchor as start time with its phase, a past start time, a trigger by hand, a terminate under
# BufferAll and Skip, and the largest interval that still has a next action.
D=${0:A:h}; cd $D; read P H M < ports
t() { ./temporal --address 127.0.0.1:$P -n m "$@"; }
mk() { local id=$1; shift; t schedule create -s $id --task-queue nq3 --type trigger --workflow-id $id "$@" 2>&1 | tail -1; }
acts() { t schedule describe -s $1 -o json | node -e '
  const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const i=d.info??{};
  console.log(JSON.stringify({actionCount:i.actionCount, running:(i.runningWorkflows??[]).map(w=>w.workflowId), bufferSize:i.bufferSize,
    recent:(i.recentActions??[]).map(a=>[a.scheduleTime,a.actualTime]), future:(i.futureActionTimes??[]).slice(0,3)}))'; }
echo "== now $(date -u +%FT%TZ)"
echo "== R1 actions of 1500ms, 2500ms and 10s/1500ms, each run timing out after 1s"
mk r-1500 --interval 1500ms --overlap-policy AllowAll --execution-timeout 1s
mk r-2500 --interval 2500ms --overlap-policy AllowAll --execution-timeout 1s
mk r-ph --interval 10s/1500ms --overlap-policy AllowAll --execution-timeout 1s
st=$(node -e 'const t=Math.ceil(Date.now()/1000)*1000+3250; console.log(new Date(t).toISOString())')
echo "-- start time $st"; mk r-st --interval 2s --start-time $st --overlap-policy AllowAll --execution-timeout 1s
echo "== R2 an anchor as start time with its phase: interval 7s, anchor a whole second 5s ahead"
A=$(node -e 'console.log(Math.ceil(Date.now()/1000)+5)')
ph=$(( A % 7 ))
Aiso=$(node -e "console.log(new Date($A*1000).toISOString())")
echo "anchor $Aiso, epoch seconds $A, phase $ph s"
mk r-anchor --interval 7s/${ph}s --start-time $Aiso --overlap-policy AllowAll --execution-timeout 1s
acts r-anchor
echo "== R3 a start time an hour past"
past=$(node -e 'console.log(new Date(Math.floor(Date.now()/1000)*1000-3600000).toISOString())')
mk r-past --interval 600s --start-time $past --overlap-policy AllowAll --execution-timeout 1s
echo "== R4 BufferAll and Skip at 2s, no worker"
mk r-buf --interval 2s --overlap-policy BufferAll
mk r-skip --interval 2s --overlap-policy Skip
sleep 12
for s in r-1500 r-2500 r-ph r-st r-anchor r-past; do echo "-- $s"; acts $s; done
echo "== R4 terminate each one's open run at $(date -u +%FT%TZ)"
for s in r-buf r-skip; do
  acts $s
  w=$(t schedule describe -s $s -o json | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.info.runningWorkflows[0].workflowId)')
  t workflow terminate -w $w --reason measuring >/dev/null && echo "terminated $w"
done
sleep 1.5
for s in r-buf r-skip; do echo "-- $s 1.5s after"; acts $s; done
echo "== R5 trigger by hand of an hourly schedule, at $(date -u +%FT%TZ)"
mk r-hand --interval 3600s/1234s --overlap-policy AllowAll --execution-timeout 1s
t schedule trigger -s r-hand; sleep 2
t workflow list --query "TemporalScheduledById='r-hand'" -o json | node -e 'const l=JSON.parse(require("fs").readFileSync(0,"utf8")); for (const x of l) { const sa=x.searchAttributes?.indexedFields?.TemporalScheduledStartTime; console.log(x.execution.workflowId, x.startTime, sa ? Buffer.from(sa.data,"base64").toString() : "-") }'
acts r-hand
echo "== R6 the largest interval with a next action"
for iv in 876000h 2190000h 2400000h 2500000h 2562047h; do mk big-$iv --interval $iv >/dev/null; echo "-- $iv"; acts big-$iv; done
echo "== done $(date -u +%FT%TZ)"
```

Output:

```text
== now 2026-12-23T05:33:04Z
== R1 actions of 1500ms, 2500ms and 10s/1500ms, each run timing out after 1s
-- start time 2026-12-23T05:33:08.250Z
== R2 an anchor as start time with its phase: interval 7s, anchor a whole second 5s ahead
anchor 2026-12-23T05:33:10.000Z, epoch seconds 1798003990, phase 6 s
{"running":[],"recent":[],"future":["2026-12-23T05:33:10Z","2026-12-23T05:33:17Z","2026-12-23T05:33:24Z"]}
== R3 a start time an hour past
== R4 BufferAll and Skip at 2s, no worker
-- r-1500
{"actionCount":"12","running":[],"recent":[["2026-12-23T05:33:07Z","2026-12-23T05:33:07.188956Z"],["2026-12-23T05:33:08Z","2026-12-23T05:33:08.207179Z"],["2026-12-23T05:33:09Z","2026-12-23T05:33:09.227634Z"],["2026-12-23T05:33:10Z","2026-12-23T05:33:10.242057Z"],["2026-12-23T05:33:11Z","2026-12-23T05:33:11.263648Z"],["2026-12-23T05:33:12Z","2026-12-23T05:33:12.282059Z"],["2026-12-23T05:33:13Z","2026-12-23T05:33:13.301899Z"],["2026-12-23T05:33:14Z","2026-12-23T05:33:14.328831Z"],["2026-12-23T05:33:15Z","2026-12-23T05:33:15.354033Z"],["2026-12-23T05:33:16Z","2026-12-23T05:33:16.379381Z"]],"future":["2026-12-23T05:33:17Z","2026-12-23T05:33:18Z","2026-12-23T05:33:19Z"]}
-- r-2500
{"actionCount":"6","running":[],"recent":[["2026-12-23T05:33:06Z","2026-12-23T05:33:06.071043Z"],["2026-12-23T05:33:08Z","2026-12-23T05:33:08.060420Z"],["2026-12-23T05:33:10Z","2026-12-23T05:33:10.051329Z"],["2026-12-23T05:33:12Z","2026-12-23T05:33:12.061495Z"],["2026-12-23T05:33:14Z","2026-12-23T05:33:14.028986Z"],["2026-12-23T05:33:16Z","2026-12-23T05:33:16.058612Z"]],"future":["2026-12-23T05:33:18Z","2026-12-23T05:33:20Z","2026-12-23T05:33:22Z"]}
-- r-ph
{"actionCount":"1","running":[],"recent":[["2026-12-23T05:33:11Z","2026-12-23T05:33:11.021196Z"]],"future":["2026-12-23T05:33:21Z","2026-12-23T05:33:31Z","2026-12-23T05:33:41Z"]}
-- r-st
{"actionCount":"5","running":[],"recent":[["2026-12-23T05:33:08Z","2026-12-23T05:33:08.050892Z"],["2026-12-23T05:33:10Z","2026-12-23T05:33:10.087972Z"],["2026-12-23T05:33:12Z","2026-12-23T05:33:12.068468Z"],["2026-12-23T05:33:14Z","2026-12-23T05:33:14.033552Z"],["2026-12-23T05:33:16Z","2026-12-23T05:33:16.041805Z"]],"future":["2026-12-23T05:33:18Z","2026-12-23T05:33:20Z","2026-12-23T05:33:22Z"]}
-- r-anchor
{"actionCount":"1","running":[],"recent":[["2026-12-23T05:33:10Z","2026-12-23T05:33:10.075764Z"]],"future":["2026-12-23T05:33:17Z","2026-12-23T05:33:24Z","2026-12-23T05:33:31Z"]}
-- r-past
{"running":[],"recent":[],"future":["2026-12-23T05:40:00Z","2026-12-23T05:50:00Z","2026-12-23T06:00:00Z"]}
== R4 terminate each one's open run at 2026-12-23T05:33:16Z
{"actionCount":"1","running":["r-buf-2026-12-23T05:33:06Z"],"bufferSize":"5","recent":[["2026-12-23T05:33:06Z","2026-12-23T05:33:06.049802Z"]],"future":["2026-12-23T05:33:18Z","2026-12-23T05:33:20Z","2026-12-23T05:33:22Z"]}
terminated r-buf-2026-12-23T05:33:06Z
{"actionCount":"1","running":["r-skip-2026-12-23T05:33:06Z"],"recent":[["2026-12-23T05:33:06Z","2026-12-23T05:33:06.086926Z"]],"future":["2026-12-23T05:33:18Z","2026-12-23T05:33:20Z","2026-12-23T05:33:22Z"]}
terminated r-skip-2026-12-23T05:33:06Z
-- r-buf 1.5s after
{"actionCount":"2","running":["r-buf-2026-12-23T05:33:08Z"],"bufferSize":"5","recent":[["2026-12-23T05:33:06Z","2026-12-23T05:33:06.049802Z"],["2026-12-23T05:33:08Z","2026-12-23T05:33:16.811177Z"]],"future":["2026-12-23T05:33:20Z","2026-12-23T05:33:22Z","2026-12-23T05:33:24Z"]}
-- r-skip 1.5s after
{"actionCount":"2","running":["r-skip-2026-12-23T05:33:18Z"],"recent":[["2026-12-23T05:33:06Z","2026-12-23T05:33:06.086926Z"],["2026-12-23T05:33:18Z","2026-12-23T05:33:18.092089Z"]],"future":["2026-12-23T05:33:20Z","2026-12-23T05:33:22Z","2026-12-23T05:33:24Z"]}
== R5 trigger by hand of an hourly schedule, at 2026-12-23T05:33:18Z
Trigger request sent
r-hand-2026-12-23T05:33:18Z 2026-12-23T05:33:18.538119Z "2026-12-23T05:33:18Z"
{"actionCount":"1","running":[],"recent":[["2026-12-23T05:33:18.533347Z","2026-12-23T05:33:18.540653Z"]],"future":["2026-12-23T06:20:34Z","2026-12-23T07:20:34Z","2026-12-23T08:20:34Z"]}
== R6 the largest interval with a next action
-- 876000h
{"running":[],"recent":[],"future":["2069-12-07T00:00:00Z"]}
-- 2190000h
{"running":[],"recent":[],"future":[]}
-- 2400000h
{"running":[],"recent":[],"future":[]}
-- 2500000h
{"running":[],"recent":[],"future":[]}
-- 2562047h
{"running":[],"recent":[],"future":[]}
== done 2026-12-23T05:33:20Z
zsh:1: === not found

[exited with code 0]
```

### `m4.sh`

```sh
#!/bin/zsh
# ABOUTME: Card 1638's fourth measurement: the latest time a Schedule still plans an action at, by interval and by a
# start time in the future, and what the SDK stores for intervals past the CLI's largest duration.
D=${0:A:h}; cd $D; read P H M < ports
t() { ./temporal --address 127.0.0.1:$P -n m "$@"; }
fut() { t schedule describe -s $1 -o json | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(JSON.stringify(d.schedule.spec.interval), JSON.stringify((d.info.futureActionTimes??[]).slice(0,2)))'; }
echo "== now $(date -u +%FT%TZ)"
for y in 110 120 130 140 150 175 200; do
  h=$(( y * 8766 )); t schedule create -s h-$y --interval ${h}h --task-queue nq4 --type trigger --workflow-id h-$y >/dev/null 2>&1
  echo "-- interval ${y} years (${h}h)"; fut h-$y
done
echo "-- interval 250 years with a start time and phase a minute ahead"
A=$(node -e 'console.log(Math.ceil(Date.now()/1000)+60)'); Aiso=$(node -e "console.log(new Date($A*1000).toISOString())")
t schedule create -s h-anchor --interval 2191500h/${A}s --start-time $Aiso --task-queue nq4 --type trigger --workflow-id h-anchor 2>&1 | tail -1
fut h-anchor
echo "== SDK"; node sdk.mjs
echo "== done $(date -u +%FT%TZ)"
```

Output:

```text
== now 2026-12-23T05:33:58Z
-- interval 110 years (964260h)
[{"interval":"3471336000s","phase":"0s"}] ["2080-01-01T12:00:00Z"]
-- interval 120 years (1051920h)
[{"interval":"3786912000s","phase":"0s"}] ["2090-01-01T00:00:00Z"]
-- interval 130 years (1139580h)
[{"interval":"4102488000s","phase":"0s"}] ["2100-01-01T12:00:00Z"]
-- interval 140 years (1227240h)
[{"interval":"4418064000s","phase":"0s"}] []
-- interval 150 years (1314900h)
[{"interval":"4733640000s","phase":"0s"}] []
-- interval 175 years (1534050h)
[{"interval":"5522580000s","phase":"0s"}] []
-- interval 200 years (1753200h)
[{"interval":"6311520000s","phase":"0s"}] []
-- interval 250 years with a start time and phase a minute ahead
[{"interval":"7889400000s","phase":"1798004099s"}] []
== SDK
sdk-292y every ms 9208512000000 => stored [{"every":9208512000000}] next []
sdk-300y every ms 9460800000000 => stored [{"every":9460800000000}] next []
sdk-10000y every ms 315360000000000 => stored [{"every":315360000000000}] next []
sdk-max-safe every ms 9007199254740991 => refused: interval is not a valid duration: proto: duration (seconds:9007199254740  nanos:991000000) exceeds +10000 years
== done 2026-12-23T05:33:59Z
```

### `sdk.mjs`

```js
// ABOUTME: Card 1638's SDK probe: what the dev server stores and plans for a Schedule interval past the CLI's
// largest duration, created through @temporalio/client 1.27.0, the version package-lock.json holds.
import { readFileSync } from 'node:fs';
import { Connection, Client } from '@temporalio/client';

const [port] = readFileSync(new URL('./ports', import.meta.url), 'utf8').trim().split(' ');
const connection = await Connection.connect({ address: `127.0.0.1:${port}` });
const client = new Client({ connection, namespace: 'm' });
const day = 86_400_000;
const cases = [
  ['sdk-292y', 292 * 365 * day],
  ['sdk-300y', 300 * 365 * day],
  ['sdk-10000y', 10_000 * 365 * day],
  ['sdk-max-safe', Number.MAX_SAFE_INTEGER],
];
for (const [id, every] of cases) {
  try {
    const handle = await client.schedule.create({
      scheduleId: id,
      spec: { intervals: [{ every }] },
      action: { type: 'startWorkflow', workflowType: 'trigger', workflowId: id, taskQueue: 'nq3' },
    });
    const d = await handle.describe();
    console.log(id, 'every ms', every, '=> stored', JSON.stringify(d.spec.intervals), 'next', JSON.stringify(d.info.nextActionTimes.slice(0, 2)));
  } catch (error) {
    console.log(id, 'every ms', every, '=> refused:', error.message);
  }
}
await connection.close();
```

### `m5.sh`

```sh
#!/bin/zsh
# ABOUTME: Card 1638's fifth measurement: whether a Schedule of 100 years of 365 days, anchored a minute ahead or
# 50 years back, plans its next action at the anchor's occurrence.
D=${0:A:h}; cd $D; read P H M < ports
t() { ./temporal --address 127.0.0.1:$P -n m "$@"; }
fut() { t schedule describe -s $1 -o json | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(JSON.stringify(d.schedule.spec), JSON.stringify((d.info.futureActionTimes??[]).slice(0,2)))'; }
I=3153600000
echo "== now $(date -u +%FT%TZ)"
A=$(node -e 'console.log(Math.ceil(Date.now()/1000)+60)'); Aiso=$(node -e "console.log(new Date($A*1000).toISOString())")
echo "-- anchor $Aiso, interval ${I}s, phase $(( A % I ))s"
t schedule create -s c-ahead --interval ${I}s/$(( A % I ))s --start-time $Aiso --task-queue nq5 --type trigger --workflow-id c-ahead 2>&1 | tail -1; fut c-ahead
B=$(( A - 1576800000 )); Biso=$(node -e "console.log(new Date($B*1000).toISOString())")
echo "-- anchor $Biso, interval ${I}s, phase $(( B % I ))s"
t schedule create -s c-back --interval ${I}s/$(( B % I ))s --start-time $Biso --task-queue nq5 --type trigger --workflow-id c-back 2>&1 | tail -1; fut c-back
echo "== done $(date -u +%FT%TZ)"
```

Output:

```text
== now 2026-12-23T05:34:20Z
-- anchor 2026-12-23T05:35:21.000Z, interval 3153600000s, phase 1798004121s
{"interval":[{"interval":"3153600000s","phase":"1798004121s"}],"startTime":"2026-12-23T05:35:21Z","jitter":"0s"} []
-- anchor 1977-01-04T05:35:21.000Z, interval 3153600000s, phase 221204121s
{"interval":[{"interval":"3153600000s","phase":"221204121s"}],"startTime":"1977-01-04T05:35:21Z","jitter":"0s"} ["2076-12-10T05:35:21Z"]
== done 2026-12-23T05:34:20Z
```

### `m6.sh`

```sh
#!/bin/zsh
# ABOUTME: Card 1638's sixth measurement: a 365-day interval anchored a minute ahead and a year and a day back, and a
# 1-day interval whose start time falls in 2099 and in 2111.
D=${0:A:h}; cd $D; read P H M < ports
t() { ./temporal --address 127.0.0.1:$P -n m "$@"; }
fut() { t schedule describe -s $1 -o json | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(JSON.stringify(d.schedule.spec), JSON.stringify((d.info.futureActionTimes??[]).slice(0,2)))'; }
I=31536000
echo "== now $(date -u +%FT%TZ)"
A=$(node -e 'console.log(Math.ceil(Date.now()/1000)+60)'); Aiso=$(node -e "console.log(new Date($A*1000).toISOString())")
echo "-- anchor $Aiso, interval ${I}s, phase $(( A % I ))s"
t schedule create -s y-ahead --interval ${I}s/$(( A % I ))s --start-time $Aiso --task-queue nq6 --type trigger --workflow-id y-ahead 2>&1 | tail -1; fut y-ahead
B=$(( A - I - 86400 )); Biso=$(node -e "console.log(new Date($B*1000).toISOString())")
echo "-- anchor $Biso, interval ${I}s, phase $(( B % I ))s"
t schedule create -s y-back --interval ${I}s/$(( B % I ))s --start-time $Biso --task-queue nq6 --type trigger --workflow-id y-back 2>&1 | tail -1; fut y-back
for st in 2099-12-31T00:00:00Z 2111-01-01T00:00:00Z; do
  echo "-- interval 86400s, start time $st"
  t schedule create -s d-${st%%-*} --interval 86400s --start-time $st --task-queue nq6 --type trigger --workflow-id d-${st%%-*} 2>&1 | tail -1; fut d-${st%%-*}
done
echo "== done $(date -u +%FT%TZ)"
```

Output:

```text
== now 2026-12-23T05:34:47Z
-- anchor 2026-12-23T05:35:48.000Z, interval 31536000s, phase 452148s
{"interval":[{"interval":"31536000s","phase":"452148s"}],"startTime":"2026-12-23T05:35:48Z","jitter":"0s"} ["2026-12-23T05:35:48Z","2027-12-23T05:35:48Z"]
-- anchor 2025-12-22T05:35:48.000Z, interval 31536000s, phase 365748s
{"interval":[{"interval":"31536000s","phase":"365748s"}],"startTime":"2025-12-22T05:35:48Z","jitter":"0s"} ["2027-12-22T05:35:48Z","2028-12-21T05:35:48Z"]
-- interval 86400s, start time 2099-12-31T00:00:00Z
{"interval":[{"interval":"86400s","phase":"0s"}],"startTime":"2099-12-31T00:00:00Z","jitter":"0s"} ["2099-12-31T00:00:00Z","2100-01-01T00:00:00Z"]
-- interval 86400s, start time 2111-01-01T00:00:00Z
{"interval":[{"interval":"86400s","phase":"0s"}],"startTime":"2111-01-01T00:00:00Z","jitter":"0s"} []
== done 2026-12-23T05:34:47Z
```

### `m7.sh`

```sh
#!/bin/zsh
# ABOUTME: Card 1638's seventh measurement: whether a Schedule under the overlap policy Skip pauses itself when its
# runs time out, with pause on failure on and off.
D=${0:A:h}; cd $D; read P H M < ports
t() { ./temporal --address 127.0.0.1:$P -n m "$@"; }
for p in on off; do
  flag=(); [[ $p == on ]] && flag=(--pause-on-failure)
  t schedule create -s sk-pf-$p --interval 3s --overlap-policy Skip --execution-timeout 1s $flag --task-queue nq7 --type trigger --workflow-id sk-pf-$p | tail -1
done
echo "created at $(date -u +%FT%TZ)"; sleep 10
for p in on off; do
  echo "-- pause on failure $p"
  t schedule describe -s sk-pf-$p -o json | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(JSON.stringify({policies:d.schedule.policies, paused:d.schedule.state?.paused??false, notes:d.schedule.state?.notes, actionCount:d.info.actionCount}))'
done
echo "== done $(date -u +%FT%TZ)"
```

Output:

```text
created at 2026-12-23T05:37:42Z
-- pause on failure on
{"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s","pauseOnFailure":true},"paused":true,"notes":"paused due to workflow timeout: sk-pf-on-2026-12-23T05:37:45Z","actionCount":"1"}
-- pause on failure off
{"policies":{"overlapPolicy":"SCHEDULE_OVERLAP_POLICY_SKIP","catchupWindow":"31536000s"},"paused":false,"actionCount":"3"}
== done 2026-12-23T05:37:52Z

[exited with code 0]
```

`m3.sh`'s last line, `zsh:1: === not found`, came from the command that ran it, which tried to
echo a separator before the SDK probe. The probe ran again inside `m4.sh`.

## The clock Node reads on macOS

`D43`'s notes cite libuv's `src/unix/darwin.c` on its `v1.x` branch, read on 2026-12-23. Its
`uv__hrtime` returns `mach_continuous_time() * timebase.numer / timebase.denom`, a clock that runs
on while the host sleeps. That is why the delta tells a sleep by lateness, not by comparing clocks.
