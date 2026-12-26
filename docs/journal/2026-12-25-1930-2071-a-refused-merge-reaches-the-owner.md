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

## When the owner may get a card that would have cleared by itself

An independent architect reproduced these three at `dd91ccf1` with scripted refusals. No row of the
card names their cause, so each counts as words Rigger does not know, and they stay as they are.

- **A merge already in progress,** refused under 405, as may follow a server error on the first merge
  call.
- **"Pull Request is not mergeable" while the second read is old** and still says the pull request can
  merge. Once the owner removed the label, the card went to Coding.
- **GitHub's old abuse wording** under 403, "abuse detection mechanism", which does not hold the words
  "rate limit".

## The tests added, and the defect each catches

All are in `test/refused-merge.test.mjs`. "Base" is each one's `proof:diff` outcome at merge base
`48e7fb4f`; each passes at head `d646fe5e`.

| Test, by the words that tell it apart | Defect only it catches, of the added tests | Base | Receipts |
|---|---|---|---|
| a cause L0 names | L2 leaves a named cause unmarked | fails | M1, K1 |
| words Rigger does not know | L0 rejects words it has no name for | fails | M1, K2 |
| the read after it answers other than that merge | the escalation ignores what the second read answered, or its head | fails | K3, K3b |
| the read after it fails, or Rigger refuses the card | the loop reports neither the failed read nor the refusal | fails | M2, K4, K14 |
| once the owner removes the label | an answered card's next refused merge tells nobody | fails | M1, K5 |
| a cause that passes without a person | L2 marks a refusal that passes by itself | fails | K6 |
| sixteen times for the gate's own check | the gate's refusal is taken for one that needs a person | passes | K7 |
| ends in no refusal | a rate limit answered 403 is taken for a refusal | passes | K8 |
| whose end the event sink refuses | the card escalates on a merge whose end was not recorded | passes | K9 |
| settle activity escalates each | the merge activity does not keep the marked answer for its settle | fails | M1, K10 |
| settle activity escalates nothing | the settle activity ends quietly on a card Rigger refused | no verdict: the merge activity itself fails there | K11 |

The three that pass at the base pin rows the table marks out, which this change could have broken.

**Facts the survivors change.** M1 changes the escalation comment's wording around the forge's words,
and M2 the wording of the failure that reports a refused card. Nothing the card, a requirement or a
title names fixes either. Both ran the whole file, all 11 tests. The tests of K3, K6, K7, K8, K9 and
K11 read neither, and no other fact free of a named behaviour: they read the card's column and labels,
the escalations, the merge calls and the outcome of `merge.end`.

## Receipts

`npm run mutation:receipt`, at head `d646fe5e`, and K12 and K13 at the commit that carries this line. Each anchor was found once, each run was green
unmutated and restored, and each `killed` is one `AssertionError` in the test named above. `T` is
`src/workflow/transitions.mjs`, `W` `src/substrate/forge/repository-write.mjs`, `L`
`src/scheduling/lane.mjs` and `A` `src/scheduling/activities.mjs`.

| Id | Source: anchor → replacement | Tests run | Status |
|---|---|---|---|
| M1 | `T`: `and Rigger still finds it ready to merge. The forge said:` → `though Rigger finds nothing left to do on it. In its words:` | 11 | survived |
| M2 | `T`: `and L2 refused the card when it read it again: ` → `and the card was then refused: ` | 11 | survived |
| K1 | `T`: `'conflict', 'pending'];` → the same with `'behind'` added | 1 | killed |
| K2 | `W`: `if (named === null && /rate limit/i.test(message)) return null;` → `if (named === null) return null;` | 1 | killed |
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
- The commit hooks ran the deterministic files each commit reaches, and were green for each commit that
  landed. The whole tier is left to the push hook.
- No baseline run preceded the work, though `AGENTS.md`, "Before you start", asks for one.
- The live forge was not asked. Every refusal's words here are examples, as the card says.
