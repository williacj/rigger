ABOUTME: Card 1820: the commit and merge hooks run only the tests a change touches, for good. How the text was checked, and the runs.

# The commit and merge hooks keep running only the tests a change touches

Owner ruling PV-U124, item C, on #1542 makes the selection permanent. `D46` proposes the rule, and it needs the owner's marker. The
work was built by hand on branch `rigger-1820`, from `main` at `bf674e1f`, against acceptance digest
`1d44d30bd33e6603bd1453f3cc792be0be0e3685efdfe9696ffa6266d671764c`, 10 items. Its route: kind `change`, a Claude maker, so Codex
judges it as reviewer and as architect.

Documents and comments change, and no hook changes behaviour. Every line changed under `.githooks/` and `test/` is a comment.

## A live skill cannot change without its template

An earlier version of the card changed `.claude/skills/tdd/SKILL.md` and left the copy under `templates/` alone. With it applied,
`npm run test:host -- test/init.test.mjs` exited 1, with 132 of 134 passing:

```text
`.claude/skills/tdd/SKILL.md` is not what `init` would write here. Templates are the source and these are the fork, so the two move together or not at all.
```

That file is in the host tier, so CI's `fast` job would have stayed green, and `main` would have gone red after the merge. The PM
revised the card, and both copies now change.

## The runs

The code commit is `8ef1f7f1b31f5143a13e7233d9fd83649b316bcc`. It changes files under `.githooks/`, so its commit hook ran the whole
deterministic tier: 9808 tests, 9806 passing, none failing, and 2 marked `todo`.

`npm run test:host -- test/suite-record.test.mjs test/init.test.mjs`, run at that commit through the suite slot, exited 0:

```text
ℹ tests 176
ℹ suites 0
ℹ pass 176
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Every later commit on the branch changes files under `docs/` alone.

These exited 0 as well: `budget:instructions`, `check:headers`, `check:words`, `check:paths`, `check:references`, `check:ids`,
`lint:spec-style` and `matrix:check`. The live instructions hold 15,299 of 15,300 words.

No test was added or changed but for one comment, so there is no mutation or proof claim.
