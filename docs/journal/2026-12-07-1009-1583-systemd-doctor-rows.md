ABOUTME: Records how card 1583's rows for `doctor`'s check of the experimental systemd unit were drafted, and pins the README text that lands with the code.

# Rows for `doctor`'s check of the experimental systemd unit

Card 1583 asks for the requirement rows that make `doctor`'s check of `D39`'s systemd user unit
binding, and for the `README.md` lines that name the unit beside launchd. The need came from a
first external install on WSL2. Read at `origin/main` `778213ee`, which holds #1577's merge
`e95a7bb1` and #1573's merge. Done means every acceptance item met at the head and the
deterministic suite green.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`docs/spec/requirements.md`, preamble).

## What it adds, and where

- `R-SCHED-72` to `R-SCHED-96`: `doctor`'s line for the unit, one row for each row of the
  host-state table under `ARCHITECTURE.md`'s "The systemd user unit, on Linux and WSL2,
  experimentally", and two rows that table leaves open. Each cites `D39`; `R-SCHED-78` also
  cites `R-SAFE-5`.
- `### R-SCHED-57 — A no-clock run held up by a card waiting on its checks`: the out-of-scope row
  naming the owner unloading the launchd job now also names the owner stopping the systemd unit.
- `### R-VERDICT-10 — Who can confirm the owner's verdict`: the row "a job a scheduler starts"
  now names the systemd unit among its instances.
- `README.md`, "Prerequisites": the line on Linux now says Linux and WSL2 are not hosts Rigger
  supports, that `D39` records the experimental unit, and that whole-tree containment on Linux is
  unproven until #1502 reports.

No line of `R-WORK-42`, `R-WORK-50`, `R-WORK-53` or `R-ESCALATE-27` changes. `D39` rule 4 leaves
them unbound on Linux and WSL2, and each already reads "each host Rigger supports".

## Why `R-SCHED`

`R-SCHED` is "what runs, and when". The unit decides when `rigger run` runs unattended on Linux and
WSL2, and `doctor`'s line reports whether it will. `R-SCHED-17`, `doctor`'s admission line, already
sits there for the same reason. No row anywhere states `doctor`'s launchd check, so no group holds a
sibling to join. `R-SAFE` holds only `R-SCHED-78`'s premise, which that row cites. `R-SCHED-72` to
`R-SCHED-96` appear in neither register at the base, and `npm run check:ids` reports none allocated
twice.

## The choices the rows make

The host-state table in `ARCHITECTURE.md` leaves two things open, and the rows settle each. Each
outcome rests on what `doctor` can observe: a fault shown by a value it read, and a
value it could not read. It never names a fault it could not observe.

- **Two or more faults at once.** The line fails and names each fault the values `doctor` read show
  (`R-SCHED-82`). The launchd check already gathers every fault into one line (`launchdCheck` in
  `src/cli/doctor.mjs`), and naming only the first would send the owner round once per fault.
- **A fault beside a value `doctor` could not read.** The line fails, naming each fault the read
  values show, and each value it could not read with why (`R-SCHED-83`). `R-SCHED-81`'s
  neither-passes-nor-fails holds only where no value read shows a fault. A fault shown is
  a fault whatever else went unread, and the architecture's table fails the check on any fault it
  names, keeping the neutral line for an unreadable unit "for another reason".

The exit bound is one fixed budget whatever the configuration (`ARCHITECTURE.md`, "Supervising
`run`", "The bound"), so no row makes the comparison wait on reading the configuration.

Each row names the exit bound as the one `ARCHITECTURE.md`'s "Supervising `run`" names, the words
`D39` rule 3 uses, and never as a number of seconds. No requirement states the bound itself.

`R-SCHED-78` states what the target is for `doctor`: the repository `rigger doctor` runs
against. `R-STATE-13` already uses the word for the repository Rigger serves, and the meaning is
the same. `R-SCHED-78` fails the line only where the program lies inside the target, as the card
asks. The launchd check also fails a target lying inside the package that holds the program; a
row for that case is left to the owner (open question 1).

`checked by` is `the test suite` on every row, as `R-GATE-10` to `R-GATE-37` were proposed, because
the preamble has the column name what would catch a violation. No test claims a row yet: each is
claimed by the change card cut from it after ratification (`D17` rule 6.1).

## Why `R-SCHED-57` and `R-VERDICT-10` keep their ids

Each edit adds the systemd unit as an instance to a cell that already holds it. Stopping the unit
sends `rigger run` a signal, which `R-SCHED-57`'s row already puts out of scope. A unit systemd
starts is already "a job a scheduler starts", which `R-VERDICT-10`'s row already puts in scope.
Neither edit moves a cell in or out of scope, so neither changes what must be true under the
preamble's test. A new `R-VERDICT-10` would also orphan its claims in
`test/verdict-terminal.test.mjs` and `test/verdict-surface.test.mjs`.

## What a test claiming each row asserts

| Id | The test asserts |
|---|---|
| `R-SCHED-72` | with a loaded unit for which `R-SCHED-73` to `R-SCHED-75` and `R-SCHED-86` hold, `doctor` prints one passing line for the unit, naming `rigger.service`, its program, its stop timeout and the exit bound |
| `R-SCHED-73` to `R-SCHED-75`, `R-SCHED-86` | each is a condition of `R-SCHED-72`, which a test of it sets up; with any one of them false, the line does not pass; the cases include an enabled unit with lingering on, one value unreadable and no fault shown |
| `R-SCHED-76` | a loaded unit that is not enabled gives a failing line naming that it is not enabled |
| `R-SCHED-77` | a loaded unit with lingering off gives a failing line naming that lingering is off |
| `R-SCHED-78` | a loaded unit whose program lies inside the target gives a failing line naming that it does |
| `R-SCHED-79` | a loaded unit whose stop timeout is below the exit bound gives a failing line naming both values |
| `R-SCHED-80` | a loaded unit failed at the start limit gives a failing line naming its result, a start after the interval, and `systemctl --user reset-failed` |
| `R-SCHED-81` | with every other value healthy, for each of the unit's fields and the lingering read made unreadable alone, and for two of them unreadable together: the line neither passes nor fails, names each unreadable value, and names each one's reason |
| `R-SCHED-82` | with two or more faults readable at once, such as the unit not enabled and lingering off, the line fails and names each of them |
| `R-SCHED-83` | with two faults shown and two values unreadable at once, such as the unit not enabled, a stop timeout below the bound, lingering unreadable and the program unreadable: the line fails, names each fault shown, names each unreadable value, and names each one's reason |
| `R-SCHED-83`, the minimum case | with exactly one fault shown and exactly one value unreadable, such as the unit not enabled and lingering unreadable: the line fails, names that the unit is not enabled, names lingering as unread, and names the reason lingering could not be read |
| `R-SCHED-87` to `R-SCHED-89`, `R-SCHED-90` to `R-SCHED-92` | each is a condition of `R-SCHED-81` or `R-SCHED-83`, which a test of that lead row sets up; with the unit absent, `R-SCHED-84` holds instead, and with every value read, neither lead row holds |
| `R-SCHED-84` | with the unit query answering that no `rigger.service` is loaded, and with no systemd user manager running, `doctor` prints no line for the unit |
| `R-SCHED-93` to `R-SCHED-96` | with a running user manager whose query for the unit fails before its load state is known, `doctor` prints one line for the unit, which neither passes nor fails, and names the failed query's reason |
| `R-SCHED-85` | on macOS, and on any platform other than Linux, `doctor` prints no line for the unit |

## The README text the change cards land

At the head the package ships no file under `templates/systemd/`, and no file under `src/`
implements `doctor`'s check of the unit. So no sentence of `README.md` here says the package
ships the unit or that `doctor` checks it. This entry pins that text, as #1576's pinned
`setup-gate`'s usage line, for each change card to land with its code.

The change card shipping `doctor`'s check makes the `doctor` line in "Install and usage" read:

```markdown
npx @williacj/rigger doctor        # check Node, gh version, gh auth, agent CLI auth, config, board reachability, board columns, board priority field, board sharing, gate check required, admission, launchd job, systemd unit
```

That comment turns two existing test lines red until the same change lands with it. Measured by
`node --test test/cli.test.mjs test/launchd-install-steps.test.mjs test/launchd.test.mjs` on this
branch's base, with the three pins applied to `README.md` and then reverted: 41 passed, 2 failed.

- `test/launchd-install-steps.test.mjs`, line 116, in "the installation steps omit doctor and its
  verb line names launchd job last": `assert.match(readme(), /^npx @williacj\/rigger
  doctor\s+# .*admission, launchd job$/m)`. The pinned comment no longer ends "launchd job".
- `test/cli.test.mjs`, line 140, in "--help describes doctor in the words of the README's comment
  beside doctor": `assert.equal(helpSummary(shown.out, 'doctor'), usageComment(read('README.md'),
  manifest.name, 'doctor'))`. It stays red until `doctor`'s description in `src/cli/verbs.mjs`
  matches the pinned comment.

The change card shipping the unit's template replaces "Unattended runs on macOS use launchd,
whose assets are part of the substrate Rigger ships." with:

```markdown
Unattended runs on macOS use launchd, and on Linux, and on WSL2 with systemd enabled, an experimental systemd user unit. The assets of both are part of the substrate Rigger ships.
```

The change card shipping the install steps adds this section directly after "Installing the
launchd job", and writes the steps, removing the unit included, below its opening paragraph:

```markdown
### Installing the systemd unit

On Linux, and on WSL2 with systemd enabled, one systemd user unit restarts `rigger run`, and `D39`
records why. The unit is experimental. Linux and WSL2 are not hosts Rigger supports, and whole-tree
containment on Linux is unproven until [#1502](https://github.com/williacj/rigger/issues/1502)
reports. Installing the unit and turning on lingering change your host, so you install it
yourself. The steps below install the unit, and remove it for good.
```

## Round 1

All three judges ruled needs revision at `d68a7afd`. The rows had premised a bound computed from
the configuration, but `launchdExitTimeout` in `src/config/validate.mjs` returns the fixed
`EXIT_BOUND` and reads no configuration; that case is gone from `R-SCHED-81`. `R-SCHED-82` and
`R-SCHED-83` named each fault that "holds", which `doctor` cannot know of a value it could not
read; they now name each fault the values it read show. The card's author then revised items 1, 8
and 35 and added item 36, so that a pass needs every value read (`R-SCHED-73`), an unread value
with no fault shown is neutral (`R-SCHED-81`), and an unread value beside a fault shown fails
(`R-SCHED-83`). `R-SCHED-86` takes the old last pass condition, so that `R-SCHED-73` can state the
read. The pinned shipping sentence now qualifies WSL2 by
systemd being enabled, as "Where it is unavailable" requires. The tests for `R-SCHED-81` and
`R-SCHED-83` now check each unreadable value and its reason, with more than one at once.

## Round 2

The judges ruled needs revision at `6bc9baf2`. `R-SCHED-81` and `R-SCHED-83` each packed three
conditions into one cell, which spec-style rule 4 splits into a lead row and continuation rows, as
`R-SCHED-72` already does; their conditions are now `R-SCHED-87` to `R-SCHED-92`. The test plan
for `R-SCHED-83` checked only a large mixed case, which an output dropping a single unread value's
reason could pass; it now also checks exactly one fault beside exactly one unread value.

The judges also found that a query failing before the unit's load state is known fell between the
rows: none established a loaded unit, and `R-SCHED-84` gave no line only for absence. The card's
author added item 37. `R-SCHED-93` to `R-SCHED-96` give that state one neutral line naming why,
the outcome the architecture's table gives a unit unreadable "for another reason". `R-SCHED-84`
now gives no line only where `doctor` establishes the absence, so the two rows never meet.

## Open questions

1. **Non-blocking, for the owner.** The launchd check fails where the target lies inside the
   package holding the program, as well as the reverse. `R-SCHED-78` states only the case the card
   names. A row for the other case would take a new id.
