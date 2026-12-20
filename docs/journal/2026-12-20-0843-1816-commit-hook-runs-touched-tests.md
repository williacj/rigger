ABOUTME: Records card 1816: the commit and merge hooks run only the deterministic test files a change
touches, temporarily under owner ruling PV-U82, and the runs that show it.

# The commit hook runs only the tests a change touches

`.githooks/refuse-if-suite-red`, without `--no-record`, now asks `.githooks/touched-tests.mjs`
which deterministic test files the staged change reaches through static imports, read from the
index with `vm.SourceTextModule`. It runs `npm test` with those files and records nothing, runs
no test where none is reached, and runs and records the whole tier where the script says `all` or
fails. `pre-commit` and `pre-merge-commit` still exec that script unchanged, and `pre-push` still
passes `--no-record`, so a push runs the whole tier as before. #1820 removes all of it.

This worktree's `core.hooksPath` names the main checkout's `.githooks/` by absolute path, so every
commit on this branch ran the merge base's full hook, not this one. Both code commits passed it.

## Evidence at `db261cdf`

`git diff db261cdf..HEAD` changes only this file.

`npm run test:host -- test/push-hook.test.mjs test/suite-record.test.mjs`, merge base `d05176a1`:

```text
ℹ tests 119
ℹ suites 0
ℹ pass 119
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 81853.051708
exit=0
```

The same test file with `.githooks/` restored to the merge base and the tests kept
(`git checkout d05176a1 -- .githooks`, `touched-tests.mjs` removed), then restored to `db261cdf`
with `git status` clean afterwards. The revert is not in the head.

```text
M  .githooks/refuse-if-suite-red
D  .githooks/touched-tests.mjs
✖ H1: a change to one deterministic test file runs npm test with that file alone and records nothing
✖ H2: a change to a module runs npm test with the tests importing it directly and through a helper
✖ H3: deleting a module a test still imports runs npm test with that test
✖ H4: a change to a test file the host list names alone runs no test, says so on one line, and lands
✖ H4: a change to a file under docs/ that no test imports alone runs no test, says so on one line, and lands
✖ H6: a merge commit whose first parent lacks a module one test imports runs npm test with that test
✖ a red run of the files a change touches refuses the commit with the existing text
✖ a commit whose hook runs the files a change touches leaves the record as it was
ℹ tests 41
ℹ pass 33
ℹ fail 8
ℹ cancelled 0
exit=1
```

The three H5 tests pass there, as they should: the old hook runs the whole tier for every commit.

## Mutation receipts

`npm run mutation:receipt -- … --test test/suite-record.test.mjs --timeout 300` at `db261cdf`,
one mutation each. Every receipt reported `mutated=true`, `status=killed`, the unmutated run
exiting 0 with the same test count as the mutant, and the restored run exiting 0.

| Receipt | Mutation | Tests that failed |
|---|---|---|
| M1 | `touched-tests.mjs`: the import walk `for (const next of importsOf(path)) seen.add(next);` → `void importsOf(path);` | H2, H3, H6 |
| M2 | `touched-tests.mjs`: `!hostList.includes(path)` → `true` | H4, host-list case |
| M3 | `refuse-if-suite-red`: `if [ -z "$selected" ]; then` → `if false; then` | H4, both cases |
| M4 | `touched-tests.mjs`: `RUNNER.includes(path) \|\| ` removed | H5, runner file |
| M5 | `touched-tests.mjs`: no HEAD's `all();` → `change = [];` | H5, first commit |
| M6 | `touched-tests.mjs`: unparseable file's `all();` → `return [];` | H5, imports cannot be read |
| M7 | `refuse-if-suite-red`: `npm test -- $selected \|\| refuse` → `… \|\| :` | the red-run refusal test |
| M8 | `refuse-if-suite-red`: append `git write-tree >> "$record"` after the selected run | the record test |
| M9 | `refuse-if-suite-red`: the `printf` naming each selected file → `:` | H1 |

## Tests added without `// proves`

No registered requirement covers this repository's own git hooks; the card says so under
"Claims". Each test below is a harness diagnostic in `test/suite-record.test.mjs`.

- **H1**: a commit changing one deterministic test file runs `npm test -- <that file>`, names the
  file before the run, and records nothing.
- **H2**: a change to a module runs the test importing it directly and the one importing it
  through a helper under `test/`, and no other.
- **H3**: deleting a module a test still imports runs that test.
- **H4** (two tests): a change only to a host-listed test, or only to an unimported file under
  `docs/`, runs no `npm test`, lands, and prints the one line saying so and naming CI's `fast` job.
- **H5** (three tests): a runner-file change runs `npm test` with no file argument and records the
  tree; so does a first commit; so does a commit holding a test whose imports cannot be parsed.
- **H6**: a merge commit bringing a module its first parent lacks runs the test importing it.
- **Red-run refusal**: a red run of selected files refuses the commit with the existing text,
  including the `--no-verify` line.
- **Record**: a commit whose hook runs selected files leaves the record as it was.

## Existing tests rewritten under `D33` rule 3

Each passes at the merge base and fails at the head unless changed, and none declares a
requirement.

- `test/suite-record.test.mjs`'s fixture copies every file `.githooks/` holds rather than four
  named ones, and its stub `npm` records its arguments. Its `commit` helper writes under
  `.githooks/`, a runner file, so the existing record tests still run and record the whole tier.
  "A red suite refuses a commit" writes there too. They check the same behaviour as before.
- "A commit on a tree already recorded still runs the suite" made an empty commit, which now
  touches no test. It now commits a runner file back to a tree already recorded, and still checks
  that the commit runs the whole tier and the record keeps one line per tree.
- `test/git-hooks.test.mjs`'s check that no hook restates the suite check exempts
  `touched-tests.mjs`, which selects files and runs no suite.
