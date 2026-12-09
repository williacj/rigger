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
| `R-SCHED-99` | lead: where `R-SCHED-107` and `R-SCHED-108` hold, the line fails, naming why each value could not be read or parsed | — |
| `R-SCHED-107` | `R-SCHED-99`'s continuation: the unit's program is read | — |
| `R-SCHED-108` | `R-SCHED-99`'s continuation: the program's real path, or the candidate's `package.json`, cannot be read or parsed | — |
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
| `R-SCHED-73` | kept | its list of values is untouched. The real paths and `package.json` `R-SCHED-99` reads are not in it, so a failed read of one fails the line rather than leaving it neither passing nor failing |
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

Rows below are numbered in the order `### R-SCHED-98` gives them. The card's table, as its author
revised it in round 1 (1644#7535911636 and 1644#7535922376), maps to them so:

| Card case | Row of `### R-SCHED-98` | Outcome there |
|---|---|---|
| L1, L2, L3 | 7, whose instances name the three layouts; 6 or 8 where the target is the root or contains the program | holds |
| L4 | 5 | no fault |
| L5 | 4 | no fault |
| L6 | 2 | no fault |
| N1 | 11: the candidate is the nearest directory, so a farther one changes nothing | as the nearer one gives |
| S1, S2 | 7's instances; under real paths they fall in 6, 7 or 8 as the paths lie | holds |
| S3 | 2's instances | no fault |
| E1 | 6 | holds, and `R-SCHED-97`'s fault is the same one, named once |
| E2 | 9: the target strictly contains the root | no fault; `R-SCHED-97`'s holds |
| U1 | 1 | `R-SCHED-99` fails the line, naming the program's real path and why |
| U2 | 12, with `R-SCHED-98`'s sentence on the target's path | no fault of its own; rows 6 to 10 decide for the path resolved as far as it exists |
| U3 | 3 | `R-SCHED-99` fails the line, naming why it could not be read or parsed |
| B1 | 8 | holds; the shared-tree fault is named once, beside any other fault |

In every case the table gives as holding or failing, a fault of `R-SCHED-97`, `R-SCHED-98` or
`R-SCHED-99` holds. `R-SCHED-100` then keeps `R-SCHED-72` from passing the line, and `R-SCHED-101`
keeps `R-SCHED-81` from having it neither pass nor fail. The line fails under that row, or under
`R-SCHED-102` or `R-SCHED-83` where other faults or unread values join it.

### How every pair of rows was checked

Round 1 found three instances of one class: a single arrangement matching two rows of the table
with different outcomes. The rebuilt table is checked against that class in three steps.

1. **Rows 1 to 10 partition the arrangements.** Each row fixes one value of each dimension in turn:
   whether the program's real path resolves (row 1 against the rest); the candidate's state, as
   none, an unreadable `package.json`, another name, an `_npx` segment, or an installed package
   (rows 2 to 5 against 6 to 10); and the target's place against the package root. That place is
   equal (row 6), strictly beneath (rows 7 and 8), strictly containing (row 9), or none of these
   (row 10), and
   strictly beneath splits on whether the program lies inside the target (7 against 8). Two rows
   differ in at least one fixed value, so no arrangement matches two of them. Every row states its
   full condition and none inherits from another, which is how the earlier `_npx` overlap arose.
2. **Rows 11 and 12 give no outcome of their own.** Each says which of rows 1 to 10 decides, so it
   cannot disagree with one. The instances column names examples of a row's own condition, never
   a further condition.
3. **Each outcome speaks only of `R-SCHED-98`'s and `R-SCHED-99`'s faults.** The table's preamble
   says a fault another row names is named beside it, under `R-SCHED-102`. So a unit state that
   adds a fault cannot contradict a cell. I paired each row with each state the unit's other rows
   decide:
   - not enabled, lingering off, a stop timeout below the bound, or failed at the start limit: the
     cell's fault, where it holds, is named beside that one (`R-SCHED-102`);
   - a value `R-SCHED-73` lists unread, the program aside: `R-SCHED-103` has `R-SCHED-83` name
     both, or `R-SCHED-101` leaves `R-SCHED-81` the line where the cell names no fault;
   - the program unread, the unit not loaded, or the query failing: the preamble hands the line to
     `R-SCHED-81`, `R-SCHED-83`, `R-SCHED-84` or `R-SCHED-93`, and no cell applies.

## What a test claiming each new row asserts

Each row is claimed by the change card cut from it after ratification (`D17` rule 6.1). The
assertions below drive `doctor`'s check of the unit with the unit's values supplied and the paths
laid out in a temporary directory.

| Id | What the test asserts | A run that fails it |
|---|---|---|
| `R-SCHED-97` | with the program's path beneath the target, the line fails and names that the program and the target share a tree | the line passes, or fails naming another fault only |
| `R-SCHED-98` | for each row of `### R-SCHED-98`, the line's outcome is the one the row gives; where the program lies inside the target too, the shared-tree fault appears once | the target beside the program in a project's install, and the line passes; or B1 naming the fault twice; or B1 with a disabled unit naming only one fault |
| `R-SCHED-104` | with no unit loaded, no line is printed, whatever the paths | a line naming the shared-tree fault for an unloaded unit |
| `R-SCHED-105` | with the target in the candidate, the fault holds only where its `package.json` names Rigger and no segment of its path is `_npx`, and only the nearest candidate counts | the fault named for an `_npx` path, another name, or an outer package behind a nearer non-Rigger candidate |
| `R-SCHED-106` | the fault holds for a target at the root or beneath it, and not for one strictly containing the root or beside it | the fault named for a target beside the package, or absent at the root |
| `R-SCHED-99` | with the program's real path, or the candidate's `package.json`, made unreadable or unparsable in turn, the line fails and names why | the line neither passes nor fails, or passes, or names no reason |
| `R-SCHED-107` | with the program itself unread, no `R-SCHED-99` fault is named; `R-SCHED-81` or `R-SCHED-83` decides | the line names a real-path fault for a program it never read |
| `R-SCHED-108` | with the target's path missing a directory, the line names no read fault for it | the line fails naming the target's path as unread |
| `R-SCHED-100` | with every other fault absent and only `R-SCHED-98`'s or `R-SCHED-99`'s holding, the line does not pass | the line passes in L1 |
| `R-SCHED-101` | with a value `R-SCHED-73` lists unread and `R-SCHED-98`'s fault holding, the line fails rather than neither passing nor failing | the line neither passes nor fails in that case |
| `R-SCHED-102` | with `R-SCHED-98`'s fault and the unit not enabled, the line fails and names both | the line names only one of them |
| `R-SCHED-103` | with a value `R-SCHED-73` lists unread and `R-SCHED-99`'s fault holding, the line fails and names both | the line neither passes nor fails, or omits either |

## `ARCHITECTURE.md`, and #1648

[#1648](https://github.com/williacj/rigger/issues/1648) carries the delta to `ARCHITECTURE.md`; this card edits no line of it. The sentences narrower
than the new rows are both in "The systemd user unit, on Linux and WSL2, experimentally", in the
table under "`doctor`'s check":

- The host-state row "the unit's program inside the target (`R-SAFE-5`)" names only forward
  containment. It leaves out the target inside the installed package holding the program
  (`R-SCHED-98`), and the reads `R-SCHED-99` makes fail.
- The host-state row "the unit or lingering unreadable, for another reason", which neither passes
  nor fails, can be read to cover the program's real path or the candidate's `package.json`.
  `R-SCHED-99` has a failed read of either fail the line.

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
now fails, naming the program's real path and why.

## Open questions

1. **Non-blocking, for the owner.** A program outside an installed package can share a tree with the
   target. Where the program lies in an npx cache or a git checkout, and the target lies inside that
   tree without containing the program, neither `R-SCHED-97` nor `R-SCHED-98` names a fault. The
   line then passes although `R-SAFE-5` forbids the arrangement. Rows 2 and 5 of `### R-SCHED-98`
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
