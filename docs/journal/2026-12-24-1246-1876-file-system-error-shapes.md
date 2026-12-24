ABOUTME: Journal for #1876: which hand-built errors in three test files stand in for `node:fs`,
the shape each now has, the guarded mutations, the runs, and the item that cannot be met.

# Three test files throw file-system errors as Node does (#1876)

## Not met: the reaper tests cannot fail under a mutation of `src/`

The card asks, for each test holding an instance, for a failing run under a mutation of `src/`.
The tests in `test/suite-reaper-decisions.test.mjs` exercise `test/suite-reaper`, whose one
import from `src/` the test replaces with a stub. A load hook over a run of that file at this
head reported `src files loaded: 0`. No change under `src/` can change what those tests assert,
so the card is escalated as `ambiguous`. `R1` and `R2` below mutate `test/suite-reaper` instead;
they show the tests discriminate and do not meet the item.

## The hits at `76a2ef64`

The card's search, run at `76a2ef64` over the three files, returns 21 hits. Line numbers are
that ref's. `:138` is the required instance the search misses. "ER" is
`test/environment-retry.test.mjs`, "SR" `test/sign-refusal.test.mjs`, "RD"
`test/suite-reaper-decisions.test.mjs`. Pages are under
`/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk/usr/share/man/`, read on macOS 27.2.1.

| Hit | Stands in for | Instance | Reason |
|---|---|---|---|
| ER:161 | a maker outcome's rejection | no | a Rigger code, `EVENT_NOT_RECORDED` |
| ER:1207 | `fs.mkdirSync` | yes | replaces the function |
| ER:1225 | `fs.writeFileSync` | yes | replaces the function |
| ER:1234 | `fs.symlinkSync` | yes | replaces the function |
| ER:1243 | `fs.mkdirSync` | yes | replaces the function |
| ER:1967 | `fs.realpathSync.native` | yes | replaces the function |
| ER:2085 | `fs.realpathSync.native` | yes | replaces the function |
| ER:2135 | `fs.realpathSync.native` | yes | replaces the function |
| SR:516 | `host.spawn` | no | a spawn |
| SR:636 | `host.stat` | yes | `realHost.stat` is `fs.statSync` itself (`src/substrate/host.mjs`) |
| SR:765 | `fs.writeFileSync` | yes | replaces the function |
| SR:842 | `host.spawn` | no | a spawn |
| SR:924 | `host.spawn` | no | a spawn |
| SR:1520 | `host.spawn` | no | a spawn |
| RD:110 | `lstatSync` | yes | the reaper's `node:fs` import is this function |
| RD:126 | `openSync` | yes | the reaper's `node:fs` import is this function |
| RD:138 | `openSync` | yes | the required instance |
| RD:150 | `writeSync` | yes | the reaper's `node:fs` import is this function |
| RD:163 | `writeSync` | yes | the reaper's `node:fs` import is this function |
| RD:465 | `spawnSync`'s result | no | a child's result |
| RD:467 | `spawnSync`'s result | no | a child's result |
| RD:550 | `spawnSync`'s result | no | a child's result |

## Each instance's system call and manual page

No code changed: each instance's code is on the replaced call's page.

| Instance | `syscall` | Code | Page and line | The line |
|---|---|---|---|---|
| ER:1207, ER:1243 | `mkdir` | `ENOSPC` | `man2/mkdir.2:154` | `.It Bq Er ENOSPC` "The new directory cannot be created because there is no space left on the file system that would contain it." |
| ER:1225 | `open` | `EROFS` | `man2/open.2:483` | `.It Bq Er EROFS` "The named file resides on a read-only file system, and the file is to be modified." |
| ER:1234 | `symlink` | `EROFS` | `man2/symlink.2:185` | `.It Bq Er EROFS` "The file .Fa path2 would reside on a read-only file system." |
| ER:1967, ER:2085, ER:2135 | `realpath` | `EIO` | `man3/realpath.3:114`, then `man2/stat.2:532` | `.Xr lstat 2 ,` (one of the calls whose errors `realpath` reports), then `.It Bq Er EIO` "An I/O error occurs while reading from or writing to the file system." |
| SR:636 | `stat` | `EACCES` | `man2/stat.2:523` | `.It Bq Er EACCES` "Search permission is denied for a component of the path prefix." |
| SR:765 | `open` | `ENOSPC` | `man2/open.2:426` | `.It Bq Er ENOSPC` "O_CREAT is specified, the file does not exist, and the directory in which the entry for the new file is being placed cannot be extended because there is no space left on the file system containing the directory." |
| RD:110 | `lstat` | `ENOENT` | `man2/lstat.2` (`.so man2/stat.2`), `man2/stat.2:550` | `.It Bq Er ENOENT` "The named file does not exist." |
| RD:126 | `open` | `EACCES` | `man2/open.2:321` | `.It Bq Er EACCES` "O_CREAT is specified, the file does not exist, and the directory in which it is to be created does not permit writing." |
| RD:138, `EACCES` | `open` | `EACCES` | `man2/open.2:321` | as RD:126 |
| RD:138, `ENOENT` | `open` | `ENOENT` | `man2/open.2:423` | `.It Bq Er ENOENT` "A component of the path name that must exist does not exist." |
| RD:150, RD:163 | `write` | `EIO` | `man2/write.2:234` | `.It Bq Er EIO` "An I/O error occurs while reading from or writing to the file system." |

SR:765's assertions now expect Node's message for that error, which a real `writeFileSync`
failure of this kind carries, in place of the invented text.

## Two further sites of the same fault

`sign-refusal.test.mjs` also replaced `fs.appendFileSync` twice with an error that had no code
at all, which the search cannot return. The file holds instances the card names, so `R-CARD-42`
makes them this card's. Both now throw `EACCES`, `errno` -13, `syscall` `open`, with the path
given (`man2/open.2:317`, "The required permissions ... are denied for the given flags."). The
two assertions that matched the invented text now match Node's message.

## Searches

The card's search (`grep -nE "Object.assign\(new Error\([^)]*\), \{ code: 'E"` over the three
files) at `76a2ef64` returned the 21 lines tabled above. Its pattern was run through `node`, the
session having no grant for `grep`. At the head it returns the eight non-instances:
`environment-retry` `EVENT_NOT_RECORDED`, four `spawn` sites in `sign-refusal`, and three child
results in `suite-reaper-decisions`.

Because the search misses errors with no literal code, every line in the three files holding
`new Error` or replacing an `fs` function was also read. That found RD:138 and the two
`appendFileSync` sites. The other hand-built errors stand in for a Rigger code, a child's
result, a signal, a spawn, a sink, a board read, an adapter or `os.homedir`, or are a test's own
guard.

## Guarded mutations

Each is a `npm run mutation:receipt` report at `05935b49`, whose `test/` tree is the head's
(`8e200866`). A receipt runs `sh test/suite.sh <file>` unmutated, mutated and restored, in a
worktree of its own. Every one reported `killed`, found its anchor the expected number of times,
and left the source clean. Each unmutated and restored run exited 0 with every named test
passing; each mutant run exited 1 with the same number of named tests.

| Id | Source and replacement | Named tests, mutant pass/fail | Failing test for the instance, and what the mutation did |
|---|---|---|---|
| M1 | `codex.mjs`: home `mkdirSync` cause `codex-directory-unmade` → `codex-home-file-unwritten` | 204, 203/1 | R26 `codex-home-mkdir` (ER:1207): wrong cause reported |
| M2 | `codex.mjs`: config write cause → `codex-directory-unmade` | 204, 203/1 | R27 `codex-config-write` (ER:1225): wrong cause |
| M3 | `codex.mjs`: auth link cause → `codex-directory-unmade` | 204, 203/1 | R27 `codex-auth-link` (ER:1234): wrong cause |
| M4 | `codex.mjs`: `tmp` `mkdirSync` cause → `codex-home-file-unwritten` | 204, 203/1 | R26 `codex-tmp-mkdir` (ER:1243): wrong cause |
| M5 | `codex.mjs`: scratch reread cause `directory-unusable` → `codex-directory-unmade` | 204, 203/1 | R29 `codex-tmp-realpath` (ER:1967): wrong cause |
| M6 | `codex.mjs`: both `realpathSync.native(directory)` causes → `codex-probe-exit` (anchor 2/2) | 204, 201/3 | "after probe" (ER:2085): wrong cause |
| M7 | `claude.mjs`: exclusion ancestor cause → `claude-exclusion-path` | 204, 203/1 | R29 Claude exclusion ancestor (ER:2135): wrong cause |
| M8 | `process.mjs`: `gone: error.code === 'ENOENT'` → `gone: true` | 171, 170/1 | S12 identity (SR:636): "an unreadable identity cleared its directory sign" |
| M9 | `groups.mjs`: failed write `reason: cause.message` → `reason: 'unread'` | 171, 165/6 | S20 (SR:765): "the report included unexpected write details" |
| M10 | `loop.mjs`: refused `sign.stopped` message drops `cause.message` | 171, 166/5 | "refused stop" and "S22" (the two `appendFileSync` sites): the refusal no longer names why |
| R1 | `test/suite-reaper`: the `lstatSync` catch rethrows `ENOENT` too | 48, 46/2 | "raw and bounded reaper traces retain octets" and "raw and bounded trace IO failures" (RD:110, 126, 138, 150, 163) |
| R2 | `test/suite-reaper`: the trace writer's catch throws | 48, 44/4 | "raw and bounded trace IO failures", "trace creation ENOENT", "trace creation EACCES and failed appends", "trace I/O fault outcomes" (RD:138, 163) |

## `npm test`

At `05935b49`, exit 0:

```
ℹ tests 8255
ℹ suites 0
ℹ pass 8253
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 250423.690375
```

Before any edit, at `d54621fc`, one `npm test` run exited 1 and the next exited 0. The failing
test's name was lost to truncated output, so no flake is filed for it.
