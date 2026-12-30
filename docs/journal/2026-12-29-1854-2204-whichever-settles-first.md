<!-- ABOUTME: Journal for card #2204, Temporal phase 1 card 5a7: a scratch removal past its deadline names every path it knows and has not removed, whichever of its call and its deadline's timer settles first. -->

# #2204: a removal names what is left whichever settles first

## Branch and route

- Branch `rigger-2204`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names, from
  `rigger-2130` at `a1461584`, the head #2130's judges ruled on.
- Kind `change`, no `maker:codex` label: the maker is `engineer` on `claude`, by hand in the
  coordinator's session, so the change kind's judges are `reviewer` and `architect`, each on
  `codex`. No path in "Lands in" needs the owner's marker.

## What was learned

- **The race resolved on the work, and the deadline's naming never ran.** `removeScratch` races its
  work against the deadline's timer, and named what was left only where the timer won. Where the
  call it waited on settled first, at or after the deadline, the work's catch named the scratch
  directory alone, and the answer named nothing more. That held for every order the card lists:
  git timing out, failing or answering, and a walk's file-system call answering.
- **The class has one cause, so it has one fix.** The answer now names what is left whenever the
  deadline has passed when it answers (`timeLeft() <= 0`), whichever settled first. A fix in the
  catch would have covered the orders that fail and missed the one where git answers and the next
  call is refused.

## The cases

Each order is a case in the existing deadline test of `test/scratch-removal.test.mjs`, claiming
`R-WORK-78`, run as a subtest so one that fails leaves the others to run. The fixture is #2130's
third deadline cell: folders with a file in each, a git repository, and a file whose name holds a
newline. `makerEnds` takes `settles`: the removal's deadline timer is delivered one clock step late,
once the dispatch has settled, and where `settles` is a function it runs first at the deadline to
settle the call.

| Order | How the case makes it |
|---|---|
| git's own timeout ends the git call after the first walk | `rev-parse` hangs; L0's timeout kills it at the deadline |
| the git call after the first walk fails | the hung `rev-parse` exits 1 at the deadline |
| the git call after the first walk answers, and the next call is refused | the hung `rev-parse` answers the repository's git directories at the deadline |
| a call of the second walk answers, and its next call is refused | the second walk's read of the directory's entries is held until the deadline |
| a call of the first walk answers partway, and its next call is refused | the first walk's read of the repository's entries is held until the deadline |

Each shows the outcome and settle equal the baseline's within the start-to-close timeout, each path
named in the events and the log under the row for a removal that did not finish, and the two checks
of "What a removal names when it does not finish" once every call has ended. The partway order names
the repository's `.git`, which the walk had not read, for what it holds.

At `a1461584`, each order alone failed on what is named, with the scratch directory alone named,
for the reason its order gives: git's timeout, git's exit 1, the deadline passing before L1 asked
git, and the deadline passing while L1 read the directory, twice.

The helper's three changed lines, the `makerEnds` signature, its comment and the removal it hands
the activity, are a helper the deadline test loads, which the acceptance names (`D33` rule 3.1).
The case that was there, where the timer is delivered first, is unchanged.

The cases first stepped the clock from 98,000 ms to 105,000 ms, past the deadline at 104,000 ms, so
K2 below survived at `280c509d`. The order cases now stop the clock at the deadline itself, and the
dispatch settles there, as the card's orders say.

## Mutation receipts

`npm run mutation:receipt`, each in a disposable worktree of `ef03a6c3`, through `suite-slot.sh`
under tag 2204, on the laptop, with `--test-name-pattern 'where the read'` over
`test/scratch-removal.test.mjs`:

| Receipt | Mutation | Result |
|---|---|---|
| K1, the root alone | the answer names what is left only where the deadline's timer won, as at `a1461584` | killed in each of the five orders |
| K2, at the deadline | the answer names what is left only once the deadline is strictly past | killed in each of the five orders |

## Checks at the head

Each run through `suite-slot.sh` under tag 2204 on the laptop, 2026-12-30, at `69ea81e9`, which
merges `origin/main` at `390ecac5`, where #2130 merged; the commit holding this entry changes only
this entry:

- `npm test`: 11,640 tests, 11,637 pass, 0 fail, 1 skipped, 2 todo.
- `npm run matrix:check`: the matrix is current; 106 of 579 requirements have no test.
- `npm run check:ids` and `npm run check:references`: 0 findings each.
- `npm run lint:spec-style`: 0 findings.
- `npm run budget:package`: 15,515 production lines, against a budget of 15,660; the fix adds a
  condition to a line and no line.
- `npm run preflight -- 2204`: every check passes, `lands-in` among them.

At `ef03a6c3`, before the merges, `sh test/suite.sh --host` on `test/dispatch-activities-host.test.mjs`,
`test/judge-leftovers.test.mjs`, `test/once-host.test.mjs`, `test/escalation-once-host.test.mjs` and
`test/card-workflow-host.test.mjs`, which reach the removal or `dispatchRole`, passed 172 of 172.
