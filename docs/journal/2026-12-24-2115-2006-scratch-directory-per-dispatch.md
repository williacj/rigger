<!-- ABOUTME: Records why each dispatch gets a scratch directory of its own, which sentences of the ARCHITECTURE.md text the maker derived, and what the text leaves to the card that builds it. -->
# A scratch directory for each dispatch

Card #2006 has `ARCHITECTURE.md` say where a dispatch's scratch directory lies and what removes it.
The architect's attack settled the rulings before this work began, by reading only. The paragraphs on
the escalation label are the card's text word for word. The rest is written from its rulings.

## Why a path for each dispatch

`R-WORK-71` retains some leftovers, and `R-WORK-26` refuses a dispatch whose path holds a retained
checkout. A path that dispatches share therefore cannot meet `R-WORK-45`, however well the engine
clears it. The new name is longer by 39 characters: a hyphen, then the id `d-` and a UUID that
`src/scheduling/loop.mjs` mints. Nobody has measured whether an agent CLI meets a path limit there.

## What the text says beyond the card's words

Each is derived from a row or a neighbouring passage, and a judge should look at it as such.

- **The label at a retry.** The card has a retry read a leftover again "by the rules of the removal".
  The text says those rules include the label read, except where `R-WORK-35` removes the card's
  directories. `R-WORK-71`'s row for the escalation label gives both halves.
- **The old shared path.** The text says `R-WORK-35` or `R-WORK-56` may still remove a directory
  there, because `R-WORK-71`'s row for leftovers from before it says so.
- **Two neighbouring sentences changed with it.** "Failure model" listed a scratch directory for each
  role, and gave the shared path.

## What was checked against the code

Read at `bcb60693`.

- `makeScratch` in `src/execution/workspace.mjs` is handed the dispatch id, and joins only the role to
  the base today. `noCheckoutAbove` walks up from the base, so a checkout beside the new path is not
  met, and one above it is.
- `removeCardDirectories` lists one level under `scratch/<topic>`.
- `dispatchRole` in `src/scheduling/loop.mjs` settles the role's preparation and its command as one
  unit, then calls `keepOutput`. `dispatchStep` never calls it.

## Left to the card that builds it

- The text does not say where L1 reads a directory's device and inode after a restart, once the entry
  in the record of process groups is gone. A checkout it cannot show is the dispatch's is retained.
- `dispatchRole` throws on a sign before it reaches `keepOutput`, and `src/scheduling/activities.mjs`
  rejects there when a role's preparation fails. The removal has to run on both paths.
- `R-WORK-71`'s row for a failed read that has not settled waits on the drafts of #1514.

## Checks

On macOS, over this text: `npm run lint:spec-style` and `npm run check:references` each exited 0, with
no finding. `git diff --name-only` against the merge base lists `ARCHITECTURE.md` and this file.
