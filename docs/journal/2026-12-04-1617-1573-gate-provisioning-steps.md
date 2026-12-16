ABOUTME: Journal for #1573: the guide's gate-provisioning steps, run in order against a scratch repository until doctor's gate line passed, and the GitHub docs the README's plan prerequisite cites.

# #1573: provisioning the gate from the guide's steps, on a scratch repository

## The scratch repository

The proof ran against `williacj/rigger-gate-trial-1573`. The user account `williacj` owns it, and it
is public. Its default branch is `main`, made by `gh repo create --add-readme`. Its board is the
Projects v2 board `williacj` user project 15, linked to the repository. Before the first command
ran against it, the card's comment
https://github.com/williacj/rigger/issues/1573#issuecomment-7367228995 named the repository and
listed the commands.

## Rigger's version

Every verb ran from the published package as `npx -y @williacj/rigger@latest <verb>`, never from a
source checkout (`R-SAFE-5`). `npm view @williacj/rigger version` answered `0.1.0` on 2026-12-02
and on 2026-12-04. The `init` that wrote the scratch repository's files is 0.1.0's. The workflow it
wrote pins `RIGGER_COMMIT: 1f3175411699244b137582e266606992c2eed599`.

## Before the section's steps

| Command | Exit status | What it answered |
|---|---|---|
| `gh repo create williacj/rigger-gate-trial-1573 --public --add-readme --description "..."` | 0 | the repository |
| `gh project create --owner williacj --title rigger-gate-trial-1573` | 0 | board number 15 |
| `gh project link 15 --owner williacj --repo williacj/rigger-gate-trial-1573` | 0 | |
| `gh repo clone williacj/rigger-gate-trial-1573 <clone>` | 0 | |
| `npx -y @williacj/rigger@latest init` | 0 | `rigger init: wrote 17 of 17 files` |
| `board.project` set from `'PROJECT_NUMBER'` to `15` in `rigger.config.mjs`, by hand | n/a | |
| `npx -y @williacj/rigger@latest setup-board` | 0 | `rigger setup-board: 14 writes to board 15` |
| `npx -y @williacj/rigger@latest doctor` | 1 | 15 of 16 checks passed; "gate check required" failed |

That first `doctor` run's gate line read: `failed     gate check required: rigger/gate is not
required on main; add an active required-status-check rule; environment gate is absent, or not
readable with this token; williacj/rigger-gate-trial-1573 is public and holds no Actions event
policy of its own; add one that covers .github/workflows/rigger-gate.yml and allows its events
(ARCHITECTURE.md, "What the owner provisions")`.

## The section's steps, as run

The commands run are those of `docs/guide.md` at commit `9f5ac834`, "Provisioning the gate". The
placeholders were filled as `<owner>/<repo>` = `williacj/rigger-gate-trial-1573`,
`<default-branch>` = `main` and `<app-id>` = `6065267`. `<key-file>` stays the section's
placeholder: it was the key file the owner downloaded. Every command ran in the scratch
repository's clone.

| Step | Command | Exit status |
|---|---|---|
| 1 | `git switch -c rigger-gate-workflow` | 0 |
| 1 | `git add .github/workflows/rigger-gate.yml rigger.config.mjs` | 0 |
| 1 | `git commit -m "Add Rigger's gate workflow and config"` | 0 |
| 1 | `git push -u origin rigger-gate-workflow` | 0 |
| 1 | `gh pr create --repo williacj/rigger-gate-trial-1573 --base main --head rigger-gate-workflow --title "Add Rigger's gate workflow and config" --body "The gate workflow and config rigger init wrote."` | 0 |
| 1 | `gh pr merge rigger-gate-workflow --repo williacj/rigger-gate-trial-1573 --merge --delete-branch` | 0 |
| 2 | The owner created the GitHub App `rigger-gate-trial-1573` in GitHub's web UI, owned by `williacj`, with Commit statuses (write), no webhook, installable only on that account. Its id is 6065267. | UI |
| 3 | The owner installed it in GitHub's web UI on `williacj/rigger-gate-trial-1573` alone. | UI |
| 4 | `gh api -X PUT repos/williacj/rigger-gate-trial-1573/environments/gate -F can_admins_bypass=false` | 0 |
| 5 | `gh api -X PUT repos/williacj/rigger-gate-trial-1573/environments/gate -F can_admins_bypass=false -F 'deployment_branch_policy[protected_branches]=false' -F 'deployment_branch_policy[custom_branch_policies]=true'` | 0 |
| 5 | `gh api -X POST repos/williacj/rigger-gate-trial-1573/environments/gate/deployment-branch-policies -f name=main -f type=branch` | 0 |
| 6 | `gh variable set GATE_APP_ID --repo williacj/rigger-gate-trial-1573 --env gate --body 6065267` | 0 |
| 7 | `gh secret set GATE_APP_PRIVATE_KEY --repo williacj/rigger-gate-trial-1573 --env gate < <key-file>` | 0 |
| 8 | `gh api -X POST repos/williacj/rigger-gate-trial-1573/rulesets --input -`, with the section's body and `"integration_id": 6065267` | 0 |
| 9 | `gh api -X POST repos/williacj/rigger-gate-trial-1573/actions/policies -H 'X-GitHub-Api-Version: 2026-03-10' --input -`, with the section's body | 0 |
| 10 | `npx -y @williacj/rigger@latest doctor` | 0 |

Step 1 merged the scratch repository's pull request #1 as `428cee0`. The workflow did not run on
that pull request, because the forge runs it from the default branch, which did not yet hold it.

Step 10's `doctor` printed `rigger doctor: 16 of 16 checks passed`, and its gate line read:

> `ok         gate check required: rigger/gate is required on main; environment gate, GATE_APP_ID and GATE_APP_PRIVATE_KEY pass; Actions event policy "rigger gate events" covers .github/workflows/rigger-gate.yml and allows its events`

## `can_admins_bypass`

GitHub's REST page for environments lists no `can_admins_bypass` body parameter for the PUT
(https://docs.github.com/en/rest/deployments/environments, read 2026-12-02). The PUT accepted it
anyway. Step 4's answer held `"can_admins_bypass":false`, and so did step 5's PUT, which sent it
again. A read after step 10, `gh api repos/williacj/rigger-gate-trial-1573/environments/gate --jq
'{can_admins_bypass, deployment_branch_policy}'`, answered
`{"can_admins_bypass":false,"deployment_branch_policy":{"custom_branch_policies":true,"protected_branches":false}}`.
The setting held. Step 5 resends it because this run did not measure whether a PUT that omits it
keeps it.

## The plans GitHub's documentation names

Read on 2026-12-02.

- Rulesets, at
  https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets:
  "Rulesets are available in public repositories with GitHub Free and GitHub Free for
  organizations, and in public and private repositories with GitHub Pro, GitHub Team, and GitHub
  Enterprise Cloud."
- Environments, at https://docs.github.com/en/rest/deployments/environments: "For access to
  environments, environment secrets, and deployment branches in private or internal repositories,
  you must use GitHub Pro, GitHub Team, or GitHub Enterprise."
- The Actions event policy: the REST page https://docs.github.com/en/rest/actions/policies names
  no plan that offers repository Actions policies. Its only plan sentence is about one enforcement
  level: "(evaluate is only available with GitHub Enterprise)".

## Forge objects the proof created

| Object | Removed afterwards |
|---|---|
| the repository `williacj/rigger-gate-trial-1573` | no; kept until the judges rule |
| the board, `williacj` user project 15 | no; kept until the judges rule |
| the GitHub App `rigger-gate-trial-1573` (id 6065267) and its installation | no; kept until the judges rule |
| the environment `gate`, with its branch policy `main`, its variable and its secret | no; it goes with the repository |
| the ruleset "rigger gate" (id 28788988) | no; it goes with the repository |
| the Actions event policy "rigger gate events" (id 23556) | no; it goes with the repository |
| the scratch repository's pull request #1 | no; it goes with the repository |

## What surfaced

The first commit of the guide failed the suite: `test/path-check.test.mjs` read a backticked
`rigger/gate` in a step's heading as a path. The heading now quotes the context instead. No command
changed.

The gate check reads `rigger.config.mjs` from the default branch (`scripts/gate-check.mjs`), so
step 1 commits the config with the workflow. Without the config there, the gate refuses every pull
request even though `doctor`'s line passes.

While this card was open, main gained the `setup-gate` requirements (`R-GATE-10` onward) and the
`init` and systemd proposals. At this card's merge of main, no verb `setup-gate`, no systemd unit
and no change to `init` is in `src/` or `templates/`. So the guide names no `setup-gate` shortcut,
and its platform note still says the package ships no supervisor on Linux or WSL2.
