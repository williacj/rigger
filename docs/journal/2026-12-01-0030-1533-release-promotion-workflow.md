ABOUTME: Card 1533: the release workflow that opens a published release's promotion card and pull request, its tests, and what the trial repository showed.

# Card 1533: the release workflow opens the promotion

The acceptance is [card 1533](https://github.com/williacj/rigger/issues/1533). The card owns it;
this entry does not revise it. The work is hand work under `D35` rule 5, because it lands in
`.github/workflows/`.

`.github/workflows/release.yml` runs on the `release` event, activity types `published` and
`released`. Its one job names the `release` environment. Its first step rereads the release from
the forge and fetches `main` and the tag with the job's read-only token. It then decides, opening
nothing where `D36` rule 4 or rule 1 says so. Only after that do the mint, the card, the push of the
branch and the pull request run, the last three with the minted token. The branch is the one the
topic rule in `rigger.config.mjs` at the `main` the run read names for the card. The workflow reads
that rule as text and never runs the file. A release's tagged copy of the workflow can be older than
`main`'s config, so round 1's hardcoded `rigger-` prefix could name a branch the rule no longer
names, which round 1's reviewer found. Every step is inline and
calls only `git`, `curl`, `openssl`, `node` and coreutils from the runner image.

## What the trial repository showed

The trial ran in `williacj/rigger-release-trial`, a private repository made for it. Each round's
actions were posted on the card before its first write there. Each release ran this card's workflow
file as its tagged commit held it.

- **Round 2, on the workflow at this card's head.** `v0.4.0` and `v0.5.0` hold the revised
  `release.yml` (blob `ed39cd29`), and the trial's `main` holds a `rigger.config.mjs` naming
  `trial-{number}`. Publishing `v0.4.0` started two runs. The `published` run opened card #7 and
  pull request #8 from `trial-7`. The `released` run opened nothing, naming #8 as already open.
  Publishing `v0.5.0` as a prerelease started one run, for `published`, which opened nothing.
  Editing it to be a release started one, for `released`, which opened card #9 and pull request #10
  from `trial-9`. In round 2, `published` ran first; in round 1's `v0.3.0`, `released` did.
- **Round 1, on the workflow before the topic-rule fix.** `v0.1.0` to `v0.3.0` showed the same
  activity types and outcomes: cards #1, #3 and #5, and pull requests #2, #4 and #6. Its `v0.1.0`
  copy lacked the line printing the activity type.
- **The Actions event policy.** The trial repository held no Actions event policy of its own when
  the real runs started. `GET repos/williacj/rigger-release-trial/actions/policies` answered
  `{"total_count":0,"policies":[]}` before `v0.1.0`'s, `v0.3.0`'s and `v0.4.0`'s runs. The
  repository is private. Its organization's and enterprise's policies were not read.
- **The observer.** A workflow on `pull_request_target` started a run on each promotion pull
  request. Its first run, on #2, failed in its shell because YAML cut its `run:` line at ` #`. The
  trial's `main` then quoted that line, and every later run passed, including those on #8 and #10.

The card's comments hold the run links and each pull request's record.

## The tests

`AGENTS.md` keeps the deterministic tier to `git` and `tar`, and running the release job's steps
needs `bash`, `openssl` and `node` as well. So the tests that run the steps are in the host tier,
in `test/release-workflow.test.mjs`, and each declares wiring as its reason. The tests that read
the file alone are deterministic, in `test/release-workflow-file.test.mjs`.

Placing the file in the host tier adds one line to `test/suite.sh`'s host list and changes none.
`.github/workflows/ci.yml`'s host startup check pins `test/suite.sh` by its SHA-256, so that pin
moves to the new file's hash in the same change, as #1333 moved it.

`test/release-workflow-world.mjs` runs each step's `run:` text as `parseWorkflow` reads it from the
file. Each runs under `bash --noprofile --norc -eo pipefail`, the runner's spelling of
`shell: bash`. PATH holds only the runner-image programs the workflow may call and a stand-in
`curl`. The forge's git side is a bare repository served over `file://`. The stand-in `curl`,
`test/release-workflow-curl.mjs`, answers the forge's REST side from a state file, following
GitHub's REST documentation cited at each route. It refuses any URL outside the forge's API, and it
verifies the App's JWT against the test's key. For each step the runner records what the step was
handed, the key or the token, and which forge writes it made.

### What each test depends on

No test declares `// proves`. `D36`, notes, adds no requirement row: the workflow is this
repository's own and does not ship. So no registered requirement describes what the workflow does,
and the tests of its behaviour declare that their claim depends on no decision Rigger makes.

Two host tests do depend on Rigger's decisions, and say so:

- "checkAcceptanceForm admits the title and body the workflow writes" depends on `R-CARD-8`, the
  admission `checkAcceptanceForm` in `src/workflow/form-check.mjs` makes;
- "acceptanceItems reads exactly the fixed acceptance's bullets" depends on `R-CARD-12`, the items
  `acceptanceItems` reads from a body's source text.

Each names a deterministic counterpart in `test/release-workflow-file.test.mjs` that runs the same
decision on the fixed acceptance itself. The decisions' own deterministic proofs are in
`test/form-check.test.mjs`, such as "any card whose section holds a plain bullet that does not
restate its title is not refused". The card's "Requirements" section reads `R-CARD-41` as gaining
no case, and these tests add none to `R-CARD-8` or `R-CARD-12`, so neither declares `// proves`.

### The file's assertions, and the item each serves

Round 1's judges found three assertions that read a spelling rather than a fact: the order of the
activity types, the literal masking command, and a count of textual token references. An
independent reviewer then tried behaviour-preserving edits against the file and found more, such as
comments and log text tripping word searches, `node --eval`, the object form of `environment:` and a
`format()` group. It also found three real breaks that passed, such as `node < file`. The file now
reads the parsed workflow:

- the expressions (`${{ … }}` and `if:`) where a context can be reached;
- the commands a script runs, read by `commandsOf` in `test/release-workflow-world.mjs`, with
  comments and quoted text set aside;
- never a step's name, id or env variable's name, a comment or a log message.

A fact only a run shows, such as the masking, is proved by running the step. What remains, by the
card's acceptance item:

| Assertion | Item |
|---|---|
| `on:` has exactly one key, `release` | the release event is the only trigger |
| the set of `on.release.types` is `published` and `released`, in any order | the activity types are listed |
| every permission, at the top level and in each job, is `read` or `none`, or `read-all` | read scopes only |
| exactly one job names `release`, as a name or an object's `name` | one job names `release` |
| at most one step's expressions reach `secrets`, it is in the release job, and no expression above the steps does | only the mint step references `secrets` |
| the steps whose expressions read the minting step's outputs number at most three and come after it, and no expression above the steps reads `steps` | the token reaches only three steps |
| no step redirects to `$GITHUB_ENV`, `$GITHUB_PATH` or a git configuration file, or runs `git config` | no token or key in those places |
| no step of the release job has `uses:` | no `uses:` |
| each command's first word is a runner-image program, a shell builtin or a function its script defines | inline code or runner programs only |
| `node` runs only inline text, with no preload and nothing on its standard input, and `git` is given no hook, alias or helper | nothing installed, downloaded or run from a file |
| the release job has no `container:` and no `services:` | no container or services |
| no step's script or env names a `statuses`, `check-runs` or `check-suites` endpoint | no commit status |
| no step's script names a merge endpoint, `auto_merge`, `enablePullRequestAutoMerge` or GraphQL | no merge, no automatic merge |
| no `curl` asks for `PATCH`, `PUT` or `DELETE`, and no `git push` deletes, mirrors, pushes every branch or pushes tags | writes only push, card and pull request |
| some value the parsed file holds equals the fixed acceptance | the fixed acceptance decoded from the YAML |
| the group that applies, evaluated for one release's two events, is one; for four releases, four | one group per release, never cancelled |

The runtime half of three items is in the host file:
- "the one step handed the App's private key is the step that mints the token";
- "each step handed the minted token pushes the promotion branch, opens the card or opens the pull
  request, and only such steps do";
- "the step that mints the token masks it in the run's log before any later step runs, and no step
  prints it unmasked".

The same reviewer found host assertions bound to spellings, and these now read facts instead:
- the scratch path of the run's repository;
- the parent commit as the base;
- a single first step as the one that reads `main`;
- the journal's table columns;
- the log's exact sentences, where the card asks only that the log names a fact.

The runner now reads the condition and expression forms the forge does, any `shell: bash` level,
and curl's long and attached options. Its PATH holds the runner image's text tools.

### What the host tests cover

- the card, its label, body and title;
- the pull request's branch, from the topic rule in `rigger.config.mjs` at the `main` the run read,
  including a `main` whose rule names `promotion-{number}`, a recovery on that branch, and a `main`
  whose config names no rule;
- the diff, and the journal entry's name, header, tag and each pin's old and new value;
- each state in the card's contract table, from "no pin behind" to three releases at once;
- where the key and the token reach, the mask, and no credential left in git's configuration;
- the forge writes a run makes, and the token each uses.

Two runs of one release are serialized by the concurrency group, which the deterministic file
proves is shared by a release's runs and by no two releases. The host test runs both finishing
orders. Two releases' runs share no group, so their steps are interleaved, step by step, in both
orders.

## What a mutation showed

Each row is one `npm run mutation:receipt` run against `1fb9ae35`, replacing one anchor that
occurs once in `.github/workflows/release.yml`. Each receipt reads `"mutated": true` and
`"status": "killed"`, with the named test failing on its own assertion and the restored run green.
The card's comments hold each receipt's summary, and round 1's against `c5302e6f`.

| Mutation | What it did | The test that failed |
|---|---|---|
| The prerelease check compares with `never` | a prerelease is promoted | a release event for a prerelease opens nothing |
| A card matches on its title holding the tag anywhere | `v0.1.10`'s card is taken for `v0.1.1`'s | a card whose tag contains another release's tag |
| The closed pull request's check is `true` | a refused promotion is opened again | the owner closed the pull request unmerged |
| A leftover open card is not reused | a second card opens | a leftover of some but not all writes |
| The version check is `true` | a tag naming another version is promoted | the tag is not `v` followed by the version |
| Behind means only "not the tagged commit" | a pin ahead on `main` is moved back | `main` holds a pin ahead of the tagged commit |
| The concurrency group drops the tag | every release shares one group | one group per release (deterministic) |
| The mint step no longer masks the token | the token reaches the log unmasked | the minting step masks it before any later step runs |
| A new card's branch is `rigger-<card>` whatever the rule | the branch ignores `main`'s topic rule | `main`'s config changes only its topic rule |
