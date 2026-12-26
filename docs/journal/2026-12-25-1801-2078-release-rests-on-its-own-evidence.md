ABOUTME: Card #2078's case for `D44`, which supersedes `D34`: the evidence, the options weighed and
what the owner accepts, with the search for `D34`'s citations and the runs behind the change.

# A release rests on its own evidence

**Branch:** `rigger-2078`. **Route:** built by hand by a Claude engineer, because the card changes
`.github/workflows/release.yml` (`D37` rule 5). The coordinator picks its judges, and the owner's
marker ratifies the text (`D37` rule 7).

## The evidence

- `D34` rule 1 tags only the commit a milestone's exit run tested. Its notes name what would reverse
  it: a release "needed from a commit no milestone's exit run tested".
- `v0.2.0` was that release. The owner let it through as a one-off in PV-U99
  (1542#issuecomment-7992218876), and moved its tag in PV-U100 (1542#issuecomment-7997361401).
- `v0.3.0` needs the same exception, which PV-U112 gives (1542#issuecomment-8079312621).
- The status `D44` rule 1 reads exists. On 2026-12-25 the forge held one "ci/main-run" status at
  `v0.2.0`'s tagged commit, `92a6d12d082efec60dd6e8672deeebc976db80a4`: `success`, posted
  2026-12-24T00:08:21Z, "full_ordinary success, full_host success, demo success". It held none at
  `v0.1.0`'s, `1f3175411699244b137582e266606992c2eed599`.
- PV-U113, in the same comment as PV-U112, asks for a lasting rule: a release between milestones may
  tag any commit of `main` whose full main run passed, and a milestone's release keeps its rule.

## The options weighed

| Option | Why it was taken or left |
|---|---|
| Keep `D34`, with an exception for each release | Left. Each release between milestones stops for the owner. |
| Amend `D34` | Left. It changes what rule 1 means, and the register's preamble gives that to a later decision. |
| Require an exit run for every release | Left. An exit run works real cards with real agents, and there is no milestone to run one for. |
| Admit only the first commit that passes after the bump, as PV-U100 and PV-U112 do | Left. PV-U113 says any commit of `main` whose main run passed. |
| Require a passed main run of a milestone's release too | Left. It could leave no commit holding both, and PV-U113 keeps that release's rule. |
| Rest a milestone's release on its exit run and every other on its own main run | Taken, as `D44`. |

## What the owner accepts

- The main run works no real cards. A release between milestones can ship a fault only real cards
  show, as `v0.2.0` did with #1969 and #1993.
- `D36` rule 2 then promotes the installed engine and the two pins to that commit, which no exit run
  tested. PV-U113 does not spell this out.
- A main run that failed and then passed on a rerun counts as passed. PV-U113 does not spell this out.
- A session holding the owner's token can write the status.

## The status's name carries no backticks

The card first gave `D44` rule 1 the status's name as a code span. `npm run check:paths` read it as a
path and exited 1, and CI's `fast` job runs that check. The card's author put the name in quotation
marks instead. No acceptance item changed.

## Every citation of `D34`

`git grep -nw D34` at `48e7fb4fd913465075e3ce81d510d49d0dd118c6`, this branch's base, found these:

| File | What became of it |
|---|---|
| `.github/workflows/release.yml` | One citation, of rules 2 and 3. It now names `D44`, whose rules keep those numbers. |
| `test/release-workflow-world.mjs` | The same text, held word for word. It now names `D44` (`D33` rule 3). |
| `docs/spec/decisions/D7.md` | One citation, in the sentence the card replaces. `D44` stands there. |
| `docs/spec/decisions/D36.md` | Six. Five state the rule in force and now name `D44`. The sixth, "settles the question `D34`'s notes leave open", stays, because it speaks of those notes. |
| `docs/spec/decisions/D34.md` | Deleted. Its body is in `docs/spec/decisions-retired.md`. |
| `docs/testing-suite-health.md` | Stays. It records past audits. |
| `docs/spikes/existing-suite-audit.json` | Stays. It is an immutable historical audit. |
| Six entries in `docs/journal/` | Stay. A journal entry keeps its text. |

`docs/spec/decisions/D38.md` cited `D7` rule 4 for the exit run and no `D34`. It rests on the same
claim, so the card moves it to `D44` rule 1.

## The runs

These ran on macOS arm64 with Node v26.15.1, at commit
`29ef8df4211be1b3ddbc01875be0352ed46c921e`. Later commits on the branch add this entry and replace
`#NNN` with the pull request's number in three decisions' statuses. They change neither
`.github/workflows/release.yml` nor `test/release-workflow*`.

The first `npm run test:host -- test/release-workflow.test.mjs` there exited 7 before any test began,
with `Cannot find package '@temporalio/client'`. The worktree's dependencies were not installed.
After `npm ci`, which changed no tracked file, the same command exited 0. Process ids and socket
addresses are redacted:

```
> @williacj/rigger@0.2.0 test:host
> sh test/suite.sh --host test/release-workflow.test.mjs

macos-27.2.1-arm64-node26
temporal dev server: started at <address>, process group <pid>; ready, the default Namespace describes
✔ the node recorder records, for each call form in its table of http and https get and request through node's default agent, the method node gives the request (68.843125ms)
✔ the write gate refuses an issue opened by a step other than the one that opens the promotion card (924.75925ms)
✔ a promotion with both pins behind checks credentials, card, pull, pins and journal (3407.600042ms)
✔ a promotion with distinct old pins records the labelled old and new values (3086.32225ms)
✔ a promotion's card carries the label type:promotion (3069.513667ms)
✔ where main's config changes only its topic rule, beside comments naming other rules, the promotion's branch, and a rerun's recovery, follow the rule main exports (5120.843875ms)
✔ given the owner closed a release's promotion pull request unmerged and main's topic rule then changed, running again opens nothing and its log names the closed pull request (4576.8045ms)
✔ for every config main holds, a run either refuses it, naming rigger.config.mjs and opening nothing, or opens its promotion from the branch Node's import of the config names (57948.422334ms)
✔ given main's config names no topic rule, the run fails, its log names rigger.config.mjs, and it opens nothing (1857.023958ms)
✔ given one pin behind and the other at or ahead of the tagged commit, the pull request changes only the pin that was behind (4802.42475ms)
✔ given main's pin file names a pin's key again, in a comment and in a job's env, the run reads and moves only the pin in the file's top-level env (2761.035458ms)
✔ given main's pin file in a form whose value YAML may read otherwise than its pin line shows, the run fails, its log names the file, and it opens nothing (6129.156083ms)
✔ given a published release and no pin behind, the run opens nothing and its log names that no pin is behind (1468.169041ms)
✔ given a published release whose tagged commit main does not reach, the run opens nothing and its log names the tagged commit (1430.430541ms)
✔ given a published release whose tag is not v followed by package.json's version at the tagged commit, the run opens nothing and its log names the tag and the version (1281.801333ms)
✔ given a release event for a draft, the run opens nothing (1040.19025ms)
✔ given a release event for a prerelease, the run opens nothing (1061.849959ms)
✔ given a prerelease edited to be neither a draft nor a prerelease, exactly one promotion card and one promotion pull request for the release are open afterwards (4496.343458ms)
✔ given a release event for a release the forge no longer holds, deleted or unpublished, the run opens nothing (2817.621208ms)
✔ given a pin line at main absent or naming no full 40-hex SHA, the run fails and its log names the file (3939.336041ms)
✔ given a pin naming a commit whose ancestry the run cannot read, the run fails and its log names the pin (1826.953417ms)
✔ given a release with an open promotion card and pull request, running again opens no second card or pull request (4619.6955ms)
✔ given the owner closed a release's promotion pull request unmerged, running again opens nothing and its log names the closed pull request (4560.600666ms)
✔ given the owner closed a release's promotion card and no promotion pull request exists, running again opens nothing and its log names the closed card (2184.466417ms)
✔ given an earlier run left some but not all of its writes, running again leaves exactly one promotion card and pull request for the release (9511.301584ms)
✔ given an open promotion card for a release whose tag contains another release's tag, a run for the other release opens that release's own card (3045.215959ms)
✔ given a read of the release's existing promotion cards or pull requests fails, the run fails and its log names that read (4693.054166ms)
✔ given the forge refuses minting the release App's token, the run fails and its log names the mint (3511.633834ms)
✔ given the forge refuses the push of the promotion branch, the run fails and its log names the push (2421.544667ms)
✔ given the forge refuses opening the promotion card, the run fails and its log names that write (2156.011625ms)
✔ given the forge refuses opening the promotion pull request, the run fails and its log names that write (2621.959084ms)
✔ given a merge to main sets one pin ahead of the tagged commit before the release job's first step or between two of its steps, the pull request's merge base is a main the run saw, and its diff moves exactly the pins behind there (14564.092458ms)
✔ given an earlier release's promotion is open, a later release's run leaves the earlier card and pull request open and unchanged (7113.354917ms)
✔ given two runs for the same release, which its one concurrency group runs one after the other in either finishing order, exactly one promotion card and pull request exist for it (10210.9105ms)
✔ given two releases' runs overlapping, in either finishing order, each release has exactly one promotion card and pull request (11595.596208ms)
✔ given three releases published while the first one's run is in progress, each release has exactly one promotion card once every run has ended (14903.301459ms)
ℹ tests 36
ℹ suites 0
ℹ pass 36
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 212226.4255
temporal dev server: stopped at <address>; no process left in group <pid>, and nothing listens there
temporal dev server: 0 test files read the run's <address>: none
```

The commit's own hook ran `npm test` on `test/release-workflow-file.test.mjs`: 10 tests, 10 passed.

`npm run check:references`, `npm run check:ids`, `npm run lint:spec-style`, `npm run check:paths`,
`npm run check:words` and `npm run check:headers` each exited 0 on the tree of that commit.
