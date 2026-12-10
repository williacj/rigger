ABOUTME: Journal entry for card #1527: the coordinator's Codex prompts, judge launcher and the briefs they name stop making a pull request's body evidence.
# 1527: the Codex prompts and briefs stop making a pull request's body evidence

Card #1527, worked by hand under the owner's ruling M8-U224 item 3 and M8-U225.

## What changed

- `tools/coordinator/codex-maker-prompt.md` now opens the pull request with `gh pr create --title <title> --head @BRANCH@ --base main --body-file <file>`, says the body holds only the card's sanctioned uses, and names where each record goes: the fresh-clone run at the head on the card, CI on the head in the CI run, guarded mutations in the journal entry, and failed runs in the journal entry or, after the last commit, on the card. The CI-flake comment and the record of a local flake's two runs move from the pull request to the card.
- `tools/coordinator/codex-judge-prompt.md` has the judge read the diff and not the body, names the only evidence (the head's committed tree, CI runs at the head, the card's issue and the judge's own runs), and says the body and a maker's comment on the pull request are not evidence.
- `tools/coordinator/codex-judge.sh`'s `NO_SUITE` note takes the full-suite evidence from CI at the head alone, and `JUDGE_BRIEF` defaults to the new judge brief.
- Two standing briefs are posted on this card, as its "Forge writes" allows, and replace the ones the files named: the maker brief, comment 7292087146, carried from #740 comment 6175784030; the judge brief, comment 7292087722, carried from #642 comment 6007255976. The comments on #740 and #642 are not edited. The placement follows the architect's ruling on #1530: a standing brief stays a forge comment.
- `test/coordinator-launchers.test.mjs`'s `placed` sets aside the prompt lines this card changes, under the card's grant class, so the differential comparison still compares every other line.

## How each instruction of the old briefs is carried

Every instruction of #740 comment 6175784030 and of #642 comment 6007255976 is held, word for word or reworded, in the brief that replaces it, except the ones below. A body-evidence instruction is replaced by the sanctioned-use rule and the evidence places, as "Terms" on the card defines them.

Reworded in the maker brief, not dropped:

- The slot line named the wrapper by a path under a home directory. It now names the `suite-slot.sh` the maker's prompt names, so the brief names no host-private path.
- The CI-flake comment goes on the card, not the pull request.
- "Name anything outside your acceptance in the PR body and in your report" keeps only the report.
- "Body size" becomes "Comment size": evidence too large for one comment is split across numbered comments on the card.
- "Evidence goes in the PR, never in a gist" now reads the committed tree or the card.
- The merge bullet cited `D25` rule 7, which `D35` supersedes (`docs/spec/decisions.md`). It now refers to `AGENTS.md`, "Review and merge", for which pull requests need the owner's marker.

Dropped from the maker brief, with the reason:

- **The TMPDIR among the fresh-clone figures.** It is an absolute path under a home directory, a host-private detail by #1530's "Terms", and the figures now go on a public card comment.
- **The `git worktree list --porcelain` output among the fresh-clone figures.** It prints absolute paths under a home directory. The brief keeps the number of entries it prints before and after, which still shows a leaked worktree, and keeps the `git for-each-ref refs/heads` pair whole.

Reworded in the judge brief, not dropped:

- "Read the PR's body and diff, not its comments" now reads the diff, not the body or its comments, and a new bullet names the only evidence.
- "Measure; don't trust the PR's figures" now distrusts any figure the judge did not measure.
- "Missing output for a failed run the PR claims" now reads "the evidence names".

Nothing is dropped from the judge brief.

## What the maker prompt names as each record's place

- The fresh-clone run at the head: one comment on the card, naming the head. A commit cannot hold it, since committing it moves the head.
- Guarded mutations: the journal entry.
- Failed runs: the journal entry, or a comment on the card for a run after the last commit.

None is dropped.

## Sibling #1530

#1530 had not merged into `main` when this branch was cut. This card changes only the prompt lines its "What exists today" quotes, the lines that name a brief, and the `NO_SUITE` note, and adds no rule about host-private details.

## Runs

- The red run, after the prompts changed and before `placed` set their lines aside: `npm run test:host -- test/coordinator-launchers.test.mjs` failed in the differential test, "each launcher hands the stub codex the invocation its rebuilt source copy hands it, with each variable at the directory the source hard-codes", on `codex-maker.sh`, whose prompt differed from the source copy's at the lines this card changed. Its output is on the card: [#1527 comment 7293603420](https://github.com/williacj/rigger/issues/1527#issuecomment-7293603420).
- No guarded mutation is claimed: the card adds no test and claims no requirement.
