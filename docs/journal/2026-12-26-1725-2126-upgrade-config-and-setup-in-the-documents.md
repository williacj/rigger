ABOUTME: Card 2126: the README and the guide on upgrading, changing the config and setting up. What supports each claim, what nobody ran, and how the text was checked.

# The README and the guide say how to upgrade, change the config and set up

The work was built by hand on branch `rigger-2126`, from `main` at `bf674e1f`, against acceptance digest
`6d4281080dde86281ebb0ec4cdff65a058b051bd96cbb81a001b51f0154fefef`, 8 items. Its route: kind `change`, a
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
| 2 | Without a pin, the engine uses its checkout's `rigger.config.mjs` and the gate uses the default branch's. A merged change reaches the gate at once, and the engine only after a pull and a new start | `R-CONFIG-2`. Run on macOS with local clones, by calling the engine's, the gate's and `rigger doctor`'s own readers. A process that had read the config kept it after the pull | not with a merge on GitHub, or a whole `rigger run` |
| 2 | With a pin, both use the config at the commit it names. A change to `rigger.config.mjs` alone changed neither after a pull and a new start. Moving the pin changed the gate at once, and the engine after a pull and a new start | `R-CONFIG-1` and `R-CONFIG-3` to `R-CONFIG-5`. Run the same way | not with a merge on GitHub, or a whole `rigger run` |
| 2 | `rigger doctor` checks the old config before a pull, and passes it without saying it is old. With a pin, it checks the config at the pin's commit, and correcting the file alone left it refused | run the same way | not as a whole `rigger doctor` |
| 2 | No setting takes effect without a new start | read: `ARCHITECTURE.md`, "Live settings", names three that will. At `bf674e1f` nothing in the engine calls `src/config/live.mjs`, and `rigger run` reads `clock.poll` once. The Temporal cards change that | no |
| 3 | Rigger runs these programs at these paths on Linux | read: `src/substrate/host.mjs` and `src/substrate/process-table.sh` | **no, not on Linux** |
| 3 | Without `lsof`, once one dispatch ends, a step's or an agent's, every later one is refused | simulated on macOS, with the path pointed at a missing file: a step then a second dispatch, and three at once then a fourth | **no, not on Linux** |
| 4 | Rigger asks for a merge commit every time | read: `src/substrate/forge/repository-write.mjs` | **no, not against GitHub** |
| 4 | A linear history forbids merge commits | GitHub's page on ruleset rules | **no, not against GitHub** |
| 5 | GitHub wants the `workflow` scope to add or update a workflow file | GitHub's page on OAuth scopes | **no, not against GitHub** |
| 6 | The hook refuses the push, and `git remote set-head origin -a` clears it | run on macOS, against a local bare repository | not against GitHub |
| 7 | The package ships no systemd unit | the package's files were listed | yes |
| 7 | A distribution can stop soon after its last terminal closes | `D39`'s table, which calls it a judgment from three gaps measured on WSL2. Microsoft's page says systemd services do not keep it alive | the gaps were measured on WSL2 for #1459, and the stop is a judgment from them. **Its effect on Rigger was not run** |

**On Linux, nobody has run:** which programs Rigger runs at which paths, and what happens without `lsof`.
**On WSL2, nobody has run:** what the distribution's stopping does to Rigger.
#1459 measured three gaps there. That the distribution stops is a judgment from them, as `D39` says.
**Against GitHub, nobody has run:**

- a merge where merge commits are not allowed, by the repository's settings or by a linear history rule;
- a push or merge of a workflow file without the `workflow` scope;
- the `pre-push` hook's refusal and its cure, which ran against a local bare repository;
- a config or pin change merged on GitHub and then pulled, which ran between local clones.

No live agent was stopped, and no pause was watched through a real maker and its judges.

## Two passages the first text had wrong

**Without `lsof`.** The card first said that Rigger starts no more agents after its first. Read against
the code, that fails two ways. A provisioning step is a dispatch too, and leaves the same sign, so a config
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

**A config with a pin.** Both judges of round one, at `a3c3322b`, found that the guide promised a merged
config change at the next start, which is false where `rigger.pin.json` still names an older commit.
This entry's own check of that text had missed it. The PM corrected the card.

A probe then called the engine's `consumerConfig` and the gate's `defaultConfig`, each step in a new
process. It used two scratch repositories, a stand-in for the default branch and its engine's checkout,
and read `concurrency` in each. The gate's reads of GitHub were `git show` in the first.

| Step | Engine | Gate |
|---|---|---|
| 1 at the start, no pin | 1 | 1 |
| 2 merged | 1 | 2 |
| pulled | 2 | 2 |
| a pin added at that commit, pulled | 2 | 2 |
| 3 merged alone, pulled | 2 | 2 |
| the pin moved to that commit | 2 | 3 |
| pulled | 3 | 3 |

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
| a pin decides which config both use | the same two, which read `rigger.pin.json` before the config, and `R-CONFIG-1` to `R-CONFIG-5` |
| Rigger uses a change when `rigger run` next starts | `src/cli/once.mjs` reads the config once, at the start. No module in `src/` imports `src/config/live.mjs` |
| with a pin, `rigger doctor` checks the config at its commit | `configValidity` in `src/cli/doctor.mjs`, through `consumerConfig` |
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
