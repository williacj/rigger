ABOUTME: Card #1718: the Codex judge prompt chooses the gate run whose printed marker block carries
the judged head and the current acceptance digest; what was measured and what proves it.

# The Codex judge takes its marker block from the run that prints the current digest

## What was wrong

`tools/coordinator/codex-judge-prompt.md:53` sent the judge to "the latest `rigger/gate` run's log
on this pull request". `.github/workflows/rigger-gate.yml` also runs on `issues` and
`issue_comment` events, and the forge lists such a run under the default branch's commit, not
the pull request's head. A judge that read "on this pull request" as the run's own head commit
skipped those runs and copied a block holding the digest from before the card's last edit.

## What changed

The paragraph now tells the judge to take the block from the newest `rigger/gate` run whose
printed marker block for its role carries `digest:` equal to the filled `@ACCREV@` and `head:`
equal to the filled `@SHA@`; to list runs with
`gh run list -R williacj/rigger --workflow rigger-gate.yml --limit 200 --json databaseId,createdAt`
and read each log newest first with `gh run view <id> -R williacj/rigger --log`; never to choose
by the commit, branch or event a run is listed under; and, where no run prints such a block, to
post no verdict comment, skip the post step and say so in its report. The edit stays inside the
span the source-copy comparison's `placed` already sets aside, so no existing test line changed.

## Tests added (`test/coordinator-launchers.test.mjs`)

Each runs the real `codex-judge.sh` against the stub `gh` and stub `codex` for a card holding two
counted items, and reads the prompt handed to the stub `codex`.

| Test | Acceptance items | Defect it catches |
|---|---|---|
| "…choosing the newest gate run whose block for its role carries the filled digest and head" | 1, 2, 4 | a choice rule missing the digest match, the head match, the role, or "newest" |
| "…where no gate run prints such a block, the judge posts no verdict comment and says so in its report" | 5 | a judge told only to report, and so still posting |
| "…whose every gh run list command carries no option but -R, --workflow, --limit and --json" | 3 | a `gh run list` narrowed by `--commit`, `--branch`, `--event` or any other option |
| "…with no sentence naming a run's own head SHA" | 6 | a sentence filtering runs by `headSha`, head SHA or `--commit` |

## Red, then green

Red, at the base prompt with the tests added (host tier, `npm run test:host --
test/coordinator-launchers.test.mjs`): `tests 44`, `pass 42`, `fail 2`. The two failures were the
choice test ("no one sentence chooses the newest run by its block's digest … and head …", the
quoted sentence being the old "Take the block from the latest `rigger/gate` run's log on this
pull request…") and the no-block test (assertion message: "If no run prints a block for your
role, say so in your report."). Items 3 and 6 the base prompt already met; their tests were shown
to discriminate by the receipts M6 and M7 below.

## Mutation receipts

Each was `npm run mutation:receipt -- --source tools/coordinator/codex-judge-prompt.md --test
test/coordinator-launchers.test.mjs --timeout 900 --anchor <a> --count 1 --replacement <r>` at head
`5b3a9980e80d66a24f5ba5929b552c438f5bfcc9`, base `ec009e5536f883df37cccf1f49e16774d16b6175`, run
through the laptop's suite slot. Every receipt reported `mutated: true`, `status: killed`, the
anchor found once, the unmutated and restored runs at 44 of 44 passing, the mutant run reaching a
verdict on all 44 tests, and the file restored to sha256
`6ed04ecc0efb2b6667dfa9ff1540453eb6398c6e4baac6f38c436df63b135fc8` with a clean status.

Mutating any file under `tools/coordinator/` also fails the 18 tests that call
`assertToolingClean` ("the run changed tools/coordinator/"), in every receipt alike. The failures
below are the ones that are not that.

| Receipt | Anchor → replacement | What the mutant prompt now says | Target test failed, on |
|---|---|---|---|
| M1 | `` `digest:` equal to `@ACCREV@` `` → `` `digest:` as printed `` | chooses with no digest match | choice test: "no one sentence chooses the newest run by its block's digest …" |
| M2 | `` and `head:` equal to `@SHA@` `` → nothing | chooses with no head match | choice test, same assertion |
| M3 | `marker block for your role carries` → `marker block carries` | any role's block | choice test, same assertion |
| M4 | ``the newest `rigger/gate` run whose`` → ``a `rigger/gate` run whose`` | any matching run, not the newest | choice test, same assertion |
| M5 | `post no verdict comment: skip the post step below and ` → nothing | "Where no `rigger/gate` run prints such a block, say so in your report." | no-block test; its message is that sentence |
| M6 | `rigger-gate.yml --limit 200` → `rigger-gate.yml --commit @SHA@ --limit 200` | lists runs narrowed to the head commit | option test: actual holds the `--commit` command, expected `[]`; the head-SHA test also fails on that sentence's `--commit` |
| M7 | `Never compose a block yourself.` → ``Keep only runs whose headSha is `@SHA@`. Never compose a block yourself.`` | filters runs by their own `headSha` | head-SHA test: actual holds "Keep only runs whose headSha is `…`.", expected `[]` |

## Real-host proof, read-only

Pull request #1715 closes card #1655. Its head is `95e2ca51161150d55c622030cb1d9f4ab8b8cdb6`,
committed 2026-12-12T12:17:55Z, its last commit. Card #1655's body was last edited at
2026-12-12T14:28:20Z (GraphQL `userContentEdits`). `acceptanceDigest` at the pinned
`1f3175411699244b137582e266606992c2eed599` gives, for the body before that edit,
`c64fbfd928b4babe67360bf1576b7d7edb229f80a915f30ddcce75634e0205b4`, and for the body after it and
for the body `gh issue view 1655 --json body -q .body` returned on 2026-12-13 (one trailing LF
removed, as the launcher does), `d0d901546d365a7583e58eec0814d761363198e3a32791535a5c28e9aad3854c`.
So the acceptance changed after the pull request's last push.

The choice rule, applied for the reviewer role with `@ACCREV@` = `d0d90154…3854c` and `@SHA@` =
`95e2ca51…cdb6`, on 2026-12-13, read-only:

```
$ gh run list -R williacj/rigger --workflow rigger-gate.yml --limit 200 --json databaseId,createdAt
listed 200 runs, newest 2026-12-13T13:46:17Z, oldest 2026-12-11T18:06:44Z
$ gh run view <id> -R williacj/rigger --log      (each, newest first, until a block carries both lines)
$ gh run view 48989722771 -R williacj/rigger --log
chosen: run 48989722771, the 70th read newest first
## The marker reviewer must post, on provider codex
```

The block it selected, with the log's job, step and timestamp prefix removed:

```
card: 1655
pull: 1715
head: 95e2ca51161150d55c622030cb1d9f4ab8b8cdb6
digest: d0d901546d365a7583e58eec0814d761363198e3a32791535a5c28e9aad3854c
role: reviewer
provider: codex
verdict: <sound, needs revision or critical>
item 1: <met or unmet>
…
item 29: <met or unmet>
coverage: <covered or insufficient: whether the acceptance covered what the card asked>
coverageReason: <one line: why the acceptance does not cover what the card asked, written only where coverage is insufficient>
toSound: <one line: what would make the work sound, written only where the verdict is not sound>
```

Its `digest:` equals `acceptanceDigest` of the card's body at that time, and its `head:` equals
the pull request's head. `gh run view 48989722771 --json event,headSha` gives `issue_comment` and
`fcfd99759990610e9a1c063c8ead3f9bf0159c4d`: the forge lists the chosen run under main's commit,
so a filter on the run's own head commit would have dropped it. That filter's newest run,
48979280781 (`pull_request_target`, listed under `95e2ca51…`, 2026-12-12T13:22:15Z), prints
`digest: c64fbfd9…05b4`, the stale one. The proof posted nothing.

## Search for the fault class

`git grep -nE 'latest \`?rigger/gate|gh run list|headSha|--commit ' -- tools .claude 'docs/*.md'
AGENTS.md README.md` hit `tools/coordinator/codex-judge-prompt.md:53` (this card), and four
historical measurements of CI runs in `docs/journal/2026-12-10-1440-1676-main-run.md:137`,
`docs/spec/decisions/D29.md:60`, `docs/spec/decisions/D42.md:51` and
`docs/spikes/telemetry-push.md:360,364`, none of which chooses a gate run for a marker.
`git grep -nE "must post|run's log|gate's log|gh run view" -- tools .claude AGENTS.md` hit only
line 53 and two CI-flake lines of `tools/coordinator/codex-maker-prompt.md` (40, 49), which read
CI job logs, not marker blocks. No other instance.

## Runs

All on macOS arm64 27.2.1, Node v26.13.0, through the laptop's suite slot.

- `npm test` (the commit hook of `5b3a9980`, inside `suite-slot.sh 1718-engineer -- caffeinate
  -dims git commit`), one-minute load 32.45 at queueing, exit 0:
  ```
  ℹ tests 6727
  ℹ suites 0
  ℹ pass 6725
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 2
  ℹ duration_ms 596682.575792
  ```
- `npm run test:host -- test/coordinator-launchers.test.mjs` at `5b3a9980`, one-minute load 7.62
  at start and 11.83 at the end of the receipts that followed it, exit 0:
  ```
  ℹ tests 44
  ℹ pass 44
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 79705.566166
  ```

The commit adding this entry changes only `docs/journal/`; its own commit hook runs `npm test`
again, and the commit exists only because that run exited 0.

Its first attempt was refused. The hook's `npm test` started once the slot saw a one-minute load
of 24 or less, but the load rose to 65.49 during the run. Two tests failed, neither of them in a
file this card touches:
- `test/loop.test.mjs`, "the target guard reports a held second-world board read before its
  shared bound": `{"kind":"inner target timeout",…}`, 1 !== 0.
- `test/redo-settle.test.mjs`, "in one run over a redo in review, …": "the condition () => done()
  || built.settles() did not hold within 5000 ms".

Counts were `tests 6727`, `pass 6723`, `fail 2`, `todo 2`.

The second attempt, with the same code, was refused too, at a one-minute load of 135.96 at start
and 131.43 at the end. Again two tests failed, both in `test/loop.test.mjs`:
- "a no-clock continuing maker runs once per governing comment while failure set-aside precedes a
  new identity", in its subtests "new comment" and "failed continuation".
- "J16: the default clock fires a report while a claim holds run open": "the condition … outcome
  === 'job') did not hold within 5000 ms".

Counts were `tests 6727`, `pass 6721`, `fail 2`, `todo 2`.

Every failure in both attempts is a loop-settling deadline under load, the family #1317 holds,
so no new card was filed. The commit was attempted again with the same code and these paragraphs
added.

## Not done here

The Mac mini's slot was not used: an ssh command to set up a worktree there was refused by a
permission classifier, so every run above is on the laptop.
