<!-- ABOUTME: Journal for card #1976: test fixtures take a card, a role or a directory from what their own world made, with the runs that show it. -->

# #1976: fixture identity no longer depends on where the suite runs

## The change

Every run below is on macOS, on 2026-12-24. The merge base is `2e6e0db6` and the change is
`f57e294f`, whose `test/` tree is `c26ce1ea`.

| Instance | What it uses now |
|---|---|
| `test/clock-firing-world.mjs`, the card | a map from each directory the world made to the card it was made for |
| `test/kept-output.test.mjs`, the role | a map from each directory the world made to the role it was made for |
| `test/failed-maker.test.mjs`, all four checks | `commandsIn`, which matches only directories under this world's own `workspaces/` or `escalations/` |
| `test/hand-label.test.mjs`, the card's step | equality with the card's workspace under this world's root |
| `test/answered-escalation.test.mjs`, the removed directory | equality with the directory the row left |

Both maps refuse a directory the world did not make, by name, where the old text guessed or threw
a `TypeError`.

The first three files now make their worlds under a path of the kind that broke them, so a plain
run sees the fault return. The other two do not: the card asks that only of files that failed.

## The search at the head

```
test/coordinator-launchers.test.mjs:2488:    assert.doesNotMatch(call.cwd.split('/').at(-1), /^[1-9][0-9]*-[a-z][a-z0-9]{0,19}-mini$/);
test/environment-retry.test.mjs:2345:  assert.ok(realpathSync.native(request.cwd).includes(';host/main'));
test/escalation-once-host.test.mjs:82:  assert.match(role.cwd, /\/escalations\/rigger-12\/pm\/main$/);
test/listing-stand-in.mjs:17:  if (cwd.includes("'")) throw new Error(`the listing stand-in cannot quote the directory ${cwd}`);
```

These are the four hits the card rules not instances. No instance is still a hit.

## The caller-path runs

The card's script, on `test/clock-firing.test.mjs`, `test/kept-output.test.mjs`,
`test/failed-maker.test.mjs`, `test/hand-label.test.mjs` and
`test/answered-escalation.test.mjs`. Each run reported 404 tests, none cancelled or skipped.

| `<under>` | At the merge base | At `f57e294f` |
|---|---|---|
| `rigger-1965/reviewer/tmp` | exit 1; pass 391, fail 13 | exit 0; pass 404, fail 0 |
| `rigger-1965/architect/tmp` | exit 1; pass 395, fail 9 | exit 0; pass 404, fail 0 |
| `rigger-10/workspaces/escalations/scratch/rigger-12` | exit 1; pass 396, fail 8 | exit 0; pass 404, fail 0 |
| none: `npm test` with a plain `TMPDIR` | exit 0; pass 404, fail 0 | exit 0; pass 404, fail 0 |

The counted failures at the merge base were in `clock-firing` and, under `reviewer`,
`kept-output`'s `pm` cases, or, under the third path, `failed-maker`'s F6 `command`.

The summary lines at `f57e294f`, in the order reviewer, architect, third:

```
ℹ tests 404
ℹ pass 404
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 109601.807916
exit 0

ℹ tests 404
ℹ pass 404
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 108761.166167
exit 0

ℹ tests 404
ℹ pass 404
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 104408.055083
exit 0
```

## Each check put back alone

With only that check at its merge-base text, a plain `npm test -- <file>`; then the same run with
the change restored and `git status` clean.

| Check put back | Run | Put back | Restored |
|---|---|---|---|
| `test/clock-firing-world.mjs:104` | `test/clock-firing.test.mjs` | exit 1; tests 144, pass 135, fail 9 | exit 0; tests 144, pass 144, fail 0 |
| `test/kept-output.test.mjs:118` | `test/kept-output.test.mjs` | exit 1; tests 26, pass 22, fail 4 | exit 0; tests 26, pass 26, fail 0 |
| `test/failed-maker.test.mjs:465` | `test/failed-maker.test.mjs` | exit 1; tests 62, pass 60, fail 2 | exit 0; tests 62, pass 62, fail 0 |

What failed:

```
clock-firing: B1 B22, B2, B4, B5, B6, B24, F2, and the architect probe with its "freed-slot pull"
  Error: condition did not hold: () => world.events().filter(({ event }) => event === 'dispatch.end').length === 3   (B1 B22)
  Error: condition did not hold: () => world.held.has(11)   (B2)
  Error: condition did not hold: () => world.held.has(1)   (B4)
  Error: condition did not hold: () => world.held.has(10)   (the others)
kept-output: O1 O2 "pm exit 7", and O3 "pm"
  AssertionError: Expected values to be strictly equal: 0 !== 7
  AssertionError: the injected deadline ended the target role
failed-maker: F6 "command"
  AssertionError: no maker command actually started: 2 !== 0
```

`npm run mutation:receipt` at `f57e294f` made the same three replacements. Each answered
`killed`, with the anchor found once, the file restored byte for byte, and as many tests mutated
as unmutated: 144, 26 and 62. The mutant read card 1965, the role `reviewer` for the `pm`, and
the fixture's two `git` commands as a maker's.

## The whole of `npm test` at `f57e294f`

With a plain `TMPDIR`, exit 0:

```
ℹ tests 8237
ℹ suites 0
ℹ pass 8235
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 345811.791542
```

With the card's script and no file named, `<under>` as `scratch/rigger-1965/reviewer/tmp`, exit 0:

```
ℹ tests 8237
ℹ suites 0
ℹ pass 8235
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 307206.037625
```

`npm run matrix` changed nothing. The host tier was not run under such a path.
