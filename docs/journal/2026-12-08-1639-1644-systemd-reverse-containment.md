ABOUTME: Records how card 1644's rows were drafted: `rigger doctor`'s systemd unit line fails where
the target lies inside the installed package holding the unit's program, and the rows that join it.

# The unit's line, and a target inside the installed package holding its program

Card 1644 carries the owner's ruling of 2026-12-08: `rigger doctor`'s systemd unit check also fails
where the target lies inside the installed package that holds the unit's program, as the launchd
check does. Read at `origin/main` `27c07039`. Done means every acceptance item of #1644 met at the
head, and the deterministic suite green.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`docs/spec/requirements.md`, preamble).

## What it adds, withdraws and replaces

| Id | What it is | Replaces |
|---|---|---|
| `R-SCHED-97` | the program inside the target fails the line, which names that the program and the target share a tree | `R-SCHED-78` |
| `R-SCHED-98` | lead: where all of `R-SCHED-104` to `R-SCHED-106` hold, the line fails naming the same fault, once; it fixes how paths compare, and cites its dimensions table `### R-SCHED-98` | — |
| `R-SCHED-104` | `R-SCHED-98`'s continuation: the unit is loaded | — |
| `R-SCHED-105` | `R-SCHED-98`'s continuation: the program lies inside an installed Rigger package, which it defines by path segments and `package.json` | — |
| `R-SCHED-106` | `R-SCHED-98`'s continuation: the target is that package's root, or lies beneath it | — |
| `R-SCHED-99` | lead: where `R-SCHED-107`, `R-SCHED-111` and `R-SCHED-108` hold, the line fails, naming the program as the unit gives it and why its real path could not be resolved | — |
| `R-SCHED-107` | `R-SCHED-99`'s continuation: the unit is loaded | — |
| `R-SCHED-111` | `R-SCHED-99`'s continuation: `rigger doctor` reads its program | — |
| `R-SCHED-108` | `R-SCHED-99`'s continuation: the program's real path cannot be resolved | — |
| `R-SCHED-109` | lead: where `R-SCHED-112` to `R-SCHED-115` and `R-SCHED-120` hold, the line fails, naming why the candidate's `package.json` could not be read or parsed | — |
| `R-SCHED-112` | `R-SCHED-109`'s continuation: the unit is loaded | — |
| `R-SCHED-113` | `R-SCHED-109`'s continuation: `rigger doctor` reads its program | — |
| `R-SCHED-114` | `R-SCHED-109`'s continuation: the program's real path resolves | — |
| `R-SCHED-120` | `R-SCHED-109`'s continuation: a directory above that real path is the nearest one `R-SCHED-105` names | — |
| `R-SCHED-115` | `R-SCHED-109`'s continuation: that directory's `package.json` cannot be read or parsed | — |
| `R-SCHED-110` | lead: where `R-SCHED-116` to `R-SCHED-119` and `R-SCHED-121` hold, the line fails, naming why the package's name could not be read | — |
| `R-SCHED-116` | `R-SCHED-110`'s continuation: the unit is loaded | — |
| `R-SCHED-117` | `R-SCHED-110`'s continuation: `rigger doctor` reads its program | — |
| `R-SCHED-118` | `R-SCHED-110`'s continuation: the program's real path resolves | — |
| `R-SCHED-121` | `R-SCHED-110`'s continuation: a directory above that real path is the nearest one `R-SCHED-105` names | — |
| `R-SCHED-119` | `R-SCHED-110`'s continuation: that directory's `package.json` parses to `null` | — |
| `R-SCHED-100` | `R-SCHED-72`'s continuation: no other row names a fault, the new rows included | `R-SCHED-86` |
| `R-SCHED-101` | `R-SCHED-81`'s continuation: no read value shows a fault, the new rows' included | `R-SCHED-89` |
| `R-SCHED-102` | two or more faults fail the line, which names each, the new rows' faults included | `R-SCHED-82` |
| `R-SCHED-103` | `R-SCHED-83`'s continuation: one or more faults shown, the new rows' included | `R-SCHED-92` |

The withdrawn rows move to `docs/spec/requirements-retired.md` with their text unchanged, each
naming its replacement. `npm run check:ids` reports no id allocated twice. `R-SCHED-96` was the
highest `R-SCHED` id in either register at the base, so the new ids start at `R-SCHED-97`.

## Why `R-SCHED-78`'s meaning had to change

`R-SCHED-78` had the line name that the program lies inside the target. The card's table gives two
cases where that arrangement and the new one both hold. In E1 the target is the package's root, so
the program lies inside the target; in B1 the arrangement is stated outright. E1 must give the new
row's fault, and B1 must name one shared-tree fault.

Kept unchanged, `R-SCHED-78` and the new row would have the line name two different things in both
cases. So the two rows must name one fault, and `R-SCHED-78`'s fault had to become that one: "the
program and the target share a tree". That is the fault the launchd check names in both
arrangements. What the line must name changes, so under the preamble's test the row takes a new id,
`R-SCHED-97`. Its condition and its definition of the target are unchanged.

`R-SCHED-98` states that its fault is the one `R-SCHED-97` names, and that the line names it once
where both rows hold. Its table gives E1 as holding and B1 as one fault.

## Each of `R-SCHED-72` to `R-SCHED-96`, under the preamble's test

The test is whether the edit changes what must be true of Rigger, read across the whole document.

| Id | Kept or withdrawn | Why |
|---|---|---|
| `R-SCHED-72` | kept | its own text is unchanged; the conditions it leads are separate rows, and the one that changes, `R-SCHED-86`, takes the new id |
| `R-SCHED-73` | kept | its list of values is untouched. The program's real path and the candidate's `package.json` are not in it. A failed resolution of the first fails the line under `R-SCHED-99`, and a failed read, parse or `name` of the second under `R-SCHED-109` or `R-SCHED-110`, rather than leaving the line neither passing nor failing. The target's path is no such read: `R-SCHED-98` compares it as resolved as far as it exists, and an unresolved part adds no fault |
| `R-SCHED-74` | kept | unchanged condition |
| `R-SCHED-75` | kept | unchanged condition |
| `R-SCHED-76` | kept | unchanged fault |
| `R-SCHED-77` | kept | unchanged fault |
| `R-SCHED-78` | withdrawn, replaced by `R-SCHED-97` | what the line names changes, as the section above argues |
| `R-SCHED-79` | kept | unchanged fault |
| `R-SCHED-80` | kept | unchanged fault |
| `R-SCHED-81` | kept | its own text is unchanged; its changed condition is `R-SCHED-89`, which takes the new id |
| `R-SCHED-82` | withdrawn, replaced by `R-SCHED-102` | the faults it counts gain `R-SCHED-98`'s and `R-SCHED-99`'s, so it governs the line in more cases |
| `R-SCHED-83` | kept | its own text is unchanged; its changed condition is `R-SCHED-92`, which takes the new id |
| `R-SCHED-84` | kept | unaffected: no line where no unit is loaded |
| `R-SCHED-85` | kept | unaffected: no line on other platforms |
| `R-SCHED-86` | withdrawn, replaced by `R-SCHED-100` | the rows that must name no fault for a pass gain `R-SCHED-98` and `R-SCHED-99`, so the line passes in fewer cases |
| `R-SCHED-87` | kept | unchanged condition |
| `R-SCHED-88` | kept | unchanged condition |
| `R-SCHED-89` | withdrawn, replaced by `R-SCHED-101` | the faults that must be absent gain the new rows', so the line neither passes nor fails in fewer cases |
| `R-SCHED-90` | kept | unchanged condition |
| `R-SCHED-91` | kept | unchanged condition |
| `R-SCHED-92` | withdrawn, replaced by `R-SCHED-103` | the faults that may be shown gain the new rows', so `R-SCHED-83` fails the line in more cases |
| `R-SCHED-93` | kept | unaffected: every case in the card's table has the unit loaded and its program read |
| `R-SCHED-94` | kept | unaffected, as `R-SCHED-93` |
| `R-SCHED-95` | kept | unaffected, as `R-SCHED-93` |
| `R-SCHED-96` | kept | unaffected, as `R-SCHED-93` |

The four replaced rows cited the range `R-SCHED-76` to `R-SCHED-80`, or `R-SCHED-76` to
`R-SCHED-83`, which spans the withdrawn `R-SCHED-78` and `R-SCHED-82`. Their replacements list the
ids instead, naming `R-SCHED-97` and `R-SCHED-102` where the ranges held the withdrawn ids. No other
live row, and no line of `ARCHITECTURE.md`, cites any withdrawn id (`git grep` at the base).

## How the rows read across the document, case by case

Rows below are numbered in the order `### R-SCHED-98` gives them, 1 to 13. The card's table, as
its author revised it in rounds 1 and 3 (1644#7535911636, 1644#7535922376 and 1644#7537967113),
maps to them so:

| Card case | Row of `### R-SCHED-98` | Outcome there |
|---|---|---|
| L1, L2, L3 | 10, or 9 or 11 where the target is the root or contains the program; the instances name the three layouts | holds |
| L4 | 8 | no fault |
| L5 | 7 | no fault |
| M1 | 6 | no fault |
| M2 | 5 | no fault |
| M3 | 4 | `R-SCHED-110` fails the line, naming why the package's name could not be read |
| L6 | 2 | no fault |
| N1 | the preamble: only the candidate, the nearest directory, decides, and a farther one is never consulted | as rows 3 to 13 give for the nearer one |
| S1, S2 | the instances: they take the rows for their real paths, 9 to 11 | holds |
| S3 | 2, or 3 to 8 where a directory above the interpreter has the three segments | no fault |
| E1 | 9 | holds, and `R-SCHED-97`'s fault is the same one, named once |
| E2 | 12: the target strictly contains the root | no fault; `R-SCHED-97`'s holds |
| U1 | 1 | `R-SCHED-99` fails the line, naming the program as the unit gives it and why its real path could not be resolved |
| U2 | the preamble: the rows read the target's path resolved as far as it exists | no fault of its own |
| U3 | 3 | `R-SCHED-109` fails the line, naming why it could not be read or parsed |
| B1 | 11, or 9 where the target is the root | holds; the shared-tree fault is named once, beside any other fault |

In every case the table gives as holding or failing, a fault of `R-SCHED-97`, `R-SCHED-98`,
`R-SCHED-99`, `R-SCHED-109` or `R-SCHED-110` holds. `R-SCHED-100` then keeps `R-SCHED-72` from
passing the line, and `R-SCHED-101` keeps `R-SCHED-81` from having it neither pass nor fail. The
line fails under that row, or under `R-SCHED-102` or `R-SCHED-83` where other faults or unread
values join it.

### How every row was checked against every finding class

Rounds 1 and 2 found four classes. I checked each of the 13 rows, and each new or replaced row,
against all four.

1. **One arrangement, two outcomes.** Each row fixes one value in each of five columns, in order:
   the program's real path, the candidate's `package.json`, an `_npx` segment, the target against
   the candidate, and the program against the target. The `package.json` column's seven values
   exclude one another: no candidate, unreadable or unparsable, `null`, another JSON type, an
   object with no string `name`, a string `name` other than Rigger's, and Rigger's exact name.
   The target column's four values do too: equal, strictly beneath, strictly containing, or none
   of these. "Any" marks a column the outcome does not depend on, and "—" one not reached. Any two
   rows differ in a column both fix, so no arrangement meets two. The preamble's sentences on the
   candidate and the target's path say which row decides, and give no outcome of their own. The
   instances add no condition.
2. **An arrangement with no row.** Each column's values cover every state: a path resolves or not,
   a `package.json` that is read and parsed yields one of the six JSON results the column lists,
   and two directories either are equal, nest one way, nest the other, or do neither. A program
   inside the target forces the target to be the root or to contain it, or to lie strictly beneath
   it; rows 9 and 12 say so, and row 13 says the program is never inside. The nameless manifest
   of round 2 now has rows 5 and 6.
3. **Several conditions in one cell or sentence (spec-style rule 4).** Each column holds one
   predicate, and each live row is a lead with one condition per continuation, or a single
   two-condition sentence like `R-SCHED-76`. `R-SCHED-105` defines one term, an installed Rigger
   package, and the rule lets a continuation hold one term's parts.
4. **A witness that survives its row's removal (item 17).** The table under "What a test claiming
   each new row asserts" pairs each witness with the change that removes the row's condition,
   and says why the witness then fails.

I also paired each row with each state the unit's other rows decide. Not enabled, lingering off, a
stop timeout below the bound, or the start limit: the row's fault is named beside that one
(`R-SCHED-102`). A value `R-SCHED-73` lists unread, the program aside: `R-SCHED-103` has
`R-SCHED-83` name both, or `R-SCHED-101` leaves `R-SCHED-81` the line where no row of the table
names a fault. The program unread, the unit not loaded, or the query failing: the preamble hands
the line to `R-SCHED-81`, `R-SCHED-83`, `R-SCHED-84` or `R-SCHED-93`, and no row applies.

## What a test claiming each new row asserts

Each row is claimed by the change card cut from it after ratification (`D17` rule 6.1). The
assertions below drive `doctor`'s check of the unit with the unit's values supplied and the paths
laid out in a temporary directory.

"Healthy" means loaded, enabled, lingering on, every value `R-SCHED-73` lists read, the stop
timeout at the bound and no start-limit failure. A clean unit is healthy, its program lies outside the target, the
target lies outside any candidate, and any candidate's `package.json` parses to an object, so no row of `doctor`'s check of the unit names a fault for it.
Where a row expects a pass, or names only one fault, its setup differs from a clean unit only as it
says, so no other row fails the line. Each row gives one outcome of `rigger doctor`'s
line that the id's row requires, and one implementation behaviour that violates the row, under which
that outcome does not appear. Another row may require the same outcome.

| Id | An outcome the row requires | A violating behaviour, under which that outcome does not appear |
|---|---|---|
| `R-SCHED-97` | a healthy unit whose program lies beneath the target, in a git checkout with no candidate above it, gets a failing line naming only that the program and the target share a tree | the forward comparison is skipped, so the line passes |
| `R-SCHED-98` | a healthy unit in a project's install, with the program outside the target and the target beside the program under the package root, gets a failing line naming only the shared-tree fault, once | the reverse comparison is skipped, so the line passes |
| `R-SCHED-104` | with the L1 paths and no `rigger.service` loaded, no line for the unit is printed | the shared-tree failing line is printed for a unit that is not loaded |
| `R-SCHED-105` | a clean unit, except that its candidate has an `_npx` segment and the target lies beside the program inside the candidate, gets a passing line | any candidate counts as an installed package, so the shared-tree fault fails the line |
| `R-SCHED-106` | a clean unit whose program lies in an installed package, with the target beside the package, gets a passing line | the target's place is ignored, so the shared-tree fault fails the line |
| `R-SCHED-99` | a clean unit, except that its program path is a dangling link, gets a failing line naming only the program as the unit gives it and why its real path could not be resolved | the failed resolution is ignored, so the line passes |
| `R-SCHED-107` | with no `rigger.service` loaded and a dangling program path, no line for the unit is printed | the real-path failing line is printed for a unit that is not loaded |
| `R-SCHED-111` | a clean unit, except that its program cannot be read, gets a line that neither passes nor fails, naming the program as unread | an unread program counts as a failed real-path read, so the line fails |
| `R-SCHED-108` | a clean unit, except that its program path is a dangling link, gets a failing line naming only the program as the unit gives it and why its real path could not be resolved | the failed resolution is ignored, so the line passes |
| `R-SCHED-109` | a clean unit, except that its candidate `package.json` is missing, or holds `{`, gets a failing line naming only why it could not be read or parsed | the error is swallowed, so the line passes |
| `R-SCHED-112` | with no `rigger.service` loaded and a missing candidate `package.json`, no line for the unit is printed | the read-failure line is printed for a unit that is not loaded |
| `R-SCHED-113` | a clean unit, except that its program cannot be read, gets a line that neither passes nor fails, naming no `package.json` failure | the candidate is sought from an unread program and its failure named, so the line fails |
| `R-SCHED-114` | a clean unit, except that its program path is a dangling link, gets a failing line naming no `package.json` failure | a candidate is sought above the unresolved path and its missing `package.json` named, so the line names a `package.json` failure |
| `R-SCHED-120` | a clean unit whose program lies in a git checkout with no candidate above it gets a passing line | a missing candidate counts as an unreadable `package.json`, so the line fails |
| `R-SCHED-115` | a clean unit, except that its candidate `package.json` holds `{`, gets a failing line naming only why it could not be parsed | the parse error is swallowed, so the line passes |
| `R-SCHED-110` | a clean unit, except that its candidate `package.json` holds `null`, gets a failing line naming only why the package's name could not be read | `null` is treated as no package, so the line passes |
| `R-SCHED-116` | with no `rigger.service` loaded and a candidate `package.json` holding `null`, no line for the unit is printed | the name-failure line is printed for a unit that is not loaded |
| `R-SCHED-117` | a clean unit, except that its program cannot be read, gets a line that neither passes nor fails, naming no name failure | the candidate is sought from an unread program and its name failure named, so the line fails |
| `R-SCHED-118` | a clean unit, except that its program path is a dangling link, gets a failing line naming no name failure | a candidate is sought above the unresolved path and a name failure named, so the line names a name failure |
| `R-SCHED-121` | a clean unit whose program lies in a git checkout with no candidate above it gets a passing line | a missing candidate counts as a `null` manifest, so the line fails |
| `R-SCHED-119` | a clean unit, except that its candidate `package.json` holds `[]`, gets a passing line | every non-object manifest is treated as `null`, so the line fails |
| `R-SCHED-100` | a healthy unit in L1 gets a line that does not pass | the old pass condition is kept, without `R-SCHED-97` to `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110`, so the line passes |
| `R-SCHED-101` | a unit with its stop timeout unread, in L1, gets a failing line | the old condition is kept, without the new faults, so the line neither passes nor fails |
| `R-SCHED-102` | a clean unit, except that it is not enabled and its target lies beside the program inside its installed package, gets a failing line naming both faults, the shared-tree one once | the new faults are left out of the count, so the line names one fault |
| `R-SCHED-103` | a clean unit, except that its stop timeout is unread and its candidate `package.json` is missing, gets a failing line naming both | the old condition is kept, without `R-SCHED-109`'s fault, so the line neither passes nor fails |

I checked each row by its third column: under that behaviour, the outcome in the second column does
not appear. This is a reading of the rows, not a run; the change card's tests
make it a run.

## `ARCHITECTURE.md`, and #1648

[#1648](https://github.com/williacj/rigger/issues/1648) carries the delta to `ARCHITECTURE.md`; this card edits no line of it. The sentences narrower
than the new rows are all in "The systemd user unit, on Linux and WSL2, experimentally", in the
table under "`doctor`'s check":

- The host-state row "the unit's program inside the target (`R-SAFE-5`)" names only forward
  containment. It leaves out the target inside the installed package holding the program
  (`R-SCHED-98`), and the reads `R-SCHED-99` makes fail.
- The passing row, "Linux or WSL2, where all of these hold", with its condition "no row below names
  a fault". No row below it names reverse containment or a failed read, so it passes a healthy unit
  in L1, U1, U3 and M3. `R-SCHED-98`, `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110` fail each,
  through `R-SCHED-100`.
- The host-state row "the unit or lingering unreadable, for another reason", which neither passes
  nor fails, can be read to cover the program's real path or the candidate's `package.json`.
  `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110` have a failure of either fail the line.

## Out of scope

- A requirement for the launchd check: the owner's ruling is about the unit.
- The launchd check's layout fault, a program outside an installed package: the ruling names reverse
  containment alone.
- `ARCHITECTURE.md`: [#1648](https://github.com/williacj/rigger/issues/1648) carries it.
- The code and its tests: the change card cut after ratification holds them.

## What it costs

The change card shipping `doctor`'s check of the unit gains a real-path read of the program and
the target, and a read of one `package.json`. The program's read and the manifest's are new ways
for the line to fail. Take a loaded, enabled unit with lingering on and every value `R-SCHED-73`
lists read and healthy, whose program is a dangling link outside the target. At the base,
`R-SCHED-86` found no fault for it, so `R-SCHED-72` had the line pass. Under `R-SCHED-99` that line
now fails, naming the program path as the unit gives it and why its real path could not be
resolved.

## Open questions

1. **Non-blocking, for the owner.** A program outside an installed package can share a tree with the
   target. Where the program lies in an npx cache or a git checkout, and the target lies inside that
   tree without containing the program, neither `R-SCHED-97` nor `R-SCHED-98` names a fault. The
   line then passes although `R-SAFE-5` forbids the arrangement. Rows 2 and 8 of `### R-SCHED-98`
   give it no fault. The launchd check fails it only through its layout fault, which the ruling left out.
   Covering it takes a ruling of the owner's.

## Round 1

All three judges ruled the head `98cbd243` needs revision (1651#7535886301, 1651#7535721780,
1651#7535746914).

- **Item 3, one class.** B1 with a disabled unit, a project under an `_npx` segment, and a target
  at the package root each matched two rows with different outcomes. The table is rebuilt so its
  rows partition, and checked as "How every pair of rows was checked" says.
- **Item 19.** The journal now links the structure card.
- **Rule 4.** `R-SCHED-98` and `R-SCHED-99` each packed several conditions into one sentence. Each is
  now a lead with continuation rows, `R-SCHED-104` to `R-SCHED-108`.
- **The dangling program's earlier outcome.** "What it costs" said no row decided it; `R-SCHED-72`
  passed it. Corrected.
- **The card's revised table.** U2 now adds no fault: the target compares as its path resolved as
  far as it exists. U3 names why the manifest could not be read or parsed. E2 is a strict
  containment. The rows follow each.

## Round 2, and the narrow round 3

The judges ruled the head `3649d4ac` needs revision (1651#7537291393, 1651#7537281067,
1651#7537273253). The owner narrowed round 3 to these, and made it the last (1651#7537946689).

- **Item 3.** A parsed `package.json` with no string `name` reached no row. The author added M1 to
  M3 and revised L5, N1 and U1; rows 4 to 7 and `R-SCHED-110` carry them, and `R-SCHED-99` names the
  program as the unit gives it.
- **Item 16.** The reason for keeping `R-SCHED-73` treated an unresolved target as a failed read.
  It now names only the program's real path and the manifest.
- **Item 17.** The `R-SCHED-108` witness exercised U2 and survived the row's removal. Every witness
  now names the change that removes its row's condition, and why the witness then fails.
- **Item 18.** The inventory for #1648 now names `ARCHITECTURE.md`'s passing row.
- **Rule 4.** The table's arrangement cells held several predicates. Each is now its own column.
  `R-SCHED-108` held two alternatives; the manifest's failures are now `R-SCHED-109` and
  `R-SCHED-110`.
