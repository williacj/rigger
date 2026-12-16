<!-- ABOUTME: Records why preflight's added-timer check failed a passing test run printing over 1 MiB, and the output limit card 1677 gives preflight's script checks. -->
# Preflight's script checks ended their own runs at Node's 1 MiB output limit

At `59590888`, `scripts/preflight.mjs` ran each script check through `spawnSync` with no
`maxBuffer`, so Node's default of 1 048 576 bytes applied, stdout and stderr counted together.
A run printing more was ended with `SIGTERM` and an `ENOBUFS` error, and preflight read only its
status, so a passing `npm test` run was reported as `exited null` or, as in PR #1668, `exited
143`. Card #1677's O1 host test, run against that `scripts/preflight.mjs` with a child writing
1 055 957 bytes and exiting 0, printed `added-timer: failed` and received status null, signal
`SIGTERM`, error `ENOBUFS`; the same test with the child writing exactly 1 048 576 bytes passed.
The pull request for #1677 quotes those runs and the head they ran at.

Preflight now gives each script check's run a limit of 16 895 312 bytes, the card's Large, and a
run ended at that limit fails naming the limit rather than an exit status. Large is sixteen
times the 1 055 957 bytes PR #1668 measured; the factor is the card's judgment.

The tests #1677 adds carry no `// proves`. `docs/spec/requirements.md` at `59590888` holds no row
containing `preflight`, the maker's own handoff check, so no registered requirement describes
what they assert:

- `test/preflight.test.mjs`, R1 to R4: what preflight prints for a script check's spawn result,
  exit 0, exit 1, or ended at the output limit with status null or 143, for `added-timer` and
  `matrix`.
- `test/check-host-declarations-host.test.mjs`, O1 to O6: that a real child preflight starts may
  print up to Large, to stdout, stderr or both, without the run being ended, and that a failing
  run's output still follows the `added-timer: failed` line.
