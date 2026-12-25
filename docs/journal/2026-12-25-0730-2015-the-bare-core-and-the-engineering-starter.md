<!-- ABOUTME: Journal for card #2015: plain `rigger init` writes the core, `--starter engineering` the engineering set, and `--help` nothing, with the runs that show each and what each test catches. -->

# #2015: a newcomer gets a small core, and the engineering set when they name it

## The change

| Where | What it does now |
|---|---|
| `src/cli/init.mjs` | One entry declares the core and one the `engineering` starter. `init` forks only what the entry names. It reads its starter arguments before it spawns or writes anything. Given the starter over a config already there, it has the validator rule on the config in force and says which roles that config lacks, or why it was refused or not read. |
| `src/cli/verbs.mjs` | `init --help` and `init -h` print the help, unless a starter argument stands beside them. The help's line for `init` names `--starter engineering`. |
| `templates/core.config.mjs` and the `maker` and `judge` agent files | The core's one kind of work, its two roles, and no provisioning step. |
| `docs/guide.md` | Setup says what each command writes, and gives a `git add` for each. |
| `docs/spec/`, `ARCHITECTURE.md` | `R-INIT-26` and `R-INIT-27` replace `R-INIT-22` and `R-INIT-23`, in the card's words. |

The count `npm run budget:package` prints, its lines for `src/cli/` and `src/config/` added up, goes
from 3,065 at the merge base `6aec84cd` to 3,097 with this change, of the 3,130 the "CLI and config"
row gives. The whole package goes from 13,571 to 13,603, of 13,980, and the command exits 0.

## Choices the card left open

- **How a config "refused for nothing but placeholders" is told.** The validator answers with lines of
  text, and no line says which kind it is. So `init` answers each placeholder in the copy
  `consumerConfig` hands it and asks the validator again. No refusal's wording is read.
- **How the starter's own roles are read.** The guard in `test/network-boundary.test.mjs` admits one
  import of a computed path, the one in `consumerConfig`. The starter's template is named
  `rigger.config.mjs`, so `consumerConfig` reads it from `templates/`. A second starter, whose
  template would have another name, needs that revisited.
- **When the config in force is read.** After every refusal `init` makes and before its first write,
  so that a kill the sink refused still stops `init` before it writes.
- **The guide's `git add`.** One command for each choice, naming every file by its own path. A
  directory or a pattern also takes files of the owner's beside the ones `init` writes. See "After
  the first review".

## The failures first

- With the source of `14758595`, `--starter` alone, and every other refused form, wrote 17 files.
- Plain `init` wrote those 17 files too: the core's tests failed on the set, on five kinds of work in
  place of one, and on the missing `judge.md`.
- Over a config already there, no role was named, and a config that throws exited 0.
- `init --help` wrote files, and the help's line for `init` named no starter.

## Tests this card adds, and what each catches

All are in `test/init-starters.test.mjs`, but for the last three, in `test/cli.test.mjs`. That file may
start the real command, which the deterministic tier refuses in a new one.

`npm run mutation:receipt` ran at `bde0cb07`. Each receipt found its anchor once, ran the same number
of tests unmutated, mutated and restored, and put the source back. Each failure is an assertion of the
test named.

| Mutation | Receipt | The test that failed |
|---|---|---|
| the core also forks the skills | killed | "init with no starter leaves …" |
| the core provisions `npm ci` | killed | "the config init writes with no starter …" |
| `--starter=` not read | killed | "init given the engineering starter, in either spelling …" and "init refuses each starter argument …" |
| two starter arguments let through | killed | "init refuses each starter argument …" |
| a flag taken as a starter's name | killed | the same |
| a name every object answers to is offered | killed | the same |
| an agent file dropped from the starter's entry | killed | "each role a written config declares …" and "every template but the host's …" |
| the Codex declaration in no entry | killed | "every template but the host's …" |
| a file already there is overwritten | killed | "init leaves each file already …" |
| the files left alone are not named | killed | the same |
| the workflow forked with no commit recorded | killed | "from a package recording no commit …" |
| the core's config holds a key Rigger does not offer | killed | "the config validator refuses each starter config …" |
| a pinned config judged by its reader | killed | "… refused for nothing but placeholders, or accepted …" |
| the board's placeholder not set aside | killed | the same |
| the repository's placeholder not set aside | killed | the same |
| every role named, declared or not | killed | the same |
| a refused config exits 0 | killed | "… not read, or refused for more than its placeholders …" |
| an absent default export handed to the validator | killed | the same |
| a config not read exits 0 | killed | the same, and "… beside a config pin Rigger refuses …" |
| a skill named in the maker's file | killed | "neither of the core's agent files …" |
| a path the core does not write named in the judge's | killed | the same |
| `npm test` named in the maker's | killed | the same |
| `init --help` writes the core | killed | "rigger init --help and rigger init -h …" |
| `-h` not read | killed | the same |
| `--help` wins over a starter argument | killed | "beside --help, a starter argument decides …" |
| the help does not name the starter | killed | "rigger --help's line for init …" |
| the guide's `git add` takes no skill | killed | the guide's, in `test/guide-setup.test.mjs` |
| the guide's `git add` takes all of `.claude` | killed | the same |

The next table changes something a test reads that nothing fixes. Every receipt answered `survived`.

| Replacement | The fact | Tests run |
|---|---|---|
| "so it wrote nothing" reworded | the refusal's other words | two in `test/init-starters.test.mjs`, the refusals' among them |
| the run's first line reworded | the report's wording | all 13 there |
| the heading over the files left alone reworded | the same | all 13 |
| the line naming the missing roles reworded | the same | all 13 |
| the heading over the validator's refusals reworded | the same | all 13 |
| two shared templates in the other order | the entry's order | all 13 |
| the core config's comment reworded | the config's prose | all 13 |
| one instruction of the maker's file reworded | the agent file's prose | all 13 |
| `pause`'s help reworded | the help's other lines | the three in `test/cli.test.mjs` |
| `init`'s help reworded, the starter still named | that line's other words | the same three |
| the guide's commit message reworded | the setup's other lines | the one in `test/guide-setup.test.mjs` |

`npm run proof:diff -- test/init-starters.test.mjs` at `bde0cb07` answers `proves` for eight of the
eleven tests there that claim a requirement. Three pass at the base, because the base always wrote the
engineering set and ignored the argument: "init given the engineering starter, in either spelling",
"each role a written config declares" and "the config validator refuses each starter config". The
mutations above are what shows those three discriminate.

## Existing tests that changed

Each failed once plain `init` wrote the core, and now names the starter, unless said otherwise.

- In `test/role-asset-claims.test.mjs`, `test/forked-repository-paths.test.mjs` and
  `test/doctor.test.mjs`, one helper in each. In `test/package.test.mjs`, the two rows K1 and K2.
- In `test/init.test.mjs`, nine tests, some through the two helpers that plan for this repository.
- `test/init.test.mjs`, "every provider template lands where that provider reads it …": it reads the
  core's plan and the starter's as one, because each forks agent files the other does not.
- `test/launchd-template.test.mjs`, "plan skips a launchd directory …": its fixture held only a config,
  and now holds every template but `launchd/`. It names the exact files planned.
- `test/guide-setup.test.mjs`: it runs the guide's `git add` for the core, for the starter and for
  both, among files of the consumer's own, and compares the index with `init`'s plan.
- `test/config-pin-readers.test.mjs`: one title, which said `init` has one template.

**Two tests are gone** (`D33` rule 3): "a template for a provider Rigger has no destination for is
refused by name" and "a provider named after anything `Object.prototype` carries is refused like any
other", with the helper only the second used. Neither declared a requirement. They checked a refusal
`init` made while it walked `templates/`. `init` now forks only what an entry names, so no directory
found there can reach a destination, and that refusal no longer exists. "every template but the
host's is one the core or a starter forks" catches the fault behind them, a template shipped with
nowhere to go. The second also checked that each known provider's file lands in its directory, which
"every provider template lands where that provider reads it" checks.

The import of `copyFileSync` in `test/init.test.mjs` and `test/launchd-template.test.mjs` is removed:
only the tests changed here used it, and the card's author reads the acceptance as allowing that.
Both files ran again and passed.

## Runs

On macOS 27.2.1. Each host file ran alone, as `npm run test:host -- <file>`. The first four ran at
`bde0cb07` with Node 26.13.0, and the last at `c3829f76` with Node 26.15.1:

```
package                    tests 26  pass 26   config-pin-readers        tests 21  pass 21
in-process-fixtures-host   tests 22  pass 22   guard-probe-kill          tests 20  pass 20
init                       tests 134 pass 134
```

At `bde0cb07` `test/init.test.mjs` failed one test of its 134, "init writes every file it planned, and
names each one it wrote". It looks for the engineer's agent file in the plan, and had not been given the
starter. `c3829f76` gives it, and changes nothing else.

The deterministic tier ran whole in the push hook at `bde0cb07` and at `85376e35`, and passed.

With `main` at `6aec84cd` merged in, each deterministic test file this change touches ran again, with
`test/network-boundary.test.mjs`, `test/layer-boundaries.test.mjs` and
`test/verdict-surface.test.mjs`. All passed.

By hand, from a copy of the package in a scratch directory, over throwaway repositories:

- With `.claude` a file, the starter's run wrote the config and then stopped with Node's own error,
  exit 1. Once the file was gone, a second run wrote the other 16 and exited 0, and a third wrote none.
- With `.claude/hooks` unwritable, plain `init` stopped the same way, and a second run finished it.
- The starter over the core wrote the other 11 files and named the five roles the config lacks.

## After the first review

Both judges found that the guide's one `git add`, with `'.claude/*.md'`, staged the owner's own
Markdown, which the next commands commit and push. The class is a published command that stages more
than `rigger init` wrote.

- **Red first.** With files of the owner's added to `test/guide-setup.test.mjs`, the old command staged
  eight of them after the core: five under the pattern outside skills, two inside `.claude/skills`, and
  `.claude/hooks/mine.mjs`, because `.claude/hooks` was named as a directory.
- **The fix.** Each choice has its own command, naming files alone. After both runs of `init`, both
  commands are run. The test checks the three cases.
- **The search.** `grep -rnE "git (add|commit|stage|push)|npm publish"` over `README.md`, `docs/*.md`,
  `templates/` and `src/`. The guide's step is the only command that stages files. The other hits are
  permission rules in `templates/claude/settings.json`, comments in the hook, the engine's own pushes,
  and a line each in the build plan and the host document. `init` prints no git command.
- **The repeated starter argument.** `test/init-starters.test.mjs` counts how often the refusal names
  each argument, and no longer reads what stands between them.

`npm run mutation:receipt` at `0ab97cb9`:

| Mutation | Receipt |
|---|---|
| the core's command drops an agent file | killed |
| the starter's command drops a skill | killed |
| the core's command names `.claude/agents` | killed |
| the starter's command names a skill's directory | killed |
| the core's command names a file of the starter's | killed |
| a repeated starter argument named once | killed |
| the refusal's separator changed to "and" | survived, as it should |
| the guide's commit message reworded | survived, as it should |

The two receipts above for the guide's `git add` at `bde0cb07` are of the command this replaced.

`main` was merged first. Three files were edited while that merge's hook ran, so its run is no evidence.
The push hook runs the whole tier at the head.

## Limits

- What a failed write leaves behind is as it was: `R-INIT-19`'s table puts it out of scope.
- Plain `init` run again in a repository an earlier version set up adds the core's two agent files,
  which that repository's config names nowhere. `R-INIT-27` asks for them.
- The header of `templates/rigger.config.mjs` says `rigger init` wrote it, without naming the starter.
  That file is outside the card.
- The live tests were not run. The three files that call plain `init` bring agent files of their own and
  read only the settings and the Codex declaration, which the core holds.
- The guide's command cannot know that a file at one of its paths was the owner's before `init` ran,
  and left alone. The guide tells the owner to take that path out. `.gitignore` is added whole.
