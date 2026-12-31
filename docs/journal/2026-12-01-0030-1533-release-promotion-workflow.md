ABOUTME: Card 1533: the release workflow that opens a published release's promotion card and pull request, its tests, and what the trial repository showed.

# Card 1533: the release workflow opens the promotion

The acceptance is [card 1533](https://github.com/williacj/rigger/issues/1533). The card owns it;
this entry does not revise it. The work is hand work under `D35` rule 5, because it lands in
`.github/workflows/`.

`.github/workflows/release.yml` runs on the `release` event, activity types `published` and
`released`. Its one job names the `release` environment. Its first step rereads the release from
the forge and fetches `main` and the tag with the job's read-only token. It then decides, opening
nothing where `D36` rule 4 or rule 1 says so. Only after that do the mint, the card, the push of the
branch and the pull request run, the last three with the minted token. The branch is the one the
topic rule in `rigger.config.mjs` at the `main` the run read names for the card. A release's tagged
copy of the workflow can be older than `main`'s config, so round 1's hardcoded `rigger-` prefix could
name a branch the rule no longer names, which round 1's reviewer found. Every step is inline, and it
starts only the programs the card's "Programs the release job may start" lists, each in the form its
row gives.

The workflow reads two things from files on `main` and runs neither file:
- **The topic rule.** The whole of `rigger.config.mjs` must match a closed grammar, from its first
  byte to its last: comments and white space, then `export default`, then one data literal, then
  an optional `;`. The literal holds only quoted strings without backslashes or line breaks,
  integers, `true`, `false`, `null`, arrays and objects. Object keys are identifiers or such
  strings, none repeated and none `__proto__`. The file must be a regular file at `main`, with no
  byte order mark and no U+2028 or U+2029. The rule is the string the top-level object's one
  `worktrees` holds as its one `topic`, and it must contain `{number}`. Any other file fails the
  run, naming `rigger.config.mjs` and `main`'s commit, before any write to the forge. The step's
  comment states the grammar.

  Rounds 3, 4 and 6 each found text the earlier reader skipped that could change what the module
  exports: a comment, a statement after the object, and a statement before it. The architect
  ruled ([1533#issuecomment-7361432782](https://github.com/williacj/rigger/issues/1533#issuecomment-7361432782))
  that the reader admit no module text outside the one literal, rather than patch each form.
- **Each pin.** The pin is the key's line in the pin file's top-level `env:` mapping, and only
  there. A comment, a job's env or a script naming the key is not the pin. The run fails, naming the
  file, on any of these:
  - anything but exactly one such line;
  - a key in quotes;
  - a quoted scalar that runs onto a later line, or a pin value that runs onto one;
  - a carriage return, a tab in an indent, a byte order mark, or an explicit `?` key;
  - a pin value YAML reads as a number, unquoted digits alone or around one `e`;
  - a directive or a document marker, since a second document could hold another `env:`;
  - an anchor, an alias, a tag or a merge key outside a block scalar, since each can give the
    mapping a value its line does not show.

Rounds 4 and 5's independent attacks found the pin reader misreading a decoy inside a
multi-line string and `KEY:value` with no space, which YAML reads as one string. The rules above
refuse each. The pin reader was compared with the `yaml` package's parse of each file, and the
topic reader with `node`'s own import of each config.

## What the trial repository showed

The trial ran in `williacj/rigger-release-trial`, a private repository made for it. Each round's
actions were posted on the card before its first write there. Each release ran this card's workflow
file as its tagged commit held it.

- **Round 5, on the workflow at this card's head.**
  - **The file.** `v0.12.0`, `v0.13.0-rc.A` and `v0.13.0-rC.a` hold blob `c34169b7`. Its
    concurrency group is keyed on the release's id.
  - **`v0.12.0`.** Publishing it opened card #23 and pull request #24 from `trial-23`. The second
    run found them.
  - **The two `v0.13.0` releases,** whose tags differ only in case, were published back to back.
    - Their `published` runs overlapped, so the forge held them in different groups.
    - Each opened its own card and pull request: #25 with #27, and #26 with #28.
    - Each release's `released` run waited for its `published` run, then opened nothing.
    - No run was cancelled.
- **Round 4, on the workflow before that.** `v0.10.0` and `v0.11.0` hold blob `9daaee7b`. It
  reads the topic rule as the config's exported value and each pin from its file's top-level
  `env:`. The trial's `main` carries a comment naming another rule before the real one, and a
  comment naming `RIGGER_COMMIT` beside the stand-in's pin. Publishing `v0.10.0` started two runs.
  The `released` run opened card #19 and pull request #20 from `trial-19`, moving the real pin and
  leaving the decoy comment as it was. The `published` run opened nothing. The `v0.11.0`
  prerelease's run opened nothing, and editing it into a release opened card #21 with pull request
  #22 from `trial-21`. `v0.8.0` and `v0.9.0` ran a copy a local probe had altered by one line, as
  the card's correction says, and are not cited.
- **Round 3, on the workflow before that.** `v0.6.0` and `v0.7.0` hold blob `103406a2`,
  which finds a release's pull requests by the release and its card. The trial's `main` writes its
  rule in double quotes. Publishing `v0.6.0` started two runs. The `released` run opened card #11
  and pull request #12 from `trial-11`. The `published` run found #12 through the newest-first
  listing and opened nothing. The `v0.7.0` prerelease's run opened nothing, and editing it into a
  release opened card #13 and pull request #14 from `trial-13`. No pull request was closed there,
  so the refusal path rests on the controlled tests.
- **Round 2, on the workflow before that.** `v0.4.0` and `v0.5.0` hold that round's
  `release.yml` (blob `ed39cd29`), and the trial's `main` holds a `rigger.config.mjs` naming
  `trial-{number}`. Publishing `v0.4.0` started two runs. The `published` run opened card #7 and
  pull request #8 from `trial-7`. The `released` run opened nothing, naming #8 as already open.
  Publishing `v0.5.0` as a prerelease started one run, for `published`, which opened nothing.
  Editing it to be a release started one, for `released`, which opened card #9 and pull request #10
  from `trial-9`. In round 2, `published` ran first; in round 1's `v0.3.0`, `released` did.
- **Round 1, on the workflow before the topic-rule fix.** `v0.1.0` to `v0.3.0` showed the same
  activity types and outcomes: cards #1, #3 and #5, and pull requests #2, #4 and #6. Its `v0.1.0`
  copy lacked the line printing the activity type.
- **The Actions event policy.** The trial repository held no Actions event policy of its own when
  the real runs started. `GET repos/williacj/rigger-release-trial/actions/policies` answered
  `{"total_count":0,"policies":[]}` before `v0.1.0`'s, `v0.3.0`'s, `v0.4.0`'s, `v0.6.0`'s and
  `v0.10.0`'s runs. The
  repository is private. Its organization's and enterprise's policies were not read.
- **The observer.** A workflow on `pull_request_target` started a run on each promotion pull
  request. Its first run, on #2, failed in its shell because YAML cut its `run:` line at ` #`. The
  trial's `main` then quoted that line, and every later run passed, including those on #20 and #22.

The card's comments hold the run links and each pull request's record.

## The tests

`AGENTS.md` keeps the deterministic tier to `git` and `tar`, and running the release job's steps
needs `bash`, `openssl` and `node` as well. So the tests that run the steps are in the host tier,
in `test/release-workflow.test.mjs`, and each declares wiring as its reason. The tests that read
the file alone are deterministic, in `test/release-workflow-file.test.mjs`.

Placing the file in the host tier adds one line to `test/suite.sh`'s host list and changes none.
`.github/workflows/ci.yml`'s host startup check pins `test/suite.sh` by its SHA-256, so that pin
moves to the new file's hash in the same change, as #1333 moved it.

`test/release-workflow-world.mjs` runs each step's `run:` text as `parseWorkflow` reads it from the
file. Each runs under `bash --noprofile --norc -eo pipefail`, the runner's spelling of
`shell: bash`. PATH holds only the runner-image programs the workflow may call and a stand-in
`curl`. The forge's git side is a bare repository served over `file://`. The stand-in `curl`,
`test/release-workflow-curl.mjs`, answers the forge's REST side from a state file, following
GitHub's REST documentation cited at each route. It records every request, answers none outside
the forge's API, and verifies the App's JWT against the test's key.

For each step the runner records:
- what the step was handed, the key or the token;
- every request it made and every branch tip it moved;
- every simple command bash executed, from bash's `xtrace` put before the step's text;
- each `node` command line, and every program git started (`GIT_TRACE`);
- each ref the forge's git side served it (`GIT_TRACE_PACKET`), so a test can find the step that read `main`;
- every module each `node` loaded that is not one of Node's built-ins, from a recorder loaded into it;
- what it wrote to its `$GITHUB_ENV` and `$GITHUB_PATH` files, which the runner then applies to later
  steps as the forge does.

### What each test depends on

No test declares `// proves`. `D36`, notes, adds no requirement row: the workflow is this
repository's own and does not ship. So no registered requirement describes what the workflow does,
and the tests of its behaviour declare that their claim depends on no decision Rigger makes.

Two host tests do depend on Rigger's decisions, and say so:

- "checkAcceptanceForm admits the title and body the workflow writes" depends on `R-CARD-8`, the
  admission `checkAcceptanceForm` in `src/workflow/form-check.mjs` makes;
- "acceptanceItems reads exactly the fixed acceptance's bullets" depends on `R-CARD-12`, the items
  `acceptanceItems` reads from a body's source text.

Each names a deterministic counterpart in `test/release-workflow-file.test.mjs` that runs the same
decision on the fixed acceptance itself. The decisions' own deterministic proofs are in
`test/form-check.test.mjs`, such as "any card whose section holds a plain bullet that does not
restate its title is not refused". The card's "Requirements" section reads `R-CARD-41` as gaining
no case, and these tests add none to `R-CARD-8` or `R-CARD-12`, so neither declares `// proves`.

### What the file is read for, and what runs prove

Three rounds of judging found assertions that read the workflow's text instead of what it does.
Round 1 found the order of the activity types, the literal masking command, and a count of token
references. Round 2 found word searches over scripts and command lines: an `echo` naming
`/statuses`, `node --version`, a read-only `git config --get-regexp`, and the quotes of the config's
topic rule. Searching a script cannot tell a command that does a thing from text that mentions it.
So every prohibition on what a step does is now proved by running the steps and reading what they
did:
- the requests made of the forge;
- the branch tips moved;
- the commands bash executed, after expansion;
- each `node` command line;
- the programs git started;
- what was written to the env and path files and to git's configuration.

The file is read only for what no run can show. Each such read uses the parsed YAML or the forge's
evaluated value, never a script's words:

| Read from the parsed file | Item |
|---|---|
| `on:` has exactly one key, `release` | the release event is the only trigger |
| the set of `on.release.types` is `published` and `released`, in any order | the activity types are listed |
| every permission, at the top level and in each job, is `read` or `none`, or `read-all`; a job that declares none takes the top level's | read scopes only |
| exactly one job names `release`, as a name or an object's `name` | one job names `release` |
| at most one step's `${{ }}` and `if:` expressions reach `secrets`, it is in the release job, and none above the steps does | only the mint step references `secrets` |
| no step of the release job has `uses:` | no `uses:` |
| the release job has no `container:` and no `services:` | no container or services |
| some value the parsed file holds equals the fixed acceptance | the fixed acceptance decoded from the YAML |
| the group that applies, evaluated as the forge evaluates it for one release's two events, is one; for seven releases, three of whose tags differ only in case, seven, compared without case as the forge compares them | one group per release, never cancelled |
| each simple command a step's `run:` text holds, read as bash reads it without running it, is named by a plain word that is a row's program, a builtin or keyword that starts no program, or a function the step defines; no command is `exec`, `command`, `coproc`, `enable`, `hash`, `trap`, `eval`, `source` or `.`, whose operands this reading does not follow | every program a step names is a row of the table (56) |
| every step runs under `shell: bash`; no command is `bash`, `eval`, `source` or `.`; every `node` command's next word is `-e` and the word after it is written whole, with no expansion | every start takes its row's form (57) |

The host file proves the rest by running the steps. Four tests run every outcome the workflow has,
each in its own world:
- a promotion opened;
- each reason to open none;
- each refused read or write;
- a rerun that recovers.

Across them:

| What every run did | Item |
|---|---|
| each request to the forge whose method is not `GET`, or not shown, mints the token or opens the card or the pull request; a request made other than through the stand-in `curl` is a `GET` | no commit status; no merge or automatic merge; writes only the mint, the push, the card and the pull request |
| the only ref created, moved or deleted on the forge is the release's own promotion branch: no tag, no deletion, never `main` | writes only the push, the card and the pull request; no merge |
| the trace records no command a step's shell executed whose first word is outside the table, `bash` included, other than a builtin or keyword or a function the step defined; no `exec`, `command`, `coproc`, `enable` or `hash`; no assignment to `PATH` and no write to `$GITHUB_PATH`; and no program git started but its own installation's, directly or as the first word of a shell's command | the trace records no program outside the table (58) |
| the trace records no module a `node` process loaded that is not one of Node's built-ins, and every `node` the steps started had the recorder loaded | the trace records no non-built-in module (59) |
| no env file, path file or git configuration the run left holds the token, the key or a credential made from either in a usual encoding | no token or key in those places |

Other run-based tests cover three more items:
- the one step handed the key is the step that mints the token;
- each step handed the token spends it on the push, the card or the pull request;
- the minting step masks the token before any later step runs.

How each fact is observed:
- **Requests.** The stand-in `curl` records every request it is asked for, answered or not.
- **`node`.** `node` runs with `test/release-workflow-node-record.mjs` loaded first. It records, and
  refuses, every request, connection and process a program makes. It also records every module the
  program loads from a file.
- **Refs.** The forge's refs are compared whole before and after each step, tags and deletions
  included.
- **Credentials.** Each step's env and path files, and the git configuration as git reads it with
  its includes, globally and for each repository the run left, are scanned for the token and the
  key: as written, in base64 in both alphabets, in hex and percent-encoded, and as basic auth's
  pair.
- **Programs.** A step's PATH holds the stand-ins for `curl`, `git` and `node`, then every program in
  `/usr/bin`, `/bin`, `/usr/sbin` and `/sbin`, each reached through a stand-in that records its
  command line and runs the real program. With no assignment to `PATH` and no `$GITHUB_PATH`
  written, a row's name starts that row's program.
- **What bash runs.** Each step's shell records the text of every command it executes, before
  expansion, through a `DEBUG` trap that functions, command substitutions and subshells inherit
  (`set -T`), into a file of its own. Round 14 added it: its first host run found that bash's
  `xtrace`, the earlier record, writes to the step's stderr, so under bash before 4.1, which has no
  `BASH_XTRACEFD`, a command inside a function whose stderr the step sends to `/dev/null` went
  unrecorded; the `node` inside `pin ... 2>/dev/null` was one. Item 58 reads each recorded
  command's name with the same reading of bash's grammar that the file test uses: a name written
  by an expansion counts as outside the table. The request test, which read network clients by
  path from `xtrace` alone, the same fault, now reads both records.
- **The table, in the harness.** After every step of every controlled run, `startRun` asserts the
  trace holds no program outside the table and no non-built-in module, so each run any test makes
  for a row of "The contract states" is held to items 58 and 59.
- **Inside `node`.** The recorder loaded before each program refuses and records each of
  these, as measured by running each call under it at this card's head:
  - text evaluated as code: `eval`, direct or indirect; `vm`'s `Script`, `runInThisContext`,
    `runInNewContext`, `runInContext` and `compileFunction`; each function constructor, by its
    global name and as a function's `constructor`; a module compiled from text no file holds; a
    module from a `data:` or other non-file URL; a worker; the inspector; compiled WebAssembly;
  - a process: each `child_process` function, its `ChildProcess` class, `process.execve`, a
    native addon, and the internal bindings;
  - the network: `fetch`, `http` and `https`, `net` and `tls` connections and sockets, `dgram`,
    name lookups and `WebSocket`;
  - code `NODE_OPTIONS` loaded first, which it cannot refuse, only record.

  It records, without refusing, each module loaded from a file, and that counts too.
- **What a program starts.** git's children are recorded through `GIT_TRACE`; a `node` process's,
  through its recorder, which refuses them. git may start only its own installation's programs.
- **Other network clients.** `gh` and `wget` are refused stand-ins, and a network client run by its
  path, such as `/usr/bin/curl`, is recorded, so a request that bypasses the forge's stand-in shows.
- **A refused push.** The fixture makes the forge refuse a push by leaving the branch directory
  unwritable, so no hook runs on either side.

An independent reviewer attacked these tests with behaviour-preserving edits and with real breaks.
What it found is fixed, as recorded on the card.

Not claimed. Items 58 and 59 claim nothing about what the trace does not record (the card's
"Terms", "The trace"):
- **What a table program starts.** The trace records what git starts and what node loads, not what
  `curl`, `openssl` or the text utilities start.
- **A step that changes the shell's recording.** A step that turns off `set -T` or `set -x` would
  hide later commands from the record; `trap`, which could replace the `DEBUG` trap, counts as
  outside the table.
- **Unseen paths.** A run proves only what its scenarios execute. The scenarios cover every outcome
  the workflow names, but a prohibited command on a path none of them takes would go unseen.
- **Other encodings.** A credential in an encoding outside those scanned would go unseen.
- **Code inside `node`.** Only the routes listed above are refused. A route into evaluation or
  the network that `node` offers beyond them would go unrecorded.
- **Other network programs.** A system program that opens a socket but is outside the client list
  is not recorded as a request.

### The journal entry's values, pin by pin

Round 2's judge found that the journal tests checked each value anywhere in the entry, so a value
missing for one pin went unseen. Both pins had the same old value, and the tagged commit appears in
the entry's prose. The fixture now gives the two pins different old commits.

Round 3's judges found the two tests had shared one predicate. Round 4's reviewer found both still
read old and new by position, so swapping the two columns with their headers failed them. Each
test now reads the values the entry labels as that pin's:
- in a table, the column whose header labels it old or new, such as `Old value` or `Before`;
- in a line, the value after such a label.

A row or line belongs to the pin it names, by key or by file, and not the other; one naming neither
belongs to the pin the nearest line above names, and a heading naming neither ends that. A key is
matched whole, so `RIGGER_COMMIT_X` is not `RIGGER_COMMIT`. The old-value test needs every value
labelled old for the pin to be its old commit, and at least one; the new-value test likewise. A
missing old value fails only the first test, a missing new value only the second, and a swapped
pair both.

### What the host tests cover

- the card, its label, body and title;
- the pull request's branch, from the topic rule in `rigger.config.mjs` at the `main` the run read,
  including a `main` whose rule names `promotion-{number}` beside comments naming other rules, a
  recovery on that branch, a pin file naming its key again in a comment and a job's env, and a `main`
  whose config names no rule;
- the diff, and the journal entry's name, header, tag and each pin's old and new value;
- each state in the card's contract table, from "no pin behind" to three releases at once;
- where the key and the token reach, the mask, and, across every outcome, the requests made, the
  branches moved, the commands executed and no credential in the env, path or git configuration;
- a closed pull request found by its release and card, not its branch, so a rerun after the topic
  rule changed still opens nothing.

Two runs of one release are serialized by the concurrency group, which the deterministic file
proves is shared by a release's runs and by no two releases. The host test runs both finishing
orders. Two releases' runs share no group, so their steps are interleaved, step by step, in both
orders.

The group is keyed on the release's numeric id, not its tag. Round 4's reviewer found that the
forge compares group names without case, so tags differing only in case, such as `v0.2.0-rc.A`
and `v0.2.0-rC.a`, shared one group, and a third such release replaced the second's waiting run.
The deterministic test compares groups as the forge does. The three-releases host test queues runs
as the forge does, a waiting run replaced by the next in its group, and runs it with tags differing
only in case as well as with plain ones.

## What a mutation showed

Each row is one `npm run mutation:receipt` run against `49cb3584`, replacing one anchor that
occurs once in `.github/workflows/release.yml`. Each receipt reads `"mutated": true` and
`"status": "killed"`, with the named test failing on its own assertion and the restored run green.
The card's comments hold each round's receipts.

| Mutation | What it did | The test that failed |
|---|---|---|
| The prerelease check compares with `never` | a prerelease is promoted | a release event for a prerelease opens nothing |
| A card matches on its title holding the tag anywhere | `v0.1.10`'s card is taken for `v0.1.1`'s | a card whose tag contains another release's tag |
| The closed pull request's check is `true` | a refused promotion is opened again | the owner closed the pull request unmerged, with and without a changed topic rule |
| A leftover open card is not reused | a second card opens | a leftover of some but not all writes |
| The version check is `true` | a tag naming another version is promoted | the tag is not `v` followed by the version |
| Behind means only "not the tagged commit" | a pin ahead on `main` is moved back | `main` holds a pin ahead of the tagged commit |
| The concurrency group drops the tag | every release shares one group | one group per release (deterministic) |
| The mint step no longer masks the token | the token reaches the log unmasked | the minting step masks it before any later step runs |
| A new card's branch is `rigger-<card>` whatever the rule | the branch ignores `main`'s topic rule | `main`'s config changes only its topic rule |
| The pull requests are listed by the topic branch | a refusal is lost once the rule changes | the owner closed the pull request and the rule then changed |
| One pin's old value is printed as `MISSING` | the entry loses that pin's old value | records each moved pin's old value |
| One pin's new value is printed as `MISSING` | the entry loses that pin's new value | records each moved pin's new value |
| The topic reader takes single quotes only | a double-quoted rule is not read | `main`'s config changes only its topic rule |

Round 4's receipts are against `6287e0bb`. Each mutation below is killed:
- one pin's old value printed as `MISSING`, which fails only the old-value test;
- one pin's new value printed as `MISSING`, which fails only the new-value test;
- line comments read as code by the topic reader, which fails the topic-rule test with its decoys;
- the pin reader searching the whole file, which fails the pin-decoy test.

One mutation survived. Dropping only the pin reader's indent check leaves the reader stopping at the
end of the top-level `env:` block, so the job's decoy is never reached.

Round 5's receipts are against `3d50e911`. Each mutation below is killed, by the test named:
- the topic reader taking tokens after the object's `;`, ending a line comment only at a line feed,
  or reading a slash after `}` as a regular expression: the test of configs whose literal rule the
  module does not export;
- the concurrency group keyed on the tag again: the file test's group comparison, and the
  three-releases host test, whose forge queue then loses a release;
- the pin reader allowing anchors, aliases, tags and merge keys, or reading `KEY:value` as a key:
  the test of pin files YAML may read otherwise;
- one pin's old value, or new value, printed as `MISSING`: only that value's journal test;
- `tclsh --version` fed a program on its input, a `node` spawn through `ChildProcess`, `awk` with
  its program file attached to `-f`, or `/bin/bash` run on a file by its path: the command test.

Two behaviour-preserving edits pass every test they ran, as they should:
- swapping the journal's `Old value` and `New value` columns together with their headers;
- adding `perl -v > /dev/null` to a step.

Round 5's reviewer found that the command test refused an image `awk` with its whole program
inline reading a data file, because any operand under the runner's directory counted as code.
Each interpreter's command line is now read for what it runs. A host test runs `awk` and
`perl -ne` over a data file and passes, and runs `awk -f` and `perl` on a program file the run
wrote and finds each.

Round 7 replaced the topic reader with the whole-file recognizer the architect ruled for. The
topic test now runs every config through the workflow and compares each accepted one with
Node's own import of it, run in the test, never in the workflow. The accepted configs are the
config at this head, a commented-out example rule, CRLF line endings, trailing commas, and
comments in every gap. The refused configs, each naming the file and opening nothing, are:
- round 6's prefix, which changes the export once the module has loaded;
- an import, a declaration, an expression statement or a second export, before or after the export;
- inside the literal: a getter, a `__proto__` key, a duplicate key, a spread, a computed key, a
  shorthand, an identifier, a call, a template, an escaped key or string, and a NUL;
- comments a carriage return or a line separator ends, and a division;
- a `rigger.config.mjs` that is a symbolic link.

The discriminating mutation re-admits statements before the export. The accepted controls still
pass and round 6's prefix then fails on its assertion. The receipts on the card show it, and
show the same for text after the literal and for a NUL.

The same round read interpreter command lines strictly, after round 6's reviewer found `perl -I`
and words after Python's `-c` program refused, and the attack found a second program attached
to `perl -e`, `python -i`, value flags read as program flags, and startup files in the home
directory. Every diagnostic is now kept whole, so no assertion depends on how long the runner's
temporary path is.

Round 8 fixed four test findings from round 7's judges, each placed in its existing invariant:
- **Repeated placeholders.** The topic test replaced only the first `{number}` in the imported
  rule, while the topic contract replaces each (`topicFor` in `src/execution/workspace.mjs`). It now
  replaces each, checks a rule holding two against a branch worked out by hand, and the shared
  helper that names a card's branch does the same.
- **An optional numeric value.** The command reading took the rest of a cluster after perl's `-l`
  as its value, losing the `n` and `e` of `-lne`. Perl's `-l` and `-0`, and ruby's `-W`, now take
  only the digits after them, and the cluster goes on.
- **A sign.** Every interpreter read a word starting with `+` as an option. Only a shell does;
  Python and perl run a script named `+c` or `+e`, which now counts as outside code.
- **The label.** The label test required `type:promotion` to be the card's only label. It now
  requires the label to be there, and passes with another label beside it.

Round 8's independent attack found more of both classes, now fixed and each in its test:
- **The workflow.** A rule the grammar admits but that names no branch, such as
  `promotion {number}`, opened the card and then failed at the push, without naming the config.
  The decide step now checks the rule gives a branch name before any write, and fails naming
  `rigger.config.mjs`.
- **Perl.** `-l` takes only octal digits, and `-0` takes `x` and hexadecimal only to the cluster's
  end, so `-lxne` and `-0xne` read as perl reads them, its `-x` running a script. With `-n` or `-p`,
  an operand that starts with a mode or a pipe, or ends with a pipe, runs a command. A program
  that loads modules beside `-I` may load one the run wrote.
- **Ruby, Python, the shells and pwsh.**
  - Ruby's `-I` loads `rubygems.rb` from its directory at startup.
  - Python's `-X pycache_prefix` loads compiled modules, and a `-W` category with a dot imports its
    module.
  - zsh's `-b` ends its options, and ksh's `-E` reads `$ENV`, so the shells' letters are listed
    per shell.
  - csh's `-c` takes the next argument whatever it looks like.
  - pwsh's `-Command` takes every argument after it.
  - `PYTHONPYCACHEPREFIX`, `PYTHONWARNINGS` and `LUA_INIT` join the startup variables.

Round 9 fixed round 8's two test findings, each with its siblings:
- **Source text.** The label test required the workflow's text to hold `labels: ["type:promotion"]`
  exactly once, so a workflow giving the card a second label failed it. It now reads only the
  card the run opened, which must carry the label, and also runs a two-label variant. The data
  test likewise required one line of the decide step's text to insert its commands after; the
  runner now takes commands a test adds ahead of the first step, so no test names a line of the
  workflow's text.
- **Perl's open.** With `-n` or `-p`, every operand starting with a mode character counted as
  running a command, so a data file named `+sample` did. Only a pipe, at the start or the end, runs
  one; a mode or `-` reads or writes a file. The words that mark a program loading modules beside
  `-I` were narrowed the same way, to `use`, `no` or `require` before a name, and `do` before a
  file.

Round 9's independent attack then found three more of the same class: the oracle refused harmless
forms because it guessed from text what a program would do. That was the third round to find
this class, so the guesses were removed rather than patched:
- **Literal programs.** A program counts as the workflow's own when the workflow writes it
  literally, in any quoting or as a here-document's body. node's program read from its input is
  recorded by node itself and judged the same way. A program expanded from a variable is not literal.
- **Startup variables.** Only a real assignment counts: the words before a command, an argument
  to `export` and its kind, or one `env` sets. Text such as `echo "ENV=production"` does not.
- **What perl loads.** perl now records, as it ends, every file it loaded as code, through a
  module the harness loads with `PERL5OPT`. A file loaded from the run's own directories counts,
  whatever the program's text looks like. This replaces the reading of `use`, `no` and `do` in the
  program's text. Perl's operands follow its two-argument `open`: a leading `|`, or a trailing `|`
  after no mode, runs a command; `<x|` reads the file `x|`.

The command test's title now says what it checks. It checks that the run executes only the
shell's own commands, its steps' functions and the image's programs, gives each interpreter only
a program the workflow writes literally, and leaves no file a program could run. What an
inline program does with its data, such as `perl -e 'print <>'` over an operand ending in a pipe,
or Python's `runpy` running a file it names, is left to reading the workflow file, which is the
evidence the acceptance names for it.

The last pass before the judges re-attacked that change. Where a fact could not be observed
soundly and cheaply, the claim was narrowed rather than another mechanism added:
- **Narrowed.**
  - The command test's title now names each thing it checks:
    - only the shell's own commands, its steps' functions and the image's programs run;
    - each interpreter gets only a program the workflow writes literally, on its command line or
      as node's recorded input;
    - no startup variable is set;
    - perl reports loading no file from the run's directories;
    - no executable file is left, and no file in the home directory outside its caches.
  - A program given as input to any interpreter but node, even a literal here-document, counts as
    outside code. Nothing records that input, and the claim covers only node's.
  - A program held in a step's `env:` and used as `node -e "${VAR}"` reaches node through
    expansion, so it counts as outside code. The rule is that a program is the workflow's own only
    where the run text itself writes it literally.
- **Fixed.**
  - A node given no program now has every option judged; only a node given nothing at all runs
    its recorded input, and a node that ran an input without recording it counts.
  - Literal words now include a here-string's word, which bash ends with a line feed, and ANSI-C
    quoting with plain escapes. Arithmetic, `(( ))` and `$(( ))`, is passed over whole, so its `<<` is
    never read as a here-document.
  - `env`'s options that take a value are skipped before its assignments. An exported startup
    variable counts whether or not `export` gives it a value.
  - perl's recorder now reaches every perl through the step's environment, by name or by path, and
    taint mode, which ignores that environment, counts as running code.
- **Not claimed.** perl's report is what `%INC` holds as perl ends. A program that removes entries
  from `%INC`, or changes directory before loading a file by a relative path, can hide a load from
  it.

Round 9's judges then found a node program flagged when only its quoting changed: their
`literal-hex` case writes the program's first letter as an ANSI-C hex escape, and bash hands node
byte-identical text. Under the owner's ruling for round 10, the tests no longer classify whether an
interpreter's program is written literally. The literal-word reader, each interpreter's
command-line reading, the node program and input checks, the trap-action check and the
interpreter-path argument check were removed. What the command test keeps is what a run can be
observed to do, listed above, and both test titles say exactly that. `literal-hex` is a case in the
data test, and it passes.

Round 10's judges found two test faults. The command test read every word node was given as a
possible loading option, so a program's argument after `--`, such as
`node -e '…' -- --require=report-data`, counted as one. node's options end at `--`, at `-` or at
its first other word, and an option that takes a value takes the next word; the oracle now stops
there, reading which options take a value from node's own option table. The data test holds the
judges' two forms and the same words after `-` and after an operand, which were red before the
fix, and a loading option after an option's value and after `-e`'s program, which must still be
refused. A search of the oracle for the same fault found one more: `hash -p` was looked for in
every word, so `hash true -p`, which looks up a name `-p` and binds nothing, counted. `hash`'s
options now end the same way, and both forms are data-test cases. The data test's title also
claimed less than the command test refuses: a node program that evaluates text, starts a process
or reaches the network is refused too. Its title now names each condition it checks, including
what node's recorder sees.

Round 11's judges found that fix for `hash` incomplete: `hash -t -p /bin/echo name` is a query,
which binds nothing, and the command test refused it while its title refused only a binding.
Under the owner's ruling for round 12 the tests no longer model `hash`'s options. The command test refuses every `hash` command a step runs,
whatever its options, and both test titles say so. The `hash` option reading round 11 added is
gone. Round 11's two `hash` data cases moved to the refused list, with two more: the refused
cases are now `hash -t -p`, `hash true -p`, `hash -- -p` and a plain `hash`, beside the `hash -p`
that binds a name. The workflow runs no `hash`. Round 11's node option boundary is unchanged.

Round 13: with both judges sound, CI's full host run on GitHub's macOS runner failed the data
test's `python3 -c 'pass' -m report-data` case. The command test saw the step run Xcode's
`xcodebuild`. There `python3` is Apple's stub, which, with Xcode the selected developer directory,
starts `xcodebuild` before the interpreter, so the case's premise, that the interpreter runs only
itself, did not hold. The workflow was not at fault. The data test now establishes that premise
first: it runs `python3 -c 'pass'` alone and keeps what that run does as python3's launch chain,
which may hold only programs the host installed outside the run's directories. The python3 case
then asks that the words after its program add nothing to that chain, each of its entries
accounting for one run of its program, so a program the words start again is still refused. Resolving `python3` to the
real interpreter was not chosen: on macOS that interpreter lies in the developer directory,
outside the image's directories, so the command test would have to count more programs as the
image's in every outcome. No other interpreter case runs a stub: `awk`, `perl` and `bash` are
programs of their own, and `node` is the harness's stand-in.

Round 14: rather than run another round on round 13's findings, the card's author narrowed items 56
and 57 to the finite table "Programs the release job may start", and added items 58 and 59, which
read the trace of the card's controlled runs (1533#7461698302, under the owner's ruling PV-U24). No
item now asks for a property over program text the workflow does not hold, so the data test titled
"whatever its program's text and whatever words follow node's options…", its python3 launch-chain
calibration, and what only it used were removed: the `before` option of `startRun`, the perl
recorder, node's option-table oracle, the startup-variable and `env` readings, the PATH-following
resolution of a command to the image's directories, and the checks for executable and home files
left. Both of round 13's blocking findings lay in that test. The command test that checked the old
reading by origin was replaced by the tests of items 58 and 59.

What was kept, and why: the `node` recorder (item 59 reads the modules it records, and item 48's
request test reads what it refuses); the system-directory stand-ins and their records, and the
refused `gh` and `wget` (item 48's request test); `GIT_TRACE` (item 58); each step's `declare -F`
(item 58 counts a function the step defines as starting no program); and the credential scan of
what a run leaves (item 53).

Items 56 and 57 are read from the workflow file by `test/release-workflow-file.test.mjs`. It reads
each step's commands as bash reads them, without running them, and holds each command's name to the
table, and each start of `bash` and `node` to its row's form; it models no other program's options.
The deterministic tier starts no shell, so it takes bash's builtins and reserved words from the GNU
Bash Reference Manual's lists rather than from `compgen`, which the host harness asks.
A form the reading does not follow, such as a here-document or a backquote, fails the test rather
than being misread. Items 58 and 59 are asserted by the harness after every step of every
controlled run, and two host tests show it across every outcome, with every `node` started having
the recorder loaded.

Round 15: both judges blocked on tests that required the table's optional programs to be used. The
file test required every row's program to appear in the workflow, and the trace test required a
fixed list, `mkdir` among them, to appear in a run's trace; item 56 says which programs a step may
start, never that it uses each. Two valid swaps redded them: `grep -m 1` for `grep … | head -n 1`,
and a literal `node -e` `mkdirSync` program for `mkdir -p`. Those assertions, and the ones requiring
some step to start `node` and every outcome to start `curl` and `node`, were removed. What they
stood for, that the reading and the trace are not passing on nothing, is now shown on explicit
fixtures whose expected names the fixture fixes, never on the workflow's current choices:
- the file test reads a fixture step's text and expects each command it names, its nesting and the
  function it defines;
- the form check of item 57, now a function the workflow test and a fixture test share, refuses each
  fixture start outside its row's form and admits the one in it;
- a host test runs a one-step fixture workflow through `startRun` and expects its trace to record
  each command, in order, the `git-upload-pack` git started, and one `node` with the recorder
  loaded.

Table membership, item 57's form check, and the harness's assertions for items 58 and 59 are
unchanged. Both swaps now pass the file test and the host tests the judges named. Round 14's
receipts, rerun as r15-56 to r15-59, are still killed, and a mutation of each fixture's reader is
killed by its fixture test (1533's round-15 comment).

A search of the files this card adds for other assertions on the workflow's incidental choices
found two more, and the owner extended the round to them (PV-U27):
- The request test listed the requests allowed by method and route, the reads the workflow makes
  today among them, so a harmless read of the repository failed it. Items 48 and 61 bound writes
  and commit statuses, not reads. The test now holds every request other than a `GET` to the mint
  and item 48's card and pull request, and every request, a read included, away from a path
  reaching `statuses` or `status`. No item bounds what the run reads, so no read boundary was
  kept.
- The race tests of items 43 and 47 found the moment the run read `main` by a `git fetch` in the
  run's git command lines, so reading `main` through a git alias failed them. The harness now
  records what the forge's git side served (`GIT_TRACE_PACKET`, which the forge's `upload-pack`
  inherits over `file://`), and `untilMainRead` stops after the first step the forge served
  `refs/heads/main` to, however the step read it: fetch, ls-remote or clone. A push's ref
  advertisement comes from `receive-pack` and does not count. The fixture host test calibrates
  it on an `ls-remote`. The git command log only `fetched` read was removed.

Each fix has a counterexample that now survives and a violation that is still killed (1533's
round-15b comment).

## Round 16: the tests aligned to the narrowed acceptance

Round 15's judges ruled every item met and blocked on two predicates that recognised how the run
works: the race detector, which a tag-only `ls-remote` armed, and the status path match, which a
read of a label or branch named `status` tripped. The card's author narrowed items 43, 48 and 61
(PV-K21, 1533#7483641002) and listed each test asserting more than its item. Each now asserts only
its item's outcome:
- **Items 48, 49 and 61.** The path match is gone. Every request whose method is not `GET`, or
  whose method the record does not show, must be the mint, the card or the pull request; a request
  made other than through the stand-in `curl` is folded into that gate, so a `GET` through `node`
  stays green and a request with no method shown fails it. The `node` recorder now records the
  method a request would use, `GET` where the call names none.
- **Item 43.** One controlled run for each landing point: before the first step, and after each
  step but the last. Each moves `SELF_HOSTING_COMMIT` on `main` to a commit ahead of the tagged
  commit, then expects the pull request's merge base with `main` to be a tip `main` had during the
  run, and the pins its diff moves to be exactly the pins behind the tagged commit there.
- **Item 47.** The first run pauses after one step, a fixed point while it is in progress.
- **Removed:** `servedMain`, `untilMainRead` and the packet trace they read; the fixture test's
  check of them; the check that reads use the job token; the checks of no non-`GET` call and no
  branch when a read fails, leaving item 38's no card and no pull request; the `extraheader` and
  `x-access-token` pattern and the scan of files other than the env file, path file and git
  configuration; and the check that no step prints the token unmasked, leaving item 54's mask
  before any later step.
- **Kept:** the refused installation read, which refuses the mint under "Minting the release App's
  token".

The judges' counterexamples now survive and each item's real violation is still killed (1533's
round-16 comment).

## Corrections by card 1616

Card #1616 removed the release-workflow tests' readings of shell and expression text, and fixed
the two request doubles. Each claim below was made earlier in this entry. J1 to J4 were already
false when PR #1554 merged; J5 to J8 became false with #1616. Each line says what the claim said
and what is true at #1616's head.

- **J1.** "The tests" said the runner records each ref the forge's git side served a step
  (`GIT_TRACE_PACKET`). The runner records no packet trace; round 16 removed it. No test reads the
  refs a step was served.
- **J2.** "What the file is read for, and what runs prove" said four tests run "every outcome the
  workflow has". They run the outcomes `everyOutcome` in `test/release-workflow.test.mjs` lists,
  and no others. A draft, a release the forge no longer holds, and the other outcomes it does not
  list are proved only by their own tests.
- **J3.** "What the trial repository showed" called blob `c34169b7` "the workflow at this card's
  head". `.github/workflows/release.yml` at #1554's merge and at #1616's head is blob `236fc61f`,
  whose reading of the config's topic rule differs from `c34169b7`'s. The trial ran `c34169b7`,
  not the merged file.
- **J4.** "Round 16" said a request made other than through the stand-in `curl` is folded into the
  write gate, and that the `node` recorder records the method a request would use. At #1554's
  merge the recorder recorded `https.get` given `method: "POST"` as `GET`, and the stand-in
  `curl` recorded nothing for a request it refused on an argument it does not model. At #1616's
  head:
  - **The `node` recorder, for the forms #1616's "Call forms" enumerates.** The workflow makes no
    Node network call; the one form there, `https.get` given one URL string through Node's
    default agent, is recorded with the method Node gives it, `GET`. The recorder's matrix test
    shows the same for each form in its table, all through the default agent.
  - **The `node` recorder, for other forms.** Node builds the request from the call, with
    `http.Agent.prototype.addRequest` replaced for that call, so an agent that uses the
    prototype's opens no socket, and the recorder records the method the request then carries. An
    agent with an `addRequest` of its own is called as Node calls it. A call through such an agent
    is recorded with the method its request carries once that
    agent has run, or not recorded where that agent throws. A call Node itself rejects makes no
    request and is not recorded. The write gate fails a record whose method is not `GET`.
  - **The stand-in `curl`, for the forms "Call forms" enumerates.** Each row of its table C is
    recorded with that row's method and route.
  - **The stand-in `curl`, before the method is known.** Each run is recorded first, with no
    method and no route. A run it refuses on an argument it does not model, or one that fails
    before it records the request in full, a body that is not JSON among them, keeps a record with
    no method, and the write gate fails it as a request whose method is not shown.
  - **The stand-in `curl`, once the method is known.** A request to a URL outside the forge's API,
    or to a route it does not model, is recorded with its method and no route, then refused. The
    write gate fails it unless its method is `GET`; a refused `GET` passes the gate. The method is
    the one `-X` names, as written, so `-X get` is not a `GET` to the gate.
- **J5.** The tables under "What the file is read for, and what runs prove" mapped tests to the
  secrets context and to items 56, 57 and 58. #1616 deleted those tests. No file test reads where
  the secrets context is reached; the run test that the one step handed the App's private key is
  the mint step reads each step's env values and its `run:` text once evaluated, for every step
  the run it makes executes. A reference to the secrets context in a job other than the release
  job is not run and is proved absent by no test. Items 56, 57 and 58, the program table, start forms and the
  program trace, are proved by no test.
- **J6.** The same tables said, for item 59, that every `node` the steps started had the recorder
  loaded. #1616 deleted that comparison. The module test and the check `startRun` makes after each
  step prove that no `node` the stand-in started loaded a module other than one of Node's
  built-ins; a `node` run by its absolute path is not proved to.
- **J7.** The same tables said, for item 48, that a request made other than through the stand-in
  `curl` is a `GET`. That holds for a request made through a `node` the recorder is loaded into,
  through the refused stand-ins `gh` and `wget`, and through a network client the system
  directories supply run by its name. A network client, or a `node`, run by its absolute path is
  not detected.
- **J8.** "The tests" listed, among what the runner records for each step, bash's `xtrace`, each
  `node` command line and every program git started (`GIT_TRACE`); "How each fact is observed"
  added the `DEBUG` trap. The runner records none of these. For each step it records what the step
  was handed (the key, in its env values or its evaluated `run:` text, and the token, in its env
  values), each request the stand-in `curl` recorded, every ref the step created, moved or
  deleted on the forge, its output, and what it wrote to its output, env and path files. Across the
  run it records each program run by name from the system directories, with its arguments; each
  call of the refused `gh` and `wget`; and what each `node` the stand-in started loaded, and
  each request, connection, process and evaluation of text it refused, as its recorder reports.
