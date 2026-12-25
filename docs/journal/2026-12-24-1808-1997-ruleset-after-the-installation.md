ABOUTME: Card #1997 has a waiting run of `rigger setup-gate` write its ruleset only once it sees the gate App
installed. Records the choices, the tests changed, the evidence, the limits and each acceptance item.

# The ruleset written after the installation is seen

A run of `rigger setup-gate` that creates the gate App for a user's repository makes every other setting
hold, waits for the installation, and writes the ruleset last. Where it sees no installation it writes no
ruleset, and says how to finish. Every other run still sends the ruleset at once, and gives the same
instruction where GitHub answers 422.

Built against acceptance digest `39bd0607d078b54e32ee8bdbd63d259ad92dab2f3e2a9eebd516182be0204a9f`, 18
items, by `acceptanceDigest` in `src/workflow/marker.mjs` on the live card's body. The merge base is
`410989a1`. The code and its tests are at `383888ee`, `6ac16982`, `21412112` and
`36c3eb2a`, the last after the judges' first round.

## Choices

| Choice | Why, and what would reverse it |
|---|---|
| The stand-in's rule sits between a test's scripted answer and the fake `gh` | A test that scripts a 403, a lost answer or a second 422 still gets it. Any other write of a ruleset meets the rule |
| By default the simulated owner installs the App as the first read of its installation comes | It keeps a user's run in most tests as it was. A run that writes with no read finds the App not installed, and naming the page installs nothing |
| The line on an older ruleset reads the pins the default branch's rules gave the run, not the ruleset's own detail | Only a rule that applies there blocks a merge. A ruleset that is not active, or requires the check from no App, gets no line, and a test holds each |
| The verb drops the App's key as its wait ends, before it writes the ruleset | `ARCHITECTURE.md`, "Where each secret goes", says so, and the run now goes on after the wait |

## What the first round of judging found

Both judges read `cf8fa2af`, and each found one fault.

- **The key outlived the wait.** The verb cleared the key it used, but its list of requests still held GitHub's
  whole creation answer, key and all, as it wrote the ruleset. The list now keeps that answer's outcome alone.
  This entry had said that no test could observe the drop. One can: the test hands the verb the key as an
  object it holds only weakly, and asks after a garbage collection whether anything still holds it. It found
  the key held at each read, as it should be, and on `cf8fa2af` still held as the ruleset was sent. No other
  place in the verb keeps the answer.
- **Two cases lost their setup.** In "fourth table, the hour passing", two cases have the App installed while
  every read answers 404. Those scripted answers replaced the read that had the simulated owner install it, so
  it was installed nowhere. It is now installed as GitHub creates it, and the test asserts where it stands. No
  other scripted read stands in for an installation its test needs.

Each test failed first on `cf8fa2af`:

```text
a waiting run holds the App's key ..., "a creation", and its three other cases alike
    [ 'the ruleset',
    + true
    - false
fourth table, the hour passing ..., "on the configured repository alone"
    the premise: where the App is installed, whatever the reads answered
    + []
    - [ 'acme/widgets' ]
```

The two tests of the harness itself no longer claim a requirement, as acceptance item 2 has it.

## The test helpers changed

- **`saysNone`,** the check that a run gives no cause for seeing no installation (`R-GATE-116`), refuses
  "not installed" anywhere in the output. The card pins the instruction `if it is not installed there, then
  run rigger setup-gate again in this checkout`. That is a condition the owner checks, and claims nothing of
  the App. The check now takes that exact phrase, whole, off the end of the one line that tells the owner to
  install the App at its page. Every other check in it stands. `D33` rule 3.3 reaches it: tests that use it
  pass at the base and fail at the head unless it changes. The probe is committed, as "the check of what a
  wait saw takes only the condition the instruction ends in for no claim". Output that says the App is not
  installed, or gives a cause, still fails with the phrase present.
- **`listsWhatItSent`** finds the list by its header, in place of a fixed indent, and can take the last
  write's answer. It asks as much of each line as before.

## Tests whose expectation changed

"Row" is a row of the card's "Which expectations may move", and "the sentence" is the one under it.

| Test, by the start of its title | Covered by |
|---|---|
| first table: a repository a user owns, and one an organization owns | Row 6: the test installs the organization's App, and the run still exits 0 |
| a run ending after each write of a credential | Row 7: the App is installed by the later run |
| the states ARCHITECTURE.md places and no live row names | The sentence: the test installs the App |
| a creating run on a user's repository whose settings hold, the App shown installed five minutes in | Row 2 |
| the clock moved five minutes between the last setting's answer and the line naming the page | Row 1 |
| the schedule of a wait's reads | Row 2 |
| the clock set back between two reads | Row 2 |
| the clock set back 2 hours while a read is unanswered | Row 2 |
| the clock set forward between two reads | Row 2 |
| a read of the installation GitHub refuses, or leaves unanswered | The sentence: the new order. The ruleset's change is no longer among the writes before the wait |
| fourth table, the hour passing with no installation seen | Rows 3, 4 and 7 |
| fourth table, a fault in the wait | Rows 4 and 7 |
| fourth table, each run that is not a waiting run | Row 6 for its organization's cases. Row 5: its two cases of the ruleset refused and unanswered are now an organization's, as a user's run waits first |
| each states row that exits 0 and a creating run can meet | Row 4 |
| the key GitHub's answer carried, whatever way the wait ends | Row 3 |
| a creating run on an organization's repository that exits 0, followed by the App's installation | Row 6 |
| the canary key of the creation answer reaches the settings-write side's writeKey once | The sentence: the test installs the App |
| `test/cli.test.mjs`: --help describes setup-gate in the words of the README's comment | The sentence: the help's ending |

"fourth table, the installation seen" changed only in how it tells the stand-in where the App is installed.
Declarations of a withdrawn id moved to its replacement throughout.

**What must not move, and a test that still asserts each:**

| Expectation | Test |
|---|---|
| Every other setting before the ruleset (`R-GATE-20`) | "a plan or token refusing a write with 403", and the first-run test's last write before the wait |
| The credentials' order, and no pair naming two Apps (`R-GATE-53`) | "the run's order", step 7, and "a run ending after each write of a credential" |
| The page named before the first read (`R-GATE-113`) | "a creating run on a user's repository whose settings hold" |
| The hour, the spacing, 360 reads and the clocks (`R-GATE-114`) | "the schedule of a wait's reads" and the five tests that move the clock |
| One request at a time (`R-GATE-83`) | "while a write awaits its answer" and "the run's order", step 5 |
| Nothing after an unsure stop (`R-GATE-84`) | "a read of the installation GitHub refuses, or leaves unanswered" |
| Only a waiting run reads the installation (`R-GATE-117`) | "fourth table, each run that is not a waiting run" |

## The failing test first

The stricter stand-in and the first-run test came first, with `src/` untouched. Of 489 tests and subtests,
353 passed and 136 failed. All four cases of the first-run test failed. `proof:diff` ran the same test again,
as it stands at `21412112`, on `src/` as at the merge base. Its case "PUBLIC, creating the ruleset" failed
there with this, cut to the lines that matter:

```text
AssertionError: the run named no page to install the App at
rigger setup-gate: the gate's settings do not all hold on acme/widgets
  the Actions event policy "rigger gate events": confirmed
  the ruleset "rigger gate" requiring rigger/gate on the default branch: refused, 422: gh: Validation Failed (HTTP 422)
```

That is the fault: GitHub's 422 ends the run before it asks for the installation or waits.

The change to `src/cli/setup-gate.mjs` was then made in one step, not one acceptance item at a time. The
mutations below, not the order of work, show that the later tests discriminate.

## Mutations

Each was made alone in `src/cli/setup-gate.mjs` by `npm run mutation:receipt`, at `21412112`. A receipt ran
the new tests and "fourth table, a fault in the wait": 40 tests and subtests, all passing without the
mutation. `21412112` differs from `6ac16982`, where the full suite ran, only in the text of one failure
message.

| Change | Failing of 40 | The first failure |
|---|---|---|
| M1. The ruleset written before the wait | 24 | the first-run test |
| M2. The ruleset written after the hour passes with no installation seen | 5 | a wait that ends with no installation seen, "the hour passing, no ruleset" |
| M3. The unsure stop's added lines removed | 9 | the same test, "a read refused, no ruleset" |
| M4. The 422 lines given for a 403 | 3 | the ruleset's own write refused with 403, "a waiting run" |
| M5. The line before the wait removed | 3 | fourth table, a fault in the wait, "at read 1" |
| M6. The line on an older ruleset removed | 8 | a wait that ends with no installation seen, "the hour passing, an older ruleset requiring it from another App" |
| M7. The page listing the owner's Apps removed | 21 | the same test, in its later run |
| M8. "It saw the App installed" left out after a refused ruleset | 5 | a waiting run whose ruleset GitHub refuses with 422, "a creation" |
| S1. The report's lines indented by one more space, which breaks nothing | 0, survived | none, over the eight new tests of that head |

The assertions, quoted:

```text
M1  the ruleset was not the one request after the read that shows the App
    + []
    - [ 'forge POST rulesets' ]
M2  Expected values to be strictly deep-equal:
    + [ 'POST rulesets' ]
    - []
M3  wrote no ruleset requiring rigger/gate
    rigger setup-gate: stopped unsure: the read of the App's installation on acme/widgets failed: ...
    0 !== 1
M4  The input was expected to not match the regular expression /can refuse this ruleset|GitHub lists the Apps/
    the ruleset "rigger gate" requiring rigger/gate on the default branch: refused, 403: ...
    GitHub can refuse this ruleset where the App 5000001 is not installed on acme/widgets: ...
```

M4's failing case refuses the ruleset's own write: every earlier setting reads "confirmed" in its output.

These were taken at `36c3eb2a`, each running only the test it names. R1, R2, R3 and S2 change
`src/cli/setup-gate.mjs`. D1 and D2 change `test/setup-gate.test.mjs`.

| Change | Result | The test |
|---|---|---|
| R1. The key the wait used not cleared | all 4 cases fail | a waiting run holds the App's key |
| R2. The whole creation answer kept in the list of requests | all 4 cases fail | the same |
| R3. The ruleset written after the hour passes with no installation seen | all 4 cases fail | fourth table, the hour passing |
| S2. The report's lines indented by one more space, which breaks nothing | all pass | both of those |
| D1. `uninstalledPin` refuses nothing | both cases fail | the stand-in refuses with 422 |
| D2. `saysNone` no longer rejects a claim that the App is not installed | fails | the check of what a wait saw |

```text
D1  a creation: Expected values to be strictly deep-equal:
    +   outcome: 'confirmed',
    -   outcome: 'refused',
    -   reason: 'gh: Validation Failed (HTTP 422)',
    -   status: 422
D2  the App gate-app-1 is not installed there
```

## What each new test catches

| Test, by the start of its title | The defect it catches |
|---|---|
| a first run on a user's repository | The ruleset sent before the installation is seen (M1) |
| the check of what a wait saw takes only the condition | An exception in `saysNone` wide enough to let a claim or a cause through. It reads only the helper, never `src/` (D2) |
| the stand-in refuses with 422 | A stand-in that accepts a ruleset GitHub refuses, or takes naming the page for installing (D1) |
| a wait that ends with no installation seen | A ruleset sent with nothing seen, or an owner left without the way to finish (M2, M3, M6) |
| a waiting run whose ruleset GitHub refuses with 422 | A second send, or a refusal that hides that the App was seen (M8) |
| a waiting run whose ruleset write stays unconfirmed | A request sent after an unsure stop. M1 also fails it |
| each run that does not wait | A run that waits or reads where it must not, or a refusal with no instruction (M6, M7) |
| the ruleset's own write refused with 403 | The 422 instruction given for another refusal (M4) |
| a waiting run holds the App's key while it waits | The key kept past the wait, by any reference the verb holds (R1, R2) |

`npm run proof:diff` at `36c3eb2a` gives 530 tests and subtests: 132 prove, failing at the base and passing at
the head, and 373 pass at both. The other 25 are parents, which it gives no verdict because only their
subtests failed. Eight of the nine new tests are such parents. The ninth, the `saysNone` check, passes at
both, because it reads only the test file's own helper.

## Checks

| Check | Result |
|---|---|
| `npm test` at the merge base `410989a1` | exit 0: 8,466 tests, 8,464 pass, 0 fail, 2 to-do |
| `npm test` at `36c3eb2a` | exit 0: 8,512 tests, 8,510 pass, 0 fail, 2 to-do |
| `npm run test:host` at `36c3eb2a`, on `config-pin-readers`, `package` and `build-test-matrix-host`, on macOS | exit 0: 65 tests, 65 pass |
| `npm run budget:package` | 13,306 production lines of 13,980, up 10 from 13,296 |
| `npm run preflight -- 1997` | `matrix`, `spec-style`, `paths`, `added-timer`, `lands-in` and the retired ids pass |

The host files are the ones that run this verb, pack what ships, or build the matrix. The rest of the host tier
has not run on this change: CI skips its full host job on a pull request.

## Limits

Brought in by this change:

- The ruleset's body, and the line on an older ruleset, come from reads made before the wait. An edit someone
  makes to Rigger's own ruleset during the wait, up to an hour, can be overwritten by the repair that follows.
- One refused or unanswered read of the installation now ends a run with no ruleset written. So does a signal
  in the wait. The run says before the wait that the ruleset is not written, and a later run finishes.
- If GitHub's check of the ruleset lagged behind its answer on the installation, the run would get a 422 after
  seeing the App. It does not send the ruleset again. It says how to finish, and a later run does.

Not brought in by it:

- That GitHub refuses the ruleset for want of the installation is inferred from one live session. No request
  went to GitHub for this card. [#1949](https://github.com/williacj/rigger/issues/1949) holds the live proof.
- An organization's first run probably meets the same refusal and needs a second run. It now says so.
- "Run again" works only in the checkout that recorded the App.
- Where a run dies after GitHub makes the ruleset and before the checkout records it, a later run refuses to
  touch the ruleset it does not know.

## The acceptance, item by item

| Item | Where it is met |
|---|---|
| 1. The requirement rows | `docs/spec/requirements/` and `docs/spec/requirements-retired.md` |
| 2. A test claims each of `R-GATE-126` to `R-GATE-131`, and the two harness diagnostics claim none | The `// proves` lines, listed in `docs/derived/test-matrix.md` |
| 3. `ARCHITECTURE.md` | Two paragraphs and the row under "What would reverse"; no citation of `R-GATE-119` |
| 4. `README.md` and the help | The `setup-gate` line of each |
| 5. The stand-in's 422 | "the stand-in refuses with 422" |
| 6. The first run | "a first run on a user's repository" |
| 7. The hour passing, and the older ruleset's line | "a wait that ends with no installation seen", and the two tests of a 422 for the change of a ruleset |
| 8. A refused or unanswered read | "a wait that ends with no installation seen" |
| 9. A fault in the wait | "fourth table, a fault in the wait" |
| 10. The later run after each ending | `keptLater`, called in "a wait that ends with no installation seen", "fourth table, the hour passing" and "fourth table, a fault in the wait" |
| 11. A 422 after the App was seen | "a waiting run whose ruleset GitHub refuses with 422" |
| 12. The ruleset unconfirmed | "a waiting run whose ruleset write stays unconfirmed" |
| 13. The three runs that do not wait | "each run that does not wait" |
| 14. The pinned phrase | "a wait that ends with no installation seen", and the tests of a 422 |
| 15. The 403 | "the ruleset's own write refused with 403" |
| 16. What must not move, and each moved test | The two tables above |
| 17. The first-run test failing at the base | "The failing test first" |
| 18. The mutations | M1 to M4, and D1 and D2 for the two harness diagnostics |
