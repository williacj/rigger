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
another check. The fourth did both, but let a check's name hold quotes. In round two both judges showed
that such a name could run on into the next sentence: `Required status check "ci" is failing. Deployment
to "production" is pending.` read as one pending check, and nobody was told. A leading conflict or moved
head also hid the gate's check beside it. An architect ruled the form built now, and the card's text
states its first point:

- **A check** is named by each whole sentence on it that starts a line or follows a full stop there. Its
  name holds no double quote. None is named where the text beside those sentences leaves a quote open on
  its line. An apostrophe after a word, a quoted name or a closing bracket is no quote.
- **The checks come before every other cause.** L0 answers them all as `checks`, and L2 goes by the gate's
  own, and otherwise by the first.
- **A check's sentence that L0 does not read** leaves the refusal no cause, so no other cause hides it. The
  second read decides, and the owner is asked if the merge still stands.
- **Any other cause that needs no person** is named only by a sentence that starts the message.
- **Every other cause, and a rate limit,** is read from the words before the message's first quote.

**Letters and spaces of any script.** In round three both judges showed that the patterns knew only ASCII ones.
`René's` passed for an open quote, which dropped every check: a silence beside "rate limit", and the gate's
retry lost. A no-break space between two check sentences hid the second. L0 now reads a copy of the message
in which each letter, accent or digit of any other script stands as an underscore, each line break as a line feed and each
other space as a space. Each stands at its own index, so a check's name comes from the forge's message, and
the owner is still quoted that message unchanged. The copy folds no letter into a look-alike, so no other
name can pass for the gate's check. Every pattern that reads the forge's words reads this copy.

**Why an underscore.** The first form of that copy put an `x` there. The recheck at `923a41ee` showed that
"épected", its accent encoded apart, then read as "expected", and gave the gate's check a state nobody wrote.
`\w` matches an underscore, and no word a pattern looks for holds one, so what stands there can end a word
but never help to spell one. Two tests hold that: one puts other letters, accents and digits, and an underscore,
in and after every letter of every word L0 looks for, and one reads each message in both encodings. The search
before it had changed letters only in the sentences beside a check, never in the words themselves.

**What changed for another check beside a conflict or a moved head.** One that is failing is no longer
hidden. The second read runs, and returns the card to Coding where the pull request shows the conflict. The
owner is asked only where Rigger still answers the merge.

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
- A check whose name holds a quote mark or a line break, as `test "unit"`.
- A check's sentence with no full stop.
- "Pull Request has merge conflicts" with no full stop, and another sentence on the next line.
- Checks by count, as "2 of 3 required status checks are pending."
- A rate limit after a possessive that follows a closing bracket, as `The rule (admins)'s review is pending. API
  rate limit exceeded.` The owner is asked, though the call was only limited.
- "rate limited" and "rate limits", which are other words than the card's "rate limit".

## The limits this leaves

**A silence: "rate limit" beside a check's sentence L0 does not read.** `API rate limit exceeded. Required
status check "ci" is failing. A 5" gap is failing.` is taken for a limit. The run reports the failed merge,
later runs try again, and the owner is never asked. The card's limits row and `ARCHITECTURE.md` step 1 say
such a message is a limit, so the coordinator accepted it as it stands.

- It needs those words before the first quote mark, and a check beside a quote left open or in a state L0
  does not know.
- 21 of the messages found below, in three forms, are new with the last rule, as `Head branch is behind. API
  rate limit exceeded. Required status check "ci" is stale.` The other two forms start with a merge method
  not allowed and with a closed pull request. Each went to the owner before.

**A check whose own name holds a quote mark or a line break can be misread.** The refusal may then be left to
a later run, or waited on as the gate's, with nobody told. The card states this as a limit, in place of
another pattern. Nobody has seen GitHub write such a name. Two examples, each a failing check:

- `x" is pending. "y` reads as check `x` pending. With `rigger/gate` for `x`, it reads as the gate's own check.
- `“" is pending.⏎⏎"rigger/gate`, where ⏎ is a line break, reads as check `“` pending.

**Marks L0 takes for a quote left open:** a leading apostrophe as in `'26`, an inch mark as in `5"`, and the
low quote in `„x“`. The row names such punctuation as a limit. An acute mark as in `´x´` is no quote to it. Beside any of the
first three no check is read, so the gate's retry may be missed, or the owner asked one needless question.

**A name written with no quotes** that holds "rate limit" reads as a limit, and one that holds a whole
sentence on a check, after a line break or a full stop, reads as that check.

**What was searched,** by scripts that are not in the suite. Each builds messages whose right answer is
known from their parts, and asks L0 and L2's `merge`:

| Search | Messages | Silences |
|---|---|---|
| leading causes, one to five sentences on checks and other matters, and seven separators, odd marks among them | 1,135,731 | 2,278, all with "rate limit"; 14,401 before the last rule |
| an architect's generator, with leading causes added and no odd marks | 200,000 | none, and no other fault |
| the same, with odd marks | 400,000 | 2,885, all with "rate limit" |
| each of the three again, with letters of other scripts, accents, and spaces and breaks of other kinds put at random | as above | the same counts, and no other kind of miss |
| the first again, with 659,345 letters changed inside the words L0 looks for, and 931,291 messages read in both encodings | 1,135,731 | none but the limit above, no wrong check, and no difference between encodings; 157 more and 651 at `923a41ee` |

An earlier search put 248,214 messages in six layouts to L0, over every check name of one to four parts, and
another some 500,000 random names. They found the names above.

## The tests added, and the defect each catches

All are in `test/refused-merge.test.mjs`. "Base" is each one's `proof:diff` outcome at merge base
`b6c66d50`; each passes at head `d4e7bb16`.

| Test, by the words that tell it apart | Defect only it catches, of the added tests | Base | Receipts |
|---|---|---|---|
| a cause L0 names | L2 leaves a named cause unmarked, or L0 takes a check's name for a cause | fails | M1, K1, K26, K36, K47, K49, K55c |
| words Rigger does not know | L0 rejects words it has no name for, or the words decide what L2 does | fails | M1, K2, K15, K17 to K22, K24, K27, K38b, K52 |
| the read after it answers other than that merge | the escalation ignores what the second read answered, or its head | fails | K3, K3b |
| the read after it fails, or Rigger refuses the card | the loop reports neither the failed read nor the refusal | fails | M2, K4, K14 |
| once the owner removes the label | an answered card's next refused merge tells nobody | fails | M1, K5 |
| is not merged over | the pull after a refused merge's escalation merges over it, or asks something else, where its label did not land or the board does not show it | fails | M1, K56, K57b, K58b |
| a cause that passes without a person | L2 marks a refusal that passes by itself | fails | K6, K26, K33, K55d |
| sixteen times for the gate's own check | the gate's refusal is taken for one that needs a person | fails | K7, K30, K31, K32, K34, K44, K47b, K49b |
| and then for the review alone | a refusal that first named the gate's check never reaches the owner once the gate passes | fails | K35 |
| once the pull request shows the conflict | the gate's retries go on after the read shows a conflict | passes | K39 |
| answered by the checks it names | a neighbouring sentence, cause or break changes which check decides | fails | K37, K38, K40 to K43, K45, K46 |
| whatever script its letters are in | a letter, accent, space or break outside ASCII changes the answer, or a name is not the forge's own | fails | K48, K50, K51, K53, K54 |
| stands for a letter of them | a foreign letter completes a word L0 looks for | fails | K55 |
| both encodings | the encoding of an accent changes the answer | fails | K55b |
| leaves a quote open | a check inside another name is read | fails | K23 |
| ends in no refusal | a rate limit answered 403 is taken for a refusal | passes | K8 |
| whose end the event sink refuses | the card escalates on a merge whose end was not recorded | passes | K9 |
| settle activity escalates each | the merge activity does not keep the marked answer for its settle | fails | M1, K10, K16, K28 |
| settle activity escalates nothing | the settle activity ends quietly on a card Rigger refused | no verdict: the merge activity itself fails there | K11 |

The three that pass at the base pin what this change could have broken: rows the table marks out, and
`R-CONFLICT-1`.

**Facts the survivors change.** M1 changes the escalation comment's wording around the forge's words,
and M2 the wording of the failure that reports a refused card. Nothing the card, a requirement or a
title names fixes either. Both ran the whole file, all 19 tests. The tests of K3, K6, K7, K8, K9, K11, K35 and
K37 to K58b read neither, and no other fact free of a named behaviour: they read the card's column and labels,
the escalations, the merge calls and the outcome of `merge.end`. The tests of K37, K38,
K40 to K43, K45, K46, K48, K50, K51 and K53 to K55b read the cause and checks L0 answers and what L2 marks.

## Receipts

`npm run mutation:receipt`, at `be64844c` or `d4e7bb16`, as "What stands from `be64844c`" says. Each anchor was found once, each
run was green unmutated and restored, and each `killed` is one failure in the test aimed at: an `AssertionError`, but
for the calls K25, K28 and K29 make reject. `T`
is `src/workflow/transitions.mjs`, `W` `src/substrate/forge/repository-write.mjs`, `L`
`src/scheduling/lane.mjs` and `A` `src/scheduling/activities.mjs`.

| Id | Source: anchor → replacement | Tests run | Status |
| M1 | `T`: `and Rigger still finds it ready to merge. The forge said:` → `though Rigger finds nothing left to do on it. In its words:` | 19 | survived |
| M2 | `T`: `and L2 refused the card when it read it again: ` → `and the card was then refused: ` | 19 | survived |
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
| K23 | `W`: an open quote beside the sentences → it is not looked for, in "leaves a quote open" | 1 | killed |
| K24 | `W`: a quote stands for what `ownWords` cuts → nothing does, in the same test | 1 | killed |
| K25 | `W`: the last `(HTTP n)` → the first, in "another unnamed merge answer" | 1 | killed |
| K26 | `W`: a check's name holds no double quote → may, in "a cause L0 names" | 1 | killed |
| K27 | `W`: a check's sentence starts a line or follows a full stop → stands anywhere, in "words Rigger does not know" | 1 | killed |
| K28 | `W`: `ownWords` cuts to the message's end → to the line's, in "settle activity escalates each" | 1 | killed |
| K29 | `W`: a `message` that is no string → read as one, in "another unnamed merge answer" | 1 | killed |
| K30 | `W`: a check's sentence may start any line → only the message, in "sixteen times" | 1 | killed |
| K31 | `W`: the checks are read before a leading cause → after a moved head or a conflict, in "sixteen times" | 1 | killed |
| K32 | `T`: L2 goes by the gate's own check → by the first, in "sixteen times" | 1 | killed |
| K33 | `W`: a check on one line with another rule is read → is not, in "a cause that passes without a person" | 1 | killed |
| K34 | `W`: each check after a line's first is read → is not, in "sixteen times" | 1 | killed |
| K35 | `T`: a refusal that may need a person is marked → is not, in "for the review alone" | 1 | killed |
| K36 | `W`: a rate limit counts only where L0 has no name → always, in "a cause L0 names" | 1 | killed |
| K37 | `W`: the first check decides → the last, in "answered by the checks it names" | 1 | killed |
| K38 | `W`: a check's sentence left unread names no cause → that line goes, in the same test | 1 | killed |
| K38b | as K38, in "words Rigger does not know" | 1 | killed |
| K39 | `L`: a read that ends the merge stops the calls → does not, in "once the pull request shows the conflict" | 1 | killed |
| K40 | `W`: the checks are read before a branch that is behind → after, in "answered by the checks it names" | 1 | killed |
| K41 | `W`: `checks` holds every check → the first two, in the same test | 1 | killed |
| K42 | `W`: ‘ and ’ close a name → they do not, in the same test | 1 | killed |
| K43 | `T`: the gate's cause is also the reason → the first check's is, in the same test | 1 | killed |
| K44 | `W`: a letter stands for a quoted name, before a possessive → nothing does, in "sixteen times" | 1 | killed |
| K45 | `W`: an apostrophe after a closing bracket is no quote → is one, in "answered by the checks it names" | 1 | killed |
| K46 | `W`: an apostrophe after a quoted name opens no name → opens one, in the same test | 1 | killed |
| K47 | `W`: a letter of any script is one → is not, in "a cause L0 names" | 1 | killed |
| K47b | as K47, in "sixteen times" | 1 | killed |
| K48 | `W`: a combining accent belongs to its letter → does not, in "whatever script" | 1 | killed |
| K49 | `W`: any space is a space → only an ASCII one is, in "a cause L0 names" | 1 | killed |
| K49b | as K49, in "sixteen times" | 1 | killed |
| K50 | `W`: any line break is one → not a lone return or a Unicode one, in "whatever script" | 1 | killed |
| K51 | `W`: a letter keeps its length in the copy → stands as one underscore, in the same test | 1 | killed |
| K52 | `W`: the forge's own words are read from the copy → from the message, in "words Rigger does not know" | 1 | killed |
| K53 | `W`: a check's name comes from the message → from the copy, in "whatever script" | 1 | killed |
| K54 | `W`: an unread check's sentence is looked for in the copy → in the message, in the same test | 1 | killed |
| K55 | `W`: an underscore stands for a foreign letter → an `x` does, in "stands for a letter of them" | 1 | killed |
| K55b | as K55, in "both encodings" | 1 | killed |
| K55c | as K55, in "a cause L0 names" | 1 | killed |
| K55d | as K55, in "a cause that passes without a person" | 1 | killed |
| K56 | `src/workflow/judges.mjs`: an Owner card's unlanded escalation is made again → nothing answers it, in "is not merged over" | 1 | killed |
| K57 | `src/workflow/next-action.mjs`: a label on the timeline the facts call read counts → does not, in the same test | 1 | survived |
| K57b | `src/workflow/escalation.mjs`: a label the timeline shows is seen → is not, in the same test | 1 | killed |
| K58 | `src/workflow/next-action.mjs`: a failed read of the timeline refuses the card → does not, in the same test | 1 | killed, by a crash |
| K58b | `src/workflow/facts.mjs`: a failed read of the timeline is told to L2 → reads as an empty timeline, in the same test | 1 | killed |

**K57 survived** because L2 learns of the label by two reads: the facts call's own, and the one for the owner's answers. K57b
takes the label from both. K58's mutant asks for the entries of a read that failed, and so crashes. K58b names the defect: it merges.

### What stands from `be64844c`

The merge of main at `b6c66d50` brought #1664, which changes `escalation.mjs`, `facts.mjs`, `judges.mjs` and `next-action.mjs` under
`src/workflow/`. It changes no source file a receipt above K56 mutates, and no line of the two test files they run.

- **Run again at `d4e7bb16`:** the 44 receipts whose tests drive the loop or the activities, M1 and M2 among them. Each ended as before, on the same assertion.
- **Stand:** K12, K13, K23, K25, K29, K37, K38, K40 to K43, K45, K46, K48, K50, K51, K53, K54, K55 and K55b. Their tests hand L0 a refusal,
  or hand L2's `merge` L0's answer, and call nothing in the four files.
- **The searches stand** for the same reason.

**K22 gave no verdict first,** at `dfd9b062`. A refusal misread as unknown mergeability was refused again at
every call, so the test ran to its time limit. The fake forge now makes a second merge call's merge, so
such a call fails the test at once. Every receipt was run again after that change.

**K27 survived first,** at `2bb43420`, since no test read a check's sentence after a colon. It now has a row.

**K46 survived first,** at `21b30d1f`, since the name in its sentence closed after a bracket. It now ends in `!`.

**K36 was wrong until round three.** Its mutant turned `&&` into `||`, which rejects every refusal L0 has no name
for, so a row on another matter killed it. An architect's mutant of the rate limit's rule then passed every
test at `2f895f5c`. K36 is now that mutant, with a row for it. The row each other receipt died on was read
again: each names the defect its receipt does. K28's failure names no row, so its mutant was run on L0's rate
limit alone, where only a quoted "API rate limit exceeded." on a line of its own passed the cut.

**K4 survived first,** at `e7825a30`. The merge's refusal and the second read's failure held the same
words, so the test found them in the merge's own line. Each read now fails in words of its own, and the
test reads the failure's line alone.

## Where #1664 meets a refused merge

#1664 decides what a card whose escalation is unfinished gets at the next pull. A probe ran a refused merge's escalation through it with
each of its writes refused once, for a kind the owner judges and one the owner does not:

| Refused once | The next pull |
|---|---|
| the label | makes no merge call. It escalates again with the same category and reason, and the label lands |
| the move, for a card in the owner's column | the same |
| the comment, or the move of a card in Review | asks for the merge again, and escalates only because the forge refuses again |

The last row is the card's own: "A card still in Review is asked for its merge again at a later run". An Owner card whose comment was refused
has no comment on its issue, so L2 reads it as never escalated, as `ARCHITECTURE.md`, "An escalation whose label never landed", has it.

"is not merged over" holds the first row in the suite. It also holds a label the board does not show yet, and a failed read of the timeline after
each. The probe was not kept.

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
  64 skipped. It read the source of `f1dcb928`, which the fixes after round one changed. While it ran,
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
- After round three's first changes, at `502e0742`, which holds main with #2061: the commit hook ran
  5,232 tests, 5,230 passed and 0 failed, and the same 20 host files ran 1,201 tests, all passed.
- After round three's last change to source, at `e648d16c`: the commit hook ran 5,575 tests, 5,573 passed and 0
  failed, and the same 20 host files ran 1,201 tests, all passed.
- At `e5abf614`, which holds main with #1919 and #1912: the commit hook ran 9,683 tests, 9,681 passed and 0 failed.
  The same 20 host files ran 1,038 tests, all passed. #1912 moved some of `never-stop`'s tests off the host.
- At `be64844c`: the commit hook ran 5,602 tests, 5,600 passed and 0 failed. The same 20 host files ran 1,038
  tests: 1,037 passed and one failed, "the Service ends a killed worker's merge within its heartbeat timeout of
  the kill", which ended 4,000.13 ms after the kill where it allows 4,000. That is #1991's failure, which
  #2000 is to settle. The test meets no refused merge, and this card changes neither it nor its worker.
  `merge-activity-host` alone, run once more, passed all 6.
- At `d4e7bb16`, which holds main with #1664 and the test for it: the merge's commit hook ran 7,557 tests, 7,555 passed and 0 failed. The five files
  `refused-merge`, `forge-contract`, `judge-dispatch`, `next-action` and `network-boundary` ran 401 tests, 400 passed and 0 failed, and one is a
  `todo` main holds. The same 20 host files, with `demo`, `escalation-directory-host`, `judge-dispatch-host`, `judge-leftovers`,
  `launchd-host`, `maker-dispatch`, `printable-closer-verbs` and `step-restart-kill`, which #1664 names, ran 1,163 tests: 1,159 passed, 0 failed
  and 4 skipped, which load a real launchd job. #1991's failure did not recur.
- The commit hooks ran the deterministic files each commit reaches, and were green for each commit that
  landed. The whole tier is left to the push hook.
- No baseline run preceded the work, though `AGENTS.md`, "Before you start", asks for one.
- The live forge was not asked. Every refusal's words here are examples, as the card says.
