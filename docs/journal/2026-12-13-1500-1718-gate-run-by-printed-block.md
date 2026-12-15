ABOUTME: Card #1718: the Codex judge prompt gives a script that finds the gate run whose printed
marker block names the judge's card, pull request, role, head and current digest; what proves it.

# The Codex judge takes its marker block from the run that prints the current digest

## What was wrong

`tools/coordinator/codex-judge-prompt.md:53` sent the judge to "the latest `rigger/gate` run's log
on this pull request". `.github/workflows/rigger-gate.yml` also runs on `issues` and
`issue_comment` events, and the forge lists such a run under the default branch's commit, not the
pull request's head. A judge that read "on this pull request" as the run's own head commit skipped
those runs and copied a block holding the digest from before the card's last edit.

## What changed

The prompt tells the judge to take the block from the newest `rigger/gate` run whose printed
marker block for its role carries its `card:`, `pull:`, `digest:` and `head:`, and gives
`gate-marker.sh`, which finds it:

- It lists the runs newest first, 200 at a time at the start, and doubles the listing while a full
  one holds no match. It stops at runs created more than an hour before the head commit.
- It exits 0 with the block's lines, or 3 where every run was read and none prints the block. The
  judge then posts no verdict comment and says so in its report.
- It exits 2 where nothing matched and some run's log could not be read, because absence is then
  not established. The judge runs it once more, then reports that and posts nothing.

## The first round's findings

Both judges ruled `4cc4479b` needs revision. The answer to each blocking finding:

| Finding | Answer |
|---|---|
| A match past the first 200 runs is missed (both judges, item 4) | The listing is paged. The choice test puts the match at the 206th run; `no-paging` is killed. The real-host proof below found its match at the 419th log, on the third listing. |
| A block for another card or pull request can be chosen (architect) | The script matches `card:` and `pull:`. The choice test holds a newer block wrong in each alone; `drop-card` and `drop-pull` are killed. |
| The tests follow wording and miss forbidden filters (both) | The choice, absence and option tests run the prompt's script against the stub `gh`. Each judge counterexample is a receipt below: the filters are killed, and the equivalent wordings survive. |
| The journal lacks failure output and head-bound summaries (both, items 9 and 10) | "Runs at the final code commit" and "Refused commits". |

Fault classes searched over the whole head:

- `git grep -nE 'latest \`?rigger/gate|gh run list|run.s log|gate.s log|must post' -- tools .claude
  AGENTS.md` hits only `tools/coordinator/codex-judge-prompt.md:53` and `:63`, which this card wrote.
- `git grep -nE "sentencesOf|prompt.*includes" -- 'test/*coordinator*'`, for prompt tests that
  follow wording, hits this card's tests and three older assertions in
  `test/coordinator-launchers.test.mjs`. Lines 81 and 120 compare a command's path. Line 197 pins
  #1570's sentence introducing the label. None chooses a gate run, so none is an instance.

## Tests added

In `test/coordinator-launchers.test.mjs`. The shared stub `gh` in `test/coordinator-fixtures.mjs`
gained `run list` and `run view --log`, with its sources named where it is defined.

| Test | Items | Defect it catches |
|---|---|---|
| "the prompt's gate-marker script prints the newest block … past the first 200 runs" | 1, 2, 4 | a field not matched, an older match preferred, or a search that ends at the first listing |
| "where no gate run prints a matching block, the prompt's script exits 3 printing none, …" | 5 | absence reported as success, or a judge not told to withhold its comment |
| "where a gate run's log cannot be read …, the prompt's script does not report absence" | 5 | absence declared over a run nobody read |
| "every gh run list command the prompt gives or its script runs carries no option but …" | 3 | a filter in the script or in any command in the prose, prefixed or not |
| "no sentence of the prompt chooses or filters runs by the commit a run is listed under" | 6 | a prose instruction to filter by a run's own commit |

Red before the code:

- The first four written ran against the first round's prompt: `tests 44`, `pass 40`, `fail 4`, each
  on "the Post section gives one sh block", `0 !== 1`. The sentence test needed no script, so it was
  changed to read only the prompt. The first round's prompt already met it, and its evidence is the
  three filter receipts.
- The unreadable-log test ran against the script before exit 2: `[3, '']` where `[2, '']` was
  expected.

The sentence test reads prose, so a filter worded unlike those below can still pass it. What the
script does is checked by running it.

## Mutation receipts

Each is `npm run mutation:receipt -- --source tools/coordinator/codex-judge-prompt.md --test
test/coordinator-launchers.test.mjs --timeout 600 --test-name-pattern <p> --anchor <a> --count 1
--replacement <r>` at `1e216fb7cc8d7f87eeb770ad7a1ff37fbc67f7ea`. In each, the anchor was found once,
the control and restored runs passed, every aimed test reached a verdict, and the file was restored
to its first bytes with a clean status.

| Receipt | What the mutant does | Result, and the assertion that failed |
|---|---|---|
| `drop-digest` | accepts any digest | killed: printed `digest: ffff…`, expected the label |
| `drop-head` | accepts any head | killed: printed `head: eeee…`, expected the head |
| `drop-role` | accepts any role | killed: printed `role: architect`, expected `role: reviewer` |
| `drop-card` | accepts any card | killed: printed `card: 9998`, expected `card: 7` |
| `drop-pull` | accepts any pull request | killed: printed `pull: 9999`, expected `pull: 12` |
| `oldest-first` | reads each listing oldest first | killed: printed the older match, `provider: claude` |
| `no-paging` | stops after the first listing | killed: "no rigger/gate run prints a marker block", `3 !== 0` |
| `absence-exit-0` | exits 0 on absence | killed: actual 0, expected 3 |
| `post-anyway` | drops "post no verdict comment: skip the post step below" | killed: "no one sentence ties the script's exit 3 to posting no verdict", `0 !== 1` |
| `ignore-unread` | never takes exit 2 | killed: the unreadable-log test, actual 3, expected 2 |
| `event-option` | adds `--event issue_comment` to the script's listing | killed: actual holds that command, expected `[]` |
| `prefixed-event` | adds an optional `GH_PAGER=cat gh run list … --event pull_request_target` to the prose | killed: actual holds that command, expected `[]` |
| `prose-listed-under` | "only inspect runs that GitHub lists under the commit you are judging" | killed: actual holds that sentence, expected `[]` |
| `prose-recorded-at` | "first restrict the candidate runs to those recorded at the commit being judged" | killed: actual holds that sentence, expected `[]` |
| `literal-headsha` | "Keep only runs whose headSha is …" | killed: actual holds that sentence, expected `[]` |
| `same-most-recent` | "newest" becomes "most recent" | survived, 5 of 5 pass, as an equivalent should |
| `same-matching` | "equal to" the digest becomes "matching" | survived, 5 of 5 |
| `same-when-no` | "Where no" becomes "When no" | survived, 5 of 5 |
| `same-leave-without` | "skip the post step below, leave the PR without a verdict comment" | survived, 5 of 5 |
| `same-ban-headsha` | the ban names "the run's headSha, branch or event" | survived, 5 of 5 |

## Real-host proof, read-only

Pull request #1715 closes card #1655. Its head is `95e2ca51161150d55c622030cb1d9f4ab8b8cdb6`, its last
commit, made 2026-12-12T12:17:55Z. Gate run 48979280781 had already read that head at 13:22:15Z. The
card's body was last edited at 14:28:20Z (GraphQL `userContentEdits`). `acceptanceDigest` at the
pinned `1f3175411699244b137582e266606992c2eed599` gives
`c64fbfd928b4babe67360bf1576b7d7edb229f80a915f30ddcce75634e0205b4` for the body before that edit and
`d0d901546d365a7583e58eec0814d761363198e3a32791535a5c28e9aad3854c` for the body after it, which is
still the body on 2026-12-15. So the acceptance changed after the last push.

The final prompt's script, filled for that pull request and the reviewer role, ran on 2026-12-15
from 21:59:28Z to 22:10:16Z behind a `gh` that logged each call. It exited 0. Its calls were:

```
gh run list -R williacj/rigger --workflow rigger-gate.yml --limit 200 --json databaseId,createdAt
gh run list -R williacj/rigger --workflow rigger-gate.yml --limit 400 --json databaseId,createdAt
gh run list -R williacj/rigger --workflow rigger-gate.yml --limit 800 --json databaseId,createdAt
gh run view <id> -R williacj/rigger --log        (419 runs, each once, the last being:)
gh run view 48989722771 -R williacj/rigger --log
```

It printed this block, items 2 to 28 cut here:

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

Its `digest:` is the card's current `acceptanceDigest` and its `head:` is the pull request's head. Run
48989722771 is an `issue_comment` run the forge lists under `fcfd99759990610e9a1c063c8ead3f9bf0159c4d`,
so a filter on the head commit drops it. Run 48979280781, listed under the head, prints the stale
`c64fbfd9…`. The proof posted nothing.

Three newer runs could not be read: 49587986636, 49171618467 and 49168522954 each answer `log not
found: <job>`, exit 1. Two were cancelled before their ruling job started; the third succeeded and
its log is gone. Such a run stays unreadable, so a search that spans one and finds no match ends at
exit 2 rather than 3. The judge posts nothing either way.

## Runs at the final code commit

Both ran at `1e216fb7cc8d7f87eeb770ad7a1ff37fbc67f7ea`, which holds main at `40446d5a`, on macOS arm64
(`Darwin arm64`) 27.2.1 with Node v26.13.0. The commit that adds this entry changes only this file.

`npm test`, as that commit's hook, one-minute load 2.88 at the start and 3.14 at the end, exit 0:

```
ℹ tests 6868
ℹ suites 0
ℹ pass 6866
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 527098.26675
```

`npm run test:host -- test/coordinator-launchers.test.mjs`, load 3.35 to 3.25, exit 0:

```
ℹ tests 45
ℹ suites 0
ℹ pass 45
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 89583.556833
```

The hooks of the two commits before it also passed: `d87865d5`, `tests 6727`, `pass 6725`, `fail 0`,
`todo 2`; and the merge `f259bcb9`, `tests 6868`, `pass 6866`, `fail 0`, `todo 2`.

## Refused commits

The hook refused eight commits while the host was loaded, all before #1729's time limits were
merged here. No failing test is in a file this card touches.

The first round's journal commit was refused twice, then landed as `4cc4479b`.

1. Load 65.49 to 53.70. `tests 6727`, `pass 6723`, `fail 2`, `todo 2`.
   - "the target guard reports a held second-world board read before its shared bound":
     `{"kind":"inner target timeout","status":1,"errorCode":null,"signal":null,"phase":"P","guardBeforeInnerBound":"before","incompleteEvidence":"none"}`,
     `1 !== 0`.
   - "in one run over a redo in review, a redo in coding and a claimed ready card, every L2 transition
     event matches a move …": `Error: the condition () => done() || built.settles() did not hold
     within 5000 ms`.
2. Load 135.96 to 131.43. `tests 6727`, `pass 6721`, `fail 2`, `todo 2`.
   - "a no-clock continuing maker runs once per governing comment while failure set-aside precedes a
     new identity": `'test timed out after 10000ms'`. Its subtest "new comment": `'test did not finish
     before its parent and was cancelled'`. Its subtest "failed continuation": `'test could not be
     started because its parent finished'`.
   - "J16: the default clock fires a report while a claim holds run open": `Error: the condition () =>
     built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job')
     did not hold within 5000 ms`.

The second round's code commit was refused six times. **The outputs of these six are lost**: they were
kept under a temporary directory that a host restart cleared. The counts, loads and names below were
read from them before that. Their assertion output is missing, and they are credited with nothing.

| Attempt | Load | Pass / fail / cancelled | Failing tests |
|---|---|---|---|
| 1 | 37.63 to 36.06 | 6717 / 8 / 0 | three continuing-workspace tests, the late board read, the target guard, the redo and ready move records, the L2 transition match |
| 2 | 37.86 to 36.43 | 6722 / 1 / 2 | J16; the unrecorded no-clock start and its subtest "reviewer" |
| 3 | 73.09 to 68.36 | 6724 / 1 / 0 | "every pull writes one event …" |
| 4 | 35.51 to 33.31 | 6721 / 2 / 2 | "every pull writes one event …", J16, the no-clock continuing maker |
| 5 | 53.05 to 49.92 | 6717 / 3 / 5 | those three, the direct merge stop, "each card `loop`'s single pull claims …" |
| 6 | 26.57 to 25.33 | 6721 / 2 / 2 | J16, the no-clock continuing maker, the target guard |

The seventh attempt, with the unreadable-log test and its fix added, landed as `d87865d5` at a load of
6.11 to 5.15.
