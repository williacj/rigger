ABOUTME: Card 1505: Records the forced pre-kill census pause behind the self-hosting check's unsettled await, and the trace that can distinguish future sightings.

# Card 1505: the ESC-byte test's unsettled top-level await

**Ruling: established for the forced race.** After the direct child exits, L0 finds its process
group occupied and begins the census before sending the group kill. When the census pauses,
`host.clock.pause` awaits a mocked `node:timers/promises` timeout. Removing the logical tick
leaves the timeout pending, the event loop empties and Node exits on the check's top-level
await. The historical failures had no wait trace, so their exact wait remains undetermined.

## What the check's child was left on

The forced race below left the child on this wait, read at `6aaa7aef`, the reviewed head's base (no `src/` file differs between it and the head):

- `src/substrate/process.mjs:2033–2042`: the ordinary command exit path observes direct-child exit, then calls `contain`. Its census at `:1221` precedes the group kill through `ended` at `:1226`.
- `src/substrate/process.mjs:1221`: `contain` awaits `within(census …)`, whose `reading` (`:1020`) awaits `host.clock.pause(look.value)`. That is the wait the child was left on: `await host.clock.pause(look.value)` at `src/substrate/process.mjs:1020`.
- `src/substrate/process.mjs:915`: `census` yields that pause, `yield requested`, where its round ended `unseen` (`:951`, `occupied(group, kill)` still true for a group whose read named no process) and its next round's wait is `longer(0)`, 1 ms.
- `src/substrate/process.mjs:519`: `occupied` counts `EPERM` as a member left, an observed kernel response (`:512-517`) used as the fixture input for each of the two occupancy probes.
- `src/substrate/host.mjs:5`, `:22`: `host.clock.pause` is `node:timers/promises`' `setTimeout`.
- `.github/scripts/self-hosting-check.mjs:338`: the top-level `await main(...)` is the await Node reports unsettled.

`ended`'s pause (`:583`), `beforeKill`'s (`:716`) and `startsIn`'s (`:2252`) go through the same `host.clock.pause`, so the same mocked timer would leave the child on any of them. The forced race exercises `census`'s pause only; no run here forced the other three.

## What the ruling rests on

A forced-race test, at `cb4716e5` (reachable from the reviewed head): `test/self-hosting-check.test.mjs:462`, "the self-hosting check rules on rigger.config.mjs where L0 finds a command's killed group still occupied, its pause a mocked one". The child's preload answers its first two signal-0 sends to a process group (`process.kill(-group, 0)`) with `EPERM`: the first is `contain`'s own `occupied` check, so `contain` enters; the second is `census`'s, after its first round, so the round is `unseen` and the census pauses. These two replies set the pre-kill occupancy outcome by construction, without a sleep, real deadline, load or retry. The quoted title is the historical one at that commit. The current title names the pre-kill census pause.

An instrumented run established which wait it is. The preload's pause wrapper wrote `new Error().stack` at the pause (a temporary edit, reverted; the file was restored byte-exact, `git status` clean). The only pause it saw:

    at timersPromises.setTimeout [as pause] (.../clock.mjs:20:57)
    at reading (.../src/substrate/process.mjs:1020:24)
    at async contain (.../src/substrate/process.mjs:1221:36)
    at async runCommand (.../src/substrate/process.mjs:2042:19)
    at async throughL0 (.../src/substrate/forge/runners.mjs:36:14)
    ... at async rule (.../.github/scripts/self-hosting-check.mjs:231:12)

The following red and green runs are historical evidence under the earlier test title. With only the fix reverted (the one line `setImmediate(() => mock.timers.tick(delay));` at `test/self-hosting-check.test.mjs:426`; the forcing test and the trace kept), 20 runs in a row of `node --test --test-name-pattern="killed group" test/self-hosting-check.test.mjs`, from a loop that printed one line per run:

    reverted run 1: exit 1, touches line absent, unsettled-await warning present, trace pause(1) unresolved
    ... (runs 2 to 19 the same)
    reverted run 20: exit 1, touches line absent, unsettled-await warning present, trace pause(1) unresolved
    reverted: 20 of 20 exited non-zero

"touches line absent" is the check's child output lacking `touches: rigger.config.mjs`; its output is the warning "Detected unsettled top-level await at .../self-hosting-check.mjs:338", the three sightings' symptom.

With the fix, the same loop at the earlier head:

    fixed run 1: exit 0, touches line absent, unsettled-await warning absent, trace pause(1) resolved
    ... (runs 2 to 19 the same)
    fixed run 20: exit 0, touches line absent, unsettled-await warning absent, trace pause(1) resolved
    fixed: 0 of 20 exited non-zero

("touches line absent" there is only that a passing run prints none of the child's output; the test asserts the line, so the 20 passes saw it.)

The guarded mutation, `npm run mutation:receipt -- --source test/self-hosting-check.test.mjs --anchor "    setImmediate(() => mock.timers.tick(delay));" --count 1 --replacement "    void delay;" --test test/self-hosting-check.test.mjs --test-name-pattern "killed group"`, at the earlier head in a disposable worktree, reported:

    status: killed
    anchor: expected 1, found 1
    unmutated: exit 0, the test "…killed group still occupied, its pause a mocked one": pass
    mutant: the same test: fail (one test, as the unmutated run reports)
    restored: exit 0, the same test: pass; the file's hash equals the preimage's

The three natural failures share the forced failure's diagnostic. No natural failure was
instrumented. The passing ESC-byte trace contains no pause, so it cannot identify which wait
was pending in a naturally failing run.

## The fix, and what stays mocked

The fix is in the test's own mocking, `test/self-hosting-check.test.mjs`'s `runWithMockedTimers`, and no file under `src/` changes. The preload wraps `node:timers/promises`' `setTimeout` so each pause is a logical wait: it queues `mock.timers.tick(delay)` for the next turn of the loop, which moves the mocked clock, and `Date` with it, by that delay.

The child's mocked timers still control every wait L0 arms, including `host.clock.pause`. The historical traces show these waits:

- `setTimeout(60000)`: `FORGE_TIMEOUT` (`src/substrate/forge/runners.mjs:17`), the bound on each forge command.
- `setTimeout(5000)` and `setTimeout(4999)`: `READ_TIMEOUT` (`src/substrate/process.mjs:42`), the bound on each process-table read, scheduled at `:1128`.
- `setTimeout(1000)`: the tracker's one-second scan (`src/substrate/process.mjs:220`).
- `pause(n)`: the four pauses above, mocked and advanced logically by the fix.

All listed APIs stay mocked to keep the check's child from arming real timers under `D29` rule 3.5.
The fix advances the shared mocked clock, including `Date`, by each pause's delay. A tick can
also make other scheduled mock timers due. The scheduled deadlines and scan timers in the
captured runs remained pending because the clock did not reach their due times. The preload
continues to mock `setInterval` as part of the same timer set.

## The trace

The ESC-byte test and the forcing test each write, pass or fail, one `t.diagnostic` line, `waits N: api(delay) resolved|unresolved, ...`, from the preload's record of the child's waits. It holds only the API, delay and outcome of each wait: no variable from the child's environment, no token. One historical passing `npm test` run at the earlier head's executable tree (6384 tests, 6384 pass, 0 fail, exit 0) wrote, for the forcing test, the first five and the last waits of 25 (the same pattern between):

    waits 25: setTimeout(60000) unresolved, setTimeout(5000) unresolved, setTimeout(5000) unresolved, setTimeout(5000) unresolved, setTimeout(5000) unresolved, pause(1) resolved, setTimeout(4999) unresolved, setTimeout(4999) unresolved, setTimeout(4999) unresolved, setTimeout(4999) unresolved, setTimeout(1000) unresolved, setTimeout(60000) unresolved, setTimeout(1000) unresolved, …

and for the ESC-byte test:

    waits 16: setTimeout(60000) unresolved, setTimeout(1000) unresolved, … (eight pairs, each unresolved)

## Harness diagnostic

The forcing test carries no `// proves`. It tests the test harness's own preload: the check's child under mocked timers. No registered product requirement describes it, and the card claims none. The infrastructure behaviour is "a mocked pause in the check's child resolves". The semantic mutation that discriminates it is the one above, removing the logical tick. The observed kernel `EPERM` answer supplies the fixture input (`src/substrate/process.mjs:512-517`). The independent oracle is the child's `touches: rigger.config.mjs` line for the fixture's changed path. The mutant fails that assertion and emits the unsettled-await diagnostic.

## The guarded mutation receipt (item 9)

`npm run mutation:receipt` at `0939f1da`, base `6aaa7aef`, same arguments as above, rerun in full. The receipt's own fields:

- `mutated: true`, `status: "killed"`, `dependencyChanges: []`.
- Anchor (check 1): `"    setImmediate(() => mock.timers.tick(delay));"`, expected 1, found 1.
- Replacement landed (check 2): the receipt's `diff` is one hunk at `test/self-hosting-check.test.mjs:423`, `-    '    setImmediate(() => mock.timers.tick(delay));',` and `+    '    void delay;',`; its `readBack` shows `'    void delay;'` between `pending.then(…)` and `return pending;`.
- Unmutated run: exit 0, one test, `…killed group still occupied, its pause a mocked one`: pass.
- Mutant run (check 3): exit 1, not timed out, the same one test (the count the unmutated run reports, named a test and not the file): fail, `kind: "assertion"`, `AssertionError` `ERR_ASSERTION` at `test/self-hosting-check.test.mjs:467`, `actual: false`, `expected: true`, message "Warning: Detected unsettled top-level await at …/.github/scripts/self-hosting-check.mjs:338".
- What the mutation did (check 4, the maker's): the pause's logical tick is gone, so the mocked `pause(1)` is never advanced and the child exits on the unsettled await, which is the wait named above.
- Restoration (check 6): `preimageHash`, `beforeRunHash` and `afterRunHash` are all `a689f8d487013a5739b74b2fd82f90c396e778da181586d78712f89a97222673`; a `restored` run exited 0 with the same test passing; `git status` shows the file clean.

Historical `npm test` at the earlier head's executable tree: 6384 tests, 6384 pass, 0 fail.
