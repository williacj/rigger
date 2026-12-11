ABOUTME: Card 1514: proposed R-STATE rows under which one process-table read that fails does not stop a run, a run claims again once its signs are shown gone, and a sign is named as it arises.

# Card 1514: a failed read stands as a sign only after a retry

The pull request proposes `R-STATE-40` to `R-STATE-49` and `R-WORK-67`. They replace `R-STATE-30`, `R-STATE-32`, `R-STATE-36` and `R-WORK-44` once the owner withdraws those, and they leave `R-STATE-37` and `R-STATE-28` as they are.

`R-WORK-67` came from reading the rows against the rest of the register, not from the card. A failed read that does not stand yet is no sign, so `R-WORK-44` would remove the dispatch's scratch directory. That removal would then settle the failure without any read showing its processes gone.

Emend's public event record at `273cdc44`, lines 13543 to 33432 (#1418's window), holds three `descendants.unread` events and no `directory.unread` or `group.killed`. Each of the three named the census "the process-table read timed out after 5000 ms". Each one's dispatch is named in a `read` sign of a later `sign.stopped`. The three dispatches all ran from 08:52:16Z to 08:58:02Z on 2026-11-26. So one whole-table read that timed out could have raised all three signs, but the record cannot show it, because it records no read that succeeded.

A sign that stops a run stopped work for an hour each time in that window: twelve of its thirteen `sign.stopped` events came at hourly launchd starts. That cost is why the rows have a run claim again once a read in the same run shows the sign gone, instead of leaving it to the next start.

The 60 s bound is a judgment, not a measurement. Its premises are the record's 5 s read deadline, the architect's measured 18.1 ms longest whole-table read, and the 60 s exit timeout `launchctl print` reports on macOS 27.2. The pull request body sets them out.

Adding rows changes `docs/derived/test-matrix.md`, which the card's "Lands in" does not name. Leaving it stale fails `npm run matrix:check`, so it was regenerated.

The first review round found three things. The copied `R-WORK-67` table repeated two concrete historical records that the card does not predeclare, so the copies now state each case generically. The escape row of `### R-STATE-41` would have excused a descendant a read had already shown, so it is now limited to one no read showed, and a new row keeps every duty `R-STATE-29` owes a shown one. Draft B asked for proof of rows that only draft C's reads can reach, so the rows "after the failure stood" moved to C. Draft A also named a kind that dispatches the pm, so it now names `structure`.

The first attempt at this card could not fetch the record; #1551 allowed `git fetch`, and this dispatch fetched it into `FETCH_HEAD` without writing a ref.
