ABOUTME: Card 1990: Rigger writes `~` for the home directory in its escalations and status issues, and a judge's check refuses it. The placement, the ids, the runs and the limits.

# `~` for the home directory

Built on `main` at `410989a1`, against acceptance digest
`d4dca51b0d79ae7006afc8c4723f5b4b67c5f5570e56a57b635d2633ca7f2ebe`, 11 items. Every run below is at `ee33d69e`, except where it says
otherwise. This entry's commit changes no code and no test.

## The change

`naming` in `src/substrate/home-path.mjs` is the one definition of a match. `escalationComment`, `holdBody` and `holdComment` pass
what they composed through `withoutHome`, which replaces each match. `checkVerdict` refuses each line `linesNamingHome` gives, which
finds the same matches in the whole text. The event record keeps the path as it was.

P1 is `R-SAFE-13` and P2 is `R-LOOP-49`. `R-SAFE-12` was skipped on purpose: it is free in the register, but #1899 holds it for the
Temporal data rule, and `docs/proposals/temporal-rows.md` and two test files on `main` already cite it as that. The coordinator
confirmed both ids.

## Round 1

This round was ruled against the card's first acceptance, digest
`c2d87271c312a50787bfba715227c794a4d15edfcea143cdb2d6bb2808eb4fcf`. Both judges found that the check could pass a path the posts
replaced, and that the two retargeted tests failed under a `HOME` ending in `/`. The reviewer also found that a failed home lookup lost
the posts. Each fix began from a test that failed at `be7e8ce8`:

| Finding | What failed first | The fix |
|---|---|---|
| the check matched line by line, so it passed a home whose name holds a line break | V on that case, R on its line numbers, and P with such a directory, which printed `readable`; round 2 took these cases out | the check matches the whole text by the posts' own pattern, and names every line a match covers |
| `homedir` throwing stopped the escalation, the status issue, the hold comment and the check | L, whose escalation comment was refused with the lookup's error | a failed lookup names no directory, as row N6 has it for a home that names no path |
| `fromHome` in `test/home-path-cases.mjs` built its prefix from an untrimmed home | N1 of `test/maker-no-pull-request.test.mjs` and the first status issue test of `test/hold-notice-loop.test.mjs`, with `HOME` ending in `/` | the helper drops a trailing `/`, and names nothing for a home of `/` |

`grep -rn "fromHome\|homedir" test --include='*.mjs'` finds two callers of the helper: `shownWorkspace` in the first of those files, which
every `Workspace:` expectation there uses, and the `Admission record:` line in the second. No other caller shares it.

The check and the posts read the home directory through one function and match by one pattern over the whole text.

## Round 2

Both judges found that where two paths overlap, only the first is replaced and the refusal leaves out a line. The architect also found
that where the home directory's path holds a `~`, a replacement can form that path again. The PM narrowed the card instead: paths are
read from left to right without overlap, and a home directory whose path holds a line break or a `~` is outside both rows.

The source did not change, since `replace` and `matchAll` already read from left to right without overlap. Three things in the tests did:

- The case table gained the overlapping paths the card names, `/x /x /x` with `/x /x` as the home directory.
- The tests that used a home directory whose name holds a line break are gone. `linesNamingHome` still names every line a match covers,
  and no test claims it.
- L made its failure with a double that named no source. It now meets a real failure, a `HOME` of 5,001 characters, more than Node
  takes. The error is Node's own, printed by this command on Node 26.15.1 on macOS:

```text
$ HOME="/$(printf 'a%.0s' $(seq 1 5000))" node -e 'try { os.homedir() } catch (e) { console.log(e.code, "|", e.message) }'
ERR_SYSTEM_ERROR | A system error occurred: uv_os_homedir returned ENOBUFS (no buffer space available)
```

## Round 3

Both judges found one input: a `HOME` of an absolute directory followed by 5,000 `/`. Node's lookup fails for it, so the posts keep that
directory's path and the check passes it. The architect also found that the retargeted lines of the two test files throw there. The PM
narrowed the card instead: the home directory is what `os.homedir()` answers, nothing else defines it, and a lookup that fails names
nothing (row N6).

The source did not change. The two requirement files hold the card's new text, and the case table gained "N6, a home the lookup fails
for": `HOME` is `/Users/a` followed by 5,000 `/`, and `see /Users/a/x` stays as it is. M22 falls back to `HOME` where the lookup fails,
and that case kills it in E and in V.

## The tests

| Name | Test | The defect it catches |
|---|---|---|
| E | `test/home-path.test.mjs`, the escalation comment over the case table | a path left in the comment, or a text changed that names no home |
| W | the same file, the escalated card's workspace | a `Workspace:` line that keeps the path, with `HOME` set or unset |
| I | the same file, the status issue and the comment on one | a path left in either, or a hold's id that no longer reads back |
| V | the same file, the check over the same case table, with LF and CRLF | a verdict refused or passed against the table |
| R | the same file, the refusal's lines | a refusal that misses a line, numbers it wrongly, or hides another fault |
| L | the same file, with a `HOME` that makes `homedir` throw | a failed lookup that loses a post or the check's answer |
| P | `test/package.test.mjs`, the installed check as a process | a check that does not read the home its environment names |

`npm run proof:diff` reports `proves` for E, W, I, V, R and P: each fails by assertion at the base and passes at the head. L passes at the
base, which looks up no home directory. It guards against what this change could lose, and M21 shows that it catches it.

`npm run mutation:receipt`, one mutation at a time. Each receipt ran the target's whole count of tests, 6 of 6, or 1 of 1 for P.
M17 to M19 changed how a path that spans lines is read, and went with those cases.

| Id | What the mutation does | File | Anchor | Replacement | Result, and what went red |
|---|---|---|---|---|---|
| M1 | no escape of the home path | `substrate/home-path.mjs` | `` ${RegExp.escape(home)} `` | `` ${home} `` | killed: E, V: N3, a home holding a `.`, where another character stands |
| M2 | a . before a name character no longer continues the name | `substrate/home-path.mjs` | `` (?!\\.?[ `` | `` (?![ `` | killed: E, V: N3, before a `.` that a letter follows |
| M3 | any character before the path will do | `substrate/home-path.mjs` | `` (?<![${NAMING}.~]) `` | nothing | killed: E, V: N4, after a letter |
| M4 | only a name character before the path bars it | `substrate/home-path.mjs` | `` [${NAMING}.~] `` | `` [${NAMING}] `` | killed: E, V: N4, after a `.` |
| M5 | ASCII letters and digits alone go on a name | `substrate/home-path.mjs` | `` '\\p{L}\\p{Nd}_\\-' `` | `` 'a-zA-Z0-9_\\-' `` | killed: E, V: N3, before a letter of another script |
| M6 | only the first path is replaced | `substrate/home-path.mjs` | `` 'gu' `` | `` 'u' `` | killed: E: N1, at the start of a line; W; I. V and R end in a `TypeError`, since `matchAll` takes only a global pattern |
| M7 | a trailing / is kept | `substrate/home-path.mjs` | `` .replace(/\/+$/, '') `` | nothing | killed: E, V: N1, a home reported with a trailing `/` |
| M8 | a home that is no absolute path counts | `substrate/home-path.mjs` | `` home.startsWith('/') ? `` | `` home !== '' ? `` | killed: E, V: N6, a home that is no absolute path |
| M9 | HOME alone is read, not the account's own | `substrate/home-path.mjs` | `` return homedir(); `` | `` return process.env.HOME ?? ''; `` | killed: E, V: N6, a home the lookup fails for; W, with `HOME` unset |
| M10 | the escalation comment as composed | `workflow/transitions.mjs` | `` return withoutHome(`Rigger escalates `` | `` return String(`Rigger escalates `` | killed: E, W |
| M11 | the status issue as composed | `workflow/status-issue.mjs` | `` return withoutHome(`${TITLE} `` | `` return String(`${TITLE} `` | killed: I, on the opened issue |
| M12 | the hold comment as composed | `workflow/status-issue.mjs` | `` => withoutHome(`Rigger closed `` | `` => String(`Rigger closed `` | killed: I, on the comment |
| M13 | the check names no line | `workflow/verdict-check.mjs` | `` of linesNamingHome(body) `` | `` of [] `` | killed: V, R |
| M14 | the check counts lines from 0 | `substrate/home-path.mjs` | `` return path.split('\n').map((part, below) => first + below); `` | `` return path.split('\n').map((part, below) => first + below - 1); `` | killed: R, on line 16 |
| M15 | the check passes over the home directory where the gate reads the verdict | `workflow/verdict-check.mjs` | `` of linesNamingHome(body) `` | `` of read.marker === undefined ? linesNamingHome(body) : [] `` | killed: V, R |
| M16 | the check as a process | `workflow/verdict-check.mjs` | `` of linesNamingHome(body) `` | `` of [] `` | killed: P |
| M20 | a line is named once for each path on it | `substrate/home-path.mjs` | `` return [...new Set(lines)]; `` | `` return lines; `` | killed: R |
| M21 | a failed home lookup is thrown | `substrate/home-path.mjs` | ``     return ''; `` | ``     return homedir(); `` | killed: E, L: the escalation comment is refused with the lookup's error; V: the check ends in it |
| M22 | a failed home lookup falls back to `HOME` | `substrate/home-path.mjs` | ``     return ''; `` | ``     return process.env.HOME ?? ''; `` | killed: E, V: N6, a home the lookup fails for |
| S1 | the escalation comment opens in other words | `workflow/transitions.mjs` | `` withoutHome(`Rigger escalates card `` | `` withoutHome(`Rigger hands card `` | survived |
| S2 | the status issue's record line is labelled otherwise | `workflow/status-issue.mjs` | `` `- Admission record: ${admission}` `` | `` `- Admission directory: ${admission}` `` | survived |
| S3 | the refusal is worded otherwise | `workflow/verdict-check.mjs` | `` names the home directory; write ~ in its place `` | `` holds the path of the home directory: write ~ there `` | survived |
| S4 | the refusal is worded otherwise, as a process | `workflow/verdict-check.mjs` | `` names the home directory; write ~ in its place `` | `` holds the path of the home directory: write ~ there `` | survived |

S1 to S4 keep every behaviour the two rows and these tests' titles name, and change only wording that neither fixes. E, W and L read the
escalation comment (S1), I and L read the status issue (S2), R and V read the refusal (S3) and P reads it (S4).

## The runs

| Run | Exit | Tests | Pass | Fail |
|---|---|---|---|---|
| `npm test`, whole, at `d2fd0f60`, before round 1 | 0 | 8472 | 8470 | 0, with 2 todo |
| `npm test`, whole, by the push hook at `73ece50d`, before round 2 | 0 | 8473 | 8471 | 0, with 2 todo |
| `npm test`, whole, by the push hook at `d3cc6993`, before round 3 | 0 | 8473 | 8471 | 0, with 2 todo |
| the commit hook's run of the deterministic files `ee33d69e` touches | 0 | 189 | 189 | 0 |
| `npm run test:host --` with `package`, `hold-close-verbs`, `escalation-directory-host`, `escalation-loop-host`, `escalation-once-host` and `once-host` | 0 | 132 | 132 | 0 |

The whole deterministic suite at the head is the `fast` job's run.

## The two files in two layouts

Item 8 asks for `test/maker-no-pull-request.test.mjs` and `test/hold-notice-loop.test.mjs` to pass with the temporary directory under the
home directory and outside it. `$TMPDIR` is first set to its own physical path, `TMPDIR="$(cd "$TMPDIR" && pwd -P)"`. `HOME` alone then
differs:

| Layout | How `HOME` and `TMPDIR` were set | Exit | Tests | Pass | Fail |
|---|---|---|---|---|---|
| under the home directory | `HOME="$(dirname "$TMPDIR")" npm test -- test/maker-no-pull-request.test.mjs test/hold-notice-loop.test.mjs`, so `TMPDIR` is a directory in `HOME` | 0 | 183 | 183 | 0 |
| outside the home directory | the same command with the account's own `HOME`, which does not hold `TMPDIR` | 0 | 183 | 183 | 0 |

Only the first layout shows that the replacement happens. `npm run mutation:receipt`, run in each layout, took the replacement out:

| Mutation | Test file | Under the home directory | Outside it |
|---|---|---|---|
| M10, the escalation comment as composed | `test/maker-no-pull-request.test.mjs` | killed, 22 of 98 red | survived, 98 of 98 pass |
| M11, the status issue as composed | `test/hold-notice-loop.test.mjs` | killed, 1 of 85 red | survived, 85 of 85 pass |

The expected lines take the home directory from `os.homedir()` and go through `fromHome` in `test/home-path-cases.mjs`, which does not use
the production rule. Before they did, the first layout failed on `Workspace:` and `Admission record:`.

## What a bare run did

The first draft of `test/home-path.test.mjs` gave L2 no fake reads, and it was run with a bare `node --test`. L2's read of a card's
acceptance history then reached the real `gh`, a read that wrote nothing on the forge. The suite's refusing `gh` would have failed that
run. The test now hands L2 the fake's reads.

## Limits

- Row N7's spellings pass: a symbolic link's other path, the account's name alone, and another account's home.
- The rule knows one home directory, the one `os.homedir()` answers. In the three cases below a post may still show the path, and the check
  may pass it or leave a line out of its refusal.
  - The lookup fails or answers nothing. The path stays as written, whatever `HOME` holds. On macOS with Node 26.15.1 the lookup answered
    a `HOME` of 1,023 bytes and failed for one of 1,024, trailing `/` counted.
  - `HOME` names a directory other than the account's own. The account's own path stays as written (row N8).
  - The home directory's path holds a line break or a `~`.
- A judge that skips the check, or posts after a refusal, still publishes the path. Rigger's return and routing comments quote what a
  judge or maker posted, unchanged.
- A combining mark is neither a letter nor a digit, so a path followed by one names the home directory, as the table's words have it.
- The rule holds on a host once Rigger is reinstalled there from a build that has it.
