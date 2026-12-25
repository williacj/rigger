ABOUTME: Records card #1894's scrub of the laptop's home path: the script, how to check its hundreds of files at once,
the digests that moved, what the push check read and needed, and the private list's answer on each host.

# The laptop's home path leaves the tracked files

The owner ruled on 2026-12-22 that the path goes ([#1894](https://github.com/williacj/rigger/issues/1894#issuecomment-8066277860)),
and approved new bytes for the audit file in
[PV-U110](https://github.com/williacj/rigger/issues/1542#issuecomment-8066900709). This entry prints neither form of the
path. Every figure here is a measurement made on 2026-12-25.

## What was replaced

The script ran on `f47f4d5f628b681169dadb9d9188942908331309`, the commit each report names. `main` was merged later, at
`5a47eb63ff3770c47f097bb1a7a8680ed14709ab`, which is the branch's base. Its commits between the two change none of the scrubbed
files and add neither form of the path. `git grep -lF` at the first counted 319 files with the path, and 322 with the path or its
dashed form, all under `docs/` and `test/`. The card's script changed those 322 files and no other.

At the head, counted by the same command over every tracked file:

- the home path: `0`;
- the path with each `/` written as `-`: `0`.

## Check it without reading 322 files

Save the script, taken unchanged from the card, as `/tmp/replace.sh`:

```sh
set -eu
base=$1
H=$(git grep -hoE '/Users/[A-Za-z0-9._-]+' "$base" -- docs test | sort | uniq -c | sort -rn | awk 'NR==1{print $2}')
D=$(printf %s "$H" | tr / -)
export H D
{ git grep -lzF -e "$H" -e "$D" -- docs || :; } | xargs -0 perl -pi -e 's/\Q$ENV{H}\E(?![A-Za-z0-9._-])/~/g; s/\Q$ENV{D}\E(?![A-Za-z0-9])/-Users-example/g'
{ git grep -lzF -e "$H" -e "$D" -- test || :; } | xargs -0 perl -pi -e 's/\Q$ENV{H}\E(?![A-Za-z0-9._-])/\/Users\/example/g; s/\Q$ENV{D}\E(?![A-Za-z0-9])/-Users-example/g'
perl -pi -e 's/git(?=\@github\.com\/)/<redacted>/g' docs/spikes/existing-suite-audit.json
perl -pi -e 's/CommandLine/<redacted>/g if $. == 320' docs/spikes/projects-v2-mirror/transcript.txt
```

Then, in a clone that has both commits, with the head's SHA in `head`:

```sh
base=5a47eb63ff3770c47f097bb1a7a8680ed14709ab
git worktree add --detach /tmp/scrub-check "$base" && cd /tmp/scrub-check
sh /tmp/replace.sh "$base"
git add -A && git write-tree
git diff -R --cached --stat "$head"
git diff -R --cached "$head" -- docs/spikes
git diff -R --cached "$head" -- test
```

`git write-tree` gives `d8e464639af9bfc02a92ad9b66959889b55354ed`. The `--stat` names every file the head changes by hand:

- the 17 reports in `docs/spikes/`, where the next command shows the added sentences alone;
- `test/provider-claude.test.mjs`, the only file under `test/`;
- `docs/derived/test-matrix.md`, as `npm run matrix` writes it, because it prints two changed titles;
- `docs/host-bootstrap.md`, `doc-references.json`, `docs/testing-suite-health.md` and this entry.

## The two redacted places

The script also redacts the login name `git` in eight sample addresses of the audit file, and the property name
`CommandLine`, twice, on line 320 of the board mirror's transcript. Neither was private. The push check reads a
changed line whole, so it would have refused both lines.

## The digests that moved

| `docs/spikes/existing-suite-audit.json` | Base | Head |
|---|---|---|
| Bytes | 99,820,729 | 99,820,614 |
| SHA-256 | `fe98d55e74975c3d8ddfd9b223b48f070079d11baba44cf6003ea66f68e675b1` | `15f89ca004858d7846775ce133a8a316ba83d6c49b6c01e196376d589208e3d1` |
| Git blob | `a2610afc9029feac4bda88cb3a2a3ad9631c0c36` | `22a3b44fd570c20cc7a71d65c5090f8af012d208` |

The frozen overlays in `docs/testing-suite-health.md` keep the base's SHA-256. The Python check in that report reads
the working file, so it answers "immutable ledger differs" at the head and has to run on a checkout of the base. The
report's paragraph on the file says which commit those digests are of.

## The shortened folder name

One test hashes the path it is given. This computes the name without importing the adapter. The base's path is read
from git, by the script's own line, into `H`:

```python
import os, re
def b36(n):
    s=''
    while n: n,r=divmod(n,36); s='0123456789abcdefghijklmnopqrstuvwxyz'[r]+s
    return s or '0'
for label,home in (('base',os.environ['H']),('head','/Users/example')):
    d=home+'/GitHub/rigger-worktrees/codex-629-tmp/rigger-suite.9pXnFc/rigger-claude-live-Wgv5Gn/worktree_root _ space '+'x'*85+'/deep/rigger-629'
    h=0
    for c in d: h=(h*31+ord(c)) % 2**32
    if h>=2**31: h-=2**32
    print(label, len(re.search('x+$', re.sub('[^A-Za-z0-9]','-',d)[:200])[0]), b36(abs(h)))
```

It printed `base 76 mij62n` and `head 79 f4nlfq`: the count of `x` characters kept, then the suffix. The new folder is
computed and was never seen on a host, so neither test's title calls its folder "measured" any more. Both still
declare `R-WORK-31`.

## The private list, on each host

`rowsIn` and `readList` of `.githooks/refuse-private-content.mjs` read four made lines, each with that host's own list.
The laptop's run used a worktree at the base, where the check's blob is the head's, `d9b98689d19090543c2166c92f89eaf7edb97372`.

| Line holds | Studio | Laptop |
|---|---|---|
| the home path | refused | refused |
| its dashed form | refused | refused |
| `~/` | passed | passed |
| `/Users/example/` | passed | passed |

The script, run as `node c5.mjs <checkout> <base>`:

```js
// Prints, for four made lines, whether row C5 refuses each with this host's private list. Prints no path.
// Run from a checkout holding the base commit: node c5.mjs <checkout> <base>
import { execFileSync } from 'node:child_process';
const [root, base] = process.argv.slice(2);
const { rowsIn, readList } = await import(`${root}/.githooks/refuse-private-content.mjs`);
const text = execFileSync('git', ['-C', root, 'grep', '-hoE', '/Users/[A-Za-z0-9._-]+', base, '--', 'docs', 'test'], { encoding: 'utf8', maxBuffer: 1 << 28 });
const counts = new Map();
for (const name of text.trim().split('\n')) counts.set(name, (counts.get(name) ?? 0) + 1);
const home = [...counts].sort((a, b) => b[1] - a[1])[0][0];
const list = readList();
if (list.refusal) throw new Error(list.refusal);
const lines = { 'home path': `cd ${home}/x`, 'dashed form': `ls ${home.replaceAll('/', '-')}-x`, '~/': 'cd ~/x', '/Users/example/': 'cd /Users/example/x' };
for (const [name, line] of Object.entries(lines)) console.log(`${name}: ${rowsIn(line, list.entries).includes('C5') ? 'refused' : 'passed'}`);
```

## The push check, and the memory it needs

On the Studio, with its private list, the check read every commit the branch adds before this entry's, up to
`a017ccfef76d97bf005f72860c3e1299306a842e`. It exited 0 and refused nothing. Read by itself, the merge
of `main`, `e3e328df426a0987c0b1166e4bbb47a0f3cde250`, was not refused either.

The card gives a heap limit of 24000 MB. This push uses `NODE_OPTIONS=--max-old-space-size=5000`, because 5000 is the
smallest limit that was seen to pass:

| Limit in MB | Result |
|---|---|
| 4192, Node's default there | out of memory |
| 4600 | stopped by hand when the host began to swap, so no result |
| 5000, 6000 and 12000 | passed |

Peak memory was 5.4 to 5.6 GB, and a run took 1.5 to 3 minutes. The limit changes no rule the check applies.

## Tests

At `a017ccfef76d97bf005f72860c3e1299306a842e`, on the Studio with Node 26.15.1:

- `npm test`, with the 5000 MB limit in its environment as in the push: 8599 tests, 8597 passed, 0 failed, 0 skipped, 2 todo.
- `npm run test:host -- test/in-process-fixtures-host.test.mjs test/stand-in-agent.test.mjs`: 45 passed, 0 failed. These
  start the stand-in Codex, whose recorded answer is one of the changed fixtures.
- `npm run preflight -- 1894`: every check passed.
