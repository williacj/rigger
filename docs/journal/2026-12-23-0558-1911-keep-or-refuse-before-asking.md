ABOUTME: Card #1911 (C6a) has `rigger setup-gate` with no App id keep the gate App it finds, or refuse
before it would ask; until C6b it names the run given an App id and key file as the route.

# Keep the gate App, or refuse before asking

A run given no arguments now goes past descent into the run C3 built. Right after the visibility it
reads `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` from `gate`, the secret by name alone. Where both are
held and the id is decimal digits, the run takes that id as a run given it would (`R-GATE-60`). It
judges conflicts and pins against it, refuses `0` or an id past `Number.MAX_SAFE_INTEGER` as C3 does,
and writes no key. In place of C3's owner line it says it keeps that App and cannot tell whether it
is installed on the repository.

Any other run judges conflicts with no App id, so every pinned rule is pinned to another App. A
refused read, a refused input, a conflict or an ownership refusal stops it with no write. A run that
meets none of those would ask. Until C6b lands, it writes nothing, names the run given an App id and
key file as the route, and exits 1.

The App id checks moved into `appIdRefusal`, which both routes use. The App id, `valid` and the
owner line are now set by `taken` once the run has an id. No line of the App, receiver or opener
side is imported. `src/cli/setup-gate.mjs` imports none of `src/substrate/forge/app.mjs`,
`src/substrate/confirmation.mjs` and `src/substrate/browser.mjs` (`grep -nE
"forge/app|confirmation|browser" src/cli/setup-gate.mjs` at the head prints nothing).

## Baseline

`npm test` ran at `02304221` in a clean detached worktree on this laptop on 2026-12-23 and exited 0:
7,733 tests, 7,731 passed, 0 failed. An earlier run started in the card's worktree read files while
I was editing them, so it is not evidence and is not counted.

## Red runs

The first slice, the five tests of a run that keeps an App, ran before any
source change. It printed 3 passes and 12 failures. Each failure was the missing behaviour:

```text
AssertionError [ERR_ASSERTION]: rigger setup-gate: takes the gate App's id and the file holding its private key; so it wrote no setting and read nothing of the forge
AssertionError [ERR_ASSERTION]: The input did not match the regular expression /it keeps the App 424242 that GATE_APP_ID in gate names/. Input:
AssertionError [ERR_ASSERTION]: The input did not match the regular expression /the App id 0 names no App, as an App's id is at least 1/. Input:
AssertionError [ERR_ASSERTION]: the premise: the run read GATE_APP_ID twice
```

The three passes were states 3 and 4 of the twin comparison. There the old refusal also wrote nothing
and exited non-zero. The second test's regex was later loosened to the requirement's own words,
`cannot tell whether the App 424242 is installed on the repository`.

I wrote the tests of the later slices before the source change that serves them. They were run
against `02304221`'s `src/cli/setup-gate.mjs` with the head's tests: 69 tests, 6 passed, 63 failed.
Every new top-level test failed except one. That one, order rule 1 given no App id, passes at the
base too, because descent came before the arguments there already. Receipt K5 below shows it
discriminates.

`npm run proof:diff -- test/setup-gate.test.mjs` at `6e70b7d5`, base `02304221`: base run exit 1,
head run exit 0, 278 tests in each. Of the twelve tests added, nine went from no verdict (a failing
subtest) to pass, and three went from fail to pass. Order rule 1 went from pass to pass. Every
other test was pass to pass.

## Receipts

Each is `npm run mutation:receipt` on `src/cli/setup-gate.mjs` with `test/setup-gate.test.mjs`, at
head `6e70b7d5`, base `02304221`, run one at a time on this laptop. The test file has not changed
since. Each replacement prints its `observed:` line when the mutated path runs, and the count is how
many such lines the mutant's run printed. In every receipt the anchor matched 1 of 1, the tool
exited 0, and the restoration matched the original's hash before and after. The restored run
exited 0.

| Receipt | Load (1, 5, 15 min) | Anchor → replacement | Pattern | Control | Mutant | Observed | Status | First failed assertion |
|---|---|---|---|---|---|---|---|---|
| K1 | 4.88 11.49 12.94 | `` …key file', [...notes], 1); `` → `` …key file', (console.error('observed:interim-exit-0'), [...notes]), 0); `` | `a run that would ask, until` | 5 pass, exit 0 | 5 fail, exit 1 | 4 | killed | gate absent: the `notEqual(code, 0)` assertion, with the route line as its message |
| K2 | 4.90 11.27 12.84 | `` if (given) await write(`the secret …`, () => side.writeKey(key)); `` → `` if (!given) console.error('observed:key-written'); await write(`the secret …`, () => side.writeKey(key ?? 'key')); `` | `keeps that App` | 6 pass, exit 0 | 3 fail, exit 1 | 2 | killed | a public repository whose gate holds both credentials and nothing else: the writes `deepEqual` |
| K3 | 5.46 11.18 12.79 | `` … /^[0-9]+$/.test(held)) taken(held, keepsSteps); `` → `` … /^[0-9]+$/.test(held)) console.error('observed:credentials-ignored'); `` | `keeps an App\|keeps that App` | 24 pass, exit 0 | 16 fail, exit 1 | 14 | killed | a public repository whose gate holds both credentials and nothing else: the writes `deepEqual` |
| K4 | 5.41 10.71 12.58 | `` let valid = !given; `` → `` let valid = false; if (!given) console.error('observed:no-conflicts-without-id'); `` | `refused before asking\|order rule 3: gate absent` | 25 pass, exit 0 | 3 fail, exit 1 | 21 | killed | a ruleset it did not write requiring rigger/gate pinned to an integration: the row's `match` |
| K5 | 6.07 10.42 12.42 | `` const descended = await descent({ `` → `` if (args.length === 0) { console.error('observed:descent-skipped'); return judgedAndWritten(named, sink, null, send); } `` before it | `order rule 1: a run given no` | 1 pass, exit 0 | 1 fail, exit 1 | 1 | killed | order rule 1: the text `equal` |
| K6 | 5.83 10.30 12.36 | `` const variable = await read('readEnvironmentVariable', …); `` → `` const variable = given ? await read(…) : (console.error('observed:later-read-dropped'), id); `` | `sends the later read\|refusing its later read` | 2 pass, exit 0 | 2 fail, exit 1 | 2 | killed | the refused later read: `notEqual(code, 0)`; the later read: no read of GATE_APP_ID after the first write |
| K7 | 5.68 10.19 12.31 | `` const secret = await read('readEnvironmentSecret', …); `` → `` const secret = (console.error('observed:secret-unread'), true); `` | `Before the run asks\|refused before asking\|would ask` | 35 pass, exit 0 | 10 fail, exit 1 | 27 | killed | GATE_APP_ID alone: a write was sent |
| K8 | 4.39 7.07 10.41 | `` const keepsSteps = (app) => `it keeps `` → the same, preceded by `` (console.error('observed:asks-key-file'), `give the key file at ${process.cwd()}/gate-app.pem to write the key; `) + `` | `neither asks` | 4 pass, exit 0 | 2 fail, exit 1 | 1 | killed | keeps an App: the `doesNotMatch` on key-file wording |
| S1 | 4.99 9.44 11.94 | the interim line's first clause reworded, printing `observed:interim-reworded` | every added test, and Table V's | 70 pass, exit 0 | 70 pass, exit 0 | 9 | survived | — |
| S2 | 4.96 8.64 11.48 | `` it keeps the App ${app} that GATE_APP_ID in gate names; `` → `` GATE_APP_ID in gate names the App ${app}, which it keeps; ``, printing `observed:keeps-reworded` | every added test, and Table V's | 70 pass, exit 0 | 70 pass, exit 0 | 15 | survived | — |
| S3 | 4.54 7.88 11.02 | the reads of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` swapped, printing `observed:credential-reads-swapped` | every added test, and Table V's | 70 pass, exit 0 | 70 pass, exit 0 | 55 | survived | — |

"Every added test" is the pattern `keeps an App|keeps that App|would ask|Before the run asks|neither
asks|refused before asking|order rule 1: a run given no|order rule 3: gate absent|third table|N3|Table
V: given only`.

The three survived receipts keep every behaviour the card, a requirement or a test's title names.
Each changes a fact the added tests read: the interim line's words, the keep line's words, and the
order of the two credential reads. None of those facts is fixed by any of them.

An earlier K8 replacement, `it read no key file; `, survived. That text neither asks for a key file
nor names one, so it was no fault, and the receipt above replaced it.

K1 is the evidence "Until C6b lands" asks for: the break that makes a run that would ask exit 0 is
killed by the interim test, which declares no `// proves`. C6b rewrites that test under `D33` rule 3.

## Budget

`npm run budget:package` at the head: 12,507 production lines against 12,730. Its file listing summed
over `src/cli/` and `src/config/` gives 2,719 at the head and 2,697 at `02304221`, against the CLI
and config row of 2,830. This card used 22 lines of the headroom it shares with C6b.

## Acceptance, item by item

1. **Same writes and status as a run given that App id, less the key.** The test "given no App id,
   gate holding both credentials: the run keeps that App…" runs each of the four states, both
   values of the fourth, in twin worlds. It compares every write's arguments and standard input,
   less `gh secret set`, and the exit status. Killed by K2 and K3.
2. **Names the App id and says it cannot tell whether it is installed.** "a run that keeps an App
   names the App id…", over states 1 to 3.
3. **The fourth state names the App id as refused, writes nothing, non-zero.** "a run that keeps an
   App whose GATE_APP_ID is decimal digits naming no App…", for `0` and `9007199254740993`.
4. **A refused later read of `GATE_APP_ID` stops unsure.** "a run that keeps an App, the forge
   refusing its later read…": stopped unsure, the writes listed confirmed, nothing sent after. K6.
5. **No write in each state of "The run that would ask".** "a run that would ask, until it can
   create the App…", over the four states.
6. **The route named, non-zero.** The same test. K1.
7. **Each row of "Refused before asking": no write.** "each state refused before asking…", 19
   subtests, one a row. The two credential-read rows seed `gate` with both credentials, so a run
   that had read past the refusal would have kept the App.
8. **The same rows: non-zero, naming the row's last column.** The same test. K4 and K7 kill rows of
   it.
9. **C3's N3(b) and N3(c) rows given no arguments, `gate` holding no pair.** "C3's N3(b) and N3(c)
   rows…" holds all 13 rows of C3's table. Each row names its refused request apart from every
   other, with HTTP 403, and each setting the earlier reads showed not holding. A kept ruleset is
   named as not holding with no pin or App id asserted.
10. **Order rule 1.** "order rule 1: a run given no App id that R-GATE-76 covers…". K5.
11. **Order rule 3.** "order rule 3: gate absent beside a ruleset conflict…" names the conflict and
    not the route. K4.
12. **Third table, "keeps an App".** "third table: with a kept fact in the checkout…", its first
    subtest.
13. **Third table, "exits without asking".** The same test, its second subtest.
14. **Reads before the first write.** "a run that keeps an App, and a run that would ask, send each
    read 'Before the run asks' names…" checks the ten forge requests. Descent, the config and L5's
    reader are not forge requests, so the stand-in's record cannot hold them. K7.
15. **The later read of `GATE_APP_ID` after the first write, as C3's run does.** "a run that keeps
    an App sends the later read…", given no App id and given one. K6.
16. **`R-GATE-43`.** "a run given no App id, keeping an App, would ask, or refused before asking,
    neither asks…". K8.
17. **One argument, or three or more, refused as Table V gives.** The test of three or more is
    unchanged. The one-argument row's assertions are unchanged. Its test was C3's test of both the
    no-argument and one-argument rows, which this acceptance names under `D33` rule 3. Its loop now
    holds the one-argument case alone, and its title and comment say so. Those three lines are the
    only changed lines. No requirement was declared on it, and the no-argument behaviour it checked
    is now checked by the tests of items 5 to 8.
18. **The interim test omits `// proves`, with its mutation evidence.** K1.
19. **No import of the App, confirmation or browser modules.** See above.
20. **Claims.** `R-GATE-43`, `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` and `R-GATE-119`
    are each declared by an added test. `docs/derived/test-matrix.md` is regenerated, and
    `npm run matrix:check` passes with none of them a gap.
21. **`test/network-boundary.test.mjs`.** Its diff changes only the `line` of the five
    `REVIEWED_SITES` entries for `src/cli/setup-gate.mjs` that moved.
22. **No other existing test line.** The only existing lines changed under `test/` are those of
    items 17 and 21.
23. **Paths.** The diff against the merge base touches `src/cli/setup-gate.mjs`,
    `test/setup-gate.test.mjs`, `test/network-boundary.test.mjs`, `docs/derived/test-matrix.md` and
    this entry.
24. **`npm test` at the head.** The commit and push hooks run the suite. The PR records the count.

`test/setup-gate.test.mjs`'s `ABOUTME` still says it tests the run given an App id. Item 22 forbids
changing that line, so it stands.

## Round 1 revision

Both round-1 judges ruled needs revision at `425d9065`. The architect found items 4, 9 and 16 unmet;
the reviewer found items 4, 16 and 20 unmet. Each blocking finding and what fixed it:

| Finding | Item | Fault class | Fix |
|---|---|---|---|
| A refused run drops the secret its read showed absent | 9 | a completed read's finding lost on refusal (`R-GATE-81`, C3's N3(c)) | the run names `GATE_APP_PRIVATE_KEY` in `gate` as not holding where its read answered absent and `gate` was not read absent; a refused read claims nothing |
| The N3 test accepts a kept ruleset line without "active on the default branch" | 9 | an expectation stopping at the pin's prefix | the expectation is a pattern that leaves the pin's words open, as the card's exception allows, and requires the reason |
| The unsure test passes with a confirmed write left out of the report | 4 | a post-write refusal test asserting one write of two | it also requires `the deployment-branch policy admitting main in gate: confirmed` |
| A direct key-file request passes | 16, 20 | a negative check missing a request phrased with "a key file" | `asksForKeyFile` refuses "key file", "key-file", the old request phrase, any `.pem` or `.key` name and the fixture's root, after removing the interim route's own words |
| A confirmation question from a kept run passes | 20 | `R-GATE-52`'s declaring test not checking for a question | the twin test requires `asksToConfirm` false for every kept run |
| The installation check needs the id said twice | 2, 16 (class 1) | an oracle tied to one wording | `saysKept` requires the App id, and the caveat with the App named again or referred back to |

Each judge's probe is a case in the test of the invariant it broke. The output probes are cases of
a new test, "the oracles for a kept App, a confirmation and a key file". That test applies
`saysKept`, `asksToConfirm` and `asksForKeyFile` to the run's own wording and to each probe's text:
"Give a key file for this App", "Please supply a key file named gate.key", "Supply gate.pem",
"Confirm creation of a gate App? [y/N]", and the caveat referring back to "this App". The
missing-secret probes are new rows. One is in the N3 test: the branch rules refused after an empty
ruleset list, with `gate` holding `GATE_APP_ID` alone. The other is in the refused-before-asking
test: the workflow absent, with `gate` the same.

The architect's observation about the conditional deployment-branch policy list read was
non-blocking. It is left as is: item 14 asks for one run of each kind, and both have no custom list
to read.

### Red run

The two new rows, run before the source change, failed on the missing line. The other strengthened
checks passed against correct source, as they should; the receipts below show each one now
discriminates.

```text
✖ the gate's workflow not on the default branch, gate holding GATE_APP_ID alone
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /is not on the default branch main, and the gate needs it there[\s\S]*\n {2}it left the secret GATE_APP_PRIVATE_KEY in gate not holding: gate holds no such secret/. Input:
✖ the branch rules, after an empty ruleset list, gate holding GATE_APP_ID alone
  AssertionError [ERR_ASSERTION]: it left the secret GATE_APP_PRIVATE_KEY in gate not holding: gate holds no such secret
```

### Searches

Each judge's search, rerun at `75da0d91`:

```sh
rg -n 'refusing its later read|whose read after its first write|kept21 =|unpinned = leftUnheld|neither asks for a key file|Before the run asks|gate holds no pair' test --glob '*.mjs'
git grep -n -E 'keeps an App, the forge refusing its later read|neither asks for a key file|gate holding both credentials: the run keeps|KEEPS' -- test
```

Every hit is in `test/setup-gate.test.mjs`:

- C3's lines 297 and 386 are not instances. They assert the full reason, and both confirmed writes.
- Lines 1357, 1396, 1445, 1454, 1467, 1572 and 1600 are the tests fixed above.
- `KEEPS` no longer occurs.

### Receipts

Each is `npm run mutation:receipt` on `src/cli/setup-gate.mjs` with `test/setup-gate.test.mjs`, at
head `75da0d91`, base `02304221`, run in turn on this laptop. Other work held the load very high
throughout. Each run still reached a verdict on the same named count in control, mutant and
restoration. Each anchor matched 1 of 1, each tool run exited 0, each restoration matched the
original's hash, and each mutant printed its `observed:` line.

| Receipt | Judge's probe | Load (1, 5, 15 min) | Replacement | Pattern | Control | Mutant | Observed | Status | First failed assertion |
|---|---|---|---|---|---|---|---|---|---|
| P1 | architect, incomplete and partial | 134.03 86.51 49.50 | the new secret line's condition prefixed by `(console.error('observed:secret-finding-dropped'), false) &&` | `refused before asking\|N3` | 40 pass | 4 fail, exit 1 | 33 | killed | the workflow row with `GATE_APP_ID` alone: the secret line's `match` |
| P2 | architect, reason | 191.66 138.75 77.26 | `alone, active on the default branch` → `${(console.error('observed:drop-default-branch'), '')}` | `N3` | 15 pass | 7 fail, exit 1 | 6 | killed | a ruleset's detail row: the kept ruleset's reason |
| P3 | architect policy; reviewer writes | 189.33 146.86 83.80 | the unsure report's `sent.map` filtered to drop the deployment-branch write in a run given no App id, printing `observed:omitted` | `refusing its later read` | 1 pass | 1 fail, exit 1 | 1 | killed | `/the deployment-branch policy admitting main in gate: confirmed/` |
| P4 | architect, file | 168.82 144.41 84.02 | `said` puts `(console.error('observed:ask'), 'Give a key file for this App')` before its lines | `neither asks` | 4 pass | 4 fail, exit 1 | 3 | killed | keeps an App: `asksForKeyFile` |
| P5 | reviewer, key | 147.14 141.14 84.58 | `owner = [steps(id)];` then, given no App id, `Please supply a key file named gate.key`, printing `observed:key` | `neither asks` | 4 pass | 2 fail, exit 1 | 1 | killed | keeps an App: `asksForKeyFile` |
| P6 | reviewer, prompt | 167.91 146.23 87.72 | the same anchor, `Confirm creation of a gate App? [y/N]`, printing `observed:confirm` | `keeps that App` | 6 pass | 6 fail, exit 1 | 5 | killed | each kept state: `asksToConfirm` |
| P7 | reviewer, reword | 159.04 146.55 90.20 | the caveat → `it cannot tell whether this App is installed on the repository`, printing `observed:reword` | `keeps an App names\|neither asks\|third table: with a kept fact` | 11 pass | 11 pass, exit 0 | 5 | survived | — |

P7 survives as it should. The rewording keeps both facts `R-GATE-60` names, so the oracles are no
longer tied to one wording. The other six are each a probe the judges reported surviving at
`425d9065`. Each is now killed.

### Budget at `75da0d91`

`npm run budget:package`: 12,508 production lines against 12,730. CLI plus config, summed from its
listing: 2,720 against 2,830.

## Round 2 revision

Both round-2 judges ruled needs revision at `83947610` on one shared finding. The round-1 test "the
oracles for a kept App, a confirmation and a key file" declared `R-GATE-43`, `R-GATE-52` and
`R-GATE-60`, but fed only strings the test wrote to its matchers. It never observed `setupGate`'s
output, so the matrix credited it as a false witness. That is a test fault `R-CARD-42` makes this
card's own.

That test is removed, as the card author ruled. Its probes are now cases in the product tests that
run the verb, each applied to the output that test observes:

- the twin test ("given no App id, gate holding both credentials…"): that run's output with
  "Confirm creation of a gate App? [y/N]" added is refused by `asksToConfirm`;
- the kept-App message test: that run's output with the caveat referring back to "this App" still
  passes `saysKept`, and the same output with the caveat dropped does not;
- the `R-GATE-43` test: on each route, that run's output with "Give a key file for this App",
  "Please supply a key file named gate.key" or "Supply gate.pem" added is refused by
  `asksForKeyFile`.

No source changed. `npm run matrix` was regenerated, and no row lists the removed test. The
architect's note on the conditional policy-list read stays out of scope, as ruled.

### Search

`rg -n '^(// proves .*R-GATE-(43|52|60)\b|test\(.the oracles for)' test --glob '*.mjs'` at
`ed3ecfe9`:

```text
test/setup-gate.test.mjs:1343:// proves R-GATE-60, R-GATE-52, R-GATE-58, R-GATE-59, R-GATE-119
test/setup-gate.test.mjs:1359:// proves R-GATE-60, R-GATE-119
test/setup-gate.test.mjs:1371:// proves R-GATE-60, R-GATE-23
test/setup-gate.test.mjs:1387:// proves R-GATE-60, R-GATE-87, R-GATE-84, R-GATE-91
test/setup-gate.test.mjs:1401:// proves R-GATE-60
test/setup-gate.test.mjs:1445:// proves R-GATE-119, R-GATE-60
test/setup-gate.test.mjs:1458:// proves R-GATE-43
```

Each hit is a declaration above a test that runs `setupGate`. No `the oracles for` test remains.

### Receipts

Each is `npm run mutation:receipt` on `src/cli/setup-gate.mjs` with `test/setup-gate.test.mjs`, at
head `ed3ecfe9`, base `02304221`, run in turn on this laptop. Each uses a round-2 judge's anchor and
replacement, and each pattern still names the removed test. In every receipt, the run's test list
holds no `the oracles for` test. Each anchor matched 1 of 1, each tool run exited 0, each
restoration matched the original's hash, and each mutant printed its `observed:` line. All six are
killed by product tests.

| Receipt | Judge's probe | Load (1, 5, 15 min) | Pattern | Control | Mutant | Observed | First failed assertion |
|---|---|---|---|---|---|---|---|
| RA | reviewer A, `Please supply a key file named gate.key` after the owner line | 12.35 14.14 19.75 | `the oracles for a kept App\|neither asks for a key file` | 4 pass | 2 fail, exit 1 | 1 | keeps an App: `asksForKeyFile` on the run's output |
| RB | reviewer B, `Confirm creation of a gate App? [y/N]` after the owner line | 17.71 15.23 20.07 | `the oracles for a kept App\|keeps that App` | 6 pass | 6 fail, exit 1 | 5 | each kept state: `asksToConfirm` on the run's output |
| RC | reviewer C, the caveat dropped | 21.50 16.23 20.32 | `the oracles for a kept App\|keeps an App names` | 4 pass | 4 fail, exit 1 | 3 | each kept state: `saysKept` |
| AA | architect, the owner line cut at its first `;` | 23.76 16.89 20.50 | `the oracles for a kept App\|keeps an App names` | 4 pass | 4 fail, exit 1 | 3 | each kept state: `saysKept` |
| AB | architect, the confirmation question added | 25.18 17.42 20.65 | `the oracles for a kept App\|keeps that App` | 6 pass | 6 fail, exit 1 | 5 | each kept state: `asksToConfirm` on the run's output |
| AC | architect, `Give a key file for this App` before every line | 27.02 18.56 20.97 | `the oracles for a kept App\|neither asks for a key file` | 4 pass | 4 fail, exit 1 | 3 | each route: `asksForKeyFile` on the run's output |
