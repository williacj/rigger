ABOUTME: Records card 1541 adding to AGENTS.md's "Self-hosting" when the release workflow takes effect and that a published release moves the pins, and the words cut to make room.

# "Self-hosting" says when a release moves the pins

The acceptance is [card 1541](https://github.com/williacj/rigger/issues/1541). The text comes from
`D36` and from `docs/journal/2026-11-30-0158-1532-release-promotes-the-engine.md`, "What the delta
implies elsewhere". Worked at `origin/main` `4cc7bf892d65cc1bb45d60e80c2b7b1a1821d7b7`.

## What was added

- The sentence "Each takes effect on merge" now excepts the release workflow in the same sentence:
  it needs the owner's marker but takes effect at a release whose tagged commit carries it (`D36`).
- After the sentence on when the source of the next version takes effect: "After v0, a published
  release opens the pull request moving each pin behind its tagged commit (`D36`)."

Neither list changes. The lists keep exactly the backticked paths they held, because
`.github/scripts/self-hosting-check.mjs` reads the marker list from those bullets.

## What was cut, and why each cut loses nothing

The owner ruled that the budget stays at 2500 and that the room comes from "Self-hosting" alone
([1541#7279314281](https://github.com/williacj/rigger/issues/1541#issuecomment-7279314281)).

| Cut | Why it is safe |
|---|---|
| "Any workflow can reach the App's key that posts `self-hosting`, and the check runs its code from the commit its workflow pins, so a" | The two bullets below already say both: the workflows bullet says any workflow can reach the key and that `self-hosting.yml` pins the check's code |
| "Rigger builds Rigger, so two rules have teeth here." | Framing; the two bolded rules stand without it |
| "Moving either pin, the gate's or the check's" became "Moving the gate's pin or the check's" | Same meaning, one word fewer |
| "the forge, the hooks, the engine or its makers read it from the repository or the default branch" became "The forge, hooks, engine or makers read the rest from the repository or default branch" | Same readers and sources; "the rest" because the release workflow is now excepted |
| "is running under" became "runs under"; "outside both the checkout" became "outside the checkout" | Same meaning |

## Evidence

- `npm run budget:instructions` at the head exits 0 and prints 2499 words for `AGENTS.md` against
  2500, the same count as at `4cc7bf89`.
- `npm run check:references` at the head exits 0.
