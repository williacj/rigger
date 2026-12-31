<!-- ABOUTME: Journal for card #2013: the gate and self-hosting checks rule on covered pull requests alone, with the runs that show it. -->

# #2013: both checks speak only for the pull requests the gate covers

## The change

`coverageOf` in `scripts/gate-check.mjs` holds the card's three conditions. The gate script's three
modes call it, and `.github/scripts/self-hosting-check.mjs` imports it. It answers one of three
things: covered, not covered with the condition that fails, or that the default branch could not be
read. The code change is `1ded60fd`, on the base `410989a1`. `35745085` changes one test after it.
Neither moves a pin, so both checks run as before until a release moves theirs (`D36`).

## The tests that changed on purpose

None of the seven declares a requirement.

| Test, by the start of its name | What it checked | What checks it now |
|---|---|---|
| `on an issue event for a card with two open pull requests` | every open pull request from the card's branch is mapped | itself, for the covered one; one into another base is not covered |
| `the script loads the config from the default branch` | the config is neither the base's nor the head's | itself, for the head; a covered pull request's base is the default branch |
| `the script refuses a pull request from a fork` | a refusal on the head, and no marker read | itself: no head, exit 2, the condition named and no marker read |
| `the script refuses a pull request that is no longer open` | the same, for a merged one | itself, for a merged and a closed one |
| `a pull request from a fork, or whose head repository was deleted, fails` | a refusal on the head, and no marker read | itself: no head, exit 2, the condition named and no marker read |
| `the check takes the topic rule from the default branch's config` | the topic is neither the base's nor the head's | itself, for the head; a covered pull request's base is the default branch |
| `the script's config read is defaultConfig` | the import line of one name | itself, with `coverageOf` imported beside it |

In `test/network-boundary.test.mjs`, `REVIEWED_SITES` loses the two rows of the lines that left
`rule` and gains a row for each of the four calls to `coverageOf` in `scripts/gate-check.mjs`.

## What each added or changed test catches

Each row is `npm run mutation:receipt` on the file the test is in, with a name pattern selecting the
added and changed tests: 9 in `test/gate-check.test.mjs`, 5 in `test/self-hosting-check.test.mjs`.
Every receipt found its anchor once and answered `killed`. Each file's tests passed unmutated and
restored, and every failure was an assertion. The runs were at `1ded60fd`, the row marked * at
`35745085`.

| Removed from the code | Tests failing, by what they run |
|---|---|
| condition 1, that it is open | `map` on a pull request's event; `card`; `rule`, no longer open |
| condition 2, that its head is the repository's | `map` on a pull request's event; `card`; `rule`, from a fork |
| condition 3, that its base is the default branch | `map` on both events; `card`; `rule`, into another base |
| the answer that the default branch could not be read | `map`, on a failed read; `rule`, on a failed read |
| `map` leaving out what is not covered, on an issue's event | `map` on an issue's event |
| `card` answering the pull request's own number | `card` |
| `rule` stopping where it is not covered | `rule`: from a fork, into another base, no longer open |
| the self-hosting check's first question * | closed, merged or into another base |
| its second question | no longer covered |
| its refusal on a failed read, the first time | the read of the default branch fails |
| its refusal on a failed read, the second time | the read of the default branch fails |

At `1ded60fd` the row marked * answered `survived`. The test then gained a diff the forge declines,
and the receipt at `35745085` answered `killed`.

Four receipts change a fact the tests read and nothing fixes, and each answered `survived`:

- an extra blank line after each line on standard error, in each script;
- an extra blank line under the heading on standard output, in each script.

No receipt covers the tests of the config's source and of the topic rule's, whose assertions on the
head are as they were, beyond those four.

## A test that named the pin read by its position

`the gate keeps its fixture ruling on stdout` in `test/call-events.test.mjs` failed at `c1317f6e`, and
both judges' control runs passed it there with the base's gate script. It took the pin read for the
gate's third call. The rule now reads the default branch once more, so it is the fourth. The test
joins this card under `R-CARD-42` and `D33` rule 3.3, and it declares no requirement.

At `1f125094` it finds the pin read by the path in the request the fake `gh` was sent. It still checks
the exact ruling on standard output, that each call is a forge read, that the pin read ends `failed`
and that every other ends `ok`. It now also checks that the gate records one call for each request
sent.

| Receipt at `1f125094` | Answer |
|---|---|
| a call whose `gh` exits non-zero ends `ok` | `killed`: `call.end 3`, `'ok' !== 'failed'` |
| the rule reads the default branch once more again | `survived`: the order of the reads is no longer a premise |

`git grep -nE "PIN_READ|third call ends|call\.end \\$\{index\}" c1317f6e -- test` finds three lines, all in
that test. A search of the test files naming either script for `readDefaultBranch`,
`defaultBranchRef` and an index or a count on calls or events finds no other that depends on the
number or order of the gate's reads.

## The host-tier files

The two files the card names, `npm run test:host -- test/config-pin-readers.test.mjs
test/workflow-files.test.mjs`, ran on macOS at `1ded60fd`, before the head. Exit 0:

```
ℹ tests 114
ℹ pass 114
ℹ fail 0
ℹ skipped 0
```

They then ran with every other host-tier file that names either script: `test/call-events.test.mjs`,
`test/in-process-fixtures-host.test.mjs`, `test/package.test.mjs`, `test/record-commit.test.mjs` and
`test/suite-tiers.test.mjs`. That run was on the tree of `1f125094` but for the wording of one comment in
`test/call-events.test.mjs`. Exit 0:

```
ℹ tests 768
ℹ pass 768
ℹ fail 0
ℹ skipped 0
```

`test/call-events.test.mjs` alone, at `1f125094`: 26 tests, 26 pass. A journal cannot quote a run at its
own commit, so CI's full host job, `full_host`, covers the head.

## The scripts on a pull request

The tree of `1ded60fd` was unpacked with `git archive` outside every checkout, and each script was
run from it on pull request #2001, open, from a branch of this repository into `main`. The
environment was `GITHUB_REPOSITORY=williacj/rigger NUMBER=2001 IS_PULL=true`. Standard error held
only the L0 call records.

`node scripts/gate-check.mjs card`, exit 0:

```
card=1875
```

`node scripts/gate-check.mjs map`, exit 0:

```
2001
```

`node scripts/gate-check.mjs rule 2001`, exit 1. One `permission:` line is left out because it names
an account, and so are the two marker blocks printed after the refusals:

```
# rigger/gate on pull request #2001

head: 651d350e71e5c0da1d97f3edf1f973a75156bd83
base: main
config: `rigger.config.mjs` on the default branch, main at 30b5c04e4fee3450f7566a37699c940ebef2e00e
card: #1875
judges: reviewer on codex, architect on codex
refused: reviewer: verdict needs revision
refused: architect: verdict needs revision
```

`node .github/scripts/self-hosting-check.mjs 2001`, exit 0:

```
# self-hosting on pull request #2001

head: 651d350e71e5c0da1d97f3edf1f973a75156bd83
base: main
config: the default branch, main at 30b5c04e4fee3450f7566a37699c940ebef2e00e
self-hosting paths: .github/workflows/, .github/workflows/self-hosting.yml, rigger.config.mjs
authored documents: README.md, docs/spec/requirements/, ARCHITECTURE.md, docs/spec/decisions/, docs/spec/decisions.md, docs/spec/requirements.md, docs/v0-build-plan.md, docs/spec/requirements-retired.md, docs/spec/decisions-retired.md, AGENTS.md
touches: nothing listed
passed
```

`gh pr view 2001 --json headRefOid,baseRefName,state` answered the same head,
`651d350e71e5c0da1d97f3edf1f973a75156bd83`, with `main` and `OPEN`.
