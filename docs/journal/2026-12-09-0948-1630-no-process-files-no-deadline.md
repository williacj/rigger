<!-- ABOUTME: Records what card 1630 removed from eleven test files whose text starts no process but git under PV-U31, which two qualify to leave the conversion list, and the bounds it could not reach. -->
# Files that start no process but git lose their own deadlines; two qualify to leave the list

Under PV-U31, #1630 removed every real-time deadline the eleven files of its "Files" table declare
themselves:

- every `SETTLES_WITHIN` argument, with its import and destructuring line, in
  `test/step-run.test.mjs`, `test/mixed-judges.test.mjs` and
  `test/foreground-suite-settle.test.mjs`;
- every `BOUND` option, with the `const BOUND = { timeout: 120_000 };` that held it, in
  `test/verdict-input.test.mjs` and `test/verdict-forge.test.mjs`;
- every `positive` call in `test/lane.test.mjs`, which now passes `Infinity` in place of
  `waitFor`'s 5 000 ms default, its condition byte-identical.

The comments describing those bounds went with them. No test was deleted, since none asserts only
speed.

`test/transitions.test.mjs` and `test/settle.test.mjs` qualify to leave the conversion list. With
the guard applied they passed, and a stack record of their runs saw no timer arm and no real-clock
read at all. Their text starts no process and holds no deadline, so nothing but a guarded run had
been missing. They stay on the list in this change all the same. `test/suite.sh` is pinned by
SHA-256 in `.github/workflows/ci.yml`, so removing a line from its list needs a re-pin there, a
path that needs the owner's marker. One follow-up card makes the removals for A2 to A4 with that
re-pin (PV-K39).

Each of the other nine starts a program other than `git` or `tar`, or reaches a timer that code
under `src/` arms on its behalf, as this card's pull request quotes from their guarded runs.
Taking those off real processes and the real clock is #1308's, #1316's and #1611's work.

The two interval assertions in `test/workspace.test.mjs` stay, and each takes two
`performance.now()` reads. One is `began`, read before the removal it measures, and the other is
inside the `assert` line, where the elapsed time is the upper limit an event's own `ms` is checked
against. A slow host only widens that limit, and no class covers the `assert` line.

The bounds that remain in helper modules are #1654's sites. `test/lane.test.mjs` reaches H1,
`world()`'s teardown, and `test/mixed-judges.test.mjs` reaches H2, `judgeWorld()`'s teardown.
`test/settles-within.mjs` stays, since files outside this card still import it.

A module constant holding a test's `timeout` option is outside G1 as first written: G1 covered the
declaration line, the import and the destructuring, but not the constant. The card's G1 was
amended to cover deleting such a constant once nothing reads it, since an unused constant naming a
dead deadline is obsolete.

## Helper modules at the head

The `test/` modules a file in "Files" imports directly at the head: `test/admission-world.mjs`,
`test/fake-board.mjs`, `test/fake-repository.mjs`, `test/git-repository.mjs`,
`test/judge-world.mjs`, `test/loop-world.mjs`, `test/process-fixtures.mjs`,
`test/temporary-directory.mjs` and `test/verdict-world.mjs`. At the merge base
`test/settles-within.mjs` was one too; at the head no file in "Files" imports it.

## Counts

A measurement by the card's commands: `git show <ref>:<file>` piped to `grep -c -E`, one count per
column, at `dec1a544` and at this card's head. Each cell reads base → head.

| File | tests | timers | SETTLES_WITHIN | timeout: | bounded waits | clock reads | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| `test/workspace.test.mjs` | 150 → 150 | 0 → 0 | 0 → 0 | 4 → 4 | 9 → 9 | 4 → 4 | 17 → 17 |
| `test/lane.test.mjs` | 53 → 53 | 0 → 0 | 0 → 0 | 0 → 0 | 12 → 12 | 0 → 0 | 12 → 12 |
| `test/step-run.test.mjs` | 11 → 11 | 0 → 0 | 11 → 0 | 1 → 1 | 1 → 0 | 0 → 0 | 13 → 1 |
| `test/mixed-judges.test.mjs` | 7 → 7 | 0 → 0 | 7 → 0 | 0 → 0 | 1 → 0 | 0 → 0 | 8 → 0 |
| `test/foreground-suite-settle.test.mjs` | 1 → 1 | 0 → 0 | 1 → 0 | 1 → 1 | 1 → 0 | 0 → 0 | 3 → 1 |
| `test/transitions.test.mjs` | 29 → 29 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/settle.test.mjs` | 18 → 18 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/git-environment.test.mjs` | 18 → 18 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/verdict-input.test.mjs` | 1 → 1 | 0 → 0 | 0 → 0 | 1 → 0 | 0 → 0 | 0 → 0 | 1 → 0 |
| `test/verdict-forge.test.mjs` | 11 → 11 | 0 → 0 | 0 → 0 | 1 → 0 | 0 → 0 | 0 → 0 | 1 → 0 |
| `test/judge-directory.test.mjs` | 30 → 30 | 0 → 0 | 0 → 0 | 1 → 1 | 0 → 0 | 0 → 0 | 1 → 1 |
| **11 files** | 329 → 329 | 0 → 0 | 19 → 0 | 9 → 7 | 24 → 21 | 4 → 4 | 56 → 32 |

The text counts still match lines that hold no deadline:

- Every remaining "timeout:" is an input handed to code under `src/`: a workspace make's, a
  directory removal's or a dispatch's timeout in `test/workspace.test.mjs` and
  `test/step-run.test.mjs`, and a role answer's in `test/foreground-suite-settle.test.mjs` and
  `test/judge-directory.test.mjs`.
- The "bounded waits" left in `test/workspace.test.mjs` are a variable named `within`, and those in
  `test/lane.test.mjs` are its twelve `positive` calls, each now passing `Infinity`.
- The four "clock reads" in `test/workspace.test.mjs` are the two interval assertions' reads
  above, two to each.
