ABOUTME: Journal for #1575: the architect's proposal that an experimental systemd user unit, with
lingering, supervises `rigger run` on Linux and WSL2, beside D28's launchd job.

# #1575 — On Linux and WSL2, an experimental systemd user unit supervises `rigger run`

This work is a proposal awaiting the owner's marker. Nothing in it binds until the owner's sound
marker is written at its pull request's head and that pull request merges (`D37` rule 4).

Citations of `D35` here and in `D39` now cite `D37`, which superseded it on main during review and
keeps rules 1 to 4 unchanged under the same numbers.

## What was proposed

- `D39`: on Linux and WSL2 a systemd user unit, under the owner's own user with lingering enabled,
  supervises unattended runs. It restarts `rigger run` with `Restart=always` and a `RestartSec`
  the owner sets, stops with `KillMode=mixed` and a `TimeoutStopSec` of at least `EXIT_BOUND`, and
  is experimental. Rule 5 lists what promotes it, #1502's outcome first.
- `ARCHITECTURE.md`, "Supervising `run`": the launchd part kept whole under its own heading, and a
  second part for the unit, with `doctor`'s outcome for each host state the card's table names.
  "Triggers" names the unit's restart wherever it named launchd's relaunch. Boundary rule 4 names
  `src/substrate/systemd.mjs` as an L0 entry point.
- No line of `D28` or `D13` changes.

## How `D13` was resolved

`D39` falls within `D13` rule 1, and does not supersede it. `D13` rule 1 makes macOS v0's only
host, and `D39` rule 4 adds no host Rigger supports. The unit is Linux's own code, so `D13`'s bar on
Windows-specific code is untouched. Promotion would change what `D13` rule 1 means, so `D39` rule 5
promotes only through a later decision superseding it. This is the architect's reading, not a
choice only the owner could make; the owner's marker ratifies it with the rest.

## Choices the architect made, and what would reverse them

- **A user unit over #1459's preferred system unit.** The owner ruled the user unit; #1459
  measured it as the fallback holding the same tree. Reversed by rule 1's events.
- **`Restart=always` with `RestartSec`, over a timer unit.** One unit carries `D28` rule 2's
  spacing. `RestartSec`'s 100 ms default would restart a drained `run` at once.
- **`KillMode=mixed`, over the default `control-group`.** Rigger's exit cleanup ends its groups
  before systemd's `SIGKILL` reaches what is left, once `rigger run` exits or `TimeoutStopSec`
  passes. The default would signal every dispatch at once.
- **Logs to `~/.local/state/rigger/`, over the journal.** One place the owner reads, as on macOS.
- **`doctor` prints no line with no systemd user manager**, as it prints none with no launchd job.

## What the PM's follow-on spec card must propose

`D18` rule 7 gives these to the PM, on a spec card filed once `D39` is ratified.

Requirement rows:

- New rows for `doctor`'s systemd check, one for each row of the host-state table under
  `ARCHITECTURE.md`'s "The systemd user unit, on Linux and WSL2, experimentally":
  - the check passes where all of these hold:
    - the unit is enabled;
    - lingering is on;
    - no other row names a fault;
  - it fails for a unit loaded and not enabled, or with lingering off, naming which;
  - it fails for a unit whose program lies inside the target (`R-SAFE-5`);
  - it fails for a stop timeout below `EXIT_BOUND`, naming both;
  - it fails for a unit failed at the start limit, naming that a start after the interval, or
    `reset-failed`, lets it start again;
  - it neither passes nor fails where the unit or lingering cannot be read, naming why;
  - it prints no line with no `rigger.service` loaded or no systemd user manager;
  - it prints no line on any platform but Linux.
- `### R-SCHED-57 — A no-clock run held up by a card waiting on its checks`, the row "a signal, or
  the owner unloading the launchd job": whether it also names the owner stopping the systemd unit.
- `### R-VERDICT-10 — Who can confirm the owner's verdict`, the row "a job a scheduler starts, such
  as launchd or cron": whether it names the systemd unit.
- `R-WORK-42`, `R-WORK-50`, `R-WORK-53` and `R-ESCALATE-27` change nothing: they read "each host
  Rigger supports", and `D39` rule 4 adds none.

`README.md` lines:

- "Prerequisites", the line opening "**macOS** today": say that an experimental systemd supervisor
  runs on Linux and WSL2 with systemd, and that whole-tree containment on Linux is unproven.
- The `doctor` verb line's comment, ending "launchd job": name the systemd unit beside it.
- The sentence "Unattended runs on macOS use launchd, whose assets are part of the substrate
  Rigger ships.": name the experimental systemd unit on Linux and WSL2.
- A section beside "Installing the launchd job" for installing and removing the unit, marked
  experimental, citing `D39`.

## What follows on change cards

The unit template under `templates/systemd/`, `src/substrate/systemd.mjs` and `doctor`'s check,
the install steps, and `docs/guide.md`'s section, each cut from the ratified proposals.

## Evidence

Systemd's and WSL's behaviour rests on #1459's report, measured on the WSL2 machine, and on
documentation. `D39`'s notes table each claim as measured or a judgment. Nothing was measured for
this card.
