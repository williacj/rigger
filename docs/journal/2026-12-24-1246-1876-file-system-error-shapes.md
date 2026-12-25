ABOUTME: Journal for #1876: which hand-built errors in three test files stand in for `node:fs`,
the shape each now has, the guarded mutations with their quoted runs, and the `npm test` run.

# Three test files throw file-system errors as Node does (#1876)

## What `R1` and `R2` show

The tests in `test/suite-reaper-decisions.test.mjs` exercise `test/suite-reaper`, so their
mutations go there, as the card's mutation item says after the escalation's answer. Five of them
hold an instance, at lines 217, 263, 386, 405 and 532 of `319ae644`.

- `R1` rethrows the `ENOENT` that the reaper ignores when it looks at its trace destination. It
  fails the tests at 217 and 263.
- `R2` makes the trace writer throw where it swallows a failure. It fails the tests at 263, 386,
  405 and 532.

Between them they fail all five.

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
| ER:1964 | `fs.realpathSync.native` | yes | replaces the function |
| ER:2082 | `fs.realpathSync.native` | yes | replaces the function |
| ER:2132 | `fs.realpathSync.native` | yes | replaces the function |
| SR:520 | `host.spawn` | no | a spawn |
| SR:642 | `host.stat` | yes | `realHost.stat` is `fs.statSync` itself (`src/substrate/host.mjs`) |
| SR:772 | `fs.writeFileSync` | yes | replaces the function |
| SR:850 | `host.spawn` | no | a spawn |
| SR:932 | `host.spawn` | no | a spawn |
| SR:1530 | `host.spawn` | no | a spawn |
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
| ER:1964, ER:2082, ER:2132 | `realpath` | `EIO` | `man3/realpath.3:114`, then `man2/stat.2:532` | `.Xr lstat 2 ,` (one of the calls whose errors `realpath` reports), then `.It Bq Er EIO` "An I/O error occurs while reading from or writing to the file system." |
| SR:642 | `stat` | `EACCES` | `man2/stat.2:523` | `.It Bq Er EACCES` "Search permission is denied for a component of the path prefix." |
| SR:772 | `open` | `ENOSPC` | `man2/open.2:426` | `.It Bq Er ENOSPC` "O_CREAT is specified, the file does not exist, and the directory in which the entry for the new file is being placed cannot be extended because there is no space left on the file system containing the directory." |
| RD:110 | `lstat` | `ENOENT` | `man2/lstat.2` (`.so man2/stat.2`), `man2/stat.2:550` | `.It Bq Er ENOENT` "The named file does not exist." |
| RD:126 | `open` | `EACCES` | `man2/open.2:321` | `.It Bq Er EACCES` "O_CREAT is specified, the file does not exist, and the directory in which it is to be created does not permit writing." |
| RD:138, `EACCES` | `open` | `EACCES` | `man2/open.2:321` | as RD:126 |
| RD:138, `ENOENT` | `open` | `ENOENT` | `man2/open.2:423` | `.It Bq Er ENOENT` "A component of the path name that must exist does not exist." |
| RD:150, RD:163 | `write` | `EIO` | `man2/write.2:234` | `.It Bq Er EIO` "An I/O error occurs while reading from or writing to the file system." |

SR:772's assertions now expect Node's message for that error, which a real `writeFileSync`
failure of this kind carries, in place of the invented text.

## Two further sites of the same fault

`sign-refusal.test.mjs` also replaced `fs.appendFileSync` twice with an error that had no code
at all, which the search cannot return. The file holds instances the card names, so `R-CARD-42`
makes them this card's. Both now throw `EACCES`, `errno` -13, `syscall` `open`, with the path
given (`man2/open.2:317`, "The required permissions ... are denied for the given flags."). The
two assertions that matched the invented text now match Node's message.

## Searches

The card's search (`grep -nE "Object.assign\(new Error\([^)]*\), \{ code: 'E"` over the three
files) at `76a2ef64` returned the 21 lines tabled above. Its pattern was run through `node` over
`git show 76a2ef64:<file>` for each of the three, the session having no grant for `grep`, and the
line numbers in the table and every `ER:` and `SR:` reference here are that output's. At the head it returns the eight non-instances:
`environment-retry` `EVENT_NOT_RECORDED`, four `spawn` sites in `sign-refusal`, and three child
results in `suite-reaper-decisions`.

Because the search misses errors with no literal code, every line in the three files holding
`new Error` or replacing an `fs` function was also read. That found RD:138 and the two
`appendFileSync` sites. The other hand-built errors stand in for a Rigger code, a child's
result, a signal, a spawn, a sink, a board read, an adapter or `os.homedir`, or are a test's own
guard.

## Guarded mutations

Each is a `npm run mutation:receipt` report at `319ae644` (`test/` tree `8e200866`), before `main`
was merged; "After merging `main`" gives the reruns on the merged code. A receipt runs `sh test/suite.sh <file>` unmutated, mutated and restored, in a worktree of
its own, so each is an `npm test` run of its file. Every one reported `killed`, found its anchor
the expected number of times, and left the source clean.

| Id | Source and change | Anchors | Error sites | Mutant pass/fail |
|---|---|---|---|---|
| M1 | `src/substrate/providers/codex.mjs`: the home `mkdirSync` reports `codex-home-file-unwritten` | 1 | ER:1207 | 203/1 |
| M2 | `src/substrate/providers/codex.mjs`: the config write reports `codex-directory-unmade` | 1 | ER:1225 | 203/1 |
| M3 | `src/substrate/providers/codex.mjs`: the auth link reports `codex-directory-unmade` | 1 | ER:1234 | 203/1 |
| M4 | `src/substrate/providers/codex.mjs`: the `tmp` `mkdirSync` reports `codex-home-file-unwritten` | 1 | ER:1243 | 203/1 |
| M5 | `src/substrate/providers/codex.mjs`: the scratch reread reports `codex-directory-unmade` | 1 | ER:1964 | 203/1 |
| M6 | `src/substrate/providers/codex.mjs`: both directory reads report `codex-probe-exit` | 2 | ER:2082 | 201/3 |
| M7 | `src/substrate/providers/claude.mjs`: the exclusion ancestor read reports `claude-exclusion-path` | 1 | ER:2132 | 203/1 |
| M8 | `src/substrate/process.mjs`: every unreadable identity counts as gone | 1 | SR:642 | 170/1 |
| M9 | `src/execution/groups.mjs`: a failed write sign says `unread` in place of the error's message | 1 | SR:772 | 170/1 |
| M10 | `src/scheduling/loop.mjs`: a refused `sign.stopped` no longer names why | 1 | `appendFileSync` | 166/5 |
| M11 | `src/scheduling/loop.mjs`: `sign.stopped` records no signs | 1 | `appendFileSync`, row `S2` | 139/32 |
| R1 | `test/suite-reaper`: the reaper rethrows `ENOENT` from its trace `lstatSync` | 1 | RD:110 to RD:163 | 46/2 |
| R2 | `test/suite-reaper`: the reaper's trace writer throws from its catch | 1 | RD:110 to RD:163 | 44/4 |

`M11` covers the `S2` row, which throws one of the two `appendFileSync` errors and passes under
`M10`.

## Quoted runs

For each receipt: the changed lines, the three runs' counts, and each failing test that throws one
of the changed errors, with its message. A parent test is listed with its subtest, because the
error is thrown while it runs. Other failing tests are counted and not quoted. `<tmp>` stands for
the receipt's temporary directory.

### M1

L2 got the wrong cause.

```diff
-  atStart('codex-directory-unmade', () => mkdirSync(home));
+  atStart('codex-home-file-unwritten', () => mkdirSync(home));
```

- Unmutated: 204 pass, 0 fail, exit 0.
- Mutated: 203 pass, 1 fail, exit 1.
- Restored: 204 pass, 0 fail, exit 0.

Failed: `source cause R26 codex-home-mkdir is tagged where preparation fails and reaches L2 through L1`

```text
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   kind: 'codex-home-file-unwritten'
-   kind: 'codex-directory-unmade'
  }
```

### M2

L2 got the wrong cause.

```diff
-  atStart('codex-home-file-unwritten', () => writeFileSync(join(home, 'config.toml'), content));
+  atStart('codex-directory-unmade', () => writeFileSync(join(home, 'config.toml'), content));
```

- Unmutated: 204 pass, 0 fail, exit 0.
- Mutated: 203 pass, 1 fail, exit 1.
- Restored: 204 pass, 0 fail, exit 0.

Failed: `source cause R27 codex-config-write is tagged where preparation fails and reaches L2 through L1`

```text
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   kind: 'codex-directory-unmade'
-   kind: 'codex-home-file-unwritten'
  }
```

### M3

L2 got the wrong cause.

```diff
-  atStart('codex-home-file-unwritten', () => symlinkSync(authentication, join(home, 'auth.json')));
+  atStart('codex-directory-unmade', () => symlinkSync(authentication, join(home, 'auth.json')));
```

- Unmutated: 204 pass, 0 fail, exit 0.
- Mutated: 203 pass, 1 fail, exit 1.
- Restored: 204 pass, 0 fail, exit 0.

Failed: `source cause R27 codex-auth-link is tagged where preparation fails and reaches L2 through L1`

```text
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   kind: 'codex-directory-unmade'
-   kind: 'codex-home-file-unwritten'
  }
```

### M4

L2 got the wrong cause.

```diff
-  atStart('codex-directory-unmade', () => mkdirSync(temporary));
+  atStart('codex-home-file-unwritten', () => mkdirSync(temporary));
```

- Unmutated: 204 pass, 0 fail, exit 0.
- Mutated: 203 pass, 1 fail, exit 1.
- Restored: 204 pass, 0 fail, exit 0.

Failed: `source cause R26 codex-tmp-mkdir is tagged where preparation fails and reaches L2 through L1`

```text
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   kind: 'codex-home-file-unwritten'
-   kind: 'codex-directory-unmade'
  }
```

### M5

The wrong cause was attached.

```diff
-  const temporary = join(atStart('directory-unusable', () => realpathSync.native(scratch)), TEMPORARY);
+  const temporary = join(atStart('codex-directory-unmade', () => realpathSync.native(scratch)), TEMPORARY);
```

- Unmutated: 204 pass, 0 fail, exit 0.
- Mutated: 203 pass, 1 fail, exit 1.
- Restored: 204 pass, 0 fail, exit 0.

Failed: `source cause R29 codex-tmp-realpath is attached where its directory read fails`

```text
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   kind: 'codex-directory-unmade'
-   kind: 'directory-unusable'
  }
```

### M6

The read after the probe reported the wrong cause.

```diff
-  const real = atStart('directory-unusable', () => realpathSync.native(directory));
+  const real = atStart('codex-probe-exit', () => realpathSync.native(directory));
-  const real = atStart('directory-unusable', () => realpathSync.native(directory));
+  const real = atStart('codex-probe-exit', () => realpathSync.native(directory));
```

- Unmutated: 204 pass, 0 fail, exit 0.
- Mutated: 201 pass, 3 fail, exit 1.
- Restored: 204 pass, 0 fail, exit 0.

Failed: `source inventory covers Codex probe working directory and post-probe directory reads`

```text
1 subtest failed
```

Failed: `source inventory covers Codex probe working directory and post-probe directory reads > after probe`

```text
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   kind: 'codex-probe-exit'
-   kind: 'directory-unusable'
  }
```

### M7

The wrong cause was attached.

```diff
-    const path = atStart('directory-unusable', () => realpathSync.native(dirname(globbed)));
+    const path = atStart('claude-exclusion-path', () => realpathSync.native(dirname(globbed)));
```

- Unmutated: 204 pass, 0 fail, exit 0.
- Mutated: 203 pass, 1 fail, exit 1.
- Restored: 204 pass, 0 fail, exit 0.

Failed: `source cause R29 Claude exclusion ancestor realpath failure is tagged before L1 reports it`

```text
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   kind: 'claude-exclusion-path'
-   kind: 'directory-unusable'
  }
```

### M8

An unreadable identity cleared its directory sign.

```diff
-    return { reason: `its device and inode cannot be read: ${error.message}`, gone: error.code === 'ENOENT' };
+    return { reason: `its device and inode cannot be read: ${error.message}`, gone: true };
```

- Unmutated: 171 pass, 0 fail, exit 0.
- Mutated: 170 pass, 1 fail, exit 1.
- Restored: 171 pass, 0 fail, exit 0.

Failed: `S12 identity: an unread directory stays a sign when its identity cannot be read`

```text
an unreadable identity cleared its directory sign
+ actual - expected

+ 'fulfilled'
- 'rejected'
```

### M9

The report lost the error's message.

```diff
-    } catch (cause) { signs.push({ kind: 'write', path: recordPath(directory), reason: cause.message }); }
+    } catch (cause) { signs.push({ kind: 'write', path: recordPath(directory), reason: 'unread' }); }
```

- Unmutated: 171 pass, 0 fail, exit 0.
- Mutated: 170 pass, 1 fail, exit 1.
- Restored: 171 pass, 0 fail, exit 0.

Failed: `S20: normal exit names a failed write on standard error when no durable sign can be saved`

```text
the report included unexpected write details: {"kind":"write","path":"<tmp>/rigger-sign-yF2X1M/groups.json","reason":"unread"}
```

### M10

The output no longer carries the error's message.

```diff
-    catch (cause) { signStop.message += `; the sink refused sign.stopped: ${cause.message}`; }
+    catch (cause) { signStop.message += `; the sink refused sign.stopped`; }
```

- Unmutated: 171 pass, 0 fail, exit 0.
- Mutated: 166 pass, 5 fail, exit 1.
- Restored: 171 pass, 0 fail, exit 0.

Failed: `S1 S9 S14a S15 S16 S21 S22 output: the real run verb names every sign kind and a refused sign.stopped`

```text
1 subtest failed
```

Failed: `S1 S9 S14a S15 S16 S21 S22 output: the real run verb names every sign kind and a refused sign.stopped > refused stop`

```text
rigger run: claimed #10 from board 3; its maker exited 0 and pull request #12 is open from rigger-10, so the card is in review, in its workspace, <tmp>/rigger-optional-config-Z8SlB6/widgets-worktrees/rigger-10
rigger run: card #10's judge `reviewer` handed back no outcome: signs of an earlier dispatch's process: [{"kind":"unended","pid":900090009,"name":"worker \"quoted\"","cmd":"controlled worker\nwith newline"}]
rigger run: card #10's judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it
rigger run: signs of an earlier dispatch's process: [{"kind":"unended","pid":900090009,"name":"worker \"quoted\"","cmd":"controlled worker\nwith newline"}]; the sink refused sign.stopped
rigger run: signs of an earlier dispatch's process: [{"kind":"unended","pid":900090009,"name":"worker \"quoted\"","cmd":"controlled worker\nwith newline"}]; the sink refused sign.stopped
```

Failed: `S1 S2 S9 S14a S22 verb: an ending dispatch or failed write stops actual run with named output`

```text
1 subtest failed
```

Failed: `S1 S2 S9 S14a S22 verb: an ending dispatch or failed write stops actual run with named output > S22`

```text
rigger run: claimed #10 from board 3; its maker exited 3, in its workspace, <tmp>/rigger-sign-loop-QBBrz0/widgets-worktrees/rigger-10
rigger run: signs of an earlier dispatch's process: [{"kind":"unended","pid":900020010,"name":"controlled","cmd":"controlled 900020010"}]; the sink refused sign.stopped
rigger run: signs of an earlier dispatch's process: [{"kind":"unended","pid":900020010,"name":"controlled","cmd":"controlled 900020010"}]; the sink refused sign.stopped
```

### M11

The recorded stop named no sign.

```diff
-    try { sink.emitter({ layer: 'L3' }).emit('sign.stopped', { signs: stoppedSigns }); }
+    try { sink.emitter({ layer: 'L3' }).emit('sign.stopped', { signs: [] }); }
```

- Unmutated: 171 pass, 0 fail, exit 0.
- Mutated: 139 pass, 32 fail, exit 1.
- Restored: 171 pass, 0 fail, exit 0.

Failed: `S1 S2 S9 S14a S22 verb: an ending dispatch or failed write stops actual run with named output`

```text
6 subtests failed
```

Failed: `S1 S2 S9 S14a S22 verb: an ending dispatch or failed write stops actual run with named output > S2`

```text
The expression evaluated to a falsy value:

  assert.ok(stops[0].signs.length > 0)
```

### R1

The bounded trace lost its records.

```diff
-      if (error.code !== 'ENOENT') throw error;
+      throw error;
```

- Unmutated: 48 pass, 0 fail, exit 0.
- Mutated: 46 pass, 2 fail, exit 1.
- Restored: 48 pass, 0 fail, exit 0.

Failed: `raw and bounded reaper traces retain octets and decoded safe observations`

```text
both enabled observers retain one safe read

0 !== 1
```

Failed: `raw and bounded trace IO failures preserve the other observer and ending`

```text
Unexpected end of JSON input
```

### R2

A trace failure now interrupted the ending.

```diff
-    // A missing or incomplete shard invalidates evidence, never the reaper's verdict.
+    throw new Error('mutated trace writer');
```

- Unmutated: 48 pass, 0 fail, exit 0.
- Mutated: 44 pass, 4 fail, exit 1.
- Restored: 48 pass, 0 fail, exit 0.

Failed: `raw and bounded trace IO failures preserve the other observer and ending`

```text
mutated trace writer
```

Failed: `trace creation ENOENT leaves a confirmed ending unchanged`

```text
Got unwanted rejection: trace creation ENOENT must not interrupt a confirmed ending
Actual message: "mutated trace writer"
```

Failed: `trace creation EACCES and failed appends leave confirmed ending unchanged`

```text
mutated trace writer
```

Failed: `trace I/O fault outcomes equal the unset writer byte for byte`

```text
mutated trace writer
```

## `npm test`

At the merge of `main`, `7370e945`, whose `test/` tree (`718bd3e1`) is the head's, exit 0. The commit
hook ran it on that commit's tree:

```
ℹ tests 8591
ℹ suites 0
ℹ pass 8589
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 266011.887916
```

Before the merge, at `05935b49` (`test/` tree `8e200866`), exit 0:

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

A second `npm test` run, at `e56678c6` (`test/` tree `8e200866`) with only this entry edited, also
exited 0:

```
ℹ tests 8255
ℹ suites 0
ℹ pass 8253
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 309400.341125
```

The judges' own full runs at `e56678c6` each exited 1, on tests in `test/verbs-provision.test.mjs`
where the process-table read timed out after 5000 ms, and that file passed alone for both (their
comments on #2034). This card changes neither that file nor code it runs. No card is filed here:
this session could not search the open cards for one covering it, and #1514, which an earlier
journal entry names for this timeout, is closed.

## After merging `main`

`7370e945` merges `main` at `a00f595e`. One hunk conflicted, in the `S20` test of
`test/sign-refusal.test.mjs`: #1875 changed the path assertion to `namesPath`, and this card changed
the expected message beside it. Both are kept. The card's search still returns the same eight
non-instances, and the tests #1875 and others added to these files throw no error in place of a
`node:fs` function.

`main` changed three of the mutated sources: `src/substrate/process.mjs`, `src/execution/groups.mjs`
and `src/scheduling/loop.mjs`. `M8` to `M11` were therefore run again on the merge's tree
(`06ac68bd`). Each was `killed`, with one anchor, and each unmutated and restored run gave 173 pass,
0 fail, exit 0. The tests quoted above for each failed again.

| Id | Mutant pass/fail | Exit |
|---|---|---|
| M8 | 172/1 | 1 |
| M9 | 172/1 | 1 |
| M10 | 168/5 | 1 |
| M11 | 140/33 | 1 |

`main` did not change the sources of `M1` to `M7`, `R1` and `R2`, so those were not run again.
