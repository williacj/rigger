ABOUTME: Card #1986 makes the slot test's own directory an absolute, normal path, and stops the test where it has none.

# The slot test under any TMPDIR

macOS sets `TMPDIR` with a final `/`, so the slot test's paths held `//` and a check that compares one
with a logged working directory failed. `npm run test:host` never showed it, because its fixture sets a
`TMPDIR` with no final `/`. The fault appeared only when a person or an agent ran the file by hand.

- **Two assignments, not one.** `ROOT=$(cd "$(mktemp ...)" && pwd)` looks like the shorter fix. Where
  `mktemp` fails it becomes `cd ""`, which bash accepts and which goes nowhere, so `ROOT` names the
  caller's own directory and cleanup removes it. The path from `mktemp` is checked first instead.
- **The stop comes before the trap.** Cleanup runs from an `EXIT` trap, set further down, so leaving at
  the `ROOT` line runs no cleanup.

## The defect each new test catches

| Test in `test/coordinator-suite-slot.test.mjs` | Defect |
|---|---|
| names its own directory by an absolute, normal path whatever form TMPDIR takes | A `ROOT` that keeps the form of `TMPDIR`, so checks that compare paths fail on a correct slot |
| stops before its first check, and removes nothing, where TMPDIR does not exist | A run that goes on with no directory of its own, or takes the caller's and removes it |
