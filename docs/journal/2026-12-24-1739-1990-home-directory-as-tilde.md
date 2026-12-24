ABOUTME: Card 1990: Rigger writes `~` for the home directory in its escalations and status issues, and a judge's check refuses it. The placement, the ids, the runs and the limits.

# `~` for the home directory

Built at `d2fd0f60` on `main` at `410989a1`, against acceptance digest
`c2d87271c312a50787bfba715227c794a4d15edfcea143cdb2d6bb2808eb4fcf`, 11 items. Every run below is at `d2fd0f60`, whose code and
tests this entry's commit does not change.

## The change

`withoutHome` in `src/substrate/home-path.mjs` is the whole rule. `escalationComment`, `holdBody` and `holdComment` pass what they
composed through it, and `checkVerdict` refuses each line it would change. The event record keeps the path as it was.

P1 is `R-SAFE-13` and P2 is `R-LOOP-49`. `R-SAFE-12` was skipped on purpose: it is free in the register, but #1899 holds it for the
Temporal data rule, and `docs/proposals/temporal-rows.md` and two test files on `main` already cite it as that. The coordinator
confirmed both ids.

## The tests

| Name | Test | The defect it catches |
|---|---|---|
| E | `test/home-path.test.mjs`, the escalation comment over the case table | a path left in the comment, or a text changed that names no home |
| W | the same file, the escalated card's workspace | a `Workspace:` line that keeps the path, with `HOME` set or unset |
| I | the same file, the status issue and the comment on one | a path left in either, or a hold's id that no longer reads back |
| V | the same file, the check over the same case table, with LF and CRLF | a verdict refused or passed against the table |
| R | the same file, the refusal's lines | a refusal that misses a line, numbers it wrongly, or hides another fault |
| P | `test/package.test.mjs`, the installed check as a process | a check that does not read the home its environment names |

`npm run proof:diff` reports `proves` for all six: each fails by assertion at the base and passes at the head.

`npm run mutation:receipt`, one mutation at a time. Each receipt ran the target's whole count of tests, 5 of 5, or 1 of 1 for P.

| Id | What the mutation does | File | Anchor | Replacement | Result, and what went red |
|---|---|---|---|---|---|
| M1 | no escape of the home path | `substrate/home-path.mjs` | `` ${RegExp.escape(home)} `` | `` ${home} `` | killed: E, V: row N3, a home holding a `.`, where another character stands |
| M2 | a . before a name character no longer continues the name | `substrate/home-path.mjs` | `` (?!\\.?[ `` | `` (?![ `` | killed: E, V: N3, before a `.` that a letter follows |
| M3 | any character before the path will do | `substrate/home-path.mjs` | `` (?<![${NAMING}.~]) `` | nothing | killed: E, V: N4, after a letter |
| M4 | only a name character before the path bars it | `substrate/home-path.mjs` | `` [${NAMING}.~] `` | `` [${NAMING}] `` | killed: E, V: N4, after a `.` |
| M5 | ASCII letters and digits alone go on a name | `substrate/home-path.mjs` | `` '\\p{L}\\p{Nd}_\\-' `` | `` 'a-zA-Z0-9_\\-' `` | killed: E, V: N3, before a letter of another script |
| M6 | only the first path is replaced | `substrate/home-path.mjs` | `` 'gu' `` | `` 'u' `` | killed: E: N1, at the start of a line; W; I |
| M7 | a trailing / is kept | `substrate/home-path.mjs` | `` .replace(/\/+$/, '') `` | nothing | killed: E, V: N1, a home reported with a trailing `/` |
| M8 | a home that is no absolute path counts | `substrate/home-path.mjs` | `` if (!home.startsWith('/')) return text; `` | `` if (home === '') return text; `` | killed: E, V: N6, a home that is no absolute path |
| M9 | HOME alone is read, not the account's own | `substrate/home-path.mjs` | `` homedir() `` | `` (process.env.HOME ?? '') `` | killed: W, with `HOME` unset |
| M10 | the escalation comment as composed | `workflow/transitions.mjs` | `` return withoutHome(`Rigger escalates `` | `` return String(`Rigger escalates `` | killed: E, W |
| M11 | the status issue as composed | `workflow/status-issue.mjs` | `` return withoutHome(`${TITLE} `` | `` return String(`${TITLE} `` | killed: I, on the opened issue |
| M12 | the hold comment as composed | `workflow/status-issue.mjs` | `` => withoutHome(`Rigger closed `` | `` => String(`Rigger closed `` | killed: I, on the comment |
| M13 | the check names no line | `workflow/verdict-check.mjs` | `` withoutHome(line) !== line `` | `` false `` | killed: V, R |
| M14 | the check counts lines from 0 | `workflow/verdict-check.mjs` | `` line ${at + 1} names `` | `` line ${at} names `` | killed: R, on line 16 |
| M15 | the check passes over the home directory where the gate reads the verdict | `workflow/verdict-check.mjs` | `` withoutHome(line) !== line `` | `` read.marker === undefined && withoutHome(line) !== line `` | killed: V, R |
| M16 | the check as a process | `workflow/verdict-check.mjs` | `` withoutHome(line) !== line `` | `` false `` | killed: P |
| S1 | the escalation comment opens in other words | `workflow/transitions.mjs` | `` withoutHome(`Rigger escalates card `` | `` withoutHome(`Rigger hands card `` | survived |
| S2 | the status issue's record line is labelled otherwise | `workflow/status-issue.mjs` | `` `- Admission record: ${admission}` `` | `` `- Admission directory: ${admission}` `` | survived |
| S3 | the refusal is worded otherwise | `workflow/verdict-check.mjs` | `` names the home directory; write ~ in its place `` | `` holds the path of the home directory: write ~ there `` | survived |
| S4 | the refusal is worded otherwise, as a process | `workflow/verdict-check.mjs` | `` names the home directory; write ~ in its place `` | `` holds the path of the home directory: write ~ there `` | survived |

S1 to S4 keep every behaviour the two rows and these tests' titles name, and change only wording that neither fixes. E and W read the escalation comment (S1), I
reads the status issue (S2), R and V read the refusal (S3) and P reads it (S4).

## The runs

| Run | Exit | Tests | Pass | Fail |
|---|---|---|---|---|
| `npm test`, through the suite slot | 0 | 8472 | 8470 | 0, with 2 todo |
| `npm run test:host --` with `package`, `hold-close-verbs`, `escalation-directory-host`, `escalation-loop-host`, `escalation-once-host` and `once-host` | 0 | 132 | 132 | 0 |
| `npm test -- test/maker-no-pull-request.test.mjs test/hold-notice-loop.test.mjs`, `TMPDIR` under the home directory | 0 | 183 | 183 | 0 |
| the same two files, `TMPDIR` outside it | 0 | 183 | 183 | 0 |

With the change and before their expected lines moved, the first of those two-file runs failed on `Workspace:` and
`Admission record:`. The lines now go through `fromHome` in `test/home-path-cases.mjs`, which does not use the production rule.

## What a bare run did

The first draft of `test/home-path.test.mjs` gave L2 no fake reads, and it was run with a bare `node --test`. L2's read of a card's
acceptance history then reached the real `gh`, a read that wrote nothing on the forge. The suite's refusing `gh` would have failed that
run. The test now hands L2 the fake's reads.

## Limits

- Row N7's spellings pass: a symbolic link's other path, the account's name alone, and another account's home.
- A judge that skips the check, or posts after a refusal, still publishes the path. Rigger's return and routing comments quote what a
  judge or maker posted, unchanged.
- A combining mark is neither a letter nor a digit, so a path followed by one names the home directory, as the table's words have it.
- This change adds one: where `HOME` is unset and the account has no entry in the system's user database, Node's `homedir` throws, so
  the escalation or status issue is not posted. No test covers it.
- The rule holds on a host once Rigger is reinstalled there from a build that has it.
