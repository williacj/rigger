ABOUTME: Records card 1584 placing `init`'s starters in ARCHITECTURE.md: where the core and each starter are declared, where each starter config is held, and which layer reads `--starter`.

# `ARCHITECTURE.md` places `init`'s starters

The acceptance is [card 1584](https://github.com/williacj/rigger/issues/1584). Worked at
`origin/main` `778213ee`. The handoff it carries out is the "What the structure card changes, for
the architect" list in `docs/journal/2026-12-02-2314-1574-init-writes-a-bare-core.md`, plus the
systemd unit's **What `init` does** passage, which landed after that list was written.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`docs/spec/decisions.md`, preamble). The architect proposes
it (`D18` rule 1) and does not ratify it.

## What the delta places

- **"Extension points" rows.** **Where provider assets live** keeps its destination rule, and two
  continuation rows give the two cases in which `init` forks a template: the starter it is given
  includes it, or the core includes it where it is given none. **Role skills** says the core forks
  no skill. **Forge adapter** says the gate's workflow is in the core and every starter, and refers
  to `R-INIT-3` for the condition under which `init` forks it.
- **The provider adapter paragraph.** It says which of Claude Code's and Codex's templates the core
  and the `engineering` starter each fork.
- **A new subsection, "The starters `init` writes",** at the end of "Extension points". It holds
  where the sets are declared, where each starter config is held, who reads `--starter`, when and
  how `init` reads the config already there, and what would reverse each choice.
- **"Supervising `run`".** The launchd **What `init` does** passage drops "every directory with an
  asset destination" for the declared set. Both supervisors' passages say no starter and not the
  core includes their template (`R-INIT-15`).
- **"What the owner provisions".** One sentence: `init` forks the workflow and no forge setting,
  whichever starter it is given. Nothing else in that section changed, so the sibling card's edits
  there merge mechanically.

No decision file is added. Each choice is stated in `ARCHITECTURE.md` with what would reverse it,
as "How a clock trigger fires" states its own, so no `D#` is allocated and `doc-references.json`
is unchanged.

## Each structural choice, and what would reverse it

| Choice | Why | What would reverse it |
|---|---|---|
| `src/cli/init.mjs` declares the core and each starter, one entry each | `init` already holds which template directories it forks and which it leaves out, as `HOST_TEMPLATES` and `FORGE_TEMPLATES` in that file. The starters are Rigger's, fixed, and no consumer declares one, so they are no extension point | A starter a consumer declares itself, which would make starters an extension point read from the consumer's repository |
| An entry names template files and directories under `templates/`, all drawn from one tree | A tree per starter would copy the settings, the hook, the pre-push hook, the Codex config and the workflow into each, against "Never copy-paste" | Two entries needing different contents at one path other than the starter config |
| One whole config file per entry | Two configs are under the Rule of Three, so extracting their shared keys is not yet earned | A third entry |
| An entry names its agent files beside its config's roles, rather than deriving them from the config | `init` does not import its own template today, and deriving them would add that read for one list. A test claiming `R-INIT-11` holds the two together | That test finding the two drifted |
| The core's config at `templates/core.config.mjs`; the `engineering` config stays at `templates/rigger.config.mjs` | Twenty-one test modules import or name `templates/rigger.config.mjs` as an engineering-shaped fixture, on 22 lines. That is `git grep -F 'templates/rigger.config.mjs' 778213ee -- 'test/*.mjs' 'test/**/*.mjs'`, with `-l` and with `-n`. Three more matches under `test/` are captured board and comment JSON, which a move leaves meaning what they meant. Moving it changes no behaviour and costs each of the 21 modules an edit | A second starter offered, which would hold every starter config under one directory by its starter's name |
| The CLI reads `--starter`: `init`, in `src/cli/init.mjs` | Boundary rule 4 already makes each verb the entry point for its own arguments, and `init` reads nothing else that names a starter | A starter chosen by anything but `init`'s arguments, such as a key in an existing config |
| In `R-INIT-13`'s case, `--starter engineering` over the core, `init` reads the config already there through `consumerConfig` | Boundary rule 4 makes `consumerConfig` the one import of the consumer's code, and it follows a config pin as `D38` rules 1 to 3 state, so the roles compared are the config in force's. The delta decides nothing over a config a person wrote, which `R-INIT-13` leaves open | Nothing new: this applies boundary rule 4 and `D38` and makes no choice of its own |

The card asks for "the layer" that reads `--starter` and holds the declaration. The CLI is none of
the eight layers, though "The layers" names no other home for a verb's arguments and "Budgets" gives
it a row. The delta says so rather than placing the read in a layer that would have to reach up to
the CLI.

## The change cards the delta implies

This is the architect's ruling on the decomposition (`D18` rule 5). Each card claims its rows by
the test table in the 1574 entry.

1. **`init` forks by starter.** The CLI and L4's templates. It lands in:
   - `src/cli/init.mjs`, which declares the core's and the `engineering` starter's entries, reads
     and refuses `--starter`, forks by entry, and names the roles `R-INIT-13` asks for;
   - `templates/core.config.mjs`, the core's starter config;
   - the core's maker's and judge's agent files under `templates/claude/agents/`, naming no skill;
   - `doc-references.json`, for the two new agent templates, as it names the five there today;
   - `test/init.test.mjs` and any new test file claiming `R-INIT-1` to `R-INIT-15`;
   - `docs/derived/test-matrix.md`, regenerated by `npm run matrix` in the commit that adds those
     claims, because a test declaring a requirement makes the committed matrix stale (`D8`).

   The config move and the code cannot be split, because `init` reads the config path its entry
   names. So it is one card.
2. **`rigger --help` and the guide name the starter.** The CLI and the documentation. It lands in
   `src/cli/verbs.mjs`'s `init` line, `test/cli.test.mjs` where it holds that line, and
   `docs/guide.md`'s Setup step 2. It follows card 1, so the help names a flag that exists.

## Requirement rows

The delta implies no requirement row that `R-INIT-1` to `R-INIT-15` do not hold. Three gaps in
what the rows say came up while placing the read. None blocks this card, and all are the PM's:

- **`--starter` given with no name, or given twice.** No row says what `init` does. `R-INIT-14`
  covers only a name `init` does not offer.
- **A config already there that `consumerConfig` refuses.** `R-INIT-13` has `init` name the roles
  that config lacks, and says nothing of a config that does not import or does not validate.
- **Which configs count as the core's.** `R-INIT-13` binds where an earlier `init` wrote the core.
  `init` keeps no record of what it wrote, as `src/cli/init.mjs` states above `init`, so it cannot
  tell that config from one a person wrote. No row says whether `--starter engineering` names
  missing roles over a config written by hand. "The starters `init` writes" says that it leaves
  this case open, so the PM's row decides it.

## Round 1

The round-1 reviewer verdict on #1626 found four things, each now changed:

- Card 1's paths lacked the generated test matrix, which its new claims make stale.
- The config read applied to plain `init` too, wider than `R-INIT-13`. It is now bound to that row's
  case and to the config in force under `D38`.
- The fixture count counted captured JSON. It now counts the test modules alone.
- The **Where provider assets live** row joined the starter cases with the destination rule in one
  sentence, and the **Forge adapter** row restated `R-INIT-3`'s condition.

## Checks

Run at the head of this branch: `npm run lint:spec-style`, `npm run check:references`, `npm run
check:ids`, `npm run preflight -- 1584` and `npm test`. Their exit statuses are in the pull
request body.
