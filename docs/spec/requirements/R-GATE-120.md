ABOUTME: Requirement R-GATE-120 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-120 | Where `R-GATE-101` has a run tell the owner of earlier Apps, and `gate` holds no `GATE_APP_ID` or holds it as decimal digits, the run advises the owner to delete earlier Apps. It advises deleting one only where its App id is none the run names under `R-GATE-121`, and no other repository's `gate` uses it. It gives that advice before it asks the owner to confirm. Its states are in `### R-GATE-120 — Advising the owner to delete an earlier App`. | the engine | the test suite | |

### R-GATE-120 — Advising the owner to delete an earlier App

Each row is a run given no App id on a repository a user owns, except where it says otherwise. An earlier App is as `### R-GATE-127 — Creating the gate App` defines one. "This run" takes the values that heading's third table defines: asks, keeps an App, or exits without asking. A pin is an App id that a rule requiring "rigger/gate", in a ruleset or branch protection the run read, is pinned to. What the run read, it read before it asked the owner to confirm.

The section is three tables, read in this order:

1. The first decides whether a run gives the advice at all. Every run meets exactly one of its rows.
2. The second holds a run the first table has give the advice. It decides, for each App, whether that advice covers it.
3. The third holds a run that asks or keeps an App, and gives the outcome for each state an earlier App can be in.

These terms hold in the column "The advice":

- **covers it**: the advice `R-GATE-120` describes tells the owner they may delete the App, once they have made the checks the row names;
- **does not cover it**: the run gives that advice, and what the cell names tells the owner the App is not one they may delete;
- **none**: the run gives no advice to delete at any point before it exits or ends.

The run reads App ids alone, so whether an App is installed decides no row. The rows add to what the third table of `### R-GATE-127 — Creating the gate App` has a run tell the owner, and change none of it.

| This run | `GATE_APP_ID`, as the run read it | The advice | Governing rows | Scope |
|---|---|---|---|---|
| asks | absent | gives the advice. It says it read no `GATE_APP_ID`, and names each pin it read or says it read none | `R-GATE-120`, `R-GATE-121`, `R-GATE-122`, `R-GATE-124` | in |
| asks | decimal digits | gives the advice. It names that value and each pin it read | `R-GATE-120`, `R-GATE-121`, `R-GATE-122`, `R-GATE-124` | in |
| asks | not decimal digits, an empty value included | none. It says `GATE_APP_ID` holds no App id it can compare. Where its output names an App it created, it names it as `R-GATE-46` has it, and adds no advice. A creation interrupted before that leaves the App unnamed, as `### R-GATE-127 — Creating the gate App` has it | `R-GATE-125`, `R-GATE-46` | in |
| keeps an App | decimal digits, as `R-GATE-58` has it | none. It does not say that earlier Apps may exist | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| exits without asking, as where `R-GATE-79` or `R-GATE-80` has it refuse | any | none. It does not say that earlier Apps may exist | `R-GATE-80`, `R-GATE-104` | in |
| a run given an App id | any | none: `R-GATE-103` does not hold, so `R-GATE-101` does not reach it | `R-GATE-103` | in |
| a run that a fault or a signal ends before it asks | any | — | — | out: it prints nothing further, as the third table of `### R-GATE-127 — Creating the gate App` has it |
| a run on a repository an organization owns | any | — | — | out: `R-GATE-105` does not hold, so `R-GATE-101` does not reach the run. Where GitHub lists an App an organization owns is unmeasured |

In the second table, "other" means decimal digits other than the App's App id.

| The App | `GATE_APP_ID`, as the run read it | The pins the run read | Another repository's `gate` uses it | The advice | What the owner checks before deleting it | Governing rows | Scope |
|---|---|---|---|---|---|---|---|
| an earlier App | its App id | any | any | does not cover it: the run names its App id among those it advises deleting no App with | — | `R-GATE-120`, `R-GATE-121` | in |
| an earlier App | absent, or other | its App id among them | any | does not cover it: the run names its App id among those it advises deleting no App with | — | `R-GATE-120`, `R-GATE-121` | in |
| an earlier App | absent, or other | none, or none of them its App id | yes | does not cover it: the run says it cannot tell whether another repository's `gate` uses an earlier App, and that its advice does not cover one that does | that no other repository's `gate` uses it | `R-GATE-120`, `R-GATE-124` | in |
| an earlier App | absent, or other | none, or none of them its App id | no | covers it | that the "App ID" its settings page shows equals no App id the run named, and that no other repository's `gate` uses it | `R-GATE-120`, `R-GATE-121`, `R-GATE-122`, `R-GATE-124` | in |
| the App this run creates, GitHub's answer giving its App id | any | any | any | does not cover it: where the run's output names that App, it gives that App id and says its advice does not cover that App | — | `R-GATE-123` | in |
| the App this run creates, GitHub's answer giving no App id | any | any | any | does not cover it: where the run's output names that App, it says its advice no longer holds, and that the owner should delete no App on the strength of it | — | `R-GATE-123` | in |
| an App under an account other than the one owning the repository | — | — | — | — | — | — | out: it is not an earlier App, and where GitHub lists it is unmeasured |
| any App, the owner acting on the advice after a later run or a person changed `gate` or the rules | — | — | — | — | — | — | out: the advice speaks of `gate` and the rules as the run read them, as `R-GATE-124` has it say |
| an earlier App's own address on GitHub | — | — | — | — | — | — | out: the run cannot tell whether an earlier App exists (`R-GATE-101`), so it learns no earlier App's name |

Each row of the third table is an earlier App that no other repository's `gate` uses; the second table gives one that another does. Its run reads `GATE_APP_ID` as absent or as decimal digits. A run that exits without asking, or that reads `GATE_APP_ID` as not decimal digits, gives no advice, as the first table has it.

| How the App came to exist | What changed since | `GATE_APP_ID` holds its App id | A pin names it | This run | The advice | Governing rows | Scope |
|---|---|---|---|---|---|---|---|
| its creation was interrupted | nothing has named it | no | no | asks | covers it | `R-GATE-120`, `R-GATE-121`, `R-GATE-122` | in |
| its creation was interrupted | nothing has named it | no | no | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| its creation was interrupted | the owner put its App id in `GATE_APP_ID` | yes | any | asks | does not cover it | `R-GATE-120`, `R-GATE-121` | in |
| its creation was interrupted | the owner put its App id in `GATE_APP_ID` | yes | any | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| a run that created it exited 0 | nothing: `gate` holds both its credentials | yes | any | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| a run that created it exited 0 | `gate` lost one of its credentials or both, and the ruleset is still pinned to it | any | yes | asks | does not cover it | `R-GATE-120`, `R-GATE-121` | in |
| a run that created it exited 0 | `gate` lost one of its credentials or both, and the ruleset is still pinned to it | any | yes | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| a run that created it exited 0 | `gate` lost a credential, and a later run created another App, which `GATE_APP_ID` and the ruleset now name | no | no | asks | covers it | `R-GATE-120`, `R-GATE-121`, `R-GATE-122` | in |
| a run that created it exited 0 | `gate` lost a credential, and a later run created another App, which `GATE_APP_ID` and the ruleset now name | no | no | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| a run that created it exited 0 | the owner uninstalled it from the repository; `gate` and the ruleset are as that run left them | yes | yes | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| a run named it, and `gate` never held both its credentials | — | yes | any | asks | does not cover it | `R-GATE-120`, `R-GATE-121` | in |
| a run named it, and `gate` never held both its credentials | — | no | yes | asks | does not cover it | `R-GATE-120`, `R-GATE-121` | in |
| a run named it, and `gate` never held both its credentials | — | no | yes | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
| a run named it, and `gate` never held both its credentials | — | no | no | asks | covers it | `R-GATE-120`, `R-GATE-121`, `R-GATE-122` | in |
| a run named it, and `gate` never held both its credentials | — | no | no | keeps an App | none | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |
