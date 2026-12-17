ABOUTME: Records how card 1763 placed the path on which rigger setup-gate creates the gate App and
waits for its installation: the rows placed, the change cards, the budget, and what the delta rests on.

# Placing how `rigger setup-gate` creates the gate App

Card 1763 asks `ARCHITECTURE.md` to place the browser's confirmation, the requests made with the App's
own credentials, the wait for its installation, and the secrets they carry. Read at `origin/main`
`b3ff6b53`. The delta is a proposal until the owner's marker and merge (`D37` rules 4 and 7).

Each choice is in `ARCHITECTURE.md`, "Creating the gate App", with what would reverse it. None needed a
decision file, since each is a placement within that section.

## What was measured for it

- **`curl`'s command line.** The coordinator's measurement, in the owner's ruling
  (1763#issuecomment-7790539164).
- **`curl`'s answers.** On 2026-12-16, macOS 27.2.1, `curl` 8.7.1, a local server and fake values, with
  `curl -q --config -`:
  - a 201, a 302 and a 404 each exited 0, and the 302 was not followed;
  - a 201 whose body was cut short printed the status and exited 18;
  - a refused connection printed status 000 and exited 7;
  - an unknown option exited 26, and `curl`'s message quoted that option's name.

  So the App side takes the status `curl` writes as the answer's, treats a body as whole only where
  `curl` exits 0, and quotes none of `curl`'s output.
- **`open` and its group.** On the same host, `/usr/bin/open` started an application made for the
  measurement. It exited 0 in 61 ms. After its group was killed, the application ran on, with parent 1
  and a group of its own. Given an address no application opens, `open` exited 1. No browser was opened.

No request went to GitHub's App endpoints.

## Where each live row is placed

"Creating" is "Creating the gate App". "Provisions" is "What the owner provisions", whose text about a
run that writes the settings is #1764's. A row marked "output" needs no structure beyond the verb,
`src/cli/setup-gate.mjs`, printing it.

| Row | Placed by |
|---|---|
| `R-GATE-40`, `R-GATE-41`, `R-GATE-42` | Creating, "What the browser asks GitHub for" |
| `R-GATE-43` | No structure: the verb takes no key file where it is given no App id |
| `R-GATE-44`, `R-GATE-45` | Creating, "Where each secret goes", "The tool" and "A refusal's reason"; "L0's call events". #1756 proves them |
| `R-GATE-46` | Creating, "From the answer to the first setting" and "The pages the run names" |
| `R-GATE-49` | Creating, "The receiver", "Opening the browser", "Each call's deadline", "What the request to create the App hands the verb" and "A refusal's reason" |
| `R-GATE-50` | Creating, "The receiver" |
| `R-GATE-52`, continued by `R-GATE-58`, `R-GATE-59` | Creating, "Before the run asks" |
| `R-GATE-53` | Creating, "From the answer to the first setting" |
| `R-GATE-54`, continued by `R-GATE-61` to `R-GATE-64` | Provisions, which has the verb and `doctor` read through one module |
| `R-GATE-55`, `R-GATE-56` | Output of a run given an App id. Provisions |
| `R-GATE-57` | Creating, "Opening the browser" and "A browser on another host" |
| `R-GATE-60` | Creating, "Before the run asks"; Provisions |
| `R-GATE-65` | Creating, "Where each secret goes": the verb hands the settings-write side the created App's key |
| `R-GATE-69` | Creating, "From the answer to the first setting" |
| `R-GATE-71` | Provisions; Creating, "Before the run asks" |
| `R-GATE-74` | Provisions |
| `R-GATE-76` | "Signs of an earlier dispatch's process"; Creating, "Before the run asks" |
| `R-GATE-79` | Creating, "Before the run asks", for a run that asks; Provisions for any other |
| `R-GATE-80` | Creating, "Before the run asks" |
| `R-GATE-81` | Output. The forge's reason comes from the settings-write side, which #1764 places |
| `R-GATE-82`, continued by `R-GATE-87`, `R-GATE-88` | Creating, "What the request to create the App hands the verb" and "Waiting for the installation"; #1764 for a setting's write |
| `R-GATE-83`, `R-GATE-84` | Creating, "What the request to create the App hands the verb"; #1764 for a setting's write |
| `R-GATE-85`, continued by `R-GATE-89`, `R-GATE-93` to `R-GATE-95` | Creating, "The pages the run names" |
| `R-GATE-86` | Output |
| `R-GATE-90` | Creating, "What the browser asks GitHub for", "From the answer to the first setting" and "The owner's kind" |
| `R-GATE-91` | Output, from the answers the App side and the settings-write side hand the verb |
| `R-GATE-92`, continued by `R-GATE-96` to `R-GATE-98` | Provisions and "L0's call events", which #1764 brings into line |
| `R-GATE-101`, continued by `R-GATE-103` to `R-GATE-105` | Creating, "Before the run asks" for who owns the repository, and "Opening the browser" for the order |
| `R-GATE-102` | Creating, "The pages the run names": the list of the account's Apps, composed from the repository's owner the run read before it asked |
| `R-GATE-106` | "Boundary rules", rule 2, the settings-write side; Provisions |
| `R-GATE-107`, continued by `R-GATE-66`, `R-GATE-68`, `R-GATE-99` | Creating, the whole section |
| `R-GATE-108`, continued by `R-GATE-109` to `R-GATE-112` | Creating, "Waiting for the installation"; "Before the run asks" for `R-GATE-110` |
| `R-GATE-113` | Creating, "Waiting for the installation" and "The pages the run names" |
| `R-GATE-114` | Creating, "Each call's deadline", "Waiting for the installation" and "The App's token" |
| `R-GATE-115`, `R-GATE-116` | Creating, the table of answers under "Waiting for the installation" |
| `R-GATE-117` | Creating, "Waiting for the installation" |
| `R-GATE-118` | Output |

No live row is numbered `R-GATE-38`, `R-GATE-39`, `R-GATE-47`, `R-GATE-48`, `R-GATE-51`, `R-GATE-67`,
`R-GATE-70`, `R-GATE-72`, `R-GATE-73`, `R-GATE-75`, `R-GATE-77`, `R-GATE-78` or `R-GATE-100`.

## The change cards

This is my ruling on the decomposition (`D18` rule 5). It covers both paths, and each card waits for this
card and #1764. An L0 or L1 card claims no `R-GATE` row, since each row speaks of a run of the verb.
Its tests prove the contracts `ARCHITECTURE.md` states.

| Card | Layer | Lands in | Depends on | Claims | Estimate |
|---|---|---|---|---|---|
| C1. The settings-write side and its runner, standard input through `throughL0`, `settings.created`, the read of the repository's own rulesets, and the read of a branch's rules with their sources | L0 | `src/substrate/forge/settings-write.mjs`, `src/substrate/forge/runners.mjs`, `src/substrate/forge/read.mjs`, `test/` | — | none | 250 |
| C2. The two tests that answer descent | L1 | `src/execution/run.mjs`, `test/` | — | none | 50 |
| C3. The verb given an App id and key file, its help line, and `README.md`'s line for it | the CLI | `src/cli/setup-gate.mjs`, `src/cli/verbs.mjs`, `src/cli/doctor.mjs`, `README.md`, `test/` | C1, C2 | `R-GATE-55`, `R-GATE-56`, `R-GATE-71`, `R-GATE-74`, `R-GATE-76`, `R-GATE-79`, `R-GATE-81`, `R-GATE-82`, `R-GATE-83`, `R-GATE-84`, `R-GATE-87`, `R-GATE-88` for a setting's write, `R-GATE-91`, `R-GATE-92`, `R-GATE-96` to `R-GATE-98`, `R-GATE-106`; and `R-GATE-11` to `R-GATE-15`, `R-GATE-18` to `R-GATE-21`, `R-GATE-23` to `R-GATE-25`, `R-GATE-28` to `R-GATE-35`, `R-GATE-37` | 260 |
| C4. The App side and its runner: the manifest, the request that creates the App, each call's deadline on the verb's clock, the signed token, the read of the installation, the owner's kind through `read.mjs`'s exported mapping, and the pages' addresses | L0 | `src/substrate/forge/app.mjs`, `src/substrate/forge/runners.mjs`, `src/substrate/forge/read.mjs`, `test/` | C1, for standard input | none | 110 |
| C5. The receiver and the browser's opener | L0 | `src/substrate/confirmation.mjs`, `src/substrate/browser.mjs`, `test/` | — | none | 75 |
| C6. The verb given no App id: it keeps an App, or asks, creates one, names it and makes its settings hold. `README.md` gains `curl` as a prerequisite and as a tool Rigger makes network calls through | the CLI | `src/cli/setup-gate.mjs`, `src/cli/verbs.mjs`, `README.md`, `test/` | C3, C4, C5 | `R-GATE-40` to `R-GATE-43`, `R-GATE-46`, `R-GATE-49`, `R-GATE-50`, `R-GATE-52` to `R-GATE-54`, `R-GATE-57` to `R-GATE-66`, `R-GATE-68`, `R-GATE-69`, `R-GATE-80`, `R-GATE-85`, `R-GATE-86`, `R-GATE-88` for the request to create the App, `R-GATE-89`, `R-GATE-90`, `R-GATE-93` to `R-GATE-95`, `R-GATE-99`, `R-GATE-101` to `R-GATE-105`, `R-GATE-107` | 110 |
| C7. The wait for the installation, and the `README.md` line `docs/journal/2026-12-16-1021-1643-waiting-for-the-installation.md` pins | the CLI | `src/cli/setup-gate.mjs`, `README.md`, `test/` | C6 | `R-GATE-107`'s fourth table, `R-GATE-108` to `R-GATE-118` | 50 |

#1585's three cards stand, as C1, C2 and C3, each with the ids and text #1764 brings up to date. None
was filed. C3's `README.md` line is the one for a run given an App id alone, and C7's replaces it.

- **#1756** claims `R-GATE-44` and `R-GATE-45`, and depends on C6.
- **C6 alone leaves `R-GATE-108` unmet** for a run that creates the App on a user's repository. So no
  release should carry C6 without C7.
- **C4 and C5 change `test/network-boundary.test.mjs`.** Its tables admit neither `curl`, `open` nor
  `node:http` today. Each card's filer settles the grant that change needs.
- **C3, C6 and C7 change `README.md`**, so each needs the owner's marker.

## The budget

Measured at the head with `npm run budget:package`, its output summed by directory. The head changes no
source file, so `b3ff6b53` counts the same. `gate.mjs` is counted in its own row. The estimates are judgments, sized against modules this repository holds:
`repository-write.mjs` is 124 lines, `verdict.mjs` 142 and `runners.mjs` 294, by the same command.

| Row | Measured | Row at `b3ff6b53` | The cards add | Reserved for the re-platform | Expected | Proposed row |
|---|---|---|---|---|---|---|
| L0 | 3,323 | 3,620 | 435: C1, C4, C5 | 200 | 3,958 | 3,960 |
| L1 | 1,374 | 1,400 | 50: C2 | — | 1,424 | 1,430 |
| L2 | 1,791 | 1,800 | — | — | 1,791 | 1,800 |
| The gate | 37 | 100 | — | — | 37 | 50 |
| L3 | 1,588 | 2,000 | — | 300 | 1,888 | 2,000 |
| L5 | 529 | 600 | — | — | 529 | 550 |
| L6 | 0 | 110 | — | — | 0 | 110 |
| CLI and config | 2,403 | 2,370 | 420: C3, C6, C7 | — | 2,823 | 2,830 |
| **Package** | **11,045** | **12,000** | **905** | **500** | **12,450** | **12,730** |

"Reserved" is what "Budgets" moved to those rows for the Temporal adapter, the workflows, the
activities and the workers. L0 was given 250, and `src/substrate/temporal.mjs` spends 50 of it. I
count L3's 300 as unspent, since no module "Where each part lives" names for it is at `b3ff6b53` but
`loop.mjs`.

**The package total rises.** The seven cards alone reach 11,950, under 12,000 by less than the error in
the estimate. With what the re-platform is still owed, they pass it. No split of 12,000 holds both, so
the delta proposes 12,730. The other choices are to delete as much as is added, or to take the
re-platform's lines. The CLI and config row is already 33 over before any card lands. The total could
come back down at #1603's switch-over, if it deletes more of the v0 loop than the workflows add.

## What each spike left unproved

From `docs/spikes/app-manifest-flow-on-loopback.md`, "Scope edges, unproved":

| Bullet | Does the delta rest on it? | What would falsify it |
|---|---|---|
| an organization-owned App | Yes: the address the page sends to, and the three pages the run names, for an organization | Any of those addresses answering 404 for an organization's owner, or the creation's answer naming no owner of the kind `Organization` |
| a public App | No: the App is not public (`R-GATE-41`) | — |
| WSL, or any host but the owner's laptop | Yes: the receiver's address form on other macOS hosts, and on WSL2 and Linux, where the owner opens the address | A browser on such a host that does not reach the run's `127.0.0.1` |
| any browser other than Edge 158 | Yes: the owner's browser may be another | A browser that does not follow GitHub's redirect to `http://127.0.0.1` |
| GitHub Enterprise | No: every address is on `github.com` or `api.github.com` | — |
| an owner confirming more than an hour after the manifest was POSTed | No: the run stops waiting at one hour from asking, before that | — |
| installing a never-exchanged App | No: the run names the installation page only after the App exists | — |
| an `https` loopback `redirect_url` | No: the address is `http` | — |

From `docs/spikes/app-owner-and-installation-read.md`, "Scope edges, unproved":

| Bullet | Does the delta rest on it? | What would falsify it |
|---|---|---|
| every organization cell, O1 to O5 | Yes, for the creation's answer naming the organization, and for the organization's pages. No, for the read of the installation, which that run never makes (`R-GATE-117`) | As the first spike's first bullet |
| an organization member who is not an owner | No: GitHub's page decides whether that person may create the App, and the run sees a confirmation or none | — |
| an enterprise-owned App, and GitHub Enterprise | No | — |
| an installation a person other than the App's owner requests | No: the run reads only whether the App is installed | — |
| any host but the owner's laptop, and any browser but Edge 158 | Yes, as the first spike's third and fourth bullets | As those bullets |
| an App installed on every repository | Yes: a 200 naming the App is taken to show it on the configured repository | A 404 for a configured repository that such an installation covers |
| an App installed on another repository and not the scratch repository | Yes: that read is taken to answer 404 | A 200 for a repository the installation does not cover |
| an App installed on the scratch repository and other repositories | Yes: a 200 is taken to show the configured one | A 404 for a repository the installation covers |
| the App's own read of its installation refused or failing for a reason other than the App not being installed | Yes: an error status other than 404 is taken as a refusal, and a 404 as no installation, with no cause given | A refusal GitHub answers with 404 or a success status |

## Rows the delta implies

No live row holds these states fully. Each is the PM's to propose, and none changes a live row:

- **GitHub confirms the App's creation with an answer the run cannot use**, lacking the id, the slug, the
  owner or a key that loads. `R-GATE-86` gives part of it, and no row says what the run names.
- **The request to create the App is never sent**, as where the host has no `curl`. No App exists, and the
  run is not unsure.
- **The receiver cannot listen**, so the run cannot ask.
- **GitHub refuses the request to create the App with a reason that quotes the code.** `R-GATE-107`'s
  refusal row has the run name GitHub's reason, and `R-GATE-44` has it write no part of the code. Both
  cannot hold for such a reason. The delta withholds it, names the status, and says why. A row could
  settle which governs.
- **The event sink refuses the `call.end` of an App call.** The delta has the run name the unrecorded event
  and go on. No row gives its exit status.

## What it costs

- The run holds the App's key in memory until the wait ends, and `curl` is one more tool on the host.
- A read of the installation, or a refusal of the App's creation, records `ok` where GitHub answered an
  error, since `curl` exits 0. The substrate fault rate counts fewer faults for it than for `gh`, and up
  to 360 reads in one run enlarge its denominator.
- On Linux and WSL2 the owner opens the address by hand.
- The browser's own history keeps the confirmation's address, with the code. That is outside what Rigger
  writes. A code GitHub has already created the App from created none when the first spike sent it again
  (E3).

## Left as found

The settings text #1764 owns, its withdrawn ids included, is untouched. "Budgets" lists the external
systems L0 has an adapter for, and leaves out the Temporal Service. That predates this card.
