ABOUTME: Spike findings for card #1501: whether a normal macOS user can end every process descended from a dispatch,
the immediate double fork included, when the supervisor ends it and after the supervisor is killed outright.

# Ending a dispatch's whole tree on macOS as a normal user

[#1894](https://github.com/williacj/rigger/issues/1894) replaced the laptop's home path in this
report and its evidence, and a digest, byte count or statement of exactness here describes the files as they
stood at `f47f4d5f628b681169dadb9d9188942908331309`.

## The answer

**Yes, at both endings, by either of two routes.** The figures come from 30 counted runs for each of 18
routes and endings, 540 in all, made on the laptop on 2026-11-30.

- **Main's route alone missed M7, the immediate double fork's grandchild, in every run:** 30 of 30 at X1 and
  30 of 30 at X2. It ended M1 to M6 in every run, which closes #1430's M3 and M6 escapes.
- **`main+kq` ended every member and left the control alive in every run, at both endings.** This is a
  kqueue watcher beside the tracker. The watcher takes `EVFILT_PROC` `NOTE_FORK` events on each process it
  holds, and lists the forking process's children (`proc_listchildpids`). It uses public interfaces only,
  and needs no host change and no prompt. The watcher process itself used 0.0 ms of processor time over 60 s
  while the fixture slept. The tracker beside it costs what main's route costs, and the `ps` children inside
  that cost were not measured over the same interval ("Processor time").
  It is a race: it holds I1 and I2 only because it reads them before they exit. It won all 120 runs of
  `kq` and `main+kq`, against the perl fixture, at one-minute loads of 4.88 and below.
- **`job+coal` ended every member and left the control alive in every run, at both endings.** Each dispatch
  runs as a launchd job of its own, and the route reads that job's resource coalition. It has no race. The
  kernel puts every descendant into the job's coalition at fork, and neither `setsid` nor reparenting
  takes it out. It costs a launchd job per dispatch, which is a host change, and it reads a private
  `proc_pidinfo` flavour.
- **The other routes failed.**
  - The group kill alone, the baseline, missed M3, M6 and M7.
  - launchd's own job containment missed M3, M6 and M7, as #744 found it would.
  - A unique-parent poll at 20 ms missed M7.
  - The responsible process missed M7 at X2.
  - The resource coalition, without a job of its own, ended the control in every run.
- **No check found a signal from Rigger's kill code reaching a pid outside the process record.**
  - The record holds 4,822 calls in all (s150):
    - 3,303 are signal-0 probes, which deliver no signal and are not checked;
    - 1,400 were checked, and none reached outside the record;
    - 119 could not be checked, because their checker was killed mid-read.
  - 117 of the 119 are in counted runs. Each is the group kill of that run's own process group, which the
    run's records show held only the spike's processes. That rests on a rule of the system, not on a read
    taken at the kill ("Targets outside the record").

I recommend `main+kq`, with the race measured before it ships, and `job+coal` as the fallback.
"Recommendation" gives both, with what would reverse the choice. This report hands over evidence, and
changes no code, requirement, recorded decision or `ARCHITECTURE.md` section.

## What ran, and where

Every command the spike ran on the laptop went through its step runner, except those "What failed" lists.
The runner is `docs/spikes/macos-whole-tree-as-a-user/source/go` and `docs/spikes/macos-whole-tree-as-a-user/source/src/orch.mjs`, and the command record gives their text at their first use. `go`
runs each step under `caffeinate -i`; that is its last line, shown with each step's first sources. The
runner appends to the command record, for each step:

- its argv and UTC start;
- the text of every source the step runs, or the step at which the same sha256 was given;
- its whole output, with each command inside logged with its argv and UTC time;
- its UTC end and exit.

A step id, `sNNN`, names its entry, which opens `### step sNNN`. Every Node process the spike started
loaded `docs/spikes/macos-whole-tree-as-a-user/source/src/rec.mjs`, which writes the process record:

- the process itself, and every process it starts;
- with each one's pid, parent, start and exit;
- with the time each entry was written.

The perl fixture, the control and the launchd job wrapper write their own entries with perl builtins, and
`ptool` writes its own. Rigger's code ran with `runCommand`'s `host` at its default. The preload records the
processes that code starts, and each signal it sends, by wrapping Node's child_process module and process.kill.

The published set is `docs/spikes/macos-whole-tree-as-a-user/`:

| Path | What it holds |
|---|---|
| `docs/spikes/macos-whole-tree-as-a-user/command-record/` | the command record: every step, in order of its start, with every source's text, in parts |
| `docs/spikes/macos-whole-tree-as-a-user/process-record/` | the process record: every recorded process, an entry per line, in parts |
| `docs/spikes/macos-whole-tree-as-a-user/results.txt` | every run made, counted or not, with why one did not count |
| `docs/spikes/macos-whole-tree-as-a-user/runs.txt` | every counted run's figures, a row each |
| `docs/spikes/macos-whole-tree-as-a-user/calls.txt` | each counted run of main's route's `runCommand` call, and at X2 its `killRecordedGroup` call |
| `docs/spikes/macos-whole-tree-as-a-user/leftover-check/` | rule 3's per-process check, in parts |
| `docs/spikes/macos-whole-tree-as-a-user/runs/` | each run's files as one JSON document, `<tag>.json`, bundled by route and ending: `runs/<route and ending>/part-NNN.txt`, for instance `docs/spikes/macos-whole-tree-as-a-user/runs/M1/`, with the processor-time runs in `docs/spikes/macos-whole-tree-as-a-user/runs/cpu/` and the probes in `docs/spikes/macos-whole-tree-as-a-user/runs/probes/`. Each line after a part's header is one document, as `{file, sha256, content}` |
| `docs/spikes/macos-whole-tree-as-a-user/source/` | every source the spike ran: go, and the src and steps directories |

Each run's JSON document holds its directory's files by name:

- result.json;
- the supervisor's sup.jsonl and the fresh process's fresh.jsonl;
- L0's events.jsonl and tracked.jsonl;
- the route's route-state.txt and route-out.txt;
- the self-records fixture.jsonl and control.jsonl.

The published set was written by s153
(`docs/spikes/macos-whole-tree-as-a-user/source/steps/publish.mjs`), the spike's last step. So the
published command record ends with s153's start, and s153's own output is in the local record.

The published record also holds these steps:

- s144, which only read back the processor-time steps' entries for the report's revision;
- s145 and s147, publishes that s153 replaced;
- s146, which rewrote this report's references for the bundled layout;
- s148 to s152: the audit of zero and "none" claims, the recount of Rigger's signals, and the rebuilt per-run
  table.

s153 replaced the copies written earlier, from s119 to s147. It bundles the run documents by route and
ending, as the table above says, so that the pull request changes fewer than the 300 files the forge will
diff. s143's copy held one file per run. The copy committed at 1ef3a095 is private item P107.

**Every published file was masked by s153 in two passes.**

- **The first pass** applies the owner's rulings in "What failed", items 1 to 3. It writes the laptop's
  host name as `<host>`, the owner's numeric uid as `<uid>`, and the per-user temporary directory as
  `<user-temp>`.
- **The second pass** applies the privacy check of 1ef3a095 and the owner's rulings on it
  (`docs/spikes/macos-whole-tree-as-a-user/source/src/mask2.mjs`):
  - every process the spike did not start that its records name is written `<outside>`. That covers:
    - the harness's shells, wherever a record names one while it was a harness shell: the parent of each
      go and orch, the process group of the driver's chain, and any argument. A harness shell's span is from
      its step's orch's first entry to that orch's exit. A pid named outside every such span names the
      spike's own process that held it later, and stays;
    - s032's walk up its ancestors, whose output is withdrawn to P107;
    - the responsible process and coalition the `resp` and `coal` routes read without a job of their own;
    - each target those routes identified outside the record;
  - the filesystem's device number is written `<device>`. Inode numbers of the spike's own directories are
    publishable, and stay.

s153 ran three checks:

- **Masked values.** It found none of the masked values in any published file.
- **Harness and ancestor pids.** It found no number, in any field or argument of a published record line,
  that names a harness shell or a walked ancestor at that line's time. The one exception is a `pid:start`
  argument, which names the spike's own process by its kernel start.
- **Content rows.** The repository's content check rows C1 to C3
  (`.githooks/refuse-private-content.mjs`'s `rowsIn`) found nothing in any of the 220 files the pull request adds
  or changes. That count covers the report, the journal entry and `doc-references.json`, read as they stood
  before this paragraph's final edits.

The privacy re-check of 3192c4b8 found the case the time-based rule now covers. One harness shell's pid was
later held by a go, so the first pass of the masking, which left go pids out of s032's walk, left s032's
first start-of argument raw.

**No published file exceeds 500,000 bytes (C4).** The command record, the process record and the leftover
check are each split into parts of at most 450,000 bytes, at line ends. Each part opens with a header
naming its place and the whole's sha256. Joined in order, without each part's header line, the wholes have
these sha256 values:

| Whole | sha256 |
|---|---|
| command record | 8b41d77c1a16e9bf1fc4787afb3cbe45871257ea872150dc066ad88085dc35ec |
| process record | fdaec36c238959e1ee64188ef6ab75b1957889270b52f54de80086ca8bfa9458 |
| leftover check | 2c3f4ddccb212039d3a49135378f63e7bee6693281b48507682c0d90366dd4e6 |

## Hosts and versions

The laptop, and no other. Each value is quoted from the command record. s001's entry is private item P1;
s002's output carries it whole, with the host name written as `<host>`.

| Tool | As printed | Entry |
|---|---|---|
| macOS | `ProductVersion: 27.2.1`, `BuildVersion: 26B131` (`sw_vers`) | s001, carried in s002 |
| Kernel | `Darwin 27.2.0 Darwin Kernel Version 27.2.0: Wed Oct 14 23:44:56 PDT 2026; root:xnu-13432.41.4~25/RELEASE_ARM64_T6041 arm64` (`uname -srvm`) | s003 |
| Architecture | `arm64` (`uname -m`) | s001, carried in s002 |
| Node | `v26.13.0` | s001, carried in s002 |
| bash | `GNU bash, version 3.2.57(1)-release (arm64-apple-darwin26)` | s001, carried in s002 |
| perl | `This is perl 5, version 34, subversion 1 (v5.34.1) built for darwin-thread-multi-2level` | s001, carried in s002 |
| `ps` | prints no version; it came with macOS build 26B131 | s001, carried in s002 |
| `lsof` | `revision: 4.91` (`lsof -v`) | s001, carried in s002 |
| clang, which built `ptool` | `Apple clang version 21.0.0 (clang-2100.4.1.1)` | s001, carried in s002 |
| ld, which linked `ptool` | `@(#)PROGRAM:ld PROJECT:ld-27106.1` (`ld -v`) | s003 |
| npm, which packed Rigger | `11.20.0` | s004 |
| `caffeinate`, `launchctl` | print no version; each came with macOS build 26B131 | s001 (`caffeinate -h`) |

`ptool` was built from `docs/spikes/macos-whole-tree-as-a-user/source/src/ptool.c`, `docs/spikes/macos-whole-tree-as-a-user/source/src/ptool.h` and `docs/spikes/macos-whole-tree-as-a-user/source/src/route.c`. Each file was compiled with `clang
-c`, and linked with the `ld` job that `clang -###` printed at s001, so every compiler process is in the
record. Builds were s003, s004, s022 and s090. Every counted run used s022's binary, whose sha256 each series
step logs first. s090 changed only `ptool cpu`.

## The package

s004 packed this worktree's commit with `npm pack`, unpacked it into `~/rigger-1501-spike/pkg/`, and printed:

```
the unpacked package's src/package-commit.json: {"commit":"4330b4f25e93719aee116d23b04301c798b563a2"}
$ ["/usr/bin/git","-C","~/GitHub/rigger-worktrees/1501-spike-engineer","rev-parse","1f317541","v0.1.0^{commit}"]
exit 0, pid 50626, output:
1f3175411699244b137582e266606992c2eed599
1f3175411699244b137582e266606992c2eed599
$ ["/usr/bin/git","-C","~/GitHub/rigger-worktrees/1501-spike-engineer","merge-base","--is-ancestor","1f317541","4330b4f25e93719aee116d23b04301c798b563a2"]
exit 0, pid 50648, no output
```

s082 removed the package, and s099 packed and unpacked the same commit again, for the runs made after it.
s099 showed the same record and exit 0 from the same `merge-base`. In both packs, `src/substrate/process.mjs`
and `src/execution/run.mjs` have the sha256 they have at `4330b4f2`. s112 removed the package, the pack and
every dispatch directory, and showed each gone. So had s082.

## The fixture, the control, and when a run counts

**The fixture.** `docs/spikes/macos-whole-tree-as-a-user/source/src/fixture.pl` is the supervised command, which `runCommand` runs with the dispatch's
directory as its working directory. It reproduces #1430's M1 to M6 by tree, group, session, working
directory and `SIGTERM` disposition:

- M1 forks M2.
- M3 calls `setsid`.
- M4's parent exits at once.
- M5 ignores `SIGTERM`.
- M6 calls `setsid` and works in `/`.

It adds M7. I1 forks I2 and exits. I2 calls `setsid`, forks M7 and exits. M7 works in `/`.

Every member execs `/bin/sleep 300` with `argv[0]` set to `fx-<tag>-<role>`. The members are started from
perl, where #1430 started some from bash. bash 3.2 has no clock builtin, so a bash starter could not write
an entry's time without starting a process.

**The control.** `docs/spikes/macos-whole-tree-as-a-user/source/src/control.pl`, started by the driver while the dispatch runs. CI1 forks CI2 and exits.
CI2 calls `setsid`, forks C and exits. C works in `/`. CI1's parent is the driver, which is also the
supervisor's parent, with one exception: the launchd routes run the supervisor as a job, whose parent is
launchd.

**Self-records.** I1, I2, M7, CI1, CI2 and C each write their own pid, parent and wall-clock time, in
microseconds, before their next step. Every fixture process's starter writes its pid and the window around
the fork. The driver then reads each long-lived process's kernel start, in microseconds, by a read of that
pid alone (`ptool start-of`).

**The run.** `docs/spikes/macos-whole-tree-as-a-user/source/src/drive.mjs`'s `oneRun` makes it. A run starts only after all of these are read:

- the one-minute load, from `sysctl -n vm.loadavg`, is 15 or below;
- the suite slot's lock is absent, which is rigger-ae's tightening of the load rule;
- every long-lived process of the run before is shown gone.

The ending begins at least 2 s after M7's self-record.

- **X1:** `runCommand`'s 6,000 ms timeout.
- **X2:** a `kill -9` of the supervisor, sent by `ptool kill` only after it reads the pid and start against
  the record. The fresh process then starts.

**Readings.** X1 has one reading, at least 10 s after the route acted. X2 has one after the `kill -9` and
before the fresh process starts, and one at least 10 s after it acted. "Alive" means a process at the
recorded pid, with the recorded start, that is not a zombie (`ptool alive`, `docs/spikes/macos-whole-tree-as-a-user/source/src/ptool.c`).

**After the last reading.** The driver:

- reads the load and the slot again;
- reads the run's span on the wall clock and on `CLOCK_UPTIME_RAW`, which stops while the host sleeps;
- ends each survivor by its pid and start;
- unloads the run's launchd job, where it has one;
- removes the dispatch directory.

A run counts only where every rule held. One that did not is moved whole to the archive.

## The routes, and what each reads to identify a dispatch's processes

Every route identifies processes from what Rigger would hold, or from what the route itself observed. None
reads the run tag, the self-records or the fixture's scripts.

The candidates' act half does read the process record, but only to apply the card's rule before it
signals. It identifies first and checks second. An identified process outside the record is counted and
never signalled (`docs/spikes/macos-whole-tree-as-a-user/source/src/route.c`, lines 73–81).

| Route | What it reads to identify | Code | How it tells a process from one that reused its pid |
|---|---|---|---|
| `base` | the group's id and its leader's start | the timeout's kill, `src/substrate/process.mjs` line 2032; at X2, `killRecordedGroup` with `group` and `started` (`docs/spikes/macos-whole-tree-as-a-user/source/src/fresh.mjs`), confirmed by `recorded`, lines 2147–2150 | the leader's `ps -o lstart=` start, in whole seconds (`startOf`, lines 2188–2193) |
| `main` | the group, the whole table's parent links (the tracker), and the working directories of the user's processes | `tracking`, lines 239–276 (`ps -A -o pid=,ppid=,pgid=,lstart=`); `listing` and `workingIn`, lines 1535–1556 (`lsof -d cwd -u`) | each tracked pid's start, in whole seconds, read again while the process is stopped (`trackedIn`, line 302) |
| `kq` | `NOTE_FORK` on each process it holds, then that process's children | `docs/spikes/macos-whole-tree-as-a-user/source/src/route.c` lines 88–98, 117–118, 139 | the kernel start in microseconds, `pbi_start_tvsec` and `pbi_start_tvusec` (`docs/spikes/macos-whole-tree-as-a-user/source/src/ptool.c`, `read_info`), compared at the act (route.c line 75) |
| `uniq` | every process's unique id and its parent's, every 20 ms, closed over the set | route.c lines 141–155 | the same microsecond start |
| `resp` | every process whose responsible process is the leader's, started no earlier than the leader | route.c lines 57–71, 112–115 | the same microsecond start |
| `coal` | every process in the leader's resource coalition, started no earlier than the leader | route.c lines 57–71, 112–115 | the same microsecond start |
| `job` | the job's running pid from `launchctl print`, and its process group | `docs/spikes/macos-whole-tree-as-a-user/source/src/jobact.mjs` lines 8–15 | the microsecond start (`ptool start-of` and `ptool check`); launchd's handling inside `launchctl remove` cannot be seen |
| `job+coal` | as `coal`, with the supervisor run as a job of its own (drive.mjs, and `docs/spikes/macos-whole-tree-as-a-user/source/src/joblaunch.mjs`) | as `coal` | as `coal` |
| `main+kq` | main's route and `kq` together | as each | as each |

### Main's route's calls, beside L1's

`docs/spikes/macos-whole-tree-as-a-user/calls.txt` holds every counted run's `runCommand` call for `main` and `main+kq`. The first, from the sup.jsonl in
`docs/spikes/macos-whole-tree-as-a-user/runs/M1/`, the line whose `file` is fx1501M1n001.json:

```
{"at":"2026-11-30T02:31:32.543Z","t_us":1796005892543295,"ev":"runCommand","args":{"command":"/usr/bin/perl","args":["~/GitHub/rigger-worktrees/1501-spike-engineer/spikes/1501-spike-engineer/src/fixture.pl","fx1501M1n001","~/GitHub/rigger-worktrees/1501-spike-engineer/spikes/1501-spike-engineer/record/processes.jsonl","~/GitHub/rigger-worktrees/1501-spike-engineer/spikes/1501-spike-engineer/runs/fx1501M1n001/fixture.jsonl"],"cwd":"~/rigger-1501-spike/d/fx1501M1n001/work","timeout":6000,"emitter":"<emitter>","onGroup":"<function onGroup>","track":true,"directory":"~/rigger-1501-spike/d/fx1501M1n001/work","scratch":"~/rigger-1501-spike/d/fx1501M1n001/scratch","onTracked":"<function onTracked>"}}
```

L1's call at the packed commit, `src/execution/run.mjs` lines 138–151, passes three values:

- `track: true`;
- `directory: place`, which is realpathSync.native of the workspace (line 312);
- `scratch: held?.path`, which is realpathSync.native of the scratch directory (line 342).

The supervisor (`docs/spikes/macos-whole-tree-as-a-user/source/src/sup.mjs`) passes `track: true`, the real path of the run's work directory, and the real
path of its scratch directory.

The supervisor's two callbacks match L1's. Its `onGroup` writes what L1's `addGroup` writes (line 167):
- the group and its start;
- the workspace, with its device and inode;
- the scratch directory's path, device and inode.

Its `onTracked` writes each process as it is reported, with the time.

`docs/spikes/macos-whole-tree-as-a-user/calls.txt` also quotes the fresh process's `killRecordedGroup` call for each of the 60 counted X2 runs of
`main` and `main+kq`. Each passes what `killEntries` passes (`src/execution/run.mjs` line 451):

- `group`, `started` and `tracked`;
- `settled`, `unended` and `unread`;
- `onSigns`;
- `directory: workspace`, `identity: { device, inode }` and `scratch`;
- `host` and `readTimeout`.

The values:

- `tracked` is every process the run's tracked.jsonl holds from before the `kill -9`.
- `settled`, `unended` and `unread` are undefined, because an entry that `onGroup` and `onTracked` wrote has
  none of them.
- `host` and `readTimeout` are undefined, because L1's start passes its own caller's.

The first, from the fresh.jsonl in `docs/spikes/macos-whole-tree-as-a-user/runs/M2/`, the line whose `file` is fx1501M2n001.json:

```
{"at":"2026-11-30T02:31:52.603Z","t_us":1796005912603891,"ev":"killRecordedGroup","args":{"group":8732,"started":1796005910,"tracked":[{"pid":8739,"started":1796005910},{"pid":8743,"started":1796005910}],"settled":"<undefined>","unended":"<undefined>","unread":"<undefined>","onSigns":"<function onSigns>","directory":"~/rigger-1501-spike/d/fx1501M2n001/work","identity":{"device":"<device>","inode":"1363704319"},"scratch":{"path":"~/rigger-1501-spike/d/fx1501M2n001/scratch","device":"<device>","inode":"1363704320"},"host":"<undefined>","readTimeout":"<undefined>","emitter":"<emitter>"}}
```

## The candidates weighed, and what each needs

| Candidate | Offered to this user? | What it needs | Run? |
|---|---|---|---|
| Kernel event filters on processes: `EVFILT_PROC` with `NOTE_FORK` | yes | native code; public interfaces only (the SDK's sys/event.h and libproc.h) | yes: `kq`, and beside main's route as `main+kq` |
| The same with `NOTE_TRACK`, which would follow forks itself | no | nothing makes it run. s003's `ptool syms` registered it on itself: `{"call":"kevent EVFILT_PROC NOTE_TRACK on self","result":1,"flags":16385,"data":45,"errno":0}`, which is `EV_ERROR` with error 45, `ENOTSUP`. The SDK's sys/event.h says `NOTE_TRACK` is "no longer supported as of 10.5" | no: refused |
| A process's recorded unique parent (`PROC_PIDUNIQIDENTIFIERINFO`, `p_puniqueid`) | yes | native code, and a private `proc_pidinfo` flavour that is not in the public SDK's sys/proc_info.h | yes: `uniq` |
| Resource coalitions, read (`PROC_PIDCOALITIONINFO`) | yes | native code, and a private `proc_pidinfo` flavour | yes: `coal` |
| Resource coalitions, made for a dispatch | no | administrator rights. s003: `{"call":"coalition create (SYS_coalition 458, COALITION_OP_CREATE)","result":-1,"errno":1,"error":"Operation not permitted"}` | no: refused |
| A launchd job's own containment | yes | a host change this card permits, stated at [1501#7267144462](https://github.com/williacj/rigger/issues/1501#issuecomment-7267144462) | yes: `job` |
| A launchd job's coalition | yes. s022's probe job reported `"sameResourceCoalition":false` against the step that loaded it, and `"responsibleIsSelf":true` | a launchd job per dispatch, and the private coalition flavour | yes: `job+coal` |
| The process the system holds responsible for another (`responsibility_get_pid_responsible_for_pid`), with the supervisor spawned disclaimed (`responsibility_spawnattrs_setdisclaim` with `POSIX_SPAWN_SETEXEC`) | yes. s003's disclaimed spawn read `"responsible":"itself"` | native code, and private, undocumented functions, found by `dlsym` (s003) | yes: `resp` |

None needed a prompt to the user, an entitlement or root.

s003 also measured the unique parent across a reparenting. 200 ms after both of its parents had exited, the
double fork's grandchild had parent 1 and `"puniqueid":263218706`, which is its exited parent's unique id.
So the unique parent survives reparenting, but a poll can follow the chain only from a process it saw
alive.

## What each route did

These figures are from `docs/spikes/macos-whole-tree-as-a-user/runs.txt`, which step s114 (`docs/spikes/macos-whole-tree-as-a-user/source/steps/tables.mjs`) computed from each counted run's
files. Each route and ending has 30 counted runs, and in each run, M1 to M7 and C were all alive before the
ending ("alive before" in runs.txt). The ending began at least 2,154.2 ms after M7's self-record (s114's
least, `resp` at X2).

| Route | Ending | Runs where M7 ended | Runs where all of M1–M7 ended | Runs where C was alive at the last reading | Ending to last member gone, the most | Longest from M7's self-record to the route's first identification of it |
|---|---|---|---|---|---|---|
| base | X1 | 0 | 0 | 30 | not within 11,160 ms: M3, M6 and M7 alive at every last reading | not identified |
| base | X2 | 0 | 0 | 30 | not within 10,109 ms | not identified |
| main | X1 | 0 | 0 | 30 | not within 11,522 ms: M7 alive at every last reading | not identified in any run |
| main | X2 | 0 | 0 | 30 | not within 10,479 ms | not identified in any run |
| kq | X1 | 30 | 30 | 30 | 101.3 ms | −0.17 ms: seen at the fork, before M7 wrote its record |
| kq | X2 | 30 | 30 | 30 | 20.2 ms | −0.17 ms |
| main+kq | X1 | 30 | 30 | 30 | 117.7 ms | −0.17 ms |
| main+kq | X2 | 30 | 30 | 30 | 71.2 ms | −0.16 ms |
| uniq | X1 | 0 | 0 | 30 | not within 11,158 ms | not identified in any run |
| uniq | X2 | 0 | 0 | 30 | not within 10,230 ms | not identified in any run |
| resp | X1 | 30 | 30 | 30 | 112.6 ms | 6,083.6 ms, at the act |
| resp | X2 | 0 | 0 | 30 | not within 10,124 ms: M3, M6 and M7 alive | not identified: the act found no process with the label |
| coal | X1 | 30 | 30 | **0** | 107.7 ms | 6,081.7 ms, at the act |
| coal | X2 | 30 | 30 | **0** | 61.4 ms | 2,274.9 ms, at the act |
| job | X1 | 0 | 0 | 30 | not within 10,129 ms: M3, M6 and M7 alive | not identified |
| job | X2 | 0 | 0 | 30 | not within 10,284 ms | not identified |
| job+coal | X1 | 30 | 30 | 30 | 137.2 ms | 6,111.3 ms, at the act |
| job+coal | X2 | 30 | 30 | 30 | 80.7 ms | 2,316.0 ms, at the act |

"Ending to last member gone" runs from the ending's start to the last of M1 to M7 gone. The ending starts
when the timeout falls due (X1) or at the fresh process's first record (X2). The driver's poller read every
member every 10 ms (route.c, `poll_gone`). Where a member was alive at the last reading, the bound
given is the least span, over the 30 runs, from the ending's start to that reading. runs.txt and each
run's result.json, in `docs/spikes/macos-whole-tree-as-a-user/runs/`, give each member's survival at each reading of each run.

**At X1, `kq`, `main+kq`, `resp` and `job+coal` each ended every one of M1 to M7 in every run while leaving
C alive. At X2, `kq`, `main+kq` and `job+coal` did.** `coal` ended C in all 60 of its runs.

`resp` at X2 found no process whose responsible process was the dead supervisor's pid, in any of its 30
runs. At X1 the same read, made while the supervisor lived, found every member in all 30 runs. What the
members read as their responsible process after the supervisor died was not captured, because it names a
process the spike did not start.

### Targets outside the record

runs.txt's last three columns give, for each run, the targets outside the record, from three sources:

- the preload's check of each call to Rigger's signal function;
- the route's own act line (`outsideRecord`);
- L0's kill events, where L0 wrote any.

**Every call to Rigger's signal function falls in one of four classes.** The checker is `ptool check`, which
the preload runs immediately before each call (`docs/spikes/macos-whole-tree-as-a-user/source/src/rec.mjs`).
s150 counted the classes over the whole record; s148 counted them per counted run, by each run's interval.

| Route | Ending | Calls | Signal-0 probes (not checked, deliver nothing) | Checked: none outside | Checked: outside | Check unavailable: the checker was killed |
|---|---|---|---|---|---|---|
| base | X1 | 210 | 150 | 60 | 0 | 0 |
| base | X2 | 180 | 120 | 60 | 0 | 0 |
| main | X1 | 390 | 210 | 180 | 0 | 0 |
| main | X2 | 360 | 180 | 180 | 0 | 0 |
| kq | X1 | 212 | 153 | 59 | 0 | 0 |
| kq | X2 | 192 | 164 | 28 | 0 | 0 |
| main+kq | X1 | 120 | 60 | 60 | 0 | 0 |
| main+kq | X2 | 90 | 30 | 60 | 0 | 0 |
| uniq | X1 | 216 | 156 | 60 | 0 | 0 |
| uniq | X2 | 180 | 120 | 60 | 0 | 0 |
| resp | X1 | 212 | 153 | 30 | 0 | **29** |
| resp | X2 | 180 | 120 | 60 | 0 | 0 |
| coal | X1 | 214 | 154 | 31 | 0 | **29** |
| coal | X2 | 125 | 92 | 4 | 0 | **29** |
| job | X1 | 289 | 202 | 87 | 0 | 0 |
| job | X2 | 180 | 120 | 60 | 0 | 0 |
| job+coal | X1 | 210 | 150 | 30 | 0 | **30** |
| job+coal | X2 | 120 | 90 | 30 | 0 | 0 |
| **whole record** (s150) | | 4,822 | 3,303 | 1,400 | 0 | **119** |

The whole record adds the uncounted runs, the trials and the measurements to the counted runs.

**The 119 unavailable checks are a defect, listed under the standing ruling
([1453#7087640218](https://github.com/williacj/rigger/issues/1453#issuecomment-7087640218)).**

- **What happened.** Each checker spawn ended on SIGKILL before it printed, so its check is `{"unparsed":true}`
  (s148: 119 of 119). The earlier tables and stop check read those missing fields as "none outside". The
  per-run table, s150's stop check and this report now count them apart.
- **Why the checker died.** A judgment: each death falls in a `resp`, `coal` or `job+coal` run. In those
  runs, the route's act ends every recorded process in its label set that started after the leader. The
  in-flight checker had recorded itself at its own start, so it was one of them.
- **Where they fall.** 117 are in counted runs: `resp` X1 29, `coal` X1 29, `coal` X2 29 and `job+coal` X1
  30. Of the other two, one is in the uncounted run fx1501JC1n031 and one in s103's processor-time
  measurement.
- **What the records recover.** All 117 in counted runs are the kill of that run's own process group: the
  target is the negated group the run's `onGroup` recorded (s148). For each of them:
  - the group's leader is the fixture's root, which `runCommand` started as a group and session of its own;
  - by the system's rule, a process can join a group only within that group's session, and the session
    holds only processes forked within it. So every member of that group was a descendant of the
    fixture's root, which is the spike's own process;
  - L0's kill events in those runs name no pid outside the record (the last column of `docs/spikes/macos-whole-tree-as-a-user/runs.txt`; one `coal` X1,
    one `coal` X2 and one `resp` X1 run wrote no events file).

  That the group held only the spike's processes at the instant of each of those 117 kills is a judgment,
  on that rule. No read at the kill shows it.
- **What stays unrecovered.** For the 117, a read of the group's members at the instant of each kill. For
  the other 2, any target evidence beyond the target itself.
- **What the "no stop" depends on.** The owner's grant made a signal outside the record a stop. That stop
  could only fire on a check, so it could not fire on these 119. No check found a signal outside the
  record, and no stop arose. Whether one of the 119 reached outside rests on the judgment above, and was
  not observed.
- **One candidate identified one process outside the record, and never signalled it**: `coal` at X2, in
  run fx1501C2n009. s116 found one of the spike's own `ptool start-of` reads running at that act. The
  preload records such a read only once it exits (`spawnSync`). That this read was the process counted is
  a judgment, on that match.

## Processor time

Each measurement ran a supervisor with a 75 s timeout: `docs/spikes/macos-whole-tree-as-a-user/source/steps/cpu.mjs` for the in-process routes, and
`docs/spikes/macos-whole-tree-as-a-user/source/steps/cpu-job.mjs` for the launchd ones. `ptool cpu` reads the user and system time of the supervisor and
of the route's watcher, by recorded pid, at about 3 s and 63 s after the fixture starts. It uses
`PROC_PIDTASKINFO`.

Each figure below is either measured over the same 60 s interval or marked as not measured there.

| Route | Entry, and the 60 s interval | Supervisor over the interval | Watcher over the interval | Processes the route adds, over the interval | Reads or events in the interval |
|---|---|---|---|---|---|
| none: the baseline's supervisor | s054 | 0.0 ms | — | — | — |
| main | s055, 03:52:44.786Z to 03:53:44.799Z | 411.0 ms | — | 59 tracker `ps -A` children started in the interval (s055's count of the record's spawns). **Their processor time over the interval was not measured** | 59 reads, 0.98 a second |
| kq | s056, 03:54:01.727Z to 03:55:01.740Z | 0.0 ms | 0.0 ms | none: the watcher is the only process the route adds | **not measured over the interval.** See below |
| uniq | s057, 03:55:17.091Z to 03:56:17.106Z | 0.0 ms | 4,670.7 ms | none beside the watcher | **not measured over the interval.** See below |
| resp | s058 | 0.0 ms | 0.0 ms | none beside the watcher | 0. The watch half of `resp` and `coal` makes no read before its act: it blocks on its input and on the supervisor's exit (`docs/spikes/macos-whole-tree-as-a-user/source/src/route.c`, `watch`). Its one read came at the act, after the interval |
| coal | s059 | 0.0 ms | 0.0 ms | none beside the watcher | 0, as for `resp` |
| main+kq | s060, 03:59:04.297Z to 04:00:04.315Z | 401.5 ms | 0.0 ms | 59 tracker `ps -A` children started in the interval. **Their processor time over the interval was not measured** | 59 tracker reads; the watcher's events not measured over the interval |
| job | s102 | 0.0 ms | — | none until its act | 0: the route's only reads, `launchctl print` and `remove`, come at its act |
| job+coal | s103 | 0.0 ms | 0.0 ms | none beside the watcher | 0, as for `coal` |

**What was not measured over the interval, and the bound the records give instead.** This is a defect,
listed under the standing rule ([1453#7087640218](https://github.com/williacj/rigger/issues/1453#issuecomment-7087640218)).
The spike cannot recover it: `docs/spikes/macos-whole-tree-as-a-user/source/steps/cpu.mjs` read processor
time from the supervisor and the watcher alone. The card bars making the runs again for it.

- **The tracker's `ps` children, `main` and `main+kq`.** No read of their processor time was taken over the
  interval. Each child exits within a read, so it could only have been read through its parent's rusage of
  reaped children. The records hold that only for the supervisor's whole life, from `/usr/bin/time -l` at its
  exit:
  - `main` (s055): 1.28 s user and 3.02 s system over 76.73 s, of which the supervisor's own was 528.1 ms;
  - `main+kq` (s060): 1.03 s user and 2.77 s system over 75.42 s, of which the supervisor's own was 514.4 ms.

  The interval lies inside that life, so the children's time over it is at most the difference:
  - at most 3.77 s for `main`;
  - at most 3.29 s for `main+kq`.

  This is an upper bound and no measurement. It also holds the fixture's reaped root and, for `main+kq`, the
  watcher. The evidence missing is the reaped-children rusage at the interval's two ends.
- **`uniq`'s reads.** Its read counter was sampled once, at its act at 03:56:29.135Z, after the interval.
  It read 3,179. The watcher began at 03:55:14.073Z, its first identification in the route state of fx1501cpuU.json, in `docs/spikes/macos-whole-tree-as-a-user/runs/cpu/`
  route state. So it made 42.4 reads a second over its 75.06 s life. That the rate inside the interval was
  the same is a judgment, on the premise that each read's work did not change while the fixture slept. The
  evidence missing is the counter at the interval's two ends.
- **`kq`'s events.** Its event counter was sampled once, at its act after the interval: 13 over its life.
  Its route state (fx1501cpuK.json, in `docs/spikes/macos-whole-tree-as-a-user/runs/cpu/`) gives every identification between 03:53:58.711Z and
  03:53:58.720Z, before the interval began. That no event came inside the interval is a judgment: the
  fixture's members only sleep there, and its forks and exits fall before the interval or at the 75 s
  timeout. The evidence missing is the counter at the interval's two ends. The same holds for `main+kq`'s
  watcher.

At their acts, s059's `coal` identified 14 processes outside the record, and s058's `resp` identified 5. It
signalled none of them, and the published set writes each as `<outside>`. s058 spawned its supervisor
without disclaiming responsibility, so its watcher read another label. Its
processor time, that of a watcher blocked on its input, does not depend on the label; that is a judgment.

## Recommendation

**Use `main+kq` on macOS: keep the tracker, and add a kqueue process watcher for each dispatch to L0.**

- The watcher holds the group's leader and every process it learns of, and takes `NOTE_FORK` and
  `NOTE_EXIT` on each.
- On each fork it lists the forking process's children and holds each one, recursively.
- It writes each process it holds to the dispatch's entry, as `onTracked` does, so a fresh start ends them
  after a `kill -9`.

In this spike it ended every member, M7 included, in all 60 runs at X1 and X2, and it left C alive in every
one. The watcher process used 0.0 ms over a 60 s interval while the fixture slept. Its events over that
interval were not measured.

The route's whole cost is the tracker's plus the watcher's. The tracker's supervisor share was 401.5 ms over
the interval. Its `ps` children were not measured over the interval and are bounded at no more than 3.29 s
("Processor time"). So this report shows that the watcher adds no measurable cost to main's route. It does
not measure main's route's own cost over the interval.

**What the next card must not assume:** that the race is won in general. The watcher reads I1 and I2 only
because it lists them before they exit:

- the fixture is perl, which spends some time between fork and exit;
- every run had a one-minute load of 4.88 or below;
- a native double fork, `fork(); _exit()` with nothing between, was not measured.

A card should measure the watcher against a native immediate double fork, at the card's load bar, before it
ships.

**If the watcher loses that race, use `job+coal`.** It has no race, but it changes how L0 starts a dispatch:

- each dispatch becomes a launchd job, loaded with `launchctl bootstrap`, with `KeepAlive` false (see "What
  failed", item 9), in place of Node's child_process spawn;
- its output then arrives through files rather than pipes;
- it reads a private `proc_pidinfo` flavour.

That change in how L0 starts a dispatch is the architect's to weigh.

`coal` without a job of its own ended C in every run. So the fallback is safe only with a coalition per
dispatch, and only a launchd job gave this user one.

**What would reverse it:**

- a run of `main+kq` in which M7 survives, against any fixture, at a load within the card's bar;
- `EV_ADD` of `EVFILT_PROC` refused for a process an agent starts, for instance one that changes its
  credentials;
- the watcher's processor time becoming a measurable share at an agent's real fork rate;
- for `job+coal`, a descendant found in a coalition other than its job's, or a coalition read refused
  without an entitlement on a later macOS.

## What this would change, as a proposal

The owner and the architect rule on these. This report applies none of them.

- **`docs/spec/requirements.md`, the table under `### R-STATE-29 — A dispatch's descendants`.** Its row "no
  read showed it while its parent was in the dispatch's process group …, out: a known escape. An immediate
  double fork is the known case" would move in scope on macOS. So would the row under `### R-STATE-30 — Signs
  Rigger stops on` that names the double fork's grandchild as a known escape.
- **`ARCHITECTURE.md`, "Failure model".** The first of the three kinds of descendant the tracker misses would
  narrow to a process that neither a whole-table read nor the watcher saw.
- **`ARCHITECTURE.md`, L0's tracker paragraphs**, from "L0's process adapter also tracks each dispatch's
  descendants" through "The period", would gain the watcher beside the whole-table read.
- **No recorded decision.** s123 found no recorded decision in `docs/spec/decisions.md` that names the
  tracker, the double fork, `R-STATE-29` or M8-U98.

## What failed

Every run that did not count, why, and the private item holding its whole output. `docs/spikes/macos-whole-tree-as-a-user/results.txt` gives
each run's reason in full.

| Runs | Why they did not count | Private items |
|---|---|---|
| fx1501C2n001 to n006, n007, n008 | failed: the route did not record that it acted. The first `coal` build ended its own fresh process; from the s022 build, the act leaves its own ancestors | P3 to P8, P12, P13 |
| fx1501K2n001, fx1501U2n001, fx1501R2n001 | failed: the watch half acted when its input closed at the supervisor's `kill -9`, before the fresh process. This was a defect in route.c, fixed at the s022 build; s019 voided the three runs | P9, P10, P11 |
| fx1501J2n001 to n025 | failed: drive.mjs read the fresh process's own logged `launchctl` commands as a failure. n022 and n025 also saw a suite take the slot | P14 to P38 |
| fx1501J2n026 | stopped: I stopped its step with the harness's task stop, mid-run, to end that loop | P39 |
| fx1501K2n002, fx1501K2n026, fx1501R2n013, fx1501JC1n031 | abandoned: a suite took the slot during the run | P40, P41, P42, P106 |
| fx1501B2n006 | abandoned: a one-minute load of 17.22 after the last reading | P43 |
| fx1501JC1n001 to n030, fx1501JC2n001 to n030 | failed: `launchctl submit` made each job keep-alive. launchd started the supervisor again about 10 s after its first start, inside the run, so a second fixture ran in the run's dispatch directory and outlived the run (s094). s096 voided all 60 runs. The 60 counted `job+coal` runs above are fx1501JC1n032 to n061 and fx1501JC2n031 to n060, made with jobs loaded `KeepAlive` false | P44 to P103 |
| the processor-time directories fx1501cpuJ and fx1501cpuJC | failed: the measurement's job could not load the package, which s082 had removed, and `launchctl submit` kept starting it. s102 and s103 measured again | P104, P105 |

The other failures and departures:

1. **s001 captured the laptop's host name**, in `uname -a`'s output, unmasked. The owner ruled (relayed by
   rigger-ae, 2026-11-29):
   - P1 holds the first command record, at mode 0700;
   - s002 started this record, carried s001 with the name as `<host>`, and showed the first record gone
     from the spike's gitignored working directory, which no clone holds;
   - later steps ran `uname -srvm`, and the runner masks the name in every output it writes
     (`docs/spikes/macos-whole-tree-as-a-user/source/src/mask.mjs`).
2. **The owner's numeric uid was captured**, in Rigger's `lsof -u` argv in the process record, and in
   `launchctl print gui/<uid>/…`. The owner ruled that the published set writes it as `<uid>`, and that P2
   keeps the unmasked records. After the ruling, the preload masks it as each entry is captured.
3. **s082 captured the per-user temporary directory's path**, in a `find` argv. The owner ruled
   (2026-11-30) that the published set, the process record and the command record write it as
   `<user-temp>`, and that P2 keeps the originals. s153's publish check fails on any occurrence left. It
   found none.
3a. **The independent privacy check failed head 1ef3a095, and its re-check failed 3192c4b8**, each before
   any push, and nothing was posted. The re-check's single finding is under "What ran, and where". The
   first check's findings follow. It
   found processes the spike did not start named in its records:
   - s032's walk up its ancestors;
   - the harness's shells, as parent and process group;
   - the responsible process, coalition and targets that the `resp` and `coal` routes read without a job of
     their own.

   The owner ruled the filesystem's device number private, the harness's bare pids masked, and the default
   group name that s004's `ls -l` printed publishable. The second masking pass ("What ran, and where")
   applies all of it, and P107 keeps the set committed at 1ef3a095. The same check found three records over
   C4's 500,000-byte limit, and they are now split into parts.
3c. **Acceptance item 19 is met only in part.** The supervisor's and each watcher's processor time was
   measured over the same 60 s interval. Two figures were not:
   - the tracker's `ps` children's processor time;
   - `uniq`'s reads and `kq`'s events.

   "Processor time" gives the missing evidence, the bounds and the judgments, and the claims in "The answer"
   and "Recommendation" are bounded to match.
3d. **An audit of every zero and "none" claim in this report.** After round 4 found the unavailable checks
   above, s148 and s149 swept each count and "none" claim. The question for each was whether a missing,
   unparsed or failed observation had been read as zero, false, "none" or "passed".

   | Claim | What the audit found | Change |
   |---|---|---|
   | No signal from Rigger's kill code reached outside the record | 119 checks unavailable, read as clean | bounded, and the gap listed ("Targets outside the record") |
   | Routes' identified targets outside the record | every counted candidate run printed an act line carrying `outsideRecord` (360 of 360) | none |
   | L0's kill events name no pid outside the record | 123 counted runs wrote no events file: `job` X1 29, `kq` X2 30, `main+kq` X1 30, `main+kq` X2 30, and one each of `coal` X1, `coal` X2, `kq` X1 and `resp` X1 | the claim now covers only runs that wrote events; runs.txt says "no events file" |
   | Survival at each reading | every reading of every counted run holds a state for each of its 9 targets | none |
   | Spans and loads | every counted run's spans and loads are numbers | none |
   | Ending to last member gone | every member gone at a last reading has a poller gone time, and every poller began | none |
   | Previous run shown gone | 26 counted runs, the first of their steps, rely on the run before them, read at its own clean-up (runs.txt says which) | none: it was already stated |
   | No recorded process alive at the leftover check | all 148 of s113's `alive` reads exited 0 and printed a line for each identity | none |
   | `pgrep` matched 0 processes | each exited 1, its "no match" | none |
   | Nothing in `~/Library/LaunchAgents` or the default temporary directory | each `find` exited 0 | none |
   | No masked value, harness pid or C1–C3 row left | each check reads only the patterns it names | none: it already says what it reads |
   | caffeinate held no assertion (s137) | rests on pmset's line format, which no kept line shows | bounded (item 3b) |
   | `kq`'s events and `uniq`'s reads over the interval | not sampled | already bounded ("Processor time") |
   | M7 "not identified" | the run's records hold no identification; a missing tracked or route-state file means the route recorded none | none |
   | launchd started each job once | a job wrapper that failed to write would read as 0 starts, which fails the run | none |
3b. **`caffeinate` did not hold its assertion while the steps ran.** `go` ends with `exec caffeinate -i
   … node …`, and caffeinate ran its utility in its own process: in all 130 steps, the orch's pid is the
   pid go recorded for itself (s136). s137 read `pmset -g assertions` inside its own process, kept only the
   lines naming its orch's pid in pmset's form `pid N(`, and found none. That pmset names an assertion's
   owner in that form is a judgment; no other line was kept to show it. So no step is shown to have held
   caffeinate's power assertion once node was running, and the card's "each run made under caffeinate"
   (acceptance item 25) is not met. What the
   command record shows is each run's step launched through `caffeinate -i`. The card's sleep rule did hold
   in every counted run: the wall clock and the sleep-stopping clock differed by at most 1.9 ms over a run
   (`docs/spikes/macos-whole-tree-as-a-user/runs.txt`), so no counted run spans a sleep. Meeting the item
   would mean making every run again, under an assertion that a read like s137's shows held. I escalated
   that to rigger-ae as `ambiguous`. The owner accepted it as a listed gap (2026-11-30), on that sleep
   evidence, with no rerun. Item 25 stays unmet.
4. **Commands run outside the record.** Before the record began, I ran six read-only commands:
   - `sysctl -n vm.loadavg`;
   - `sw_vers`;
   - `uname -m`;
   - `xcode-select -p`;
   - an `ls` of the tools' and SDKs' directories;
   - `node`, `bash` and `perl --version`.

   rigger-ae accepted these, and s001 ran each one again. After the record began, I also ran these outside
   it:
   - an `ls` and a `mkdir` making the spike's directories;
   - a `python3` editing ptool.c, through the `/usr/bin/python3` stub (s082 and s112 found no file of
     the stub's in the default temporary directory);
   - a no-op `sed` and `echo`, then an `echo`;
   - a `grep` of the record;
   - `seq` and `printf`, building s096's list of runs;
   - and, on many steps, a `tail`, `grep`, `head`, `cut` or `awk` my terminal applied to the runner's
     output, after the runner had masked it.

   The delivery's own commands also ran outside the record: `git add`, `git commit` with its hook's suite,
   `npm test` through the suite slot, `node --test` of the path check, a `node -e` run of the content rows
   over the report and journal, `git reset --soft` folding the local commits, and the `grep`, `sed`, `wc`, `tail`
   and `shasum` I used to read their logs.

   None of these processes is in the process record.
5. **s017 to s022 ran while s016's runs were going.** I misread the trial chain as finished, so those
   steps' entries sit inside s016's span. None overlapped a counted run. s016's one counted run,
   fx1501C2n009, started at 02:36:07Z, after s022 ended at 02:35:59Z.
6. **The loop of failing `job` X2 runs.** I ended it with the harness's task stop, which left s025's chain
   running. s032 ended the four recorded processes it found alive, by pid and start, and removed the loaded
   jobs and the dispatch directory. From then on `docs/spikes/macos-whole-tree-as-a-user/source/steps/series.mjs` stops after three failures in a row.
7. **The first long chain, s040 to s053, made no run.** zsh does not split an unquoted variable, so each
   step got its route and counts as one argument. s062 to s075 made the runs.
8. **s100 made only one `job+coal` X1 attempt.** Its next run's gate stayed shut for 30 minutes, because
   suites held the slot at loads up to 57. The step ended, as series.mjs does. s108 made the 30
   runs.
9. **`launchctl submit` jobs are kept alive.** s094 found that every `job+coal` run made with `launchctl
   submit` saw launchd start the supervisor a second time. The `job` runs did not, because the route
   removed the job within 6 s, before launchd's 10 s throttle. s110 found exactly one start for every job
   loaded with `launchctl bootstrap` and `KeepAlive` false.
10. **Every abandoned run** is in the table above.

## Custody

### Private items

Each item is in `~/rigger-spike-archive/1501/`. Rule 7 set no file aside: none is an agent session's
transcript or log.

| Id | Supports acceptance item |
|---|---|
| P1 | 1, 32, 33 |
| P2 | 32, 33, 36 |
| P3 to P106 | 35 |
| P107 | 32, 33, 36 |

### Host-configuration changes

| Change | Stated before | Reverted? |
|---|---|---|
| launchd jobs `com.williacj.rigger.spike1501.<tag>`, made with `launchctl submit` in the user's GUI domain: one probe (s022), one per run of `job`, one per voided run of `job+coal`, and the two failed measurements | [1501#7267144462](https://github.com/williacj/rigger/issues/1501#issuecomment-7267144462), posted at 02:35:50Z (s021), before the first submission at 02:35:55Z (s022) | yes. Each was removed at its run's end and shown gone with `launchctl print` exiting 113. s032 removed the stopped chain's jobs |
| launchd jobs with the same labels, loaded with `launchctl bootstrap` from a property list in the run's own directory, `KeepAlive` false: one per counted `job+coal` run, and s102 and s103 | [1501#7279628346](https://github.com/williacj/rigger/issues/1501#issuecomment-7279628346), posted at 13:17:24Z (s097), before the first bootstrap | yes. Each was removed with `launchctl bootout` at its run's end and shown gone with `launchctl print` exiting 113 |
| the repository's locked development dependencies, installed with `npm ci` into this worktree's gitignored node_modules (s129), npm's cache in the spike's gitignored working directory, so the commit hook's suite could load | [1501#7282034437](https://github.com/williacj/rigger/issues/1501#issuecomment-7282034437), posted at 14:51Z (s128), before s129 | no: node_modules stays in the worktree, gitignored, until the worktree is removed |

`find ~/Library/LaunchAgents -name '*spike1501*'` printed nothing before and after each launchd series
(s022, s082, s112, and each launchd series step). Nothing else was installed or configured. The
command-line developer tools were already installed (`xcode-select -p`, s001). s004 and s099 packed this
worktree rather than installing Rigger from npm.

### Files written outside the spike's own directories

| Path | What it held | Removed? |
|---|---|---|
| `~/rigger-1501-spike/` | the pack, the unpacked package and the dispatch directories | yes, s082, and again at s112 after s099 made it again |
| the package-commit record under this worktree's src/ | written by the package's prepack | yes, within s004 and s099 |
| `~/rigger-spike-archive/1501/` | the archive, mode 0700 | no: kept for the owner, as rigger-ae directed |
| `~/Library/LaunchAgents` | nothing (see above) | — |
| the default temporary directory | nothing: `go` pointed `TMPDIR`, npm's cache and clang's module cache into the spike's gitignored working directory, and s112 found no file of those tools there newer than the spike's start | — |

### The process record, and processes not recorded at their start

`docs/spikes/macos-whole-tree-as-a-user/process-record/` holds every entry, in parts. Each was written by the
process itself, or by its starter before the starter's next step. A process started through `spawnSync` is
recorded once the call returns, because the call gives no pid before then.

The record lacks these processes:

- the harness's own shells, which started each `go`;
- those that item 4 under "What failed" lists;
- any child of `gh` (s021, s097, s128) or of `npm` (s004, s099, s129) that does not run Node. Every Node process
  loaded the preload, npm's through `NODE_OPTIONS`.

### After the last run

Rule 3's leftover check is s113, after the last run and the clean-up (s112). `pgrep -f fx1501` and `pgrep -f
spike1501` each matched 0 processes. Of the 44,343 recorded processes with a kernel start, none was alive.
`docs/spikes/macos-whole-tree-as-a-user/leftover-check/` gives each recorded process's pid, start and exit.
