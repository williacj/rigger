ABOUTME: Records the round 3 diagnostic tests and guarded substitutions for #1879.

# Distinguish skip causes without prescribing a sentence

The launcher fixture already presents two failures in one call. One probe returns
a complete line and exits 1. The other host has no slot script. The test removes
each destination from its own line and compares what remains. A common prefix
and a name alone leave identical messages. An explanation can go on either
side of the name. The comparison detects loss of the distinction between causes.
A judge still reads the reason for accuracy.

Refusals still require exit 2, one nonempty stderr line and no SSH call.
Only the invalid host list cases require the literal variable name. Nothing
in the card requires a particular action list or rules out extra advice.

## Scope under D33 rule 3

The changes in `test/coordinator-launchers.test.mjs` are confined to this PR's
additions. The following tests retain their titles and checks at these lines.

| Line | Test | Behaviour |
| --- | --- | --- |
| 1507 | mini.sh pick queries each login shell once with a fixed command and prefers fewer holders plus waiters | Reads the same command vectors from the helper alongside its diagnostic results. |
| 1528 | mini.sh pick breaks equal slot counts by numeric load and then list order | Exercises the unchanged ranking through the shared helper. |
| 1545 | mini.sh pick skips failed probes even with plausible output and exits 3 when none answer | Checks the selected host, statuses, named lines and distinction between causes. |
| 1567 | mini.sh pick rejects malformed or extra status lines and reports every unusable answer | Still checks mixed and all-bad lists, including both NUL probes, and one line per skipped host. |
| 1588 | mini.sh pick refuses arguments, --host and invalid host lists before ssh | Checks all refusal forms, including bare and selected calls with a missing or unknown action. |

The fixture mapping in the first #1879 entry still applies. No registered product
requirement governs coordinator host choice. The tests keep their wiring reasons
and declare no `// proves`. The production script is unchanged from `efd2294f`.

## Reproduction at efd2294f

These are `npm run mutation:receipt` excerpts for `tools/coordinator/mini.sh`
and the launcher file on 2026-12-22. Each substitution ran in its own disposable
worktree. The expected and observed anchor counts were one. The tool read the
replacement back and recorded its diff. Each receipt reported `killed` with
original, mutant and restored exits 0, 1 and 0. All selected tests passed
before and after and failed on assertions in the mutant. The restored source
matched the preimage before and after the restored run with empty git status.
Loads throughout the mutation records are one-minute readings from
`sysctl -n vm.loadavg` bracketing each receipt.

The failures below were false rejections fixed by this revision. Lines here
refer to the round 2 head.

### Reason before the name

Load 0.94 to 1.74. Each phase ran 2 named tests.

mini.sh pick skips failed probes even with plausible output and exits 3 when none answer (line 1547)

```text
missing reason in mini.sh: cannot execute suite-slot.sh (exit 126), skipping second.fixture.invalid
```

mini.sh pick rejects malformed or extra status lines and reports every unusable answer (line 1568)

```text
missing reason in mini.sh: malformed suite-slot.sh status, skipping first.fixture.invalid
```

### Standalone advice after host selection

Load 1.74 to 1.92. Each phase ran 1 named test.

mini.sh pick refuses arguments, --host and invalid host lists before ssh (line 1589)

```text
The input was expected to not match the regular expression /\bpick\b/. Input:

'mini.sh: refused no action: the action is one of worktree, sync, run or remove (use pick without --host)\n'
```

### Bare refusal without an action list

Load 1.92 to 4.02. Each phase ran 1 named test.

mini.sh pick refuses arguments, --host and invalid host lists before ssh (line 1589)

```text
: got "mini.sh: refused no action: the action is one of the supported standalone or host actions\n": names pick
```

With the revised helper, the named launcher run selecting `mini.sh pick (skips|rejects|queries)`
passed all three at 3.45 to 3.73. The `mini.sh pick refuses` run passed at
3.31 to 3.31. Both used `npm test -- --host` on 2026-12-22.

## Guarded matrix at c0d67f85

The pre-commit `npm test` run on the tree committed as `c0d67f85` reported
7,451 tests, 7,449 passes, no failures and two TODOs at slot loads 2.07 to 6.77.

These are excerpts from `npm run mutation:receipt` on 2026-12-22 with the same
source and launcher file as the reproductions. Each row changed one behaviour
or one presentation choice. Each guard found its single expected anchor,
read back the exact replacement, recorded the diff and returned exit 0.
The original, mutant and restored phases ran the same named tests. The
pattern column gives the suffix after `mini.sh pick`. The exit column lists
the three process exits in order. All controls passed. Each killed mutation
failed on a named assertion.

The preimage and both restoration hashes in every receipt were
`67144904e1cb47f88797d0f2386a1d1b1bc8165df28fc40e4cab4a2cb21c9b5c`.
Each restored script had clean git status before the next substitution.
The wording run reached every added test. The skip and parse cases read
the changed diagnostic text. The other tests check only facts specified
by the card or their titles.

| Change | Pattern | Tests per phase | Exits | Receipt | Load |
| --- | --- | ---: | --- | --- | --- |
| Put the reason before the name | (skips\|rejects) | 2 | 0/0/0 | survived | 6.31 to 6.78 |
| Put the reason after the name with a different introduction | (skips\|rejects) | 2 | 0/0/0 | survived | 6.31 to 7.51 |
| Reword all four reasons while preserving the cause and exit status | all | 5 | 0/0/0 | survived | 7.51 to 7.75 |
| Append (use pick without --host) to selected-host guidance | refuses | 1 | 0/0/0 | survived | 7.75 to 11.12 |
| List remove, run, sync and worktree in that order | refuses | 1 | 0/0/0 | survived | 11.12 to 12.48 |
| Give a general bare refusal with no action list | refuses | 1 | 0/0/0 | survived | 12.48 to 11.41 |
| Print only the prefix and name | skips | 1 | 0/1/0 | killed | 11.41 to 11.84 |
| Omit the diagnostic for SSH exit 255 | skips | 1 | 0/1/0 | killed | 11.84 to 12.36 |
| Repeat the diagnostic for SSH exit 255 | skips | 1 | 0/1/0 | killed | 12.36 to 12.56 |
| Substitute wrong.fixture.invalid for the skipped host | skips | 1 | 0/1/0 | killed | 12.56 to 12.94 |
| Run standalone pick after --host selects a listed destination | refuses | 1 | 0/1/0 | killed | 12.94 to 14.31 |
| Ignore the extra argument to pick | refuses | 1 | 0/1/0 | killed | 14.31 to 14.44 |
| Strip NULs on the pipe before parsing | rejects | 1 | 0/1/0 | killed | 14.44 to 14.53 |
| Print the first host regardless of slot demand | queries | 1 | 0/1/0 | killed | 14.53 to 14.46 |

### Substitutions

The following lines are the changed portions of each receipt's diff, in
table order. A plus line alone is an insertion.

Put the reason before the name

```diff
-    printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
+    printf "mini.sh: %s, skipping %s\n" "$reason" "$host" >&2
```

Put the reason after the name with a different introduction

```diff
-    printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
+    printf "Omitting %s because %s\n" "$host" "$reason" >&2
```

Reword all four reasons while preserving the cause and exit status

```diff
-        reason='malformed suite-slot.sh status' ;;
-      255) reason='ssh could not reach the host (255)' ;;
-      126|127) reason="cannot execute suite-slot.sh (exit $status)" ;;
-      *) reason="status probe exited $status" ;;
+        reason='invalid reply' ;;
+      255) reason='SSH connection failed' ;;
+      126|127) reason="unavailable slot utility ($status)" ;;
+      *) reason="remote error $status" ;;
```

Append (use pick without --host) to selected-host guidance

```diff
+  actions="$actions (use pick without --host)"
```

List remove, run, sync and worktree in that order

```diff
-actions='worktree, sync, run or remove'
+actions='remove, run, sync or worktree'
```

Give a general bare refusal with no action list

```diff
-  actions="pick, $actions"
+  actions="the supported standalone or host actions"
```

Print only the prefix and name

```diff
-    printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
+    printf 'mini.sh: skipping %s\n' "$host" >&2
```

Omit the diagnostic for SSH exit 255

```diff
-    printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
+    [ "$status" = 255 ] || printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
```

Repeat the diagnostic for SSH exit 255

```diff
+    [ "$status" != 255 ] || printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
```

Substitute wrong.fixture.invalid for the skipped host

```diff
-    printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
+    printf 'mini.sh: skipping %s: %s\n' "wrong.fixture.invalid" "$reason" >&2
```

Run standalone pick after --host selects a listed destination

```diff
-  [ "${1-}" != pick ] || refuse "--host $HOST" "pick must be used without --host"
+  if [ "${1-}" = pick ]; then exec "$0" pick; fi
```

Ignore the extra argument to pick

```diff
-  [ $# = 1 ] || refuse "argument $2" "pick takes no arguments"
+  :
```

Strip NULs on the pipe before parsing

```diff
-        perl -C0 -0777 -ne 'print "$1 $2 $3" if /\Aholder=([01]) waiters=([0-9]+) load=([0-9]+(?:\.[0-9]+)?)\n\z/'
+        tr -d "\000" | perl -C0 -0777 -ne 'print "$1 $2 $3" if /\Aholder=([01]) waiters=([0-9]+) load=([0-9]+(?:\.[0-9]+)?)\n\z/'
```

Print the first host regardless of slot demand

```diff
-  done | LC_ALL=C awk '
-    { busy = $2 + $3 }
-    NR == 1 || busy < least || (busy == least && $4 < load) { best = $1; least = busy; load = $4 }
-    END { if (!NR) exit 3; print best }
-  '
-  exit $?
+  done >/dev/null
+  printf "%s\n" "${HOSTS[0]}"
+  exit 0
```

### Print only the prefix and name

mini.sh pick skips failed probes even with plausible output and exits 3 when none answer (line 1545)

```text
without host names the messages must distinguish exit 1 from a missing script
```

### Omit the diagnostic for SSH exit 255

mini.sh pick skips failed probes even with plausible output and exits 3 when none answer (line 1545)

```text
Expected values to be strictly equal:

0 !== 1
```

### Repeat the diagnostic for SSH exit 255

mini.sh pick skips failed probes even with plausible output and exits 3 when none answer (line 1545)

```text
mini.sh: skipping mini.fixture.invalid: ssh could not reach the host (255)
mini.sh: skipping mini.fixture.invalid: ssh could not reach the host (255)


2 !== 1
```

### Substitute wrong.fixture.invalid for the skipped host

mini.sh pick skips failed probes even with plausible output and exits 3 when none answer (line 1545)

```text
mini.sh: skipping wrong.fixture.invalid: cannot execute suite-slot.sh (exit 126)


0 !== 1
```

### Run standalone pick after --host selects a listed destination

mini.sh pick refuses arguments, --host and invalid host lists before ssh (line 1588)

```text
--host first.fixture.invalid pick: got "": exit status

0 !== 2
```

### Ignore the extra argument to pick

mini.sh pick refuses arguments, --host and invalid host lists before ssh (line 1588)

```text
pick anything: got "": exit status

0 !== 2
```

### Strip NULs on the pipe before parsing

mini.sh pick rejects malformed or extra status lines and reports every unusable answer (line 1567)

```text
Expected values to be strictly equal:
+ actual - expected

+ 'first.fixture.invalid\n'
- 'mini.fixture.invalid\n'
```

### Print the first host regardless of slot demand

mini.sh pick queries each login shell once with a fixed command and prefers fewer holders plus waiters (line 1507)

```text
Expected values to be strictly equal:
+ actual - expected

+ 'first.fixture.invalid\n'
- 'second.fixture.invalid\n'
```
