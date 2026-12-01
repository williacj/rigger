ABOUTME: Card 1533: the release workflow that opens a published release's promotion card and pull request, its tests, and what the trial repository showed.

# Card 1533: the release workflow opens the promotion

The acceptance is [card 1533](https://github.com/williacj/rigger/issues/1533). The card owns it;
this entry does not revise it. The work is hand work under `D35` rule 5, because it lands in
`.github/workflows/`.

`.github/workflows/release.yml` runs on the `release` event, activity types `published` and
`released`. Its one job names the `release` environment. Its first step rereads the release from
the forge and fetches `main` and the tag with the job's read-only token. It then decides, opening
nothing where `D36` rule 4 or rule 1 says so. Only after that do the mint, the card, the push of the
branch and the pull request run, the last three with the minted token. Every step is inline and
calls only `git`, `curl`, `openssl`, `node` and coreutils from the runner image.

## What the trial repository showed

The trial ran in `williacj/rigger-release-trial`, a private repository made for it. The actions
were posted on the card before the first write there. Each release ran this card's workflow file as
its tagged commit held it. From `v0.2.0` on, that file is the one at this card's head. `v0.1.0`'s
copy lacked only the line that prints the activity type.

- **The activity types one publish started.** Publishing `v0.3.0` as a release started two runs of
  the workflow: one for `released` and one for `published`, both printed by the runs themselves.
  The concurrency group ran them one after the other: the `released` run opened card #5 and pull
  request #6, and the `published` run then opened nothing, naming #6 as already open. Publishing
  `v0.1.0` also started two runs, the second opening nothing.
- **A prerelease and its edit.** Publishing `v0.2.0` as a prerelease started one run, for
  `published`, which opened nothing because the release is a prerelease. Editing it to be a release
  started one run, for `released`, which opened card #3 and pull request #4.
- **The Actions event policy.** The trial repository held no Actions event policy of its own when
  the real runs started. `GET repos/williacj/rigger-release-trial/actions/policies` answered
  `{"total_count":0,"policies":[]}` at 2026-12-01 00:14 UTC, before `v0.1.0`'s runs, and at 00:26
  UTC, before `v0.3.0`'s. The repository is private. Its organization's and enterprise's policies
  were not read.
- **The observer.** A workflow on `pull_request_target` started a run on each promotion pull
  request. Its first run, on #2, failed in its shell because YAML cut its `run:` line at ` #`. The
  trial's `main` then quoted that line, and its runs on #4 and #6 passed. The run still started on
  #2, which is what the card asks.

The card's comments hold the run links and each pull request's record.

## The tests

`AGENTS.md` keeps the deterministic tier to `git` and `tar`, and running the release job's steps
needs `bash`, `openssl` and `node` as well. So the tests that run the steps are in the host tier,
in `test/release-workflow.test.mjs`. Each declares wiring as its reason, and that its claim depends
on no decision Rigger makes. The workflow is this repository's own and ships in no package
(`D36`, notes). The tests that read the file alone are deterministic, in
`test/release-workflow-file.test.mjs`.

Placing the file in the host tier adds one line to `test/suite.sh`'s host list and changes none.
`.github/workflows/ci.yml`'s host startup check pins `test/suite.sh` by its SHA-256, so that pin
moves to the new file's hash in the same change, as #1333 moved it.

`test/release-workflow-world.mjs` runs each step's `run:` text as `parseWorkflow` reads it from the
file. Each runs under `bash --noprofile --norc -eo pipefail`, the runner's spelling of
`shell: bash`. PATH holds only the runner-image programs the workflow may call and a stand-in
`curl`. The forge's git side is a bare repository served over `file://`. The stand-in `curl`,
`test/release-workflow-curl.mjs`, answers the forge's REST side from a state file, following
GitHub's REST documentation cited at each route. It verifies the App's JWT against the test's key.

No test declares `// proves`. `D36`, notes, adds no requirement row: the workflow is this
repository's own and does not ship. The card's "Requirements" section reads `R-CARD-41` as gaining
no case. So no registered requirement describes what these tests assert. What each covers:

- **The file** (deterministic):
  - the trigger and its activity types;
  - read-only scopes at the top level and in the job;
  - one job naming `release`;
  - where the `secrets` context and the minted token appear;
  - no write to `$GITHUB_ENV`, `$GITHUB_PATH` or git's configuration;
  - the mask before the token is handed on;
  - no `uses:`, `container:` or `services:`;
  - no install, download or code outside the file;
  - no commit status, no merge, and writes only by the three steps;
  - the fixed acceptance decoded from the YAML;
  - one concurrency group per release, never cancelled in progress.
- **A run** (host): the card, its label, body and title. The form check admits that title and body,
  and `acceptanceItems` reads exactly its bullets. Also:
  - the pull request's branch and diff;
  - the journal entry's name, header, tag and each pin's old and new value;
  - each state in the card's contract table, from "no pin behind" to three releases at once;
  - no credential left in git's configuration;
  - the mask in the log;
  - the forge writes a run makes, and the token each uses.

Two runs of one release are serialized by the concurrency group, which the deterministic file
proves is shared by a release's runs and by no two releases. The host test runs both finishing
orders. Two releases' runs share no group, so their steps are interleaved, step by step, in both
orders.

## What a mutation showed

Each row is one `npm run mutation:receipt` run against `c5302e6f`, replacing one anchor that
occurs once in `.github/workflows/release.yml`. Each receipt reads `"mutated": true` and
`"status": "killed"`, with the named test failing on its own assertion and the restored run green.
The card's comments hold each receipt's summary.

| Mutation | What it did | The test that failed |
|---|---|---|
| The prerelease check compares with `never` | a prerelease is promoted | a release event for a prerelease opens nothing |
| A card matches on its title holding the tag anywhere | `v0.1.10`'s card is taken for `v0.1.1`'s | a card whose tag contains another release's tag |
| The closed pull request's check is `true` | a refused promotion is opened again | the owner closed the pull request unmerged |
| A leftover open card is not reused | a second card opens | a leftover of some but not all writes |
| The version check is `true` | a tag naming another version is promoted | the tag is not `v` followed by the version |
| Behind means only "not the tagged commit" | a pin ahead on `main` is moved back | `main` holds a pin ahead of the tagged commit |
| The concurrency group drops the tag | every release shares one group | one group per release (deterministic) |
| The mint step no longer masks the token | the token is handed on unmasked | the token is masked before it is handed on (deterministic) |
