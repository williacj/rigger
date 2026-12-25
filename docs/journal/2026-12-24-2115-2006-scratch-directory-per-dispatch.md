<!-- ABOUTME: Records why each dispatch gets a scratch directory of its own, which sentences of the ARCHITECTURE.md text the maker derived, and what the text leaves to the card that builds it. -->
# A scratch directory for each dispatch

Card #2006 has `ARCHITECTURE.md` say where a dispatch's scratch directory lies and what removes it.
The architect's attack settled the rulings before this work began, by reading only. The paragraphs on
the escalation label and on a checkout are the card's text word for word. The rest is written from
its rulings.

## Why a path for each dispatch

`R-WORK-78` retains some leftovers, and `R-WORK-26` refuses a dispatch whose path holds a retained
checkout. A path that dispatches share therefore cannot meet `R-WORK-45`, however well the engine
clears it. The new name is longer by 39 characters: a hyphen, then the id `d-` and a UUID that
`src/scheduling/loop.mjs` mints. Nobody has measured whether an agent CLI meets a path limit there.

## Why `R-WORK-78` replaces `R-WORK-71`

`R-WORK-71` retained a checkout that a process outside the dispatch put in the scratch directory. The
card's four conditions show whose directory it is, never who made a checkout there, so the engine
would have removed one the requirement keeps. The owner ruled the directory the dispatch's alone
(PV-U108 on #1542): where the conditions hold, the checkout goes with it, whoever put it there. That
changes what must be true, so the register's preamble gives the row a new id. No test claims
`R-WORK-78` yet; #2007 is to claim it.

An earlier draft of the label paragraph fell back to the pull's read when the last one failed. That
would have removed a directory a read since then had shown must stay, so the latest read that
succeeded now stands.

## What the text says beyond the card's words

Each is derived from a row or a neighbouring passage, and a judge should look at it as such.

- **The label at a retry.** The card has a retry read a leftover again "by the rules of the removal".
  The text says those rules include the label read, except where `R-WORK-35` removes the card's
  directories. `R-WORK-78`'s row for the escalation label gives both halves.
- **The old shared path.** The text says `R-WORK-35` or `R-WORK-56` may still remove a directory
  there, because `R-WORK-78`'s row for leftovers from before it says so.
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

- `dispatchRole` throws on a sign before it reaches `keepOutput`, and `src/scheduling/activities.mjs`
  rejects there when a role's preparation fails. The removal has to run on both paths.
- `R-WORK-78`'s row for a failed read that has not settled waits on the drafts of #1514.

## Checks

On macOS, over this text, each of these exited 0: `npm run lint:spec-style`,
`npm run check:references`, `npm run check:ids` and `npm run matrix:check`. A script applied the
card's four edits to the merge base's `R-WORK-71.md` and compared the result with `R-WORK-78.md`, and
compared the retired row and table with the originals. Both matched. `git diff --name-only` against
the merge base lists only paths in "Lands in".
