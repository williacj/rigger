<!-- ABOUTME: Records what card 1629 removed from the verdict and script-running test files under PV-U31, and the real-time bounds it left to other cards. -->
# Verdict and script tests lose their own deadlines

Under PV-U31, #1629 removed every real-time deadline the sixteen files of its "Files" table
declare themselves:

- each `timeout` option on a test declaration, whether written inline or as the shared `BOUND`
  object, with the object itself, in `test/verdict-world.test.mjs`,
  `test/verdict-surface.test.mjs`, `test/verdict-terminal.test.mjs` and `test/verdict.test.mjs`;
- each `timeout` option on a `node:child_process` call, in `test/verdict-world.test.mjs`,
  `test/judge-head-cleanup.test.mjs` and `test/restart.test.mjs`;
- each defaulted bound on a `positive` or `settling` call in `test/restart.test.mjs`, which now
  passes `Infinity` with its condition expression byte-identical, and the unread
  `FULL_RUN_WITHIN` the removed child timeout named is gone.

The comments that described those bounds went with them (grant class G6). No test was deleted,
since none asserts only speed. No file left the conversion list, because each still starts a
program other than `git` or `tar` (Out of scope; #1308, #1316, #1611).

Six of the sixteen files changed. The other ten declared no deadline of their own and are
unchanged. Their place on the conversion list comes from the processes they start, which the
guarded runs show.

What remains bounded on the real clock sits outside this card's lines:

- `test/verdict-terminal.test.mjs` hands L0's `runCommand` a 600 000 ms `timeout`. It is a
  command's timeout that `src/substrate/process.mjs` arms, not a `node:child_process` option.
- `test/restart.test.mjs` calls `drive` and `stoppedRun`, whose waits in `test/loop-world.mjs`
  are #1654's sites H3 and H4. Each `world()` it builds without a `scratch` reaches H1 in its
  teardown, which `test/loop-world.mjs` installs only when `scratch` is omitted. The full-run
  child script supplies `scratch` to both its worlds, so those two skip H1.

## Helper modules at the head

The `test/` modules a file in "Files" imports directly, at the merge base and at the head alike:
`test/fake-board.mjs`, `test/git-repository.mjs`, `test/in-process-entry.mjs`,
`test/layer-boundaries.mjs`, `test/loop-world.mjs`, `test/process-fixtures.mjs`,
`test/push-fixtures.mjs`, `test/temporary-directory.mjs` and `test/verdict-world.mjs`. No file
in "Files" imports `test/settles-within.mjs` at either.

## Counts

A measurement by the card's commands: `git show <ref>:<file>` piped to `grep -c -E`, one count per
column, at `dec1a544` and at this card's head. Each cell reads base → head.

| File | tests | timers | SETTLES_WITHIN | timeout: | bounded waits | clock reads | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| `test/verdict-world.test.mjs` | 8 → 8 | 0 → 0 | 0 → 0 | 8 → 0 | 0 → 0 | 0 → 0 | 8 → 0 |
| `test/verdict-surface.test.mjs` | 17 → 17 | 2 → 2 | 0 → 0 | 1 → 0 | 0 → 0 | 0 → 0 | 3 → 2 |
| `test/verdict-terminal.test.mjs` | 9 → 9 | 0 → 0 | 0 → 0 | 2 → 1 | 0 → 0 | 0 → 0 | 2 → 1 |
| `test/verdict.test.mjs` | 11 → 11 | 0 → 0 | 0 → 0 | 1 → 0 | 0 → 0 | 0 → 0 | 1 → 0 |
| `test/judge-head-cleanup.test.mjs` | 3 → 3 | 0 → 0 | 0 → 0 | 1 → 0 | 0 → 0 | 0 → 0 | 1 → 0 |
| `test/restart.test.mjs` | 12 → 12 | 0 → 0 | 0 → 0 | 1 → 0 | 3 → 2 | 0 → 0 | 4 → 2 |
| `test/temporary-directory.test.mjs` | 5 → 5 | 1 → 1 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 1 |
| `test/build-test-matrix.test.mjs` | 62 → 62 | 0 → 0 | 0 → 0 | 1 → 1 | 0 → 0 | 0 → 0 | 1 → 1 |
| `test/budget-checks.test.mjs` | 8 → 8 | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 2 | 0 → 0 | 2 → 2 |
| `test/absorption-check.test.mjs` | 13 → 13 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/claude-sweep-home.test.mjs` | 3 → 3 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/cli.test.mjs` | 10 → 10 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/command-gate.test.mjs` | 21 → 26 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/package-budget.test.mjs` | 27 → 27 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/scratch-teardown.test.mjs` | 9 → 9 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/spec-style-lint.test.mjs` | 50 → 50 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |

The text counts still match lines that hold no deadline:

- `test/command-gate.test.mjs` gained five tests on `main` between `dec1a544` and this card's
  merge base, from other work; none holds a deadline.
- The "timers" are builtin module names in fixture text (`test/verdict-surface.test.mjs`) and a
  `setImmediate` import in a child's script (`test/temporary-directory.test.mjs`).
- The remaining "timeout:" lines are L0's `runCommand` timeout in
  `test/verdict-terminal.test.mjs`, and an expected `spawnSync` option of
  `scripts/build-test-matrix.mjs` in `test/build-test-matrix.test.mjs`.
- The remaining "bounded waits" are two `positive` calls passing `Infinity` in
  `test/restart.test.mjs`, and the word "within" in two test titles in
  `test/budget-checks.test.mjs`.
