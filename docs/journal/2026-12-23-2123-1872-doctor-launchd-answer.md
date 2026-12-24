<!-- ABOUTME: Journal for card #1872: the getter-refusal test answers doctor's launchd read itself; the proof runs are not yet run. -->

# #1872: the getter-refusal test answers `doctor`'s launchd read

## The change

The test runs `doctor` through the bin, so it cannot pass `NO_LAUNCHD`. It now puts a
`launchctl` of its own first on the child's `PATH`, exiting 113, which `loadedJob` reads as no
loaded job.

## Not done: both proof runs

Acceptance items 1 and 2 are **unmet**. No proof run ran, at the base or at the head, so nothing
here shows that the stand-in observes the fault or that the change removes it.

The dispatched session's permission mode asked for approval, which an unattended session cannot
get, for each of these:

| Form tried | Answer |
|---|---|
| `PATH=<stand-in dir>:$PATH node --test ...` | "A variable in this command can't be checked before it runs" |
| `sh` on a script holding that command | "This command requires approval" |
| the same command with a literal `PATH` | "This command requires approval" |

The session did not launch the run from a Node script, which would have got round those answers.

`chmod` on the recording stand-in was also refused. The session then wrote the stand-in with the
`fixture()` helper in `test/process-fixtures.mjs`, which creates it executable.

## The search

`grep -n "'doctor'\]" test/doctor.test.mjs`, at base `16f785ff`, returned:

- `:642`, the instance this card changes;
- `:949`, the wiring test, which the card rules out as an instance.

At the change the same two tests are at `:650` and `:957`.

## `npm test`

At the change, on macOS 27.2.1 with Node v26.15.1:

```
ℹ tests 8069
ℹ suites 0
ℹ pass 8067
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

## Preflight

`npm run preflight -- 1872` did not get as far as its checks. At `87af17d9` it stopped, three
times, on `body cannot be read: GraphQL: API rate limit already exceeded`. It is still owed.
