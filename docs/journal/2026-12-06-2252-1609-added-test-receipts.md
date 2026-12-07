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
sentences in "A bug fix", "Never delete a failing test" and "No sleeps" that restate
`AGENTS.md`'s "When you write code" and "Any role", or give the reason for those rules. Each
section keeps its pointer to `AGENTS.md`, and the second paragraph of "Never delete a failing
test", which `AGENTS.md` does not hold, stays whole. The pool is at 15,300 of 15,300 at this
card's head, measured by the same command.
