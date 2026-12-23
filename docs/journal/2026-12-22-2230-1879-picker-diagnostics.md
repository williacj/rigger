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
