ABOUTME: Requirement R-GATE-119 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-119 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-119 — Creating the gate App`: | the engine | the test suite | |
| R-GATE-66 | — the run was given no App id; | the engine | the test suite | |
| R-GATE-99 | — `R-GATE-80` does not apply to the run; | the engine | the test suite | |
| R-GATE-68 | — `R-GATE-52` does not apply to the run. | the engine | the test suite | |

### R-GATE-119 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-106` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further. A run that ends does what the row for a run ending at that point gives, over a row for a run that exits. A refused read, the run's first write and an unconfirmed write are as `### R-GATE-106 — The states setup-gate meets` defines them. From sending its request to create the App until GitHub's answer names an App, a run sends no read: `R-GATE-83` holds while the request awaits its answer, and a refused or unconfirmed request ends the run's requests.

The App table is the four tables below. The first holds what a run does. The second holds a run that left its request to create the App interrupted. The third holds what a run tells the owner of earlier Apps. The fourth holds what a run does about the App's installation.

A run that meets a row of the fourth table does what that row gives, as well as what the order below gives it.

The first two rows of the first table hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row of that table, or any row of the second table, applies, it decides the outcome over those two. Where a run meets more than one of those rows, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives.
2. A run that stops unsure, as `R-GATE-82` defines it, does what the row for that state gives, below or in `### R-GATE-106 — The states setup-gate meets`. So does a run in which the forge refuses a read after it asks the owner to confirm. That row decides whether the run opens a browser, asks for a confirmation, writes a setting or creates an App, and its exit status.
3. A row whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-99` and `R-GATE-80` have it.
4. Any other run does what each row it meets gives.

An earlier run is one on the same repository, in any checkout. It left its request interrupted where it ended after it requested the App's creation and before its output named an App.

An earlier App is an App that exists on GitHub under the user who owns the repository the config names, and that GitHub created from an earlier run's request for that repository. An App under any other account is not one. Whether any run's output named an App does not decide whether it is one.

A later run is one given no App id. Where a row says what a later run does, the rows that run's own state meets decide over it. A later run that one of those rows has refuse before it asks the owner to confirm asks for no confirmation and creates no App. One that asks, and then creates no App, keeps the outcome its own row gives.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and does what the fourth table gives, its exit status included | `R-GATE-119`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and does what the fourth table gives, its exit status included | `R-GATE-119`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-90`, `R-GATE-46`, `R-GATE-86`, `R-GATE-85` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-119`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-106 — The states setup-gate meets` holds what it does | `R-GATE-106`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | sends no further request, writes no setting, names the status GitHub answered with, and exits non-zero. Where GitHub's reason is one Rigger recognises, it names that reason. Otherwise it says it withholds GitHub's reason, and that the reason could carry part of a secret `R-GATE-44` names | `R-GATE-49`, `R-GATE-44` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. Where a later run creates an App, it asks for a new confirmation first | `R-GATE-119`, `R-GATE-46` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. Where a later run creates an App, it is another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero. Whether it first waits and checks turns on whether its settings hold, and not on the refused write. Where every one still holds, it does what the fourth table gives a run whose settings hold. Where one does not, it does what that table gives a run with a setting that does not hold | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-60`, `R-GATE-111`, `R-GATE-117` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the forge refusing a read after the run asks the owner to confirm and before it sends its request to create the App | sends no request to create the App. Where every write the run sent was refused, or it sent none, the read comes before the run's first write: the run writes no setting, names the refused read, and exits non-zero. Where the forge confirmed a write, or left one unconfirmed, the run stops unsure: it does what `R-GATE-84` and `R-GATE-91` give. Nothing Rigger does afterwards creates an App from this run's confirmation | `R-GATE-79`, `R-GATE-80`, `R-GATE-82`, `R-GATE-87`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the run's request to create the App unconfirmed, as where no answer comes by one hour from asking | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the account's GitHub Apps, where the owner finds and deletes any App the request created | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the forge refusing a read after GitHub's answer names the App the run created, whatever the forge answered to the run's writes of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the App and where its owner deletes it | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-46` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-80` | in |
| a refused input or a conflict, as `### R-GATE-106 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them, or a read the forge refuses before the run asks the owner to confirm | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-79`, `R-GATE-80` | in |
| a state whose row in `### R-GATE-106 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-80` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a setting changing during a waiting run's wait for the installation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

Each row of the second table is a run given no App id that ends after it requests the App's creation and before its output names an App. Each holds whether or not the run received GitHub's answer.

| When GitHub creates the App | The account that owns the App | What holds | Governing rows | Scope |
|---|---|---|---|---|
| never: the request never reaches GitHub, or GitHub refuses it | — | no App from that request exists on GitHub, and `gate` is as the run found it. A later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-119`, `R-GATE-101`, `R-GATE-102` | in |
| after the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before or after the run has stopped | the organization that owns the repository | — | — | out: where GitHub lists an App an organization owns is unmeasured, so nothing here says what a later run tells the owner of it. The spike report `docs/spikes/app-manifest-flow-on-loopback.md` lists such an App under "Scope edges, unproved" |
| before or after the run has stopped | an account other than the one owning the repository | — | — | out: where GitHub lists such an App is unmeasured, since that spike created every App under the account owning its scratch repository. It is not an earlier App, so what `R-GATE-101` and `R-GATE-102` have a later run say does not cover it |

Each row of the third table is a run given no App id on a repository a user owns. It says only what the run tells the owner of earlier Apps, and decides nothing else: the order above does not read it. "Any" means the row holds whatever that column holds. An unsure request is one to create the App that stayed unconfirmed, the earlier run stopping unsure. Two kinds of run are in no row:

- A run on a repository an organization owns is out of scope here, since where GitHub lists an App an organization owns is unmeasured.
- A run that a fault or a signal ends before it asks the owner to confirm prints nothing further.

Every other run has exactly one value in the column "This run":

- **asks**: it asks the owner to confirm the gate App's creation, whatever happens afterwards;
- **keeps an App**: `R-GATE-52` applies to it, and it does not refuse before asking;
- **exits without asking**: every other run that exits without asking the owner to confirm, whatever the reason. A run that refuses before it asks is one, where a row of the first table or of `### R-GATE-106 — The states setup-gate meets` has it write no setting.

| Requests earlier runs left interrupted | Unsure requests of earlier runs | This run | What its checkout holds of what earlier runs kept | What it tells the owner | Governing rows | Scope |
|---|---|---|---|---|---|---|
| none | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| one | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| two or more | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | one or more | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | asks | nothing, as in a fresh clone | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | exits without asking | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-80`, `R-GATE-104` | in |
| any | any | keeps an App | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |

Each row of the fourth table is one run. A run that stops unsure or ends is in no row unless it is a waiting run. `R-GATE-117` governs a run in no row, and the other tables give the rest of what it does. "Any" means the row holds whatever that column holds, and "—" that the run does not wait. These terms hold in the table and in `R-GATE-112` to `R-GATE-116`:

- **Its settings** hold where the forge's answers to the run show each one holding, as `R-GATE-111` has it. A setting no answer shows holding is one that does not hold.
- **The wait's start.** A waiting run's wait begins at the later of two things the run observes: the answer that leaves every one of its settings shown to hold, and its own output finishing what `R-GATE-113` gives.
- **The wait's end.** The wait ends at the first of these, and at nothing else:
  - the run sees the installation;
  - the run stops unsure;
  - the run ends;
  - `R-GATE-114`'s hour passes.
- **Seeing the installation.** A waiting run sees the installation where a read it makes in its wait shows that App installed on the repository the config names. It sees none in any other answer that is not a refusal.
- **A read unanswered at the hour.** A read of the installation that still has no answer when the hour passes is one the forge refused, so the run stops unsure.
- **Where the App is installed** is read as the wait ends.

The spike report `docs/spikes/app-owner-and-installation-read.md`, under "Scope edges, unproved", holds the limits of what was measured.

| The run | Who owns the repository | Its settings | Where the App is installed | The run sees the installation | What stops the run | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|---|---|---|---|---|
| a waiting run | a user | every one holds | on the configured repository alone | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | on the configured repository and others | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | nowhere, or on other repositories alone | yes | seeing the installation | says it saw the App installed on the repository the config names, claims nothing of any other repository, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-113`, `R-GATE-115`, `R-GATE-24` | in |
| a waiting run | a user | every one holds | on the configured repository alone | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | on the configured repository and others | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | on other repositories alone | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | nowhere | no | the hour passing | waits its hour out, says it saw no installation, gives no cause for that, says the App remains and that a later run keeps it, and exits non-zero. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-114`, `R-GATE-116`, `R-GATE-86`, `R-GATE-60`, `R-GATE-117` | in |
| a waiting run | a user | every one holds | any | no | a read the forge refuses | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It also says it saw no installation, and gives no cause for that | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-116` | in |
| a waiting run | a user | every one holds | any | yes | a read the forge refuses | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It also says it saw the App installed on the repository the config names | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-115` | in |
| a waiting run | a user | every one holds | any | any | a fault or a signal | prints nothing further. `gate` holds both credentials naming the App, and its other settings hold. A later run given no App id keeps that App, and neither waits nor checks, so it can exit 0 with the App not installed | `R-GATE-53`, `R-GATE-60`, `R-GATE-117` | in |
| creates the App | any | one or more do not hold, and both credentials name the App | any | — | — | neither waits nor checks. It names where to install the App, says it did not check whether the App is installed, and exits non-zero | `R-GATE-81`, `R-GATE-85`, `R-GATE-117`, `R-GATE-118` | in |
| creates the App | an organization | every one holds | any | — | — | neither waits nor checks. It names where to install the App, says it did not check whether the App is installed, and exits 0 unless another row it meets has it exit non-zero | `R-GATE-24`, `R-GATE-85`, `R-GATE-117`, `R-GATE-118` | in |
| keeps an App, as `R-GATE-60` has it | any | any | any | — | — | neither waits nor checks, since it holds no key of that App. It says it cannot tell whether the App is installed, and can exit 0 with the App not installed | `R-GATE-60`, `R-GATE-117` | in |
| is given an App id and key file | any | any | any | — | — | neither waits nor checks, since it did not create that App, which may belong to any account, an organization included, and may have been installed long before. It says it cannot tell whether the App is installed, and can exit 0 with the App not installed | `R-GATE-55`, `R-GATE-56`, `R-GATE-117` | in |
