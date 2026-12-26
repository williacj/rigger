ABOUTME: Card 2101: when a test failure that is not the card's stops blocking it. How the text was checked against the card, and the runs.

# A test failure that is not the card's can stop blocking it

Owner rulings PV-U119 and PV-U120 on #1542 approve the rule and the one new grant, `Bash(gh issue list:*)`. The work was built by
hand on branch `rigger-2101`, from `main` at `3bceff54`, against acceptance digest
`5f86d736538a31c299348b1992613606754313a23c531eeaf9f3e76a735baa68`, 6 items. Its route: kind `change`, a Claude maker, so Codex judges it as
reviewer and as architect.

## The text against the card

The `diff` block was taken out of the card's body and compared with the change. With `card.md` holding the body, this prints nothing:

```sh
awk '/^```diff/{f=1;next}/^```/{f=0}f' card.md > card.diff
git diff 3bceff54 -- .claude templates/claude/agents test | grep -v '^index ' | diff - card.diff
```

`diff` also printed nothing between each of the three files and its copy under `templates/claude/`:
`skills/code-review/SKILL.md`, `skills/acceptance/SKILL.md` and `settings.json`.

## No other instruction contradicts it

`git grep -nIiE '(test|suite|run)[^.]{0,60}fail|fail[^.]{0,60}(test|suite)|rerun|re-run'` was run over `.claude`, `templates/claude/agents`,
`templates/claude/skills`, `docs/guide.md` and `tools/coordinator/codex-judge-prompt.md`. Its hits outside the new text concern test-first
work, mutation claims, test fault searches and a maker's own commands. None tells a judge how to rule on a failing test.

## The instruction budget

`npm run budget:instructions` exits 0:

```text
 15299  live words, against a budget of 15300
```

## The runs

`npm run test:host -- test/init.test.mjs` ran four times through the suite slot.

| State | Exit | Tests | Pass | Fail |
|---|---|---|---|---|
| the unchanged test over the base | 0 | 134 | 134 | 0 |
| the unchanged test over the change | 1 | 134 | 133 | 1 |
| the test's new line alone, over the base | 1 | 134 | 133 | 1 |
| the whole change | 0 | 134 | 134 | 0 |

Each failure was "Rigger settings allow the measured maker edit and judge comment, and no other additions". With the
new line over the base, its assertion showed `Bash(gh issue list:*)` expected and absent. The unchanged test passes at the base and fails
under the change, so `D33` rule 3.3 permits the line. The run of the whole change read these objects, which the commit holds:

| Path | Object |
|---|---|
| `.claude` | `055d48e4dbe80d0da5d102683fe983494888f9ae` |
| `templates` | `21161b2c9c3f50a1613684f04714def91f13b492` |
| `test` | `a6f3090778e02be926e28e53f1e9f8fbdd1a2ee4` |

No test was added, so there is no mutation or proof claim. No test can show how a judge follows a prompt. The live Claude tests, which
read the template's settings in real sessions, were not run: `test/provider-claude-live.test.mjs` and `test/judge-head-live.test.mjs`.
