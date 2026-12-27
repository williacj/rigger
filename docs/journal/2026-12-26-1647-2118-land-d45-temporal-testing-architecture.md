ABOUTME: Card #2118's journal: landing D45, its ARCHITECTURE.md deltas and the tdd skill's two additions
word for word, with the route, the checks run and the two points the card flags for the owner.

# Landing D45, the Temporal testing architecture

The card pins every changed line. This entry records how the head was checked against the pins, and
changes no meaning.

## Branch and route

- **Branch:** `rigger-2118`, which matches `rigger.config.mjs`'s topic rule `rigger-{number}`.
- **Base:** `origin/main` at `d35f8e46`.
- **Route:** the card is labelled `type:change` alone, so the `change` kind applies. The maker is
  `engineer` on provider `claude`, since no `maker:codex` label is set. The judges are `reviewer` and
  `architect`, each on provider `codex` for a `claude` maker.

## The pinned text, placed word for word

A script took the card's six `markdown` fenced blocks from `gh issue view 2118` and compared each with
the head. It then undid each edit and compared the result with the base `d35f8e46`.

```text
6.1 occurs 1
6.2 occurs 1
6.3 occurs 1
6.5a occurs 1
6.5b occurs 1
6.4 D45.md equals the pinned block: True
6.1 directly after the card workflow row: True
ARCHITECTURE.md with 6.1-6.3 undone equals base: True
tdd SKILL.md with 6.5 undone equals base: True
**Isolation.** unchanged: True
**Where host Temporal tests run.** unchanged: True
**Doubles.** unchanged: True
D45 heading in decisions-retired.md: False
```

The level-two heading search, `grep -rlE '^## D45( |$)' --include='*.md' .` outside `node_modules`,
had one hit: `docs/spec/decisions/D45.md`.

No form change was made to the pinned text. No check refused it.

## The instruction budget

At `1eb986bb`, CI's fast job failed `npm run budget:instructions` at 15353 live words against the
budget of 15300, from the two tdd-skill additions 6.5 pins. The card's acceptance note permits form-only
tightening under `.claude/skills/`. The nine tightenings below free 54 words, all in
`.claude/skills/tdd/SKILL.md`. `npm run budget:instructions` then reports 15299 live words.

None of them removes a rule or changes a rule's meaning. Each drops words that repeat what its passage already says,
or joins two sentences. The 6.5 additions are byte-equal to the card's blocks. With
the 6.5 additions and these nine undone, the file equals its text at the base `d35f8e46`.

1. `.claude/skills/tdd/SKILL.md`, 1 word freed.

   Base:

   ```markdown
   `AGENTS.md`'s "When you write code" section requires this loop. This skill is how to run it.
   ```

   Head:

   ```markdown
   `AGENTS.md`'s "When you write code" requires this loop; this skill says how to run it.
   ```

2. `.claude/skills/tdd/SKILL.md`, 1 word freed.

   Base:

   ```markdown
   Write one failing test for the next smallest piece of behaviour, and run it. Watch it
   fail, and read the failure.
   ```

   Head:

   ```markdown
   Write one failing test for the next smallest piece of behaviour, run it, watch it
   fail, and read the failure.
   ```

3. `.claude/skills/tdd/SKILL.md`, 4 words freed.

   Base:

   ```markdown
   A test that has never failed has proved nothing — it may be
   asserting on the wrong thing, or on nothing.
   ```

   Head:

   ```markdown
   A test that has never failed has proved nothing: it may assert
   the wrong thing, or nothing.
   ```

4. `.claude/skills/tdd/SKILL.md`, 5 words freed.

   Base:

   ```markdown
   A
   syntax error, a broken fixture, a missing dependency or an unrelated failure is not red: it is a
   test you have not managed to run yet. Clear it, then get the failure you meant.
   ```

   Head:

   ```markdown
   A
   syntax error, a broken fixture, a missing dependency or an unrelated failure is not red but a test
   not yet run. Clear it, then get the failure you meant.
   ```

5. `.claude/skills/tdd/SKILL.md`, 6 words freed.

   Base:

   ```markdown
   pass. Minimal is not a style note: anything beyond what the test demands is code no test asked
   for.
   ```

   Head:

   ```markdown
   pass. Anything beyond what the test demands is code no test asked for.
   ```

6. `.claude/skills/tdd/SKILL.md`, 16 words freed.

   Base:

   ```markdown
   Then the next test, and one slice at a time: finish red, green and refactor for one behaviour
   before writing the next test. Never batch the tests and then batch the implementation —
   test-first means one test ahead of the code, not the whole suite ahead of it. Small steps, often:
   the loop's value is the failure you saw, and a large step throws it away.
   ```

   Head:

   ```markdown
   Then the next test: finish red, green and refactor for one behaviour before writing the next.
   Never batch the tests and then the implementation — test-first means one test ahead of the code.
   Small steps: the loop's value is the failure you saw, and a large step throws it away.
   ```

7. `.claude/skills/tdd/SKILL.md`, 2 words freed.

   Base:

   ```markdown
   Read as a result
     it says the test does not discriminate, which is the opposite of the truth, invented.
   ```

   Head:

   ```markdown
   Read as a result
     it says the test does not discriminate: the opposite of the truth, invented.
   ```

8. `.claude/skills/tdd/SKILL.md`, 13 words freed.

   Base:

   ```markdown
   `node --check` is a cheap pre-filter and not this check — a mutant that parses and loads
      can still hang or end the test process another way, and the runner then books the whole file
      as one failing test, named after the file with no assertion under it. That is the same output
      a discriminating red has, so the count is what tells them apart.
   ```

   Head:

   ```markdown
   `node --check` is a cheap pre-filter, not this check: a mutant that parses and loads can
      still hang or end the test process, and the runner then books the whole file as one failing
      test named after the file. A discriminating red gives the same output, so the count tells them
      apart.
   ```

9. `.claude/skills/tdd/SKILL.md`, 6 words freed.

   Base:

   ```markdown
   A pass or fail count is the weakest signal there is, because both failures above
      produce a plausible one, and reading the messages is what tells *redded for the right reason*
      from *redded at all*.
   ```

   Head:

   ```markdown
   A pass or fail count is the weakest signal, because both failures above produce a
      plausible one; the messages tell *redded for the right reason* from *redded at all*.
   ```

## Checks

Run through the suite slot on the tree this entry is committed with, after the tightenings:

| Command | Exit | Result |
|---|---|---|
| `npm test` | 0 | 9808 tests, 9806 pass, 0 fail, 0 cancelled, 0 skipped |
| `npm run budget:instructions` | 0 | 15299 live words, against a budget of 15300 |
| `npm run lint:spec-style` | 0 | 0 findings |
| `npm run check:references` | 0 | 0 pointers missing |
| `npm run check:ids` | 0 | 0 findings |
| `npm run matrix:check` | 0 | 127 of 582 requirements have no test |

`npm run preflight -- 2118`'s result is in the pull request's body. After every check, `git status
--short` showed only this card's changes, so no derived file needed regenerating.

## The template copies

`test/init.test.mjs`, a host-tier file, requires `.claude/skills/tdd/SKILL.md` to equal
`templates/claude/skills/tdd/SKILL.md` byte for byte. Run alone with `sh test/suite.sh --host
test/init.test.mjs` at `1eb986bb`, it exited 1: 134 tests, 132 pass, 2 fail. The two were "this
repository holds exactly what init produces for it, and nothing else" and "a file under .claude that
this repository does not hold is nobody's asset". Each named `.claude/skills/tdd/SKILL.md` as "not what
`init` would write here".

The card's "The template copies" then added `templates/claude/skills/` to "Lands in". At the base
`d35f8e46` the two tdd copies were byte-equal (`cmp` on `git show` of each). The tightenings touch only
the tdd skill, so only that copy changes. It now holds the 6.5 additions and the nine tightenings
above, and `cmp` reports it byte-equal to `.claude/skills/tdd/SKILL.md`. With it,
`npm test -- --host test/init.test.mjs` exited 0: 134 tests, 134 pass, 0 fail.

## For the owner at merge

The card flags two points, which the ratified text keeps as it stands:

1. `D45` rule 3.5 runs to about 45 words, past spec-style rule 2's ceiling of 40. `npm run
   lint:spec-style` does not catch it.
2. The "Deferred" row "A shared execution carries a scenario key that a step can compare" names no
   signal `report` shows and no event the owner sees, which `docs/spec/decisions.md`'s preamble asks
   of a trigger.
