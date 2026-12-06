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
calls only `git`, `curl`, `openssl`, `node`, `grep`, `cut`, `head`, `tr` and `date` from the runner
image.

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

The host file proves the rest by running the steps. Four tests run every outcome the workflow has,
each in its own world:
- a promotion opened;
- each reason to open none;
- each refused read or write;
- a rerun that recovers.

Across them:

| What every run did | Item |
|---|---|
| each request to the forge reads the release, its cards, its pull requests or the App's installation, mints the token, or opens the card or the pull request; `node` made none | no commit status; no merge or automatic merge; writes only the push, the card and the pull request |
| the only ref created, moved or deleted on the forge is the release's own promotion branch: no tag, no deletion, never `main` | writes only the push, the card and the pull request; no merge |
| every command bash executed is a builtin or keyword, a function the step defined, or a program whose resolved path is in the runner image's system directories, by whatever name or path it was called; no `hash` command and no startup variable set; `node` given no option that loads code, and its recorder saw it evaluate, load, start or reach nothing; perl reported loading no file from the run's directories; git started only its own programs; the run left no executable file and no file in its home directory outside its caches | runner programs only, by origin; whether code is inline, installed, downloaded or run from a file is read from the workflow file, not run-proved |
| no file the run left, its home and git configuration, its env and path files or its temporary files, holds the token, the key or a credential made from either in a usual encoding | no token or key in those places |

Other run-based tests cover three more items:
- the one step handed the key is the step that mints the token;
- each step handed the token spends it on the push, the card or the pull request;
- the minting step masks the token before any later step runs, and no step prints it unmasked.

How each fact is observed:
- **Requests.** The stand-in `curl` records every request it is asked for, answered or not.
- **`node`.** `node` runs with `test/release-workflow-node-record.mjs` loaded first. It records, and
  refuses, every request, connection and process a program makes. It also records every module the
  program loads from a file.
- **Refs.** The forge's refs are compared whole before and after each step, tags and deletions
  included.
- **Credentials.** Every file under the run's directory is scanned for the token and the key: as
  written, in base64 in both alphabets, in hex and percent-encoded, and as basic auth's pair.
- **Programs, by origin.** A step's PATH holds the stand-ins for `curl`, `git` and `node`, then every
  program in `/usr/bin`, `/bin`, `/usr/sbin` and `/sbin`. Each is reached through a stand-in that
  records its command line and runs the real program. A program is the image's when its resolved
  path is in one of those directories, whatever name or path the step called it by. Round 3's
  judges found the earlier hand-made list of names refused `/bin/mkdir` and `sort`.
- **What bash runs.** The trace follows `PATH` through the assignments it shows. It is exported to
  any child bash, so a script a child bash sources is traced too. Each of these counts:
  - a command that is no builtin, keyword or function of the step's own, and no program of the
    image's, such as a file run by its path;
  - any `hash` command, whatever its options. `hash -p` binds a name to any file; the test does
    not tell a binding from a query, so it refuses every `hash`;
  - setting a variable that has a shell, an interpreter or the loader run code it names first,
    such as `BASH_ENV`, `PERL5OPT`, `PYTHONPATH`, `NODE_OPTIONS` or `LD_PRELOAD`: an assignment
    before a command, a name `export` and its kind make visible, or a setting `env` makes.

  Each process writes its command line to a record of its own, so records never interleave.
- **Inside `node`.** node is given no option that loads code, such as `--require` or `--import`,
  among its options. Those end at `--`, at `-` or at its script, and an option takes the next word
  as its value as node's own option table says; the words after them are its program's arguments. The recorder loaded before each program refuses and records each of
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
- **Inside `perl`.** Every perl a step starts, by name or by path, loads a recorder through
  `PERL5OPT` that reports, as perl ends, each file perl loaded as code. A file loaded from the
  run's own directories counts.
- **What a program starts.** Children are recorded through the same stand-ins when found on PATH,
  through `GIT_TRACE` for git, and through the `node` recorder. git may start only its own
  programs.
- **What a run leaves.** An executable file the run made counts, because a program could run it by
  its path. So does a file in the run's home directory outside its caches, `.cache` and macOS's
  `Library/Caches`, because shells and interpreters run startup files from there.
- **Other network clients.** `gh` and `wget` are refused stand-ins, and a network client run by its
  path, such as `/usr/bin/curl`, is recorded, so a request that bypasses the forge's stand-in shows.
- **A refused push.** The fixture makes the forge refuse a push by leaving the branch directory
  unwritable, so no hook runs on either side.

An independent reviewer attacked these tests with behaviour-preserving edits and with real breaks.
What it found is fixed, as recorded on the card.

Not claimed by any run-based test, under the owner's ruling for round 10. Items 56, 57 and 175 are
evidenced by the workflow file:
- **Where an interpreter's program comes from.** Whether a program is written literally in the
  workflow, expanded from a variable, read from a file or from the interpreter's input is not
  judged from its text or its command line. So none of these is claimed:
  - a script file run by an interpreter, such as `perl x.pl` or `awk -f x.awk`;
  - a program expanded from a variable or a step's `env:`;
  - an interpreter's input, a here-document or a here-string;
  - options read as programs, such as perl's `-x`, an attached second `-e`, or Python's `+c`
    script;
  - perl's piped two-argument opens;
  - Python's `pycache_prefix` and `runpy`;
  - a program given an interpreter's path, such as `find -exec /bin/sh`.
- **perl under taint mode.** perl's `-t` and `-T` ignore `PERL5OPT`, so a tainted perl's loads go
  unrecorded.
- **perl's report.** It is what `%INC` holds as perl ends. A program that removes entries from it,
  or changes directory before loading a file by a relative path, can hide a load.
- **Unseen paths.** A run proves only what its scenarios execute. The scenarios cover every outcome
  the workflow names, but a prohibited command on a path none of them takes would go unseen.
- **Other encodings.** A credential in an encoding outside those scanned would go unseen.
- **Code inside `node`.** Only the routes listed above are refused. A route into evaluation or
  the network that `node` offers beyond them would go unrecorded.
- **A shell started by its absolute path.** Inline code can start a shell by its absolute path,
  past the stand-ins, and that shell's run is not recorded. Only tracing every exec at the kernel
  would see it, which no supported host here offers without privilege.
- **A child that is not bash.** A child shell that is not bash, such as `dash`, Ubuntu's `/bin/sh`,
  does not take the exported trace. What it runs by PATH is still recorded.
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
  branches moved, the commands executed and nothing persisted;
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
