ABOUTME: The first attempt at #1357's structural checks, corrected: what it built and what of it no longer stands.

# The first attempt at #1357

This attempt moved five brittle source checks onto parsed syntax, in `test/source-structure.mjs`.
It was written for an older acceptance and never merged.
`2026-12-31-1655-1357-structural-checks-by-name.md` records the work that finished the card.

Three things it held no longer stand:

- **The verdict-input check is gone.** This attempt rewrote it as `verdictInputs`, first for the two
  inputs `args` and `push`, then for `args` alone after #1410. With one input left, `main`'s own check
  is no longer brittle. The function, its cases and the edit to its test came out.
- **The clock and environment checks were too narrow.** They listed call shapes, so they accepted
  source `main` refuses, such as `const clock = Date` and `const p = process; p.env.NAME`. This entry
  had said they inspect "the accepted executable forms", and that was the fault.
- **Its evidence proves nothing now.** Its runs, mutation results and privately kept output were of
  sources since replaced. The later entry holds the evidence.

What stands is the import and gate-import approach, and sharing one syntax walk.
