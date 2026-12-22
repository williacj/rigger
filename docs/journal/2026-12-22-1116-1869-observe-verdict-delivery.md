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
