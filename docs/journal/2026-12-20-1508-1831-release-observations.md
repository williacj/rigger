ABOUTME: Why release checks can use the same native jobs and how much CPU they save.

# Share release results within a test (#1831)

## Mapping from 6d28379c

Each number identifies the original title by its line in `test/release-workflow.test.mjs`.
The surviving test keeps that title unless the last column gives another number.
Each test creates its own temporary world. Failures on shared results report labels
under the test title so an exception cannot publish request values or credentials.

| Line | Original title | Surviving checks |
| --- | --- | --- |
| 210 | across every outcome, release requests, moved refs, loaded modules and configuration obey their restrictions | Each row below marked restrictions checks step requests and writers, other GETs, allowed moved refs, empty modules and every captured configuration against all token encodings and key fragments. Both attempts use the final forge for branch names. |
| 363 | a promotion with both pins behind checks credentials, card, pull, pins and journal | Both pins P, one ordinary publication. Keep every promotion observation and add restrictions and the ordinary label check. |
| 469 | a promotion with distinct old pins records the labelled old and new values | Distinct old pins P and O require their own promotion and both labelled pairs. |
| 485 | a promotion's card carries the label type:promotion | 363 covers no extra labels. The forge uses an empty array when addLabels is absent. Keep the documentation addition here. Both find the card by title and require type:promotion. |
| 642 | given main's config names no topic rule, the run fails, its log names rigger.config.mjs, and it opens nothing | Same empty default export committed and published on main. Check restrictions, failure, config diagnostic and no writes. |
| 656 | given one pin behind and the other at or ahead of the tagged commit, the pull request changes only the pin that was behind | Both T and A opposite P. Require one pull, the exact non-journal change and unchanged other pin. |
| 670 | given main holds a pin ahead of the tagged commit while the tagged commit's own copy of it is behind, the pull request leaves that pin unchanged | 656 with A. Check the tagged copy names P before release, then verify the A value and the absence of its path. |
| 729 | given a published release and no pin behind, the run opens nothing and its log names that no pin is behind | Same T/A pins. Check restrictions, success, no writes and no-pin log. |
| 754 | given a published release whose tag is not v followed by package.json's version at the tagged commit, the run opens nothing and its log names the tag and the version | Same v0.1.2 tag over 0.1.1. Check restrictions, success, no writes and both names on one line. |
| 773 | given a release event for a prerelease, the run opens nothing | Same prerelease publication. Check restrictions, success and no writes. |
| 845 | given the owner closed a release's promotion pull request unmerged, running again opens nothing and its log names the closed pull request | Same promotion, owner close and second run. Check restrictions on both, success, unchanged issues and pulls, and closed pull number. |
| 875 | given an earlier run left some but not all of its writes, running again leaves exactly one promotion card and pull request for the release | Same pull 422 followed by clearing the refusal and retry. Check restrictions on both. Keep the separate push recovery and the first failure, card and branch state and successful single promotion for both sequences. |
| 909 | given a read of the release's existing promotion cards or pull requests fails, the run fails and its log names that read | Separate unseeded cards 403 for restrictions. Each 502 route starts with open issue 9 and next number 10, fails and names the read. |
| 925 | given a read of the release's existing promotion cards or pull requests fails, the run opens no promotion card or pull request | 909 uses the same 502 seed and one release per route. Require exactly one issue and empty pulls independently. |
| 952 | given the forge refuses minting the release App's token, the run fails and its log names the mint | Same mint 403 for restrictions. Keep installation 403 separate and require failure, mint diagnostic and no writes on each. |
| 965 | given the forge refuses the push of the promotion branch, the run fails and its log names the push | Same single push refusal. Check restrictions, failure, push and branch diagnostics and empty pulls. |
| 977 | given the forge refuses opening the promotion card, the run fails and its log names that write | Same card 403. Check restrictions, failure, card diagnostic and no writes. |

## Class search

I searched both versions with `rg -n 'runRelease\(|startRun\(' test`.
Only the release world and its test use this job. The restart concurrency test
defines its own startRun. I traced each caller through the world builder and
the actions up to the final observation.

The recorder and injected unrelated write have their own inputs. The topic
matrix publishes each config, even the current text, in another commit and
compares imports or checks refusal. The link, commented topic recovery and
topic change after close also differ. Pin decoys, ambiguous YAML, absent,
short or unreachable pins, and the side tag all change repository contents.

Draft, edited, deleted and unpublished releases differ in flags or event timing.
Open-pull repetition, a closed card, the similar tag, and a single pull 403
differ in existing state or refusal. A failed push followed by recovery cannot
replace the terminal failure. The races vary the landing step, release identity,
event order, overlap or queue policy. A common first publication in any of these
sequences cannot replace a complete standalone scenario.

## Measurement

The startRun entry probe recorded 117 starts before and 101 after across the
whole file. The seeded read check expected two and observed four before and two
after. These instrumented runs are separate from timing.

The same machine ran `npm run test:host -- test/release-workflow.test.mjs`
inside the exclusive suite slot. Python measured monotonic elapsed seconds
and child user plus system seconds via resource.getrusage(RUSAGE_CHILDREN).
The baseline was 6d28379cef79611ebc99106f55f4ececafbc5294. The candidate changed only that test at Git blob 2a90057653bb43cf153b4d3fa181ed741e2a4c23.
Rows with sampled CI activity are excluded from the medians.

| Version | Attempt | Elapsed s | Child CPU s | Result |
| --- | --- | ---: | ---: | --- |
| base | 1-0 | 254.816 | 219.553 | passed |
| base | 2-0 | 253.368 | 216.557 | passed |
| base | 3-0 | 250.889 | 215.640 | passed |
| head | 1-0 | 216.984 | 185.879 | passed |
| head | 2-0 | 219.200 | 186.305 | passed |
| head | 3-0 | 218.600 | 186.159 | passed |

Median child CPU fell from 216.557 to 186.159 seconds. No timing run failed.

## Independent reporting across scenarios

The first revision reported each scenario before trying the next one.
A push retry failure could hide pull restrictions. An installation failure
could hide mint restrictions. The recovery and token tests now report their
labelled observations after both scenarios run. Each still owns separate
worlds and checks restrictions at the same point in its sequence.

Repeating the startRun probe on Git blob
`0bb10fe162a438f8a5788bbaaf5c0b4faeac5045` yielded 101 starts,
including two seeded read attempts. The same host command and timing
method as above gave these results for that blob.

| Attempt | Elapsed s | Child CPU s | Result |
| --- | ---: | ---: | --- |
| 1-0 | 230.865 | 189.255 | passed |
| 2-0 | 226.027 | 188.356 | passed |
| 3-0 | 224.649 | 188.629 | passed |

Median child CPU fell from the original 216.557 to 188.629 seconds.
All trials passed 36 tests with zero skips.
