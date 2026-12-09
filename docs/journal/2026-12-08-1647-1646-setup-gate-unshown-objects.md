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

**Precedence.** The `R-GATE-70` table states which row decides where a run meets several:

1. a run `R-GATE-22` covers;
2. any row writing no setting. The run names what each such row has it name, wherever it could
   read that row's state, so `R-GATE-29`'s "each conflict it found" and the name refusals all
   survive together;
3. the rest. A non-zero exit wins, and where rows differ over a write, the run makes none. That
   resolves a drifted policy the run can show it wrote in a repository now private. The
   drift row now names a public repository, and the private row says the run changes no policy.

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
| `R-GATE-10`, and `### R-GATE-10 — The states setup-gate meets` | `R-GATE-70`, `### R-GATE-70 — The states setup-gate meets` | the row's text is unchanged but its heading. The table gains the "can show" definition, the precedence list, ten in-scope rows and one out-of-scope row. It restricts or rewrites six rows and splits the row for a ruleset or branch protection requiring "rigger/gate" into three |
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
| a creation the forge accepted and the run could not keep | `ARCHITECTURE.md:2537` marks the side's failure `made` and has the verb name the unrecorded event | the verb names the ruleset or policy, says it could not keep that fact and that a later run cannot show it wrote it, and exits non-zero |

The other new rows agree with the structure: the own-ruleset and public-policy refusals with
`ARCHITECTURE.md:1240` and `:1243`, and the unreadable-stream refusal with `:1247`.

## What a test claiming each row asserts

The change card cut from these rows after ratification claims each (`D17` rule 6.1). "Settings
read back unchanged" means every ruleset, branch protection, event policy and `gate` setting reads
back as the fixture left it.

| Row | A test asserts | A run that fails it |
|---|---|---|
| `R-GATE-70` | after a run given an App id and key file on an empty repository, each of `R-GATE-11` to `R-GATE-15` and `R-GATE-37` reads back as named, and the exit is 0 | a run that exits 0 leaving `gate` absent |
| `R-GATE-71` | in each state whose row cites it, settings read back unchanged, the output names the ruleset, policy or unreadable kept facts, and the exit is non-zero | a run that writes `gate` before refusing on a named ruleset; a run that refuses without naming the object |
| `R-GATE-72` | a no-App-id run in each writes-no-setting state of the `R-GATE-70` table prints no confirmation address, launches no browser and creates no App | a run that prints the confirmation address, then refuses on a named ruleset |
| `R-GATE-73` | in the runs `R-GATE-66` to `R-GATE-68` cover, the App is created once, after one confirmation | a run that asks twice, or creates before confirmation |
| `R-GATE-74` | the test records the id of every ruleset and policy the verb creates, from the forge's answers, across a sequence of runs from two checkouts. It renames objects between runs. At the end it counts, by those ids, each object that has held the name, or for a ruleset a rule requiring "rigger/gate", at every read since its creation, and finds at most one of each | checkout A writes ruleset R; R is renamed but keeps its rule; checkout B writes a second ruleset. Both count, so two |
| `R-GATE-74`, the returning object | A writes policy P; P is renamed; B writes Q; P is renamed back; A runs again. The count by id is one (Q), and A refuses on Q | A adopts P and writes, or the count includes P |
| `R-GATE-75` | with keeping made to fail after the forge accepts a creation, the output names the object, says it could not keep the fact, says a later run cannot show it wrote it, and the exit is non-zero | a run that exits 0; a run that names the object and exits non-zero but omits either message |
| table: a setting already holding, can show | a second run in the same checkout writes nothing new and creates no second ruleset or policy | a second run that creates a duplicate |
| table: a ruleset the run can show it wrote, drifted | the run restores it by its id and creates no second one | a run that refuses on its own ruleset |
| table: a public repository's policy the run can show it wrote, drifted | the run restores it by its id and creates no second one | a run that creates a second policy |
| table: own ruleset holding the name, cannot show | refusal per `R-GATE-71`, the ruleset unchanged | a run that adopts the ruleset |
| table: inherited ruleset holding the name | the settings hold, the inherited ruleset is unchanged, exit 0 | a run that refuses on it |
| table: own ruleset requiring "rigger/gate", cannot show, active or not, any branch | refusal per `R-GATE-71` | a run that writes its own ruleset beside a disabled one targeting another branch |
| table: inherited ruleset requiring "rigger/gate", no conflict | the settings hold, exit 0 | a run that refuses |
| table: classic branch protection requiring "rigger/gate", no conflict | the settings hold, the protection unchanged, exit 0 | a run that refuses, or changes the protection |
| table: public repository, policy holding the name, cannot show | refusal per `R-GATE-71` | a run that writes a second policy |
| table: private repository, policy holding the name | no policy written, the policy unchanged, exit 0 where the other settings hold | a run that refuses |
| table: private repository | no policy is written or changed, including one the run can show it wrote | a run that restores a drifted policy in a private repository |
| table: renamed object, out of scope | nothing; no test claims an out-of-scope row | — |
| table: a run that ended partway | a retry in the same checkout restores the settings without a duplicate where the creation was kept. A retry in another checkout refuses on the named ruleset | a retry in another checkout that reactivates the earlier run's ruleset |
| table: a checkout holding nothing kept | a first run on an empty repository makes the settings hold and exits 0. After deleting the state directory, a run on a repository holding the verb's named ruleset refuses on it | a first run that refuses for want of kept facts; a run after deletion that adopts the named ruleset |
| table: kept facts existing and unreadable | refusal per `R-GATE-71`, naming what it cannot read | a run that proceeds as if nothing was kept |
| table: creation accepted, not kept | as `R-GATE-75` | as `R-GATE-75` |
| table: a run `R-GATE-22` covers, in either table | a descendant run that also meets a conflict says it refuses because it descends from a dispatch, writes nothing and exits non-zero | a descendant run that opens a browser or writes a setting |
| `R-GATE-73` table: a state citing `R-GATE-71` | as `R-GATE-72` | as `R-GATE-72` |
| `R-GATE-73` table: refusal over creation | a no-App-id run with `GATE_APP_ID` alone in `gate` and an unshown named public policy creates no App and refuses | a run that creates an App, then refuses |
| precedence rule 2 | a run meeting both an unshown named ruleset and a conflicting classic protection writes no setting, names both, and exits non-zero | a run that names only one |
| precedence rule 3 | a run meeting a refused write and an every-setting-absent state writes only what the forge accepts and exits non-zero | a run that exits 0 |
| `R-GATE-23` | a run with `rigger.config.mjs` absent writes no setting, names the config and why, exits non-zero | a run that writes `gate` first |
| `R-GATE-24` | a run whose ruleset write the forge refuses exits non-zero | a run that exits 0 with the ruleset absent |
| `R-GATE-26` | that run names the ruleset and the forge's reason | a run that exits non-zero naming nothing |
| `R-GATE-60` | a no-App-id run with both credentials in `gate` opens no browser, reads no key file, leaves `GATE_APP_PRIVATE_KEY` unchanged, and names the App id | a run that asks for confirmation |
| `R-GATE-65` | in a run that creates an App, `GATE_APP_ID` and the ruleset's pin name the created App | a ruleset pinned to another id |
| `R-GATE-67` | a no-App-id run in a writes-no-setting state of the `R-GATE-70` table asks for no confirmation | a run that asks, then refuses |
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
- **State cells combine several conditions (spec-style rule 4).** A dimensions table varies one
  condition per row against its siblings: own against inherited, public against private, can show
  against cannot. Splitting a state into lead and continuation rows is the form rule 4 gives
  requirement rows, and the ratified states tables write combined state cells throughout.
  `R-GATE-72`, the one requirement row with five conditions, now has one.

The author revised item 8 after round 1 (1646#7535544319) to cover a checkout whose kept facts
were lost. The row now covers both.

## What it costs

- A repository whose owner already provisioned a ruleset requiring "rigger/gate" by hand, as this
  one has, cannot run `rigger setup-gate` until that ruleset goes. That is the price of never
  duplicating a ruleset the verb wrote from another checkout.
- A creation the run cannot keep, or a lost state directory, makes every later run refuse on the
  verb's named objects until the owner removes them.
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
