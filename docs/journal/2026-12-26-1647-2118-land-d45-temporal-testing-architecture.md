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

## Checks

Run at this entry's commit, in the card's worktree:

| Command | Exit | Last line |
|---|---|---|
| `npm run lint:spec-style` | 0 | 0 findings, against the rules .claude/skills/spec-style/SKILL.md states |
| `npm run check:references` | 0 | 0 pointers, across the documents doc-references.json names |
| `npm run check:ids` | 0 | 0 findings, across the ids docs/spec allocates |
| `npm run matrix:check` | 0 | 127 of 582 requirements have no test. |

`npm test` and `npm run preflight -- 2118` results are in the pull request's body. After every
check, `git status --short` showed only this card's three document changes, so no derived file needed
regenerating.

## For the owner at merge

The card flags two points, which the ratified text keeps as it stands:

1. `D45` rule 3.5 runs to about 45 words, past spec-style rule 2's ceiling of 40. `npm run
   lint:spec-style` does not catch it.
2. The "Deferred" row "A shared execution carries a scenario key that a step can compare" names no
   signal `report` shows and no event the owner sees, which `docs/spec/decisions.md`'s preamble asks
   of a trigger.
