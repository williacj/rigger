# Rigger

**Rigger is the engine that lets your AI agents deliver work you defined, to a standard you set,
while you do something else.** Agents pull cards from your board and do the work in isolation.
Different agents review it against a procedure you define, and nothing merges without their verdict.
A feature, writing a doc, website change or even deep analysis: the loop is the same.

[![CI](https://github.com/williacj/rigger/actions/workflows/ci.yml/badge.svg)](https://github.com/williacj/rigger/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Status: v0](https://img.shields.io/badge/Status-v0-blue.svg)](#status)

It decides which of your cards to work on next, keeps the agent that made a change from being the
agent that approves it, and recognizes the decisions that are not its to make. Everything else it
finishes on its own, or stops and says why.

It is not a kanban UI where a person reviews every diff, and it is not a methodology plugin that
improves one agent's session. It runs with nobody watching, and
the merge gate is enforced by a required check on the forge, not by a prompt.

## Table of contents

- [Background](#background)
- [How it works](#how-it-works)
- [A piece of work, start to finish](#a-piece-of-work-start-to-finish)
- [The guarantee](#the-guarantee)
- [Security](#security)
- [Status](#status)
- [Prerequisites](#prerequisites)
- [Install and usage](#install-and-usage)
- [Configuration](#configuration)
- [Support](#support)
- [Architecture](#architecture)
- [What Rigger learns](#what-rigger-learns)
- [Telemetry](#telemetry)
- [Contributing](#contributing)
- [Maintainers](#maintainers)
- [License](#license)

## Background

One agent can do one task, and do it well. Doing it a hundred times, unattended, to a standard that
holds up, is a different problem. Something has to choose the next piece of work, isolate each piece of work,
get it reviewed by someone other than its author, merge it only when the review is fresh, and know
when to stop and ask. Rigger is that something.

## How it works

| | |
|---|---|
| **You describe, Rigger decomposes** | Work arrives as cards: you write them, a clock trigger creates them, or an intake role breaks a larger need down into cards and puts them on the board. Every card runs the same loop from there. |
| **The board is the truth** | A GitHub Projects v2 board holds every card and its column. Rigger reads it, moves cards, and keeps no workflow state of its own. If it stops mid-card, the restart re-reads the board and picks the card up again; half-finished work never merges. |
| **Every card carries its acceptance** | Before any work starts, a card states what done means, as items a judge can test. The maker finishes against that acceptance, each judge rules on every item in it, and a card carrying none is not admitted. |
| **One worktree per card** | Each card gets an isolated git worktree and a deterministic branch. Agents never share a checkout, so multiple cards run at once on a host, with the local git operations that need serializing serialized. |
| **One maker, one or more judges** | One agent produces the work and opens a pull request. One or more different agents, each in its own dispatch, review it against the card's acceptance and your procedure, and write a verdict bound to the exact head SHA. A new commit stales it, and so does a revised acceptance. |
| **The gate is mechanical** | A required check on the forge refuses any merge into the default branch that lacks a verdict fresh for both the head commit and the card's current acceptance. No prompt can talk it out of that. |
| **Escalates only what you must decide** | Everything else Rigger finishes. When a card needs a decision only you can make, Rigger escalates it with the reason and the evidence, and nothing proceeds until you answer. Rigger's own documents call you the **owner**. |

## A piece of work, start to finish

![rigger once claims card #12 from board 3 and dispatches its maker; the maker exits 0 and opens no pull request, so Rigger escalates the card as ambiguous and once exits 1, naming its workspace](docs/demo.gif)

1. A piece of work starts as a **card**: an issue on your board. You write it, a clock trigger
   creates it, or an intake role breaks a larger need into several — ex. a product manager
   drafting requirements, judged by a designer and an architect, then by you. Whoever writes the
   card also writes its **acceptance** — what done means, as items a judge can test. Whatever its
   origin, it lands in **Ready**, in priority order.
2. Rigger claims it, creates a worktree on a branch derived from the card by a rule you set, and
   runs your
   provisioning steps. A step you marked required must succeed; an optional one that fails is
   logged, and the work proceeds.
3. The **maker** runs in that worktree, commits, and opens a pull request. The card moves to
   **Review**.
4. Each **judge** you configured for that kind of work runs in its own dispatch and reviews the
   pull request against the card's acceptance and your procedure. It posts its findings and writes
   a marker bound to the head SHA, holding its verdict and every acceptance item, met or unmet. A
   judge that finds the acceptance did not cover what the card asked returns the card to whoever
   wrote it, rather than rewriting the acceptance. Judges do not see each other's verdicts.
5. If any judge asks for changes, the maker revises and every judge reviews the new commit. That
   continues until every verdict is sound or the loop reaches its limit.
6. If you named yourself the last judge for this kind of work, you are asked now, and not before.
   When every verdict is sound and your CI is green, the gate admits the merge. The card moves to
   **Done**.
7. At any step, anything only you can decide is escalated to you with the reason and the evidence.
   The card moves to **Owner** and waits.

Every piece of work ends in one of three places: merged, escalated to you with the reason
attached, or back with whoever wrote the card, because its acceptance did not cover what the work
asked for.

## The guarantee

**The role that makes a thing never judges it.**

There is one maker and at least one judge, and no judge is the maker. Each judge runs in its own
dispatch, only judges write verdicts, every verdict binds to the exact commit it reviewed, and a
new commit stales all of them — as does a revised acceptance. When there is a panel, the merge
needs every judge's verdict.
No configuration removes that separation. An engine that could approve its own work would be a
faster way to merge mistakes.

The pairing is yours to name, and the same loop runs each one:

- an engineer and a code reviewer;
- a designer and a design reviewer;
- a spike engineer answering a question and a reviewer judging whether the writeup answers it;
- a writer and an editor;
- a product manager proposing requirements, judged by a designer and an architect, and then by
  you.

Sometimes the last judge is you. Where you named yourself last for a kind of work, the agent
judges rule first, so what reaches you has already been vetted.

## Security

Rigger merges code without a person in the loop, so this section is explicit.

**What Rigger does on its own:**

- creates cards on your board, from a clock trigger or from a role decomposing larger work;
- creates the board's columns, fields and labels, when you run `setup-board`;
- writes the gate's environment, variable, secret and ruleset, and in a public repository its event policy, and creates the gate App once you confirm it in the browser, when you run `setup-gate`;
- creates branches and worktrees, and runs the provisioning steps you configured;
- dispatches your agent CLI;
- opens and comments on pull requests, and merges the ones that pass the gate;
- files follow-up issues, comments on card issues, adds labels to card issues, and moves cards between columns;
- opens the status issue with its label and puts it on the board, then removes that label and closes the issue;
- pushes the event stream to a data ref in your repository, if you turn that on.

**What Rigger never does:**

- approve its own work;
- merge without a verdict fresh for both the head commit and the card's acceptance;
- ratify a change to one of your recorded decisions;
- push to the default branch except through a gated merge;
- post your verdict for you: `rigger verdict` posts one only once you confirm it at your terminal;
- continue past an ambiguity it cannot resolve.

**Credentials.** Rigger stores none. It calls `gh` and your agent CLI, each authenticated by you,
and inherits exactly the permissions you gave them. `rigger setup-gate` also calls `curl`, and hands
it none of your credentials. It sends only the confirmation's one-time code and a token signed with
the new App's key, and holds both in memory. Scope those permissions with each tool's own settings.

**Agents run as you.** A maker or judge runs with your user's access to the machine and to the
repository. Rigger contains the process groups it creates, and the processes of your user that
work in the directory it made for a dispatch or below it. When a dispatch ends, Rigger ends every
process left in its group or working in its directory, unless Rigger itself is killed outright.
Where Rigger's own exit runs past a fixed time, it ends each remaining group without searching that group's directories, and its next start ends what remains in them. Until that start, such a process keeps running.
Otherwise, Rigger ends a process of yours working in a running dispatch's directory, such as a shell, when
that dispatch ends. A process that leaves its group and works elsewhere is outside that
containment. While Rigger holds a sign that a dispatch's process may have outlived the dispatch,
it starts no further dispatch for your repository and names the sign;
`docs/spec/requirements/` says what counts as a sign. Rigger cannot make an agent more
restricted than the account it runs under.
An agent running as you can still post a verdict in your name with `gh`, or confirm one with
`rigger verdict` at a terminal it opens itself, and the gate cannot tell either from yours.

**Agents use only what your repository declares.** A dispatched agent uses only the tools and
connectors your repository declares. A connector is an outside service, such as mail or a shop,
that an agent acts on through your own login. A dispatched agent never uses a connector you
connected to your own account unless your repository declares it. Where your repository allows a
Bash command that runs an agent CLI, such as `claude` or `codex`, a dispatched agent running it
acts with your account. So that rule gives the agent your account.
`docs/spec/requirements/` says what counts as declared.

**Telemetry is yours.** See [Telemetry](#telemetry).

## Status

**v0, released on npm.** Rigger is built in the open in this repository. There have been several
private versions of Rigger to prove out the concept and identify key requirements.

Milestones, in order:

| | Milestone |
|---|---|
| M0 | Skeleton, agent assets, consumer contract |
| M1 | Board client and scheduler |
| M2 | Execution core |
| M3 | Worktrees and provisioning |
| M4 | Roles |
| M5 | Gate and merge |
| M6 | Escalation and infrastructure hold |
| M7 | Report complete, clock triggers |
| M8 | Acceptance on Emend |
| M9 | Object-level improvement loop |
| M10 | Meta-level improvement loop |

Emend is a separate project that is built using Rigger; M8 is where Rigger proves itself on a repository that is not
its own. Each milestone's exit test is in `docs/v0-build-plan.md`, which owns them. v0 is M0
through M8.
The improvement loops follow as M9 and M10. Not planned for v0: an adjudicator role and the
triage lane that routes to it, conflict domains declared per card, resume,
multi-host coordination, and native Windows.
`docs/spec/decisions/` records each one, one decision to a file, with the
evidence that would bring it back.

## Prerequisites

- A GitHub repository with a Projects v2 board. `rigger setup-board` creates the columns, fields
  and labels.
- That repository, and every rule on its default branch, must allow merge commits, because Rigger
  merges in no other way. A rule that requires a linear history forbids them.
- [`gh`](https://cli.github.com/) version 2.97.0 or later, authenticated with access to that
  repository and board.
  A plain `gh auth login` asks for no access to boards. It may not ask for access to workflow files
  either, which the gate's setup pushes and merges. Add both with
  `gh auth refresh -s project,workflow`.
- `curl`, which `rigger setup-gate` uses to ask GitHub to create the gate App, and to check that it is installed.
- One coding-agent CLI, authenticated. Claude Code is the default adapter; Codex is shipped beside it.
- Node.js 24 or later.
- A Temporal Service, which the `temporal` key in `rigger.config.mjs` names. `rigger run` and
  `rigger once` claim each card through it. "Installing the Temporal Service job" sets one up on
  your Mac. A Service on your Mac also needs the [`temporal`](https://docs.temporal.io/cli) CLI,
  which runs it.
- **macOS** today. **Windows** is planned through WSL2, pending a spike; native Windows is not in
  v0.
- Linux and WSL2 are not hosts Rigger supports. `D39` records an experimental systemd user unit
  for unattended runs there, which this version does not ship. Whole-tree containment
  on Linux is unproven until [#1502](https://github.com/williacj/rigger/issues/1502) reports.
- To try Rigger on Linux or WSL2, you also need `/usr/bin/lsof`, `/bin/ps`, `/usr/bin/awk` and
  `/bin/bash`. Without `lsof`, Rigger starts nothing more once its first step or agent ends.
- The owner provisions the forge settings needed by the required check; see
  [What the owner provisions](ARCHITECTURE.md#what-the-owner-provisions). Run `rigger doctor` to
  check that setup.
- In a private repository, the gate's ruleset and environment need a paid GitHub plan. Rulesets
  need GitHub Pro, GitHub Team or GitHub Enterprise Cloud ([About
  rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)).
  Environments need GitHub Pro, GitHub Team or GitHub Enterprise ([REST API endpoints for
  deployment environments](https://docs.github.com/en/rest/deployments/environments)).

For repository development and testing, see the [macOS guide](docs/testing-macos.md) or the
[experimental Windows/WSL guide](docs/testing-windows.md). Windows uses Ubuntu on WSL 2 for
the ordinary test suite; engine installation and supported engine hosts are separate.

## Install and usage

> Published on npm as `@williacj/rigger`. `rigger --help` lists exactly the verbs below, in this
> order.

```bash
npx @williacj/rigger init          # write the core by default: a starter config with one example kind of work, its maker and judge, the agent settings, the hooks and the gate workflow; `init --starter engineering` adds the engineering roles and skills, with a config declaring them in place of the example
npx @williacj/rigger doctor        # check Node, gh version, gh auth, agent CLI auth, config, Temporal Service, board reachability, board columns, board priority field, board sharing, gate check required, admission, launchd job
npx @williacj/rigger setup-board   # create the board columns, fields, and labels
npx @williacj/rigger setup-gate [<app-id> <key-file>]  # create the gate App once you confirm it in the browser, or take the one you name; write the gate's environment, variable and secret, and a public repository's event policy; for an App it created under your own account, wait for you to install it on the configured repository and check that it is installed there; and last, write the ruleset
npx @williacj/rigger plan          # show what the next run would pull, and what it refuses, though no sign that would stop that run
npx @williacj/rigger once          # pull and finish one card, then exit
npx @williacj/rigger run           # run until the board drains, or, while a clock trigger is declared, until stopped
npx @williacj/rigger pause         # stop admitting new cards; in-flight cards finish
npx @williacj/rigger resume        # reopen admission and close the status issue
npx @williacj/rigger report        # derive the signals from the event stream
npx @williacj/rigger verdict <pr> <verdict>  # post your verdict on a pull request, once you confirm it
```

Elsewhere in this document the commands are written in short form; `rigger <verb>` means
`npx @williacj/rigger <verb>`.

How to operate Rigger is in the [guide](docs/guide.md), and where to look each fact up is in the
[reference](docs/reference.md).

### Installing the package

`npx` runs Rigger without installing it. An unattended run needs an installed copy, outside every
repository Rigger works on:

```sh
mkdir -p ~/rigger-engine && cd ~/rigger-engine
npm init -y && npm install @williacj/rigger
```

The command is then `~/rigger-engine/node_modules/.bin/rigger`, and the templates are under
`~/rigger-engine/node_modules/@williacj/rigger/templates/`.

Unattended runs on macOS use launchd, whose assets are part of the substrate Rigger ships.

### Installing the launchd job

On macOS, one per-user LaunchAgent re-launches `rigger run`, and `D28` records why. Installing it
changes your host, so you install it yourself. In these steps, `<uid>` is what `id -u` prints.

1. Copy `templates/launchd/com.williacj.rigger.plist` from the installed package to
   `~/Library/LaunchAgents/`.
2. In that copy, replace each placeholder with its value:

   | Placeholder | What you write |
   |---|---|
   | `__RIGGER__` | the absolute path of an installed package's `rigger` executable. It lies outside the repository `__REPOSITORY__` names (`R-SAFE-5`). It is neither a link into a Rigger source checkout (`AGENTS.md`, "Self-hosting") nor a path in `npx`'s cache. |
   | `__REPOSITORY__` | the absolute path of the repository the engine runs against |
   | `__PATH__` | a `PATH` that reaches `node`, `git`, `gh`, each agent CLI your roles use and every program your provisioning steps run, and that includes `/usr/bin:/bin:/usr/sbin:/sbin` (`ARCHITECTURE.md`, "Triggers", "The environment") |
   | `__HOME__` | your home directory |
   | `__START_INTERVAL__` | the seconds launchd waits, after a run exits, before starting the next |
   | `__EXIT_TIMEOUT__` | the seconds launchd waits at the job's exit, at least the bound `ARCHITECTURE.md`'s "Triggers" sets; 60 is enough on every macOS Rigger supports |

3. Install the job, re-install it, or apply an edit to the plist, with these two commands:

   ```bash
   launchctl bootout gui/<uid>/com.williacj.rigger
   launchctl bootstrap gui/<uid> ~/Library/LaunchAgents/com.williacj.rigger.plist
   ```

   - Before a first install, the `bootout` exits 3, `No such process`, which is harmless
     ([S2 report](docs/spikes/launchd-lost-cells.md), Q-o2).
   - The `bootstrap` then exits 0, and the job starts at once, because the template sets
     `RunAtLoad` (S2 report, Q-a2).
   - A `bootstrap` of a label already loaded exits 5 and leaves the loaded job as it was, edits
     ignored (S2 report, Q-o1). So always `bootout` first.
   - Never read exit 5 as "already loaded". It is a generic error, which the S2 report measured
     for that one cause alone.

4. To learn whether the job is loaded, run `launchctl print gui/<uid>/com.williacj.rigger`. It
   exits 0 for a loaded label and 113 for one not loaded (S2 report, Q-o2 and "For M6-12b").

Once loaded, the job starts again at your next login after a reboot, never before it (`D28` rule
1; `ARCHITECTURE.md`, "Triggers", "When it starts").

On the owner's host, a first install raised a "Background Items Added" notice, and Login Items
then listed the job ([S1 report](https://github.com/williacj/rigger/issues/744#issuecomment-6390300670), Q-k3).

The job writes its standard output to `~/Library/Logs/rigger/rigger.out`, and its standard error
to `~/Library/Logs/rigger/rigger.err`. Make no directory for them. The S1 report judges, from
timing and mode, that launchd makes a missing one itself (Q-m2).

To unload the label, run `launchctl bootout gui/<uid>/com.williacj.rigger`. It exits 0 for a
loaded label, and step 4's `print` then exits 113 (S2 report, Q-o1 and Q-o2). To unload it for
good, run that `bootout`, then remove `~/Library/LaunchAgents/com.williacj.rigger.plist`.

### Installing the Temporal Service job

`rigger run` and `rigger once` need a Service: they claim each card through the one the `temporal`
key names.

Skip this where Rigger connects to Temporal Cloud or to a Service you host, which need nothing
installed on your Mac. Where the Service runs on your Mac, a second per-user LaunchAgent keeps it
up. It runs `temporal server start-dev` on `127.0.0.1`, with one Namespace for each repository
Rigger works. It listens on `127.0.0.1`. Rigger treats it as the supervised Service only where
`temporal.address` names `127.0.0.1` itself, so to use it, set `temporal.address` to
`127.0.0.1:7233` and `tls` to `false`. An `address` naming `localhost` may resolve to the same
listener, but Rigger does not treat it as the supervised Service. An `address` naming `[::1]` does
not reach this job.

1. Copy `templates/launchd/com.williacj.rigger.temporal.plist` from the installed package to
   `~/Library/LaunchAgents/`.
2. Replace each placeholder: the `temporal` executable's absolute path, the database file's path
   outside every checkout, and each repository's Namespace.
3. Install it with `launchctl bootout`, then `launchctl bootstrap`, as for `run`'s job.

The Service's Web UI is then at `http://127.0.0.1:8233`.

### Watching and steering

Each card Rigger works shows in the Service's Web UI as a workflow `card-<n>`, with its step in the
`RiggerStep` column. Cancel or terminate a run there to end its claim. Rigger then reads the board
again, and claims the card again only where the board still owes it work, so to keep a card from
being pulled, move or label it on the board. Never reset a run: a reset redoes every write made
after its point.

## Configuration

One config file names the repository, the board, the column display names, the provider and model
tier per role, the concurrency, the worktree root, and the rule that derives a branch from a card.
It names the provisioning steps, each with the card labels that select it and whether the work
requires it. And for each kind of work it names one maker role, the judges that review it, and how
many review rounds that kind gets before a standing disagreement escalates — three by default. A
code change might have one judge. A requirements proposal might have three, with you last. Which
outcomes are yours to decide is also configuration. The categories are a fixed set of three, and
you add none to it: a change to a recorded decision, a critical finding, and an ambiguity no role
could resolve. For each category you name a destination, you or one of your roles, and a category
you give none goes to you. A critical finding and a change to a recorded decision go only to you,
and only an ambiguity goes to a role. A maker raises it, or Rigger does because a maker delivered
nothing or a judge twice left no verdict it could read. Scheduled work is declared the same way: a
clock trigger creates a card on your board, and that card goes through the loop like any other.
[`ARCHITECTURE.md`](ARCHITECTURE.md) lists every extension point; there are no others.

Rigger does not run the hooks in your repository's hook directory, `core.hooksPath` or `.git/hooks`,
when it makes a worktree. A hook your Git configuration names as `hook.<name>` still runs. A project
that prepares its checkouts in a `post-checkout` hook uses a provisioning step instead.

`rigger run` and `rigger once` need the `temporal` key: each refuses to start without it, naming
`temporal.namespace`. They claim each card through the Service it names, and refuse to start where
the key is malformed or they cannot read the credentials it names. The key says which Service it is,
and how to connect:

- `address`, the Service's host and port. It is required.
- `namespace`, your repository's own Namespace. It is required, and has no default.
- `tls`, required: `false` for no TLS, `true` for TLS, or an object of the optional keys `caFile`,
  `certFile`, `keyFile` and `serverName`. Give `certFile` and `keyFile` together or not at all.
  Where `address` names its host by an IP address, TLS also needs `serverName`.
- `apiKeyEnv`, optional: the environment variable holding an API key. Rigger refuses it while `tls`
  is `false`.

A change to any of these takes effect at the next start of `rigger run`. `rigger doctor` reports
whether it reaches the Service and the Namespace, and whether `RiggerStep` is registered. Three
settings are live: `temporal.heartbeat.timeout`, `temporal.heartbeat.interval` and `clock.poll`.
Change one while `rigger run` runs and it takes effect without a restart. A change to any other
setting waits for the next start.

Almost every feature is optional. A project with a dozen roles and binding decision documents runs
the full set. A project with one command that checks its work runs the minimum, and an absent
block is a tested state, not a degraded one. The exception is acceptance: no card is admitted
without one. Role
prompts, the default-branch push hook, and the gate workflow are forked into your repository by
`rigger init` and are yours from then on. With no starter named, it forks the core, whose one
example kind of work has a maker and a judge and provisions nothing.
`rigger init --starter engineering` forks the roles and skills Rigger uses to build itself in the
example's place. Rigger ships each as a template and never reads them at runtime from the
package.

## Support

[GitHub Issues](https://github.com/williacj/rigger/issues) for bugs and questions. There is no
chat channel yet.

## Architecture

Rigger is eight layers, each with one job and one boundary: adapters at the bottom, you at the
top, and between them execution, workflow, scheduling, the roles and procedures you supply,
observation, and the improvement loops. A fault is handled at the lowest layer that can handle it,
so a card reaches you only through an escalation category you configured.

Three documents hold the rest, and they read in this order:

1. [`docs/spec/requirements/`](docs/spec/requirements/) — what must be true of Rigger.
2. [`ARCHITECTURE.md`](ARCHITECTURE.md) — the structure that satisfies them: what each layer
   decides, what it may never decide, what it emits, who may change it, and every extension point
   a consumer has.
3. [`docs/spec/decisions/`](docs/spec/decisions/) — what was chosen, why, and what would
   reverse it, one decision to a file.

Read them before changing anything.

## What Rigger learns

Rigger measures from the first dispatch. How long work takes, how many review rounds each kind of
work needs, how often it escalates and why, how often a host fault interrupts it, and how well the
model tier matched the card. `rigger report` shows those signals per layer.

Two loops read the report. The first reorders and re-tiers your backlog from the evidence, using
a role you name. The second runs a retrospective and proposes changes: to your roles, your review
procedure, or to Rigger itself. Every proposal comes to you with the signal it would improve, and
a proposal against Rigger's core must also fit the size budget. Neither loop applies anything to
the engine on its own. The improvement loops land after v0; the measurement is there from day one.

## Telemetry

Rigger writes one JSONL event stream to your repository's state directory: dispatches, verdicts,
merges, escalations, holds, and every other layer's events. It is sent to nobody. If you turn it
on, Rigger also pushes that stream to a data ref in your own repository so it survives the machine.
Rigger makes no network calls except through `gh`, `git`, `curl` and your agent CLI, and to the
Temporal Service your configuration names.

## Contributing

Rigger is not accepting pull requests until the improvement loops land (M9 and M10). Open an issue
if you have found a bug or want to discuss a direction. When contributions open, the process will
be: discuss in an issue first, then a PR that follows this repository's TDD and review rules.

**Developing Rigger.** Clone, `npm ci`, `npm test`. One rule specific to agent tooling: never run
Rigger against the checkout it is running from, and never point a consumer's worktree root inside
this package. An agent dispatched by Rigger can delete the runtime it is running under.

## Maintainers

[@williacj](https://github.com/williacj).

## License

MIT. See [LICENSE](LICENSE).
