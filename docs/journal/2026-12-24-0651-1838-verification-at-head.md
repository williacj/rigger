<!-- ABOUTME: Records the complete verification of card #1838's test tree, run after the
architect's two red full runs. -->

# #1838: complete verification of the judged test tree

The architect's ruling at head `46f5e912e3a7380d54501f2cccc085f9d1e21754` found item 21 unmet:
two full `npm test` runs there exited 1. The reviewer's run at the same head exited 0 under
`TMPDIR=/tmp`.

## Runs

All at that head, whose `test/` tree is `43665df350e7c323b6a0f10c5cbf4900bf79c043`, on macOS with
Node v26.15.1, under the inherited `TMPDIR`. No code or test changed for them.

| Command | Result |
|---|---|
| `npm test` | exit 0; 8112 tests, 8110 pass, 0 fail, 0 cancelled, 2 todo; 260945 ms |
| `npm test -- test/clock-firing.test.mjs test/attempt.test.mjs test/environment-retry.test.mjs` | exit 0; 390 of 390 pass |
| `npm run test:host --` with the files below | exit 0; 1711 of 1711 pass; 1349690 ms |

The host files are `call-events`, `exit-cleanup`, `guard-probe-kill`, `loop-host`,
`loop-pull-host`, `loop-world-host`, `mutation-receipt`, `never-stop`, `once-host`,
`provider-codex-host`, `suite-reaper`, `suite-tiers`, `worktrees`, `process-fixtures`,
`process-table`, `read-deadline`, `dispatch-activities-host` and `merge-activity-host`. They
include the three files that failed in the full host run at `bd3262fb`.

`npm run preflight -- 1838` passed every check but `clean`, which named the session's own
untracked output under `.claude-tmp/`.

## The architect's failures

The verdict reports two kinds in `npm test`. Neither came back in the runs above.

- `clock-firing.test.mjs`: a condition did not hold. That file waits with `until` in
  `test/clock-firing-world.mjs`, which gives up after a fixed 5000 ms. It does not call `waitFor`,
  and this card changes neither file.
- `attempt.test.mjs` and `environment-retry.test.mjs`: a process-table read timed out after
  5000 ms. That is `READ_TIMEOUT` in `src/substrate/process.mjs`, which this card does not change.

Both are fixed bounds on real time. That a loaded host exceeded them is a judgment: the cause of
those failures was not reproduced or measured. They fall outside this card's acceptance.
