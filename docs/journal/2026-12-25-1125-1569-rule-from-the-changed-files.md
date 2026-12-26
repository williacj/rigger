<!-- ABOUTME: Journal for card #1569: the self-hosting check rules on a diff the forge refuses as too large from its list of changed files, with the two real runs and the mutation receipts. -->

# #1569: rule from the changed files where the diff is too large

Branch `rigger-1569`, which the topic rule `rigger-{number}` in `rigger.config.mjs` names. Route:
kind `change` (label `type:change`), maker `engineer` on `claude`, judges `reviewer` and
`architect`, each on `codex`. The card carries no maker label.

## What was built

- `readDiff` rejects with the code `DIFF_TOO_LARGE` only where gh's printed body has status `406`
  and an `errors` entry of code `too_large`. Measured with gh 2.105.0 on 2026-12-25 on #2062.
- `readChangedPaths(number, head)` in `repositoryReads` answers every changed path or rejects.
- The check calls it only on that code, and reads the pull request again before it answers.
- The read parses `contents_url`'s `ref` with a pattern, because `test/network-boundary.test.mjs`
  refuses `URL` under `src/`.
- The fake `gh` answers `changed_files` only for a pull request a test gave files or a count, so
  the answers other tests already expect are unchanged.

## The run before any change

`node .github/scripts/self-hosting-check.mjs 2062`, with `GITHUB_REPOSITORY=williacj/rigger`, at
`6aec84cd`, before the first edit:

```
# self-hosting on pull request #2062

head: 69b5093e96af2861979699ff3c948fdbe059ee52
base: main
config: the default branch, main at 6aec84cd51c3023602923bba6a69b2f17b8619ce
self-hosting paths: .github/workflows/, .github/workflows/self-hosting.yml, rigger.config.mjs
authored documents: README.md, docs/spec/requirements/, ARCHITECTURE.md, docs/spec/decisions/, docs/spec/decisions.md, docs/spec/requirements.md, docs/v0-build-plan.md, docs/spec/requirements-retired.md, docs/spec/decisions-retired.md, AGENTS.md
refused: the read of pull request #2062's diff failed: readDiff on board none failed: reading pull request #2062's diff in williacj/rigger, gh: Sorry, the diff exceeded the maximum number of files (300). Consider using 'List pull requests files' API or locally cloning the repository instead. (HTTP 406)
exit 1
```

## The run at the head

The same command, at `9dd74aab`. No later commit changes the script or `read.mjs`. #2062 was
open, and GitHub answered it 335 changed files.

```
# self-hosting on pull request #2062

head: 69b5093e96af2861979699ff3c948fdbe059ee52
base: main
config: the default branch, main at 1ae84cf1ab8f54b35cfe6694a0a764b650266f38
self-hosting paths: .github/workflows/, .github/workflows/self-hosting.yml, rigger.config.mjs
authored documents: README.md, docs/spec/requirements/, ARCHITECTURE.md, docs/spec/decisions/, docs/spec/decisions.md, docs/spec/requirements.md, docs/v0-build-plan.md, docs/spec/requirements-retired.md, docs/spec/decisions-retired.md, AGENTS.md
touches: nothing listed
passed
exit 0
```

## Mutation receipts

Each ran at head `9dd74aab` against base `6aec84cd` as
`npm run mutation:receipt -- --source <source> --anchor <anchor> --count 1 --replacement <replacement> --test test/self-hosting-check.test.mjs --test-name-pattern <pattern> --timeout 600`.
These are extracts: each reported `status: "killed"`, one anchor found of one expected, the
unmutated and restored runs exit 0, the mutant run exit 1, and a clean tree after restoring.

| Source | Anchor → replacement | Pattern | Tests failed by the mutant |
|---|---|---|---|
| `.github/scripts/self-hosting-check.mjs` | `error.code !== DIFF_TOO_LARGE` → `true` (the diff read alone) | `none listed, the check passes` | 3 of 3: 301 files, 3,000 files (S7), a type change (S12) |
| `src/substrate/forge/read.mjs` | `if (statuses.size !== before) refuse` → `if (false) refuse` | `row S(4\|6\|8),` | 6 of 6: S4, S6 and S8, with and without a listed path |
| `src/substrate/forge/read.mjs` | `status !== 'removed' && commit !== head` → `false` | `row S13,` | 10 of 10: the five S13 states, with and without a listed path |

## Tests changed under D33 rule 3.3

Each passed at the base and failed once the card's change was in.

- `test/self-hosting-check.test.mjs`, the diff-read test: its failed-read half stays. Its other
  half checked that a too-large diff was refused on the head, naming the diff read. That behaviour
  no longer exists: the tests for rows S2 to S14 now check what a too-large diff gets.
- The same file, the list of reads the script calls, gains `readChangedPaths`.
- `test/forge-read.test.mjs`, the table of repository reads and its recorded answers, gains the
  new read. Additions only.

## Verification

- The first full `npm test`, on the uncommitted change, failed 14 tests and cancelled 4. Four
  were this change's: the fake's new `changed_files` in three forge cases, and no forge case for
  the new request. The others were timeouts, at a measured load average of 25 to 37 (`uptime`).
  All seven failing files, rerun together through `npm test`, passed 777 of 777.
- `npm run test:host` on `test/gh-contract-host.test.mjs`, `test/forge-runners.test.mjs` and
  `test/forge-spawn.test.mjs`, with `RIGGER_LIVE_GH=1`: 158 of 158, at `9dd74aab`. The other host
  files were not run here, and CI supplies them.
- The full tier at the head is run by the pre-push hook.
