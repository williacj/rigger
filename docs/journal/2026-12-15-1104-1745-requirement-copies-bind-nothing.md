ABOUTME: Why docs/spec/requirements/ holds 200 files that bind nothing, what governs until #1732 merges, and the runs behind #1745.

# 200 requirement files landed as copies that bind nothing

The files in `docs/spec/requirements/` bind nothing until #1732 merges. Until then
`docs/spec/requirements.md` is the whole register, and it governs wherever a copy differs from it.

#1610 moves the register to one file per requirement. Its pull request, #1732, changes 377 files,
and GitHub refuses a diff of more than 300 (#1569), so the required `self-hosting` check cannot
pass on it. Owner ruling PV-U59 on #1542 lands the migration in two pull requests: these copies,
then the switch.

The copies are the first 200 lead rows in register order, each in the form #1610's "Verification
script" expects. A script that reuses that script's own parser wrote them from the register at
`07d7e994`. Every run below is at commit `3fdbcdb26b97e91e680d04881a9ef283dbbdcdb4`, on macOS arm64 with
Node 26.13.0. This entry's own commit changes only this file.

## The register changed once while this was open

The first copies came from the register at `4aedb07c`. #1736 then rewrote a block of the `R-GATE`
rows, so the first 200 lead rows became a different set, and the copies were written again:

- **Gone, withdrawn:** `R-GATE-26`, `R-GATE-36`, `R-GATE-39`, `R-GATE-70`, `R-GATE-73`, `R-GATE-75`.
- **Gone, still live but now past row 200:** `R-GATE-65`, `R-GATE-69`.
- **Added:** `R-GATE-77`, `R-GATE-79`, `R-GATE-81`, `R-GATE-82`, `R-GATE-83`, `R-GATE-84`,
  `R-GATE-91`, `R-GATE-92`.
- **Text changed:** `R-GATE-23`, `R-GATE-24`, `R-GATE-71`.

## The copies match their rows

`verify.mjs` is the script from #1610's body. It lists the files not yet copied as `missing` and
exits 1, as #1745 expects while the rest are to come.

```
$ node verify.mjs 3fdbcdb26b97e91e680d04881a9ef283dbbdcdb4 3fdbcdb26b97e91e680d04881a9ef283dbbdcdb4
base rows: 507; lead rows: 353; head files: 200; extra: []; missing: [R-GATE-78.md,R-GATE-69.md,R-GATE-65.md,R-GATE-90.md,R-GATE-40.md,R-GATE-41.md,R-GATE-42.md,R-GATE-43.md,R-GATE-44.md,R-GATE-45.md,R-GATE-46.md,R-GATE-86.md,R-GATE-85.md,R-GATE-49.md,R-GATE-50.md,R-GATE-80.md,R-GATE-52.md,R-GATE-60.md,R-GATE-53.md,R-GATE-57.md,R-ESCALATE-4.md,R-ESCALATE-5.md,R-ESCALATE-6.md,R-ESCALATE-7.md,R-ESCALATE-8.md,R-ESCALATE-9.md,R-ESCALATE-10.md,R-ESCALATE-11.md,R-ESCALATE-12.md,R-ESCALATE-13.md,R-ESCALATE-14.md,R-ESCALATE-15.md,R-ESCALATE-16.md,R-ESCALATE-17.md,R-ESCALATE-18.md,R-ESCALATE-19.md,R-ESCALATE-20.md,R-ESCALATE-22.md,R-ESCALATE-23.md,R-ESCALATE-21.md,R-ESCALATE-27.md,R-ESCALATE-28.md,R-ESCALATE-29.md,R-ESCALATE-30.md,R-ESCALATE-31.md,R-ESCALATE-32.md,R-ESCALATE-33.md,R-ESCALATE-34.md,R-STATE-1.md,R-STATE-2.md,R-STATE-3.md,R-STATE-4.md,R-STATE-17.md,R-STATE-19.md,R-STATE-28.md,R-STATE-29.md,R-STATE-30.md,R-STATE-35.md,R-STATE-36.md,R-STATE-37.md,R-STATE-38.md,R-STATE-39.md,R-STATE-10.md,R-STATE-11.md,R-STATE-12.md,R-STATE-13.md,R-STATE-26.md,R-STATE-14.md,R-STATE-15.md,R-STATE-16.md,R-STATE-18.md,R-FAIL-1.md,R-FAIL-2.md,R-FAIL-4.md,R-FAIL-8.md,R-PROV-1.md,R-PROV-2.md,R-PROV-3.md,R-PROV-4.md,R-PROV-5.md,R-CONFLICT-1.md,R-RECORD-1.md,R-RECORD-2.md,R-RECORD-3.md,R-RECORD-4.md,R-RECORD-5.md,R-RECORD-6.md,R-RECORD-7.md,R-RECORD-9.md,R-RECORD-10.md,R-RECORD-11.md,R-RECORD-12.md,R-RECORD-13.md,R-RECORD-14.md,R-RECORD-15.md,R-RECORD-16.md,R-RECORD-17.md,R-RECORD-18.md,R-RECORD-19.md,R-RECORD-20.md,R-IMPROVE-1.md,R-IMPROVE-2.md,R-IMPROVE-3.md,R-IMPROVE-4.md,R-IMPROVE-5.md,R-IMPROVE-6.md,R-SAFE-1.md,R-SAFE-3.md,R-SAFE-4.md,R-SAFE-5.md,R-SAFE-6.md,R-SAFE-7.md,R-SAFE-10.md,R-SAFE-11.md,R-INIT-22.md,R-INIT-23.md,R-INIT-3.md,R-INIT-4.md,R-INIT-5.md,R-INIT-6.md,R-INIT-7.md,R-INIT-8.md,R-INIT-24.md,R-INIT-10.md,R-INIT-11.md,R-INIT-12.md,R-INIT-14.md,R-INIT-15.md,R-INIT-16.md,R-INIT-25.md,R-INIT-17.md,R-INIT-18.md,R-INIT-19.md,R-INIT-20.md,R-INIT-21.md,R-CONFIG-1.md,R-CONFIG-2.md,R-CONFIG-3.md,R-CONFIG-4.md,R-CONFIG-5.md,R-CONFIG-6.md,R-CONFIG-7.md,R-CONFIG-8.md,R-CONFIG-9.md,R-CONFIG-16.md,R-CONFIG-17.md,R-CONFIG-18.md,R-CONFIG-19.md,R-CONFIG-20.md,R-CONFIG-23.md,R-CONFIG-24.md,R-CONFIG-22.md,R-OPTION-1.md]
200 of 353 identical
$ echo $?
1
```

No `DIFFERS` line is printed.

## What #1732 changes after this merges

N is 353, the script's `lead rows` figure above, so 353 − 200 = 153 requirement files remain. The
files #1732 changes elsewhere, at its head `70d96d37` against its merge base with `main`, `7b58734e`:

```
$ git diff --name-only 7b58734e 70d96d37 -- . ':(exclude)docs/spec/requirements/' | wc -l
      36
```

153 + 36 = 189 files. That is under #1745's limit of 250, and 111 under GitHub's 300.

## The checks with the copies present

`npm test` ran in the hook of commit `3fdbcdb2`, on the tree it committed. The rest ran at that
commit. Each exited 0.

| Command | Summary line |
|---|---|
| `npm test` | `tests 6868`, `pass 6866`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 2` |
| `npm run check:ids` | `0  findings, across the ids docs/spec allocates` |
| `npm run check:paths` | `0  missing paths, across the documents doc-references.json names` |
| `npm run check:references` | `0  pointers, across the documents doc-references.json names` |
| `npm run check:words` | `0  findings, across 2360 tracked files` |
| `npm run check:headers` | `0  header findings, across 2360 of 2360 tracked files read` |
| `npm run lint:spec-style` | `0  findings, against the rules .claude/skills/spec-style/SKILL.md states` |
| `npm run matrix:check` | `209 of 507 requirements have no test.` |
| `npm run budget:instructions` | `15268  live words, against a budget of 15300` |

`npm test` gave the same totals on `main` at `4aedb07c`, before any copy was added.
