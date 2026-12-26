ABOUTME: Card 2126: the README and the guide on upgrading, changing the config and setting up. What supports each claim, what nobody ran, and how the text was checked.

# The README and the guide say how to upgrade, change the config and set up

The work was built by hand on branch `rigger-2126`, from `main` at `bf674e1f`, against acceptance digest
`8aef86acc4e97448cf491b52d824821df778563e64dc68ccb4226d0f96260105`, 8 items. Its route: kind `change`, a
Claude maker, so Codex judges it. It changes documents only, so it adds no test. `README.md` needs the
owner's marker.

## How each claim is known

This is the card's table, word for word.

| # | Claim | Evidence | Run for real |
|---|---|---|---|
| 1 | Stopping `rigger run` ends its agents, and the next attempt lacks work they had not pushed | `ARCHITECTURE.md`, "Supervising `run`", and `R-WORK-25` | no live agent was stopped |
| 1 | After a pause, a maker finishes and its judges rule, and nothing more is claimed | read: `src/scheduling/loop.mjs`. A pull under a closed admission claims nothing, and a merge or a next round needs a pull | no |
| 1 | `rigger run` prints `admission is closed by` only once no card's work is in hand | read: `src/scheduling/loop.mjs` and `src/cli/once.mjs`, at v0.2.0 and `main` | no |
| 1 | 0.3.0 reads and lifts a pause that 0.2.0 made | run on macOS | yes, on macOS |
| 2 | The engine reads its checkout's config, and only a pull changes it | run on macOS with two local clones | not with a merge on GitHub |
| 3 | Rigger runs these programs at these paths on Linux | read: `src/substrate/host.mjs` and `src/substrate/process-table.sh` | **no, not on Linux** |
| 3 | Without `lsof`, once one dispatch ends, a step's or an agent's, every later one is refused | simulated on macOS, with the path pointed at a missing file: a step then a second dispatch, and three at once then a fourth | **no, not on Linux** |
| 4 | Rigger asks for a merge commit every time | read: `src/substrate/forge/repository-write.mjs` | **no, not against GitHub** |
| 4 | A linear history forbids merge commits | GitHub's page on ruleset rules | **no, not against GitHub** |
| 5 | GitHub wants the `workflow` scope to add or update a workflow file | GitHub's page on OAuth scopes | **no, not against GitHub** |
| 6 | The hook refuses the push, and `git remote set-head origin -a` clears it | run on macOS, against a local bare repository | not against GitHub |
| 7 | The package ships no systemd unit | the package's files were listed | yes |
| 7 | A distribution can stop soon after its last terminal closes | `D39`'s table, which calls it a judgment from three gaps measured on WSL2. Microsoft's page says systemd services do not keep it alive | measured on WSL2 for #1459. **Its effect on Rigger was not run** |

**On Linux, nobody has run:** which programs Rigger runs at which paths, and what happens without `lsof`.
**On WSL2, nobody has run:** what the distribution's stopping does to Rigger. That it stops was measured for #1459.
**Against GitHub, nobody has run:**

- a merge where merge commits are not allowed, by the repository's settings or by a linear history rule;
- a push or merge of a workflow file without the `workflow` scope;
- the `pre-push` hook's refusal and its cure, which ran against a local bare repository;
- a config change merged on GitHub and then pulled, which ran between two local clones.

No live agent was stopped, and no pause was watched through a real maker and its judges.

## A sentence the first text had wrong

The card first said that Rigger starts no more agents after its first without `lsof`. Read against the
code, that fails two ways. A provisioning step is a dispatch too, and leaves the same sign, so a config
with a step starts no agent. Both starters set `concurrency: 3`, so three can start before one ends. The
PM corrected the card.

A probe called `dispatch` from `src/execution/run.mjs` at `bf674e1f` on macOS, with `lsof` set to the
missing `/usr/bin/lsof`. Its commands were shell lines, not agents.

| Dispatches | Result |
|---|---|
| a step | exit 0, with the sign `spawn /usr/bin/lsof ENOENT` |
| then a second dispatch | refused, `SIGN_STOPPED` |
| three at once | all three exit 0, each with that sign |
| then a fourth | refused, `SIGN_STOPPED` |
| control, the real `lsof`: a step, then a second | both exit 0, no sign |

## The text against the code

Each was read at `bf674e1f`, but for GitHub's pages, opened on 2026-12-26.

| The text says | Where it was read |
|---|---|
| Rigger merges only by merge commit | `src/substrate/forge/repository-write.mjs`, which sends `merge_method=merge` |
| a linear history rule forbids merge commits | [GitHub's ruleset rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets), "Require linear history" |
| a workflow file needs the `workflow` scope | [GitHub's OAuth scopes](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps) |
| `gh auth refresh -s project,workflow` | `gh auth refresh --help`: `--scopes` takes a comma-separated list |
| the four Linux paths | `src/substrate/host.mjs` and `src/substrate/process-table.sh` |
| this version ships no systemd unit | no file under `templates/` or `src/` is named for it |
| the hook refuses every push while the default branch is unknown | `refuse_unknown` in `templates/githooks/pre-push` |
| Rigger reads its checkout's config, and the gate the default branch's | `consumerConfig` in `src/cli/doctor.mjs`; `defaultConfig` in `scripts/gate-check.mjs` |
| `rigger doctor` does not say the copy is old | no check in `src/cli/doctor.mjs` compares it with the default branch |
| after a pause, judges still rule, and a merge or a next round waits | `attempt`, and `take` under a closed admission, in `src/scheduling/loop.mjs` |
| the `admission is closed by` line comes once no work is in hand | `trigger` and `run` in `src/scheduling/loop.mjs`; `rendered` in `src/cli/once.mjs` |
| under launchd, look in both logs | a kept-up run writes the line to standard output; `src/cli/rigger.mjs` writes a run's last text to standard error where it exits non-zero |
| `rigger resume` also lifts a hold and closes its status issue | `R-SCHED-23` and `R-SCHED-24` |
| Windows can stop the distribution soon after its last terminal closes | `D39`'s table, a judgment from three measured gaps |

## The text against the card

The card's `diff` block, applied to the merge base, gives both files exactly as they are here. With
`card.md` holding the card's body and `scratch` an empty directory, this exits 0 and prints nothing:

```sh
awk '/^```diff/{f=1;next}/^```/{f=0}f' card.md > card.patch
git archive "$(git merge-base origin/main HEAD)" README.md docs/guide.md | tar -x -C scratch
patch -s -p1 -d scratch < card.patch
diff scratch/README.md README.md && diff scratch/docs/guide.md docs/guide.md
```

`git diff --name-only origin/main...HEAD` names `README.md`, `docs/guide.md` and this entry. Neither
document's added lines name a consumer project or a host.

## The checks

`lint:spec-style`, `check:references`, `check:paths`, `check:ids`, `check:words` and `check:headers` each
exit 0 with the text in place, and find nothing.
