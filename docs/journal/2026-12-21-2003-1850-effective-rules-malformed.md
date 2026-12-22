ABOUTME: How #1850 made the effective-rules read refuse a malformed success answer, and the
evidence its tests and the live read gave.

`readEffectiveRules` now checks each answer `gh` gives with exit status 0 where it enters, as
Table E of #1850 bounds it. Each refusal names the read, what was read, and the field, and carries
no code, so L2 never reads it as the feature being unavailable. Table N's answers are answered as
at the merge base. `readBranchRules` is unchanged, so its one-line pin check is not shared.

## Red, then green

Each test was run against `src/substrate/forge/read.mjs` at the merge base, then at the change.

| Test | At the merge base | At the change |
|---|---|---|
| forge-contract, Table E cells | failed: the not-JSON rules answer's message named no `the answer` | passed |
| forge-contract, Table E page 2 | failed: missing expected rejection | passed |
| doctor, malformed rules answer | failed: the line said `rigger/gate is not required on main` | passed |
| doctor, malformed protection answer | failed: the line was not `failed` | passed |
| private-free-policy, L2 over an entry with no type | failed: missing expected rejection | passed |
| forge-contract, Table N | passed, as Table N requires | passed |

## A rewritten test

`test/private-free-policy.test.mjs`, "L0 keeps every other failure of the rules read as the owned
refusal it was, with no code and no rule list", passed at the merge base and fails at the change
unless changed (`D33` rule 3.3). It declares no requirement. Its cell "a success holding no rule
list" expected the message `gh answered no rules`; Table E requires that refusal to name `the
answer`, so the cell now expects `gh answered rules page 1, and the answer is not a list`. The
behaviour it checked, an uncoded refusal of a success that holds no list with no further request,
is still checked by that cell, and by the Table E test in `test/forge-contract.test.mjs`.
