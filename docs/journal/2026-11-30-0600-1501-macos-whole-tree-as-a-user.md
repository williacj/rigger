ABOUTME: Records what card 1501's containment spike learned about ending a dispatch's whole tree on macOS as a normal user, and what went wrong in making it.

# Ending the double fork on macOS, card 1501

The report is `docs/spikes/macos-whole-tree-as-a-user.md`. A kqueue watcher beside L0's tracker ended the
immediate double fork's grandchild in all 60 of its runs. Main's route alone ended it in none. A launchd job
for each dispatch, read by its resource coalition, also ended it in all 60. It has no race, but it costs a
job per dispatch and a private interface.

The watcher's result is a race against the fork. It was measured only with a perl fixture on a quiet host,
so its next card has to measure a native double fork before trusting it.

What failed, so the next spike avoids it:

- **Identifiers in captures.** A version command printed the host's name, and a `find` argument carried the
  per-user temporary directory. Masking was added after each capture. A spike's runner should mask the host
  name, the uid and per-user paths before its first command, and should treat every argv it logs as
  captured.
- **Unrecorded terminal commands.** A pipe in my own terminal, such as `| tail`, is a command on the host
  too, and I ran many outside the record. A maker reads its runner's output with its file tools, not with a
  shell filter.
- **launchd restarts jobs made with `launchctl submit`.** `launchctl submit` makes a job that launchd keeps
  alive, so 60 runs had to be voided and made again. Load a spike's job from a property list with
  `KeepAlive` false, and count its starts in every run.
- **A chain that ran nothing.** The step arguments came from an unquoted variable, and the shell was zsh,
  which does not split one, so no step ran. Write each step out.
- **A loop that repeated a defect.** A retry-until-counted loop repeated a run failing on a defect in the
  spike's own code 25 times. A series should stop after a few failures in a row.
- **Overlapping steps.** I started steps while a background chain was still running, which interleaved the
  command record. Wait for the chain's notification before the next step.
