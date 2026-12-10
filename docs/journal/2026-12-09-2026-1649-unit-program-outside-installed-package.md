ABOUTME: Records how card 1649's rows were drafted: `rigger doctor`'s systemd unit line fails where
the unit's program lies in no installed Rigger package, and the rows whose fault lists it joins.

# The unit's line, and a program in no installed Rigger package

Card 1649 carries the owner's ruling of 2026-12-08 on #1644's sixth attack finding
([1644#7533578603](https://github.com/williacj/rigger/issues/1644#issuecomment-7533578603)): `rigger doctor`'s systemd unit check gets the launchd check's install-layout
fault, on a separate card. Read at `origin/main` `c0122569`. Done means every acceptance item of
#1649 met at the head, and the deterministic suite green.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`docs/spec/requirements.md`, preamble).

**The structure changes, and [#1648](https://github.com/williacj/rigger/issues/1648) carries it.**
[#1648](https://github.com/williacj/rigger/issues/1648) is the card carrying the `ARCHITECTURE.md`
delta for the new row. This card edits no line of `ARCHITECTURE.md`.

## What it adds, withdraws and replaces

Each id below, with one observable outcome of `rigger doctor`'s line that its row requires. The
outcomes use two hosts, each stated whole so that every condition the row needs is given:

- **Host A.** On Linux, `rigger.service` is loaded and enabled, lingering is on for the owner's user,
  and its stop timeout is at least the exit bound. The unit has not failed at the start limit, and
  `rigger doctor` reads every value `R-SCHED-73` lists. Its program is read, its real path resolves,
  and it lies in a git checkout with no directory above it whose last three path segments are
  `node_modules`, `@williacj` and `rigger`. The target is a separate repository, neither inside that
  checkout nor containing it. Its program meets row 8 of `### R-SCHED-122`.
- **Host B.** As host A, except the program's real path lies under a candidate one segment of whose
  path is `_npx`. That candidate's `package.json` is read and parses to an object whose `name` is
  exactly `"@williacj/rigger"`. Its program meets row 5.

| Id | What it is | One outcome it requires | Replaces |
|---|---|---|---|
| `R-SCHED-122` | lead: where `R-SCHED-123` to `R-SCHED-127` hold, the line fails, naming that the unit's program lies in no installed Rigger package; it fixes the real path, rules out the `ExecStart` arguments, and cites `### R-SCHED-122` | on host A, the line fails and names that the program lies in no installed Rigger package (row 8, with the program outside the target) | — |
| `R-SCHED-123` | continuation: the unit is loaded | as host A with no `rigger.service` loaded, `R-SCHED-84` prints no line, so no line names this fault | — |
| `R-SCHED-124` | continuation: `rigger doctor` reads the program | as host A with the program unread, the line does not name this fault, and neither passes nor fails under `R-SCHED-81` (row 1) | — |
| `R-SCHED-125` | continuation: the program's real path resolves | as host A with the program's real path unresolvable, the line fails naming `R-SCHED-99`'s fault and not this one (row 2) | — |
| `R-SCHED-126` | continuation: the candidate's `package.json`, where there is a candidate, is read and parses to a value other than `null` | as host B with that `package.json` unparsable, the line fails naming `R-SCHED-109`'s fault and not this one (row 3, which comes before row 5) | — |
| `R-SCHED-127` | continuation: the program lies inside no installed Rigger package, as `R-SCHED-105` defines one | on host B, the line fails and names this fault (row 5) | — |
| `R-SCHED-128` | `R-SCHED-72`'s continuation: no other row names a fault, `R-SCHED-122` included | on host A, the line fails and does not pass | `R-SCHED-100` |
| `R-SCHED-129` | `R-SCHED-81`'s continuation: no fault shown or named, `R-SCHED-122`'s included | as host A with only the stop timeout unreadable, the line fails, and is not one that neither passes nor fails | `R-SCHED-101` |
| `R-SCHED-130` | two or more faults fail the line, which names each, `R-SCHED-122`'s included | as host A with the target containing the checkout, the line fails naming `R-SCHED-97`'s fault and this one, each once (row 8, with the program inside the target) | `R-SCHED-102` |
| `R-SCHED-131` | `R-SCHED-83`'s continuation: one or more faults shown or named, `R-SCHED-122`'s included | as host A with only the stop timeout unreadable, the line fails naming this fault and the unread value | `R-SCHED-103` |

The withdrawn rows move to `docs/spec/requirements-retired.md` with their text unchanged, each
naming its replacement. `R-SCHED-121` was the highest `R-SCHED` id in either register at the base,
so the new ids start at `R-SCHED-122`. #1645, working concurrently, allocates `R-GATE` ids only,
so no id here can collide with its ids. `npm run check:ids` reports no finding at the head.

The table under `### R-SCHED-98` cited `R-SCHED-102` for faults named beside its own. It now cites
`R-SCHED-130`; no cell of it moves. No other live row, and no line of `ARCHITECTURE.md`, cited any
withdrawn id (`git grep` at the base).

## Why the four rows had to change

Without `R-SCHED-128`, the line on host A would both pass, under `R-SCHED-72`, and fail, under
`R-SCHED-122`. Without `R-SCHED-129`, host A with an unreadable stop timeout would both neither pass nor
fail, under `R-SCHED-81`, and fail, under `R-SCHED-83`. Each change alters the line's outcome in
cases where it held before, so under the preamble's test each takes a new id. `R-SCHED-130` and
`R-SCHED-131` widen the cases in which the line fails naming several faults, by the same test.

## Each live row of `doctor`'s check of the unit, under the preamble's test

The test is whether the edit changes what must be true of Rigger, read across the whole document.

| Id | Kept or withdrawn | Why |
|---|---|---|
| `R-SCHED-72` | kept | its own text is unchanged; the condition it leads that changes, `R-SCHED-100`, takes the new id |
| `R-SCHED-73` | kept | its list of values is untouched. The program is in it already; the program's real path and the candidate's `package.json` stay outside it, as #1644 left them |
| `R-SCHED-74` | kept | unchanged condition |
| `R-SCHED-75` | kept | unchanged condition |
| `R-SCHED-100` | withdrawn, replaced by `R-SCHED-128` | the rows that must name no fault for a pass gain `R-SCHED-122`, so the line passes in fewer cases |
| `R-SCHED-76` | kept | unchanged fault |
| `R-SCHED-77` | kept | unchanged fault |
| `R-SCHED-97` | kept | unchanged fault; where row 5, 6 or 8 holds with the program inside the target, it is named beside `R-SCHED-122`'s under `R-SCHED-130` |
| `R-SCHED-98` | kept | unchanged; no cell of its table moves, and its "no candidate" and failing-`package.json` rows already give the outcome of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` alone |
| `R-SCHED-104` | kept | unchanged condition |
| `R-SCHED-105` | kept | unchanged; `R-SCHED-127` and `### R-SCHED-122` use its definition of an installed Rigger package |
| `R-SCHED-106` | kept | unchanged condition |
| `R-SCHED-99` | kept | unchanged; row 2 is its case, and `R-SCHED-125` keeps `R-SCHED-122` from naming a second fault there |
| `R-SCHED-107`, `R-SCHED-111`, `R-SCHED-108` | kept | unchanged conditions |
| `R-SCHED-109` | kept | unchanged; row 3 is its case, and `R-SCHED-126` keeps `R-SCHED-122` out of it |
| `R-SCHED-112` to `R-SCHED-115`, `R-SCHED-120` | kept | unchanged conditions |
| `R-SCHED-110` | kept | unchanged; row 4 is its case, and `R-SCHED-126` keeps `R-SCHED-122` out of it |
| `R-SCHED-116` to `R-SCHED-119`, `R-SCHED-121` | kept | unchanged conditions |
| `R-SCHED-79` | kept | unchanged fault |
| `R-SCHED-80` | kept | unchanged fault |
| `R-SCHED-81` | kept | its own text is unchanged; its changed condition, `R-SCHED-101`, takes the new id |
| `R-SCHED-87`, `R-SCHED-88` | kept | unchanged conditions |
| `R-SCHED-101` | withdrawn, replaced by `R-SCHED-129` | the faults that must be absent gain `R-SCHED-122`'s, so the line neither passes nor fails in fewer cases |
| `R-SCHED-102` | withdrawn, replaced by `R-SCHED-130` | the faults it counts gain `R-SCHED-122`'s, so it governs the line in more cases |
| `R-SCHED-83` | kept | its own text is unchanged; its changed condition, `R-SCHED-103`, takes the new id |
| `R-SCHED-90`, `R-SCHED-91` | kept | unchanged conditions |
| `R-SCHED-103` | withdrawn, replaced by `R-SCHED-131` | the faults that may be named gain `R-SCHED-122`'s, so `R-SCHED-83` fails the line in more cases |
| `R-SCHED-84` | kept | unaffected: no line where no unit is loaded |
| `R-SCHED-93` to `R-SCHED-96` | kept | unaffected: every row of `### R-SCHED-122` has the unit loaded |
| `R-SCHED-85` | kept | unaffected: no line on other platforms |

## How the card's rows map to the register

The table under `### R-SCHED-122` holds the card's eight rows in the card's order, each with its
outcome, and states the first-match rule: a program meets the first row whose condition it
satisfies. Row 8 meets every program rows 1 to 7 leave, and gives "holds". The two rules for how
the fault combines with `R-SCHED-97`'s sit beside the order, as the card gives them. The lead row's
conditions give the same outcome as the order:

- **Rows 1 to 4.** `R-SCHED-124`, `R-SCHED-125` and `R-SCHED-126` fail there, so `R-SCHED-122`
  names no fault, and `R-SCHED-81` or `R-SCHED-83`, `R-SCHED-99`, `R-SCHED-109` or `R-SCHED-110`
  governs the line.
- **Rows 5, 6 and 8.** Past rows 1 to 4, the program lies inside no installed Rigger package as
  `R-SCHED-105` defines one, so `R-SCHED-127` holds and the line fails.
- **Row 7.** The candidate is an installed Rigger package, so `R-SCHED-127` fails, and
  `R-SCHED-122` names no fault.

Across the document, each program meeting row 5, 6 or 8 fails the line, and none passes or neither
passes nor fails:

- **A pass.** `R-SCHED-72` passes only where `R-SCHED-128` holds, and `R-SCHED-128` needs
  `R-SCHED-122` to name no fault.
- **Neither pass nor fail.** `R-SCHED-81` needs `R-SCHED-129`, which needs `R-SCHED-122` to name no
  fault. `R-SCHED-93` needs the load state unknown, which no row has.
- **Rows 2 to 4.** Each fails under `R-SCHED-99`, `R-SCHED-109` or `R-SCHED-110`, which
  `R-SCHED-128` and `R-SCHED-129` already listed.
- **The program inside the target.** `R-SCHED-97` and `R-SCHED-122` both hold, so `R-SCHED-130`
  fails the line naming each, and the table says each is named once.
- **The program outside the target.** `R-SCHED-97` names no fault. An `_npx` candidate, or no
  candidate, keeps `R-SCHED-98` from naming one.

## Sentences of `ARCHITECTURE.md` narrower than the new row

Read at `c0122569`, under "The systemd user unit, on Linux and WSL2, experimentally", "`doctor`'s
check":

- "Where `rigger.service` is loaded, `doctor` checks what the table below gives, and fails the
  check on any fault it names." The table names no fault for a program in no installed package.
- The table's passing row, with its continuation "no row below names a fault." On host A, and for
  any program outside the target meeting row 5, 6 or 8 on a host otherwise as host A, it passes
  the line where `R-SCHED-122` fails it.
- The table's row "the unit or lingering unreadable, for another reason", whose outcome is "one
  line, which neither passes nor fails, naming why". As host A with only lingering unreadable, that
  row gives a neutral line. `R-SCHED-122` with `R-SCHED-83` and `R-SCHED-131` fails the line,
  naming the layout fault and the unread value, and `R-SCHED-129` bars the neutral line.

"How `run` is supervised" says the unit's `ExecStart` runs `rigger run` "from the installed
package". That describes the intended host, not `doctor`'s check, so it is not narrower.
[#1648](https://github.com/williacj/rigger/issues/1648) carries the delta.
