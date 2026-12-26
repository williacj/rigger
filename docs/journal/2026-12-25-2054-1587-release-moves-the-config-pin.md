ABOUTME: Card #1587's record: the release workflow moves the config pin as a third pin, and names the
promotion's branch by the config in force. Holds the choices made, the tests added and their evidence.

# The release workflow moves the config pin

The acceptance is [card 1587](https://github.com/williacj/rigger/issues/1587), which owns it. The work
is hand work under `D37` rule 5, because it changes `.github/workflows/release.yml`.

**Branch and route.** Branch `rigger-1587`, by the topic rule in `rigger.config.mjs`. Kind `change`,
with no `maker:codex` label, so that config routes the maker `engineer` on `claude` and the judges
`reviewer` and `architect` on `codex`. The owner's marker is needed too, for the workflow and for
`ARCHITECTURE.md` (`D37` rule 7).

## Choices the card did not make

- **An escaped SHA always fails where the pin is behind.** The escape of a digit from 0 to 9 ends in that
  digit, as `\u0035` ends in `5`. So a text that escapes the SHA's first digit still holds the whole SHA,
  across the escape's end. Where T also begins with such a digit, replacing the bare SHA leaves a text that
  does name T. The first version did that, and its test failed or passed by the commits' SHAs. The run now
  replaces the SHA with its quotes, and the test makes both SHAs begin with a digit from 0 to 9. The
  architect ruled the same, and the card's S8 now says it.
- **The pin's text is read one character to a byte.** JSON takes the last of two equal keys, so a
  readable pin can hold a byte that is no UTF-8 in the first. Read as UTF-8 and written back, that byte
  would change, and S2 lets no other byte change.
- **A config pin that is not behind still chooses the config.** B2 says "main's pin names", without
  saying the pin is behind, and `D38` rule 2 reads the config in force.
- **The two workflow pins keep their readers.** S7's refusal of an annotated tag is the config pin's
  alone, as the card has it. A workflow pin naming a tag object the run fetched would still pass.

### The states listed before the code

| Shape or ancestry | The card's answer |
|---|---|
| No file; an ancestor of T; T; a commit off T's history | S1 to S4 |
| Malformed text, each form | S5 |
| A link, a dangling link, a directory, a submodule | S6 |
| A tree, a blob, a tag object, an object not fetched | S7 |
| A pin already ahead of T | S4 |
| A commit beside T, which `main` reaches by a merge | S4 |
| An executable file | read as a regular file |
| Line endings of carriage return and line feed; no final newline | S2, no other byte changed |
| A byte order mark; text after the object; a `__proto__` key | S5's kind: `parsePin` refuses each |
| The key twice, only the last naming the pin's commit | S2: one replacement moves it |

## The tests added, and the defect each catches

`W` is `test/release-workflow.test.mjs`, in the host tier, and holds all but the last. "Base" is its
`proof:diff` outcome at the merge base.

| Test, by words of its title | Defect only it catches, of the added tests and its file's | Base | Killed | Survived |
|---|---|---|---|---|
| "a config pin main holds behind the tagged commit moves" (S2, S3, S4) | the move rewrites the file's form or bytes, or moves a pin off T's history | fails | K1, K2 | V1 |
| "whose text the pin's parser refuses" (S5, S6, S7) | the run reads a link, a tag object or a malformed text as a pin | fails | K3, K4, K5, K14 to K19 | V2 |
| "replacing its SHA once would not move" (S8) | the run opens a promotion whose pin does not name T, or moves an escaped SHA | fails | K6, K7 | V1 |
| "for every combination of the gate, check and config pins" (S1 and the twelve rows) | the config pin moves only where another pin does | fails | K8 | V1 |
| "follows the topic rule of the config in force" (B1, B2) | a config pin that is not behind leaves `main`'s live rule naming the branch | fails | K9 | V1 |
| "is absent, a link or outside the workflow's grammar" (B3) | the run falls back to `main`'s config where the pinned commit holds none | fails | K10 | V2 |
| "journal entry records its old value and its new one" | the entry gives the config pin's two values the wrong way round | fails | K11 | V1 |
| "a merge to main moves the config pin between" (S9) | a later step reads the config pin from a `main` the run did not decide on | fails | K12 | V1 |
| `test/release-workflow-file.test.mjs`, "acceptanceItems reads the fixed acceptance's bullets, in order" | `acceptanceItems` returns the bullets out of order | passes | K13 | none |

The last is the "eleven bullets" test under the title the card gives it. It reads the card's fixed text
and `acceptanceItems` alone. The card fixes both, so no fact it reads is free to change.

**Facts the survivors change.** V1 changes the title's words before the tag. The six tests it ran find
the card by that title, and nothing fixes those words. V2 changes the words a refusal gives beside the
file it names. The two tests it ran read that line.

**Why no test declares `// proves`.** `R-CONFIG-1` to `R-CONFIG-9` are the rows on the config pin. Their
`made true by` column names the engine and the gate, and the release workflow is neither: it ships in no
package (`D36`, notes). `D38` rule 5 rules the move, and no row registers it. `R-CARD-12` holds how
`acceptanceItems` reads a body, and `test/form-check.test.mjs` proves it. The retitled test proves the
card's fixed text, which no row registers.

**Existing tests changed.** `D33` rule 3 reaches the three the card's "Forced test changes" names, and
none proves less:
- `FIXED`, now this card's text;
- the bullets test, now counting thirteen;
- the count of eleven in "a promotion with both pins behind", and the title its comment names.

## Cases that failed for another reason than their own

The architect's attack at `5584a2de` found no fault in the workflow and one in a test. S5's uppercase
case replaced the SHA's first digit with `A`, so it named no commit. The run then failed at the object's
type, and the case passed with a parser that took capitals. The coordinator had the whole class closed.
For each refused text or entry of S5 to S8, the question is whether the run would move the pin if the one
check that refuses it let it through. Three more cases would not have, and are fixed.

| Case | If its own check let it through | Shown by |
|---|---|---|
| S5, empty | nothing to move: an empty text names no commit | no text of this kind can |
| S5, not JSON | moves; the old text gave the SHA no quotes, so the replacement refused it | K17, which survived at `c231aa97` |
| S5, an array | moves | K18 |
| S5, no `config` | moves; the old text was `{}`, which names nothing | K19, which survived at `c231aa97` |
| S5, a second key | moves | K5 |
| S5, a number | nothing to move: no number in JavaScript prints as 40 digits, so a parser taking one must also take shorter texts, which the next case catches | the next row |
| S5, 39 digits | moves; the old text dropped the first digit, and git reads only a SHA's first digits as its commit | K15, which survived at `c231aa97` |
| S5, 41 digits | moves: git reads 40 digits and one more as the commit | K16 |
| S5, an uppercase digit | moves; the old text named no commit | K14, which survived at `5584a2de` |
| S6, a link to a valid pin | moves | K3 |
| S6, a link with no target, a directory, a submodule | nothing to read: the checkout holds no file there | no entry of these kinds can |
| S7, the release's own tag object | moves | K4 |
| S7, a tree, a blob | nothing to move: git finds no ancestry for either, exiting 128 | no object of these kinds can |
| S7, a tag to an ancestor, an object not fetched | nothing to move: the run holds no such object | no such object can |
| S8, the key twice | a promotion opens whose pin does not name T | K6 |
| S8, an escaped digit | moves | K7 |

## Receipts

`npm run mutation:receipt`, each at `e14b3f9b0fb2adadbde826e352c14929731faeb5`, where `W` and `test/release-workflow-file.test.mjs` equal the
pull request's. Each ran green unmutated and restored its source. Every `killed` was an `AssertionError`
in the named test. `Y` is `.github/workflows/release.yml`. The anchor count is 1 unless given.

| Id | Source: anchor → replacement | Tests run | Status | What it did |
|---|---|---|---|---|
| V1 | `Y`: `Promote the live pins to` (count 3) → `Move the live pins to` | 6 | survived | the titles' words changed |
| V2 | `Y`: `is not a regular file` (count 2) → `is no plain file` | 2 | survived | the refusals' words changed |
| K1 | `Y`: `fs.writeFileSync(file, after, "latin1")` → the same, writing `after` parsed and serialized again | 1 | killed | the several-line text became one line |
| K2 | `Y`: the same anchor → `"utf8"` in place of `"latin1"` | 1 | killed | the byte that is no UTF-8 changed |
| K3 | `Y`: `100644\|100755) ;;` → `100644\|100755\|120000) ;;` | 1 | killed | a link to a valid pin was read |
| K4 | `Y`: `cat-file -t "${old}"` → `cat-file -t "${old}^{commit}"` | 1 | killed | the release's own tag object was read as a commit |
| K5 | `Y`: `keys.length !== 1 \|\| keys[0] !== "config"` → `!keys.includes("config")` | 1 | killed | an object with a second key was read |
| K6 | `Y`: `if (named(after) !== moved) process.exit(1);` → nothing | 1 | killed | the key given twice opened a promotion |
| K7 | `Y`: the replacement of the SHA in its quotes → of the bare SHA | 1 | killed | the escaped SHA was moved |
| K8 | `Y`: the config pin's `[ "${behind}" = true ]` → the same `&& [ -s "${dir}/moved" ]` | 1 | killed | the config pin alone behind opened nothing |
| K9 | `Y`: `config_at="${old}"` → set only where the pin is behind | 1 | killed | the branch was `live-1`, not `ahead-1` |
| K10 | `Y`: before the read of the config's mode → `main`'s commit where the pinned one holds no config | 1 | killed | the absent config opened a promotion |
| K11 | `Y`: `config rigger.pin.json "${old}" "${tagged}"` → the two values swapped | 1 | killed | the entry's values were swapped |
| K12 | `Y`: the push step's `add -A` → after a fetch of `main` and a checkout of its `rigger.pin.json` | 1 | killed | the landed pin replaced the moved one |
| K14 | `Y`: `/^[0-9a-f]{40}$/.test(pin.config)` → the same with the `i` flag | 1 | killed | a SHA in capitals was read |
| K15 | `Y`: K14's anchor → `{39,40}` in place of `{40}` | 1 | killed | 39 digits were read |
| K16 | `Y`: K14's anchor → `{40,41}` in place of `{40}` | 1 | killed | 41 digits were read |
| K17 | `Y`: `const pin = JSON.parse(from);` → the first 40 digits of a text that is not JSON, taken as `config` | 1 | killed | a text that is not JSON was read |
| K18 | `Y`: K17's anchor → an array's first element, taken as `config` | 1 | killed | an array was read |
| K19 | `Y`: K17's anchor → the one value of an object under any key, taken as `config` | 1 | killed | an object with no `config` was read |
| K13 | `src/workflow/form-check.mjs`: `items.push(text)` → `items.unshift(text)` | 1 | killed | the bullets came back reversed |

## The run of the host file

A pull request's CI does not run this file, so its whole result is here. `npm run test:host --
test/release-workflow.test.mjs`, at commit `e14b3f9b0fb2adadbde826e352c14929731faeb5`, exited 0:

```text
> @williacj/rigger@0.2.0 test:host
> sh test/suite.sh --host test/release-workflow.test.mjs

macos-27.2.1-arm64-node26
temporal dev server: started at <address>, process group <pid>; ready, the default Namespace describes
warning: adding embedded git repository: rigger.pin.json
hint: You've added another git repository inside your current repository.
hint: Clones of the outer repository will not contain the contents of
hint: the embedded repository and will not know how to obtain it.
hint: If you meant to add a submodule, use:
hint:
hint: 	git submodule add <url> rigger.pin.json
hint:
hint: If you added this path by mistake, you can remove it from the
hint: index with:
hint:
hint: 	git rm --cached rigger.pin.json
hint:
hint: See "git help submodule" for more information.
hint: Disable this message with "git config set advice.addEmbeddedRepo false"
warning: adding embedded git repository: rigger.pin.json
hint: You've added another git repository inside your current repository.
hint: Clones of the outer repository will not contain the contents of
hint: the embedded repository and will not know how to obtain it.
hint: If you meant to add a submodule, use:
hint:
hint: 	git submodule add <url> rigger.pin.json
hint:
hint: If you added this path by mistake, you can remove it from the
hint: index with:
hint:
hint: 	git rm --cached rigger.pin.json
hint:
hint: See "git help submodule" for more information.
hint: Disable this message with "git config set advice.addEmbeddedRepo false"
✔ the node recorder records, for each call form in its table of http and https get and request through node's default agent, the method node gives the request (48.451709ms)
✔ the write gate refuses an issue opened by a step other than the one that opens the promotion card (598.469167ms)
✔ a promotion with both pins behind checks credentials, card, pull, pins and journal (2390.839834ms)
✔ a promotion with distinct old pins records the labelled old and new values (2230.273833ms)
✔ a promotion's card carries the label type:promotion (2556.029042ms)
✔ where main's config changes only its topic rule, beside comments naming other rules, the promotion's branch, and a rerun's recovery, follow the rule main exports (3859.300333ms)
✔ given the owner closed a release's promotion pull request unmerged and main's topic rule then changed, running again opens nothing and its log names the closed pull request (3325.654542ms)
✔ for every config main holds, a run either refuses it, naming rigger.config.mjs and opening nothing, or opens its promotion from the branch Node's import of the config names (48330.042167ms)
✔ given main's config names no topic rule, the run fails, its log names rigger.config.mjs, and it opens nothing (1505.5355ms)
✔ given one pin behind and the other at or ahead of the tagged commit, the pull request changes only the pin that was behind (4823.481417ms)
✔ given main's pin file names a pin's key again, in a comment and in a job's env, the run reads and moves only the pin in the file's top-level env (2729.287541ms)
✔ given main's pin file in a form whose value YAML may read otherwise than its pin line shows, the run fails, its log names the file, and it opens nothing (5460.285458ms)
✔ a config pin main holds behind the tagged commit moves to it with no other byte of its file changed, and one main holds at the tagged commit or off its history stays as it is (38027.158292ms)
✔ given a config pin at main whose text the pin's parser refuses, whose entry is no regular file, or which names no commit the run holds, the run fails naming rigger.pin.json and opens nothing, whether or not another pin is behind (103426.241125ms)
✔ given a config pin at main that replacing its SHA once would not move, the run fails naming rigger.pin.json and opens nothing where the pin is behind, and leaves the pin where it is not (23554.4925ms)
✔ the promotion's branch follows the topic rule of the config in force at the main the run fetched: main's where it holds no config pin, and the pinned commit's where it holds one (21432.567ms)
✔ given a config pin naming a commit whose rigger.config.mjs is absent, a link or outside the workflow's grammar, the run fails naming that file and that commit, and opens nothing (23045.937833ms)
✔ for every combination of the gate, check and config pins behind, not behind or, for the config pin, absent, the run opens one promotion moving exactly the pins behind, or none where none is (57886.086667ms)
✔ given the config pin moved, the promotion's journal entry records its old value and its new one (6121.775167ms)
✔ given a published release and no pin behind, the run opens nothing and its log names that no pin is behind (3670.609334ms)
✔ given a published release whose tagged commit main does not reach, the run opens nothing and its log names the tagged commit (2767.406208ms)
✔ given a published release whose tag is not v followed by package.json's version at the tagged commit, the run opens nothing and its log names the tag and the version (2306.63625ms)
✔ given a release event for a draft, the run opens nothing (1780.8195ms)
✔ given a release event for a prerelease, the run opens nothing (1641.086792ms)
✔ given a prerelease edited to be neither a draft nor a prerelease, exactly one promotion card and one promotion pull request for the release are open afterwards (4446.803792ms)
✔ given a release event for a release the forge no longer holds, deleted or unpublished, the run opens nothing (2505.004417ms)
✔ given a pin line at main absent or naming no full 40-hex SHA, the run fails and its log names the file (3566.073958ms)
✔ given a pin naming a commit whose ancestry the run cannot read, the run fails and its log names the pin (1694.596ms)
✔ given a release with an open promotion card and pull request, running again opens no second card or pull request (4284.099167ms)
✔ given the owner closed a release's promotion pull request unmerged, running again opens nothing and its log names the closed pull request (4229.408375ms)
✔ given the owner closed a release's promotion card and no promotion pull request exists, running again opens nothing and its log names the closed card (2136.577083ms)
✔ given an earlier run left some but not all of its writes, running again leaves exactly one promotion card and pull request for the release (8643.414ms)
✔ given an open promotion card for a release whose tag contains another release's tag, a run for the other release opens that release's own card (2542.865917ms)
✔ given a read of the release's existing promotion cards or pull requests fails, the run fails and its log names that read (4410.930208ms)
✔ given the forge refuses minting the release App's token, the run fails and its log names the mint (3445.263416ms)
✔ given the forge refuses the push of the promotion branch, the run fails and its log names the push (2355.515625ms)
✔ given the forge refuses opening the promotion card, the run fails and its log names that write (2097.741625ms)
✔ given the forge refuses opening the promotion pull request, the run fails and its log names that write (2483.687208ms)
✔ given a merge to main sets one pin ahead of the tagged commit before the release job's first step or between two of its steps, the pull request's merge base is a main the run saw, and its diff moves exactly the pins behind there (12221.309709ms)
✔ given a merge to main moves the config pin between two of the release job's steps, the promotion is based on the main the run fetched and moves only the pins behind there (20599.219292ms)
✔ given an earlier release's promotion is open, a later release's run leaves the earlier card and pull request open and unchanged (5032.423875ms)
✔ given two runs for the same release, which its one concurrency group runs one after the other in either finishing order, exactly one promotion card and pull request exist for it (7333.495542ms)
✔ given two releases' runs overlapping, in either finishing order, each release has exactly one promotion card and pull request (9196.800708ms)
✔ given three releases published while the first one's run is in progress, each release has exactly one promotion card once every run has ended (12539.146708ms)
ℹ tests 44
ℹ suites 0
ℹ pass 44
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 480437.891875
temporal dev server: stopped at <address>; no process left in group <pid>, and nothing listens there
temporal dev server: 0 test files read the run's <address>: none
```

## Other runs

- Before the work, the same command at merge base `25e60592`: 36 passed, 0 failed, exit 0.
- A probe outside the repository ran the workflow's own parser and `parsePin` over 34 texts. They read
  the same commit or both refused, for every one. Each text the run moved then named the new commit, and
  each it did not move was unchanged.
- The pre-push hook ran the whole deterministic tier at `7489b0d4`, the pull request's first head: 9,147
  passed, 0 failed, and 2 marked todo. The two are `test/loop-world.mjs`'s teardown cases, which their
  enclosing tests expect to give up. After it, only the host test file above and this entry change.
- The pre-merge hook ran the deterministic test files the merge with `main` at `4b0fb4ca` touches, not the
  whole tier: 7,285 passed, 0 failed. It first refused that merge twice. The second refusal's output named
  one failing test, in `test/git-environment.test.mjs`: a test here made its submodule with `gitIn`, not
  the shared fixture's `cloneInto`. The first refusal's output was cut before the name. The clone is fixed
  in its own commit.
- The other commits' hook ran the deterministic test files each touches.
- Three earlier runs of the host file. One, before the last fixes to the workflow, had 43 passes and 1
  failure, the escaped SHA under "Choices the card did not make". Those at `4b0fb4ca` and `f0c24af2`
  had 44 passes, with the faulty cases above still in the file.
- `npm run lint:spec-style` and `npm run check:references`: 0 findings, 0 pointers.
- No run touched a real repository, a tag or a release. Every one used the tests' stand-in forge.
