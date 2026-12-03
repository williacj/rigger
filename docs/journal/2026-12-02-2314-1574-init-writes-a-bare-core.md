ABOUTME: Records card 1574 proposing the R-INIT group and the README delta that make `rigger init` write a bare core by default, with the engineering roles and skills behind `--starter engineering`.

# `rigger init` writes a bare core, and `--starter engineering` adds the rest

The acceptance is [card 1574](https://github.com/williacj/rigger/issues/1574). The owner's ruling
on the core's contents is
[1574#7366743074](https://github.com/williacj/rigger/issues/1574#issuecomment-7366743074). Worked
at `origin/main` `d85cbccc90c9fe9f5302a03b3ddcbce56f8f6a17`.

**This delta is a proposal.** Its rows and its `README.md` lines bind only once the owner's sound
marker is written on its pull request and that pull request merges (`D35` rule 4).

## Ids allocated, and what was checked first

The rows take `R-INIT-1` to `R-INIT-15`, in a new group. Before allocating them I read:

- `docs/spec/requirements.md` and `docs/spec/requirements-retired.md`: no `R-INIT` id, live or
  retired.
- The open pull requests on 2026-12-02: none adds an `R-INIT` id.
- The sibling branches `rigger-1575` and `rigger-1576`, neither pushed then. `rigger-1575`'s
  worktree changes no requirement. `rigger-1576`'s, uncommitted, adds `R-GATE-10` to `R-GATE-27`
  and no `R-INIT` id.

## The group, and why

Every row takes `R-INIT`, "what `rigger init` writes". Each row states what one verb leaves in a
consumer's repository. No existing group has that subject:

- `R-SAFE` holds where role prompts live (`R-SAFE-6`), not which ones `init` writes.
- `R-OPTION` holds that an unconfigured capability is a tested state, not what the starter
  config configures.
- `R-WORK-42` and `R-ESCALATE-27` cite `init`'s settings as a premise, and say nothing of what
  `init` writes.

## What the core holds

| Asset | In the core | Why |
|---|---|---|
| `.claude/settings.json` | yes | The owner's ruling names it. The Claude Code adapter carries its hook and its allow rules into a session, and without it a session has neither |
| `.claude/hooks/refuse-reserved-git-commands.mjs` | yes | The owner's ruling names it. The settings run it on every shell command |
| `.githooks/pre-push` | yes | The owner's ruling names it |
| `.codex/config.toml` | yes | The owner's ruling names it. Without it the Codex adapter writes an empty one, so a Codex session runs under Codex's defaults rather than the template's `workspace-write` sandbox with network access |
| the example kind's maker's and judge's agent files | yes | The owner's ruling names one maker and one judge. The Codex adapter refuses an agent file it cannot read (`agent-unreadable`) |

## The core's `.claude/settings.json` keeps the template's allow list

It drops no entry. `Bash(npm test:*)`, `Bash(npm run:*)` and `Bash(sw_vers:*)` stay, though the
core's example kind runs none of them. One settings file serves both starters, and `R-INIT-12`
has `init` leave a file already there as it was. An entry the core dropped would therefore be
missing for an engineer that `--starter engineering` adds later. An entry the core keeps and
never uses costs a permission nothing exercises.

## `R-WORK-42` and `R-ESCALATE-27` hold unamended

Both bind "under the settings `rigger init` gives a consumer". A maker commits, pushes and opens
its pull request through the allow rules `Bash(git commit:*)`, `Bash(git push:*)` and
`Bash(gh pr create:*)` in `.claude/settings.json`. On Codex it needs the sandbox and network
`.codex/config.toml` gives. `R-INIT-2` puts both files in the core, and `R-INIT-9` keeps them under
`--starter engineering`. So the core holds every file the two rows need, and the owner's ruling
keeps them as they stand.

## `R-SAFE-6` holds unchanged

`R-SAFE-6` says the role prompts, skills and hooks a consumer uses live in its repository, and
Rigger reads none from its own package at run time. A starter changes which of them `init` forks,
never where they live or who reads them. A skill the core does not fork is one the consumer does
not use, so nothing reads it from the package either.

## What the structure card changes, for the architect

- "Extension points", the **Where provider assets live** row: `init` forks a template only where
  the starter it is given includes it.
- "Extension points", the **Role skills** row: the core forks no skill, so a role in the core
  names none.
- "Extension points", the **Forge adapter** row: the gate's workflow is in every starter, still
  only where the package records a commit.
- "Extension points", the provider adapter paragraph below the table, which says the adapter
  holds where `init` forks its templates.
- "Triggers", "Supervising `run`", **What `init` does**: `init` forks the directories a starter
  names, not every directory with an asset destination. The launchd template stays out of every
  starter (`R-INIT-15`).
- "The gate", "What the owner provisions": its sentence that `init` forks only the workflow
  stands, and holds for each starter.
- A new structural choice: where a starter's contents are declared, and which layer reads the
  `--starter` argument. The engine's CLI entry (`src/cli/`) holds `init` today.

## What a test claiming each row asserts

Each is claimed by the change card cut from this proposal (`D17` rule 6.1).

| Id | A test asserts |
|---|---|
| `R-INIT-1` | `init` with no starter, and `init --starter engineering`, each into an empty repository, write a `rigger.config.mjs`, and the two differ |
| `R-INIT-2` | after `init` with no starter into an empty repository, each of the six paths, and the agent file each declared role names, exists |
| `R-INIT-3` | from a package recording a commit, `init` writes the gate's workflow; from one recording none, it writes none and its output names why |
| `R-INIT-4` | the config `init` writes with no starter declares one key under `kinds` |
| `R-INIT-5` | that config declares two roles, one its kind's `maker` and one among its `judges` |
| `R-INIT-6` | in a repository holding only what `init` wrote, every provisioning step that config declares required exits 0, or it declares none |
| `R-INIT-7` | after `init` with no starter into an empty repository, every agent file present belongs to the maker or a judge of the one kind |
| `R-INIT-8` | after `init` with no starter into an empty repository, no skill `init --starter engineering` writes is present |
| `R-INIT-9` | after `init --starter engineering` into an empty repository, each file `R-INIT-2` names, with its own config, each declared role's agent file and each skill the package ships exist |
| `R-INIT-10` | the config `init --starter engineering` writes declares exactly `engineer`, `reviewer`, `pm`, `architect` and `spikeEngineer` |
| `R-INIT-11` | for each starter and none, every role the written config declares has its `agent` path present |
| `R-INIT-12` | a file placed at a path `init` writes, with or without a starter, keeps its bytes, and `init`'s output names it |
| `R-INIT-13` | after `init` with no starter, `init --starter engineering` writes the absent engineering files, and its output names the five roles the config does not declare |
| `R-INIT-14` | `init --starter nonsense` leaves the repository's tree unchanged and its output names `nonsense` |
| `R-INIT-15` | after `init` with each starter and none, no path outside the repository changed, and no launchd plist is present |

## The test matrix falls outside "Lands in"

The matrix holds one row per requirement, so the fifteen rows make it stale. A stale matrix reds
the deterministic suite (`test/build-test-matrix.test.mjs`, "the committed matrix holds the ids the
register holds"), so the pre-commit hook refuses the rows without it. CI's `check (26)`, which
`main` requires, also runs `npm run matrix:check`. Earlier spec cards adding rows, such as #1426
and #1506, named `docs/derived/test-matrix.md` in their scope; this card's does not. The commit
carrying the rows therefore carries `npm run matrix`'s output too, fifteen `nothing yet` rows and
nothing else. Only the card's author can add the path to "Lands in".
