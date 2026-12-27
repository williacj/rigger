ABOUTME: Card 2150: a typed answer that cannot be written to the terminal now leaves a record.
The route, the red runs, the added tests' defects and receipts, and the runs.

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

Every receipt is `npm run mutation:receipt` with `test/verdict-world.mjs` as its source, one
occurrence of its anchor, and a commit whose `test/verdict-world.test.mjs` and
`test/verdict-world.mjs` equal the head's: `495cd61c863fc3310693c9909df7f0533a7449e8`.

### macOS, `--test-name-pattern "where the cat"`

Run on this machine. Each selected one test, and each restored run exited 0 with the source's hash
unchanged and a clean status.

| Receipt | Mutation | What the mutant does | Result |
|---|---|---|---|
| V1 | `could not write to the child's input:` is reworded | the message's first line says the same in other words | survived |
| K1 | `catEnd(record)}` becomes `catEnd("")}` | `cat`'s end reads as untold | killed, on `/\bcat\b.*\bSIGKILL\b/` |
| K2 | `complained += chunk;` becomes `complained += '';` | standard error is lost | killed, on `/written on standard error/` |

V1 keeps every behaviour the card and the title name, and the test reads the message it rewords.

### Linux, `--test-name-pattern "where script has ended"`

This machine is a Mac with no Linux to run on. The runs below were made on Ubuntu by CI's `fast` job
at `495cd61c`, through a temporary test in `test/verdict-terminal.test.mjs` that a later commit
removes. The job's log holds each receipt and run between `C2150 BEGIN` and `C2150 END` lines:
<https://github.com/williacj/rigger/actions/runs/52130832272/job/161197194414>

**I have not read that log**: this session was refused the commands that fetch it. What I know is
that the job passed, and the temporary test fails unless every row below comes out as stated (its
source is in `495cd61c`). For each receipt it also requires exit 0, the receipt's head to be the
commit run, one test in the unmutated and mutant runs, and for a killed one a single assertion
failure naming the text shown.

| Run | Change | Required, and so observed |
|---|---|---|
| Red | the helper as at `725faadd` | the one test fails, with `write EPIPE` and no record |
| Earlier test | the test as at `906b681c`, with `complained += '';` | passes: the fault below |
| V1 | `signal ${signal}` becomes `ended by ${signal}`, so the child's end is worded otherwise | survived |
| K1 | `signal ${signal}` becomes `a signal`, so the child's signal is lost | killed, on `SIGKILL` |
| K2 | `complained += '';`, so standard error is lost | killed, on `does not stand apart` |
| K3 | `${shown}` is dropped from the message, so the terminal's output is lost | killed, on `y\/N` |
| K4 | `${unwritten.message}` becomes `unsaid`, so the write's error is lost | killed, on `write EPIPE` |

V1 keeps every behaviour the card and the title name. The fact it changes, which nothing fixes, is
the wording around the child's signal, which the test reads.

### The fault these runs exposed

The Linux test matched the loader's line anywhere in the message. Every process inside the
pseudo-terminal inherits `LD_PRELOAD`, so the terminal shows that line too, and the test passed with
the child's standard error dropped. It now reads standard error from the child itself and requires
it in the message apart from what the terminal showed. The macOS test does not share the fault: K2
of its own receipts kills that mutation.

Two fault classes follow: an added test's assertion about one recorded thing that another of them
can satisfy, and, as the judges named it, an added platform-gated test with no receipt selecting it
on its platform. The searches for them, over the head:

`git diff origin/main...HEAD -- test/ | grep -nE '^\+test\(|^\+.*skip:'`: two hits, the two tests
above. The macOS one has its V1, K1 and K2, and the Linux one has the runs above.

`grep -nE 'assert\.match\(rejection\.message|assert\.match\(output\.stderr' test/verdict-world.test.mjs`:
nine hits.

| Lines | Asserted | Instance? |
|---|---|---|
| 174, 192 | `write EPIPE` | no: neither output holds it (Linux K4) |
| 175, 193 | the child's status or signal | no: neither output holds it (Linux K1) |
| 176, 194 | the question in the terminal's output | no: standard error does not hold it (Linux K3) |
| 177 | the line on standard error, macOS | no: only the launching shell writes it (macOS K2) |
| 178 | `cat`'s signal | no: neither output holds it (macOS K1) |
| 195 | the premise that the child's standard error holds the loader's line | no: it reads the child, not the message |

## The runs

No existing test or assertion was removed. `observedTerminal` now patches `spawn` through
`observingSpawn`, which the new tests share.

`npm test` on macOS at `3dea1a59d6e9bd44a6eec65cd353f2f2efc00106`, which holds the head's `test/`,
exited 0:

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
that import the helper, at `3dea1a59`: 42 tests, 42 passed.
