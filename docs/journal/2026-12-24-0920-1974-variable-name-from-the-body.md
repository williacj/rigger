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

## Addendum: round 1, the installation wait's list

The round-1 reviewer found a second checker of a creating run's unsure list. `listsWhatItSent`, used by
the test of a read of the installation GitHub refuses or leaves unanswered (C7's wait), matched each
write by its method and path against `LISTED`. `LISTED` gave the variable's line as a regex naming
`GATE_APP_ID`, so the round-2 probe survived there (receipt at `4de85e68`, narrowed to that test).

`LISTED`'s variable entry now compares `settingNamed` of the line, less its answer, with
`settingWritten` of the request the stand-in received. That reuses the decoder above rather than
adding another one. The count, the order and the `confirmed` check are unchanged.

A sweep of the whole file for the variable named by a literal (`grep -n "variable GATE_APP_ID in\|variable GATE_APP_ID holding\|GATE_APP_ID in gate"`)
and for unsure-list checkers left these hits outside the class:

- the given-App-id test, which the coordinator ruled out;
- a no-workflow run, which sends nothing;
- a refusal run given an App id;
- the creating run's refused-credential stop, which is a refused stop and not an unsure list.
