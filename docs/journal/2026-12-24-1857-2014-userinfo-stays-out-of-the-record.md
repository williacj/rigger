<!-- ABOUTME: Journal for card #2014: one function keeps an address's user information out of what the engine records and prints, with the runs that show it. -->

# #2014: `<userinfo>` stands in place of an address's user information

## The change

`withoutUserinfo`, in `src/substrate/userinfo.mjs`, gives the right column of the card's table.

| Where | What it is applied to |
|---|---|
| `src/substrate/process.mjs` | each command line L0 records, and a process-table row it quotes as unreadable |
| `src/execution/groups.mjs` | each `cmd` L1 reads from its record |
| `src/substrate/data-ref.mjs` | the `reason` of a push that did not succeed |
| `src/substrate/worktrees.mjs` | git's words, in a failure's message and `stderr` and in a `why` |
| `src/cli/init.mjs` | the reason `init` prints, in place of its own replacement |

The census compares its two reads of a command line on the text as read, and builds each `cmd`
after that. No line that picks a process to end changed.

`test/network-boundary.test.mjs` changed only in its pins: with each `line`, `start` and `ordinal`
left out, its removed and added lines are the same. The `line` of 65 pins on
`src/substrate/worktrees.mjs` and one on `src/execution/groups.mjs` was already behind its source
at the merge base, and now names the line that holds the text.

`git diff origin/main --numstat` prints nothing for `test/kill-recorded.test.mjs`,
`test/restart-kill.test.mjs` and `test/process-census.test.mjs`.

## Runs at `e262948b`

The merge base is `410989a1`. Every run is on macOS 27.2.1 with Node 26.15.1.

The host-tier files, each run as `npm run test:host -- <file>`, each exit 0:

```
test/kill-recorded.test.mjs     tests 80   pass 80    fail 0     cancelled 0 skipped 0  todo 0
test/restart-kill.test.mjs      tests 23   pass 23    fail 0     cancelled 0 skipped 0  todo 0
test/worktrees.test.mjs         tests 65   pass 65    fail 0     cancelled 0 skipped 0  todo 0
test/init.test.mjs              tests 136  pass 136   fail 0     cancelled 0 skipped 0  todo 0
test/never-stop.test.mjs        tests 668  pass 668   fail 0     cancelled 0 skipped 0  todo 0
test/exit-cleanup.test.mjs      tests 116  pass 116   fail 0     cancelled 0 skipped 0  todo 0
test/process-adapter.test.mjs   tests 107  pass 107   fail 0     cancelled 0 skipped 0  todo 0
```

`npm test -- test/process-census.test.mjs`: `tests 63`, `pass 63`, `fail 0`.

The commit hook ran the whole deterministic suite at `186d1d07`: `tests 6781`, `pass 6779`,
`fail 0`, `cancelled 0`, `todo 2`. Both are declared in `test/loop-world.mjs`, which this change
leaves alone.
`e262948b` changes two test files after it, and the hook ran those: `tests 46`, `pass 46`.

## What each test catches

`npm run mutation:receipt` at `e262948b`. Each `killed` receipt found its anchor once and ran the
file's whole count unmutated, mutated and restored. The two host files ran the named test alone.

| Mutation | Receipt | The test that failed |
|---|---|---|
| the function stops at the first `@` | killed | the table |
| it replaces one address in a text | killed | the table, the workspace adapter |
| it reads past a `/` | killed | the table |
| the function's call out of the census's last round | killed | the six events, whichever read, the refused event |
| out of what an earlier round found | killed | whichever read |
| out of the reads after the census, all three | killed | whichever read; both in `test/sign-refusal.test.mjs` |
| out of the read of a late member alone | killed | whichever read |
| out of the read of a process L0 could not end, alone | killed | whichever read |
| out of the read of a swept process alone | killed | whichever read |
| out of the unreadable row | killed | the unreadable row |
| out of L1's read of its record | killed | the start |
| out of a push step's `reason` | killed | the push's reason |
| out of the `reason` of a git call that threw | killed | the push's reason |
| out of a failure's `stderr` | killed | the workspace adapter |
| out of git's first line | killed | the workspace adapter |
| out of the unnamed main line, and the unnamed branch head | killed, killed | the workspace adapter |
| out of the census's last round, on a real host | killed | the real process, in `test/process-adapter.test.mjs` |
| out of `init`'s report | killed | `a nonzero git answer with credential-bearing stderr omits the userinfo`, in `test/init.test.mjs` |
| git handed the replaced address | no verdict | see below |

The last one has no verdict because the file's own check of git's arguments, which runs in a hook,
fails beside the test. The test failed on its own assertion too:

```
actual:   [ [ 'ls-remote', undefined ], [ 'fetch', undefined ], [ 'push', undefined ] ]
expected: [ [ 'ls-remote', 'https://user:pass@host.invalid/o/r.git' ],
            [ 'fetch', 'https://user:pass@host.invalid/o/r.git' ],
            [ 'push', 'remote.rigger-data-push.url=https://user:pass@host.invalid/o/r.git' ] ]
```

Rewording a message keeps the tests green. Each of these receipts answered `survived`: the words
before a refused event, before an unreadable row, before git's exit code, after an unnamed main
line, after more than one push URL, and before another ref at the address. The other added tests
read no fact that neither the card nor `R-SAFE-1` fixes.

`npm run proof:diff` at `e262948b`:

| Test | Report |
|---|---|
| both added to `test/sign-refusal.test.mjs` | proves |
| the push's reason, in `test/data-ref.test.mjs` | proves |
| the address git is handed, in `test/data-ref.test.mjs` | passes at the base, because the card keeps that behaviour |
| the six in `test/userinfo.test.mjs` | no verdict at the base, which holds no `src/substrate/userinfo.mjs` |

## Limits

- The real-host runs above are macOS alone.
- The server's words the push and workspace tests hand back follow gitprotocol-pack(5)'s `ERR`
  line. The declined push follows what git 2.54.0 printed against a local bare origin whose hook
  declined it.
