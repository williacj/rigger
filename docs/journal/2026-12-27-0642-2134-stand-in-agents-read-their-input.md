ABOUTME: Card 2134: the stand-in claude and codex read their input before they end. The test's
failure before the repair, its receipts, and the search for other places the fault could be.

# 2134: a stand-in that never reads its input

- **Branch:** `rigger-2134`, from `725faadd480d755d61e04e4dd00a649e60049ffc`.
- **Work commits:** `bac6b89175ec6701c6763565fca3f047e64c6a85`, and
  `adb256289086b32d8410d2b938150acce6229ed2`, which names the environment the test's `spawnSync` is
  handed. See "Runs".
- **Route:** kind `change`, maker `engineer` on `claude`; judges `reviewer` and `architect`, both on
  `codex`. The card's one label, `type:change`, moves neither.

## The repair

`stubClaude` and `stubCodex` ask `stubGh` for a stand-in that reads its standard input to the end
before it answers. The `gh` stand-in is as it was, since no prompt is handed to it. The test reaches
the stand-ins `checkSession` runs through `contractStandIn`, which `execute` now uses too.

## The test before the repair

`npm test -- test/provider-contract.test.mjs`, with the new test and `contractStandIn` over the
merge base's stand-ins: exit 1, 15 tests, 14 passed, 1 failed.

```text
✖ each contract stand-in reads all of its input, so none fails its writer
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      {
  +     error: 'EPIPE',
  -     error: undefined,
        name: 'claude',
        status: 0
      },
      {
  +     error: 'EPIPE',
  -     error: undefined,
        name: 'codex',
        status: 0
      }
    ]
```

## The added test

"each contract stand-in reads all of its input, so none fails its writer" catches a stand-in agent
that ends with input unread, which fails its writer with `EPIPE`. No other test in the file gives a
stand-in more than a pipe holds. It claims no requirement, as the card says.

Both receipts are `npm run mutation:receipt` at `adb256289086b32d8410d2b938150acce6229ed2`, on `test/stub-gh.mjs`, with anchor
`['/bin/cat > /dev/null'] : []`, count 1, and test `test/provider-contract.test.mjs`.

| Replacement | What the mutant does | Status | Result |
|---|---|---|---|
| `[] : []` | no stand-in reads its input | killed | the added test failed, on `EPIPE` for both `claude` and `codex` |
| `['/usr/bin/wc -c > /dev/null'] : []` | another program reads the input | survived | every test in the file passed |

The test reads each spawn's error and exit status, and the acceptance fixes both. So it reads no fact
that a behaviour-keeping replacement could change. The second receipt shows that it does not depend on
which program does the reading.

## Other places input is given

The acceptance names no fault class. This search is evidence only:
`grep -rnE "(spawnSync|execFileSync)\(.*\binput\b|entryChild\([^)]*input\)|stdin\.end\(input\)" test --include=*.mjs`,
leaving out the hits that match only the `--input-type` flag.

| Hit | What is given the input |
|---|---|
| `entry-child.mjs:32` | the command each caller names; the input is empty unless the caller sets it |
| `coordinator-fixtures.mjs:326` | the command each caller names |
| `cli.test.mjs:319` | the CLI, with empty input |
| `escalation-once-host.test.mjs:59` | the stand-in agent, run by a generated script |
| `gh-contract-cases.mjs:290` | `git apply`, which reads it |
| `suite-tiers.test.mjs:572`, `:578`, `:682`, `:690` | `git credential fill`, which reads it |
| `drain-push.test.mjs:30`, `kept-output.test.mjs:283` | the command the code under test names |

None is one of the two stand-ins this card names. I did not run the others with large input.

## Runs

- **Commit hook,** on the first work commit: exit 0, 6,140 tests, 6,138 passed, 0 failed, 2 to do.
- **Full suite,** run by the first push at `584d39d46b98332c981c9d0771f0e45bcabeb1a2`: it failed, and
  nothing was pushed. A rerun of `npm test` there gave 10,134 tests, 10,131 passed, 1 failed, 2 to do.
  The failure was "every git this repository spawns is handed an environment the call names", on the
  new test's `spawnSync`, which named none. The commit hook runs only the files a change touches, so
  it had not run that test. The second work commit repairs it.
- **After the repair,** `npm test -- test/provider-contract.test.mjs test/git-environment.test.mjs`:
  34 passed, 0 failed.
- **Second push,** at `7f966e3fab242289fccc2e1daa1947598f9cdc90`: the full suite failed on two tests in
  `test/once.test.mjs` and one in `test/report.test.mjs`, two of them on a time limit, and nothing was
  pushed. `npm test -- test/once.test.mjs test/report.test.mjs` then gave 276 passed, 0 failed, at load
  averages of 22, 26 and 21. Neither file uses `stubClaude` or `stubCodex`. The cause is not known.
  Filed as #2156.
- **Preflight,** at the same commit: every check passed but `clean`, which named a scratch file that the
  maker's own session writes under `.claude-tmp/` and the branch does not hold.
- **Affected files,** `npm test -- test/provider-contract.test.mjs test/doctor.test.mjs
  test/in-process-fixtures.test.mjs test/stand-in-warming.test.mjs`: 414 passed, 0 failed.
- **Host tier,** `npm run test:host -- test/in-process-fixtures-host.test.mjs`: 23 passed, 0 failed.
- **Commit:** the first one also took a scratch file under `.claude-tmp/`. It was amended out before
  any push, so the commit hook's run above is of the same three test files.
