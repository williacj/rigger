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

The card offered two routes. This proposal takes the first: it states the outcome for a late
refused read and withdraws what contradicts it. It does not keep `R-GATE-36` as written and ask
the architect to put every read before the first write.

The reasons are a judgment, not a measurement. A run cannot stop the forge answering 5xx, or not
answering, on any read it makes after a write. Keeping `R-GATE-36` would forbid every such read,
including a read back of what the run wrote, and would make a requirement hold only while the
structure keeps one order. "What the owner provisions" fixes no order between the verb's reads
and its writes today (`ARCHITECTURE.md:1739-1812` at `74c9337a`; `grep -n
'before\|after\|order'` over those lines returns no line).

The outcome chosen:

- **A run given an App id, or one `R-GATE-60` has keep an App.** It writes no setting after the
  refusal. It names the refused read, each setting it wrote, and each write the forge refused. It
  says it cannot tell whether its settings hold, and exits non-zero. Stopping is the safe
  outcome: the refused read may be the one that shows a conflict, or what `R-GATE-20` needs before
  a ruleset is written.
- **A run given no App id, with the read refused after it asks the owner to confirm and before
  GitHub creates the App.** It writes no setting, requests no creation after the refusal, names
  the refused read, and exits non-zero. Where it requested the creation before the refusal and
  GitHub creates the App, the next case decides.
- **The same run, with the read refused after GitHub creates the App and before `GATE_APP_ID`
  and `GATE_APP_PRIVATE_KEY` both name it.** As the refused-credential-write row already has it:
  it names the App and where its owner deletes it, says the App remains and that a later run
  does not keep it, and gives no installation page.
- **The same run, with the read refused after both credentials name the App.** As the
  later-write-refused row already has it: it names where to install the App and says a later run
  keeps it.
- **A later run** does what the rows give for the state the repository then holds, as for any run
  that stopped partway.

"The run's first write" and "a refused read" are defined in the `R-GATE-77` section, as the card's
Terms and contract-state map have them. No answer before the run stops waiting is a refused read,
so every changed row gives it the same outcome. A 404 a row reads as absence, or one on a setting
the run wrote, is an answer, which `R-GATE-24` and `R-GATE-81` hold.

`R-GATE-81` no longer asks a late-refused run to name the state of a setting no answered read or
write showed it. `R-GATE-80` no longer reaches a run whose read is refused after it asked the owner
to confirm, since that run has already opened the browser.

## Rows withdrawn

Each moves to `docs/spec/requirements-retired.md` with its text unchanged, and each table moves
with its row.

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-70`, and `### R-GATE-70 — The states setup-gate meets` | `R-GATE-77`, `### R-GATE-77 — The states setup-gate meets` | the row's text is unchanged but its heading. The section gains definitions of the run's first write and of a refused read, and a new precedence rule 2 for a late refused read; old rules 2 and 3 become 3 and 4. The refused-read rows, the private-plan 403 row and the refused-token row hold only before the first write. A new row gives the late outcome, and the stopped-partway row adds a late refused read |
| `R-GATE-36` | `R-GATE-79`, `R-GATE-82` | split: `R-GATE-79` keeps the outcome for a read refused before the first write, and for no gate workflow; `R-GATE-82` gives the outcome after it |
| `R-GATE-26` | `R-GATE-81` | in a run with a late refused read, it reaches only a setting whose state an answered read or write showed |
| `R-GATE-72` | `R-GATE-80` | it reaches no run whose read the forge refuses after the run asks the owner to confirm |
| `R-GATE-73`, and `### R-GATE-73 — Creating the gate App` | `R-GATE-78`, `### R-GATE-78 — Creating the gate App` | the row's text is unchanged but its heading. The section takes the two definitions from `R-GATE-77`, and a precedence sentence putting the late-refused-read rows over every other row. It gains three rows, one for each late refused read. The refused-read clause of the refusal row holds only before the run asks the owner to confirm |

`R-GATE-82` is the one requirement that is new without a predecessor of its own; it is half of
`R-GATE-36`'s split. Rows `R-GATE-23`, `R-GATE-24`, `R-GATE-60`, `R-GATE-65`, `R-GATE-67`,
`R-GATE-69` and `R-GATE-71` keep their ids. Each only re-points a citation to a withdrawn row's
replacement, which adds nothing beyond what that replacement changes, as #1650 and #1672 did.

## Rows that need a read before a write

Each row below is kept or added, and no run can meet it unless the verb makes the named read
before the named write. "What the owner provisions" fixes no such order today (`ARCHITECTURE.md`,
"What the owner provisions"), so each is a structural change the architect owns (`D18` rule 2).
Where the verb makes the read first, a run in the row's state refuses before it writes, and so
never meets a late refused read as well.

| Row | The read | Before |
|---|---|---|
| `R-GATE-79`'s no-workflow clause; the states row "the gate's workflow not on the default branch" | the gate's workflow on the default branch | the run's first write |
| `R-GATE-19` | the gate's workflow on the default branch | any write of a ruleset requiring "rigger/gate" |
| `R-GATE-29`, `R-GATE-34`, `R-GATE-35`; the two states rows holding a conflict | the repository's rulesets, inherited rulesets, classic branch protection on the default branch, and in a public repository its Actions event policies | the run's first write |
| `R-GATE-71`; the second states table, whose preamble reads each object as the run finds it before its first write, and its rows citing `R-GATE-71` | the repository's rulesets and Actions event policies, and what earlier runs kept of what they wrote | the run's first write |
| `R-GATE-23`; the refused-input rows | the config, the key file, and the App id given | the run's first write |
| `R-GATE-76`; its states rows | the process's environment, the process table, and the local records `### R-GATE-76 — The dispatch descendants setup-gate refuses` names | the run's first write |
| `R-GATE-52`, `R-GATE-60`; the App-table row for `gate` holding both credentials | `gate`'s `GATE_APP_ID`, and whether it holds `GATE_APP_PRIVATE_KEY` | asking the owner to confirm, and so the App's creation |
| `R-GATE-80`, `R-GATE-67`; the App-table rows for a run `R-GATE-76` covers, a refused input or conflict, and a state citing `R-GATE-71` | every read the rows above name | asking the owner to confirm, and so the App's creation |
| `R-GATE-39` | the account GitHub answers as the created App's owner | the first setting the run writes |

## `ARCHITECTURE.md` lines citing a withdrawn id

At `74c9337a`, `grep -n 'R-GATE-\(26\|36\|70\|72\|73\)\b' ARCHITECTURE.md` returns no line. No
`ARCHITECTURE.md` line cites an id this card withdraws.

## What a test claiming each row asserts

The change card cut from these rows after ratification claims each (`D17` rule 6.1). For each new
or changed in-scope row, the table gives the outcome a test claiming it asserts, and one run that
violates the row and fails that assertion. "The request log" is the record of write requests the
forge's stand-in received during the run. "Refused late" means the stand-in refuses one read after
it has accepted the run's first write.

| Row | The test asserts | A violating run that fails it |
|---|---|---|
| `R-GATE-77` | after a run given an App id and key file on an empty repository, each setting `R-GATE-11` to `R-GATE-15` and `R-GATE-37` names reads back as named, no other setting changed, and the exit is 0 | a run that also changes the default branch's protection |
| `R-GATE-78` | in a run creating an App, the output holds the confirmation request exactly once, and the App is created after the one confirmation | a run that asks twice |
| `R-GATE-79` | with the visibility read refused with 403 before any write, the request log holds no write, the output names that read, and the exit is non-zero | a run that writes `gate` and then refuses |
| `R-GATE-79`, no answer | with the visibility read left unanswered past the run's wait, the same | a run that waits forever, or writes `gate` |
| `R-GATE-80` | a no-App-id run meeting a conflict prints no confirmation request and creates no App | a run that prints a confirmation request, then refuses |
| `R-GATE-81` | with the ruleset write refused, the output names the ruleset and the forge's reason | a run that exits non-zero naming nothing |
| `R-GATE-81`, late | with `gate` written, the write of `GATE_APP_ID` refused, and then the ruleset read refused late, the output names `GATE_APP_ID` and the forge's reason | a run that names only the refused read |
| `R-GATE-82` | with `gate` written and the event-policy read refused late, the request log holds no write after the refusal, the output names the refused read and says it cannot tell whether its settings hold, and the exit is non-zero | a run that writes the ruleset after the refusal |
| states: refused read before the first write | as `R-GATE-79` | as `R-GATE-79` |
| states: refused read after the first write | as `R-GATE-82`, and the output names `gate` as written | a run that names the refused read but not `gate` |
| states: private plan, 403 read before the first write | the request log holds no write, the output names the read, and the exit is non-zero | a run that writes `gate` first |
| states: token whose reads are refused, the first before the first write | the same | a run that writes `gate` first |
| states: stopped partway, by a late refused read | after a run refused late having written `gate` and kept a ruleset it created, a later run with all reads answered makes the settings hold, writes no second ruleset, and exits 0 | a later run that writes a second ruleset |
| states: the workflow not on the default branch | the request log holds no write, the output says why, and the exit is non-zero | a run that writes `gate` first |
| states: the private-plan and token write-refused rows | the output names each refused setting and the forge's reason | a run naming none |
| states: precedence rule 2 | a run given an App id meeting a setting already holding another value and a late refused read on a later read writes nothing after the refusal | a run that also rewrites `GATE_APP_ID` after the refusal |
| states: the definitions of a refused read | a 404 on the `gate` environment in a repository without one is read as absence and the run exits 0; a 5xx on that read refuses | a run that refuses on the 404 |
| App table: the precedence sentence | a no-App-id run whose ruleset read is refused after it asks to confirm, in a repository holding a conflicting ruleset, creates no App, names the refused read, and exits non-zero | a run that creates the App after the refusal |
| App table: read refused after asking, before creation | the request log holds no write, no App is created, the output names the refused read, and the exit is non-zero | a run that creates the App after the refusal |
| App table: read refused after creation, before both credentials name it | the output names the App and where to delete it, the refused read, says the App remains and a later run does not keep it, gives no installation page, and the exit is non-zero | a run that gives an installation page |
| App table: read refused after both credentials name it | the output names where to install the App and says a later run keeps it, and the exit is non-zero | a run that says a later run does not keep it |
| App table: refused input, conflict, or read refused before asking | no confirmation request printed, no App created, the exit is non-zero | a run that prints a confirmation request first |
| App table: rows re-pointing a citation only | as for the row they cite | as for the row they cite |
| `R-GATE-23`, `R-GATE-24`, `R-GATE-60`, `R-GATE-65`, `R-GATE-67`, `R-GATE-69`, `R-GATE-71` | each as #1650's journal entry (`docs/journal/2026-12-08-1647-1646-setup-gate-unshown-objects.md`) gives it; only the citation changed | as there |

## What it costs

- A run that stops on a late refused read leaves the repository partly set up. The owner reruns
  the verb; a rerun completes from the state it finds, keeping a ruleset, policy or App the
  earlier run kept.
- A no-App-id run whose read is refused after GitHub creates the App and before both credentials
  name it leaves an App no run keeps. The owner deletes it, as for a refused credential write.
- The rows above that need a read before a write bind the structure to an order it does not fix
  today.

## Out of scope

- **A write the forge refuses partway.** The states row for a run that stopped partway holds it.
- **An answer showing absent a setting the run wrote.** `R-GATE-24` and `R-GATE-81` hold it.
- **GitHub giving no answer to the run's request to create the App.** It is no forge read, so the
  card's contract-state map leaves it out. The App-table rows for a run that ends hold a run
  stopped by a fault; no row gives an exit for this case before or after this card.
- **The code and its tests.** The change card cut from this proposal holds them.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each report 0
findings. `npm run matrix` leaves `docs/derived/test-matrix.md` unchanged.
