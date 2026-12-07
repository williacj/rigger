ABOUTME: Journal entry for #1616: the release-workflow tests stop reading the words of shell and
expression text, the two request doubles record every request with the method it carries, and
#1533's entry gains corrections.

# The release-workflow tests judge what a run does

PR #1554 took 16 judge rounds. After round 4, nearly every finding was a test that failed on a
harmless edit to `.github/workflows/release.yml`, or a double that misrecorded a request. The
owner directed that the strict command-reading checks be deleted, not repaired a fifth time.

## What changed

- **Deleted, as the card lists.** Five tests in `test/release-workflow-file.test.mjs` and two in
  `test/release-workflow.test.mjs` decided by splitting or matching shell or expression text. With
  them went the reading of bash's grammar (`commandsOf`), the program table (`MAY_START`,
  `BASH_WORDS`, `STARTS_UNREAD`), the trace's `programs`, `started` and `recorded`, and the
  runner's `xtrace`, `DEBUG` trap, `declare -F` record, `GIT_TRACE` and `node` command log, which
  only those readings used.
- **The stand-in `curl`** records each run before it reads its arguments, with no method, and
  completes the record once it has read the request. A request it refuses on an argument it does
  not model, or fails on before answering, is recorded, and the write gate fails it.
- **The `node` recorder** records, for every call form of `http.get`, `http.request`, `https.get`
  and `https.request`, the method the call's options give, in upper case, and `GET` where they
  give none. Node's `get` is its `request` ended at once, so a `get` given `POST` sends a POST.

## Each test the card changes, and the behaviour it covers

| Test | Behaviour it covers |
|---|---|
| `across every outcome, each request a run makes of the forge whose method is not GET, or not shown, …` | Every request a run makes, other than a GET, is the mint, the card or the pull request. It reads the doubles' records, no longer command words from a trace. |
| `each controlled run's trace records no node process loading a module other than one of Node's built-ins` | No `node` the stand-in started loads a module from a file. Its comparison with the `node` commands read from the trace is deleted. |
| `the one step handed the App's private key is the step that mints the token` | Only the mint step is handed the key, now in its env values or in its `run:` text once evaluated. |
| `a promotion's card carries the label type:promotion` | The card carries `type:promotion`, alone and beside a second label. The variant gives the second label through a `curl` its steps' shell defines from `BASH_ENV`, not by rewriting the workflow's text. |

Every other test in `test/release-workflow.test.mjs` runs through the changed harness, and
asserts what it asserted before.

## Why no registered requirement applies

None of these tests declares `// proves`. `D36`, notes, adds no requirement row, because the
release workflow is this repository's own and does not ship: `package.json`'s `files` names no
path under `.github/`. So no registered requirement describes what the workflow does. Each test
proves part of card #1533's acceptance, the workflow's own contract.

## What is no longer proved

The card's "What the deleted tests guarded" names it. In short: the program table and its start
forms; a reference to the secrets context in a job other than the release job; a network client
or `node` run by its absolute path; and that no step writes `$GITHUB_PATH`.
