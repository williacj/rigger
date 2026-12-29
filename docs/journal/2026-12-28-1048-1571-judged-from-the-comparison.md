ABOUTME: Card 1571: a pull request whose diff the forge does not serve is judged from the forge's
comparison of its commits. The route, the real-host proofs and the mutation evidence.

# 1571: judged from the comparison

- **Branch:** `rigger-1571`, the topic rule's `rigger-{number}`. Base `4d637a35ce234ac04de34714077e473d4f99002c`.
- **Route:** kind `change` (`type:change`), no provider label. Maker `engineer` on claude; judges
  `reviewer` and `architect` on codex (`rigger.config.mjs`).
- **Code head of the evidence below:** `09ab3b2809693670da79abf1f4db03532b48c1c0`. Only journal
  entries follow it.
- **Receipts:** `2026-12-28-1400-1571-receipts.md` holds every mutation receipt this entry names, by
  the mutation's name, and the `proof:diff` report.
- **Preflight:** `lands-in`, `matrix`, `spec-style`, `paths` and `added-timer` passed. `clean` failed
  on the untracked `.claude-tmp/` of the maker's session, no part of the head.

## Real-host proofs

Run with the real `gh`, on 2026-12-28. The read runner needs an L0 emitter to start `gh`, so each
command hands one that prints the event's name. Each command is run from the repository's root and
begins:

```text
node --input-type=module -e "import { repositoryReads } from './src/substrate/forge/read.mjs'; const emitter = { emit: (name) => console.log('L0 event: ' + name) };
```

`readDiff` for #2062:

```text
... await repositoryReads({ repo: 'williacj/rigger', project: 6 }, { emitter }).readDiff(2062).then(() => console.log('served'), (error) => console.log('rejected: ' + error.message));"
L0 event: call.end
rejected: readDiff on board 6 failed: reading pull request #2062's diff in williacj/rigger, gh: Sorry, the diff exceeded the maximum number of files (300). Consider using 'List pull requests files' API or locally cloning the repository instead. (HTTP 406)
```

The new read for #2062's merge base and head:

```text
... const diff = await repositoryReads({ repo: 'williacj/rigger', project: 6 }, { emitter }).readComparisonDiff('439e597628f31f1aa645a8003a494c3acbd4b4a3', '3ec9a2a044f2b3044a1af930d3a7cabc08bbf205'); console.log('lines beginning diff --git: ' + diff.split(String.fromCharCode(10)).filter((line) => line.startsWith('diff --git ')).length);"
L0 event: call.end
lines beginning diff --git: 335
```

The new read against `readDiff` for #2175:

```text
... const reads = repositoryReads({ repo: 'williacj/rigger', project: 6 }, { emitter }); const compared = await reads.readComparisonDiff('1f3ee36ee90b9904ac5ae70c6460e12cb245023e', '50160aa6b713d3200ffa482c01b321d8af5b5c43'); const served = await reads.readDiff(2175); console.log('comparison bytes: ' + Buffer.byteLength(compared) + ', served bytes: ' + Buffer.byteLength(served) + ', equal byte for byte: ' + (Buffer.compare(Buffer.from(compared), Buffer.from(served)) === 0));"
L0 event: call.end
L0 event: call.end
comparison bytes: 117676, served bytes: 117676, equal byte for byte: true
```

The new contract case's live side was not run through the suite, whose opt-in this session could not
set. The same read for the case's merge base and head, with the case's `numstatOf` over the answer,
equalled `FACTS.pull.numstat` (`true`).

## Tests the change adds, and the defect each catches

Each defect below was applied to the code head with `mutation:receipt` and run against every file the
change adds a test to: `forge-facts`, `forge-read`, `gh-contract`, `fake-gh` (the added test alone,
by name) and `in-process-fixtures` (`F1-41-diff` alone, by name). `fake-gh` is selected by name
because other tests in it fail in the receipt's disposable worktree before any mutation.
`in-process-fixtures` is selected by name because its repeated test titles leave a whole-file receipt
with no verdict. Each defect in the table failed only the test of its row.

| Test | Defect only it catches | Mutation | Failure | Receipt |
|---|---|---|---|---|
| declines as too large | a decline on line count is not read from the comparison | the fallback skips a reason naming `number of lines` | `{"action":"ignore"}` | lineCount |
| fails another way | the fallback is taken only for a too-large decline | the fallback skips every other reason | `{"action":"ignore"}` | otherFailure |
| ESC byte and C-quoted path | L2 rewrites the comparison's bytes | strip `\x1b` from the compared text | `reviewer receives the diff byte for byte` | escByte |
| comparison also fails | the diff read's failure is lost | the reason holds the comparison's failure alone | `a refusal` | diffReasonLost |
| refused event record | a served comparison hides the lost record | drop the `EVENT_REFUSED` guard | `{"action":"judge", ...}` | refusedRecord |
| head moves | the evidence names a head the diff was not taken to | read the head again where `readDiff` failed | `reviewer: Card #7: ...` | movedHead |
| forge serves | a served diff of several files loses the hunks after its first | cut each later file's hunks from the served diff | `reviewer receives the diff byte for byte` | laterHunks |
| lines exceed the limit | a path kind is lost | drop the equal-halves header parse in `judges.mjs` | `Expected values to be strictly equal` | pathKind |
| paths exceed the limit | an oversized declined diff is dispatched | escalate only past 100 times the limit | `{"action":"judge", ...}` | oversized |
| `fake-gh`: the two fakes serve a comparison | the fake repository serves a comparison scripted as refused | its refusal never throws | `Missing expected rejection.` | fakeServesRefused |
| forge case `F1-41-diff` | the fake `gh` serves the comparison for Rigger's repository alone | refuse any other repository | `F1-41-diff answer` | oneRepository |

Each row's receipt is `killed` in its test's file and `survived` in the other four selections, with
the anchor found the 1 time expected, the failure an assertion and the source restored byte-exact.

- The forge-serves test's other defects are caught by existing tests of its file too: a needless
  comparison (needlessComparison) and a served diff with its end trimmed (trimmedEnd).
- The contract case's own defect is its live side's, that real `gh` refuses the request or answers
  another form: `test/gh-contract-host.test.mjs` alone asks real `gh`. Against the fake,
  `every read command the fake gh answers is run by at least one contract case` runs every case and
  fails with it, as for each case in that file (mergedSkipped). Acceptance item 21 asks for the
  case.

## Redundancy search

The added `forge-read` refusal test caught nothing the repository-read table does not. It is removed:
`a repository read that fails rejects naming what it read and what gh said` holds item 19. The same
search over every other added test found one more instance, the added `forge-read` test of the
request: the fake `gh` refuses any other request, so `forge-facts` tests fail on its defects too. It
is removed, and its request assertion is in `every request a full repository read issues reaches the
spawn`, which already calls the read. That holds item 18.

The receipts, in this table's order, are noEscapes, sentTwice and swallowed.

| Mutation in `read.mjs` | Fails in `forge-read` | Failure |
|---|---|---|
| drop `'--allow-escape-sequences'` from the comparison read | the request test above | `the comparison read's request` |
| send the comparison read twice | the request test above | `the comparison read's request` |
| add `.catch(() => '')` to the comparison read | the failing-read test, and the never-reached-`gh` test | `Missing expected rejection: readComparisonDiff` |

The search for tests naming the read, `grep -rn readComparisonDiff test`, at the code head, long
lines cut at `...`:

```text
test/forge-facts.test.mjs:225:    assert.match(reason, /readComparisonDiff /, name);
test/fake-repository.mjs:270:    readComparisonDiff: async (base, head) => {
test/activities.test.mjs:200:const unserved = (head) => `readDiff on board 6 failed: ... and readComparisonDiff on board 6 failed: ...
test/fake-gh.test.mjs:687:    assert.equal(await serving.readComparisonDiff(base, head), diff);
test/fake-gh.test.mjs:688:    await assert.rejects(refusing.readComparisonDiff(base, head), /too large/);
test/fake-gh.test.mjs:689:    await assert.rejects(serving.readComparisonDiff(head, base), /404|holds no comparison/);
test/forge-read.test.mjs:1294:  readComparisonDiff: { call: (reads) => reads.readComparisonDiff('b'.repeat(40), 'a'.repeat(40)), ...
test/forge-read.test.mjs:1348:    if (name === 'readDiff' || name === 'readComparisonDiff' || name === 'readProtection') continue;
test/forge-read.test.mjs:1456:    if (name === 'readDiff' || name === 'readComparisonDiff') continue;
```

`proof:diff test/forge-facts.test.mjs`, at the code head against base `4d637a35`, gave `proves` for
seven of the added tests. The refused-event-record and served-diff tests pass at the base, as they
must: each keeps the base's behaviour.

## Infrastructure tests with no `// proves`

No registered requirement describes these: each is about a test double standing for `gh`, and no
requirement row names the fake. `R-EVIDENCE-3` and the rows beside it say what a judge is given, and
none of these tests asserts that.

| Test | Behaviour | Receipt, and its mutation |
|---|---|---|
| `fake-gh`: the two fakes serve a comparison | both fakes answer, refuse and hold none alike | fakeServesRefused: the fake repository's refusal never throws |
| contract case: the comparison's diff | the fake's answer has real `gh`'s form | mergedSkipped: `comparisonIn` skips a merged pull request |
| forge case `F1-41-diff` | the fake answers for any repository, as a literal | oneRepository: refuse any repository but Rigger's |

Each test failing under its guarded mutation, quoted from its receipt:

```text
fakeServesRefused, killed
fail: the fake gh and the fake repository serve the comparison of a held merge base and head, refuse a scripted one, and hold no other
  assertion: Missing expected rejection.

mergedSkipped, killed
fail: gh contract against the fake gh: the diff of the comparison of a pull request's merge base and head, with escape sequences allowed
  assertion: gh: Not Found (HTTP 404) ... 1 !== 0
fail: every read command the fake gh answers is run by at least one contract case
  assertion: gh: Not Found (HTTP 404) ... 1 !== 0

oneRepository, killed
fail: forge case F1-41-diff answers its independent literal
  assertion: F1-41-diff answer
```

No new test of the L0 read is left without `// proves` ("Redundancy search"), and the
refused-event-record test carries one.

## Surviving receipts

| Receipt | Mutation | Status | Fact changed |
|---|---|---|---|
| separator: `test/forge-facts.test.mjs`, the whole file, 31 tests | `}; and ${` to `}. Also ${` in `facts.mjs` | survived | the separator of the two reasons |
| refusalWording: `fake-gh`, `serve the comparison` | `declines` to `refuses` in `fake-repository.mjs` | survived | the wording of the fake's refusal |

The contract case and forge case read only facts their sources fix: #1202's numstat, and the
literal diff the manifest's world holds.

## The class of the finding at `7f58e296`

The reviewer's finding on acceptance item 20 is one of a class: a mutation claim whose guarded
evidence the head does not hold. Two searches cover the head's change:

- `grep -niE "mutat|killed|survived|proof:diff|defect"` over this entry. Its hits are the lines of
  "Tests the change adds", "Redundancy search", "Infrastructure tests", "Surviving receipts", the
  `proof:diff` paragraph and this section. Each claim now names its receipt in the receipts entry.
- `git diff main...HEAD -U0 -- src test | grep -niE "mutat|killed|survived|proof:diff|defect"`,
  which has no hits.

## Retargeted cases

Cases in `activities`, `stranded-cards` and `returned-acceptance` that declined only the pull request's
diff now decline the comparison too. In `forge-read`, the two loops that skip `readDiff`, whose answer
is text, skip the new read as well.
