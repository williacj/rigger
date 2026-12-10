<!-- ABOUTME: Records what card 1627 removed from seven dispatch and retry test files under PV-U31, and the real-time bounds it could not reach. -->
# Dispatch and retry tests lose their own deadlines; their helpers keep theirs

Under PV-U31, #1627 removed every real-time deadline the seven files of its "Files" table declare
themselves. Every `SETTLES_WITHIN` argument and its import went, and so did every finite bound a
call in those files hands `waitFor` or `positive`. Each such call now passes `Infinity`, and each
condition expression is byte-identical. No test was deleted, since none of them asserts only
speed. No file left the conversion list, because each still starts a stand-in agent or another
program other than `git` or `tar` (Out of scope; #1308, #1316, #1611).

The bounds that remain sit in helper modules that grant class G4 lets this card only add to, or
does not let it touch:

- `world()`'s teardown in `test/loop-world.mjs` calls `waitFor` with its 5 000 ms default.
  Every file here that builds a world reaches it.
- `judgeWorld()`'s teardown in `test/judge-world.mjs` does the same. That file is outside this
  card's "Lands in", and `test/environment-retry.test.mjs` reaches it.
- `waitFor`'s own `performance.now()` default clock bounds every wait given a finite bound,
  those two teardowns among them.
- `gone()` in `test/process-fixtures.mjs` bounds a wait by `Date.now()`. No file here calls it,
  and its callers are all outside "Files", so G4 bars changing it.

#1654 takes these waits off the real clock for every caller, as its sites H1 to H5.
`test/settles-within.mjs` stays, since other test files still import it.

Removing a deadline also left comments describing it, such as "a bound on a test ... so one whose
condition never holds fails here rather than holding the suite". Round 1's judges found them, and
the card gained grant class G6 to delete or correct them. A conversion that removes a bound should
search the comments around the bound for its subject in the same change.

## Helper modules at the head

The `test/` modules a file in "Files" imports directly, at the merge base and at the head alike:
`test/admission-world.mjs`, `test/card-local-world.mjs`, `test/event-context-world.mjs`,
`test/fake-board.mjs`, `test/fake-repository.mjs`, `test/git-repository.mjs`,
`test/judge-start-fixture.mjs`, `test/judge-world.mjs`, `test/loop-world.mjs`,
`test/notice-forge.mjs`, `test/process-fixtures.mjs`, `test/stub-claude.mjs` and
`test/temporary-directory.mjs`. At the merge base `test/settles-within.mjs` was one too; at the
head no file in "Files" imports it.

## Counts

A measurement by the card's commands: `git show <ref>:<file>` piped to `grep -c -E`, one count per
column, at `dec1a544` and at this card's head. Each cell reads base → head.

| File | tests | timers | SETTLES_WITHIN | timeout: | bounded waits | clock reads | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| `test/environment-retry.test.mjs` | 130 → 130 | 4 → 4 | 125 → 0 | 1 → 1 | 6 → 5 | 0 → 0 | 136 → 10 |
| `test/role-dispatch.test.mjs` | 103 → 103 | 0 → 0 | 84 → 0 | 7 → 7 | 1 → 0 | 0 → 0 | 92 → 7 |
| `test/retry.test.mjs` | 33 → 33 | 0 → 0 | 31 → 0 | 2 → 2 | 3 → 2 | 0 → 0 | 36 → 4 |
| `test/attempt.test.mjs` | 33 → 33 | 0 → 0 | 4 → 0 | 2 → 2 | 3 → 2 | 0 → 0 | 9 → 4 |
| `test/facts-pull.test.mjs` | 26 → 26 | 0 → 0 | 2 → 0 | 0 → 0 | 6 → 5 | 0 → 0 | 8 → 5 |
| `test/pull-outcomes.test.mjs` | 3 → 3 | 0 → 0 | 3 → 0 | 0 → 0 | 1 → 0 | 0 → 0 | 4 → 0 |
| `test/provider-contract.test.mjs` | 4 → 4 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |

The text counts still match lines that hold no deadline:

- The "timers" in `test/environment-retry.test.mjs` are three `t.mock.timers` calls and one
  import of `setImmediate`.
- Every remaining "timeout:" is a role's or a step's timeout handed to code under `src/`, never a
  test declaration's or a `node:child_process` call's option.
- Every remaining "bounded wait" is a `waitFor` or `positive` call passing `Infinity`, or the
  word "within" in a comment.
