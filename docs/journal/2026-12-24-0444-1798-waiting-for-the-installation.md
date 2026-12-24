ABOUTME: Card #1798 (C7) has `rigger setup-gate` wait for the owner to install the gate App it created,
and check it. Records the choices, the tests changed, the evidence and each acceptance item.

# Waiting for the gate App's installation, built

A run that created the gate App for a user's repository, and whose settings hold, now names the page
where the owner installs the App. It then reads the installation every 10 seconds for up to an hour.
It exits 0 only where a read shows the App installed on the configured repository. Every other run
neither waits nor checks, as before. The hour ends once either the time of day or the host's elapsed time
shows it passed.

Built and judged against acceptance digest
`93b98dbff11481b426f5702814311aaa6cc75bf49d59afdbb6f524e815243d78`, 12 items. `acceptanceDigest` in
`src/workflow/marker.mjs`, run on the live card's body, gave that digest before the final runs. The merge
base is `8a07dcfe`.

## Round 1

Two judges ruled on `1da42fba`, against the 11-item acceptance before this one. The reviewer's verdict is
1960#issuecomment-8023662410 and the architect's 1960#issuecomment-8023670210. Each finding, its class, and
what closes it:

| Finding | The class | What closes it | Receipts |
|---|---|---|---|
| B1, architect: a clock set back during the wait makes a 361st read | The hour measured on the time of day alone | The wait ends on elapsed time too, by the architect's design (#1542, ruling PV-K103). W14 to W17 | C1 to C6, C12 |
| Both: a failed read said to be one GitHub refused | One wording for a refusal, no answer and a command never sent | One wording for every failure. W18 | C8, C9 |
| B2, architect; item 3 and W8, reviewer: the last request sent again goes unseen | A test that reads only the kind of the last request, or counts requests only once the run has returned | `sendsNothingAfter` finds the request that ended the run in the stand-in's log, and allows none of any kind after it, as the run returns and an hour later | J2 to J10 |
| B3, architect; W1, reviewer: the page named before the last write goes unseen | A test that times the last setting from inside the callback that prints the page | The stand-in records when it answered each request. The page must follow the last setting's answer by the five minutes | J1 |
| B4, architect: a fragment of the key goes unseen | A test of the output that looks for whole lines of the key | `holdsKey` finds any 16 characters in a row of the key's body, across its line breaks | J11 to J17 |

The searches, over `test/` at this head:

- **A request after a stop:** `grep -rnE "at\(-1\).*(a request followed|followed the)" test`. Six hits at
  `1da42fba`, all in `test/setup-gate.test.mjs`, and none now. Four were older than this card: the refused
  read of `GATE_APP_ID` given an App id, the unconfirmed variable write, the unconfirmed event policy, and
  the refused read of a run that keeps an App. The class's search by meaning, `grep -n "requests.at(-1))"`,
  gave two more older ones with no message, both in "Table X" tests. All eight use `sendsNothingAfter`
  now. So do the read that follows a removal and two changes, and the refused read whose event the sink
  refused, neither of which checked what came after. "sends nothing after GitHub's answer" and "sends
  nothing after the refused read" are not instances: each reads the whole log after the request that
  ended the run.
- **A setting timed from the page's callback:** `grep -n "installations/new'" test/setup-gate.test.mjs`. One
  instance, the five-minute clock test. It is fixed.
- **A waiting run's output checked by whole lines:** `grep -n "holdsKey(\|canary.lines\|key.lines"
  test/setup-gate.test.mjs`. One instance, the key's test of a waiting run. It is fixed. The other hits
  are in the tests of a supplied key and of an organization's run. Neither run waits, so W7 does not reach them,
  and the architect's finding names them as outside its class.

The dependencies are checked for the same 16 characters as the output. W7 allows the key to go to no other
dependency, and a part of it handed on is still the key's. One function reads both, so neither can be looser.

## Choices

| Choice | Why, and what would reverse it |
|---|---|
| The clock is read again after every pause, before any read is considered | A host that slept wakes with the hour gone. W13 |
| The hour ends on the time of day or on elapsed time, whichever shows it passed first | A clock set back never lengthens the wait, and a host's sleep still counts. `ARCHITECTURE.md`, "Waiting for the installation", holds both, and what would reverse them |
| No separate cap on reads | Each read is followed by 10 seconds of elapsed time, so the bound on elapsed time gives 360 at most |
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

Round 1's findings and rows changed these too:

- **The six older tests the first search above names.** Each keeps every other check it had. The check on the last
  request is stricter: it was that request's name, and is now that nothing follows it (`R-CARD-42`,
  `D33` rule 3.2).
- **`gateWorld` and the stand-in.** The world's clock has `elapsed`, and `set`, which moves the time of day
  alone. The stand-in records when it answered each forge request, and each read's elapsed time.
- **`test/fake-host.mjs`** gains `elapsed`. "the fake supplies every real host and clock member" fails without
  it (`D33` rule 3.3). A search of `test/` for doubles of the host's clock found no other that needs it:
  the verb alone calls it, and only a waiting run of `setupGate`, which `gateWorld` alone builds.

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

6. The tests of W14 to W18 and of the host's elapsed time, against the wait on the time of day alone: 476
   tests, 19 failed. They were the three cases of a clock set back between reads, the 404 before the hour,
   the four answers as the hour passes, the command ended by its timeout, the four failed reads, the key's
   new ending, the host's elapsed time, and their parents. The tests of a clock set forward, W16 and W17,
   passed: the time of day already bounded the wait there. Receipts C2 and C7 show each failing where the
   verb is wrong.

The tests of the wait were written together, against the single read of step 2, and not one at a time. So
were those of step 6.

## Deterministic verification

`npm test` at `57727fe6`, the commit holding every source and test change, through
`tools/coordinator/suite-slot.sh` on 2026-12-24 (UTC), exited 0:

```text
tests 8222
pass 8220
fail 0
cancelled 0
skipped 0
todo 2
```

The commit after it changes this entry alone. `test/network-boundary.test.mjs` and
`test/forge-app.test.mjs`, which the architect's design could not run, are in that run and pass.

## Receipts

`npm run mutation:receipt` at `57727fe6`, base `8a07dcfe`, `--timeout 300`, one at a time through
`tools/coordinator/suite-slot.sh`. Each anchor was found once, and each file was restored to its preimage
hash. "Tests" counts named tests and subtests, in the control and in the mutant. Every receipt was run again
at this commit, so none here is from an earlier round.

| Receipt | Mutation | Status | Tests | Failed on an assertion | First failing test, and its assertion |
|---|---|---|---|---|---|
| E1 | the wait ends 30 seconds early | killed | 1, 1 | 1 of 1 | the clock moved five minutes between the last setting's answ: the wait ended before its hour |
| E2 | the wait ends 1 millisecond early | killed | 1, 1 | 1 of 1 | the clock moved five minutes between the last setting's answ: the wait ended before its hour |
| E3 | the wait ends 1 millisecond late | killed | 1, 1 | 1 of 1 | the clock moved five minutes between the last setting's answ: the wait outlasted its hour |
| E4 | the hour and the first read begin as the settings hold, before the page is named | killed | 2, 2 | 2 of 2 | a creating run on a user's repository whose settings hold, t: the page was not named before the first read |
| E5 | the clock is not read again on waking | killed | 5, 5 | 4 of 4 | an hour past the hour: a read started once the host woke 2 !== 1 |
| E6 | a read may start in the last 10 seconds | killed | 10, 10 | 3 of 3 | the first answer after 5 seconds: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 15000, 25000, 35000, ... 3585000,  |
| E7 | no read starts exactly 10 seconds before the hour | killed | 5, 5 | 1 of 1 | every answer none, at once: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 3580000,  |
| E8 | 11 seconds between reads | killed | 5, 5 | 4 of 4 | every answer none, at once: Expected values to be strictly deep-equal: + actual - expected [ 0, + 11000, + 22000, + 33000, + 44000, + 55000, + 66000 |
| E9 | reads stop after five minutes, the run idling to the hour | killed | 5, 5 | 4 of 4 | every answer none, at once: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 290000, - |
| E10 | one more read after one shows the App | killed | 6, 6 | 2 of 2 | a creating run on a user's repository whose settings hold, t: a request followed the one that ended the run + actual - expected + [ + 'curl installation' + ] - [] |
| E11 | a read not bounded by the hour | killed | 11, 11 | 3 of 3 | the hour passing, the command then returning a 200 naming th: the last read was not bounded by the hour 60000 !== 10000 |
| O1 | a refused read passed over | killed | 11, 11 | 7 of 7 | a 403: Expected values to be strictly equal: 3600000 !== 0 |
| O2 | a 404 taken as a refused read | killed | 1, 1 | 1 of 1 | a wait whose first read GitHub answers 404 and whose next sh: Expected values to be strictly deep-equal: + actual - expected [ 0, - 10000 ] |
| O3 | exits 0 at the hour | killed | 5, 5 | 4 of 4 | on the configured repository alone: the output, checked: …tion of the App gate-app-1 on acme/widgets the App remains on GitHub, and a later run given no App id keeps it |
| O4 | exits 0 because it saw the App, whatever another row has | killed | 6, 6 | 3 of 3 | an event of a read answered 404, twice, then of one showing : the output, checked: …e App gate-app-1 installed on acme/widgets the App remains on GitHub, and a later run given no App id keeps it |
| O5 | exits 0 on a private repository because its settings hold | killed | 6, 6 | 2 of 2 | a private repository: the output, checked: …tion of the App gate-app-1 on acme/widgets the App remains on GitHub, and a later run given no App id keeps it |
| O6 | says the App is installed there alone | killed | 5, 5 | 5 of 5 | on the configured repository alone: the output, checked: …gate-app-1 installed on acme/widgets alone the App remains on GitHub, and a later run given no App id keeps it |
| O7 | gives a cause for seeing none | killed | 16, 16 | 13 of 13 | a 403: the output, checked: …: confirmed it saw no installation of the App gate-app-1 on acme/widgets, because the owner did not install it |
| O8 | an unsure stop does not say it saw none | killed | 11, 11 | 9 of 9 | a 403: the output, checked: …igger gate events": confirmed the ruleset "rigger gate" requiring rigger/gate on the default branch: confirmed |
| O9 | a waiting run still says it did not check | killed | 1, 1 | 1 of 1 | a creating run on a user's repository whose settings hold, t: The input was expected to not match the regular expression /did not check/. Input: "rigger setup-gate: earlier Apps may  |
| O10 | says a later run does not keep the App | killed | 5, 5 | 4 of 4 | on the configured repository alone: The input did not match the regular expression /\blater run given no App id keeps it\b/. Input: "rigger setup-gate: made |
| O11 | reads the installation on another repository | killed | 5, 5 | 1 of 1 | on another alone: Expected values to be strictly equal: 0 !== 3600000 |
| O12 | the page named without the configured repository alone | killed | 1, 1 | 1 of 1 | a creating run on a user's repository whose settings hold, t: the run named no page to install the App at rigger setup-gate: earlier Apps may exist on GitHub: Apps GitHub created und |
| O13 | a waiting run still says it did not check, by the two rewritten tests | killed | 8, 8 | 5 of 5 | gate absent: first table: gate holding one credential alone, or GATE_APP_ID not as decimal digits: never says it did not check whethe |
| L1 | the unsure list leaves out the request to create the App | killed | 11, 11 | 10 of 10 | a 403: the output, checked: …ger/gate on the default branch: confirmed it saw no installation of the App gate-app-1 on acme/widgets 6 !== 7 |
| L2 | the unsure list names each write twice | killed | 11, 11 | 10 of 10 | a 403: the output, checked: …er/gate on the default branch: confirmed it saw no installation of the App gate-app-1 on acme/widgets 13 !== 7 |
| L3 | the unsure list names a removal as no removal | killed | 11, 11 | 1 of 1 | after a removal and a change of a ruleset and an event polic: the deployment-branch policy for the tag main from gate: confirmed /^the removal of the deployment-branch policy for the |
| W1 | exits after its last write | killed | 1, 1 | 1 of 1 | a creating run on a user's repository whose settings hold, t: the run named no page to install the App at rigger setup-gate: earlier Apps may exist on GitHub: Apps GitHub created und |
| W2 | waits whoever owns the repository | killed | 11, 11 | 2 of 2 | on an organization's repository: the run read the installation + actual - expected + [ + { + at: 0, + elapsed: 0, + repository: 'acme/widgets', + timeout |
| W3 | waits with a setting refused | killed | 11, 11 | 1 of 1 | the ruleset's creation refused: the run read the installation + actual - expected + [ + { + at: 0, + elapsed: 0, + repository: 'acme/widgets', + timeout |
| W4 | a kept App waited on, with no read | killed | 11, 11 | 1 of 1 | keeping an App: the run waited |
| W5 | a run given an App id reads the installation once with the key file | killed | 11, 11 | 1 of 1 | given an App id and key file: the run read the installation + actual - expected + [ + { + at: 0, + elapsed: 0, + repository: 'acme/widgets', + timeout |
| W6 | an installation read after an unanswered write | killed | 11, 11 | 1 of 1 | the last write carried out and never answered: the run read the installation + actual - expected + [ + { + at: 0, + elapsed: 0, + repository: 'acme/widgets', + timeout |
| W7 | a run that does not wait names the page and not that it did not check | killed | 11, 11 | 4 of 4 | on an organization's repository: the output, checked: …thub.com/apps/gate-app-1/installations/new the App remains on GitHub, and a later run given no App id keeps it |
| F1 | a fault in the wait reported as an unsure stop | killed | 3, 3 | 2 of 2 | at read 1: The input did not match the regular expression /fixture fault/. Input: 'no fault' |
| F2 | a fault in the wait changes a credential | killed | 3, 3 | 2 of 2 | at read 1: Expected values to be strictly deep-equal: + actual - expected { + GATE_APP_ID: '0' - GATE_APP_ID: '5000001' } |
| S1 | a refused event of a read not named | killed | 6, 6 | 3 of 3 | an event of a read answered 404, twice, then of one showing : the output, checked: …e App gate-app-1 installed on acme/widgets the App remains on GitHub, and a later run given no App id keeps it |
| S2 | the same refused event named once for each read | killed | 6, 6 | 1 of 1 | an event of a read answered 404, twice, then of one showing : the output, checked: …te-app-1 installed on acme/widgets the App remains on GitHub, and a later run given no App id keeps it 3 !== 1 |
| H1 | the help text without the wait | killed | 1, 1 | 1 of 1 | --help describes setup-gate in the words of the README's com: Expected values to be strictly equal: + actual - expected + "create the gate App once you confirm it in the browser, or  |

### The judges' probes

J1 to J6 are the edits the judges showed surviving, on this head's code: J1 is both judges', J2 the
reviewer's, and J3 to J6 the architect's. J5 and J6 are the ones that reach the older tests. J7 to J10
cover the places the probes did not. J11 to J17 leak a part of the key.

| Receipt | Mutation | Status | Tests | Failed on an assertion | First failing test, and its assertion |
|---|---|---|---|---|---|
| J1 | the page named before the last write (both judges) | killed | 2, 2 | 1 of 1 | the clock moved five minutes between the last setting's answ: the page was not named five minutes after the last setting was confirmed 0 !== 300000 |
| J2 | the first 403 read again before the stop (reviewer) | killed | 28, 28 | 2 of 2 | a 403: a request followed the one that ended the run + actual - expected + [ + 'curl installation' + ] - [] |
| J3 | the first 403 read again before the stop (architect) | killed | 11, 11 | 2 of 2 | a 403: a request followed the one that ended the run + actual - expected + [ + 'curl installation' + ] - [] |
| J4 | the unanswered ruleset sent again (architect) | killed | 11, 11 | 1 of 1 | the last write carried out and never answered: a request followed the one that ended the run + actual - expected + [ + 'forge POST rulesets' + ] - [] |
| J5 | any unconfirmed write sent again (architect) | killed | 5, 5 | 4 of 4 | answered with status 502, which confirms nothing: a request followed the one that ended the run + actual - expected + [ + 'forge POST environments/gate/variables' + ] - [ |
| J6 | a refused read of a setting sent again, after a write (architect) | killed | 5, 5 | 4 of 4 | the read answered: a request followed the one that ended the run + actual - expected + [ + 'forge GET environments/gate/variables/GATE_APP_ |
| J7 | a refused read of a setting sent again, before any write lands | killed | 4, 4 | 1 of 1 | refused, then a refused write and a refused read: a request followed the one that ended the run + actual - expected + [ + 'forge GET environments/gate/variables/GATE_APP_ |
| J8 | a read again once the wait's refusal went unrecorded | killed | 6, 6 | 1 of 1 | an event of a read answered 403: a request followed the one that ended the run + actual - expected + [ + 'curl installation' + ] - [] |
| J9 | a read again after a fault | killed | 3, 3 | 2 of 2 | at read 1: a request followed the one that ended the run + actual - expected + [ + 'curl installation' + ] - [] |
| J10 | a read a minute after the run returned | killed | 11, 11 | 10 of 10 | a 403: a request followed the return of the run + actual - expected + [ + 'curl installation' + ] - [] |
| J11 | 16 characters, one of the body's line breaks among them, of the key in the line naming the page | killed | 11, 11 | 10 of 10 | the installation seen: the said output holds a part of the key |
| J12 | 16 characters, one of the body's line breaks among them, of the key where none was seen | killed | 11, 11 | 7 of 7 | the hour passing: the answered output holds a part of the key |
| J13 | 16 characters, one of the body's line breaks among them, of the key where the App was seen | killed | 11, 11 | 2 of 2 | the installation seen: the answered output holds a part of the key |
| J14 | 16 characters, one of the body's line breaks among them, of the key on what a fault carries out | killed | 11, 11 | 1 of 1 | a fault: the thrown output holds a part of the key |
| J15 | 16 characters, one of the body's line breaks among them, of the key in an event | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { 'host.clock': 0, app: 3, + emitter: 1, - emitter: 0, ho |
| J16 | 16 characters from inside a line of the key in the line naming the page | killed | 11, 11 | 10 of 10 | the installation seen: the said output holds a part of the key |
| J17 | 16 characters from inside a line of the key in the unsure stop | killed | 11, 11 | 6 of 6 | a read refused: the answered output holds a part of the key |

J6's failure in "a run that keeps an App" is that test's own count of its reads, which already caught it.

### The clocks and the message

| Receipt | Mutation | Status | Tests | Failed on an assertion | First failing test, and its assertion |
|---|---|---|---|---|---|
| C1 | the bound on elapsed time removed | killed | 33, 33 | 7 of 7 | 10 seconds, in the first pause, every answer none: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 3590000,  |
| C2 | the bound on the time of day removed | killed | 30, 30 | 4 of 4 | 20 minutes, every answer none: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 2390000,  |
| C3 | an answer as the hour passes counted, the clock set back during the read | killed | 9, 9 | 2 of 2 | as the hour passes, a 200 naming the App: The input did not match the regular expression /^rigger setup-gate: stopped unsure: [^\n]*\binstallation\b/. Input: "rig |
| C4 | an answer as the hour passes refused unless it shows the App | killed | 9, 9 | 1 of 1 | as the hour passes, a 200 naming the App: The input did not match the regular expression /^rigger setup-gate: stopped unsure: [^\n]*\binstallation\b/. Input: "rig |
| C5 | each read bounded by the hour the time of day first showed | killed | 22, 22 | 3 of 3 | 10 seconds, in the first pause, every answer none: the last read was not bounded by the hour of elapsed time 20000 !== 10000 |
| C6 | the hour checked on elapsed time only between reads, a read then started late | killed | 13, 13 | 3 of 3 | 10 seconds, in the first pause, every answer none: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 3590000,  |
| C7 | a read answered after the clock went past its deadline counted | killed | 9, 9 | 8 of 8 | a minute, the command then returning a 200 naming the App: The input did not match the regular expression /^rigger setup-gate: stopped unsure: [^\n]*\binstallation\b/. Input: "rig |
| C8 | a failed read said to be GitHub's refusal | killed | 5, 5 | 4 of 4 | a 403: The input did not match the regular expression /^rigger setup-gate: stopped unsure: the read of the App's installation o |
| C9 | the failure left out of the first line | killed | 5, 5 | 4 of 4 | a 403: The input did not match the regular expression /^rigger setup-gate: stopped unsure: the read of the App's installation o |
| C10 | the host's elapsed time read from its clock | killed | 1, 1 | 1 of 1 | the real host's elapsed time is in whole milliseconds, and s: Expected values to be strictly equal: 9000000 !== 1234 |
| C11 | the host's elapsed time in fractions | killed | 1, 1 | 1 of 1 | the real host's elapsed time is in whole milliseconds, and s: Expected values to be strictly equal: 1234.9 !== 1234 |
| C12 | a clock set back ends the wait | killed | 13, 13 | 4 of 4 | 2 hours, later, every answer none: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ 0, 10000, 20000, 30000, ... 1000000,  |

C1 and C2 each remove one clock's bound.

### The ends of the wait

- **Its start:** E4.
- **The hour:** E1, E2 and E3.
- **The installation seen:** E10.
- **A refused read:** O1, and E11 for a read still unanswered at the hour.
- **A fault:** F1 and F2.
- **A host that slept:** E5 and E6.

### The neutral receipts

| Receipt | Mutation | Status | Tests | Failed on an assertion | First failing test, and its assertion |
|---|---|---|---|---|---|
| N1 | NEUTRAL: the words of the line that says how long it waits | survived | 137, 137 | 0 of 0 | none |
| N2 | NEUTRAL: another verb's help text | survived | 1, 1 | 0 of 0 | none |
| N3 | NEUTRAL: the host's elapsed time cut to whole milliseconds another way | survived | 1, 1 | 0 of 0 | none |

- **N1** changes the words that say how long the run waits. No requirement and no item fixes them. It runs
  every added or rewritten test of the verb, the older tests round 1 changed among them.
- **N2** changes the help text of `setup-board`, which the help output also holds.
- **N3** cuts the host's elapsed time to whole milliseconds by another function.

## The App's key, by ending and dependency

An independent attack on this change at `f24eb6cb` found the test of W7 too narrow. It watched some of the
dependencies, and the one ending where the App is seen. Four edits to the verb leaked the key and passed.
They are X1 to X4 below. The verb itself leaked nothing.

The test now runs each ending below with every dependency a test may replace watched. A call counts when any
16 characters in a row of the key's body are in its arguments. What a dependency answers is watched too: a side's methods, the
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
| a read answered as the hour passes, the clock set back during it | 360 of 360 | 1 | 0 each | none |
| a fault | 2 of 2 | 1 | 0 each | none |

"Output" is every line said, the report and exit status the run returns, and what a fault carries out. The
test reads it before anything else, and no failure prints the key. The test also asserts that the run used every dependency, that each key handed over is the whole key, and that
the ending is the one named.

Cells that cannot occur:

- **A returned report, for a fault.** The run returns nothing, so what it throws is read instead. The other
  nine endings throw nothing.
- **A pause, where the first read ends the wait.** Those four endings never reach the clock's `pause`, so X2
  changes nothing in them. Their other calls to the clock are still watched.
- **A line saying it saw the App where it did not, and the reverse.** So X4 and X5 each fail only the endings
  that print their line.
- **A call to `receive`, `open`, `kept`, `record` or the host's process table during the wait.** The verb
  makes those before the wait alone. They are still counted in every ending, and X11 to X13, X15 and X16
  show a call added at the wait being caught.

X1 to X4 are the attack's edits. The control and the mutant each ran 11 tests: the ten endings and their
parent. A leak that also reaches the output fails there first.

| Receipt | Mutation | Status | Tests | Failed on an assertion | First failing test, and its assertion |
|---|---|---|---|---|---|
| X1 | emitter: an event carrying the key as the wait begins  | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { 'host.clock': 0, app: 3, + emitter: 1, - emitter: 0, ho |
| X2 | host.clock: the key handed to each pause  | killed | 11, 11 | 6 of 6 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { + 'host.clock': 2, - 'host.clock': 0, app: 3, emitter:  |
| X3 | output: a line of the key in the unsure stop  | killed | 11, 11 | 6 of 6 | a read refused: the answered output holds a part of the key |
| X4 | output: a line of the key where none was seen  | killed | 11, 11 | 7 of 7 | the hour passing: the answered output holds a part of the key |
| X5 | output: a line of the key where the App was seen | killed | 11, 11 | 2 of 2 | the installation seen: the answered output holds a part of the key |
| X6 | output: the key on what a fault carries out | killed | 11, 11 | 1 of 1 | a fault: the thrown output holds a part of the key |
| X7 | say: a middle line of the key in the line naming the page | killed | 11, 11 | 10 of 10 | the installation seen: the said output holds a part of the key |
| X8 | reads: the key handed to a read | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { 'host.clock': 0, app: 3, emitter: 0, host: 0, kept: 0,  |
| X9 | writes: the key written a second time | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines { 'host.clock': 0, app: 3, emitter: 0,  |
| X10 | app: the key handed to the App side apart from a read | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { 'host.clock': 0, + app: 4, - app: 3, emitter: 0, host:  |
| X11 | receive: the key handed to the receiver | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines { 'host.clock': 0, app: 3, emitter: 0,  |
| X12 | open: the key handed to the opener | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { 'host.clock': 0, app: 3, emitter: 0, host: 0, kept: 0,  |
| X13 | kept: the key handed to L5's reader | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { 'host.clock': 0, app: 3, emitter: 0, host: 0, + kept: 1 |
| X14 | sink: the key handed to the sink for an emitter | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines { 'host.clock': 0, app: 3, emitter: 0,  |
| X15 | host: the key as an argument of a process call at each read | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected { 'host.clock': 0, app: 3, emitter: 0, + host: 3, - host: |
| X16 | record: the key handed to L5's writer at each read | killed | 11, 11 | 10 of 10 | the installation seen: Expected values to be strictly deep-equal: + actual - expected ... Skipped lines { 'host.clock': 0, app: 3, emitter: 0,  |

## What each added test catches

| Test, by its opening words | The defect it catches | Receipts |
|---|---|---|
| a creating run on a user's repository ... shown installed five minutes in | the run ends after its last write, or names the page without the repository | W1, O9, O12, E10 |
| the clock moved five minutes | the page named before the last setting is confirmed, or an hour begun before the page, or ended early or late | J1, E1, E2, E3, E4 |
| the schedule of a wait's reads | reads at the wrong times, none after some minutes, or one after the App is seen | E7, E8, E9, E10 |
| the clock found past the hour | a read started after the host slept past the hour | E5, E6 |
| a read of the installation GitHub refuses | a refusal passed over, a late answer taken, a request after it, or an unsure list that is wrong | O1, O8, E11, J2, J3, J10, L1, L2, L3 |
| a wait whose first read GitHub answers 404 | a 404 taken as a refused read | O2 |
| fourth table, the installation seen | the output claims something of other repositories | O6 |
| fourth table, the hour passing | exit 0 with nothing seen, a cause given, or a later run said not to keep the App | O3, O7, O10, O11 |
| fourth table, a fault in the wait | a fault reported as an outcome, or a credential changed on the way out | F1, F2 |
| fourth table, each run that is not a waiting run | a wait or a read in a run that should do neither | W2 to W7 |
| a waiting run whose sink refuses an event | exit 0 because the App was seen, or an unrecorded event unnamed | O4, S1, S2 |
| each states row that exits 0 | exit 0 on a private repository because its settings hold | O5 |
| the key GitHub's answer carried, whatever way the wait ends | any part of the key handed to a dependency that should not hold it, or in the output, in any ending | X1 to X16, J11 to J17 |
| the clock set back between two reads | a wait longer than an hour of elapsed time, more than 360 reads, or a last read not bounded by that hour | C1, C5, C6, C12 |
| the clock set back 2 hours while a read is unanswered | an answer as the hour passes taken as one, or the wait outlasting its hour | C1, C3, C4 |
| the clock set forward between two reads | a wait that goes on once the clock shows its hour passed | C2 |
| the clock set forward past a read's deadline | an answer that came after its deadline taken as one | C7 |
| a read of the installation that fails | a failed read said to be GitHub's refusal, or its failure left out | C8, C9 |
| the real host's elapsed time | elapsed time that setting the clock moves, or that is not whole | C10, C11 |
| first table: a repository a user owns; first table: gate holding neither credential (rewritten) | a waiting run that also says it did not check | O13 |
| `--help` describes setup-gate | the README and `--help` saying different things of the wait | H1 |

## `proof:diff`

`npm run proof:diff` at `57727fe6` against `8a07dcfe`. Both head runs passed.

| File | Proves | No verdict at the base | Passes at the base |
|---|---|---|---|
| `test/setup-gate.test.mjs`, 476 tests | 96 | 16 | 364 |
| `test/cli.test.mjs`, 11 tests | 1 | 0 | 10 |

- **Those with no verdict** are parent tests whose only failures at the base are their subtests'. Each of
  those subtests that fails at the base reads "proves".
- **One added test passes at the base:** "fourth table, each run that is not a waiting run". C6b's verb
  never waits, so it already does what those rows give. What it adds is that a waiting verb still does
  not wait there. Receipts W2 to W7 and J4 show it failing where the verb does.
- **The older tests round 1 changed pass at the base**, whose verb sends nothing after a stop. Receipts J5
  to J7 show them failing where the verb does.

## Host verification

`npm run test:host` over `test/package.test.mjs`, `test/init.test.mjs`, `test/config-pin-readers.test.mjs`
and `test/host-contract.test.mjs` at `57727fe6`, on macOS on 2026-12-24 (UTC),
exited 0: 195 tests, 195 passed. The first three pack or read what this card changes, and the last runs the
real host. No other host file was run here. No host test runs the wait.

## Budget

`npm run budget:package` at `57727fe6`, summed by directory: `src/cli/` and `src/config/` hold 3,011 lines
against the row of 3,130, and the package 13,172 against 13,980.

## Acceptance, item by item

| Item | Evidence |
|---|---|
| Fourth table, each in-scope row but the excepted one | The three "seen" rows: "fourth table, the installation seen". The four "hour passing" rows: "fourth table, the hour passing". The refused read, not seen: "a read of the installation GitHub refuses". The fault or signal: "fourth table, a fault in the wait". The four rows that do not wait: "fourth table, each run that is not a waiting run", which also asserts that the stand-in's record holds no installation read |
| First journal table | See the next table |
| Second journal table, but "a refused read, seen" | The same tests as the first item. Later runs: `keptLater`. The failing runs: O4 and O6; O3 and O10; O11; O1, E11, J2 and J3; F2; W3; W2; W4; W5 |
| W1 to W18 | See the table after it |
| `README.md` | `git diff 8a07dcfe -- README.md` changes two lines, each to the card's pinned text, copied from the live body by script |
| `ARCHITECTURE.md` | `git diff 8a07dcfe -- ARCHITECTURE.md` holds the pinned paragraph, sentence, two table rows and two replacements, copied from the design by script and wrapped at the page's width outside table rows. The three replaced texts are gone |
| `rigger --help` | "`--help` describes setup-gate", which runs the command and holds its line to the README's comment. The text in `VERBS` was copied from the card's pinned text by script. H1 |
| Claims | `R-GATE-108` to `R-GATE-119` are each declared above an added or rewritten test. `docs/derived/test-matrix.md` marks none of `R-GATE-108` to `R-GATE-118` as a gap. `npm run matrix:check` passes |
| `test/network-boundary.test.mjs` | Only `line` values of `src/cli/setup-gate.mjs` entries change |
| `git diff` under `test/` | See "Existing tests this card changed" |
| Lands in | `git diff --stat 8a07dcfe` names `ARCHITECTURE.md`, `README.md`, `docs/derived/test-matrix.md`, `src/cli/setup-gate.mjs`, `src/cli/verbs.mjs`, `src/substrate/host.mjs`, `test/cli.test.mjs`, `test/fake-host.mjs`, `test/network-boundary.test.mjs`, `test/setup-gate.test.mjs` and this entry |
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
| `R-GATE-112` | the same, the last write never answered | W6, J4 |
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
| W1 | the clock moved five minutes | E4, J1 |
| W2 | the schedule of a wait's reads | E6, E7, E8, E10 |
| W3 | the schedule, "every answer none, at once": 360 reads | E8 |
| W4 | a refused read, the three "hour passing" cases | E11 |
| W5 | a refused read, the two "deadline passing" cases | O1 |
| W6 | a wait whose first read GitHub answers 404 | O2 |
| W7 | the key GitHub's answer carried, whatever way the wait ends | X1 to X16, J11 to J17 |
| W8 | `sendsNothingAfter`, in the schedule (seen, the hour), the refused reads and the fault | E10, J2, J3, J8, J9, J10 |
| W9 | a waiting run whose sink refuses, its first three cases | S1, S2 |
| W10 | the same, "an event of an earlier write" | O4 |
| W11 | a refused read: `listsWhatItSent`, over creations, and over a removal and two changes | L1, L2, L3 |
| W12 | `ended`, for every run it drives that read the installation | O9 |
| W13 | the clock found past the hour | E5, E6 |
| W14 | the clock set back between two reads: by each of the three, every answer none; and a next read that shows the App, is refused, or goes unanswered | C1, C5, C6, C12 |
| W15 | the clock set back 2 hours while a read is unanswered: before the hour, a 404, a 200, a 403 and a command its timeout ended; as the hour passes, the same four | C1, C3, C4 |
| W16 | the clock set forward between two reads: by 20 minutes and 2 hours, and to either side of the last 10 seconds, every answer none; and, by 20 minutes, the same three next reads | C2 |
| W17 | the clock set forward past a read's deadline, by a minute and by 2 hours, the command then returning a 200, a 404, a 403 or nothing | C7 |
| W18 | a read of the installation that fails, its four failures | C8, C9 |

## Not proved here

- **GitHub's own answers.** Every read here is a stand-in's, built from what
  `docs/spikes/app-owner-and-installation-read.md` measured. #1949 is the owner's run on a real host.
- **A signal.** The card has a fault thrown at a read stand for one.
- **A real host's sleep.** The injected clock is found past the hour as a pause ends.
- **A real clock set back or forward.** The tests set an injected time of day, and the elapsed time goes on.
- **A next read once the clock is set forward 2 hours.** The wait is over, so there is none.
- **The words "no answer by its deadline" for a command its timeout ended after the clock was set back.** The
  App side judges the deadline on the time of day, so it says "no HTTP status". W15 fixes no words there.

## Searches

Each was run over `git diff 8a07dcfe`, before this entry was added.

- **Real time in a test:** the added lines under `test/` for `setTimeout`, `setInterval`, `Date.now` and
  `sleep`. One hit, which replaces `Date.now` in the test of the host's elapsed time.
- **Private content:** the added lines for home paths, private key headers, token prefixes, a mail address
  and IPv4 addresses. No hits.
- **C6b's interim words:** `grep -n "until C7\|Until C7"` over `src/cli/setup-gate.mjs` and
  `test/setup-gate.test.mjs`. No hits.
