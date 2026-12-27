ABOUTME: Prepare the committed inputs for answered escalation worlds before copying them privately.

The initial Git commit depends on the files including the serialized
settings. Prepare one source per distinct input in each test worker.
Attach the real bare clone after copying, so neither origin refers to
the shared source. The default optional world still builds from scratch.

The claimless fixture diagnostic first observed three real commits for
three matching inputs instead of one. It passed after the change. It
writes a file, branches and an object in the first world and checks an
existing and a later world. A different configuration must reach the
other world's committed file. No existing test was changed.

On the Apple M4 Mini with Node 26.13.0 and npm 11.20.0 the command was

```sh
npm test -- test/answered-escalation.test.mjs test/answered-skip.test.mjs test/coding-line-held.test.mjs test/refused-merge.test.mjs
```

A separate child-process trace counted 412 Git initializations and 412
bare clones through the optional world before, 55 initializations and
416 clones after, including the four worlds in the new diagnostic.
Those instrumented runs are outside the timing series.

For timing I alternated 060e67d6 (tree cbc7de9bd552a436d6d1fb44ea9347100973c1ec)
and staged test tree 9ffd922c6dbcb3c68b7b0e7bc0896e2150b508d9. Seconds
below are monotonic elapsed, child user plus system CPU, and separate
queue waits excluding pre-queue CI waits.

| First | Base elapsed | Head elapsed | Base CPU | Head CPU | Base queue | Head queue |
|---|---:|---:|---:|---:|---:|---:|
| Base | 83.583 | 81.199 | 209.624 | 203.718 | 1649.017 | 1239.939 |
| Head | 83.415 | 80.221 | 208.390 | 200.911 | 1053.016 | 5405.402 |
| Base | 84.322 | 84.556 | 209.753 | 214.011 | 2347.013 | 791.134 |

The third pair regressed. Median elapsed fell from 83.583 to 81.199
and CPU from 209.624 to 203.718. Each control passed 333 and candidate
334, with only the diagnostic added. No timing exclusion, failure, skip,
cancellation or TODO. The savings here cover these four files only.

## Object storage

A harmless Git repack broke the diagnostic's assumption about the
location of the loose commit. It now changes all object files in the
first consumer, then checks the existing and subsequent worlds.

I repeated the command above with the same measurement procedure on
base tree cbc7de9b and revised tree f7afce69. Times are in seconds.

| First | Base elapsed | Head elapsed | Base CPU | Head CPU | Base queue | Head queue |
|---|---:|---:|---:|---:|---:|---:|
| Base | 89.258 | 85.460 | 225.096 | 216.874 | 258.486 | 272.711 |
| Head | 93.253 | 88.672 | 234.251 | 224.383 | 546.276 | 575.492 |
| Base | 93.091 | 91.093 | 234.058 | 230.290 | 652.520 | 735.037 |

Median elapsed fell from 93.091 to 88.672 and CPU from 234.058 to
224.383. All three controls passed 333 and candidates 334 with the
same title difference, no exclusions, failures, skips, cancellations
or TODOs.

## Observing construction

At fbf2c95f npm test passed 9,866 with two TODOs and no failures,
skips or cancellations. Preflight and npm run matrix:check passed.
Guarded mutations rejected rebuilding, sharing, using a per-world
key and ignoring the config. Packing and a directory rename survived.
The two review examples failed despite equivalent Git histories.
Both --no-pager and -c gc.auto=0 moved commit to a different position.

The diagnostic now compares identities assigned when preparing each
history. It checks both matching and distinct inputs without intercepting
Git commands. The selected diagnostic passed. The change is confined to
deterministic fixtures. A scan from the 78 host entries through relative
JavaScript references reached neither changed helper. No affected host
file was identified.

I repeated the four-file command on trees cbc7de9b and a32a4afe.
Each invocation held the shared suite slot. Direct judge tests ended
before these runs. The harness deferred admission during local CI
and sampled the process table for concurrent Actions runner work
throughout execution. No sample showed such work. The table uses
the same separate elapsed, CPU and queue measurements in seconds.

| First | Base elapsed | Head elapsed | Base CPU | Head CPU | Base queue | Head queue |
|---|---:|---:|---:|---:|---:|---:|
| Base | 94.513 | 90.523 | 237.980 | 229.871 | 248.359 | 257.430 |
| Head | 95.512 | 89.327 | 240.257 | 224.900 | 273.721 | 262.518 |
| Base | 95.419 | 91.528 | 239.303 | 232.597 | 273.657 | 262.513 |

Median elapsed fell from 95.419 to 90.523 seconds and CPU from
239.303 to 229.871 seconds. Every control passed 333 and candidate
334, adding only the diagnostic. No exclusions, failures, skips,
cancellations or TODOs.

## Rebuilding outside the cache

The 63f03f7c diagnostic accepted a guarded mutation that prepared a
fresh consumer instead of copying, because the unused cache still
reported the same identity. I reproduced that result. The diagnostic
now records Git Trace2 command names during each repeated preparation.
It requires an observed Git workload without commit or commit-tree.
The selected test passed. Each trace goes to a private temporary
directory and the environment is restored even on failure.

At 63f03f7c the full push verification passed 9,866 with two TODOs.
Preflight and matrix checks passed. The same two deterministic files
changed for this correction. The affected host set remains empty.

I reran the same four files with the same slot and process sampling
on trees cbc7de9b and 0da652c5. The initial control overlapped an
independent check for four seconds. I replaced the whole first pair
in its original order. The excluded control and candidate measured
96.398 and 89.951 elapsed, 241.291 and 228.115 CPU, 0.565 and 91.090
queue seconds. No Actions overlap was sampled. The retained pairs
had no competing suite. All attempts passed 333 on the control and
334 on the candidate with no skips, failures, cancellations or TODOs.

| First | Base elapsed | Head elapsed | Base CPU | Head CPU | Base queue | Head queue |
|---|---:|---:|---:|---:|---:|---:|
| Base | 95.185 | 90.829 | 239.203 | 229.795 | 76.929 | 0.199 |
| Head | 94.927 | 90.023 | 237.815 | 227.525 | 86.981 | 91.063 |
| Base | 94.796 | 90.086 | 238.798 | 228.415 | 92.103 | 91.034 |

Median elapsed fell from 94.927 to 90.086 seconds and CPU from
238.798 to 228.415 seconds.
