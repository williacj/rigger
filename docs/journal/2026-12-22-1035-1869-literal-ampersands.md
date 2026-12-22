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
