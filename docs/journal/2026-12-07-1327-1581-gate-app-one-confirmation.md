ABOUTME: Records how card 1581's rows for creating the gate App in one browser confirmation were drafted, what they withdraw, and what the structure card must settle.

# Rows for creating the gate App in one confirmation

Card 1581 asks for the rows that let `rigger setup-gate`, given no App id, create the gate App
after the owner confirms once in the browser, so the owner never handles its private key. Read
at `origin/main` `778213ee`, which holds #1579's merge at `6e6d22e2` and spike #1582's at
`778213ee`. Done means every acceptance item met at the head and the deterministic suite green.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull
request and that pull request merges (`D35` rules 4 and 7).

## What it adds, and where

The proposal adds `R-GATE-38` to `R-GATE-57`, and the table `### R-GATE-38 — Creating the gate
App`. `R-GATE-37` was the highest `R-GATE` id in either register at the base, and
`npm run check:ids` reports none allocated twice at the head.

The new path sits beside #1579's key-file path rather than replacing it. `R-GATE-38` reads every
row citing "the settings `R-GATE-10` names" with the created App as the App given and its key as
the key file's content. So `R-GATE-20`, `R-GATE-24` and `R-GATE-26` bind the new path without
being withdrawn. The card's item asking for a live row that the key-file path still writes its
settings is met by `R-GATE-10` itself, unchanged.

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
| `R-GATE-10` | kept | the key-file path stays; the new path reads its settings through `R-GATE-38` |
| `R-GATE-11`, `R-GATE-37` | kept | `gate` and its branch policy are the same on both paths |
| `R-GATE-12` | kept | `GATE_APP_ID` holds the created App's id, read through `R-GATE-38` |
| `R-GATE-13` | kept | the secret holds the created App's key, read through `R-GATE-38` |
| `R-GATE-14`, `R-GATE-15` | kept | the ruleset and event policy do not depend on how the App came to exist |
| `R-GATE-16` | withdrawn | a run that creates the App leaves no creation step to the owner; replaced by `R-GATE-55` |
| `R-GATE-17` | withdrawn | a run that creates the App was given no App id; replaced by `R-GATE-56` |
| `R-GATE-18`, `R-GATE-30` to `R-GATE-33` | kept | they hold of a run given an App id; `R-GATE-54` states the gate line after a run given none |
| `R-GATE-19`, `R-GATE-20` | kept | both bind every run; `R-GATE-20` reads its settings through `R-GATE-38` |
| `R-GATE-21` | kept | it binds the key a run is given; `R-GATE-44` and `R-GATE-45` bind the key a run creates |
| `R-GATE-22` | kept | `R-GATE-51` adds that such a run creates no App |
| `R-GATE-23` | kept | `R-GATE-51` adds that a refused run creates no App |
| `R-GATE-24` to `R-GATE-27` | kept | each binds every run, through `R-GATE-38` where it cites `R-GATE-10`'s settings |
| `R-GATE-28`, `R-GATE-29`, `R-GATE-34`, `R-GATE-35` | kept | the conflict rules bind both paths; the new table says how a run creating the App reads "the App's id" |
| `R-GATE-36` | kept | `R-GATE-51` adds that such a run creates no App |

## The choices the rows make

**Every read precedes the confirmation.** A run that `R-GATE-22`, `R-GATE-23`, `R-GATE-29` or
`R-GATE-36` refuses asks for no confirmation and creates no App (`R-GATE-51`). Otherwise a
refused run would leave an App on GitHub that nothing names.

**A rerun keeps the App.** A run given no App id, finding `GATE_APP_ID` and
`GATE_APP_PRIVATE_KEY` in `gate`, creates no App and makes the other settings hold for the App
already named (`R-GATE-52`). That lets the owner repair a run whose ruleset write was refused
without handling the key. It is sound only if the variable and the secret never name two Apps,
so `R-GATE-53` forbids a run given no App id to leave them so. A pair mismatched by hand or by a
run given an App id is out of scope, because no run can read a secret's value.

**An App left behind is named.** The spike shows an App exists only once its code is exchanged.
So a run that creates one names it and its deletion page before writing any setting
(`R-GATE-46`), and a run that then fails says whether a later run keeps it (`R-GATE-47`).

**The run does not check the installation.** As on the key-file path, the owner installs after
the run, at the page `R-GATE-48` names. The run holds the App's key while it runs, and the spike
read an installation with it (E26). Waiting for the installation and checking it is a choice I
left out as more than the card asks; it is listed in the pull request as an open question.

**The wait is one hour.** GitHub's "Registering a GitHub App from a manifest" says all three
steps of the flow complete within one hour, so `R-GATE-49` waits at most that long. The spike
exchanged a code 3617 s old (E2), which is one point past the hour and no evidence of the true
expiry.

## The three gaps, as the spike measured them

The card recorded three gaps in GitHub's documentation for the structure card to settle. Spike
#1582 measured each; its report is `docs/spikes/app-manifest-flow-on-loopback.md`.

1. **Whether `redirect_url` accepts a loopback address.** `127.0.0.1` and `localhost` are
   accepted, and `[::1]` is refused (R1 to R3).
2. **Whether a private App's owner can be sent straight to
   `https://github.com/apps/<slug>/installations/new`.** Yes, for a user-owned App (I1).
   `R-GATE-48` names that page. An organization-owned App was not measured.
3. **Whether an App exists once the owner confirms, before the code is exchanged.** No (E1, N1,
   D1). The table's rows for a run ending before the App's creation rest on this.

The rows name none of these mechanisms. Where the browser flow lands, and how the run reaches a
browser over SSH, stay with the structure card.

## What a test claiming each row asserts

| Id | The test asserts |
|---|---|
| `R-GATE-38` | given no App id, after a recorded confirmation, the forge holds the settings `R-GATE-10` names for the created App, and no other setting changed |
| `R-GATE-39` | the confirmation asked for names the repository's owning account, user or organization; an App reported owned by another account leaves no setting written, both accounts named, and a non-zero exit |
| `R-GATE-40` | the App's creation request asks for Commit statuses (write) and Metadata (read), and no other permission |
| `R-GATE-41` | the App's creation request marks the App not public |
| `R-GATE-42` | the App's creation request leaves its webhook inactive and subscribes to no event |
| `R-GATE-43` | a run given no App id prompts for no key file and its output names none |
| `R-GATE-44` | each secret the creation returns, and the confirmation's code, appear in neither output stream nor any file under the repository or `.rigger/` |
| `R-GATE-45` | the created App's key is written to `GATE_APP_PRIVATE_KEY` and to no other setting; its webhook and client secrets are written to none |
| `R-GATE-46` | the output names the created App and its deletion page before the first setting write |
| `R-GATE-47` | with a write refused after creation, the output says the App remains and whether a later run keeps it, and the exit is non-zero |
| `R-GATE-48` | the output names `https://github.com/apps/<slug>/installations/new` for the created App's slug, and the repository the config names |
| `R-GATE-49` | the output names the address to confirm at; with an injected clock and no confirmation, the run stops at one hour, writes no setting, and exits non-zero; a refused creation likewise |
| `R-GATE-50` | a confirmation not answering the run's request creates no App and is named as refused, and the run still accepts its own after it |
| `R-GATE-51` | each refusal under `R-GATE-22`, `R-GATE-23`, `R-GATE-29` and `R-GATE-36` asks for no confirmation and creates no App |
| `R-GATE-52` | with both `gate` values present, a run given no App id creates no App, pins its settings to the present App id, and names it |
| `R-GATE-53` | across runs that end at each write, and across reruns, `GATE_APP_ID` never names one App while the secret was last written with another's key |
| `R-GATE-54` | with `R-GATE-30` to `R-GATE-32` holding after a run given no App id, and the App installed, `rigger doctor`'s gate line passes |
| `R-GATE-55` | every run given an App id names creating the gate App and installing it |
| `R-GATE-56` | every run given an App id says it cannot tell whether the App is installed |
| `R-GATE-57` | where no browser opens, the output says so, names the confirmation address, and names the App id and key-file run |

## The README line

#1576's journal entry pins `setup-gate <app-id> <key-file>`. Once these rows bind, the App id
and key file are optional together, so the line becomes:

```markdown
npx @williacj/rigger setup-gate [<app-id> <key-file>]  # create the gate App once you confirm it in the browser, or take the one you name; then write the gate's environment, variable, secret and ruleset, and a public repository's event policy
```

## Assumptions to falsify

- **An organization-owned App installs at the same page as a user-owned one.** The spike
  measured a user-owned App only. A 404 on that page for an organization-owned App falsifies it,
  and `R-GATE-48` then needs the architect's route for organizations.
- **A run can learn which account owns the App it created.** The spike's exchange returned an
  `owner` field, which it removed from the record. A creation that returns no owner falsifies it,
  and `R-GATE-39`'s check then needs another read.
