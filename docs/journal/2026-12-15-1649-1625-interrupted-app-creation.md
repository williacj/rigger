ABOUTME: Records how card 1625 drafted what a rigger setup-gate run tells the owner of an App an
earlier run requested, the row it withdrew, and what a test claiming each new row asserts.

# What a run tells the owner after an interrupted App creation

Round 3 on PR #1614 found that no row had any run tell the owner that an interrupted creation may
have left an App on GitHub (1614#issuecomment-7499667032). Card 1625 asks for those rows. Read at
`origin/main` `07d7e994`. Done means every acceptance item met at the head.

How a test proves the creation's secrets are not disclosed was this card's too, until round 1 on
PR #1755. #1756 holds it now, and `R-GATE-44` and `R-GATE-45` are unchanged here.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

## The choice

**Every run that asks the owner to confirm tells them, whatever earlier runs did.** No row has an
interrupted run leave word of its App for a later run, and its output may be lost. So `R-GATE-101`
has the run say what is true with a leftover App and without one: earlier Apps may exist, and the
run cannot tell whether any does. The row asks for no detection, so it holds in a fresh clone and
after a run that stopped unsure alike.

**One definition fixes which Apps that is.** The section defines an earlier App once: one that
exists under the user who owns the repository, created from an earlier run's request for it. The
warning, the page and each row in scope speak of that set and no other. That user's page lists every
App in it. An App under another account is outside it in every history, a mixed one included.
Whether a run named the App does not matter, since a named App can still be there.

**The run gives no advice to delete.** The set can hold an App still in use. A run completes, its App
is installed, and the ruleset is pinned to it. The owner then removes only the private key from
`gate`, and the next run asks. That App is an earlier one, and deleting it would break the gate. So
no row added or changed here has a later run tell the owner to delete an App, as the owner ruled on
2026-12-15. #1759 holds that advice.

**A run that does not ask does not say so.** One that keeps the App `gate` names is such a run, and
so is every other run that exits without asking. The next run that asks says it.

**Only a repository a user owns is in.** The card puts an App owned by an organization, or by
another account, out as unmeasured. A run on an organization's repository could name no measured
page, so `R-GATE-101` does not reach it.

**The section has three tables, with a column for each condition.** The second holds a run that left
its request interrupted, by when GitHub created the App and who owns it. The order of precedence
reads it with the first. The third holds what a run tells the owner of earlier Apps, and decides
nothing else.

**A run's value in the third table turns on whether it asks.** A run that has asked stays an asking
run, whatever refuses it afterwards. One that keeps an App has its own value. Every other run that
exits without asking has the last value, whatever the reason, so no list of reasons has to be
complete. A run that refuses before it asks is one.

**What a later run does follows from that run's own state.** Four rows said without condition that
a later run asks again, creates another App or keeps one. A later run can meet a conflict instead,
so the section has that run's own rows decide, and three of the four are reworded. A later run that
refuses before it asks asks for nothing. One that asks and then creates no App, as where the forge
refuses a read after the ask, keeps its own row's outcome, as `R-GATE-80` already allows.

**A run that ends does what the row for its ending gives.** The new row for GitHub refusing a
request overlaps the row for a run that reports that refusal and exits. The section now says which
of the two a run that ended meets.

## Rows withdrawn and added

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-78`, and `### R-GATE-78 — Creating the gate App` | `R-GATE-100`, `### R-GATE-100 — Creating the gate App` | the row's text is unchanged but its heading. The rows for a run that left its request interrupted move to a second table. It gains a row in scope for GitHub never creating the App, and two rows out of scope by the App's owner. Its two rows in scope for an App GitHub created hold for a user-owned App. A third table gives what a run tells the owner of earlier Apps |

`R-GATE-101`, with its conditions `R-GATE-103` to `R-GATE-105`, and `R-GATE-102` are new.
`R-GATE-80` keeps its id, since only the heading it cites changed.

## What a test claiming each new row asserts

The change card cut after ratification claims each (`D17` rule 6.1).

| Id | The test asserts | A run that fails it |
|---|---|---|
| `R-GATE-100`, the one confirmation | as `R-GATE-78` in `docs/journal/2026-12-13-1626-1652-setup-gate-late-refused-read.md`: the output holds the confirmation request once, and the App is created after the one confirmation | one that asks twice |
| `R-GATE-100`, GitHub never creating the App | with `gate` holding `GATE_APP_ID` alone, and the run stopped by a signal after it sends its creation request and before its output names an App. In one case the request never reaches GitHub's stand-in, and in the other the stand-in refuses it after the run has stopped. In both, the stand-in holds no App from that request, and `gate` reads back as the run found it, `GATE_APP_ID` included and `GATE_APP_PRIVATE_KEY` absent | one that removes the `GATE_APP_ID` it found before it sends its creation request, and is then stopped |
| `R-GATE-101` | on a user-owned repository, the output before the confirmation request says what an earlier App is, that one or more may exist, and that the run cannot tell. The cases are: a first run; a run after one, and after two, stopped by a signal between the creation request and naming an App; the same in a fresh clone; and a run after one whose creation request went unanswered | one that says it only where the checkout shows an earlier run, or says it after asking |
| `R-GATE-101`, Apps under two accounts | two runs are stopped before naming their Apps, GitHub's stand-in creating App A under the repository's owner and App B under another account. The next run that asks says the Apps it speaks of are those under the repository's owner | one that says any App an earlier run requested may exist, whatever its account |
| `R-GATE-101`, an App a run named | a run is stopped before naming App A. The owner puts A's credentials in `gate`, a run keeps A and names its id, and the owner then removes both credentials. The next run that asks says earlier Apps may exist, in words that cover A | one that says only an App no run's output named may exist, or that says nothing since a run named A |
| `R-GATE-103` | a run given no App id, with `gate` holding `GATE_APP_ID` alone, says it before asking | one that takes the `GATE_APP_ID` it found as an App id given, and says nothing |
| `R-GATE-104` | a run that asks, and whose next read the forge refuses, has said it before asking. A run that meets a conflict, one that keeps an App, and one that stops unsure on an unconfirmed write before it asks, do not say it and ask for no confirmation | one that says it only once GitHub has created its App, or one that says it and then refuses for the conflict |
| `R-GATE-105` | where the repository's owner is a user, a run that asks says it before asking. The table marks an organization's repository out, so the test asserts nothing there | one that takes a user's repository for an organization's, and says nothing |
| `R-GATE-102` | in each case where `R-GATE-101` has the run speak, the output names the page listing the owning user's GitHub Apps and tells the owner to look for earlier Apps there. On a real host, that page lists an App created under that user | one that says an App may exist and names no page |
| `R-GATE-102`, Apps under two accounts | in the two-account case above, the output names the page listing the Apps of the repository's owner, and tells the owner to look there for that user's Apps | one that tells the owner to look there for every App earlier runs requested |
| `R-GATE-102`, an App a run named | in the named case above, the output names that same page, and the stand-in's list for it holds A | one that names no page once a run has named A |

## The assumption to falsify

**GitHub has a page listing a user's GitHub Apps, an App created this way among them.** GitHub's
"Deleting a GitHub App", read 2026-12-15, has the owner pick the App from the list under "Developer
settings", "GitHub Apps". The spike's owner opened that list after deleting its Apps and counted
none of them (`docs/spikes/app-manifest-flow-on-loopback.md`, "D1, and every App the spike
created"). The spike did not record the list showing an App that exists. A user-owned App missing
from the list falsifies it, and `R-GATE-102` then needs another page.

## What it costs

- Every run that asks for a confirmation prints the warning, a first run included, where there is
  nothing to find.
- A run given no App id that keeps an App does not say it. So where an interrupted run was followed by a
  run given an App id, no later run that keeps that App mentions the leftover one.
- The run names a page and does not say which App on it is a leftover, or whether one is in use.
  #1759 holds how the owner tells them apart.
- A run must read whether a user or an organization owns the repository before it asks. The order of
  that read is the architect's (`D18` rule 2).

## Round 1

All three judges ruled that PR #1755 needed revision. The card was then narrowed. What changed here:

- **A later run's own rows.** The section had every later run that creates no App ask for no
  confirmation, against the row for a read refused after the ask. It now says so only of a run that
  refuses before it asks.
- **No reason that fixes a mechanism.** A row said no run can name a leftover App, since none kept a
  record. `R-GATE-60` names it where the owner puts its credentials in `gate`. That sentence is
  gone, and so are three that said what a later run cannot tell or depends on.
- **`R-GATE-101`'s conditions** are continuation rows.
- **`R-GATE-100`'s assertions** gain the case where GitHub never creates the App.

## Round 2

All three judges ruled that PR #1755 needed revision again, for one class. The warning, the page and
the rows spoke of different Apps in some histories: one App under each of two accounts, and an App a
later run had named. The definition above replaces the wording each of them carried. The reviewer
also found several conditions in one State cell, and a table of their own, now the third, gives each a column.

I checked the final text over histories of none, one and two earlier requests, each interrupted or
unsure. Their Apps were never created, under the owning user, or under another account. Each App
was named since or not, and still there or deleted. Each history was read with a run that refuses,
keeps an App, or asks, and in a fresh checkout or not. In each, the Apps the run speaks of are ones
the named page lists, and every matching row of that table gives the same outcome.

## Round 3

All three judges ruled that PR #1755 needed revision. The card was then narrowed. What changed here:

- **No advice to delete.** `R-GATE-102` told the owner to delete earlier Apps, which reached an App
  the ruleset was still pinned to. It now names the page and has the owner look there.
- **A run is placed by whether it asks.** A run that asked, and then had a read refused before
  any write, matched both the asking rows and the refusing row. Each run now has one value, the
  last of them every other run that exits without asking. A run that a signal ends before it asks
  is in no row, since it prints nothing further.
- **The interrupted rows have a column for each condition**, in a table of their own.

I extended the check above with a completed App whose key was removed while the ruleset stayed
pinned to it, with a run refused after it asked, and with a run that stops unsure on an unconfirmed
write before it asks. The first is in the set the run speaks of, and no row has the run tell the
owner to delete it. The second matches asking rows alone. The third matches the row for exiting without asking, or for keeping an App where `R-GATE-52` applies.

## Out of scope

- **Any advice to delete an App, and how the owner tells a leftover from one in use.** #1759 holds
  both.

- **How a test proves the creation's secrets are not disclosed.** #1756 holds it.
- **An App owned by an organization, or by an account other than the repository's owner.** Both are
  unmeasured.
- **The row for an unconfirmed creation request.** It is unchanged. It has that run name "the
  account's GitHub Apps" for either kind of owner, as ratified by #1652.
- **How a run finds a leftover App.** The structure card holds it.
- **The code and its tests.** Change cards cut from the ratified rows hold them.
- **A run given an App id.** The card leaves it out.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references`, `npm run check:ids` and
`npm run matrix:check` each exit 0.
