ABOUTME: Records round three of #1869 and the launchers' handling of literal ampersands.

# Render the path the shell opens

The launchers passed path text into sed replacement expressions. In a replacement,
`&` stands for the entire match. The judge could therefore name a directory with
`R@BASE@D` in the write instruction while the posting command used the real
`R&D` directory. Both launchers could also misstate TMPDIR and the slot path.

The launchers now quote the replacement metacharacters and delimiter for sed.
The paths used for file operations and exported to Codex keep their original bytes.
The prompts and the command finder are unchanged. Each of the three posting
commands occupies one single-line inline code span as the revised acceptance requires.

## Test scope

The three tests added by this card still exercise the real T2 start files in Bash
and zsh. Each location now runs with a plain prefix, an apostrophe in `O'Brien`
and an ampersand in `R&D`. The apostrophe fixture uses the revised card's character
set. It no longer adds shell expressions outside that set to the directory name.
The body still contains literal dollar text, Unicode and a trailing blank line.

The judge test covers the listed root, the default under a listed home and the
unlisted root. The maker PR test covers both explicit roots. The maker card test
covers the listed root. All three check exact delivery, and each listed-root case
checks C2 and C5 with no further delivery.

No registered product requirement governs coordinator posting commands. The
`// Host reason:` declarations and absence of `// proves` are unchanged. Relative
to the merge base, the only existing test lines replaced remain the D33 rule 3.3
comparison lines explained in the 0950 journal for this card.

## Test-first results

The starting head `c8523e6d` passed deterministic and launcher host verification
[on the card](https://github.com/williacj/rigger/issues/1869#issuecomment-7958069038).
The following excerpts are from `npm test -- --host` with title filters on
`test/coordinator-launchers.test.mjs` on 2026-12-22. Loads are one-minute readings
from `sysctl -n vm.loadavg`. Both red runs are fixed by this revision.

### Posting commands

At load 1.36 to 1.66 the ampersand case failed in each test because the rendered
prompt did not contain the actual temporary directory.

```text
test at test/coordinator-launchers.test.mjs:1016:1
✖ the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text (7345.032584ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
    assert.ok(call.stdin.includes(call.tmpdir))
test at test/coordinator-launchers.test.mjs:1026:1
✖ the maker opens the PR with the body unchanged through T2 despite a listed directory and refuses private text (4074.395208ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
    assert.ok(call.stdin.includes(call.tmpdir))
test at test/coordinator-launchers.test.mjs:1034:1
✖ the maker posts card comments unchanged through T2 despite a listed directory and refuses private text (2458.943ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
    assert.ok(call.stdin.includes(call.tmpdir))
```

The same filter `^the (judge posts|maker opens|maker posts)` passed all three tests
after the fix at load 2.02 to 2.40.

### Slot paths

With `CODEX_TOOLS_DIR` pointing at a copy of the coordinator tools under an
`R&D` directory, the filter `writes a prompt naming suite-slot` exposed the
same replacement error at load 2.00 to 1.92.

```text
test at test/coordinator-launchers.test.mjs:91:1
✖ codex-maker.sh writes a prompt naming suite-slot.sh by the absolute path of the one beside it (560.761209ms)
  AssertionError [ERR_ASSERTION]: the slot line names the suite-slot.sh beside the launcher
test at test/coordinator-launchers.test.mjs:130:1
✖ codex-judge.sh writes a prompt naming suite-slot.sh by the absolute path of the one beside it (795.113084ms)
  AssertionError [ERR_ASSERTION]: the slot line names the suite-slot.sh beside the launcher
```

Both slot-path tests passed with the revised launcher copies in the same directory
at load 9.64 → 9.59.

## Guarded results

The commit hook for `1745d06b` passed at slot load 2.36 to 10.22 (7438 passed,
2 todo). The excerpts below come from `npm run --silent mutation:receipt` at
that commit with merge base `5f300bbd`, selecting the tests named above.
J is the judge verdict at 1016, P the maker PR at 1026 and C the maker card
comment at 1034. Each probe ran independently.

- Restoring the judge command from the merge base once put a listed path
  in a checked argument. J failed on C5 for clean text and passed after restoration.
- Using the raw judge base only left TMPDIR intact. J caught the incorrect verdict
  filename in the prompt before posting.
- Using the raw maker temporary path made both P and C detect the disagreement
  between the rendered prompt and the directory the launcher exported.
- Doubling a space between command words in J and spelling the body-file option
  with its short flag in P and C changed text the tests read while preserving
  what the shells executed. All three tests passed.

Every substitution below was read back and present in the git diff. The counts
are expected and found matches. Tests gives the count per phase. Exits are native
exits for original, mutant and restored runs. All restored files matched their
preimage hashes before and after the restored run and had empty git status.

### `codex-judge-prompt.md` with `^the judge posts`

Replace `gh pr comment @PR@ -R williacj/rigger --body-file - < "${TMPDIR%/*}/verdict-@PR@-codex-@ROLE@-r@ROUND@.md"` with `gh pr comment @PR@ -R williacj/rigger --body-file @BASE@/verdict-@PR@-codex-@ROLE@-r@ROUND@.md`. Load 9.59 → 9.51.

```text
matches 1/1   tests 1   exits 0/1/0   status killed
the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text
bash: refused: C5, an entry of the private list: --body-file.


1 !== 0
```

### `codex-judge.sh` with `^the judge posts`

Replace `s|@BASE@|$prompt_base|g` with `s|@BASE@|$base|g`. Load 9.51 → 9.02.

```text
matches 1/1   tests 1   exits 0/1/0   status killed
the judge posts the verdict unchanged through T2 despite a listed directory and refuses private text
the verdict file is named separately from the command
```

### `codex-maker.sh` with `^the maker (opens|posts)`

Replace `s|@TMP@|$prompt_tmp|g` with `s|@TMP@|$tmp|g`. Load 9.02 → 9.06.

```text
matches 1/1   tests 2   exits 0/1/0   status killed
the maker opens the PR with the body unchanged through T2 despite a listed directory and refuses private text
The expression evaluated to a falsy value:

  assert.ok(call.stdin.includes(call.tmpdir))
the maker posts card comments unchanged through T2 despite a listed directory and refuses private text
The expression evaluated to a falsy value:

  assert.ok(call.stdin.includes(call.tmpdir))
```

### `codex-judge-prompt.md` with `^the judge posts`

Replace `gh pr comment @PR@` with `gh pr  comment @PR@`. Load 9.06 → 9.31.

```text
matches 1/1   tests 1   exits 0/0/0   status survived
```

### `codex-maker-prompt.md` with `^the maker (opens|posts)`

Replace `--body-file -` with `-F -`. Load 9.31 → 8.04.

```text
matches 2/2   tests 2   exits 0/0/0   status survived
```
