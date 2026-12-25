ABOUTME: Records how the tests of setup-gate's unsure stop in a creating run now match its list of setting writes one to one with the writes sent, for #1942.

# A pattern per kind cannot see an operation or an extra line

The list oracle `WRITTEN` held one pattern per spelling of a request, and its checker counted, for
each pattern, the lines it matched against the requests sent of that spelling. An addition of the
deployment-branch policy and its removal both match `deployment-branch policy … main`, and a
removal's request (`DELETE …/deployment-branch-policies/<id>`) had no pattern, so a list line
naming a removal was never counted. Both final judges on #1929 found it: a removal reported in
place of the addition sent passed, and so did an unsent removal added to the list.

The checker now builds two lists and compares them as multisets:

- from the stand-in, each setting write it received, read from the request's method, path and JSON
  body, with the answer the stand-in gave it, sorted as `R-GATE-106` sorts answers (exit 0
  confirms; a 4xx refuses; any other status confirms nothing; a call L0's timeout ended has no
  answer). A removal names the policy `gate` held under the id in its path before the run;
- from the run's report, every line after the first that shows an answer, names a setting write by
  its opening words, or sits in the list, besides the request to create the App, read into the same
  `setting: operation: answer` form.

A line of the report that names no setting write the oracle reads stays in the list as itself, so
it fails the match rather than being skipped. The stand-in's `answered` record now also keeps
whether L0's timeout ended a call and what it printed on stderr, which the answer is read from.

## Fact table

Every cell is a creating run (no App id) on the default stand-in, the default branch `main`.

| Item | Cell | Test (title opening) | What the stand-in is made to do | Writes sent, with answers |
| --- | --- | --- | --- | --- |
| 1, 4 | addition alone | first table: a creating run the forge refuses a read after GitHub's answer… / an addition alone | `gate` absent; the second read of `GATE_APP_ID` answered 503 | environment: confirmed; addition for main: confirmed |
| 1, 4 | addition and removal | … / an addition and a removal | `gate` holding a policy for the branch release (id 7); same refusal | addition for main: confirmed; removal of branch release: confirmed |
| 1, 4 | tag named as the default branch | … / the removal of a tag's policy named as the default branch | `gate` holding a policy for the tag main (id 8); same refusal | addition for the branch main: confirmed; removal of the tag main: confirmed |
| 2, 5 | status that confirms nothing | R-GATE-106: a creating run whose setting write after GitHub's answer stays unconfirmed… / a 502 | release policy held; its removal answered 502 | addition: confirmed; removal of release: status 502 |
| 2, 5 | no answer | … / no answer | as above; the removal's call ended by L0's timeout | addition: confirmed; removal of release: no answer |
| 3, 4, 5 | refused, then unconfirmed | order rule 2: a creating run meeting a refused write and then a later write left unconfirmed… | tag main held; the addition answered 403; `POST …/variables` ended by L0's timeout | addition: refused 403; removal of the tag main: confirmed; variable: no answer |
| 6 | request to create the App unconfirmed | first table: the run's request to create the App unconfirmed… (existing, rows unchanged) | GitHub answers 502, or nothing | no setting write; the list names none |

Item 5's four answers: confirmed (every cell), refused (item 3), a status that confirms nothing
(item 2, 502), no answer (item 2 and item 3).

Item 7's facts, in each row `UNSURE_AFTER_ANSWER` (item 1) and `UNSURE_AT_WRITE` (items 2 and 3)
list: the stop names the refused read, or the unconfirmed write as the stand-in's record names it;
it says it cannot tell what state the repository and the App are in; it lists the request to create
the App once, with its answer; no request follows the refused read or the unconfirmed write in the
stand-in's log; it exits non-zero. Each test also checks its premise: the run created one App and
sent exactly the writes in the table.

Item 8: each of the three tests declares `// proves R-GATE-84, R-GATE-91`; `npm run matrix`
regenerated `docs/derived/test-matrix.md`.

Item 9: the existing lines changed are `WRITTEN` and its checker, a premise line in "lists the
request to create the App with the answer it observed" (inserted), the `refused` argument the
order-rule-2 refused-write subtest passed the old checker (now unused), and the stand-in's
`answered` record, a helper every test in the file loads (`D33` rule 3; it gains two fields and
loses none).

## Receipts

Each receipt below is `npm run mutation:receipt` output, with `--source src/cli/setup-gate.mjs
--count 1 --test test/setup-gate.test.mjs --timeout 900`. Every one found its anchor once, ran the
file to a verdict three times (unmutated, mutant, restored) with the same test count, and restored
the source byte-exact (its preimage hash equals its after-run hash).

The three probes, each one change to the product's output:

- **opposite**: in the unsure stop's list of a creating run, the addition of the policy for main is
  named as its removal. Anchor ``...[...requested, ...sent].map(({ what, reply }) => `  ${what}: ${observed(reply)}`)``;
  the replacement maps `what` through
  `made ? what.replace(/^the deployment-branch policy admitting (\S+) in gate$/, 'the removal of the deployment-branch policy for the branch $1 from gate') : what`.
  The mutant's list for a creating run reads `the removal of the deployment-branch policy for the
  branch main from gate: confirmed` where the addition was sent; runs given an App id are untouched.
- **extraRemoval**: the refused-read report gains `  the removal of the deployment-branch policy
  for the branch release from gate: confirmed`, a removal never sent. Anchor
  `'the writes it sent, with the answer it observed:', ...[...requested, ...sent]`; the replacement
  spreads that line in after the header where `stop.message` matches `/refused a read/`.
- **unconfirmedRemoval**: the same line added to the report of a request to create the App left
  unconfirmed. Anchor ``'the requests it sent, with the answer it observed:', `  ${request}: ${observed(answer)}`,``;
  the replacement appends the line.

| Probe | At | Status | Tests (each run) | Named failures in the mutant |
| --- | --- | --- | --- | --- |
| opposite | `67b5f87d` (base) | survived | 359 | none |
| extraRemoval | `67b5f87d` (base) | survived | 359 | none |
| unconfirmedRemoval | `67b5f87d` (base) | survived | 359 | none |
| opposite | `5d199f28` | killed | 367 | the three refused-read cells; the 502 and no-answer cells; the order-rule-2 refused-then-unconfirmed test; C6b's refused read with gate absent and order rule 2's refused write then refused read |
| extraRemoval | `5d199f28` | killed | 367 | the three refused-read cells; C6b's refused read (both subtests); order rule 2's one credential alone, and refused write then refused read |
| unconfirmedRemoval | `5d199f28` | killed | 367 | C6b's request to create the App unconfirmed, a 502 and no answer |

Every named failure is the assertion "lists each write it sent with the answer the forge gave: the
lines naming setting writes, against the writes the stand-in received". The base receipts ran from a
detached scratch worktree at `67b5f87d`, so their test file is the base's.

Two receipts show the added tests read the list's setting and operation, not its wording, each run
with `--test-name-pattern "lists each setting write it sent once"` (the three added tests, 8 tests
with subtests):

| Probe | Change | At | Status | Fact changed that no requirement fixes |
| --- | --- | --- | --- | --- |
| envWording | the environment's line reads `the environment gate, which admins may not bypass, admitting the branches it names` | `5d199f28` | survived | the wording after the environment's name |
| removalWording | a removal's line ends `in gate`, not `from gate` | `5d199f28` | survived | the preposition before the environment |

## Test fault class

The class: an oracle of setup-gate's unsure-stop list that accepts an absent, opposite or unsent
setting write.

Searches, each at `5d199f28` unless it says otherwise:

1. `git grep -nE "WRITTEN(\[| =)" -- test/` returns nothing; at `67b5f87d` it returned the
   `WRITTEN` table (1812) and its checker's three uses (1948, 1950, 1956) in
   `test/setup-gate.test.mjs`. The table is gone.
2. `git grep -n "'lists each write it sent with the answer the forge gave'" -- test/` returns the
   checker (2016) and four rows: `UNSURE_AFTER_ANSWER` (2128), `UNSURE_AT_WRITE` (2134), the
   request to create the App unconfirmed (2172) and order rule 2's refused write then refused read
   (2181). Every one reads the one-to-one checker.
3. `git grep -nE "assert\.(match|ok)\(text[^;]*(confirmed|refused, [0-9]|which confirms nothing|no answer before)" -- test/setup-gate.test.mjs`
   returns 11 lines, in five tests:

   ```text
   543, 544    a run given an App id whose read after its first write is refused stops unsure…
   563, 565, 566    a write that stays unconfirmed, with a status that confirms nothing and with no answer… (App id)
   1278, 1279  Table X: a write whose command never started is unconfirmed with no answer… (App id)
   1404, 1406  order rule 2: a run that stops unsure after a refused write… (App id)
   1538, 1539  a run that keeps an App, the forge refusing its later read of GATE_APP_ID… (keeps an App)
   ```

   Each asserts a line is present, so each rejects an absent write, and each names the addition
   by its whole text, so each rejects it named as a removal. None checks the list holds nothing
   else, so each accepts an unsent write. None is a creating run: they are runs given an App id or
   keeping an App, which the card's "Claims" leaves to C3's and C6a's tests and "Lands in" leaves
   outside "the tests of a creating run that stops unsure". So they are not this card's
   instances, and this change leaves them as they are. They are named on #1942 for a card of
   their own.
4. `git grep -ln "stopped unsure" -- test/` returns only `test/setup-gate.test.mjs`: no other
   test file reads the unsure list.

## What the added tests catch

| Test title opening | Defect it catches |
| --- | --- |
| first table: a creating run the forge refuses a read after GitHub's answer names the App lists each setting write… | In a creating run's refused-read stop, a setting write sent and not listed, listed twice, listed with the wrong answer, named with the opposite operation (killed by opposite), or a write listed that was never sent (killed by extraRemoval), for an addition alone, an addition and a removal, and a tag's policy named main |
| R-GATE-106: a creating run whose setting write after GitHub's answer stays unconfirmed… | The same list faults where a setting write stays unconfirmed, and an unconfirmed answer shown as anything but the status that confirms nothing, or no answer; the stop not naming the write left unconfirmed, or a request after it |
| order rule 2: a creating run meeting a refused write and then a later write left unconfirmed… | The same list faults where a refused write precedes the unconfirmed one: the refused write's answer lost, or the stop naming the refused write rather than the unconfirmed one |

`npm run proof:diff -- test/setup-gate.test.mjs` at `5d199f28` against `67b5f87d` reports each of
the file's 367 tests, the three added ones and their subtests included, as "passes at the base:
proves nothing new". That is expected: the card changes no product code, so a red base cannot
exist, and the receipts above are the evidence that the tests discriminate.

## Addendum: the attacker's gap at `a31dd772`

The attacker found the checker still skipped a line that showed no answer, did not open with a
setting's name and was not indented exactly four spaces. So `    removed the deployment-branch
policy for the branch zz from gate` (probe M20, six spaces) and the same line at two spaces (M05)
both survived the added tests. The fault was the class above: an oracle accepting an unsent write.

At `2b3eb040` the checker reads every line of the report after the headline, at any indent. Each
must be one of three things: a line `NAMES_NO_WRITE` lists, the request to create the App with its
answer, or a setting write `settingNamed` reads, which joins the one-to-one match. A line that is
none of these stays in the list as itself and fails the match. `NAMES_NO_WRITE` holds the lines an
unsure stop's report prints beside its list: what it cannot tell, the list's header, where GitHub
lists the account's Apps, an event the sink refused for the request or a read, and a created
ruleset or policy whose fact could not be kept.

The three added tests also gain "claims of no setting that it holds or does not hold"
(`R-GATE-91`'s second sentence). The attacker's bare line `every setting of the gate holds on the
repository` (M22) had left all 8 cases green. A write's own name, such as `the variable
GATE_APP_ID in gate, holding 5000001`, says what was sent, so the pattern is the claim (`holds`,
`does not hold`, `not holding`, `made … hold`) and not the word `holding`.

Receipts at `2b3eb040`, each from `npm run mutation:receipt` on `src/cli/setup-gate.mjs`. Every one
found its anchor 1/1, ran to a verdict three times with the same count, and restored the source
byte-exact. M20, M05 and M22 use the anchor `...(made ? [] : owner)], 1);` in the unsure stop's
`said` and add their line as the attacker's did, with `--test-name-pattern "lists each setting
write it sent once"`: the three added tests, 8 tests with their subtests.

| Probe | Line added, or change | Tests | Status | Named failures |
| --- | --- | --- | --- | --- |
| M20 | `    removed the deployment-branch policy for the branch zz from gate` (six spaces once printed) | 8 | killed | all 6 cases: the list match |
| M05 | the same line at two spaces | 8 | killed | all 6 cases: the list match |
| M22 | `every setting of the gate holds on the repository` | 8 | killed | all 6 cases: the list match and "claims of no setting that it holds or does not hold" |
| envWording | as above | 8 | survived | none |
| removalWording | as above | 8 | survived | none |
| opposite | as above | 367 | killed | 8 |
| extraRemoval | as above | 367 | killed | 7 |
| unconfirmedRemoval | as above | 367 | killed | 2 |

`npm test` at `2b3eb040`: 8077 tests, 8075 pass, 0 fail, exit 0.

## Addendum: round 1's judges at `a0fec24e`

Both judges ruled needs revision on items 1, 2, 3, 6 and 7. They found three classes in the
checker, all test faults:

- **Operation by default.** A recognised policy line counted as an addition unless a word began
  with `remov` or `delet`. So `…for the branch main dropped from gate` and `…in gate (DELETE)`
  passed for a POST.
- **Setting identity.** `the environment gate\b` matched `gate-preview` and `gate-staging`. The
  policy and variable patterns ignored the environment they named, so `staging` passed. The
  headline naming the refused read or the unconfirmed write was not read for identity.
- **The request to create the App.** It was counted only on indented lines and exempted after a
  trim, so a second request line at column one, or one written `App : confirmed`, passed.

At `314bcfa6`, finished at `2d6d8378`, the checker accepts only the shapes the verb prints, each whole:

- `settingNamed` has one anchored shape per setting write, with the environment `gate` named in
  full. The operation comes from the words that state it: a removal's `the removal of`, an
  addition's `admitting`, or a change's id. A policy line that names no operation, or names it
  in other words, reads as no write and fails the match.
- Two rewordings stay allowed, because neither changes identity or operation: the description
  after the environment's name (envWording), and `from` or `in` before `gate` in a removal
  (removalWording, the judges' wording probe).
- The variable now carries the value it was sent, read from the request's body.
- Each line is read less its leading spaces and is never trimmed. Only the exact request shape is
  exempt from the setting match.
- "Lists the request to create the App…" counts every line after the headline that names the
  request, whatever its indent or shape. Each such line must be the request's shape with the
  observed answer.
- "Stops unsure, naming the refused read" requires the headline whole: the read of `GATE_APP_ID`
  in `gate` in the configured repository, and the forge's 503. "Naming the unconfirmed write"
  already read the headline through `settingNamed`, which is now strict. "Naming the unconfirmed
  request" requires its headline whole too, at `2d6d8378`.
- The request count leaves out a line `NAMES_NO_WRITE` knows, such as the sink's refusal of an event
  of the request. That line names the request without listing it.

Class sweep. I reran the judges' search, `git grep -nE 'settingNamed\(|the request to create the
gate App|lists each write it sent with the answer the forge gave' -- test/`. It finds the parser,
its two uses, the request shape `CREATE_REQUEST` and its two uses, and the four rows, all in
`test/setup-gate.test.mjs`. Within those, the sweep found two more instances of the identity
class, each now caught and each with a receipt below:

- a variable line naming another value (wrongValue);
- the refused read's headline naming another environment (wrongStopRead);
- the unconfirmed request's headline matched only by its opening words (wrongRequestStop);
- a second request line in the unconfirmed-request report, a report the judges' duplicateApp did
  not reach (dupUnconfirmed).

These receipts ran at `2d6d8378`. Every one found its anchor 1/1, reported equal counts on the
unmutated, mutant and restored runs, and restored the source byte-exact.

- **Pattern runs (11 tests).** Run with `--test-name-pattern "lists each setting write it sent
  once|request to create the App unconfirmed, by a status"`: the three added tests and C6b's
  unconfirmed-request test, with their subtests. "Six cases" below means the six leaf cases of
  the added tests.
- **Anchors.** The list probes use `...[...requested, ...sent].map(({ what, reply }) => `
  followed by `` `  ${what}: ${observed(reply)}`) ``, as the architect's reproduction gives it.
  wrongStop and wrongStopRead use `` return said(`stopped unsure: ${stop.message}` ``, and
  dupUnconfirmed uses the request line of the unconfirmed-request report.

| Probe | Change | Tests | Status | Named failures, and the assertion |
| --- | --- | --- | --- | --- |
| dropped | `admitting main in gate` → `for the branch main dropped from gate` | 11 | killed | six cases: the list match |
| reviewer A | `policy admitting main in gate` → `policy for the branch main in gate (DELETE)` | 11 | killed | six cases: the list match |
| wrongEnv | `the environment gate,` → `the environment gate-preview,` | 11 | killed | addition alone (the one cell writing the environment): the list match |
| reviewer B | `the environment gate,` → `the environment gate-staging,` | 11 | killed | addition alone: the list match |
| wrongDest | ` in gate` → ` in staging` in each list line | 11 | killed | six cases: the list match |
| wrongStop | the headline's `from gate`/`in gate` → `staging` | 11 | killed | the 502, no-answer and order-rule-2 cases: "stops unsure, naming the unconfirmed write" |
| wrongStopRead (sweep) | the headline's `environment gate's` → `environment staging's` | 11 | killed | the three refused-read cells: "stops unsure, naming the refused read" |
| wrongValue (sweep) | a variable line's `holding <id>` → `holding 1` | 11 | killed | order rule 2 (the one cell writing the variable): the list match |
| duplicateApp | a second `the request to create the gate App: confirmed` at column one | 11 | killed | six cases: "lists the request to create the App with the answer it observed" |
| reviewer C | a second request line written `App : confirmed` | 11 | killed | six cases: the request count and the list match |
| dupUnconfirmed (sweep) | a second request line in the unconfirmed-request report | 11 | killed | that test's 502 and no-answer cases: the request count |
| wrongRequestStop (sweep) | the unconfirmed request's headline names `the gate App-preview` | 11 | killed | that test's 502 and no-answer cases: "stops unsure, naming the unconfirmed request" |
| M20 / M05 / M22 | as in the addendum above | 11 | killed | six cases each; M22 also by the claim fact |
| envWording | as above | 11 | survived | none |
| removalWording (the judges' wording) | as above | 11 | survived | none |
| opposite / extraRemoval / unconfirmedRemoval | as above | 367 | killed | 8 / 7 / 2 |

`npm test` at `2d6d8378`: 8077 tests, 8075 pass, 0 fail, exit 0.
