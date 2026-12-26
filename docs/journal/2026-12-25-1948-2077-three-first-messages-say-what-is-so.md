ABOUTME: Card #2077's record: a plain line on a Node below the floor, true `--help` lines for `once`
and `run`, and a missing-acceptance reason that says what it looked for. Holds the route and evidence.

# Three messages a new user meets first now say what is so

**Branch and route.** Branch `rigger-2077`. Kind `change`, built by hand in the coordinator's session by
`engineer` on `claude`. `rigger.config.mjs` routes the judges, `reviewer` and `architect`, to `codex`.

**Commits.** `f5cb80de` holds all of `src/`. `64d62e5d` changes only the added host test, so that it leaves
that file's import line as it was. Every run below is at `f5cb80de`, except where it names another.

## Choices the card did not make

- **An unreadable `package.json` loads the verbs,** as a floor in an unread form does. `doctor` reports
  both.
- **The verbs load by `const { run } = await import('./verbs.mjs')` and then `run(…)`.** Called as
  `(await import(…)).run(…)`, the network boundary's test reads the call as a process start and asks
  for a program it never starts.
- **`validate.mjs` compares the reason with the constant `form-check.mjs` now exports,** so the two
  cannot part.
- **The four `--help` tests were renamed,** because their titles quoted the old words.

## A real old Node

I ran these. Each Node came from nodejs.org, its archive checked against that release's
`SHASUMS256.txt`, unpacked in a scratch folder on macOS arm64. `rigger` was packed with `npm pack` from
a clone and installed outside any checkout. The pack was made at `b659a2b8`, the code commit before an amend
that changed one test; `git diff b659a2b8 f5cb80de -- src package.json` is empty.

| Node | `--help`, `doctor`, `plan` and no argument, each | The merge base `25e60592`, `--help` |
|---|---|---|
| 16.20.2 | the line, naming 16.20.2 | not run |
| 18.20.8 | the line, naming 18.20.8 | `SyntaxError: … does not provide an export named 'registerHooks'` |
| 20.20.2 | the line, naming 20.20.2 | the same `SyntaxError` |
| 22.12.0 | the line, naming 22.12.0 | the same `SyntaxError` |
| 22.24.0 | the line, naming 22.24.0 | ran |

"The line" is exit status 1, nothing on standard output, and on standard error, whole:

```text
rigger: this is Node 20.20.2, and Rigger needs Node 24 or later.
```

The same install on Node 26.15.1 printed the help and exited 0.

**The lower bound is Node 14.13.1.** An older Node cannot load the check, so it prints an error of its
own. Both judges showed it in round one, and the card now says so. From 14.8.0 to 14.13.0 it is a failure
to resolve a `node:` import. The oldest Node I ran is 16.20.2. I ran no Node 14. Where a comment in `src/`
or a test's title here says "an older Node", it means one from 14.13.1 up.

## The tests added, and the defect each catches

A renamed test counts as added. No added test but the plan's claims a requirement: the card says none
names the other two parts.

| Test | Defect | Killed by | Survives |
|---|---|---|---|
| `node-floor`: a Node whose major is below the floor does not reach it | an old Node is taken for one that runs Rigger, or the floor's own release is turned away | K1 | S1 |
| `node-floor`: the entry and the floor reader statically import nothing an older Node may lack | a static import is added to either, so an old Node ends in that import's error | K2 | S1 |
| `in-process-fixtures-host`: a Node below the floor is told which Node Rigger needs | the verbs load ahead of the check, or the line, stream or status is wrong | K3 | none, as below |
| `cli`: `--help` describes `once` and `run` in the README's words | the help and the README part | K4a, K5a | S2a |
| `in-process-entry`: plan says what an acceptance lacks | the refusal leaves a card's author not knowing what Rigger looked for, or a refused card is pulled too | K6, K8 | S3 |
| `once`: `--help`'s line for `once`, renamed | the help and the README are both changed to say less than `once` does | K4b | S2b |
| `once-host`: the same line, renamed | the same, as the real command prints it | K4c | S2c |
| `run-decisions`: `--help`'s line for `run`, renamed | the help and the README are both changed to say less than `run` does | K5b | S2d |
| `run`: the same line, renamed | the same, as the real command prints it | K5c | S2e |

The host test reads the whole of both streams and the status, which the card fixes, and no other fact
about the files the head holds. So it has no surviving receipt.

`C23 C24` in `clock-config`, a changed test, holds the clock trigger's refusal whole. It passed over the
merge base's `src/`, before either change to the reason. So its words are the merge base's. K7 kills it.

## Receipts

`npm run mutation:receipt`, each at `f5cb80de` but K3, which is at `64d62e5d`. Each anchor was there once, each run without the mutation
passed, and each restored run passed. Each `killed` is an `AssertionError` in the test named above.

| Id | Source: anchor → replacement | Tests run | Status |
|---|---|---|---|
| K1 | `node-floor.mjs`: `return got > want;` → `return got < want;` | 1 | killed: `20.20.2`, `true !== false` |
| K2 | `node-floor.mjs`: adds `import 'node:module';` after the `node:path` import | 1 | killed: `node-floor.mjs`, `+ 'node:module'` |
| K3 | `rigger.mjs`: the check's condition → `if (false)` | 1 | killed: standard error is Node's module-resolution error |
| K4a, b, c | `verbs.mjs`: `once`'s line → the merge base's | 1 each | killed: the line printed is the old one |
| K5a, b, c | `verbs.mjs`: the head of `run`'s line → the merge base's | 1 each | killed: the line printed is the old one |
| K6 | `form-check.mjs`: the reason → `missing acceptance` | 1 | killed: `+ 'missing acceptance'` |
| K7 | `validate.mjs`: the mapped words → `form.reason` | 1 | killed: the longer reason is in the refusal |
| S1 | `node-floor.mjs`: `join` → `resolve as join`, imported from `node:path` | 2 | survived |
| S2a to S2e | `verbs.mjs`: two spaces between a verb and its line → three | 1 each | survived |
| S3 | `plan.mjs`: a refusal line's spacing | 1 | survived |

S1 changes which name of `node:path` the module imports, S2 the help's column gap, and S3 the layout of
`plan`'s refusal line. Nothing the card, a requirement or a title names fixes any of them.

`npm run proof:diff -- test/in-process-entry.test.mjs`, for the new test that claims `R-CARD-7`, at
`f5cb80de`: 10 tests ran on each side. At the merge base the new test failed and the other 9 passed. At
the head all 10 passed.

## The existing tests changed

Each existing test the change touches is one `D33` rule 3 reaches. To show it I ran the merge base's
`test/` over the head's `src/`:

- `npm test` over the 12 deterministic files that hold or load a changed test: 948 tests, 49 failed.
- `npm run test:host` with a pattern naming the changed host tests, in `once-host`, `run` and
  `in-process-fixtures-host`: 3 tests, 3 failed.

Every changed line is in one of these failing tests, or in what one of them loads:

| File | Failing test that needs the change |
|---|---|
| `acceptance-world.mjs` | `acceptance-first: plan` C1, C2 and C3 |
| `activities` | each reason code the Service may store |
| `clock-card` | a clock card names its configured author or owner |
| `clock-config` | `C23 C24` |
| `form-check` | the 25 tests that read its `MISSING` |
| `loop` | a closed removal followed by unchanged refusal or injected ignore |
| `network-boundary` | N8, N11, S1 to S28 and the real entry-point closure, by its table |
| `next-action` | the form check's reason, and closed removal preserves every nonforge refusal |
| `once`, `once-host`, `run`, `run-decisions` | `--help`'s line for the verb |
| `pull-order` | a ready card L2 refuses, and closed removal enters the existing redo order |
| `stranded-cards` | N6, in its six refused-card cases |
| `in-process-fixtures-host` | installed plan serializes admitted and refused cards |

None proves less. Each holds the same relation to the longer text. The help tests now hold the line to
its end. `C23 C24` now holds the whole refusal, where it held that the reason was in it.

## The items

1. The host test above, in `test/in-process-fixtures-host.test.mjs`.
2. and 3. The two tests in `test/node-floor.test.mjs`.
4. The added test in `test/cli.test.mjs`.
5. The added test in `test/in-process-entry.test.mjs`, one card for each of the four forms.
6. `C23 C24` in `test/clock-config.test.mjs`.
7. "The existing tests changed" above.
8. The forge's check run holds it.
9. `npm run test:host -- test/in-process-fixtures-host.test.mjs test/once-host.test.mjs test/run.test.mjs`
   at `64d62e5d`: exit 0. It printed:

   ```text
   ℹ tests 58
   ℹ pass 58
   ℹ fail 0
   ℹ skipped 0
   ```

10. `git diff --name-only` against the merge base lists the six source files, files under `test/`,
    `docs/derived/test-matrix.md` and this entry.

## The whole tiers

Nearly every host file reaches the changed code, because nearly every one runs or imports a verb. So I
ran the whole tier: `npm run test:host` at `f5cb80de`, on a second macOS host, exited 0. It ran 3375
tests: 3254 passed, 0 failed and 121 skipped. The skipped tests are those a run opts in to, such as live
`gh`, `claude`, `codex` and `launchd` ones, and two that need another kind of filesystem.

Deterministic tier, whole, in the push hook at `f5cb80de`: 9006 tests, 9004 passed, 0 failed, 0 skipped,
2 todo.

## Round one, answered

**The plan's test left a refused card free to be a pull.** The reviewer's finding. The four-form test now
also asserts that the plan pulls none of its cards. The reviewer searched for the class, a plan test
claiming `R-CARD-7` that checks only the refusal, and found this one instance.

The branch then held `origin/main` at `14ecf576`, merged at `bc161413` with no conflict. These runs are at
`22c1eedb`, which holds the merge and the new assertion:

| Run | Result |
|---|---|
| K8, the reviewer's mutation, over the four-form test: L3 puts each refused card in the pulls as well | killed: the plan printed `pull` lines for 21 to 24, and the assertion wanted none |
| K6 and S3 again, over the changed test | killed and survived, as before |
| K4b, K4c, S2b and S2c again, whose files the merge changed | killed, killed, survived and survived, as before |
| `npm run proof:diff -- test/in-process-entry.test.mjs` | the new test fails at the merge base and passes at the head |
| `npm run test:host` over `in-process-fixtures-host`, `once-host`, `run`, `hold-close-verbs` and `card-workflow-host` | exit 0: 132 tests, 132 passed, 0 failed, 0 skipped |

`npm test` over the files the merge touches ran in the merge commit's hook at `bc161413`: 7289 tests, 7287
passed, 0 failed.
