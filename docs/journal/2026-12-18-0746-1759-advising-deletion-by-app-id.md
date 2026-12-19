ABOUTME: Records how card 1759 drafted the rows under which rigger setup-gate advises the owner to
delete an earlier gate App, resting that advice on comparing App ids, and what a test claiming each asserts.

# Advising the owner to delete an earlier App, by its App id

Card 1759 asks what a run of `rigger setup-gate` tells the owner about deleting an earlier App.
Read at `origin/main` `fe3d23d7`, and moved onto the per-file register after merging `origin/main`. Done means every acceptance item met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

## The problem

`R-GATE-101` and `R-GATE-102` have a run that asks the owner to confirm warn that earlier Apps may
exist, and name the page that lists them. They give no advice to delete one. Round 3 on PR #1755
found that such advice reached a working gate App, and the owner ruled to warn without it and settle
the advice here (1625#issuecomment-7759158175).

## What tells two Apps apart

- **The Apps list and the installations page do not.** #1766 measured both
  (`docs/spikes/what-the-apps-page-shows.md` at `a0f668f3`). The list shows a name, a picture and an
  "Edit" button. The installations page shows whether an App is installed, and an App in use may be
  uninstalled (`R-GATE-60`).
- **An App's settings page does.** The owner observed on 2026-12-18 that it shows the field "App ID",
  and that it is reached from the list through the App's name or its "Edit" button
  (1759#issuecomment-7842067666). That observation covered one App's settings page, the gate App's.
  No other App's settings page was recorded.
- **A run can name the App ids in use.** It reads `GATE_APP_ID` in `gate` (`R-GATE-12`), and the rules
  requiring "rigger/gate" with the App each is pinned to (`### R-GATE-106 — The states setup-gate meets`,
  its second table, and `### R-GATE-29 — Conflicts with the gate`).

So the advice rests on comparing App ids, and on nothing a GitHub page shows beyond those two
observations.

## The choices

**Whether a run advises is decided once, for the run.** The first table of
`### R-GATE-120 — Advising the owner to delete an earlier App` gives every run exactly one outcome:
the advice, or none. Only then does the second table decide which Apps the advice covers. So one run
can never be told both to advise and not to, whatever mix of Apps exists. Round 1 on PR #1805 found
that mix when the table gave its outcome per App.

**The advice rides on the warning.** `R-GATE-120` reaches only a run that `R-GATE-101` reaches, and
comes before the run asks. A run that keeps an App, or exits without asking, gives none. That leaves
an App in use alone in every state where `gate` holds both credentials.

**Every App id the run read is excluded.** `R-GATE-121` has the run name each, and say it advises
deleting no App with one. No row this card adds advises deleting an App whose App id equals the value
of `GATE_APP_ID` or a pin.

**The App the run creates is excluded too.** The advice comes before the run creates its App, whose
App id is then in neither list. Once the run writes it, `GATE_APP_ID` names that App, so advice left
standing would cover the App the gate now uses. `R-GATE-123` has the run give that App's App id
wherever its output names the App. Where GitHub's answer gave no App id, the run cannot exclude the
App by its App id, so it withdraws the advice instead.

**A run reading no App id still advises.** The commonest earlier App is the one a first, interrupted
run left, before `gate` or the ruleset held anything. A run that then read nothing says so, and
advises deleting earlier Apps on the owner's own check against another repository's use. The owner
ruled to keep this, "Keep the advice (draft)" (1759#issuecomment-7858509379).

**A `GATE_APP_ID` that is not decimal digits stops the advice for the whole run.** That value cannot
be compared with a page's "App ID", and nothing here says what it names. `R-GATE-125` has the run
advise deleting no App before it exits or ends. Where its output names an App it created, it names it
as `R-GATE-46` has it, and adds no advice. A creation interrupted before that leaves the App unnamed,
as `### R-GATE-119 — Creating the gate App` has it.

**Another repository is the owner's to check.** The run reads one repository. `R-GATE-124` has it say
so, and that its advice does not cover an App another repository's `gate` uses.

## The states

Each state's conditions are separate columns of the third table, so the condition that decides each
outcome can be read off its own column. Every state below assumes a run that does not exit without
asking and reads `GATE_APP_ID` as absent or decimal digits; any other run gives no advice, as the
first table has it.

| Card's state | Where the run asks | Where the run keeps an App |
|---|---|---|
| S1 | covers it, after the owner's checks | none |
| S2 | does not cover it: the run names its App id | none |
| S3 | — : a run cannot ask while `gate` holds both its credentials | none |
| S4 | does not cover it: the run names its App id as a pin | none |
| S5 | covers it, after the owner's checks | none |
| S6 | — : `gate` is as the creating run left it, so a run keeps it | none |
| S7 | does not cover it where `GATE_APP_ID` or a pin names it; otherwise covers it, after the owner's checks | none |

## Ids

- **New:** `R-GATE-120` to `R-GATE-125`, the next free ids in the group, each in its own file under
  `docs/spec/requirements/` as the register's preamble has it since #1732. The section
  `### R-GATE-120 — Advising the owner to delete an earlier App` is in `R-GATE-120`'s file.
- **Retired:** none. The rows add to what `R-GATE-101`, `R-GATE-102` and the third table of
  `### R-GATE-119 — Creating the gate App` have a run say, and change none of it. Read across the
  whole register, each of those still says what it said, so each keeps its id.
- **C6's claims.** C6 claims `R-GATE-101` to `R-GATE-105` and `R-GATE-119`
  (`docs/journal/2026-12-16-1839-1763-creating-the-gate-app.md`, "The change cards"). This card
  retires none of them, so none has a replacement. The new rows are claimed by the change card cut
  from them after ratification (`D17` rule 6.1).

## What a test claiming each new row asserts

Each test runs `rigger setup-gate` given no App id, on a repository a user owns, and reads its output.
Where the run asks, the test confirms in the browser and lets the run go on to its exit, so output
after the confirmation is read too. Each row below names the point the test reads up to.

| Id | Read up to | The test asserts |
|---|---|---|
| `R-GATE-120` | the confirmation question, for a run that asks; the exit, for a run that keeps an App or exits without asking | With `GATE_APP_ID` absent or decimal digits, the output advises deleting earlier Apps whose App id the run did not name, before the question. A run that keeps an App or exits without asking gives no advice and does not say earlier Apps may exist |
| `R-GATE-121` | the confirmation question | The output names the value of `GATE_APP_ID` and each App id a rule requiring "rigger/gate" is pinned to, and says no App with one is to be deleted. With neither present, it says it read none |
| `R-GATE-122` | the confirmation question | The output names the settings page, reached from the list through the App's name or "Edit", and its field "App ID", and tells the owner to compare it with the App ids named before deleting |
| `R-GATE-123` | the exit, after the run creates its App | The output naming the created App gives its App id and says the advice does not cover it. Where GitHub's answer gives no App id, the output says the advice no longer holds and that no App is to be deleted on its strength |
| `R-GATE-124` | the confirmation question | The output says the run read this repository alone, as `gate` and the rules stood when it read them, cannot tell whether another repository's `gate` uses an earlier App, and does not cover one that does |
| `R-GATE-125` | the exit, after the run creates its App | With `GATE_APP_ID` not decimal digits, empty included, no part of the output advises deleting an App, and it says `GATE_APP_ID` holds no App id it can compare |

## What it costs

- **Some leftovers are never named.** An App a run replaced while `gate` came to hold both of the new
  App's credentials is covered by no run's advice, since no run asks.
- **The owner reads App ids by hand.** Each App's settings page must be opened in turn, and only one
  such page was observed.
- **Stale advice.** Advice read after a later run or a person changed `gate` or the rules may cover an
  App now in use. `R-GATE-124` has the run say that it speaks of them as they stood when it read
  them; the second table puts acting on stale advice out of scope.

## What it changes underneath

The rows are output of the verb, from reads the run already makes before it asks. No new layer or
extension point. `R-GATE-123` needs the created App's App id, where GitHub's answer holds one, in the
output that names the App. `ARCHITECTURE.md`, "Creating the gate App", has the verb name what the
App side hands it. The architect's to confirm.

## Out of scope

- An App owned by an organization or another account: where GitHub lists it is unmeasured.
- The warning and the page it names: #1625 holds them.
- An earlier App's own address: a run cannot tell whether one exists (`R-GATE-101`).
- The code and its tests: the change card cut from these rows.
