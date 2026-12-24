ABOUTME: Card #1798 (C7) has `rigger setup-gate` wait for the owner to install the gate App it created,
and check it. Records the choices, the tests changed, the evidence and each acceptance item.

# Waiting for the gate App's installation, built

A run that created the gate App for a user's repository, and whose settings hold, now names the page
where the owner installs the App. It then reads the installation every 10 seconds for up to an hour.
It exits 0 only where a read shows the App installed on the configured repository. Every other run
neither waits nor checks, as before.

Built and judged against acceptance digest
`830ad279432269f27d632344785551933adf16d0a81cefe16dc5543073829b86`, 11 items
(1798#issuecomment-8018244352). `acceptanceDigest` in `src/workflow/marker.mjs`, run on the live card's
body, gave that digest before the final runs. The merge base is `16f785ff`.

## Choices

| Choice | Why, and what would reverse it |
|---|---|
| The clock is read again after every pause, before any read is considered | A host that slept wakes with the hour gone. W13 |
| The last pause is cut to what is left of the hour | The wait ends at the hour, and not up to 10 seconds past it (`R-GATE-114`) |
| The line naming the page is said as the wait begins, and is not repeated in the report | `R-GATE-113` places it before the wait. By the report, the hour is over or the App is installed |
| An event the sink refuses on several reads is named once | A sink that stays broken would otherwise give the same line up to 360 times |
| A creating run whose write was refused keeps "it did not check whether the App is installed" | `R-GATE-118` |
| The unsure stop's first line names the read of the installation and the failure the App side built, which holds `curl`'s exit and GitHub's status alone | `R-GATE-84`; `ARCHITECTURE.md`, "Where each secret goes" |

## Existing tests this card changed

Each is one the acceptance names under "C6b's interim outcome goes" (`D33` rule 3.1), or a helper such a
test loads.

- **"until C7: a creating run on a user's repository..."** declared no requirement. It checked C6b's
  interim outcome: the page named, "did not check" said, a non-zero exit. That outcome no longer
  exists. The test "a creating run on a user's repository whose settings hold, the App shown installed
  five minutes in" replaces it. It keeps the check that every setting holds and the page is named.
- **"first table: a repository a user owns, and one an organization owns..."**, the user's half. The
  stand-in shows the App installed, so the run says it saw it and exits 0. Its title and one comment say
  so. Every other fact is still checked, and every `// proves` id stays.
- **"first table: gate holding neither credential, one of them alone..."**. The same change, and one
  comment. Each case creates an App on a user's repository and makes every setting hold.
- **The rows of `ROWS` those two tests read.** `WAITS_AND_SEES` is `CREATES` with "says it did not check"
  replaced by "says it saw the App installed", "never says it did not check" and "exits 0". The facts "the
  App remains" and "a later run keeps it" are `R-GATE-86`'s, for a run that exits non-zero. The tests of
  the hour passing now check them.
- **`standIn`** gains an answer to a read of the installation. No answer it gave before changes.

In `test/network-boundary.test.mjs`, only the `line` of ten `REVIEWED_SITES` entries for
`src/cli/setup-gate.mjs` changes.

## Red runs

Each was read before the code that answers it.

1. The first test of a waiting run failed at the merge base's verb on `it saw the App gate-app-1
   installed on acme/widgets`: the report held "it did not check whether the App is installed".
2. With one read and no wait, the whole file ran 359 tests and 7 failed. They were the two tests the
   card names, with their subtests: "says it did not check whether the App is installed" no longer held.
3. The tests of the wait, against that single read: 419 tests, 42 failed.
4. With the wait built, 7 still failed, and the fault was the tests'. The world's `pause` moves its own
   clock on, so the run spent its hour before the test moved the clock. `started` now gives the run a
   `pause` that holds a timer until the test moves the clock.
5. The help test failed at C6b's help line, on "wait for you to install it ...".

The tests of the wait were written together, against the single read of step 2, and not one at a time.

## Deterministic verification

`npm test` at `0b13d184`, the commit holding every source and test change, through
`tools/coordinator/suite-slot.sh` on 2026-12-24 (UTC), exited 0:

```text
tests 8139
pass 8137
fail 0
cancelled 0
skipped 0
todo 2
```

The commit after it changes this entry alone. An earlier run at `82e1bfb0`, before the key's test was
widened, also exited 0.

## Receipts

`npm run mutation:receipt` at `82e1bfb0`, base `16f785ff`, `--timeout 300`, one at a time through
`tools/coordinator/suite-slot.sh`. Each anchor was found once, and each file was restored to its preimage
hash. "Tests" counts named tests and subtests, in the control and in the mutant.

Since `82e1bfb0`, `src/` has not changed, and in `test/` only the key's test and its helpers have. The
receipts of that test are X1 to X16, run at `0b13d184` ("The App's key, by ending and dependency"). K1 is
of the test they replace.

| Receipt | Mutation | Status | Tests | Failed on an assertion | First failing test, and its assertion |
|---|---|---|---|---|---|
| E1 | the wait ends 30 seconds early | killed | 1, 1 | 1 of 1 | the clock moved five minutes between the last setting's answer and the line nami…: the wait ended before its hour |
| E2 | the wait ends 1 millisecond early | killed | 1, 1 | 1 of 1 | the clock moved five minutes between the last setting's answer and the line nami…: the wait ended before its hour |
| E3 | the wait ends 1 millisecond late | killed | 1, 1 | 1 of 1 | the clock moved five minutes between the last setting's answer and the line nami…: the wait outlasted its hour |
| E4 | the hour and the first read begin as the settings hold, before the page is named | killed | 2, 2 | 2 of 2 | a creating run on a user's repository whose settings hold, the App shown install…: the page was not named before the first read |
| E5 | the clock is not read again on waking | killed | 5, 5 | 4 of 4 | an hour past the hour: a read started once the host woke 2 !== 1 |
| E6 | a read may start in the last 10 seconds | killed | 10, 10 | 3 of 3 | the first answer after 5 seconds: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 15000, 25000, 35000, ... 3585000, + 3595000 ] |
| E7 | no read starts exactly 10 seconds before the hour | killed | 5, 5 | 1 of 1 | every answer none, at once: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 3580000, - 3590000 ] |
| E8 | 11 seconds between reads | killed | 5, 5 | 4 of 4 | every answer none, at once: Expected values to be strictly deep-equal: + actual - expected [ 0, + 11000, + 22000, + 33000, + 44000, + 55000, + 66000, + 77000, + 88000, + 99000, - 10000, - 20000, - 3… |
| E9 | reads stop after five minutes, the run idling to the hour | killed | 5, 5 | 4 of 4 | every answer none, at once: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 290000, - 300000, - 310000, - 320000, - 330000, - 340000, -… |
| E10 | one more read after one shows the App | killed | 6, 6 | 1 of 1 | the 31st read showing the App: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 300000, + 300000 ] |
| E11 | a read not bounded by the hour | killed | 11, 11 | 3 of 3 | the hour passing, the command then returning a 200 naming the App: the last read was not bounded by the hour 60000 !== 10000 |
| O1 | a refused read passed over | killed | 11, 11 | 10 of 10 | a 403: Expected values to be strictly equal: 3600000 !== 0 |
| O2 | a 404 taken as a refused read | killed | 1, 1 | 1 of 1 | a wait whose first read GitHub answers 404 and whose next shows the App installe…: Expected values to be strictly deep-equal: + actual - expected [ 0, - 10000 ] |
| O3 | exits 0 at the hour | killed | 5, 5 | 4 of 4 | on the configured repository alone: the output, checked: …/gate on the default branch it saw no installation of the App gate-app-1 on acme/widgets the App remains on GitHub, and a later run given no App id … |
| O4 | exits 0 because it saw the App, whatever another row has | killed | 6, 6 | 3 of 3 | an event of a read answered 404, twice, then of one showing the App: the output, checked: …f the read of the App's installation it saw the App gate-app-1 installed on acme/widgets the App remains on GitHub, and a later run given no App id … |
| O5 | exits 0 on a private repository because its settings hold | killed | 6, 6 | 2 of 2 | a private repository: the output, checked: …/gate on the default branch it saw no installation of the App gate-app-1 on acme/widgets the App remains on GitHub, and a later run given no App id … |
| O6 | says the App is installed there alone | killed | 5, 5 | 5 of 5 | on the configured repository alone: the output, checked: …ger/gate on the default branch it saw the App gate-app-1 installed on acme/widgets alone the App remains on GitHub, and a later run given no App id … |
| O7 | gives a cause for seeing none | killed | 16, 16 | 13 of 13 | a 403: the output, checked: …ate" requiring rigger/gate on the default branch: confirmed it saw no installation of the App gate-app-1 on acme/widgets, because the owner did not … |
| O8 | an unsure stop does not say it saw none | killed | 11, 11 | 9 of 9 | a 403: the output, checked: …ate: confirmed the Actions event policy "rigger gate events": confirmed the ruleset "rigger gate" requiring rigger/gate on the default branch: confi… |
| O9 | a waiting run still says it did not check | killed | 1, 1 | 1 of 1 | a creating run on a user's repository whose settings hold, the App shown install…: The input was expected to not match the regular expression /did not check/. Input: "rigger setup-gate: earlier Apps may exist on GitHub: Apps GitHub created under acme fr… |
| O10 | says a later run does not keep the App | killed | 5, 5 | 4 of 4 | on the configured repository alone: The input did not match the regular expression /\blater run given no App id keeps it\b/. Input: "rigger setup-gate: made the gate's settings hold on acme/widgets\n" + ' w… |
| O11 | reads the installation on another repository | killed | 5, 5 | 1 of 1 | on another alone: Expected values to be strictly equal: 0 !== 3600000 |
| O12 | the page named without the configured repository alone | killed | 1, 1 | 1 of 1 | a creating run on a user's repository whose settings hold, the App shown install…: the run named no page to install the App at rigger setup-gate: earlier Apps may exist on GitHub: Apps GitHub created under acme from an earlier run's request for acme/wid… |
| L1 | the unsure list leaves out the request to create the App | killed | 11, 11 | 10 of 10 | a 403: the output, checked: …ed the ruleset "rigger gate" requiring rigger/gate on the default branch: confirmed it saw no installation of the App gate-app-1 on acme/widgets 6 !… |
| L2 | the unsure list names each write twice | killed | 11, 11 | 10 of 10 | a 403: the output, checked: …d the ruleset "rigger gate" requiring rigger/gate on the default branch: confirmed it saw no installation of the App gate-app-1 on acme/widgets 13 !… |
| L3 | the unsure list names a removal as no removal | killed | 11, 11 | 1 of 1 | after a removal and a change of a ruleset and an event policy: the deployment-branch policy for the tag main from gate: confirmed /^the removal of the deployment-branch policy for the tag main from gate\b/ |
| W1 | exits after its last write | killed | 1, 1 | 1 of 1 | a creating run on a user's repository whose settings hold, the App shown install…: the run named no page to install the App at rigger setup-gate: earlier Apps may exist on GitHub: Apps GitHub created under acme from an earlier run's request for acme/wid… |
| W2 | waits whoever owns the repository | killed | 11, 11 | 2 of 2 | on an organization's repository: the run read the installation + actual - expected + [ + { + at: 0, + repository: 'acme/widgets', + timeout: 60000 + } + ] - [] |
| W3 | waits with a setting refused | killed | 11, 11 | 1 of 1 | the ruleset's creation refused: the run read the installation + actual - expected + [ + { + at: 0, + repository: 'acme/widgets', + timeout: 60000 + } + ] - [] |
| W4 | a kept App waited on, with no read | killed | 11, 11 | 1 of 1 | keeping an App: the run waited |
| W5 | a run given an App id reads the installation once with the key file | killed | 11, 11 | 1 of 1 | given an App id and key file: the run read the installation + actual - expected + [ + { + at: 0, + repository: 'acme/widgets', + timeout: 60000 + } + ] - [] |
| W6 | an installation read after an unanswered write | killed | 11, 11 | 1 of 1 | the last write carried out and never answered: the run read the installation + actual - expected + [ + { + at: 0, + repository: 'acme/widgets', + timeout: 60000 + } + ] - [] |
| W7 | a run that does not wait names the page and not that it did not check | killed | 11, 11 | 4 of 4 | on an organization's repository: the output, checked: … gate-app-1 on acme/widgets alone, at https://github.com/apps/gate-app-1/installations/new the App remains on GitHub, and a later run given no App i… |
| F1 | a fault in the wait reported as an unsure stop | killed | 3, 3 | 2 of 2 | at read 1: The input did not match the regular expression /fixture fault/. Input: 'no fault' |
| F2 | a fault in the wait changes a credential | killed | 3, 3 | 2 of 2 | at read 1: Expected values to be strictly deep-equal: + actual - expected { + GATE_APP_ID: '0' - GATE_APP_ID: '5000001' } |
| S1 | a refused event of a read not named | killed | 6, 6 | 3 of 3 | an event of a read answered 404, twice, then of one showing the App: the output, checked: …ng rigger/gate on the default branch it saw the App gate-app-1 installed on acme/widgets the App remains on GitHub, and a later run given no App id … |
| S2 | the same refused event named once for each read | killed | 6, 6 | 1 of 1 | an event of a read answered 404, twice, then of one showing the App: the output, checked: … of the App's installation it saw the App gate-app-1 installed on acme/widgets the App remains on GitHub, and a later run given no App id keeps it 3… |
| K1 | the key printed with the page | killed | 1, 1 | 1 of 1 | the key GitHub's answer carried, in a waiting run: the verb hands it whole to th…: Expected values to be strictly deep-equal: + actual - expected [ 'writes.writeKey', + 'say', 'app.installed', 'app.installed', 'app.installed' ] |
| H1 | the help text without the wait | killed | 1, 1 | 1 of 1 | --help describes setup-gate in the words of the README's comment beside setup-ga…: Expected values to be strictly equal: + actual - expected + "create the gate App once you confirm it in the browser, or take the one you name; write the gate's environmen… |
| N1 | NEUTRAL: the words of the line that says how long it waits | survived | 61, 61 | 0 of 0 | none |
| N2 | NEUTRAL: another verb's help text | survived | 1, 1 | 0 of 0 | none |
| O13 | a waiting run still says it did not check, by the two rewritten tests | killed | 8, 8 | 5 of 5 | gate absent: first table: gate holding one credential alone, or GATE_APP_ID not as decimal digits: never says it did not check whether the App is installed: The input was expected to … |
| N3 | NEUTRAL: the words of N1, by the two rewritten tests | survived | 8, 8 | 0 of 0 | none |

### The ends of the wait

- **Its start:** E4.
- **The hour:** E1, E2 and E3.
- **The installation seen:** E10.
- **A refused read:** O1, and E11 for a read still unanswered at the hour.
- **A fault:** F1 and F2.
- **A host that slept:** E5 and E6.

### The neutral receipts

- **N1** changes the words that say how long the run waits. No requirement and no item fixes them, and
  every added test of the wait reads the output holding them. It survived.
- **N2** changes the help text of `setup-board`, which the help output also holds. It survived.
- **N3** makes N1's change against the two rewritten tests, one of which has a new title. It survived.
- **N4** makes N1's change at `0b13d184`, against every added or rewritten test of the verb, the widened
  key's test among them: 78 tests in the control and in the mutant. It survived. `test/setup-gate.test.mjs`
  at that commit is the head's.

## The App's key, by ending and dependency

An independent attack on this change at `f24eb6cb` found the test of W7 too narrow. It watched some of the
dependencies, and the one ending where the App is seen. Four edits to the verb leaked the key and passed.
They are X1 to X4 below. The verb itself leaked nothing, and `src/` is unchanged.

The test now runs each ending below with every dependency a test may replace watched. A call counts when any
line of the key's body is in its arguments. What a dependency answers is watched too: a side's methods, the
receiver's, the sink's emitters and the host's clock.

| Ending | App side | writes | reads, receive, open, kept, say, record, sink, emitter, host, the host's clock | Output |
|---|---|---|---|---|
| the installation seen | 3 of 3 reads | 1 | 0 each | none |
| the hour passing | 360 of 360 | 1 | 0 each | none |
| a read refused | 2 of 2 | 1 | 0 each | none |
| a read whose command failed, with no status | 1 of 1 | 1 | 0 each | none |
| a read whose command never started | 1 of 1 | 1 | 0 each | none |
| a read unanswered at its deadline | 1 of 1 | 1 | 0 each | none |
| an event of a read unrecorded, the installation then seen | 2 of 2 | 1 | 0 each | none |
| an event of a refused read unrecorded | 1 of 1 | 1 | 0 each | none |
| a fault | 2 of 2 | 1 | 0 each | none |

"Output" is every line said, the report and exit status the run returns, and what a fault carries out. The
test also asserts that the run used every dependency, that each key handed over is the whole key, and that
the ending is the one named.

Cells that cannot occur:

- **A returned report, for a fault.** The run returns nothing, so what it throws is read instead. The other
  eight endings throw nothing.
- **A pause, where the first read ends the wait.** Those four endings never reach the clock's `pause`, so X2
  changes nothing in them. Their other calls to the clock are still watched.
- **A line saying it saw the App where it did not, and the reverse.** So X4 and X5 each fail only the endings
  that print their line.
- **A call to `receive`, `open`, `kept`, `record` or the host's process table during the wait.** The verb
  makes those before the wait alone. They are still counted in every ending, and X11 to X13, X15 and X16
  show a call added at the wait being caught.

The receipts are of `src/cli/setup-gate.mjs` at `0b13d184`, base `16f785ff`, `--timeout 300`, through the
suite slot. Each anchor was found once. The control and the mutant each ran 10 tests: the nine endings and
their parent. Every failing ending failed on an assertion. X1 to X4 are the attack's edits.

| Receipt | Where it leaks | Mutation | Status | Endings that failed |
|---|---|---|---|---|
| X1 | emitter | an event carrying the key, as the wait begins | killed | 9, every ending |
| X2 | the host's clock | the key as a second argument of each pause | killed | 5: seen, the hour, a read refused, unrecorded then seen, a fault |
| X3 | output | a line of the key after the failure in the unsure stop | killed | 5, every unsure stop |
| X4 | output | a line of the key after "it saw no installation" | killed | 6: the hour and every unsure stop |
| X5 | output | a line of the key after "it saw the App" | killed | 2: both endings that saw it |
| X6 | output | the key on the fault the run throws | killed | 1: a fault |
| X7 | say | a middle line of the key in the line naming the page | killed | 9, every ending |
| X8 | reads | the key handed to a settings read | killed | 9, every ending |
| X9 | writes | the key written a second time | killed | 9, every ending |
| X10 | App side | the key handed over apart from a read | killed | 9, every ending |
| X11 | receive | the key handed to the receiver | killed | 9, every ending |
| X12 | open | the key handed to the opener | killed | 9, every ending |
| X13 | kept | the key handed to the reader of L5's events | killed | 9, every ending |
| X14 | sink | the key handed to the sink with a request for an emitter | killed | 9, every ending |
| X15 | host | the key as an argument of a process call at each read | killed | 9, every ending |
| X16 | record | the key handed to L5's writer at each read | killed | 9, every ending |

## What each added test catches

| Test, by its opening words | The defect it catches | Receipts |
|---|---|---|
| a creating run on a user's repository ... shown installed five minutes in | the run ends after its last write, or names the page without the repository | W1, O9, O12, E10 |
| the clock moved five minutes | an hour begun before the page is named, or ended early or late | E1, E2, E3, E4 |
| the schedule of a wait's reads | reads at the wrong times, none after some minutes, or one after the App is seen | E7, E8, E9, E10 |
| the clock found past the hour | a read started after the host slept past the hour | E5, E6 |
| a read of the installation GitHub refuses | a refusal passed over, a late answer taken, or an unsure list that is wrong | O1, O8, E11, L1, L2, L3 |
| a wait whose first read GitHub answers 404 | a 404 taken as a refused read | O2 |
| fourth table, the installation seen | the output claims something of other repositories | O6 |
| fourth table, the hour passing | exit 0 with nothing seen, a cause given, or a later run said not to keep the App | O3, O7, O10, O11 |
| fourth table, a fault in the wait | a fault reported as an outcome, or a credential changed on the way out | F1, F2 |
| fourth table, each run that is not a waiting run | a wait or a read in a run that should do neither | W2 to W7 |
| a waiting run whose sink refuses an event | exit 0 because the App was seen, or an unrecorded event unnamed | O4, S1, S2 |
| each states row that exits 0 | exit 0 on a private repository because its settings hold | O5 |
| the key GitHub's answer carried, whatever way the wait ends | any line of the key handed to a dependency that should not hold it, or in the output, in any ending | X1 to X16 |
| first table: a repository a user owns; first table: gate holding neither credential (rewritten) | a waiting run that also says it did not check | O13 |
| `--help` describes setup-gate | the README and `--help` saying different things of the wait | H1 |

## `proof:diff`

`npm run proof:diff` against `16f785ff`: `test/setup-gate.test.mjs` at `0b13d184`, and `test/cli.test.mjs`,
unchanged since, at `82e1bfb0`. Both head runs passed.

| File | Proves | No verdict at the base | Passes at the base |
|---|---|---|---|
| `test/setup-gate.test.mjs`, 428 tests | 56 | 10 | 362 |
| `test/cli.test.mjs`, 11 tests | 1 | 0 | 10 |

- **The 10 with no verdict** are parent tests whose only failures at the base are their subtests'. Each of
  those subtests that fails at the base reads "proves".
- **One added test passes at the base:** "fourth table, each run that is not a waiting run". C6b's verb
  never waits, so it already does what those rows give. What it adds is that a waiting verb still does
  not wait there. Receipts W2 to W7 show it failing where the verb does.

## Host verification

`npm run test:host -- test/package.test.mjs test/init.test.mjs test/config-pin-readers.test.mjs` at
`82e1bfb0`, on macOS on 2026-12-24 (UTC), exited 0: 180 tests, 180 passed. `test/package.test.mjs` packs
and installs Rigger, and reads `README.md` and `src/cli/verbs.mjs`, which this card changes. No other host
file was run here. No host test runs the wait. Since that commit only `test/setup-gate.test.mjs` and the
generated matrix have changed, and none of the three files reads either.

## Budget

`npm run budget:package` at `82e1bfb0`, summed by directory: `src/cli/` and `src/config/` hold 3,010
lines against the row of 3,130, and the package 13,163 against 13,980. The card adds 24 counted lines.
Its estimate was 50.

## Acceptance, item by item

| Item | Evidence |
|---|---|
| Fourth table, each in-scope row but the excepted one | The three "seen" rows: "fourth table, the installation seen". The four "hour passing" rows: "fourth table, the hour passing". The refused read, not seen: "a read of the installation GitHub refuses". The fault or signal: "fourth table, a fault in the wait". The four rows that do not wait: "fourth table, each run that is not a waiting run", which also asserts that the stand-in's record holds no installation read |
| First journal table | See the next table |
| Second journal table, but "a refused read, seen" | The same tests as the first item. Later runs: `keptLater`. The failing runs: O4 and O6; O3 and O10; O11; O1 and E11; F2; W3; W2; W4; W5 |
| W1 to W13 | See the table after it |
| `README.md` | `git diff 16f785ff -- README.md` changes two lines, each to the card's pinned text, copied from the live body by script |
| `rigger --help` | "`--help` describes setup-gate", which runs the command and holds its line to the README's comment. The text in `VERBS` was copied from the card's pinned text by script. H1 |
| Claims | `R-GATE-108` to `R-GATE-119` are each declared above an added or rewritten test. `docs/derived/test-matrix.md` marks none of `R-GATE-108` to `R-GATE-118` as a gap. `npm run matrix:check` passes |
| `test/network-boundary.test.mjs` | Only `line` values of `src/cli/setup-gate.mjs` entries change |
| `git diff` under `test/` | See "Existing tests this card changed" |
| Lands in | `git diff --stat 16f785ff` names `README.md`, `docs/derived/test-matrix.md`, `src/cli/setup-gate.mjs`, `src/cli/verbs.mjs`, `test/cli.test.mjs`, `test/network-boundary.test.mjs`, `test/setup-gate.test.mjs` and this entry |
| `npm test` exits 0 | See "Deterministic verification" |

The first journal table's rows, each with the receipt for the failing run the row names:

| Row | Test | Receipt |
|---|---|---|
| `R-GATE-106`, rows that exit 0 | each states row that exits 0 | O5 |
| `R-GATE-106`, the 404 | a wait whose first read GitHub answers 404 | O2 |
| `R-GATE-108` | shown installed five minutes in | W1 |
| `R-GATE-109` | each run that is not a waiting run, keeping an App; and the later runs | W4 |
| `R-GATE-110` | the same, on an organization's repository | W2 |
| `R-GATE-111` | the same, the ruleset's creation refused | W3 |
| `R-GATE-112` | the same, the last write never answered | W6 |
| `R-GATE-113`, before the wait | the clock moved five minutes; shown installed five minutes in | E4, O12 |
| `R-GATE-114`, the hour | the clock moved five minutes | E1 |
| `R-GATE-114`, goes on checking | the schedule of a wait's reads | E9 |
| `R-GATE-114`, the other ends | the schedule; a refused read; a fault | E10 |
| `R-GATE-115`, exits 0 only where it sees | fourth table, the hour passing and the installation seen | O3 |
| `R-GATE-115`, another row | a waiting run whose sink refuses, its last case | O4 |
| `R-GATE-115`, what it says | fourth table, the installation seen | O6 |
| `R-GATE-116` | the hour passing; a refused read | O7, O8 |
| `R-GATE-117`, neither waits | each run that is not a waiting run | W2, W4 |
| `R-GATE-117`, nor checks | the same, given an App id and key file | W5 |
| `R-GATE-118` | the same, an organization's repository and a refused write | W7 |

| Row | Test | Receipt |
|---|---|---|
| W1 | the clock moved five minutes | E4 |
| W2 | the schedule of a wait's reads | E6, E7, E8, E10 |
| W3 | the schedule, "every answer none, at once": 360 reads | E8 |
| W4 | a refused read, the three "hour passing" cases | E11 |
| W5 | a refused read, the two "deadline passing" cases | O1 |
| W6 | a wait whose first read GitHub answers 404 | O2 |
| W7 | the key GitHub's answer carried, whatever way the wait ends | X1 to X16 |
| W8 | `readsNoMore`, in the schedule (seen, the hour), the refused reads and the fault | E10 for the installation seen |
| W9 | a waiting run whose sink refuses, its first three cases | S1, S2 |
| W10 | the same, "an event of an earlier write" | O4 |
| W11 | a refused read: `listsWhatItSent`, over creations, and over a removal and two changes | L1, L2, L3 |
| W12 | `ended`, for every run it drives that read the installation | O9 |
| W13 | the clock found past the hour | E5, E6 |

## Not proved here

- **GitHub's own answers.** Every read here is a stand-in's, built from what
  `docs/spikes/app-owner-and-installation-read.md` measured. #1949 is the owner's run on a real host.
- **A signal.** The card has a fault thrown at a read stand for one.
- **A real host's sleep.** The injected clock is found past the hour as a pause ends.

## Searches

Each was run over `git diff 16f785ff`, before this entry was added.

- **Real time in a test:** the added lines under `test/` for `setTimeout`, `setInterval`, `Date.now` and
  `sleep`. No hits.
- **Private content:** the added lines for home paths, private key headers, token prefixes, a mail address
  and IPv4 addresses. No hits.
- **C6b's interim words:** `grep -n "until C7\|Until C7"` over `src/cli/setup-gate.mjs` and
  `test/setup-gate.test.mjs`. No hits.
