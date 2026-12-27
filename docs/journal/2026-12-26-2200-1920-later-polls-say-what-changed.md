ABOUTME: Card 1920: a clock-held run's later polls say what changed. Its route, the rewritten tests and the runs.

# A clock-held run's later polls say what changed

Built on branch `rigger-1920`, which the topic rule `rigger-{number}` in `rigger.config.mjs` names. Route: kind `change`, label
`type:change`, maker `engineer` on `claude` at tier `standard` (no `maker:codex` label), so Codex judges it as reviewer and as architect.
The pull request adds a requirement and changes `ARCHITECTURE.md`, so it also needs the owner's marker.

## What was built

- L3: a pull that claims nothing hands its account of the board out on a poll too. A poll counts the cards the run set aside through a
  second facts call that records nothing.
- Verb presenter: keeps the closers and the board account last said, and says each only where what was read differs.

## Tests rewritten under D33 rule 3

Each passed at the base and failed against the change.

| Test | What it checked, and where that is checked now |
|---|---|
| `test/stranded-cards.test.mjs` N1, N2, N4 | A later poll says nothing of the board. `R-SCHED-158` replaces that behaviour, and the same three tests now prove it. `R-SCHED-151`, the first poll's account, stays declared by the other tests of that file. |
| `test/stranded-cards.test.mjs` N5 | Still declares `R-SCHED-151`. It also reads the next poll's account. |
| `test/stranded-cards.test.mjs`, the firing during the first poll | The next poll said nothing of the board. It now says nothing as the first poll's. |
| `test/loop.test.mjs`, the drain hand-over, the third settle, the hand-over order and the hold-notice row | An idle poll handed nothing over. It now hands over its account of the board. |
| `test/hand-label.test.mjs`, the set-aside row | An idle poll did not read a set-aside card. It now reads it to count it, and claims it no more. |
| `test/set-aside-memory.test.mjs`, rows S2, S3, S6, S6a, S7 and S8a to S8c, through their world | The same skips. The world now hands L3 the call that counts a set-aside card, and its busy periods leave out a poll's account of the board that comes with no drain. No test body changed. |
| `test/drain-push.test.mjs` D10 and D12, through their world | The same drain pushes. The world now hands L3 the call that counts a set-aside card. |
| `test/network-boundary.test.mjs` | The reviewed inventory holds the changed source lines and the one added line that reads `config.provisioning`. |

## Evidence

No deterministic baseline was run before the change, and `main`'s CI result was not read, so the baseline is unproved.
