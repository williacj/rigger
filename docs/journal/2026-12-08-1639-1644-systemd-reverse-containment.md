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
| `R-SCHED-98` | the target inside the installed Rigger package holding the program fails the line, naming the same fault; its dimensions table is `### R-SCHED-98` | — |
| `R-SCHED-99` | where the program is read, a real path or the candidate package's `package.json` that cannot be read fails the line, which names each and why | — |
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

The card's "Cases the new row decides" table, in its order, against `### R-SCHED-98`'s rows:

| Card case | Where the register gives it |
|---|---|
| L1, L2, L3 | rows one to three: holds |
| L4, L5, L6 | rows four to six: `R-SCHED-98` names no fault |
| N1 | row seven: the nearer directory alone |
| S1, S2 | rows eight and nine: holds |
| S3 | row ten: no fault |
| E1 | row eleven: holds; `R-SCHED-97` holds too, and `R-SCHED-98` makes them one fault |
| E2 | row twelve: no fault; `R-SCHED-97`'s holds |
| U1, U2, U3 | rows thirteen to fifteen: fails under `R-SCHED-99` |
| B1 | row sixteen: one fault |

In every case the table gives as holding or failing, a fault of `R-SCHED-97`, `R-SCHED-98` or
`R-SCHED-99` holds. `R-SCHED-100` then keeps `R-SCHED-72` from passing the line, and `R-SCHED-101`
keeps `R-SCHED-81` from having it neither pass nor fail. The line fails under that row, or under
`R-SCHED-102` or `R-SCHED-83` where other faults or unread values join it. `R-SCHED-93` does not
reach these cases, because the unit is loaded and its program read.

## What a test claiming each new row asserts

Each row is claimed by the change card cut from it after ratification (`D17` rule 6.1). The
assertions below drive `doctor`'s check of the unit with the unit's values supplied and the paths
laid out in a temporary directory.

| Id | What the test asserts | A run that fails it |
|---|---|---|
| `R-SCHED-97` | with the program's path beneath the target, the line fails and names that the program and the target share a tree | the line passes, or fails naming another fault only |
| `R-SCHED-98` | for each row of `### R-SCHED-98`, the line's outcome is the one the row gives: for a target inside an installed package holding the program, it fails naming the shared-tree fault, once | the target inside `node_modules/@williacj/rigger` beside the program, and the line passes; or an `_npx` layout failing the line under this fault; or B1 naming the fault twice |
| `R-SCHED-99` | with the program's real path, the target's real path, or the candidate's `package.json` made unreadable in turn, the line fails and names that value and why | the line neither passes nor fails, or passes, or names no reason |
| `R-SCHED-100` | with every other fault absent and only `R-SCHED-98`'s or `R-SCHED-99`'s holding, the line does not pass | the line passes in L1 |
| `R-SCHED-101` | with a value `R-SCHED-73` lists unread and `R-SCHED-98`'s fault holding, the line fails rather than neither passing nor failing | the line neither passes nor fails in that case |
| `R-SCHED-102` | with `R-SCHED-98`'s fault and the unit not enabled, the line fails and names both | the line names only one of them |
| `R-SCHED-103` | with a value `R-SCHED-73` lists unread and `R-SCHED-99`'s fault holding, the line fails and names both | the line neither passes nor fails, or omits either |

## `ARCHITECTURE.md`, and #1648

#1648 carries the delta to `ARCHITECTURE.md`; this card edits no line of it. The sentences narrower
than the new rows are both in "The systemd user unit, on Linux and WSL2, experimentally", in the
table under "`doctor`'s check":

- The host-state row "the unit's program inside the target (`R-SAFE-5`)" names only forward
  containment. It leaves out the target inside the installed package holding the program
  (`R-SCHED-98`), and the reads `R-SCHED-99` makes fail.
- The host-state row "the unit or lingering unreadable, for another reason", which neither passes
  nor fails, can be read to cover the program's real path, the target's real path or the
  candidate's `package.json`. `R-SCHED-99` has a failed read of any of these fail the line.

## Out of scope

- A requirement for the launchd check: the owner's ruling is about the unit.
- The launchd check's layout fault, a program outside an installed package: the ruling names reverse
  containment alone.
- `ARCHITECTURE.md`: #1648 carries it.
- The code and its tests: the change card cut after ratification holds them.

## What it costs

The change card shipping `doctor`'s check of the unit gains a real-path read of the program and the
target, and a read of one `package.json`. Each read is a new way for the line to fail. A host whose
program path cannot be resolved, a dangling link for instance, now fails the line, where no row
decided its outcome before.

## Open questions

1. **Non-blocking, for the owner.** A program outside an installed package can share a tree with the
   target. Where the program lies in an npx cache or a git checkout, and the target lies inside that
   tree without containing the program, neither `R-SCHED-97` nor `R-SCHED-98` names a fault. The
   line then passes although `R-SAFE-5` forbids the arrangement. `### R-SCHED-98` marks it out of
   scope. The launchd check fails it only through its layout fault, which the ruling left out.
   Covering it takes a ruling of the owner's.
