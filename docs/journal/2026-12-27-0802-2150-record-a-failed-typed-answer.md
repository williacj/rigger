ABOUTME: Card 2150: a typed answer that cannot be written to the terminal now leaves a record.
The route, the red run, the added tests' defects and receipts, and the runs.

# A failed typed answer leaves a record

Branch `rigger-2150`, the topic rule's name for the card, from `main` at `725faadd`. Route: kind
`change`, no `maker:codex` label, so a Claude maker (`engineer`, standard tier) and Codex judges as
`reviewer` and as `architect`.

## What records `cat`

`cat` runs under a short `perl` parent, `CARRIER` in `test/verdict-world.mjs`. A shell was not
enough: `$?` spells a signal as an exit status, and a shell waiting for `cat` keeps `cat`'s input
open, so a write made just after `cat` ended could still succeed and be lost. `perl` closes its own
input before it waits, and reads the signal and the exit status apart.

## The macOS test before the change

The test ran against the helper as it stood at `725faadd`, with `exec cat`:

```text
✖ where the cat carrying the typed answer has ended, atTerminal rejects with the write error, both ends and both outputs, and writes the answer once (959.280083ms)
  Error: write EPIPE
      at afterWriteDispatched (node:internal/stream_base_commons:139:10)
      ...
      at Socket.write (node:net ...)
      at child.stdin.write (test/verdict-world.test.mjs:155:20)
      at Socket.<anonymous> (test/verdict-world.mjs:232:24)
    errno: -32,
    code: 'EPIPE',
    syscall: 'write'
```

The elided frames are Node's own, and the paths are cut to the repository.

## The added tests

Both are in `test/verdict-world.test.mjs`.

- "where the cat carrying the typed answer has ended, ...". The defect it catches: on macOS a failed
  write ends the test unhandled, or its record lacks one of the five things, or the answer is sent
  again.
- "where script has ended before the typed answer is written, ...". The defect it catches: the same
  on Linux, where the test writes straight to `script`. The other test is skipped there.

No test in the file caught either. No `// proves` line: the card claims no requirement.

Each receipt is `npm run mutation:receipt` at `ac8df4b4`, with `--test-name-pattern "where the cat"`.
Each anchor is in `test/verdict-world.mjs` and occurred once. Each restored run passed.

| Receipt | Mutation | Result |
|---|---|---|
| V1 | the message's first line is reworded | survived |
| K1 | `catEnd(record)` becomes `catEnd("")` | killed, on the assertion for `cat`'s signal |
| K2 | standard error is collected as empty | killed, on the assertion for the line on standard error |

V1 keeps every behaviour the card and the title name, and the test reads the message it rewords. K1
and K2 each drop one of the five things.

## What is not proved here

The Linux test has not run on this machine, which is macOS, so it has no receipt and no red run.
The receipt tool also refuses a run holding a skipped test. CI's `fast` job runs it on Ubuntu; its
result at the head is the evidence that it passes. Its standard-error line comes from glibc's loader
refusing an `LD_PRELOAD` it cannot open.

## The runs

No existing test or assertion was removed. `observedTerminal` now patches `spawn` through
`observingSpawn`, which the new tests share.

`npm test` on macOS at `ac8df4b4`, which holds the head's `test/`, exited 0:

```text
ℹ tests 10135
ℹ pass 10132
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
ℹ todo 2
```

The skipped test is the Linux one.

`npm run test:host -- test/config-pin-readers.test.mjs test/verb-forge-kill.test.mjs`, the host files
that import the helper, at `ac8df4b4`: 42 tests, 42 passed.
