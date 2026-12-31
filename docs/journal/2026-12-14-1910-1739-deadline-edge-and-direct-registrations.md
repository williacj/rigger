<!-- ABOUTME: Records card 1739's two PV-U55 points: N2's A0 cell answering at the caller's deadline's last millisecond, and the exit helper running only L0's direct exit registrations, each with its red and receipt. -->
# N2 at the deadline's edge, and only L0's direct exit registrations

Line numbers are at the merge base `7b58734e`, PR #1731's merge, unless they say "head". No file
under `src/` changes on this card. Each run below names the commit it ran at and where it ran. A run
"in the slot" went through the suite slot of the second host, macOS arm64 27.2.1 with Node v26.13.0.
A run "in the first host's slot" went through that host's own suite slot, and a "local" run ran
outside it. The first host is macOS arm64 27.2.1 with Node v26.13.0. A local run is at the named
commit with the named change in its working tree. Receipt output stays in a local directory beside
the run scripts. What each reported is quoted here.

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
that are still held when it runs. It does not run one other code made, whether or not that one
registers the function L0 passed to `process.on`, and whether L0's was kept, removed or made again.
Round 3 found where that stops: a second entry made from the raw function
`process.rawListeners('exit')` returns for L0's own entry also runs. The card now leaves that out
("Not in this card").

- **The fix:** `test/exit-cleanup-listener.mjs` now has `directRegistrations(emitter, event,
  direct)`. It observes every way to register on `emitter`. It registers each registration whose
  caller's frame `direct` accepts as a function of its own, which carries the listener as
  `listener`, as Node's own `once` registrations do.
  - When it runs, it takes the registrations `emitter.rawListeners(event)` still holds that are its
    own, in that order, and calls each once. A registration other code makes of
    the function L0 passed, or of another function of its own, is not one of them. One it makes of
    the raw function `rawListeners` returns for L0's entry is.
  - Node's `listeners`, `removeListener` and `newListener` see the listener itself.
  - A registration made through `once` or `prependOnceListener` takes itself off `event` before it
    calls the listener, as Node's `once` does.
  - `exitCleanup` is that selection for `process`, `exit` and L0's adapter. It still refuses a run
    with none of L0's registrations held.
- **The real-L0 regression:** the same-function diagnostic goes on after its count of 1. It removes
  L0's function from `exit` with `process.removeListener`, which takes off the last registration
  of it, L0's own. Then it requires its premises:
  - one registration fewer;
  - the one left of that function is the prepended one. Round 3 rewrote both premises.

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

**The receipts**, each at `102aad2f`, in the slot. Round 3 ran all four again. Each had the selection `--test-name-pattern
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

## Round 3 — the diagnostics no longer need this card's helper, or its wrapper

The round-2 architect verdict at `baf6a403` made three findings.

- **Raw copies of L0's entry:** no code changed. The card's author narrowed the third item, and "Not
  in this card" names the case. The helper's comments and this entry now say the same.
- **The historical helper stopped the file loading.**
  - **Cause:** `test/exit-read-bound.test.mjs` imported `directRegistrations` for the whole file, and
    the helper at `049f0fff` does not export it.
  - **Fix:** the matrix, its only user, now imports it in its own body.
- **The removal premise required an unwrapped entry.**
  - **Cause:** it compared the raw entry left with L0's bare function.
  - **Fix:** it now finds the two places `process.listeners('exit')` gives L0's function. It requires
    `process.rawListeners('exit')` after the removal to be what it was before, less the entry at the
    later place. L0's entry is the later, because the other was put ahead of it. So the prepended
    entry survived, whatever either is made of.

**Both faults, red then green.** These were local runs at `baf6a403`: `node --test
--test-name-pattern exitCleanup test/exit-read-bound.test.mjs`, with the helper changed as named.

| Helper | Tests as they stood at `baf6a403` | Tests with the two fixes |
|---|---|---|
| Its whole `049f0fff` text | 1 test, the file itself, failed: `SyntaxError: The requested module './exit-cleanup-listener.mjs' does not provide an export named 'directRegistrations'` | 3 tests, 1 pass, 2 fail. Same-function: `2 !== 1`. Distinct-function passed. Matrix: `directRegistrations is not a function` |
| Indirect registrations wrapped too, and only direct ones selected | 3 tests, 2 pass, 1 fail. Same-function: `the premise: the prepended registration of L0's function is not the only one left` | 3 tests, 3 pass |

**The receipts**, all at `2e66e443`, in the first host's slot. Each anchor was found once, and each
mutated file went back to its preimage hash with `git status` clean. The unmutated and restored
runs exited 0. The mutant runs exited 1, except `e1`, which exited 0.

| Receipt | Mutation | Selection | Result |
|---|---|---|---|
| `p2-helper-at-049f0fff` | The helper's whole text becomes its `049f0fff` text. The bytes read back equal `git show 049f0fff:test/exit-cleanup-listener.mjs`. No test changes | `exitCleanup (runs\|does not)`, the two real-L0 diagnostics | Killed. Same-function: `the exit cleanup ran more or less than once for one exitCleanup`, `2 !== 1`. Distinct-function passed |
| `p1-confirm-capped-900` | As in P1 | `containment confirms in time` | Killed: `answering after 999 ms, the confirming read did not answer with the named members alive`, with `"error":"ETIMEDOUT","given":900` |
| `d1-direct-any-frame` | As in round 2 | `exitCleanup` | Killed, with round 2's failures: `2 !== 1`, `2 !== 0`, and the matrix |
| `d2-live-ever-made` | As in round 2 | `exitCleanup` | Killed, with round 2's failures: `Missing expected exception`, and the matrix's removed and re-added rows |
| `d3-by-function` | As in round 2 | `exitCleanup` | Killed, with round 2's failures: `2 !== 1`, and the matrix's same-function cells of the kept and re-added rows |
| `d4-first-of-function` | As in round 2 | `exitCleanup` | Killed, with round 2's failure: the matrix's re-added row |
| `e1-indirect-wrapped-too` | Indirect registrations get forwarding functions too, and only direct ones are selected | `exitCleanup` | Survived, as it should: the behaviour is the same, and 3 of 3 tests pass |

**The fault classes, searched at `2e66e443`** with the verdict's two searches:

- **Searched for:**
  - a named import in an exit diagnostic that the historical helper lacks;
  - an exit diagnostic that compares a raw entry with the bare function to say which registration
    survived.
- **Search 1:** `rg -n "rawListeners\(|listeners\(.exit|exit-cleanup-listener|function exitCleanup|directRegistrations" test src`
  - `test/exit-cleanup-listener.mjs`, lines 34, 51, 59, 64, 65 and 68: the selection, `exitCleanup`
    and its comment.
  - `test/descendant-tracker.test.mjs:6`, `test/exit-budget.test.mjs:13`,
    `test/sign-refusal.test.mjs:15` and `test/exit-read-bound.test.mjs:14`: each imports only
    `exitCleanup`, which the historical helper has.
  - `test/exit-read-bound.test.mjs:335`, `:336` and `:340`: the rewritten premise. It compares raw
    entries only with the raw entries held before.
  - `test/exit-read-bound.test.mjs:364` and `:371`: the matrix's own import and its use.
- **Search 2:** `rg -n "process\.(raw)?[lL]isteners\(" test`
  - The helper's comment at line 64, and the diagnostic's lines 335, 336 and 340, as above.
  - `test/network-boundary.test.mjs:1758`, a quoted source line, and
    `test/exit-cleanup.test.mjs:839`, a child's script counting its own `SIGTERM` listeners.
    Neither reads an `exit` registration.
- No instance is left.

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
  - the `node:events` import;
  - the `newListener` fixture;
  - the two diagnostics;
  - the matrix.

No line of `test/never-stop.test.mjs` changes. `npm run matrix` regenerated
`docs/derived/test-matrix.md` with no change, since no declaration or title it lists changed.

## Verification at the head

- **`npm test` at `2e66e443`:** it ran in the code commit's pre-commit hook, in the first host's slot.
  - Summary: `ℹ tests 6827`, `ℹ pass 6825`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0`, `ℹ todo 2`.
  - Every later commit changes only this journal.
- **Preflight at `2e66e443`, in the first host's slot:** `clean`, `lands-in`, `retired ids`, `matrix`,
  `spec-style`, `paths` and `added-timer` all passed.
- **The four files that use the helper,** in a local run with the code `2e66e443` holds in the
  working tree on `baf6a403`.
  - Command: `node --test test/exit-read-bound.test.mjs test/exit-budget.test.mjs
    test/descendant-tracker.test.mjs test/sign-refusal.test.mjs`.
  - Result: 305 tests, 305 pass, 0 fail.
- **Round 2, for the record:** `npm test` in the hook of `102aad2f`, in the slot, reported 6827 tests,
  6825 pass, 0 fail, 0 cancelled and 2 todo. Preflight at `102aad2f`, in the slot, passed every
  check. The four files, in a local run of `102aad2f`'s code, reported 305 tests, 305 pass, 0 fail.
- **Round 1, for the record:** `npm test` in the hook of `ee703c3c`, in the slot, reported 6826 tests,
  6824 pass, 0 fail, 0 cancelled and 2 todo. Preflight at `ee703c3c`, in the slot, passed every
  check. The four files, in a local run of `ee703c3c`'s code, reported 304 tests, 304 pass, 0 fail.
