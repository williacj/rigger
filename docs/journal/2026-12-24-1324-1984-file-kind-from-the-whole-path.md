<!-- ABOUTME: Journal for card #1984: tests take a file's kind from its own name or from below a directory they name, with the runs that show it. -->

# #1984: a parent directory's name no longer decides a file's kind in a test

## The change

Every run below is on macOS, on 2026-12-24. The merge base is `d54621fc`. The change is
`223c9336`, whose `test/` tree is `ccc842b2`.

| Instance | What it decides from now |
|---|---|
| `test/admission-write.test.mjs`, the injected check | the closer's own name, failing on an owner |
| `test/judge-leftovers.test.mjs`, the judge's directory | equality with, or a prefix of, the directory beside the consumer's working directory |
| `test/event-sink.test.mjs`, a source file's layer | the first segment of its path below `src/` |
| `test/preflight.test.mjs`, the patch file | the name of its own directory |
| `test/claim-world.mjs`, the judge's Git call | the consumer's own `widgets-worktrees/judges/` at the argument's start |

The step "resume failing partway" passed with nothing removed: `resume` takes closers in name
order, so a failure on the hold stopped it at once. It now fails on an owner, and asserts that
the hold is gone and both owners stay.

The two searches return no instance but the two in `test/claude-folder-live.test.mjs`, which
#1985 holds. Every other hit is one the card rules not an instance.

"Caller path" below is the card's script, run as `node <file> <tier> <under> <test file>`.

## `test/admission-write.test.mjs`

Caller path, `test`, under `hold-parent/x`, with only the injected check put back to
`path.endsWith('.json') && path.includes('hold-')`. Exit 1:

```
✖ no closer's content changes after it first appears, across every write the module makes
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ [ 'hold', true ], [ 'owner', true ], [ 'owner', true ] ],
    expected: [ [ 'hold', false ], [ 'owner', true ], [ 'owner', true ] ],
ℹ tests 35
ℹ pass 34
ℹ fail 1
```

The same run with the change restored, exit 0: `tests 35`, `pass 35`, `fail 0`.

Plain `npm test -- test/admission-write.test.mjs`, with the check changed to
`path.includes('owner-')`. Exit 1:

```
✖ no closer's content changes after it first appears, across every write the module makes
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ [ 'hold', true ], [ 'owner', true ], [ 'owner', true ] ],
    expected: [ [ 'hold', false ], [ 'owner', true ], [ 'owner', true ] ],
ℹ tests 35
ℹ pass 34
ℹ fail 1
```

The same command with the change restored, exit 0: `tests 35`, `pass 35`, `fail 0`.

`npm run mutation:receipt` at `223c9336` made each of those two replacements. Each answered
`killed`: anchor found once, 35 tests unmutated, mutated and restored, that one test failing.
In both, the mutant read every closer as matching, so `resume` stopped on the hold.

## `test/judge-leftovers.test.mjs`

Caller path, `test:host`, under `judges/rigger-40/reviewer`, with the file as at `d54621fc`.
Exit 1:

```
✖ listing
  AssertionError [ERR_ASSERTION]: the unrelated leftover did not disappear during the listing
✖ exit
  AssertionError [ERR_ASSERTION]: the unrelated leftover did not disappear during the exit
ℹ tests 59
ℹ pass 56
ℹ fail 3
```

The same run at `223c9336`, exit 0: `tests 59`, `pass 59`, `fail 0`.

## `test/once.test.mjs`

Caller path, `test`, under `widgets-worktrees/judges/x`, with `test/claim-world.mjs` as at
`d54621fc`. Exit 1:

```
✖ given once where the stand-in maker exits 0 and opens a pull request, and the judge then dispatched under the same claim fails, ...
  AssertionError [ERR_ASSERTION]: ... L1 could not make card #10's workspace ...
    actual: { '10': 'Coding' },
    expected: { '10': 'Review' },
ℹ tests 190
ℹ pass 189
ℹ fail 1
```

The same run at `223c9336`, exit 0: `tests 190`, `pass 190`, `fail 0`.

## `test/event-sink.test.mjs`

`npm run test:host -- test/event-sink.test.mjs`, with the line `// observation/sink` added to
`src/workflow/judges.mjs`. Exit 1:

```
✖ no layer reaches for the sink: a verb under src/cli/ opens it, and every layer takes it as it is handed
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + [
  +   '<checkout>/src/workflow/judges.mjs'
  + ]
  - []
ℹ tests 42
ℹ pass 41
ℹ fail 1
```

The same command at `223c9336`, exit 0: `tests 42`, `pass 42`, `fail 0`.

`npm run mutation:receipt` put the same text at the end of a line of that file and answered
`killed`: anchor found once, one test unmutated, mutated and restored.
