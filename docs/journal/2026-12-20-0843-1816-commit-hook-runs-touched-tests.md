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

## Round 4 (restricted)

Round 3's judges found a test file named with a tab was skipped. It was the fourth finding in one
class, after a space, an encoded name and a query, so this round fixes the invariant: every path
the hook reads from git reaches npm byte for byte, whatever characters it holds.

Two readers broke it. `git ls-files -s -z` entries were split at every tab, so a tab in the path cut
it short; each entry is now split at its first tab only. The selection then passed through the
shell as text split at newlines; `touched-tests.mjs` now runs `npm test` itself, with each path as
one argument, and tells the hook by its exit status whether the run was green, red, or whether the
whole tier must run. The hook keeps the refusal text and the whole-tier run and record. Every other
path list the selector reads, the change and H3's deletions, already came from `git diff -z`. A
name whose bytes are not UTF-8 is still read as UTF-8; no case here holds one.

A new H1 test commits, each in its own fixture, a test file named with a tab, a double quote, a
backslash, `é` and a newline, and expects each to run alone as one argument, named before the run.
The fixture's stub `npm` now records each run's argument count and arguments NUL-terminated, so a
newline in an argument survives.

## Round 5 (final)

Round 4's reviewer found that a helper with no extension, `test/helper` imported as `'./helper'`,
was never read, because the selector read only files ending `.mjs` or `.js`; its re-export of the
changed module was missed and its importer dropped. `test/suite-reaper` shows the repository holds
such files. Under owner ruling PV-U91 the selector now fails safe rather than chasing spellings:

- Every reached file in the index but JSON is read as a module, whatever its name ends in.
- A relative specifier naming neither a file in the index nor one the change deletes runs the
  whole tier instead of a guess: an extensionless name with no such file, a directory, or a name
  not there at all. Exact paths are the only resolution, so no specifier is ambiguous. A file the
  change deletes stays a leaf, which keeps H3.

H2 now also commits `test/plain`, re-exporting the changed module, and `test/plain.test.mjs`
importing `'./plain'`, and expects the hook to select that importer with the four others. H5's
unreadable case now also commits a test importing `'./missing'` and one importing `'../src'`, and
expects the whole tier for each.

On this repository's own index a change only to a new file under `docs/` still runs no test: the
selector, run with `GIT_INDEX_FILE` naming a copy of the index plus that file, printed the no-test
notice and exited 0. So no import in the repository's test graph falls back to the whole tier.

## Round 6 (last, owner ruling PV-U93)

Both round-5 judges found that the selector parsed every changed file for its own sake, a loop
round 2 added, so a Markdown edit no test imports failed to parse and ran the whole tier. They also
found that H5's runner fixture, a shell assignment in `test/suite.sh`, failed the same parse, so
removing the runner rule left that test green.

The selector now reads only files a test's import graph reaches, and matches the changed files
against that reached set; a changed file no test reaches is never read, whatever it holds. The
PV-U91 fallback stands for reached files: one that does not parse, or a relative import naming no
file in the index or the change's deletions, runs the whole tier. H2's extensionless traversal and
H3's deleted targets are unchanged.

Tests: H4's docs case now commits Markdown (`# Notes`), and was red at `c39a2612`. H5's runner case
commits `package.json` holding `{}`, which parses and which no test imports, so only the runner
rule runs the whole tier. H5's unreadable case also breaks `src/module.mjs`, a module tests reach.

At `46661617` that change also dropped round 2's rule for a changed JavaScript module no test
reaches. No ruling reversed it; the coordinator's round-6 invariant ("whatever its content") was
meant for non-module files, and an earlier version of this section wrongly said PV-U93 ruled the
reversal. The independent attacker found that staging only an unreached `src/broken.mjs` holding
`import { value from './module.mjs';` gave the no-test notice and landed, the input round 1's
judges blocked on. Under coordinator ruling PV-K83 the selector now also parses every changed file
ending `.mjs`, `.cjs` or `.js` before the walk, reached or not; a deleted one reads as importing
nothing, so H3 holds, and any other changed file stays unread unless a test reaches it, so H4's
Markdown case and H5's runner case hold. H5's unreadable case again commits that `src/broken.mjs`,
beside `src/module.mjs`; it was red at `46661617`.

The scan for other fixtures that reach a fallback by accident: `test/suite-record.test.mjs` is the
only test file that runs these hooks (`test/push-hook.test.mjs` replaces `refuse-if-suite-red` with
a stub, and the others name hook paths only as strings). Receipts V3 and V4 disable each fallback
and run the whole file: only H5's unreadable test fails, so no other test leans on either.

On this repository's own index, a Markdown-only change under `docs/` runs no test: the selector,
run with `GIT_INDEX_FILE` naming a copy of the index plus `docs/zz-1816-probe.md` holding
`# Probe`, printed the no-test notice and exited 0.

## Evidence at `4c46b9f2`

`git diff 4c46b9f2..HEAD` changes only this file. The commit hook at `4c46b9f2`, the merge base's
full hook because this worktree's `core.hooksPath` names the main checkout's `.githooks/`:
`ℹ tests 7164`, `ℹ pass 7162`, `ℹ fail 0`, `ℹ cancelled 0`.

`npm run test:host -- test/push-hook.test.mjs test/suite-record.test.mjs`, merge base `d05176a1`:

```text
ℹ tests 120
ℹ suites 0
ℹ pass 120
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 85283.314959
exit=0
```

The same test file with `.githooks/` restored to the merge base and the tests kept
(`git checkout d05176a1 -- .githooks`, `touched-tests.mjs` removed), then restored to `4c46b9f2`
with `git status` clean afterwards. The revert is not in the head.

```text
M  .githooks/refuse-if-suite-red
D  .githooks/touched-tests.mjs
✖ H1: a change to one deterministic test file runs npm test with that file alone and records nothing
✖ H1: a test file named with a tab, a double quote, a backslash, a non-ASCII letter or a newline runs alone, whole
✖ H2: a change to a module runs npm test with the tests importing it directly and through a helper
✖ H3: deleting a module a test still imports runs npm test with that test
✖ H4: a change to a test file the host list names alone runs no test, says so on one line, and lands
✖ H4: a change to a file under docs/ that no test imports alone runs no test, says so on one line, and lands
✔ H5: a change to a runner file runs npm test with no file argument and records the tree
✔ H5: the repository's first commit runs npm test with no file argument
✔ H5: a file in the index whose static imports cannot be read runs npm test with no file argument
✖ H6: a merge commit whose first parent lacks a module one test imports runs npm test with that test
✖ a red run of the files a change touches refuses the commit with the existing text
✖ a commit whose hook runs the files a change touches leaves the record as it was
ℹ tests 42
ℹ suites 0
ℹ pass 33
ℹ fail 9
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 29396.698
exit=1
```

The three H5 tests pass there, as they should: the old hook runs the whole tier for every commit.

## Mutation receipts

`npm run mutation:receipt -- … --test test/suite-record.test.mjs`, W1–W2 at `4c46b9f2` and
V1–V4 at `347fea83` (`--timeout 600`), U1–U3 at `b9e72430`, T1–T6 at `1454d712`, S1–S5 at `7c146cc0`, R1–M8 at
`607853fa` (`--timeout 300`). Every receipt reported `mutated=true`, the unmutated run exiting 0
with the same test count as the mutant, and the restored run exiting 0. R1, R2, S4 and T6 are the
judges' mutants, which change only what the card leaves open, and must survive. Receipts whose
code round 4 moved from the hook into `touched-tests.mjs` (R4–R6, M3, M8) have successors in
T2–T5; M8's record check still holds, since a selected run returns before the record code.

| Receipt | Mutation | Status | Tests that failed |
|---|---|---|---|
| W1 | `touched-tests.mjs`: the parse of every changed `.mjs`, `.cjs` or `.js` file removed | killed | H5, imports cannot be read (`src/broken.mjs`) |
| W2 | `touched-tests.mjs`: that parse widened to every changed file | killed | H4, docs case (Markdown) |
| V1 | `touched-tests.mjs`: every changed file parsed again before the walk | killed | H4, docs case (Markdown) |
| V2 | `touched-tests.mjs`: `RUNNER.includes(path) \|\| ` removed | killed | H5, runner file |
| V3 | `touched-tests.mjs`: unparseable reached file's `all();` → `return [];`, whole file run | killed | only H5, imports cannot be read (42 tests ran) |
| V4 | `touched-tests.mjs`: the whole-tier fallback for an import naming no file removed, whole file run | killed | only H5, imports cannot be read (42 tests ran) |
| U1 | `touched-tests.mjs`: the round-4 resolver, reading only `.mjs` and `.js` files | killed | H2 |
| U2 | `touched-tests.mjs`: the whole-tier fallback for a specifier naming no file removed | killed | H5, imports cannot be read (`test/missing.test.mjs`) |
| U3 | `touched-tests.mjs`: a file the change deletes no longer allowed as a target | killed | H3 |
| T1 | `touched-tests.mjs`: the round-3 reader, `entry.slice(tab + 1).split('\t')[0]` | killed | H1, named with a tab and others |
| T2 | `touched-tests.mjs`: npm operands split at newlines, as the round-3 shell did | killed | H1, named with a tab and others |
| T3 | `touched-tests.mjs`: `run.status === 0 ? 0 : 10` → `0` | killed | the red-run refusal test |
| T4 | `touched-tests.mjs`: the listing of selected paths removed | killed | both H1 tests |
| T5 | `touched-tests.mjs`: `if (selected.length === 0) {` → `if (false) {` | killed | H4, both cases |
| T6 | `touched-tests.mjs`: the notice → `This hook ran no test. The deterministic tier runs in CI's fast job.` | survived | none (both H4) |
| R1 | `touched-tests.mjs`: `.sort();` → `.sort().reverse();` | survived | none (H2) |
| R2 | `refuse-if-suite-red`: `this change touches no deterministic test file` → `no deterministic test file was touched` | survived | none (both H4) |
| R3 | `touched-tests.mjs`: unparseable file's `all();` → `return [];` | killed | H5, imports cannot be read |
| R4 | `refuse-if-suite-red`: `npm test -- "$@" \|\| refuse` → `… \|\| :` | killed | the red-run refusal test |
| R5 | `refuse-if-suite-red`: `npm test -- "$@"` → `npm test -- $@` | killed | H1 |
| R6 | `refuse-if-suite-red`: `printf '  %s\n' "$@"` → `… $@` | killed | H1 |
| R7 | `touched-tests.mjs`: `for (const path of change) importsOf(path);` removed | killed | H5, imports cannot be read (`src/broken.mjs`); round 6 removed that loop and case |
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

- **H1, characters**: a test file named with a tab, a double quote, a backslash, `é` or a
  newline runs alone, as one argument, and is named before the run.
- **H1**: a commit changing one deterministic test file, named with a space, runs
  `npm test -- <that file>` with the name as one operand, names it whole before the run, and
  records nothing.
- **H2**: a change to a module runs the test importing it directly and the one importing it
  through a helper under `test/`, the ones importing it with a query and percent-encoded, and the
  one importing it through an extensionless helper, in any order, and no other.
- **H3**: deleting a module a test still imports runs that test.
- **H4** (two tests): a change only to a host-listed test, or only to an unimported Markdown file
  under `docs/`, runs no `npm test`, lands, and prints exactly one line, which names CI's `fast`
  job.
- **H5** (three tests): a runner-file change runs `npm test` with no file argument and records the
  tree; so does a first commit; so does a commit holding a test, a `src/` module a test reaches, or
  a changed `src/` module none reaches, whose imports cannot be parsed, or a test whose import names no file or a directory. The runner
  case commits a `package.json` that parses, so only the runner rule runs the whole tier.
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
  `touched-tests.mjs`, which launches the run of the files a change touches; the whole tier, and
  its record, stay in `refuse-if-suite-red`.
