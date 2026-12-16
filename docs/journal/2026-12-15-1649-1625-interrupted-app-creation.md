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
has the run say what is true with a leftover App and without one: an App an earlier run requested
may exist, no run's output named it, there may be more than one, and the run cannot tell. The row
asks for no detection, so it holds in a fresh clone and after a run that stopped unsure alike.

**A run that does not ask says nothing of it.** That is a run that refuses first, or one that keeps
the App `gate` names. Neither requests an App. After a refusal, the next run that asks says it.

**Only a repository a user owns is in.** The card puts an App owned by an organization, or by
another account, out as unmeasured. A run on an organization's repository could name no measured
page, so `R-GATE-101` does not reach it.

**"Earlier runs:" rows sit beside the others.** Every run given no App id meets one, and the App
table has a later row decide over its first two. So the section says these rows decide nothing but
what the owner is told.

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
| `R-GATE-78`, and `### R-GATE-78 — Creating the gate App` | `R-GATE-100`, `### R-GATE-100 — Creating the gate App` | the row's text is unchanged but its heading. The table gains a row in scope for GitHub never creating the App, two rows out of scope by the App's owner, and eight rows for earlier runs. Its two rows for an App GitHub created now hold for a user-owned App |

`R-GATE-101`, with its conditions `R-GATE-103` to `R-GATE-105`, and `R-GATE-102` are new.
`R-GATE-80` keeps its id, since only the heading it cites changed.

## What a test claiming each new row asserts

The change card cut after ratification claims each (`D17` rule 6.1).

| Id | The test asserts | A run that fails it |
|---|---|---|
| `R-GATE-100`, the one confirmation | as `R-GATE-78` in `docs/journal/2026-12-13-1626-1652-setup-gate-late-refused-read.md`: the output holds the confirmation request once, and the App is created after the one confirmation | one that asks twice |
| `R-GATE-100`, GitHub never creating the App | with `gate` holding `GATE_APP_ID` alone, and the run stopped by a signal after it sends its creation request and before its output names an App. In one case the request never reaches GitHub's stand-in, and in the other the stand-in refuses it after the run has stopped. In both, the stand-in holds no App from that request, and `gate` reads back as the run found it, `GATE_APP_ID` included and `GATE_APP_PRIVATE_KEY` absent | one that removes the `GATE_APP_ID` it found before it sends its creation request, and is then stopped |
| `R-GATE-101` | on a user-owned repository, the output before the confirmation request says each of the row's four things. The cases are: a first run; a run after one, and after two, stopped by a signal between the creation request and naming an App; the same in a fresh clone; and a run after one whose creation request went unanswered | one that says it only where the checkout shows an earlier run, or says it after asking |
| `R-GATE-103` | a run given no App id, with `gate` holding `GATE_APP_ID` alone, says it before asking | one that takes the `GATE_APP_ID` it found as an App id given, and says nothing |
| `R-GATE-104` | a run that asks, and whose next read the forge refuses, has said it before asking. A run that meets a conflict, and one that keeps an App, say nothing of it and ask for no confirmation | one that says it only once GitHub has created its App, or one that says it and then refuses for the conflict |
| `R-GATE-105` | where the repository's owner is a user, a run that asks says it before asking. The table marks an organization's repository out, so the test asserts nothing there | one that takes a user's repository for an organization's, and says nothing |
| `R-GATE-102` | in each case where `R-GATE-101` has the run speak, the output names the page listing the owning user's GitHub Apps and tells the owner to look there and delete from there. On a real host, that page lists an App created under that user | one that says an App may exist and names no page |

## Assumptions to falsify

- **GitHub has a page listing a user's GitHub Apps, from which the owner deletes one.** GitHub's
  "Deleting a GitHub App", read 2026-12-15, goes from the list under "Developer settings", "GitHub
  Apps", to the App and its deletion. The spike's owner opened that list after deleting its Apps and
  counted none of them (`docs/spikes/app-manifest-flow-on-loopback.md`, "D1, and every App the spike
  created"). The spike did not record the list showing an App that exists. A user-owned App missing
  from the list falsifies it, and `R-GATE-102` then needs another page.
- **The owner can tell a leftover App from the others on that page.** The rows do not say how. A
  list where they cannot falsifies it. How the owner recovers is the structure card's.

## What it costs

- Every run that asks for a confirmation prints the warning, a first run included, where there is
  nothing to find.
- A run given no App id that keeps an App says nothing. So where an interrupted run was followed by a
  run given an App id, no later run that keeps that App mentions the leftover one.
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

## Out of scope

- **How a test proves the creation's secrets are not disclosed.** #1756 holds it.
- **An App owned by an organization, or by an account other than the repository's owner.** Both are
  unmeasured.
- **The row for an unconfirmed creation request.** It is unchanged. It has that run name "the
  account's GitHub Apps" for either kind of owner, as ratified by #1652.
- **How a run finds a leftover App, and how the owner recovers.** The structure card holds them.
- **The code and its tests.** Change cards cut from the ratified rows hold them.
- **A run given an App id.** The card leaves it out.

## Checks at the head

`npm run lint:spec-style`, `npm run check:references`, `npm run check:ids` and
`npm run matrix:check` each exit 0.
