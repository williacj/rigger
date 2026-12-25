ABOUTME: Card #2009's record: an owner's verdict against a pull request now stops its merge where the
card's kind names no owner judge. Holds the route, the tests added and their evidence.

# An owner's verdict stops a merge no kind asked it to

The gate rule (`src/workflow/gate.mjs`) and the review loop (`src/workflow/judges.mjs`) now read the
owner's governing marker for such a kind. Both proposals under the card's "The rows", and its
`ARCHITECTURE.md` text, are in the pull request for the owner's marker.

**Branch and route.** Branch `rigger-2009`. Kind `change`, with no `maker:codex` label, so
`rigger.config.mjs` routes the maker `engineer` on `claude` and the judges `reviewer` and `architect`
on `codex`.

## Choices the card did not make

- **The gate check's test is in `test/gate-check.test.mjs`,** not `test/owner-stop.test.mjs` as the
  card's "Claims" line has it. The deterministic tier starts only `git` and `tar`, so a new file there
  cannot run the check. The older file already may, and holds the fake forge for it.
- **An owner's critical marker posted after an answered escalation continues the card** rather than
  escalating it. The owner's marker carries no dispatch id, and `ARCHITECTURE.md`, "An answered
  escalation", orders such a ruling before the answer. The owner's column already did this. It still
  merges nothing.

## The tests added, and the defect each catches

`G` is `test/gate-check.test.mjs`; every other test is in `test/owner-stop.test.mjs`, named by the
words after "owner stop". "Base" is its `proof:diff` outcome at merge base `8d9a0d54`; each passes at
the head.

| Test | Defect only it catches, of the added tests and its file's | Base | Receipt |
|---|---|---|---|
| gate rule | the rule admits, or names the wrong reason, on some marker state of a row, S2's and S9's included | fails | M1 |
| `G` gate check | the check hands the rule only the panel's markers, so it posts `admitted` | fails | M3, K6 |
| rows S1, S2 and S9 | Review hears an owner's marker from an earlier head or acceptance | passes | M1, M2, K5 |
| rows S1 and S2, agent revising | a sound owner marker is handed to the maker as a ruling | passes | M1, M2, K4 |
| row S3 | a critical owner verdict waits for an owed judge | fails | M1, M2 |
| rows S3a, S4, S4a | spent rounds, or an answered critical, keep the owner's verdict from its maker | fails | M1, M2 |
| row S5 | the maker is not given the owner's verdict beside the agent's | fails | M1, M2 |
| row S5a | an owner's revision lifts the agent judges' round bound | passes | M1, M2, K1 |
| rows S5b, S7 | an owner's insufficient coverage is not returned to the author | fails | M1, M2 |
| row S6 | an owner's revision continues the card ahead of an owed judge | passes | M1, M2, K2 |
| row S8 | the waiting card does not name why the marker cannot be read | fails | M1, M2 |
| merge turn | the read at a merge's turn misses a newer owner verdict | fails | M1, M2 |
| owner-judged kind | Review hears the owner's marker for a kind that names the owner | passes | M1, M2, K3 |

**Facts the survivors change.** M1 changes the order of the gate's refusals, and M2 the order of the
rulings in a maker's prompt. No behaviour of the card fixes either. M1 reaches the gate rule test and M2
the S5 and agent-revising prompts. The other engine tests read neither fact, and no other fact they
read is free of a behaviour the card, a requirement or their titles name. M3 reads none either: the
gate check test sees one refusal, so no order.

## Receipts

`npm run mutation:receipt`, each at head `f745d213`, where both test files equal the pull request's.
Each ran green unmutated and restored its source. `J` is `src/workflow/judges.mjs`. Every `killed` was
an `AssertionError` in the named test.

| Id | Source: anchor (count 1) → replacement | Test run | Tests run | Status |
|---|---|---|---|---|
| M1 | `gate.mjs`: `[...judges, ...unasked]` → `[...unasked, ...judges]` | `owner-stop`, whole file | 12 | survived |
| M2 | `J`: `[...revising, ...(ownerState === 'revision' ? [OWNER] : [])]` → the two spreads swapped | `owner-stop`, whole file | 12 | survived |
| M3 | as M1 | `G`, pattern `owner stop` | 1 | survived |
| K1 | `J`: `revising.length > 0 && spent >= bound` → the same `&& ownerState !== 'revision'` | pattern `row S5a` | 1 | killed |
| K2 | `J`: `states.includes('owed') && (returning` → `ownerState !== 'revision' && ` before it | pattern `row S6` | 1 | killed |
| K3 | `J`: `card.forge.stage === 'review' && !namesOwner(panel)` → `card.forge.stage === 'review'` | pattern `owner-judged kind` | 1 | killed |
| K4 | `J`: `ownerState === 'revision' ? [OWNER] : []` → `ownerState !== undefined ? [OWNER] : []` | pattern `agent needing revision` | 1 | killed |
| K5 | `J`: `governing.get(OWNER) : undefined` → the first owner marker `readMarkers` lists at any head | pattern `rows S1, S2 and S9` | 1 | killed |
| K6 | `scripts/gate-check.mjs`: `gateAnswer({ comments, ...round` → comments filtered to the panel's roles | `G`, pattern `owner stop` | 1 | killed |

| P1 | `J`: `...(toSound === undefined ? {} : { toSound }),` → the same, dropping it where `role === OWNER` | pattern `row S5:` | 1 | killed |
| P2 | `J`: `marker is ${why}` → `marker: ${why}` | pattern `row S8` | 1 | survived |

`proof:diff` ran on both test files at `f745d213`, the gate check's with `--timeout 900` after the
default bound stopped its base run. The "Base" column is from those two reports.

## The ruling at `cb63d5c5`

The reviewer named two test faults. Both are fixed in the two test files.

- **A shared value hid which caller supplied it.** The owner's marker and the agent's gave one
  correction, so row S5 passed with the owner's left out. The owner's now has its own, and each ruling
  a maker is handed is checked against its own role's. P1 is the reviewer's probe, which survived then.
- **An assertion fixed wording that nothing else fixes.** Row S8 required "the owner's marker is". It
  now asserts the facts: who acts next, the pull request, its head and the fault. P2 is the reviewer's
  probe, which was killed then. The same fault in the gate rule's and the gate check's reasons, and in
  the escalation and return comments' prose, is loosened to facts as well.

The reviewer's two searches, rerun at `f745d213`:

- `rg -n 'TO_SOUND|assertContinued|to make it sound' test/owner-stop.test.mjs`. Lines 25, 34 and 35:
  the agent's correction. Lines 27, 53, 193 and 278: the owner's own. Line 157: `assertContinued`,
  whose line 162 picks the correction by role. Lines 178, 205 and 213: its callers. Line 178 hands the
  agent's ruling alone, and 205 the owner's alone. Only line 213, row S5, hands both, and it is fixed.
- `rg -n --glob '*.mjs' "new RegExp.*owner's marker.*which" test`: no hits.

## Runs

- `npm run test:host` over `config-pin-readers`, `escalation-loop-host`, `escalation-once-host`,
  `loop-host`, `loop-pull-host`, `once-host`, `judge-dispatch-host`, `merge-activity-host`,
  `card-workflow-host`, `dispatch-activities-host`, `activities-host` and `workflow-files`: 228 passed,
  0 failed, 0 skipped. Run again at `f745d213`, with the same result. The rest of the host tier is left
  to CI.
- The pre-commit hook ran the deterministic tier on each commit that landed.
- **A failed push, not yet filed.** The first push at `4c9c4832` failed the pre-push run: 8,829 passed
  and 2 failed. A second push of the same commit passed. The one-minute load average was 11, and the
  fifteen-minute one 19, soon after the failure. Neither test is one this change edits:
  - `test/once.test.mjs`, "beside an architect whose start event is refused": one case passed its
    60,000 ms bound, and one printed `architect exited 0` where it expects the refusal, after a
    refused 300,000 ms timer arm.
  - `test/role-dispatch.test.mjs`, "a Codex role and a provisioning step leave the configuration home
    alone": `SIGN_STOPPED`, the process-table read having timed out after 5,000 ms.

  `D33` rule 5 gives each a card of its own. The session could not list issues to look for one already
  filed, so it filed none.
- The first run of the suite also found two new tests starting stand-in executables, which the
  deterministic tier refuses, and a source line `test/network-boundary.test.mjs` holds by text. All
  were this change's own, and are fixed.
- No baseline run preceded the work, though `AGENTS.md`, "Before you start", asks for one.
- The maker's untracked scratch files are left in `.claude-tmp/`: removing them needed an approval an
  unattended session cannot get.
