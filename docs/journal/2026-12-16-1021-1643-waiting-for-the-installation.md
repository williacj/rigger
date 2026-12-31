ABOUTME: Records how card 1643 drafted the rows under which rigger setup-gate waits for the owner to
install the gate App it created and checks it, the rows withdrawn, and what a test of each asserts.

# Waiting for the gate App's installation

Card 1643 asks for rows under which `rigger setup-gate` waits for the owner to install the gate App
it created, and checks that it is installed. Read at `origin/main` `7adfbd73`. Done means every
acceptance item met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

## The rulings it follows

- **The owner's ruling of 2026-12-08**, recorded at the top of card #1643: the run should wait for the
  owner to install the gate App on the configured repository, and then check that it is installed.
  `R-GATE-108` with its conditions `R-GATE-109` to `R-GATE-112`, and `R-GATE-113` to `R-GATE-116`,
  follow from it. So do `R-GATE-106`, whose section has a waiting run exit 0 only where it sees the
  installation, and `R-GATE-107`, whose fourth table gives the wait's outcomes.
- **The owner's ruling of 2026-12-15** (1643#issuecomment-7748472661): for an organization-owned App
  the run neither waits nor checks, names the installation page, says it did not check, and exits as
  it does today. `R-GATE-110`, `R-GATE-117` and `R-GATE-118` follow from it, and so does
  `R-GATE-107`'s fourth-table row for an organization's repository. `R-GATE-106` follows from it
  where its section no longer has every run unable to read the installation, and leaves the runs
  that do not check to `R-GATE-117`. `R-GATE-117` and `R-GATE-118` also follow from the ruling of
  2026-12-08: they mark where the wait and the check it asks for stop.

An organization-owned App's installation page, and the App's read of its own installation there, are
both unmeasured: spike #1642 ran none of its cells O1 to O5.

## The choices

**One term carries the rest.** `R-GATE-108` defines a waiting run by its conditions. Each other row
says what a waiting run does, or what every other run does. `R-GATE-112` leaves out a run that
stopped unsure before its wait, since `R-GATE-84` already has that run send no further request.

**The exit status turns on what the run's reads showed.** A run sees the installation where a read in
its wait shows it, and exits non-zero where none does, wherever the App is installed. No row gives a
reason for an answer that differs from where the App is. The spike did not show what else a 404 can
mean, so the run says it saw no installation and gives no cause.

**The wait is at most one hour from when it begins. This is a judgment.** No source gives a limit for
an installation: the hour `R-GATE-49` cites is GitHub's limit on creating the App, and does not reach
this. The premise is that the owner has just confirmed in the browser and is still there. In spike
#1642 the App was created at 20:57:56Z and its installation at 21:00:46Z, under three minutes later
(`docs/spikes/app-owner-and-installation-read.md`, U1 and U4, one App and one owner). An hour leaves
room for a sign-in or an interruption, and is the wait the owner already meets in this verb. An owner
who routinely needs longer would falsify it.

**A refused read stops the run unsure, as `R-GATE-82` already has it.** A run that went on past a
refusal would need an exception to `R-GATE-87`. The cost is below. A read still unanswered when the
hour passes is a refused read, by the definition the states section already gives.

**A refused later write does not decide whether a run waits.** Whether its settings hold does
(`R-GATE-111`). Where the refused write leaves a setting not holding, the run does not wait, and says
it did not check. Where every setting still holds, as where that write would have left one as it was,
the run waits, checks and says what it saw. It exits non-zero either way, as the first table's row
for the refusal has it.

**The run's own evidence says whether its settings hold.** The run can act only on the answers it has,
so `R-GATE-111` reads the settings as those answers show them. The wait starts at an event the run
observes for the same reason: a write can take effect before its answer arrives.

**A run given an App id and key file neither waits nor checks.** The App it names may belong to any
account, an organization included, which the second ruling leaves unchecked. The spike read only an
App its own flow created. The owner may also have installed that App long before. `R-GATE-55` and
`R-GATE-56` stand unchanged.

**A run that keeps an App neither waits nor checks.** It holds no key, and no run can read the one
`GATE_APP_PRIVATE_KEY` holds. So after a wait that ran out, a later run can exit 0 with the App not
installed, and says it cannot tell.

**A fourth table, one condition to a column.** The states turn on the run, the owner, the settings,
where the App is installed, what the run saw and what stopped it. Two rows of the first table
described the installation, and the fourth replaces them.

**The states section has one sentence for its rows that exit 0.** Each binds a waiting run only where
`R-GATE-115` also has it exit 0, so no cell repeats the condition.

## Rows withdrawn

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-77`, and `### R-GATE-77 — The states setup-gate meets` | `R-GATE-106`, `### R-GATE-106 — The states setup-gate meets` | the row's text is unchanged but its heading. The section no longer says `rigger setup-gate` cannot read whether the App is installed: a waiting run checks, and no other run does. Its rows that exit 0 have a waiting run do so only where `R-GATE-115` does. A 404 to a waiting run's read of the installation is no refusal |
| `R-GATE-100`, and `### R-GATE-100 — Creating the gate App` | `R-GATE-107`, `### R-GATE-107 — Creating the gate App` | the row's text is unchanged but its heading. The section gains the fourth table and its terms, and a row marking out a setting that changes during the wait. Its first two rows take their exit status from the fourth table. The rows "the App created and its settings holding, and the owner not installing it" and "the App installed on repositories beyond the one the config names" are gone, replaced by the fourth table's |

Every other live row keeps its id. Those that cited a withdrawn id or heading now cite its
replacement, and nothing else in them changed.

## What a test claiming each new row asserts

The change card cut after ratification claims each (`D17` rule 6.1). The terms below hold in both
tables:

- **The stand-in** is the test's stand-in for GitHub and the forge. It logs each request, and
  **an installation read** is a request in that log that asks whether the App is installed.
- **The clock** is injected, and the output carries the clock's time of each line.
- **The base run** is given no App id, on a user's repository whose `gate` is empty, with every
  write accepted. It creates App A, every setting holds, and the stand-in shows no installation
  until a case says otherwise. Each case changes only what it names.
- **The start** is the wait's start as the register's section defines it. In the base run that is the
  later of the last setting's confirmed answer and the line that finishes what `R-GATE-113` gives.

| Id, and the clause | The test asserts | A run that fails it |
|---|---|---|
| `R-GATE-106`, the settings | given an App id and key file, on an empty repository, each setting `R-GATE-11` to `R-GATE-15` and `R-GATE-37` names reads back as named, no other setting changed, and the exit is 0 | one that also changes the default branch's protection |
| `R-GATE-106`, rows that exit 0 | the base run, on a repository that meets each states row that exits 0 and a creating run can meet, exits non-zero at the hour. Those are a private repository, an inherited ruleset, classic branch protection, a private repository's policy holding the verb's name, and a fresh checkout | one that exits 0 on the private repository because its settings hold |
| `R-GATE-106`, the 404 | the stand-in answers the first installation read 404, and the next 200 showing A there. The run goes on after the 404 and exits 0 | one that takes the 404 as a refused read and stops unsure |
| `R-GATE-107`, the one confirmation | the output holds the confirmation request once, and the stand-in receives the one creation request after the confirmation | one that asks twice |
| `R-GATE-107`, its fourth table | the next table, one entry to each row in scope | the next table |
| `R-GATE-108` | the base run has not exited one second after the start, and the log then holds, or goes on to hold, an installation read | one that exits after its last write |
| `R-GATE-109` | a second run on the base run's repository keeps A. It exits with the clock not advanced, and its log holds no installation read | one that waits on a kept App |
| `R-GATE-110` | the base run on an organization's repository does the same | one that waits whoever owns the repository |
| `R-GATE-111` | the base run does the same where the forge refuses the ruleset's creation, so that no ruleset holds. Where it refuses a write to a setting an answer already showed holding, and every setting holds, the run waits | one that waits with the ruleset missing |
| `R-GATE-112` | the stand-in carries out the last write and never answers it. The run stops unsure, and the log holds no request after that write | one that sends an installation read after the unanswered write |
| `R-GATE-113`, before the wait | the output names the page, and tells the owner to choose the configured repository alone, before the first installation read. With the clock moved five minutes between the last setting's answer and that line, the base run has not exited one second short of an hour from the line | one whose hour begins when its settings hold, and which prints the page five minutes later |
| `R-GATE-113`, the page | on a real host, the page named installs A on the configured repository | one that names A's settings page |
| `R-GATE-114`, the start | with the page named five minutes before the last setting's answer, the base run has not exited one second short of an hour from that answer | one whose hour begins when it names the page, with a setting still unanswered |
| `R-GATE-114`, the hour | in the base run, with every read answered and none showing A, the wait ends when the hour from the start passes, and not before | one that gives up 59 minutes and 30 seconds in |
| `R-GATE-114`, goes on checking | the base run's log holds installation reads across the whole hour. No two in a row stand further apart than the gap the structure card sets between checks, nor do the last one and the hour's end | one that reads for five minutes, then idles until the hour |
| `R-GATE-114`, the other ends | with A shown five minutes in, the wait ends on the first read that shows it, and the log holds no installation read after that one. A refused installation read, a fault and a signal each end the wait too | one that goes on reading the installation after a read has shown it |
| `R-GATE-115`, exits 0 only where it sees | the base run exits 0 with the installation shown on the configured repository, and non-zero with it never shown | one that exits 0 at the hour |
| `R-GATE-115`, another row | with the installation shown, and the run unable to keep the fact that it created the ruleset (`R-GATE-92`), the output says both that it saw the installation and what `R-GATE-92` gives, and the exit is non-zero | one that exits 0 because it saw the installation |
| `R-GATE-115`, what it says | with the installation shown, the output says the run saw A installed on the configured repository. It is the same output where the stand-in also holds A on a second repository | one that exits 0 and says nothing of the installation, or one that says A is on that repository alone |
| `R-GATE-116` | in each of three cases the output says the run saw no installation, says nothing of why, and the exit is non-zero: none shown by the hour, an installation read refused with 403, and one unanswered at the hour | one that says the owner did not install the App, or one that names the refused read and does not say it saw no installation |
| `R-GATE-117`, neither waits | each run below exits with the clock not advanced after its last answer: one given an App id; one that keeps an App; one on an organization's repository; one left with no ruleset by a refused write; one whose `GATE_APP_ID` write is refused; one whose App belongs to another account; and one that meets a conflict | one on an organization's repository that waits and sends no installation read |
| `R-GATE-117`, nor checks | the log of each of those runs holds no installation read | one given an App id that reads the installation once with the key file, and does not wait |
| `R-GATE-118` | on an organization's repository, and where a refused write leaves no ruleset after both credentials name A, the output names the page and says the run did not check whether A is installed | one that names the page and says nothing of the check |

"A later run" below is a second run given no App id, with the installation still not shown. It sends no
creation request and no installation read, leaves both credentials naming A, says it cannot tell
whether A is installed, and exits 0 with the clock not advanced.

| `R-GATE-107`'s fourth table, the row | The test asserts | A run that fails it |
|---|---|---|
| seen, wherever the App is installed | as `R-GATE-115`'s three entries | as those entries |
| not seen by the hour: on the configured repository alone, or with others | A is installed there, and the stand-in answers every installation read with none. The output says the run saw no installation, says nothing of why, says A remains and that a later run keeps it, and the exit is non-zero. Then a later run | one that exits 0 since its settings hold, or one that says a later run does not keep A |
| not seen by the hour: on other repositories alone, and nowhere | the same, with A installed on a second repository alone, and never installed | one that exits 0 for an installation on the second repository |
| a refused read, not seen | with an installation read refused with 403, the log holds no later request. The output names that read, lists each write and the creation request as confirmed, says it cannot tell what state the repository and A are in, and says it saw no installation and nothing of why. The exit is non-zero. A read unanswered at the hour has the same outcome | one that retries the refused read, or one that reports an unanswered read as a plain end of the hour |
| a refused read, seen | where the run sends any other read after it sees the installation, and that read is refused: the same, except that it says it saw A installed on the configured repository | one that exits 0 past the refused read |
| a fault or a signal | with the run stopped in its wait by a signal, and in a second case by a fault, it prints nothing after that. Both credentials name A, and each other setting reads back as the run left it. Then a later run | one that removes `GATE_APP_PRIVATE_KEY` when it is stopped, so that a later run creates a second App |
| creates the App, a setting not holding | with a refused write leaving no ruleset, as `R-GATE-117` and `R-GATE-118`, and the exit is non-zero | one that exits 0 because both credentials name A |
| creates the App, an organization | as `R-GATE-117` and `R-GATE-118`, and the exit is 0. With `R-GATE-92`'s fact not kept, it is non-zero | one that exits non-zero because it did not check |
| keeps an App | a later run, as above | one that waits, or one that says A is not installed |
| is given an App id and key file | with an id naming no installed App, as `R-GATE-117`. The output says the run cannot tell whether the App is installed, and the exit is 0 | one that says the App is installed |

## The README line

The line `docs/journal/2026-12-07-1327-1581-gate-app-one-confirmation.md` pins no longer describes the
verb: it ends with the settings written, and a run that creates the App now goes on to wait. Its
replacement:

```markdown
npx @williacj/rigger setup-gate [<app-id> <key-file>]  # create the gate App once you confirm it in the browser, or take the one you name; write the gate's environment, variable, secret and ruleset, and a public repository's event policy; then, for an App it created under your own account, wait for you to install it on the configured repository and check that it is installed there
```

## Assumptions to falsify

- **A read shows an installation on the configured repository only where there is one.** The spike
  measured no App installed on another repository alone. An answer showing one there would have the
  run exit 0 wrongly.
- **A read shows an installation that covers the configured repository and others.** The spike
  measured an App the owner installed on one repository. An answer showing none there would have the
  run exit non-zero, saying only what it saw.

## What it costs

- A run that creates the App holds the terminal, and the App's key, for up to an hour longer.
- One refused read during the wait ends the run non-zero, though the settings hold and the owner may
  be about to install. A later run keeps the App and does not check it.
- After a wait that ran out, no run that keeps the App checks its installation.
- A script that ran the verb and installed the App afterwards now gets a non-zero exit.

## What I checked

By reading, and by nothing that runs:

- each row of the fourth table against `R-GATE-108` to `R-GATE-118`, for its exit status and its words;
- each of the wait's four ends, with the App installed on the configured repository, on others as
  well, on others alone and nowhere, for a row that gives the outcome;
- the first three tables and the states section against the fourth;
- every live row that mentions exit 0 or the installation.

**`R-GATE-92` against the fourth table.** A run that cannot keep the fact that it created a ruleset has
every setting holding, so it waits. Every outcome is non-zero. Where it sees the installation,
`R-GATE-115` does not have it exit 0 where another row has it exit non-zero, and the row's cell says
the same. Where it does not, `R-GATE-116` or the unsure row gives non-zero. An organization's run
meets the same "unless another row" in its own cell. `R-GATE-92`'s text needs no change.

## Round 1

All three judges ruled that PR #1761 needed revision, at `ada77fb8`. What changed here:

- **The wait's ends have one home.** `R-GATE-114` read as forbidding a stop on seeing the
  installation, against the section's own definition. The section now lists the start and each end,
  and `R-GATE-114` keeps the hour and refers to it. The states section and the fourth table's
  opening also restated `R-GATE-117`, and the App table's opening restated an exit rule its rows
  carry. Each now refers or is gone.
- **The assertions cover each clause.** They let pass an hour that began before the page was named, a
  run that gave up at 59:30, and a signalled run that lost a credential.
- **The rulings** are tied to `R-GATE-106` and `R-GATE-107` too.
- **The README line** names the check, and the configured repository.
- **The count of combinations is gone**, since nothing committed produces it.

The card's author widened "the App table" to every dimensions table under the heading
(1643#issuecomment-7780672404), so the fourth table stands where it was.

## Round 2

All three judges ruled that PR #1761 needed revision, at `76c64ba1`. The card's author then narrowed
the item on test assertions (1643#issuecomment-7782181888). What changed here:

- **A refused later write that leaves every setting holding** met the waiting run's conditions, while
  this entry said such a run does not wait. Whether the settings hold now decides it everywhere, and
  the first table's row says so for both cases.
- **The reason a run given an App id does not check** is in that run's own row.
- **The wait's start** is an event the run observes, and this entry uses the same one.
- **The assertions** for the hour, for seeing the installation and for a fault are corrected.

I then read each row of the first table and of the states section that a creating run on a user's
repository can meet, for whether it waits. Each gives one answer:

- **It waits:** where its settings hold at the end of its writes. The rows for a setting, ruleset or
  policy found already there are such rows, and so are those for a private repository, a fresh
  checkout, one credential alone, no browser, and a fact `R-GATE-92` could not keep.
- **It does not wait:** where a row has it write no setting or create no App; where a credential write
  is refused, since no credential already names a new App; where a refused write leaves no ruleset, as
  on a plan or with a token that cannot write one; and where it stops unsure or ends before its wait.
- **Its settings decide:** where a later write is refused.

## Round 3

The reviewer and the architect ruled PR #1761 sound at `68054968`. The engineer returned two findings,
and the card's author narrowed the state for an App on another repository alone
(1643#issuecomment-7783462072). What changed here:

- **A run that saw an installation, with the App not on the configured repository,** was out of scope
  as an uninstall, a cause the run cannot know. It is now in scope, with the outcome `R-GATE-115`
  gives every run that saw one, and no cause.
- **The register refers to the spike report for its limits,** and no longer repeats them.

## Out of scope

- **How the run waits, which page it names, and how it reads the installation.** The structure card
  holds them (`D18` rules 1 and 5).
- **Checking an organization-owned App.** It waits for an organization to run the spike's cells on.
- **Whether the App is installed on other repositories.** No measured read answers it.
- **`rigger doctor`'s own reading of the installation, and the code and its tests.**
