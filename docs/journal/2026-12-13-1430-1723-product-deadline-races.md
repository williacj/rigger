<!-- ABOUTME: Records card 1723's product-deadline rows: the deadline N2 races and its loaded runs, the deterministic proofs of N2's and N3's decisions, and E1's most likely deadline and what L2 does there. -->
# Product-deadline races: N2, N3's decision and E1

Line numbers are at the merge base `ec009e55` unless they say "head". No file under `src/` changes
on this card, so every `src/` line holds at the head too.

## N2 — `test/never-stop.test.mjs:3502`, "A0 exit answered control"

### The product deadline it races

N2 runs `CALLER` (`test/never-stop.test.mjs:179`), which hands `runCommand` a `readTimeout` of
`CLEANUP_BOUND`, 1 000 ms (`:54`, passed at `:781`). Its process exits, and L0's exit cleanup runs
`containNow` over the group. The deadline N2 races is `containNow`'s per-step read bound:

- `within` (`src/substrate/process.mjs:1300`–`:1303`) sets `const deadline = now() + readTimeout`
  (`:1301`) for each step: the census (`:1309`) and the read before the kill, `beforeKill`
  (`:1310`), which gets the same bound again as spare for its reads.
- `readingNow` hands each read what is left, `deadline - now()` (`:1056`).
- `runOnce` refuses a read with nothing left as `LATE` (`:1158`), and `spawnSync` kills one that
  outlasts what is left, through `reader`'s `timeout` (`:1160`, `:1073`), as `ETIMEDOUT`.

`test/never-stop.test.mjs:1162` requires the `answered` branch: a confirming read in `beforeKill`
that returned rows. A census read cut by the bound (`C2`), a spent decision deadline (`F1`) or a cut
confirming read (`F5`) is the `cutoff` branch (`exitSighting`, `:1404`). Main run 49001150565 took
`cutoff`. By the code, its `ps-sighted` stand-in's real `ps` reads ran out of that bound before a
confirming answer arrived; that is a judgment, since none of the runs below reproduced it.

### N2 at the merge base under the load

Each run used #1721's load, through the laptop's suite slot, on macOS arm64 27.2 with Node v26.13.0
and 12 CPUs. Inside the slot, a script started 24 `yes > /dev/null` spinners and recorded their pids
in a local file named after the run, `<run>.pids` (for example `base-n2-1.pids`), waited 65 s, read
the one-minute load with `sysctl -n vm.loadavg`, ran the command under a 1 500 s bound, read the
load again, ended the spinners it had recorded, and counted the survivors with `ps -p`. The pids are
not quoted. N2 runs in about a second, inside one five-second sample of the load average, so the two
readings often match. Runs 1 and 2 each took the slot alone. Runs 3 to 5 and each set of five head
runs took it once, one after another, so each later run began under what the earlier spinners left.

The command, at the merge base `ec009e55` in a scratch worktree:

```
npm run test:host -- "--test-name-pattern=^A0 exit answered control: the after-state sighting is confirmed live before the kill$" test/never-stop.test.mjs
```

| Run | Spinners started | Load at start | Run, local | Exit | Load at end | Alive after | Summary |
|---|---|---|---|---|---|---|---|
| base-n2-1 | 24 at 09:25:36 | 114.92 | 09:26:41 to 09:26:44 | 0 | 114.92 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 139 ms, branch `answered` (`C0`, `F3z`) |
| base-n2-2 | 24 at 10:06:23 | 133.92 | 10:07:28 to 10:07:31 | 0 | 133.92 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 260 ms, branch `answered` (`C0`, `F3z`) |
| base-n2-3 | 24 at 12:05:00 | 47.02 | 12:06:05 to 12:06:08 | 0 | 47.02 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 189 ms, branch `answered` (`C0`, `F3z`) |
| base-n2-4 | 24 at 12:06:08 | 74.44 | 12:07:13 to 12:07:15 | 0 | 78.01 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 126 ms, branch `answered` (`C0`, `F3z`) |
| base-n2-5 | 24 at 12:07:16 | 95.87 | 12:08:21 to 12:08:24 | 0 | 95.87 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 337 ms, branch `answered` (`C0`, `F3z`) |

**N2 did not fail in any of the five.** Each took the `answered` branch: census `C0`, confirmation
`F3z`.

### N2's decision, proved deterministically

`test/exit-read-bound.test.mjs` (new, deterministic tier) runs the exit cleanup in this process
through `runCommand` and `budgetWorld`'s host (`test/exit-budget-world.mjs`), whose reads advance an
injected clock. The call is given a `readTimeout` of 1 000 ms, as N2's caller gives `CLEANUP_BOUND`.
The world's `speed` decides how far into what is left each read answers. A recorder in the test
passes every read to the world unchanged and keeps what L0 asked, the time it gave the read, and
what the read returned.

- **Answered:** "the exit cleanup names each member of a group whose census reads all answer
  before the read bound its caller gives the call". Each read answers in 5 ms and the kill comes
  40 ms after the exit begins. Before the kill, exactly one read of the group's states,
  `-g 1000 -o pid=,stat=`, confirms the census: it returns the leader and its member running,
  `1000 S` and `1001 S`. The cleanup then records `survivor.killed` for each, by the name and
  command line the world's table gives them. This is N2's `answered` branch: a confirming read
  with rows before the kill.
- **Cutoff in the census:** "the exit cleanup records the kill of a group in place of its members
  where its census reads take the whole read bound its caller gives the call". Each read answers a
  millisecond short of what is left (`speed: 'last'`), so the census's next read begins with
  nothing left. The cleanup records only `group.killed`, with `the reads of the process table did
  not finish within 1000 ms`.
- **Cutoff in the confirmation:** "the exit cleanup records the kill of a group in place of its
  members where the read confirming its census has no answer within the read bound its caller gives
  the call". The census answers, and the confirming read never does (`expires: ['confirm']`). It is
  given no more than twice the bound, the step's own bound and its spare
  (`src/substrate/process.mjs:1310`), and it times out. The cleanup records only `group.killed`,
  whose reason says the read timed out after 1000 ms. This is N2's forced F5Tz case,
  "A0 exit F5Tz: a confirming read timed out", on an injected clock.

`expires` is new to `budgetWorld`: a listed read of the group, the first of its kind, takes its
whole timeout and never answers, as the world's `hung` reads do. Its answer is `hung`'s own, an
`ETIMEDOUT` error with no output, which is what `spawnSync` gives for a read killed at its
`timeout`. It has two kinds, `confirm` and the N3 `listing` below.

### N2's declaration at the head

Head `test/never-stop.test.mjs:3502`–`:3503`, directly above N2:

```
// Host reason: real deadline; the exit cleanup's census and its read before the kill race L0's read bound, CLEANUP_BOUND here, on the real process table.
// Ordinary decision counterpart: test/exit-read-bound.test.mjs :: the exit cleanup names each member of a group whose census reads all answer before the read bound its caller gives the call
```

It is the form `test/exit-cleanup.test.mjs:35`–`:36` uses. N2 is no test this card adds, so no
host-declaration step requires it; the card's acceptance does.

### N2 at the head under the load

The same command and load, at the code head `c3cbedbd`, in this card's worktree:

| Run | Spinners started | Load at start | Run, local | Exit | Load at end | Alive after | Summary |
|---|---|---|---|---|---|---|---|
| head2-n2-1 | 24 at 14:37:43 | 35.70 | 14:38:48 to 14:38:50 | 0 | 38.13 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 172 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-2 | 24 at 14:38:51 | 68.13 | 14:39:56 to 14:39:58 | 0 | 68.13 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 027 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-3 | 24 at 14:39:58 | 75.08 | 14:41:03 to 14:41:06 | 0 | 73.07 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 084 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-4 | 24 at 14:41:06 | 88.40 | 14:42:11 to 14:42:14 | 0 | 90.69 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 944 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-5 | 24 at 14:42:14 | 72.69 | 14:43:19 to 14:43:21 | 0 | 72.69 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 077 ms, branch `answered` (`C0`, `F3z`) |

Each of the five exited 0, with N2 the one test selected. No run at the head failed, so the
escalation item does not fire and the card does not escalate.

The first round ran the same five at `20ae7275`. All five passed too:

| Run | Spinners started | Load at start | Run, local | Exit | Load at end | Alive after | Summary |
|---|---|---|---|---|---|---|---|
| head-n2-1 | 24 at 12:08:24 | 73.50 | 12:09:29 to 12:09:32 | 0 | 74.10 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 126 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-2 | 24 at 12:09:32 | 71.18 | 12:10:37 to 12:10:39 | 0 | 71.18 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 110 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-3 | 24 at 12:10:40 | 87.02 | 12:11:45 to 12:11:47 | 0 | 90.70 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 289 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-4 | 24 at 12:11:47 | 87.06 | 12:12:53 to 12:12:55 | 0 | 88.17 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 195 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-5 | 24 at 12:12:55 | 91.75 | 12:14:01 to 12:14:03 | 0 | 91.75 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 081 ms, branch `answered` (`C0`, `F3z`) |

## N3 — "given a census of a dispatch's directory whose listing after its kill takes the rest of its read bound"

N3's host test moved to #1726. Its decision is `sweptNow`'s (`src/substrate/process.mjs:1805`):
the wait on what the census killed is bounded at `(found.killedAt ?? began) + readTimeout`
(`:1814`), from its kill and not from the census's start, and a read past that bound is `LATE`, on
which `reaped` (`:1634`) records each process the last read found alive and settles. It never waits
on `UNREAPED_BOUND`, which applies only where reads fail outright.

`test/exit-read-bound.test.mjs` proves both edges in the same world, given a `readTimeout` of
1 000 ms, in N3's shape:

- The group's two directory survivors outlive their kill (`outlives: ['survivors']`).
- The first listing of the directory ends 900 ms after the exit began (`spent: 900`), so the reads
  before the kill take most of the first bound.
- The census kills both at 930 ms.
- Its listing after the kill, at 935 ms, never answers (`expires: ['listing']`). It takes the rest
  of the first bound, and the census records `directory.unread` with `the process-table read timed
  out after 1000 ms`, as N3's does.
- The census then waits on what it killed, records each as `survivor.unended` with `still alive
  when L0's read bound ran out after its kill`, and the cleanup ends at 1 930 ms.

- **Upper cell:** "the exit cleanup's census of a dispatch's directory ends its caller before half
  the unreaped bound past its read bound from its kill of a process the kill does not end":
  `ended - killed < 1000 + UNREAPED_BOUND / 2`.
- **Lower cell:** "the exit cleanup's census of a dispatch's directory does not end its caller
  before its read bound has passed since its kill of a process the kill does not end":
  `ended - killed >= 1000`.

#1312 has not merged, so no test of its stands in for these.

## E1 — `test/environment-retry.test.mjs:891`

### The deadline it most likely races

The engineer's escalation on #1721
([1721#issuecomment-7665307424](https://github.com/williacj/rigger/issues/1721#issuecomment-7665307424))
named three candidates in the maker's dispatch: `READ_TIMEOUT`, `OUTPUT_BOUND` and `UNREAPED_BOUND`
(`src/substrate/process.mjs:42`, `:61`, `:74`). Argued from the code, the most likely is
**`READ_TIMEOUT`, in the census of the maker's dispatch's directory**:

- E1 fails with the handed reports' keys `[]`: L2 was asked about no judge's directory. L3 asks L2
  that only from `judgeWork`, once a judge's directory or dispatch was refused
  (`src/scheduling/loop.mjs:1121`, `:1150`). E1's three refusals come from L1's scratch check
  (reviewer), `roleDispatch`'s refusal of a scratch file (architect) and of an agent outside the
  dispatch's directories (pm).
- `dispatchRole` throws `signFailure` before `roleDispatch` or L1 runs while any sign stands
  (`src/scheduling/loop.mjs:660`), and `observeSigns` takes the maker's signs from its outcome
  (`:671`). So a sign from the maker's dispatch keeps all three reports from L2 at once, which is
  exactly `[]`.
- A sign arises from L0's containment only through `handSigns` (`src/substrate/process.mjs:2439`):
  a process not ended, a group killed unnamed, a directory unread, or descendants unread.
- `OUTPUT_BOUND` yields only `output.held` (`:2045`–`:2049`), which `handSigns` does not read. It
  cannot make a sign.
- `UNREAPED_BOUND` settles `ended` with nothing stuck once only zombies remain (`:607`). In
  `reaped` it makes a sign only once reads have already failed (`:1657`), so it needs another
  failure first.
- `READ_TIMEOUT` is the bound the asynchronous census and directory sweep give their reads: each
  step of `contain` (`:1212`–`:1214`) and the whole first pass of `swept` (`:1793`), enforced by
  `run`'s deadline (`:1128`–`:1134`). A read past it is `group.killed` or `directory.unread`, each a
  sign. The directory sweep's step spans whole-user `lsof` listings, which outlast a second on a
  loaded host (`test/never-stop.test.mjs:70`–`:73`, #757), so it is the likeliest to reach it.

This is a judgment from the code. No run reproduced E1, and CI kept no trace of the maker's
dispatch. A run that failed before L2 decided the judges for another cause would also leave `[]`;
`ran` discards why.

### What L2 does there

`test/maker-read-deadline.test.mjs` (new, deterministic tier) runs the real L2 and L3 over
`signLoopWorld` (`test/process-fixtures.mjs:866`), whose processes, `ps`, `lsof` and clock are
controlled. Card 10 is made by the engineer and judged by `pm`, whose agent lies outside the
dispatch's directories, as E1 places it.

- **Control:** with every read answered, L3 hands L2 `pm`'s refusal in `directories`, so the
  handed reports' keys are `['pm']`.
- **The deadline:** the maker's first listing of its directory never answers. One millisecond
  before `READ_TIMEOUT` from that listing, no `directory.unread` is recorded. At it, L0 records
  `directory.unread` with `the process-table read timed out after 5000 ms`; L2 takes the maker's
  return (`coding` to `review`); L2 is handed no judge's report, so the keys are `[]`; no judge's
  command starts; and the run stops with `sign.stopped` naming that read.

### Whether it explains E1

Yes, where the maker's dispatch reached that deadline: the test's handed reports are `[]`, as
E1's were, though E1's world would otherwise hand L2 three reports. It does not show that the
deadline was reached in main run 49001150565; nothing kept from that run shows the maker's
dispatch.

## The requirements the new tests declare

The revised card's Claims name each row's requirements. Each test this card adds declares exactly
those with `// proves`, and `npm run matrix` regenerated `docs/derived/test-matrix.md`. Its diff
adds these six tests to the rows they name and changes nothing else.

| Test | Declares |
|---|---|
| exit cleanup names each member … answer before the read bound (N2) | `R-STATE-12`, `R-STATE-19` |
| exit cleanup records the kill of a group … census reads take the whole read bound (N2) | `R-STATE-12`, `R-STATE-19` |
| exit cleanup records the kill of a group … read confirming its census has no answer (N2) | `R-STATE-12`, `R-STATE-19` |
| census of a dispatch's directory ends its caller before half the unreaped bound … (N3) | `R-STATE-19` |
| census of a dispatch's directory does not end its caller before its read bound … (N3) | `R-STATE-19` |
| a maker's dispatch reaches L0's read timeout … no judge starts (E1) | `R-STATE-30`, `R-STATE-32` |

## Tests that found L0's exit cleanup by its private name

Both judges of round 1 named this class: a test taking L0's exit cleanup off `exit` by the name of
its function, `cleanup`. A delegate that registers the same cleanup under another name keeps every
behaviour and fails those tests. The class is the card's own under `R-CARD-42`, and `D33` rule 3
reaches the tests and the helper they share.

- **Search, at the round-1 head:** `rg -n "listeners\('exit'\).*name === 'cleanup'" test` gave 8
  hits:
  - `test/exit-read-bound.test.mjs:25`;
  - `test/descendant-tracker.test.mjs:77`;
  - `test/exit-budget.test.mjs:24`;
  - `test/sign-refusal.test.mjs:471`, `:783`, `:1469`, `:1499` and `:1579`.
- **The fix:** each test takes the cleanup from `test/exit-cleanup-listener.mjs` (new). That helper
  notes the `exit` listeners present when the test file loads. It runs the one listener added after
  them, which is the cleanup L0 installs before its first group (`ARCHITECTURE.md`, "Failure
  model").
- **The same search at the head:** `rg -n "listeners\('exit'\)" test` gives only the helper's own
  two lines, `test/exit-cleanup-listener.mjs:12` and `:16`, and neither selects a listener by name.
- **The world.** `test/exit-budget-world.mjs` gains `expires` for the N2 and N3 cells above.
  `test/exit-budget.test.mjs` loads it, and that test is one of this class's hits, so `D33` rule 3
  reaches it. No existing plan sets `expires`, so every other test of the world reads as before.

## Mutations

Each decision's test was shown to discriminate with `npm run mutation:receipt`, one mutation at a
time, through the suite slot of a second host, macOS arm64 27.2.1 with Node v26.13.0 ("the second
host" below). Every receipt reports:

- the anchor found once;
- the mutant read back and diffed;
- a verdict on the targeted tests;
- the file restored to its preimage hash, with the restored run passing.

The receipts' output stays in a local directory beside the run scripts. What each reported is
quoted here, at the code head `c3cbedbd`.

| # | Mutation | Tests run | Result |
|---|---|---|---|
| r1 | `containNow`'s read before the kill removed: `named = members; listed = new Set(members.map(({ pid }) => pid));` in place of the `beforeKill` step (`src/substrate/process.mjs:1310`) | N2 answered and N2 confirmation cutoff | killed: answered failed `no read confirmed the census before the kill`. The confirmation cell failed its premise, `no read confirming the census was made` |
| r2 | that step's spare `readTimeout` becomes `2 * readTimeout` | the same two | killed: the confirmation cell alone failed, `the confirming read was given 3000 ms, past its step's bound and spare of 2000 ms` |
| r3 | `runOnce`'s `if (remaining <= 0) throw late(timeout);` becomes `remaining <= timeout` | N2 answered | killed: `no read confirmed the census before the kill: []` |
| r4 | the same line becomes `if (false) …` | N2 census cutoff | killed: its events were the two `survivor.killed`, not the one `group.killed` |
| r5 | `sweptNow`'s wait counted from `began` where the census's listing went unread: `(found.unread !== undefined ? began : (found.killedAt ?? began)) + readTimeout` | both N3 cells | killed: the lower cell alone failed, `the caller's cleanup ended 115 ms after the census's kill, before its read bound of 1000 ms` |
| r6 | `sweptNow`'s wait and its read deadline get `UNREAPED_BOUND` more where the listing went unread | both N3 cells | killed: the upper cell alone failed, `the caller's cleanup ended 2000 ms after the census's kill, against its read bound of 1000 ms` |
| r7 | `dispatchRole`'s `if (stoppedSigns.length > 0) throw signFailure(stoppedSigns);` removed (`src/scheduling/loop.mjs:660`) | E1's test, both cells | killed: the deadline cell alone failed, `L2 was handed a judge's report beside the sign` |
| r8 | `run`'s deadline timer `Math.min(remaining, TIMER_MAX)` becomes `remaining - 1` (`src/substrate/process.mjs:1134`) | E1's test, both cells | killed: the deadline cell alone failed, `the census gave up on its read before L0's read deadline` |
| r9 | L0 installs its cleanup through a delegate of another name: `process.on('exit', function exitContainment() { cleanup(); });` (`src/substrate/process.mjs:357`) | each of the four files the class reached, run whole | survived, as it should: exit-read-bound 5 of 5, exit-budget 36, descendant-tracker 116 and sign-refusal 143, each passing in full |

r1 to r6 are the judges' round-1 probes. r5 and r6 take the round-1 reviewer's form, which acts
only after an unread listing. r9 is the probe both judges ran. Round 1's receipts at `49c0f8bc` and
`20ae7275` are superseded. Their N3 cells then lacked the late post-kill listing. The round-1 reviewer
found that r5 and r6 passed them.

## Verification at the head

- **`npm test`** ran in the pre-commit hook of `c3cbedbd`, on the second host through its slot:
  `ℹ tests 6736`, `ℹ pass 6734`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ todo 2`. Every later commit
  changes only this journal, so `git diff c3cbedbd HEAD -- test src package.json` is empty at the
  head.
- **Host:** `npm run test:host -- test/never-stop.test.mjs` at `c3cbedbd`, the one host file this
  card changes, on the second host: 668 tests, 668 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo.
- **Preflight** at `c3cbedbd`: `clean`, `lands-in`, `retired ids`, `matrix`, `spec-style`, `paths`
  and `added-timer` all passed.
- **The diff under `test/`:**
  - `git diff ec009e55 HEAD -- test/` adds three new files: the two test files and
    `test/exit-cleanup-listener.mjs`.
  - It adds two lines to `test/never-stop.test.mjs`, N2's declaration.
  - It adds `expires` to `test/exit-budget-world.mjs`.
  - It changes only the exit-cleanup lookups in `test/descendant-tracker.test.mjs`,
    `test/exit-budget.test.mjs` and `test/sign-refusal.test.mjs`, the class above.

## Found outside the rows

- **The deterministic baseline.** `npm test` at the merge base, on the laptop at a one-minute load
  of 7.83, reported 6727 tests, 6722 pass, 1 fail and 2 cancelled. The failure was J16,
  `test/loop.test.mjs:5226`. The cancellations were `:1737` and its subtest `failed continuation`.
  Both are #1726's rows. `npm test -- test/loop.test.mjs` then passed 345 of 345.
- **The first two commit attempts on the second host.** Each pre-commit `npm test` at the staged
  `49c0f8bc` tree failed in tests this card does not touch, each a wait on a real clock in a loop or
  verb world. The first reported 4 failed and 3 cancelled, and the second 12 failed and 8 cancelled.
  `npm test -- test/sign-refusal.test.mjs test/loop.test.mjs` alone on the second host then passed
  488 of 488, and the third attempt passed whole. The loop rows are #1726's. Nothing in this card's
  diff reaches the failing tests' waits, so I filed nothing for the rest.
- **The `⚠` lines below.** The two `⚠` entries at `test/loop-world.mjs:108` in each run are expected
  teardown failures. Each is counted as a TODO, and its own line says so. They are not failures.

Each run's `failing tests` section follows, as the spec reporter printed it. Stack frames, assertion
property dumps and the hook's closing lines are left out. Absolute paths are shortened to the
repository's or replaced by `<tmp>`. The last lines of the second run are what its suite record
printed after the failures: timers the deterministic runner noted, and the refusing `gh`'s record.

```
=== the deterministic baseline, merge base, laptop
✖ failing tests:
test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (274.737875ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length
        <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold within 406000 ms
test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (490.037709ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => inFlight() === 0 did not hold within 406000 ms
test at test/loop.test.mjs:1739:13
✖ failed continuation (3301.086041ms)
  'test did not finish before its parent and was cancelled'
test at test/loop.test.mjs:1737:1
✖ a no-clock continuing maker runs once per governing comment while failure set-aside precedes a new identity (10000.679375ms)
  'test timed out after 10000ms'
test at test/loop.test.mjs:5226:1
✖ J16: the default clock fires a report while a claim holds run open (5950.415625ms)
  Error: the condition () => built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job') did not hold within 5000 ms
=== commit attempt 1, second host
✖ failing tests:
test at test/environment-retry.test.mjs:990:15
✖ after maker / scratch / verdict (11331.7045ms)
  AssertionError [ERR_ASSERTION]: AggregateError: 1 failures across the 1 cards this pull claimed
  true !== false
test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (204.234334ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length
        <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold within 406000 ms
test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (327.092667ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => inFlight() === 0 did not hold within 406000 ms
test at test/loop.test.mjs:2518:1
✖ `loop`'s single pull hands the maker stand-in exactly the cards it claimed (10675.0105ms)
  'test timed out after 10000ms'
test at test/loop.test.mjs:5007:1
✖ J14: run hands its injected clock to L3 while a claim is held (5715.360834ms)
  Error: the condition () => agent.held(10) did not hold within 5000 ms
test at test/loop.test.mjs:5824:3
✖ hand-over ways: success: the verb writes each card that settled, each line beside it, and the status (21854.368375ms)
  Error: the condition () => written.length > 0 did not hold within 20000 ms
test at test/v220-trace.mjs:38:22
✖ judges / label (9493.295083ms)
  'test did not finish before its parent and was cancelled'
test at test/verb-facts.test.mjs:221:1
✖ run names every refused escalation write at an attempt or the judges and pulls the card once (60889.40275ms)
  'test timed out after 60000ms'
=== commit attempt 2, second host
✖ failing tests:
test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (287.311959ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length
        <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold within 406000 ms
test at test/loop-world.mjs:108:21
⚠ a world holding an accepted L1 dispatch.start with no end (342.113458ms) # its teardown gives up at the backstop, as the enclosing test asserts
  Error: the condition () => inFlight() === 0 did not hold within 406000 ms
test at test/loop.test.mjs:1739:13
✖ new comment (7532.961167ms)
  'test did not finish before its parent and was cancelled'
test at test/loop.test.mjs:1737:1
✖ a no-clock continuing maker runs once per governing comment while failure set-aside precedes a new identity (10000.272209ms)
  'test timed out after 10000ms'
test at test/loop.test.mjs:5007:1
✖ J14: run hands its injected clock to L3 while a claim is held (6033.002667ms)
  Error: the condition () => agent.held(10) did not hold within 5000 ms
test at test/loop.test.mjs:5023:1
✖ J14: run prints the report hand-over before its card lines without changing the card status (7562.755708ms)
  Error: the condition () => agent.held(10) did not hold within 5000 ms
test at test/loop.test.mjs:5048:1
✖ J13 J14: run prints a successful report before a later failed report and exits one (6619.73725ms)
  Error: the condition () => agent.held(10) did not hold within 5000 ms
test at test/loop.test.mjs:5226:1
✖ J16: the default clock fires a report while a claim holds run open (6870.792792ms)
  Error: the condition () => built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job') did not hold within 5000 ms
test at test/loop.test.mjs:5611:1
✖ L7: through the run verb, a clock-held run fires a pull at its slot release (17813.687458ms)
  Error: the condition () => agent.held(10) did not hold within 5000 ms
test at test/loop.test.mjs:5712:1
✖ L14: a drain that reads admission closed writes each card that settled beside the closers, and a stop answers their status (9698.880292ms)
  Error: the condition () => agent.held(10) did not hold within 5000 ms
test at test/loop.test.mjs:5824:3
✖ hand-over ways: the sink refuses a release: the verb writes each card that settled, each line beside it, and the status (22472.630209ms)
  Error: the condition () => written.length > 0 did not hold within 20000 ms
test at test/loop.test.mjs:5894:1
✖ hand-over ways: a refusal met at each of several pulls before the first hand-over is written once in it (22114.322708ms)
  Error: the condition () => written.length === 1 did not hold within 15000 ms
test at test/loop.test.mjs:6183:65
✖ removal-redo/changed/single (299.561458ms)
  'test did not finish before its parent and was cancelled'
test at test/loop.test.mjs:6175:1
✖ judge selection memory covers pull fresh-maker continuing-maker and removal-redo entries in every identity state (120080.166541ms)
  'test timed out after 120000ms'
test at test/loop.test.mjs:1739:13
✖ failed continuation (1965.109875ms)
  'test could not be started because its parent finished'
test at test/loop.test.mjs:6183:65
✖ removal-redo/changed/mixed (3751.497167ms)
  'test could not be started because its parent finished'
test at test/loop.test.mjs:6183:65
✖ removal-redo/started/mixed/provisioning (3479.417542ms)
  'test could not be started because its parent finished'
test at test/loop.test.mjs:6183:65
✖ removal-redo/deferred/mixed/provisioning (3196.28375ms)
  'test could not be started because its parent finished'
test at test/sign-refusal.test.mjs:1230:101
✖ S22 (2885.901667ms)
  'test did not finish before its parent and was cancelled'
test at test/sign-refusal.test.mjs:1224:1
✖ S1 S2 S9 S14a S22 verb: an ending dispatch or failed write stops actual run with named output (21462.681958ms)
  'test timed out after 20000ms'
test at test/v220-trace.mjs:38:22
✖ judges / label (2897.267333ms)
  'test did not finish before its parent and was cancelled'
test at test/verb-facts.test.mjs:221:1
✖ run names every refused escalation write at an attempt or the judges and pulls the card once (63805.969416ms)
  'test timed out after 60000ms'
{"file":"test/sign-refusal.test.mjs","api":"setTimeout","delay":1000}
{"file":"test/sign-refusal.test.mjs","test":"S22","api":"setTimeout","delay":1000}
{"file":"test/sign-refusal.test.mjs","api":"setTimeout","delay":300000}
{"file":"test/sign-refusal.test.mjs","test":"S22","api":"setTimeout","delay":300000}
  gh api graphql -f query=query { repository(owner: "acme", name: "widgets") { issue(number: 10) { comments(first: 100) { pageInfo { hasNextPage endCursor } nodes { body createdAt id author { login } lastEditedAt includesCreatedEdit } } } } }
  gh api graphql -f query=query { repository(owner: "acme", name: "widgets") { refs(refPrefix: "refs/heads/", first: 100) { pageInfo { hasNextPage endCursor } nodes { name } } } }
  gh api graphql -f query=query { repository(owner: "acme", name: "widgets") { pullRequests(headRefName: "rigger-10", states: [OPEN, MERGED, CLOSED], first: 100) { pageInfo { hasNextPage endCursor } nodes { number state headRefOid baseRefName headRepository { nameWithOwner } } } } }
  gh api graphql -f query=query { repositoryOwner(login: "acme") { ... on ProjectV2Owner { projectV2(number: 3) { fields(first: 100) { pageInfo { hasNextPage endCursor } nodes { ... on ProjectV2SingleSelectField { name options { name } } } } } } } }
```
