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
| The key reaches `gh` on standard input alone | "Boundary rules", rule 2; "L0's call events" | none while L0 records a killed process by its command line |
| `setup-gate` and `doctor`'s gate line read through one module, `repositoryReads` in `src/substrate/forge/read.mjs`, and the verb judges a conflict with `doctor`'s functions in `src/cli/doctor.mjs` | "What the owner provisions" | a conflict test that must differ from the gate line's, which `### R-GATE-29 — Conflicts with the gate` rules out today |
| The read side gains a read of the repository's own rulesets, active or not | "Boundary rules", rule 2 | none: the effective rules hold only active rulesets, and `R-GATE-14` makes an inactive one of the verb's active |
| The verb knows its own ruleset and event policy by a name it fixes | "What the owner provisions" | the forge answering which tool or App wrote a ruleset or a policy |
| L1's `dispatch` sets `RIGGER_DISPATCH` in every dispatch's environment, and one function in `src/execution/run.mjs` answers whether an environment carries it | "Signs of an earlier dispatch's process" | a run of `setup-gate` by a descendant of a dispatch that the verb did not refuse |
| The settings-write side counts against L0's row, the verb against the CLI and config row, the variable against L1's | "Budgets" | a ratified re-split of the rows |

I rejected walking the verb's ancestry against L1's record for descent. The record lives in the
state directory of the engine that dispatched. A process run from a dispatch's workspace names that
workspace's `.rigger/`, not the engine's, so the walk misses the case `R-GATE-22` exists for. An
ancestor that exited also breaks the walk.

**Assumption to falsify.** Each shipped provider's CLI passes `RIGGER_DISPATCH` to the commands its
agent runs. A host run of `setup-gate` through either adapter that does not see it falsifies the
assumption. The verb's change card's host test is the place that run belongs.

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
| 1. The settings-write side and its runner, standard input through `throughL0`, and the read of the repository's own rulesets | L0 | `src/substrate/forge/settings-write.mjs`, `src/substrate/forge/runners.mjs`, `src/substrate/forge/read.mjs`, `test/` |
| 2. `RIGGER_DISPATCH` set at `dispatch`, and the function that answers whether an environment carries it | L1 | `src/execution/run.mjs`, `test/` |
| 3. The `setup-gate` verb, its help line, the `README.md` line #1576's journal pins, and the export of `doctor`'s judging functions | the CLI | `src/cli/setup-gate.mjs`, `src/cli/verbs.mjs`, `src/cli/doctor.mjs`, `README.md`, `test/` |

Card 3 changes `README.md`, an authored document in "What binds", so it needs the owner's marker.
No path the cards touch is one `AGENTS.md`'s "Self-hosting" lists as needing it, so a maker may be
dispatched for each.

**Budget headroom, measured.** `npm run budget:package` at `778213ee` counts 10,362 production lines
against 12,000. Summed by directory from its output, `src/substrate/` holds 3,243 against L0's row
of 3,370, and `src/cli/` with `src/config/` holds 2,300 against 2,370. Cards 1 and 3 will likely
overrun those rows, which "Budgets" makes a review finding rather than a build failure. Whichever
card overruns first should carry a proposed re-split of the rows.

## Requirement rows the delta implies

The delta implies two bounds that `R-GATE-10` to `R-GATE-37` do not hold. Both are the PM's to
propose.

- **`R-GATE-22` has no bound for a descendant whose environment was replaced.** Such a process does
  not carry the variable, and the verb runs. A scope table under `R-GATE-22` would mark it in or out.
- **`R-GATE-27` and `R-GATE-28` have no bound for a ruleset or a policy a person gave the verb's
  name.** The verb takes it as its own, and may change it. A scope row would mark that case.

## What it costs

- The forge adapter gains a side that holds the App's key in memory, if only for one request.
- The CLI keeps GitHub-specific judgments, rulesets and event policies, as `doctor` already does.
  A second forge then changes the CLI too, against the Forge adapter row's aim.
- Every dispatch's environment carries one more variable.

## Left as found

"Failure model" says of `resume` that "The CLI never reaches a write side itself". It is scoped to
`resume` by its paragraph, and `setup-board` and `verdict` already reach a write side, so the delta
leaves it alone.
