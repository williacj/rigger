<!-- ABOUTME: The operating guide: how a person sets up and runs Rigger, section by section, referring to
the documents that own each fact. -->

# Operating Rigger

This guide is how you operate Rigger, in the order you meet it. The [reference](reference.md) is
where you look a fact up, and each section here links to its matching section there. Neither page
owns a verb, a config key or a requirement: they link to [`README.md`](../README.md),
[`ARCHITECTURE.md`](../ARCHITECTURE.md) and [`docs/spec/requirements/`](spec/requirements/),
which do, and cite a requirement by its id.

## What Rigger is

[`README.md`](../README.md) owns what Rigger is and what it promises, from [How it
works](../README.md#how-it-works) to [The guarantee](../README.md#the-guarantee).
[`ARCHITECTURE.md`](../ARCHITECTURE.md#birds-eye) owns how it is built, and
[`docs/spec/requirements/`](spec/requirements/) owns what must be true of it. Short answers to
common questions are in the reference's [FAQ](reference.md#faq).

## How the loop works

A card moves through the board's columns in the order the "Engine settings" row of
[`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points) names them; that row
has your config give each column a display name, so this guide calls each by its key.

1. **`ready`.** You write the card's acceptance, then put the card here.
   Write it in the issue's body, under a heading that is exactly `Acceptance`, such as
   `## Acceptance`, as plain bullets that each start with `- `. Rigger does not count numbered items,
   checkboxes or sentences ([`R-CARD-12`](spec/requirements/R-CARD-12.md)).
   Rigger refuses a card with
   no acceptance ([`R-CARD-7`](spec/requirements/R-CARD-7.md)), or one whose acceptance only restates its
   title ([`R-CARD-8`](spec/requirements/R-CARD-8.md)). It pulls ready cards in priority order
   ([`R-SCHED-1`](spec/requirements/R-SCHED-1.md)).
2. **`coding`.** Rigger claims the card and moves it here, keeping the board current as the card
   progresses ([`R-WORK-5`](spec/requirements/R-WORK-5.md)). One role makes the work, and the maker finishes
   against the acceptance ([`R-LOOP-1`](spec/requirements/R-LOOP-1.md)).
3. **`review`.** The card moves here only once its maker has exited successfully and the forge holds
   an open pull request from the card's line of work ([`R-WORK-18`](spec/requirements/R-WORK-18.md)). Other
   roles judge it, and no judge is the maker ([`R-LOOP-3`](spec/requirements/R-LOOP-3.md)). The agent judges
   rule without waiting for each other ([`R-LOOP-7`](spec/requirements/R-LOOP-7.md)), and each rules on every
   acceptance item ([`R-LOOP-5`](spec/requirements/R-LOOP-5.md)). A change to the work or to the acceptance
   sends every judge back and spends one round ([`R-LOOP-31`](spec/requirements/R-LOOP-31.md)), except
   a round ruled after you answer an escalation and before a maker exits, which spends none
   ([`R-LOOP-30`](spec/requirements/R-LOOP-30.md)). The rounds each
   kind of work gets are bounded ([`R-LOOP-9`](spec/requirements/R-LOOP-9.md)); what happens when they run
   out is in [Answering escalations](#answering-escalations).
4. **`owner`.** Where the card's kind of work names you as a judge, the card waits here for you, and
   you are asked only once every agent judge is satisfied ([`R-LOOP-11`](spec/requirements/R-LOOP-11.md)). You
   post your verdict with [`rigger verdict`](../README.md#install-and-usage).
   To object, run `rigger verdict <pr> needs-revision --to-sound "<what would make it sound>"`. Add
   `--unmet 1,3` to name the acceptance items that are not met.
   Where the card's kind does not name you as a judge, you are asked for no verdict. A
   `rigger verdict` with `needs-revision` or `critical` still stops the card's merge
   ([`R-LOOP-51`](spec/requirements/R-LOOP-51.md), [`R-GATE-134`](spec/requirements/R-GATE-4.md)). A new commit
   or a changed acceptance ends that stop, so say it again if you still object.
5. **`done`.** Work reaches the main line only through the gate
   ([`R-GATE-1`](spec/requirements/R-GATE-1.md)). The gate admits it only when every configured judge has
   returned a sound verdict, in the terms of the "Verdict vocabulary" row of [`ARCHITECTURE.md`,
   "Extension points"](../ARCHITECTURE.md#extension-points), on the work being merged, against the
   card's current acceptance, and the consumer's own checks have passed
   ([`R-GATE-4`](spec/requirements/R-GATE-4.md) to [`R-GATE-8`](spec/requirements/R-GATE-4.md)). Before Rigger moves
   the card here for its merged pull request, it removes the card's directories
   ([`R-WORK-35`](spec/requirements/R-WORK-35.md)).

What a verdict holds is in the reference's [marker vocabulary](reference.md#the-marker-vocabulary),
which links [`ARCHITECTURE.md`, "Markers"](../ARCHITECTURE.md#markers).

## Setup

What each verb below does is its line in [`README.md`](../README.md#install-and-usage); this section
gives only the steps, and what to check after each.

1. **Install Rigger** apart from the repository it will work on, since Rigger never runs against the
   source tree it is running from ([`R-SAFE-5`](spec/requirements/R-SAFE-5.md)).
   The README's [Installing the package](../README.md#installing-the-package) gives the commands.
   Check that the copy you
   installed lies outside that repository, and that your machine meets the
   [prerequisites](../README.md#prerequisites).
2. **Run [`rigger init`](../README.md#install-and-usage)** in your repository, then edit the config.
   Plain `rigger init` writes the core: a config with one example kind of work, the agent files of
   its maker and its judge, the agent settings, the hooks and the gate's workflow. It writes no
   skill, and that kind of work provisions nothing.

   `rigger init --starter engineering` writes the same settings, hooks and workflow. It adds the
   engineering roles and skills, and its config declares those roles in place of the example. Every
   kind of work in that config runs `npm ci` first, so take it where your repository holds a
   `package-lock.json`, or edit those steps before the first card.

   `rigger init` stops, and changes nothing, where your repository has Git hooks it would turn off,
   or where `core.hooksPath` names another directory. It names what it found.

   Check that your repository holds the config, each agent file it names and, with the engineering
   starter, the skills: Rigger reads none of them from its own package at run time
   ([`R-SAFE-6`](spec/requirements/R-SAFE-6.md)). The keys are in
   [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points), as the reference's
   [config keys](reference.md#config-keys) says.
3. **Run [`rigger setup-board`](../README.md#install-and-usage).** Check that the board's columns
   carry the display names your config gives them, as the "Engine settings" row of
   [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points) declares them, and
   that the labels your kinds of work select by, in the form that table's "Kinds of work" row gives,
   exist in the repository.
4. **Provision the gate** with the steps in [Provisioning the gate](#provisioning-the-gate). Check
   that each step's command exited 0.
5. **Run [`rigger doctor`](../README.md#install-and-usage).** Check that every line it prints
   passes. For a line that fails, see [Troubleshooting](#troubleshooting).

### Provisioning the gate

These steps provision the forge settings [`ARCHITECTURE.md`, "What the owner
provisions"](../ARCHITECTURE.md#what-the-owner-provisions) lists. Take step 1 first. Then either let
[`rigger setup-gate`](../README.md#install-and-usage) do the rest, as [Letting `rigger setup-gate` do
it](#letting-rigger-setup-gate-do-it) says, or take steps 2 to 9 by hand. Finish with step 10 either
way.

Two of the steps by hand are done in GitHub's web UI, and each other step gives the command that does
it. Run the commands in your repository's clone, replacing each placeholder:

| Placeholder | What it stands for |
|---|---|
| `<owner>/<repo>` | your repository |
| `<default-branch>` | your repository's default branch |
| `<app-id>` | the gate App's id, shown on the App's settings page |
| `<key-file>` | the private key file you generated for the gate App |

Take the steps in this order. The forge runs the gate's workflow from the default branch, so the
workflow must be there before the ruleset is added. A ruleset added first requires a check that
nothing posts, and so blocks the pull request that would add the workflow.

1. **Bring what `rigger init` wrote to the default branch.** Commit every path it wrote: the config,
   the role prompts, any skills, the settings, the hooks and the gate's workflow. Rigger makes each
   workspace from the default branch, so a role whose agent file is not there is never started. The
   gate check reads the config from the default branch too.

   Add .rigger/ to `.gitignore` before that commit. It is Rigger's own record of its runs, which
   [`rigger setup-board`](../README.md#install-and-usage) has already begun, and it holds paths on
   your machine.

   The files reach the default branch through a pull request, because the `pre-push` hook `rigger
   init` installs refuses a push to the default branch. The hook also refuses every push while Git
   does not know which branch that is. If it says so, run `git remote set-head origin -a`, then push
   again.

   Start the branch and ignore the state directory:

   ```sh
   git switch -c rigger-gate-workflow
   printf '\n.rigger/\n' >> .gitignore
   ```

   Then add the files by name. Each command below names only files `rigger init` writes, so files of
   your own beside them stay out of the commit.

   Take a path out of the command where you had that file before you first ran `rigger init`, which
   left it as it was, unless you want it committed. Take out the path of any file you have since
   removed, because `git add` stops at a path it cannot find.

   After plain `rigger init`:

   ```sh
   git add .gitignore rigger.config.mjs .claude/hooks/refuse-reserved-git-commands.mjs .claude/settings.json .codex/config.toml .githooks/pre-push .github/workflows/rigger-gate.yml .claude/agents/judge.md .claude/agents/maker.md
   ```

   After `rigger init --starter engineering`:

   ```sh
   git add .gitignore rigger.config.mjs .claude/hooks/refuse-reserved-git-commands.mjs .claude/settings.json .codex/config.toml .githooks/pre-push .github/workflows/rigger-gate.yml .claude/agents/architect.md .claude/agents/engineer.md .claude/agents/pm.md .claude/agents/reviewer.md .claude/agents/spike-engineer.md .claude/skills/acceptance/SKILL.md .claude/skills/agent-style/SKILL.md .claude/skills/code-review/SKILL.md .claude/skills/proposal/SKILL.md .claude/skills/spec-style/SKILL.md .claude/skills/tdd/SKILL.md
   ```

   If you ran both, run both commands. Then commit, and open and merge the pull request:

   ```sh
   git commit -m "Add the files rigger init wrote"
   git push -u origin rigger-gate-workflow
   gh pr create --repo <owner>/<repo> --base <default-branch> --head rigger-gate-workflow --title "Add the files rigger init wrote" --body "The config, role assets, hook and gate workflow rigger init wrote, with .rigger/ ignored."
   gh pr merge rigger-gate-workflow --repo <owner>/<repo> --merge --delete-branch
   ```

2. **Create the gate App (GitHub's web UI).** Create a GitHub App owned by the account that owns
   the repository, with the permissions [What the owner
   provisions](../ARCHITECTURE.md#what-the-owner-provisions) names, no webhook, and installable
   only on that account. Generate a private key for it into `<key-file>`, and note its id.
3. **Install the gate App on the repository alone (GitHub's web UI).** On the App's install page,
   choose only select repositories, and select only `<owner>/<repo>`.
4. **Create the `gate` environment with `can_admins_bypass` false.**

   ```sh
   gh api -X PUT repos/<owner>/<repo>/environments/gate -F can_admins_bypass=false
   ```

5. **Give `gate` a deployment-branch policy admitting only the default branch.**

   ```sh
   gh api -X PUT repos/<owner>/<repo>/environments/gate -F can_admins_bypass=false -F 'deployment_branch_policy[protected_branches]=false' -F 'deployment_branch_policy[custom_branch_policies]=true'
   gh api -X POST repos/<owner>/<repo>/environments/gate/deployment-branch-policies -f name=<default-branch> -f type=branch
   ```

6. **Set the variable `GATE_APP_ID` in `gate`.**

   ```sh
   gh variable set GATE_APP_ID --repo <owner>/<repo> --env gate --body <app-id>
   ```

7. **Set the secret `GATE_APP_PRIVATE_KEY` in `gate`, from the App's key file.**

   ```sh
   gh secret set GATE_APP_PRIVATE_KEY --repo <owner>/<repo> --env gate < <key-file>
   ```

8. **Add a ruleset requiring "rigger/gate", pinned to the App's id.**

   ```sh
   gh api -X POST repos/<owner>/<repo>/rulesets --input - <<'EOF'
   {"name": "rigger gate", "target": "branch", "enforcement": "active", "conditions": {"ref_name": {"include": ["~DEFAULT_BRANCH"], "exclude": []}}, "rules": [{"type": "required_status_checks", "parameters": {"strict_required_status_checks_policy": false, "required_status_checks": [{"context": "rigger/gate", "integration_id": <app-id>}]}}]}
   EOF
   ```

9. **In a public repository only, add the repository's own Actions event policy.** It covers the
   gate's workflow and allows the events that workflow declares. Skip this step for a private
   repository. [`rigger doctor`](../README.md#install-and-usage) judges only an event policy the
   repository holds itself, not one its organization or enterprise holds. So in a public
   repository an organization owns, a policy only the organization holds leaves the gate line
   not asked.

   ```sh
   gh api -X POST repos/<owner>/<repo>/actions/policies -H 'X-GitHub-Api-Version: 2026-03-10' --input - <<'EOF'
   {"name": "rigger gate events", "enforcement": "active", "conditions": {"workflow_path": {"include": [".github/workflows/rigger-gate.yml"], "exclude": []}}, "rules": [{"type": "restrict_action_events", "parameters": {"allowed_events": ["pull_request_target", "issue_comment", "issues"]}}]}
   EOF
   ```

10. **Run [`rigger doctor`](../README.md#install-and-usage).** Check that its "gate check required"
    line passes.

A private repository needs a paid GitHub plan for the ruleset and the environment, as the README's
[prerequisites](../README.md#prerequisites) say.

From now on, a pull request merges into the default branch only if its branch belongs to a card and
that card's judges approve it. This includes pull requests you or a bot open.

#### Letting `rigger setup-gate` do it

Run it in your repository's checkout once step 1's pull request has merged. It needs `curl`
([Prerequisites](../README.md#prerequisites)), and a browser signed in to GitHub as the account that
owns the repository, or as an owner of the organization that does. Your `gh` login must be an
administrator of the repository.

1. **Run `rigger setup-gate`, with no App id.** It opens a page in your browser. If none opens, open
   the address it prints.
2. **Confirm the App.** Press the button on that page, then GitHub's own button. The page
   proposes the name `rigger gate <owner>/<repo>`. GitHub allows 34 characters at most ([Registering
   a GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app)),
   so shorten a longer one there. The run waits up to an hour. GitHub then creates the App, and the
   run writes the `gate` environment with its deployment-branch policy, the variable, the secret and,
   in a public repository, the event policy.
3. **Install the App.** The run names the page. Choose only select repositories, and select only
   `<owner>/<repo>`.
   - Where the repository is under your own account, the run waits up to an hour, writes the ruleset
     once it sees the App installed, and exits 0.
   - Where an organization owns it, the run does not wait or check. Install the App from the page it
     names. If the run says GitHub refused the ruleset, run `rigger setup-gate` again once the App is
     installed.

If a run stops before it writes the ruleset, read what it prints. Where it tells you to install the
App and run it again, do that in the same checkout: it keeps the App it created. Where it says a
later run does not keep the App, delete that App on the page it named, then run `rigger setup-gate`
again.

If you already have an App for the gate, check that it is as step 2 by hand describes, and generate a
private key for it. Install it as step 3 by hand says, then run `rigger setup-gate <app-id> <key-file>` in place of
steps 4 to 9.

## Daily operation

You put cards in the `ready` column and set their priority, both declared in the "Engine settings"
row of [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points). Rigger pulls
ready cards in priority order ([`R-SCHED-1`](spec/requirements/R-SCHED-1.md)), and runs no more at once than
the concurrency you set ([`R-SCHED-2`](spec/requirements/R-SCHED-2.md)). A kind of work selects a card by its
labels ([`R-SCHED-13`](spec/requirements/R-SCHED-13.md)). Rigger never pulls a card no kind selects, nor an
epic ([`R-SCHED-11`](spec/requirements/R-SCHED-11.md)), and refuses one that two kinds select
([`R-SCHED-12`](spec/requirements/R-SCHED-12.md)).

1. Run [`rigger plan`](../README.md#install-and-usage) before anything runs.
2. Run [`rigger once`](../README.md#install-and-usage) or
   [`rigger run`](../README.md#install-and-usage).
3. Read the outcome in three places:
   - **the board**, for the column each card is in now, since the board holds every card's workflow
     state ([`R-STATE-1`](spec/requirements/R-STATE-1.md)), as [How the loop works](#how-the-loop-works)
     follows it;
   - **the card's pull request**, for the work and each judge's marker on it, as [`ARCHITECTURE.md`,
     "Markers"](../ARCHITECTURE.md#markers) defines one;
   - **[`rigger report`](../README.md#install-and-usage)**, for the signals across cards.

Rigger reads its config from the checkout it runs in, and never updates that checkout. The gate reads it
from the default branch. In each place, `rigger.pin.json` decides which config is used:

- **Without that file,** it is `rigger.config.mjs` as it stands there.
- **With it,** it is `rigger.config.mjs` at the commit the pin names. A change to `rigger.config.mjs`
  alone then changes nothing. The pin must also change, to name a commit that holds the new config.

After a change to either file merges, run `git pull` in the engine's checkout, with the default branch
checked out. The gate uses the change once it merges. Rigger uses it when `rigger run` next starts after
your pull. Until you pull, `rigger doctor` checks the old config and does not say that it is old.

A maker that exits successfully without an open pull request leaves its card where it was, and
Rigger names the card and why ([`R-WORK-18`](spec/requirements/R-WORK-18.md)). The verbs, in the
[README's](../README.md#install-and-usage) order, are in the reference's
[verbs](reference.md#verbs).

### When a maker stops before it pushes

When Rigger next starts work on the card, it keeps the unpushed commits on the card's branch, in your
repository on that machine, and prints where. It tells the next maker about them as unfinished work ([`R-WORK-82`](spec/requirements/R-WORK-82.md),
[`R-WORK-83`](spec/requirements/R-WORK-83.md)). Edits the maker never committed are lost.

To list kept commits, run `git for-each-ref refs/rigger/kept`. Rigger never removes them. To remove one
set, run `git update-ref -d <ref>`.

Rigger keeps a stopped maker's commits when it next starts work on the card, not when the maker stops. If
you stopped Rigger because a maker was going wrong, there is no set to remove yet. To drop that maker's
unpushed work, run `git -C <workspace> reset --hard origin/main` before you start Rigger again, with your
own main branch in place of `main`. `git worktree list` shows the workspace. Nothing is then kept, and the
next maker is not told of that work. Look at the commits first, because this throws them away.

Rigger tells one maker of a set, and no maker after it. To give a later maker a set, name it in a comment
on the card.

### When a card's directories are emptied

Rigger does not keep a card's directories for you to look in. A card has a workspace, where its maker
works, and a directory for each judge. Each holds a full checkout and whatever a build leaves there.

- **The workspace** is emptied when Rigger moves the card to `review`.
- **A judge's directory** is emptied when Rigger has read that judge's verdict.

An empty checkout stays at the path, taking almost no space, until Rigger uses the path again or the
pull request merges or closes.

The maker's commits are on the pull request, and the verdict is there too. Do not keep a terminal, an
editor or work of your own in either directory: Rigger does not look for it.

Rigger keeps a workspace that holds work the pull request lacks: a change that is not committed, a new
file that no .gitignore file in the checkout matches, or a commit that is not at the pull
request's head. **These do not count as work, and go without a word:**

- any file a .gitignore file in the checkout matches, whoever made it, and whether or not the
  .gitignore file is committed: a local settings file such as .env, a local database, a log or a report;
- any new file a Claude Code maker left in .claude-tmp, its directory for temporary files;
- any other change that git status does not show. Examples are an edit git was told to hide, with
  `skip-worktree` or `assume-unchanged`, an edit that a clean filter hides, and a new file whose name
  git takes for a tracked file's. There may be others.

**If your project has git submodules, Rigger keeps every workspace**, because it cannot tell whether a
submodule holds work of its own. It also keeps one where anything named .git lies below the top level,
even in an ignored directory. Judges' directories are still emptied.

A judge's directory loses everything in its two checkouts, changed files included. Rigger keeps a
judge's directory with no verdict, and what is still there of a card that carries the escalation label
([`R-WORK-80`](spec/requirements/R-WORK-80.md)). When it has finished with a directory and keeps it,
[`rigger once`](../README.md#install-and-usage) and [`rigger run`](../README.md#install-and-usage)
print its path and why. If a workspace is kept on every card for files that a setup step or a build
wrote, add those files to `.gitignore`. A rule in your own global ignore file does not do it.

A kept directory goes when Rigger next uses its path, or once the card's issue is closed
([`R-WORK-85`](spec/requirements/R-WORK-85.md)). Rigger looks for closed cards' directories whenever it
finds nothing to do. It keeps a closed card's directories, and prints why, where the workspace holds a
change that is not committed, a program is working in one of them, or Rigger cannot show it made the
workspace. Files a .gitignore file matches, such as .env, go without a word.

### Keeping hand work and the engine apart

While the launchd job is loaded ([Installing the launchd
job](../README.md#installing-the-launchd-job)), three things hold:

- **No card changing a marker path enters `ready`.** A card that changes a path [`AGENTS.md`,
  "Self-hosting"](../AGENTS.md#self-hosting) lists as needing the owner's marker is never
  dispatched by the engine ([`D48`](spec/decisions/D48.md) rule 5), so it does not wait in `ready` for
  it.
- **No hand dispatch takes a `ready` card that a kind of `rigger.config.mjs` selects.** The engine
  may pull that card at any moment, and at most one actor mutates a card's board state or its
  workspace at a time ([`R-WORK-2`](spec/requirements/R-WORK-2.md)).
- **The engine works the dedicated target clone, and no hand work happens there.** Keep the target
  and the worktree root that [`rigger once`](../README.md#install-and-usage) and
  [`rigger run`](../README.md#install-and-usage) use apart from the checkouts you work in by hand.

With telemetry push on, only [`rigger run`](../README.md#install-and-usage) and
[`rigger once`](../README.md#install-and-usage) copy the record to the data ref; every other verb
records on your machine and copies nothing ([`R-RECORD-20`](spec/requirements/R-RECORD-20.md)). Each copy holds
the stream of the checkout that made it, so `run` and `once` belong in the engine's checkout: one
started in another checkout makes that checkout's stream the data ref's tip ([`ARCHITECTURE.md`,
"Pushing the stream"](../ARCHITECTURE.md#pushing-the-stream)).

A card Rigger has not claimed is a new card whatever its column
([`R-SCHED-16`](spec/requirements/R-SCHED-16.md)). [`pullOrder`](../src/scheduling/pull-order.mjs) offers L2
the cards in `ready`, `coding`, `review` and `owner`, and no card in another column. So a card you
work by hand stays out of `coding`, `review` and `owner` while the job is loaded
([`R-WORK-2`](spec/requirements/R-WORK-2.md)), as well as out of `ready`. Not every card in those columns is
pulled: L2 answers no action for a card no kind selects, for an epic, and for one carrying a label
Rigger fixes ([`ARCHITECTURE.md`, "Escalation"](../ARCHITECTURE.md#escalation)), and `pullOrder`
leaves out a card L2 ignores.

With no clock trigger declared, one `rigger run` does not stop after a pull: it settles each claim's
work and pulls again as a slot frees, and ends once the board drains
([`ARCHITECTURE.md`, "Triggers"](../ARCHITECTURE.md#triggers)). Within that process, [`ARCHITECTURE.md`,
"Failure model"](../ARCHITECTURE.md#failure-model) sets which actions it does not repeat, and which
it defers because their start could not be recorded. The next invocation, which launchd starts one
interval later ([`ARCHITECTURE.md`, "Supervising `run`"](../ARCHITECTURE.md#supervising-run)),
starts without that memory, so it may retry or take up what was deferred.

### Work a maker cannot do

A maker is a headless session on your host, so it can do only what that session is permitted to do
and what the host provides. Settle what a card needs before you put it in `ready`.

#### Writes under `.claude/`

Claude Code refuses a headless session's writes under `.claude/`. Put a hand label on every card
whose work writes there, including a card whose pull request a person made. A hand label is one your
config's `handLabels` declares, and the config `rigger init` writes declares `hand-work`. Rigger then
sends the card no maker in any column ([`R-SCHED-44`](spec/requirements/R-SCHED-44.md),
[`R-SCHED-48`](spec/requirements/R-SCHED-48.md)). Its judges still rule on its pull request
([`R-SCHED-49`](spec/requirements/R-SCHED-49.md)).

When a judge asks for a revision and rounds remain, the card waits in Review. Rigger adds no comment,
label or escalation ([`R-SCHED-47`](spec/requirements/R-SCHED-47.md)).
[`rigger plan`](../README.md#install-and-usage) prints a `refuse` line for the waiting card, naming
its hand label, and [`rigger run`](../README.md#install-and-usage) and
[`rigger once`](../README.md#install-and-usage) print the refusal too. A person makes the change on
the card's branch and pushes it, and the judges rule on the new head. Once its rounds are spent, the
card escalates as any other does ([`R-LOOP-9`](spec/requirements/R-LOOP-9.md)).

A project whose config already exists adds `handLabels` itself, as the "Kinds of work" row of
[`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points) gives it:
`handLabels: ['hand-work'],`. [`rigger setup-board`](../README.md#install-and-usage) creates the
label.

#### A command that is not granted

Grant a command a maker needs in `.claude/settings.json`, in its `permissions` allow list, and merge that
change into your default branch. A person makes it, since it is a write under `.claude/`. A grant
covers every Claude role, judges included. Grant the narrowest command that does the job, such as
`Bash(gh run download:*)` for reading a CI artifact, and not `gh api`, which can also write.

#### A tool the host lacks

Install a tool your project's suites need, such as a browser, in an optional provisioning step: one
that does not declare `required: true` ([`R-PROV-1`](spec/requirements/R-PROV-1.md)), listed in the
`provisioning` of each kind of work that needs it. An optional step that fails is recorded and the
work proceeds ([`R-PROV-2`](spec/requirements/R-PROV-2.md)). A required step that fails twice the same
way closes admission for the whole board ([`R-FAIL-8`](spec/requirements/R-FAIL-8.md)).

#### Evidence no judge can get

An acceptance item asks only for evidence a judge can get. A judge that cannot run a check cannot
rule on it, so ask for something else.

## Answering escalations

Every escalation is in one of the categories Rigger fixes, and a consumer adds none
([`R-ESCALATE-13`](spec/requirements/R-ESCALATE-13.md)), as the "Escalation categories" row of [`ARCHITECTURE.md`,
"Extension points"](../ARCHITECTURE.md#extension-points) names them. The reference's [escalation
categories and destinations](reference.md#escalation-categories-and-destinations) says where they
are defined and where each one goes. When a card's rounds run out, the
loop escalates it in the category [`R-LOOP-9`](spec/requirements/R-LOOP-9.md) names.

To answer the escalations waiting on you:

1. Find them on the board, and read each escalated card's current column and labels there, since the
   board holds every card's workflow state ([`R-STATE-1`](spec/requirements/R-STATE-1.md)). Each card carrying
   the escalation label, which [`ARCHITECTURE.md`, "Escalation"](../ARCHITECTURE.md#escalation)
   names, waits, and Rigger dispatches nothing for it, in any column, and escalates it no further,
   whoever added the label ([`R-ESCALATE-10`](spec/requirements/R-ESCALATE-10.md)).
2. Make the decision the card asks of you, then remove the label [`ARCHITECTURE.md`,
   "Escalation"](../ARCHITECTURE.md#escalation) names from the card; Rigger reads the escalation as
   answered once that label is gone, and never removes it itself
   ([`R-ESCALATE-11`](spec/requirements/R-ESCALATE-11.md); [`D27`](spec/decisions/D27.md)).
   Where a clock trigger is declared, a `rigger run` that is already up does not take the card up
   again when the label goes. Start `rigger run` again or, where the card has no open pull request,
   move it to Ready.

A card carrying the label [`ARCHITECTURE.md`, "Escalation"](../ARCHITECTURE.md#escalation) names,
whose pull request the forge holds as merged, is the exception, which
[`R-WORK-35`](spec/requirements/R-WORK-35.md) answers ([`R-ESCALATE-10`](spec/requirements/R-ESCALATE-10.md)).

An escalation to you reaches you in three writes, in this order, as [`ARCHITECTURE.md`,
"Escalation"](../ARCHITECTURE.md#escalation) sets out: a comment on the card's issue, the card's
move to your column, and the escalation label
([`R-ESCALATE-8`](spec/requirements/R-ESCALATE-8.md)). The comment carries the card, the reason and the work as it
stands ([`R-ESCALATE-7`](spec/requirements/R-ESCALATE-7.md)), and is on the issue, never on the pull request. Its
first line reads `Rigger escalates card #<number> to the owner (<category>).`, with the card's
number and the category filled in. Rigger never leaves the label on a card without that comment, and
a retried escalation may post the comment again, each copy naming the same category and reason
([`R-ESCALATE-9`](spec/requirements/R-ESCALATE-9.md)).

Only an ambiguity a maker raised can reach a consumer's role instead of you, and then only where the
consumer named that role ([`R-ESCALATE-15`](spec/requirements/R-ESCALATE-15.md)); the reference's [escalation
categories and destinations](reference.md#escalation-categories-and-destinations) says where each
category goes. Every escalation the loop raises, every recorded-decision change and every critical
comes to you.

A maker that cannot meet an acceptance item raises an escalation by writing one escalation note on
the card's issue and ending, as the "Escalation categories" row of [`ARCHITECTURE.md`, "Extension
points"](../ARCHITECTURE.md#extension-points) and [`ARCHITECTURE.md`,
"Escalation"](../ARCHITECTURE.md#escalation) say. Rigger then routes it to you or to the role, and
writes the comment above only for an escalation that comes to you.

## Running unattended

What each verb does on one invocation is its line in [`README.md`](../README.md#install-and-usage),
which the reference's [verbs](reference.md#verbs) links, not this page.

On macOS, launchd supervises unattended runs: see [Installing the launchd
job](../README.md#installing-the-launchd-job). On Linux, and on Windows under WSL2, the package ships
no supervisor, so you start [`rigger run`](../README.md#install-and-usage) by hand. With no clock
trigger declared, it ends once the board drains, so start it again when you add cards. Under WSL2, keep
a WSL terminal open while it runs. Windows can stop the distribution soon after the last one closes,
which ends Rigger and its agents.

### Running under launchd

On macOS, install and load the job with the steps in [Installing the launchd
job](../README.md#installing-the-launchd-job); [`D28`](spec/decisions/D28.md) records why launchd. The
job starts as soon as you load it, and launchd starts it again one interval after each run exits.
After a reboot it starts again at your next login, never at boot ([`ARCHITECTURE.md`, "Supervising
`run`"](../ARCHITECTURE.md#supervising-run); [`D28`](spec/decisions/D28.md)).

To see what the job is doing, read its log files and ask launchd whether it is loaded, both as
[Installing the launchd job](../README.md#installing-the-launchd-job) says. [`rigger
doctor`](../README.md#install-and-usage) reports on a loaded job.

To unload the job for good, run `launchctl bootout` for it, then remove its plist from
`~/Library/LaunchAgents/`, as [Installing the launchd
job](../README.md#installing-the-launchd-job) says.

### Pausing and resuming

[`rigger pause`](../README.md#install-and-usage) stops Rigger admitting new cards, and the cards
already running finish ([`R-SCHED-3`](spec/requirements/R-SCHED-3.md)). [`rigger
resume`](../README.md#install-and-usage) reopens admission. [`rigger
doctor`](../README.md#install-and-usage) and [`rigger plan`](../README.md#install-and-usage) each
report a closed admission and name each closer.

After a pause, a maker at work finishes and its judges rule, but a merge or a next round waits until you
resume. A card can therefore stay in the `coding` or `review` column. To know that no agent is still
running, wait until `rigger run` ends by itself, or prints a new line that begins `rigger run: admission
is closed by`. Under launchd, look for it in both logs that [Installing the launchd
job](../README.md#installing-the-launchd-job) names.

### Restarting the machine

Restarting the machine under a running Rigger ends its agents, and loses any work they had not
pushed. This holds for a virtual machine too, WSL2 included. To restart safely:

1. Run `rigger pause`, and wait until no agent is running, as [Pausing and
   resuming](#pausing-and-resuming) says.
2. Stop Rigger. Where launchd runs it, unload its job. Otherwise, if `rigger run` is still up, press
   Ctrl-C.
3. Restart the machine.
4. Run `rigger resume`. It reopens admission. It also lifts a hold Rigger made and closes its status
   issue, so read any open one first.
5. Start `rigger run`. Where launchd runs it, the job normally starts again when you log in, so load it
   only if it is not loaded. Unloading it first would end any agent it has started.

### Upgrading Rigger

1. Run `rigger pause`, and wait until no agent is running, as [Pausing and
   resuming](#pausing-and-resuming) says. If you stop `rigger run` sooner, you end its agents and lose
   any work they had not pushed.
2. Stop Rigger. Unload its launchd job, as [Installing the launchd
   job](../README.md#installing-the-launchd-job) says. If you started `rigger run` by hand and it is
   still up, press Ctrl-C.
3. Install the new version where your engine is installed, as [Installing the
   package](../README.md#installing-the-package) says, naming the version you want.
4. Run `rigger doctor` in the engine's checkout, and correct what it names.
   With a `rigger.pin.json`, it checks the config at the commit the pin names, so correcting
   `rigger.config.mjs` alone changes nothing.
5. Run `rigger resume`. It also lifts a hold Rigger made and closes its status issue, so read any open
   one first.
6. Load the launchd job again, or start `rigger run`.

Then follow the release's notes, which say how to move the gate to that release.

### The hold and its status issue

When a card's environment failures close admission ([`R-FAIL-8`](spec/requirements/R-FAIL-8.md)), Rigger opens
an issue titled `Rigger closed admission` in your column, naming the reason and the card
([`R-SCHED-20`](spec/requirements/R-SCHED-20.md)). It carries the status label, which [`ARCHITECTURE.md`,
"Escalation"](../ARCHITECTURE.md#escalation) names. Where one is open already, Rigger comments on it
instead ([`R-SCHED-25`](spec/requirements/R-SCHED-25.md)).

Clear the hold by running `rigger resume`, which also closes every open issue carrying that label
([`R-SCHED-24`](spec/requirements/R-SCHED-24.md)), or by closing the status issue yourself. Closing the issue
never lifts your own `rigger pause`: only `rigger resume` does
([`R-SCHED-175`](spec/requirements/R-SCHED-175.md)).

A provider's usage limit also closes admission, at the first dispatch it stops
([`R-FAIL-9`](spec/requirements/R-FAIL-9.md)). The issue then names the provider, and the time the limit
resets or that Rigger does not know it. Rigger reopens admission by itself
([`R-SCHED-176`](spec/requirements/R-SCHED-176.md)). Where a clock trigger keeps `rigger run` up, it does so
at the first trigger after the reset time. Where the limit gave no reset time, the first trigger an hour
or more after the close admits one trial card, and that card's dispatch on the limited provider answers
the trial. Where it meets no limit, admission reopens and the issue is closed. Where it meets the limit
again with no reset time, the next wait doubles, up to 24 hours. Where it meets the limit again and the
provider gives a reset time, the next trial waits for that time as well, and the wait does not double. Where the card runs
only on another provider, the trial ends with no answer, and the next trigger admits another. Where no
clock trigger keeps `rigger run` up, nothing happens while no Rigger process runs: the next `rigger once`
or `rigger run` reopens admission at its first trigger if the reset time has passed, or admits the trial
card there if the wait has run, and that trial is answered as above. `rigger resume` still reopens
admission at once.

A judge the limit stopped is dispatched again after that. A maker the limit stopped may need more from
you. Where a clock trigger keeps `rigger run` up, that run starts the maker again only
once you move its card to Ready, or once you start `rigger run` again.

## Troubleshooting

[`rigger doctor`](../README.md#install-and-usage)'s line in `README.md` names each check it runs.
Where one fails, do this:

| Check | What you do |
|---|---|
| Node | Install the Node.js version the README's [prerequisites](../README.md#prerequisites) name. |
| gh version | Install `gh` 2.97.0 or later, the version the README's [prerequisites](../README.md#prerequisites) name. |
| gh auth | Sign in to GitHub's `gh` on the machine Rigger runs on. Rigger stores no credentials, and uses the ones you gave its tools ([`R-SAFE-1`](spec/requirements/R-SAFE-1.md)). |
| agent CLI auth | Sign in to the agent CLI of each provider your roles name, with that CLI's own login ([`R-SAFE-1`](spec/requirements/R-SAFE-1.md)). |
| config | Correct what the failure names. Rigger refuses a configuration naming anything it does not offer, and says what it refused ([`R-SCHED-10`](spec/requirements/R-SCHED-10.md)). The keys are in [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points). |
| board reachability | Check that the repository, board and board owner your config names, as the "Engine settings" row of [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points) declares them, are right, and that your `gh` login can read that board. If you are signed in and it still fails, run `gh auth refresh -s project`. |
| board columns | Make each column display name your config gives an option of the board's field that holds the columns, as the "Engine settings" row of [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points) declares it. |
| board priority field | Give the board the priority field and options your config declares, in the form the "Engine settings" row of [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points) gives. |
| board sharing | Remove from the board every issue or pull request of another repository. A board Rigger works holds none ([`R-WORK-8`](spec/requirements/R-WORK-8.md)). |
| gate check required | Provision the forge settings [What the owner provisions](../ARCHITECTURE.md#what-the-owner-provisions) lists, with the steps in [Provisioning the gate](#provisioning-the-gate). |
| admission | The line reports admission open, closed or unreadable ([`R-SCHED-17`](spec/requirements/R-SCHED-17.md)). A closed admission passes and names each closer; run [`rigger resume`](../README.md#install-and-usage) to reopen it ([`R-SCHED-175`](spec/requirements/R-SCHED-175.md)). An unreadable one fails and names each path and cause: remove or repair each path, then run `rigger resume`, which changes nothing while a closer is unreadable ([`ARCHITECTURE.md`, "Failure model"](../ARCHITECTURE.md#failure-model)). |
| launchd job | Check the loaded program path and exit timeout against [Installing the launchd job](../README.md#installing-the-launchd-job), then re-install the edited job with those steps. |

A card that seems stuck usually has one of these causes:

- **No acceptance, or one restating the title.** Refused ([`R-CARD-7`](spec/requirements/R-CARD-7.md),
  [`R-CARD-8`](spec/requirements/R-CARD-8.md)).
- **No kind selects it, or it is an epic.** Left on the board and not reported as refused
  ([`R-SCHED-11`](spec/requirements/R-SCHED-11.md)).
- **Two kinds select it.** Refused, naming every kind ([`R-SCHED-12`](spec/requirements/R-SCHED-12.md)).
- **Two labels select different tiers, or different providers, for one role.** Refused, naming the
  role and the labels ([`R-LOOP-13`](spec/requirements/R-LOOP-13.md), [`R-LOOP-16`](spec/requirements/R-LOOP-16.md)).
- **The forge already holds its line of work, or a merged pull request from it, when its work would
  start from the beginning.** Refused, naming what the forge holds
  ([`R-WORK-55`](spec/requirements/R-WORK-55.md)), except where you answered its escalation and the
  states there still start it from the beginning ([`R-WORK-57`](spec/requirements/R-WORK-57.md)).
- **A directory at its workspace path that Rigger may not replace.** The attempt fails, naming the
  path, and nothing changes ([`R-WORK-13`](spec/requirements/R-WORK-13.md)).
- **It carries the escalation label** that [`ARCHITECTURE.md`,
  "Escalation"](../ARCHITECTURE.md#escalation) names. It waits for you, as [Answering
  escalations](#answering-escalations) says ([`R-ESCALATE-10`](spec/requirements/R-ESCALATE-10.md)).

A card's current column and labels are on the board, which holds every card's workflow state
([`R-STATE-1`](spec/requirements/R-STATE-1.md)); what each column and label is declared as is in the "Engine
settings" and "Kinds of work" rows of [`ARCHITECTURE.md`, "Extension
points"](../ARCHITECTURE.md#extension-points) and in [`ARCHITECTURE.md`,
"Escalation"](../ARCHITECTURE.md#escalation), which the reference's [board columns and
labels](reference.md#board-columns-and-labels) links.

### A record Rigger cannot read

Where `rigger run` or `rigger once` stops because a file of its record of process groups cannot be
read as entries, Rigger no longer knows which agents an earlier run left. The message names the file,
in the .rigger/ folder. Rigger starts nothing until you clear it.

If the disk was full, free space first. For a virtual machine, that includes the drive of the computer
that holds its disk. Then:

1. Make sure no agent Rigger started is alive. If the machine, or the virtual machine Rigger runs
   in, has restarted since that run, none is. If not, run `lsof -d cwd` and look for a process working
   under Rigger's worktree folder. End what you find. An agent's process can work elsewhere, so
   restart the machine if you are not sure.
2. Delete the file the message names.
3. Start Rigger again. If it then names a second file, do the same for that one.
