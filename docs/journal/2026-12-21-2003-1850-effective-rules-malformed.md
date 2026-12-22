ABOUTME: How #1850 made the effective-rules read refuse a malformed success answer, and the
evidence its tests and the live read gave.

`readEffectiveRules` now checks each answer `gh` gives with exit status 0 where it enters, as
Table E of #1850 bounds it. Each refusal names the read, what was read, and the field, and carries
no code, so L2 never reads it as the feature being unavailable. Table N's answers are answered as
at the merge base. `readBranchRules` is unchanged, so its one-line pin check is not shared.

## Red, then green

Each test was run against `src/substrate/forge/read.mjs` at the merge base, then at the change.

| Test | At the merge base | At the change |
|---|---|---|
| forge-contract, Table E cells | failed: the not-JSON rules answer's message named no `the answer` | passed |
| forge-contract, Table E page 2 | failed: missing expected rejection | passed |
| doctor, malformed rules answer | failed: the line said `rigger/gate is not required on main` | passed |
| doctor, malformed protection answer | failed: the line was not `failed` | passed |
| private-free-policy, L2 over an entry with no type | failed: missing expected rejection | passed |
| forge-contract, Table N | passed, as Table N requires | passed |

## A rewritten test

`test/private-free-policy.test.mjs`, "L0 keeps every other failure of the rules read as the owned
refusal it was, with no code and no rule list", passed at the merge base and fails at the change
unless changed (`D33` rule 3.3). It declares no requirement. Its cell "a success holding no rule
list" expected the message `gh answered no rules`; Table E requires that refusal to name `the
answer`, so the cell now expects `gh answered rules page 1, and the answer is not a list`. The
behaviour it checked, an uncoded refusal of a success that holds no list with no further request,
is still checked by that cell, and by the Table E test in `test/forge-contract.test.mjs`.

## Round 1 revisions

- Table E's request check now requires the malformed answer's request to be both the first of its
  path and the last sent. A retry of the same endpoint after the refusal therefore fails it, on the
  rules page, on page 2 and on protection. Receipts 8 and 9 below are the judges' two probes.
- The seeded in-process fake gh with per-path answers is `inProcessGh` in `test/fake-gh.mjs`.
  `test/settings-reads.test.mjs` and `test/forge-contract.test.mjs` both import it (`D33` rule 6).
- The live test's deterministic counterpart is now `test/private-free-policy.test.mjs`, "L0 answers a
  well-formed rules page with rules of other types and an unprotected branch with each required
  check and its pin". That file is outside the converting list (`D29` rule 11.2). Receipt 10 shows
  that test discriminates.

## The live read

The read was read-only, against this repository's default branch. It was opted in as
`test/gh-contract-host.test.mjs` opts in, with `RIGGER_LIVE_GH_DIR` set to the real gh's directory.
The command was `node --test --test-name-pattern "effective-rules read answers the live"
test/gh-contract-host.test.mjs`, run at `d2705e7f`, and it exited 0:

```
✔ the effective-rules read answers the live repository's default branch with a list of its required checks (2585.608458ms)
ℹ readEffectiveRules(main): ["check (26) (pinned)","rigger/gate (pinned)","self-hosting (pinned)"]
ℹ tests 1
ℹ pass 1
ℹ fail 0
```

## Mutation receipts

Each entry below is condensed from one `npm run mutation:receipt` run at `d2705e7f`. It gives the
status, the anchor count, the test counts of the unmutated, mutant and restored runs, the diff, and
each failing test with its first assertion line. Receipts 1 to 7 are the card's seven mutations, in
the order of "Tests with no requirement to claim":

1. a rule's type
2. a required check's context
3. a ruleset pin
4. classic protection's shape
5. a classic pin
6. the refusal's code
7. Table N

Receipts 8 and 9 are the judges' retry probes. Receipt 10 is the counterpart's. The `s-` receipts are
the survived checks on the tests this card adds; their mutation only rewords `gh answered` to
`gh gave`.

#### 1, a rule's type
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 1, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-      if (typeof rule.type !== 'string') refuse(`rules page ${page}, and a rule with no string type`);
+      if (typeof rule.type !== 'string') continue;
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: Missing expected rejection: rules, an entry {"parameters":{"required_status_checks":[{"context":"ci"}]}} lacks a string type
- failed: Table E: an entry with no type on the second page, after a full first page, is refused
  - assertion: Missing expected rejection: rules, an entry on page 2 lacks a type

#### 2, a required check's context
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 1, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-    if (!contexted(required)) refuse(`${what}, and a required check with no string context`);
+    if (!required.every((check) => isObject(check))) refuse(`${what}, and a required check with no string context`);
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: Missing expected rejection: rules, a required check {}

#### 3, a ruleset pin
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 1, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-    if (!required.every((check) => [undefined, null].includes(check[pin]) || Number.isSafeInteger(check[pin]))) refuse(`${what}, and a required check whose ${pin} is not a safe integer`);
+    if (!required.every((check) => [undefined, null].includes(check[pin]) || (pin === 'integration_id' && /^\d+$/.test(check[pin])) || Number.isSafeInteger(check[pin]))) refuse(`${what}, and a required check whose ${pin} is not a safe integer`);
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: Missing expected rejection: rules, a required check's integration_id "991"

#### 4, classic protection's shape
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 1, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-    if (!isObject(guarded)) refuse('protection, and the answer is not an object');
-    const classic = guarded.required_status_checks;
+    const classic = isObject(guarded) ? guarded.required_status_checks : undefined;
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: Missing expected rejection: protection, the answer null

#### 5, a classic pin
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 1, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-    if (!required.every((check) => [undefined, null].includes(check[pin]) || Number.isSafeInteger(check[pin]))) refuse(`${what}, and a required check whose ${pin} is not a safe integer`);
+    if (!required.every((check) => [undefined, null].includes(check[pin]) || (pin === 'app_id' && /^\d+$/.test(check[pin])) || Number.isSafeInteger(check[pin]))) refuse(`${what}, and a required check whose ${pin} is not a safe integer`);
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: Missing expected rejection: protection, a check's app_id "15368"

#### 6, the refusal's code
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 1, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh answered ${why}`);
+  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh answered ${why}`, EFFECTIVE_RULES_UNAVAILABLE);
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: rules, the answer is not JSON
- failed: Table E: an entry with no type on the second page, after a full first page, is refused
  - assertion: rules, an entry on page 2 lacks a type

#### 7, Table N
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 1 tests; mutant exit 1, 1 tests, 0 file verdicts; restored exit 0, 1 tests
```diff
-    const [listed, contexts] = [classic?.checks ?? [], classic?.contexts ?? []];
+    const [listed, contexts] = [classic && classic.checks === undefined ? null : classic?.checks ?? [], classic?.contexts ?? []];
```
- failed: Table N: the effective-rules read answers each answer Table N holds well formed as it did at the merge base
  - assertion: required_status_checks without either list

#### 8, a retry of the rules page
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 1, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
+      if (typeof rule.type !== 'string') { const retry = await readRunner(['api', `repos/${board.repo}/${path}`, '-X', 'GET'], via); console.error('repeat', page, retry.status, retry.stdout === answered.stdout); }
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: rules, an entry {"parameters":{"required_status_checks":[{"context":"ci"}]}} lacks a string type: a request after the malformed answer, a repeat of it among them
- failed: Table E: an entry with no type on the second page, after a full first page, is refused
  - assertion: rules, an entry on page 2 lacks a type: a request after the malformed answer, a repeat of it among them

#### 9, a retry of protection
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 1 tests; mutant exit 1, 1 tests, 0 file verdicts; restored exit 0, 1 tests
```diff
-    if (!isObject(guarded)) refuse('protection, and the answer is not an object');
+    if (!isObject(guarded)) { const again = await readRunner(['api', path, '-X', 'GET'], via); console.error('retried protection status', again.status); refuse('protection, and the answer is not an object'); }
```
- failed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request
  - assertion: protection, the answer null: a request after the malformed answer, a repeat of it among them

#### 10, the live test's counterpart
status killed; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 1 tests; mutant exit 1, 1 tests, 0 file verdicts; restored exit 0, 1 tests
```diff
+      if (!isObject(rule.parameters)) refuse(`rules page ${page}, and a rule with no parameters`);
```
- failed: L0 answers a well-formed rules page with rules of other types and an unprotected branch with each required check and its pin
  - assertion: readEffectiveRules on board 3 failed: reading effective rules for branch main in acme/widgets, gh answered rules page 1, and a rule with no parameters

#### s-forge
status survived; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 3 tests; mutant exit 0, 3 tests, 0 file verdicts; restored exit 0, 3 tests
```diff
-  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh answered ${why}`);
+  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh gave ${why}`);
```
passed: Table E: the effective-rules read refuses each malformed answer, naming the read and the field, uncoded, and sends no further gh request; Table E: an entry with no type on the second page, after a full first page, is refused; Table N: the effective-rules read answers each answer Table N holds well formed as it did at the merge base

#### s-doctor
status survived; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 0, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh answered ${why}`);
+  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh gave ${why}`);
```
passed: doctor's gate line fails on a malformed rules answer, naming readEffectiveRules and type, no missing gate, and doctor exits 1; doctor's gate line fails on a malformed protection answer, naming readEffectiveRules and the answer, no missing gate, and doctor exits 1

#### s-l2
status survived; head d2705e7f; anchor expected 1, found 1; unmutated exit 0, 2 tests; mutant exit 0, 2 tests, 0 file verdicts; restored exit 0, 2 tests
```diff
-  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh answered ${why}`);
+  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh gave ${why}`);
```
passed: L0 answers a well-formed rules page with rules of other types and an unprotected branch with each required check and its pin; L2 answers no action, naming the effective-rules read, for a Review card whose base branch's rules answer holds an entry with no type
