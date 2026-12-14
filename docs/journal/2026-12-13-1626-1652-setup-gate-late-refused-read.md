ABOUTME: Records how card 1652 drafted what rigger setup-gate does where the forge refuses a read
after the run's first write, the rows it withdrew, the reads the kept rows need first, and the tests.

# A read the forge refuses after `rigger setup-gate`'s first write

Card 1652 asks what `rigger setup-gate` does where the forge refuses a read after the run has
written a setting or created its App. `R-GATE-36` had every run with a refused read write no
setting, which a run that has already written cannot meet. Read at `origin/main` `74c9337a`,
which contains `fce6f3ed` (#1645's merge). Done means every acceptance item met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull
request and that pull request merges (`D37` rules 4 and 7; `docs/spec/requirements.md`,
preamble).

## The choice

The card states the outcome for a late refused read and withdraws what contradicts it. Its
author removed the other route, keeping `R-GATE-36` and putting every read first
(1652#issuecomment-7683008192).

**A run that stops unsure claims nothing about state.** Rounds 1 and 2 found the same class twice
(PR #1736). The rows had the run report a setting's state, or choose an App outcome, from answers
that do not establish it: a write with no answer, or a 403 standing in for the state it refused
to show. Round 3 narrows the claim instead of adding instances:

- **Each write is confirmed, refused or unconfirmed.** The forge confirms a write with a success
  status and refuses it with a 4xx status. Any other answer, or none before the run stops waiting,
  leaves it unconfirmed. The run's request to create the App is read the same way. The run stops
  waiting for GitHub's answer to it at most one hour from asking the owner to confirm: that is the
  limit `R-GATE-49` cites for the whole manifest flow.
- **A run stops unsure (`R-GATE-82`)** where the forge refuses a read after its first write
  (`R-GATE-87`), or a write or the creation request stays unconfirmed (`R-GATE-88`).
- **What a run that stops unsure does (`R-GATE-84`, `R-GATE-94`).**
  - It sends no further request.
  - It names the refused read or the unconfirmed request.
  - It lists each write and creation request it sent, with the answer it observed.
  - It says it cannot tell what state the repository and any App are in, and that a later run
    reads that state afresh.
  - It exits non-zero.
  - It says nothing else of whether a setting holds, or whether a later run keeps an App.

  A 403 and an expired read reach the same outcome, apart from which refused read the run names.
- **Nothing else is in flight while a write awaits its answer (`R-GATE-83`).** So the late
  outcome never turns on a write landing after the refusal.
- **The state-reporting rows reach only runs that do not stop unsure.**
  - `R-GATE-81` names a setting that does not hold, and why.
  - `R-GATE-86` (replacing `R-GATE-47`) says the App remains and whether a later run keeps it.
  - `R-GATE-85` (replacing `R-GATE-48`) gives the installation page. Its conditions are now
    continuation rows `R-GATE-89` to `R-GATE-92`: GitHub's answer named the App, the forge
    confirmed both credential writes, and the run did not stop unsure. That gives the trace in
    engineer finding B1 one outcome: a 503 after the credentials, and so no installation page.
- **`R-GATE-93` (replacing `R-GATE-39`)** names both accounts only where GitHub's answer named the
  App. So an App the run never learned of triggers no ownership claim.
- **The creation request's three answers are separate states.**
  - Before the run sends it, a refused read is the before-creation row: no setting, no creation
    request, a non-zero exit.
  - GitHub refusing it is `R-GATE-49`'s refused-creation row, which now also sends no further
    request.
  - No answer within the hour stops the run unsure.

  No read is sent between sending the request and an answer naming an App. So the acceptance's
  window "after asking, before GitHub creates the App" holds only the before-send state.
- **The read refused after GitHub's answer names the App** is one row, whatever the forge
  answered to the credential writes. It meets acceptance items 2 and 3 together. The run names the
  App and where its owner deletes it, and stops unsure. A later run keeps that App only where it
  finds `gate` holding both credentials (`R-GATE-52`), and otherwise creates another.

**Assumption, marked.** A 4xx answer to a write means the forge did not carry it out. A forge
write answered with a 4xx status that changed a setting falsifies it, and would move 4xx answers
to unconfirmed.

**`R-GATE-29` and `R-GATE-71` keep their ratified scope, with no override.** Round 2's
`R-GATE-82` decided over them for a late-refused run, and three judges ruled that a changed
obligation under a kept id (reviewer 3, engineer B5, architect E). The override is gone. A run in
a conflict state, or one `R-GATE-71` covers, still writes no setting. Under the order in "Rows
that need a read before a write" below, such a run finds that state before any write, never
writes, and so never stops unsure after a write. A run that writes first has broken those rows at
its first write, whatever follows. The states precedence puts a run that stops unsure second, and
it adds no write, so it permits nothing those rows forbid.

**The missing-workflow guard is restored (`R-GATE-79`).** The run reads the gate's workflow on the
default branch before its first write. Where the read finds none, it writes no setting. A workflow
that leaves the default branch after the run found it there is the repository changing during a
run, which the states table now marks out.

## Rows withdrawn

Each moves to `docs/spec/requirements-retired.md` with its text unchanged, and each table moves
with its row.

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-70`, and `### R-GATE-70 — The states setup-gate meets` | `R-GATE-77`, `### R-GATE-77 — The states setup-gate meets` | the row's text is unchanged but its heading. The section defines the run's first write, a refused read, and a confirmed, refused and unconfirmed write, with the hour bound on the creation answer. Precedence gains rule 2, for a run that stops unsure. The early refused-read rows, the private-plan 403 row and the refused-token row hold only before the first write. New rows send a late refused read and an unconfirmed write to the stop-unsure outcome. The stopped-partway row adds both, and an out-of-scope row covers a workflow leaving the default branch mid-run |
| `R-GATE-36` | `R-GATE-79`; `R-GATE-82` with `R-GATE-87`, `R-GATE-88`; `R-GATE-84`; `R-GATE-94` | split. `R-GATE-79` keeps the early outcome, and requires the workflow read before the first write. The others give the stop-unsure outcome after the first write, and for an unconfirmed write |
| `R-GATE-26` | `R-GATE-81` | it reaches no run that stops unsure |
| `R-GATE-39` | `R-GATE-93` | the account test reads GitHub's answer naming the App, not an App the run never learned of |
| `R-GATE-47` | `R-GATE-86` | it reaches no run that stops unsure |
| `R-GATE-48` | `R-GATE-85` with `R-GATE-89` to `R-GATE-92` | the installation page follows GitHub's answer naming the App, the forge confirming both credential writes, and the run not stopping unsure, not the credentials holding at exit |
| `R-GATE-72` | `R-GATE-80` | it reaches no run whose read the forge refuses after the run asks the owner to confirm |
| `R-GATE-73`, and `### R-GATE-73 — Creating the gate App` | `R-GATE-78`, `### R-GATE-78 — Creating the gate App` | the row's text is unchanged but its heading. The section takes the definitions from `R-GATE-77` and states that no read is sent while the creation request is outstanding. Its precedence becomes an ordered list. It gains rows for a read refused before the creation request, an unconfirmed creation request, and a read refused after GitHub's answer names the App. The refused-creation row sends no further request, and the account row reads GitHub's answer. The refusal row's refused-read clause holds only before the run asks the owner to confirm |

`R-GATE-83` is new. Rows `R-GATE-23`, `R-GATE-24`, `R-GATE-29`, `R-GATE-60`, `R-GATE-65`,
`R-GATE-67`, `R-GATE-69` and `R-GATE-71` keep their ids. Each only re-points a citation to a
withdrawn row's replacement, which adds nothing beyond what that replacement changes, as #1650 and
#1672 did. No row overrides `R-GATE-29` or `R-GATE-71`.

## Rows that need a read before a write

Each row below is kept or added, and no run can meet it unless the verb makes the named read
before the named write. "What the owner provisions" fixes no such order today
(`ARCHITECTURE.md`, "What the owner provisions"; `grep -n 'before\|after\|order'` over its lines
1739 to 1812 at `74c9337a` returns no line). Each is a structural change the architect owns
(`D18` rule 2). Where the verb makes the read first, a run in the row's state refuses before it
writes, so it never stops unsure after a write as well.

| Row | The read | Before |
|---|---|---|
| `R-GATE-79`; the states row for the workflow not on the default branch | the gate's workflow on the default branch | the run's first write |
| `R-GATE-19` | the gate's workflow on the default branch | any write of a ruleset requiring "rigger/gate" |
| `R-GATE-37`; `R-GATE-14` | the default branch's name | the write of `gate`'s deployment-branch policy, and of the ruleset requiring "rigger/gate" on the default branch |
| `R-GATE-15`; the states rows for a private repository and for a public one under an organization's policy | the repository's visibility | the write, or the skip, of the repository's own Actions event policy |
| `R-GATE-35`; the states row for an event policy holding a conflict | the repository's visibility, then its Actions event policies | the run's first write |
| `R-GATE-29`, `R-GATE-34`; the states row for a ruleset or branch protection holding a conflict | the repository's rulesets, inherited rulesets, and classic branch protection on the default branch | the run's first write |
| `R-GATE-71`; the second states table, whose preamble reads each object as the run finds it before its first write, and its rows citing `R-GATE-71` | the repository's rulesets and Actions event policies, and what earlier runs kept of what they wrote | the run's first write |
| `R-GATE-28`, `R-GATE-14`, `R-GATE-74`; the second states table's row for its own ruleset the run can show it wrote, not holding what the run makes hold | what earlier runs kept of what they wrote, naming that ruleset | the write that makes that ruleset active and pins it to the App id |
| `R-GATE-28`, `R-GATE-15`, `R-GATE-74`; the second states table's row for its own public policy the run can show it wrote, not holding what the run makes hold | what earlier runs kept of what they wrote, naming that policy | the write that leaves that policy as `R-GATE-15` names it |
| `R-GATE-23`; the refused-input rows | the config, the key file, and the App id given | the run's first write |
| `R-GATE-76`; its states rows | the process's environment, the process table, and the local records `### R-GATE-76 — The dispatch descendants setup-gate refuses` names | the run's first write |
| `R-GATE-52`, `R-GATE-60`; the App-table row for `gate` holding both credentials | `gate`'s `GATE_APP_ID`, and whether it holds `GATE_APP_PRIVATE_KEY` | asking the owner to confirm, and so the App's creation |
| `R-GATE-80`, `R-GATE-67`; the App-table rows for a run `R-GATE-76` covers, a refused input or conflict, and a state citing `R-GATE-71` | every read the rows above name | asking the owner to confirm, and so the App's creation |
| `R-GATE-93` | the account GitHub's answer names as the created App's owner | the first setting the run writes |

## `ARCHITECTURE.md` lines citing a withdrawn id

At `74c9337a`, `grep -n 'R-GATE-\(26\|36\|39\|47\|48\|70\|72\|73\)\b' ARCHITECTURE.md` returns
no line. No `ARCHITECTURE.md` line cites an id this card withdraws.

## What a test claiming each row asserts

The change card cut from these rows after ratification claims each (`D17` rule 6.1). For each new
or changed in-scope row, the table gives the outcome a test claiming it asserts, and one run that
violates the row and fails that assertion.

- **"The request log"** is the record of requests the forge's and GitHub's stand-in received
  during the run, in order, with the time of each and of its answer.
- **"Refused late"** means the stand-in refuses one read after it has confirmed one of the run's
  writes.
- **"Left unanswered"** means the stand-in carries out a write and never answers it.
- **"The stop-unsure outcome"** means the following:
  - the request log holds no request after the refused read or unconfirmed request;
  - the output names that read or request;
  - the output lists each write sent, with the answer observed;
  - the output says the run cannot tell the state, and that a later run reads it afresh;
  - the output makes no claim that a setting holds or does not hold;
  - the exit is non-zero.

Where a row changed only by a citation re-pointed to a replacement, the case named discriminates
that row. Some point to #1646's journal, `docs/journal/2026-12-08-1647-1646-setup-gate-unshown-objects.md`,
by line.

| Row | The test asserts | A violating run that fails it |
|---|---|---|
| `R-GATE-77` | after a run given an App id and key file on an empty repository, each setting `R-GATE-11` to `R-GATE-15` and `R-GATE-37` names reads back as named, no other setting changed, and the exit is 0 | a run that also changes the default branch's protection |
| `R-GATE-78` | in a run creating an App, the output holds the confirmation request exactly once, and the App is created after the one confirmation | a run that asks twice |
| `R-GATE-79`, refused read | with the visibility read refused with 403 before any write, the request log holds no write, the output names that read, and the exit is non-zero | a run that writes `gate` and then refuses |
| `R-GATE-79`, no answer | with the visibility read left unanswered past the run's wait, the same | a run that writes `gate` once the wait ends |
| `R-GATE-79`, workflow | with the workflow absent from the default branch, the request log's first workflow read comes before any write, the log holds no write, and the output says why | a run whose first write of `gate` precedes its first workflow read, which then finds the workflow absent |
| `R-GATE-80` | a no-App-id run meeting a conflict prints no confirmation request and creates no App | a run that prints a confirmation request, then refuses |
| `R-GATE-81` | with every read answered and the ruleset write refused with 422, the output names the ruleset and the forge's reason | a run that exits non-zero naming nothing |
| `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-94`: 403 | with `gate` confirmed and the first read of its deployment-branch policy refused with 403, the stop-unsure outcome, listing `gate` as confirmed | a run that names the deployment-branch policy as not holding |
| the same: no answer | with that read left unanswered past the run's wait instead, the same outcome, naming that read as unanswered | a run whose outcome differs from the 403 run's in anything but the read's diagnostic |
| `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-94` | with `gate` confirmed and the variable's write left unanswered, the stop-unsure outcome, listing `gate` as confirmed and the variable as unanswered | a run that goes on to write the secret |
| `R-GATE-83` | in the request log, no request is sent between a write's sending and its answer, and none awaits an answer when a write is sent | a run that reads `gate` while its write of `gate` awaits an answer |
| `R-GATE-85` with `R-GATE-89` to `R-GATE-92` | in a run whose App GitHub's answer names and whose two credential writes the forge confirms, every read answered, the output names an installation page for the App | a run that names none |
| `R-GATE-92` | as that, with a ruleset read refused with 503 after both credentials are confirmed: the output names no installation page | a run that names one |
| `R-GATE-86` | with every read answered and `GATE_APP_PRIVATE_KEY`'s write refused with 422, the output says the App remains and that a later run does not keep it | a run that says only that it exits non-zero |
| `R-GATE-93` | with GitHub's answer naming an App owned by another account, the request log holds no setting write, and the output names both accounts | a run that writes `GATE_APP_ID` |
| states: precedence rule 2 | a run given an App id, with a drifted `GATE_APP_ID` and a read refused late before it reaches that variable, writes nothing after the refusal | a run that rewrites `GATE_APP_ID` after the refusal |
| states: the definitions | a 404 on the `gate` environment in a repository without one is read as absence, and the run exits 0. A 5xx on that read refuses it. A 422 on a write is refused and the run goes on. A 502 on a write leaves it unconfirmed | a run that refuses on the 404, or goes on after the 502 |
| states: every setting absent | as `R-GATE-77` | as `R-GATE-77` |
| states: the workflow not on the default branch | as `R-GATE-79`, workflow | as there |
| states: refused read before the first write | as `R-GATE-79`, refused read | as there |
| states: refused read after the first write | as `R-GATE-82` with `R-GATE-87`, 403 | as there |
| states: an unconfirmed write | as `R-GATE-82` with `R-GATE-88` | as there |
| states: a setting already holding | `GATE_APP_ID` already holding the App id given reads back unchanged | a run that leaves it holding a different value |
| states: an event policy not written by the verb, no conflict | the policy reads back unchanged and the settings hold | a run that changes the policy |
| states: private plan, 403 read before the first write | the request log holds no write, the output names the read, and the exit is non-zero | a run that writes `gate` first |
| states: private plan, 403 write | the output names each refused setting and the forge's reason, and no ruleset is written | a run that writes the ruleset |
| states: token whose reads are refused, the first before the first write | the request log holds no write, and the exit is non-zero | a run that writes `gate` first |
| states: token that cannot write | as the private-plan 403-write row | as there |
| states: stopped partway, by a late refused read | after a run refused late having confirmed `gate` and kept the fact of a ruleset it created, a later run with every read answered makes the settings hold, writes no second ruleset, and exits 0 | a later run that writes a second ruleset |
| states: stopped partway, by an unconfirmed write | after a run whose ruleset creation was left unanswered and carried out, a later run with every read answered refuses on that ruleset, which holds the verb's name and which it cannot show it wrote | a later run that adopts the ruleset |
| states: a checkout holding nothing kept | as #1646's journal, line 145 | as there |
| second table: the two inherited-ruleset rows | as #1646's journal, lines 155 and 156 | as there |
| second table: classic branch protection | as #1646's journal, line 157 | as there |
| App table: precedence | a no-App-id run whose ruleset read is refused after it asks to confirm and before it sends its creation request, in a repository holding a conflicting ruleset, sends no creation request, names the refused read, and exits non-zero | a run that sends the creation request after the refusal |
| App table: the user's and the organization's repository | as `R-GATE-85`, with the App owned by the repository's owner | a run that names no installation page |
| App table: GitHub's answer naming an App under another account | as `R-GATE-93`, and the output says the App remains and a later run does not keep it, and gives no installation page | a run that gives an installation page |
| App table: `gate` holding one credential alone | a confirmation request is printed and an App created | a run that keeps the half-held App |
| App table: an App id given | no confirmation request is printed | a run that prints one |
| App table: ending after confirmation, before the creation request | with the earlier run stopped by a signal after the owner confirms and before it sends its creation request, the later run prints a new confirmation request, and its creation request answers that new confirmation and comes after it | a later run that sends a creation request answering the earlier run's confirmation |
| App table: GitHub refusing the creation | with the creation request answered 422, the request log holds no request after that answer, the output names GitHub's reason, and the exit is non-zero | a run that reads the repository's visibility after the 422 |
| App table: a credential write refused | as `R-GATE-86` | as there |
| App table: both credentials confirmed, a later write refused | with every read answered, the output names the refused setting, names the installation page, and says a later run keeps the App | a run that says a later run does not keep it |
| App table: read refused after asking, before the creation request | with the owner's confirmation not yet arrived and the first forge read the run makes after asking refused with 403, the request log holds no creation request and no write, the output names the refused read, and the exit is non-zero | a run that sends the creation request once the confirmation arrives |
| App table: creation unconfirmed | with the creation request left unanswered, the stop-unsure outcome by one hour from asking, and the output names the account's GitHub Apps | a run still waiting at one hour from asking |
| App table: read refused after GitHub's answer names the App | with `GATE_APP_ID` confirmed and the next read refused, the stop-unsure outcome, naming the App and where to delete it, with no installation page | a run that gives an installation page |
| App table: the App not installed | the exit is 0 and the output names the installation page | a run that names none |
| App table: the App installed beyond the repository | the output tells the owner to install it on the config's repository alone | a run that names no repository |
| App table: a run `R-GATE-76` covers | a descendant no-App-id run prints no confirmation request | a descendant run that prints one |
| App table: refused input, conflict, or read refused before asking | no confirmation request printed, no App created, the exit is non-zero | a run that prints a confirmation request first |
| App table: a state citing `R-GATE-71` | as #1646's journal, line 135 | as there |
| `R-GATE-23`, `R-GATE-24`, `R-GATE-60`, `R-GATE-65`, `R-GATE-67`, `R-GATE-69` | as #1646's journal, lines 164, 165, 167, 168, 169 and 170 | as there |
| `R-GATE-29` | a run whose repository holds classic branch protection pinned to another App names it, and the request log holds no write | a run that writes `gate` before naming the conflict |
| `R-GATE-71` | as #1646's journal, line 134 | as there |

## What it costs

- A run that stops unsure says less than before. The owner reruns the verb, and the rerun reads
  the state afresh. That is the price of every claim the run makes resting on an answer that
  shows it.
- Under `R-GATE-83` a run sends nothing else while a write awaits its answer, so it is slower
  than one that overlaps requests.
- A ruleset or policy whose creation went unanswered and was carried out is one a later run
  cannot show it wrote. A rerun refuses on it until the owner removes it.
- A no-App-id run that stops unsure after GitHub created its App can leave an App no run keeps.
  The owner deletes it from the account's GitHub Apps.
- The rows above that need a read before a write bind the structure to an order it does not fix
  today.

## Out of scope

- **A write the forge refuses partway.** The states row for a run that stopped partway holds it.
- **An answer showing absent a setting the run wrote.** `R-GATE-24` and `R-GATE-81` hold it.
- **The repository changing during a run.** The states table leaves two runs at once out, and the
  App table a setting changing while the run waits. The states table now marks out a workflow
  leaving the default branch after the run found it there.
- **The code and its tests.** The change card cut from this proposal holds them.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each report 0
findings. `npm run matrix` leaves `docs/derived/test-matrix.md` unchanged.
