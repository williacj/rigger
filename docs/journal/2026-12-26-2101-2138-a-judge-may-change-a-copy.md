ABOUTME: Card 2138: a judge's instruction and the review skill both say a check needing changed code
runs in a disposable copy. The route, the added test's defect and receipts, and the runs.

# A judge may change code in a disposable copy

The instruction Rigger gives a judge named two directories and let it change code in neither, so some
judges skipped the check that a test fails without its behaviour. It now names a copy, and the
`code-review` skill says the ban on editing `head` does not excuse the check.

The work was built by hand on branch `rigger-2138`, from `main` at `060e67d6`, against acceptance digest
`09acb02a6451b42fe820ae456654d50c2761a7565cb758e39a982f4aa31436ca`, 7 items. Its route: kind `change`, a
Claude maker, so Codex judges it as `reviewer` and as `architect`.

## The added test

`test/judge-answer.test.mjs`, "each judge is told to change code only in a disposable copy of the head,
and still never to edit the head directory". The defect it catches, which no other test in its file does:
a judge's instruction that never says where changed code may go.

- **Red first.** Before the line was added, 158 of the file's 159 tests passed, and this one failed on
  the assertion that the instruction holds the line. With the line, all 159 passed.
- **`proof:diff`** at `a5931a62`, against base `060e67d6`: it fails at the base and passes at the head.

Each receipt is `npm run mutation:receipt` at `a5931a62`, over `src/workflow/judges.mjs`, running this test.
Each anchor occurred once.

| Receipt | Mutation | Result |
|---|---|---|
| K1 | the new line removed | killed, on the line's assertion for `reviewer` |
| K2 | ", and never edit it" removed from the `head` line | killed, on that sentence's assertion for `reviewer` |
| K3 | the new line given to `reviewer` alone | killed, on the line's assertion for `engineer` |
| V1 | the instruction opens "Rigger started this session" in place of "dispatched" | survived |

V1 changes a fact the test reads and nothing named fixes: the opening words of the same instruction. The
card fixes the two sentences the test compares word for word.

## The forced change

`test/maker-git.test.mjs` records a judge's whole instruction. With the code changed and that record as it
was, "a judge L3 starts reaches the agent with the merge base prompt, environment and timeout" failed,
and its difference was the new line alone. The record gains that line, and no other existing test line changes.

## The texts

- `src/workflow/judges.mjs` differs from the base by the one added line.
- The skill's "Proof declarations" bullet is the card's text, line breaks included. Nothing else in the
  file differs, and `cmp` finds its copy under `templates/claude/` identical.
- `npm run budget:instructions` exits 0 and counts 15,297 live words, against 15,299 at the base and a
  budget of 15,300.

## What nobody ran

No judge was dispatched with the new instruction, so no run shows one making a copy because of it.

## The runs

- `npm test -- <file>` with the change: `test/judge-answer.test.mjs` 159 passed, `test/maker-git.test.mjs`
  34 passed and `test/network-boundary.test.mjs` 15 passed, with 0 failed in each.
- The commit hook at `a5931a62` ran the deterministic test files the change touches: 7,104 tests, 7,102
  passed, 0 failed, and 2 marked todo, which are `test/loop-world.mjs`'s expected teardown cases.
- `main` at `439e5976` was then merged. Of this card's files it changed the generated matrix, which was rebuilt,
  and lines of `test/maker-git.test.mjs` other than the record. Against it, that file still differs by the
  record's one line. It changed no instruction file and neither file the receipts used, so those stand.
  The merge hook ran the test files the merge touches: 8495 tests, 8493 passed, 0 failed, 2 marked todo.
