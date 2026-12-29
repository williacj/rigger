<!-- ABOUTME: Journal for card #2178: the counts behind L0's and L2's proposed budget rows, and the measured run behind the comparison read's cost. -->

# #2178: room in L0's row for the comparison read, and what that read costs

The architect proposes the change to `ARCHITECTURE.md`. Its figures are a proposal until the owner
marks this card's pull request.

## The budget rows

Measured on 2026-12-29 with this command, run from each commit's root:

```sh
npm run -s budget:package | awk '
  /src\/substrate\// { l0 += $1 }
  /src\/workflow\// && !/workflow\/gate\.mjs/ { l2 += $1 }
  /production lines/ { total = $1 }
  END { print "L0", l0, "L2", l2, "package", total }'
```

| Commit | L0 | L2, without `gate.mjs` | Package |
|---|---|---|---|
| `f1b246d3d93d05202007e23b65dc21c44b43cd4c`, this card's merge base | 4,201 | 2,357 | 15,249 |
| `4d637a35ce234ac04de34714077e473d4f99002c`, #1571's merge base | 4,201 | 2,357 | 15,249 |
| `0c85de950e5a09a957e0d3bf9a15af2afc904c18`, #1571's code | 4,205 | 2,366 | 15,262 |

- L0's row at the merge base is 4,190, so L0 is 11 lines over it. #1571 adds 4. The 15 round up to 20,
  and the row becomes 4,210.
- L2 with #1571's 9 lines is 2,366, and its row becomes 2,380. That leaves 14 lines.
- The rows above **Package** sum to 15,410 at the merge base and at the head.

**Why L2 gives the 20.** The CLI and config row has 30 lines to spare, and four open cards name files
there (#2043, #2045, #2046, #1601). L5 has 21, so giving 20 would leave it 1. The package total has
room, so nothing asks for it to rise.

**What would reverse it.** A card that needs more than L2's 14 lines carries its own rise.

## Where #1571 reads the comparison

Read at `0c85de950e5a09a957e0d3bf9a15af2afc904c18`. `git grep readComparisonDiff` over `src/` finds one
call, in `changedLines` in `src/workflow/facts.mjs`. Before that call, `changedLines` returns the diff
read's own outcome where that read answered, where it rejected with `EVENT_REFUSED`, or where
`readMergeBase` did not answer. So the comparison is read in the cases the new paragraph gives, and in
no other. `reviewed` calls `changedLines` each time it reads a pull request, which is why the read is
made again at every poll where both hold.

## The measured run for pull request #2062

One run, on macOS on 2026-12-28, starting at 15:56 UTC, with gh 2.105.0, at
`4d637a35ce234ac04de34714077e473d4f99002c`. #1571's own read did not exist there, so the script calls
`readRunner` itself. In the script, two folder paths are replaced: `<checkout>` is a checkout of that
commit, and `<scratch>` a temporary folder.

It compares pull request #2062's merge base, `439e597628f31f1aa645a8003a494c3acbd4b4a3`, with its head,
`3ec9a2a044f2b3044a1af930d3a7cabc08bbf205`.

The script, `<scratch>/p.mjs`:

```js
import { readRunner, DIFF_HEADER } from '<checkout>/src/substrate/forge/runners.mjs';
import { repositoryReads } from '<checkout>/src/substrate/forge/read.mjs';
const emitter = { emit() {} };
const t = performance.now();
const cmp = (a,b) => readRunner(['api', `repos/williacj/rigger/compare/${a}...${b}`, '-X','GET','-H',DIFF_HEADER,'--allow-escape-sequences'], { emitter });
const s = (await cmp('439e597628f31f1aa645a8003a494c3acbd4b4a3','3ec9a2a044f2b3044a1af930d3a7cabc08bbf205'));
console.log('2062 compare', s.status, s.timedOut, Buffer.byteLength(s.stdout), (s.stdout.match(/^diff --git /gm)??[]).length, 'ms', Math.round(performance.now()-t), s.stderr.slice(0,200));
const by = s.stdout.split(/^(?=diff --git )/m).map(b=>[Buffer.byteLength(b), b.slice(0,120).split('\n')[0]]).sort((x,y)=>y[0]-x[0]).slice(0,3); console.log(by);
const r = repositoryReads({ repo: 'williacj/rigger', project: 6 }, { emitter });
await r.readDiff(2062).catch((e)=>console.log('readDiff 2062', e.code, e.message.slice(0,220)));
const [d,c] = [await r.readDiff(2175), await cmp('1f3ee36ee90b9904ac5ae70c6460e12cb245023e','50160aa6b713d3200ffa482c01b321d8af5b5c43')];
console.log('2175 equal', d === c.stdout, d.length);
```

The command:

```sh
node <scratch>/p.mjs
```

Its output:

```text
2062 compare 0 false 298641945 335 ms 28281
[
  [
    199641570,
    'diff --git a/docs/spikes/existing-suite-audit.json b/docs/spikes/existing-suite-audit.json'
  ],
  [
    2449497,
    'diff --git a/docs/journal/2026-10-13-2227-623-shell-wait-lifetime.md b/docs/journal/2026-10-13-2227-623-shell-wait-lifet'
  ],
  [
    1972662,
    'diff --git a/docs/spikes/non-elevated-job-object/commit-refused-output.txt b/docs/spikes/non-elevated-job-object/commit-'
  ]
]
readDiff 2062 DIFF_TOO_LARGE readDiff on board 6 failed: reading pull request #2062's diff in williacj/rigger, gh: Sorry, the diff exceeded the maximum number of files (300). Consider using 'List pull requests files' API or locally cloning the repos
2175 equal true 117660
```

- `298641945` is the comparison's length in UTF-8 bytes, and `335` its count of lines beginning
  `diff --git `.
- `28281` is the elapsed milliseconds, from just before the read until both counts were made. The read
  itself took no longer than that.
- `0` is `gh`'s exit code, and `false` says the read runner's 60-second deadline did not end it.
