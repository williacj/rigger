ABOUTME: Records how card 1625 drafted what a rigger setup-gate run tells the owner of an App an
earlier run requested, the row it withdrew, and how a test proves the secrets stay private.

# What a run tells the owner after an interrupted App creation

Card 1625 holds two gaps that round 3 on PR #1614 left. No row had any run tell the owner that an
interrupted creation may have left an App on GitHub (1614#issuecomment-7499667032). The proof of
`R-GATE-44` and `R-GATE-45` passed when both runs leaked the same fragment
(1614#issuecomment-7499687163), or wrote a secret outside the observed root
(1614#issuecomment-7499679797). Read at `origin/main` `07d7e994`. Done means every acceptance item
met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

## The choice

**Every run that asks the owner to confirm tells them, whatever earlier runs did.** An interrupted
run kept nothing, and its output may be lost. So a later run cannot tell a repository with a
leftover App from one without. `R-GATE-101` has the run say what is true in both: an App an earlier
run requested may exist, no run's output named it, there may be more than one, and the run cannot
tell. The row promises no detection, so it holds in a fresh clone and after a run that stopped
unsure alike.

**A run that does not ask says nothing of it.** That is a run that refuses first, or one that keeps
the App `gate` names. Neither requests an App. After a refusal, the next run that asks says it.

**Only a repository a user owns is in.** The card puts an App owned by an organization, or by
another account, out as unmeasured. A run on an organization's repository could name no measured
page, so `R-GATE-101` does not reach it.

**"Earlier runs:" rows sit beside the others.** Every run given no App id meets one, and the App table has a later
row decide over its first two. So the section says these rows decide nothing but what the owner is
told.

**What a later run does follows from that run's own state.** Four rows said without condition that a
later run asks again, creates another App or keeps one. A later run can meet a conflict or a refused
read instead, so the section now has that run's own rows decide, and three of the four are reworded.

**A run that ends does what the row for its ending gives.** The new row for GitHub refusing a
request overlaps the row for a run that reports that refusal and exits. The section now says which
of the two a run that ended meets.

## Rows withdrawn and added

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-78`, and `### R-GATE-78 — Creating the gate App` | `R-GATE-100`, `### R-GATE-100 — Creating the gate App` | the row's text is unchanged but its heading. The table gains a row in scope for GitHub never creating the App, two rows out of scope by the App's owner, and eight rows for earlier runs. Its two rows for an App GitHub created now hold for a user-owned App |

`R-GATE-101` and `R-GATE-102` are new. `R-GATE-80` keeps its id, since only the heading it cites
changed. `R-GATE-44`, `R-GATE-45`, `R-GATE-46` and `R-GATE-53` are unchanged.

## What a test claiming each new row asserts

The change card cut after ratification claims each (`D17` rule 6.1).

| Id | The test asserts | A run that fails it |
|---|---|---|
| `R-GATE-100` | as `R-GATE-78` in `docs/journal/2026-12-13-1626-1652-setup-gate-late-refused-read.md`: the output holds the confirmation request once, and the App is created after the one confirmation | one that asks twice |
| `R-GATE-101` | on a user-owned repository, the output before the confirmation request says each of the row's four things. The cases are: a first run; a run after one, and after two, stopped by a signal between the creation request and naming an App; the same in a fresh clone; and a run after one whose creation request went unanswered. In a run that meets a conflict, and in one that keeps an App, the output holds neither that text nor a confirmation request | one that says it only where the checkout shows an earlier run, or says it after asking |
| `R-GATE-102` | in each case where `R-GATE-101` has the run speak, the output names the page listing the owning user's GitHub Apps and tells the owner to look there and delete from there. On a real host, that page lists an App created under that user | one that says an App may exist and names no page |

## How a test proves `R-GATE-44` and `R-GATE-45`

This replaces the comparison of two runs in
`docs/journal/2026-12-07-1327-1581-gate-app-one-confirmation.md`. The test knows each secret it
seeds, so it searches for the secret's text instead of comparing runs.

**The seeds.** The GitHub stand-in hands the run four secrets, drawn anew for each run:

- the confirmation's code, the webhook secret and the client secret, each 40 random hexadecimal
  characters;
- the private key, a fresh 2048-bit RSA key in PEM form.

**The named length is 12 characters.** A searched window is any 12 consecutive characters of a
seeded secret, except those the fixed part below leaves out. Any longer leak holds one.

**The assertions.** Each fails on one searched window found:

- **`R-GATE-44`:** no window of the four secrets is in the run's whole standard output, its whole
  standard error, or the bytes of any file write under the repository or Rigger's state directory.
- **`R-GATE-45`, files:** no window of the private key, webhook secret or client secret is in the
  bytes of any file write, wherever the file lies.
- **`R-GATE-45`, forge:** no window of those three is in any write the forge's stand-in received,
  except the one write of `GATE_APP_PRIVATE_KEY` in `gate`. The same name written anywhere else is
  searched.
- **Out of root:** the run and the processes it starts attempt no file write outside the test's
  temporary root, `/dev/null` apart, whatever the bytes.

**The runs they judge.** One creates the App with every write accepted. The others are GitHub
refusing the creation, a credential write refused, and the creation request left unanswered, since
those print a reason and are where a secret could reach it.

**The control.** The test makes a second run with other secrets. It asserts that no searched window
of the first run's secrets is in the second run's standard output, standard error, file writes or
forge writes, its own write of `GATE_APP_PRIVATE_KEY` excluded. So each seeded secret shares no
substring of the named length with them.

**Why a window found is not there by chance.** The control rules out text every run writes. What is
left is text that varies between runs. The test fails where one run's observed writes pass 1 MiB, or
2^20 bytes. The three hexadecimal secrets give 87 windows, under 2^7, each matching random text with
chance 2^-48. The chance of any match is then under 2^-21, or one in two million. The key's
windows, under 2^11 of them at 2^-72 each, add under 2^-41. These are computed bounds, not
measurements. They take the varying text to be independent of the secrets.

Some of the key's windows hold text every such key shares, as the first characters of its body.
Such a window is in a write only where that write holds part of a private key's file. The run
handles one such file, so that too is a leak and no chance match.

**The fixed part left out.** Only the private key has one: its first line and its last, the PEM
armour, with the line break that joins each to the body. The search leaves out a window lying wholly
inside either. That text is the same for every key of the type, so it tells a reader nothing of this
key. A leak that also holds one character of the body, and is 12 characters long, holds a window
that is searched. The other three secrets are seeded with no fixed part, so nothing of them is left
out.

**A shorter leak is not caught.** A leak of 11 characters or fewer passes these assertions. So does
a secret written in another encoding, as base64 of the whole. `R-GATE-44` and `R-GATE-45` keep their
text, which bars every part of a secret at any length. The test's limit is a limit on its evidence,
and it licenses no shorter leak. The rows are met regardless where the run only ever handles each
secret whole, because then any leak carries the whole secret and the search finds it.

**Assumption, marked.** The flow's code cuts, masks and re-encodes no secret, outside the write of
`GATE_APP_PRIVATE_KEY`. The change card's judges read its code for that (`R-LOOP-5`). Code that
shows a secret's last four characters falsifies it, and breaks `R-GATE-44` whatever the test says.

## How the test sees every file write

The same method runs on each host the test runs on, macOS, Linux and WSL2, because it rests on Node
and no host tool. It has three parts:

1. **A recorder in every process.** The test loads a module into the run's Node process before
   Rigger's own code. It wraps each call of Node's file API that writes, opens for writing, renames,
   copies or links, file handles and streams included. It records the file's path, with every
   symbolic link resolved, and the bytes, before the call is made. So a write later deleted or
   overwritten is still searched, and so is one the host refuses and the run ignores.
2. **Only Node processes.** The recorder starts the test's own Node stand-in in place of each
   program the run names, as `gh`, `git`, the browser's opener and the process-table reader. It
   refuses any other program and records that it did, which fails the test. It loads itself into
   each process it starts, whatever environment the run gives that process.
3. **Node's permission flags.** Each process runs with `--permission` and `--allow-fs-write` for the
   test's temporary root alone. Node then refuses a write outside it that the recorder has no wrapper
   for.

The recorder's log and the stand-ins' records are the test's own writes and are not searched. Before
it judges a run, the test plants one write through each wrapped call, inside the root and outside it,
and fails where the recorder misses one. It also fails, and does not skip, on a host where Node lets
a planted write outside the root through with the recorder off.

A stand-in replaces the real `gh` and `git`. So this shows nothing of what those programs write
themselves.

### What I ran

I built a throwaway version and ran it on 2026-12-15, on macOS with Node v26.13.0. It is not
committed. Each fault was planted in a small run that handles four seeded secrets. Linux and WSL2
are not measured; the planted writes above are what shows the method there.

| Planted in the run | What failed |
|---|---|
| nothing | nothing |
| the same 12 characters of both runs' webhook secrets, at one position, written to standard error in both (1614#issuecomment-7499687163) | `R-GATE-44`'s assertion in both runs, though the two standard errors were identical once Node's own warning had its process id removed |
| the webhook secret written outside the temporary root, the error ignored (1614#issuecomment-7499679797) | `R-GATE-45`'s file assertion, and the out-of-root assertion; no file landed |
| the same through a symbolic link inside the root | the same two; Node's flags let this one land, so the recorder alone catches it |
| the client secret written to a file then deleted, by `writeFile` and by a file handle; the webhook secret, by a stream | both rows' file assertions |
| a program that is not a stand-in | the refused program |
| a child given an empty environment, writing outside the root | the out-of-root assertion |
| 12 characters of the webhook secret in another forge write | `R-GATE-45`'s forge assertion |
| the key's first line and one character of its body, to standard output | `R-GATE-44`'s assertion |
| the key's first line alone | nothing, as the fixed part is left out |
| 12 characters of the code, to standard error | `R-GATE-44`'s assertion |
| 11 characters of the code, to standard error | nothing, as stated above |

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

## Out of scope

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
