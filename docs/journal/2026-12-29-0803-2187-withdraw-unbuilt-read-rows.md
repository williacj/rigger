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
