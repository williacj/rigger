ABOUTME: Requirement R-GATE-73 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-73 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-73 — Creating the gate App`: | the engine | the test suite | |
| R-GATE-66 | — the run was given no App id; | the engine | the test suite | |
| R-GATE-67 | — `R-GATE-72` does not apply to the run; | the engine | the test suite | |
| R-GATE-68 | — `R-GATE-52` does not apply to the run. | the engine | the test suite | |

### R-GATE-73 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-70` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further.

The first two rows hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row applies, it decides the outcome over those two. A run `R-GATE-76` covers does what that row gives, whatever else holds of it. Among the later rows, one whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-67` and `R-GATE-72` have it.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-73`, `R-GATE-69`, `R-GATE-39`, `R-GATE-48`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-73`, `R-GATE-69`, `R-GATE-39`, `R-GATE-48`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-39`, `R-GATE-46`, `R-GATE-47`, `R-GATE-48` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-73`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-70 — The states setup-gate meets` holds what it does | `R-GATE-70`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | writes no setting, names GitHub's reason, and exits non-zero | `R-GATE-49` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. A later run asks for a new confirmation | `R-GATE-73`, `R-GATE-46` | in |
| the run ending after it requests the App's creation and before its output names an App, GitHub finishing that creation after the run has stopped | the App exists on GitHub, no output names it, and `gate` is as the run found it. A later run asks for a new confirmation and creates another App. No run can name the earlier App, since none kept a record of it, so the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after GitHub creates the App and before its output names it, whether or not the run received GitHub's answer | as in the row above: the App exists on GitHub, no output names it, `gate` is as the run found it, and the owner deletes it from the account's GitHub Apps | `R-GATE-46`, `R-GATE-53` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. A later run creates another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-26`, `R-GATE-47`, `R-GATE-48`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero | `R-GATE-26`, `R-GATE-47`, `R-GATE-48`, `R-GATE-60` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the App created and its settings holding, and the owner not installing it | exits 0, having named where to install it; `R-GATE-64` does not hold, so `R-GATE-54` does not apply | `R-GATE-24`, `R-GATE-48`, `R-GATE-54` | in |
| the App installed on repositories beyond the one the config names | reports nothing of it: the owner installs after the run, which told them to choose that repository alone | `R-GATE-48` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-72` | in |
| a refused input, a conflict, or a refused read, as `### R-GATE-70 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-36`, `R-GATE-72` | in |
| a state whose row in `### R-GATE-70 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-72` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |
