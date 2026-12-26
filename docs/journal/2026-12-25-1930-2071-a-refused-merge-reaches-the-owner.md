ABOUTME: Card #2071's record: a merge the forge refuses for a cause only a person may clear now
escalates its card. Holds the route, the cases listed first, the tests' evidence and the runs.

# A merge only a person can unblock was tried again for ever, and nobody was told

L0 answers a refused merge call with the forge's words, L2 marks a refusal that may need a person, and
L3 reads the card again before L2 settles it. `R-SCHED-173` and the `ARCHITECTURE.md` text are the
card's own, for the owner's marker.

**Branch and route.** Branch `rigger-2071`, worked by hand. Kind `change`, with no `maker:codex` label,
so `rigger.config.mjs` routes the maker `engineer` on `claude` and the judges `reviewer` and
`architect` on `codex`.

## Every ending listed before the code

| Ending of the merge call | What Rigger does | From |
|---|---|---|
| draft, review, token, out of date, method, set by another app, another check failing or with no record, unknown words | second read, then the owner | row 1 |
| 401, 404, or any other 4xx in words L0 has no name for | the same; with a dead token the second read fails too, so nothing is escalated | row 1, L0's step 1 |
| an empty message | the same, quoting `HTTP <status>` | L0's step 1 |
| a check whose name holds "rate limit", failing | the same: L0 has a name for the cause | L0's step 1 |
| head moved, base changed, conflict, unknown mergeability, another check pending | not marked | out rows |
| closed or merged already, in the merge call's words | marked, and the second read answers other than the merge | L2's step 2 names neither |
| the gate's check failing, pending or with no record | `R-SCHED-171`'s sixteen calls | out row |
| 408, 429, unnamed words holding "rate limit", 5xx, no status, a timeout | a failure, tried again at a later run | out row |
| L0's own read before the call refuses | not marked: it carries no words of the forge's | L2's step 2 |

**A cause is named by the forge's words, under any 4xx.** L0 named causes under 405 alone, and a moved
head under 409 alone. The table's rows go by the cause and not the status, so a pending check refused
under 422 would have escalated.

## Round one: the forge's words decided what L2 did

Both judges asked for a revision at `7ccbd54a`, for one fault. Where L0 had no name for a refusal, it put
the forge's words in `reason`, and L2 looked for its causes in that same field. The bare word "pending"
left the card in Review with nobody told, and "unknown" asked for the merge a second time. The first
report from this card had named that as a doubt, and it was wrongly taken to be harmless.

**The rule now.** L0 answers the cause it named as `cause`, apart from `reason` and `said`. L2 compares
`cause` alone. `reason` is compared only where a refusal carries no words of the forge's, when it is always
one of L0's own. Search: `grep -rnE "reason (=|!)==|includes\([a-z.]*reason\)" src`. Its three hits on a
merge's answer were the three lines of L2's `merge` that now read `cause`.

**What L0 reads a cause from.** The first fix read the forge's words line by line. An architect showed that a
quoted name with a line break, or one that closes its own quote, still passed for the forge's sentence.
The second read a check only where the whole message had one known form. The PM showed that this broke
`R-SCHED-171`, since the gate's check beside a missing review went to the owner. The third read a check
from a line of its own, and missed the gate's check on one line with another rule, or named after
another check. An architect ruled the form built now, and the card's text states it:

- **A check** is named by each whole sentence on it that starts a line or follows a full stop there. None
  is named where the text beside those sentences leaves a quote open on its line. L0 answers them all as
  `checks`, and L2 goes by the gate's own, and otherwise by the first.
- **Any other cause that needs no person** is named only by a sentence that starts the message.
- **Every other cause, and a rate limit,** is read from the words before the message's first quote.

Each pattern in `repository-write.mjs` that reads the forge's words, against each input, under 422:

| Pattern | The cause's own sentence | Its words as the quoted name of a failing check | Its words as another quoted name | Its words as part of others |
|---|---|---|---|---|
| head moved | head moved | failing | no name | no name |
| conflict | conflict | failing | no name | no name |
| base modified | base modified | failing | no name | no name |
| unknown mergeability | unknown | failing | no name | no name |
| behind | behind | failing | no name | no name |
| method | method | failing | no name | no name |
| already merged | already merged | failing | no name | no name |
| closed | closed | failing | no name | no name |
| check failing | failing | failing | no name | no name |
| check pending | pending | failing | no name | no name |
| check expected | no record | failing | no name | no name |
| check set by another app | set by another app | failing | no name | no name |
| rate limit | a failure, tried again | failing | no name | no name |

"No name" is a refusal in words Rigger does not know, which goes to the owner. "failing" is another
check failing, which does too. The rows for the causes that pass without a person, and for a rate limit,
are in the table tests, through `once` and through the activities. The other rows are from a script over
the same L0 call, since each of those causes goes to the owner whatever L0 names it.

- **A check whose name holds quotes** is read whole where its line holds nothing but sentences on checks.
- **The status, where the answer has no body,** is the one `gh` writes last, and not one the message names.

## When the owner may get a card that would have cleared by itself

An independent architect reproduced these three at `dd91ccf1` with scripted refusals. No row of the
card names their cause, so each counts as words Rigger does not know, and they stay as they are. A list of other wordings follows them.

- **A merge already in progress,** refused under 405, as may follow a server error on the first merge
  call.
- **"Pull Request is not mergeable" while the second read is old** and still says the pull request can
  merge. Once the owner removed the label, the card went to Coding.
- **GitHub's old abuse wording** under 403, "abuse detection mechanism", which does not hold the words
  "rate limit".

**Wordings L0 does not take for a cause that needs no person.** Each goes to the owner where the second read
still answers the merge, which may be one needless escalation:

- "Base branch was modified" after other words, before a comma, or in another letter case. The same holds for
  a moved head and a conflict.
- Unknown mergeability in other words, as "Pull request mergeability is currently unknown" and
  "Mergeability status is unknown."
- A check's sentence that neither starts a line nor follows a full stop, as after a colon or a list's dash,
  or one beside text that leaves a quote open on its line.
- A check whose name holds a line break, or the start of another check's sentence.
- Checks by count, as "2 of 3 required status checks are pending."
- "rate limited" and "rate limits", which are other words than the card's "rate limit".

## The limits this leaves

**A check whose own name holds a quote mark or a line break can be misread.** The refusal may then be left to
a later run, or waited on as the gate's, with nobody told. The card states this as a limit, in place of
another pattern. Nobody has seen GitHub write such a name. Two examples, each a failing check:

- `x" is pending. "y`, on one line with a missing review, reads as check `x` pending. With `rigger/gate` for
  `x`, it reads as the gate's own check, there and also beside only another check's sentence. **This one is
  new with the last change:** the form before it read no check on a line shared with another rule, and sent
  such a refusal to the owner.
- `“" is pending.⏎⏎"rigger/gate`, where ⏎ is a line break, reads as check `“` pending.

A search over every name of one to four parts, from 14 parts, put 248,214 messages in six layouts to L0. The
first example's family was all it found, and only where something else shared the line. A random search of
some 500,000 names, line breaks among their parts, in nine kinds of refusal, found the second example's
family, and the limit below. Neither search is in the suite.

**A name written with no quotes** that holds "rate limit" reads as a limit, and one that holds a whole
sentence on a check, after a line break or a full stop, reads as that check.

## The tests added, and the defect each catches

All are in `test/refused-merge.test.mjs`. "Base" is each one's `proof:diff` outcome at merge base
`dc868158`; each passes at head `fb61e6d6`.

| Test, by the words that tell it apart | Defect only it catches, of the added tests | Base | Receipts |
|---|---|---|---|
| a cause L0 names | L2 leaves a named cause unmarked, or L0 takes a check's name for a cause | fails | M1, K1, K31, K36 |
| words Rigger does not know | L0 rejects words it has no name for, or the words decide what L2 does | fails | M1, K2, K15, K17 to K24, K27 |
| the read after it answers other than that merge | the escalation ignores what the second read answered, or its head | fails | K3, K3b |
| the read after it fails, or Rigger refuses the card | the loop reports neither the failed read nor the refusal | fails | M2, K4, K14 |
| once the owner removes the label | an answered card's next refused merge tells nobody | fails | M1, K5 |
| a cause that passes without a person | L2 marks a refusal that passes by itself | fails | K6, K26, K33 |
| sixteen times for the gate's own check | the gate's refusal is taken for one that needs a person | fails | K7, K30, K32, K34 |
| and then for the review alone | a refusal that first named the gate's check never reaches the owner once the gate passes | fails | K35 |
| ends in no refusal | a rate limit answered 403 is taken for a refusal | passes | K8 |
| whose end the event sink refuses | the card escalates on a merge whose end was not recorded | passes | K9 |
| settle activity escalates each | the merge activity does not keep the marked answer for its settle | fails | M1, K10, K16, K28 |
| settle activity escalates nothing | the settle activity ends quietly on a card Rigger refused | no verdict: the merge activity itself fails there | K11 |

The two that pass at the base pin rows the table marks out, which this change could have broken.

**Facts the survivors change.** M1 changes the escalation comment's wording around the forge's words,
and M2 the wording of the failure that reports a refused card. Nothing the card, a requirement or a
title names fixes either. Both ran the whole file, all 12 tests. The tests of K3, K6, K7, K8, K9, K11 and
K35 read neither, and no other fact free of a named behaviour: they read the card's column and labels,
the escalations, the merge calls and the outcome of `merge.end`.

## Receipts

`npm run mutation:receipt`, all at `fb61e6d6`, after the last change to source or tests. Each anchor was found once, but for K26's two, each
run was green unmutated and restored, and each `killed` is one failure in the test aimed at: an `AssertionError`, but
for the calls K25, K28 and K29 make reject. `T`
is `src/workflow/transitions.mjs`, `W` `src/substrate/forge/repository-write.mjs`, `L`
`src/scheduling/lane.mjs` and `A` `src/scheduling/activities.mjs`.

| Id | Source: anchor → replacement | Tests run | Status |
| M1 | `T`: `and Rigger still finds it ready to merge. The forge said:` → `though Rigger finds nothing left to do on it. In its words:` | 12 | survived |
| M2 | `T`: `and L2 refused the card when it read it again: ` → `and the card was then refused: ` | 12 | survived |
| K1 | `T`: `'conflict', 'pending'];` → the same with `'behind'` added | 1 | killed |
| K2 | `W`: the whole line that returns null for a rate limit → `if (named === null) return null;` | 1 | killed |
| K3 | `T`: `again.pull === next.pull && again.head === next.head` → `again.pull === next.pull` | 1 | killed |
| K3b | `T`: `again.action === 'merge' && again.pull` → `again.action !== 'refuse' \|\| again.pull` | 1 | killed |
| K4 | `T`: `if (again.action === 'refuse') throw` → `if (again.action === 'refused') throw` | 1 | killed |
| K5 | `T`: `if (answer.mayNeedPerson) {` → the same `&& card.column !== columns.owner` | 1 | killed |
| K6 | `T`: `'conflict', 'pending'];` → `'conflict'];` | 1 | killed |
| K7 | `T`: `GATE_CONTEXT && ['failing', 'pending', 'no record']` → the same without `'failing'` | 1 | killed |
| K8 | `W`: K2's anchor → nothing | 1 | killed |
| K9 | `L`: `return { reached, failure: beside(failure, unrecorded, sentence) };` → `failure = beside(failure, unrecorded, sentence);` | 1 | killed |
| K10 | `A`: `if (answer.mayNeedPerson) kept(card).refused = answer;` → nothing | 1 | killed |
| K11 | as K4 | 1 | killed |
| K14 | `L`: `if (second.failure !== null) throw second.failure;` → the same returning `{ reached, failure: null }` | 1 | killed |
| K12 | `W`: `said.replace(/\s+/g, ' ').trim()` → `said`, against `test/forge-contract.test.mjs`, "an unknown 405" | 1 | killed |
| K13 | `W`: `message.trim() === '' ? ... : message` → `message`, against the same file, "another unnamed merge answer" | 1 | killed |
| K15 | `T`: `answer.said === undefined ? answer.reason : answer.cause` → `answer.reason`, in "words Rigger does not know" | 1 | killed |
| K16 | as K15, in "settle activity escalates each" | 1 | killed |
| K17 | `W`: the rate limit's `\b` at each end → none, in "words Rigger does not know" | 1 | killed |
| K18 | `W`: the rate limit read from `ownWords(message)` → from `message`, in the same test | 1 | killed |
| K19 | `W`: "Head branch was modified" at the message's start → anywhere, in the same test | 1 | killed |
| K20 | `W`: "Base branch was modified" as a whole sentence → as the start of one, in the same test | 1 | killed |
| K21 | `W`: "Pull Request has merge conflicts", as K20 | 1 | killed |
| K22 | `W`: the unknown mergeability sentence → `/mergeability.*unknown\|mergeable.*unknown/i`, in the same test | 1 | killed |
| K23 | `W`: an open quote beside the sentences names no check → it is not looked for, in the same test | 1 | killed |
| K24 | `W`: a quote stands for what `ownWords` cuts → nothing does, in the same test | 1 | killed |
| K25 | `W`: the last `(HTTP n)` → the first, in "another unnamed merge answer" | 1 | killed |
| K26 | `W`: a check's name may hold quotes → may not, in "a cause that passes without a person" | 1 | killed |
| K27 | `W`: a check's sentence starts a line or follows a full stop → stands anywhere, in "words Rigger does not know" | 1 | killed |
| K28 | `W`: `ownWords` cuts to the message's end → to the line's, in "settle activity escalates each" | 1 | killed |
| K29 | `W`: a `message` that is no string → read as one, in "another unnamed merge answer" | 1 | killed |
| K30 | `W`: the message is read line by line → as one line, in "sixteen times" | 1 | killed |
| K31 | `W`: a line of check sentences alone is read whole → is not, in "a cause L0 names" | 1 | killed |
| K32 | `T`: L2 goes by the gate's own check → by the first, in "sixteen times" | 1 | killed |
| K33 | `W`: a check on one line with another rule is read → is not, in "a cause that passes without a person" | 1 | killed |
| K34 | `W`: each check after a line's first is read → is not, in "sixteen times" | 1 | killed |
| K35 | `T`: a refusal that may need a person is marked → is not, in "for the review alone" | 1 | killed |
| K36 | `W`: a rate limit counts only where L0 has no name → always, in "a cause L0 names" | 1 | killed |

**K22 gave no verdict first,** at `dfd9b062`. A refusal misread as unknown mergeability was refused again at
every call, so the test ran to its time limit. The fake forge now makes a second merge call's merge, so
such a call fails the test at once. Every receipt was run again after that change.

**K27 and K31 survived first,** at `2bb43420`, since no test read a check's sentence after a colon, or a failing
check named `ci" is pending. "x` on a line of its own. Each now has a row, and every receipt was run again.

**K4 survived first,** at `e7825a30`. The merge's refusal and the second read's failure held the same
words, so the test found them in the merge's own line. Each read now fails in words of its own, and the
test reads the failure's line alone.

## Existing tests changed

Each passes at the base and fails at the head unless changed (`D33` rule 3). None declares a
requirement.

- `test/forge-contract.test.mjs`: the card's three. The two on unnamed answers checked that L0 rejects
  quoting the status and message. That behaviour is gone: the same tests now check that L0 answers a
  refusal in the forge's words. "ends in no refusal" checks what still rejects.
  Their new titles make those two count as added tests. K12's catches a reason that breaks the report's
  line, and K13's a refusal with no words at all. Neither reads a fact its title leaves free, so neither
  has a `survived` receipt. `proof:diff` gives both no verdict at the base: the merge call rejects there.
  Both now run the fake `gh` in process, because preflight refused the timers that starting it armed.
- `test/issue-opening-other-writes.test.mjs`, "W9", which the card does not list. Its merge row refused
  under 403 expected a rejection. It now expects the refusal, and still checks that nothing is marked
  made.
- `test/network-boundary.test.mjs` gains three lines, one for each new source line that names a pull
  request. No line there changes.

## Runs

- `npm run test:host` over the 56 host files whose imports or started programs reach a changed source
  file, less the `*-live` files, which start real agent sessions: 3,094 tests, 3,030 passed, 0 failed,
  64 skipped. It read the source of `f1dcb928`, which no later commit of this card changes. While it ran,
  `test/refused-merge.test.mjs`, which it does not run, was edited and committed in the same worktree.
- `d6a5675d` then merged main with #2005, which changes the loop. Its commit hook ran 7,298 tests: 7,296
  passed and 0 failed. Preflight passed there.
- `npm run test:host` at `d6a5675d`, over `activities-host`, `card-workflow-host`,
  `dispatch-activities-host`, `escalation-loop-host`, `escalation-once-host`, `forge-runners`,
  `hold-close-verbs`, `in-process-fixtures-host`, `loop-host`, `loop-pull-host`, `loop-world-host`,
  `merge-activity-host`, `never-stop`, `once-host`, `package`, `restart-concurrency`, `restart-kill`,
  `run`, `verb-forge-kill` and `workflow-files`: 1,125 tests, 1,117 passed, **1 failed**, 7 skipped. The
  other 36 files were not run again after that merge.
- The failure is `never-stop`'s "exit cleanup ended oracle accepts an actual held zombie", with
  `the controlled answered exit took the cutoff branch`. Its trace says a process-table read passed its
  1,000 ms limit. The file then passed alone at the same commit, 668 of 668. That the busy host slowed
  the read is a judgment, from the trace and the two passes. No file of this card is in what the test
  checks, and open card #1912 moves these decisions off the real host.
- After round one's fix, at `dfd9b062`: the commit hook ran 5,539 tests, 5,537 passed and 0 failed, and the
  same 20 host files ran 1,125 tests, all passed, `never-stop` among them. `9fe953e3`, after it, changes one
  test's fake.
- The last change to source is `2bb43420`, whose commit hook ran 5,541 tests: 5,539 passed and 0 failed.
  `fb61e6d6` then added two rows to the tests, and there the same 20 host files ran 1,195 tests, all passed.
- The commit hooks ran the deterministic files each commit reaches, and were green for each commit that
  landed. The whole tier is left to the push hook.
- No baseline run preceded the work, though `AGENTS.md`, "Before you start", asks for one.
- The live forge was not asked. Every refusal's words here are examples, as the card says.
