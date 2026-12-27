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
