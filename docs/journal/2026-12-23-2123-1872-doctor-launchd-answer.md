<!-- ABOUTME: Journal for card #1872: the getter-refusal test answers doctor's launchd read itself, with the proof runs at the base and the head. -->

# #1872: the getter-refusal test answers `doctor`'s launchd read

## The change

The test runs `doctor` through the bin, so it cannot pass `NO_LAUNCHD`. It now puts a
`launchctl` of its own first on the child's `PATH`, exiting 113, which `loadedJob` reads as no
loaded job.

## The proof runs

The unattended session that made the change could not run these, because its permission mode
asked for an approval nobody was there to give. The coordinator's session ran them afterwards,
once at each commit, on macOS 27.2.1, from the root of a checkout of that commit and not through
`test/suite.sh`:

```
PATH=<stand-in dir>:$PATH node --test --test-name-pattern='refuses a getter' test/doctor.test.mjs
```

`<stand-in dir>` held only a `launchctl` that appends its arguments to a file and exits 113,
without running the real one.

### At the base, `16f785ff`

The stand-in recorded two calls, one for each of the test's cases, so it observes the fault:

```
print gui/501/com.williacj.rigger
print gui/501/com.williacj.rigger
```

```
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 981.59325
```

The test passes there because the stand-in answers "not loaded".

### At the change, `b4cfb5f8`

The stand-in recorded no call; its record is empty.

```
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 970.171709
```

Commits after `b4cfb5f8` on this branch change only this entry.

## The search

`grep -n "'doctor'\]" test/doctor.test.mjs`, at base `16f785ff`, returned:

- `:642`, the instance this card changes;
- `:949`, the wiring test, which the card rules out as an instance.

At the change the same two tests are at `:650` and `:957`.

## `npm test`

At `b4cfb5f8`, on macOS 27.2.1 with Node v26.15.1, exit 0:

```
ℹ tests 8069
ℹ suites 0
ℹ pass 8067
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 233274.849834
```
