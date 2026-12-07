ABOUTME: Journal entry for #1616: the release-workflow tests stop deciding by the words of shell or
expression text, and the two request doubles record every request with the method it carries.

# The release-workflow tests judge what a run does

PR #1554 took 16 judge rounds, and nearly every finding after round 4 was a test that failed on a
harmless edit to `.github/workflows/release.yml`, or a double that misrecorded a request (#1616,
"Why"). The owner directed that the strict command-reading checks be deleted rather than repaired
a fifth time (PV-U30), so this card deletes them and fixes the doubles.

## What went

The seven tests #1616 lists under "Tests this card deletes", and everything only they read:
- in `test/release-workflow-world.mjs`, `commandsOf`, the reading of bash's grammar; `MAY_START`,
  `STARTS_UNREAD` and `BASH_WORDS`; `shellWords`; the git-program check and its `GIT_TRACE`
  record; `commandWords`; and the trace's `programs` and `started`;
- the per-step `DEBUG` trap, the record of the functions a step defined, and bash's `xtrace`,
  whose records only `executed` read; with it go the toggles in each stand-in that kept the
  harness's own commands out of that trace;
- the `node` command-line log, read only to count `node` starts against `node` commands in the
  trace;
- in `otherRequests`, the network-client detection that read command words from the trace.

The detection kept in `otherRequests` reads the arguments a system-directory stand-in is executed
with, which is no text oracle under #1616's "Terms".

## What changed

- **The `node` recorder.** `http.get`, `http.request`, `https.get` and `https.request` now share one
  wrapper. It finds the options in any call form (a URL string or `URL` then options, or options
  alone, each with an optional callback) and records their `method`, upper-cased, or `GET` where
  they give none. Before, `get` recorded `GET` whatever its options said.
- **The stand-in `curl`.** It records a request before it exits on an argument it does not model,
  on a body that is not JSON and on a `sort` it does not model. Before, the first two exited, and
  the last threw, without a record. A request refused on an argument carries the method its
  arguments named before that one, or none, which the write gate reads as not shown.
- **The key holder.** A step holds the App's key where its env values or its `run:` text, with its
  expressions evaluated, carry it. Before, only env values counted, so a key reference in a step's
  script went unseen.
- **The label test's variant.** It is built from the parsed YAML: each step's text runs after a
  `curl` function that adds `documentation` to the labels of a request body sent from a file, and
  the workflow is written back by `workflowText`. Before, it replaced a quoted string in the
  workflow's text, which an edit moving the label into a shell variable broke.

## What each changed test covers

- **The write gate**, `across every outcome, each request a run makes of the forge whose method is
  not GET, or not shown, ...`: every request a run makes of the forge, through the stand-in `curl`,
  a `node` with the recorder, a refused stand-in or a system-directory client, is a `GET` or one
  of the mint, the card and the pull request. Its body is unchanged; the records it reads now carry
  a `POST` through `https.get` and a request `curl` refused.
- **The key holder**, `the one step handed the App's private key is the step that mints the token`:
  exactly one step is handed the key, in its env or its evaluated script, and that step's only
  write is the mint.
- **The module test**, `each controlled run's trace records no node process loading a module other
  than one of Node's built-ins`: no `node` with the recorder loads a module from a file, across
  every outcome. It no longer compares the `node` starts with the `node` commands the trace read.
- **The label test**, `a promotion's card carries the label type:promotion`: the card a run opens
  carries `type:promotion`, for the workflow as it is and for the variant that also gives it
  `documentation`, which the test now checks the card carries.

Every other test in `test/release-workflow.test.mjs` runs through `startRun`, which changed only
by removal: after each step it now asserts the module bound alone.

## Why no registered requirement applies

These tests declare no `// proves` (the `tdd` skill, "What a test declares"). The release workflow
is this repository's own and ships in no package (`D36`, notes), so no requirement in
`docs/spec/requirements.md` describes what it does, and each test keeps its declaration that its
claim depends on no Rigger decision. #1616 lists no claims, and borrowing an unrelated requirement
is barred.

## Evidence

The mutation receipts for rows S1 to S6 and K1 to K7 are quoted on #1616, taken at a commit whose
release workflow and five test files equal this card's head.
