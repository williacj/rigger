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

Each run used #1721's load, through the laptop's suite slot, on macOS arm64 27.2 with Node
v26.13.0 and 12 CPUs. Inside the slot, a script started 24 `yes > /dev/null` spinners and recorded
their pids in a local file beside it, waited 65 s, read the one-minute load with `sysctl -n
vm.loadavg`, ran the command under a 1 500 s bound, read the load again, ended the spinners it had
recorded, and counted the survivors with `ps -p`. The pids are not quoted. N2 runs in about a
second, inside one five-second sample of the load average, so the two readings often match.
Runs 1 and 2 each took the slot alone. Runs 3 to 5 and the head's five took it once, one after
another, so each later run began under what the earlier spinners left.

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
The world's `speed` decides how far into what is left each read answers.

- **Answered:** "the exit cleanup names each member of a group whose census reads all answer
  before the read bound its caller gives the call". Each read answers in 5 ms, the kill comes
  40 ms after the exit begins, and the cleanup records `survivor.killed` for the leader and its
  member, by the name and command line the world's table gives them.
- **Cutoff:** "the exit cleanup records the kill of a group in place of its members where its
  census reads take the whole read bound its caller gives the call". Each read answers a
  millisecond short of what is left (`speed: 'last'`), so the census's next read begins with
  nothing left. The cleanup records only `group.killed`, with `the reads of the process table did
  not finish within 1000 ms`.

### N2's declaration at the head

Head `test/never-stop.test.mjs:3502`–`:3503`, directly above N2:

```
// Host reason: real deadline; the exit cleanup's census and its read before the kill race L0's read bound, CLEANUP_BOUND here, on the real process table.
// Ordinary decision counterpart: test/exit-read-bound.test.mjs :: the exit cleanup names each member of a group whose census reads all answer before the read bound its caller gives the call
```

It is the form `test/exit-cleanup.test.mjs:35`–`:36` uses. N2 is no test this card adds, so no
host-declaration step requires it; the card's acceptance does.

### N2 at the head under the load

The same command and load, at the head `20ae7275`, in this card's worktree:

| Run | Spinners started | Load at start | Run, local | Exit | Load at end | Alive after | Summary |
|---|---|---|---|---|---|---|---|
| head-n2-1 | 24 at 12:08:24 | 73.50 | 12:09:29 to 12:09:32 | 0 | 74.10 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 126 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-2 | 24 at 12:09:32 | 71.18 | 12:10:37 to 12:10:39 | 0 | 71.18 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 110 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-3 | 24 at 12:10:40 | 87.02 | 12:11:45 to 12:11:47 | 0 | 90.70 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 289 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-4 | 24 at 12:11:47 | 87.06 | 12:12:53 to 12:12:55 | 0 | 88.17 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 195 ms, branch `answered` (`C0`, `F3z`) |
| head-n2-5 | 24 at 12:12:55 | 91.75 | 12:14:01 to 12:14:03 | 0 | 91.75 | 0 | 1 test, 1 pass, 0 fail, 0 cancelled, 0 skipped; N2 passed in 1 081 ms, branch `answered` (`C0`, `F3z`) |

Each of the five exited 0, with N2 the one test selected. No run at the head failed, so the
escalation item does not fire and the card does not escalate.

## N3 — "given a census of a dispatch's directory whose listing after its kill takes the rest of its read bound"

N3's host test moved to #1726. Its decision is `sweptNow`'s (`src/substrate/process.mjs:1805`):
the wait on what the census killed is bounded at `(found.killedAt ?? began) + readTimeout`
(`:1814`), from its kill and not from the census's start, and a read past that bound is `LATE`, on
which `reaped` (`:1634`) records each process the last read found alive and settles. It never waits
on `UNREAPED_BOUND`, which applies only where reads fail outright.

`test/exit-read-bound.test.mjs` proves both edges in the same world, given a `readTimeout` of
1 000 ms. The group's two directory survivors outlive their kill (`outlives: ['survivors']`), and
the first listing of the directory ends 900 ms after the exit began (`spent: 900`), so the reads
before the kill take most of the first bound, as N3's listing does. The census kills both at 930 ms,
records each as `survivor.unended` with `still alive when L0's read bound ran out after its kill`,
and the cleanup ends at 1 930 ms.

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

## The tests this card adds, and why none declares a requirement

The card adds no claim ("Claims: none added and none removed"), and its "Lands in" leaves out
`docs/derived/test-matrix.md`, which a `// proves` line would change. So none of the five tests
below carries one. They check product decisions, not harness infrastructure, and a registered
requirement describes the outcome each asserts; what each adds is where a bound sits, which the
requirements leave to L0 ("a bound Rigger sets", `R-STATE-19`):

| Test | What it checks | The requirement its outcome touches, already claimed by |
|---|---|---|
| exit cleanup names each member … answer before the read bound | a census answered within the caller's read bound names its members | `R-STATE-12`: `test/never-stop.test.mjs`'s census cells |
| exit cleanup records the kill of a group … take the whole read bound | a census whose reads run out of that bound records the group in their place | `R-STATE-12`, `R-STATE-19`: `test/exit-budget.test.mjs`, "a process table that hangs at the exit …" |
| census of a dispatch's directory ends its caller before half the unreaped bound … | the wait on what it killed ends at its read bound, not `UNREAPED_BOUND` past it | `R-STATE-19`: N3 itself |
| census of a dispatch's directory does not end its caller before its read bound … | that bound is counted from the kill | `R-STATE-19`: N3 itself |
| a maker's dispatch reaches L0's read timeout … L2 is handed no judge's report | a maker's read timeout leaves a sign that refuses every judge before L2 is asked | `R-STATE-30`, `R-STATE-32`: `test/sign-refusal.test.mjs:300`, "S1 run" |

I flag this for the judge: the acceptance item asks why no registered requirement applies, and
the honest answer is that one applies to each outcome, and the card's claim line keeps them
undeclared.

## Mutations

Each decision's test was shown to discriminate with `npm run mutation:receipt`, one mutation at a
time, through the suite slot of a second host, macOS arm64 27.2.1 with Node v26.13.0 ("the second
host" below). Every receipt reports the anchor found once, the mutant read back and diffed, a
verdict on the targeted tests, and the file restored to its preimage hash with the restored run
passing. The receipts' output stays in a local directory beside the run scripts; what each reported
is quoted here.

| # | Head | Mutation | Tests run | Failed, on |
|---|---|---|---|---|
| m1 | `49c0f8bc` | `runOnce`'s `if (remaining <= 0) throw late(timeout);` becomes `remaining <= timeout`: every read is late | N2 answered | N2 answered only: its events were `[{ event: 'group.killed', group: 1000, census: 'the reads of the process table did not finish within 1000 ms' }]` |
| m2 | `49c0f8bc` | the same line becomes `if (false) …`: a read with nothing left is still made | N2 cutoff | N2 cutoff only: its events were the two `survivor.killed` |
| m3 | `20ae7275` | `sweptNow`'s wait bound `(found.killedAt ?? began) + readTimeout` becomes `began + readTimeout` | both N3 cells | the lower cell only: `the caller's cleanup ended 115 ms after the census's kill, before its read bound of 1000 ms` |
| m4 | `20ae7275` | `sweptNow`'s wait gets `UNREAPED_BOUND` more, in both its bound and its read deadline | both N3 cells | the upper cell only: `the caller's cleanup ended 2000 ms after the census's kill, against its read bound of 1000 ms` |
| m5 | `49c0f8bc` | `dispatchRole`'s `if (stoppedSigns.length > 0) throw signFailure(stoppedSigns);` removed (`src/scheduling/loop.mjs:660`) | E1's test, both cells | the deadline cell only: `L2 was handed a judge's report beside the sign`, keys `['pm']` |
| m6 | `49c0f8bc` | `run`'s deadline timer `Math.min(remaining, TIMER_MAX)` becomes `remaining - 1` (`src/substrate/process.mjs:1134`) | E1's test, both cells | the deadline cell only: `the census gave up on its read before L0's read deadline` |

m3 and m4 first ran at `49c0f8bc`. m3 failed the lower cell alone there too. That m4 lengthened only
the read deadline, and it failed both N3 cells on the shared premise's reason text: `reaped`'s own
bound recorded `still alive 1000 ms after L0's kill` instead. `20ae7275` moved the reason into the
upper cell, and the reruns above, with m4 lengthening the whole wait, show each cell failing alone.
`20ae7275` changes only the N3 helper and the upper cell, so m1, m2, m5 and m6 hold at the head.

## Verification at the head

- **`npm test`** ran in the pre-commit hook of `20ae7275`, on the second host through its slot:
  `ℹ tests 6734`, `ℹ pass 6732`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ todo 2`. `49c0f8bc`'s hook
  reported the same counts. Every later commit changes only this journal, so
  `git diff 20ae7275 HEAD -- test src package.json` is empty at the head.
- **Host:** `npm run test:host -- test/never-stop.test.mjs` at `20ae7275`, the one host file this
  card changes, on the second host: 668 tests, 668 pass, 0 fail, 0 cancelled, 0 skipped.
- **The new files alone:**
  `npm test -- test/exit-read-bound.test.mjs test/maker-read-deadline.test.mjs` through the
  deterministic runner: 7 tests, 7 pass. The runner refused no process start, signal or timer: the
  first starts no process, and the second only `git`, through `signLoopWorld`.
- **Preflight** at `20ae7275`: `lands-in`, `retired ids`, `matrix`, `spec-style`, `paths` and
  `added-timer` passed. `clean` failed only on this journal entry, then uncommitted.
- **The diff under `test/`:** `git diff ec009e55 HEAD -- test/` adds the two new files and two lines
  to `test/never-stop.test.mjs`, N2's declaration, and removes no line.

## Found outside the rows

- **The deterministic baseline.** `npm test` at the merge base, on the laptop at a one-minute load
  of 7.83, reported 6727 tests, 6722 pass, 1 fail and 2 cancelled. The failure was J16,
  `test/loop.test.mjs:5226`. The cancellations were `:1737` and its subtest `failed continuation`.
  Both are #1726's rows. `npm test -- test/loop.test.mjs` then passed 345 of 345.
- **The first two commit attempts on the second host.** Each pre-commit `npm test` at the staged
  `49c0f8bc` tree failed in tests this card does not touch, all waits on a real clock in loop or
  verb worlds. The first reported 4 failed and 3 cancelled, and the second 12 failed and 8
  cancelled. They included `test/loop.test.mjs` `:1737`, J14 at `:5007`, J16 at `:5226`, `:5023`,
  `:5048`, `:5611`, `:5712`, `:5824`, `:5894` and `:6175`, `test/sign-refusal.test.mjs:1224`,
  `test/verb-facts.test.mjs:221`, `test/environment-retry.test.mjs:990`, and the loop world's
  teardown wait at the backstop (`test/loop-world.mjs:108`).
  `npm test -- test/sign-refusal.test.mjs test/loop.test.mjs` alone on the second host then passed
  488 of 488, and the third attempt passed whole. The loop rows are #1726's. Nothing in this card's
  diff reaches those files, so I filed nothing for the rest.
