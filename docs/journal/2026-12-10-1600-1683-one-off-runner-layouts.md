ABOUTME: Records what spike #1683 learned about where pnpm dlx, yarn dlx and bunx put the Rigger they run, and why
its container host was dropped.

# Where one-off runners put the Rigger they run

Spike #1683 ran `pnpm dlx`, `yarn dlx` and `bunx` on a fresh Debian 13 WSL2 distribution, and its report is
`docs/spikes/one-off-runner-layouts.md`. pnpm and Bun leave Rigger's CLI module in a persistent cache, under a
`node_modules/@williacj/rigger` candidate whose `package.json` names the package, so `R-SCHED-122` row 7 takes it, as
the row's Examples guessed. Yarn runs it from inside a zip in a temporary project it removes at exit, which no
Examples entry foresaw.

What failed: the card was dispatched naming a Linux container host, and no host available to it had a container runtime.
The brief barred installing one on a personal machine, so that half could not run until the owner ruled that the WSL2
distribution stands for Linux (1683#issuecomment-7602668195) and the acceptance was revised to drop it. A spike card that
names a container host should check that the host has a runtime before the card is dispatched.

The first Yarn run also taught that a probe inside the process cannot measure a real path under Yarn. Plug'n'Play
patches `fs.realpathSync`, which "resolved" a path inside a zip that the operating system could not. The cells were
rerun with a second view, taken by a separate shell while Rigger ran.

Round 1 on #1692 found three faults in the evidence, each now in the report. First, a survival check that tests a
variable holding an unresolved path tests an empty operand, and answers "no" whatever is on disk, so later checks must
name the path recorded during the run. Second, a malformed `MZ` file fails whether or not WSL interop is on, so only a
real Windows program, run with interop on as a control, shows interop is off. Third, WSL2 shares one kernel among the
host's distributions, so its boot id, pid 1's start time and the interop binfmt entry describe the host, not the spike,
and must be filtered inside the capturing command. They were captured unfiltered and replaced afterwards, which rule 2
does not allow.

Round 2 found that runs taken before a check existed cannot be patched into cell evidence afterwards. The report now
rests each cell on one run with complete same-run evidence, and labels the earlier Yarn runs exploratory. A spike
should fix its checks, a host's kernel and architecture among them, before the run it will rest a cell on.
