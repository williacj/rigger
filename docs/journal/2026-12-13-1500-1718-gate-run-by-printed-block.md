ABOUTME: Card #1718: the Codex judge prompt gives a script that finds the gate run whose printed
marker block names the judge's card, pull request, role, head and current digest; what proves it.

# The Codex judge takes its marker block from the run that prints the current digest

## What was wrong

`tools/coordinator/codex-judge-prompt.md:53` sent the judge to "the latest `rigger/gate` run's log
on this pull request". `.github/workflows/rigger-gate.yml` also runs on `issues` and
`issue_comment` events, and the forge lists such a run under the default branch's commit, not the
pull request's head. A judge that read "on this pull request" as the run's own head commit skipped
those runs and copied a block holding the digest from before the card's last edit.

## What changed

The prompt tells the judge to take the block from the newest `rigger/gate` run whose printed
marker block for its role carries its `card:`, `pull:`, `digest:` and `head:`, and gives
`gate-marker.sh`, which finds it:

- It lists the runs newest first, 200 at a time at the start, and doubles the listing while a full
  one holds no match. It stops at runs created more than an hour before the head commit.
- It exits 0 with the block's lines, or 3 where every run was read and none prints the block. The
  judge then posts no verdict comment and says so in its report.
- It exits 2 at the first run whose log it cannot read before it finds the block, because that run may
  hold a newer one. The judge runs it once more, then reports that and posts nothing. A run older
  than the block is never read, so its log does not matter.

The consequence of the last rule: a gate run cancelled before its "Rule and post" job starts has no
log for that job, and `gh run view --log` fails on it. Such a run, where it is newer than the block,
keeps every search at exit 2 until a later gate run prints the block again. Of the 1,000 newest gate
runs `gh run list` gave on 2026-12-16, 5 were cancelled. The search fails safe: the judge posts nothing.

## The first round's findings

Both judges ruled `4cc4479b` needs revision. The answer to each blocking finding:

| Finding | Answer |
|---|---|
| A match past the first 200 runs is missed (both judges) | The listing is paged. The choice test puts the match at the 206th run; `no-paging` is killed. |
| A block for another card or pull request can be chosen (architect) | The script matches `card:` and `pull:`. The choice test holds a newer block wrong in each alone; `drop-card` and `drop-pull` are killed. |
| The tests follow wording and miss forbidden filters (both) | The choice, absence and option tests run the prompt's script against the stub `gh`. No test recognises the choice rule, the no-match instruction or the ban on choosing by commit in prose: see "What a judge reads". |
| The journal lacks failure output and head-bound summaries (both) | "Runs at the final code commit" and "Refused commits". |

## The second round's findings

Both judges ruled `169b49ef` needs revision. The answer to each blocking finding:

| Finding | Answer |
|---|---|
| An older block is returned past a newer run whose log cannot be read (both) | The script stops there with exit 2 and prints nothing. The newer-unreadable and older-unreadable tests hold both sides; `skip-unread` and `unread-anywhere` are killed. |
| The stub `gh` reads `--limit=200` as no limit (architect) | The stub takes a `run` command's options in any order, with a space or an equals sign, as `gh` 2.105.0 does. The `same-` receipts below show it. |
| The tests find the script by its fence's `sh` label (both) | They find it as the one fenced block under "## Post" that lists workflow runs. `same-fence-shell` and `same-fence-bare` survive. |
| The option scan stops at the `>` of the prompt's own `<n>` (reviewer) | A command is read to the end of its code span or line, anywhere in the prompt outside the script; the script's own commands are read as the stub received them. `prose-placeholder` survived the scan before this and is killed after it. |
| The six lost outputs (both) | The owner's ruling, cited under "Refused commits". |

## The third round's findings

Both judges ruled `efd17f4c` needs revision, on tests only. The owner allowed this one fix and a limited
recheck: PV-U71, https://github.com/williacj/rigger/issues/1542#issuecomment-7774185706.

The fault both found: the script locator, the stub `gh`, the call record and the option scan each
assumed one spelling of a `gh` command. `-R` before `run`, or between `run` and `list`, or a line
continuation there, failed the tests with the script's behaviour unchanged, and hid a forbidden
`--event` in the prompt's prose.

Now one function, `ghCommand` in `test/coordinator-fixtures.mjs`, reads a command's arguments into words
and options, whatever their order. The stub runs that same function, the call record is read through
it, and `ghCommandsIn` applies it to written text for the locator and the scan, joining continued lines
as a shell does. Real `gh` 2.105.0 printed the same bytes for all three places of `-R`, for `run list` and
for `run view --log`, on 2026-12-16. The matrix is under "Mutation receipts".

## The fourth round's finding

Both judges held every item met at `9dbb7dd4` and ruled that it needs revision for one fault, in tests
only. The owner allowed this one fix and a narrow recheck: PV-U72, https://github.com/williacj/rigger/issues/1542#issuecomment-7789170651.

The third round's fix gave the stub `gh` a hand-written list of the options it takes, which left out
`--repo`, the long spelling of `-R`. A readable log then looked unreadable to a script that used it. The
stub at `efd17f4c` had taken it.

The stub now reads `--repo` as `-R`, and refuses only an option that `gh` does not have for the command, by
the table of `gh` 2.105.0 in `tools/coordinator/post-check.mjs`. An existing test checks that table against
the installed `gh`. Item 3's restriction is on `run list` alone, and the option test keeps it: it reads
each command as it was written, so `--repo` on a listing still fails it.

The stubs at `efd17f4c`, `9dbb7dd4` and here were compared call by call with real `gh` 2.105.0 on
2026-12-16, read-only, on gate run 49855580698:

- `run view --log` with `-R v`, `-R=v`, `-Rv`, `--repo v` and `--repo=v`, each before `run`, before `view`, after
  `view`, after the run's id, and last: real `gh` printed the same bytes for all 25, and the stub here
  answers the same log for all 25. The stub at `9dbb7dd4` refused the 10 with `--repo`. The one at
  `efd17f4c` refused the 5 with the option before `run`.
- `run list` in the same 25 forms: real `gh` printed the same listing for all, and the stub answers each.
- `run view` with `--event x`, `--limit 5` and `--nonsense`: real `gh` and the stub both refuse each with
  "unknown flag", exit 1. The stub at `efd17f4c` had let each through.
- `run view` with another repository, as `-R v`, as `--repo v` and as `--repo=v` before `run`: both refuse.
- Every other option in the table for the two commands, in each spelling of its name, its value spaced
  and joined, at two places: the stub at `efd17f4c` answered 113 of those calls, and the stub here
  answers each of the 113 with the same output.

Fault classes searched over the whole head at `8f787dd5`. The first two are the fourth round's, as the
architect and the reviewer gave them, the next two the third round's, and the next three the second
round's:

- `git grep -nE "unknown flag: |\['-R', '--log'\]|flag\('-R'\)" HEAD -- test` hits
  `test/coordinator-fixtures.mjs:110`, the refusal, now decided by the table, and `:116`, the repository
  check, which stood on `main` and reads `-R` after `--repo` has been put in that form.
- `git grep -nE 'const answered = .*--log|flag\(.-R.\)' HEAD -- 'test/*.mjs'` hits only `:116`, the same check.

- `git grep -nE "args\[0\] === 'run'|\[noun\].*noun === 'run'|run\\\\s\+list|promptParts\(|onlyListingOptions"
  HEAD -- test` hits `test/coordinator-launchers.test.mjs:446`, `:492` and `:495`: the locator's definition
  and call, and the call record. Both read commands through `ghCommand`.
- `git grep -nE 'args\[0\] === .run.|\[noun\].*noun === .run.|run\\s\+list|noun === .run. .*verb === .list.'
  HEAD -- 'test/*.mjs'` hits `test/coordinator-fixtures.mjs:132` and `test/coordinator-launchers.test.mjs:439`
  and `:495`. Each compares words `ghCommand` has already read, so none depends on their place.
- `git grep -nE "args.indexOf\(name\)|flag\('--(workflow|limit|json)'\)" -- test/coordinator-fixtures.mjs`
  hits lines 114, 122, 130, 133, 135 and 137. Lines 133, 135 and 137 answer `run list`, whose options
  `ghCommand` has put in one form. Lines 122 and 130 answer `pr view` and `pr list`. They stood on `main`
  before this card, and neither lists a gate run.
- `git grep -nE 'block\.info === .sh.|one sh block|markerScript\(' -- test` hits nothing.
- `git grep -nE 'runListOptions|gh run list|block.info === .sh.|the Post section gives one sh block' HEAD
  -- 'test/*.mjs'` hits a comment, the option test's title and message, and the source copy's text in
  `test/coordinator-source.mjs`. None scans a command or finds a script.
- `git grep -nE 'latest \`?rigger/gate|gh run list|run.s log|gate.s log|must post' -- tools .claude
  AGENTS.md` hits only `tools/coordinator/codex-judge-prompt.md:53` and `:63`, which this card wrote.
- `git grep -nE "sentencesOf|prompt.*includes" -- 'test/*coordinator*'`, for prompt tests that
  follow wording, hits only three older assertions in
  `test/coordinator-launchers.test.mjs`. Lines 82 and 121 compare a command's path. Line 198 pins
  #1570's sentence introducing the label. None chooses a gate run, so none is an instance.

## The fifth round's finding

Both judges held every item met at `fc949678`. Both ruled that it needs revision for one fault, in tests
only, which the fourth round's fix caused. The owner allowed this one fix and a narrow recheck: PV-U76, https://github.com/williacj/rigger/issues/1542#issuecomment-7808340228.

The stub `gh` took every option in the table for `run view`, but printed the whole log whenever it saw
`--log`. `gh run view <id> -R williacj/rigger --log --json databaseId` prints only `{"databaseId":<id>}`. So
a script whose log read also asked for JSON, and could never see a marker block, still passed every test.

Real `gh` 2.105.0 was asked, read-only, on 2026-12-17, for gate run 49964042253, whose log holds a marker
block, with `--log` and each option the table gives `run view`:

| Option beside `--log` | What `gh` printed | Exit |
|---|---|---|
| none, `--log=true`, `--attempt 1`, `-a 1`, `--exit-status`, `--exit-status=false`, `--verbose`, `-v` | the same log, byte for byte | 0 |
| `--json databaseId` | `{"databaseId":49964042253}` | 0 |
| `--json databaseId,createdAt` | one line of JSON with both fields, keys sorted | 0 |
| `--json databaseId --jq .databaseId`, and with `-q` | `49964042253` | 0 |
| `--json databaseId --template '{{.databaseId}}'` | `4.9964042253e+10` | 0 |
| `--jq .` or `-t x` without `--json` | nothing; "cannot use `--jq` without specifying `--json`", and the same for `--template` | 1 |
| `--log=false`, with no other `--log` | the run's summary, no log | 0 |
| `--attempt 2` | nothing; "failed to get run: HTTP 404: Not Found" | 1 |
| `--log-failed` | nothing; "specify only one of --log or --log-failed" | 1 |
| `--log-failed` alone | nothing, for a run with no failed step | 0 |
| `--web` or `-w` | nothing; "specify only one of --web or --log" | 1 |
| `--job <id>`, `-j <id>` | that job's log alone | 0 |
| `--help` | the command's help | 0 |

The stub now answers each as the table says, and fails on the four it does not model: the summary, `--job`,
`--template`, and a `--jq` other than `.<field>`. A script asking for any of those reads no log here, so no
test credits it. It still refuses an option the table lacks. Its sources are
written beside it in `test/coordinator-fixtures.mjs`. A new test runs the prompt's script with each log
read given `--json databaseId`, and requires exit 3 with nothing printed.

`run list` is not an instance. The stub ignores its `--jq`, `--template` and filters other than
`--commit`, `--event` and `--branch`, but the option test fails any listing the prompt gives or its script
runs that carries an option other than `-R`, `--workflow`, `--limit` and `--json`.

Fault classes searched over the whole head at `35c0a835`. The first two are the fifth round's, as the architect and the
reviewer gave them:

- `git grep -nE 'RUN_OPTIONS|command.options.find|args.includes\(.--log.\)' HEAD -- test` hits
  `test/coordinator-fixtures.mjs:80`, the table, `:103`, its comment, `:126`, where the stub reads it, and
  `:127`, the refusal. No line decides on `--log` alone.
- `git grep -nE "RUN_OPTIONS|verb === 'view'.*includes\\('--log'\\)" HEAD -- test` hits `:80`, `:103` and `:126`.
- The fourth round's two: `:128`, the refusal, and `:135`, the repository check that stood on `main`.
- The third round's two: `test/coordinator-launchers.test.mjs:446`, `:493` and `:500`, and
  `test/coordinator-fixtures.mjs:151` with `test/coordinator-launchers.test.mjs:439` and `:500`. Each reads
  words `ghCommand` has already read.
- The second round's: `args.indexOf(name)` and the `flag` calls hit lines 133, 141, 149, 152, 154 and 156,
  which answer `run list`, `pr view` and `pr list` as before. The searches for an `sh` block, for
  `runListOptions`, for prose about the gate's log and for prompt tests that follow wording hit what they hit at
  `8f787dd5`, at new line numbers: the option test at `:592` and `:596`, the prompt's lines 53 and 63, and
  lines 82, 121 and 198.

## The sixth round's finding

Both judges held every item met at `cbb96309`. Both ruled that it needs revision for one fault, in tests
only, which the fifth round's fix left in place. The owner allowed this last fix and a narrow recheck: PV-U77, https://github.com/williacj/rigger/issues/1542#issuecomment-7820254575.

`ghCommand` let only `--log` stand without a value. In `--log --verbose --json databaseId` it read `--json`
as the value of `--verbose`, so the stub printed the log where `gh` prints only the JSON. With `--verbose
--json databaseId` in the script, all seven gate-run tests passed. With `--verbose` alone, the JSON test
failed, because the `--json` it appends was read as that value.

`ghCommand` now reads which options take no value from the table of `gh` 2.105.0 in
`tools/coordinator/post-check.mjs`: for the command its words name so far, or, before they name one,
the spellings that take no value in every command that has them. The stub defines the same list. `--web`
beside `--json` now fails as `gh` fails.

Real `gh` 2.105.0 was asked again, read-only, on 2026-12-17, for gate run 49964042253, with `--log` and
each option the table gives `run view` that takes no value, alone, before `--json databaseId` and after
it:

| Option | Alone | Before or after `--json databaseId` |
|---|---|---|
| `--verbose`, `-v`, `--exit-status`, `--exit-status=false`, `--log=true`, a second `--log` | the same log as `--log` alone, exit 0 | `{"databaseId":49964042253}`, exit 0 |
| `--web`, `-w` | "specify only one of --web or --log", exit 1 | "cannot use `--web` with `--json`", exit 1 |
| `--log-failed` | "specify only one of --log or --log-failed", exit 1 | the same |
| `--help` | the command's help, exit 0 | the same |

The stub, called directly with each of those 30 forms, gave the same exit and the same kind of output,
except `--help`, which it fails as before because it prints no help.

The JSON test now also runs the search with `--verbose`, `-v` and `--exit-status` added to each log read,
where it requires the block, and with each of them before `--json databaseId`, where it requires exit 3
and nothing printed.

Fault classes searched over the whole head at `dc6a07aa`. The first two are the sixth round's, as the
architect and the reviewer gave them:

- `git grep -nE "arg === '--log'|given.has\('--json'\)|verb === 'view'.*--log" HEAD -- test` hits
  `test/coordinator-fixtures.mjs:187`, `:189` and `:193`, the stub's `run view` branch, which reads options
  `ghCommand` has already read. No line lets `--log` alone stand without a value.
- `git grep -nE "arg === '--log'|given.has\('--json'\)|viewAlso.join" HEAD -- test` hits the same three and
  `test/coordinator-launchers.test.mjs:497`, where `searched` appends its options after the script's own.
- `git grep -nE "left.shift\(\)|=== '--log' \?|SWITCHES" HEAD -- test`, for every parser that takes the next
  word as a value, hits `ghCommand` and its list at `test/coordinator-fixtures.mjs:51` to `:81` and `:146`, and
  `test/fake-gh.mjs:1055` and `:1074`. That stub stood on `main` and is not an instance: it refuses every option
  it does not model, and the two it models without a value, `--fill` and `--draft`, take none in `gh` either.
- The fifth round's two hit `test/coordinator-fixtures.mjs:101`, `:124`, `:150` and `:151`: the table, its
  comment, where the stub reads it, and the refusal. The fourth round's hit `:152` and `:159`.
- The third round's hit `test/coordinator-launchers.test.mjs:439`, `:446`, `:493` and `:500`, and
  `test/coordinator-fixtures.mjs:175`. The second round's hit `:157`, `:165`, `:173`, `:176`, `:178` and `:180`,
  the option test at `test/coordinator-launchers.test.mjs:605` and `:609`, the prompt's lines 53 and 63, and
  lines 82, 121 and 198. Each is what it was at `35c0a835`, at a new line number.

## What a judge reads

The card was revised after the first round. A judge now rules on two things by reading the prompt:
that it tells the judge to post no verdict comment where no run prints the block (item 6), and that
no sentence chooses or filters runs by their own `headSha` (item 7). The test that looked for such a
sentence, and the final check of the absence test that looked for the no-match instruction, are
removed. Both were added on this branch and never stood on `main`. The receipts that needed them, or
that showed a rewording of the prose surviving, are removed too.

No test covers the script's one-hour stop, the part of item 5 that says which runs could hold a
block. A judge rules on it by reading the script: `since` is the head commit's committer time
(`git log -1 --format=%ct`) less 3600 seconds, and a run created before `since` is not read.

## Tests added

In `test/coordinator-launchers.test.mjs`. The shared stub `gh` in `test/coordinator-fixtures.mjs`
gained `run list` and `run view --log`, with its sources named where it is defined.

| Test | Items | Defect it catches |
|---|---|---|
| "the prompt's gate-marker script prints the newest block … past the first 200 runs" | 1, 2, 4, 5, 7 | a field not matched, an older match preferred, a search that ends at the first listing, or one that drops a run listed under another commit than the head |
| "where no gate run prints a matching block, the prompt's script exits 3 printing none" | 5 | absence reported as success, or before every run was read |
| "where a gate run's log cannot be read …, the prompt's script does not report absence" | 5 | absence declared over a run nobody read |
| "where a gate run newer than the matching one has a log that cannot be read, … prints no block" | 4, 5 | an older block returned as the newest |
| "where only a gate run older than the matching one has a log that cannot be read, … prints the matching block" | 4 | a block withheld over a run that cannot hold a newer one |
| "every gh run list command the prompt gives or its script runs carries no option but …" | 3 | a filter in the script or in any command in the prose, prefixed or not |
| "where each gate run's log read also asks gh for JSON, the prompt's script finds no block in what gh prints, after an option with no value or not" | 5 | a stub that prints a log where `gh` prints JSON, or that reads `--json` as another option's value |

Red before the code:

- Four tests ran against the first round's prompt: `tests 44`, `pass 40`, `fail 4`, each on "the Post
  section gives one sh block", `0 !== 1`. Three of them remain: the choice, absence and option tests.
  The fourth was the sentence test, since removed.
- The unreadable-log test ran against the script before exit 2: `[3, '']` where `[2, '']` was
  expected.
- The newer-unreadable test ran against the second round's script: `tests 6`, `pass 5`, `fail 1`. It got
  `[0, <the older block>]` where `[2, '']` was expected, after "run 899999's log cannot be read" and "the
  block is run 899998's". The older-unreadable test passed there, and its evidence is `unread-anywhere`.

- Four receipts ran the third round's forms against the tests as they stood at `efd17f4c`. With `-R` between
  `run` and `list`, and with a line broken there, the absence test failed on "the Post section gives one
  fenced script that lists workflow runs", `0 !== 1`. With `-R` before `run` it failed on "unknown command
  -R williacj/rigger run list …", actual 2, expected 3. With `-R` before `run` and `--event issue_comment`
  in the prompt's example, the option test passed, which it should not.
- With the script's `gh run view` at `9dbb7dd4` changed to `--repo williacj/rigger`, as both judges gave it, the
  absence test failed after "run 900000's log cannot be read": actual 2, expected 3.
- With `--json databaseId` appended to the script's `gh run view`, as both judges gave it, the receipt at
  `fc949678` survived: 6 of 6 passed unmutated, mutated and restored. The JSON test failed against the stub at
  `fc949678`: actual `[0, <the block>]`, expected `[3, '']`. It passed against the stub at `35c0a835`.
- At `cbb96309`, with the script's log read given `--verbose`, the receipt was killed by the JSON test alone,
  6 of 7 passed: `[0, <the block>]` where `[3, '']` was expected. With `--verbose --json databaseId`, and with
  `--exit-status --json databaseId`, each survived, 7 of 7. The extended JSON test failed against the stub at
  `cbb96309`: each of `--verbose`, `-v` and `--exit-status` before `--json` gave `0` and the block where `3` and
  nothing were expected, and each alone gave the block. It passed against the stub here.

## Mutation receipts

Each is `npm run mutation:receipt -- --source tools/coordinator/codex-judge-prompt.md --test
test/coordinator-launchers.test.mjs --timeout 600 --test-name-pattern <p> --anchor=<a> --count <n>
--replacement=<r>` at `dc6a07aa385985de2973a81fed689f5ad42c4d0b`. In each, the anchor was found as often as
expected, the control and restored runs passed, every aimed test reached a verdict, and the file was restored
to its first bytes with a clean status.

| Receipt | What the mutant does | Result, and the assertion that failed |
|---|---|---|
| `drop-digest` | accepts any digest | killed: printed `digest: ffff…`, expected the label |
| `drop-head` | accepts any head | killed: printed `head: eeee…`, expected the head |
| `drop-role` | accepts any role | killed: printed `role: architect`, expected `role: reviewer` |
| `drop-card` | accepts any card | killed: printed `card: 9998`, expected `card: 7` |
| `drop-pull` | accepts any pull request | killed: printed `pull: 9999`, expected `pull: 12` |
| `oldest-first` | reads each listing oldest first | killed: printed the older match, `provider: claude` |
| `no-paging` | stops after the first listing | killed: "no rigger/gate run prints a marker block", `3 !== 0` |
| `absence-exit-0` | exits 0 on absence | killed: actual 0, expected 3 |
| `skip-unread` | goes on past a run whose log cannot be read | killed: the unreadable-log test got 3 and the newer-unreadable test got 0 with the older block, each expected 2 |
| `unread-anywhere` | reads every listed log first and exits 2 at any it cannot read | killed: the older-unreadable test, actual 2, expected 0 and the block |
| `commit-option` | adds `--commit` with the judged head to the script's listing | killed: the choice test finds no block, `3 !== 0`, because the stub lists its matching run under `main`'s commit |
| `event-option` | adds `--event issue_comment` to the script's listing | killed: actual holds that option, expected `[]` |
| `prefixed-event` | adds an optional `GH_PAGER=cat gh run list … --event pull_request_target` to the prose | killed: actual holds that option, expected `[]` |
| `prose-placeholder` | adds `--event issue_comment` after `--limit <n>` in the prompt's example | killed: actual holds that option, expected `[]` |
| `prose-elsewhere` | adds a command ending `--limit <n> --commit @SHA@` before the post step | killed: actual holds that option, expected `[]` |
| `prose-above-post` | adds a command with `--branch main` above "## Post" | killed: actual holds that option, expected `[]` |

Each change below leaves the script doing the same thing. All six gate-run tests were aimed at each,
and each receipt survived: 6 of 6 passed unmutated, mutated and restored.

| Receipt | What changes |
|---|---|
| `same-limit-equals` | `--limit "$limit"` to `--limit="$limit"` |
| `same-workflow-equals` | `--workflow rigger-gate.yml` to `--workflow=rigger-gate.yml` |
| `same-json-equals` | `--json databaseId,createdAt` to `--json=databaseId,createdAt` |
| `same-list-order` | the listing's options, and the `--json` fields, in another order |
| `same-workflow-name` | the workflow by its name, `rigger-gate` |
| `same-view-order` | `gh run view --log -R=williacj/rigger "$id"` |
| `same-prose-forms` | the prompt's example with equals signs, in another order |
| `same-fence-shell` | the fence's label `sh` to `shell` |
| `same-fence-bare` | the fence's label removed |
| `same-whitespace` | a blank line, deeper indentation and repeated spaces at the listing |
| `same-continuation` | the listing broken over two lines |
| `same-shell-names` | `committed` to `headTime` |
| `same-seen-name` | `seen` to `alreadyRead` |
| `same-kept-name` | `kept` to `recent` |
| `same-comment` | a comment in the script naming `--commit`, `--event` and `--branch` |
| `same-first-listing` | a first listing of 300 |

The last matrix moves `-R` and breaks lines. "Broken" puts a line continuation at every gap between
words. In the script's two commands, an unchanged command must pass all six gate-run tests, and one
with `--event issue_comment` added must fail. In the prompt's example, the option test is aimed at both.

| Command | `-R` | Unchanged, plain / broken | With `--event`, plain / broken |
|---|---|---|---|
| the script's `gh run list` | after `list` | as committed / 6 of 6 | killed / killed |
| | between `run` and `list` | 6 of 6 / 6 of 6 | killed / killed |
| | before `run` | 6 of 6 / 6 of 6 | killed / killed |
| the script's `gh run view --log` | after the run's id | as committed / 6 of 6 | killed / killed |
| | between `run` and `view` | 6 of 6 / 6 of 6 | killed / killed |
| | before `run` | 6 of 6 / 6 of 6 | killed / killed |
| the prompt's `gh run list` example | after `list` | as committed / 1 of 1 | killed / killed |
| | between `run` and `list` | 1 of 1 / 1 of 1 | killed / killed |
| | before `run` | 1 of 1 / 1 of 1 | killed / killed |

A single break, between `gh` and `run` and between `run` and its verb, also passed 6 of 6 in each of the
script's commands. Each killed `gh run list` failed the option test, whose actual held
`['--event', 'issue_comment']` where `[]` was expected. Each killed `gh run view` failed the absence test,
actual 2, expected 3: the stub refuses the option, as `gh` does with "unknown flag: --event", so no log
is read.

The repository option in each spelling and place, in the script's `gh run view --log`, aimed at the absence
test, which also checks that every run's log was read. "Passed" is 1 of 1 unmutated, mutated and
restored:

| Place | `-R v` | `-R=v` | `-Rv` | `--repo v` | `--repo=v` |
|---|---|---|---|---|---|
| before `run` | passed | passed | passed | passed | passed |
| between `run` and `view` | passed | passed | passed | passed | passed |
| after `view` | passed | passed | passed | passed | passed |
| after the run's id | as committed | passed | passed | passed | passed |
| last | passed | passed | passed | passed | passed |

The controls:

| Change | Result |
|---|---|
| `run view` with `--repo v` or `--repo=v`, and `--event issue_comment` | killed, both: the absence test, actual 2, expected 3 |
| `run view` with `-R`, `--repo` or `--repo=` naming `williacj/other` | killed, all three: the absence test, actual 2, expected 3 |
| `run list` with `--repo v` or `--repo=v` | killed, both: the option test, actual `['--repo', 'williacj/rigger']`, expected `[]` |
| `run list` with `-R=v` or `-Rv` | passed, both: the option test |

The judges' probes, each appended to the script's `gh run view`, with all seven gate-run tests aimed:

| Appended | Result |
|---|---|
| `--json databaseId` | killed: 2 of 7 passed; the choice test exited 3 where 0 was expected, the three unreadable-log tests exited 3 where 2 or 0 was expected, and the JSON test failed |
| `--verbose --json databaseId` | killed: the same |
| `--exit-status --json databaseId` | killed: the same |
| `--verbose` | survived: 7 of 7 unmutated, mutated and restored |

Each option the table gives `run view`, in the script's log read, with all seven gate-run tests aimed.
"Killed" names the first failing test's message. "Survived" is 7 of 7 unmutated, mutated and restored:

| Receipt | The script's log read | Result |
|---|---|---|
| `selector-json` | `--log --json databaseId` | killed: the choice test, "no rigger/gate run prints a marker block …", `3 !== 0` |
| `selector-json-two` | `--log --json databaseId,createdAt` | killed: the same |
| `selector-json-jq` | `--log --json databaseId --jq .databaseId` | killed: the same |
| `selector-json-q` | `--log --json databaseId -q .databaseId` | killed: the same |
| `selector-log-failed-alone` | `--log-failed` in place of `--log` | killed: the same |
| `selector-json-template` | `--log --json databaseId --template "{{.databaseId}}"` | killed: the choice test, "run 900000's log cannot be read", `2 !== 0` |
| `selector-jq-alone` | `--log --jq .` | killed: the same |
| `selector-log-false` | `--log=false` in place of `--log` | killed: the same |
| `selector-log-failed-beside` | `--log --log-failed` | killed: the same |
| `selector-web` | `--log --web` | killed: the same |
| `selector-job` | `--log --job 1` | killed: the same |
| `selector-attempt-2` | `--log --attempt 2` | killed: the same |
| `selector-help` | `--log --help` | killed: the same |
| `same-log-true` | `--log=true` in place of `--log` | survived |
| `same-attempt-1` | `--log --attempt 1` | survived |
| `same-a-1` | `--log -a 1` | survived |
| `same-exit-status` | `--log --exit-status` | survived |
| `same-verbose` | `--log --verbose` | survived |
| `same-v` | `--log -v` | survived |

Every receipt in the tables above was run again at this commit, and each gave the result it records.

## Real-host proof, read-only

Pull request #1733 closes card #1718. Its head when the proof ran was
`f487228e751d855f28c8ac9a2bfbe2bf464b763b`. The times, in order:

| Event | Time | Where to check it |
|---|---|---|
| The push of that head | 2026-12-16T05:50:52Z | the repository's activity for `rigger-1718`, `gh api 'repos/williacj/rigger/activity?ref=refs/heads/rigger-1718'`; gate run 49729777020, a `pull_request_target` run at that head, was created at 05:50:56Z |
| The card's acceptance edit | 2026-12-16T05:51:30Z | GraphQL `userContentEdits` on #1718 |
| The proof | 2026-12-16T05:54:32Z to 05:54:37Z | this entry |

`acceptanceDigest` at `1f3175411699244b137582e266606992c2eed599`, the commit the gate pins, gives
`9e2c587f26974f0b176ee0c41fc778a79ebf048a38d5ccadb4d670ee1e04a4ec` for the card's body before that edit and
`0d8493a06500e0fe9bafdc6122698ec25b27f550c84278aab883c77412646325` for the body when the proof ran.

The script was taken from the prompt committed at that head and filled for pull request #1733, card
#1718 and the reviewer role. It ran behind a `gh` that logged each call, and exited 0. Its calls were:

```
gh run list -R williacj/rigger --workflow rigger-gate.yml --limit 200 --json databaseId,createdAt
gh run view 49729860360 -R williacj/rigger --log
```

It printed this block, items 2 to 11 cut here:

```
card: 1718
pull: 1733
head: f487228e751d855f28c8ac9a2bfbe2bf464b763b
digest: 0d8493a06500e0fe9bafdc6122698ec25b27f550c84278aab883c77412646325
role: reviewer
provider: codex
verdict: <sound, needs revision or critical>
item 1: <met or unmet>
…
item 12: <met or unmet>
coverage: <covered or insufficient: whether the acceptance covered what the card asked>
coverageReason: <one line: why the acceptance does not cover what the card asked, written only where coverage is insufficient>
toSound: <one line: what would make the work sound, written only where the verdict is not sound>
```

Run 49729860360 is the `issues` run the card's edit started, and the forge lists it under `main`'s
commit `3d83405e`. Run 49729777020, listed under the pull request's head, prints the digest from before
the edit, `9e2c587f…`. A judge that filtered on the head would have copied that one. The proof posted
nothing.

The search's stop at an unreadable log was also seen live, with the same script filled for pull request
#1735 and card #1717, whose last gate runs are older. On 2026-12-16 it ran from 03:38:36Z to 03:40:25Z
and from 05:52:26Z to 05:54:24Z. The second run was a mistake: filling the script for #1733 had failed,
and the older copy ran. Each exited 2 at run 49676618478, printing no block. That run was cancelled
before its "Rule and post" job started. Nothing was posted.

This replaces an earlier proof on pull request #1715. Its script went on past newer runs it could not
read, which the script no longer does.

## Runs at the final code commit

Both ran at `dc6a07aa385985de2973a81fed689f5ad42c4d0b`, which holds main at `40446d5a`, on macOS arm64
(`Darwin arm64`) 27.2.1 with Node v26.13.0. Every commit after it changes only this file: `git diff
--name-only dc6a07aa HEAD` names nothing else.

`npm test`, as that commit's hook, one-minute load 3.54 at the start and 3.17 at the end, exit 0. The JSON
test is in the host file, so this count is unchanged:

```
ℹ tests 6868
ℹ suites 0
ℹ pass 6866
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 556274.875333
```

`npm run test:host -- test/coordinator-launchers.test.mjs`, load 2.35 to 4.93, exit 0:

```
ℹ tests 47
ℹ suites 0
ℹ pass 47
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 107890.049916
```

The hooks of the branch's earlier commits since the first round also passed: `d87865d5`, `tests 6727`,
`pass 6725`, `fail 0`, `todo 2`; and `f259bcb9`, `1e216fb7`, `f666b049`, `82a9876b`, `169b49ef`,
`0ae290f0`, `dd14d10b`, `f487228e`, `efd17f4c`, `f854dafc`, `9dbb7dd4`, `8f787dd5`, `fc949678`, `35c0a835` and `cbb96309`, each `tests 6868`, `pass 6866`, `fail 0`, `todo 2`.

## Refused commits

The hook refused eight commits while the host was loaded, all before #1729's time limits were
merged here. No failing test is in a file this card touches.

The first round's journal commit was refused twice, then landed as `4cc4479b`.

1. Load 65.49 to 53.70. `tests 6727`, `pass 6723`, `fail 2`, `todo 2`.
   - "the target guard reports a held second-world board read before its shared bound":
     `{"kind":"inner target timeout","status":1,"errorCode":null,"signal":null,"phase":"P","guardBeforeInnerBound":"before","incompleteEvidence":"none"}`,
     `1 !== 0`.
   - "in one run over a redo in review, a redo in coding and a claimed ready card, every L2 transition
     event matches a move …": `Error: the condition () => done() || built.settles() did not hold
     within 5000 ms`.
2. Load 135.96 to 131.43. `tests 6727`, `pass 6721`, `fail 2`, `todo 2`.
   - "a no-clock continuing maker runs once per governing comment while failure set-aside precedes a
     new identity": `'test timed out after 10000ms'`. Its subtest "new comment": `'test did not finish
     before its parent and was cancelled'`. Its subtest "failed continuation": `'test could not be
     started because its parent finished'`.
   - "J16: the default clock fires a report while a claim holds run open": `Error: the condition () =>
     built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job')
     did not hold within 5000 ms`.

The second round's code commit was refused six times. **The outputs of these six are lost**: they were
kept under a temporary directory that a host restart cleared. The counts, loads and names below were
read from them before that. Their assertion output is missing, and they are credited with nothing. The owner accepts this account
for these six only: PV-U68, https://github.com/williacj/rigger/issues/1542#issuecomment-7758852745.

| Attempt | Load | Pass / fail / cancelled | Failing tests |
|---|---|---|---|
| 1 | 37.63 to 36.06 | 6717 / 8 / 0 | three continuing-workspace tests, the late board read, the target guard, the redo and ready move records, the L2 transition match |
| 2 | 37.86 to 36.43 | 6722 / 1 / 2 | J16; the unrecorded no-clock start and its subtest "reviewer" |
| 3 | 73.09 to 68.36 | 6724 / 1 / 0 | "every pull writes one event …" |
| 4 | 35.51 to 33.31 | 6721 / 2 / 2 | "every pull writes one event …", J16, the no-clock continuing maker |
| 5 | 53.05 to 49.92 | 6717 / 3 / 5 | those three, the direct merge stop, "each card `loop`'s single pull claims …" |
| 6 | 26.57 to 25.33 | 6721 / 2 / 2 | J16, the no-clock continuing maker, the target guard |

The seventh attempt, with the unreadable-log test and its fix added, landed as `d87865d5` at a load of
6.11 to 5.15.
