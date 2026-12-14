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
- **A0's own sighting:** "the exit cleanup's containment confirms in time a member only its
  census's after-state read showed, and records the kill of its group in that member's place".
  This cell runs `containNow`, the exit cleanup's containment, over `trackerWorld`'s group
  (`test/process-fixtures.mjs:786`) on an injected clock. The group holds a third member, hidden as
  `test/census-sightings.mjs`'s A0 cell hides one (`:53`–`:87`):
  - the census's first read of states omits it and its second shows it;
  - every later read of states, every read of command lines, and the read before the kill omit it;
  - signal 0 still reaches it.

  The world's own answers are passed through `trackerWorld`'s `inject` seam with that member's row
  taken out where the A0 cell takes it out. The confirming read answers at three points on the
  world's clock: at once, after 11 ms, and after 750 ms, each inside the step's 1 000 ms bound.
  Where L0 gave it less time than that, it takes what it was given and times out, as `spawnSync`
  kills a read at its `timeout`. A table that stopped answering then costs a millisecond per look at
  the clock, as `budgetWorld`'s hung table does, so a wrong L0's waits still end. For each of the
  three, the cell requires, in order:
  - a census read showed the hidden member, and no read gave its command line (the premises);
  - the confirming read, `-g <group> -o pid=,stat=`, answered with the two named members alive
    before the kill;
  - between that read and the kill, signal 0 was asked of the hidden member;
  - the kill reached the group, whose three members the world then holds as zombies;
  - `survivor.killed` for the two named members by name and command line;
  - one `group.killed` for the group, whose reason says a member's complete name and command line
    were unavailable.

  N2 takes this `answered` branch with `C0` and `F3z`, and records that same group reason.
- **Cutoff at the confirmation's decision:** "the exit cleanup records the kill of a group in place
  of its members where the read confirming its census answers empty at its step's deadline, and
  reads no fresh confirmation in the spare". This is N2's F1 cutoff. It runs `containNow` over
  `trackerWorld`'s group.
  - The first confirming read answers empty exactly at the step's deadline: exit 1 with nothing
    written, which is `ps`'s answer where no process matched (`run`'s note, `src/substrate/process.mjs:1102`).
  - Its reads still have their spare then, but the step has decided. The cell requires exactly that
    one confirming read, with no fresh one in the spare.
  - It requires the kill to reach the group.
  - It requires the census's sightings, read again by pid, to be recorded by name.
  - It requires one `group.killed` whose reason says the reads `listed no process for 1000 ms while
    signal 0 still reached it`.
- **Cutoff in the census:** "the exit cleanup records the kill of a group in place of its members
  where its census reads take the whole read bound its caller gives the call". Each read answers a
  millisecond short of what is left (`speed: 'last'`), so the census's next read begins with
  nothing left. The cleanup records only `group.killed`, with `the reads of the process table did
  not finish within 1000 ms`.
- **Cutoff in the confirmation:** "the exit cleanup records the kill of a group in place of its
  members where the read confirming its census has no answer within the read bound its caller gives
  the call". The census answers, and the confirming read never does (`expires: ['confirm']`). It is
  given no more than twice the bound, the step's own bound and its spare
  (`src/substrate/process.mjs:1310`), and it times out. A kill then reaches the group after the
  timeout, and the world holds both members as zombies. The cleanup records only `group.killed`,
  whose reason says the read timed out after 1000 ms. This is N2's forced F5Tz case,
  "A0 exit F5Tz: a confirming read timed out", on an injected clock.

`expires` is new to `budgetWorld`: a listed read of the group, the first of its kind, takes its
whole timeout and never answers, as the world's `hung` reads do. Its answer is `hung`'s own, an
`ETIMEDOUT` error with no output, which is what `spawnSync` gives for a read killed at its
`timeout`. It has three kinds: `confirm`, and the N3 `listing` and `state` below.

### N2's declaration at the head

Head `test/never-stop.test.mjs:3502`–`:3503`, directly above N2:

```
// Host reason: real deadline; the exit cleanup's census and its read before the kill race L0's read bound, CLEANUP_BOUND here, on the real process table.
// Ordinary decision counterpart: test/exit-read-bound.test.mjs :: the exit cleanup's containment confirms in time a member only its census's after-state read showed, and records the kill of its group in that member's place
```

It is the form `test/exit-cleanup.test.mjs:35`–`:36` uses. N2 is no test this card adds, so no
host-declaration step requires it; the card's acceptance does.

### N2 at the head under the load

The same command and load, at the final code head `825bded6`, in this card's worktree:

| Run | Spinners started | Load at start | Run, local | Exit | Load at end | Alive after | Summary |
|---|---|---|---|---|---|---|---|
| head4-n2-1 | 24 at 19:52:57 | 71.76 | 19:54:02 to 19:54:05 | 0 | 71.76 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 315 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head4-n2-2 | 24 at 19:54:06 | 95.64 | 19:55:11 to 19:55:13 | 0 | 96.15 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 077 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head4-n2-3 | 24 at 19:55:14 | 140.97 | 19:56:19 to 19:56:22 | 0 | 142.41 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 406 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head4-n2-4 | 24 at 19:56:22 | 165.70 | 19:57:27 to 19:57:29 | 0 | 165.70 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 213 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head4-n2-5 | 24 at 19:57:30 | 174.37 | 19:58:35 to 19:58:38 | 0 | 176.74 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 515 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |

Each of the five exited 0, with N2 the one test selected. No run at the head failed, so the
escalation item does not fire and the card does not escalate.

Earlier rounds ran the same five at `5912d1a4`, `c3cbedbd` and `20ae7275`, and all passed too. At
`5912d1a4`:

| Run | Spinners started | Load at start | Run, local | Exit | Load at end | Alive after | Summary |
|---|---|---|---|---|---|---|---|
| head3-n2-1 | 24 at 16:46:12 | 43.70 | 16:47:17 to 16:47:20 | 0 | 43.70 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 144 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head3-n2-2 | 24 at 16:47:20 | 81.66 | 16:48:25 to 16:48:27 | 0 | 84.09 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 098 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head3-n2-3 | 24 at 16:48:28 | 83.53 | 16:49:33 to 16:49:35 | 0 | 83.53 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 953 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head3-n2-4 | 24 at 16:49:35 | 84.37 | 16:50:40 to 16:50:43 | 0 | 87.14 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 150 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |
| head3-n2-5 | 24 at 16:50:43 | 90.22 | 16:51:48 to 16:51:51 | 0 | 90.22 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 343 ms, branch `answered` (`C0`, `F3z`), with the group recorded for a member whose complete name and command line were unavailable |

At `c3cbedbd`:

| Run | Spinners started | Load at start | Run, local | Exit | Load at end | Alive after | Summary |
|---|---|---|---|---|---|---|---|
| head2-n2-1 | 24 at 14:37:43 | 35.70 | 14:38:48 to 14:38:50 | 0 | 38.13 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 172 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-2 | 24 at 14:38:51 | 68.13 | 14:39:56 to 14:39:58 | 0 | 68.13 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 027 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-3 | 24 at 14:39:58 | 75.08 | 14:41:03 to 14:41:06 | 0 | 73.07 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 084 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-4 | 24 at 14:41:06 | 88.40 | 14:42:11 to 14:42:14 | 0 | 90.69 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 944 ms, branch `answered` (`C0`, `F3z`) |
| head2-n2-5 | 24 at 14:42:14 | 72.69 | 14:43:19 to 14:43:21 | 0 | 72.69 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 077 ms, branch `answered` (`C0`, `F3z`) |

At `20ae7275`:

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
- The census then waits on what it killed. Its first read of the survivors' states after that
  listing never answers either (`expires: ['state']`), as N3's host fixture holds it
  (`test/never-stop.test.mjs:6783`–`:6789`, `:6823`–`:6827`). It takes the 885 ms L0 gives it, to
  the bound. The census records each as `survivor.unended` with `still alive when L0's read bound
  ran out after its kill`. Both cells require each record to carry the name
  and command line the world's table gives a directory survivor, `left` and `left --held`, as
  `R-STATE-19` requires. The cleanup ends at 1 930 ms.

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
adds these eight tests to the rows they name and changes nothing else.

| Test | Declares |
|---|---|
| exit cleanup names each member … answer before the read bound (N2) | `R-STATE-12`, `R-STATE-19` |
| exit cleanup's containment confirms in time a member only its census's after-state read showed … (N2, A0) | `R-STATE-12`, `R-STATE-19` |
| exit cleanup records the kill of a group … census reads take the whole read bound (N2) | `R-STATE-12`, `R-STATE-19` |
| exit cleanup records the kill of a group … read confirming its census answers empty at its step's deadline … (N2, F1) | `R-STATE-12`, `R-STATE-19` |
| exit cleanup records the kill of a group … read confirming its census has no answer (N2) | `R-STATE-12`, `R-STATE-19`. `R-STATE-12` holds because the cell requires the kill to reach the group, not just its record |
| census of a dispatch's directory ends its caller before half the unreaped bound … (N3) | `R-STATE-19` |
| census of a dispatch's directory does not end its caller before its read bound … (N3) | `R-STATE-19` |
| a maker's dispatch reaches L0's read timeout … no judge starts (E1) | `R-STATE-30`, `R-STATE-32` |

## Exit tests that depend on which `exit` listeners are registered

The judges named three instances of this class, one per round:

- **Round 1:** a test taking L0's exit cleanup off `exit` by its function's private name, `cleanup`.
- **Round 2:** round 1's helper. It took the cleanup as the one listener added since the test file
  loaded, so it failed whenever any other listener was added.
- **Round 3:** round 2's helper. It took as L0's any listener registered while the adapter was on the
  stack. That includes one an unrelated `newListener` listener registers during L0's own
  registration, which the helper then ran. The invariant both break is this: an exit test's outcome does not depend on which other
`exit` listeners are registered, in what order, or under what names. The class is the card's own
under `R-CARD-42`, and `D33` rule 3 reaches the tests and the helper they share.

- **Search, at the round-1 head:** `rg -n "listeners\('exit'\).*name === 'cleanup'" test` gave 8
  hits:
  - `test/exit-read-bound.test.mjs:25`;
  - `test/descendant-tracker.test.mjs:77`;
  - `test/exit-budget.test.mjs:24`;
  - `test/sign-refusal.test.mjs:471`, `:783`, `:1469`, `:1499` and `:1579`.
- **Search, at the round-2 head:** `rg -n "listeners\('exit'\)" test` gave the round-1 helper's two
  lines, `test/exit-cleanup-listener.mjs:12` and `:16`.
- **The fix:** every one of these tests now takes the cleanup from `test/exit-cleanup-listener.mjs`.
  - That helper observes each way of registering an `exit` listener, and passes each on unchanged.
  - It keeps a listener only where L0's process adapter, `src/substrate/process.mjs`, called the
    registration itself: the frame just below its observer is the adapter's.
  - A listener registered from another module's `newListener` listener has that module as its
    caller, though the adapter is further down the stack, so it is not kept.
  - `exitCleanup()` runs those listeners still registered, in `exit`'s order. That is what the
    process's `exit` runs for L0.
  - A listener from anywhere else is never run, counted or required. L0's listeners are found
    whatever their names.
- **Search, at the round-3 head:** `rg -n "listeners\('exit'\)|observedRegistration" test` gave
  only the helper. Its observer, at `test/exit-cleanup-listener.mjs:18`, accepted any stack holding
  the adapter.
- **The same search at the head:** it gives only the helper again. Its observer now tests the
  registering caller alone, and `exitCleanup()` filters the registered listeners, selecting none by
  name or count.
- **Red first:** the round-3 judges' reentrant preload, at the round-3 head `e21effc6`, through the
  second host's slot: `npm test -- --import=<unrelated-reentrant.mjs> test/exit-read-bound.test.mjs`
  reported 6 tests, 1 pass and 5 fail. Each failure was `unrelated listener invoked outside the
  Node exit event`, with the listeners in order `unrelatedReentrant, cleanup`.

### The matrix

The matrix ran at the final code head on the second host, over the four files the class reached:
`test/exit-read-bound.test.mjs`, `test/exit-budget.test.mjs`, `test/descendant-tracker.test.mjs` and
`test/sign-refusal.test.mjs`.

| Cell | How | Result |
|---|---|---|
| the code head | `npm test -- <the four files>` | 302 of 302 pass across the four files |
| an unrelated listener before the files load | the same, with `--import` of `unrelated-before-load.mjs` | 302 of 302 pass; each file's process printed `exit listeners in order: unrelatedBeforeLoad, cleanup` |
| an unrelated listener after they load | the same, with `--import` of `unrelated-after-load.mjs` | 302 of 302 pass; each printed `cleanup, unrelatedAfterLoad` |
| an unrelated listener registered from inside L0's own registration | the same, with `--import` of `unrelated-reentrant.mjs` | 302 of 302 pass; each printed `unrelatedReentrant, cleanup` |
| L0's cleanup renamed | receipt: `process.on('exit', cleanup);` becomes `process.on('exit', function exitContainment() { cleanup(); });` | survived in each file: exit-read-bound 7 of 7, exit-budget 36, descendant-tracker 116, sign-refusal 143 |
| a second listener of L0's own, after the cleanup | receipt: `process.on('exit', () => {});` added just after `process.on('exit', cleanup);` | survived in each file, with the same counts |

The first four rows ran the four files in one `npm test`, so their counts are joint. "Survived" is
`mutation:receipt`'s word for a mutant every selected test passed under, as these must.

The two `--import` modules sit in a local directory beside the run scripts. Each prints the `exit`
listeners in order once one is registered, which shows the cell's premise:

- `unrelated-before-load.mjs` registers `function unrelatedBeforeLoad() {}` on `exit` before the
  test file loads.
- `unrelated-after-load.mjs` registers `function unrelatedAfterLoad() {}` on `exit` just after each
  `exit` listener anyone registers, so one follows L0's cleanup.
- `unrelated-reentrant.mjs` is the round-3 judges' preload. From inside the `newListener` event
  that L0's own registration emits, it prepends `function unrelatedReentrant(code)`. That listener
  fails unless it is handed a numeric exit code, which a real `exit` gives and a test's call does
  not.

### The world

`test/exit-budget-world.mjs` gains `expires`, with its `confirm`, `listing` and `state` kinds, for the
N2 and N3 cells above. `test/exit-budget.test.mjs`
loads it, and that file is one of this class's hits, so `D33` rule 3 reaches the world too. No plan
of any other test sets `expires`. The world reads it only where a plan does, so every other test of
the world runs as before.

## Preserving the tests these rewrites reach (`D33` rule 3)

`D33` rule 3 binds each test the rewrite reaches, and each test that loads a helper it changed.
None of those tests loses an assertion.

- In the three rewritten files, each change replaces how the test reaches the cleanup. A private-name
  lookup or a local `exitCleanup` becomes the shared helper's `exitCleanup()`.
- `test/exit-budget-world.mjs` gains only the `expires` option. No existing plan sets it.

The rest of each test is unchanged.

**Condition 1, declared requirements.** Each requirement a reached test declares, it still declares
with the same assertions, and the matrix rows keep every earlier entry. The declaring tests reached
are:

- `test/sign-refusal.test.mjs` S14c (`R-STATE-34`) and S20 (`R-STATE-37`);
- in `test/exit-budget.test.mjs`, the nine Table X cases that declare `R-STATE-9`, `R-STATE-12`,
  `R-STATE-17`, `R-STATE-19` or `R-STATE-28`;
- in `test/exit-cleanup.test.mjs`, the X2 to X11 cases that run the world's `BUDGET`.

**Condition 2, the claimless tests.** Each one below still checks the same behaviour itself.

| Test, at the merge base | What it checks | Now checked by |
|---|---|---|
| `test/descendant-tracker.test.mjs:9`, "T11: …", subtest "exit final reads serve dispatches not yet reached" | A's final read at exit retains B's descendant through its reparenting, and the exit kills and records it once as a survivor | the same subtest, its assertions unchanged |
| `test/sign-refusal.test.mjs:1457`, "normal exit saves the omitted group leader under an entry absent from the record" | the exit writes an entry holding the omitted leader, unended, unsettled | itself, unchanged |
| `test/sign-refusal.test.mjs:1477`, "normal exit prints no failed-write sign once its omitted process is shown gone" | exit prints no write sign, and the record ends empty with no partial left | itself, unchanged |
| `test/sign-refusal.test.mjs:1564`, "normal exit does not restore a gone entry beside another failed write still standing" | exit writes back only the live failed write's entry and drops the gone one | itself, unchanged |
| `test/exit-budget.test.mjs:69`, "with no group held at the exit, the cleanup makes no read, sends no signal, and the sink still ends" | an exit with no group held reads nothing, signals nothing, and still ends the sink | itself, unchanged |
| `test/exit-budget.test.mjs:131`, "T15: after the care bound passes both directories share one sweep of the loop" | past the care bound, two directories take no more listings than one | itself, unchanged |
| `test/exit-budget.test.mjs:140`, "dispatch descendant decisions preserve identities, endings, isolation and the known escape" | the descendant tracker's exit decisions over the table world | itself, unchanged |
| `test/exit-budget.test.mjs:312`, "a dispatch's entry names each process the tracker adds, keeps it whatever later reads show, and its exit ends one whose rewrite failed" | the tracked set in the dispatch's entry and its exit kill | itself, unchanged |
| `test/exit-cleanup.test.mjs:2032`, "X1: with no group held, the exit cleanup makes no read, and the sink's end still writes what it held" | the world's `BUDGET.noGroup` case through a real caller | itself, unchanged |

These rows come from a listing of the merge base's top-level tests in each file that reach the exit
cleanup or the world, each with the `// proves` line above it or none.

**Condition 3, nothing weakened.** `git diff ec009e55 HEAD` on those files removes three assertion
lines, each `assert.equal(typeof cleanup, 'function', …)`: that L0 had installed its exit cleanup.
The helper makes the same check, `L0 has not installed its exit cleanup`, before it runs any listener.
No other assertion line is removed.

## Mutations

Each decision's test was shown to discriminate with `npm run mutation:receipt`, one mutation at a
time, through the suite slot of a second host, macOS arm64 27.2.1 with Node v26.13.0 ("the second
host" below). Every receipt reports:

- the anchor found once;
- the mutant read back and diffed;
- a verdict on the targeted tests;
- the file restored to its preimage hash, with the restored run passing.

The receipts' output stays in a local directory beside the run scripts. What each reported is
quoted here.

### The PV-K61 points, at the final code head `825bded6`

Each row is a round-3 judge's probe. The cell it names fails under the probe and passes at the
head.

| # | Point | Mutation | Cell run | Result |
|---|---|---|---|---|
| p1a | N2 answered, A0 | the confirming read's window capped at 10 ms: `runOnce` hands `reader` `Math.min(10, remaining)` for `-g <group> -o pid=,stat=` (`src/substrate/process.mjs:1160`) | the A0 cell | killed: `answering after 11 ms, the confirming read did not answer with the named members alive`. The read was given 10 ms and timed out |
| p1b | N2 answered, A0 | the confirmation's spare becomes `-Math.floor(readTimeout / 2)` (`:1310`) | the A0 cell | killed: `answering after 750 ms, …`. The read was given 500 ms and timed out |
| p2 | N2 cutoff, F1 | `beforeKill`'s `if (now() >= deadline)` becomes `if (false)` | the F1 cell | killed: `a fresh confirming read followed the empty one at the deadline` |
| p3a | N3 upper | the survivors' state read after a timeout is given `remaining + UNREAPED_BOUND` (`:1160`) | both N3 cells | killed: the upper cell alone, `the caller's cleanup ended 2000 ms after the census's kill` |
| p3b | N3 lower | the same read is given `Math.max(1, Math.floor(remaining / 2))` | both N3 cells | killed: the lower cell alone, `the caller's cleanup ended 557 ms after the census's kill, before its read bound of 1000 ms` |

Point 4's red and its fix are in "Exit tests that depend on which `exit` listeners are registered"
above. Its matrix, at `825bded6`, adds the reentrant cell to the round-3 cells.

### Round 3's receipts, at `5912d1a4`

`825bded6` changes the A0 cell, by adding its two later answer times, and the N3 fixture, by adding
the expired state read. It adds the F1 cell and changes the helper. Every other assertion in these
cells is the same, so the rows below still describe what each cell rejects. Unless a row says
otherwise, each ran the whole of `test/exit-read-bound.test.mjs`, then 6 tests.

| # | Mutation | Result |
|---|---|---|
| q01 | `beforeKill` stops checking census sightings: `new Set([...sightings.keys(), ...extra])` becomes `new Set(extra)` (`src/substrate/process.mjs:737`) | killed: the A0 cell alone, `the confirmation did not ask whether the hidden member was still there` |
| q02 | `beforeKill` skips its confirmation where the census left a sighting unnamed: `if (known.length < sightings.size) return { named: known, listed: … }` before it reads | killed: the A0 cell alone, with the same message |
| q03 | the read before the kill removed: `named = members; listed = new Set(members.map(({ pid }) => pid));` in place of the `beforeKill` step (`:1310`) | killed: the answered cell and the A0 cell (`no read confirmed the census before the kill`), and the confirmation cutoff's premise |
| q04 | that step's spare `readTimeout` becomes `2 * readTimeout` | killed: the confirmation cutoff alone, `the confirming read was given 3000 ms, past its step's bound and spare of 2000 ms` |
| q05 | `containNow` sends no group kill once its confirming read timed out, the round-2 reviewer's probe: `const kill = host.signal;` becomes a delegate that returns before `SIGKILL` to the group where `unnamed` says `timed out` | killed: the confirmation cutoff alone, `no kill reached the group after its confirming read timed out: []` |
| q06 | `runOnce`'s `if (remaining <= 0) throw late(timeout);` becomes `remaining <= timeout` | killed: all six, each on its first assertion or premise |
| q07 | the same line becomes `if (false) …` | run on the census cutoff alone: killed, its events were the two `survivor.killed`, not the one `group.killed` |
| q08 | `sweptNow`'s wait counted from `began` where the census's listing went unread | killed: the N3 lower cell alone, `the caller's cleanup ended 115 ms after the census's kill, before its read bound of 1000 ms` |
| q09 | `sweptNow`'s wait and its read deadline get `UNREAPED_BOUND` more where the listing went unread | killed: the N3 upper cell alone, `the caller's cleanup ended 2000 ms after the census's kill, against its read bound of 1000 ms` |
| q10 | `sweptEvents` drops the name and command line of each unended process, the round-2 architect's probe: `unended.map(({ name, cmd, ...each }) => …)` | killed: both N3 cells, `the census did not record each survivor by name and command line as one it could not end` |
| q11 | `dispatchRole`'s `if (stoppedSigns.length > 0) throw signFailure(stoppedSigns);` removed (`src/scheduling/loop.mjs:660`), in `test/maker-read-deadline.test.mjs` | killed: the deadline cell alone, `L2 was handed a judge's report beside the sign` |
| q12 | `run`'s deadline timer `Math.min(remaining, TIMER_MAX)` becomes `remaining - 1` (`:1134`), in `test/maker-read-deadline.test.mjs` | killed: the deadline cell alone, `the census gave up on its read before L0's read deadline` |

q07 first ran over the whole file and reached no verdict: the mutant reported 4 tests to the
original's 6. A read given no time is then answered in no time, so the N3 cells' wait never runs out
of its bound. Its rerun selects the cell it targets. Earlier rounds' receipts, at `49c0f8bc`, `20ae7275` and `c3cbedbd`, are superseded.

## Verification at the head

- **`npm test`** ran in the pre-commit hook of `825bded6`, on the second host through its slot:
  `ℹ tests 6738`, `ℹ pass 6736`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ todo 2`. Every later commit changes
  only this journal, so `git diff 825bded6 HEAD -- test src package.json` is empty at the head.
- **Host:** `npm run test:host -- test/never-stop.test.mjs` at `825bded6`, the one host file this
  card changes, on the second host: 668 tests, 668 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo.
- **Preflight** at `825bded6`: `clean`, `lands-in`, `retired ids`, `matrix`, `spec-style`, `paths`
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
