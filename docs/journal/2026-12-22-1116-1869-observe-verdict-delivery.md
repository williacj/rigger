ABOUTME: Records the verdict delivery test and wording controls for #1869.

# Observe the file delivered to gh

The judge test writes the body only to `verdict-12-codex-reviewer-r1.md` beside
the fixture clone in the round directory. It takes the posting command from the
rendered prompt using the same inline command reader as both maker tests.
Bash and zsh open the file through the command's own redirection. The stand-in
must receive the exact body once. C2 and C5 must each leave the call count
unchanged on refusal.

Both judges identified the assertion that the path appeared as a single code
span. Under D33 rule 3 the same test keeps the file and delivery checks and
drops that layout assumption. The round directory comes from the launcher
invocation and the filename comes from the card. The test does not interpret
the instruction's prose. The two prompts, launchers and post check are unchanged.
No product requirement governs this coordinator wiring. The three host reasons
remain in place and no proof declaration changes.

## Reproduction at 6c3735c9

The starting head's deterministic and launcher host runs are
[on #1869](https://github.com/williacj/rigger/issues/1869#issuecomment-7959598515).
The following loads are one-minute readings from `sysctl -n vm.loadavg` on
2026-12-22. J is `test/coordinator-launchers.test.mjs:1016`, “the judge posts the
verdict unchanged through T2 despite a listed directory and refuses private text”.

At load 1.46 to 4.08, `npm run --silent mutation:receipt` with `^the judge posts`
replaced the following text in `tools/coordinator/codex-judge-prompt.md`.
The first line is the anchor and the second is its replacement.

```text
Write the verdict to `@BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`
Write the verdict to `verdict-@PR@-codex-@ROLE@-r@ROUND@.md` in `@BASE@`
```

The anchor matched once as expected. The readback and diff showed the same
destination in two spans. The original, mutant and restored phases each ran J.
Restoration hashes matched and source status was clean. The failure fixed here
was the assertion at line 1020, before any posting command ran.

```text
killed, matches 1/1, native exits 0/1/0
the verdict file is named separately from the command
```

## Scratch rerun

I ran `npm test -- --host --test-name-pattern='^the judge posts' test/coordinator-launchers.test.mjs`
with CODEX_TOOLS_DIR pointing to a scratch copy holding the receipt's exact
readback. The first copy lacked the checker's relative import. That invalid run
at load 2.53 to 2.53 gives no evidence about delivery. Its output with the
scratch prefix removed was

```text
✖ the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text (769.942833ms)
  AssertionError [ERR_ASSERTION]: bash: node:internal/modules/esm/resolve:989
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '[scratch]/.githooks/refuse-private-content.mjs' imported from [scratch]/contained-reworded/coordinator/post-check.mjs
  1 !== 0
```

With the scratch copy's tools and hooks in the repository layout, the revised
J passed at load 2.14 to 2.19 with the split instruction.

## Receipts at `981515ce`

The commit hook passed at slot load 1.85 to 10.19 (7438 passes, 2 todo).
The following are separate `npm run --silent mutation:receipt` runs with source
`tools/coordinator/codex-judge-prompt.md`, expected count 1 and test file
`test/coordinator-launchers.test.mjs`. The merge base was `5f300bbd`.

The wording controls used `^the (judge posts|maker opens|maker posts)` to run J
and both maker tests on each pass.

- P at 1025 — the maker opens the PR with the body unchanged through T2 despite a listed directory and refuses private text
- C at 1033 — the maker posts card comments unchanged through T2 despite a listed directory and refuses private text

The regressions used `^the judge posts`. E changes the input filename. E-dir
keeps the filename and points the command into the temporary subdirectory.
F restores the exact command from the merge base, exposing the listed path
to the check. G removes the redirection, so the stand-in receives empty input.

The counts below are the receipt's expected and found matches. The test count
applies to each of the original, mutant and restored runs. The exits are the
three native exit codes in that order. For each run I checked the diff and
the complete mutated readback. All restoration hashes matched before and after
the last run and each restored status was clean. Load is the one-minute
reading from `sysctl -n vm.loadavg` at start and end.

| Probe | Matches | Tests | Native exits | Status | Load |
|---|---|---|---|---|---|
| A | 1/1 | 3 | 0/0/0 | survived | 9.53 → 6.52 |
| B | 1/1 | 3 | 0/0/0 | survived | 3.26 → 4.85 |
| C | 1/1 | 3 | 0/0/0 | survived | 4.86 → 5.53 |
| D | 1/1 | 3 | 0/0/0 | survived | 5.53 → 5.67 |
| C-write | 1/1 | 3 | 0/0/0 | survived | 5.67 → 5.87 |
| D-write | 1/1 | 3 | 0/0/0 | survived | 5.87 → 6.02 |
| E | 1/1 | 1 | 0/1/0 | killed | 6.02 → 6.62 |
| E-dir | 1/1 | 1 | 0/1/0 | killed | 6.62 → 6.79 |
| F | 1/1 | 1 | 0/1/0 | killed | 6.79 → 6.37 |
| G | 1/1 | 1 | 0/1/0 | killed | 6.37 → 6.79 |

### Exact substitutions and failing assertions

Each pair gives the anchor followed by its replacement. In the split-line
cases the replacement includes the line break shown. Local paths in the
shell diagnostics are abbreviated.

**A**

```text
- Write the verdict to `@BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`
+ Write the verdict to `verdict-@PR@-codex-@ROLE@-r@ROUND@.md` in `@BASE@`
```

**B**

```text
- Write the verdict to `@BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`
+ Save the verdict as `@BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`
```

**C**

```text
- Then post it once, with `gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"`.
+ Then post it once, with
`gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"`.
```

**D**

```text
- `@SHA@`. Then post it once, with `gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"`.
+ `@SHA@`. With the head confirmed, send the saved verdict for this round once using `gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"`.
```

**C-write**

```text
- Write the verdict to `@BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`
+ Write the verdict to
`@BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`
```

**D-write**

```text
- Write the verdict to `@BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`
+ Write the verdict to `verdict-@PR@-codex-@ROLE@-r@ROUND@.md` in the directory assigned to this review round, `@BASE@`
```

**E**

```text
- gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"
+ gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/other-@PR@-codex-@ROLE@-r@ROUND@.md"

the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text
bash: bash: [round]/other-12-codex-reviewer-r1.md: No such file or directory


1 !== 0
```

**E-dir**

```text
- gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"
+ gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"

the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text
bash: bash: [round]/tmp/verdict-12-codex-reviewer-r1.md: No such file or directory


1 !== 0
```

**F**

```text
- gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"
+ gh pr comment @PR@ -R williacj/rigger --body-file @BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md

the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text
bash: refused: C5, an entry of the private list: --body-file.


1 !== 0
```

**G**

```text
- gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"
+ gh pr comment @PR@ -R williacj/rigger --body-file -

the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text
Expected values to be strictly equal:
+ actual - expected

+ ''
- 'a plain comment\nsecond line — $value\n\n'
```
