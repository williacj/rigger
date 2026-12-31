<!-- ABOUTME: Card 1802's journal: answering the ruling at 5010314b that items 8, 9, 11 and 12 were unproven through the card workflow, with the tests added, their receipts and the search. -->

# #1802 — the repeat and restart proofs through the card workflow

Route, as before: branch `rigger-1802`, the topic rule `rigger-{number}` in `rigger.config.mjs`;
kind `change`; maker `engineer` (claude); judges `reviewer` and `architect` (codex).

## The ruling answered

The reviewer at `5010314b` found items 8, 9, 11 and 12 proven on the older loop alone. No source
changed. Four tests in `test/card-workflow-host.test.mjs` now work each sequence, for both causes,
through the engine's loop over the production claims, real workers and the dev server.

| Test | Item | Defect it catches |
|---|---|---|
| E11 | 8 | A clock-held engine does not take the card again after a `card-<n>` run's role handled its cause, or routes it twice. |
| E12 | 9 | The next start leaves the card out, starts from the wrong head, or does not see the routing a run recorded. |
| E13 | 11 | A start that finds the stopped `card-<n>` run open dispatches the role again. |
| E14 | 12 | The refusal a run recorded does not reach the next start's pull, or changes the category or reason. |

Supporting changes, all under `test/`:

- `workers-process.mjs` takes `refusesWrite`, and its role answer passes `facts` through, as
  `src/execution/role.mjs` does, so `dispatch.start` records the head and acceptance.
- `holdingRun` moved from `judge-dispatch.test.mjs` to `loop-clock.mjs`, so both files use one.
- E13 stops the engine while the role's dispatch is being prepared: the routing comment is posted
  and the role has not ended.

## `proof:diff`, `test/card-workflow-host.test.mjs`

Base `d2efe5bb`, head `f939cee7`, `--timeout 3000`. Head: exit 0, 98 tests. Base: exit 1, 98.

- Each of the two subtests of E11, E12, E13 and E14: base `fail`, head `pass`, `proves`.
- The four parent rows: `no verdict at the base`, `subtestsFailed: '2 subtests failed'`.
- A first run at `--timeout 1500` reached no verdict at the base, E13 waiting for a role never
  dispatched there. E13 now fails by assertion where its run closes first.

## Mutation receipts

Each at head `f939cee7`, source `src/workflow/escalation.mjs`, test
`test/card-workflow-host.test.mjs`, anchor count 1. Counts and exits are original, mutant,
restored.

| Anchor → replacement | Pattern | Status | Counts | Exits |
|---|---|---|---|---|
| `return routedBefore(comments) ? OWNER : configured;` → `return OWNER;` | `E11\|E12\|E14` | killed | 9, 9, 9 | 0, 1, 0 |
| `(comments) => comments.some(` → `(comments) => !comments && comments.some(`, on `routedBefore` | `E12\|E13` | killed | 6, 6, 6 | 0, 1, 0 |
| `'Rigger gave this reason:'` → `'Rigger gave the reason:'` | `E11\|E12\|E13\|E14` | survived | 12, 12, 12 | 0, 0, 0 |

Assertions that failed, each for both causes:

- First receipt: E11 `the role ran 1 times in all`; E12 `the premise: the role ran`; E14
  `the run failed at the refused comment`.
- Second receipt: E12 and E13 `the next ambiguity goes to the owner`, `'pm' !== 'owner'`.

The third receipt's changed fact is the routing comment's second line, which no card, requirement
or test title fixes. E13 and E14 read that comment's body from the fake forge. E11 and E12 make no
read of a fact the replacement changes.

## The search for the fault class

Class: a sequence proven on one of the two paths that work a card.
`grep -n "proves R-ESCALATE-37\|proves R-ESCALATE-38"` over the card's test files, and each
acceptance item read against the hits. Hits, as `file:line` of the declaration:

- Older loop: `judge-dispatch.test.mjs` 2130, 2154, 2179, 2201, 2219, 2234, 2275, 2298;
  `escalation-once-host.test.mjs` 107; `escalation-loop-host.test.mjs` 99.
- Card workflow: `card-workflow-host.test.mjs` 1802 (E9, E10), 1890, 1911, 1939, 1969 (E11–E14).
- Neither path, L2 or the claim alone: `escalation-role.test.mjs` 393;
  `escalation-route.test.mjs` 278, 320; `claims.test.mjs` 440.

Items 8, 9, 11 and 12 were instances and are closed by E11–E14. Items 1 and 2 have E9 and E10.
Items 5, 6, 10 and 13 have no card-workflow test of their own for every case they name, and are not
treated as instances: what they assert is made by L2's `escalationRoleInstruction` and
`roleSettled`, which both paths call, and each judge at `5010314b` ruled them met.
