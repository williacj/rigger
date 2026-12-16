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
  follow from it.
- **The owner's ruling of 2026-12-15** (1643#issuecomment-7748472661): for an organization-owned App
  the run neither waits nor checks, names the installation page, says it did not check, and exits as
  it does today. `R-GATE-110`, `R-GATE-117` and `R-GATE-118` follow from it. The last two also
  follow from the ruling of 2026-12-08: they mark where the wait and the check it asks for stop.

An organization-owned App's installation page, and the App's read of its own installation there, are
both unmeasured: spike #1642 ran none of its cells O1 to O5.

## The choices

**One term carries the rest.** `R-GATE-108` defines a waiting run by its conditions. Each other row
says what a waiting run does, or what every other run does. `R-GATE-112` leaves out a run that
stopped unsure before its wait, since `R-GATE-84` already has that run send no further request.

**The exit status turns on what the run's reads showed.** A run sees the installation where a read in
its wait shows it. So an installation made after the last read is one the run has not seen, and it
exits non-zero. The spike did not show what else a 404 can mean, so the run says it saw no
installation and gives no cause.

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

**A run whose later write was refused does not wait.** It exits non-zero whatever the owner installs,
and a later run keeps the App. It names the installation page as before, and says it did not check.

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

The change card cut after ratification claims each (`D17` rule 6.1). "The stand-in" is the test's
stand-in for GitHub and the forge, and the clock is injected.

| Id | The test asserts | A run that fails it |
|---|---|---|
| `R-GATE-106` | as `R-GATE-77` before it: each setting it names holds after the run, and no other setting changed. A waiting run on a private repository whose settings hold, and which sees no installation, exits non-zero | one that exits 0 there because its settings hold |
| `R-GATE-107` | as `R-GATE-100` before it: the output holds the confirmation request once, and the App is created after the one confirmation | one that asks twice |
| `R-GATE-108` | on a user's repository, with every write accepted and no installation yet, the run has not exited after its last write. Once the stand-in shows the installation, it exits | one that exits after its last write |
| `R-GATE-109` | a run that creates the App waits, and the next run, which keeps that App, exits with no wait | one that waits on a kept App |
| `R-GATE-110` | a run creating the App on a user's repository waits, and one on an organization's exits with no wait | one that waits on both |
| `R-GATE-111` | a run whose ruleset write the forge refuses, after both credentials name the App, exits with no wait | one that waits for the installation with the ruleset missing |
| `R-GATE-112` | a run whose last write gets no answer, though the stand-in carried it out, stops unsure and sends no read of the installation | one that begins to wait after the unanswered write |
| `R-GATE-113` | the output names the page, and tells the owner to choose the configured repository alone, before the stand-in receives any read of the installation. That holds too where that first read is refused. On a real host the page installs the App on that repository | one that names the page only as it exits |
| `R-GATE-114` | an installation made 59 minutes into the wait, with time left for a read, is seen and the run exits 0. With none, the run is still waiting at 59 minutes, and has stopped once one hour has passed | one that checks once and gives up, or one that waits past the hour |
| `R-GATE-115` | with the installation shown on the configured repository, the run says it saw it there and exits 0. With it shown and the fact of a created ruleset not kept (`R-GATE-92`), it says so and exits non-zero. With the App on other repositories too, the output makes no claim about them | one that exits 0 with no read showing the installation, or says the App is installed nowhere else |
| `R-GATE-116` | with no installation, with one on another repository alone, and with a refused read, the output says the run saw no installation and the exit is non-zero. No output says why there was none | one that says the owner did not install the App |
| `R-GATE-117` | a run given an App id, one that keeps an App, one on an organization's repository and one whose later write was refused each exit without waiting, and the stand-in receives no read of the installation | one that reads the installation with the key file it was given |
| `R-GATE-118` | on an organization's repository, and where a write is refused after both credentials name the App, the output names the page and says the run did not check the installation | one that names the page and says nothing of the check |

## The README line

The line `docs/journal/2026-12-07-1327-1581-gate-app-one-confirmation.md` pins no longer describes the
verb: it ends with the settings written, and a run that creates the App now goes on to wait. Its
replacement:

```markdown
npx @williacj/rigger setup-gate [<app-id> <key-file>]  # create the gate App once you confirm it in the browser, or take the one you name; write the gate's environment, variable, secret and ruleset, and a public repository's event policy; then, for an App it created under your own account, wait for you to install it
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

A script read the live fourth table and walked 20736 combinations, less those that cannot occur. They
combined:

- whether the run creates, keeps or is given the App, who owns the repository, and which settings hold;
- whether the run stopped unsure before its wait;
- whether the App was installed never, before the wait, during it, or after the last read, and where;
- whether it was then uninstalled;
- whether a read was refused before or after the run saw the installation, or was unanswered at the
  hour;
- whether a signal came before or after the run saw it.

Each matched one outcome, or is one the section says is in no row. Each outcome's exit status and
words agreed with the new requirement rows. That walk reads no other table.

By reading, I checked the first three tables and the states section against the fourth, what a later
run does, and every live row that mentions exit 0 or the installation.

## Out of scope

- **How the run waits, which page it names, and how it reads the installation.** The structure card
  holds them (`D18` rules 1 and 5).
- **Checking an organization-owned App.** It waits for an organization to run the spike's cells on.
- **Whether the App is installed on other repositories.** No measured read answers it.
- **`rigger doctor`'s own reading of the installation, and the code and its tests.**
