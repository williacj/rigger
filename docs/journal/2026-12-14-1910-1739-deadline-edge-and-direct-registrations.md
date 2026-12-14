<!-- ABOUTME: Records card 1739's two PV-U55 points: N2's A0 cell answering at the caller's deadline's last millisecond, and the exit helper running only L0's direct exit registrations, each with its red and receipt. -->
# N2 at the deadline's edge, and only L0's direct exit registrations

Line numbers are at the merge base `7b58734e`, PR #1731's merge, unless they say "head". No file
under `src/` changes on this card. Each run below names the commit it ran at and where it ran. A
run "in the slot" went through the suite slot of the second host, macOS arm64 27.2.1 with
Node v26.13.0. A "local" run ran on the first host, macOS arm64 27.2.1 with Node v26.13.0, at the
named commit with the named change in its working tree. Receipt output stays in a local directory
beside the run scripts. What each reported is quoted here.

## P1 — the answered cell at the deadline

`test/exit-read-bound.test.mjs`'s A0 cell ("the exit cleanup's containment confirms in time a
member only its census's after-state read showed, …") had its confirming read answer at 0, 11 and
750 ms of the caller's 1 000 ms decision window. The head adds `BOUND - 1`, 999 ms. For each time,
the cell requires the same things:

- a confirming read with the two named members alive before the kill;
- signal 0 to the hidden member;
- the kill reaching the group;
- the named records and the group record, which together are N2's `answered` branch.

**The receipt:**

- **Mutation:** in `runOnce` (`src/substrate/process.mjs:1160`), only the confirming read
  (`-g <group> -o pid=,stat=`) is capped at 900 ms. The line becomes
  `...reader(args.length === 4 && args[0] === '-g' && args[3] === 'pid=,stat=' ? Math.min(900, remaining) : remaining)`.
- **Selection:** the A0 cell alone, with `--test-name-pattern 'containment confirms in time'`.
- **Result at `ee703c3c`, in the slot:** killed.
  - The anchor was found once. The unmutated, mutant and restored runs exited 0, 1 and 0, and the
    file went back to its preimage hash.
  - The A0 cell failed: `answering after 999 ms, the confirming read did not answer with the named
    members alive`. The read had been given 900 ms, and timed out.
  - Its earlier cases, at 0, 11 and 750 ms, answer inside 900 ms and do not catch this cap.

N2's `D29` rule 11 declaration, at `test/never-stop.test.mjs:3503`, already names this A0 cell. The
cell now includes the `BOUND - 1` case, so the declaration's line is unchanged.

## P2 — the helper ran L0's cleanup once for each time its function was registered

`test/exit-cleanup-listener.mjs` recorded each listener the adapter registered directly. It then ran
every `exit` listener equal to one of them. So a function other code also registered ran once more
for each such registration.

- **The fix:** `exitCleanup` runs each listener no more often than the adapter registered it, in
  `exit`'s order. A distinct function another listener registers was already excluded, and still is.
- **The tests:** two new tests at the end of `test/exit-read-bound.test.mjs`. While this process's
  only L0 registration on `exit` runs, a `newListener` listener prepends the same function, then a
  distinct one. A step handed to `atExit` counts the cleanup's runs.
  - "exitCleanup runs the cleanup L0 registered once, though another listener prepended the same
    function" requires that one `exitCleanup` adds 1 to the count.
  - "exitCleanup does not run a distinct listener another listener prepended during L0's
    registration" requires that the distinct function never ran.
  - Each first requires its premise: the prepending listener saw L0's registration.
- **Red first:** with the helper as it stood at `049f0fff`, the first test failed with `the exit
  cleanup ran more or less than once for one exitCleanup`, `2 !== 1`. The second passed. This was
  a local run at `7b58734e` with the two new tests in the working tree:
  `node --test test/exit-read-bound.test.mjs`, 9 tests, 8 pass, 1 fail.
- **The receipt:**
  - **Mutation:** `exitCleanup`'s selection goes back to its `049f0fff` text:
    `process.listeners('exit').filter((listener) => registered.includes(listener))`.
  - **Selection:** the two tests, with `--test-name-pattern 'exitCleanup'`.
  - **Result at `ee703c3c`, in the slot:** killed.
  - The anchor was found once. The unmutated, mutant and restored runs exited 0, 1 and 0, and the
    file went back to its preimage hash.
  - The same-function test failed: `the exit cleanup ran more or less than once for one
    exitCleanup`, `2 !== 1`.
  - The distinct-function test passed, as it did at `049f0fff`.

## P2, round 2 — the helper ran another's registration of L0's function once L0's was removed

Both round-1 judges at `bf3ca64c` showed the round-1 fix still chose by function. It counted L0's
registrations of each function and spent each count on the first `exit` listener equal to that
function. With L0's own registration removed and a registration other code made of the same
function left, it ran that one.

The invariant the coordinator set: `exitCleanup` runs exactly the registrations L0 made directly
that are still held when it runs. It never runs one anyone else made, whether or not it shares a
function with one of L0's, and whether L0's was kept, removed or made again.

- **The fix:** `test/exit-cleanup-listener.mjs` now has `directRegistrations(emitter, event,
  direct)`. It observes every way to register on `emitter`. It registers each registration whose
  caller's frame `direct` accepts as a function of its own, which carries the listener as
  `listener`, as Node's own `once` registrations do.
  - When it runs, it takes the registrations `emitter.rawListeners(event)` still holds that are its
    own, in that order, and calls each once. A registration other code makes, of any function, is
    the function itself, so it is never one of them.
  - Node's `listeners`, `removeListener` and `newListener` see the listener itself.
  - A registration made through `once` or `prependOnceListener` takes itself off `event` before it
    calls the listener, as Node's `once` does.
  - `exitCleanup` is that selection for `process`, `exit` and L0's adapter. It still refuses a run
    with none of L0's registrations held.
- **The real-L0 regression:** the same-function diagnostic goes on after its count of 1. It removes
  L0's function from `exit` with `process.removeListener`, which takes off the last registration
  of it, L0's own. Then it requires its premises:
  - one registration fewer;
  - the one left of that function is the prepended one.

  Then it requires `exitCleanup` to refuse with `L0 has not installed its exit cleanup`, with the
  `atExit` counter unchanged. It puts every `exit` listener back as it was in a `finally`.
- **Red first:** a local run at `bf3ca64c` with the regression in the working tree.
  - Command: `node --test test/exit-read-bound.test.mjs`.
  - Result: 9 tests, 8 pass, 1 fail. The same-function diagnostic failed:
    `Missing expected exception: exitCleanup found a registration of L0's with L0's own removed`.
  - The round-1 helper had run the prepended registration.
- **The matrix:** one test, "exitCleanup's selection runs exactly the live registrations the
  adapter made itself, beside an indirect one of the same function, of another or none".
  - It sets up each cell on an emitter of its own, with the same `directRegistrations`
    `exitCleanup` uses. Its `direct` accepts the frame of a stand-in for L0's adapter,
    `standInAdapter`, which registers a counted function.
  - **Rows:** the stand-in's registration is kept; removed with `removeListener`; or removed and
    made again by the stand-in.
  - **Columns:** while the stand-in's first registration runs, a `newListener` listener prepends
    the same function; or a distinct counted function; or nothing.
  - Each cell first requires the registrations it set up to be held, and after the run that the
    run changed nothing held.
  - The test then requires all nine cells together to equal one table: the selection ran 1 and
    the stand-in's function ran 1 where its registration is held; 0 and 0 where it was removed;
    and the distinct function ran 0 everywhere.
  - The stand-in is needed because L0 makes its `exit` registration once in a process and never
    again, so no real-L0 test can remove and re-add it.
  - Written after the fix, its discrimination rests on the four receipts below, one for each
    decision the selection makes.

**The receipts**, each at `102aad2f`, in the slot. Each had the selection `--test-name-pattern
'exitCleanup'` over `test/exit-read-bound.test.mjs`, which takes the three `exitCleanup` tests. Each
anchor was found once, as expected. The unmutated, mutant and restored runs exited 0, 1 and 0, and
the helper went back to its preimage hash with `git status` clean.

| Receipt | Decision | Mutation | Mutant's failures |
|---|---|---|---|
| `d1-direct-any-frame` | Whose registration is L0's: its caller's frame | `direct(caller())` becomes `direct(new Error().stack ?? '')`, any frame on the stack | Same-function diagnostic `2 !== 1`. Distinct-function diagnostic `2 !== 0`. Matrix: same function ran 2 where held, 1 where removed. Distinct function ran 1 in all three rows |
| `d2-live-ever-made` | Only registrations still held | The selection runs every registration it ever made: `made.ever`, an array each made registration is pushed to | Same-function diagnostic: `Missing expected exception: exitCleanup found a registration of L0's with L0's own removed`. Distinct-function diagnostic passed. Matrix: 1 run in every removed cell, 2 in every re-added cell |
| `d3-by-function` | Registration, not function | The selection takes every held registration whose function is the function of one of its own held registrations | Same-function diagnostic `2 !== 1`. Distinct-function diagnostic passed. Matrix: 2 runs in the same-function cells of the kept and re-added rows |
| `d4-first-of-function` | A registration made again is L0's again | Only the first registration of each function counts as direct | Both diagnostics passed. Matrix: 0 runs in every re-added cell |

The rows that read 2 in `d2` are the removed registration and the re-made one, both run.

Neither the matrix nor the diagnostics declare a requirement. The card adds no claim, and these
check the test helper, not a behaviour of Rigger's.

**The fault class, searched at `102aad2f`:**

- **Searched for:** an exit-test helper selecting registrations by callback identity, and so
  admitting an indirect registration of the same function.
- **Search 1:** `rg -n "listeners\(['\"]exit['\"]\)|rawListeners\(['\"]exit['\"]\)|exit-cleanup-listener|function exitCleanup|listeners\(.exit" test src`
  - The helper's `exitCleanup`.
  - Its four importers: `test/descendant-tracker.test.mjs`, `test/exit-budget.test.mjs`,
    `test/sign-refusal.test.mjs` and `test/exit-read-bound.test.mjs`.
  - The diagnostic's own `rawListeners('exit')` premises.
- **Search 2:** `rg -n "process\.(raw)?[lL]isteners\(" test`
  - `test/exit-cleanup.test.mjs:839`, a child's script counting its own `SIGTERM` listeners.
  - `test/network-boundary.test.mjs:1758`, a quoted source line.
  - Neither selects registrations to run L0's cleanup, so neither is an instance.

## The diff under `test/`

`git diff 7b58734e HEAD -- test/` changes only these existing lines:

- in `test/exit-read-bound.test.mjs`:
  - the import from `src/substrate/process.mjs`, which adds `atExit`;
  - the A0 delay list, with its comment;
- in `test/exit-cleanup-listener.mjs`:
  - its header;
  - its observer;
  - `exitCleanup`.

Everything else under `test/` is added:

- in `test/exit-read-bound.test.mjs`:
  - the `node:events` import and the import of `directRegistrations`;
  - the `newListener` fixture;
  - the two diagnostics;
  - the matrix.

No line of `test/never-stop.test.mjs` changes. `npm run matrix` regenerated
`docs/derived/test-matrix.md` with no change, since no declaration or title it lists changed.

## Verification at the head

- **`npm test` at `102aad2f`:** it ran in the code commit's pre-commit hook, in the slot.
  - Summary: `ℹ tests 6827`, `ℹ pass 6825`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ todo 2`.
  - Every later commit changes only this journal.
- **Preflight at `102aad2f`, in the slot:** `clean`, `lands-in`, `retired ids`, `matrix`,
  `spec-style`, `paths` and `added-timer` all passed.
- **The four files that use the helper,** in a local run with the code `102aad2f` holds in the
  working tree on `bf3ca64c`.
  - Command: `node --test test/exit-read-bound.test.mjs test/exit-budget.test.mjs
    test/descendant-tracker.test.mjs test/sign-refusal.test.mjs`.
  - Result: 305 tests, 305 pass, 0 fail.
- **Round 1, for the record:** `npm test` in the hook of `ee703c3c`, in the slot, reported 6826 tests,
  6824 pass, 0 fail, 0 cancelled and 2 todo. Preflight at `ee703c3c`, in the slot, passed every
  check. The four files, in a local run of `ee703c3c`'s code, reported 304 tests, 304 pass, 0 fail.
