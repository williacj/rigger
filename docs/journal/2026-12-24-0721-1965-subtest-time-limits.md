ABOUTME: Journal for #1965: the short time limits removed from tests that run subtests under them,
with the class search and the runs.

# A test with subtests takes the suite's bound (#1965)

A test's own time limit covers all its subtests together, so a slow host failed it though nothing
it checks was wrong (PV-U31 on #1542). The 48 sites the card names now declare no limit, and the
deterministic tier's per-test bound in `test/suite.sh` ends a hang. Each edit removes the limit
argument and nothing else. No constant or import became unused: each `SETTLES_WITHIN` a site named
still limits other tests in its file.

## The class search

The card's script, under "The class", at this head prints one line, the test the card leaves out
for #1561:

```
test/verb-facts.test.mjs:221
```

Before the edits, at `9e7cbd58`, it printed that line and the 48 sites.

## Runs

Both ran at `45e2ff81`, whose `test/` tree is `07c82247358d2e8444a4b002674fbebff862e85a`.

`npm test -- --test-name-pattern='R-LOOP-26 escalation names' test/once.test.mjs` exited 0:

```
ℹ tests 34
ℹ suites 0
ℹ pass 34
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 18423.617834
```

`npm test` exited 0:

```
ℹ tests 8097
ℹ suites 0
ℹ pass 8095
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 233862.939583
```

No baseline run was made before the edits. The change touches no host-tier file, so no host run
was made.
