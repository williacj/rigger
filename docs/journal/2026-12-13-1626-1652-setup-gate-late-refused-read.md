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

**Every outcome rests on what the run observed.** Round 1's three judges found the same class
(PR #1736: reviewer finding 1, architect findings A to D). The rows had the run report, or choose
an action by, whether a write it sent without an answer took effect. The run sees the same thing
either way, and the write can also take effect after a later read is refused. This round narrows
the claim rather than adding instance rows:

- **Each write is confirmed, refused or unconfirmed.** The forge confirms a write with a success
  status and refuses it with a 4xx status. Any other answer, or none before the run stops waiting,
  leaves it unconfirmed. The run's request to create the App is read the same way.
- **An unconfirmed write ends the run's requests (`R-GATE-84`).** The run names it, says it cannot
  tell whether it was carried out, and exits non-zero.
- **Nothing else is in flight while a write awaits its answer (`R-GATE-83`).** So when a read is
  refused, every write the run sent before it has been confirmed or refused, and none can land
  later. The late rows then report each confirmed and each refused write, and no row's choice
  turns on an unobserved write.
- **The App's credentials.** The installation page now follows the forge confirming both
  credential writes (`R-GATE-85`, replacing `R-GATE-48`). Where a credential write is
  unconfirmed, the run says it cannot tell whether a later run keeps the App (`R-GATE-86`,
  replacing `R-GATE-47`), names where its owner deletes it, and gives no installation page.
- **The App's creation.** Where the request to create the App is unconfirmed, the run says it
  cannot tell whether GitHub created an App, names the account's GitHub Apps, and exits non-zero.
  That bounds round 1's open wait (architect finding C). Under `R-GATE-83` no read is refused
  while that request awaits its answer.
- **What the run reports of a setting (`R-GATE-81`).** It reports a setting's state only where the
  forge answered the run's last request about it. Otherwise it says it cannot tell (architect
  finding D).

**Assumption, marked.** A 4xx answer to a write means the forge did not carry it out. A forge
write answered with a 4xx status that changed a setting falsifies it, and would move 4xx answers
to unconfirmed.

The late outcomes:

- **A run given an App id, or one `R-GATE-60` has keep an App.** It writes no setting after the
  refusal. It names the refused read, each write the forge confirmed and each it refused, says it
  cannot tell whether its settings hold, and exits non-zero.
- **A run given no App id, with the read refused after it asks the owner to confirm and before
  GitHub creates the App.** It writes no setting, requests no creation, names the refused read,
  and exits non-zero.
- **The same run, with the read refused after the App exists and before both credential writes
  are confirmed.** It names the App and where its owner deletes it. It says the App remains and
  that a later run does not keep it, and gives no installation page.
- **The same run, with the read refused after both are confirmed.** It names where to install the
  App and says a later run keeps it.
- **A later run** does what the rows give for the state the repository then holds.

**Precedence is explicit.** `R-GATE-82` gives its outcome where `R-GATE-29`, `R-GATE-71` or
`R-GATE-79` would have a late-refused run write no setting (reviewer finding 2). `R-GATE-79`'s
workflow clause holds of the read the run makes before its first write. The `### R-GATE-77` rules
put an unconfirmed write second and a late refused read third. The `### R-GATE-78` precedence is
now an ordered list.

## Rows withdrawn

Each moves to `docs/spec/requirements-retired.md` with its text unchanged, and each table moves
with its row.

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-70`, and `### R-GATE-70 — The states setup-gate meets` | `R-GATE-77`, `### R-GATE-77 — The states setup-gate meets` | the row's text is unchanged but its heading. The section defines the run's first write, a refused read, and a confirmed, refused and unconfirmed write. Precedence gains rule 2, for an unconfirmed write, and rule 3, for a late refused read. The early refused-read rows, the private-plan 403 row and the refused-token row hold only before the first write. New rows give the late outcome and the unconfirmed-write outcome. The workflow row reads what the run finds before its first write, and the stopped-partway row adds both new cases |
| `R-GATE-36` | `R-GATE-79`, `R-GATE-82` | split: `R-GATE-79` keeps the outcome for a read refused, or no workflow found, before the first write; `R-GATE-82` gives the outcome after it, over `R-GATE-29`, `R-GATE-71` and `R-GATE-79` |
| `R-GATE-26` | `R-GATE-81` | in a run stopped by a refused read or an unconfirmed write, it reports a setting only where the forge answered the run's last request about it |
| `R-GATE-47` | `R-GATE-86` | where a credential write is unconfirmed, the run says it cannot tell whether a later run keeps the App |
| `R-GATE-48` | `R-GATE-85` | the installation page follows the forge confirming both credential writes, not their holding at exit |
| `R-GATE-72` | `R-GATE-80` | it reaches no run whose read the forge refuses after the run asks the owner to confirm |
| `R-GATE-73`, and `### R-GATE-73 — Creating the gate App` | `R-GATE-78`, `### R-GATE-78 — Creating the gate App` | the row's text is unchanged but its heading. The section takes the definitions from `R-GATE-77`. Its precedence becomes an ordered list. It gains rows for the three late refused reads, an unconfirmed creation and an unconfirmed credential write. The refusal row's refused-read clause holds only before the run asks the owner to confirm |

`R-GATE-83` and `R-GATE-84` are new. Rows `R-GATE-23`, `R-GATE-24`, `R-GATE-60`, `R-GATE-65`,
`R-GATE-67`, `R-GATE-69` and `R-GATE-71` keep their ids. Each only re-points a citation to a
withdrawn row's replacement, which adds nothing beyond what that replacement changes, as #1650 and
#1672 did.

## Rows that need a read before a write

Each row below is kept or added, and no run can meet it unless the verb makes the named read
before the named write. "What the owner provisions" fixes no such order today
(`ARCHITECTURE.md`, "What the owner provisions"; `grep -n 'before\|after\|order'` over its lines
1739 to 1812 at `74c9337a` returns no line). Each is a structural change the architect owns
(`D18` rule 2). Where the verb makes the read first, a run in the row's state refuses before it
writes, so it never meets a late refused read as well.

| Row | The read | Before |
|---|---|---|
| `R-GATE-79`'s workflow clause; the states row for the workflow not on the default branch | the gate's workflow on the default branch | the run's first write |
| `R-GATE-19` | the gate's workflow on the default branch | any write of a ruleset requiring "rigger/gate" |
| `R-GATE-37`; `R-GATE-14` | the default branch's name | the write of `gate`'s deployment-branch policy, and of the ruleset requiring "rigger/gate" on the default branch |
| `R-GATE-15`; the states rows for a private repository and for a public one under an organization's policy | the repository's visibility | the write, or the skip, of the repository's own Actions event policy |
| `R-GATE-35`; the states row for an event policy holding a conflict | the repository's visibility, then its Actions event policies | the run's first write |
| `R-GATE-29`, `R-GATE-34`; the states row for a ruleset or branch protection holding a conflict | the repository's rulesets, inherited rulesets, and classic branch protection on the default branch | the run's first write |
| `R-GATE-71`; the second states table, whose preamble reads each object as the run finds it before its first write, and its rows citing `R-GATE-71` | the repository's rulesets and Actions event policies, and what earlier runs kept of what they wrote | the run's first write |
| `R-GATE-23`; the refused-input rows | the config, the key file, and the App id given | the run's first write |
| `R-GATE-76`; its states rows | the process's environment, the process table, and the local records `### R-GATE-76 — The dispatch descendants setup-gate refuses` names | the run's first write |
| `R-GATE-52`, `R-GATE-60`; the App-table row for `gate` holding both credentials | `gate`'s `GATE_APP_ID`, and whether it holds `GATE_APP_PRIVATE_KEY` | asking the owner to confirm, and so the App's creation |
| `R-GATE-80`, `R-GATE-67`; the App-table rows for a run `R-GATE-76` covers, a refused input or conflict, and a state citing `R-GATE-71` | every read the rows above name | asking the owner to confirm, and so the App's creation |
| `R-GATE-39` | the account GitHub answers as the created App's owner | the first setting the run writes |

## `ARCHITECTURE.md` lines citing a withdrawn id

At `74c9337a`, `grep -n 'R-GATE-\(26\|36\|47\|48\|70\|72\|73\)\b' ARCHITECTURE.md` returns no
line. No `ARCHITECTURE.md` line cites an id this card withdraws.

## What a test claiming each row asserts

The change card cut from these rows after ratification claims each (`D17` rule 6.1). For each new
or changed in-scope row, the table gives the outcome a test claiming it asserts, and one run that
violates the row and fails that assertion.

- **"The request log"** is the record of requests the forge's and GitHub's stand-in received
  during the run, in order, with the time of each and of its answer.
- **"Refused late"** means the stand-in refuses one read after it has confirmed the run's first
  write.
- **"Left unanswered"** means the stand-in carries out a write and never answers it.

Where a row changed only by a citation re-pointed to a replacement, the case named discriminates
that row. Some point to #1646's journal, `docs/journal/2026-12-08-1647-1646-setup-gate-unshown-objects.md`,
by line.

| Row | The test asserts | A violating run that fails it |
|---|---|---|
| `R-GATE-77` | after a run given an App id and key file on an empty repository, each setting `R-GATE-11` to `R-GATE-15` and `R-GATE-37` names reads back as named, no other setting changed, and the exit is 0 | a run that also changes the default branch's protection |
| `R-GATE-78` | in a run creating an App, the output holds the confirmation request exactly once, and the App is created after the one confirmation | a run that asks twice |
| `R-GATE-79` | with the visibility read refused with 403 before any write, the request log holds no write, the output names that read, and the exit is non-zero | a run that writes `gate` and then refuses |
| `R-GATE-79`, no answer | with the visibility read left unanswered past the run's wait, the same | a run that writes `gate` once the wait ends |
| `R-GATE-79`, workflow | with the workflow absent from the default branch, the request log holds no write and the output says why | a run that writes `gate` and then reports the missing workflow |
| `R-GATE-80` | a no-App-id run meeting a conflict prints no confirmation request and creates no App | a run that prints a confirmation request, then refuses |
| `R-GATE-81` | with the ruleset write refused, the output names the ruleset and the forge's reason | a run that exits non-zero naming nothing |
| `R-GATE-81`, late | with `GATE_APP_ID` read as another value, its write refused with 422, and then the ruleset read refused, the output names `GATE_APP_ID` and the forge's reason, and says it cannot tell whether the ruleset holds | a run that says the ruleset does not hold |
| `R-GATE-82` | with `gate` confirmed and the event-policy read refused late, the request log holds no write after the refusal, the output names the refused read and says it cannot tell whether its settings hold, and the exit is non-zero | a run that writes the ruleset after the refusal |
| `R-GATE-82`, over `R-GATE-79` | with `gate` confirmed, the default branch then moved to a commit without the workflow, and the ruleset read refused, the outcome is `R-GATE-82`'s | a run that reports it wrote no setting |
| `R-GATE-83` | in the request log, no request is sent between a write's sending and its answer, and none awaits an answer when a write is sent | a run that reads `gate` while its write of `gate` awaits an answer |
| `R-GATE-84` | with the write of `gate` left unanswered, the request log holds no request after it, the output names the write and says it cannot tell whether it was carried out, and the exit is non-zero | a run that goes on to write the variable |
| `R-GATE-85` | in a run whose App's two credential writes the forge confirms, the output names an installation page for the App | a run that names none |
| `R-GATE-86` | in a run whose `GATE_APP_PRIVATE_KEY` write is left unanswered, the output says the App remains and that it cannot tell whether a later run keeps it | a run that says a later run keeps it |
| states: precedence rule 2 | with a write left unanswered in a repository that also holds a drifted `GATE_APP_ID`, the request log holds no later write | a run that rewrites `GATE_APP_ID` after the unanswered write |
| states: precedence rule 3 | a run given an App id, with a drifted `GATE_APP_ID` and a read refused late before it reaches that variable, writes nothing after the refusal | a run that rewrites `GATE_APP_ID` after the refusal |
| states: the definitions | a 404 on the `gate` environment in a repository without one is read as absence and the run exits 0; a 5xx on that read refuses; a 422 on a write is refused and the run goes on; a 502 on a write leaves it unconfirmed | a run that refuses on the 404, or goes on after the 502 |
| states: every setting absent | as `R-GATE-77` | as `R-GATE-77` |
| states: the workflow not on the default branch | as `R-GATE-79`, workflow | as there |
| states: refused read before the first write | as `R-GATE-79` | as `R-GATE-79` |
| states: refused read after the first write | as `R-GATE-82`, and the output names `gate` as confirmed | a run that names the refused read but not `gate` |
| states: an unconfirmed write | as `R-GATE-84`; where the unanswered write creates a ruleset, the output also says a later run may find one it cannot show `rigger setup-gate` wrote | a run that says nothing of a later run |
| states: a setting already holding | `GATE_APP_ID` already holding the App id given reads back unchanged | a run that leaves it holding a different value |
| states: an event policy not written by the verb, no conflict | the policy reads back unchanged and the settings hold | a run that changes the policy |
| states: private plan, 403 read before the first write | the request log holds no write, the output names the read, and the exit is non-zero | a run that writes `gate` first |
| states: private plan, 403 write | the output names each refused setting and the forge's reason, and no ruleset is written | a run that writes the ruleset |
| states: token whose reads are refused, the first before the first write | the request log holds no write, and the exit is non-zero | a run that writes `gate` first |
| states: token that cannot write | as the private-plan 403-write row | as there |
| states: stopped partway, by a late refused read | after a run refused late having confirmed `gate` and kept the fact of a ruleset it created, a later run with every read answered makes the settings hold, writes no second ruleset, and exits 0 | a later run that writes a second ruleset |
| states: stopped partway, by an unconfirmed write | after a run whose ruleset creation was left unanswered, a later run in the same checkout refuses on that ruleset as one it cannot show it wrote | a later run that adopts the ruleset |
| states: a checkout holding nothing kept | as #1646's journal, line 145 | as there |
| second table: the two inherited-ruleset rows | as #1646's journal, lines 155 and 156 | as there |
| second table: classic branch protection | as #1646's journal, line 157 | as there |
| App table: precedence | a no-App-id run whose ruleset read is refused after it asks to confirm, in a repository holding a conflicting ruleset, creates no App, names the refused read, and exits non-zero | a run that creates the App after the refusal |
| App table: the user's and the organization's repository | as `R-GATE-85`, with the App owned by the repository's owner | a run that names no installation page |
| App table: the App under another account | the output names both accounts, says the App remains and a later run does not keep it, and gives no installation page | a run that gives an installation page |
| App table: `gate` holding one credential alone | a confirmation request is printed and an App created | a run that keeps the half-held App |
| App table: an App id given | no confirmation request is printed | a run that prints one |
| App table: ending after confirmation, before the creation request | with the run stopped by a signal after the owner confirms and before it requests creation, GitHub holds no new App, and a later run prints a new confirmation request | a later run that requests creation with no new confirmation |
| App table: a credential write refused | with `GATE_APP_PRIVATE_KEY`'s write refused with 422 and every read answered, the output names it and the forge's reason, says the App remains and a later run does not keep it, and gives no installation page | a run that gives an installation page |
| App table: both credentials confirmed, a later write refused | the output names the refused setting, names the installation page, and says a later run keeps the App | a run that says a later run does not keep it |
| App table: read refused after asking, before creation | with no creation request sent, the request log holds no creation request or write after the refusal, the output names the refused read, and the exit is non-zero | a run that requests the creation after the refusal |
| App table: creation unconfirmed | with the creation request left unanswered, the request log holds no later request, the output says it cannot tell whether GitHub created an App and names the account's GitHub Apps, and the exit is non-zero | a run that waits without end, or writes `gate` |
| App table: credential write unconfirmed | with `GATE_APP_PRIVATE_KEY`'s write left unanswered, the output names the App, where to delete it and the write, says it cannot tell whether a later run keeps it, and gives no installation page | a run that gives an installation page |
| App table: read refused after creation, before both credentials confirmed | with `GATE_APP_ID` confirmed and the next read refused, the output names the App and where to delete it, the refused read and `GATE_APP_ID`, says the App remains and a later run does not keep it, and gives no installation page | a run that gives an installation page |
| App table: read refused after both credentials confirmed | the output names the installation page and says a later run keeps the App, and the exit is non-zero | a run that says a later run does not keep it |
| App table: the App not installed | the exit is 0 and the output names the installation page | a run that names none |
| App table: the App installed beyond the repository | the output tells the owner to install it on the config's repository alone | a run that names no repository |
| App table: a run `R-GATE-76` covers | a descendant no-App-id run prints no confirmation request | a descendant run that prints one |
| App table: refused input, conflict, or read refused before asking | no confirmation request printed, no App created, the exit is non-zero | a run that prints a confirmation request first |
| App table: a state citing `R-GATE-71` | as #1646's journal, line 135 | as there |
| `R-GATE-23`, `R-GATE-24`, `R-GATE-60`, `R-GATE-65`, `R-GATE-67`, `R-GATE-69` | as #1646's journal, lines 164, 165, 167, 168, 169 and 170 | as there |
| `R-GATE-71` | as #1646's journal, line 134 | as there |

## What it costs

- Under `R-GATE-83` a run sends nothing else while a write awaits its answer, so it is slower than
  one that overlaps requests. That is the price of every late outcome resting on what the run
  observed.
- A write left unanswered ends the run. A rerun completes from the state it finds. A ruleset or
  policy whose creation went unanswered and was carried out is one a later run cannot show it
  wrote, so that rerun refuses on it until the owner removes it.
- A no-App-id run stopped by a late refused read, or by an unconfirmed credential write, can leave
  an App no run keeps. The owner deletes it, as for a refused credential write.
- The rows above that need a read before a write bind the structure to an order it does not fix
  today.

## Out of scope

- **A write the forge refuses partway.** The states row for a run that stopped partway holds it.
- **An answer showing absent a setting the run wrote.** `R-GATE-24` and `R-GATE-81` hold it.
- **The repository changing during a run.** The states table leaves two runs at once out, and the
  App table a setting changing while the run waits. A workflow removed after the run read it, with
  no read refused, is one such change: `R-GATE-19` holds of the read the run made. With a read
  refused late, `R-GATE-82` decides.
- **The code and its tests.** The change card cut from this proposal holds them.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each report 0
findings. `npm run matrix` leaves `docs/derived/test-matrix.md` unchanged.
