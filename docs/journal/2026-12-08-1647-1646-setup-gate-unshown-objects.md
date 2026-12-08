ABOUTME: Records how card 1646 drafted the setup-gate states rows for a ruleset or event policy a run cannot show it wrote, what it withdrew, and the structural changes it names for the architect.

# Rows for what `rigger setup-gate` cannot show it wrote

Card 1646 asks the `R-GATE-10` states table to say what `rigger setup-gate` does where it cannot
show it wrote a ruleset or an Actions event policy, where it cannot read what earlier runs kept,
and where it wrote something it can no longer identify. Read at `origin/main` `27c07039`. Done
means every acceptance item met at the head, with `npm test` green.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull
request and that pull request merges (`D37` rules 4 and 7; `docs/spec/requirements.md`, preamble).

## The choice for each case

For each case on the card, the proposal states the outcome #1585's structure gives, except in
three places where the requirement is right and the structure moves.

- **An object holding the verb's name, or an own ruleset requiring "rigger/gate", that the run
  cannot show it wrote.** The run refuses, as the structure has it. Proceeding would let a run
  from another checkout, or one whose kept fact was lost, write a second ruleset or policy.
  `R-GATE-74` forbids that.
- **An inherited ruleset holding the name, and a private repository's policy holding it.** The
  name decides nothing. The verb writes no inherited ruleset, and no policy in a private
  repository, so neither can be one it wrote and would duplicate. Refusing would block setup for
  an object the verb can never change. This departs from the structure's unqualified name test.
- **A checkout where nothing has been kept yet.** No refusal. Every object present is one the run
  cannot show it wrote, and the other rows decide. Refusing here would block every first run.
- **What earlier runs kept, existing and unreadable.** The run refuses, as the structure has it.
- **A creation the forge accepted and the run could not keep.** The run names it, says a later
  run cannot show it wrote it, and exits non-zero. A zero exit would hide a fault that makes every
  later run from that checkout refuse.
- **A renamed object the verb wrote that holds neither its name nor a rule requiring
  "rigger/gate".** Out of scope. Nothing the run can read tells it from a person's, and refusing
  on every such policy would refuse on any person's. `R-GATE-74` leaves it out of its count, so
  no live claim is contradicted.
- **A no-App-id run meeting one of the new refusals.** It opens no browser, asks for no
  confirmation and creates no App, as for every other refusal. Creating an App the run then
  cannot use would leave the owner one to delete.

**Precedence.** The `R-GATE-70` table now states which row decides where a run meets several: a
run `R-GATE-22` covers first, then any row writing no setting, then the rest combined with a
non-zero exit winning. The `R-GATE-73` table gains the same first rule.

## Rows withdrawn

Each moves to `docs/spec/requirements-retired.md` with its text unchanged, and each table moves
with its row.

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-10`, and `### R-GATE-10 — The states setup-gate meets` | `R-GATE-70`, `### R-GATE-70 — The states setup-gate meets` | the row's text is unchanged but its heading; the table gains the "can show" definition, the precedence list, ten in-scope rows and one out-of-scope row, restricts or rewrites five rows, and splits the row for a ruleset or branch protection requiring "rigger/gate" into three |
| `R-GATE-27` | `R-GATE-74` | the count leaves out a renamed ruleset or policy the table marks out of scope |
| `R-GATE-38`, and `### R-GATE-38 — Creating the gate App` | `R-GATE-73`, `### R-GATE-73 — Creating the gate App` | the row's text is unchanged but its heading; the table gains a row for the new refusals and the `R-GATE-22` precedence sentence |
| `R-GATE-51` | `R-GATE-72` | it covers a run `R-GATE-71` has write no setting |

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
(`D18` rule 2).

| Row | What the structure does today | The change it needs |
|---|---|---|
| a checkout in which no run has yet kept anything | `readEvents` (`src/observation/sink.mjs:252`, read at `27c07039`) reads the stream with `readFileSync`, which throws on an absent file, so the bullet at `ARCHITECTURE.md:1247` refuses | an absent stream, or one holding no `settings.created`, reads as nothing kept; only an existing stream the verb cannot read refuses. Assumption: the verb's own `call.end` events may create the stream before it is read back. A first run from a fresh checkout that refuses falsifies the row either way |
| a ruleset inherited from the organization or enterprise, holding the verb's name | the name test at `ARCHITECTURE.md:1240` covers "a ruleset or policy holding that name", whatever its source | the name test reads only the repository's own rulesets |
| a private repository holding a policy with the verb's name | the same name test covers every policy, whatever the repository's visibility | the name test refuses on no policy in a private repository |
| a no-App-id run meeting a row citing `R-GATE-71` | no section places the App-creation flow | when it is placed, the reads, the kept-fact read and the ownership tests come before the browser opens |
| a creation the forge accepted and the run could not keep | `ARCHITECTURE.md:2537` marks the side's failure `made` and has the verb name the unrecorded event | the verb names the ruleset or policy, says a later run cannot show it wrote it, and exits non-zero. Where the structure already exits non-zero on a `made` failure, only the message changes |

The other new rows agree with the structure: the own-ruleset and public-policy refusals with
`ARCHITECTURE.md:1240` and `:1243`, the unreadable-stream refusal with `:1247`, and the
out-of-scope row with the second policy a renamed one leaves.

## What a test claiming each row asserts

The change card cut from these rows after ratification claims each (`D17` rule 6.1).

| Row | A test asserts | A run that fails it |
|---|---|---|
| `R-GATE-70` | the settings `R-GATE-11` to `R-GATE-15` and `R-GATE-37` hold after a run given an App id and key file | a run that exits 0 leaving `gate` absent |
| `R-GATE-71` | in each state whose row cites it, the forge's settings read back unchanged, the output names the object or the unreadable record and why, and the exit is non-zero | a run that writes `gate` before refusing on a named ruleset |
| `R-GATE-72` | a no-App-id run meeting a refusal opens no browser, prints no confirmation address and creates no App | a run that prints the confirmation address, then refuses on a named ruleset |
| `R-GATE-73` | as before, the App is created only after one confirmation in the runs `R-GATE-66` to `R-GATE-68` cover | a run that asks twice |
| `R-GATE-74` | after repeated runs from one checkout, and after a run from a second checkout, the repository holds one ruleset and one policy holding the verb's name | a second-checkout run that creates a second ruleset |
| `R-GATE-75` | with keeping made to fail after the forge accepts a creation, the output names the object and the exit is non-zero | a run that exits 0 |
| table: a setting already holding, can show | a second run in the same checkout writes nothing new and creates no second ruleset or policy | a second run that creates a duplicate |
| table: a ruleset, or a policy, the run can show it wrote, drifted | the run restores it by its id and creates no second one | a run that refuses on its own ruleset |
| table: own ruleset holding the name, cannot show | refusal per `R-GATE-71`, the ruleset unchanged | a run that adopts the ruleset |
| table: inherited ruleset holding the name | the settings hold, the inherited ruleset is unchanged, exit 0 | a run that refuses on it |
| table: own ruleset requiring "rigger/gate", cannot show, active or not, any branch | refusal per `R-GATE-71` | a run that writes its own ruleset beside a disabled one targeting another branch |
| table: inherited ruleset requiring "rigger/gate", no conflict | the settings hold, exit 0 | a run that refuses |
| table: classic branch protection requiring "rigger/gate", no conflict | the settings hold, the protection unchanged, exit 0 | a run that refuses, or changes the protection |
| table: public repository, policy holding the name, cannot show | refusal per `R-GATE-71` | a run that writes a second policy |
| table: private repository, policy holding the name | no policy written, the policy unchanged, exit 0 where the other settings hold | a run that refuses |
| table: renamed object, out of scope | nothing; no test claims an out-of-scope row | — |
| table: a run that ended partway | a later run in the same checkout restores the settings without a duplicate where the creation was kept, and refuses where it was not | a later run that duplicates a ruleset whose creation was not kept |
| table: a checkout with nothing kept | a first run on an empty repository makes the settings hold and exits 0 | a first run that refuses for want of a kept record |
| table: kept record existing and unreadable | refusal per `R-GATE-71`, naming what it cannot read | a run that proceeds as if nothing was kept |
| table: creation accepted, not kept | as `R-GATE-75` | a run that exits 0 |
| table: a run `R-GATE-22` covers, in either table | a descendant run that also meets a conflict names only its descent, writes nothing and exits non-zero | a descendant run that opens a browser |
| `R-GATE-73` table: a state citing `R-GATE-71` | as `R-GATE-72` | as `R-GATE-72` |
| precedence list | a run meeting a conflict and a refused write writes no setting and exits non-zero | a run that writes the settings the forge accepts beside a conflict |
| `R-GATE-23`, `R-GATE-24`, `R-GATE-26`, `R-GATE-60`, `R-GATE-65`, `R-GATE-67`, `R-GATE-69` | what each asserted before; only the cited id moved | as before |

## What it costs

- A repository whose owner already provisioned a ruleset requiring "rigger/gate" by hand, as this
  one has, cannot run `rigger setup-gate` until that ruleset goes. That is the price of never
  duplicating a ruleset the verb wrote from another checkout.
- A creation the run cannot keep makes every later run refuse on that object until the owner
  removes it.
- A renamed event policy the verb wrote can still sit beside a second one; the proposal says so
  rather than claiming otherwise.

## Out of scope

- **`R-GATE-22`'s scope.** #1645 holds it. The descendant rows here name their run only by citing
  `R-GATE-22`, so #1645 changes only that citation.
- **How the verb keeps what it created, or tells its objects from another's.** The structure holds
  it (`D18` rule 2).
- **The code and its tests.** The change card cut from #1585's journal holds them.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each report 0
findings. `npm run matrix` rewrote `docs/derived/test-matrix.md` for the four withdrawn and six
new ids, and a second run leaves it unchanged.
