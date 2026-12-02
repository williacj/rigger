ABOUTME: Card 1505: the self-hosting check's ESC-byte test exits on an unsettled top-level await because an L0 pause in the check's child is a mocked timer nothing advances; the ruling, the forced race, the wait it was left on and what stays mocked.

# Card 1505: the ESC-byte test's unsettled top-level await

**Ruling: established.** In the check's child, every pause L0 takes through `host.clock.pause` is `node:timers/promises`' `setTimeout`, which the test's preload mocks and nothing advances. Where L0 finds a killed process group still occupied, it takes such a pause, the event loop empties and Node exits on the check's top-level await.

## What the check's child was left on

The forced race below left the child on this wait, read at `6aaa7aef`, the reviewed head's base (no `src/` file differs between it and the head):

- `src/substrate/process.mjs:1221`: `contain` awaits `within(census …)`, whose `reading` (`:1020`) awaits `host.clock.pause(look.value)`. That is the wait the child was left on: `await host.clock.pause(look.value)` at `src/substrate/process.mjs:1020`.
- `src/substrate/process.mjs:915`: `census` yields that pause, `yield requested`, where its round ended `unseen` (`:951`, `occupied(group, kill)` still true for a group whose read named no process) and its next round's wait is `longer(0)`, 1 ms.
- `src/substrate/process.mjs:519`: `occupied` counts `EPERM` as a member left, the kernel's answer while a killed group's members are exiting (the measurement at `:512-517`).
- `src/substrate/host.mjs:5`, `:22`: `host.clock.pause` is `node:timers/promises`' `setTimeout`.
- `.github/scripts/self-hosting-check.mjs:338`: the top-level `await main(...)` is the await Node reports unsettled.

`ended`'s pause (`:583`), `beforeKill`'s (`:716`) and `startsIn`'s (`:2252`) go through the same `host.clock.pause`, so the same mocked timer would leave the child on any of them. The forced race exercises `census`'s pause only; no run here forced the other three.

## What the ruling rests on

A forced-race test, at `cb4716e5` (reachable from the reviewed head): `test/self-hosting-check.test.mjs:462`, "the self-hosting check rules on rigger.config.mjs where L0 finds a command's killed group still occupied, its pause a mocked one". The child's preload answers its first two signal-0 sends to a process group (`process.kill(-group, 0)`) with `EPERM`: the first is `contain`'s own `occupied` check, so `contain` enters; the second is `census`'s, after its first round, so the round is `unseen` and the census pauses. That sets the race outcome by construction: no sleep, real deadline, load or repeat.

An instrumented run established which wait it is. The preload's pause wrapper wrote `new Error().stack` at the pause (a temporary edit, reverted; the file was restored byte-exact, `git status` clean). The only pause it saw:

    at timersPromises.setTimeout [as pause] (.../clock.mjs:20:57)
    at reading (.../src/substrate/process.mjs:1020:24)
    at async contain (.../src/substrate/process.mjs:1221:36)
    at async runCommand (.../src/substrate/process.mjs:2042:19)
    at async throughL0 (.../src/substrate/forge/runners.mjs:36:14)
    ... at async rule (.../.github/scripts/self-hosting-check.mjs:231:12)

With only the fix reverted (the one line `setImmediate(() => mock.timers.tick(delay));` at `test/self-hosting-check.test.mjs:426`; the forcing test and the trace kept), 20 runs in a row of `node --test --test-name-pattern="killed group" test/self-hosting-check.test.mjs`, from a loop that printed one line per run:

    reverted run 1: exit 1, touches line absent, unsettled-await warning present, trace pause(1) unresolved
    ... (runs 2 to 19 the same)
    reverted run 20: exit 1, touches line absent, unsettled-await warning present, trace pause(1) unresolved
    reverted: 20 of 20 exited non-zero

"touches line absent" is the check's child output lacking `touches: rigger.config.mjs`; its output is the warning "Detected unsettled top-level await at .../self-hosting-check.mjs:338", the three sightings' symptom.

With the fix, the same loop at the reviewed head:

    fixed run 1: exit 0, touches line absent, unsettled-await warning absent, trace pause(1) resolved
    ... (runs 2 to 19 the same)
    fixed run 20: exit 0, touches line absent, unsettled-await warning absent, trace pause(1) resolved
    fixed: 0 of 20 exited non-zero

("touches line absent" there is only that a passing run prints none of the child's output; the test asserts the line, so the 20 passes saw it.)

The guarded mutation, `npm run mutation:receipt -- --source test/self-hosting-check.test.mjs --anchor "    setImmediate(() => mock.timers.tick(delay));" --count 1 --replacement "    void delay;" --test test/self-hosting-check.test.mjs --test-name-pattern "killed group"`, at the reviewed head (a disposable worktree; the revert is absent from the head), reported:

    status: killed
    anchor: expected 1, found 1
    unmutated: exit 0, the test "…killed group still occupied, its pause a mocked one": pass
    mutant: the same test: fail (one test, as the unmutated run reports)
    restored: exit 0, the same test: pass; the file's hash equals the preimage's

What this does not show: no natural failure was instrumented. That a real run finds the group occupied at the check's first look rests on the kernel behaviour `src/substrate/process.mjs:512-517` measured, and on the three sightings' identical symptom. The forced race proves that outcome ends in the symptom, not how often the kernel produces it, and not which of the four pauses a natural run reached. The ESC-byte test's own passing trace holds no pause at all, so its natural runs that failed were not on the wait the trace shows today.

## The fix, and what stays mocked

The fix is in the test's own mocking, `test/self-hosting-check.test.mjs`'s `runWithMockedTimers`, and no file under `src/` changes. The preload wraps `node:timers/promises`' `setTimeout` so each pause is a logical wait: it queues `mock.timers.tick(delay)` for the next turn of the loop, which moves the mocked clock, and `Date` with it, by that delay.

At the reviewed head the child's mocked timers still control every wait L0 arms except `host.clock.pause`, which the fix advances. The traces show each:

- `setTimeout(60000)`: `FORGE_TIMEOUT` (`src/substrate/forge/runners.mjs:17`), the bound on each forge command.
- `setTimeout(5000)` and `setTimeout(4999)`: `READ_TIMEOUT` (`src/substrate/process.mjs:42`), the bound on each process-table read, scheduled at `:1128`.
- `setTimeout(1000)`: the tracker's one-second scan (`src/substrate/process.mjs:220`).
- `pause(n)`: the four pauses above, mocked and advanced logically by the fix.

Each timer except `pause` stays mocked for one reason, the PM's reading, which the card repeats and its record does not otherwise state: the mocking keeps Rigger's code under the test from arming a real timer, so no deadline in the check's child runs on the wall clock (`D29` rule 3.5), and the check's commands finish long before each bound. Nothing advances those, so none can resolve; the trace shows them `unresolved` and the child exits through them without being left on any. `setInterval` and `Date` stay mocked as before.

## The trace

The ESC-byte test and the forcing test each write, pass or fail, one `t.diagnostic` line, `waits N: api(delay) resolved|unresolved, ...`, from the preload's record of the child's waits. It holds only the API, delay and outcome of each wait: no variable from the child's environment, no token. One passing `npm test` run at the reviewed head (6384 tests, 6384 pass, 0 fail, exit 0) wrote, for the forcing test, the first five and the last waits of 25 (the same pattern between):

    waits 25: setTimeout(60000) unresolved, setTimeout(5000) unresolved, setTimeout(5000) unresolved, setTimeout(5000) unresolved, setTimeout(5000) unresolved, pause(1) resolved, setTimeout(4999) unresolved, setTimeout(4999) unresolved, setTimeout(4999) unresolved, setTimeout(4999) unresolved, setTimeout(1000) unresolved, setTimeout(60000) unresolved, setTimeout(1000) unresolved, …

and for the ESC-byte test:

    waits 16: setTimeout(60000) unresolved, setTimeout(1000) unresolved, … (eight pairs, each unresolved)

## Harness diagnostic

The forcing test carries no `// proves`. It tests the test harness's own preload: the check's child under mocked timers. No registered product requirement describes it, and the card claims none. The infrastructure behaviour is "a mocked pause in the check's child resolves". The semantic mutation that discriminates it is the one above, removing the logical tick. Its independent oracle is the kernel's `EPERM` answer, documented at `src/substrate/process.mjs:512-517`.

## The guarded mutation receipt (item 9)

`npm run mutation:receipt` at `0939f1da`, base `6aaa7aef`, same arguments as above, rerun in full. The receipt's own fields:

- `mutated: true`, `status: "killed"`, `dependencyChanges: []`.
- Anchor (check 1): `"    setImmediate(() => mock.timers.tick(delay));"`, expected 1, found 1.
- Replacement landed (check 2): the receipt's `diff` is one hunk at `test/self-hosting-check.test.mjs:423`, `-    '    setImmediate(() => mock.timers.tick(delay));',` and `+    '    void delay;',`; its `readBack` shows `'    void delay;'` between `pending.then(…)` and `return pending;`.
- Unmutated run: exit 0, one test, `…killed group still occupied, its pause a mocked one`: pass.
- Mutant run (check 3): exit 1, not timed out, the same one test (the count the unmutated run reports, named a test and not the file): fail, `kind: "assertion"`, `AssertionError` `ERR_ASSERTION` at `test/self-hosting-check.test.mjs:467`, `actual: false`, `expected: true`, message "Warning: Detected unsettled top-level await at …/.github/scripts/self-hosting-check.mjs:338".
- What the mutation did (check 4, the maker's): the pause's logical tick is gone, so the mocked `pause(1)` is never advanced and the child exits on the unsettled await, which is the wait named above.
- Restoration (check 6): `preimageHash`, `beforeRunHash` and `afterRunHash` are all `a689f8d487013a5739b74b2fd82f90c396e778da181586d78712f89a97222673`; a `restored` run exited 0 with the same test passing; `git status` shows the file clean.

`npm test` at the reviewed head's code (only this journal entry differs): 6384 tests, 6384 pass, 0 fail.
