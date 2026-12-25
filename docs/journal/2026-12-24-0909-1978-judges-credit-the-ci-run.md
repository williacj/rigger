ABOUTME: Card 1978: judges credit CI's full deterministic run at the head. How the text was checked against the card, and the runs.

# Judges credit CI's full deterministic run

Owner ruling PV-U101 on #1542 makes this permanent for judges. The change is commit `ee306759`, on `main` at `2e6e0db6`. It was built
against acceptance digest `d74c5872d786aa670e36b37ea1ae53e79456880181978e8fb985779c0eefaf01`, 15 items.

## The text against the card

A script took the three quoted blocks from the card's body and wrote them into the files. A second script read the committed files. It
took each skill copy at the merge base, replaced step 4 and line 6 with the card's blocks, applied the eight edits the card's table
lists, and compared the result with the commit, with every run of white space read as one space. Each replaced text had to occur exactly
once. It compared the Codex judge prompt byte for byte.

```text
.claude/skills/code-review/SKILL.md step 4 once: True | line 6 once: True | base + listed edits == head: True
templates/claude/skills/code-review/SKILL.md step 4 once: True | line 6 once: True | base + listed edits == head: True
tools/coordinator/codex-judge-prompt.md base + the one sentence == head, byte for byte: True
```

`diff` of the two skill copies prints nothing.

## No sentence left that asks for a full run CI already passed

Both copies are the same file. It was read whole, and searched with
`grep -niE 'suite|npm test|independent|credit|exception|yourself|unrun' .claude/skills/code-review/SKILL.md`:

| Lines | What they are |
|---|---|
| 47 | step 4: a check neither the judge nor CI ran earns no credit without an owner exception |
| 50 to 54 | step 4: crediting CI's run, and when the judge runs the suite itself |
| 115 | the test-first lens, on independent oracles |
| 144 | the mutation lens, on missing guards |
| 230 | line 6 of "What you return" |

None asks a judge to repeat a run CI passed, and none contradicts step 4.

## The instruction budget has no room left

`npm run budget:instructions` exits 0 at `ee306759`:

```text
 15300  live words, against a budget of 15300
```

At `2e6e0db6` it counted 15,264. The next change that adds a word to a live instruction file must cut one.

## Host-tier run

`npm run test:host -- test/coordinator-launchers.test.mjs test/init.test.mjs`, run at `ee306759` through the suite slot, exited 0. The
one-minute load was 21.64 as it ended.

```text
ℹ tests 298
ℹ suites 0
ℹ pass 298
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

At that commit `git rev-parse` gives these trees. The commit that adds this entry changes none of them.

| Tree | Object |
|---|---|
| `test/` | `c38a7f3b492ed84d9a77cd4b7edea6abc02b189f` |
| `tools/` | `5662a8f326a6b78723cfdf6dd2069a2c1e19b021` |
| `templates/` | `e56946d1f8146ed966781e076d8db511026d49ae` |

No test was added or changed, so there is no mutation or proof claim. The full deterministic run at the head is CI's `fast` job.
