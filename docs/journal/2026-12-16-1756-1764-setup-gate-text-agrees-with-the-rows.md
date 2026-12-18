ABOUTME: Records how card 1764 brought ARCHITECTURE.md's existing rigger setup-gate text, and its
passages on init's starters, into line with the live rows: where each journal row landed, and the choices.

# `rigger setup-gate`'s text in `ARCHITECTURE.md`, against the live rows

Card 1764 takes up what #1646 and #1652 left to the architect. Read at `origin/main` `b3ff6b53`.
Done means every acceptance item met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

Both source journals cite ids withdrawn since: `R-GATE-70` and `R-GATE-77` are now `R-GATE-106`, and
`R-GATE-75` is now `R-GATE-92`. The passages named below are in `ARCHITECTURE.md`. "The evidence
list" is the list in "What the owner provisions" that follows "on this evidence". "The read order"
is the numbered list there under "Before its first write".

## Rows of #1646's journal, "Structural changes the rows need, for the architect"

| Row | The passage that carries it |
|---|---|
| a checkout holding nothing kept, never or lost | the evidence list, second bullet |
| a ruleset inherited from the organization or enterprise, holding the verb's name | the evidence list, fourth bullet, which refers to the table's rows citing `R-GATE-71` |
| a private repository holding a policy with the verb's name | the evidence list, fourth and last bullets |
| a private repository holding a policy the run can show it wrote, drifted | the evidence list, last bullet |
| the renamed ruleset in the out-of-scope row | the evidence list, fourth bullet, and the paragraph on an event never recorded |
| several refusals in one run (precedence rule 2) | the read order, step 7, for each policy's detail read on its own, and the paragraph after the read order beginning "A refusal past step 1". The rule is now number 3 of the order in `### R-GATE-106 — The states setup-gate meets` |
| a no-App-id run meeting a row citing `R-GATE-71` | none here: #1763 places the App's creation and the reads before the browser opens |
| a creation the forge accepted and the run could not keep | "L0's call events", which cites `R-GATE-92` for the creating run's report and exit; "What the owner provisions", the paragraph on an event never recorded, for a later run |
| the second table, read before the first write | the paragraph after the read order beginning "The verb then makes the ownership tests" |

## Rows of #1652's journal, "Rows that need a read before a write"

The read order puts each read below before the run's first write. Where the journal's "Before" is a
later write, that is earlier than the row needs.

| Row | The passage that carries it |
|---|---|
| `R-GATE-79`; the workflow not on the default branch | the read order, step 5 |
| `R-GATE-19` | the read order, step 5 |
| `R-GATE-37`; `R-GATE-14` | the read order, step 4: the default branch's name |
| `R-GATE-15`; a private repository, and a public one under an organization's policy | the read order, step 4: the visibility |
| `R-GATE-35`; an event policy holding a conflict | the read order, steps 4, 5 and 7, in the journal's order; the paragraph placing the conflict test, which refers to `### R-GATE-29 — Conflicts with the gate` for which policies conflict |
| `R-GATE-29`, `R-GATE-34`; a ruleset or branch protection holding a conflict | the read order, step 6 |
| `R-GATE-71`; the second states table | the read order, steps 3, 6 and 7 |
| `R-GATE-28`, `R-GATE-14`, `R-GATE-74`; its own ruleset, not holding what the run makes hold | the read order, step 3; the evidence list, third bullet |
| `R-GATE-28`, `R-GATE-15`, `R-GATE-74`; its own public policy, not holding what the run makes hold | the read order, step 3; the evidence list, third bullet |
| `R-GATE-23`; the refused-input rows | the read order, step 2 |
| `R-GATE-76`; its states rows | the read order, step 1; "Signs of an earlier dispatch's process" |
| `R-GATE-52`, `R-GATE-60`; `gate` holding both credentials | none here: its "Before" is asking the owner to confirm, which #1763 holds |
| `R-GATE-80`, `R-GATE-99`; the App-table refusals | none here: its "Before" is asking the owner to confirm, which #1763 holds |
| `R-GATE-90` | none here: #1763 holds it |
| `R-GATE-46` | none here: #1763 holds it |

## Sentences that cited a withdrawn id

| Cited | Now | What changed beside the id |
|---|---|---|
| `R-GATE-10` | `R-GATE-106` | the verb makes the settings hold, where the text had it write each one |
| `R-GATE-22`, the refusal | `R-GATE-76` | the verb refuses in the cases that heading marks in scope, not in every descendant. The list of escapes is gone, since that table holds them. The record test names live ancestors, and reads an entry whether or not it is marked `settled` |
| `R-GATE-22`, the agent's own `gh` | `R-GATE-76` | nothing |
| `R-INIT-1` | `R-INIT-22` | nothing |
| `R-INIT-9` | `R-INIT-22`, `R-INIT-24` | `init` writes the config only where the repository holds none |
| `R-INIT-13`, both sentences | `R-INIT-19`, `R-INIT-20`, `R-INIT-21` | the text left a config a person wrote undecided. The rows decide it, whatever wrote the config |

## The choices, and what would reverse each

- **One read order, ahead of the first write.** The rows fix only which read comes before which
  write. One list meets them all, and a run that will refuse then never stops unsure after a write.
  A read that only a write can make possible would reverse it.
- **Descent first, and alone.** The order in `### R-GATE-106 — The states setup-gate meets` has that
  row decide whatever else holds. A row having a descendant name other refusals would reverse it.
- **The verb, not `readEvents`, reads an absent stream as nothing kept.** `rigger plan` already does
  so for its own read (`src/cli/plan.mjs`). A caller count that makes the check worth one place would
  move it into L5's reader.
- **The settings-write side sorts each write's answer, and the verb acts on the sort.** What a status
  means is the forge's, which L0 holds. Stopping unsure is the verb's. A second write side needing
  the same sort would move it to a module the sides share.
- **Each event policy's detail read on its own.** `readEventPolicies` fails whole on one refused
  detail, so a run could not name a conflict in another policy it could read. `setup-gate` reads the
  list and each detail separately, and `readEventPolicies` composes the same reads for `doctor`. A
  forge read answering every policy's conditions in one request would reverse it.
- **`init` decides between `R-INIT-20` and `R-INIT-21` from the config validator's answer.**
  `consumerConfig` reads and does not validate. A `consumerConfig` that validated would reverse it.

**Assumption:** the settings-write side can read an HTTP status for each write it sends through `gh`.
Read in code, not measured: `src/substrate/forge/repository-write.mjs` already takes one from `gh`'s
output for a refused write. A write whose status `gh` does not show would be sorted as unconfirmed,
and falsifies the assumption.

`doc-references.json` is unchanged, since no reference here needs a new entry.
