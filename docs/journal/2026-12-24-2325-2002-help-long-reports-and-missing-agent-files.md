<!-- ABOUTME: Journal for card #2002: `--help` after a verb, a long report in a pipe, a Claude Code role with no agent file, and the guide's setup commit, with the runs that show each. -->

# #2002: a verb that is only asked about does nothing, and a long report arrives whole

## The change

| Where | What it does now |
|---|---|
| `src/cli/verbs.mjs` | `--help` or `-h` as the first word after any verb but `init` prints the help. Any other word after a verb that takes none is refused by name. |
| `src/cli/rigger.mjs` | The exit waits for Node's callback on the write, which comes once the reader has the whole text or the write failed. |
| `src/substrate/providers/claude.mjs` | The agent file is read before the CLI starts. One that cannot be read is `agent-unreadable`, naming the file, as in the Codex adapter. `SavePlugin` and `PublishPlugin` are withheld. |
| `docs/guide.md` | "Provisioning the gate", step 1, ignores .rigger/ and then commits, by path, everything `rigger init` wrote. |

`npm run budget:package` counts 13363 production lines at the merge base `bcb60693` and 13368 with
this change, of 13980. By the same count the CLI and config go from 3062 to 3066, of 3130, and L0
from 3929 to 3930, of 3960.

## The failures first

At the merge base's source, with the tests of this change:

- The piped report arrived as 131072 of 307369 bytes for a prompt reader, and as 65536 for a slow
  one. The long refusal on standard error was cut too.
- `doctor --help` ran `doctor`, and each word after a verb was dropped.
- Without the agent file, the stand-in agent started, for the maker and for the judge.
- The withheld list held neither plugin tool.

## Runs

On macOS 27.2.1 with Node 26.15.1. Each host file ran alone, as `npm run test:host -- <file>`, at
`5101946e`, except the last three lines of the table:

```
maker-dispatch             tests 12  pass 12   judge-dispatch-host       tests 6   pass 6
escalation-once-host       tests 4   pass 4    escalation-loop-host      tests 35  pass 35
escalation-directory-host  tests 15  pass 15   hold-close-verbs          tests 44  pass 44
loop-host                  tests 7   pass 7    loop-pull-host            tests 7   pass 7
judge-leftovers            tests 59  pass 59   restart-kill              tests 23  pass 23
once-host                  tests 8   pass 8    restart-concurrency       tests 7   pass 7
verb-forge-kill            tests 21  pass 21   printable-closer-verbs    tests 18  pass 18
config-pin-readers         tests 21  pass 21   dispatch-activities-host  tests 10  pass 10
activities-host            tests 4   pass 4    guard-probe-kill          tests 20  pass 20
kill-recorded              tests 80  pass 80   in-process-fixtures-host  tests 22  pass 22
stand-in-agent             tests 23  pass 23   package                   tests 26  pass 26
demo                       tests 8   pass 8    workflow-files            tests 93  pass 93
init                       tests 136 pass 136  call-events               tests 26  pass 26
dispatch                   tests 51  pass 51   provider-claude-live      tests 21  pass 3, 18 skipped
loop-world-host            tests 7   pass 7    at dd1a61c8
run                        tests 27  pass 27   at 8baed14d
step-restart-kill          tests 1   pass 1    at 8baed14d
```

At `5101946e` `test/loop-world-host.test.mjs` failed one test, which waited its whole 406 seconds.
Its workspace fixture removed a directory that had been empty and now holds the agent file.

CI's `fast` job failed at `5101946e` in one step, the added-timer check: a test this change had
added to `test/environment-retry.test.mjs` armed real timers. That test is gone, because the tests
named below catch its defect. The job, which runs the whole deterministic tier, passed at `dd1a61c8`.

## Existing tests that changed

- `test/provider-claude.test.mjs`, "the agent file the invocation hands the CLI is the one given,
  under the directory, and is not read". It checked that the CLI is handed the path given, using a
  file that does not exist. The path is now checked by "… as its path and not its text". That an
  absent file is let through is what this card ends, and "an agent file that is absent, or that is a
  directory, is refused …" checks the new behaviour. Both are in the same file.
- `test/maker-git.test.mjs`: its exact list of withheld tools gains the two.
- `test/network-boundary.test.mjs`: one reviewed entry, for the new line that names `verdict`.
- Every other changed line is in a fixture that gains the agent files its roles name. Most get them
  from `agentFiles` in `test/verb-consumer.mjs` or `holdAgentFiles` in `test/loop-world.mjs`. In
  `test/loop.test.mjs` and `test/loop-world-host.test.mjs`, the fixture of "a no-clock maker whose
  adapter wraps a refused probe kill …" removes the directory with what it now holds.

Each changed fixture needs its files. In a scratch copy of `dd1a61c8` whose `agentFiles` answered no
file, tests over the fixtures that call it failed, with two exceptions: the consumer in
`test/step-restart-kill.test.mjs` and the pushing one in `test/run.test.mjs`. `8baed14d` puts both
back as they were. That copy did not run `test/loop.test.mjs`, `test/role-dispatch.test.mjs`,
`test/verdict-check.test.mjs` or `test/escalation-route.test.mjs`. Those failed in this branch's own
suite runs, for the absent file, before their fixtures changed.

## What each added test catches

`npm run mutation:receipt`, at `8baed14d` for `test/run.test.mjs` and at `5101946e` for the other four
test files. "Round one" has the runs since. Each receipt found its anchor once, ran the same number of tests unmutated, mutated and restored, and put
the source back byte for byte. Each failure is an assertion of the test named.

| Mutation | Receipt | The test that failed |
|---|---|---|
| `-h` no longer read | killed | `every verb but init, given -h` |
| `--help` no longer read | killed | `every verb but init, given --help` |
| a word after a verb no longer refused | killed | `each verb that takes no words` |
| the world's card put in Backlog, in the test file | killed | `the verbs that write, given no word`: the control, which shows the world is one the verbs act in |
| the exit no longer waits for the write | killed | the prompt reader, the slow reader and the long refusal, in `test/run.test.mjs` |
| the exit waits one second and no more | killed | the slow reader alone: 65536 of 307400 bytes |
| a failed write is thrown | killed | the reader that closes the pipe |
| the status is always 0 | killed | the long refusal |
| the agent file not read | killed | the absent file, in `test/provider-claude.test.mjs` |
| the agent file not read | killed | the maker's and the judge's, in `test/once.test.mjs` |
| the agent file's path resolved and its bytes not read | killed | the absent file: a directory in its place was let through |
| `SavePlugin` out of the list | killed | the withheld plugins |
| `PublishPlugin` out of the list | killed | the withheld plugins |
| the CLI handed the file's text | killed | "… as its path and not its text" |
| `.claude/agents` out of the guide's `git add` | killed | the guide |
| the guide's `.gitignore` line removed | killed | the guide |

The next table changes something a test reads that nothing fixes. Every receipt answered `survived`.

| Replacement | The fact | Tests run |
|---|---|---|
| "so it did nothing" reworded | the refusal's wording | the four in `test/cli.test.mjs` |
| `pause`'s line in the help reworded | the help's wording | the same four |
| the owner's pause reworded | the closer's reason | the same four |
| a heading of the report reworded | the report's text | the four in `test/run.test.mjs` |
| the pull request number's refusal reworded | the refusal's text | the same four |
| the agent file read as text, not bytes | how it is read | the three in `test/provider-claude.test.mjs` |
| the two plugin tools in the other order | their order | the same three |
| L1's words for an adapter's refusal reworded | the reason's wording | the two in `test/once.test.mjs` |
| the guide's commit message reworded | the setup's other lines | the one in `test/guide-setup.test.mjs` |

`npm run proof:diff` at `5101946e` answers `proves` for each added test that claims a requirement:
both in `test/once.test.mjs` (`R-FAIL-8`), and in `test/provider-claude.test.mjs` the absent file
(`R-FAIL-8`) and the withheld plugins (`R-SAFE-9`).

## Round one: a hold on the first failure went unseen

The reviewer found items 10 and 11 unmet by their tests, on
[#2036](https://github.com/williacj/rigger/pull/2036#issuecomment-8067861169). Both cases in
`test/once.test.mjs` read only the closer, so they passed where Rigger held on one failure. The code
was right.

**The fix.** Each case now reads the consumer's record through `assertHeldOnSecondFailure`: the
role's dispatch, its failure on attempt 1 naming the file, the decision `again`, a second dispatch
with its own id, its failure on attempt 2 naming the file, the decision `hold`, and only then
`admission.close`. The checks that nothing started and that the closer names the file stay.

**The search.** Over the test files this branch changes:

```
rg -n "second failure|two (alike )?failures|failed twice|closes admission|heldReason"
```

Its hits, besides the helper's own lines and `withheldReason`, whose name contains the word:

- both cases in `test/once.test.mjs`, the two fixed here;
- in the same file, the text of an escalation comment after a judge failed twice;
- in `test/loop.test.mjs`, a comment on one case and an assertion that admission did not close.

The last two are main's, and this branch did not add them. The reviewer's own search, for tests of a
missing agent file, finds the same two cases and no other that claims a hold.

**The receipts**, at `f5f09174`, both cases in each run. The source was the same, byte for byte,
after each.

| Mutation in `src/workflow/next-action.mjs` | Receipt | What failed |
|---|---|---|
| the reviewer's, as the verdict gives it: hold on the first failure | killed | both, on the order of the record: one dispatch, then the close |
| two alike failures never hold | killed | both, on the order of the record: the second decision is `stop` |

Main moved, and its merge `933ebf2a` changed other tests in `test/provider-claude.test.mjs`. So
every row above for that file and for `test/once.test.mjs` was run again at `f5f09174`, and each gave
the same answer. `npm run proof:diff` there answers `proves` for the same four tests.

At `f5f09174`, `npm test -- test/once.test.mjs` passes 192 of 192. The host files `run`, `once-host`,
`maker-dispatch`, `judge-dispatch-host` and `loop-world-host` pass 27, 8, 12, 6 and 7, with none
failed.

## Limits

- The host runs above are macOS alone.
- The live tests were skipped. No real Claude Code session has been seen to withhold the two tools.
  What `SavePlugin` does is the card's account of the tool's own definition.
- `rigger -h`, with no verb, is still "no such verb". The card does not ask for it.
- A command whose reader has gone ends with the verb's own status, as it did before.
