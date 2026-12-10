<!-- ABOUTME: Records why card 1687 moved the Temporal rows file's R-SCHED ids up by ten, and how the move was checked. -->
# The Temporal rows move from R-SCHED-122 to R-SCHED-132

#1673 merged before #1605 and allocated `R-SCHED-120` to `R-SCHED-131` on main to the systemd
unit rows of `rigger doctor`. #1605 then merged `docs/proposals/temporal-rows.md` still pinning
its Temporal rows as `R-SCHED-122` and `R-SCHED-126` to `R-SCHED-130`, and naming
`R-SCHED-123` to `R-SCHED-125` for #1638's trigger rows. The register never reuses an id, so
each moved up by ten, in order, to `R-SCHED-132` to `R-SCHED-140`.

The move was a regular expression over the file, skipping the earlier renumbering's round entry
and the "Ids." paragraph, which was rewritten. Two checks followed:

- The file at the head, with each new id mapped back, differs from `29b50486` only in the "Ids."
  paragraph and the one added round entry.
- None of `R-SCHED-132` to `R-SCHED-140`, nor any other id the file pins, is a row of
  `docs/spec/requirements.md` or `docs/spec/requirements-retired.md` at `origin/main`.

The scan of every open pull request's added lines for the new ids is quoted in the pull request.
