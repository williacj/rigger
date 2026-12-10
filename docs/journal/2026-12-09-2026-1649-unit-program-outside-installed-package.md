ABOUTME: Records how card 1649's rows were drafted: `rigger doctor`'s systemd unit line fails where
the unit's program lies in no installed Rigger package, and the rows whose fault lists it joins.

# The unit's line, and a program in no installed Rigger package

Card 1649 carries the owner's ruling of 2026-12-08 on #1644's sixth attack finding
(1644#7533578603): `rigger doctor`'s systemd unit check gets the launchd check's install-layout
fault, on a separate card. Read at `origin/main` `c0122569`. Done means every acceptance item of
#1649 met at the head, and the deterministic suite green.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`docs/spec/requirements.md`, preamble).

**The structure changes, and #1648 carries it.** #1648 is the card carrying the `ARCHITECTURE.md`
delta for the new row. This card edits no line of `ARCHITECTURE.md`.

## What it adds, withdraws and replaces

Each id below, with one observable outcome of `rigger doctor`'s line that its row requires.

| Id | What it is | One outcome it requires | Replaces |
|---|---|---|---|
| `R-SCHED-122` | lead: where `R-SCHED-123` to `R-SCHED-127` hold, the line fails, naming that the unit's program lies in no installed Rigger package; it fixes the real path, rules out the `ExecStart` arguments, and cites `### R-SCHED-122` | a unit whose program lies in a git checkout gets a failing line naming that the program lies in no installed Rigger package | — |
| `R-SCHED-123` | continuation: the unit is loaded | with no unit loaded, the line never names this fault; `R-SCHED-84` prints no line | — |
| `R-SCHED-124` | continuation: `rigger doctor` reads the program | with the program unread, the line does not name this fault, and neither passes nor fails under `R-SCHED-81` where no other fault holds | — |
| `R-SCHED-125` | continuation: the program's real path resolves | with the real path unresolved, the line fails naming `R-SCHED-99`'s fault and not this one | — |
| `R-SCHED-126` | continuation: the candidate's `package.json`, where there is a candidate, is read and parses to a value other than `null` | with that file unparsable, the line fails naming `R-SCHED-109`'s fault and not this one | — |
| `R-SCHED-127` | continuation: the program lies inside no installed Rigger package, as `R-SCHED-105` defines one | a program under a candidate in npm's `_npx` cache gets a failing line naming this fault | — |
| `R-SCHED-128` | `R-SCHED-72`'s continuation: no other row names a fault, `R-SCHED-122` included | a program in a git checkout, with every other value sound, gets a failing line and not a passing one | `R-SCHED-100` |
| `R-SCHED-129` | `R-SCHED-81`'s continuation: no fault shown or named, `R-SCHED-122`'s included | a program in a git checkout with the stop timeout unreadable gets a failing line, not one that neither passes nor fails | `R-SCHED-101` |
| `R-SCHED-130` | two or more faults fail the line, which names each, `R-SCHED-122`'s included | a program in a git checkout inside the target gets a failing line naming both faults | `R-SCHED-102` |
| `R-SCHED-131` | `R-SCHED-83`'s continuation: one or more faults shown or named, `R-SCHED-122`'s included | a program in a git checkout with the stop timeout unreadable gets a failing line naming the fault and the unread value | `R-SCHED-103` |

The withdrawn rows move to `docs/spec/requirements-retired.md` with their text unchanged, each
naming its replacement. `R-SCHED-121` was the highest `R-SCHED` id in either register at the base,
so the new ids start at `R-SCHED-122`. #1645, working concurrently, allocates `R-GATE` ids only,
so no id here can collide with its ids. `npm run check:ids` reports no finding at the head.

The table under `### R-SCHED-98` cited `R-SCHED-102` for faults named beside its own. It now cites
`R-SCHED-130`; no cell of it moves. No other live row, and no line of `ARCHITECTURE.md`, cited any
withdrawn id (`git grep` at the base).

## Why the four rows had to change

Without `R-SCHED-128`, the line in case X3 would both pass, under `R-SCHED-72`, and fail, under
`R-SCHED-122`. Without `R-SCHED-129`, X3 with an unreadable stop timeout would both neither pass nor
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
| `R-SCHED-97` | kept | unchanged fault; in C1 it is named beside `R-SCHED-122`'s under `R-SCHED-130` |
| `R-SCHED-98` | kept | unchanged; no cell of its table moves, and its "no candidate" and failing-`package.json` rows already give the outcome of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` alone |
| `R-SCHED-104` | kept | unchanged condition |
| `R-SCHED-105` | kept | unchanged; `R-SCHED-127` and `### R-SCHED-122` use its definition of an installed Rigger package |
| `R-SCHED-106` | kept | unchanged condition |
| `R-SCHED-99` | kept | unchanged; U1 is its case, and `R-SCHED-125` keeps `R-SCHED-122` from naming a second fault there |
| `R-SCHED-107`, `R-SCHED-111`, `R-SCHED-108` | kept | unchanged conditions |
| `R-SCHED-109` | kept | unchanged; U2 is its case, and `R-SCHED-126` keeps `R-SCHED-122` out of it |
| `R-SCHED-112` to `R-SCHED-115`, `R-SCHED-120` | kept | unchanged conditions |
| `R-SCHED-110` | kept | unchanged; U3 is its case, and `R-SCHED-126` keeps `R-SCHED-122` out of it |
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
| `R-SCHED-93` to `R-SCHED-96` | kept | unaffected: every case but U0 has the unit loaded and its program read, and U0 has it loaded |
| `R-SCHED-85` | kept | unaffected: no line on other platforms |

## How the card's cases map to the register

The table under `### R-SCHED-122` carries the card's case labels, so each case maps to the row of
the same label. Across the document, each holding case fails the line and none passes or neither
passes nor fails:

- **A pass.** `R-SCHED-72` passes only where `R-SCHED-128` holds, and `R-SCHED-128` needs
  `R-SCHED-122` to name no fault.
- **Neither pass nor fail.** `R-SCHED-81` needs `R-SCHED-129`, which needs `R-SCHED-122` to name no
  fault. `R-SCHED-93` needs the load state unknown, which no case has.
- **U1 to U3.** Each fails under `R-SCHED-99`, `R-SCHED-109` or `R-SCHED-110`, which `R-SCHED-128`
  and `R-SCHED-129` already listed.
- **C1.** `R-SCHED-97` and `R-SCHED-122` both hold, so `R-SCHED-130` fails the line naming each,
  and the table says each is named once.

## Sentences of `ARCHITECTURE.md` narrower than the new row

Read at `c0122569`, under "The systemd user unit, on Linux and WSL2, experimentally", "`doctor`'s
check":

- "Where `rigger.service` is loaded, `doctor` checks what the table below gives, and fails the
  check on any fault it names." The table names no fault for a program in no installed package.
- The table's passing row, with its continuation "no row below names a fault." It passes the line
  in X1 to X8, T1 and T2, where `R-SCHED-122` fails it.

"How `run` is supervised" says the unit's `ExecStart` runs `rigger run` "from the installed
package". That describes the intended host, not `doctor`'s check, so it is not narrower. #1648
carries the delta.
