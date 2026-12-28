ABOUTME: Card 1571: a pull request whose diff the forge does not serve is judged from the forge's
comparison of its commits. The route, the real-host proofs and the mutation evidence.

# 1571: judged from the comparison

- **Branch:** `rigger-1571`, the topic rule's `rigger-{number}`. Base `4d637a35ce234ac04de34714077e473d4f99002c`.
- **Route:** kind `change` (`type:change`), no provider label. Maker `engineer` on claude; judges
  `reviewer` and `architect` on codex (`rigger.config.mjs`).
- **Code head of the evidence below:** `a5b09af80aeb5aa001cdad8f6e819b3d966567f5`. Only this entry follows it.
  Since `4f01e657`, where most receipts ran, `test/fake-gh.test.mjs` changed, and one space in
  `test/activities.test.mjs` was restored.
- **Preflight:** `lands-in`, `matrix`, `spec-style`, `paths` and `added-timer` passed. `added-timer`
  first failed on the fake test, which spawned the fake `gh`; it now answers in process. `clean` failed
  on two untracked entries of the maker's session, neither part of the head.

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

In `test/forge-facts.test.mjs`:

| Test | Defect |
|---|---|
| declines as too large | a declined diff, by files or lines, gets no judge or a `diff.refused` |
| fails another way | the fallback is taken for `too_large` alone, missing a 406, a 502 or the deadline |
| ESC byte and C-quoted path | the comparison is read without `--allow-escape-sequences`, or its bytes are rewritten |
| comparison also fails | one of the two failures is lost, or a judge is named with no changed lines |
| refused event record | a served comparison hides the lost record |
| head moves | the comparison is read by branch name or a later head, not the SHAs the evidence names |
| forge serves | a served diff is replaced, or a needless comparison is read |
| lines exceed the limit | paths are taken from the failed read, or a path kind is lost |
| paths exceed the limit | an oversized declined diff is dispatched instead of escalated |

`proof:diff test/forge-facts.test.mjs`, at head `46352e6c` against base `4d637a35`, gave `proves` for
five and `no verdict at the base` for the two prompt-limit tests, which failed there by a `TypeError`.
Their helper now asserts the `judge` answer first. The refused-event-record and served-diff tests
pass at the base, as they must: each keeps the base's behaviour. Their `killed` receipts are below.

## Infrastructure tests with no `// proves`

No registered requirement describes these: each is about the shape of one L0 request, or about a test
double standing for `gh`. No requirement row names the comparison read or the fake.

| Test | Behaviour | Mutation, one each | Failure |
|---|---|---|---|
| `forge-read`: comparison read sends a GET | the request L0 sends | drop `'--allow-escape-sequences'` from the comparison read | `Expected values to be strictly deep-equal` |
| `forge-read`: the forge refuses | L0 rejects with the forge's reason | add `.catch(() => '')` to the read | `Missing expected rejection.` |
| `fake-gh`: the two fakes serve a comparison | both fakes answer, refuse and hold none alike | fake `gh` passes `null` for the refusal | `Missing expected rejection.` |
| contract case: the comparison's diff | the fake's answer has real `gh`'s form | fake `gh` answers `''` | `git reads no patch in the diff` |
| forge case `F1-41-diff` | the fake's answer, as a literal | fake `gh` answers `''` | `F1-41-diff answer` |

Each receipt is `mutation:receipt` at head `4f01e657`, and the `fake-gh` one at `a5b09af8`, status
`killed`, anchor found the 1 time expected, the failure an assertion naming that test. The test
failed with, in the table's order:

```text
Expected values to be strictly deep-equal: ... -     '--allow-escape-sequences'
Missing expected rejection.
Missing expected rejection.
git reads no patch in the diff: error: No valid patches in input (allow with "--allow-empty")
F1-41-diff answer ... +   stdout: ''  -   stdout: '+added line\n-removed line\n'
```

## Other receipts

| Receipt | Mutation | Status | Fact changed |
|---|---|---|---|
| `test/forge-facts.test.mjs`, the whole file, 31 tests | `; and ` to `. Also ` in `facts.mjs` | survived | the separator of the two reasons |
| `forge-read`, `comparison read` | `the comparison of` to `the compared commits` in `read.mjs` | survived | the wording of the read's address |
| `fake-gh`, `serve the comparison` | `declines` to `refuses` in `fake-repository.mjs` | survived | the wording of the fake's refusal |
| refused event record | drop the `EVENT_REFUSED` guard | killed | |
| forge serves | drop `served.status === 'fulfilled' \|\|` | killed | |

The contract case and forge case read only facts their sources fix: #1202's numstat, and the
literal diff the manifest's world holds.

## Retargeted cases

Cases in `activities`, `stranded-cards` and `returned-acceptance` that declined only the pull request's
diff now decline the comparison too. In `forge-read`, the two loops that skip `readDiff`, whose answer
is text, skip the new read as well.
