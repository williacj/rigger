<!-- ABOUTME: Records which files card 1665 took off the conversion list under PV-K39, where the list of them came from, and the re-pin of test/suite.sh in ci.yml that the removal forced. -->
# Two A4 files leave the conversion list

Under PV-K39, conversion cards A2 (#1628), A3 (#1629) and A4 (#1630) left `test/suite.sh` and
`test/suite-tiers.test.mjs` alone. Each one's merged pull request body named the files that
qualify to leave the conversion list instead, and #1665 makes those removals together. One
change means one re-pin of `test/suite.sh` in `.github/workflows/ci.yml`, and so one owner
marker.

The named files, read from the merged bodies of #1668 (A2), #1667 (A3) and #1669 (A4):

| File | Named by | Left the conversion list |
|---|---|---|
| `test/transitions.test.mjs` | #1669 (A4), "Qualifying files" | Yes |
| `test/settle.test.mjs` | #1669 (A4), "Qualifying files" | Yes |

#1668 and #1667 each say that no file qualifies, so they name none. A1 (#1627) merged through
#1653, which changed neither `test/suite.sh` nor `ci.yml`, and this card takes no file from it.

Each file's line went from `converting_tests` in `test/suite.sh`, and its entry went from
`originalConverting` in `test/suite-tiers.test.mjs`. Nothing else under `test/` changed. Off
the list, each file now runs in the deterministic tier under the bounded guard,
`test/suite-guard.cjs`.

`ci.yml`'s host startup check pins `test/suite.sh` by SHA-256 in `projectSources`, and
`test/ci-source-pins.test.mjs` and `test/ci-host-report.test.mjs` fail when the file changes
without a re-pin. So the pin moved to the new bytes, and no other line of `ci.yml` changed. The
pull request body quotes the pin line beside `shasum -a 256 test/suite.sh` at its head.

#1317 also takes files off the conversion list. Whichever of the two merges second re-pins
`test/suite.sh` against the bytes the other left.
