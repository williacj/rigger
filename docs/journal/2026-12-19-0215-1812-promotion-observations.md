ABOUTME: Share a release job across the checks of one completed promotion for #1812.

# Successful promotions

Each test in this change owns a fresh forge and Git repository. Keeping observations inside
the test keeps its temporary files available. Only observation labels reach failure reports
because the workflow captures include credentials.

## Observation map

The left column gives the original test title and behavior in
`test/release-workflow.test.mjs` at `78fbda51`. The right gives its observation
in the test named above the table.

### a promotion with both pins behind checks credentials, card, pull, pins and journal

| Original title and behavior | Observation |
| --- | --- |
| the step that mints the token masks it in the run's log before any later step runs | mint mask |
| the one step handed the App's private key is the step that mints the token | sole key holder writes only mint |
| each step handed the minted token pushes the promotion branch, opens the card or opens the pull request, and only such steps do | token holders and exact write set |
| a run's only forge writes beside the mint are the card and the pull request, each with the minted token | ordered forge writes and bearer tokens |
| given a published release and both pins behind, exactly one promotion card for the release is open afterwards | successful release and one open card |
| given a published release and both pins behind, exactly one promotion pull request for the release is open afterwards | one open pull targeting main |
| given a published release and both pins behind, the promotion pull request sets RIGGER_COMMIT to the tagged commit's full SHA | RIGGER_COMMIT from P to T |
| given a published release and both pins behind, the promotion pull request sets SELF_HOSTING_COMMIT to the tagged commit's full SHA | SELF_HOSTING_COMMIT from P to T |
| a promotion's pull request changes no line but the pin lines it moves, and adds one journal entry under docs/journal/ | only pin lines change and one journal is added |
| a promotion's card body equals the fixed acceptance | fixed card body |
| a promotion's card title carries the release's tag as one token, and no other token naming a version | version tokens |
| checkAcceptanceForm admits the title and body the workflow writes for a promotion card | acceptance admission |
| acceptanceItems reads exactly the fixed acceptance's bullets, in order, from the body the workflow writes | eleven ordered bullets |
| a promotion's pull request comes from the branch the topic rule in rigger.config.mjs names for its card | configured topic branch |
| a promotion's journal entry is named as AGENTS.md, "Version control", requires, with the promotion card's number as its card | journal path and card number |
| a promotion's journal entry opens with an ABOUTME: header | journal header |
| a promotion's journal entry records the release's tag | bounded journal tag |

### a promotion with distinct old pins records the labelled old and new values

| Original title and behavior | Observation |
| --- | --- |
| a promotion's journal entry records each moved pin's old value | old value for each pin (P and O) |
| a promotion's journal entry records each moved pin's new value | new value for each pin (T and T) |

## Verification

A temporary Node load hook counted completed `runRelease` calls by calling fixture.
The focused selection followed the tests matching
`rg -n '= (bothBehind|distinctOldPins)\(' test/release-workflow.test.mjs`.
At `78fbda51` all 19 tests passed and the launch check failed with 17 and 2 calls
respectively. With this change both tests passed and the check found one call
from each fixture. Every counted run completed successfully.

In a focused control I removed the mint step's mask command and the journal's
`ABOUTME:` prefix from the workflow text given to the same run. The probe
checked both edits, readback and Git diff. It verified that the job succeeded,
opened one pull, printed no token mask and wrote the altered first line.
The one selected test failed with both `mint mask` and `journal header`.
It passed before the edits and after byte and diff restoration. The three
Node exits were 0, 1 and 0.

## Full-file timings

On 2026-12-19 the private Python script `measure.py` used a monotonic clock inside
`suite-slot.sh` to time `npm run test:host -- test/release-workflow.test.mjs`.
Queue wait was excluded. Both versions ran on the same M4 Mac with macOS 27.2.1,
Node 26.13.0 and npm 11.20.0.

| Version | Passed per run | Elapsed seconds | Median seconds |
| --- | ---: | --- | ---: |
| Base commit `78fbda51` | 56 | 308.930987, 307.249754, 307.279449 | 307.279449 |
| Grouped test file blob `f19ed3efb9064e640bbf2ab5c75430f2df4d0577` | 39 | 252.623547, 254.345505, 254.075390 | 254.075390 |

The median fell by 53.204059 seconds (17.31% of the base median). All six runs
reported zero failures, skips, cancellations and TODOs. Three additional successful
runs overlapped CI and were excluded, one on the base and two on the grouped file.
One further base attempt was deferred before launch.

## Failure reporting

The grouped file measured above belongs to commit `48846a8d`. At that commit
the paired mutation receipt reported a killed mutant, but the check for two
separate lines failed. The earlier probe had only checked for both labels.
The failure message joined them with a literal backslash and n. The corrected
separator puts each observation on its own line. The receipt expectation stays
unchanged.

## Timings after the separator correction

On 2026-12-19 the same command, timing script and Mac measured the corrected
test file blob `59bd444858599d524fef0b298dda28046bfecaf8`. Excluding queue
wait, the three uncontended runs took 249.637540, 252.565334 and 254.553671
seconds. The median was 252.565334 seconds, 17.81% below the base median of
307.279449 seconds.

Each run passed 39 tests with zero failures, cancellations or skips. Two more
successful runs overlapped GitHub Actions and were excluded. One attempt was
deferred before launch.
