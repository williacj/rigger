ABOUTME: Records card #1934's repair of the installed-plan host tests: the shipped-script list gains the verdict check, and the whole test file's result at the code commit.

# The installed-plan tests name the verdict check among the shipped scripts

#1800 made the package ship `scripts/verdict-check.mjs`. `SHIPPED_SCRIPTS` in
`test/in-process-fixtures-host.test.mjs` now lists it after `scripts/gate-check.mjs`, the order
`package.json`'s `files` has it, and the comment above the list names #1800 beside #1342. The list
stays written out in the test file, so the check stays independent of `package.json`.

## The assertion discriminates both directions

These ran on macOS 27.2.1, Node v26.13.0, at commit `cfb4353038810e67b58d698183037524c9c408e5`.
Each is a `npm run mutation:receipt` over `package.json`, with
`--test test/in-process-fixtures-host.test.mjs --test-name-pattern '^installed plan serializes'`.

- `files` lacks a listed script: `"scripts/verdict-check.mjs",` replaced by nothing. Status
  `killed`. Unmutated and restored runs passed both tests. The mutant failed both, each on the
  `files` assertion, with `- 'scripts/verdict-check.mjs'` in the diff.
- `files` names an unlisted script: `"scripts/record-commit.mjs",` replaced by
  `"scripts/record-commit.mjs", "scripts/preflight.mjs",`. Status `killed`. Unmutated and
  restored runs passed both tests. The mutant failed both on the same assertion, with
  `+ 'scripts/preflight.mjs'` in the diff.

## The whole test file at the code commit

The card warned that nothing after the `files` assertion had run with the verdict check in the
package. The whole file passes, so no second fault waits there.

This ran at commit `cfb4353038810e67b58d698183037524c9c408e5` on macOS 27.2.1, Node v26.13.0 and
npm 11.20.0. Later commits on the branch change only this entry.

`npm run test:host -- test/in-process-fixtures-host.test.mjs` exited 0:

```
ℹ tests 22
ℹ suites 0
ℹ pass 22
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```
