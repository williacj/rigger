ABOUTME: Requirement R-GATE-70 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-70 | `rigger setup-gate`, given the gate App's id and the file holding its private key, makes these settings hold on the repository the config names, and changes no other setting. What it does in each state it meets is in `### R-GATE-70 — The states setup-gate meets`: | the engine | the test suite | |
| R-GATE-11 | — the environment `gate`, with `can_admins_bypass` false; | the engine | the test suite | |
| R-GATE-37 | — a deployment-branch policy in `gate` admitting the default branch, by its name, and nothing else; | the engine | the test suite | |
| R-GATE-12 | — the variable `GATE_APP_ID` in `gate`, holding the App's id; | the engine | the test suite | |
| R-GATE-13 | — the secret `GATE_APP_PRIVATE_KEY` in `gate`, holding the key file's content; | the engine | the test suite | |
| R-GATE-14 | — an active ruleset of its own requiring the context "rigger/gate" on the default branch, pinned to the App's id; | the engine | the test suite | |
| R-GATE-15 | — in a public repository, an active Actions event policy of the repository's own, written by `rigger setup-gate`. It surely covers the gate's workflow and allows the gate's events, as `### R-GATE-15 — An event policy and the gate's workflow` defines them. | the engine | the test suite | |

### R-GATE-70 — The states setup-gate meets

"Its settings" are the ones `R-GATE-70` names for the repository's visibility. The gate's workflow is the one `rigger init` forks, at the path it forks it to. Whether the gate App is installed is a fact neither `rigger setup-gate` nor `rigger doctor` can read (#659). Each row whose outcome exits 0, with the gate's workflow on the default branch and the App installed, is one where `R-GATE-18` holds.

`rigger setup-gate` gives each ruleset it creates a name it fixes, and each Actions event policy it creates a name it fixes. A run keeps the fact that it created a ruleset or a policy, for later runs to read. A run can show `rigger setup-gate` wrote a ruleset or policy where, and only where, what earlier runs kept, read in this run, names it.

The states are in two tables. The second holds the rulesets, branch protection and Actions event policies the run finds, one column to each condition. Where a run meets more than one row of either, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives, whatever else holds of it.
2. A run meeting any row whose outcome writes no setting writes no setting and exits non-zero. It names what each such row has it name, for every such row whose state it could read. It need not name a state it could not read for one of these reasons:
   - the config was refused;
   - the key file was refused;
   - the App id was refused;
   - the forge refused a read;
   - what earlier runs kept could not be read.
3. Any other run does what each row it meets gives. Where those rows differ over its exit status, it exits non-zero. Where they differ over whether a setting is written or changed, the run neither writes nor changes it.

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| every setting absent, the gate's workflow on the default branch, the App installed | makes its settings hold and exits 0 | `R-GATE-70`, `R-GATE-18`, `R-GATE-24` | in |
| the gate's workflow not on the default branch | writes no setting, names why, and exits non-zero | `R-GATE-19`, `R-GATE-36` | in |
| any read the forge refuses, of the workflow, the default branch, the visibility, a ruleset, branch protection, an Actions event policy, or a setting the verb writes | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a setting other than a ruleset or Actions event policy, already holding what the run makes hold | leaves it holding that | `R-GATE-70` | in |
| `gate` present with `can_admins_bypass` true | leaves `gate` as `R-GATE-11` names it | `R-GATE-11` | in |
| `gate` present with a deployment-branch policy admitting protected branches, every branch, another branch, a tag, or more than one branch | leaves `gate`'s policy as `R-GATE-37` names it | `R-GATE-37` | in |
| `GATE_APP_ID` present, holding another value | leaves it holding the App id given | `R-GATE-12` | in |
| `GATE_APP_PRIVATE_KEY` already present, its value unreadable | leaves it holding the key file's content | `R-GATE-13` | in |
| a ruleset or branch protection `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves it unchanged, names the rule, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-34` | in |
| an Actions event policy `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves the policy unchanged, names it, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-35` | in |
| an Actions event policy `rigger setup-gate` did not write, holding no such conflict | leaves it unchanged and makes its settings hold | `R-GATE-70`, `R-GATE-28` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a read with 403 | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a write with 403 | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-26` | in |
| a private repository | writes and changes no Actions event policy, finds no conflict in one, and exits 0 where its other settings hold | `R-GATE-15`, `R-GATE-24`, `R-GATE-35` | in |
| a public repository owned by an organization whose own policy covers the gate's workflow | writes the repository's own Actions event policy all the same | `R-GATE-15` | in |
| `rigger.config.mjs` absent, or one Rigger cannot read or refuses | refused: writes no setting, names the config and why, and exits non-zero | `R-GATE-23` | in |
| the key file named absent or unreadable | refused: writes no setting, names the file and why, and exits non-zero | `R-GATE-23` | in |
| the App id given not decimal digits | refused: writes no setting, names the App id and why, and exits non-zero | `R-GATE-23` | in |
| the App id given naming no App installed on the repository | makes its settings hold as for an installed App, and says it cannot tell whether the App is installed; `R-GATE-33` does not hold, so `R-GATE-18` does not apply | `R-GATE-56` | in |
| a token whose reads the forge refuses | writes no setting, names the refused read, and exits non-zero | `R-GATE-36` | in |
| a token that can read the repository's settings and cannot write them | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-26` | in |
| a run that ended partway, through a refused write or a fault | a later run does what the rows give for the state the repository then holds, and for what that run reads of what earlier runs kept. Whether it can show `rigger setup-gate` wrote a ruleset or policy the earlier run created follows from that read alone | `R-GATE-26`, `R-GATE-74` | in |
| a checkout holding nothing that runs of `rigger setup-gate` kept of what they wrote, whether none was ever kept there or what was kept has since been lost, as in a fresh clone of a repository earlier runs set up | finds no kept fact, which is no refusal. It does what the other rows give, each ruleset and Actions event policy it finds being one it cannot show `rigger setup-gate` wrote. It exits 0 where no row it meets refuses and its settings hold | `R-GATE-70`, `R-GATE-24` | in |
| what earlier runs of `rigger setup-gate` kept of what they wrote, existing and unreadable | writes no setting, names what it cannot read and why, and exits non-zero | `R-GATE-71` | in |
| a ruleset or Actions event policy the run created, the forge having accepted the write, and the run unable to keep the fact that it created it | names that ruleset or policy, says it could not keep that fact and that a later run cannot show `rigger setup-gate` wrote it, and exits non-zero | `R-GATE-75`, `R-GATE-74` | in |
| a run `R-GATE-76` covers | writes no setting, names why, and exits non-zero | `R-GATE-76` | in |
| anything `rigger doctor`'s gate line reads, changed after a run that exited 0 | — | — | out: `R-GATE-31` does not hold; a later run makes the settings hold for the repository as it then stands |
| a read `rigger doctor` makes that the forge refuses | — | — | out: the line names the refused read, which is no setting `rigger setup-gate` makes hold |
| two runs at once on one repository | — | — | out: one owner runs it by hand |
| `internal` visibility | — | — | out: GitHub offers it only to enterprise organizations |

In the second table, "any" means the row holds whatever that column holds, and "—" means the column does not apply to that object. The table reads each ruleset, branch protection and policy as the run finds it before its first write. One the run creates in that run meets none of its rows. Where the run could not keep the fact that it created one, the row above for that case decides. A ruleset, branch protection or policy holding a conflict `### R-GATE-29 — Conflicts with the gate` names also meets the conflict rows above.

| Object | Source | Visibility | Written by `rigger setup-gate` | The run can show `rigger setup-gate` wrote it | Holds the name `rigger setup-gate` gives what it creates | Requires "rigger/gate" | Holds a conflict `### R-GATE-29 — Conflicts with the gate` names | Holds what the run makes hold | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|---|---|---|---|---|---|---|---|
| a ruleset | the repository's own | any | yes | yes | any | any | any | yes | leaves it holding that, and writes no second ruleset | `R-GATE-14`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | yes | yes | any | any | any | no: not active, or requiring "rigger/gate" pinned to another App | leaves that ruleset active and pinned to the App id given, and writes no second one | `R-GATE-14`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | yes | leaves it holding that, and writes no second policy | `R-GATE-15`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | no | leaves that policy as `R-GATE-15` names it, and writes no second one | `R-GATE-15`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | yes | any | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | any | yes, whatever its enforcement and whatever branches it targets | no | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | yes | any | any | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold; the name decides nothing, since `rigger setup-gate` writes no inherited ruleset | `R-GATE-70`, `R-GATE-28` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | any | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-70`, `R-GATE-28` | in |
| classic branch protection | — | any | no | — | — | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-70`, `R-GATE-28` | in |
| an Actions event policy | the repository's own | public | any | no | yes | — | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | private | any | no | yes | — | any | — | leaves it unchanged, writes and changes no Actions event policy, and exits 0 where its other settings hold; the name decides nothing, since `rigger setup-gate` writes no policy in a private repository | `R-GATE-15`, `R-GATE-24`, `R-GATE-28` | in |
| a ruleset | the repository's own | any | yes | no | no | no | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a ruleset. The run may write a second one. `R-GATE-74` leaves this one out of its count from then on, whatever it holds later and whichever checkout a later run is in |
| an Actions event policy | the repository's own | any | yes | no | no | — | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a policy. An event policy a run in another checkout wrote, renamed since, is one. The run may write a second one, and `R-GATE-74` leaves this one out of its count from then on |

### R-GATE-15 — An event policy and the gate's workflow

These terms read a policy's `workflow_path` condition, with its include and exclude lists, and its `restrict_action_events` rules. A pattern is plain where it is not `~ALL` and holds none of `*`, `?`, `[`, `]`, `{`, `}` and `!`. The gate's events are the events the gate's workflow declares.

| Term | A policy has it where |
|---|---|
| surely covers the gate's workflow | it has no `workflow_path` condition; or its include list is empty, holds `~ALL` or holds the workflow's path, and its exclude list holds neither that path nor a pattern that is not plain |
| may cover the gate's workflow | it has no `workflow_path` condition; or its exclude list does not hold the workflow's path, and its include list is empty or holds `~ALL`, the workflow's path or a pattern that is not plain |
| allows the gate's events | it holds at least one `restrict_action_events` rule, and each of those rules allows every one of the gate's events |
| lacks one of the gate's events | one of its `restrict_action_events` rules does not allow one of the gate's events |
