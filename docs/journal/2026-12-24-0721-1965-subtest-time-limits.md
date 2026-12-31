ABOUTME: Journal for #1965: the short time limits removed from tests that run subtests under them,
and the kept-output fixture's role fault, with the searches and the runs.

# A test with subtests takes the suite's bound (#1965)

A test's own time limit covers all its subtests together, so a slow host failed it though nothing
it checks was wrong (PV-U31 on #1542). The 49 sites the card names now declare no limit, and the
deterministic tier's per-test bound in `test/suite.sh` ends a hang. In each named test the edit
removes the limit argument and nothing else.

The last site is V220, in `test/verb-facts.test.mjs`. It was that file's only user of
`SETTLES_WITHIN`, so the constant and the `settles-within.mjs` import go with it. In every other
file the name still limits other tests.

## The kept-output fixture

A reviewer's finding named a second fault: the fixture read a dispatch as the reviewer's wherever
its directory's path held `/reviewer/`, so under a temporary root below a `reviewer` directory the
PM stand-in took the reviewer's exit and hold. The fixture now takes each role from the directory
it made for it, and puts its own base under `rigger-1965/reviewer`, so the existing tests meet
that path on every host. With the base moved and the old expression still in place,
`npm test -- test/kept-output.test.mjs` reported 22 passing and 4 failing, the reviewer's
failures; with the fix it reported 26 passing.

`main` holds the same change to the fixture, from `f57e294f` (#1976), and this branch takes its
text. The session was not permitted to run `git merge`, so the branch has not merged `main`.

`test/clock-firing-world.mjs` at this head has a fault of the same shape, reading a card number
from the whole path. It is outside this card's "Lands in", and `f57e294f` fixes it on `main`.

## The searches

The card's script, under "The class", prints nothing at this head. At `9e7cbd58` it printed the
49 sites.

`grep -rnF "options.cwd.includes('/reviewer/')" test` printed nothing with the fix in place. The
reviewer's run of it at `81858525` returned the one site, `test/kept-output.test.mjs`.

## Runs

Both ran at `e45050f5`, whose `test/` tree is `189ddcee17c6ad9971ecb301df157efb840bd538`.

`npm test -- --test-name-pattern='R-LOOP-26 escalation names' test/once.test.mjs` exited 0:

```
ℹ tests 34
ℹ suites 0
ℹ pass 34
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 18771.779708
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
ℹ duration_ms 251504.612667
```

No baseline run was made before the first edits. The change touches no host-tier file, so no host
run was made.
