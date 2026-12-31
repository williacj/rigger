ABOUTME: Records how card 1646 drafted the setup-gate states rows for a ruleset or event policy a run cannot show it wrote, what it withdrew, and the structural changes it names for the architect.

# Rows for what `rigger setup-gate` cannot show it wrote

Card 1646 asks the `R-GATE-10` states table to say what `rigger setup-gate` does where it cannot
show it wrote a ruleset or an Actions event policy, where it cannot read what earlier runs kept,
and where it wrote something it can no longer identify. Read at `origin/main` `27c07039`. Done
means every acceptance item met at the head, with `npm test` green.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull
request and that pull request merges (`D37` rules 4 and 7; `docs/spec/requirements.md`, preamble).

## The choice for each case

For each case on the card, the proposal states the outcome #1585's structure gives, except where
the requirement is right and the structure moves.

- **An object holding the verb's name, or an own ruleset requiring "rigger/gate", that the run
  cannot show it wrote.** The run refuses, as the structure has it. Proceeding would let a run
  from another checkout, or one whose kept fact was lost, write a second ruleset or policy.
  `R-GATE-74` forbids that.
- **An inherited ruleset holding the name, and a private repository's policy holding it.** The
  name decides nothing. The verb writes no inherited ruleset, and no policy in a private
  repository, so neither can be one it wrote and would duplicate. Refusing would block setup for
  an object the verb can never change. This departs from the structure's unqualified name test.
- **A checkout holding nothing kept, whether nothing was ever kept or it was lost.** No refusal.
  A fresh checkout's first run and a run whose state directory was deleted see the same thing, so
  they share one row. Every object present is one the run cannot show it wrote, and the other
  rows decide. A fresh clone of a repository earlier runs set up therefore refuses on the
  verb's own named ruleset, which is the safe outcome. Refusing on the absence itself would block
  every first run.
- **What earlier runs kept, existing and unreadable.** The run refuses, as the structure has it.
- **A creation the forge accepted and the run could not keep.** The run names it, says it could
  not keep the fact and that a later run cannot show it wrote it, and exits non-zero. A zero exit
  would hide a fault that makes every later run refuse on that object.
- **A renamed object the verb wrote that holds neither its name nor a rule requiring
  "rigger/gate".** Out of scope. Nothing the run can read tells it from a person's, and refusing
  on every such policy would refuse on any person's.
- **A no-App-id run meeting one of the new refusals.** It opens no browser, asks for no
  confirmation and creates no App, as for every other refusal. Creating an App the run then
  cannot use would leave the owner one to delete.

**The count is a property of the objects, not of the run reading them.** Round 1's judges found
that `R-GATE-74` left out an object "the run cannot show it wrote". Checkout A could show a
renamed policy P, so P re-entered the count after checkout B had written Q. `R-GATE-74` now
leaves out each object that, at any time after the verb wrote it, held neither its name nor, for
a ruleset, a rule requiring "rigger/gate". Membership no longer depends on which checkout reads
it. An object renamed back, or given its rule again, stays out. Every other row keeps the count:
an in-scope ruleset holds the name or a rule requiring "rigger/gate", and an in-scope policy holds
the name. A run that cannot show it wrote one of those refuses, and a run that can show it changes
it by its identity and writes no second one.

**Precedence.** The `R-GATE-70` tables state which row decides where a run meets several:

1. a run `R-GATE-22` covers;
2. any row writing no setting. The run names what each such row has it name, wherever it could
   read that row's state, so `R-GATE-29`'s "each conflict it found" and the name refusals all
   survive together;
3. the rest. A non-zero exit wins, and where rows differ over a write, the run makes none. That
   resolves a drifted policy the run can show it wrote in a repository now private. The
   drift row now names a public repository, and the private row says the run changes no policy.

The second table reads each ruleset, branch protection and policy as the run finds it before its
first write. So a policy the run itself creates, and then cannot keep the fact of, never meets a
refusal row afterwards. The row for that case decides it, and the run exits non-zero having
written it (round 2, item 15). A refusal whose state arises only after a first write, such as a
read the forge refuses midway, is not this card's: #1652 holds that case.

The `R-GATE-73` table gains rule 1, and a sentence putting a row that creates no App over one
that creates one. `R-GATE-72` now reads off the `R-GATE-70` table: every row there that writes no
setting also keeps the browser closed. That replaces a list of five citations with one condition,
and covers the same runs: the descendant, refused-input, conflict, refused-read and `R-GATE-71`
rows.

**Retries.** The row for a run that ended partway no longer says what a later run can show. It
has the later run follow what it reads of what earlier runs kept, so a retry from another
checkout, or with unreadable kept facts, takes the rows for what it can show.

## Rows withdrawn

Each moves to `docs/spec/requirements-retired.md` with its text unchanged, and each table moves
with its row.

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-10`, and `### R-GATE-10 — The states setup-gate meets` | `R-GATE-70`, `### R-GATE-70 — The states setup-gate meets` | the row's text is unchanged but its heading. The section gains the "can show" definition and the precedence list. Its first table rewrites four rows and adds three. A second table, one column to each condition, holds eleven in-scope and two out-of-scope rows for the rulesets, branch protection and policies the run finds. They replace the rows for a ruleset or policy the verb wrote and the row for a ruleset or branch protection requiring "rigger/gate" |
| `R-GATE-27` | `R-GATE-74` | the count leaves out each object that, at any time since the verb wrote it, held neither its name nor, for a ruleset, a rule requiring "rigger/gate" |
| `R-GATE-38`, and `### R-GATE-38 — Creating the gate App` | `R-GATE-73`, `### R-GATE-73 — Creating the gate App` | the row's text is unchanged but its heading. The table gains a row for the new refusals, the `R-GATE-22` precedence sentence, and the rule that a row creating no App decides over one creating one |
| `R-GATE-51` | `R-GATE-72` | it reads its refusals off the `R-GATE-70` table, which adds the `R-GATE-71` rows to the four it named |

`R-GATE-71` and `R-GATE-75` are new. Rows `R-GATE-23`, `R-GATE-24`, `R-GATE-26`, `R-GATE-60`,
`R-GATE-65`, `R-GATE-67` and `R-GATE-69` keep their ids: each only re-points a citation to a
withdrawn row's replacement, which adds nothing beyond what that replacement changes.

## `ARCHITECTURE.md` lines citing a withdrawn id

At `27c07039`, `grep -n 'R-GATE-\(10\|27\|38\|51\)\b' ARCHITECTURE.md` returns one line.

| Line | Cites | Replace with |
|---|---|---|
| `ARCHITECTURE.md:1198` | `R-GATE-10` | `R-GATE-70` |

## Structural changes the rows need, for the architect

Each row below gives an outcome that differs from what "What the owner provisions" or "L0's call
events" has the verb do. The proposal names the change and edits no `ARCHITECTURE.md` line
(`D18` rule 2). Line numbers are at `27c07039`.

| Row | What the structure does today | The change it needs |
|---|---|---|
| a checkout holding nothing kept, never or lost | `readEvents` (`src/observation/sink.mjs:252`) reads the stream with `readFileSync`, which throws on an absent file, so the bullet at `ARCHITECTURE.md:1247` refuses | an absent stream, or one holding no `settings.created`, reads as nothing kept; only an existing stream the verb cannot read refuses. Assumption: the verb's own `call.end` events may create the stream before it is read back. A first run from a fresh checkout, or after the state directory is deleted, that refuses falsifies the row either way |
| a ruleset inherited from the organization or enterprise, holding the verb's name | the name test at `ARCHITECTURE.md:1240` covers "a ruleset or policy holding that name", whatever its source | the name test reads only the repository's own rulesets |
| a private repository holding a policy with the verb's name | the same name test covers every policy, whatever the repository's visibility | the name test refuses on no policy in a private repository |
| a private repository holding a policy the run can show it wrote, drifted | `ARCHITECTURE.md:1239` has the verb change a policy by the id an event names, whatever the visibility | the verb changes no policy in a private repository |
| the renamed ruleset in the out-of-scope row | `ARCHITECTURE.md:1243-1246` says a ruleset the verb wrote from another checkout, renamed since, "is never duplicated" | narrow that sentence: it holds where the renamed ruleset still requires "rigger/gate". A ruleset renamed and stripped of every such rule may be duplicated, as the out-of-scope row has it |
| several refusals in one run (precedence rule 2) | each bullet at `ARCHITECTURE.md:1240-1248` has the run name the one object it refuses on | the run names every refusal whose state it could read, so it finishes those reads before it reports |
| a no-App-id run meeting a row citing `R-GATE-71` | no section places the App-creation flow | when it is placed, the reads, the kept-fact read and the ownership tests come before the browser opens |
| a creation the forge accepted and the run could not keep | `ARCHITECTURE.md:2537-2538` marks the side's failure `made`, has the verb name the unrecorded event, and says the next run "finds that ruleset or policy by its name alone, and refuses" | replace that sentence with one instruction: the creating run names the ruleset or policy, says it could not keep that fact and that a later run cannot show it wrote it, and exits non-zero; a later run treats that object as one it cannot show it wrote, and does what the `R-GATE-70` second table gives for it. So it refuses on its own ruleset only where that ruleset still holds the verb's name or requires "rigger/gate", and on a policy only where the repository is public and the policy holds the name. It leaves a private repository's policy unchanged. Where a renamed object has lost those signals, the later run meets the second table's out-of-scope rows and may write a new object. `R-GATE-74` counts that new one, which holds the verb's name, and leaves out the renamed original, so the count stays at one |
| the second table, read before the first write | the bullets at `ARCHITECTURE.md:1236-1248` fix no order between the ownership tests and the run's writes | the verb makes its ownership tests on what it reads before its first write, so a ruleset or policy the run itself creates is never one it refuses on |

The other new rows agree with the structure: the own-ruleset and public-policy refusals with
`ARCHITECTURE.md:1240` and `:1243`, and the unreadable-stream refusal with `:1247`.

## What a test claiming each row asserts

The change card cut from these rows after ratification claims each (`D17` rule 6.1). For each new
or changed row, the table gives the observable outcome a test claiming it asserts, and one run
that violates the row and fails that assertion (item 24). "The forge's request log" is the record
of write requests the forge received during the run, as a test's stand-in for the forge keeps it.

| Row | The test asserts | A violating run that fails it |
|---|---|---|
| `R-GATE-70` | after a run given an App id and key file on an empty repository, each setting `R-GATE-11` to `R-GATE-15` and `R-GATE-37` names reads back as named, no other setting changed, and the exit is 0 | a run that also changes the repository's default branch protection |
| `R-GATE-71` | in a public repository holding a policy with the verb's name that the run cannot show it wrote, the forge's request log holds no write, the output names the policy and says the run cannot show `rigger setup-gate` wrote it, and the exit is non-zero | a run that prints only the policy's name, with no reason, and exits 1 |
| `R-GATE-72` | a no-App-id run meeting an own ruleset with the verb's name that it cannot show it wrote prints no confirmation request, opens no browser and creates no App | a run that prints a confirmation request without its address, then refuses |
| `R-GATE-73` | in a run creating an App, the output holds the confirmation request exactly once, and the App is created after the one confirmation | a run that asks twice, receives one confirmation and creates one App |
| `R-GATE-74` | A writes policy P; P is renamed; B writes Q; P is renamed back; A runs again. At every run's end, counting by the ids the forge answered and leaving out P, at most one policy and one ruleset remain | B writes Q; a later run in B writes a third policy R before Q is removed, so two count at that run's end |
| `R-GATE-75` | with keeping made to fail after the forge accepts a policy's creation, the output names the policy, says the run could not keep that fact and that a later run cannot show it wrote it, and the exit is non-zero | a run that names the policy and exits 1 without saying it could not keep the fact |
| precedence rule 1 | a run `R-GATE-22` covers, in a repository also holding a conflict, says it refuses because it descends from a dispatch, and the forge's request log holds no write | a descendant run that writes `gate` before refusing |
| precedence rule 2 | a run meeting both an own ruleset with the verb's name it cannot show it wrote and classic branch protection pinned to another App names both, with why, and writes nothing | a run that names only the ruleset |
| precedence rule 3 | in a private repository holding a policy the run can show it wrote, drifted, the forge's request log holds no policy write | a run that restores the policy |
| table one: a setting other than a ruleset or policy already holding what the run makes hold | `GATE_APP_ID` reads back the App id given | a run that leaves `GATE_APP_ID` holding a different value |
| table one: a private repository | no policy is written or changed, and the exit is 0 where the other settings hold | a run that creates a policy in a private repository |
| table one: a run that ended partway | a retry in another checkout, after the earlier run created its ruleset and kept the fact, refuses on that ruleset | a retry in another checkout that reactivates the earlier run's ruleset |
| table one: a checkout holding nothing kept, never or lost | a first run on an empty repository makes its settings hold and exits 0 | a first run that refuses for want of kept facts |
| table one: kept facts existing and unreadable | the forge's request log holds no write, the output names what it cannot read and why, and the exit is non-zero | a run that proceeds as if nothing were kept |
| table one: creation accepted, not kept | as `R-GATE-75`, and the run's own new policy is not refused on as one it cannot show it wrote | a run that, after its write, refuses on its own policy and says it wrote no setting |
| table one: a run `R-GATE-22` covers | the forge's request log holds no write, and the output says the run descends from a dispatch | a descendant run that writes `gate` |
| table two: own ruleset, can show, holding what the run makes hold | the repository holds exactly one ruleset `rigger setup-gate` wrote, active and pinned to the App id given | a run that creates a second ruleset, or leaves it inactive |
| table two: own ruleset, can show, not holding it | the ruleset reads back active, pinned to the App id given, and no second ruleset exists | a run that creates a second ruleset |
| table two: public policy, can show, holding what the run makes hold | the repository holds one policy `rigger setup-gate` wrote, reading back as `R-GATE-15` names it | a run that writes a second policy |
| table two: public policy, can show, not holding it | the policy reads back as `R-GATE-15` names it, and no second policy exists | a run that creates a second policy |
| table two: own ruleset holding the name, cannot show | the forge's request log holds no write, the output names the ruleset and why, the exit is non-zero | a run that adopts the ruleset and pins it |
| table two: own ruleset requiring "rigger/gate", no conflict, cannot show | for a disabled ruleset targeting another branch, the request log holds no write, the output names it and why, the exit is non-zero | a run that writes its own ruleset beside it |
| table two: inherited ruleset holding the name | the settings hold, the inherited ruleset reads back unchanged, and the exit is 0 | a run that refuses on it |
| table two: inherited ruleset requiring "rigger/gate", no conflict | the settings hold and the exit is 0 | a run that refuses |
| table two: classic branch protection requiring "rigger/gate", no conflict | the settings hold, the protection reads back unchanged, and the exit is 0 | a run that changes the protection |
| table two: public policy holding the name, cannot show | the request log holds no write, the output names the policy and why, the exit is non-zero | a run that writes a second policy |
| table two: private policy holding the name, cannot show | the policy reads back unchanged, no policy is written, and the exit is 0 where the other settings hold | a run that refuses |
| table two: the two out-of-scope rows | no entry; out-of-scope rows need none under item 24 | — |
| `R-GATE-73` table: rule 1 and its descendant row | a descendant no-App-id run prints no confirmation request and creates no App | a descendant run that prints a confirmation request |
| `R-GATE-73` table: a state citing `R-GATE-71` | as `R-GATE-72` | as `R-GATE-72` |
| `R-GATE-73` table: a row creating no App decides | a no-App-id run with `GATE_APP_ID` alone in `gate` and a public policy with the verb's name it cannot show it wrote creates no App and refuses | a run that creates an App, then refuses |
| `R-GATE-23` | a run with `rigger.config.mjs` absent writes nothing, names the config and why, and exits non-zero | a run that writes `gate` first |
| `R-GATE-24` | a run whose ruleset write the forge refuses exits non-zero | a run that exits 0 with the ruleset absent |
| `R-GATE-26` | that run names the ruleset and the forge's reason | a run that exits non-zero naming nothing |
| `R-GATE-60` | a no-App-id run with both credentials in `gate` prints no confirmation request and leaves `GATE_APP_PRIVATE_KEY` unwritten | a run that asks for confirmation |
| `R-GATE-65` | in a run that creates an App, `GATE_APP_ID` and the ruleset's pin name the created App | a ruleset pinned to another id |
| `R-GATE-67` | a no-App-id run in a writes-no-setting state of the `R-GATE-70` tables prints no confirmation request | a run that asks, then refuses |
| `R-GATE-69` | after a run that creates the App, the `R-GATE-70` settings hold for that App | a run that creates the App and writes nothing else |

## Round 1, and the findings not taken

Round 1's judges (1650#7535491502, 1650#7535497812, 1650#7535499657) ruled items 13, 14, 15, 21,
22 and 24 unmet. The sections above answer each. Two findings were not taken, each for the reason
given here:

- **The definition of "can show" fixes the source of evidence (item 21).** It names what earlier
  runs kept, which is what items 8, 9 and 10 of this card ask the rows to turn on. It names no
  event, stream or record format. The forge cannot say which tool wrote a ruleset or a policy
  (`ARCHITECTURE.md`, "What the owner provisions"). Where it comes to, that is the change that
  reverses the definition, and the row takes a new id then.
- **State cells combine several conditions (spec-style rule 4).** Round 1 argued the combined
  cells were the table's form. Round 2 overruled that; see below.

The author revised item 8 after round 1 (1646#7535544319) to cover a checkout whose kept facts
were lost. The row now covers both.

## Round 2

Round 2's judges (1650#7536083280, 1650#7536073051, 1650#7536076553) ruled items 15, 21, 22
and 24 unmet, and two found state cells combining conditions. The owner's rulings
(1650#7537077828) settled item 21 for the definition as written, and the author narrowed item 24
(1646#7537086047) to one asserted outcome and one failing run per row.

- **Item 15.** The second table reads what the run finds before its first write, so the
  accepted-but-unkept creation keeps its own outcome.
- **Item 22.** The hand-off for `ARCHITECTURE.md:2537-2538` is now one instruction, and the cost
  below agrees with the private-policy row.
- **Spec-style rule 4.** The rows for rulesets, branch protection and policies moved to a second
  table with one column to each condition. Precedence rule 2's five reasons are a list. The
  argument against splitting in round 1 is withdrawn.
- **Item 24.** The test table gives each new or changed row one asserted outcome and one run that
  fails it, using the judges' examples: a confirmation asked twice, a refusal without its reason,
  a confirmation request without its address. A write that leaves a setting as it was is never a
  violating run.

## What it costs

- A repository whose owner already provisioned a ruleset requiring "rigger/gate" by hand, as this
  one has, cannot run `rigger setup-gate` until that ruleset goes. That is the price of never
  duplicating a ruleset the verb wrote from another checkout.
- A creation the run cannot keep, or a lost state directory, makes every later run refuse on the
  verb's own ruleset where it still holds the verb's name or requires "rigger/gate", and on a
  policy where the repository is public and the policy holds the name, until the owner removes
  them. A named policy in a private repository is left as it is. Where a renamed object has lost
  those signals, a later run meets the out-of-scope rows and may write a new object.
  `R-GATE-74` counts that new one, which holds the verb's name, and leaves out the renamed
  original, so the count stays at one.
- A renamed object the verb wrote can still sit beside a second one; the proposal says so rather
  than claiming otherwise.

## Out of scope

- **`R-GATE-22`'s scope.** #1645 holds it. The descendant rows here name their run only by citing
  `R-GATE-22`, so #1645 changes only that citation.
- **How the verb keeps what it created, or tells its objects from another's.** The structure holds
  it (`D18` rule 2).
- **The code and its tests.** The change card cut from #1585's journal holds them.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each report 0
findings. `npm run matrix` leaves `docs/derived/test-matrix.md` unchanged.
