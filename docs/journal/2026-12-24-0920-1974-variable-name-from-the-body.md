ABOUTME: Records how the creating-run unsure-list checker in setup-gate's tests now reads the variable's name from the body of the write the stand-in received, for #1974.

# The variable's name came from the oracle, not the request

#1942's checker turned each setting write the stand-in received into a `setting: operation` string
(`settingWritten`) and each list line of the run's report into the same form (`settingNamed`), then
matched the two lists one to one. For the variable, both sides wrote `GATE_APP_ID` from a literal in
the test: `settingWritten` read only the body's `value`, and `settingNamed` matched the line's name
but returned the literal. Both round-2 judges on #1954 showed that a product sending another name
while printing `GATE_APP_ID` passed, by changing `export const GATE_APP_ID = 'GATE_APP_ID';` in
`src/substrate/forge/runners.mjs`. That constant names the variable in the `POST` and `PATCH` bodies,
while `src/cli/setup-gate.mjs` prints the name from its own text, so the mutant sends one name and
prints another.

The checker now takes the variable's name from each side:

- `settingWritten` reads `name` and `value` from the JSON body of the `POST` or `PATCH`;
- `settingNamed` captures the name from the list line. The line's shape stays strict: it accepts
  `GATE_APP_ID` alone, which is what the product prints today, so a line naming another variable
  names no setting write the oracle reads and fails the match.

The headline check of order rule 2 ("stops unsure, naming the unconfirmed write") compares
`settingNamed` of the headline with `settingWritten` of the unconfirmed write, so it now holds only
where the headline's name equals the body's `name` too. No product code changed.

## Evidence

The round-2 probe, replacing the constant with `'GATE_APP_KEY'`, run as a mutation receipt narrowed
to the order rule 2 test: `survived` at 73b15a87, before this change, and `killed` at this card's
test commit. The #1954 probes in `src/cli/setup-gate.mjs` were re-run at the same commit; the PR
body lists each with its status.
