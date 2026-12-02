ABOUTME: Card 1505: the self-hosting check's ESC-byte test exits on an unsettled top-level await because L0's pause after a killed group's occupied check is a mocked timer nothing advances; the ruling, the forced race and what stays mocked.

# Card 1505: the ESC-byte test's unsettled top-level await

**Ruling: established.** The mechanism the card's reading named holds: where L0 finds a killed process group still occupied, `ended` awaits `host.clock.pause`, and in the check's child that pause is a mocked timer nothing advances, so the event loop empties and Node exits on the top-level await.

## What the check's child was left on

At `6aaa7aef`, the base of the reviewed head, no `src/` file differs from the head:

- `src/substrate/process.mjs:1210`: `contain` finds the command's group occupied (`occupied`, `:519`, which counts `EPERM` as occupied, the kernel's answer while a killed group's members are exiting, `:512-517`).
- `src/substrate/process.mjs:1226`: `contain` awaits `ended`.
- `src/substrate/process.mjs:585`: the first look after the kill finds the group occupied, so `:586` continues and the next round reaches `:583`.
- `src/substrate/process.mjs:583`: `await host.clock.pause(wait)`. `host.clock.pause` is `node:timers/promises`' `setTimeout` (`src/substrate/host.mjs:5`, `:22`), which the test's preload mocks. Nothing advances the mocked clock, so it never resolves.
- `.github/scripts/self-hosting-check.mjs:338`: the top-level `await main(...)` is the await Node reports unsettled.

## What the ruling rests on

A forced-race test, at `cb4716e5` (reachable from the reviewed head): `test/self-hosting-check.test.mjs:462`, "the self-hosting check rules on rigger.config.mjs where L0 finds a command's killed group still occupied, its pause a mocked one". The child's preload answers its first two signal-0 sends to a process group with `EPERM`, so `contain` enters and `ended`'s first look finds the group occupied. That sets the race outcome by construction: no sleep, deadline, load or repeat.

With only the fix reverted (the one line `setImmediate(() => mock.timers.tick(delay));` at `test/self-hosting-check.test.mjs:426`, the test and the trace kept):

- The test fails on the assertion that the child printed `touches: rigger.config.mjs`. The child output is "Warning: Detected unsettled top-level await at .../self-hosting-check.mjs:338", the three sightings' symptom.
- The trace records `pause(1) unresolved` as the child's last wait.
- 20 runs in a row, one line each (`node --test --test-name-pattern="killed group" test/self-hosting-check.test.mjs`): all 20 exited 1 with the unsettled-await warning and no `touches` line.
- `npm run mutation:receipt` on that anchor (found 1 of 1): status `killed`, the unmutated run exit 0 with 1 test, the mutant exit 1 with 1 test, the restored file's hash equal to the preimage's.

With the fix, at `cb4716e5`: 20 runs in a row, all exit 0, no warning, and the trace records `pause(1) resolved`.

What this does not show: no natural failure was instrumented, so that a real run found the group occupied at the first look rests on the kernel behaviour `src/substrate/process.mjs:512-517` measured, and on the three sightings' identical symptom. The forced race proves that outcome ends in the symptom, not how often the kernel produces it.

## The fix, and what stays mocked

The fix is in the test's own mocking, `test/self-hosting-check.test.mjs` `runWithMockedTimers`, and no file under `src/` changes. The preload wraps `node:timers/promises`' `setTimeout` so each pause is a logical wait: it queues `mock.timers.tick(delay)` for the next turn of the loop, which moves the mocked clock, and `Date` with it, by that delay.

The child's mocked timers still control every wait L0 arms, at the reviewed head. The trace of a passing run shows each:

- `setTimeout(60000)`: `FORGE_TIMEOUT` (`src/substrate/forge/runners.mjs:17`), the bound on each forge command. It stays mocked so no real timer with a delay above zero is armed (`D29` rule 3.5); the check's commands finish long before it.
- `setTimeout(5000)` and `setTimeout(4999)`: `READ_TIMEOUT` (`src/substrate/process.mjs:42`), the bound on each process-table read at `:1128`. Mocked for the same reason.
- `setTimeout(1000)`: the tracker's one-second scan (`src/substrate/process.mjs:220`). Mocked for the same reason.
- `pause(n)`: `ended`'s wait (`:583`). Mocked, and advanced logically by the fix.

The card's record does not state why each wait stays mocked, so this is the PM's reading, which the card repeats: the mocking keeps Rigger's code under the test from arming a real timer. `setTimeout`, `setInterval` and `Date` stay mocked as before.

## The trace

The ESC-byte test and the forcing test each write, pass or fail, one `t.diagnostic` line, `waits N: api(delay) resolved|unresolved, ...`, from the preload's record of the child's waits. It holds only the API, delay and outcome of each wait, no variable from the child's environment and no token. One passing run's record is quoted in the pull request.

## Harness diagnostic

The forcing test carries no `// proves`. It tests the test harness's own preload: the check's child under mocked timers. No registered product requirement describes it, and the card claims none. The infrastructure behaviour is "a mocked pause in the check's child resolves". The semantic mutation that discriminates it is the one above, removing the logical tick. Its independent oracle is the kernel's `EPERM` answer, documented at `src/substrate/process.mjs:512-517`.
