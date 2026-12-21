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

## Round 2

Both round-1 judges found two defects, and both are fixed at `607853fa`:

- A selected path holding a space reached npm as two operands, printed on two lines. The hook now
  splits the selection on newlines alone, with globbing off, and quotes both uses. H1 now changes
  `test/two words.test.mjs`, and the stub `npm` records each argument whole.
- A changed source module whose imports cannot be parsed skipped every test when no test reached
  it. The selector now parses every changed file before the walk. H5's unreadable case now commits
  both a broken test and a broken `src/` module, each in its own fixture.

They also found two test faults. H2 now accepts either order of the selected files. Both H4 cases
now check that the notice is one line saying no test ran and that CI's `fast` job runs the
deterministic tier, not the exact sentence. Each added host test now carries its `D29` rule 11
declaration: the reason is wiring, and the claim depends on no decision Rigger makes, because the
hook is this repository's own tooling.

## Round 3

Both round-2 judges found that a direct importer spelling its specifier with a query,
`'../src/module.mjs?direct'`, was not selected when the module changed, though Node loads that
file. The selector now drops a query and fragment and decodes percent-escapes before it resolves a
relative specifier; one that does not decode sends the whole tier. H2 now also commits an importer
using `?v=1` and one using `%6D` for `m`, and expects all four importers.

They also found H4 still fixed the order of the notice's two phrases. H4 now checks only that
stderr holds exactly one non-empty line, that npm was not called, and that the line names `fast`.

The first try at the round-3 code commit was refused by its hook's full run, on a test outside
this card: `test/verb-facts.test.mjs:221`, "run names every refused escalation write at an attempt
or the judges and pulls the card once", `test timed out after 60000ms`, with `judges / label`
cancelled under it (`ℹ fail 0`, `ℹ cancelled 2`). The same commit, retried unchanged, passed:
`ℹ tests 7164`, `ℹ pass 7162`, `ℹ fail 0`, `ℹ cancelled 0`.

## Evidence at `7c146cc0`

`git diff 7c146cc0..HEAD` changes only this file. The commit hook at `7c146cc0`, the merge base's
full hook because this worktree's `core.hooksPath` names the main checkout's `.githooks/`:
`ℹ tests 7164`, `ℹ pass 7162`, `ℹ fail 0`, `ℹ cancelled 0`.

`npm run test:host -- test/push-hook.test.mjs test/suite-record.test.mjs`, merge base `d05176a1`:

```text
ℹ tests 119
ℹ suites 0
ℹ pass 119
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 98298.391666
exit=0
```

The same test file with `.githooks/` restored to the merge base and the tests kept
(`git checkout d05176a1 -- .githooks`, `touched-tests.mjs` removed), then restored to `7c146cc0`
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
ℹ suites 0
ℹ pass 33
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 35093.003084
exit=1
```

The three H5 tests pass there, as they should: the old hook runs the whole tier for every commit.

## Mutation receipts

`npm run mutation:receipt -- … --test test/suite-record.test.mjs --timeout 300`, R1–M8 at
`607853fa` and S1–S5 at `7c146cc0`,
one mutation each. Every receipt reported `mutated=true`, the unmutated run exiting 0 with the
same test count as the mutant, and the restored run exiting 0. R1, R2 and S4 are the judges'
mutants, which change only what the card leaves open, and must survive. R2 ran against the H4
check this round replaced; S4 is its successor.

| Receipt | Mutation | Status | Tests that failed |
|---|---|---|---|
| R1 | `touched-tests.mjs`: `.sort();` → `.sort().reverse();` | survived | none (H2) |
| R2 | `refuse-if-suite-red`: `this change touches no deterministic test file` → `no deterministic test file was touched` | survived | none (both H4) |
| R3 | `touched-tests.mjs`: unparseable file's `all();` → `return [];` | killed | H5, imports cannot be read |
| R4 | `refuse-if-suite-red`: `npm test -- "$@" \|\| refuse` → `… \|\| :` | killed | the red-run refusal test |
| R5 | `refuse-if-suite-red`: `npm test -- "$@"` → `npm test -- $@` | killed | H1 |
| R6 | `refuse-if-suite-red`: `printf '  %s\n' "$@"` → `… $@` | killed | H1 |
| R7 | `touched-tests.mjs`: `for (const path of change) importsOf(path);` removed | killed | H5, imports cannot be read (`src/broken.mjs`) |
| M1 | `touched-tests.mjs`: the import walk's `seen.add(next)` loop → `void importsOf(path);` | killed | H2, H3, H6 |
| M2 | `touched-tests.mjs`: `!hostList.includes(path)` → `true` | killed | H4, host-list case |
| M3 | `refuse-if-suite-red`: `if [ -z "$selected" ]; then` → `if false; then` | killed | H4, both cases |
| M4 | `touched-tests.mjs`: `RUNNER.includes(path) \|\| ` removed | killed | H5, runner file |
| M5 | `touched-tests.mjs`: no HEAD's `all();` → `change = [];` | killed | H5, first commit |
| M8 | `refuse-if-suite-red`: append `git write-tree >> "$record"` after the selected run | killed | the record test |
| S1 | `touched-tests.mjs`: `filePart(specifier)` → `specifier`, the round-2 resolver | killed | H2 |
| S2 | `touched-tests.mjs`: the query and fragment strip removed | killed | H2 |
| S3 | `touched-tests.mjs`: `decodeURIComponent` removed | killed | H2 |
| S4 | `refuse-if-suite-red`: the notice → `This hook ran no test. The deterministic tier runs in CI's fast job.` | survived | none (both H4) |
| S5 | `refuse-if-suite-red`: `CI's fast job runs the deterministic tier.` → `CI runs the deterministic tier.` | killed | H4, both cases |

## Tests added without `// proves`

No registered requirement covers this repository's own git hooks; the card says so under
"Claims". Each test below is a harness diagnostic in `test/suite-record.test.mjs`.

- **H1**: a commit changing one deterministic test file, named with a space, runs
  `npm test -- <that file>` with the name as one operand, names it whole before the run, and
  records nothing.
- **H2**: a change to a module runs the test importing it directly and the one importing it
  through a helper under `test/`, and the ones importing it with a query and percent-encoded, in
  any order, and no other.
- **H3**: deleting a module a test still imports runs that test.
- **H4** (two tests): a change only to a host-listed test, or only to an unimported file under
  `docs/`, runs no `npm test`, lands, and prints exactly one line, which names CI's `fast` job.
- **H5** (three tests): a runner-file change runs `npm test` with no file argument and records the
  tree; so does a first commit; so does a commit holding a test, or a `src/` module, whose imports
  cannot be parsed.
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
