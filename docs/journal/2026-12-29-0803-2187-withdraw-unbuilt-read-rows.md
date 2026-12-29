ABOUTME: #2187 withdraws ten requirements for re-reading a failed process read, and records why.

`R-STATE-40` to `R-STATE-49` were ratified on 2026-12-20, ahead of the work to build them.
#2104 built one part: a later read of the whole process table settles a failed one. The owner
then ruled, in PV-U134 on #1542, that Rigger keeps what `main` does today, closed #2105 and
#2106 as not planned, and required the unbuilt requirements to be withdrawn by a separate
change. The register was promising what Rigger does not do, so a maker or judge building
against those rows would have built the wrong thing.

The ten rows and their three tables are in `docs/spec/requirements-retired.md`. `R-STATE-57`,
`R-STATE-58` and `R-STATE-59` describe today's behaviour. The known risk PV-U134 accepts is that
the second check could miss a program still running. No behaviour changes: the one string in
`RETAINS.sign`, and its copy in the test, now cites `R-STATE-58`.

Branch `rigger-2187`. Kind `change`, label `type:change`: maker `engineer` on Claude, judges
`reviewer` and `architect` on Codex, by `rigger.config.mjs`. The owner's marker is also needed.

Checks on this change, measured on the working tree committed with this entry, over `f1b246d3`:

```
> @williacj/rigger@0.3.0 matrix:check
> node scripts/build-test-matrix.mjs

106 of 579 requirements have no test.
```

```
> @williacj/rigger@0.3.0 check:references
> node scripts/doc-reference-check.mjs

     0  pointers, across the documents doc-references.json names
```

Measured at `90463d80`, the commit before this paragraph:

- `npm run preflight -- 2187` ran the deterministic files the change touches: 8883 passed, 0
  failed.
- `npm run test:host -- test/kill-recorded.test.mjs test/process-table.test.mjs`, the changed
  host files: 87 passed, 0 failed.
- The full `npm run test:host` did not finish within the session's 30-minute command bound and
  was stopped, so the rest of the host tier is unproved here until CI runs it.
- CI's `fast` check failed at `ab5dfc04`, job 162569326414 of run 52544086312. The session was
  not permitted to read its log, so the cause is unknown. At that head on macOS, `npm test`
  passed 11528 with 0 failed, and `budget:package`, `budget:instructions`, `check:ids`,
  `check:words` and `check:headers` passed. The commit adding this line starts a second run.
- Preflight's `lands-in` lists every changed path but the journal, because it reads only the
  backticked paths of the card's "Lands in" bullet. "What changes" names each of those files.
- Preflight's `clean` fails on untracked files under `.claude-tmp/`: the harness's output and the
  throwaway scripts under `apply-2187/`, which applied the card's quoted text. The session was
  not permitted to remove them. None is committed.
