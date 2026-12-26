ABOUTME: Card #2076's evidence for the README, architecture and guide text a new user needs: the install
commands run, `rigger init` stopping at existing Git hooks, the checks, and why the hooks route was dropped.

# Taking a new user through setup

Everything below was run on 2026-12-25 on macOS, with Node 26. The document edits are commit `7bfa84f5`,
whose merge base with `main` is `25e60592`. No word of the card's text was found false, so none was
corrected. Host paths are written as `<scratch>`.

## The edits are the card's, and nothing else changed

A script read the card's passages at acceptance digest `3dd238fd` and compared them with each file, taking
each run of whitespace as one space. It then undid each edit and compared the result with the merge base.

```text
README.md carries R1, R2, R3, R4, R5, R6 once each; undone, equals the merge base: True
ARCHITECTURE.md carries A1 once each; undone, equals the merge base: True
docs/guide.md carries G1, G2, G3, G4, G5, G6, G7 once each; undone, equals the merge base: True
```

## R5: the two commands

They were run word for word with `HOME` set to an empty directory, so `~/rigger-engine` did not exist.
npm served the published 0.2.0. `npm init`'s print of `package.json` and npm's notices are left out.

```text
$ mkdir -p ~/rigger-engine && cd ~/rigger-engine
$ npm init -y && npm install @williacj/rigger
added 146 packages, and audited 147 packages in 38s
[exit 0]
$ ls -l ~/rigger-engine/node_modules/.bin/rigger | cut -c1-10
lrwxr-xr-x
$ ls ~/rigger-engine/node_modules/@williacj/rigger/templates/
claude
codex
doc-reference-check.md
githooks
github
launchd
rigger.config.mjs
$ ~/rigger-engine/node_modules/.bin/rigger --help | head -3
Usage: rigger <verb>

Verbs:
[exit 0]
```

## G4: `rigger init` stops and changes nothing

The package was packed from this branch's first commit, before G4 was shortened; `src/` and `templates/`
are the same at `7bfa84f5`. `before` and `after` digest every path in the repository, `.git` included,
with its mode, size, modification time and content. The third repository shows the digest does move.

```text
== Husky 9.1.7 installed, so core.hooksPath names .husky/_
before: 41e40914e28b4cbb
$ rigger init
rigger init: core.hooksPath is set in local to .husky/_; refusing to change it.
[exit 1]
after:  41e40914e28b4cbb
== an executable pre-push in .git/hooks
before: 045e49cbac87ec57
$ rigger init
rigger init: executable hooks in Git's hooks directory would be disabled by core.hooksPath: pre-push
[exit 1]
after:  045e49cbac87ec57
== neither, for contrast
before: 63e65f0bc8df67ba
$ rigger init
[exit 0]
after:  c7307edd0bcdf007
```

**Why the guide gives no route past it.** Earlier texts of G4 told the user how to go on, and each was run.
Moving Husky's scripts lost its `sh -e`, so a check that used to block a commit let it through. Leaving them
in place and calling them from `.githooks/` worked on the default branch. But a branch made before the route
has no `.githooks/`, so no hook ran there, and `npm ci` on it ran the old `prepare` script and set
`core.hooksPath` back to `.husky/_` for every worktree. The author took the route out.

## The other statements, and what each was checked against

| Edit | Checked by |
|---|---|
| R1, G5 | `gh auth login --help` gives the minimum scopes as `repo`, `read:org` and `gist`; `gh auth refresh --help` has `-s, --scopes`. The refresh itself was not run. |
| R2, R3, R4 | Reading: `once`, whose code `run` calls, takes only `readCredentials` from L0's Temporal module, and `doctor` is handed the adapter that connects. Run: both verbs exit 1 on a key lacking `namespace` and `tls`, and on a `caFile` that does not exist, naming each. |
| R6, A1 | Run: with only `node` and `gh` on `PATH`, `rigger once` exits 1 with `spawn git ENOENT`. |
| G1 | Run through the package's `acceptanceItems`: a `-` bullet under `# Acceptance` or `## Acceptance` counts. `## Acceptance criteria`, `## acceptance`, `**Acceptance**`, a numbered item, a checkbox and a sentence count none. |
| G2 | Run: `verdict 7 needs-revision` is refused for want of `--to-sound`. With `--to-sound "a fix" --unmet 1,3` the arguments are accepted, and it stops only because standard input is no terminal. |
| G6, G7 | Reading `src/cli/setup-gate.mjs`, `src/substrate/forge/app.mjs` and `src/substrate/confirmation.mjs`, and `test/setup-gate.test.mjs` passing. GitHub's page says "The name cannot be longer than 34 characters." No App was created and no real gate was set up. |

## Links

Each link the edits add, resolved by a script against the files and headings at `7bfa84f5`. The external
page answered 200.

```text
docs/guide.md spec/requirements/R-CARD-12.md x1 file True
docs/guide.md ../README.md#install-and-usage x1 resolves to '## Install and usage'
docs/guide.md ../README.md#installing-the-package x1 resolves to '### Installing the package'
docs/guide.md ../README.md#prerequisites x1 resolves to '## Prerequisites'
docs/guide.md #letting-rigger-setup-gate-do-it x1 resolves to '#### Letting `rigger setup-gate` do it'
```

## Checks and tests

At `7bfa84f5`, `check:paths`, `check:references`, `check:ids`, `lint:spec-style` and `check:words` each
exited 0. This entry is the only change after that commit.

The tests that read these documents, or cover the verbs they describe, passed there too. The commit hook
ran no test, because the change touches no test file, so CI's `fast` job is the full deterministic run.

```text
$ npm test -- <guide-setup launchd launchd-install-steps cli doctor resume-close config clock-config
    instruction-budget spec-style-lint doc-reference-check path-check aboutme-header-check setup-gate
    temporal-config document-checks, each as test/<name>.test.mjs>
tests 1046, pass 1046, fail 0, exit 0
$ npm run test:host -- test/package.test.mjs test/init.test.mjs
tests 160, pass 160, fail 0, skipped 0, exit 0
```
