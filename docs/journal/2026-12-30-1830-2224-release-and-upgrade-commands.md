ABOUTME: Records card #2224's two coordinator commands, which publish a release and upgrade the installed engine: what was found while building them, what was run, and what no test can show.

# A release takes one command, and an engine upgrade takes another

`tools/coordinator/publish-release.mjs` and `tools/coordinator/upgrade-engine.mjs` replace the list
of steps the owner pasted for v0.4.0. `tools/coordinator/owner-command.mjs` holds what they share.

**Branch and route.** Branch `rigger-2224`. Kind `change`, built by hand by `engineer` on `claude`.
`rigger.config.mjs` routes the judges, `reviewer` and `architect`, to `codex`.

## What was found

**npm refuses a dry run of a version it already serves.** In npm 11.21.3, `lib/commands/publish.js`
makes the "previously published versions" check whether or not the run is dry, and skips it under
`--force`. A second run of the publish command would therefore stop at its dry run. Where npm serves
the version already, the command runs `npm publish --dry-run --force`. The same file guards the
upload with `if (!dryRun)`, so a forced dry run still publishes nothing.
The hand run below shows the forced dry run succeed on a version npm serves, and npm's modified time for
the package did not move. The refusal without `--force` was read in the source and not run.

**An unloaded job counts as not running.** The engine command can leave the job unloaded, when the
old version's `doctor` fails too. `launchctl print` then exits 113 (`README.md`, "Installing the
launchd job"). A second run that waited for launchd to say `not running` would wait for ever, so it
goes on, and skips the unload.

**The pins are read through `gh`, not a fetch.** The card has the engine command change nothing until
its conditions hold, and a fetch in the engine's checkout moves refs there.

**The stand-ins' first form reached the real repository.** Its git inherited the variables git
exports to a hook. The first commit's hook ran the tests, and they replaced this worktree's index and
ran one `git pull --ff-only` against GitHub, which only read. The hook refused the commit. Checked
straight after: GitHub held only the tags of the four releases, no local tag had been made, and `main`,
this branch and the shared config were as before. The first repair gave the stand-ins'
git a clean environment of its own, and `test/git-environment.test.mjs` refused that in the full
suite, because a test helper may not start git itself. The stand-ins now start git through the
commands' own runner, which uses `gitEnvironment()`, and refuse every transport but a local path.
With `GIT_DIR` and `GIT_INDEX_FILE` exported by hand, the two files then passed 71 of 71, and the
index, `HEAD`, `FETCH_HEAD` and shared config kept their digests.

## Runs at a pseudo-terminal

The tests give the commands a terminal of their own making, so these runs show the real one. Each
command ran under a pseudo-terminal with stand-in `npm`, `npx`, `gh`, `launchctl` and `ps` first on
`PATH`, a home folder made for the run, a local remote, and git refusing `https`. They were made by
hand and are not in the suite. What was seen:

| Command | What was done | What it did |
|---|---|---|
| publish | Ctrl-C at the first question | pushed nothing, ran `npm logout`, exited 1 |
| publish | `yes`, then `no` | pushed the tag through the clone's hook, ran `npm logout`, exited 1 |
| publish | Ctrl-C while `npm publish` ran | said `npm publish failed`, ran `npm logout`, exited 1 |
| publish | `yes` to both that were left | `npm publish` saw a terminal and read a typed code; exited 0 |
| upgrade | Ctrl-C during the wait | changed nothing, exited 1 |
| upgrade | both versions' `doctor` failing | left the job unloaded, said so, exited 1 |
| upgrade | `yes` | unload, install, fast-forward, `doctor`, load; exited 0 |

## What the tests discriminate

The code was written before its tests, so no test was seen to fail first. These receipts stand in
for that. Each row is one `npm run mutation:receipt` run that answered `killed`, every failure an
assertion. They ran at `a8208b34`, except the last four rows and the two for npm's gitHead and
shasum, which ran at `2e110f46`. That commit changes two test titles and nothing else. The commit after it
changes only how the stand-ins start git. Each of the 71 tests failed in at least one run.

| File | The mutation | Tests failed | One of them |
|---|---|---|---|
| `publish-release` | no question before the tag | 20 | run again after the push alone, it asks about npm and the GitHub release only |
| `publish-release` | no question before npm publish | 15 | run again after the push alone, it asks about npm and the GitHub release only |
| `publish-release` | no question before the GitHub release | 8 | run again after the push alone, it asks about npm and the GitHub release only |
| `publish-release` | whether main reaches the commit is not checked | 1 | before its first question it stops where main does not reach the commit |
| `publish-release` | the main run's state is not checked | 2 | before its first question it stops where the commit has no main run |
| `publish-release` | the version is not compared | 1 | before its first question it stops where package.json holds another version |
| `publish-release` | npm ci's failure is ignored | 1 | before its first question it stops where npm ci fails |
| `publish-release` | a dirty clone passes | 1 | before its first question it stops where the clone is not clean after npm ci |
| `publish-release` | a failed dry run passes | 1 | before its first question it stops where the dry run fails |
| `publish-release` | notes that do not name the commit pass | 1 | before its first question it stops where the notes do not name the commit |
| `publish-release` | a gap in the notes passes | 1 | before its first question it stops where the notes hold a gap |
| `publish-release` | an ABOUTME line in the notes passes | 1 | before its first question it stops where the notes hold an ABOUTME line |
| `publish-release` | npm login's failure is not named | 1 | before its first question it stops where npm login fails |
| `publish-release` | an account that does not own the package passes | 1 | before its first question it stops where the account does not own the package |
| `publish-release` | an account with no second factor passes | 1 | before its first question it stops where the account has no second factor |
| `publish-release` | it signs in without a terminal | 1 | without a terminal it stops before it signs in or publishes anything |
| `publish-release` | a refused push is ignored | 1 | where the push is refused, it does nothing after it but sign out |
| `publish-release` | a refused npm publish is ignored | 1 | where npm refuses the publish, it does nothing after it but sign out |
| `publish-release` | a failed GitHub release is ignored | 1 | where the GitHub release fails, it exits non-zero, signed out |
| `publish-release` | npm's answers are not checked | 5 | run again after a finished release, it checks everything, asks nothing and changes nothing, even without a terminal |
| `publish-release` | it waits one minute | 3 | where npm still serves no help through npx after five minutes, it stops without asking about the GitHub release |
| `publish-release` | npm's gitHead is not compared | 1 | where npm still serves no gitHead after five minutes, it stops without asking about the GitHub release |
| `publish-release` | npm's shasum is not compared | 1 | where npm still serves a shasum that is not the dry run's after five minutes, it stops without asking about the GitHub release |
| `publish-release` | npx's answer is not read | 1 | where npm still serves no help through npx after five minutes, it stops without asking about the GitHub release |
| `publish-release` | npx runs in the package's own source | 13 | it merges nothing, posts no marker, and prints commands that hold real values |
| `publish-release` | it forgets that it signed in | 25 | where npm logout fails, it exits non-zero and says so |
| `publish-release` | it signs out of a sign-in it did not make | 6 | where the npm version exists at another commit, it stops and names it |
| `publish-release` | a failed npm logout exits 0 | 1 | where npm logout fails, it exits non-zero and says so |
| `publish-release` | an existing tag is not skipped | 2 | run again after the push alone, it asks about npm and the GitHub release only |
| `publish-release` | an existing npm version is not skipped | 1 | run again after a finished release, it checks everything, asks nothing and changes nothing, even without a terminal |
| `publish-release` | an existing GitHub release is not skipped | 1 | run again after a finished release, it checks everything, asks nothing and changes nothing, even without a terminal |
| `publish-release` | the dry run of a served version is not forced | 2 | run again after a finished release, it checks everything, asks nothing and changes nothing, even without a terminal |
| `publish-release` | a tag at another commit passes | 1 | where the tag exists at another commit, it stops and names it |
| `publish-release` | an npm version at another commit passes | 1 | where the npm version exists at another commit, it stops and names it |
| `publish-release` | the printed command holds a placeholder | 1 | it merges nothing, posts no marker, and prints commands that hold real values |
| `publish-release` | a short SHA is taken | 1 | arguments other than a version, a full SHA and the notes stop it before it starts anything |
| `owner-command` | y and YES are taken as yes | 6 | the answer YES before the GitHub release stops it there, signed out |
| `owner-command` | an empty answer is taken as yes | 3 | an empty answer before the GitHub release stops it there, signed out |
| `owner-command` | a question is asked without a terminal | 1 | without a terminal it stops at the one question left, for the GitHub release |
| `owner-command` | a question is asked without a terminal | 1 | answered yes, but not at a terminal, it exits non-zero and changes nothing |
| `owner-command` | y is taken as yes | 1 | answered y, it exits non-zero and changes nothing |
| `owner-command` | a closed terminal is taken as yes | 1 | answered nothing, it exits non-zero and changes nothing |
| `upgrade-engine` | it asks nothing | 4 | answered yes, but not at a terminal, it exits non-zero and changes nothing |
| `upgrade-engine` | it does not wait | 11 | while node tools/coordinator/sweep.mjs is running, it waits and changes nothing, then upgrades |
| `upgrade-engine` | the pins are not compared | 3 | while the config pin has not moved, it waits and changes nothing, then upgrades |
| `upgrade-engine` | a running launcher is ignored | 7 | while node tools/coordinator/sweep.mjs is running, it waits and changes nothing, then upgrades |
| `upgrade-engine` | a running job is ignored | 1 | while the engine's job is running, it waits and changes nothing, then upgrades |
| `upgrade-engine` | a failed install is ignored | 2 | where the old version does not install, it leaves the job unloaded, says so, and prints a load command with real values |
| `upgrade-engine` | a failed fast-forward is ignored | 1 | where the fast-forward fails, it puts the old version back, loads it once its doctor passes, and exits non-zero naming it |
| `upgrade-engine` | a failed doctor is ignored | 3 | where the old version does not install, it leaves the job unloaded, says so, and prints a load command with real values |
| `upgrade-engine` | it unloads a job that is not loaded | 1 | run again after it left the job unloaded, it upgrades without unloading it |
| `upgrade-engine` | a failed unload is ignored | 1 | where the job cannot be unloaded, it changes nothing and exits non-zero |
| `upgrade-engine` | a failed load is ignored | 1 | where the job cannot be loaded, it exits non-zero and says no version is running |
| `upgrade-engine` | the printed load command holds a placeholder | 2 | where the old version does not install, it leaves the job unloaded, says so, and prints a load command with real values |
| `upgrade-engine` | the old version is not loaded | 3 | where doctor fails, it puts the old version back, loads it once its doctor passes, and exits non-zero naming it |
| `upgrade-engine` | a second argument is ignored | 1 | arguments other than one version stop it before it starts anything |
| `owner-command` | Ctrl-C is taken as yes | 3 | Ctrl-C before the GitHub release stops it there, signed out |
| `publish-release` | it merges a pull request | 1 | it merges nothing, posts no marker, and prints commands that hold real values |
| `upgrade-engine` | it merges a pull request | 1 | it merges nothing and posts no marker |

Two runs gave no verdict, and their claims rest on other rows. Taking a closed terminal's end as `yes`
in the publish tests left the mutant waiting on an input that had ended. The same mutation against the
engine's tests, and the Ctrl-C row, cover it. Taking any number of arguments did the same, and the row
for a second argument replaced it.

## Runs at the change's commit

At `d0a15ae0`, on macOS with Node v26.15.1 and npm 11.21.3, `npm test` exited 0. Only this entry
and a merge of `main` at `b36eacba` follow that commit. The merge brings #2225's journal entry and
`test/judge-dispatch.test.mjs`, and none of this card's files.

```
ℹ tests 11799
ℹ suites 0
ℹ pass 11796
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ todo 2
ℹ duration_ms 353146.857708
```

The full run before it, at `2e110f46`, failed one test of 11799: `every repository a test builds is
built in the one fixture, and no other route reaches git blind`. "What was found" says why.

## The hand run for v0.4.0

The coordinator ran the publish command on 2026-12-30 at `1a8cda9e`, after v0.4.0 was out, with its
arguments naming v0.4.0, the commit and the release notes, and standard input from `/dev/null`. It reached
the real npm and GitHub. Every check passed, it asked nothing, and it exited 0:

```
passed: main reaches b324f8d3113a11298c221d63785e60f543a9f37c, and its main run succeeded
passed: package.json at the commit says 0.4.0

added 148 packages, and audited 149 packages in 1s

40 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm warn install-scripts 2 packages have install scripts not yet covered by allowScripts:
npm warn install-scripts   protobufjs@7.6.6 (postinstall: node scripts/postinstall)
npm warn install-scripts   @swc/core@1.16.30 (postinstall: node postinstall.js)
npm warn install-scripts
npm warn install-scripts Run `npm install-scripts ls` to review, or `npm install-scripts approve <pkg>` to allow.
passed: the clone has its git hooks on, npm ci succeeded, and git status is clean
passed: npm publish --dry-run --force packed cb3a6e45ba903e3de166ae306eb257d0e914df73
passed: the notes name the commit and are finished
skipped: the tag v0.4.0 is already at b324f8d3113a11298c221d63785e60f543a9f37c
skipped: @williacj/rigger@0.4.0 is already on npm at b324f8d3113a11298c221d63785e60f543a9f37c
passed: npm serves @williacj/rigger@0.4.0 from the commit with the dry run's shasum, and npx prints its help
skipped: the GitHub release v0.4.0 already exists
v0.4.0 is published. Once its promotion pull request has merged, upgrade the engine with:
  node tools/coordinator/upgrade-engine.mjs 0.4.0
exit 0
```

The coordinator checked before and after: the tags, the GitHub release and npm's modified time for the
package were unchanged, and the command's temporary folder was gone.

## What stays unproved

- No test shows npm's own second-factor question, or launchd's answers to an unload and a load. The
  next release is the first real run of those parts, as the card says.
- `RIGGER_ENGINE` and `RIGGER_CHECKOUT` were read only in the pseudo-terminal runs. The tests give the
  folders directly.
