ABOUTME: Journal entry for #1616: the release-workflow tests stop reading the words of shell and
expression text, the two request doubles record the call forms the release workflow makes with
their methods and fail every other form closed, and #1533's entry gains corrections.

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
- **The stand-in `curl`** records each run before it reads its arguments, with no method and no
  route, and completes the record once it has read the request. A run it refuses on an argument
  it does not model, or that fails before it records the request in full, keeps the record with
  no method, and the write gate fails it. A request it refuses once its method is known, to a URL
  or route it does not model, is recorded with that method and no route: the gate fails it unless
  it is a `GET`. It reads its arguments as curl's man page says: `-X` sends the method as written,
  not upper-cased; `--data-raw` sends `@` as written; `-d` strips carriage returns and newlines from
  a file it reads; repeated data joins with `&`; and an option missing its value sends nothing.
- **The `node` recorder** has Node build each `http` or `https` `get` or `request` from the call,
  with `http.Agent.prototype.addRequest` replaced for that call, so an agent that uses the
  prototype's, Node's default agent among them, opens no socket. It records the method the request
  then carries. Through Node's default agent that is the method Node gave it. An agent with an
  `addRequest` of its own is called as Node calls it. A new test compares the
  two for the forms in its table, all through the default agent: nine call forms, five methods and
  with or without a callback. A call through an agent of its own is recorded with the method its
  request carries once that agent has run, or not recorded where that agent throws; this entry
  claims no particular method for it. For `fetch` it records the method of
  the request `new Request(input, init)` makes, as the Fetch Standard has `fetch` make it; it had
  upper-cased the method it read from `init` or `input` itself.
- **The label variant** has the forge add a second label to each issue it opens. At the merge base
  it rewrote the workflow's text, replacing `"type:promotion"` with that label and a second one,
  which fails once the workflow names the label otherwise, as row S6 does.

## Each test the card changes, and the behaviour it covers

| Test | Behaviour it covers |
|---|---|
| `across every outcome, each request a run makes of the forge whose method is not GET, or not shown, …` | Every request a run makes, other than a GET, is the mint, the card from the step that opens it, or the pull request from the step that opens it. It reads the doubles' records, no longer command words from a trace. |
| `each controlled run's trace records no node process loading a module other than one of Node's built-ins` | No `node` the stand-in started loads a module from a file. Its comparison with the `node` commands read from the trace is deleted. |
| `the one step handed the App's private key is the step that mints the token` | Only the mint step is handed the key, now in its env values or in its `run:` text once evaluated. |
| `a promotion's card carries the label type:promotion` | The card carries `type:promotion`, alone and beside a second label the forge adds, however the request names its labels or sends its body. |
| `the node recorder records, for each call form in its table of http and https get and request through node's default agent, the method node gives the request` | Added. The recorder records Node's own method for each call form; a recorder reading the options itself missed a URL's own `method` and took an inherited one. |
| `the write gate refuses an issue opened by a step other than the one that opens the promotion card` | Added. A step outside table C that opens an unrelated issue, with `-d` reading a file whose stripped newline makes its body JSON, is refused by the write gate, though the stand-in records that write as the card. |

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
