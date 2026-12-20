ABOUTME: Journal entry for #1609: why a maker now shows, before handoff, that each test it adds
survives a behaviour-keeping edit, and where the words to say so came from.

# A maker checks its added tests for class 1 before the judge does

PR #1554, for card #1533, took 15 rounds. In the coordinator's root-cause analysis, rounds 14
and 15 went to tests the fixes added that required programs and reads the workflow happened to
use at the time: class 1, "Implementation", in the `tdd` skill's "A test a change adds". The
judge's probe found each one, because no maker had run the same probe first.

The `tdd` skill now has the maker run it. Where the repository defines `npm run mutation:receipt`,
each added test needs a `survived` receipt from an edit that keeps every named behaviour and
changes a fact the test reads, or a record saying why no such edit exists. A `killed` receipt is
a class 1 test to fix before handoff. The rule sits beside the classes, so the section stays the
one owner of what an added test must show.

The live instruction pool was full: 15,300 of 15,300 words, measured by
`npm run budget:instructions` at `origin/main` `05e2b41a`. The addition is paid for by cutting
sentences that restate a rule in `AGENTS.md` or give that rule's reason:

- "A bug fix": "If the test passes before you touch the code…" gives the reason for "Every bug
  fix starts with the failing test" ("When you write code"). "Root cause only" and "revert it
  before testing the next hypothesis" restate "Root cause only. One hypothesis at a time … Never
  stack fixes" ("Any role").
- "Never delete a failing test": "A failing test is a claim that something is wrong. Deleting it
  deletes the claim, not the fault." gives the reason for "Ask the owner before deleting a
  failing test unless `D33` rule 3 permits it" ("When you write code").
- "No sleeps": the pointer sentence restates "No sleeps in tests"; "A sleep is either too short
  … different machines" gives its reason; "If a component needs the time, it takes a clock"
  restates "Injectable clocks and condition-based waits" (all "When you write code").

The sentence asking for a failure message that alone says what broke stays, since `AGENTS.md`
does not state it, and so do the weakened-assertion sentence and the redundant-live-body
paragraph. The example of a fact outside the head's files was dropped from the new paragraph to
fit. The pool was at 15,300 of 15,300 at the first round's head, measured by the same command.

## Merging main at `155dfeca`

`main` had since rewritten the first paragraph of "Never delete a failing test" for `D33` rule 3,
keeping the sentence this card cuts. The merge, commit `c9b10f20`, takes `main`'s paragraph and
drops only that sentence, the same cut, in both copies of the skill. The paragraph now reads:

> Fix the code, or raise the test with the owner (`AGENTS.md`) unless `D33` rule 3 permits
> deleting it. Never weaken an assertion until it passes.

Measured with `npm run budget:instructions`, on 2026-12-20:

| Tree | Output |
|---|---|
| `origin/main` `155dfeca`, the new merge base | `15264  live words, against a budget of 15300` |
| The merge `c9b10f20` | `15264  live words, against a budget of 15300` |

The pre-merge hook's `npm test` for that commit, run through the shared suite slot under
`caffeinate -dims`, exited 0 with `tests 7135`, `pass 7133`, `fail 0`, `cancelled 0`,
`skipped 0`, `todo 2` (slot load 3.19 at start, 5.85 at end). An earlier attempt outside the slot
was refused by the same hook with `fail 0`, `cancelled 2`: "judges / label" in
`test/v220-trace.mjs` was cancelled with its parent, and "run names every refused escalation
write at an attempt or the judges and pulls the card once" in `test/verb-facts.test.mjs` timed
out after 60000 ms. Neither test reads a file this card changes.

## Template parity at the head

The shipped skill must equal the live one, and the only check that they agree,
"this repository holds exactly what init produces for it, and nothing else" in
`test/init.test.mjs`, is in the host tier, which `npm test` does not run. It ran at commit
`c9b10f20` through the shared suite slot under `caffeinate -dims` (load 13.24 at start, 8.31 at
end):

```
$ npm run test:host -- test/init.test.mjs
> @williacj/rigger@0.1.0 test:host
> sh test/suite.sh --host test/init.test.mjs
...
✔ this repository holds exactly what init produces for it, and nothing else (37.561833ms)
...
ℹ tests 136
ℹ pass 136
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

It exited 0. Every commit after `c9b10f20` on this branch changes only `docs/journal/`.
