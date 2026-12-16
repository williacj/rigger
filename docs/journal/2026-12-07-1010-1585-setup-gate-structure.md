ABOUTME: Records how card 1585 placed `rigger setup-gate` in ARCHITECTURE.md: the choices, what reverses each, the decisions it touches, and the change cards it implies.

# Placing `rigger setup-gate`

Card 1585 asks `ARCHITECTURE.md` to place the verb `R-GATE-10` to `R-GATE-37` describe: the forge
side that writes the gate's settings, its reads, key-free telemetry, the CLI's descent check and
the budget each counts against. Read at `origin/main` `778213ee`. Done means every acceptance item
met at the head and the deterministic suite green.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`D37` rules 4 and 7).

## The structural choices, and what reverses each

Every choice below is stated in `ARCHITECTURE.md` itself. None needed a new decision file,
because each is a placement inside one section, with its reversal beside it.

| Choice | Where it is stated | What would reverse it |
|---|---|---|
| A fifth forge side, the settings-write side, in `src/substrate/forge/settings-write.mjs`, rather than widening the schema-write or repository-write side | "Boundary rules", rule 2 | a second verb or a layer needing one of these writes, which would make the side's reach a question again |
| Only the `setup-gate` verb reaches it, and no layer imports it | "Boundary rules", rule 2; "The layer map" | a requirement that the engine write a gate setting during a run |
| The side admits no removal of a ruleset or an event policy, and no write of classic branch protection | "Boundary rules", rule 2 | a row having the verb remove or replace one, which no live row does |
| Every environment request carries `can_admins_bypass` false | "Boundary rules", rule 2 | a measurement that a `PUT` omitting the field keeps it; #1573's journal says that was not measured |
| How the side's requests set `gate`'s deployment-branch policy mode is left to the L0 card, within `R-GATE-37`; the delta fixes no request order for it | "Boundary rules", rule 2 | nothing to reverse: no choice is made |
| The key reaches `gh` on standard input alone | "Boundary rules", rule 2; "L0's call events" | none while L0 records a killed process by its command line |
| `setup-gate` and `doctor`'s gate line read through one module, `repositoryReads` in `src/substrate/forge/read.mjs` | "What the owner provisions" | a read one of them needs that the other must not make |
| The two share the reads, `covers` and the event test, and each draws its own conclusion: `doctor` its gate line, the verb its conflict test in `src/cli/setup-gate.mjs`, following `### R-GATE-29 — Conflicts with the gate` | "What the owner provisions" | the two conclusions coming to agree, which would let one function serve both |
| The read side gains a read of the repository's own rulesets, active or not | "Boundary rules", rule 2 | none: the effective rules hold only active rulesets, and `R-GATE-14` makes an inactive one of the verb's active |
| The read side gains a read of each status-check rule on a branch with its source, and the verb finds conflicts through it, never through `readEffectiveRules` | "Boundary rules", rule 2; "What the owner provisions" | the forge ceasing to answer a rule's ruleset id and source type |
| A ruleset or policy is the verb's own only where a `settings.created` event in the stream names its id; one holding the verb's name with no such event is refused | "What the owner provisions"; "L0's call events" | the forge answering which tool or App wrote a ruleset or a policy |
| The verb creates no ruleset where a ruleset of the repository's own, active or not, already requires "rigger/gate" and no `settings.created` event names it, and refuses instead | "What the owner provisions" | the forge answering which tool or App wrote a ruleset |
| Descent is two tests in L1, `src/execution/run.mjs`: the `RIGGER_DISPATCH` variable `dispatch` sets, and the verb's ancestry walked against the record of each working tree git lists for the repository | "Signs of an earlier dispatch's process" | a run of `setup-gate` by a descendant `### R-STATE-29 — A dispatch's descendants` puts in scope, that the verb did not refuse |
| The settings-write side counts against L0's row, the verb against the CLI and config row, the descent tests against L1's | "Budgets" | a ratified re-split of the rows |

**Measured: a branch's rules carry their source.** `gh api repos/<this repository>/rules/branches/main`
on 2026-12-07 answered each of its four rules with `ruleset_id` and `ruleset_source_type`
(`Repository`) beside `type`. That is the field the source-keeping read rests on. An inherited
ruleset's answer was not measured, because this repository inherits none.

In round 1 I rejected the ancestry walk, arguing that a workspace cannot name the engine's state
directory. That was wrong. Every workspace L1 makes is a linked worktree of the repository the
engine works (`src/execution/workspace.mjs`, `makeWorkspace`), so `git worktree list` from it
names the engine's checkout. The walk now stands beside the variable, because the reviewer's
round-1 finding 5 showed the variable alone misses a descendant in the first in-scope row of
`### R-STATE-29 — A dispatch's descendants` whose environment was replaced.

**Assumption to falsify.** Each shipped provider's CLI passes `RIGGER_DISPATCH` to the commands its
agent runs. A host run of `setup-gate` through either adapter that does not see it falsifies the
assumption. The L1 card's host test is where that run belongs. It also proves a descendant whose
environment was replaced, and that left its group after a read showed it, is refused.

## `D23` and `D37`

- **`D23`: no change in meaning.** Rule 3 says the ruleset does not stop a token that can rewrite
  the repository's settings. The settings-write side is one more writer with the owner's token.
  The descent check removes only Rigger's own route, as rule 2 treats the push hooks: an early
  check, not the boundary.
- **`D37`: no change in meaning.** Rule 3 bounds where the App's key is reachable on the forge:
  the mint and post steps of each posting job. The verb hands the key to the forge's secret and
  keeps no copy (`R-GATE-21`). That is the step the owner made by hand before, so the key reaches
  no new job. Rules 5 and 7 govern paths. This delta changes `ARCHITECTURE.md`, which needs the
  owner's marker, and places code under `src/`, the source of the next version.

## The change cards the delta implies

This is my ruling on the decomposition (`D18` rule 5). Cards 1 and 2 are independent of each other.
Card 3 depends on both.

| Card | Layer | Lands in |
|---|---|---|
| 1. The settings-write side and its runner, standard input through `throughL0`, the `settings.created` event, the read of the repository's own rulesets, and the read of a branch's rules with their sources | L0 | `src/substrate/forge/settings-write.mjs`, `src/substrate/forge/runners.mjs`, `src/substrate/forge/read.mjs`, `test/` |
| 2. `RIGGER_DISPATCH` set at `dispatch`, and the function that answers descent from the variable and from the records of the repository's working trees, against one whole-table read | L1 | `src/execution/run.mjs`, `test/` |
| 3. The `setup-gate` verb: its conflict test, its ownership check against `settings.created` events and its own name, its help line, the `README.md` line #1576's journal pins, and the export of `covers` and the event test from `doctor` | the CLI | `src/cli/setup-gate.mjs`, `src/cli/verbs.mjs`, `src/cli/doctor.mjs`, `README.md`, `test/` |

Card 3's tests carry `R-GATE-28`'s protection: a ruleset or policy holding the verb's name and no
`settings.created` event reads back unchanged, and so does an inherited ruleset pinning the
context to the same App as the verb's own. Card 2's host test proves descent for both shipped
providers.

Card 3 changes `README.md`, an authored document in "What binds", so it needs the owner's marker.
No path the cards touch is one `AGENTS.md`'s "Self-hosting" lists as needing it, so a maker may be
dispatched for each.

**Budget headroom, measured.** `npm run budget:package` at `778213ee` counts 10,362 production lines
against 12,000. Summed by directory from its output, `src/substrate/` holds 3,243 against L0's row
of 3,370, and `src/cli/` with `src/config/` holds 2,300 against 2,370. Cards 1 and 3 will likely
overrun those rows, which "Budgets" makes a review finding rather than a build failure. Whichever
card overruns first should carry a proposed re-split of the rows.

## Requirement rows the delta implies

The delta implies four bounds that `R-GATE-10` to `R-GATE-37` do not hold. All are the PM's to
propose, and none changes a live row.

- **`R-GATE-22` has no bound for a descendant that escapes both tests.** Each has its
  environment replaced, and then is one of these:
  - a process no record the verb reads names, nor any ancestor of it;
  - a process a read showed, whose write into the record failed and whose parent has exited, so
    only the engine's memory holds it. `### R-STATE-29 — A dispatch's descendants` puts it in
    scope in its first row, so the check falls short of the row as written;
  - a process run in a repository whose working trees hold no record of the dispatching engine.

  A scope table under `R-GATE-22` would mark those cases in or out. Round 2's reviewer found the
  second; I narrowed the claim to it rather than adding a third test.
- **The `R-GATE-10` states table has no row for a ruleset or policy holding the verb's name that
  no `settings.created` event names.** That covers a person's object given the name, a run from
  another checkout, and a run whose `settings.created` the sink refused or a crash lost. The verb
  refuses there, so `R-GATE-28` and `R-GATE-27` hold. The row "a run that ended partway" expects a
  later run to make the settings hold, which a lost event prevents. A row would mark the case.
- **The states table has no row for a ruleset of the repository's own requiring "rigger/gate"
  that no `settings.created` event names.** The verb refuses there, so a renamed ruleset it wrote
  from another checkout is never duplicated (`R-GATE-27`). The row "a ruleset or branch protection
  `rigger setup-gate` did not write, requiring "rigger/gate" and holding no such conflict" expects
  the verb to make its settings hold beside such a ruleset, which this refusal prevents for the
  repository's own rulesets. An event policy renamed the same way is still not caught: no
  structure here tells it from a person's policy, so a run from another checkout can write a
  second one. A row would mark both cases.
- **The states table has no row for an event stream the verb cannot read.** The verb refuses
  there, naming the stream.

## What it costs

- The forge adapter gains a side that holds the App's key in memory, if only for one request.
- The CLI keeps GitHub-specific judgments, rulesets and event policies, as `doctor` already does.
  A second forge then changes the CLI too, against the Forge adapter row's aim.
- Every dispatch's environment carries one more variable, and each run of `setup-gate` reads the
  process table and the records of the repository's working trees.
- A run from a checkout other than the one whose stream holds the verb's events refuses where an
  earlier run's ruleset or policy stands.

## Left as found

"Failure model" says of `resume` that "The CLI never reaches a write side itself". It is scoped to
`resume` by its paragraph, and `setup-board` and `verdict` already reach a write side, so the delta
leaves it alone.
