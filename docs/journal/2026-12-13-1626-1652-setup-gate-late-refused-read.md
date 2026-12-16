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

**The card was narrowed after round 3** (1652#issuecomment-7688893394). What a later run does on a
repository that a stopped run left, including whether it keeps, creates or deletes an App, is now
#1738's. No row this card adds or changes says what a later run does. Where a ratified row already
said something about later runs, it keeps its text at `74c9337a`, apart from a citation re-pointed
to a withdrawn row's replacement or an exclusion for a run that stops unsure.

**A run that stops unsure claims nothing about state.** Rounds 1 and 2 found the same class twice
(PR #1736). The rows had the run report a setting's state, or choose an App outcome, from answers
that do not establish it: a write with no answer, or a 403 standing in for the state it refused
to show. Round 3 narrowed the claim instead of adding instances, and round 4 keeps that:

- **Each write is confirmed, refused or unconfirmed.** The forge confirms a write with a success
  status and refuses it with a 4xx status. Any other answer, or none before the run stops waiting,
  leaves it unconfirmed. The run's request to create the App is read the same way. The run stops
  waiting for GitHub's answer to it at most one hour from asking the owner to confirm: that is the
  limit `R-GATE-49` cites for the whole manifest flow.
- **A run stops unsure (`R-GATE-82`)** where the forge refuses a read after its first write
  (`R-GATE-87`), or a write or the creation request stays unconfirmed (`R-GATE-88`).
- **What a run that stops unsure does (`R-GATE-84`, `R-GATE-91`).**
  - It sends no further request.
  - It names the refused read or the unconfirmed request.
  - It lists each write and creation request it sent, with the answer it observed. That answer is
    one of four: confirmed; refused; answered with a status that confirms nothing, which it
    names; or no answer before the run stopped waiting.
  - It says it cannot tell what state the repository and any App the run may have created are in.
  - It exits non-zero.
  - It claims that a setting holds or does not hold, or that the forge or GitHub carried out a
    request, only where an answer it observed shows it.

  `R-GATE-91` limits claims by their evidence, not by listing the rows allowed to speak. Round 1 of
  the narrowed card listed them, and round 2 found a report it missed: the App identity GitHub's
  answer gave. So every report another row gives from an observed answer stands without an
  exception: the answers `R-GATE-84` lists, the created App and where its owner deletes it, and
  `R-GATE-92`'s confirmed creation it could not keep. The states precedence's rule 2 says a run that
  stops unsure also says what each other row it meets has it say, so far as `R-GATE-91` permits.

  A 403 and an expired read reach the same outcome, apart from which refused read the run names.
- **Nothing else is in flight while a write awaits its answer (`R-GATE-83`).** So the late
  outcome never turns on a write landing after the refusal.
- **The state-reporting rows reach only runs that do not stop unsure.**
  - `R-GATE-81` names a setting that does not hold, and why.
  - `R-GATE-86` replaces `R-GATE-47`. Its text is unchanged, plus that exclusion.
  - `R-GATE-85` replaces `R-GATE-48`. Its trigger is the ratified one, a run that creates an App
    and exits with both credentials naming it, plus that exclusion. Its conditions are continuation
    rows `R-GATE-89`, `R-GATE-93`, `R-GATE-94` and `R-GATE-95`, as spec-style rule 4 has it. A run whose two credential
    writes are confirmed and whose read-back then shows `GATE_APP_ID` absent keeps the ratified
    outcome: it does not exit with both naming the App, so it gives no installation page
    (architect finding B2).
  - `R-GATE-92` replaces `R-GATE-75`. Its outcome is unchanged, and its sentence beginning "It says
    it could not keep that fact" is carried word for word from `74c9337a`. The states row for that
    case names its state as one that `R-GATE-92` reaches, so the conditions have
    one source. The dimensions table has no continuation-row form. Its conditions are continuation
    rows: the run sent a request creating the ruleset or policy (`R-GATE-96`), the forge confirmed
    it (`R-GATE-97`), and the run cannot keep the fact it created it (`R-GATE-98`). So a run never claims a creation that only an
    unconfirmed request could show, and a confirmed creation it could not keep is still named
    (reviewer finding B3).
- **A read refused after asking the owner to confirm and before the creation request** is one App
  row with two outcomes, so acceptance item 4's row still covers the whole state. The row branches
  on the run's first write as `### R-GATE-77 — The states setup-gate meets` defines it, not on
  whether a write was sent. Where the run sent no write, or the forge refused every one it sent, the
  read comes before the first write: the run writes no setting, names the read and exits non-zero.
  Where the forge confirmed a write, the read is refused after the first write, so the run stops
  unsure as `R-GATE-87` has it. Where a write stays unconfirmed, it stops unsure as `R-GATE-88` has
  it. Either way it sends no creation request. This removes the clash between "writes no setting"
  and a write already confirmed.
- **`R-GATE-90` (replacing `R-GATE-39`)** names both accounts only where GitHub's answer named the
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
  App and where its owner deletes it, and stops unsure. The row says nothing of a later run.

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
| `R-GATE-70`, and `### R-GATE-70 — The states setup-gate meets` | `R-GATE-77`, `### R-GATE-77 — The states setup-gate meets` | the row's text is unchanged but its heading. The section defines the run's first write, a refused read, and a confirmed, refused and unconfirmed write, with the hour bound on the creation answer. Precedence gains rule 2, for a run that stops unsure. The early refused-read rows, the private-plan 403 row and the refused-token row hold only before the first write. New rows send a late refused read and an unconfirmed write to the stop-unsure outcome. An out-of-scope row covers a workflow leaving the default branch mid-run. The ended-partway row keeps its text at `74c9337a`, with `R-GATE-26` re-pointed to `R-GATE-81` |
| `R-GATE-36` | `R-GATE-79`; `R-GATE-82` with `R-GATE-87`, `R-GATE-88`; `R-GATE-84`; `R-GATE-91` | split. `R-GATE-79` keeps the early outcome, and requires the workflow read before the first write. The others give the stop-unsure outcome after the first write, and for an unconfirmed write |
| `R-GATE-26` | `R-GATE-81` | it reaches no run that stops unsure |
| `R-GATE-39` | `R-GATE-90` | the account test reads GitHub's answer naming the App, not an App the run never learned of |
| `R-GATE-47` | `R-GATE-86` | it reaches no run that stops unsure; its text is otherwise unchanged |
| `R-GATE-48` | `R-GATE-85` with `R-GATE-89`, `R-GATE-93`, `R-GATE-94`, `R-GATE-95` | it reaches no run that stops unsure, and its conditions are continuation rows; its outcome is otherwise unchanged |
| `R-GATE-75` | `R-GATE-92` with `R-GATE-96`, `R-GATE-97`, `R-GATE-98` | its conditions are continuation rows, and it reaches no ruleset or policy whose creation the forge left unconfirmed; its outcome is otherwise unchanged |
| `R-GATE-67` | `R-GATE-99` | the condition of `R-GATE-78` now reads "`R-GATE-80` does not apply to the run". `R-GATE-80` excludes a run whose read the forge refuses after it asks the owner to confirm, which `R-GATE-72` reached, so the condition's target changed. The id is replaced rather than its outcome restored |
| `R-GATE-72` | `R-GATE-80` | it reaches no run whose read the forge refuses after the run asks the owner to confirm |
| `R-GATE-73`, and `### R-GATE-73 — Creating the gate App` | `R-GATE-78`, `### R-GATE-78 — Creating the gate App` | the row's text is unchanged but its heading. The section takes the definitions from `R-GATE-77` and states that no read is sent while the creation request is outstanding. Its precedence becomes an ordered list. It gains rows for a read refused before the creation request, an unconfirmed creation request, and a read refused after GitHub's answer names the App. The refused-creation row sends no further request, and the account row reads GitHub's answer. The refusal row's refused-read clause holds only before the run asks the owner to confirm |

`R-GATE-83` is new. Rows `R-GATE-23`, `R-GATE-24`, `R-GATE-29`, `R-GATE-60`, `R-GATE-65`,
`R-GATE-69` and `R-GATE-71` keep their ids, as do the table rows whose only change is
a re-pointed citation. Each only re-points a citation to a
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
| `R-GATE-35`; the states row for an event policy holding a conflict | the repository's visibility, the events the gate's workflow on the default branch declares, then its Actions event policies | the run's first write, the write of the repository's own Actions event policy among them, and the run naming a conflict on an event policy |
| `R-GATE-29`, `R-GATE-34`; the states row for a ruleset or branch protection holding a conflict | the repository's rulesets, inherited rulesets, and classic branch protection on the default branch | the run's first write |
| `R-GATE-71`; the second states table, whose preamble reads each object as the run finds it before its first write, and its rows citing `R-GATE-71` | the repository's rulesets and Actions event policies, and what earlier runs kept of what they wrote | the run's first write |
| `R-GATE-28`, `R-GATE-14`, `R-GATE-74`; the second states table's row for its own ruleset the run can show it wrote, not holding what the run makes hold | what earlier runs kept of what they wrote, naming that ruleset | the write that makes that ruleset active and pins it to the App id |
| `R-GATE-28`, `R-GATE-15`, `R-GATE-74`; the second states table's row for its own public policy the run can show it wrote, not holding what the run makes hold | what earlier runs kept of what they wrote, naming that policy | the write that leaves that policy as `R-GATE-15` names it |
| `R-GATE-23`; the refused-input rows | the config, the key file, and the App id given | the run's first write |
| `R-GATE-76`; its states rows | the process's environment, the process table, and the local records `### R-GATE-76 — The dispatch descendants setup-gate refuses` names | the run's first write |
| `R-GATE-52`, `R-GATE-60`; the App-table row for `gate` holding both credentials | `gate`'s `GATE_APP_ID`, and whether it holds `GATE_APP_PRIVATE_KEY` | asking the owner to confirm, and so the App's creation |
| `R-GATE-80`, `R-GATE-99`; the App-table rows for a run `R-GATE-76` covers, a refused input or conflict, and a state citing `R-GATE-71` | every read the rows above name | asking the owner to confirm, and so the App's creation |
| `R-GATE-90` | the account GitHub's answer names as the created App's owner | the first setting the run writes |
| `R-GATE-46` | GitHub's answer to the request to create the App, naming the App; then the run's output naming that App and where its owner deletes it | the first write of any setting `R-GATE-77` names, in a run that creates an App: `gate`, `gate`'s deployment-branch policy (`R-GATE-37`), its variable and secret, a ruleset, and the repository's own Actions event policy (`R-GATE-15`); `ARCHITECTURE.md`, "What the owner provisions", fixes no such order |

## `ARCHITECTURE.md` lines citing a withdrawn id

At `74c9337a`, `grep -n 'R-GATE-\(26\|36\|39\|47\|48\|70\|72\|73\|75\)\b' ARCHITECTURE.md` returns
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
  - the output lists each write sent, with the answer observed in one of the four categories;
  - the output says the run cannot tell the state;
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
| `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`: 403 | with `gate` confirmed and the first read of its deployment-branch policy refused with 403, the stop-unsure outcome, listing `gate` as confirmed | a run that names the deployment-branch policy as not holding |
| the same: no answer | with that read left unanswered past the run's wait instead, the same outcome, naming that read as unanswered | a run whose outcome differs from the 403 run's in anything but the read's diagnostic |
| `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91`: no answer | with `gate` confirmed and the variable's write left unanswered, the stop-unsure outcome, listing `gate` as confirmed and the variable as given no answer before the run stopped waiting | a run that goes on to write the secret |
| the same: an unconfirming status | with `gate` confirmed and the variable's write answered 502, the stop-unsure outcome, listing the variable as answered with 502 | a run that lists the variable as given no answer, or as refused |
| `R-GATE-83` | in the request log, no request is sent between a write's sending and its answer, and none awaits an answer when a write is sent | a run that reads `gate` while its write of `gate` awaits an answer |
| `R-GATE-85` | in a no-App-id run whose App GitHub's answer names, every read answered and no write refused or left unanswered, and with the forge stand-in stores, for each write it confirms, the value written: at exit the stand-in holds as `GATE_APP_ID` the id GitHub's answer gave and as `GATE_APP_PRIVATE_KEY` the key it gave, and the output names an installation page for that App | a run that creates the App, leaves the stand-in so, and names no page |
| `R-GATE-89` | a no-App-id run with `gate` holding `GATE_APP_ID` as decimal digits and `GATE_APP_PRIVATE_KEY`, so the run keeps that App and creates none, every read answered and every write confirmed: the output names no installation page | a run that names one for the App it kept |
| `R-GATE-93` | as `R-GATE-85`'s run, with the `GATE_APP_ID` write refused with 422, so the stand-in stores no id: the output names no installation page | a run that names one |
| `R-GATE-94` | as `R-GATE-85`'s run, with the `GATE_APP_PRIVATE_KEY` write refused with 422, so the stand-in stores no key: the output names no installation page | a run that names one |
| `R-GATE-93`, removed after confirming | as `R-GATE-85`'s run, with the stand-in confirming the `GATE_APP_ID` write and then removing what it stored, so a read of it answers 404: the output names no installation page | a run that names one |
| `R-GATE-95` | as `R-GATE-85`'s run, with both credential writes confirmed and stored, then a ruleset read refused with 503: the output names no installation page | a run that names one |
| `R-GATE-86` | with every read answered and `GATE_APP_PRIVATE_KEY`'s write refused with 422, the output says the App remains and that a later run does not keep it | a run that says only that it exits non-zero |
| `R-GATE-86`, stopping unsure | with `GATE_APP_ID` confirmed and the next read refused with 503, the output says nothing of whether a later run keeps the App | a run that says a later run does not keep it |
| `R-GATE-92` | with the forge confirming a ruleset's creation and keeping its fact made to fail, the output names the ruleset, says the run could not keep that fact, and the exit is non-zero | a run that names nothing |
| `R-GATE-96` | with the run updating its own ruleset it can show it wrote, the forge confirming the update, and keeping made to fail: the output does not say the run created that ruleset | a run that says it created it |
| `R-GATE-98` | with the forge confirming a ruleset's creation and keeping succeeding: the output does not say the run could not keep that fact, and the exit is 0 | a run that says it could not keep it |
| `R-GATE-97` | with a ruleset's creation left unanswered and keeping made to fail, the output lists the creation as given no answer and does not say the run created a ruleset | a run that names a created ruleset and says it could not keep the fact |
| `R-GATE-92` with `R-GATE-87` | on a public repository given an App id, with the forge confirming the event policy's creation with 201, keeping its fact made to fail, and the next read refused with 403: the stop-unsure outcome, listing the creation as confirmed, and the output names the policy and says the run could not keep that fact | a run that names only the refused read and lists its requests |
| `R-GATE-90` | with GitHub's answer naming an App owned by another account, the request log holds no setting write, and the output names both accounts | a run that writes `GATE_APP_ID` |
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
| states: ended partway | as #1646's journal, line 144 | as there |
| states: a checkout holding nothing kept | as #1646's journal, line 145 | as there |
| second table: the two inherited-ruleset rows | as #1646's journal, lines 155 and 156 | as there |
| second table: classic branch protection | as #1646's journal, line 157 | as there |
| App table: precedence | with `gate` holding `GATE_APP_PRIVATE_KEY` alone, every read before asking answered and finding no conflict, and the stand-in refusing with 403 the first forge read the run sends after asking and before its creation request: the request log holds no creation request and no write, the output names the refused read, and the exit is non-zero. The half-held row alone would create an App | a run that sends the creation request after the refusal, as the half-held row has it |
| App table: the user's and the organization's repository | as `R-GATE-85`, with the App owned by the repository's owner | a run that names no installation page |
| App table: the App under another account | as `R-GATE-90`, and the output says the App remains and a later run does not keep it, and gives no installation page | a run that gives an installation page |
| App table: `gate` holding one credential alone | a confirmation request is printed and an App created | a run that keeps the half-held App |
| App table: an App id given | the browser stand-in records no launch, and the request log holds no request to create an App | a run that opens GitHub's page in a browser, or sends a request to create an App |
| App table: ending after confirmation, before the creation request | with the run stopped by a signal after the owner's confirmation arrives and before it sends its creation request: the request log holds no creation request, GitHub lists no new App, and `gate` reads back as the run found it | a run that writes `GATE_APP_ID` after the confirmation arrives, then stops before its creation request |
| App table: GitHub refusing the creation | with the creation request answered 422, the request log holds no request after that answer, the output names GitHub's reason, and the exit is non-zero | a run that reads the repository's visibility after the 422 |
| App table: a credential write refused | as `R-GATE-86`, and as `R-GATE-85` with that write refused | as there |
| App table: both credentials confirmed, a later write refused | with every read answered, the output names the refused setting, names the installation page, and says a later run keeps the App | a run that says a later run does not keep it |
| App table: read refused after asking, before the creation request, no write sent | with the owner's confirmation not yet arrived and the first forge read the run makes after asking refused with 403, the request log holds no creation request and no write, the output names the refused read, and the exit is non-zero | a run that sends the creation request once the confirmation arrives |
| the same, a write sent first | with the confirmation arrived, the run's write of `gate` confirmed, and the next read before the creation request refused with 403: the request log holds no request after the refused read, and the output lists `gate` as confirmed and names the read | a run that sends the creation request, or lists no write |
| the same, every write refused | with the confirmation arrived, the run's write of `gate` refused with 422, and the next read before the creation request refused with 403: the request log holds no request to create the App and no write the forge carried out, the output names the refused read, and the exit is non-zero | a run that sends the creation request, writes a setting the forge accepts, omits the refused read from its output, or exits 0 |
| App table: creation unconfirmed | with the creation request left unanswered, the stop-unsure outcome by one hour from asking, and the output names the account's GitHub Apps | a run still waiting at one hour from asking |
| App table: read refused after GitHub's answer names the App | with `GATE_APP_ID` confirmed and the next read refused: the request log holds no request after the refused read, the output names the App GitHub's answer gave and the page where its owner deletes it, and the exit is non-zero | a run that names the App without where its owner deletes it, or sends a request after the refused read |
| App table: the App not installed | the exit is 0 and the output names the installation page | a run that names none |
| App table: the App installed beyond the repository | the output tells the owner to install it on the config's repository alone | a run that names no repository |
| App table: a run `R-GATE-76` covers | a descendant no-App-id run prints no confirmation request | a descendant run that prints one |
| App table: refused input, conflict, or read refused before asking | no confirmation request printed, no App created, the exit is non-zero | a run that prints a confirmation request first |
| App table: a state citing `R-GATE-71` | as #1646's journal, line 135 | as there |
| `R-GATE-23`, `R-GATE-24`, `R-GATE-60`, `R-GATE-65`, `R-GATE-69` | as #1646's journal, lines 164, 165, 167, 168 and 170 | as there |
| `R-GATE-99` | a no-App-id run whose first forge read after asking the owner to confirm is refused with 403, before any write: the output holds the confirmation request exactly once, and the request log holds no request to create the App | a run that asks the owner to confirm a second time |
| `R-GATE-29` | a run whose repository holds classic branch protection pinned to another App names it, and the request log holds no write | a run that writes `gate` before naming the conflict |
| `R-GATE-71` | as #1646's journal, line 134 | as there |

## What it costs

- A run that stops unsure says less than before. That is the price of every claim the run makes
  resting on an answer that shows it. What a rerun then does is #1738's.
- Under `R-GATE-83` a run sends nothing else while a write awaits its answer, so it is slower
  than one that overlaps requests.
- A no-App-id run that stops unsure after GitHub created its App names that App and where its
  owner deletes it, and claims nothing more of it.
- The rows above that need a read before a write bind the structure to an order it does not fix
  today.

## Out of scope

- **A write the forge refuses partway.** The states row for a run that stopped partway holds it.
- **An answer showing absent a setting the run wrote.** `R-GATE-24` and `R-GATE-81` hold it.
- **The repository changing during a run.** The states table leaves two runs at once out, and the
  App table a setting changing while the run waits. The states table now marks out a workflow
  leaving the default branch after the run found it there.
- **What a later run does on a repository a stopped run left.** #1738 holds it.
- **The code and its tests.** The change card cut from this proposal holds them.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each report 0
findings. `npm run matrix` leaves `docs/derived/test-matrix.md` unchanged.
