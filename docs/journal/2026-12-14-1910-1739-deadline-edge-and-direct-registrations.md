<!-- ABOUTME: Records card 1739's two PV-U55 points: N2's A0 cell answering at the caller's deadline's last millisecond, and the exit helper running only L0's direct exit registrations, each with its red and receipt. -->
# N2 at the deadline's edge, and only L0's direct exit registrations

Line numbers are at the merge base `7b58734e`, PR #1731's merge, unless they say "head". No file
under `src/` changes on this card. Every run below went through the suite slot of a second host,
macOS arm64 27.2.1 with Node v26.13.0. Receipt output stays in a local directory beside the run
scripts. What each reported is quoted here.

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
- **Result at `ee703c3c`:** killed.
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
  a local run on macOS arm64 27.2 with Node v26.13.0: `node --test test/exit-read-bound.test.mjs`,
  9 tests, 8 pass, 1 fail.
- **The receipt:**
  - **Mutation:** `exitCleanup`'s selection goes back to its `049f0fff` text:
    `process.listeners('exit').filter((listener) => registered.includes(listener))`.
  - **Selection:** the two tests, with `--test-name-pattern 'exitCleanup'`.
  - **Result at `ee703c3c`:** killed.
  - The anchor was found once. The unmutated, mutant and restored runs exited 0, 1 and 0, and the
    file went back to its preimage hash.
  - The same-function test failed: `the exit cleanup ran more or less than once for one
    exitCleanup`, `2 !== 1`.
  - The distinct-function test passed, as it did at `049f0fff`.

Neither new test declares a requirement. The card adds no claim, and these check the test helper,
not a behaviour of Rigger's. The behaviour they check is that a test running L0's exit cleanup runs
each of L0's own registrations once and nothing else.

## The diff under `test/`

`git diff 7b58734e HEAD -- test/` changes only these:

- in `test/exit-read-bound.test.mjs`:
  - the import of `atExit`;
  - the A0 delay list, with its comment;
  - the `newListener` fixture for the two new tests;
  - the two new tests;
- `exitCleanup` in `test/exit-cleanup-listener.mjs`.

No line of `test/never-stop.test.mjs` changes. `npm run matrix` regenerated
`docs/derived/test-matrix.md` with no change, since no declaration or title it lists changed.

## Verification at the head

- **`npm test`** ran in the pre-commit hook of the code commit `ee703c3c`, on the second host:
  `ℹ tests 6826`, `ℹ pass 6824`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ todo 2`. Every later commit changes only this journal.
- **Preflight** at `ee703c3c`: `clean`, `lands-in`, `retired ids`, `matrix`, `spec-style`, `paths`
  and `added-timer` all passed.
- **The four files that use the helper**, on the laptop at the code: `node --test
  test/exit-read-bound.test.mjs test/exit-budget.test.mjs test/descendant-tracker.test.mjs
  test/sign-refusal.test.mjs` reported 304 tests, 304 pass, 0 fail.
