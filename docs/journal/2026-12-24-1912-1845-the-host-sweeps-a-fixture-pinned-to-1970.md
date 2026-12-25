<!-- ABOUTME: Journal for card #1845: a preflight test's fixture file vanished from its after-snapshot once; the 23-run trace, the cause argued from it, and the fixture's timestamp fix with its receipts. -->

# #1845: the host's temporary-file sweep can take a fixture file pinned to 1970

## The occurrence

On 2026-12-21, on the laptop, the commit hook's deterministic suite for a journal-only commit on
#1795 reported 7277 tests, 7274 passing, 1 failing and 2 todo. The one-minute load when the run
started was 19.14.

- The failing test was `test/preflight.test.mjs:238`, "retired evidence refuses malformed and
  unknown qualification fields".
- Its assertion was `preflight must leave fixture file bytes and write metadata unchanged`.
- The fixture file `repository/allowed/existing.mjs` was in the before snapshot and missing from
  the after snapshot. The fixture sets that file's access and modification times to 0
  (`test/preflight.test.mjs:34` at the merge base, `410989a1`).
- Run alone afterwards, the test passed 3 times out of 3.

These facts are the card's. Card #1845 was opened at 2026-12-21T09:45:41Z, which is 03:45:41 on
the laptop's clock (UTC−6), so the failing suite ran shortly before that.

## The trace

The harness lives in scratch and is not committed. A script rewrote `test/preflight.test.mjs` at
`410989a1` so that every `run()` call in the test above appended one JSON line to a trace file,
on every run, pass or fail. Each line holds:

- for each snapshot, before and after, every directory entry the snapshot's own
  `readdirSync(..., { recursive: true, withFileTypes: true })` returned, with its type;
- each file's row as the snapshot took it: sha256, size, mtimeNs and ctimeNs, and its atimeNs
  from the same `statSync`;
- the entry counts by type, and any walk error;
- for each path the before list held and the after list lacked, an independent `lstatSync` of it
  taken then;
- the Node version and the wall-clock time.

A driver read the one-minute load from `sysctl -n vm.loadavg` before each run, waited until it
was 24 or less, and recorded that reading. Full suites ran through
`tools/coordinator/suite-slot.sh`. TMPDIR was a scratch directory under `/private/tmp`.
Every run was on the laptop, on Node v26.13.0. Times are UTC.

`full-01` is excluded. The worktree had no `node_modules`, so 403 tests failed for want of
packages. Its trace of the test itself was clean, 21 of 21 calls equal.

| Run | Started | Load | npm test exit | Tests / pass / fail | run() calls | Snapshots equal | Missing paths | Walk errors | Entries per snapshot |
|---|---|---|---|---|---|---|---|---|---|
| single-01 | 2026-12-24T23:10:47Z | 2.96 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–196 |
| single-02 | 2026-12-24T23:11:17Z | 4.75 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 88–193 |
| single-03 | 2026-12-24T23:11:51Z | 12.55 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 88–194 |
| single-04 | 2026-12-24T23:12:25Z | 16.82 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–198 |
| single-05 | 2026-12-24T23:12:59Z | 21.71 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–195 |
| single-06 | 2026-12-24T23:13:39Z | 22.58 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–191 |
| single-07 | 2026-12-24T23:13:58Z | 18.36 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–198 |
| single-08 | 2026-12-24T23:14:18Z | 15.65 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–198 |
| single-09 | 2026-12-24T23:14:36Z | 14.26 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–197 |
| single-10 | 2026-12-24T23:14:54Z | 11.58 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–196 |
| single-11 | 2026-12-24T23:15:13Z | 10.28 | 0 | 49 / 49 / 0 | 21 | 21 | none | 0 | 89–194 |
| full-02 | 2026-12-24T23:22:51Z | 5.33 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 88–195 |
| full-03 | 2026-12-24T23:35:52Z | 8.83 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–194 |
| full-04 | 2026-12-24T23:42:50Z | 7.50 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–195 |
| full-05 | 2026-12-24T23:49:41Z | 5.94 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–195 |
| full-06 | 2026-12-24T23:56:41Z | 9.71 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–198 |
| full-07 | 2026-12-25T00:03:33Z | 5.34 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 88–196 |
| full-08 | 2026-12-25T00:14:12Z | 23.02 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–198 |
| full-09 | 2026-12-25T00:28:03Z | 9.08 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–198 |
| full-10 | 2026-12-25T00:35:14Z | 5.69 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–198 |
| full-11 | 2026-12-25T00:42:09Z | 6.85 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 88–197 |
| full-12 | 2026-12-25T00:49:24Z | 5.42 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–196 |
| full-13 | 2026-12-25T01:02:57Z | 10.06 | 0 | 8466 / 8464 / 0 | 21 | 21 | none | 0 | 89–197 |

That is 23 counted runs: 11 of the file alone and 12 inside a full `npm test`, at loads from
2.96 to 23.02. The flake did not recur. All 483 counted `run()` calls had equal snapshots, no
missing path and no walk error.

The trace adds one fact the card lacked. Across all 504 traced calls, `full-01` included, the
only file in any snapshot with an access or modification time more than three days before the
call was `repository/allowed/existing.mjs`. Its atimeNs and mtimeNs were 0 in every snapshot.
Reading its bytes for the hash never moved its atime.

## The cause

The cause is macOS's age-based sweep of the temporary directory. It removed the one fixture file
the fixture had pinned to 1970. This is argued from the code and the evidence below; no record
shows the sweep running that night.

1. Nothing in the test or in `scripts/preflight.mjs` removes files. Preflight's only temporary
   directories are its spool and timer record, made by `mkdtempSync` under `tmpdir()` beside the
   fixture, never inside it. Every git child is `spawnSync`. The fixture repository sets
   `maintenance.auto=false` and `gc.auto=0` (`test/git-repository.mjs`). No process of the test's
   own runs between the two snapshots.
2. `/System/Library/LaunchDaemons/com.apple.bsd.dirhelper.plist` runs `/usr/libexec/dirhelper`
   daily at 03:35 local time with `CLEAN_FILES_OLDER_THAN_DAYS=3`. The binary's strings include
   `/var/folders/` and `Cleaning %s older than %ld days`. The default TMPDIR on this host is under
   `/var/folders/`.
3. The suite failed shortly before 03:45:41 local time on 2026-12-21. A full suite took 7 to 9
   minutes in the trace (411 to 508 seconds, from each run's start to the end time the driver recorded). A suite
   running at 03:35 fits that window.
4. A sweep removing files by age, in a tree where only one file is more than three days old,
   removes that file and no other. That is exactly the diff the card records.
5. Away from 03:35, 23 runs at loads up to 23.02 never lost a file. A walk race or a
   load-dependent fault would be expected to show at loads like 19.

The evidence leaves three points unmeasured:

- dirhelper's age criterion, whether atime, mtime or both. The fixture sets both to 0, so either
  reading selects the file. ctime cannot be pinned, and if the criterion were ctime alone the file
  would be safe. `/usr/libexec/tmp_cleaner`, which sweeps `/tmp` at midnight, requires atime,
  mtime and ctime to be old, so it would not take this file.
- whether dirhelper ran at 03:35 on 2026-12-21. `log show` holds no dirhelper lines for that
  window.
- which TMPDIR the hook's suite used on 2026-12-21. The default on this host is under
  `/var/folders/`, but a session can set its own. If that run used a directory under
  `/private/tmp`, dirhelper could not have swept it, and the argued cause falls.

The measurement that would settle the first two is to record unlink events with `eslogger unlink` (needs root)
over a suite that holds a file pinned to 1970 under the default TMPDIR at 03:35 local. It should
name `dirhelper` as the process that unlinks the file. The third has no surviving record: the
hook's environment was not logged. A hook suite that records its TMPDIR would settle it for the
next occurrence.

## The fault class and its search

Fault class: *a test pins the access or modification time of a file it made under TMPDIR to
more than three days ago, so the host's age-based temporary-file sweep can remove it while the
test runs.*

Search, rerunnable at any ref:

```
git grep -n -E "utimes(Sync)?\(|futimes|lutimes" -- test/
```

Hits at the merge base `410989a1`, with the time each pins:

| Hit | Pins | Under TMPDIR | Verdict |
|---|---|---|---|
| `test/preflight.test.mjs:34` | 0 (1970) | yes, `temporaryDirectory('978-preflight-')` | instance; fixed here |
| `test/admission-world.mjs:101` | 1 600 000 000 (2020) | yes, `temporaryDirectory('admission-')` | instance in another file; for its own card |
| `test/admission-world.mjs:102` | 1 600 000 000 (2020) | yes, the same directory | instance in another file; for its own card |
| `test/launchd.test.mjs:323` | 0 (1970) | yes, `temporaryDirectory('997-read-only-')` | instance in another file; for its own card |

`test/preflight.test.mjs` holds one hit, and it is fixed. The other three are outside "Lands in"
and are listed here for a card of their own.

## The fix

`fixture()` now pins `allowed/existing.mjs` to a whole second one hour before the fixture is
made, in place of 0. The comment above the pin gives its reason, which is unchanged: an
identical-byte rewrite must still move the mtime with no sleep and no clock-resolution bet. A
rewrite stamps the current time, an hour away from the pin. The fixture's own assertion now
checks the pinned value.

## Receipts: the cause induced, at the merge base and at the head

A scratch script inserts a stand-in for the sweep into `run()`, between the before snapshot and
preflight. It unlinks every fixture file whose atime or mtime is more than three days old, and
logs each removal. Each run was `npm test -- test/preflight.test.mjs` on the laptop.

- **Merge base `410989a1`, cause induced:** exit 1, 49 tests, 9 passing, 40 failing. The stand-in
  removed `/repository/allowed/existing.mjs` 41 times, and removed no other file.
  "retired evidence refuses malformed and unknown qualification fields" failed with
  `preflight must leave fixture file bytes and write metadata unchanged`. Its diff lists
  `repository/allowed/existing.mjs` with mtime `'0'` in the expected snapshot and not in the actual
  one. That is the occurrence's assertion and missing file.
- **Head, cause induced:** exit 0, 49 of 49 passing. The stand-in removed nothing.
- **Head, unchanged:** exit 0, 49 of 49 passing.

The `npm run mutation:receipt` outputs for the same induction at the committed head are in the
pull request.

## The rest of the acceptance

- No test at the head waits by sleeping. The change adds no timer and no sleep.
- `git diff 410989a1` touches `test/preflight.test.mjs` and this entry only.
- `npm test` at the head is recorded in the pull request.
