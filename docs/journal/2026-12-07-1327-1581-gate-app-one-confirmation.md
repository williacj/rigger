ABOUTME: Records how card 1581's rows for creating the gate App in one browser confirmation were drafted, what they withdraw, and what the structure card must settle.

# Rows for creating the gate App in one confirmation

Card 1581 asks for the rows that let `rigger setup-gate`, given no App id, create the gate App
after the owner confirms once in the browser, so the owner never handles its private key. Read
at `origin/main` `778213ee`, which holds #1579's merge at `6e6d22e2` and spike #1582's at
`778213ee`. Done means every acceptance item met at the head and the deterministic suite green.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`D37` rules 4 and 7).

## What it adds, and where

The proposal adds `R-GATE-38` to `R-GATE-69`, and the table `### R-GATE-38 — Creating the gate
App`. `R-GATE-37` was the highest `R-GATE` id in either register at the base, and
`npm run check:ids` reports none allocated twice at the head.

The new path sits beside #1579's key-file path rather than replacing it. `R-GATE-65` reads every
row citing "the settings `R-GATE-10` names" with the created or kept App as the App given, and
its key as the key file's content. So `R-GATE-20`, `R-GATE-24` and `R-GATE-26` bind the new path
without being withdrawn. The card's item asking for a live row that the key-file path still
writes its settings is met by `R-GATE-10` itself, unchanged.

## The withdrawal

The owner withdrew `R-GATE-16` and `R-GATE-17` in their ruling on this card,
[1581#issuecomment-7385795286](https://github.com/williacj/rigger/issues/1581#issuecomment-7385795286).
#1579's merge gave those rows those same ids, and I matched them by meaning at the base:
`R-GATE-16` has every run name creating the App and installing it as the owner's two steps, and
`R-GATE-17` has every run say it cannot tell whether "the App id it was given" is installed.
Neither holds of a run that creates the App, so each moves to
`docs/spec/requirements-retired.md`, replaced under a new id scoped to a run given an App id:

| Withdrawn | Replaced by | What changed |
|---|---|---|
| `R-GATE-16` | `R-GATE-55` | holds of every run given an App id, not every run |
| `R-GATE-17` | `R-GATE-56` | holds of every run given an App id, not every run |

`### R-GATE-10 — The states setup-gate meets` cited `R-GATE-17` in one cell, and now cites
`R-GATE-56`. The cell's scope is unchanged, since that table holds runs given an App id.

## `R-GATE-10` to `R-GATE-37`, kept or withdrawn

| Id | Kept or withdrawn | Why |
|---|---|---|
| `R-GATE-10` | kept | the key-file path stays; the new path reads its settings through `R-GATE-65` |
| `R-GATE-11`, `R-GATE-37` | kept | `gate` and its branch policy are the same on both paths |
| `R-GATE-12` | kept | `GATE_APP_ID` holds the created or kept App's id, read through `R-GATE-65` |
| `R-GATE-13` | kept | the secret holds the created App's key, read through `R-GATE-65`; a kept App's secret is left unchanged (`R-GATE-60`) |
| `R-GATE-14`, `R-GATE-15` | kept | the ruleset and event policy do not depend on how the App came to exist |
| `R-GATE-16` | withdrawn | a run that creates the App leaves no creation step to the owner; replaced by `R-GATE-55` |
| `R-GATE-17` | withdrawn | a run that creates the App was given no App id; replaced by `R-GATE-56` |
| `R-GATE-18`, `R-GATE-30` to `R-GATE-33` | kept | they hold of a run given an App id; `R-GATE-54` and `R-GATE-61` to `R-GATE-64` state the gate line after a run given none |
| `R-GATE-19`, `R-GATE-20` | kept | both bind every run; `R-GATE-20` reads its settings through `R-GATE-65` |
| `R-GATE-21` | kept | it binds the key a run is given; `R-GATE-44` and `R-GATE-45` bind the key a run creates |
| `R-GATE-22` | kept | `R-GATE-51` adds that such a run opens no browser and creates no App |
| `R-GATE-23` | kept | `R-GATE-51` adds the same for a refused input |
| `R-GATE-24` to `R-GATE-27` | kept | each binds every run, through `R-GATE-65` where it cites `R-GATE-10`'s settings |
| `R-GATE-28`, `R-GATE-29`, `R-GATE-34`, `R-GATE-35` | kept | the conflict rules bind both paths; the new table says how a run creating the App reads "the App's id" |
| `R-GATE-36` | kept | `R-GATE-51` adds the same for a refused read; a kept App's run inherits it through `R-GATE-60` |

## The choices the rows make

**Refusals come first.** A run that `R-GATE-22`, `R-GATE-23`, `R-GATE-29` or `R-GATE-36`
refuses opens no browser, asks for no confirmation and creates no App (`R-GATE-51`). The
table's first two rows hold only where every read, write and creation is accepted, and any later
row decides over them. A run that keeps an App does what a run given that App id does
(`R-GATE-60`), so `R-GATE-10`'s refusals bind it unchanged.

**A rerun keeps the App.** A run given no App id, finding both credentials in `gate`, creates no
App and keeps the one named (`R-GATE-52`, `R-GATE-58` to `R-GATE-60`). That lets the owner repair
a run whose ruleset write was refused without handling the key. It is sound only if the
variable and the secret never name two Apps, so `R-GATE-53` forbids a run given no App id to
leave them so, at any write boundary and whether the run exits or ends. A pair mismatched by hand
or by a run given an App id is out of scope, because no run can read a secret's value.

**An App left behind is named, where the run learned of it.** The spike shows an App exists only
once its code is exchanged. A run names an App it creates, and where to delete it, before writing
any setting (`R-GATE-46`). A run that then exits non-zero says whether a later run keeps it
(`R-GATE-47`). A run ended between GitHub creating the App and the run naming it cannot name it,
and the table says so: the owner deletes it from the account's GitHub Apps.

**Installation directions only for an App the run keeps.** `R-GATE-48` gives a page where the
owner can install the App only once both credentials name it. A wrong-account App, or one whose
credential write was refused, gets none. The rows name no route: which page the structure card
links is its choice (`D18` rule 2).

**The run does not check the installation.** As on the key-file path, the owner installs after
the run. The run holds the App's key while it runs, and the spike read an installation with it
(E26). Waiting for the installation and checking it is a choice I left out as more than the card
asks; it is listed in the pull request as an open question.

**The wait is one hour.** GitHub's "Registering a GitHub App from a manifest" says all three
steps of the flow complete within one hour, so `R-GATE-49` waits at most that long. What GitHub
does with a code after that hour is the spike's to report, and the table refers to it.

## The three gaps, as the spike measured them

The card recorded three gaps in GitHub's documentation for the structure card to settle. Spike
#1582 measured each; its report is `docs/spikes/app-manifest-flow-on-loopback.md`.

1. **Whether `redirect_url` accepts a loopback address.** `127.0.0.1` and `localhost` are
   accepted, and `[::1]` is refused (R1 to R3).
2. **Whether a private App's owner can be sent straight to
   `https://github.com/apps/<slug>/installations/new`.** Yes, for a user-owned App (I1). An
   organization-owned App was not measured, so `R-GATE-48` requires a page that works and leaves
   which page to the structure card.
3. **Whether an App exists once the owner confirms, before the code is exchanged.** No (E1, N1,
   D1). The table's row for a run ending before the App's creation rests on this.

The rows name none of these mechanisms. Where the browser flow lands, the installation page, and
how the run reaches a browser over SSH, stay with the structure card.

## What a test claiming each row asserts

Each entry names the behaviour that must fail it.

| Id | The test asserts | A run that fails it |
|---|---|---|
| `R-GATE-38`, `R-GATE-66` to `R-GATE-68` | given no App id, with no refusal and no kept App, the run asks for confirmation exactly once; GitHub receives no creation request before that confirmation; and once the owner's confirmation is accepted, GitHub receives exactly one creation request answering it, and holds the App it creates | one that creates before the confirmation, asks twice, or exits after a valid confirmation without the App existing on GitHub |
| `R-GATE-69` | after the run creates the App, the forge holds the settings `R-GATE-10` names for that App, and no other setting changed | one that changes another setting, or leaves one unwritten with every write accepted |
| `R-GATE-65` | on a run that creates App B, `GATE_APP_ID` holds B's id, `GATE_APP_PRIVATE_KEY` was written with B's key, and the ruleset is pinned to B; on a rerun keeping App A, `GATE_APP_ID` still holds A's id after the run, receives no write naming another App, and the ruleset is pinned to A | one that writes another App's id or key on either path, or rewrites `GATE_APP_ID` away from a kept App |
| `R-GATE-39` | the confirmation asked for creates the App under the repository's owning account, for a user and for an organization; a creation result owned by another account leaves every setting as before, names both accounts, and exits non-zero | one that writes any setting for a wrong-account App |
| `R-GATE-40` | the created App, read back from GitHub on a real host, holds Commit statuses (write) and Metadata (read) and no other permission | one whose App holds any further permission |
| `R-GATE-41` | the created App, read back from GitHub on a real host, is not public | one whose App is public |
| `R-GATE-42` | the created App, read back from GitHub on a real host, has no active webhook and subscribes to no event | one whose App has an active webhook |
| `R-GATE-43` | a run given no App id prompts for no file and prints no path to a key file | one that asks for or prints a key path |
| `R-GATE-44` | the same run, made twice with the four secrets drawn independently at random each time, leaves byte-identical standard output, standard error, and files under the repository and `.rigger/`; so no fragment of any secret, at any position and of any length, reaches them | one that writes any fragment of any of them, marked or not |
| `R-GATE-45` | across those two runs, `GATE_APP_PRIVATE_KEY` receives each run's key, and every other forge write and every file the run writes under the test's whole temporary root is byte-identical between them | one that writes any fragment of a secret anywhere else, the forge or a file outside the repository included |
| `R-GATE-46` | the output names the created App and where to delete it before the forge receives the first setting write | one that writes first |
| `R-GATE-47` | for each non-zero exit after creation in the table, the output says the App remains, and says a later run keeps it exactly where both credentials name it | one that says "kept" where `gate` does not name the App, or the reverse |
| `R-GATE-48` | a run exiting with both credentials naming the App names a page; on a real host that page installs the App on the configured repository; the output tells the owner to choose that repository alone | one that tells the owner to choose every repository, or gives a page after a wrong-account App or a refused credential write |
| `R-GATE-49` | the output names the confirmation address; with an injected clock and no confirmation, the run stops at one hour from asking, writes no setting, says no confirmation arrived, and exits non-zero; with GitHub refusing creation, it names GitHub's reason likewise | one that waits past the hour, or exits without naming why |
| `R-GATE-50` | a confirmation not answering the run's request causes no creation request, no setting write, and is named as refused; ending the run then leaves every setting as before; otherwise the run's own confirmation creates the App within the same hour, which the refusal did not restart | one that creates from the foreign confirmation, writes a setting before its own confirmation, or restarts the hour |
| `R-GATE-51` | each refusal under `R-GATE-22`, `R-GATE-23`, `R-GATE-29` and `R-GATE-36` launches no browser, prints no confirmation address, and sends no creation request | one that opens the browser before refusing |
| `R-GATE-52`, `R-GATE-58`, `R-GATE-59` | with both credentials present and the id decimal, no browser opens and no creation request is sent; with either absent, or the id not decimal, a confirmation is asked for | one that creates a second App over a complete pair |
| `R-GATE-60` | a kept App's run pins the ruleset to the kept id, leaves `GATE_APP_ID` holding that id, sends `GATE_APP_PRIVATE_KEY` no write, reads no key file, names the id, says it cannot tell whether the App is installed, and still refuses on a refused read | one that rewrites the id or the secret, omits the install uncertainty, or writes past a refused read |
| `R-GATE-53` | from each starting `gate` (neither credential, the id alone, the key alone, a non-decimal id), refusing each credential write in turn and ending the run after each write in turn, `gate` never holds the id of one App beside the key of another | one that leaves the old id beside the new key |
| `R-GATE-54` | with `R-GATE-61` to `R-GATE-64` holding, `rigger doctor`'s gate line passes | one where the line fails with all four holding |
| `R-GATE-61` to `R-GATE-64` | each is a condition of `R-GATE-54`, which a test of `R-GATE-54` sets up rather than asserts | — |
| `R-GATE-55` | every run given an App id names creating the gate App and installing it | one given an App id that omits either step |
| `R-GATE-56` | every run given an App id says it cannot tell whether the App is installed | one given an App id that omits it |
| `R-GATE-57` | where a run asks for confirmation and no browser opens, the output says so, names the confirmation address, and names the App id and key-file run | one that waits silently |

## The README line

#1576's journal entry pins `setup-gate <app-id> <key-file>`. Once these rows bind, the App id
and key file are optional together, so the line becomes:

```markdown
npx @williacj/rigger setup-gate [<app-id> <key-file>]  # create the gate App once you confirm it in the browser, or take the one you name; then write the gate's environment, variable, secret and ruleset, and a public repository's event policy
```

## Assumptions to falsify

- **A run can learn which account owns the App it created.** The spike's exchange returned an
  `owner` field, which it removed from the record. A creation that returns no owner falsifies it,
  and `R-GATE-39`'s check then needs another read.
- **An organization-owned App has some page from which its owner installs it on one of the
  organization's repositories.** GitHub's "Installing your own GitHub App" says a private App
  installs on the account that created it. An organization with no such page falsifies it, and
  `R-GATE-48` then needs the owner's ruling.

## Round 1

All three judges ruled acceptance items 11, 13 and 19 unmet, and the architect item 8 too. Each
finding, and its fix:

- **Overlapping cells.** The success rows and the refusal rows gave incompatible outcomes, and a
  kept App's run met `R-GATE-36` with no precedence. The table now says its first two rows hold
  only where everything is accepted, and any later row decides over them. A kept App's run does
  what a run given that App id does (`R-GATE-60`), so `R-GATE-10`'s refusals bind it.
- **Partial credential writes.** A refused or interrupted credential write could leave an old id
  beside a new key. Each write boundary now has a cell, and `R-GATE-53` binds whether the run
  exits or ends.
- **The installation route.** `R-GATE-48` fixed one URL and directed installation even for a
  wrong-account App. It now requires a page that works, only for an App both credentials name.
- **Interrupted creation.** A cell promised output the run may never print. The table now
  separates a run ending before creation, after creation and before naming, and after naming.
- **Dispatch refusal before the browser.** `R-GATE-51` now has a refused run open no browser.
- **Assertions that did not discriminate.** The table above names, for each id, a run that fails.
- **Register form.** `R-GATE-38`, `R-GATE-52` and `R-GATE-54` now take continuation rows, so `R-GATE-38` no longer contradicts a refused or kept-App run; the bridge sentence
  is its own row, `R-GATE-65`; the late-confirmation cell refers to the spike instead of restating it.
- **`D35` cited as live.** The marker rule is `D37` rules 4 and 7.

## Round 2

All three judges ruled items 11 and 19 unmet; the owner allowed one narrow round for those alone.

- **`R-GATE-46` against an interrupted run.** It now says the run writes no setting until its output has named the App, which an interrupted run that names nothing also meets.
- **A foreign confirmation's writes.** `R-GATE-50` and its cell now say the run writes no setting before its own confirmation arrives.
- **Creation finishing after the run stops.** The table now has a cell for GitHub finishing a requested creation after the run has stopped, and one for a run that received GitHub's answer and stopped before naming the App.
- **Assertions.** `R-GATE-38`'s requires the App to exist after a valid confirmation; `R-GATE-44` and `R-GATE-45`'s compare two runs with independent random secrets, so any fragment, marked or not, fails them; `R-GATE-60` and `R-GATE-65`'s require a rerun to leave `GATE_APP_ID` naming the kept App.
