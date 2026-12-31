ABOUTME: Records how #1357 made four source checks in the gate and verdict tests read structure, and the evidence that each still refuses its faults.

# Four source checks judge names, not spelling

**Branch and route.** Branch `rigger-1357`, pull request #1359. Kind `change`, built by hand by
`engineer` on `claude`. `rigger.config.mjs` routes the judges to `codex`. The acceptance has 12 items,
digest `c88cb00b42d608a106c05afe7a8cef7861f9c1a2729f12f4d3d45dd8a54accac`.

## What was learned

**A list of call shapes is weaker than the text search it replaces.** The first attempt refused
`Date.now()` and `process.env`, and let `const clock = Date` and `p.env.NAME` through. The checks now
refuse the name wherever code uses it: a clock's and `require`'s as any identifier, member, destructured
key or import, and `env` as a member, a destructured key or an import. A string that is not itself such a name is
accepted, so a name held in one and used later is not covered. The card says so.

**The branch was red once merged with `main`.** `main` now has every test file import
`test/gh-guard.mjs`, and this branch's own file did not. The merge commit adds that line. Until then
`every test/*.test.mjs file's imports reach the guard` was the one failure.

## The red run

With `main` merged, the new cases ran against the branch's old clock and environment checks:
`npm test -- '--test-name-pattern=clock check|environment check' test/source-structure.test.mjs`
reported 35 tests, 17 passes and 18 failures. Sixteen were cases, each a form the old check accepted,
and two were the tests holding them:

- **Clock:** `Date()`, `performance.timeOrigin`, `new globalThis.Date()`, `const clock = Date`,
  `const { now } = Date`, `Date.now passed uncalled` and `a quoted destructured key`.
- **Environment:** ``process[`env`].NAME``, `globalThis.process.env.NAME`,
  `const p = process; p.env.NAME`, `destructured from globalThis.process`,
  `assigned from globalThis.process`, `imported from process`, `imported by a quoted name`,
  `read from a namespace import of node:process` and
  `destructured from a default import of node:process`.

With the new checks, `npm test --` over `source-structure`, `gate`, `gate-check`, `verdict-surface` and
`gh-guard-reach` passed 167 of 167. The import and gate-import cases saw no such red here, and rest on
the receipts below.

## The harmless edits, on the live source

A throwaway script made each edit of the card's "The problem" to the live file and called the check the
live test calls. Each one accepted it: the `next-action.mjs` import with its two names swapped, the
`readMarkers` import over several lines, a comment holding `Date` and `performance`, and `given` renamed
`env` in all 26 places.

## The breaks the tests must catch

Each is one `npm run mutation:receipt` run of `test/source-structure.test.mjs` at the commit it names.
Quoted are the receipt's fields, each failed case with its assertion, and the diff's changed lines. The
tests those cases sit in also failed and are left out. A pattern of `import check` runs the gate import
cases too, because both call `importBindings`.

**Import bindings, break 1: only the one-line spelling in the listed order is accepted**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 33
"mutant.fileVerdicts": []
"restoration.status": ""
failed: names in another order | AssertionError: false !== true
failed: several lines | AssertionError: false !== true
failed: other spacing | AssertionError: false !== true
failed: comments between tokens | AssertionError: false !== true
failed: several lines | AssertionError: false !== true
failed: other spacing | AssertionError: false !== true
-  return names.every((name) => specifiers.some(({ imported, local }) => spelled(imported) === name && local.name === name));
+  return source.includes(`{ ${names.join(', ')} }`) && names.every((name) => specifiers.some(({ imported, local }) => spelled(imported) === name && local.name === name));
```

**Import bindings, break 2: the exported name is not compared**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 33
"mutant.fileVerdicts": []
"restoration.status": ""
failed: another export under the expected local name | AssertionError: true !== false
failed: another export under its name | AssertionError: true !== false
-  return names.every((name) => specifiers.some(({ imported, local }) => spelled(imported) === name && local.name === name));
+  return names.every((name) => specifiers.some(({ imported, local }) => local.name === name));
```

**Gate import, break 1: only a one-line, single-quoted import is accepted**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 22
"mutant.fileVerdicts": []
"restoration.status": ""
failed: double quotes | AssertionError: false !== true
failed: several lines | AssertionError: false !== true
failed: other spacing | AssertionError: false !== true
failed: comments between tokens | AssertionError: false !== true
-  return moduleLoads(source).length === 1 && imports.length === 1 && imports[0].specifiers.length === 1
+  return /^import .* from '([^']+)';$/m.test(source) && moduleLoads(source).length === 1 && imports.length === 1 && imports[0].specifiers.length === 1
```

**Gate import, break 2: other loads are not counted**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 22
"mutant.fileVerdicts": []
"restoration.status": ""
failed: a dynamic import | AssertionError: true !== false
failed: a re-export | AssertionError: true !== false
failed: a require | AssertionError: true !== false
failed: a require member by a template key | AssertionError: true !== false
failed: a parenthesized optional require member | AssertionError: true !== false
failed: an optional call of require | AssertionError: true !== false
failed: require under another name | AssertionError: true !== false
failed: require through call | AssertionError: true !== false
failed: require destructured by a quoted key | AssertionError: true !== false
failed: a createRequire member | AssertionError: true !== false
-  return moduleLoads(source).length === 1 && imports.length === 1 && imports[0].specifiers.length === 1
+  return imports.length === 1 && imports[0].specifiers.length === 1
```

**Gate import, break 2 again: `require` is seen only in a direct call's own shape**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 22
"mutant.fileVerdicts": []
"restoration.status": ""
failed: a require member by a template key | AssertionError: true !== false
failed: a parenthesized optional require member | AssertionError: true !== false
failed: require under another name | AssertionError: true !== false
failed: require through call | AssertionError: true !== false
failed: require destructured by a quoted key | AssertionError: true !== false
failed: a createRequire member | AssertionError: true !== false
-    if (namesUsed(node).some((name) => name === 'require' || name === 'createRequire')) loads.push(['require']);
+    if (node.type === 'CallExpression' && (node.callee.name === 'require' || node.callee.property?.name === 'require' || node.callee.property?.value === 'require')) loads.push(['require']);
```

**Clock, break 1: the words are refused anywhere in the text**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 16
"mutant.fileVerdicts": []
"restoration.status": ""
failed: both words in a comment | AssertionError: true !== false
failed: both words in strings | AssertionError: true !== false
-  return [...nodesOf(moduleProgram(source))].some((node) => namesUsed(node).some(isClock));
+  return /\b(?:Date|performance)\b/.test(source) || [...nodesOf(moduleProgram(source))].some((node) => namesUsed(node).some(isClock));
```

**Clock, break 2: a plain identifier is not refused**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 16
"mutant.fileVerdicts": []
"restoration.status": ""
failed: Date.now() | AssertionError: false !== true
failed: new Date() | AssertionError: false !== true
failed: Date() | AssertionError: false !== true
failed: performance.now() | AssertionError: false !== true
failed: performance.timeOrigin | AssertionError: false !== true
failed: const clock = Date | AssertionError: false !== true
failed: const { now } = Date | AssertionError: false !== true
failed: Date.now passed uncalled | AssertionError: false !== true
-  return [...nodesOf(moduleProgram(source))].some((node) => namesUsed(node).some(isClock));
+  return [...nodesOf(moduleProgram(source))].some((node) => namesTaken(node).some(isClock));
```

**Environment, break 1: any identifier `env` is refused**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 19
"mutant.fileVerdicts": []
"restoration.status": ""
failed: a local object named env | AssertionError: true !== false
-  return [...nodesOf(moduleProgram(source))].some((node) => namesTaken(node).includes('env'));
+  return [...nodesOf(moduleProgram(source))].some((node) => (node.type === 'Identifier' && node.name === 'env') || namesTaken(node).includes('env'));
```

**Environment, break 2: a member named `env` is not refused**

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "killed"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 1, 0]
"mutant.count": 19
"mutant.fileVerdicts": []
"restoration.status": ""
failed: process.env.NAME | AssertionError: false !== true
failed: process['env'].NAME | AssertionError: false !== true
failed: process[`env`].NAME | AssertionError: false !== true
failed: globalThis.process.env.NAME | AssertionError: false !== true
failed: const p = process; p.env.NAME | AssertionError: false !== true
failed: read from a namespace import of node:process | AssertionError: false !== true
-  if (node.type === 'MemberExpression') return [spelled(node.property, node.computed)];
```

## The first round of judging

Both judges returned "needs revision" at `063779ec`, on item 2. The load walk, moved from `main` as it was,
looked only at a call's callee. So ``m[`require`]('node:fs')`` and `(m?.require)('node:path')` loaded a
second module unseen, though the card has the gate import check refuse a `require`.

**The fault class** is a check that lists the shapes a use can take. The walk now refuses any use of the
name `require` or `createRequire` in code, as the clock check does its own names. Seven refused forms were
added to the gate import cases first. Six failed: both judges' spellings, `require` under another name,
through `call`, destructured by a quoted key, and `createRequire` as a member. The seventh, `require?.(…)`,
was refused already. A case accepting the word in a comment and a string passed. After the fix the four
test files passed 172 of 172.

**The search**, at the fixed code: `git grep -nE "\.callee\b|property\.(name|value)" -- test/source-structure.mjs`
returns nothing, so no check there reads a call's shape or a member's raw key. `spelled` reads every key.

**What the gate import check still lets through.** A module reached with no `import`, `export … from`,
`require` or `createRequire` in code. Tried and accepted: `Reflect.get(m, 'require')`,
`m['req' + 'uire']`, `m[k]`, `getBuiltinModule`, `binding` and `_load` as members, `eval`,
`new Function` and `new Worker`. The first three find the name as the program runs, which the card leaves
out. The rest are not a `require`, and `main`'s walk accepted them too. The config test's separate ban on
the word `process` still refuses `process.getBuiltinModule`.

## The added tests

`test/source-structure.test.mjs` adds four tests and claims no requirement: they test the suite's own
inspection code, as the card admits. The defect each catches, which no other test here does:

| Test | Defect |
|---|---|
| the import check … | an import `scripts/gate-check.mjs` needs is replaced, or a harmless respelling reds the build |
| the gate import check … | the gate rule loads a second thing, or a harmless respelling reds the build |
| the clock check … | the gate rule names a clock in code, or a comment naming one reds the build |
| the environment check … | the verdict verb takes something named `env` from an object or a module, or a local `env` reds the build |

All four survive a change that keeps every behaviour. The fact it changes, which nothing fixes, is
whether the parsed nodes carry line positions:

```text
"tool": "mutation:receipt"
"head": "92faca9c1aa1e75929f3ea53328ac2401a299de3"
"status": "survived"
"anchor.found": 1
"exits (unmutated, mutant, restored)": [0, 0, 0]
"mutant.count": 68
"mutant.fileVerdicts": []
"restoration.status": ""
-export const moduleProgram = (source) => parse(source, { ecmaVersion: 'latest', sourceType: 'module' });
+export const moduleProgram = (source) => parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
```
