ABOUTME: Rigger's architecture of record: the eight layers and their boundaries, every extension
point a consumer has, the failure model, and the CI-enforced budgets.

# Architecture

Read this before changing anything. It fixes boundaries, contracts and budgets, and the few
internals a boundary depends on. It is not a design document for any one module.

`docs/spec/requirements/` says what must be true of Rigger. This document is the structure that
satisfies it, and it is one structure among the several that could. Where the two disagree, the
requirement is right and this document is wrong. What must be true is therefore stated there and
never repeated here; what follows is how it is met.

Rigger is eight layers. Each has one job, one vocabulary at its upper boundary, and one change
authority. A fault is handled at the lowest layer that can handle it and crosses a boundary only
translated into that boundary's vocabulary. That rule is the reason the layers exist: in the
system Rigger replaces, a stray compiler helper process crossed four boundaries unchanged and
ended as a decision on the owner's desk.

## Bird's eye

A board holds cards. Scheduling (L3) decides which card is next and when anything runs. Workflow
(L2) decides what to do with that card from its stage and observable facts. Execution (L1) runs
the dispatch in an isolated workspace and returns an exit code. Substrate (L0) talks to GitHub,
git, the OS, the agent CLIs and the Temporal Service. Quality (L4) is the consumer's definition of the work and of
good, and every layer but L7 reads some part of it without it being part of Rigger. Observation (L5) records what
every layer emits and derives signals. Improvement (L6) turns signals into proposals. The owner
(L7) decides what only the owner can.

On Temporal, each claim runs as a workflow whose history the Temporal Service holds ("Running on
Temporal"). A clock trigger fires from its Temporal Schedule, and the engine decides which
occurrences fire, firing one the Schedule did not deliver ("Clock triggers on Temporal").

## The layers

| Layer | Decides | Never decides | Emits, in part | Changed by | Lives in |
|---|---|---|---|---|---|
| **L0 Substrate** | How to talk to one external system: the forge (board, issues, PRs, CI through `gh`, and the gate App's creation and installation through `curl`), git, the OS process model, each agent CLI, the Temporal Service, the owner's browser. Retries, timeouts, containment mechanics, and which of its own git operations on one repository run one at a time. | Anything about cards or work. L0 does not know what a card is. | Each forge and git call's latency and outcome, process spawn and exit, survivors killed by name and command line | Engineer cards, within the L0 budget | `src/substrate/` |
| **L1 Execution** | How to run one dispatch in one workspace: isolation, lifetime, result as exit code plus captured output. Making the workspace an attempt at a card runs in. | Whether to run it, or what the result means | Dispatch start, end, duration, exit, timeout, and the workspace each runs in. A workspace made or removed. | Engineer cards, within the L1 budget | `src/execution/` |
| **L2 Workflow** | The next action for a card from its stage and observable facts, including which kind selects a ready card and the provider each role's dispatch runs on, and whether its acceptance passes the form check. Every change to a card's column; the review loop; the gate rule, and whether a card's pull request merges; escalation routing; whether a failure is the work's, or the environment's, card-local or `out`. Which provisioning steps a card runs, whether a step's failure stops its attempt, and whether a failed attempt is tried again. The card a clock trigger's due firing opens, and whether an earlier firing's card exists. | Which card is next; what good means | Card transitions with cause, verdicts, loop rounds, escalations by category, provisioning failures and attempts, by class | Spec rows, ratified by the owner | `src/workflow/` |
| **L3 Scheduling** | Pull order by priority; concurrency; claims taken synchronously before any await; the repo lane, which runs the merges L2 decides one at a time. Admission, which is whether any card may be pulled; the hold that closes admission; the three trigger kinds, and when each clock trigger is armed and due. The halt on starts while the sink refuses an event, which is not the admission hold. The stop on a sign of an earlier dispatch's process, which is neither. When Rigger reads the forge again for a write it has not yet shown, and when it stops. On Temporal, how a claim carries out L2's next actions, as the card workflow and its activities. | What a card requires or whether it passed | Triggers by kind and target, queue depth, in-flight count, wait, lock contention, throughput, admission holds and their reason, clock triggers' armings and each firing's outcome | Spec rows and config | `src/scheduling/` |
| **L4 Quality** | What the work is and what good means: kinds of work, their maker and judge sets, and the providers those run on, roles, review procedure, provisioning steps, recorded decisions, which improvement roles run and which signals count | How Rigger runs, beyond the engine settings the extension points name | Nothing. L2 records what a role produced: findings by code and judge, rounds per kind of work, rework, later defect escape. L3 records each dispatch's role and tier, from which L5 derives the tier corrections tier accuracy counts ("Telemetry") | The owner, in the consumer's repository | The consumer's repository; Rigger ships templates under `templates/` |
| **L5 Observation** | How every layer's events are recorded and which signals derive from them. Whether and when the stream is pushed to the data ref | Anything that acts on them. L5 records and derives, never decides | The report. Each push's outcome | Engineer cards | `src/observation/` |
| **L6 Improvement** | What to propose, and to whom, from L5's signals. The object-level loop reorders L3's queue and re-tiers within L4. The meta-level loop proposes changes to any layer. | It changes no code, in any layer, ever | Proposals with target layer, and their outcome | Spec rows | `src/improvement/` |
| **L7 Owner** | Recorded decisions, config, the last verdict when named as a judge, or where the consumer's own check asks for it, a verdict that stops a merge whatever the card's kind (`R-GATE-134`), answers to escalations | | | | A person |

## Boundary rules

1. **Faults stop at the lowest layer that can handle them.** A lingering process after a build is
   L0's: kill it, log its name, return the exit code. L1 sees a clean result. L2 never learns the
   process existed. A card reaches the owner only through L2's escalation categories, never
   through a substrate event.
2. **Each boundary has one vocabulary.** L1 gives L2 exit codes and output, or that a command never
   started, or that a directory was refused. L2 gives L3 next actions. L3 gives L2 a due firing,
   the trigger's name and occurrence, and L2 answers the card it opened or found. L2 also gives L3
   `k`, the number a firing's start records ("How a clock trigger fires"). A card L2 opens from a
   firing is the only card code moves into Ready, and L2 records that move under the cause
   `created`, which no other move takes. L5 gives L3 the report it derives, and L3 hands it to
   the verb unread. L2's notice function also
   gives L3 each rename a hold's closer is to take, and the number that rename attaches. A next
   action that dispatches a role carries what that dispatch is handed, which L2 composes. L1
   delivers it unread, through L0's provider adapter. L0's provider adapter gives L2 one fact
   directly: its CLI's prompt limit in UTF-8 bytes, or none. What it reads of a usage limit in a
   dispatch's output reaches L2 on L1's result, which L3 hands over unread ("Failure model", "A
   provider's usage limit"). What it reads of refused calls reaches L2 the same way ("Failure
   model", "What a maker that delivered nothing left"). No other fact of the adapter reaches L2.
   L3 gives L2 the card's events from the event record unread. L2 owns the judge failure count
   in "Failure model". L1 gives L3 each sign of an earlier dispatch's process that stands, and L3
   hands none of them to L2 ("Signs of an earlier dispatch's process"). L3
   gives L1 dispatches, and has L1 make the workspace each
   attempt at a card runs in. L1 gives L3 the tip of a card's line of work in that workspace once a
   continuing attempt's maker exits, and L3 hands it to L2 unread. L0's workspace adapter,
   `src/substrate/worktrees.mjs`, makes and removes workspaces and reads that tip, and only L1
   reaches it. L0's forge adapter gives L3 the board's items and L2
   a card's facts. It carries L2's column changes back to the board, and no
   other layer changes a card's column. The forge adapter has six sides. Each sends only through
   its own runner, which refuses any request outside its side:

   - The read side changes nothing on the forge, and any layer or verb may use it. One of its
     reads answers an issue's body-edit history: each revision's body, the time of its edit, its
     editor's login, and whether it was deleted. The same read answers when the issue was opened,
     and the login that opened it. Another answers the repository's own rulesets, active or not,
     each with its id, name, enforcement and rules. A third answers each rule requiring a status
     check on a branch with its source: a ruleset rule by its ruleset's id and source type, and a
     classic branch protection rule as protection. That read keeps every rule apart, where
     `readEffectiveRules` merges them by context for `doctor`.
   - The item-write side changes a board item, and adds an issue to the board, and only L2 reaches
     it.
   - The schema-write side changes the board's fields and their options and the repository's
     labels. Only the CLI's verbs reach it, never a layer.
   - The repository-write side admits these writes:
     - a merge of a pull request;
     - a comment on a pull request, or on an issue;
     - adding a label to a card's issue, and removing the status label from an issue;
     - opening an issue, and closing one.

     L2 is the one layer that reaches it. The `verdict` verb also reaches it, for one write: a
     comment on a pull request holding the owner's verdict, which L2's `composeMarker` composes.
   - The settings-write side, `src/substrate/forge/settings-write.mjs`, writes the gate's
     settings ("What the owner provisions"). It admits these writes to the repository the config
     names:
     - the environment `gate` and its deployment-branch policy mode, sent with
       `can_admins_bypass` false in every request;
     - adding a deployment-branch policy to `gate`, and removing one from it;
     - the variable `GATE_APP_ID` in `gate`;
     - the secret `GATE_APP_PRIVATE_KEY` in `gate`, whose value its runner hands `gh` on standard
       input alone;
     - creating a ruleset, and changing one by its id;
     - creating an Actions event policy, and changing one by its id.

     It admits no removal of a ruleset or an event policy, and no write of classic branch
     protection. For each ruleset or policy it creates, it records `settings.created` in L0's
     family, naming the kind and the id the forge answered. Only the CLI's `setup-gate` verb
     reaches it. No layer imports it, so nothing that dispatches a role reaches it.
   - The App side, `src/substrate/forge/app.mjs`, sends the requests the gate App's creation needs
     ("Creating the gate App"). It sends them with `curl`, and every other side sends with `gh`. It
     admits these two requests, and its runner refuses any other:
     - one `POST` to `https://api.github.com/app-manifests/<code>/conversions`, which asks GitHub
       to create the App from a confirmation's code;
     - a `GET` of `https://api.github.com/repos/<owner>/<name>/installation`, for the repository
       the config names, carrying a token signed with the App's key.

     Only the CLI's `setup-gate` verb reaches it, and no layer imports it.

   Two more L0 modules serve that verb alone, and no layer imports either.
   `src/substrate/confirmation.mjs` receives the browser's confirmation, and
   `src/substrate/browser.mjs` opens the owner's browser ("Creating the gate App").

   Beside the forge adapter's six sides, L0 has a push side, `src/substrate/data-ref.mjs`. It
   admits one write: setting the data ref, `refs/rigger/events` on `origin`, to a commit holding
   the whole stream. Only L5 reaches it. It is no part of `src/substrate/forge/read.mjs`, and it
   sends through no forge runner. L3 has L5 push at each drain trigger, and L5 gives L3 each push
   that did not succeed, which L3 hands to the verb unread ("Pushing the stream").

   L0's Temporal adapter, `src/substrate/temporal.mjs`, is the one module that reaches the Temporal
   Service. L3 reaches it, and so does `doctor`'s check of the Service, as `doctor` reaches the
   forge's read side and `src/substrate/launchd.mjs`. That check only reads, and writes nothing
   the Service stores.

   The Service stores what Rigger writes into it as plain text, so Rigger writes into its stored
   surfaces only what this table admits. Those surfaces are ids, search attributes, memos, a
   workflow's or activity's input and result, an activity's scheduling fields, heartbeat details,
   failures, and the reasons given for a cancel or a terminate. What the connection itself carries
   is outside the rule, as the table's last row says. #1600 lands the requirement and the test that
   proves it:

   | Where in the Service | What may go there |
   |---|---|
   | A workflow's or activity's input and result, heartbeat details, memos | Card, pull request and issue numbers, SHAs, enums, counts, durations, times, and paths relative to Rigger's own roots |
   | Workflow ids, types, task queues, identities | Fixed literals, card numbers, trigger names from the config, Rigger's package version, and the hash of its bundled workflow code |
   | An activity's scheduling fields: its id, its type name, its timeouts and its retry policy | The activity's id, made only of fixed literals, card numbers and counts. Its type name, from the closed set of Rigger's activities. Any of its timeouts, as durations. Its retry policy: its count of attempts, and the intervals and backoff coefficient Temporal's SDK or Service sets by default, and no other retry field. Each value is a duration, count, coefficient or name, fixed by Rigger's code, read from Rigger's configuration or set by Temporal by default. No consumer content goes there |
   | Search attributes | `RiggerStep` alone, holding an enum with a round number |
   | Failures Rigger's code emits | A type from a closed set, fixed wording with the run's ids, a log id, a mark from a closed set, or more than one of these, with no stack trace and no cause |
   | A workflow task failure the Temporal SDK's core composes, such as non-determinism | Its cause from the Service's closed set, and the core's own wording over activity types, ids and history event ids, and nothing else |
   | A cancel or terminate reason Rigger gives | A string Rigger composes only from fixed wording, its package version, a failure type from a closed set, and ids, as the release check's is |
   | What the connection itself carries: the Service's address, the TLS server name, the SDK's own protocol metadata, the Namespace and the credentials | Outside this rule. None of it carries the owner's work, and the `temporal` key's connection settings govern it (#1598) |

   Nothing else enters what the Service stores, wherever it runs. That stays on the host, named by
   an id: forge text, diffs, prompts, transcripts, agent output, another tool's error text beyond
   the core's wording its row admits, absolute paths, host names, user names and tokens. Phase 1
   therefore needs no codec (`D41`).

   One failure converter, Rigger's, keeps failures to their rows. The workers' data converter and the
   workflow bundle, through the SDK's `failureConverterPath`, both load it. The SDK hands it what
   workflow code throws as well as what an activity throws, so a workflow task failure from
   Rigger's own code passes through it, as the SDK's source at
   [`vm-shared.ts`](https://github.com/temporalio/sdk-typescript/blob/6f38a51a0b3cea6eb412bf392644522c1607e49a/packages/worker/src/workflow/vm-shared.ts#L495-L503)
   and
   [`worker.ts`](https://github.com/temporalio/sdk-typescript/blob/6f38a51a0b3cea6eb412bf392644522c1607e49a/packages/worker/src/worker.ts#L1806-L1812)
   shows. Its rules:

   - A failure the activity wrapper made passes with its type, wording, log id and mark.
   - Any other error becomes the type `workflow-code`, with fixed wording and the run's ids.
   - It drops every stack trace and every cause, and writes no encoded attributes.
   - It turns a failure back into an error as the SDK's default converter does.

   The original error stays recoverable on the host. Replaying the run's history against the bundle
   its identity names reproduces it, stack and all. The SDK's own option for this,
   `encodeCommonAttributes`, moves the message and the stack into an encoded payload, and its
   [documentation](https://typescript.temporal.io/api/interfaces/common.DefaultFailureConverterOptions)
   leaves encrypting them to a payload codec. With no codec that payload is stored as plain text, so
   the option alone admits nothing.

   A failure the SDK's core composes, such as a non-determinism error, never reaches the converter.
   It falls under its own row. Its wording is the core's own, quoting activity types from the
   history and the commands, as the one a spike recorded does
   (`docs/spikes/temporal-dispatch-under-failure/histories/ver-unpatched-stuck.json`, event 16).
   That is a premise, which the proof below tests. The history proof #1600 lands records one failure
   of each kind, from Rigger's code and from the core, and finds each within its row.

   The gate script reaches only the read side. The gate's workflow, which is no layer, posts the
   gate's status. L4 gives the layers below it names, procedures and settings. If a layer needs to
   know something from two layers down, apart from the provider's prompt limit, the design is
   wrong; fix the boundary, do not reach through it.
3. **The meta loop may target the core, on conditions.** A proposal against L0 through L3 must
   cite the signal from that layer's own telemetry it would improve, must pass the budget check,
   and goes to the owner. A proposal against L4 goes to the owner. L6 changes no code itself, in
   any layer, and its proposals are themselves telemetry, so the report shows whether they
   helped.
4. **Values are checked where they enter Rigger.** Rigger's trust boundary is the edge of its own
   process. A value from outside it enters at an entry point, and that entry point is the one
   place Rigger defends against it. The entry point checks the value and hands on plain data, or
   refuses it with a failure it builds itself. Plain data is null, a boolean, a finite number, a
   string, or a list or plain object of those, holding no accessor. The entry points, by layer:

   - **L0.** The forge adapter, for every answer `gh` gives on any of its sides. Its App side,
     `src/substrate/forge/app.mjs`, for GitHub's answer to the request that creates the gate App,
     and for its answer to each read of that App's installation.
     `src/substrate/confirmation.mjs`, for each request a browser sends it. The process
     adapter, for each command's exit code and output, and for its reads of the process table.
     The workspace adapter and the push side, for what git answers. `src/substrate/launchd.mjs`,
     for the loaded job, and `src/substrate/systemd.mjs`, for the loaded unit. Each provider adapter, for the agent file it reads and what its CLI
     answers. The Temporal adapter, for every answer the Service gives.
   - **L1.** `src/execution/groups.mjs`, for the record of process groups.
   - **L2.** Each module that parses text the forge holds: `marker.mjs`, `escalation.mjs`, the
     module that parses a hold's notice, and the one that parses the mark line.
   - **L3.** `src/scheduling/admission.mjs`, for the entries of `.rigger/admission/`.
   - **L5.** The sink, for each line of the stream it reads back.
   - **The config.** `consumerConfig`, the one import of the consumer's code. Its default export
     can be any value, so `consumerConfig` hands on a plain-data copy, read once at a start. A
     live setting's re-read reads it again, as "Live settings" sets out, and hands on a fresh copy.
     The validator and every layer read only such a copy. L0's Temporal adapter is the module that
     reads the environment variable `temporal.apiKeyEnv` names, and the files `temporal.tls`
     names, at a start. It is the entry point that checks them, before it connects. It refuses the
     start, naming the key, where any of these holds:
     - the variable is unset;
     - the variable is empty;
     - a file `temporal.tls` names cannot be read.

     The config pin's text enters at the same entry point, through the one parser "Extension
     points" names for it.
   - **The CLI.** Each verb, for its arguments and, for `verdict`, its standard input. Each module
     that reads the environment, for the variables it reads. `doctor`'s check of the systemd unit,
     for the real paths it resolves and the `package.json` it reads.

   An agent Rigger dispatches is outside the process. Its output, its commits and its comments
   reach Rigger only through these entry points.

   Inside the boundary, a value one layer hands another conforms to the producing layer's
   contract. That contract is this document's vocabulary for the boundary, and the shape the
   producing function documents for what it returns, throws or rejects with. The consuming layer
   relies on that contract, and never defends against a value it does not allow. Such values
   include an accessor that throws, a proxy, and an object posing as another layer's failure. A
   producer that can hand on a value outside its contract, from any input an entry point admits,
   is defective, and the producer is where it is fixed.

   A contract allows any string where it names text, so text from outside stays any string
   inside. A verb that prints such text makes it printable where it prints it.

   The Failure model and "Telemetry" bind for every value the contracts allow. That covers an
   action made outside Rigger, a refused event, a failure after a write, and calls that interleave.
   Reporting a failure never throws on a value the contracts allow.

   A test of hostile input drives the entry point that admits it. A test of a consumer hands it
   doubles drawn from its producer's contract, as `AGENTS.md`'s "Test behaviour at observable
   boundaries" has them drawn.

   Two things would reverse this rule. Rigger running code it does not own in its process, other
   than the config, would put a producer inside the boundary that no contract binds. So would
   Rigger being run as a library inside another program, whose values would then cross into a
   layer through no entry point.

## The layer map

The eight layers as one diagram: which layer hands what to which. The edges carry the
vocabularies boundary rule 2 names, the exit code rule 1 names, and the events, signals,
proposals and escalations the layer table states. Every layer but L7 reads some part of L4, and
the edge drawn is the one boundary rule 2 names.

The map also places the `setup-gate` verb. Like every verb, it lives in the CLI, under `src/cli/`,
which is none of the eight layers. It reaches three layers:

- L1, first, which answers whether its own process descends from a dispatch ("Signs of an earlier
  dispatch's process");
- L0's forge adapter: its settings-write side to write the gate's settings, and its read side for
  every read of the forge made with the owner's own `gh`;
- L0, in a run that creates the gate App: the forge adapter's App side, the receiver of the browser's
  confirmation, and the browser's opener ("Creating the gate App");
- L5's reader, for the `settings.created` events that show which ruleset and policy it wrote.

```mermaid
flowchart TB
  L5["L5 Observation<br/>records what every layer emits and derives signals"]
  L6["L6 Improvement<br/>turns signals into proposals"]
  L7["L7 Owner<br/>decides what only the owner can"]
  L4["L4 Quality<br/>the consumer's definition of the work and of good"]
  subgraph below["The layers below L4"]
    L3["L3 Scheduling<br/>which card is next, and when anything runs"]
    L2["L2 Workflow<br/>what to do with a card, from its stage and observable facts"]
    L1["L1 Execution<br/>runs one dispatch in an isolated workspace"]
    L0["L0 Substrate<br/>talks to GitHub, git, the OS, and the agent CLIs"]
  end
  %% Invisible links, carrying nothing but the order of the stack.
  L3 ~~~ L2 ~~~ L1 ~~~ L0
  L4 -->|names, procedures and settings| below
  L2 -->|next actions| L3
  L3 -->|due firings| L2
  L3 -->|dispatches| L1
  L1 -->|exit codes and output| L2
  L0 -->|exit code| L1
  L0 -->|board items| L3
  L0 -->|card facts| L2
  L2 -->|column changes, labels, merges, comments and issues| L0
  L0 -.->|events| L5
  L1 -.->|events| L5
  L2 -.->|events| L5
  L3 -.->|events| L5
  L6 -.->|events| L5
  L5 -->|signals| L6
  L6 -->|proposals| L7
  L2 -->|escalations| L7
  SG["The CLI's setup-gate verb<br/>src/cli/setup-gate.mjs, in no layer"]
  SG -->|does this process descend from a dispatch?| L1
  L1 -->|descends, or not| SG
  SG -->|the gate's settings, through the settings-write side| L0
  L0 -->|rulesets, branch protection, event policies and the gate's settings, through the read side| SG
  L5 -->|settings.created events, read back| SG
  SG -->|the confirmation's code and the reads of the installation, through the App side| L0
  SG -->|the page to serve, through the receiver, and its address, through the opener| L0
  L0 -->|the confirmation, the App GitHub created, and whether a read shows it installed| SG
```

## Scenario binding

A scenario is defined entirely in L4. Rigger's loops are scenario-neutral machinery that L4
parameterizes. L2 runs the maker and judge loop; L4 names the maker and the judges for each kind
of work. L6 runs the improvement loop at its cadence with the report as input; L4 names which
roles run in it and which signals count. A consumer that switches L6 off still has a complete
scenario. Software development binds an engineer and a code reviewer, and a Re-planner reading
review rounds and rework. Content operations would bind a writer and an editor, and an editorial
planner reading editor rounds and time to publish. Nothing in L0 through L3, L5, or L6 changes
between the two.

## Extension points

Everything a consumer can change is declared in L4 and read by whatever the row names beside it —
a layer, or something Rigger ships that no layer reads. There are no other hooks. A need that does not fit one of these rows is a design conversation, not a
workaround.

| Extension point | Declared by the consumer as | Read by | v0 |
|---|---|---|---|
| **Engine settings** | The repository, the board, and its column display names as options of the board's `Status` field. The board's owner, as `board.owner` in the form given below the table. The concurrency N, the state directory (`.rigger/` by default), and whether telemetry pushes. The worktree root and the rule that derives a worktree's topic from a card, as `worktrees` in the form given below the table. The board field holding a card's priority, and that field's options in rank order, as `board.priority` in the form given below the table. The declared order ranks cards, whatever order or options the board's own field holds. A card with no value and a card holding a value the consumer did not declare share one rank, below every declared option. Cards that share a rank are ordered by issue number, oldest first. The Temporal Service's address, the Namespace, TLS and its files, the variable holding an API key, and the heartbeat values, as `temporal` in the form given below the table | L0 for the repository, the board and the board's owner, and for the Service's address, the Namespace, TLS and the API key. L3 for the heartbeat values. L1 for the worktree root, which the verb resolves and hands it, and the topic rule. L2 for the topic rule's line of work, by which it finds a card's pull request. L3 for N. L5 for whether telemetry pushes, and with it off L5 reaches no push side | Yes, N defaults to 3. The worktree root defaults to `../<name>-worktrees`, where `<name>` is the part of `repo` after the slash. The topic rule defaults to `rigger-{number}`. `temporal` arrives with #1598, and its `namespace` has no default. |
| **Config pin** | Whether the config in force is the live one or the one at a pinned commit, as the file `rigger.pin.json` beside the config, in the form given below the table (`D38`) | The verbs, for the config they read. The gate script, for the default branch's config, and the `verdict` verb and this repository's `self-hosting` check through it. Every layer reads only the config in force, as the config's entry point hands it on | After v0. Absent by default, so the config is read live |
| **Kinds of work** | A name per kind, with its maker role, ordered judges (`owner` last if at all), each a role and optionally its provider rule, provisioning steps, the review loop bound in rounds, and the card labels that select the kind. Beside the kinds, the one card label that marks an epic, and the card labels that mark hand work, each in the form given below the table | L2 for which kind selects a card, whether a hand label refuses it, the provisioning steps it runs, the loop, the gate, the provider each judge runs on, and the provider the gate requires of each judge's marker | Yes |
| **Roles** | A name, an agent file in the consumer's repository, a provider, a default model tier, the card labels that select another tier, the card labels that select another provider, and the time its dispatch may run | L2 selects the role a card needs and the tier its labels select. L2 selects the provider its labels select. L3 dispatches it. L1 runs it through L0's provider adapter | Yes |
| **Where provider assets live** | Nothing. A role names its agent file by path, so the directory is whatever the provider reads: Claude Code reads `.claude/` and `.mcp.json`, and a second adapter reads its own. The tools and connectors a dispatched agent may use are among those assets. `init` forks each template where its provider looks for it | L0, through the provider adapter, from the directory the dispatch runs in | Fixed by the provider |
| | `init` forks a template only where one of these includes it ("The starters `init` writes"): | | |
| | — the starter `init` is given; | | |
| | — the core, where `init` is given no starter. | | |
| **Role skills** | Skills in the consumer's repository, invoked by a role's agent file: the review procedure a judge runs, and how an author writes a card's acceptance. The core forks no skill, so a role the core's config declares names none | Nothing in Rigger reads them; the role does | Yes |
| **Verdict vocabulary** | Fixed by Rigger. A judge returns sound, needs revision, or critical | L2 | Fixed |
| **Escalation categories** | Fixed by Rigger: recorded-decision change, critical, ambiguous. A maker or the loop raises one; a judge does not. A maker raises one by an escalation note on the card's issue. L2's escalate answer carries which raised it, `maker` or `loop` | L2 | Fixed |
| **Document checking** | Which documents the resolver checks and at what fail level, which sources it reads anchors from, and what each check exempts | The resolver ships under scripts/ in the package. The consumer's own checks invoke it with the consumer repository's root as an argument. No layer reads it | Yes |
| **Provisioning steps** | A command line, which L1 runs under `/bin/sh` in the card's workspace. Optionally a working directory under that workspace, and the time the step may run. Whether the work requires it, and the labels that select it. A kind's list and a step's own labels both apply, and a step runs when both admit it. | L2 selects a card's steps and reads whether each is required. L3 dispatches each. L1 runs it. | Yes |
| **Escalation destinations** | Where each of the fixed categories goes: the owner, or one of the consumer's roles. A category given no destination goes to the owner. A role may receive only an ambiguity: one a maker raised, or one the loop raised that `R-ESCALATE-37` sends there. It never receives critical or a recorded-decision change | L2 routes. The config validator refuses `escalate` where any of these holds: | Yes, every category to the owner by default |
| | | — it is a list; | |
| | | — a key is no category; | |
| | | — a destination is not a string; | |
| | | — a destination names no declared role; | |
| | | — a role is the destination of critical or a recorded-decision change. | |
| **Improvement roles** | Per loop: the role, its cadence (drain or clock), and the signals it reads | L6 | After v0 |
| **Clock triggers** | Per trigger, a schedule, a card template or an internal job, and a catch-up policy. Beside the triggers, the board poll's interval, which `run` waits between two polls of the board, as "Triggers" sets out. Both in the form given below the table | L3 for the schedule, the catch-up policy, the internal job and the poll. L2 for the card template, its author included | Yes |
| **Provider adapters** | A module implementing the adapter interface for one agent CLI. It turns an agent file, a tier and a prompt into the CLI's invocation in one directory. It names the one folder its CLI keeps for that directory outside the dispatch's directories, or none. It declares its CLI's prompt limit in UTF-8 bytes, or none. It loads only the tools and connectors that directory declares | L0 for the invocation and folder; L2 for the prompt limit | Claude Code shipped; Codex shipped in M4 |
| **Forge adapter** | A module implementing the board, issue, PR, and CI interface, with the forge assets `init` forks. The one asset is the gate workflow, and `init` reads its destination from `src/substrate/forge/assets.mjs`. The gate's workflow is in the core and in every starter, and `init` forks it only under the condition `R-INIT-3` states | L0, and `init` for each asset's destination | GitHub only; the interface exists so a second forge is an L0 change and nothing else |
| **Deliverable** | Fixed in v0: a pull request merged behind the gate. Content scenarios still deliver by branch and PR. A publish adapter for non-git targets is a later L0 extension | L2 | Fixed |

The config file declares the rows whose v0 column says Yes. The rows marked fixed are Rigger's, and
Role skills and Document checking are files the config points at rather than contains. The two
adapters are code, added to Rigger itself. The shape, abbreviated:

```js
// Rigger's own config, with every key Rigger offers spelled out: it is its own first consumer.
export default {
  repo: 'williacj/rigger',
  board: { owner: 'williacj', project: 1, columns: { ready: 'Ready', coding: 'Coding', review: 'Review', owner: 'Owner', done: 'Done' }, priority: { field: 'Priority', options: ['High', 'Normal', 'Low'] } },
  concurrency: 3,
  worktrees: { root: '../rigger-worktrees', topic: 'rigger-{number}' },
  roles: {
    engineer:      { agent: '.claude/agents/engineer.md',       provider: 'claude', tier: 'standard', labels: { 'tier:high': 'high' },
                     providerLabels: { 'maker:codex': 'codex' }, timeout: 14400000 },
    reviewer:      { agent: '.claude/agents/reviewer.md',       provider: 'claude', tier: 'high' },
    pm:            { agent: '.claude/agents/pm.md',             provider: 'claude', tier: 'high' },
    architect:     { agent: '.claude/agents/architect.md',      provider: 'claude', tier: 'high' },
    spikeEngineer: { agent: '.claude/agents/spike-engineer.md', provider: 'claude', tier: 'high' },
  },
  kinds: {
    // One judge. rounds omitted, so the default of three applies.
    change:    { select: { labels: ['type:change'] },    maker: 'engineer',
                 judges: [{ role: 'reviewer', provider: { claude: 'codex', codex: 'claude' } }],
                 provisioning: ['npm-ci', 'vhs'] },
    // The panel case: three agent judges concurrently, the owner last. The architect rules on a
    // proposed requirement here, which is the gate D18 rule 5 puts before the cards are cut.
    spec:      { select: { labels: ['type:spec'] },      maker: 'pm',
                 judges: [{ role: 'reviewer', provider: { claude: 'codex', codex: 'claude' } },
                          { role: 'engineer', provider: { claude: 'codex', codex: 'claude' } },
                          { role: 'architect', provider: { claude: 'codex', codex: 'claude' } }, 'owner'],
                 rounds: 2, provisioning: ['npm-ci', 'vhs'] },
    // The architect makes this document's own deltas (D18 rule 1).
    structure: { select: { labels: ['type:structure'] }, maker: 'architect',
                 judges: [{ role: 'reviewer', provider: { claude: 'codex', codex: 'claude' } }, 'owner'],
                 provisioning: ['npm-ci', 'vhs'] },
    // Decomposition: the PM cuts larger work into cards (D18 rule 4). A kind no role makes is
    // never dispatched, so the role that decomposes needs a row of its own.
    intake:    { select: { labels: ['type:intake'] },    maker: 'pm',
                 judges: [{ role: 'reviewer', provider: { claude: 'codex', codex: 'claude' } }, 'owner'],
                 provisioning: ['npm-ci', 'vhs'] },
    spike:     { select: { labels: ['type:spike'] },     maker: 'spikeEngineer',
                 judges: [{ role: 'reviewer', provider: { claude: 'codex', codex: 'claude' } }],
                 provisioning: ['npm-ci', 'vhs'] },
  },
  epicLabel: 'type:epic',
  handLabels: ['hand-work'],
  provisioning: {
    'npm-ci': { run: 'npm ci', cwd: '.', required: true, timeout: 1800000 },
    // Only cards that touch the demo tape pay for this.
    'vhs':    { run: 'brew list vhs || brew install vhs', select: { labels: ['area:demo'] } },
  },
  escalate: { 'recorded-decision': 'owner', critical: 'owner', ambiguous: 'owner' },
  clock: {
    poll: 60000,
    triggers: {
      audit: { interval: 86400000, anchor: '2026-10-28T08:00:00Z', catchUp: 'fire',
               card: { title: 'Audit the dependencies', labels: ['type:change'],
                       acceptance: '- The dependency audit records its findings.', author: 'engineer' } },
      report: { interval: 3600000, anchor: '2026-10-28T08:00:00Z', catchUp: 'skip', job: 'report' },
    },
  },
  // A Service on this Mac needs only `address`, `namespace` and `tls: false`. Every key is spelled here.
  temporal: { address: 'temporal.example:7233', namespace: 'rigger',
              tls: { caFile: 'certs/ca.pem', certFile: 'certs/client.pem', keyFile: 'certs/client.key', serverName: 'temporal.example' },
              apiKeyEnv: 'RIGGER_TEMPORAL_API_KEY',
              heartbeat: { timeout: 60000, interval: 48000 } },
  // Improvement roles arrive with M9. A consumer that leaves them unconfigured
  // still has a complete scenario.
  telemetry: { push: false },
};
```

The priority declaration is one key under `board`: `priority`, an object whose `field` is the
board field's display name and whose `options` lists that field's option display names, highest
rank first.

The board-owner declaration is one key under `board`, beside `project`. In the published config
shape the line reads `board: { owner: 'williacj', project: 1, … }`. Its value is a string holding
the login of one GitHub user or organisation, and that account is the board's owner. The key is
optional. Where it is absent, the board is the one numbered `board.project` among the boards of the
repository's owner. The repository's owner is the user or organisation named before the slash in
`repo`. L0's forge adapter reads the key and applies that absence rule. No other layer and no verb
supplies the repository's owner in the key's place. The key changes which board L0 reads and
writes, and nothing else. It changes neither which repository's issues are cards nor which
repository's labels L0 reads and creates, and `repo` names that repository for both.

The epic declaration belongs to Kinds of work. It is one top-level key beside `kinds`, and it
reads `epicLabel: 'type:epic',` in the published config shape. Its value is a string naming one
card label. L2 reads it when it decides which kind selects a card, and `R-SCHED-11` states what
follows for a card carrying that label. The key is optional. Where it is absent, no label marks an
epic, and L2 selects every card by the kinds' own labels alone.

The hand-label declaration belongs to Kinds of work too. It is one top-level key beside
`epicLabel`, written `handLabels: ['hand-work'],`, and its value is a list of label names. The key
is optional, and `R-SCHED-51` holds what its absence means. `src/config/validate.mjs` validates the
declaration, and refuses what `R-SCHED-52` to `R-SCHED-55` name.

L2 reads the key wherever its next action for a card would begin a maker's attempt:

- **In Ready.** L2 answers a Ready card in this order, which is the order the rows of
  `### R-SCHED-44 — A card in Ready carrying a hand label` take:
  1. Rigger's fixed labels;
  2. the epic label, or no kind selecting the card, which L2 ignores under `R-SCHED-11`;
  3. a hand label, which L2 refuses, naming each hand label the card carries;
  4. two or more kinds selecting the card, the acceptance form check, and every other refusal.

  So the hand-label refusal comes before L2 settles which one kind selects the card. L3 reports
  that refusal beside its pull order, as it reports any refusal L2 answers, and neither claims nor
  moves the card.
- **Outside Ready.** L2 answers the same refusal in place of a maker's dispatch, in
  `src/workflow/next-action.mjs` and on the routes in `src/workflow/judges.mjs` that continue a
  card's work.

`R-SCHED-47` and `R-SCHED-49` bound the hand-label refusal. L2 also reads the key where it would
escalate a card in coding for the forge's hold on its line of work, which `R-ESCALATE-36` bars.
This placement reads a label and never
a card's paths, so it leaves `D48`'s Notes true. What would reverse this: cards needing hand work dispatched because nobody
applied the label, often enough that telling them from their paths costs less.

The worktree declaration is one top-level key beside `concurrency`, and it reads `worktrees: {
root: …, topic: … },` in the published config shape. `root` is a path, and a relative one
resolves against the top level of the consumer's repository. The verb resolves `root` to an
absolute path, and hands it to L1. `topic` is a string holding `{number}`, which L1 replaces with
the card's issue number, and it holds no `/`. L1 derives a card's workspace as the directory the
topic names directly under `root`, and its line of work as the branch of the same name. The key is
optional, and so is each key under it. Where one is absent, it takes the default the Engine
settings row states.

The clock declaration is one top-level key, and it reads `clock: { poll, triggers: { … } }`.
`triggers` holds each clock trigger the consumer declares, keyed by its name, and each declares
what the Clock triggers row lists. `poll` is the milliseconds `run` waits between two polls of the
board, as "Triggers" sets out. `poll` is required wherever a trigger is declared, and it
has no default. The config validator refuses a clock declaration without `poll` (`R-SCHED-10`).
From #2046's merge, `poll` is live, as "Live settings" in "Running on Temporal" sets out.

Each trigger under `triggers` declares these keys, and every key but `author` is required:

- `interval` and `anchor`, its schedule. `interval` is the milliseconds between two occurrences,
  and `anchor` is an ISO 8601 date and time carrying its offset. A trigger's occurrences are the
  anchor plus a whole number of intervals, so none falls before the anchor. From #1601's merge, the
  validator refuses an `interval` that is not a whole number of seconds from 1,000 to
  31,536,000,000 milliseconds, and an `anchor` with fractional seconds (`R-CONFIG-25`,
  `R-CONFIG-26`; "Clock triggers on Temporal").
- `card`, its card template, or `job`, its internal job, and never both. `card` holds the card's
  `title`, `labels` and `acceptance`, and `author`, who writes that acceptance. `author` names
  `owner` or a declared role, and the author is `owner` where it is absent (`R-CARD-41`). `job`
  names `report`.
- `catchUp`, its catch-up policy: `fire` or `skip`.

`acceptance` is one string, which L2 places under the opened card's `## Acceptance` heading.
The validator reads it so (`R-SCHED-40`).

One function in `src/config/` parses a trigger and computes its occurrences. The config validator
refuses with it (`R-SCHED-10`), and L3 imports it, so one parser serves both. The function that
computes the `ExitTimeOut` bound also lives there ("Supervising `run`").

The schedule is an interval and an anchor, not a calendar expression. Every other duration in the
config is milliseconds, and the pair covers every trigger M7 names in a few lines. "How a clock
trigger fires" says what would reverse it.

`poll` has no default because nothing in this repository fixes a figure for it, and a default
with no source would be a judgment presented as a measurement. What would reverse it: a measured
count of the forge calls one poll makes, giving a figure that stays inside the forge's rate limit
at a stated board size.

The fenced shape above holds exactly what the validator offers at every commit. #1598 adds
`temporal` to it, with the validator's check.

The Temporal declaration is one top-level key, and it reads `temporal: { address, namespace, tls,
apiKeyEnv, heartbeat: { timeout, interval } }`. The config states TLS and authentication
explicitly, and infers neither (`D40` rule 8):

- `address` is the Service's host and port, and `namespace` is the repository's own Namespace.
  Both are required, and neither has a default, because each repository gets its own Namespace
  (`D40` rule 3).
- `tls` is required and has no default, so the validator refuses a declaration without it. It is
  `false`, `true`, or `{ caFile, certFile, keyFile, serverName }`, each key of the object optional.
  `false` turns TLS off. `true` turns TLS on, trusting the runtime's
  built-in certificate authorities, and so does an object without `caFile` (#1598 confirms this on
  the host). `caFile` names a private certificate authority's certificate, and
  `serverName` the name the Service's certificate must carry. `certFile` and `keyFile` name a
  client certificate and its key, and the validator refuses one without the other.
- Where `address` names its host by an IP address and TLS is on, the validator refuses the
  declaration unless `tls` is an object giving `serverName`, naming `address` and `tls.serverName`.
  TLS is on where `tls` is `true` or an object, whatever else the object gives, client certificates
  and `apiKeyEnv` among them. The SDK sends an IP address as the TLS server name, which the runtime
  refuses, and Rigger invents no server name (#1598).
- Each file `tls` names is a path, and a relative one resolves against the top level of the
  consumer's repository, as `worktrees.root` does. The config never holds a certificate or a key.
- `apiKeyEnv` is optional, and names the environment variable holding an API key. The validator
  refuses it where TLS is off. An API key and a client certificate may be set together. A variable
  `apiKeyEnv` names that is unset or empty is refused at a start.
- `heartbeat.timeout` and `heartbeat.interval` are the milliseconds a dispatch's heartbeat may lapse,
  and the milliseconds between two of its heartbeats. Each is live ("Live settings"), and #1599
  lands their defaults and ranges with their requirement.
- Every other key of `temporal` is read at a start, and a change to it takes effect when `run`
  restarts.

The declaration reaches each kind of Service as this table gives:

| Service | What `temporal` declares beside `namespace` and `heartbeat` |
|---|---|
| Local, on this Mac | `address: '127.0.0.1:7233'`, and `tls: false` |
| Temporal Cloud, with an API key | Cloud's address, `tls: true` and `apiKeyEnv` |
| Temporal Cloud or a hosted Service, with client certificates | its address, and `tls: { certFile, keyFile }` |
| A hosted Service behind a private certificate authority | its address, and `tls: { caFile }` with `serverName` where needed, beside client certificates, `apiKeyEnv`, or both, as it authenticates |
| Any Service above reached with TLS at an IP address | the row's declaration, with `tls` written as an object that gives `serverName`: `tls: true` becomes `tls: { serverName }`, and client certificates become `tls: { certFile, keyFile, serverName }` |

A Service is **local** only where the host part of `address` is `127.0.0.1`, the one address the
supervised job serves (`D41` rule 9). For any other host, `localhost` and `[::1]` among them, Rigger
supervises no Service. Only a local Service has a LaunchAgent on the host ("Supervising `run`").

The config pin is no part of that shape, because a key in the config cannot choose which config is
read (`D38` rule 4). It is one file at the top level of the consumer's repository, beside
`rigger.config.mjs`, and it reads `{ "config": "<full SHA>" }`. `D38` rules 1 to 3 hold what it
means, where each reader reads it, and when a reader refuses.

One function in `src/config/` parses the pin's text, and both of its readers import it:

- `consumerConfig`, for the verbs. It reads the pin in the checkout the verb runs in. Where the pin
  is present, it reads `rigger.config.mjs` at the pinned commit with git, through L0's process
  adapter, and imports that text in the checkout's place.
- The gate script's read of the default branch's config. It reads the pin at the commit the run
  reads at its start, and the pinned config through L0's read side. It hands that text to
  `consumerConfig` as it hands the live config today.

`rigger doctor`'s config check names the config it validated: the live one, or the commit the pin
names. `rigger init` writes no pin. This repository's release workflow runs nothing from the
repository, so it holds a parser of its own ("Promotion on a release").

A provider adapter is the one place Rigger holds a fact about its agent CLI. That covers how
`doctor` asks whether the CLI is signed in and where `init` forks its templates. Which of those
templates `init` forks is no fact about the CLI, and depends on the starter ("The starters `init`
writes"). The core and the `engineering` starter each fork Claude Code's `.claude/settings.json`
and its hook, and Codex's `.codex/config.toml`. Each forks the Claude Code agent files of the roles
its own starter config declares. Only the `engineering` starter forks Claude Code's skills. The
adapter also covers which model each tier selects, and how an agent file, a prompt and a directory become the CLI's
command line, standard input and environment. The adapter also declares its CLI's prompt limit
in UTF-8 bytes, or none. The adapter also says whether its CLI's captured output reports that a
usage limit refused the dispatch, and the reset time where the CLI gave one ("Failure model", "A
provider's usage limit"). An adapter whose CLI reports the calls it refused also answers how many
there were, by name ("Failure model", "What a maker that delivered nothing left"). The Codex adapter
answers none. A variable the adapter sets holds a path under the dispatch's directory or
its scratch directory. L1 never removes that path before the dispatch has settled. L1 runs that
command line as it runs a step's. The adapter also names, from the directory a dispatch runs in and
the environment it runs under, the one folder its CLI keeps for that directory outside the
dispatch's directories, or none. This document uses folder for that directory alone. The Codex
adapter names none. The adapter passes the CLI no setting that widens what the consumer's own
provider settings allow, with four exceptions:

- **A reached directory.** A directory a dispatch reaches is one Rigger gives the dispatch beside
  the directory it runs in, and today that is only a judge's `head`. For each such directory, the
  adapter lets the agent read and edit there and change into it. Changing into it is entry, and
  allows no command. Every command run there still needs a rule the consumer's settings declare,
  and the consumer's deny rules still apply there.
- **A temporary directory.** The adapter may give each dispatch one directory the agent may write,
  inside that dispatch's scratch directory, and point `TMPDIR` and `TMPPREFIX` at it. It belongs
  to that dispatch alone and lies outside every worktree. A process working there is within L0's
  sweep of the scratch directory. It allows no command, and the consumer's deny rules still apply
  there.
- **A maker's git directories.** For a maker's dispatch, an adapter whose CLI refuses writes to git metadata may let the agent write to the worktree's own git directory and to the `objects`, `refs` and `logs` of the common git directory, so that the maker can commit and push its line of work. It names neither the common git directory itself nor any other part of it. It allows no command, and the consumer's deny rules still apply there.
- **A card's escalation note.** The Claude Code adapter allows each dispatch exactly one command:
  `gh issue comment <card> --body-file .rigger-escalation.md`, for the dispatch's own card, as a
  rule with no `:*`. It lets a role post the escalation note its instruction asks for
  (`R-ESCALATE-27`). It is the only command an exception allows. It admits no other card,
  repository, flag or file, and the consumer's deny rules still apply to it.

The prompt measure and paths evidence live in L2 because L2 composes the prompt and computes
its evidence digest. A provider limit depending on the directory, environment or an agent file
carried on standard input would reverse that placement. Those are facts only L1 holds at dispatch.
The measure would move to L1, which would report "too large" for L3 to hand L2 unread.

A provisioning step's working directory is `cwd`, a relative path naming a directory under the
card's workspace. Where it is absent the step runs in the workspace itself. A step's `timeout` is
the milliseconds it may run, and a step that declares none may run for 1,800,000 milliseconds,
which is 30 minutes.

A role's `tier` names one of the tiers Rigger fixes, `standard` or `high`, and its provider
adapter maps each to a model. `labels` is optional, and maps a card label to the tier that label
selects for this role. A role's `timeout` is the milliseconds its dispatch may run, as a step's
is, and a role that declares none may run for 14,400,000 milliseconds, which is four hours. A
role's name names a directory, so it holds no `/`.

A role's `providerLabels` is optional. It maps a card label to the provider that label
selects for this role, and each provider it names is one Rigger has an adapter for. Without
a selecting label, the role runs on its `provider`.

A judge is a role name, or `{ role, provider }`. A role name runs the judge on its role's
provider, and `owner` is written only that way. In the object, `provider` is the judge's
provider rule. A provider name fixes the provider. A map from the provider the maker runs on
to the provider the judge runs on makes it follow the maker's, and it holds a key for every
provider the maker can run on. Where an entry carries a rule, L2 reads neither its role's
`provider` nor its `providerLabels`. L2 answers every role's provider from one function, and
the dispatch, the marker's instruction and the gate all take their provider from it.

### The starters `init` writes

A starter is a set of templates `init` forks, with the starter config it writes (`R-INIT-26`). The
core is the set `init` forks where it is given no starter, and a consumer cannot name it as one.
`engineering` is the one starter `init` offers. The templates are L4's, shipped under `templates/`;
which of them each set holds is the CLI's.

**Where each set is declared.** `src/cli/init.mjs` declares the core and each starter, one entry
each, and no other module declares either. An entry names:

- its starter config;
- each template file or directory it forks, as a path under `templates/`, a directory forking the
  whole tree under it;
- each agent file it forks, one per role its starter config declares (`R-INIT-11`).

`init` forks only what its entry names, and never a template because its directory has an asset
destination. Each template still lands where its provider's adapter, the forge adapter or `init`
names its destination. Every entry names the gate's workflow, and `init` forks it only as the
Forge adapter row states. No entry names the launchd template or the systemd unit's (`R-INIT-15`).

**Where each starter config is held.** The core's starter config, which `init` writes with no
starter named, is `templates/core.config.mjs`. The `engineering` starter's is
`templates/rigger.config.mjs`. In a repository holding no `rigger.config.mjs`, `init` writes the one
its entry names under that name (`R-INIT-26`, `R-INIT-24`).

**Who reads `--starter`.** The CLI reads it, which is none of the eight layers: `init`, in
`src/cli/init.mjs`, is the entry point boundary rule 4 names for its arguments. `init` checks the
name against the starters its entries declare, before it spawns or writes anything, and
`R-INIT-14` holds what follows for a name it does not offer. The core's entry answers to no name,
so `--starter` never selects it.

**Reading the config already there.** In `R-INIT-19`'s case, `init` reads the config in force,
whatever wrote it, and hands it to the config validator. The validator's answer decides between
`R-INIT-20`, where `init` compares the roles that row names, and `R-INIT-21`. A config `init` could
not read is `R-INIT-21`'s as well.

- **The config compared.** `init` reads the config in force through `consumerConfig`, the config's
  one entry point under boundary rule 4. `consumerConfig` follows a config pin, and refuses one,
  as `D38` rules 1 to 3 state. `init` never imports the file itself.
- **The roles compared against.** `init` reads its starter config's roles from the template its
  entry names, which is Rigger's own file.

**What would reverse each choice:**

- **The declaration in `src/cli/init.mjs`:** a starter a consumer declares itself, which would make
  starters an extension point read from the consumer's repository.
- **One template tree that every entry draws from:** two entries needing different contents at one
  path other than the starter config, which would split the tree by starter.
- **One whole config file per entry:** a third entry, which would make the keys the configs share
  worth extracting.
- **Agent files named in the entry, beside the config's roles:** a test claiming `R-INIT-11`
  finding the two drifted, which would have `init` derive the agent files from the config.
- **The `engineering` config left at `templates/rigger.config.mjs`:** a second starter offered,
  which would hold every starter config under one directory by its starter's name.
- **The CLI reading `--starter`:** a starter chosen by anything but `init`'s arguments, such as a
  key in an existing config, which would move the read to the config's entry point.

## Running on Temporal

Rigger is being re-platformed onto Temporal, one host first (epic #1596; `D40`, `D41`). This section
is the structure that re-platform lands. Each part binds from the merge of the card the table below
names. Until #1603's switch-over, the v0 engine the rest of this document describes still runs.

### Where each part lives

| Part | Layer | Path | Card |
|---|---|---|---|
| The connection and client, the workers' construction, and describe. The entry point for the Service's answers | L0 | `src/substrate/temporal.mjs` | #1598 |
| The activities, their classes and timeouts, and the wrapper at their boundary | L3 | `src/scheduling/activities.mjs` | #1599 |
| The failure converter the workers and the workflow bundle load | L3 | `src/scheduling/failures.mjs` | #1600 |
| The card workflow, and the trigger workflow, which runs the firing activity once | L3 | `src/scheduling/workflows.mjs` | #1600 for the card workflow; #1601 for the trigger workflow |
| The card workflow's choices over an activity's result or failure, as pure functions the workflow calls | L3 | `src/scheduling/card-steps.mjs` | #2119 |
| The firing activity, which hands an occurrence to the engine | L3 | `src/scheduling/activities.mjs` | #1601 |
| The three workers, and the replay at a start | L3 | `src/scheduling/workers.mjs` | #1602, #1603; #1601 for `rigger-trigger` |
| The engine's decisions on clock triggers: each occurrence's answer, the catch-up's firing, and the reconcile's plan for each Schedule | L3 | `src/scheduling/triggers.mjs` | #1601 |
| Each Schedule's create, describe, update and delete. A trigger's Schedule has the id `trigger-<name>`, and its runs go to the `rigger-trigger` task queue | L0 | `src/substrate/temporal.mjs` | #1601 |
| The engine: admission, pull order, N claims, holds, set-asides, drain and the board poll | L3 | `src/scheduling/loop.mjs`, as today | #2042, #2043 |
| The live settings' re-read | config | `src/config/` | #1599, #2046 |
| The local Service's job template, and `doctor`'s check of the Service and of that job | a verb, no layer | `templates/launchd/`, `src/cli/doctor.mjs` | #1617 for `doctor`'s check of the Service; #1898 for the job template and `doctor`'s check of that job |

The workflows are L3's because carrying out L2's next actions for one claim is what `loop.mjs` does
today. Every vocabulary boundary rule 2 names is kept. The card workflow hands L2's next action to an
activity, as `loop.mjs` hands it to L1 or back to L2. Where this document names `loop.mjs` for one
card's step, the card workflow and its activities carry that step from #2043's merge, and the step
does what it did. `docs/proposals/temporal-loop-inventory.md` gives each function of `loop.mjs` its
fate. `src/scheduling/lane.mjs` is deleted: L3's repo lane is the `rigger-merge` worker, which runs
one merge at a time.

The engine stays client code in `rigger run` and `rigger once` (`D41` rule 2). L1's signs stay in
L1's record on the host, and the engine reads them there, never through a workflow's history. A
set-aside a claim answers reaches the engine as the card workflow's result, so the engine acts on it
when that claim ends rather than mid-claim.

A hold closes admission at the decision, not at the claim's end (`R-FAIL-8`). `decide` runs on the
`rigger` worker, in the engine's own process. Where L2 answers a hold, `decide` has the engine close
admission and link the hold's closer before it returns, as v0's `heldJudge` closes admission.
`decide` sends no status notice. The hold's notice runs afterwards as a Writes activity. No claim is
admitted once the hold is decided, however late the claim's result arrives. The workflow acts on the
answer only once `decide` has returned, so the closer exists before an outstanding judge is
released.

### The Service

- In phase 1, a local Service is `temporal server start-dev` on SQLite, listening on `127.0.0.1`
  only, under a LaunchAgent of its own ("Supervising `run`"). One local Service serves every
  repository on the host. A Service at Temporal Cloud or hosted elsewhere needs nothing installed on
  the host.
- Each repository has its own Namespace, and the Service registers one search attribute,
  `RiggerStep`, a keyword.
- Rigger uses nothing that only the dev server or a self-hosted Service offers, so a move to Temporal
  Cloud is a change of configuration (`D40` rule 4).

### The workers

`rigger run` and `rigger once` each start the first two workers in their own process, and `run`
alone starts the third, from #1601's merge. A trigger's Schedule starts each run with the workflow
id `trigger-<name>` and the time of its occurrence ("Clock triggers on Temporal"). Every worker and
client carries one identity, `rigger-<version>-<hash>`, where the hash is of the bundled workflow
code.

| Worker, and its task queue | Runs | Under |
|---|---|---|
| `rigger` | the card workflow, and every activity but merge | `run` and `once` |
| `rigger-merge` | the merge activity, one at a time | `run` and `once` |
| `rigger-trigger` | the trigger workflow and the firing activity, in the engine's process | `run` alone |

The engine's N bounds the dispatching claims, a maker's or a judge's, and no worker's slots bound
them. A merge claim dispatches no role, so it takes no slot and counts toward no N, as in v0. Where
its fresh read answers anything but a merge of its target, it ends `not merged` ("The card
workflow"). The process installs Temporal's runtime with
`shutdownSignals: []`, so no worker handles a signal, and L0's exit cleanup owns every one.

### The card workflow

- A claim starts `card-<n>` under the Service's default id policies. A start the Service refuses as
  already started means the card is already claimed. A card may show as several runs of `card-<n>`,
  one per claim.
- A dispatching claim's workflow runs `decide`, then acts on its answer, and repeats until `decide`
  answers something it does not act on. It returns that answer to the engine.
- It holds no decision logic and no timer. It calls activities and acts on their typed results.
  Every branch on a card's state lives in `decide`, or in the merge activity for a merge claim.
  Every choice it makes from an activity's result or failure lives in `src/scheduling/card-steps.mjs`
  (`D45` rule 2).
- It carries into `decide` only the card's number and a redo's cause, so every step decides from the
  board (`D41` rule 8).
- A merge claim's workflow carries its target instead: the pull request number and head SHA of the
  merge the admitting decision answered, two ids the data rule admits. It runs the merge activity
  with that target, on `rigger-merge`, and no `decide` before it. The merge activity reads the card
  fresh through L2, as `decide` does and as v0's lane does, in v0's order:
  1. While the answer says mergeability is unknown, it waits and reads again within the activity,
     under the bound `R-SCHED-26` sets, as rule 1 of "Activities" keeps whole. Such an answer is
     never compared with the target.
  2. It compares a known answer with the target. It merges only on a merge of the same pull request
     at the same head, and checks that before every merge call.
  3. Any other known answer, such as `continue`, `judge`, or a merge of another pull request or head
     however mergeable, it returns as `not merged`, with no merge call.
  4. Where the forge refuses the merge call because the gate's own check has not passed, it waits and
     starts again from the read, within the activity, under the bound `R-SCHED-171` sets.
- A merge claim holds no slot, so its workflow dispatches no role, whatever the merge activity
  returns. The merge activity records `merge.end` with its outcome before it returns, as v0's lane
  does. A card not merged goes back through admission, where a dispatch needs a slot under N.
- Once `merge.end` is accepted, the merge claim keeps its claim through v0's order before its
  workflow returns, but only where L2's merge call itself answered: merged, already merged or
  refused. For merged or already merged, workspace removal removes the card's directories first
  (`R-WORK-35`). The merge's settle then runs as a Writes activity: the move to Done, the move a
  conflict answers, or the escalation of a refusal that may need a person ("The engine's merge
  decision"). Rule 2 of "Activities" covers that removal and that settle like any other
  mutating activity.
- A merge whose call rejected with its write marked made still records `merge.end` with the result
  and SHA the forge answered. Its claim ends with the failure reporting the unrecorded write
  (`R-RECORD-9`), and it removes nothing and settles nothing, even where `merge.end` was accepted.
  A later pull that reads the merge does the cleanup.
- A merge that made no call, ending `not merged` before it, and a merge whose call failed settle
  nothing either, as in v0.
- Where the event sink refuses `merge.end`, the claim removes nothing and moves nothing. A later
  pull that reads the merge does the cleanup, under `R-WORK-35`.
- #2052 carries v0's order and refusal tests forward, with `test/write-made-callers.test.mjs`'s
  case of a merge its side marked made.
- It sets `RiggerStep` before each activity, to an enum with the round, such as
  `dispatch:reviewer:2`.
- It ends only by returning or by a typed failure. A catch-all turns any other error into one, so
  the engine never waits on a run whose tasks keep failing. A non-determinism error escapes the
  catch-all, and the replay at a start covers it ("The release check"). The Service stores the
  core's failure for it, under the data rule's row for those.
- Once cancelled, it returns only as rule 2 of "Activities" allows, and writes nothing more.
- It has no execution timeout and no run timeout.

After a restart, the engine describes `card-<n>` for each card a claim may still hold, as step 1 of
"The release check" finds them, and awaits a running one as its claim. It takes up each claim still
open on the Service rather than starting another, up to what the start
may run, as below. From then on the claim goes on or ends by the
ordinary rules, and a restart adds no path of its own. An interrupted dispatch follows "Redo on
Temporal", whatever timeout type the Service records. An interrupted `decide`, write or merge ends
without settling, so the claim ends with a typed failure. However the claim goes on or ends, its
next step follows the board and does again only what the board still owes. A claim may end by a
typed failure, or be no longer open, as one the release check terminated is. Either way the engine
reads the board again and claims the card under a new claim only where the board still owes it work
(`D41` rule 8), subject to `R-WORK-55`. #2044 lands the requirement saying so. The engine never
lists workflows to find a claim, because the Service's list lags behind its starts.

Claims still open at a start may number more than the start may run: more dispatching claims than
`concurrency`, or more than one under `once`. The engine's first pull settles them before any worker
polls, since a worker carries every run open on its task queue. It takes up the open claims in pull
order: under `run`, each merge claim, which holds no slot, and each dispatching claim while a slot is
free; under `once`, the first open claim alone. It terminates each other open claim by id, with the
reason `release <version>: beyond-concurrency`. It treats each as a claim the release check
terminated: it reads the board again, and claims the card under a new claim only where the board
still owes it work and a slot is free. `once` leaves each card it terminated to the next start's
pull. The engine makes the choice in `src/scheduling/loop.mjs` (`D41` rule 2), and the terminate goes
through the claims dependency to L0.

#2044 settles a case of a restart, with its restart proof (`D41`, the deferred table):

- a side effect the card workflow scheduled but no worker started before the restart, which must
  be checked against the board before it runs.

Until #2044 merges, `R-SCHED-2`, `R-STATE-1` and the `once` verb in `README.md` bind it.

### Activities

Every activity has one attempt, so Temporal retries nothing. L2's redo is the only retry ("Redo on
Temporal").

| Class | Activities | Worker |
|---|---|---|
| Decide | `decide`, which reads the card's facts, then answers L2's next action. Where that answer dispatches a maker in a workspace already made, L2 first composes the maker under the dispatch id `decide` allocates for it (`R-ESCALATE-31`). A line of work L2 finds moved or gone goes back to L2, and `decide` answers L2's attempt decision instead (`R-FAIL-8`) | `rigger` |
| Writes | column changes, the status notice, a hold's notice, an escalation, the maker's settle with its re-reads, and the settle of a judge's dispatch the Service ended by a timeout ("Redo on Temporal") | `rigger` |
| Merge | merge, with the re-reads `R-SCHED-26` and `R-SCHED-171` bound | `rigger-merge` |
| Dispatch | `dispatchStep`, `dispatchRole`, workspace preparation, which has L1 make an attempt's workspace, workspace removal, which has L1 remove the card's directories, or empty one it has finished with, under its claim, and group ending. Group ending has L1 end the groups of a cancelled run's dispatch the Service ended by a timeout | `rigger` |

Each class's start-to-close, heartbeat and cancellation type are set by the card that builds it,
under the two rules below: #1747 for Decide and Writes, #1748 for Merge, and #1599 for Dispatch.
Each lands its limits with the proof that they meet both rules. A dispatch's heartbeat
timeout and interval are the live pair `decide` read for it ("Live settings").

1. **A merge keeps `R-SCHED-26` whole.** A merge `R-SCHED-26` admits runs its re-reads and its
   merge call to their end. Where its last read is mergeable, it merges the original target, or is
   refused as `R-SCHED-26` gives. No activity limit ends it first while its worker is alive and
   reaches the Service. The waits `R-SCHED-171` adds are outside this promise. On a forge slow
   enough, the start-to-close timeout can come first. The merge then makes no further call, and a
   later pull asks again.
2. **A claim is released only after its writes settle.** A claim's workflow returns, and its claim
   is released, only once every mutating activity it started has settled or can make no further
   write to the board, the forge or the card's workspace. The mutating activities are the Writes,
   the merge, a dispatch, and workspace preparation and removal. This holds however the claim ends,
   a cancel or a terminate included ("Releasing a claim").

- `decide` reads the facts itself, so facts never enter a history. It returns an action, ids and a
  reason code from a closed set. A failed `decide`, write or merge ends the claim with a typed
  failure. The engine reads the board again, and claims the card only where the board still owes
  it work.
- A dispatch heartbeats with the details `{ role, round }`, an enum and a count, for observability
  alone. Nothing resumes from them (`D1`). A process group's id stays in L1's record on the host,
  and never enters a heartbeat. The test of the data rule that #1600 lands reads a dispatch's
  recorded heartbeat details and finds those two fields alone.
- On a cancel, a terminate or a heartbeat timeout, a dispatch has L1 end its group, then throws. The
  Service answers a terminated run's next heartbeat as not found.
- Before a dispatch starts its first process, L1 ends every group still recorded under an earlier
  attempt at the same card (#1599). A host waking from sleep can hold such a group.

**When a worker loses the Service.** A heartbeat never reports its own failure, so at each heartbeat
interval read for it, a dispatch also reads the Service's system information on its worker's own
connection, with the interval as the read's deadline. A read that succeeds is a confirmed contact.
The outage spike's Q1 (`docs/spikes/temporal-outage-on-the-laptop.md`) measured what else reaches a
cut-off worker:

| How the worker is cut off | What the SDK delivers during the outage |
|---|---|
| The path refuses, or the Service is stopped | Nothing, until the path returns |
| The path holds the worker's bytes unanswered | A timeout from its own heartbeat timer, about one heartbeat timeout after the outage began |

On either path, once the heartbeat timeout read for the dispatch passes with no confirmed contact,
the dispatch has L1 end its group. It then waits for the SDK to deliver its end, and throws. A
cancel or a terminate the owner makes meanwhile therefore costs at most the dispatch's last
confirmed contact, plus that timeout, plus one interval for the read in flight, plus L1's time to
end the group. The requirement #1599 lands allows L1 60 seconds for that. The bound is the heartbeat
timeout and not an earlier one, because one host runs every attempt (`D41` rule 1), and L1 ends a
leftover group before the next attempt's first process.

The dispatch measures the time since its last confirmed contact on the wall clock, which runs on
while the host sleeps. A sleeping host runs nothing, so the time it is asleep counts toward no
cleanup bound. On waking, each dispatch whose last confirmed contact is more than a timeout old has
L1 end its group at its first check after the wake.

**Releasing a claim.** The engine releases a claim only once the claim's run has closed and every
mutating activity the claim started has settled or can make no further write to the board, the
forge or the card's workspace. No new claim of the card starts before. The mutating activities are
the Writes, the merge, a dispatch, and workspace preparation and removal. This holds however the
claim ends, a terminate on the Service included. A terminate can leave a dispatch's group alive, a
Writes call pending with no group, or workspace preparation or removal holding a change.

A process L1 cannot end, and so records as not ended, stands as a sign until L1 shows it gone, and
the run stops on it as "Signs of an earlier dispatch's process" gives. While the engine cannot
reach the Service it sees no close, and the claim stays held. How the engine establishes these
outcomes is #1599's and #2045's, and #2045 lands the requirement saying so.

Two tests prove these:

- #1599's host test runs a dispatch on a real worker and cuts its path to a dev server through a
  relay, first one that refuses and then one that holds. It terminates the run from a second client
  meanwhile, and measures the group gone within the bound above.
- #2044's tests cover five cases. In the first four, the claim is released only after each settles:
  a dispatch's group alive at a terminate; a Writes call pending with no group; workspace
  preparation holding a change; and workspace removal holding a change. In the fifth, a process
  recorded as not ended raises a sign, the run claims no further card, and a later start claims the
  card once the process is gone.

**The wrapper.** One wrapper in `activities.mjs` sits at every activity's boundary. It turns every
throw into a failure Temporal does not retry. The failure's type comes from a closed set, its
message is fixed wording with ids and a log id, and it carries no cause. The original goes to the
worker's log on the host, under that log id, unless the claim's report takes it, as below.

**What a claim reports to its verb.** Each activity hands the engine in its own process what the
verb says of the claim: L1's results, L2's answers and settles, a hold's closer and its notice, and
each failure's original. The engine keys each by card and run, and adds them to the claim's result,
or puts the original in place of its failure, as the claim ends. The engine then acts on them, and
the verb says them, as on v0's path. None of it enters what the Service stores, and none of it is a
query, a signal or an update ("Steering"). A worker in the verb's process has the verb's output as
its log. The verb names a failure in its original's words, with the log id the Service's failure
names, and the wrapper writes no second entry.

### Live settings

Three settings are live: `temporal.heartbeat.timeout`, `temporal.heartbeat.interval` and
`clock.poll` (`D40` rule 5). Each is read again from the configuration once, at one point:

- `decide` reads both heartbeat values once for each dispatch, as it answers that dispatch, and
  returns them in its result. That read is the one sampling point. The card workflow schedules the
  dispatch with the timeout read, and hands it the interval read. No workflow code reads the
  configuration.
- The engine reads `clock.poll` once for each poll, as it arms that poll. A poll already armed keeps
  its time.

A change saved before `decide`'s read applies to that dispatch. A change saved after it applies from
the next dispatch `decide` answers, even where the workflow has not yet scheduled this one. A
dispatch keeps the pair read for it, whether or not a worker has started it yet. A dispatch
heartbeats on its own timer, at the interval it was handed. Each worker starts with the SDK's
heartbeat throttle at the smallest interval the configuration admits, so the throttle never holds
back a heartbeat the timer sends (`D40` rule 6).

A re-read runs `consumerConfig` and the validator again, in a worker thread, so the process keeps no
second copy of the config module. A key that is not live keeps the value read at the start until the
next start. The validator therefore judges the configuration in effect: each live setting as the
re-read finds it, beside each setting that is not live as the start read it. Where that
configuration is invalid, the re-read is refused whole: L3 records the refusal naming the key, and
each live setting keeps its last valid value. Removing the `clock` block while `run` keeps a trigger
read at its start is so refused, naming `clock.poll`, and the poll keeps its last valid interval.
#1599 and #2046 land what a re-read records.

### The release check

A release ends the old process groups at shutdown, because the old `run`'s exit cleanup ends them.
What runs next, a second dispatch among it, follows what the board still owes: a judge whose sound
marker is already posted at the current head and acceptance is not dispatched again. The release
check is made at every start of `run` and of `once`, before any worker polls:

1. L3 lists the open card workflows. The list lags behind starts, so L3 also describes each
   workflow that may still be open and the list omits. Step 1 is stated by its outcomes, and #1603
   lands the mechanism that meets them:
   - It describes every workflow that may still be open: a Ready card's workflow, which starts
     before its first activity moves the card, and a merge claim still open after its Done move.
   - It describes no claim whose release was recorded, as `slot.release` or `merge.release`, and
     none whose only record is retained v0 history. Its reads stay bounded by the claims that may
     still be open, not by the event record's length.
   - Where a claim's release went unrecorded, because L0's exit cleanup ended it or the sink
     refused its release event, it may describe that claim, but only until the card's next `pull`.

   Step 1 also finds each open run of the trigger workflow, at every start of `run` and of `once`,
   whatever triggers the configuration declares:
   - the list of open runs of the trigger workflow;
   - the running runs each `trigger-` Schedule names in its describe, read from the Schedule's own
     state, not from the lagging list (J6, J15 in
     `docs/journal/2026-12-22-2330-1638-schedule-measurements.md`). The Schedules are each declared
     trigger's, by id, each one the list of Schedules returns, and each id the event record shows
     Rigger created, in `trigger.schedule` `{ id }`, with no later `trigger.schedule.deleted`
     `{ id }`. The record supplies the ids both lists may miss, a Schedule of a trigger since
     removed among them.

   Steps 2 and 3 treat each run found as any other open run (`D41` rule 4): a run whose replay fails
   is terminated, and one that replays stays open. A replayed trigger run fires nothing a start has
   not decided, as "A start under `run`" says.

   Rigger never makes a trigger run that every source omits. It sets `Skip`, under which the Service
   tracks a Schedule's running run (J6). It deletes a Schedule only once that Schedule, paused, names
   no running run, and records the delete only then (step 4 of "A start under `run`"). A Schedule it
   created therefore stays in the record until no run of it is open. The one run every source can
   omit is one the Service started within the list's lag before the start, for a Schedule the owner
   deleted, or set to `AllowAll`, by hand within that same lag. Such a run holds no firing. If its
   replay would fail, its workflow task fails when the worker polls, so it calls no activity, and
   the next start's list finds it and terminates it.

   A start that cannot read the event record lacks the record's ids. Its release check replays each
   run the list and the declared and listed Schedules name, and terminates each failure. That start
   starts no `rigger-trigger` worker (`R-SCHED-133`), so no trigger run is polled in it. The next
   start that reads the record checks the rest before its worker polls.
2. It replays each one's history against this install's workflow bundle, with no worker polling.
3. It terminates each one whose replay fails, by id, with the reason `release <version>:
   replay-incompatible: <failure type>`. The failure type comes from the replay's error class,
   `DeterminismViolationError` or another, and from a workflow task failure's cause enum in the
   history, such as `WORKFLOW_TASK_FAILED_CAUSE_NON_DETERMINISTIC_ERROR`. It never comes from a
   failure's message. #1603 lands the proof of this step's reading, with the release check it
   builds.
4. It records the `release` event ("Telemetry"), then starts the workers.

#1603 proves each outcome of step 1, including retained v0 history, a completed merge that ended
refused and left its card in Review, and both cases that must be described. Two of its tests are:

- **Deterministic.** Which runs the check replays is a function of plain inputs: the list's answer,
  each describe's answer, the board and the event record. Its test hands it a list that omits a
  running `card-<n>`, once for a card in Ready and once for a card in Done whose claim the record
  shows not ended, and the function returns both.
- **Host.** On a real dev server, the test starts `card-<n>` for a card in Ready and for one moved
  to Done with its claim not ended, and stops the poller before either closes. It then starts a
  release whose replay of each run fails. The check terminates both before any worker polls. The
  dev server's list cannot be made to lag, so the list's omission is the deterministic test's.

The engine then reads the board again, and claims a terminated run's card only where the board still
owes it work (`D41` rule 8). A merge the check terminated after its Done move is not claimed again,
and #1603's case of a run moved to Done proves it. Stopping every poller first is
the owner's release step: the job's `bootout` before a reinstall, and one engine at a time per
repository (`R-WORK-4`). `D41` rule 4 records that phase 1 has no other versioning check.

### Steering

Steering is the Service's Web UI and CLI: cancel, terminate and describe, beside the board's labels.
Rigger adds no signal, query, update or reset, because a reset would redo every write made after its
point. A cancel or a terminate ends a claim, not its card. The engine reads the board again, and
claims the card only where the board still owes it work. The owner keeps a card from being pulled on
the board, as in v0.

## Testing Temporal components

`D29` places every test, and `D45` says which Temporal behaviour needs a live Service. This
section gives each kind of behaviour its layer and its tier, and says what a test of them may reach.

**Layers.**

| What is tested | Layer | Tier | Why |
|---|---|---|---|
| What `decide` and the activities decide, the engine's decisions on clock triggers in `src/scheduling/triggers.mjs` with the reconcile's plan among them, the wrapper, and the engine with its injected clock | deterministic | deterministic | Each is what Rigger decides from an answer (`D29` rule 2.2). An activity reads only the clock its test injects |
| The card workflow's choices over an activity's result or failure, in `src/scheduling/card-steps.mjs` | deterministic | deterministic | Each is what Rigger decides from an answer (`D29` rule 2.2) |
| An activity under Temporal's mock activity environment | deterministic | deterministic | It starts no process (`D29` rule 2.1) |
| A replay of a history | replay | deterministic where a measurement shows it starts no process and arms no timer under `D29` rule 3, and host otherwise | It opens no connection. It proves determinism and the release check's reading, and no behaviour |
| The workflows' wiring, the Service's semantics Rigger relies on, and a Schedule's runs | integration | host | Each runs on a real dev server, from the installed `temporal` CLI, and declares wiring under `D29` rule 11 |
| A deadline the Service enforces, and a dispatch activity's effect on a real process | resilience | host | Its claim is a real deadline or what the operating system did (`D29` rule 2.3) |

**Logic stays testable at commit.** The card workflow holds no decision logic. The deterministic
tier tests every branch on a card in `decide`, and every choice over an activity's answer in
`src/scheduling/card-steps.mjs`. That module imports nothing from `@temporalio/workflow`. A workflow
test proves wiring: that the workflow calls what the choice answered, in order, and ends as "The
card workflow" says. It needs one execution for each sequence of activities, not one for each
combination of a choice's inputs.

**Admitting a live test.** `D45` rule 3 says when a test a change adds may reach the dev server or
wait out a real deadline. A scenario that already runs in a file is observed, not run again.

**Isolation.**

- One dev server serves each run of the host tier, with no exception, by the owner's ruling, item
  3 at 1453#7461934114. A shared helper under `test/` starts it on a free loopback port with an
  in-memory store, and stops it when the run ends (#1598).
- `node --test` runs each test file in its own process, so the server outlives them through Node's
  `--test-global-setup`. `test/suite.sh --host` adds that flag, naming the helper, to its `node
  --test` flags. The helper's global setup starts the server once before any file runs, and its
  teardown stops it after the last. It hands each file's process the server's address in an
  environment variable, and #1598's test shows that address reaching a file.
- No test file starts a server of its own. The run's own global setup and teardown prove the
  helper's start, readiness and stop, and the run records their result. A test of a failure that
  starts no server, such as a missing CLI, may run the helper in that state.
- Each test file uses its own Namespace or task queue.
- No test reaches the owner's Service or Namespace. The helper's address is the only one a test
  hands Rigger.
- No test downloads a binary. The helper runs the `temporal` CLI found on `PATH`, and a CI job's
  install step is outside this rule.

**Where host Temporal tests run.** They run locally under `npm run test:host`, and in each CI job
that runs the host tier. Each such job installs the `temporal` CLI (#1598, as the owner's hand work
under `D48` rule 5). Where the CLI is absent, the helper fails and names it, and never skips.

**Doubles.** Temporal's own test tools serve: the dev server, the mock activity environment and the
replayer. No test fakes the Service by hand, with one exception. An error double at the connection,
in L0's Temporal adapter, may stand for a documented state the dev server cannot produce, such as a
permission refusal. Forge and agent doubles stay as v0 has them.

## Triggers

L3 owns three trigger kinds. **Pull** fires on board occupancy: a card in Ready and a free slot.
**Drain** fires on quiescence: nothing in flight. **Clock** fires on a schedule from config.

**Pulls take turns.** Within one invocation, one pull at a time does the following, in this order:

1. records its `trigger` event;
2. acts on each hold's closer that names an issue;
3. reads the board and awaits L2's facts call;
4. reads admission and takes its claims.

Pulls take their turns in the order they ask for them. A pull asks once any settling of a pending
firing that it waits for has ended. Until every pull that asked before it has ended its turn, it
begins none of these. A pull that fails ends its turn as any other does. Three things are outside
the turn: a claim's work, a pull's settling of a pending firing, and its act on a hold's closer that
names no issue. Each may overlap another pull's turn.

The last read of a card's blockers before a pull decides on it is therefore that pull's own
(`R-SCHED-143`). No other pull can claim a card between a pull's offer to L2 and its decision. What
would reverse it: the event record showing free slots and claimable cards waiting on queued pulls
for longer than the poll interval.

A pull offers L2 no card that was claimed when its read of the board began. Such a card's work can
end while that read is in flight, so the read may show the card as it was before. A later pull, of
this run or of the next invocation, reads it afresh.

Scheduled work is visible work. A clock trigger declares whether its work is a card; when it is,
the trigger creates the card and L2 runs it like any other. A trigger declaring an internal job
runs it in-process, with no card, as "How a clock trigger fires" sets out. `R-SCHED-5` names
what else may run without a card. An occurrence missed
while Rigger was down fires once at the next start, or not at all, as the trigger's own catch-up
policy says.

A clock trigger is declared where the clock declaration's `triggers` names at least one trigger. A
clock declaration holding a `poll` and no trigger declares none. With no clock trigger declared,
`run` ends once the board drains, and the supervisor's next start is what reads the board again:
launchd's relaunch on macOS, or the systemd unit's restart on Linux and WSL2 ("Supervising `run`",
below). While a clock trigger is declared, `run` stays up after the board drains
and fires each trigger as it comes due. Under `once`, no clock trigger arms or fires, and nothing
in the two subsections below applies (M7-U2 Q12 on #1009).

**A poll while partly occupied.** With no clock trigger declared and `clock.poll` declared, `run`
also fires the pull trigger every `poll` milliseconds while it holds a claim and a slot is free. The
next such poll comes `poll` milliseconds after the last one's reads and claims end, whatever they
answered, so a failed read is tried again. A poll checks both as it comes due and again as its turn
comes ("Pulls take turns"). Where no claim is held or no slot is free, it reads nothing and records
no `trigger` event. A poll whose `trigger` event the sink refuses claims nothing. A poll hands the
verb its failures, and neither a closer nor anything of the board. `run` polls no more once it holds
no claim, and ends at the drain as before, waiting for no poll that is not yet due. Where
`clock.poll` is absent, `run` pulls only at its start and at each slot release. What would reverse
it: the event record showing these polls using a large share of the forge's allowance.

### Clock triggers on Temporal

Clock triggers move to Temporal Schedules, by the owner's ruling, item 4 at 1453#7461675490, and
`D43` records the mechanism. A trigger's Schedule fires it in the ordinary case, and the engine
decides which occurrences fire. The engine fires an occurrence the Schedule did not deliver, and
fires nothing the declaration does not name.

The mechanism binds `rigger run` from #1601's merge. Until then `run` fires clock triggers as v0
does: the timer in `src/scheduling/clock.mjs` wakes L3 at each occurrence, and "How a clock trigger
fires" applies without the parts it marks as #1601's. Each claim below about how the Service runs a
Schedule cites a measurement, J1 to J16, in
`docs/journal/2026-12-22-2330-1638-schedule-measurements.md`, and holds under the conditions that
measurement names.

#### The Schedule

Each declared trigger has one Schedule in the repository's Namespace, with the id `trigger-<name>`:

- **Spec.** One interval, the trigger's `interval`. Its phase is the anchor's seconds since the Unix
  epoch, modulo the interval, and its start time is the anchor. The Service acts at the anchor and
  at each interval after it, and never before the anchor (J14).
- **Action.** A run of the workflow type `trigger`, with the workflow id `trigger-<name>`, on the
  task queue `rigger-trigger`, with no input. The Service names each run `trigger-<name>-<time>`,
  the time being the occurrence in whole seconds. It sets the run's search attribute
  `TemporalScheduledById` to the Schedule's id, and `TemporalScheduledStartTime` to the occurrence
  (J8).
- **Policies.** The overlap policy `Skip`, a catch-up window of 365 days, pause on failure off and
  no jitter (`D43` rule 4). These are also the Service's defaults (J1), and Rigger writes each
  explicitly.
- **State.** Unpaused while the trigger is declared. Each start under `run` lifts a pause (`D43` rule 7).

The Schedule holds no memo, note or search attribute of Rigger's. Its id and its action's ids are
made of fixed literals and a trigger name, and its spec holds times and durations.

**Declared schedules.** One function in `src/config/` computes a trigger's occurrences ("Extension
points"). From #1601's merge, the validator refuses what the Service cannot keep:

| Declared | What Rigger does, and what the Service does |
|---|---|
| `interval` a whole number of seconds, `anchor` on a whole second and no later than `2099-12-31T00:00:00Z` | Accepted. The occurrences are the anchor plus a whole number of intervals, and the Service's next action times are the same times (J14, J16) |
| `interval` under one second | Refused, naming the key (`R-CONFIG-25`). The Service refuses such an interval as too small (J3) |
| `interval` over one second and not a whole number of seconds | Refused, naming the key (`R-CONFIG-25`). The Service acts at whole seconds: 1,500 ms acted every second, and 2,500 ms every two seconds (J3, J14) |
| `anchor` with fractional seconds | Refused, naming the key (`R-CONFIG-26`). The Service acted at the whole second of a start time 250 ms past it, before the anchor (J14) |
| `anchor` after `2099-12-31T00:00:00Z` | Refused, naming the key (`R-CONFIG-26`). A start time of `2099-12-31T00:00:00Z` planned its actions, and one in 2111 planned none (J16) |
| `anchor` in the future at the start | The first occurrence is the anchor, and so is the Service's first action (J14, J16) |
| `anchor` in the past at the start | The first occurrence after the start is the anchor's first interval after it. The Service starts no run for a time before the Schedule exists, and first acts at that occurrence (J14) |
| `interval` above 365 days | Refused, naming the key (`R-CONFIG-25`). The Service planned an action for 365 days, and none for intervals of 140 years or more (J4) |

The refusals bind from #1601's merge. A configuration v0 accepted that declares any of them is
refused at the first start after the upgrade, as any configuration the validator refuses. `run` and
`once` then create no Schedule, start no worker, and exit non-zero naming the key. `README.md` tells
the consumer what to change. The refusals read the configuration alone. An arming the event record
already holds stays readable whatever its interval, and a v0 arming the validator would now refuse
differs from every schedule it accepts, so the corrected trigger is newly declared.

#### The trigger workflow and the firing activity

- **The trigger workflow** reads its two search attributes. It calls the firing activity once,
  handing it the occurrence, a time, and whether the trigger's own Schedule started it. It answers
  that only where `TemporalScheduledById` begins with `trigger-` and the run's id is that id, a
  hyphen and the occurrence. It returns the activity's result. It holds no timer and no other
  branch, ends only by returning or by a typed failure through the catch-all the card workflow has,
  and has no execution timeout and no run timeout.
- **The firing activity** takes the trigger's name from its run's id. It hands the engine the name,
  the occurrence and the enum, and awaits the engine's answer for that occurrence. It returns that
  answer as a typed result: the outcome `card` with its issue number, `job`, `failed`, `abandoned`
  or `pending`, or `missed`, `not scheduled`, `not due`, `not declared` or `other schedule`. It has
  one attempt, like every activity.
- **The firing is the engine's.** The engine opens the card or runs `report`, in its own process,
  as "How a clock trigger fires" sets out. A run's end, by a timeout, a cancel or a terminate, ends
  no firing the engine began, and the engine never begins a second firing for one occurrence.

#### Which occurrences fire

The engine, in `loop.mjs`'s `run`, decides each occurrence on its own, from plain inputs, which
`src/scheduling/triggers.mjs` holds as functions. An occurrence here is a time the trigger's
declaration names after its newest arming.

**Meeting.** The engine meets each occurrence once, at the first of these:

- its delivery through the firing activity;
- its backstop, 10 seconds after it;
- a catch-up moment after it came due, as below;
- the meeting of a later occurrence of the same trigger.

Meeting an occurrence first meets each earlier occurrence of that trigger that the engine has not
met, oldest first. The engine therefore meets each trigger's occurrences in their order, whatever
order the deliveries arrive in, and holds for each trigger the newest occurrence it has met.

**On time or missed.** At its meeting, an occurrence is **missed** where any of these holds:

- it came due before the run's start reached the Service;
- it came due while the outage boundary was open;
- the engine meets it more than 60 seconds after it came due (`D43` rule 6, and the owner's ruling
  at 1638#7990761246).

Any other occurrence is **on time**. Each test reads only the occurrence's own due time and its own
meeting. Meeting one occurrence late, or during an outage, makes no other occurrence missed, and an
outage that opens after an occurrence came due leaves it on time.

**What a meeting does.** An on-time occurrence is **owed**. L3 records `trigger.owed` `{ name,
occurrence }` for each occurrence that joins the firing queue: an on-time one at its meeting, and
one a catch-up selects at that selection. A sink that refuses it is the halt ("Failure model"). An
owed occurrence joins the firing queue, which holds owed occurrences of every trigger in the order of their occurrences, and
by trigger name in code-unit order where two tie. It fires once its turn comes while the outage
boundary is closed. It stays owed through a later delivery, a later outage, a later pause and a
restart, until it fires. A missed
occurrence fires nothing at its meeting. It joins the trigger's missed occurrences, which the next
catch-up decides.

**Once only.** An occurrence fires at most once. The event record holds each firing's start under
its occurrence, as in v0, and the engine begins no firing for an occurrence whose start the record
holds.

**Owed across a restart.** At a start under `run`, the trigger's owed occurrences are those the
record holds a `trigger.owed` for, after its newest arming, with no firing's start. They include
an occurrence a catch-up selected. L3 queues them in order before the start's catch-up, under
either catch-up policy, and they fire once each as owed. The start therefore restores the queue as
the record holds it. This design assumes no stop between an on-time meeting and its `trigger.owed`
append. A stop in that window is outside #1638's acceptance, by the narrowing the card records on
#1638.

**Answering a delivery.** The engine answers each delivery in this order, taking the first that
holds:

1. A delivery whose run the trigger's own Schedule did not start fires nothing: `other schedule`.
2. A delivery naming a trigger the start did not declare fires nothing: `not declared`.
3. A delivered time the declaration does not name fires nothing: `not scheduled`.
4. A delivered occurrence after the present fires nothing, and the engine has not met it: `not
   due`.
5. An occurrence the engine has met, or one before the run's start, which the start queued as owed
   or its catch-up met, makes no second meeting. The answer is that occurrence's outcome once it has one, or
   `missed`.
6. Any other occurrence is met at this delivery, as above. The answer is its outcome once it fires,
   or `missed`.

**The backstop.** The occurrence timer in `src/scheduling/clock.mjs` wakes L3 10 seconds after each
occurrence after the run's start. Where the engine has not met that occurrence by then, the
backstop meets it. The backstop reads nothing from the Service. It fires each occurrence the
Service does not deliver in time:

- one `Skip` skipped while the trigger's previous run was open (J6), as during a long firing;
- one a paused Schedule does not start (J11);
- one of a Schedule the owner deleted or edited by hand (J12, J13), until the next start restores
  it.

**Catch-up.** L3 applies each trigger's catch-up policy at three moments: the start, each close of
the outage boundary, and each late meeting. At each moment it first meets every occurrence that has
come due and that it has not met, so an outage's occurrences count at its close whether or not the
Service delivered any. Then, while the boundary is closed, it decides the missed occurrences met
since the previous moment:

- `fire` makes one firing, for the newest of them, unless it came due more than 365 days before. It
  joins the firing queue at its occurrence's place, and L3 records its `trigger.owed`;
- `skip` makes none.

At the start, the missed occurrences are each one before the start and after all three of: the
newest arming, the last firing, and the newest `trigger.owed`. They are the occurrences that came
due while `run` was down, or that the run before it missed and had not yet decided. Where the
previous run decided some under `skip` and this start reads `fire`, the start decides them again,
as `R-SCHED-170` allows, and at most one firing follows. A late meeting while the boundary is open leaves its missed occurrences to the
boundary's close. The policy in force is the one the start read, since `catchUp` is not live. Where
the policy changed while occurrences were missed, the new one therefore governs them, and at most
one firing follows. An interval is at most 365 days, so the newest missed occurrence always falls
within the window.

**A pause changes no firing** (`D43` rule 7). A paused Schedule starts no run (J11), so the
backstop meets each of its occurrences, and each fires or is missed as it would be unpaused. Each
start under `run` lifts the pause.

#### The outage boundary

The engine holds one outage boundary, which is `R-SCHED-132`'s outage:

- It opens at a call of the engine's to the Service that fails to reach it. A call the Service
  answers, with any answer, reaches it.
- It closes at the next try that reaches the Service. While it is open, the engine tries at each of
  the run's intervals, as "Redo on Temporal" says.

The pull, the merge claim, a firing at its turn, the catch-up and the settling of a pending firing
all read that boundary, and nothing else. The firing activity's worker reaches the Service on its
own connection, and the engine never reads that connection as the boundary. A delivery can
therefore arrive while the boundary is open. Its occurrence is on time or missed by its own due time
and meeting, and no firing begins until the boundary closes.

A firing that began before the boundary opened runs to its end. Its writes go to the forge and to
the event record, and neither needs the Service. The record then holds the firing's start, so no
later firing repeats its work.

#### A start under `run`

At a start under `run`, at its first try that reaches the Service, L3 takes these steps before the
`rigger-trigger` worker polls:

1. It arms each declared trigger, as "How a clock trigger fires" says.
2. The release check replays each open run of the trigger workflow with every other open run, and
   terminates only one whose replay fails (`D41` rule 4, step 1 of "The release check").
3. It reconciles each declared trigger's Schedule:
   - absent: it creates the Schedule, and records `trigger.schedule` `{ id }`;
   - holding another spec, action or policy than the declaration's: it updates the Schedule;
   - paused: it lifts the pause.
4. For each Schedule whose id begins with `trigger-` and names no declared trigger, it pauses the
   Schedule and describes it. Where the describe names no running run, it deletes the Schedule and
   records `trigger.schedule.deleted` `{ id }`. Where it names one, the Schedule stays paused, and a
   later start deletes it. Every other Schedule it leaves, and any run one starts fires nothing.
5. It queues each trigger's owed occurrences from the record, then applies each trigger's catch-up
   policy.
6. It starts the `rigger-trigger` worker.

A trigger run from before the start, once the worker polls, delivers an occurrence the start's
catch-up met, or a time the declaration no longer names, so it fires nothing. Until it ends, `Skip`
starts no other run of its Schedule (J6, J15), and the backstop fires each occurrence meanwhile.

The Service may refuse a create or an update. L3 then names the refusal and the trigger, `run`
hands the failure to the verb, and the backstop alone fires that trigger for the run's life. A sink
that refuses `trigger.schedule` or `trigger.schedule.deleted` is the halt ("Failure model"). A start
that cannot read the event record takes none of steps 1 and 3 to 6, and fires no trigger for that
run's life (`R-SCHED-133`). Its release check, step 2, still replays the open trigger runs it can
find, as "The release check" says.

`once` takes none of these steps and starts no `rigger-trigger` worker, so no trigger fires under
it (`R-SCHED-35`). Its release check finds and replays each open trigger run before any worker
polls, as under `run`. An occurrence that
falls while only `once` runs is met by the next start under `run` as one before its start.

#### What the owner does on the Service

Steering on the Service is cancel, terminate and describe (item 8 at 1453#7461675490). The owner may
still act on a Schedule by hand. Rigger answers each run that results as any delivery, so an act by
hand never fires an occurrence twice, and fires none the declaration does not name:

| The owner's act | What Rigger does then, and at the next start under `run` |
|---|---|
| pauses the Schedule | The Service starts no run while the pause stands (J11). The backstop meets each occurrence 10 seconds after it, and it fires or is missed as unpaused (`R-SCHED-161`). The next start lifts the pause |
| unpauses it | The Service starts no run for the paused span (J11). Nothing changes for Rigger |
| deletes the Schedule | Its open runs carry on (J12). The backstop meets each occurrence, and the next start creates the Schedule again (`R-SCHED-163`) |
| triggers it by hand | Under `AllowAll`, the Service started a run at the moment of the trigger, in whole seconds, and none for a trigger on the second of a run it had started (J9). Whatever it starts, the delivered time is answered as any delivery: a time that is no occurrence fires nothing, and an occurrence is met by it, so it fires once where on time and nothing where already met (`R-SCHED-164`) |
| backfills it | Under `AllowAll`, the Service started a run for each occurrence in the range, at once (J10). Whatever runs it starts under `Skip`, each delivered occurrence is answered as any delivery. One already met, or before the run's start, answers its outcome or `missed`. One not yet met is met by it, so it fires once where on time (`R-SCHED-164`) |
| edits its spec or action | The Service acts at the edited times (J13), and a delivered time the declaration does not name fires nothing. The backstop meets each declared occurrence. The next start restores the spec, the action and the policies (`R-SCHED-163`) |
| edits a policy | Nothing changes which occurrences fire. The next start restores the policy |
| sets pause on failure, after which the Service pauses the Schedule itself | That pause is a pause, as in the first row. A run that timed out paused its Schedule, with a note naming the run (J7). Rigger never sets the policy, and the next start turns it off and lifts the pause |
| terminates or cancels a trigger run | The run ends, and no firing the engine began ends with it. An occurrence not yet met is met by the backstop |

#### Each case

Every state below is under `run` with a readable record, unless its row says otherwise. "Catch-up"
means the trigger's catch-up policy, applied as above.

| State | What happens |
|---|---|
| a firing still runs when the next occurrence comes due | the later occurrence fires once the earlier settles, by its delivery or, where the Service skipped it, by the backstop |
| several occurrences come due during one firing | each fires in turn, in order, even where the Service skipped the earlier ones and delivered a later one before their backstops: a card trigger opens one card for each, and a `report` trigger runs `report` once for each (`R-SCHED-160`) |
| an occurrence comes due while admission is closed | it fires: a card trigger opens its card, and `report` runs (`R-SCHED-33`, `R-SCHED-34`) |
| `run` stopped, the Service up, a trigger run from before the stop open | the start's release check replays the run; catch-up at the start decides the occurrences before it, and the run's delivery fires nothing more |
| `run` stopped, the Service up, no trigger run open | catch-up at the start decides them |
| `run` up and unable to reach the Service | each occurrence due while the boundary is open is missed; at the close L3 meets them, delivered or not, and catch-up decides them |
| `run` and the Service both down, the host asleep among the causes | each occurrence of the gap is missed where it came due while `run` was down or the boundary was open, or is met more than 60 seconds late at the wake; catch-up decides them once the boundary is closed |
| exactly one occurrence missed in any of the four rows above | catch-up decides it: `fire` fires it, and `skip` does not |
| the catch-up policy changed while occurrences were missed | the policy the start read governs them, and at most one firing follows |
| the missed span longer than 365 days | no firing for an occurrence older than 365 days; catch-up decides the rest |
| a firing begun before the boundary opened | it runs to its end; no second issue for the occurrence, and `report` does not run again for it, at the close or at a restart |
| an occurrence delivered after the boundary opened | it is on time where it came due before the boundary opened and is met within 60 seconds, and missed otherwise; no firing begins until the boundary closes |
| a start that cannot read the event record | no trigger fires for that run's life; Rigger names the record and why it could not read it (`R-SCHED-133`) |
| a sign standing, `run` still up | each trigger fires until `run` ends, because a firing is neither a dispatch nor a claim (`R-SCHED-162`); occurrences after `run` ends are met by the next start |
| the board drained | the trigger fires, since a declared trigger keeps `run` up (`R-SCHED-28`) |
| only `once` running | nothing fires; the next start under `run` meets the occurrence as one before its start, and catch-up decides it |
| an occurrence met more than 60 seconds late, by a backfill or the Service's late start after a restart, while an occurrence due inside the connected period awaits its backstop | the late one is missed; the awaiting one is still met by its backstop and fires where that is on time, under `skip` as under `fire` |
| an on-time occurrence queued behind another firing, then the boundary opens before its turn | it stays owed, and fires once the boundary closes, under `skip` as under `fire` |
| the boundary open for a few seconds over one occurrence, its delivery arriving after the close | the occurrence is missed, and the close meets it: `fire` fires it once, `skip` fires none, and the later delivery answers without a second meeting |
| the owner pauses the Schedule while an occurrence due before the pause awaits its backstop | the pause changes nothing: the backstop meets the occurrence, and it fires |
| owed occurrences queued behind a long firing when Rigger restarts, none due while it was down | the start queues them from their `trigger.owed`, and each fires once, under `skip` as under `fire`; catch-up finds no missed occurrence |

**Declaration changes,** read at a start under `run`:

| Change | What happens |
|---|---|
| a trigger newly declared | the start arms it and creates its Schedule; it first fires at its first occurrence after that start, and never for one before (`R-SCHED-135`) |
| its schedule changed | newly declared, so armed again; the start updates the Schedule. A run from before the start delivers an occurrence before the start or a time the new schedule does not name, so no occurrence of the old schedule fires after that start |
| its schedule changed back, read A, then B, then A at three starts | newly declared at the third start as at the second, because the latest start before it read B (`R-SCHED-135`) |
| its schedule read A, then B, then B | newly declared at the second start, and not at the third, which reads what the latest start before it read |
| its card template or internal job changed | not newly declared; the next firing uses the template or job the start read. A pending firing settles as "How a clock trigger fires" says |
| its catch-up policy changed | not newly declared; the new policy governs the occurrences missed across the change |
| renamed | the old name is removed, as below, and the new name is newly declared |
| removed | the start records its disarming, pauses its Schedule, and deletes it once it names no running run; the trigger fires nothing after that start. Declared again at a later start, it is newly declared |
| a Schedule in the Namespace that names no declared trigger | it creates nothing: its runs answer `other schedule` or `not declared`. The start pauses and then deletes it, as step 4 of "A start under `run`" says, where its id begins with `trigger-`, and leaves it otherwise |
| any of the second, fifth, seventh or eighth rows, with a trigger run from before the stop open | the release check replays that run, and its delivery fires nothing: an occurrence before the start, a time the new schedule does not name, or a removed name. The declaration change governs, and the next firing uses the template the start read |

**How `R-SCHED-5`, `R-SCHED-31`, `R-SCHED-32`, `R-SCHED-33` and `R-SCHED-34` hold on a Schedule.**

- `R-SCHED-5`: a trigger run dispatches nothing, holds no card, and makes no firing of its own. The
  engine's firing opens the card the trigger declares or runs `report`, and nothing else.
- `R-SCHED-31`: each on-time occurrence fires, by its delivery or by the backstop, whatever the
  previous firing's card or run is doing, whatever order the deliveries arrive in, and through a
  later outage or pause. `Skip` therefore loses no occurrence. A missed occurrence follows
  `R-SCHED-134`.
- `R-SCHED-32`: the engine fires each occurrence once, however many runs, backstops or catch-up
  moments meet it. The event record holds the firing's start and outcome under its occurrence, and
  a pending firing settles by its mark, as in v0. No run's end begins a second firing.
- `R-SCHED-33` and `R-SCHED-34`: admission governs no firing, as in v0.

**What would reverse each choice.** `D43` holds the reversal of each rule above. The module
`src/scheduling/triggers.mjs` holds the engine's decisions apart from `loop.mjs`, so the
deterministic tier tests them with injected clocks. What would reverse it: a second caller of those
decisions outside `run`, such as `plan` showing the next occurrences, which would move them under
`src/config/` beside the parser.

### While a clock trigger keeps `run` up

`loop.mjs`'s `run` decides not to end at drain while a clock trigger is declared. No module outside
it makes that decision. In every state this subsection does not name, `run` acts as it does with no
clock trigger declared.

**The board poll.** While no claim is held, `run` polls the board every `poll` milliseconds. A
poll is Pull's own read, not a fourth trigger kind:

- It is how L3 sees a card ready and a slot free once neither launchd nor the systemd unit starts
  `run` again.
  `R-SCHED-6`'s three occasions are unchanged.
- Each poll fires the pull trigger, and records the event a pull trigger records: `trigger`, with
  `trigger: 'pull'`.
- A poll that claims nothing fires no second drain in the same idle period. Drain still fires once
  per idle period.
- A poll that claims a card ends the idle period.

The poll starts whenever no claim is held, whatever ended the last claim. A drain, a merge claim's
end and a claim whose move the board refused each leave `run` holding no claim. Where no drain
fired before the poll started, the first poll that finds nothing in flight and nothing to pull fires
it.

While one or more claims are held, a `run` a clock trigger keeps up does not poll. It pulls again at
each slot release. Partly occupied, it therefore sees a new Ready card only at its next release.

Two polls never run at once. The next poll fires `poll` milliseconds after the previous poll
settles, not after it starts. From #2046's merge, `poll` is live, and the engine reads it as it arms
each poll ("Live settings"). A poll whose reads outlast `poll` therefore delays the next one, and
never overlaps it.

The timer lives in `src/scheduling/clock.mjs`, with a clock its caller injects, so a test needs no
sleeps. That one timer wakes L3 both for the poll and for each trigger's next occurrence.
`loop.mjs` wires it into `run`, and holds no timer of its own. From #1601's merge, the occurrence
wake is the backstop, 10 seconds after each occurrence ("Clock triggers on Temporal"). What would reverse it: a third
timer need unrelated to the clock, which would make the module a scheduling utility.

A clock trigger's firing is no claim, so it never counts as in flight. That holds for an internal
job's firing as for a card's: it holds no claim and no slot, so it holds back neither the poll nor
the drain, and neither waits for it. A card a firing creates ends the idle period only when a pull
claims it. What would reverse it is what would reverse the in-process job ("How a clock trigger
fires").

**A poll in each idle state.**

| State | What happens |
|---|---|
| admission closed | the poll removes each usage limit's closer that has reset, and claims nothing unless a trial is due ("Admission after a usage limit"); it names each closer left as "Failure model" says |
| admission open, and no card to pull | the poll claims nothing, and `run` hands the verb what the board holds, as set out below |
| a read of the board, the priority, the facts or admission fails | the next poll fires on schedule, and `run` hands the failure to the verb as set out below |
| the sink refuses the poll's `trigger` event | the poll claims nothing, under the halt ("Failure model"); the next poll fires on schedule, and `run` hands the refusal to the verb |
| a hold's closer could not be saved | `run` polls no more. It ends once the claims it holds finish, and exits non-zero naming the failure, as "Failure model" says |
| a sign of an earlier dispatch's process stands | the poll claims nothing; `run` ends once no dispatch it started still runs, and exits non-zero naming each sign ("Signs of an earlier dispatch's process") |

`run` ends on a hold's closer it could not save, rather than polling on. No pull claims a card
after that failure, so a `run` that stayed up would poll and claim nothing for the rest of its
life. Ending it lets the supervisor's next start, launchd's or the systemd unit's, read admission
again. What would reverse it: a `run`
that can read admission again and clear that failure itself.

**Where `run`'s outcomes go.** With no clock trigger declared, `run` hands the verb what every card
answered once it ends. The verb prints it and picks the exit status. While a clock trigger keeps
`run` up, it hands the verb its outcomes as follows:

- At each drain trigger, `run` hands the verb what settled since the previous drain: each card's
  outcome, the closers a closed admission answered, and each failure.
- A poll that fails, or whose `trigger` event the sink refuses, hands its failure to the verb as
  that poll settles. The failure is among that idle period's outcomes, and the next drain does not
  hand it again.
- A poll that finds no card to pull, and does not fail, hands the verb, as that poll settles, two
  accounts. One is each closer of a closed admission. The other is what the board holds (`R-SCHED-150`). Each is fixed as
  the poll ends its reads, and nothing that happens afterwards changes it, whoever does it.
- At the run's first poll the verb says both (`R-SCHED-151`). At a later poll it says each only where
  it differs from the last one the verb gave, and says of the board that it is as that poll read it
  (`R-SCHED-158`). Where admission is open, it says nothing of admission.
- The verb makes that comparison, because it alone knows what it has said. It compares the accounts
  and never the words. For admission it compares each closer's kind, reason and time, in whatever order they were read, and for the
  board whether it holds work and, where it does, its counts. A closer the verb named at a drain, or
  as a hold closed admission, is part of the last account it gave.
- A read that fails the poll, a refused `trigger` event, an unreadable admission and a hold's notice that failed
  are each printed at every poll that meets them. None of them makes the verb say either account
  again.
- A refused card's reason that the verb has not yet printed goes with the next lines it prints, and
  never makes it print by itself. The verb says that no card was pullable only at a drain with
  nothing else to hand over.
- A clock trigger's firing hands the verb, as it settles, each failure "How a clock trigger fires"
  names. A `report` firing hands it the report L5 returned, unread, as one hand-over.
- But for those rules, the verb prints each hand-over as it prints a whole run with no clock trigger
  declared. It exits at none of them.
- A `run` ended by a signal while its launchd job stays loaded runs L0's exit cleanup, which sets
  the exit status ("Failure model"). launchd relaunches it at the job's next `StartInterval`. Under
  the systemd unit, `Restart=` starts it again once `RestartSec` has passed, unless the owner
  stopped the unit.
- A `run` ended at a `bootout` runs the same exit cleanup. The `bootout` unloads the job, so nothing
  relaunches `run` until the job is loaded again (`README.md`, "To unload the label"). A `run` ended
  at `systemctl --user stop rigger.service` runs it too, and nothing starts `run` again until the
  owner starts the unit.
- A `run` ended on a hold's closer it could not save hands the verb what settled since the previous
  drain and was not yet handed, and the verb exits non-zero, as above.
- A `run` ended on a sign hands the verb what settled since the previous drain and each sign, and
  the verb exits non-zero ("Signs of an earlier dispatch's process").

**Counting a card this run set aside.** What a later poll says the board holds counts each card the
run set aside (`R-SCHED-158`). L3 has L2 read those cards' facts only once the poll has found no card
to pull, as the last step of the poll's turn ("Triggers"), so a failed read of one stops no claim.
Where L2 cannot answer the card for a failed read, that failure is the poll's, and the poll then
hands over neither account. Where L2 refuses the card for a failed read, the card counts as
refused, as `plan` counts it. The poll's reads end with this one, so the board's items can be older
than those facts. L2 answers for such a card as it does for `plan`: it writes nothing and records no
event of its own. L0 still records that read's forge calls. L3 claims no card on that answer, and the
skip stands. What would reverse the verb making the comparison: a second reader of `run`'s hand-overs
that needs only what changed.

**Cards this run set aside.** A card L3 excludes outright under "Failure model"'s direct set-aside
table is **set aside**. No-clock action memory excludes an identity, not its card. With no clock
trigger declared, a set-aside card stays skipped until the owner answers its escalation, as "An
answer ends a skip" below says, or the run ends at the drain. While a clock trigger keeps `run` up,
a set-aside card stays skipped until a read begun after the run set it aside finds it outside its
compared columns (M7-U4 Q20 (c) on #1009). Each holds whatever set the card aside.

A card's **compared columns** are the columns Rigger can have last known it in (M7-U27 on #1009). At
the claim, they are the column the pull that claimed it read, and the target of each change this run
made to the card's column that the board accepted while that read was in flight. A read is in flight
from when its pull takes it until that pull has compared and claimed from it. Each such change the board accepts afterwards makes its target
the one compared column. The claim's move to Coding, L2's moves, the `created` placement, the lane's
moves at a merge's end and an escalation's move to Owner are such changes, so none of them ends the
skip, but for the window set out below. A change the board refused leaves the compared columns as they were.
A change counts as accepted once its answer reaches L3, because L3 knows a change only from that answer. A read can show a `created` placement before its answer arrives, or that answer can land after a later change of this run's, and either can end a skip and let a pull claim the card once more. Only a firing's write reaches a card this run holds no claim on, so that window is one write's answer long. What would reverse it: the event record showing a card pulled twice this way, which would have L2 tell L3 of a change before sending it.

L3 cannot tell whether a read saw the card before or after a change of this run's that the board
accepted while that read was in flight. For that read, the change's target therefore counts as a
compared column too, beside the compared columns as the read began.

Each read of the board ends a skip, or leaves it, as follows:

| A read of the board | What follows |
|---|---|
| begun before the run set the card aside | the skip holds, whatever column the read shows the card in |
| begun after, finding the card in no column | the skip holds, and its compared columns stay as they were |
| begun after, finding the card in one of its compared columns for that read | the skip holds. A card whose one compared column is Ready stays skipped while each read finds it in Ready |
| begun after, finding the card in Ready, Ready being none of its compared columns for that read | the skip ends, and a pull claims the card as it claims any Ready card, at the next poll or slot release |
| begun after, finding the card in a column other than Ready and other than each of its compared columns for that read | the skip ends, and a pull answers the card as it answers any card in that column |
| begun after a refused change that the forge made anyway | the read finds the card in the change's target column, so the skip ends under the two rows above |

A read begun after the run set the card aside, while the board accepted no change of this run's to the
card, that leaves the skip makes the column it shows the one compared column. Before such a read, a
person's move into one of the compared columns goes unseen.

L3 sees only what each read shows. A card moved out of its column and back again between two of
this run's reads therefore stays skipped, because a change undone before the next read is not
seen. A skip that ends removes the card from the memory, and a later setting aside starts its
entry afresh. A new `run`, as after launchd's relaunch or the systemd unit's restart, starts with
no card set aside.

**An answer ends a skip.** This binds a run with no clock trigger declared (`R-SCHED-65`). L2 hands
L3 the ordinal of the latest answer to a card, as "An answered escalation" names it, and 0 where the
card has none. L3 compares ordinals and reads nothing else of the answer. At a claim, the run takes
the ordinal L2 read at that pull as the one it knows. At each pull whose read of the board began
after the run set a card aside, L2 reads the skipped card's latest answer. An ordinal above the
known one ends the skip, before the pull offers L2 its cards, and becomes the known one. The pull
then answers the card as any card in its column. Where the pull claims nothing, or has no slot for
the card, the skip has still ended.

Each answer therefore ends at most one skip, and nothing else ends one, so a run never loops on an
escalated card. Where the ordinal L2 read at the claim missed an older answer, a later read that
shows it ends the skip once, and the run can claim the card once more with no new answer. What would
reverse that: the event record showing such a claim. A read of the board that does not show the
label yet ends nothing, because only the label's removal raises the ordinal. An answer given before
any pull has read the board still ends the skip.

When an answer ends a skip, L3 also forgets each action it remembers having begun for that card, and
its count of line-of-work stops. Deferred identities and the maker bar stay ("Failure model").

Where the run knows no ordinal for a card, because the read at its claim failed or L2 made none
there, L2 reads the card's latest answer at the next such pull even while the card shows the
escalation label. The first ordinal L2 reads becomes the known one and ends nothing. An answer given before that read waits for
the next invocation. What would reverse it: the event record showing such waits.

`loop.mjs`'s `run` keeps the memory, in place of its set of excluded card numbers. For each card it
keeps the card's number, its compared columns, and how many reads of the board had begun when it set
the card aside. It also keeps the ordinal of the latest answer it knows for each card it claimed.
For each read in flight, it keeps the targets of this run's changes to the card that the board
accepted meanwhile. Each of L2's column changes hands L3, once the board accepted it, the column it
left the card in, and `run` takes that as the change's target. `take`'s `available` is the step that
compares. For a read begun after the setting aside, it compares the item's `column`, which
`readPriority` already answers, with the card's compared columns for that read. No other module
holds the memory. What would reverse it: a second reader of the memory, such as `plan` or `doctor`
showing which cards are skipped.

**What a poll costs.** One idle poll is one `take`. With admission open, it makes about 3 + *a* +
*b* + *c* + 6*r* + *o* forge calls, where *a* counts the cards in Ready, Coding, Review or Owner. Of
those, *b* counts the ones in Ready, and *r* the ones in Coding, Review or Owner holding exactly one
open pull request. Of the cards *r* counts, *c* counts the ones in Review or Owner whose acceptance
a judge returned, whether or not Rigger has said so. Of the cards *r* counts, *o* counts the ones in
Owner that show no escalation label. *o* also counts each card whose timeline step 4 of "An
unfinished escalation" reads. This figure is a judgment,
not a measurement, and its premise is the reads `take` and `facts.mjs` make:

- `readColumns` and `readPriority`, once each, with one more page of `readPriority` per 100 items;
- `readBranches`, once, where any card is in one of those four columns;
- one read of each such card's pull requests;
- `readBlockers`, once for each card *b* counts;
- `readIssueComments`, once for each card *c* counts, where L2 looks for the return on the card's
  issue (`R-LOOP-45`);
- for each card *r* counts, `readMergeBase`, `readDiff`, `readComments`, `readMergeable` and
  `readEffectiveRules`, then `readCheckStates`;
- for each card *o* counts, `readIssueTimeline` ("An escalation whose label never landed" and "An
  unfinished escalation").

Apart from those pages of `readPriority`, the figure counts each read as one call, however many
requests it sends. A further page, and the read of a comment author's permission, are such requests.

In a run a clock trigger keeps up, a poll that finds no card to pull reads the cards the run set
aside after the others. The figures *a*, *b*, *c*, *r* and *o* count them, and that second read adds
one more `readBranches`.

From #1571's merge, the figure also leaves out one read for each card *r* counts whose `readDiff`
fails, other than with `EVENT_REFUSED`, and whose `readMergeBase` answered. For such a card,
`facts.mjs` reads the forge's comparison of the merge base and head that `readMergeBase` gave. It
does so whether the forge declined the diff or the read got no answer, and again at every poll where
both hold. The read can be large: for pull request #2062 it answered 298,641,945 bytes in 28
seconds, measured once through `readRunner` with gh 2.105.0 on macOS on 2026-12-28.

The figure leaves out admission's reads, which read the state directory and not the forge. It also
leaves out the read of a card's body-edit history, which L2 makes at a column change, and which
neither `take` nor `facts.mjs` makes ("L2's acceptance, escalation and merge events"). And, beyond
the timelines *o* counts, it leaves out the reads L2 makes for the owner's answers ("An answered
escalation"). A card
in Done costs nothing. M7-24 on #1009 measures the figure on a fake forge.

### How a clock trigger fires

L3 arms and fires each clock trigger under `run` alone. The architect's r1 review on #1009 places
the schedule and the job (S6), the last firing (S7) and the card's creation (S8). Its r2 review
places the duplicate guard (§2, F3) and arming (§3, F4). From #1601's merge, "Clock triggers on
Temporal" decides which occurrences fire and when. This subsection keeps how a firing runs, how a
pending one settles, and the arming both read. A paragraph or row marked #1601's binds from that
merge.

**Arming.** A start under `run` reads each declared trigger. L3 records `trigger.armed` `{ name,
interval, anchor }` where the record holds no `trigger.armed` of that name, or where the newest one
holds another `interval` or `anchor`. Arming acts on nothing outside Rigger, so it is no start. A
sink that refuses it is the halt, and no trigger fires ("Failure model").

**Disarming, #1601's.** A start under `run` also records `trigger.disarmed` `{ name }` for each
trigger whose newest arming no disarming follows and that the start does not declare. Arming then
also takes place where a disarming follows the trigger's newest arming. A trigger removed at one
start and declared again at a later one is therefore newly declared (`R-SCHED-135`). The event
record from before #1601 holds no disarming, so a trigger v0 removed and declared again keeps v0's
answer, set out in the table below.

**Identity.** A trigger is its name, the key it is declared under. A changed schedule re-arms it,
and nothing else does: not its card template, its author included, nor its internal job, nor its
catch-up policy. The config is read at a start, so a change takes effect at the next start under
`run`.

**The last firing, and which occurrences are due.** A trigger's last firing is the newest outcome of
a firing of its name in the event record, and never a file. L3 compares outcomes by the occurrence
each names, never by when it was recorded. An occurrence is due where it falls after the trigger's
newest arming and after its last firing's occurrence, and not after the present. An occurrence at
or before the newest arming is therefore never due (M7-U2 Q13 on #1009).

**Catch-up.** An occurrence due at a start under `run` was missed while Rigger was down. The
trigger's catch-up policy decides what follows:

- `fire` makes one firing, carrying the newest missed occurrence;
- `skip` makes none, and no missed occurrence fires later in that run.

Neither makes one firing per missed occurrence (`R-SCHED-8`). After the start, L3 fires a trigger
at each wake at which an occurrence after the start is due, carrying the newest such occurrence.
From #1601's merge, "Clock triggers on Temporal" replaces this paragraph: it says which occurrences
are missed, and each on-time occurrence fires once (`R-SCHED-134`).

**When a firing runs.** The timer in `src/scheduling/clock.mjs` wakes L3 at each trigger's next
occurrence. From #1601's merge, the occurrence's delivery or its backstop wakes L3 instead, as
"Clock triggers on Temporal" says. L3 fires it then, whether or not claims are held, because a firing claims no card and
takes no slot. Two firings never run at once. Where several are due together, L3 fires them in the
order of their occurrences, and by trigger name in code-unit order where two occurrences tie. A
trigger with a pending firing, set out below, fires no other occurrence until that one settles.

**A firing whose work is a card.** The template carries the card's title, labels and acceptance,
and the author the trigger names, `owner` where it names none (`R-CARD-41`). The author is a key of
the template, so a trigger whose work is a job names none. A firing runs in these steps, so that a
crash never leaves two cards for one occurrence:

1. L2 reads `k`, the number of the repository's newest issue or pull request, as the hold's step 5
   in "Failure model" reads it.
2. L3 records the firing's start as `trigger` `{ trigger: 'clock', name, occurrence, after: k }`.
3. L2 opens the card from the template and adds it to the board in Ready, recording the move under
   the cause `created`. The card's body opens with the mark line, which names the trigger and the
   occurrence, outside the card's `## Acceptance` section. From #1601's merge, where the board's
   add answers an item a person already placed in a column, L2 leaves the card in that column and
   records no move, as settling does.
4. L3 records the outcome as `trigger.outcome` `{ name, occurrence, outcome: 'card', issue }`.
5. A firing's start with no outcome is **pending**, and L3 settles each pending firing as the next
   paragraph says.

One module under `src/workflow/` composes the mark line and parses it back, as `escalation.mjs`
does for notes, so the two cannot drift.

**Settling a pending firing.** At `run`'s start L3 finds each pending firing in the record, and
after that it knows each firing it made. At each trigger of any kind, as it acts on each hold's
closer, L3 settles each pending firing before that clock trigger fires again. L3 tells a pending
firing's work by its recorded start, never by the trigger's present declaration: a start carrying
`after` is a card's, and one without it is `report`'s. It settles one whose work is a card in this
order, whatever the trigger now declares:

1. L2 reads the number `<j>` of the repository's newest issue or pull request. It then reads each
   issue numbered above `k` and up to `<j>`, as the `hold-<id>-after-<k>.json` bullet of "Failure
   model" reads them: by number, in any state, passing over a number that names no issue. L2 reads
   a mark only on an issue written by an account with write access to the repository.
2. Where one carries that trigger's and that occurrence's mark, L2 places the card in Ready where
   the issue is open and the board holds it in no column. It leaves the card where it is otherwise,
   a closed card included. L3 then records the outcome naming that issue. Where the placing fails,
   L3 records no outcome, and the firing stays pending.
3. Where none does, L2 opens the card only where all of these hold:
   - the trigger is still declared under its name;
   - its work is still a card;
   - the record holds no `trigger.armed` of its name after the pending start.

   L2 then opens the card from the template the start reads now, its author included, as step 3
   above, and L3 records the outcome, as step 4 above. Otherwise L2 opens nothing, and L3 records
   the outcome as `trigger.outcome` `{ name, occurrence, outcome: 'abandoned' }`. The record keeps
   an arming across any later crash, so that exclusion holds at every later start.

**A firing that stays pending, #1601's.** L3 names a card's firing that stays pending at its first
failure, whether the firing's own write failed or a settling of it did:

- `run` hands the verb that failure. It names the trigger and the occurrence, and the issue where
  one was opened. Each later failed settling hands the verb its failure in the same way.
- L3 records `trigger.unsettled` `{ name, occurrence, issue }` once for each pending firing in each
  run, at that first failure. `issue` is absent where no issue was opened.

The bound is therefore the firing's first failure, and L3 settles the firing again at each trigger
of any kind until the board takes it. The event is once per run so that a board refusing writes for
hours adds one line, not one per poll. What would reverse it: the record showing pending firings
the owner learned of only from the verb's output.

**Where the recovery lives.** The recovery of a card's firing is the engine's, in `loop.mjs`'s
`run`, with L2's scan and placing in `src/workflow/transitions.mjs`. No workflow and no activity
holds it, so a trigger run's end loses none of it. It runs only while the outage boundary is
closed, since it reads the board (`R-SCHED-132`). From #1601's merge, each case of an issue the
board did not take goes as follows:

| What happened | What Rigger does |
|---|---|
| the issue opened, its board add refused once, the board then taking writes | the firing stays pending; the next trigger's settling finds the issue by its mark and places it in Ready. One issue |
| the issue opened, its board add refused at every try | the firing stays pending, named at its first failure as above, with the issue's number. One issue, retried at each trigger |
| the issue's opening refused at every try | the firing stays pending, named at its first failure as above, with the trigger and the occurrence. Each settling finds no issue and opens it again, as step 3 of the settling allows. No issue until one opens |
| the issue opened, its board add refused, then Rigger restarted before the board takes writes | the start finds the firing pending in the record, and a settling after the board takes writes places the issue in Ready. One issue |
| the issue opened, and the sink refused its outcome | the firing stays pending; the next trigger's settling finds the issue by its mark, places it where it is in no column, and records the outcome. One issue |
| the issue opened, and a person placed it before Rigger's board add | L2 leaves it in the person's column, as step 3 above says, and L3 records the outcome. One issue |
| Rigger killed, or the opening's answer lost, after the issue opened and before Rigger recorded it | the firing stays pending. Where the answer was lost in a live run, the next trigger's settling in that run finds the issue by its mark and places it in Ready; where Rigger was killed, the next start's settling does. One issue (`R-SCHED-32`) |

A pending firing whose work is `report` is settled as abandoned, whatever the trigger now declares,
and the job does not run again. The next occurrence's report shows every event the lost one would
have shown, so a late one adds nothing. Its start carries no `k`, so no card is opened for it even
where the trigger now declares one.

**A firing whose work is `report`.** `report` is the only internal job (M7-U2 Q6 on #1009). L3
records the firing's start as `trigger` `{ trigger: 'clock', name, occurrence }`. It then calls L5's
report in-process, with no L1 dispatch, no agent, no group and no slot. L3 records the outcome as
`trigger.outcome` `{ name, occurrence, outcome: 'job' }`. L3 hands the verb the report L5 returned,
unread, as one hand-over, and writes nothing to standard output itself. The verb prints the report
as it prints each hand-over. The LaunchAgent's log under `~/Library/Logs/rigger/` keeps it on
macOS, and the systemd unit's under `~/.local/state/rigger/` on Linux and WSL2.

Where L5's `report` throws, as on a line of the stream that does not parse, L3 records the outcome
as `trigger.outcome` `{ name, occurrence, outcome: 'failed' }`. It hands the verb the failure in
place of the report, as one hand-over. The firing is settled, so the job does not run again for
that occurrence, and the trigger's next occurrence fires as any other.

**A firing while `run` is ending, #1601's.** A firing goes on until `run` ends, a sign standing or a
hold's closer unsaved among the states that end it. A firing is neither a dispatch nor a claim, so
neither refusal holds it back (`R-SCHED-162`). Before #1601's merge, no trigger fires once either
state stands. A `stop` ends the run at once, and the next start meets the occurrences after it.

**Admission.** A firing is no pull, so admission does not govern it. Under a closed admission, a
trigger whose work is a card still creates its card, and no pull claims that card until admission
reopens (`R-SCHED-3`). The `report` job runs whatever admission says (M7-U2 Q4 on #1009).

**An unreadable record.** A start under `run` that cannot read the record arms and fires no clock
trigger for that run's life. Rigger names the record and why it could not read it, with the line
that would not parse where one would not. Pulls continue (M7-U2 Q14 on #1009). A line that does not
parse stays so until a person mends it, so the run reads the record again only at its next start.

**A clock trigger in each state.** Every state below is under `run` with a readable record, unless
its row says otherwise.

| State | What happens |
|---|---|
| under `once` | no trigger arms or fires |
| the record unreadable at the start | no trigger arms or fires for that run's life; Rigger names the record and the line; pulls continue |
| no `trigger.armed` of the trigger's name in the record | L3 records `trigger.armed`; no occurrence at or before it is ever due |
| its schedule differs from its newest arming's | re-armed, as in the row above |
| its schedule changed back to one an earlier arming holds | re-armed, because the newest arming holds another schedule (`R-SCHED-37`; M7-U7 Q31 (a) on #1009) |
| removed, then declared again under its name and its newest arming's schedule | not re-armed, so a missed occurrence may fire once under its catch-up policy. From #1601's merge, re-armed where a start between recorded its disarming |
| its card template, its author included, internal job or catch-up policy changed, and its schedule did not | not re-armed |
| a card-shaped occurrence comes due, admission open | steps 1 to 4; the card enters Ready |
| a card-shaped occurrence comes due, admission closed | steps 1 to 4; the card enters Ready, and no pull claims it until admission reopens |
| an occurrence of `report` comes due, whatever admission says | L3 records the start, runs `report` in-process and records the outcome; no dispatch, no slot |
| `report` throws while a firing runs | L3 records the outcome `failed` and hands the verb the failure in place of the report; the occurrence is settled, and the next one fires as any other |
| an occurrence comes due while the card of the trigger's previous firing is open | another card (M7-U2 Q3 on #1009) |
| occurrences missed while Rigger was down | one firing carrying the newest missed occurrence under `fire`, and none under `skip`; never one per missed occurrence |
| a card-shaped firing pending at a start | settled as "Settling a pending firing" says |
| a card's firing pending, its trigger unchanged | step 1's scan; a card found is placed as step 2 says; none found: L2 opens the card |
| a card's firing pending, its trigger no longer declared under its name, as after its removal, its renaming or the clock declaration's removal | step 1's scan; a card found is placed as step 2 says; none found: the outcome is abandoned |
| a card's firing pending, its schedule changed, or changed back, so that a `trigger.armed` of its name follows the pending start, at this or any earlier start | step 1's scan; a card found is placed as step 2 says; none found: the outcome is abandoned |
| a card's firing pending, its trigger removed and declared again under its name and its newest arming's schedule | as with the trigger unchanged, because no arming follows the pending start. From #1601's merge, where a start between recorded its disarming, an arming follows it, so a card not found is abandoned |
| a card's firing pending, its trigger now declaring `job: 'report'` at an unchanged schedule | step 1's scan; a card found, as when the crash followed its opening, is placed as step 2 says; none found: the outcome is abandoned, because no template remains to open it from |
| a card's firing pending, its card template changed, title, labels or acceptance, at an unchanged schedule | step 1's scan; a card found is placed as step 2 says, as it was opened; none found: L2 opens the card from the template the start reads now |
| a card's firing pending, its template's author changed at an unchanged schedule | as for a changed template: a card not found is opened with the author the start reads now |
| a card's firing pending, its catch-up policy changed | as with the trigger unchanged: the policy decides only which missed occurrences fire, never how a pending one settles |
| a `report` firing pending, its trigger unchanged, undeclared, re-armed, now declaring a card, or with its catch-up policy changed | its outcome is recorded as abandoned, and no job runs and no card is opened |
| a firing pending, another trigger or `poll` changed | the pending firing settles as its own trigger's row gives |
| the occurrence's card, found while settling, on the board in a column other than Ready, or closed | its outcome is recorded; the card is not moved |
| the occurrence's card, found while settling, open and in no column, and placing it in Ready fails | L3 records no outcome, and the firing stays pending; `run` hands the failure to the verb, and the next trigger settles it |
| an issue numbered above `k` carrying the mark, written by an account without write access | not read as the occurrence's card |
| the read of `k` fails or times out | L3 records no start, and the occurrence stays due; `run` hands the failure to the verb, and L3 fires the trigger again `poll` milliseconds later |
| a read of `<j>`, or of an issue numbered above `k`, fails or times out while settling | no card is opened and no outcome is recorded; the firing stays pending, and L2 reads again at the next trigger, as for a hold's `after-<k>` closer |
| opening the issue, or adding it to the board, fails after the start was recorded | L3 records no outcome, and the firing stays pending; `run` hands the failure to the verb, and the next trigger settles it |
| the sink refuses `trigger.armed`, or a firing's start | the halt: nothing fires ("Failure model"); `run` hands the refusal to the verb |
| the sink refuses a firing's outcome | the firing stays pending; `run` hands the refusal to the verb; the next trigger settles it, finding the card, or recording a `report` firing as abandoned |
| an internal job's firing while no claim is held | not in flight: it holds back neither the poll nor the drain |
| two triggers come due together | they fire one at a time, by occurrence, then by name |
| an occurrence comes due while claims are held | it fires then, because a firing takes no slot |

In every other state, a trigger arms and fires as the rows above give for its record, its
admission and its occurrence, and nothing else fires.

A card whose mark line a person edited out, before a crash, is outside this placement. Settling
then finds no card, and a second card can follow. That is the residual a note carries ("What the
gate cannot tell apart").

**What would reverse each choice:**

- **The interval-and-anchor schedule:** a consumer needing a calendar schedule, such as weekdays
  only.
- **The in-process job:** a job that must spawn a command, which only L1 runs.
- **A failed `report` settled as `failed`:** the record showing `report` failures that clear on a
  retry within the same run, which would argue for leaving the firing pending.
- **The record as the last firing's source:** a start's whole read of the record becoming
  measurably slow, or a requirement that a firing survive the loss of the local record.
- **The duplicate guard:** the event record showing two cards for one occurrence.
- **Identity by name:** an owner ruling that a renamed trigger keeps its history, which would need
  an identity key apart from the name.

### Supervising `run`

Keeping the Rigger process alive across reboots is the OS scheduler's job. The assets that do it
are L0. On macOS the asset is one per-user LaunchAgent template under `templates/launchd/`, and
`D28` records why. On Linux and WSL2 it is one systemd user unit template under
`templates/systemd/`, which is experimental, and `D39` records why. A native Windows equivalent
arrives with native Windows, which is not in v0.

#### launchd, on macOS

Spike #744's report measured launchd on the owner's host, and each cell named below is one of its
cells:
- **What `init` does.** `init` neither forks the template into the consumer's repository nor loads
  it. A plist carries host paths, and loading a job changes the host, which is the owner's act.
  `init` forks only the templates, directories included, that the core or the starter it is given
  names, rather than every directory with an asset destination ("The starters `init` writes"). No
  starter and not the core includes the launchd template (`R-INIT-15`).
- **How `run` is supervised.** `StartInterval` re-launches the unchanged `rigger run`, and
  `RunAtLoad` is true. launchd never starts the job while a run is in progress, and starts it again
  one interval after it exits, with no firing queued (Q-a3). Without `RunAtLoad`, the first start
  waits one interval (Q-a1, Q-a2). While a clock trigger is declared, `run` does not end at drain,
  so launchd's relaunch covers only an exit while the job stays loaded: by a signal, or on a failure
  that ends `run`. A `bootout` unloads the job, and launchd relaunches nothing after it until the job
  is loaded again (`README.md`, "To unload the label").
- **When it starts.** A LaunchAgent starts after the owner logs in, never before it (Q-l). Across
  a reboot, the job therefore starts at the owner's next login, not at boot (U1 Q5 on #740).
- **The job's process groups.** launchd never signals a process in a group of its own, at a
  `bootout` or at the job's exit (Q-d4). Only Rigger's own exit cleanup therefore ends a dispatch's
  group. Where launchd cuts that cleanup short, the next start meets the groups it left, and ends
  them under `R-STATE-10`. launchd sends `SIGTERM`, not `SIGKILL`, to the rest of the job's own
  group, at its kill and at its normal exit. A member that ignores `SIGTERM` survives (Q-d3).
- **`ExitTimeOut`.** The template sets it explicitly, and never leaves it at launchd's default,
  which is 5 s on the owner's host (Q-d2), and `launchctl print` reports at most 60 s on macOS 27.2. One dispatch's cleanup, with one read that never
  answers, took about 5.5 s as a test's measured duration (Q-e2).
- **The bound.** Exit cleanup has one fixed budget, whatever `concurrency` or a panel's size. L0 cleans up groups with their tracked sets, census and sweep for `EXIT_CARE_BOUND`, and ending a dispatch's tracked set counts against it. After it, L0 kills each remaining group without a census and records the kill of the group. L1 keeps that group's entry with its tracked set, so that the next start ends its tracked processes and sweeps its directories. L1 still records each dispatch's end, and L0 still ends the sink. The function in `src/config/` answers `EXIT_BOUND`, which L0's process adapter exports: `EXIT_CARE_BOUND` and the longest one dispatch's careful cleanup can take. A judgment. launchd's cap is 60 s on macOS 27.2, so the bound stays below it. Exit cleanup makes no push, so the bound holds no network call ("Pushing the stream").

  The one dispatch is the one in progress when `EXIT_CARE_BOUND` passes. At exit, L0 sweeps that dispatch's directories in one pass of the sweep's loop. Its cleanup can spend these read deadlines, one `READ_TIMEOUT` each, in the order "Failure model" gives:

  1. the tracker's final read, with the stop, the start-time confirmation and the kill of each tracked process;
  2. the reads after that kill;
  3. the group's census;
  4. the group's reads before its kill;
  5. the spare those reads are given;
  6. the group's confirmation after its kill;
  7. the sweep of its directories, through its kill;
  8. the reads after that kill.

  `EXIT_BOUND` less `EXIT_CARE_BOUND` is eight `READ_TIMEOUT`s at the values L0's process adapter exports, so the deadlines sum to it exactly.
- **What L0 answers, and what `doctor` compares.** `doctor` reads a loaded job through a new L0
  module, `src/substrate/launchd.mjs`, which spawns only through the process adapter. It answers
  only the loaded job's fields, because L0 knows neither `concurrency` nor a kind. `doctor`
  compares the loaded job's exit timeout, as L0 answers it, against the bound. The template holds an `ExitTimeOut` the owner sets at installation to at least the bound; `doctor` reads the value launchd loaded, which a host can cap.
- **`doctor`'s check.** Where a job under the documented label is loaded, `doctor` checks that its
  program's real path is an installed package outside the target (`R-SAFE-5`). Where none is
  loaded, the check prints no line, as S7 in the architect's review r1 on #740 places it.
- **The environment.** launchd's default environment finds none of `gh`, `claude` or `codex` by
  name, and `codex` fails by absolute path without `node` on `PATH` (Q-f1). The template therefore
  sets `PATH` to reach `node`, `gh`, `claude` and `codex`, and each then ran signed in (Q-f2 to
  Q-i2). That `PATH` replaces launchd's own, so it also reaches `git` and the system's directories.
  The template names no host directory, because each host installs them where it does.
- **Logs.** The job's standard output and standard error go under `~/Library/Logs/rigger/`,
  outside `.rigger/` and outside every checkout.
- **The Self-hosting list.** Neither the template nor the live plist in `~/Library/LaunchAgents`
  is a Self-hosting path. The live plist is a host file, not a repository path, and the template is
  not what the engine runs under.

#### The Temporal Service, on macOS

From #1898's merge, where the configured Service is local, a second per-user LaunchAgent keeps it
up (`D41` rule 9). A Service that is not local has no job on the host, and nothing below applies
to it but `doctor`'s reach of the Service and the exit.

- **What it runs.** `temporal server start-dev`, listening on `127.0.0.1`, with each repository's
  Namespace and the `RiggerStep` search attribute. Its database file lies outside `.rigger/` and
  every checkout.
- **The template.** It lives under `templates/launchd/`, and `init` neither forks nor loads it, as
  for `run`'s job.
- **How it is supervised.** `KeepAlive` and `RunAtLoad` are true, so the Service starts at the
  owner's login and stays up. `run` neither starts nor stops it.
- **`doctor`'s check.** For every Service, `doctor` reaches it through L0's Temporal adapter, as
  boundary rule 2 gives, reading its system
  information and the Namespace's description. It checks that `RiggerStep` is registered, and
  reports "unknown" where the Service refuses to list search attributes. It prints "unknown", and
  that leaves its exit status as the other checks set it. Only where the Service is
  local does `doctor` also check that the Service's job is loaded, through `src/substrate/launchd.mjs`.
- **Exit.** `run`'s exit cleanup is unchanged, and so are `EXIT_BOUND` and `ExitTimeOut`. L0 ends
  every group, and no worker drains. Each dispatch in flight then ends however the Service records
  it ending, and takes the cause the redo table in "Redo on Temporal" gives that ending. An owner's
  cancel or terminate, a recorded timeout and a release check's terminate are instances. A judge's
  dispatch is settled as "Redo on Temporal" states, within that rule's scope.
- **Logs.** Its standard output and standard error go under `~/Library/Logs/rigger/`, beside `run`'s.

#### The systemd user unit, on Linux and WSL2, experimentally

The unit is experimental, and Linux and WSL2 are no hosts Rigger supports (`D39` rule 4).
**Whole-tree containment on Linux is unproven.** #1502 measures whether a real dispatch stays in
its unit and ends with it, under epic #1454. Until it reports, containment on Linux is the process
group and census it is on macOS, and the unit's control group adds only what the stop below adds.

Each claim below carries its evidence. "Measured" names #1459's report, which ran on the WSL2
machine, under Ubuntu 26.04.1 and systemd 259, through the spike's step runner. "A judgment" names
the documentation it rests on, or says it rests on none. The unit is named `rigger.service`.

- **What `init` does.** `init` neither forks the unit's template into the consumer's repository nor
  enables it, as for the plist. A unit carries host paths, and enabling it and lingering change
  the host, which is the owner's act. No starter and not the core includes the unit's template
  (`R-INIT-15`).
- **How `run` is supervised.** The unit's `ExecStart` runs the unchanged `rigger run` from the
  installed package, as a service of the default type. `Restart=always` starts it again after
  every exit, a clean one included, once `RestartSec` has passed. systemd never starts a second
  instance of a running service, so no start comes while a run is in progress. A judgment, from
  `systemd.service(5)`, `Restart=` and `RestartSec=`.
- **A stop the owner makes.** `systemctl --user stop rigger.service` ends `run`, and `Restart=`
  starts nothing after it until the owner starts the unit again. That is the role a `bootout`
  plays on macOS. A judgment, from `systemd.service(5)`, `Restart=`.
- **The start limit.** The unit leaves `StartLimitIntervalSec` and `StartLimitBurst` at the
  defaults, five starts in 10 s, and the limit counts the starts `Restart=` makes. A unit that
  reaches it is not restarted by `Restart=` any more, and nothing starts it of itself. A start the
  owner makes once the interval has passed is permitted, and turns `Restart=` on again.
  `systemctl --user reset-failed rigger.service` flushes the counter at once, so a start may follow
  it within the interval. A judgment, from `systemd.unit(5)`, `StartLimitIntervalSec=`, and
  `systemd-system.conf(5)`.
- **When it starts.** The unit is wanted by the user manager's `default.target`, so it starts when
  the owner's user manager starts. With lingering, that manager starts at boot and stays after the
  owner logs out. A judgment, from `loginctl(1)`, `enable-linger`. That it runs with no session
  open is measured ("RL"). Without lingering, the manager stops about 10 s after the owner's last
  session closes, and systemd ends every process of its units. That is measured ("N2 under R0").
- **When it starts under WSL2.** The unit starts when the distribution's user manager starts, not
  at Windows boot. Microsoft's documentation names nothing that starts a distribution at boot, and
  says systemd services do not keep it alive. Both are judgments. The distribution stopped 10 to 20
  s after its last `wsl.exe` client exited, lingering or not, a judgment from three measured gaps
  ("Whether WSL kept running"). The unit therefore runs only while a `wsl.exe` client keeps the
  distribution up. A distribution's stop ends the unit's processes, and Rigger treats it as being
  killed outright: the next start meets the groups it left, under `R-STATE-10`.
- **Where it is unavailable.** systemd runs only under WSL2, and only where `/etc/wsl.conf` sets
  `systemd=true` under `[boot]`. A judgment, from Microsoft's "Advanced settings configuration in
  WSL". No supervisor exists on any of these:
  - WSL1;
  - WSL2 without that setting;
  - a Linux host with no systemd user manager.

  `rigger run` started by hand still runs there, as on any host.
- **What systemd does to a dispatch's processes at a stop.** The unit sets `KillMode=mixed`.
  systemd first sends `SIGTERM` to `rigger run` alone, whose exit cleanup ends each dispatch's
  process group as on macOS. systemd then sends `SIGKILL` to every process left in the unit's
  control group, dispatches' processes included, at whichever comes first:
  - `rigger run` has exited;
  - `TimeoutStopSec` has passed.

  A process left behind therefore gets no time once `rigger run` has exited, and `rigger run`
  gets at most `TimeoutStopSec`. A judgment, from `systemd.kill(5)`, `KillMode=`. systemd performs
  the stop even where `rigger run` exited on its own, so the same `SIGKILL` follows each exit
  before the next start. A judgment, from `systemd.service(5)`, `ExecStop=`, and unmeasured. A
  process that left the unit's control group escapes that `SIGKILL`.
- **`TimeoutStopSec` against the bound.** The unit sets `TimeoutStopSec` explicitly, to at least
  `EXIT_BOUND`, the bound the launchd part above sets out. It never leaves it at the user manager's
  default, 90 s, a judgment from `systemd-system.conf(5)`. No cap on it is documented, so the bound
  stays below launchd's 60 s for both supervisors.
- **What L0 answers, and what `doctor` compares.** `doctor` reads the unit through an L0 module,
  `src/substrate/systemd.mjs`, which spawns `systemctl --user` and `loginctl` only through the
  process adapter. It answers only the unit's fields: its program, its stop timeout, whether it is
  enabled, its state and result, and whether the user lingers. `doctor` compares the stop timeout
  against `EXIT_BOUND`, as it compares launchd's. `doctor`'s check itself, in the CLI, resolves
  the program's real path and the target's path, and reads the candidate's `package.json`. The
  launchd check makes the same reads in the CLI, and the L0 module makes none of them.
- **`doctor`'s check.** It runs only on Linux. `doctor` prints the line the table below gives. A row
  that names a fault holds only where `doctor` establishes that `rigger.service` is loaded, and
  fails the line. "The candidate" is the directory `### R-SCHED-98` names so.
  An installed Rigger package is one as `R-SCHED-105` defines it. A row cites a row of
  `### R-SCHED-141` by its number in that table's first-match order.

  | Host state | What `doctor` prints |
  |---|---|
  | macOS | no line for the unit; the launchd check stands |
  | Linux or WSL2, `doctor` establishing that `rigger.service` is loaded, where all of these hold (`R-SCHED-72`): | one line, which passes, naming the unit, its program, its stop timeout and the bound |
  | — every value `R-SCHED-73` lists is read; | |
  | — the unit is enabled; | |
  | — lingering is on; | |
  | — no row below names a fault. | |
  | Linux or WSL2, the unit not enabled (`R-SCHED-76`) | one line, which fails, naming that the unit is not enabled |
  | Linux or WSL2, lingering off for the owner's user (`R-SCHED-77`) | one line, which fails, naming that lingering is off |
  | the unit's program inside the target (`R-SCHED-97`) | one line, which fails, naming that the program and the target share a tree |
  | the target the root of, or beneath, the installed Rigger package holding the unit's program (`R-SCHED-98`) | one line, which fails, naming that the program and the target share a tree |
  | both `R-SCHED-97` and `R-SCHED-98` holding | one line, which fails, naming the one shared-tree fault once |
  | the program's real path unresolved (`R-SCHED-99`) | one line, which fails, naming the program as the unit gives it, and why its real path could not be resolved |
  | the candidate's `package.json` unreadable or unparsable (`R-SCHED-109`) | one line, which fails, naming why the `package.json` could not be read or parsed |
  | the candidate's `package.json` parsing to `null` (`R-SCHED-110`) | one line, which fails, naming why the package's name could not be read |
  | the unit's program meeting row 5, 6 or 8 of `### R-SCHED-141`, whatever the target (`R-SCHED-141`) | one line, which fails, naming that the unit's program lies in no installed Rigger package |
  | the unit's program meeting row 5, 6 or 8 of `### R-SCHED-141`, and lying inside the target | one line, which fails, naming `R-SCHED-97`'s fault and `R-SCHED-141`'s fault, each once |
  | the unit's stop timeout below `EXIT_BOUND` (`R-SCHED-79`) | one line, which fails, naming both |
  | the unit failed at the start limit (`R-SCHED-80`) | one line, which fails, naming the result, and that a start after the interval or `reset-failed` lets it start again |
  | two or more distinct faults, as `R-SCHED-130` counts them, whatever rows of this table name them | one line, which fails, naming each distinct fault once, the shared-tree fault included |
  | Linux or WSL2, `doctor` establishing that `rigger.service` is loaded, where all of these hold (`R-SCHED-83`, `R-SCHED-131`): | one line, which fails, naming each fault, and each value unread and why |
  | — a value `R-SCHED-73` lists is unread; | |
  | — a row of this table names a fault. | |
  | Linux or WSL2, `doctor` establishing that `rigger.service` is loaded, where all of these hold (`R-SCHED-81`, `R-SCHED-129`): | one line, which neither passes nor fails, naming each value unread and why |
  | — a value `R-SCHED-73` lists is unread; | |
  | — no row of this table names a fault. | |
  | Linux or WSL2, where all of these hold (`R-SCHED-93`): | one line, which neither passes nor fails, naming why, and naming no fault |
  | — `doctor` does not establish that `rigger.service` is loaded; | |
  | — it does not establish that none is loaded; | |
  | — it does not establish that no systemd user manager runs. | |
  | `doctor` establishing that no `rigger.service` is loaded, or that no systemd user manager runs, as under WSL1 or WSL2 without systemd (`R-SCHED-84`) | no line, as with no launchd job |
  | any other platform (`R-SCHED-85`) | no line |

- **The environment.** The unit runs as the owner's user, under the user manager's environment.
  That manager's `PATH` is the distribution's, not the owner's login shell's. A judgment, from
  `systemd.exec(5)`, `$PATH`. The unit therefore sets `PATH` with `Environment=` to reach `node`,
  `gh`, `claude` and `codex`, and names no host directory. Whether each is signed in under the unit
  is unmeasured (`D39` rule 5).
- **Logs.** The unit's standard output and standard error go by `StandardOutput=append:` and
  `StandardError=append:` to files under `~/.local/state/rigger/`, outside `.rigger/` and outside
  every checkout. The install steps make that directory, because systemd's documentation does not
  say it makes a missing one. A judgment, from `systemd.exec(5)`, `StandardOutput=`.
- **The Self-hosting list.** Neither the template under `templates/systemd/` nor the installed unit
  under `~/.config/systemd/user/` is a Self-hosting path. The installed unit is a host file, not a
  repository path, and the template is not what the engine runs under.

## The gate

The gate is one L2 rule, enforced in two places: by a required check on the forge, and by the
engine's merge decision. The rule lives in `src/workflow/gate.mjs`. It reads a card's markers, its
kind's judges and the provider each agent judge must run on, the pull request's head, the acceptance
digest and the required checks' states. It answers admit, or a refusal naming each missing, stale or
unsound piece. The rule tells the owner by the role `owner`. It refuses an agent judge handed no
provider, and a card whose labels select two providers for one of its roles.

Where a card's kind names no owner judge, the rule still reads the owner's governing marker
(`R-GATE-134`). With none, it rules on the kind's judges alone. With one, it refuses unless that
marker is sound, as it would for a kind that names the owner. A marker it cannot read, an edited
one included, therefore refuses. This makes the owner no judge of the card: the rule asks for no
owner's marker, and a sound one stands in for no judge.

In Review, L2 reads the same marker for such a kind, and answers it so (`R-LOOP-51`):

- A critical one escalates the card before any judge is dispatched, unless an owner's answer to an
  escalation follows it, as `R-ESCALATE-34` has it.
- One needing revision never goes ahead of an agent judge still owed a marker, nor of a return of
  the acceptance. The maker then continues the card, given it beside each agent ruling it must
  answer. It spends no round of its own, so with every agent judge sound it continues the card
  whatever rounds are spent.
- Any other is answered once every agent judge is sound, as in the owner's column. The card stays in
  Review.

The rule holds no opinion. It reads no text outside the marker's schema, and it never decides which
judges a card needs or which checks count. L4 names the judges and their providers. The forge's rules name the checks.

The client hooks under `.githooks/` are an early check and not the boundary, because a session can
run code it wrote (`D23` rule 2). A hook refuses some routes early, and the required check is what
binds.

### Markers

A judge's verdict is a marker: one comment the judge writes on the card's pull request. The
comment opens with a line for the person reading the pull request. The fenced block under that line
holds:

- the card and the pull request;
- the head SHA the judge ruled on, and the acceptance digest it ruled against;
- the judge's role, the provider an agent judge ran on, and its verdict;
- each acceptance item, keyed by its ordinal, as met or unmet;
- the ruling on whether the acceptance covered what the card asked (`R-LOOP-6`);
- the dispatch id and the evidence digest, where Rigger dispatched the judge.

L2 owns the one function that computes the acceptance digest from the card's acceptance items. An
edit to the card's prose outside its acceptance therefore stales no marker. L2 also owns
`src/workflow/marker.mjs`, which composes the judge's instruction and parses the marker back. One
module does both, so the two cannot drift.

L3 mints the dispatch id, and L2 writes it and the evidence digest into the judge's instruction.
`report` flags an agent judge's marker that carries no dispatch id. The rule reads markers as
follows:

- The governing marker for a role is the latest by creation time at the head and the acceptance
  digest.
- A set-aside comment ends the hold of every earlier marker of each judge it names, at its head and
  acceptance digest (`R-LOOP-33`). Only a marker written after it can govern there. The rule reads
  one only from an account with write access. A set-aside comment naming the owner ends the hold of
  an owner's marker only where the card's kind names the owner as a judge (`R-GATE-134`). It can
  therefore turn an admission into a refusal, and never a refusal into an admission.
- One round is one distinct pair of head and acceptance digest.
- The rule reads only markers written by an account with write access to the repository. A
  marker on a pull request from a fork admits nothing.
- The rule refuses a marker that has been edited.
- The rule refuses an agent judge's marker whose provider is absent, or is not exactly the one
  L4 requires of that judge on that card. L2 owes that judge a marker, as for one that is
  absent. That holds whether or not the consumer declares a provider rule.
- The rule refuses an owner's marker that names a provider, and L2 leaves it for the owner, as
  an edited one.

The owner's verdict is a marker in the same schema, with the role `owner`, and the owner writes it.
L2 never writes it. A marker the owner writes, or one written by a judge Rigger did not dispatch,
carries neither a dispatch id nor an evidence digest. The owner's `verdict` verb builds the head,
the acceptance digest and the items itself, with the functions the gate script and the
`self-hosting` check build them with. A judge Rigger did not dispatch takes them, and the provider
required of it, from the gate check's run summary. The owner's marker carries no provider.

The verb runs the Rigger the owner installed. The gate runs the Rigger it pins, and this
repository's `self-hosting` check runs the commit its own workflow pins (`D48` rule 6). Where
either reads a card's acceptance differently from the verb, that check refuses the owner's
verdict, naming why.

The verb asks for its confirmation only on a terminal at its standard input, and reads the answer
there. No process L0 starts has a terminal at its standard input. A process under one that opens a
terminal of its own can still confirm, which `D48` rule 2 accepts.

### The required check on the forge

The forge requires the status `rigger/gate` before it merges a pull request into the main line.
The forge reads the check's workflow from the default branch, whatever the pull request's base.
The workflow runs the rule from Rigger at the commit it pins (`D7` rule 1). It never runs the rule
from the pull request's head, nor from the default branch's own source. Changing the pin changes the
live gate.

The gate script ships under `scripts/`, beside the resolver. It reads through L0's read side, with
the job's read-only `GITHUB_TOKEN`, and never sees the App's private key or its minted token. It
reads:

- the pull request's base from the pull request, never from `GITHUB_REF`, which names the default
  branch even for another base;
- the config from the default branch, at the commit the run reads at its start, whatever the pull
  request's base: a base branch other than the default one is not gated, and the config is code the
  posting job runs before it mints the App's token. Where that commit holds a config pin, the script
  reads the config at the commit the pin names instead (`D38`);
- the card's markers, its acceptance and its labels.

The script hands the rule no required checks, because the forge enforces those itself. One run of
the script rules on one pull request. To admit, it prints the line `admitted` and exits 0. It prints
the head SHA of a pull request the gate covers, and each reason it refuses on a line beginning
`refused: `. On an `issues` event the script maps the card to its covered pull requests itself,
because the event names none.

The gate workflow's posting job declares `environment: gate`, which admits it only from the default branch.
Its steps run in this order:

1. The gate script runs once for each pull request the event concerns. On an `issues` event, those
   are the card's covered pull requests the script mapped.
2. An inline step, with no third-party action, mints the gate App's token.
3. For each run of the script, a step posts `rigger/gate` on the SHA that run printed. It posts
   success only where the run exited 0, printed the line `admitted`, and printed no line beginning
   `refused: `. It posts failure for every other run that printed a SHA.

The config's code runs in the script's process, so the exit status alone does not show that the rule
admitted. A config can end the process before the rule answers, or change the exit status after it
refuses. Step 3 is no defence against a config written to defeat the gate, which can print the line
`admitted` itself. The default branch selects the config, so a pull request cannot supply its own.

The gate covers a pull request only where it is open, its head is a branch of the same repository,
and its base is the default branch. For any other, the script maps the event to no pull request and
the workflow posts nothing. Where the rule reads a pull request the gate no longer covers, it prints
no head SHA, and that run posts nothing. The `self-hosting` check covers the same pull requests, by
the gate script's own definition, and asks again once it has read the diff.

On the forge, the App's private key and its minted token reach only the mint and post steps of each
posting job.
Two jobs post: the gate workflow's, and this repository's own `self-hosting` check's. No step of
either posting job runs an action, so no code but the workflow's own runs in a job the key reaches.

This repository's `self-hosting` check is its own and does not ship. Its script lives under
`.github/scripts/`. The check's workflow pins the commit of this repository its code runs from,
in a value of its own (`D48` rule 6). An inline step fetches the tree at that commit, and the
check runs from that tree with no install. It never runs from the default branch's tree, nor from
the pull request's head. It takes the gate script's card resolution, mapping and config read from
that tree, the read of the config pin included. It reads the lists at the default-branch commit the
run reads at its start, whether or not that commit holds a config pin, and reaches the forge
through L0's read side alone. The lists never follow the pin (`D38` rule 2).

The check's workflow takes the state it posts as the gate workflow's step 3 does, with the line
`passed` in place of `admitted`. The same limit holds.

The check's code and the lists it reads therefore come from different commits. Where the lists
take a form the pinned code cannot read, the check refuses, naming why. A pull request that
changes that form moves the pin in the same merge. The pin names a commit the default branch
reaches once that pull request merges. After v0, a published release also moves the pin, where it
is behind the release's tagged commit (`D47` rule 3). Changing the pin changes the live check.

Both `rigger/gate` and, in this repository, `self-hosting` are posted with the App's token. Each
of those two contexts is pinned to the App's id. Pinned to GitHub Actions' integration, 15368,
neither would do: any Actions run's `GITHUB_TOKEN` satisfies such a pin, a workflow on another
branch included (#643, Q-a).

Correctness never relies on cancellation, because a run GitHub marked cancelled still posted (#701,
finding 6). Each posting job instead runs in a concurrency group, with `cancel-in-progress: false`.
The group is keyed on the card, or on the pull request's own number where the gate does not cover it
or it names no card. Each run reads its facts at its start, and posts on the SHA it read. One card's
runs then execute one at a time, so the last run starts after the last event and posts last. That
one run of a group executes at a time is GitHub's documented behaviour, not measured here. Two
overlapping runs of one group would reverse this.

The `workflows` ruleset rule is not used. #701 measured it refused on a probe repository that a
personal account owns.

### What the owner provisions

The forge-side pieces other than the workflow are forge settings the owner provisions, as the
ruleset is (`D23`):

- the gate App, holding Commit statuses (write) and Metadata (read), unless `rigger setup-gate`
  creates it ("Creating the gate App"), and its installation;
- the `gate` environment, with a deployment-branch policy admitting only the default branch, and
  `can_admins_bypass: false`;
- the variable `GATE_APP_ID` and the secret `GATE_APP_PRIVATE_KEY`, both in that environment;
- the required contexts: `rigger/gate` and, in this repository, `self-hosting`, each pinned to
  the App's id; and, in this repository, `check (26)`, pinned to GitHub Actions' integration,
  15368.
- in a public repository, an Actions event policy of the repository's own, with `enforcement: active`, that covers the gate's workflow and allows each event that workflow declares; in this repository, it also covers `.github/workflows/self-hosting.yml` and allows each event that workflow declares.

Of the gate's forge-side pieces, `init` forks only the workflow, and no forge setting, whichever
starter it is given.

`rigger setup-gate` makes the settings `R-GATE-106` names hold, through L0's settings-write side
(boundary rule 2). In a run given an App id, `R-GATE-55` names the steps it leaves to the owner. In
this repository the owner also provisions what no row has the verb write: the `self-hosting` and
`check (26)` contexts, and the event policy's coverage of `.github/workflows/self-hosting.yml`.

`doctor` reads each of those settings through L0's read side but the App and its installation,
which a user's token cannot read (#659). Of the required contexts it checks only `rigger/gate`:
that the rules require it, and, in the App's place, that its pin matches the variable
`GATE_APP_ID`. Of the event policies, it reads only the repository's own, and judges only whether one covers the gate's workflow and allows its events. A policy the repository inherits from its organization or enterprise is outside that read.

`setup-gate` and `doctor`'s gate line read the gate's settings through one module, the read side's
`repositoryReads` in `src/substrate/forge/read.mjs`. `setup-gate` also reads there the rulesets,
classic branch protection and Actions event policies it did not write, to find a conflict
(`R-GATE-28`, `R-GATE-29`, `R-GATE-34`). `readEventPolicies` answers `doctor` all or nothing, so
`setup-gate` reads the event policies' list and each detail through reads of the side of their own.
`readEventPolicies` composes those same two reads. The read side admits no write, so no read
`setup-gate` makes can change any of them.

`setup-gate` finds a rule's conflict through the read that keeps each rule's source (boundary
rule 2), never through `readEffectiveRules`. A rule is the verb's own only where its ruleset's id is
one a `settings.created` event names. Every other rule is not, whether its ruleset is the
repository's own or inherited, or it is classic branch protection. So a rule an inherited ruleset
holds is judged under `R-GATE-34`, whatever pin it shares with the verb's own ruleset.

The two callers share reads and predicates, and each draws its own conclusion. They share:

- the reads above;
- `covers` in `src/cli/doctor.mjs`, which answers whether a policy covers the gate's workflow:
  yes, no, or the patterns it did not judge;
- the events the gate's workflow declares, and the test of which of them a policy's rule lacks.

`setup-gate` imports those from `src/cli/doctor.mjs`, as `setup-board` imports `sharedWith`. Its
conflict test lives in `src/cli/setup-gate.mjs`. It hands those predicates only the rulesets, branch
protection and policies the verb cannot show it wrote. Which of those conflict is
`### R-GATE-29 — Conflicts with the gate`'s, under `R-GATE-34` and `R-GATE-35`. Where that table
and `doctor`'s line differ, as over a pattern `covers` did not judge, the verb follows the table.

A policy the verb can show it wrote is no conflict. In a public repository, where it no longer holds
what the run makes hold, the second table of `### R-GATE-106 — The states setup-gate meets` has the
verb restore it, in the row for that case.

The settings-write side cannot tell a ruleset or an event policy the verb wrote from one it did
not, and neither can the forge. `setup-gate` therefore holds `R-GATE-28` itself, on this evidence.
A refusal here is one of those "Before its first write" below has the run name:

- A ruleset or policy is the verb's own only where a `settings.created` event in the state
  directory's stream names its id. L5's reader, `readEvents` in `src/observation/sink.mjs`, reads
  those events back.
- The verb reads an absent stream, or one holding no `settings.created` event, as nothing kept. That
  is no refusal. A stream that exists and cannot be read is one.
- The verb changes a ruleset or a policy only by an id such an event names.
- The verb gives what it creates a name it fixes. Its ownership tests are the rows of the second
  table of `### R-GATE-106 — The states setup-gate meets` that cite `R-GATE-71`, made in
  `src/cli/setup-gate.mjs`. Each turns on what steps 3, 4, 6 and 7 below read:
  - the object's source, the repository's own or inherited;
  - the repository's visibility;
  - whether an event names the object's id;
  - the name the object holds, and, for a ruleset, whether it requires "rigger/gate".

  So an inherited ruleset is no refusal for its name. A ruleset the verb wrote from another
  checkout, renamed since, is not duplicated while it still requires "rigger/gate".

  The row for a ruleset that requires "rigger/gate" applies only where the conflict test finds
  no conflict in it, so that row also turns on the conflict test. A ruleset of the repository's
  own that requires "rigger/gate", whose id no event names, is therefore an ownership refusal
  unless the conflict test finds a conflict in it. Where the test finds one, it is a conflict
  refusal, and also an ownership refusal where it holds the name the verb fixes.
- In a private repository the verb creates and changes no event policy, whatever an event names, and
  refuses on none.

The stream holds the events of the checkout the verb ran in, so a run from another checkout finds
its earlier ruleset only by that name or by the context it requires, and refuses there. What would
reverse each: the forge answering which tool or App wrote a ruleset or a policy.

A ruleset or policy the verb created, whose `settings.created` event was never recorded, is to a
later run one whose id no event names. The later run does with it what the second table of
`### R-GATE-106 — The states setup-gate meets` gives for one it cannot show the verb wrote. Where it
has also lost what the tests above look for, the later run may create a second.

**Before its first write.** The verb makes these reads in this order, before its first write as
`### R-GATE-106 — The states setup-gate meets` defines it:

1. L1's answer on descent ("Signs of an earlier dispatch's process"). Where it has the verb refuse,
   the run names that alone and makes no further read.
2. The inputs `R-GATE-23` covers: the config, and the App id and key file where the run was given
   them.
3. The stream, for what earlier runs kept.
4. The default branch's name, and the repository's visibility.
5. The gate's workflow on the default branch. Finding no workflow there is a refusal (`R-GATE-79`).
   The verb reads no events from it. It takes the gate's events, as
   `### R-GATE-15 — An event policy and the gate's workflow` defines them, from `GATE_EVENTS` in
   `src/cli/doctor.mjs`.
6. The repository's own rulesets, those it inherits, and classic branch protection on the default
   branch.
7. In a public repository, the repository's own Actions event policies: their list, then each
   one's detail as a read of its own. A refused detail is a refused read of that policy alone. The
   verb goes on to the next, and keeps each detail it read for the tests.

The verb then makes the ownership tests above, and the conflict test, on those answers. So a ruleset
or policy the run itself creates is never one it refuses on.

A refusal past step 1 ends none of this early. The verb goes on to each later read and test that the
refusal does not prevent, as a refused config prevents the reads of the repository it would name. It
reports no refusal until then. It then reports each one it found, reads the forge refused among
them, as rule 3 of the order in `### R-GATE-106 — The states setup-gate meets` gives.

**What each write answers.** The settings-write side hands the verb one of four answers to each
write, sorted as `### R-GATE-106 — The states setup-gate meets` defines a confirmed, a refused and an
unconfirmed write:

| What came back | What the side hands the verb |
|---|---|
| A success status | Confirmed, with the forge's answer, which for a ruleset or policy it created holds the id |
| A 4xx status | Refused, with the status and the forge's reason |
| Any other status | Unconfirmed, with that status |
| No status before L0's timeout ended the call, or before the call ended by itself | Unconfirmed, with no answer |

Where the sink refuses an event of the call, the side sorts the call's result the same way, and its
failure carries that answer beside the unrecorded events ("L0's call events").

The verb goes on after a confirmed or a refused write, and `R-GATE-88` gives the write it stops
unsure after. It awaits each request before it sends a write, and sends nothing else while a write
awaits its answer (`R-GATE-83`). Where it stops unsure, for either reason `R-GATE-82` gives, it does
what `R-GATE-84` gives.

In this repository the owner also provisions three pieces that are no part of the gate:

- the release App `D47` rule 7 names, holding the permissions that rule lists, and its installation;
- the `release` environment, with a deployment policy admitting only tags matching `v*`;
- the variable `RELEASE_APP_ID` and the secret `RELEASE_APP_PRIVATE_KEY`, both in that environment.

`doctor` reads none of the three.

### Creating the gate App

`rigger setup-gate`, given no App id, creates the gate App where `R-GATE-127` has it, and waits for the
owner to install it where `R-GATE-108` has it. This section places that path. What a run does in each
state is in `### R-GATE-127 — Creating the gate App`.

Four modules carry it, besides those "What the owner provisions" names:

| Module | Where it lives | What it does |
|---|---|---|
| `src/cli/setup-gate.mjs` | the CLI | The order of the run, both of its waits, its output, and its exit status |
| `src/substrate/confirmation.mjs` | L0 | Receives the browser's confirmation: serves the page that asks GitHub for the App, and checks what the browser brings back |
| `src/substrate/browser.mjs` | L0 | Opens the owner's browser at that page |
| `src/substrate/forge/app.mjs` | L0, the forge adapter's App side | Composes what the browser asks GitHub for. Asks GitHub to create the App, signs the App's token, and reads the App's installation. Composes the address of each GitHub page the run names |

Both spikes cited below measured a user-owned App on one macOS host. "Unmeasured" here means that
neither measured it: `docs/spikes/app-manifest-flow-on-loopback.md`, the first spike, and
`docs/spikes/app-owner-and-installation-read.md`, the second.

**Before the run asks.** The run makes these reads before it starts the receiver, opens a browser, asks
the owner to confirm or writes a setting. A refusal any of them leads to therefore comes before the
question (`R-GATE-80`).

| What is read | Through | What it decides here |
|---|---|---|
| Whether the run's process descends from a dispatch | L1, as "Signs of an earlier dispatch's process" places it | `R-GATE-76` |
| The config | `consumerConfig` | `R-GATE-23` |
| The repository's visibility, and whether a user or an organization owns it | the read side's `readVisibility`, which answers both | The address the page sends to; `R-GATE-105`; `R-GATE-110`; which event policy rows apply |
| Whether `gate` holds `GATE_APP_ID` as decimal digits, and holds `GATE_APP_PRIVATE_KEY` | the read side's `readEnvironmentVariable` and `readEnvironmentSecret`, the second by name alone | `R-GATE-52` |
| The default branch, and the gate's workflow on it | the read side | `R-GATE-79` |
| The repository's own and inherited rulesets, classic branch protection, and Actions event policies | the read side | `R-GATE-29`, `R-GATE-71`, `R-GATE-79` |
| Each rule on the default branch requiring a status check, with its source | the read side's read boundary rule 2 names for it, which the conflict test uses ("What the owner provisions") | `R-GATE-29`, `R-GATE-34`, `R-GATE-79` |
| The rest of what `gate` holds: the environment and its deployment-branch policy | the read side | `R-GATE-79` |
| What earlier runs kept of what they wrote | L5's reader | `R-GATE-71` |

The run judges conflicts then with no App id, as `### R-GATE-127 — Creating the gate App` reads a
pinned rule in a run that creates the App. A run that keeps an App (`R-GATE-60`) goes on as one
given that App id, without writing the secret, and uses none of what follows. A run that asks makes
no read of the forge between asking the owner and sending the request that creates the App.

**What the browser asks GitHub for.** The App side composes the manifest, GitHub's word for the
description of an App it is asked to create. It holds these fields:

- a `name`, which the owner can edit on GitHub's page, and the repository's page as `url`;
- `default_permissions` as `R-GATE-40` has them, and no events;
- `public` false (`R-GATE-41`);
- `hook_attributes` with `active` false and a `url` under `.invalid` (`R-GATE-42`). GitHub refused a
  manifest with no such `url`, and accepted one it cannot reach (the first spike, R1);
- `redirect_url`, the receiver's address for the confirmation.

The receiver serves a page holding that manifest in a form with one button. The form posts it, with the
run's `state`, to the address for the repository's owner:

- a user: `https://github.com/settings/apps/new`, which both spikes used;
- an organization: `https://github.com/organizations/<organization>/settings/apps/new`, as GitHub's
  "Registering a GitHub App from a manifest" gives it. It is unmeasured.

GitHub's own page is the one place the owner confirms.

**The receiver.** It listens on `127.0.0.1` alone, on a port the operating system picks. The page is
at `http://127.0.0.1:<port>/`, and the confirmation comes back to
`http://127.0.0.1:<port>/confirmed`. The first spike's recommendation for `redirect_url` rests on
that form (its R1 to R3). A listener makes no call, so `R-SAFE-11` does not bear on it.

It tells this run's confirmation by its `state`, 32 random bytes `node:crypto` draws for the run. It
checks each request a browser sends:

- A request whose `Host` is not `127.0.0.1:<port>`, or for any other path, gets an error and no page. It
  is no confirmation.
- A request to the confirmation path matches this run where all of these hold:
  - it is a `GET`;
  - it carries one `state`, equal to the run's;
  - it carries one `code`, made of ASCII letters, digits, `-` and `_`.
- Any other request to that path is a confirmation the run refuses. The receiver hands the verb the
  reason, and neither the code nor the `state` it carried. The verb names it, and goes on waiting
  (`R-GATE-50`).

The first matching request is the run's own confirmation. The receiver takes it, in the same step that
finds it matching and before it answers it, and from then on no other request is eligible. A later
matching request, during the reply or the shutdown included, is answered with an error, and its code
reaches neither the verb nor the App side.

It starts after the reads above, before the run names the address. It stops, closing every connection it
holds, at the first of these:

- it has taken the run's own confirmation and answered that request;
- `R-GATE-49`'s hour has passed, which the verb times from asking;
- the run exits for any other reason, where the verb stops it on each path it returns through;
- the run ends by a fault or a signal. The listener is in the run's own process, so it ends with it.

Where the receiver cannot listen, the run asks for nothing, writes no setting, names why, and exits
non-zero.

**Opening the browser.** The verb first says what `R-GATE-101` has it say. It names the page's address
in its output, which is when it asks, and then has the opener open it. The requests that follow are the
browser's own.

On macOS the opener runs `/usr/bin/open` with that address through L0's process adapter, for at most
10 seconds. On any other host it opens nothing, and answers that it could not. On macOS it answers the
same in each of these cases:

- `open` does not start;
- `open` exits non-zero;
- `open` reaches that bound.

Wherever the opener answers that it could not, the verb does what `R-GATE-57` gives. An exit of 0 shows that macOS took the address, not that a page showed, so the run names the
address in either case (`R-GATE-49`).

L0's containment ends the process group of the command it ran, and nothing outside it ("Failure
model"). On macOS, `open` asks the system to start the application, which is then in a group of its own.
The architect measured that on macOS 27.2.1 on 2026-12-16, with an application made for the measurement:
its parent was process 1, and it ran on after `open`'s group was killed. No browser was opened to
measure it. On Linux and WSL2, whether a browser stays in its opener's group is unmeasured.

**A browser on another host.** The address names the loopback of the host the browser runs on. So an
owner at another host, as over SSH, can confirm only where that host's `127.0.0.1` at the same port
number reaches the run's. `ssh -L <port>:127.0.0.1:<port>` is one way to make it so. The number must
match, because the manifest's `redirect_url` holds it and the receiver checks `Host` for it. That route
is unmeasured, and so is a Windows browser reaching a run in WSL2. An owner who cannot use it has the
other route `R-GATE-57` names.

**The tool.** The App side sends both its requests with the host's `curl`, through `throughL0` and L0's
process adapter. `R-SAFE-11` admits it because the owner gave Rigger `curl` for these two requests and no
other (1763#issuecomment-7790539164). `gh api` takes a path and a header as arguments, and L0 records a
process its kill ended by its command line.

Every one of these calls runs `curl -q --config -`. The runner composes the rest as `curl` configuration
on standard input: the address, the method, the headers and the output form. On macOS with `curl` 8.7.1,
the owner's ruling records `ps` showing those three arguments alone.

The runner takes the kind of request and its values, never arguments. Beyond boundary rule 2's two
requests, it admits nothing:

- It refuses a code, owner, repository name or token holding a character that could end a quoted value.
- It sends no body and no file, follows no redirect, and sends each request once.
- A refusal names the kind of request, and none of its values.

**Each call's deadline.** The App side gives each call a deadline. It falls 60 seconds after the call
starts, L0's forge timeout, or at the end of the hour the verb is timing where that is sooner. That hour
is `R-GATE-49`'s for the request to create the App, and `R-GATE-114`'s for a read of the installation.
The verb hands the App side the clock it times the hour by. The App side reads the call's start and the
moment the process adapter hands it the call's result on that clock. It passes L0 the time left to the
deadline as the call's timeout.

The App side decides the deadline without L0's `timedOut`. L0 reports a timeout only where its kill
ended the command. A command that exits on its own after L0's timer fired comes back with its exit, its
status, and `timedOut` false.

The runner has `curl` write the HTTP status after the body. The App side reads each call by these rules,
in order:

1. Where the process adapter hands the App side the call's result at or after the call's deadline, the
   call has no answer, whatever its exit and status.
2. Where `curl` reports no status, as `000`, the call has no answer.
3. Otherwise the call has an answer with that status. The answer is whole only where `curl` exits 0.

A 201 whose body was cut short printed its status and exited 18, in this card's measurement (#1763's
journal entry).

**What the request to create the App hands the verb.** The terms are those of
`### R-GATE-106 — The states setup-gate meets`:

| The request | What the App side hands the verb |
|---|---|
| Confirmed, the answer holding the App | Its id, its slug, its owner's login, its owner's kind in `readVisibility`'s terms, and its private key |
| Confirmed, the answer not whole | That GitHub created an App. No key |
| Confirmed, the answer whole and lacking the id, the slug, the owner or the key | That GitHub created an App, and those of the id, slug and owner it could read. No key |
| Confirmed, the answer whole and holding a key that does not load | That GitHub created an App, with its id, slug and owner. No key |
| Refused | The status, and GitHub's reason where it can be shown, as below. No other text from the answer |
| Unconfirmed | The status, or that no answer came |
| Never sent, as where `curl` is not on the host | That nothing was sent, and why |

The App side waits for that answer until the call's deadline. That 60 seconds is enough is a judgment.
Its premise is that GitHub's REST documentation says GitHub ends a request it has processed for more than 10 seconds.

**A refusal's reason.** The App side holds a fixed list of the reasons it recognises, each a `message`
GitHub sends, in `src/substrate/forge/app.mjs`. Where the refused answer is whole and its `message` equals
one entry exactly, the App side hands on its own copy of that entry, beside the status. For any other
answer it hands on the status alone, and says it withholds GitHub's reason, because the reason could carry
part of a secret `R-GATE-44` names. It never hands on GitHub's own text. This follows `R-GATE-127`'s
refusal row.

The list's contents are a judgment. It holds `Not Found` alone. Its premise: that is the one reason
measured, which GitHub answered to a code already spent (the first spike, E3), and it names a cause
without quoting the request.

While the request awaits its answer, the verb sends nothing else (`R-GATE-83`). It keeps the answer beside
those to its writes, for what `R-GATE-84` has a run that stops unsure list.

On the second, third and fourth rows the run names what it was handed. Where it was handed the App's slug
and owner, it names the page where that owner deletes the App, and otherwise the page listing the
account's Apps. It writes no setting, says the App remains and that a later run does not keep it, and
exits non-zero. On the last row it creates no App, writes no setting, names why, and exits non-zero. No live row names either state.

Where the sink refuses an event of either call, the App side still reads the call's result. It hands the
verb the same answer, with the unrecorded events beside it, and the verb names them and goes on. It
hands on no failure carrying the call's result, since that result can hold the App's secrets.

**From the answer to the first setting.** Only the table's first row reaches this order. The verb takes
the App's owner from GitHub's answer, with no further request. The second spike measured that object in the answer for a user (U1). The run then keeps
this order:

1. It names the App, and the page where that App's owner deletes it (`R-GATE-46`).
2. It compares the owner's login with the owner in the config's repository, ignoring case. It compares the
   owner's kind with the kind `readVisibility` answered. Where either differs, it does what `R-GATE-90`
   gives.
3. It sends its first write of a setting ("What the owner provisions").

**The owner's kind.** GitHub's answer gives the kind as `User` or `Organization`, and `readVisibility`
gives it as `user` or `organization`. `src/substrate/forge/read.mjs` exports the one mapping between
them, and the App side imports it. The App side hands the verb the kind in `readVisibility`'s terms. An
answer whose owner is `User` thus matches a repository `readVisibility` answered as owned by a `user`,
and passes the second step. A kind outside the two is an owner the answer lacks, on the third row.

Of the two credentials, it writes the key first where `gate` already holds `GATE_APP_PRIVATE_KEY`, and
the App's id first where it does not. It sends the second only once the forge confirms the first. So no
old credential stands beside a new one for another App (`R-GATE-53`).

It writes the ruleset last. A waiting run writes it only once a read shows the App installed. In #1949's
first session, GitHub refused, with 422, a ruleset pinned to an App created seconds before and not yet
installed. It accepted one from a later run, once the owner had installed the App. Which of the two
differences decided it is unmeasured, and this order is expected to hold under either. A run that does
not wait sends the write without knowing whether the App is installed. The verb sends the write once in
a run. Where GitHub answers 422, the owner's next run is the retry (`R-GATE-128`).

**Waiting for the installation.** Only a waiting run reads the installation (`R-GATE-117`), through the
App side. The verb names the page (`R-GATE-113`), times the hour, and sends its first read as the wait
begins. GitHub's answer sorts so:

| The answer | What it shows |
|---|---|
| A whole 200 whose `app_id` is the App the run created | The App installed on the configured repository |
| A 404, whole or not | No installation |
| Any other 4xx, or a 5xx, whole or not | A read the forge refused |
| No answer, by the rules above | A read the forge refused |
| Any other answer: a redirect, a 200 that is not whole, or a whole 200 naming no such App | No installation |

An answer that is not whole never shows the App installed.

A refused read stops the run unsure (`R-GATE-87`). Each read has its deadline, by "Each call's deadline".
So a read unanswered at 60 seconds is refused, though the hour has not passed. A read still outstanding
as the hour passes is refused, whatever its command returns afterwards (`R-GATE-127`).

Until the run writes the ruleset, no rule pinned to the new App requires "rigger/gate". A wait that ends
without the installation leaves the repository so. Where the hour passes or a read is refused, the run
says it wrote no ruleset and exits non-zero. Where a fault or a signal ends the run, it prints nothing
further. In each case, a later run in the same checkout, given no App id, keeps the App and sends the
write of the ruleset.

The verb times this hour on two clocks, and it passes when either shows an hour since the wait
began: the time of day, and the host's elapsed time, which setting the clock does not move. So a
clock set back never lengthens the wait, and one set forward can end it early. A host's sleep counts
by the time of day, and on macOS by the elapsed time too. The verb hands the App side the end of the
hour, for each read, as the time of day then plus the time left. An answer that comes once either
clock shows the hour passed is no answer. A clock set back while a read is unanswered can hide that
read's 60 seconds from the App side, but the process adapter's timer still ends its command.

The verb waits 10 seconds after one read's answer before it starts the next read. It starts no read in
the hour's last 10 seconds. It sends none after a read shows the App installed. Both figures are
judgments:

- **The 10-second wait.** Its premise: the second spike's owner took under three minutes to install the
  App, so 10 seconds is a small part of the wait. With the hour's bound on elapsed time, it also holds
  the wait to 360 reads at most. What limit GitHub sets on requests made with an App's signed token is
  unmeasured.
- **The last 10 seconds.** Its premise: GitHub ends a request after 10 seconds, so a read started before
  them is usually answered by the hour, and does not stop the run unsure only for being in flight then.

**The App's token.** The App side signs a token with the App's key for each read, just before it sends it.
It is signed as the second spike's was: issued 60 seconds in the past, and expiring 540 seconds after
it is signed. A read lasts 60 seconds at most, so no read of the hour carries an expired token. That
holds where the host's clock is right. A clock more than 60 seconds ahead of GitHub's, or 480 behind,
could have GitHub refuse the read.

**Where each secret goes.** Each passes in memory, inside the run's process, and over the standard input
or output of a command the run started.

| Secret | Which modules hold it, in order | When it is dropped |
|---|---|---|
| The confirmation's code | The receiver, the verb, the App side, its runner, the process adapter, then `curl`'s standard input | The verb drops it once the App side answers |
| The private key | As "The private key's route" below gives | The verb drops it when the wait ends, or at the run's exit where the run does not wait |
| The webhook secret and the client secret | `curl`'s standard output, the process adapter, the runner and the App side | The App side drops both as it reads the answer, and hands neither on |
| The signed token | The App side, its runner, the process adapter, then `curl`'s standard input | The App side drops it as the read settles, and hands it to no other module |

None of the five enters a command line, an environment variable, an event, a failure's message or a file.
The App side builds each failure itself, from the kind of request, `curl`'s exit status and GitHub's HTTP
status. It quotes neither `curl`'s output nor any text of GitHub's answer.

**The private key's route.** The key passes through these, in this order:

1. `curl`'s standard output.
2. The process adapter.
3. The runner.
4. The App side.
5. The verb.

The verb then hands the key to two modules:

- the settings-write side, which puts it on `gh`'s standard input (boundary rule 2);
- the App side, for each read.

**The pages the run names.** The App side composes the pages for installing and deleting the App from
the App's slug, and its owner's login and kind, as GitHub's answer gives them. It composes the page
listing the account's Apps from the repository's owner: the login the config names, and the kind
`readVisibility` answered before the run asked. A run names that page before an App is known
(`R-GATE-102`), and where its request to create the App stays unconfirmed.

| Page | For a user's account | For an organization's account |
|---|---|---|
| Installing the App (`R-GATE-85`, `R-GATE-113`) | `https://github.com/apps/<slug>/installations/new`, measured by both spikes | The same form, unmeasured |
| Deleting it (`R-GATE-46`) | `https://github.com/settings/apps/<slug>/advanced`, measured by both spikes | `https://github.com/organizations/<organization>/settings/apps/<slug>/advanced`, unmeasured |
| Listing the account's Apps (`R-GATE-102`, for a user alone; the unconfirmed request in `### R-GATE-127 — Creating the gate App`, for either) | `https://github.com/settings/apps`. The first spike's owner opened it once the Apps were gone. That it lists an App that exists is unmeasured | `https://github.com/organizations/<organization>/settings/apps`, unmeasured |

**What would reverse each choice:**

| Choice | What would reverse it |
|---|---|
| The receiver on `127.0.0.1`, at a port the system picks | GitHub refusing such a `redirect_url`, or a browser the owner uses that does not follow a redirect there |
| `state` as the test of the run's own confirmation | GitHub returning a confirmation without the `state` it was sent |
| `/usr/bin/open`, on macOS alone | A browser found ended with `open`'s group. A measurement on Linux or WSL2 of an opener whose browser outlives its group would add that host |
| `curl` for both requests, configured on standard input | `gh` taking a request's path and headers on standard input, or a supported host on which `curl`'s command line shows them |
| One App side for both requests, apart from the settings-write side | A second verb or a layer needing either request, or the App's own credentials writing a setting |
| The order of the two credentials' writes | The forge taking both in one request |
| A token signed for each read | GitHub limiting how many tokens an App signs |
| 10 seconds after an answer before the next read, and none started in the last 10 | GitHub refusing a waiting run's reads for their rate, or runs stopping unsure on a read in flight at the hour |
| The wait's hour on the time of day and on elapsed time, whichever passes first | One clock that counts a host's sleep on every supported host, and that setting the clock does not move |
| The ruleset written once, after the wait | GitHub refusing the write from a run that has just seen the App installed, which would call for a bounded retry |
| 60 seconds for the request that creates the App | A creation GitHub answers later than that |

### Promotion on a release

This repository's release workflow opens the promotion `D47` rules on each published release. Like
the gate's workflow, it is no layer, and like the "self-hosting" check, it does not ship: `init`
forks no copy. The forge runs it from the release's tagged commit, so a change to it takes effect at
the first release whose tagged commit carries it. It writes to the forge with the release App's
token alone, and posts no status. The checks rule on the pull request it opens as on any other.
The pull request moves the config pin with the two workflows' pins, each where it is behind
(`D47` rules 2 and 3). The workflow names the promotion's branch by the topic rule of the
config in force at the `main` commit it fetched (`D38` rule 2). Its own parser of the config pin
refuses every text the one in `src/config/` refuses. It also fails where it cannot move the pin by
replacing the SHA in the pin's text.

### The engine's merge decision

The engine's lane runs the rule again before it merges. There the rule takes the checks the base
branch's effective rules require, read through L0's read side, less the gate's own context. No config
key names them. A person's merge does not run the rule again, and the required check is what binds
it.

Where L0 reads the forge's refusal of the effective rules as the feature being unavailable, L2 still answers every action but a merge, and refuses a merge, naming the unavailable rules.

Where the forge reads the pull request's mergeability as unknown, L2's answer says so in a field of
its own, beside its reason. L2 answers the same where the forge refuses the merge call for that
reason. The lane then reads the card again and has L2 run the rule again, holding its turn, until L2
answers otherwise or the bound `R-SCHED-26` sets has passed. A wait that ends unknown leaves the card
where it is.

Where the forge refuses the merge call and names the gate's own check as failing, pending or with no
record, the gate's workflow may not yet have ruled on the newest verdicts. L2 marks that refusal in
a field of its own. The lane holds its turn, waits 30 seconds, reads the card again and has L2 run
the rule again. It makes another merge call only where L2 still answers a merge at the pull request
and head pulled. It does so at most 15 times for one merge (`R-SCHED-171`). It counts those refusals
and reads no clock for them, so setting the host's clock changes nothing. The forge decides every
call. The gate's check as set by another app is not such a refusal.

Where the forge refuses the merge call for any other cause, a person may have to clear it, and Rigger
tells the owner (`R-SCHED-173`). The decision crosses three layers:

1. **L0 tells a refusal from a failure, and passes on the forge's words.** A refusal is an answer
   with a 4xx status, other than 408, 429 and one L0 has no name for whose message holds the words
   "rate limit", in any letter case, before its first quote mark. L0 answers every refusal of the
   merge call as `refused`, with the forge's message unchanged as `said`, or its HTTP status where
   the message is empty. Where it has no name for the cause, `reason` is `said` on one line. Every
   other end of the call that is not a merge rejects. L0 reads each check named by a whole sentence
   that starts a line of the message or follows a full stop there. It reads none where the text
   beside those sentences leaves a quote open on its line.
2. **L2 marks a refusal that may need a person.** It marks every refusal that carries `said`, as
   only the merge call's own does, but these: a moved head, a changed base branch, a conflict,
   unknown mergeability, any check named as pending, and the gate's own check named as failing or
   with no record. Where a refusal names several checks, L2 goes by the gate's own, and otherwise by
   the first.
3. **L3 reads the card again, and L2 settles on that read.** Once `merge.end` is recorded, L3 reads a
   marked card from the board and has L2 run the rule again. It makes no other merge call and does
   not wait. Where L2 still answers a merge at the same pull request and head, L2's settle escalates
   the card as `ambiguous`, raised by the loop. The reason names the pull request and head, quotes
   `said`, and says that Rigger asks for the merge again once the owner removes the label. Where L2
   answers `refuse`, as for an Owner card whose issue's timeline it could not read, its settle moves
   nothing and fails with that refusal, naming the card. Where L2 answers anything else, the settle
   is that of an unmarked refusal. Where the read fails, L3 settles nothing and reports the failure,
   naming the card.

The merge activity keeps L2's marked answer in the worker, and the settle makes the second read. The
forge's words never enter a workflow's history. L2 lists the causes that pass without a person, and
not the ones that need one, so a refusal nobody has met reaches the owner, but for those
`R-SCHED-173` says Rigger may misread. A rate limit that neither answers 429 nor names itself is
taken for such a refusal. While it holds, L2's second read should fail as the merge call did, so
nothing is escalated. Where it lifts in between, the owner gets an escalation nobody needed, and
removing the label clears it. What would reverse the single merge call: the event record showing
escalations whose merge the forge makes at the next call, with nothing changed on the pull request
or in the project's settings.

`src/scheduling/merge-wait.mjs` decides both waits, for the lane and for the merge activity.
`R-SCHED-26`'s 60 seconds start again after each refusal the gate's check causes. Holding the turn
makes other merges wait. What would reverse that: the event record showing merges held up behind a
gate that stays red.

### What the gate cannot tell apart

- A marker a session wrote with the owner's token, from one the owner wrote.
- A card's kind changed by relabelling, from the kind its author gave it.
- A marker naming one provider, from one the other provider wrote.
- A card's maker provider changed by relabelling, or a label that does not match the maker a
  person dispatched.

The App design's named residual, and what reverses the design, are `D48` rule 3's.

The forge check carries three residuals of its own:

- After an acceptance edit, the earlier status stands until the next run of the card's concurrency
  group posts. Under `cancel-in-progress: false`, an earlier run that read the old acceptance can
  still post after the edit.
- An event leaves the earlier status in place where the script cannot read the default branch, or the
  pull requests the event concerns, as it maps the event.
- A head can go without a status. A newer run in the card's concurrency group cancels one still
  pending, whatever `cancel-in-progress` says. In #664's exit run, GitHub cancelled 28 of the
  fixture's 60 gate runs (#758). The last run still starts after the last event and posts last.

Neither place stops a token that can rewrite the repository's settings (`D23` rule 3).

## Escalation

L2 routes every escalation, whatever raised it. For an escalation to the owner, L2 writes three
things, in this order:

1. one comment on the card's issue, naming the category and the reason, and the pull request and
   its head where they exist;
2. the move to Owner;
3. the escalation label, last.

A refused write therefore never leaves the label on without its comment. A later invocation
escalates the card again, and the comment may repeat. L2 posts the comment on the issue, never on
the pull request, so one place holds every escalation, a maker's and a refusal's included.

The escalation label is `rigger:escalated`, one of Rigger's two fixed labels. `src/config/` names them
beside the escalation categories, so the validator, `setup-board` and L2 read one list. The
repository-write side's runner admits a label write, and an issue's opening or closing, by its
shape alone: one label added to or removed from one issue, or one issue opened or closed. It never
checks which label, and L2 alone chooses it, an opened issue's title and body, and which issue it comments on or
closes. L2 opens the status issue in one request carrying its title, body and the status label; no write
adds that label to an issue afterwards, and the repository-write side rejects an opening whose forge
answer lacks it. L2 answers no action, in every column, for an item carrying any of Rigger's fixed labels,
before it asks which kind selects it. The status label, `rigger:status`, is the second, and
Rigger fixes no other label. The one exception is the
escalation label's, and it never reaches an item carrying the status label, whatever other label it
carries: L2 answers a card whose pull request the forge holds as merged as `R-WORK-35` and its table
require. No code of Rigger's removes the label:
the owner answers an escalation by removing it.

A maker that cannot meet an acceptance item writes one escalation note and ends. The note is a
comment on the card's issue holding a fenced block: the category, the item's ordinal, the reason,
and the dispatch id its instruction names.

The instruction names the one command that posts it, `gh issue comment <card> --body-file .rigger-escalation.md`, run from the role's working directory after the role writes the block to that file. The Claude Code adapter grants exactly that command for the dispatch's card, and nothing wider (`R-ESCALATE-27`). A Codex role posts it under the sandbox that lets it push (`R-WORK-42`).

`src/workflow/escalation.mjs` composes the instruction
for the note and parses the note back, so the two cannot drift, as `marker.mjs` does for markers.
L2 reads notes when it answers the maker's outcome, through the forge adapter's read side. It reads
only notes written by an account with write access to the repository. A note a session writes with
the owner's token is the same residual a marker carries ("What the gate cannot tell apart"). Such
a note can halt a card. Where a maker's `ambiguous` may go to a role, it can also dispatch that
role, which may change the acceptance, and the card's judges then rule again. L2 ignores an edited
note, because the forge answers only a comment's current body and keeps no first version to read.
That keeps each note as its writer wrote it, as `D48` rule 2 keeps each verdict. Of the notes the
filters below leave, L2 reads the earliest in the read's oldest-first order, and keeps the forge's
order between notes that tie. A maker writes one note and ends, so the earliest is the one written
when it stopped. The event record showing escalations lost to a maker editing its note, or makers
writing a second note to correct the first, would reverse these two rules. L2 filters the comments
on the card's issue in this order:

1. by write access to the repository;
2. by being unedited;
3. by parsing as a note;
4. by the dispatch id L2 reads notes under.

L2 answers each escalation's destination from one function in `src/workflow/escalation.mjs`. It
reads the category, the raiser, the loop's cause where `R-ESCALATE-37` names it, the configured
destination, the card's kind's maker and judges, and L2's routing comment on the card's issue. An
escalation goes to the owner, whatever its configured destination, where any of these holds:

- the loop raised it for any cause but the two `R-ESCALATE-37` sends to a role;
- the card already carries L2's routing comment;
- its configured destination is the card's maker or one of its kind's judges.

When L2 sends a card to a role, it posts the routing comment on the card's issue first. The
comment's first line is one `escalation.mjs` fixes, and L2 finds the comment by that line. L3
dispatches the role only after that comment is posted, so a crash between the two sends the card
to the owner at its next ambiguity. Where the forge refuses the routing comment, L3 dispatches no role.
The card is then an escalation whose write the forge refused, a case L3 keeps out of later pulls.
At a later invocation L2 escalates it to the owner, as "An unfinished escalation" says.
No code of Rigger's removes the routing comment. A person who deletes it lets the card go to a
role again.

**An ambiguity the loop raised.** L2 must know whether the issue already carries the routing comment
before it sends one of `R-ESCALATE-37`'s two causes to a role. For a maker that delivered nothing,
the settle has read the issue's comments already. For a judge that failed twice, L2 reads them just
before it would post the routing comment. Where that read fails, or shows the routing comment, L2
escalates the card to the owner instead. L2 joins the escalations of several judges into one, and
that one carries no cause, so it goes to the owner.

**An answered escalation.** L2 reads whether the owner has answered a card's escalations, and what
each answer holds, from the card's issue alone (`R-ESCALATE-30`). It reads them through the read
side's read of the issue's timeline, and `src/workflow/escalation.mjs` parses that timeline as it
parses notes. L2 makes the read for a card carrying no escalation label, wherever its next action
would otherwise be one of these:

- a maker's dispatch;
- a refusal under `R-WORK-55`;
- a loop-raised escalation because the card's rounds are spent;
- a loop-raised escalation for a verdict that the work has a fault that must not merge;
- a loop-raised escalation the event record shows unfinished, which L2 tries again;
- a dispatch of the card's judges;
- any other action, or none, where a maker's dispatch would take its place were every ruling to come
  before an answer (`R-ESCALATE-34`), as where the forge cannot yet say whether a Coding card's pull
  request can merge.

But for the Owner card and the card whose escalation may be unfinished, both below, L2 makes it for
no other action, so a card's moves and its merge cost
no read. In a run with no clock trigger, L2's facts call also makes the read for each card the run
skips that is in Ready, Coding, Review or Owner and shows no escalation label, whatever its next
action. It makes the read for a skipped card that shows the label only where the run knows no
ordinal for that card. Where that read fails, the card stays skipped, and the pull refuses it,
naming the card and the read (`R-ESCALATE-33`). Where the read before a dispatch of the judges
fails, L2 dispatches them anyway, but for a card whose escalation may be unfinished.
Their rulings come before any answer no `escalation.answers` yet
records. An answer already recorded keeps its place, so a judge started after it rules after it.

**An escalation whose label never landed.** An Owner card that shows no escalation label and has one
open pull request can go to a merge, a maker or Review. The board does not show whether an
escalation of it still waits for the owner. So at every pull that offers L2 such a card, L2 first
reads its issue's timeline, before any answer that merges, moves, returns or works the card. An
escalation's comment always comes before its move, so a card that an escalation moved to Owner has
that comment.

| What the timeline shows | L2's answer |
|---|---|
| the escalation label on the issue | no action, because the board does not show the label yet (`R-ESCALATE-10`) |
| no change of the label after Rigger's newest escalation comment | the escalation again, with that comment's category, reason and acceptance item (`R-ESCALATE-9`) |
| the label off the issue, and a change of it after that comment | the ordinary answer, because the owner has answered (`R-ESCALATE-11`) |
| no escalation comment of Rigger's | the ordinary answer, because Rigger never escalated the card |
| nothing, because the read failed | a refusal naming the card and the read, with no merge, move or dispatch, and another read at a later pull |

That refusal has no fallback to the label's changes, because they show no comment. A person who
deletes or edits Rigger's comment can hide an escalation whose label never landed. What would reverse
this: these reads costing the host its rate limit, which would move the label's history into the read
of the board.

L2 names each answer by its ordinal among the removals of the escalation label from the issue, in
the order the timeline read answers them. That order is the forge's, and no time sets it, so two
removals the forge gives the same time stay apart.

L2 records `escalation.answers` under the card when a read first shows an answer, the escalation
label's removal, whatever its next action. That event names the answer's ordinal. A maker's
instruction holds the card's answered escalations (`R-ESCALATE-31`), and L1 delivers it unread. So
L2 also records `escalation.answers` before L3 dispatches a maker, naming the maker's dispatch id
and each answer's ordinal. L3 hands L2 the card's events unread, and L2 reads three facts from
them, ordering events by their lines in the event record:

- **A maker's exit since an answer.** A maker has exited since an answer where an
  `escalation.answers` names that answer, and L1's `dispatch.end` for the same dispatch id carries
  the command's exit code. L1 records an exit code only for a command that started, so a dispatch
  whose command could not start, whose end carries `reason`, is no exit. L2 reads `R-WORK-64`'s
  maker "dispatched since that answer" as such an exit.
- **A ruling's order.** L2 orders a ruling only by the dispatch id its marker carries, joined to
  L1's `dispatch.start` for that id. A ruling comes after an answer only where that start follows
  the first `escalation.answers` naming the answer. A marker carrying no dispatch id, or one whose
  id has no `dispatch.start` in the record, comes before the answer. A critical ruling takes its
  order the same way, so `R-ESCALATE-34` reaches it only where it comes before the answer. A judge
  started after L2 first recorded the answer, with no maker between, rules after the answer, and
  its critical ruling keeps its ordinary effect.
- **A round's order against that exit.** `R-LOOP-30` counts a round only where the `dispatch.start`
  of each ruling in it, joined as above, follows the `dispatch.end` of that exit. When L2 first read
  a marker plays no part.

L2 compares no time the forge gives with a time the event record holds, because the two come from
different clocks.

Where the timeline read fails, L2 falls back on facts read without the timeline. The read side
answers them from a read apart from the timeline read: the issue's events, which hold its label
changes. Where that read succeeds and shows the escalation label neither added to the issue nor
removed from it, the issue never held the label. L2 then answers as for a card with no answered
escalation. Those facts are the label's own changes on the issue, so no card whose issue ever held
the escalation label meets them. For every other card, L2 answers as `R-ESCALATE-33` requires:

- it dispatches no maker;
- it names the card and the read that failed;
- it reads again at a later pull.

A card whose escalation label a person added by hand, which no Rigger escalation records, takes
that answer too. The residual is a card never escalated whose two reads both fail: its maker waits
for a later pull, though no answer exists. What would reverse this: such waits in the event record
often enough to cost a card's throughput, which would move the label's history into the read of
the board.

**An unfinished escalation.** An escalation to the owner is unfinished until its label has been on
the card (`R-ESCALATE-9`). L2 decides that from the card's events, which L3 hands it unread, for a
card that carries no escalation label and is in Coding, in Review, or in Owner without exactly one
open pull request. The Owner card with one is decided as "An escalation whose label never landed"
says. L2 takes the newest `review.escalate` and answers in this order:

1. Where a dispatch of the card's maker follows it, L2 has gone past it, and it is not retried.
2. Where it names a role as its destination, it is finished, unless an `escalation.route-refused`
   follows it. That one L2 escalates to the owner, because a pull starts no escalation role.
3. Where no `transition` with cause `escalated` follows it, its comment or its move did not land.
   L2 escalates a card in Coding or Owner again. It escalates a card in Review again only for a
   judge that failed twice, or where the escalation's `route` names a role. An escalation of a card
   in Coding for the forge's hold on its line of work is answered afresh instead, because each pull
   reads the forge again.
4. Where that `transition` follows it, only the label is in doubt, and the event record does not
   show it. L2 reads the issue's timeline, whatever its next action. Where a change of the label
   follows that escalation's comment, the escalation landed. Where none does, L2 escalates the card
   again.

A retry names the same category and reason, and comes before any dispatch, move or merge. A card
whose pull request the forge holds as merged is not retried (`R-WORK-35`). Where the read in step 4
fails, L2 takes no action on the card, names the card and the read, and reads again at a later pull.
What would reverse that read: the event record coming to show each label Rigger added.

## Failure model

Rigger owns every process it starts. Every command Rigger runs, a dispatch or not, runs in a process
group of its own that L0's process adapter creates. L0's own reads of the process table, made to
contain those groups, are the one exception. L0 holds each group it created until the group is
empty, and on Rigger's own exit it kills every group it holds. Rigger's own exit is every ending in
which its code still runs: a return, an uncaught exception or rejection, and every signal that ends
the process by default and that Node lets a listener handle safely.

L1 also records each dispatch's group, so that a later start can end what a dead engine left. L0
hands L1 the group in the step that creates it, and L1 records it there. A dispatch whose group L1
cannot record runs no command. Each entry names:

- the group's id;
- what L0 needs to tell that group from a later one given the same id;
- the dispatch's id;
- the dispatch's card, where it has one.
- the dispatch's directory, where it has one, and what L0 needs to tell that directory from a
  later one at the same path.
- the dispatch's tracked processes, each by pid and start time;
- `unended`, each process of the dispatch L0 could not end, where it has any;
- `unread`, each group, directory or dispatch L0 recorded in place of processes it could not read,
  where it has any;
- `settled`, where the dispatch's containment settled whole, so a later start owes the entry
  nothing but its signs.

L1 keeps what each role dispatch's agent CLI wrote to its standard output and standard error, byte for byte, under `<state directory>/output/<dispatch id>/` (`R-RECORD-19`). L3 invokes it once L1's dispatch settles, for a maker, a judge or an escalation's role, and never for a step. L5's push reads only its stream, so the kept output never leaves the machine.

L1 removes an entry once its group is empty and it holds no sign, as "Signs of an earlier dispatch's process" sets out. Past exit cleanup's budget, it keeps each remaining group's entry, so that the next start ends that group's tracked processes and sweeps its directories. On start, L3 has L1 kill
every group it recorded, before L3 records or reads anything, in the order "Signs of an earlier dispatch's process" gives. L0 kills a recorded group only once it
has confirmed that the group is the one recorded. A start that cannot confirm a recorded group kills
nothing in it, keeps its entry, and stops, as an unrecorded kill does. Every kill of a dispatch's
processes, on Rigger's exit or on a later start, is recorded under that dispatch and its card.

Where L0 cannot read the process table, it kills the group whole, and records the group's kill and
that it could not name the processes in it. A refused event never stops a kill. L0 ends every
process a kill covers before it records any of them, and reports every kill it could not record to
its caller. On Rigger's own exit no caller is left, so L0 writes those kills to standard error. A
kill left unrecorded stops what made the call: a start at L3, as a refused start event does, or a
verb, which exits non-zero naming it.

L3 then reads the board, and L2 computes each card's next action from its stage and observable
facts. Those facts are the card's column, its line of work's open, merged and closed pull requests, and
each open request's head SHA. They include the head SHA and acceptance digest each marker names,
and the last transition the board shows. They also include
the escalation label the card carries, the escalation notes on its issue, and L2's routing comment
where it sent the card to a role. The facts also include the judge failures the event record holds. L2 derives card actions on each read and keeps no card state. L3 keeps the invocation-local direct set-asides and no-clock action memory described below; neither is persisted.

`.rigger/` holds four things and no others:

- the process groups L1 must read back to kill, each with its dispatch, card, tracked processes and signs;
- whether admission is open and why it closed;
- L5's event stream;
- under `.rigger/output/<dispatch id>/`, what each role dispatch's agent CLI wrote to its standard output and standard error (`R-RECORD-19`).

Nothing in Rigger reads that output back: it is kept for a person, and it is never the record.

Each record's
temporary file, which a write renames or links into place, belongs to its record. Two more things
outlive a restart outside it: a card's workspace, and the markers on its pull request, which
the forge holds. Nothing reads a workspace back once its attempt has ended. An attempt that starts
a card's work from the beginning replaces it, as `R-WORK-10` and `R-WORK-13` require. An attempt that continues a card's
work, after a judge returns it to its maker, starts in a workspace at the head of the card's line of
work. Rigger writes one more thing, in the consumer's repository: a ref for commits a maker left
unpushed (`R-WORK-82`). Before an attempt's workspace replaces the last one, L0 looks for commits on
the card's branch that neither the new starting commit nor any remote-tracking ref holds. Where
there are any, it writes `refs/rigger/kept/<branch>/<tip>`. L1 has it do so once every check that
could refuse the replacement has passed, and before anything is removed or reset. L1 then reports
the ref to the verb and records it. Where the write or the record fails, the attempt fails, with the
old workspace and the branch as they were, and the next attempt keeps and records the same ref
again. With the workspace, L1 answers the card's kept refs, whether each builds on the starting
commit, and whether it holds commits the starting commit lacks. L3 hands that answer to L2 unread.
L2 decides which ref the maker's instruction names (`R-WORK-83`), and takes no other action from
them. It reads whose turn a set is from the event record: each recorded set, and each of the card's
maker dispatches that has a `dispatch.start` and no `maker.failed`, in the record's order. It
records nothing of its own for this. Where there is no kept ref, it does not read the record for
one. So a redo still starts where `R-WORK-10` or `R-WORK-25` says, and Rigger resumes nothing.
Rigger never pushes or removes such a ref. What would reverse this: makers told of kept commits that
mostly redo the work or are misled by it, or losses that are mostly uncommitted edits. Recovery machinery
enters L1 only after a recorded production incident in which redo was demonstrably insufficient.

Admission lives in the directory `.rigger/admission/`, which holds one file per closer. Admission is
open where no closer exists, and that is its only open state. An entry in it whose name starts
with `.`, whatever its type, is not a closer, and no reader opens it. That covers each temporary
file, named `.tmp-<id>`, and a file such as `.DS_Store` that the operating system or a person's
tools leave there. Every other entry in it is a closer. A closer file names the reason, the time and
the run id. A usage limit's hold also names the provider, the time the limit resets where its CLI
gave one, and whether a trial's dispatch met it. No closer file's content changes after it appears.
A closer whose name or content
does not parse is unreadable. An entry of no closer form whose name does not start with `.` is
therefore an unreadable closer. L3's `src/scheduling/admission.mjs` is the one
module that reads, closes and opens it, and `pause` and `resume` are the CLI's thin callers of that
module.

Every write is one `link`, `rename` or `unlink` of a name no other write reuses, so no write
replaces another and no lock is needed. Each `pause` links its own `owner-<id>.json`, and each hold
links its own `hold-<id>.json`, each from a temporary file of its own. Each id is one no other
closer has had, in this run or any earlier one, such as a random id. A temporary file's id is one no
other file in the directory has had, in this run or any earlier one, so no two writes share a
temporary file. `admission.mjs` writes a closer's content to its temporary file before the link, and
removes that temporary file after it, so the closer is then the file's only name. A temporary file
left by a write that died is never reused. A `pause` while an owner closer exists still links its
own, and a second card's hold is a second file, so no closer wins over another. Only `resume`
removes the owner's closers. A `pause` adds its closer beside a hold's, and replaces nothing.

An opening removes its closer by name. Where the status issue's close opens admission, L3 removes
exactly that hold's closer and never the owner's, so closing the issue never lifts the owner's own
`pause` (`R-SCHED-175`). An opening on the status issue's close removes a hold's closer only where L3
read the issue's state after it listed that closer by name. `resume` reads the directory. Where any
closer is unreadable, it names that closer and changes nothing. Otherwise it removes every closer it
read, and removes a hold's closer under whatever name its id now carries, reading the directory
again until no file carrying that id remains. No write recreates a closer that `resume` removed. A
closer with an id `resume` did not read survives, and counts as coming after the `resume`. A
`resume` that dies partway leaves admission closed, and running it again finishes the job.

`once` and `run` list the directory inside `take`'s synchronous claim, and a pull is admitted at
that read. A `pause` whose link comes after that read finds the card already running, and claims
already held finish (`R-SCHED-3`). `plan` and `doctor` read the directory through the module before
they print. No reader counts an unreadable closer as open: L3 claims nothing and names it, as a
start does for an unreadable record of process groups. A closed admission is no failure of the
pull. `take` claims nothing and answers the closers it read, and `once` and `run` say whether each
closer is the owner's or a hold's, name its reason and time, and exit 0. After its first poll, a
`run` that a clock trigger keeps up names them as "Where `run`'s outcomes go" says. An unreadable
admission is a failure of the pull. `take` claims nothing and rejects, naming each unreadable path and its cause,
and the verb exits non-zero naming them. Under a closed admission, `plan` names each closer's kind,
whether the owner's or a hold's, and its reason and time. A closed admission is no failure of
`plan`, which exits as it would with admission open. Under an unreadable admission, `plan` names
each unreadable path and its cause, and exits non-zero. Under either, `plan` still reports the cards
it refuses and the escalated cards, where it reads the board and each card's facts. `R-SCHED-18`
says what `plan` must show. `pause` adds its closer beside an unreadable closer and replaces
nothing.

L3's own event family records each change of admission. `pause` and `resume` append those events to
the same stream from their own process, beside a running engine's.

A hold's closer also carries, once L3 attaches it, the number of the status issue, in its file name.
A hold runs in this order:

1. L3 links the hold's closer, `hold-<id>.json`, because closing is the safe direction.
2. L3 calls L2's notice function, handing it the hold's id and the issue numbers the other hold
   closers name.
3. L2 reads each issue those numbers name, by its number, and picks the first that is open and
   carries the status label. Otherwise it asks L0's read side for the repository's open issues
   carrying the status label, by label and not through the search index, and picks one.
4. Where L2 picked an issue `<n>`, L3 has `admission.mjs` attach its number by renaming the closer
   to `hold-<id>-issue-<n>.json`. L2 then comments on it as `R-SCHED-25` requires, naming the
   hold's id.
   For a trial's refusal, L2 first reads `<n>`'s timeline. Where the refusal owes no comment
   (`R-SCHED-176`), L2 finds the hold `<h>` whose notice is the latest on `<n>`: the last of the
   issue's opening and its comments that names a hold. Where no close, made while `<n>` carried the
   status label, follows that notice, L3 attaches `<n>` by renaming the closer to
   `hold-<id>-issue-<n>-beside-<h>.json` in place of `hold-<id>-issue-<n>.json`, and L2 writes
   nothing. Otherwise the refusal comments as this step says.
5. Where L2 picked none, it reads the number `<k>` of the repository's newest issue or pull request.
   L3 renames the closer to `hold-<id>-after-<k>.json`. L2 then opens issue `<n>`, its body naming
   the hold's id, and L3 attaches `<n>` by renaming the closer to `hold-<id>-issue-<n>.json`.
6. L2 places the issue on the board in Owner where the board does not hold it there.

L3 makes every rename these steps name, between two of L2's answers. L2's notice function answers
the rename a step needs, and L3 makes it through `admission.mjs`. L3 then hands L2 the outcome
unread, before L2 writes again. L2 never renames a closer, and no layer hands it a means to. Where
a rename finds its closer gone, L3 ends that call, and L2 writes nothing more for it. Each call
acts on the closer under the name L3 lists when that call starts.

Each name the closer takes says where its notice can be: `hold-<id>.json` that L2 has written
none, `hold-<id>-after-<k>.json` that an issue numbered above `<k>` may hold it, and
`hold-<id>-issue-<n>.json` that issue `<n>` holds it. A closer named
`hold-<id>-issue-<n>-beside-<h>.json` says that hold `<h>`'s notice on `<n>` stands for its own.
A closer names issue `<n>` under either of the last two. A crash between any two steps therefore
leaves a name from which L2 finds the notice by the hold's id, whatever labels or state that issue
then has. One module under `src/workflow/` composes the comment and the body, and parses the hold's
id back from them, as `escalation.mjs` does for notes. L2 reads only those written by an account
with write access to the repository.

L3 makes its calls to L2's notice function one at a time, as its repo lane makes merges. One call's
steps 2 to 6 finish before the next call's step 2 starts, so a later hold is handed the number an
earlier one attached, and reads that issue by number. One engine works a repository (`D11`), and
`resume` opens no issue, so no other process opens a notice beside it.

A rename needs no temporary file. Where `resume` already removed that file, the rename fails, so the
hold does not come back. Where the issue a hold's closer names is deleted or transferred, or is
otherwise no longer that hold's notice, L2's notice finds or opens another, `<m>`. L3 then has
`admission.mjs` rename `hold-<id>-issue-<n>.json` or `hold-<id>-issue-<n>-beside-<h>.json` to
`hold-<id>-issue-<m>.json`. Where L2 opens
`<m>`, the closer passes through `hold-<id>-after-<k>.json` first, as step 5 says. Every name a rename
gives carries the hold's id, so no other write reuses it. No write touches another closer's file.

The issue's body links the failing card, the two attempts' class and step, their dispatch ids, the
run id and the path of `.rigger/admission/`. Where a provider's usage limit closed admission, the
body gives, in place of the two attempts, the provider, the time the limit resets or that it is not
known, and the one dispatch's id. The owner's `pause` opens no issue. A hold while the
owner's `pause` holds admission still opens the notice and attaches its number, so the failure
reaches the owner.

`rigger resume` runs in this order:

1. It reads each hold closer's issue number from its file name, because a person may have removed
   the label from that issue.
2. It has `admission.mjs` remove the closers it read.
3. It calls L2's notice function to close that issue and every other open issue carrying the status
   label. For each, L2 removes the status label, then closes the issue. Where the label's removal is
   refused, L2 leaves that issue open, and `resume` exits non-zero naming it.

Where `resume` changes nothing, it removes no label and closes no issue, and reads no config.
Otherwise `resume` reads `rigger.config.mjs` only after step 2, so a missing config or the forge
never keeps admission closed (`R-SCHED-175`). What step 3 then closes depends on what fails:

- Where the config is missing or does not validate, `resume` reaches no forge and closes no
  issue.
- Where L2's read of the open issues carrying the status label is refused or times out, L2 still
  removes the label from each issue a hold closer's file name gave, then closes it. Every other
  issue carrying the label stays open.
- Where a read or write for one issue is refused or times out, L2 leaves that issue open and goes
  on to the next.

In each case `resume` exits non-zero, naming the closers it removed, each issue it left open, and
why. A `resume` run again changes nothing, so it closes none of them.

A refused event never stops `resume`. Where the sink refuses an event `resume` records, of a
closer's removal, a label's removal or a close, `resume` still makes every other removal step 2
names, and then step 3. It then exits non-zero, naming each event the sink refused, the closers it
removed and each issue it left open. None of `resume`'s writes is a start, so the halt does not
bind them.

`resume` reaches L2's notice function through L2's own entry point, built from the config, as
`once` reaches L2. The CLI never reaches a write side itself. An issue whose label `resume` removed
is no longer the status issue (`R-SCHED-27`), so `resume`'s own close never clears a hold. A hold
linked after `resume`'s read may still attach such an issue, and `resume` leaves its closer. At the
next trigger that issue is no longer the closer's notice, so L2 finds or opens another. `resume`
removes the closers it read before it removes any label, so no closer it read outlives the label's
removal.

The closers in `.rigger/admission/` govern, and the status issue is a notice the owner can act on.
While a hold's closer names an issue, L3 reads that issue's state by its number, once per trigger
and never per claim. It reads through the board reads L0's read side hands L3, which gain a read of
one issue's state. That read answers open, closed, or that the repository holds no such issue, and
no label. L3 never reads a label. A read that fails or times out counts as unreadable: admission
stays closed, and the next trigger reads again. At each trigger, after it lists the directory, L3 acts on each hold's closer:

- For a hold's closer that names no issue, L3 calls L2's notice function for it. For
  `hold-<id>.json`, the hold's steps 2 to 6 run.
- For `hold-<id>-after-<k>.json`, L2 reads the number `<j>` of the repository's newest issue or pull
  request. It then reads each issue numbered above `<k>` and up to `<j>`, by its number, in any
  state and with any labels. A number that names no issue of the repository is passed over. Where
  one's body names the hold's id, L3 renames the closer to name that issue, and the next bullet
  applies. Otherwise the hold's steps 2 to 6 run again.
- For a hold's closer naming an issue whose state L3 read, L3 hands L2's notice function the hold's
  id and that number. Where neither the issue's opening nor a comment on it names the hold's id, as
  after a crash in step 4, the notice never reached it.
  For `hold-<id>-issue-<n>-beside-<h>.json`, its notice reached the issue where its own or hold
  `<h>`'s did, at the first of the two. Where neither did, its notice never reached it. Which
  closers the directory lists changes neither. L2 then comments as step 4 says where the
  issue is open and labelled, and otherwise answers that it is no longer the notice. L2 answers one
  of three things:
  - the notice closed for that hold, and L3 removes that hold's closer;
  - the issue is still that hold's notice, and open, and L2 places it on the board in Owner where
    the board does not hold it there;
  - the issue is no longer that hold's notice, and L2 finds or opens another, and L3 has
    `admission.mjs` rename the closer to name it.

L2 answers from the issue's labels and its timeline of comments, label changes, closes and reopens,
which L0's read side also gains. Where L2 cannot read them, the issue counts as unreadable, as above.
A hold's notice reached the issue at the issue's opening or L2's comment, whichever first names the
hold's id. The notice closed for that hold where the timeline shows a close after that point, made
while the issue carried the status label. That holds whatever state L3 read, so a close and a
reopen between two triggers still count. Otherwise the issue is no longer that hold's notice in any
of these cases:

- it is deleted, or transferred;
- it carries no status label, as after a person's removal or `resume`'s two writes;
- it is closed, by a close before the hold's notice reached it or without the status label.

A close of the status issue after a hold's notice reached it therefore reopens an admission that
hold alone closed, whoever closed it. A close older than the hold's notice applies only to the holds
whose notices it followed. The closers and the issue can disagree:

| Closers | Issue | Admission | What happens |
|---|---|---|---|
| a hold's closer naming the issue | open | closed | — |
| a hold's closer naming the issue | closed by anyone, then reopened before the next trigger | opens | L2 finds the close in the issue's timeline, after the hold's notice, and L3 removes that hold's closer; admission opens where no other closer remains |
| a hold's closer naming the issue, which an earlier close preceded | the earlier close came before the hold's notice reached the issue | closed | that close is not the hold's; where the issue is open and labelled it stays the notice, and where it is closed L2's notice finds or opens another |
| a hold's closer naming the issue | closed, by anyone | opens | L3 removes that hold's closer, and admission opens where no other closer remains; the event names the issue's close as what reopened it |
| a hold's closer naming the issue | deleted, or transferred | closed | L2's notice finds or opens another, and L3 has `admission.mjs` rename the closer to name it; deleting the issue never clears a hold |
| a hold's closer naming the issue | unreadable, or its read timed out | closed | L3 claims nothing, names the issue, and reads again at the next trigger |
| a hold's closer naming the issue, or one that has not yet attached it | closed by anyone while it carried the status label, then its label removed | opens | the close followed the hold's notice and carried the label, so L3 removes that hold's closer |
| a hold's closer naming the issue | its status label removed, by a person or by a `resume` that then stopped, and only then closed, or still open | closed | L2's notice finds or opens another, and L3 has `admission.mjs` rename the closer to name it; the former notice's close reopens nothing |
| a hold's closer `resume` did not read, naming the issue `resume` closed | its status label removed, then closed, by `resume` | closed | L2's notice finds or opens another, and L3 has `admission.mjs` rename the closer to name it; the closer survives `resume`, as one it did not read |
| a hold's closer naming the issue | opened, and its placing on the board refused | closed | Rigger names the failure in its output and its event, and L2 places it again at the next trigger |
| a hold's closer naming no issue | never opened, or its opening refused or timed out | closed | Rigger names the failure in its output and its event; at the next trigger L2's notice finds or opens the issue, and L3 has `admission.mjs` rename the closer to name it |
| a hold's closer naming the issue, then the owner's `pause` | closed | closed | L3 removes the hold's closer; the owner's closer stays; `rigger resume` removes it |
| the owner's closer, then a hold's | open | closed | the notice names the card; its close reopens nothing; `rigger resume` removes every closer and closes the issue |
| a hold's closer naming the issue, then a second card's hold | open | closed | L2 comments on the open issue, naming the second card |
| an unreadable closer, then `rigger resume` | open | closed | `resume` names the closer, changes nothing, and closes no issue |
| no closer, after `resume` | `resume`'s close refused | open | `resume` removes every closer first, then closes the issue, and exits non-zero naming the issue left open |
| no closer, after `resume` | open, with no `rigger.config.mjs`, or one that does not validate | open | `resume` removes every closer first, closes no issue, and exits non-zero naming the closers it removed and why no issue was closed |
| no closer, after `resume` | open, and L2's read of the issues carrying the status label refused or timed out | open | `resume` removes every closer first, closes each issue a closer's file name gave, and exits non-zero naming the read and each issue left open |
| no closer, after `resume` | closed, after the sink refused the event of a closer's removal | open | `resume` removes every closer it read, closes the issue, and exits non-zero naming each event the sink refused |
| no closer | open | open | absent means open, and the issue is stale; a later hold reuses it and comments naming the new card |
| no closer | reopened by a person | open | a reopened issue changes nothing while admission is open |
| any | the status label copied onto another issue by a person | unchanged | that issue is never worked, and `rigger resume` closes it too |

The result of a command is its exit code and captured output. The direct child decides the exit
code, and no process that outlives it changes that. A command ended by a signal has a non-zero
integer exit code, and so has a command L0 ended at its timeout, whatever it then exited with. The
captured output is everything that reached the command's standard output and standard error until L0
stopped reading them. L0 stops once they close after it has killed what was left of the group. A
command that never started has no result: L1 reports to its caller that it did not start, naming
what was missing.

For a judge's dispatch that never started, L1's report to L3 names why it did not start. Where the
cause concerns one thing that L2 counts by, the report also names it:

- the judge's provider;
- the agent file, by the path the configuration names;
- the path, by its real path;
- the variable, by its name and never its value.

L1 reports in its own terms, and never names a row of `R-FAIL-8`'s table. L2 classes the report,
and compares two reports by the row each falls under and the thing each names, as that row's "The
same way when" column has it. Only a judge's scratch directory not made names that directory as
what was missing, as step 4 below sets out. L1 reports a judge's directory it could not make as
that make's failure, before any dispatch, so it is never a dispatch that did not start.

L2 classifies a failure as the work's, or in one of three classes that are not the work's:

- **`environment`:** the six failures listed below, which take in every row `R-FAIL-8`'s table
  classes host. It also takes in a judge L2 withholds for one of these causes:
  - its directory was not made;
  - a required step in its `head` failed;
  - its scratch directory was not made, because the file system gave no answer, or none in time.

  `R-FAIL-8`'s table classes those judges out, so this class is not exactly that table's host rows.
- **`card-local`:** a failure `R-FAIL-8`'s table classes card-local. L2 escalates the card, as set
  out below.
- **`out`:** exactly three causes, each a row `R-FAIL-8`'s table classes out. They are the line of
  work moved or deleted since L2 read it, a derived branch name git refuses, and a worktree root
  that is not an absolute path.

L2 answers `stop` for a failure of class `out`, and never `again` or `hold`. L3 attempts the card no
more under that claim, and admission stays open.

L2's class `out` is not the whole of `R-FAIL-8`'s out class. Every other row that table classes out
keeps the outcome the table states. An optional step that failed or never started lets the work
proceed (`R-PROV-2`). A maker that ran its first command and then failed stays the work's failure.

**A provider's usage limit.** A dispatch its provider stopped at a usage limit (`R-FAIL-9`) is in
none of the classes above. Its answer passes through the layers in this order:

1. **L0 recognises it.** The provider adapter reads the standard output L1 captured, and only the
   lines its CLI writes as its own events. It never reads the text an agent wrote inside one. It
   answers that a usage limit refused the dispatch, with the reset time where the CLI gave one, or
   it answers nothing. Where the output holds more than one usage status, the last one governs.
2. **L1 carries it.** L1 asks the adapter about a role's dispatch that exited non-zero within its
   time, and about no other. It puts the provider and the adapter's answer on the dispatch's
   result, beside the exit code. An output the adapter cannot read is one it answers nothing for,
   and never fails the dispatch.
3. **L2 answers it.** L3 hands L2 the result unread as each role's dispatch settles: a maker's, a
   judge's, or that of the role an escalation goes to. It does so once L1 has removed the
   dispatch's scratch directory, because `R-WORK-78` puts that removal before Rigger acts on the
   outcome, and before L2 reads the forge to settle the dispatch. No failed read of the forge hides
   a limit, the label read before the removal among them, and no failed removal does. L2 answers
   `hold` at the first such dispatch. That answer names the card, the dispatch, the provider, and
   the reset time or that it is not known.
4. **L3 closes admission.** It follows that `hold` as it follows any other, links the hold's closer
   and calls L2's notice function. The closer's reason and the status issue say what L2's answer
   names, and never that two attempts failed. A limit met while admission is closed links a closer
   of its own, unless its card already holds one under that claim.
5. **The settle goes on.** L2 then settles the dispatch as it settles any other, with one
   exception. For a judge that left no verdict L2 can read, L2 records no `judge.failed`, and the
   card stays where it is (`R-LOOP-50`).

Rigger reads what an agent's CLI wrote in a dispatch for two things: a usage limit, and the calls
the CLI refused ("What a maker that delivered nothing left"). A usage-limit message the adapter does not recognise changes nothing, and its dispatch is answered as
any other non-zero exit. The reset time, or its absence, decides when admission reopens, as
"Admission after a usage limit" sets out. No layer reads anything else of the dispatch for it.

The memories L3 keeps of cards and actions are unchanged, so a maker a limit stopped is still
bound by `R-LOOP-19` in the invocation that ran it.

What would reverse this placement: a provider whose CLI reports a limit somewhere other than its
standard output, or an adapter's answer that closed admission where no limit had been reached. What
would reverse the removal coming first: cards claimed between a limited dispatch's end and the close
of admission, often enough to matter.

**Admission after a usage limit.** No timer reopens admission. At each trigger the engine reads the
time from the clock it is handed, and `admission.mjs` answers from the closers and that time which
limits have reset and whether a trial is due. A limit with a reset time has reset once that time has
passed. For each provider whose closers give no reset time, the wait is an hour, doubled for each of
those closers a trial's dispatch met after an earlier one of them, and never more than 24 hours.
It runs from the latest of those closers. The earliest of them never doubles the wait. Where the
owner's close of the status issue removed the closers before it, the limit it records is the
provider's first since the owner reopened admission (`R-SCHED-181`). A trial's refusal adds no
comment to the status issue only where it doubles the wait and gives no reset time
(`R-SCHED-176`, `R-SCHED-177`).
Where every closer is a limit's, a trial is due once every reset time given has passed and
each such wait has run. The record holds the wait, so it outlives the invocation, and no workflow,
Schedule or activity holds it.

1. At a trigger, before it reads admission to claim, L3 removes each limit's closer that has reset,
   recording `admission.open` raised by the reset. Where admission is then open, L3 has L2 close the
   status issue through the notice function, in the order the hold's notices take, and only where
   no closer left names that issue.
2. Where a trial is due, `take` admits one card: the first in pull order whose answer dispatches a
   role, under N and any claim limit. Its `pull` event carries `trial`. The engine's admission handle
   holds the trial in memory, and `take` admits no other card while it is held.
3. A dispatch on a limited provider that started and exited within its time answers for that
   provider, in the settle that hands L2 the outcome for a limit: `limited` on v0's loop,
   `limitHeld` on the card workflow, each in the engine's process over that one handle. A limit
   closes admission again, and where the trial's card dispatched it, the handle marks its closer a
   trial's. No limit has L3 remove that provider's closers, which ends its wait, and reopen
   admission where no closer is left, as step 1 does. The trial ends at its card's first such
   dispatch.
4. A trial whose claim is released before such a dispatch ends with no answer, and the next trigger
   may admit another. A trial ends with the engine that holds it. One engine works a repository
   (`D11`), so no other process holds one.

What would reverse the reading at a trigger: a requirement that a run with no clock trigger wait
for a reset. The wait would then be L3's, and never a workflow timer. What would reverse holding the
trial in memory: a second engine on one repository, or trials lost at restarts shown to cost the
owner. The trial would then be a file in `.rigger/admission/`.

An environment failure retries the card once, with three exceptions:

- a dispatch of the role an escalation goes to that never started, which L3 retries alone as set
  out below;
- a judge's dispatch that never started for a cause `R-FAIL-8`'s table classes host, for which L3
  dispatches that judge again alone, as set out below;
- a judge L2 withholds, for which L2 answers neither `again` nor `hold`. `R-FAIL-8`'s table sets
  that judge's outcome, in its rows for a judge's directory and a judge's scratch directory not made.

Where the second attempt fails the same way as the first, as `R-FAIL-8`'s table counts it, L2
answers `hold` in place of `stop`, and L3 closes admission. L3
hands L2 the first attempt's failure unread, as it hands the attempt number, so the count needs no
memory and is never persisted. For a judge's dispatch that never started for a host cause, the
second attempt is that judge's next dispatch, as set out below.

L3 keeps direct set-aside card memory for one invocation. The existing table gives its cases, and no others. A card set aside under that table is excluded before any no-clock action identity is considered. In particular, a merge remains set aside whatever it answered, but for a conflict in a run with no clock trigger, as do the table's stopped cards and failed writes. There, a card is not set aside where its merge ended with no failure, and either L2 moved it to Coding for a conflict or answered `continue` at the lane's re-read. It needs its maker, and the next pull answers it (`R-CONFLICT-1`). A new action identity does not clear a direct set-aside. In a no-clock run, the owner's answer to the card's escalation does ("Cards this run set aside"). The next invocation starts without either kind of memory.

| Case | Why |
|---|---|
| stopped after two attempts that failed in different ways | no hold fires, and without the memory the next pull attempts the card again at once |
| stopped at one attempt for a derived branch name git refuses, or for a worktree root that is not an absolute path | no hold fires, and without the memory the next pull attempts the card again at once, which `R-FAIL-8` rules out |
| stopped after a judge's two dispatches that never started for different host causes | no hold fires, and without the memory the next pull dispatches that judge again at once, where `R-FAIL-8`'s table has the card stop |
| judges L2 withheld for an environment failure, among them a judge whose scratch directory was not made | the memory is how L3 meets the rows of `R-FAIL-8`'s table for a judge's directory not made and a judge's scratch directory not made |
| an escalation, except where a clock trigger keeps `run` up and a role has handled the card for one of `R-ESCALATE-37`'s two causes | a read of the board may not show the label yet, so without the memory the next pull could escalate or dispatch the card again. In the exception no label is coming, and that run may stay up for days, so its next pull answers the card |
| a move, return or escalation whose write the forge refused | it bounds retries of a refused write, since a released claim fires the next trigger (C22) |
| a merge, whatever it answered, but for the conflict above | a merge the lane refused, because the head moved, checks were pending or mergeability was unknown, would be pulled again at once and poll the forge. The lane has already waited for a gate that was behind (`R-SCHED-171`), so one still refusing needs a person or a later invocation |
| a continuing attempt that did not settle | L2 moved nothing, so the next pull would read the same head and markers, answer `continue` again, and dispatch the maker again at once |
| a closed-card removal followed by a refusal | the refusal leaves the removal conditions unchanged, so the next pull would remove the same directories again at once |
| while a clock trigger keeps `run` up, a maker whose dispatch L2's settle reads, where all of these hold: | L2's settle answers `set-aside`; without the memory the next pull dispatches the maker again at once, which `R-LOOP-19` rules out |
| — the maker ran; | |
| — it exited non-zero; | |
| — the card is not escalated; | |
| — the forge holds nothing of the card's line of work: no branch of it, and no open or merged pull request from it. | |
| while a clock trigger keeps `run` up, a maker whose dispatch L2's settle reads, where all of these hold: | L2 cannot say whether `R-LOOP-19` applies, so without the memory the next pull could dispatch the maker again. Its settle rejects naming the read |
| — the maker was not continuing; | |
| — it exited non-zero; | |
| — a read its settle made failed; | |
| — no read showed the line of work's branch or an open or merged pull request from it. | |
| stopped a second time because its line of work moved or was deleted since L2 read it, counting from the invocation's start or from the end of the card's last skip | the forge's answer and `git`'s still disagree, so without the memory each pull reads and stops it again at once |

In a no-clock `run`, L3 also remembers identities of maker starts from the beginning, continuing maker actions, individual judge dispatches, and closed-card removals with a following maker. This identity rule covers only those actions. `move`, `return`, `escalate`, `merge`, and other removal answers keep their existing handling and exclusions. L2 supplies each identity from the facts selecting its answer; L3 does not reconstruct forge facts. For a removal with a following maker, L2 names the closed pull requests by number and head in stable order and includes the following maker action in its identity. A new closed pull request or changed head therefore gives a different removal identity.

L3 remembers a removal identity after its claim start succeeds and before L1 begins removal, even if the following maker never starts.

L3 remembers a maker or judge identity when its dispatch starts. An unstarted dispatch retains its existing under-claim retry, except for a terminal recording refusal.

In a no-clock run, a terminal recording refusal defers the affected selected maker or individual judge identity until the next invocation. This includes a refusal during that action's preparation or provisioning. L3 retains the identity as deferred, without claiming the dispatch started.

L3 omits that deferred identity before later pull order, without claim, refusal or queue position. For a judge panel, it omits only the affected identities, preserving L2's order for the others.

A successful claim start still permits the normal freed-slot pull after its work settles. Recording refusal neither consumes a host-failure attempt nor closes admission. Every admitted later start must record its own event before acting.

Existing direct set-asides and maker bars still take precedence. A changed identity remains eligible unless another existing exclusion applies. The next invocation starts without deferred identities.

An identical remembered action is omitted before pull order, without claim or refusal. For a mixed judge answer, L3 offers only unmatched judge identities, in L2's order. Other L2 actions remain eligible unless direct set-aside memory or the maker bar below excludes them.

After a non-zero maker exit, L2 reads both the card's line and its open, merged and closed pull requests. It answers **absent** only when both reads succeeded and the forge holds nothing of the card's line of work: no branch of it, and no open or merged pull request from it. It answers **present** when either read establishes a branch, or an open or merged pull request. Otherwise it answers **unreadable**, without claiming absence. L3 bars every later maker for that card in this invocation, including `continue` and `remove.following`, when L2 answered absent under `R-LOOP-19`. It also defers later maker work on unreadable facts, without asserting that `R-LOOP-19` applies. In a run with no clock trigger declared, `R-WORK-59` defers an eligible removal in either case.

Where a hold's closer could not be saved, L3 pulls no card for the rest of the invocation, and
claims it already holds finish. The command exits non-zero, naming the failure. Without a lock, only
a file-system error leaves a hold unsaved.

A card stopped after two attempts that failed the same way needs no memory, because the hold closes
admission. A card's first stop because its line of work moved or was deleted since L2 read it needs
no memory either, because `R-FAIL-8` has the next pull read the forge again. The count starts with
the invocation and again when the card's skip ends, and a second such stop is remembered, as the
table above says. A card sent to a role falls under that table's row for an
escalation, and a refused routing comment under its row for a refused write. So where a role has
handled a card, the next invocation answers it, but for the exception that row gives. The exception
leaves out an escalation a maker raised, because `R-LOOP-19` may bar that card's maker.

An attempt at a card runs in this order, under the card's one claim and slot:

1. L3 has L1 make the workspace the attempt runs in.
2. L3 dispatches each provisioning step L2 selected, one at a time, in that workspace.
3. L3 dispatches the maker once L2 finds that no required step failed. Once a maker continuing the
   card's work exits 0, L3 has L1 read the tip of the card's line of work in the workspace.
4. L3 dispatches every agent judge L2 names, at once, once L2 finds the maker's work delivered.
   It first has L1 empty the workspace, where the maker's settle has moved the card to Review ("A
   directory Rigger has finished with").

   In `src/workflow/judges.mjs`, L2 measures each judge's prompt as the adapter receives it on
   standard input, dispatch id included. L3 mints that id, and L2 fills it before measuring.
   L2 builds the evidence with the changed paths in place of the changed lines for `R-EVIDENCE-7`.
   L2 computes the evidence digest from the evidence it hands the judge; L1 delivers it unread.
   Where the prompt with paths evidence still exceeds its provider's prompt limit, L2 withholds
   that judge and answers a loop-raised `ambiguous` escalation naming the judge and the limit.

   For each judge, L3 first has L1 make the judge's directory, and dispatches the card's
   selected steps there. L1 makes the judge's scratch directory after the judge's directory, and
   before L3 dispatches that judge. Where the file system gave no answer for it, or none in time,
   L1 reports that the judge's command did not start, naming that directory as what was missing.
   L3 hands L2 that report unread, and L2 withholds the judge.

   Once an agent judge's dispatch that started settles, L3 has L2 read the card's markers again
   under the same claim. L3 hands L2 L1's report of how the dispatch ended unread.
   L2 decides whether it failed under `R-LOOP-50`, at the head and acceptance digest it was
   dispatched for. Where L2 read its verdict there and the settle did not fail, L3 has L1 empty the
   judge's directory.

   Where L2 instead routes an escalation from the maker's settle to a role, L3 dispatches that role in
   the judges' place, first having L1 make the role's escalation directory. Where L2 routes a judge's
   two failures to a role, L3 does the same once every judge it dispatched has settled.

A card L3 pulls from Review starts at step 4.

The role an escalation goes to runs no provisioning steps, and L2 answers its provider from the
one function that answers every role's. `src/workflow/escalation.mjs` composes its instruction
from the card's number, title and acceptance, the escalation's reason, and the pull request and its
head, where they exist. Where the loop raised the escalation, the instruction says that Rigger gave
the reason, names no acceptance item, and adds what `R-ESCALATE-38`, `R-LOOP-52` and `R-LOOP-53`
list. The routing comment does the same, with the home directory left out of any path. The instruction also says that only the card's author changes an acceptance. It
hands the role no marker, so the role can change the bar as the author, but never rules on a
verdict. While the role works, `R-ESCALATE-23` sets the card's column and label.

L3 adds no directory to that role's reach for the maker's workspace. The role reads the maker's
commits by their ids from its own directory, a checkout of the same repository. Whether it can read a
file the maker never committed is up to its provider: Claude Code refuses a path outside the role's
reach, and Codex's sandbox confines writes alone. A grant would let the role edit the maker's work as
well as read it. What would reverse this: roles failing to settle such cards for want of those files.

A role that exits 0 with no note under its dispatch id has handled the card. What follows turns on
the pull request and on what the forge holds of the card's line of work:

- **A judge that failed twice.** The card is in Review already, so L2 moves nothing. The next pull
  dispatches the judges owed a verdict at the pull request's head and the card's acceptance.
- **An open pull request, for any other escalation.** The card moves to Review, and its judges rule
  against the revised acceptance.
- **No pull request, and nothing of the line of work on the forge.** The card stays in Coding, and
  the maker's next attempt starts from the beginning.
- **No pull request, but the maker pushed its line of work.** The card stays in Coding.
  `R-WORK-55` refuses the next attempt's start from the beginning, and `R-ESCALATE-12` sends the
  card to the owner.

Three other ends of the role's dispatch escalate the card. L2 answers each with raiser `loop`, so
`R-ESCALATE-15` sends it to the owner:

- **A note under the role's dispatch id** (`R-ESCALATE-24`). L2 keeps the note's category.
- **A non-zero exit** (`R-ESCALATE-25`). L2 answers it as `ambiguous`.
- **Issue comments Rigger cannot read, whatever the exit.** They may hold a note
  (`R-ESCALATE-24`), so L2 answers `ambiguous`, giving the exit code and the failed read. A read that
  failed because its event was refused stops the settle instead (`R-RECORD-9`).

While L2 reads a continuing attempt's pull request at a head other than the tip L1 read, L3 has L2
read it again under the same claim and slot, until the bound `R-WORK-58` sets has passed. Every wait for the forge to show a write runs this way:
L3 owns the pause, the clock and the bound, and L2 owns what each read shows.

Where a continuing maker exits 0 at the head L2 gave it, L2 compares the pull request's body with the
one the forge held when the maker started. L2 reads that earlier body where it composes the maker,
and L3 hands its digest back unread at the settle, beside the head. The comparison lies within one
settle, so it needs no memory.

- **The same body.** L2 answers a loop-raised `ambiguous` escalation in place of the move to Review
  (`R-LOOP-32`).
- **Another body, for the first time at this head and acceptance.** L2 records `review.described`,
  posts the set-aside comment on the pull request, and then moves the card to Review (`R-LOOP-33`).
  Every judge is then owed a marker, by the rule under "Markers".
- **Another body again.** L2 answers a loop-raised `ambiguous` escalation and posts no set-aside
  comment (`R-LOOP-40`).

The set-aside comment's first line names the card, the pull request, the head, the acceptance digest,
each judge of the card's kind, and the maker's dispatch id. `src/workflow/marker.mjs` composes and
reads it. It is a comment because the gate reads the forge and never the event record, and because a
restart reads it again. An owner's marker on a card whose kind names no owner judge is not set aside,
and is answered as "The gate" says (`R-LOOP-51`).

L2 finds an earlier such maker by the `review.described` events and the set-aside comments at the
same head and acceptance digest, each naming its maker's dispatch. It therefore counts a maker whose
comment the forge refused, and through the events one whose pull request the card has since replaced.
Where it finds none, it does not read the issue's timeline. After an owner's answer, L2 counts one
only where the event record holds that maker's `dispatch.end` after the first `escalation.answers` naming the answer.

Where L2 cannot read the body, the comments, the event record or a timeline it needs, or the forge
refuses the set-aside comment or does not show it yet, L3 has L2 try again under the wait `R-WORK-58`
bounds. L2 compares the bodies no more once it has recorded `review.described` for that maker. L2 moves the card only once a read
shows the comment. It posts no second comment while the forge has taken one and does not show it. A
post that failed may still have landed, since L0 does not say. So after one L2 only reads, and posts
once more at the settle's last read, where that read shows no comment. One settle therefore posts at
most two. Where that wait runs out, the card stays in Coding, and L2 names what failed.

Where the comment or the move still did not land, a later run finishes them before it dispatches any
maker. The run whose settle ran out that wait has set the card aside, and takes it again only where an
owner's answer or a person's move of the card ends that skip. L2 reads the Coding card's newest
`review.described` from the events L3 hands it unread. The work is unfinished where none of these
follows that event: a dispatch of the card's maker or of a judge of it, a `review.escalate`, or any
`transition`. After the event, Rigger moves the card otherwise only once a person has moved it by hand,
and the verdicts it then acts on stand.
An unfinished escalation comes before it. A pull request at another head than the event names is
answered as any other.

L2 answers unfinished work with a move to Review. Where the pull request does not show the comment, L2
posts it, reads the comments once, and moves the card only where that read shows it. It makes that
read after a post the forge refused too. Otherwise the move fails, the card stays in Coding, and L3
sets it aside. So one run posts one such comment while it skips the card.

An owner's marker can be all that asked for a maker, and a stop or a failed read can leave its card in
Coding. So L2 hears the owner's marker in Coding too (`R-LOOP-51`). One ruling needs revision, or a
fault that `R-ESCALATE-34` answers so, continues the card's maker, whatever stopped the last one. It
does so where every agent judge is sound, or where one needs revision, and the maker is then given
each such ruling. Any other owner's marker starts no maker there. No card merges from Coding.

L2 compares the bodies exactly as the forge answers them. It does not ask who changed the body, since
`R-LOOP-33` turns on the body alone.

Where a maker that started a card's work from the beginning exits 0 and L2 reads no open pull request from its line of work, L2 answers a loop-raised `ambiguous` escalation in place of leaving the card in Coding. `R-LOOP-21` to `R-LOOP-24` require it, and `R-ESCALATE-37` gives its destination. L3 hands L2 the tip L1 read of the workspace, and the workspace's path, unread. The answer lies within one settle, so it needs no memory.

**What a maker that delivered nothing left.** That escalation also says what the maker left unsaved
(`R-LOOP-52`) and what its provider refused it (`R-LOOP-53`). Each layer has one part:

1. **L0 reads the refusals.** The provider adapter reads the lines its CLI writes as its own events,
   and never the text an agent wrote inside one. It answers a count for each tool and each command
   name `R-LOOP-53` lets the escalation give, and, for tools and for commands apart, one count for
   the names it withholds. Nothing else of a refused call leaves the adapter.
2. **L1 carries them, and counts the workspace.** L1 asks the adapter about a role's dispatch that
   exited 0 within its time. An answer it cannot get fails no dispatch, and the result says so. Once a
   maker that started from the beginning exits 0, L1 counts the uncommitted files and the unpushed
   commits. Where git gives no count, L1 answers a fixed reason, with none of git's words.
3. **L3 hands both to L2 unread.**
4. **L2 writes one line for each,** and records both on the `review.escalate` event, so a retry
   repeats them.

What would reverse the filter's place in L0: a rule that needs more of a refused call than its name.

L1's directory-removal operation lives in `src/execution/workspace.mjs`. L2 selects it, and L3 invokes it under the card's claim. It serves both `R-WORK-35` and `R-WORK-56`. L3 also invokes it with no answer of L2's, for a card whose issue is closed (`R-WORK-85`; "A closed card's directories"). The emptying of one directory under `R-WORK-80` lives beside it ("A directory Rigger has finished with").

Once L2 reads a card's pull request as merged, whoever merged it, L3 has L1 remove the card's
directories: its workspace, each of its roles' judge and escalation directories, and each of its
scratch directories (`R-WORK-35`). L2 moves the card to Done once no removal failed. A directory the replace rule
refuses is left and named, and does not hold the move back. Where a removal failed, the card stays
where it is, and the next pull that reads it removes again.

For a card satisfying `R-WORK-56` and `R-WORK-37` to `R-WORK-40`, L2 answers removal carrying the action it would otherwise answer. L2 chooses that following action before L3 acts. Its qualifying forge-refusal escalation carries `raiser: 'loop'`. L3 treats removal as pullable work and follows this order:

1. L3 claims the card and records the claim's start without moving the card to Coding.
2. L3 invokes L1's removal and retains its remaining paths, failures and unrecorded events for its caller.
3. L3 performs L2's following action under the same claim, even where the removal failed or its event could not be recorded.
4. L3 releases the claim once the following action ends, and reports the retained removal failures with that action's outcome.

When `R-WORK-59` defers removal, L3 takes no claim and performs neither removal nor its following action. Every admitted removal retains the four-step order above, including the following action after a removal failure.

A following attempt moves the card to Coding only after removal, through L2's existing claim operation. Its own start and event boundaries still apply. A sink that continues refusing records therefore prevents the following action's unrecordable start; the removal failure alone does not.

L2 preserves an ordinary refusal's reason and precedence. It converts only the qualifying forge refusal into an ambiguous escalation; it does not convert a form, tier or provider refusal. L3 applies the following action's existing retry exclusions as well as the removal row above.

L3 rechecks claim availability after asynchronous reads and holds one claim through removal and the following action. The decision uses the facts L2 read. Reopening after that read follows `R-WORK-56`'s table; L3 creates no restoration or persisted cleanup state.

L3 hands L2 each outcome unread, and L2 answers the next action. A provisioning step is a
dispatch, so L1 records its group as it records any dispatch's. L2 classifies six failures as
the environment's:

- a workspace L1 could not make, because git or the file system gave no answer, or none in time,
  or a continuing workspace whose fetch failed or timed out (`R-WORK-25`);
- a required step that never started;
- a required step that exited non-zero or ran past its time;
- a maker whose dispatch never started, whether its scratch directory was made or was not made
  because the file system gave no answer, or none in time;
- a dispatch of the role an escalation goes to that never started;
- a judge's dispatch that never started for a cause `R-FAIL-8`'s table classes host.

A directory L1 refused under `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32`, and a
continuing workspace `R-WORK-25` refuses for a failure `R-FAIL-8`'s table classes card-local, is
never one of them. L1 reports it as a refusal, and L2 escalates the card, never answering `again`
or `hold`.
A workspace L1 could not make for a derived branch name git refuses, or for a worktree root that is
not an absolute path, is never one of them either: L2 classes it `out`.
L2 escalates a role's escalation directory refused under `R-WORK-32` with raiser `loop`, as
`ambiguous`, so `R-ESCALATE-15` sends it to the owner. That refusal is never retried: the fifth
failure's one retry, set out next, covers only a dispatch that never started.

The fifth environment failure never answers `hold`, and never closes admission
(`R-ESCALATE-26`). L3 retries it once by dispatching the role alone, under the same routing
comment, and never attempts the card again for it. Where the role's dispatch fails to start a
second time, L2 escalates the card with raiser `loop`, as `ambiguous`, so `R-ESCALATE-15` sends
it to the owner.

The sixth environment failure never attempts the card again, and never dispatches the maker. L3
retries it once, under the same claim and slot, by running step 4 above for that judge alone, with
no other judge. L3 hands L2 the first dispatch's report unread with the second's outcome, as it
hands an attempt's. L2 counts that second dispatch as the card's second attempt under `R-FAIL-8`. Each
judge's pair is its own, so another judge of the card failing the same way never completes it. L2
answers that judge's next dispatch for the card thus:

| That judge's next dispatch | L2's answer |
|---|---|
| never starts the same way, as `R-FAIL-8`'s table counts it | `hold` in place of `stop`, and L3 closes admission |
| never starts, for another cause that table classes host | `stop`, and admission stays open, as that table has it; L3 keeps the card out of later pulls |
| meets its directory refused under `R-WORK-20`, or its scratch directory refused under `R-WORK-26` | L2 escalates the card under `R-ESCALATE-12`, never answering `hold`, as that table has it |
| meets its directory not made | that failure's own row of `R-FAIL-8`'s table governs: L2 withholds the judge, and the first failure counts for nothing |
| meets its scratch directory not made | that failure's own row of `R-FAIL-8`'s table governs: L2 withholds the judge, and the first failure counts for nothing |
| meets a required step in its `head` that failed or never started | that failure's own row of `R-FAIL-8`'s table governs: L2 withholds the judge, and the first failure counts for nothing |
| starts | the first failure counts for nothing, and L2 answers the dispatch's result as any judge's |

A judge's directory or scratch directory not made, on its first dispatch or its next, keeps the
outcome `R-FAIL-8`'s table states. So does a judge's dispatch that table classes out. L2 answers
neither by a retry of that judge.

L3 keeps the first failure to start under `R-FAIL-8` in the one call that dispatched the judge,
under the card's claim, and nowhere else. It is not in L3's memory of cards it does not pull
again, and not in `.rigger/`. That failure to start does not survive the invocation.
A Rigger that stops between those two dispatches loses the count, as between a maker's two
attempts. The next invocation's failure to start that judge is then a first failure.
A failure under `R-LOOP-50` survives in the event record (`R-STATE-4`). L2 records each as
`judge.failed`, under the dispatch's id, with the fields "Telemetry" names. Where the read after
that dispatch finds both a failure and that judge's readable verdict, L2 records `judge.failed`
before the verdict's `marker.read`.

At that settle, L3 reads the event record and hands L2 the card's events unread. L2 counts that
judge's `judge.failed` events at the dispatched head and acceptance digest, in record order,
after both of these:

- the card's latest `review.escalate`, whether a maker or the loop raised it;
- that judge's latest `marker.read` at that head and digest.

Two such failures answer a loop-raised `ambiguous` escalation naming the judge and both dispatch
ids. `R-ESCALATE-37` gives its destination. A hand-added escalation label records no `review.escalate`, so it does not restart the count.
Where the record cannot be read, L2 still records the failure and answers no escalation.
The verb names the failed read.

Two observations would reverse this placement:

- A `judge.failed` would show forge read lag if a later `marker.read` names a readable verdict for
  the same dispatch id, head and digest. That verdict must have been posted before the settle
  read that found no readable verdict.
  A timeout with a verdict readable at settle does not show lag. L2's determination would move
  to the next pull's read.
- A whole-record read at each judge failure costing a measurable share of a run would require
  ruling again on how L2 obtains the failures.

L2 decides whether the card is attempted again, and L3 attempts it under the same claim.

L0's workspace adapter runs every git operation it makes on one repository one at a time. It
retries, a bounded number of times, a fetch that another process's fetch beat to the
remote-tracking ref, and records each retry. This is not L3's repo lane, which orders merges. An
agent's own git commands in its workspace are outside the queue. The adapter's git calls run no hook from
the repository's hook directory, which is `core.hooksPath`, or `.git/hooks` where that is unset. Each
worktree it makes keeps the repository's own hook settings, so a commit or a push made there runs
its hooks.

A process still in the command's group when the direct child exits is terminated by L0, and recorded
by name and command line where a read before the kill found it; it never changes the exit code. For
a command that is not a dispatch, a process that leaves its group is outside this containment. For a
dispatch, L0's tracker below ends such a process. L0 never stops a process group to contain
it. It reads which processes the group holds, kills the group whole, then kills and reads it again until no member is left alive, with three exceptions:

- Where it cannot read the table, it sends the kill on every look until a bound passes, then records the kill of the group and why, and settles without knowing the group is empty.
- Where a member is one L0 may not signal, or outlives the kill for a second, longer bound, L0 records it by name and command line as a process it could not end, and settles. L1 keeps it as a sign.
- Past exit cleanup's budget, L0 kills the group once and settles, as "Supervising `run`" says.

A process the kill ended that no read before it found is recorded as the kill of the
group, as when L0 cannot read the table, wherever a later read finds it. L0 records only what its
reads of the table show, for a group as for a directory. Before the kill, reads of a group that list
none of its processes while signal 0 still reaches it show nothing. So does a census read that
leaves out the leader while signal 0 still reaches the leader's pid. For either, L0 records the kill
of the group, as for a read that fails. After the kill, a read shows what it lists, because a killed
process still answers signal 0 while it exits. A process that no read finds, while the reads show
the group, is recorded nowhere. One that joined the group after the last read before the kill, and
that a parent outside the group reaped at once, is such a process, and the code records that case
under `D16` rule 3.

`<userinfo>` stands in place of an address's user information in each command line L0 records, and in
each failure of a git call that its workspace adapter or its push side reports. That information is
what stands between `://` and the last `@` before the next `/` or blank. L1 applies the same rule to
each entry it reads from its record. L0 never tells one recorded process from another by its command
line.

A dispatch runs in a directory Rigger made for it, which no other dispatch uses while it runs. A
card's maker and its provisioning steps run one at a time in the card's workspace. Each judge runs
in a directory of its own, `judges/<topic>/<role>` under the worktree root, which L1 makes fresh
before L3 dispatches that judge. The role an escalation goes to runs in an escalation directory
of its own, `escalations/<topic>/<role>` under the worktree root. L1 makes it fresh before L3
dispatches that role, under `R-WORK-32`'s replace rule. Each role's dispatch also has a scratch
directory of its own, `scratch/<topic>/<digits>` under the worktree root and outside every worktree.
The digits are the first eight hex digits of the dispatch's id, after its `d-`. L1 makes it new for
that dispatch, and removes it once the dispatch ends ("A dispatch's scratch directory"). Its
provider adapter keeps there what its CLI writes that belongs in no worktree.
After L0 kills a dispatch's group, it also kills every process of Rigger's
own user whose working directory is the dispatch's directory, or its scratch directory where it has
one, or lies under either. L0 records each as it records a survivor. Where such a process is one L0
may not signal, or outlives that kill for the longer bound above, L0 records it by name and command
line as a process it could not end, and waits on it no further. Where L0 cannot read which processes
work in one of them, it records that directory and why in their place, and waits on them no further.
L1 hands L0 each of them and records it in the dispatch's entry. A later start does the same for
each only where the directory at its path is still the one recorded. Where it is not, or L0 cannot
tell, the start sweeps nothing there and records why. Past exit cleanup's budget, L0 leaves this sweep to the next start ("Supervising `run`"). A command that is not a dispatch has no such
directory and no tracked set, and its group remains its whole containment.

L0's process adapter also tracks each dispatch's descendants, as `R-STATE-29` requires. It tracks
them from the step that creates the dispatch's group until the dispatch's containment settles. It
tracks none for a command that is not a dispatch. The tracker works by reads of the whole process
table:

- **The period.** L0 reads the whole table once a period, and one read serves every dispatch then
  running. The period is 1 s (M8-U98). A judgment, whose premise is the architect's measurement on
  #1293: 20 whole-table reads on macOS 27.2.1, over 726 processes, took a median 16.2 ms and at
  most 18.1 ms.
- **What would reverse the period.** A measured read taking a tenth of the period or more on a
  supported host would lengthen it. A recorded escape that a read within a shorter period would
  have shown would shorten it.
- **The first read.** The first read serving a dispatch begins within one period after the step
  that creates its group. Where L0 is tracking no other dispatch then, it reads at once.
- **No overlap.** L0 gives up each read at `READ_TIMEOUT`. A read that outlasts the period does
  not overlap the next: the next read begins only once it has settled.
- **A failed read.** A read that fails, times out or cannot be parsed leaves every tracked set
  unchanged. A process already tracked so stays tracked and is ended with its dispatch. The failed
  read fails no dispatch.
- **What settles a failed read.** A later read of the whole table that succeeds while the dispatch's
  command still runs settles the failure (`R-STATE-58`). A read in exit cleanup settles none.

A dispatch's tracked set is each process outside the dispatch's group whose parent is in the group
or is tracked. L0 closes the set within one read, so a chain of descendants that one read shows is
tracked whole. L0 takes each process's start time from the read that adds it. The set only grows
while the dispatch runs.

L0 identifies a tracked process by its pid and start time. Before ending a tracked process, L0
stops it and reads its start time again while it is stopped. Where that start time no longer
matches, L0 resumes the process and drops it from the set, because its pid now names another
process.

L0 holds each tracked set in memory while its dispatch runs. L0 hands L1 each process it adds, and
L1 rewrites the dispatch's entry to name it. Where a rewrite fails, the process stays tracked in
L0's memory, so Rigger's own exit still ends it. L1 reads an entry with no tracked-set field as an
empty set. L1 refuses a record whose tracked process has no start time, or a pid that is not an
integer greater than 1, as a record it cannot read (`R-STATE-11`).

At a dispatch's ending, whichever ending it is, L0 contains it in this order:

1. L0 takes a final read of the whole table. Where it fails, L0 waits for one more, except in exit
   cleanup. That one is the next whole-table read to end that began after this ending did, whichever
   dispatch it was taken for. L0 takes one itself only where none is in flight or queued. No later
   read adds to the dispatch's set, because step 3 ends the parents that show a descendant.
2. L0 ends the tracked set through the directory sweep's loop. The loop confirms each process by
   its start time in place of the directory listing.
3. L0 kills the group, as above.
4. L0 sweeps the dispatch's directories, as above.

L0 records each tracked process it ends under the dispatch and its card, as it records a survivor.
It names each by the name and command line a read of that pid gives. Where a tracked process is one
L0 may not signal, or outlives the kill for the longer bound above, L0 records it as not ended
(`R-STATE-19`). At the ending of a dispatch during which a tracker read failed, L0 records the
dispatch and why. That record is a sign unless a later read settled the failure. Once the command has
returned, a final read that succeeds, the first or the second, settles it where the ending leaves no
other sign. An ending that exit cleanup takes over settles nothing, whatever its final read showed.
At an ending or a later start, a tracked process no read lists is already
ended, and L0 records nothing for it.

Past exit cleanup's budget, L0 kills the group bare, and L1 keeps the entry with its tracked set
for the next start ("Supervising `run`"). A later start ends each recorded tracked process whose
identity L0 confirms, whether or not L0 confirms the recorded group. It confirms by the stop and
start-time read above. Where a recorded tracked pid's start time no longer matches, or L0 cannot
read it, the start leaves that process alive and records it as not ended. A start time that no
longer matches shows the process gone, so L1 keeps no sign of it. One L0 cannot read leaves L1
unable to tell, so L1 keeps it under the entry's `unended`.

The tracker misses three kinds of descendant, which `R-STATE-29`'s table puts out of scope:

- a process no read showed while its parent was in the dispatch's group or tracked, an immediate
  double fork's grandchild among them;
- a process that started after the last read before L0 ended the dispatch's group;
- a process a dead engine never recorded.

A judge's directory holds two worktrees, each at a detached commit. `main` holds the main line as
the forge held it when L1 made the directory, and the judge's agent CLI runs there. `head` holds
the head of the card's pull request, and L3 dispatches the card's provisioning steps there.
A role's escalation directory holds `main`, and the role's agent CLI runs there, as a judge's does.
It holds `head` only where the card has an open pull request.

L1 removes a judge's leftovers from the judge's directory (`R-WORK-67`). The operation lives beside
L1's directory-removal operation in `src/execution/workspace.mjs`, and it runs in this order:

1. **The listing.** Once the card's steps in `head` have run, and before the judge's command
   starts, L1 lists every path in the directory, at any depth, outside `main` and `head`. It
   records each path's device and inode, and the directory's own real path, device and inode.
2. **The leftovers.** Once L0 has settled the dispatch, L1 lists the directory again the same way.
   A leftover is a path the first listing did not hold, or held with another device or another
   inode. A leftover nested inside a directory the first listing held is still a leftover. L1 reads
   nothing inside `main` or `head`, and removes nothing there.
3. **The removal.** L1 removes each leftover without following a symbolic link, with these
   exceptions:
   - L1 removes no git checkout and no worktree it did not create through L0's workspace adapter.
     In a judge's directory, that adapter creates only `main` and `head`. So L1 keeps every other
     checkout or worktree, and every directory holding one.
   - Any worktree L1 removes, it removes through L0's workspace adapter, so its registration goes
     with it.
   - L1 removes nothing where the directory at its path is no longer the one the first listing
     recorded.
4. **The names.** L1 records the dispatch's end after the removal. The end names each leftover
   L1 did not remove, with its card, its role and why. L3 hands those names to the verb, which
   prints each with its card and role, so Rigger's output and the event record both carry it.
5. **The outcome.** L3 hands L2 the dispatch's outcome only after that end.

Removing a plain leftover depends on nothing but the two listings. The escalation directory gets no
such removal.

What would reverse this: checkouts a judge's dispatch made, kept and named often enough that a
person's cleanup costs more than evidence Rigger records of what each dispatch created.

Where a process that left its group holds the command's output open once the group is empty, L0 stops
reading after a bound it sets and records that it did. A dispatch's containment settles once L0
has ended each process it must end, or recorded it as not ended, or recorded a group, directory or
the dispatch in place of processes it could not read. Past exit cleanup's budget, it settles once
L0 has sent the group its kill.

L0's process adapter reaches the operating system through one host. No other module under `src/`
starts a process, sends a signal, or reads the process table. The host gives the adapter a clock
and the identity of a path. It also tells the adapter that its own process is ending,
by its exit or by a signal the exit cleanup handles.
Code outside the process adapter may read a path's identity, or the
time, directly. The adapter decides everything else from the host's answers: what it reads,
what it kills, in what order, what it records, and when it stops waiting. Rigger runs on the
host the operating system gives it, and `D29` holds how Rigger's own tests stand in for it.
The host is no extension point, because no consumer declares one.

The host clock supplies five callable methods. L3 keeps its independent `{ now, pause }` clock.

| Method | Contract |
|---|---|
| `now()` | Returns time in milliseconds for the adapter's elapsed-time decisions. |
| `elapsed()` | Returns whole milliseconds since a fixed point, which setting the host's clock does not move. On macOS it counts the time the host sleeps, and on Linux it does not. The process adapter does not use it. |
| `pause(delay, value, options)` | Resolves with `value` after `delay` milliseconds. It accepts Node's timer-promise options, including an abort signal and `ref`. |
| `schedule(done, delay)` | Schedules `done` once after `delay` milliseconds and returns its cancellation handle. It never invokes `done` before returning. The handle may expose `unref()`. |
| `cancel(handle)` | Prevents the handle's pending callback from running. Repeated cancellation, and cancellation after firing, have no effect. |

The real host retains Node's timer behavior. The process adapter requires the other four methods
before `runCommand`, `killRecordedGroup` or `containNow` performs a host operation.
It rejects an absent clock or a non-callable required method with a `TypeError` naming the clock
or method. A supplied host's clock supplies every adapter deadline and cancellation.
The adapter never substitutes the real host's clock for a supplied clock.

Where the adapter named a folder, L1 lists it before the command starts. Once L0 has settled, where
the command ran, L1 removes each path under that folder that the listing did not hold, and follows
no symbolic link. L1 removes nothing there in any of these cases:

- the folder exists when L1 lists it, and L1 cannot read it;
- the folder is absent when L1 lists it, and L1 cannot read the directory it would lie in;
- the folder existed when L1 listed it, and at the removal the folder at its path is not the one
  listed, by real path, device and inode;
- the folder was absent when L1 listed it, and at the removal the directory it lies in is not the
  one listed, by real path, device and inode.

A folder absent when L1 lists it is a listing L1 made, not one it could not make. Every path such a
folder holds at the removal is one the session added. L1 removes nothing outside that folder. The
dispatch's end names each path the session added under that folder that L1 left, and why. Where L1
did not run that removal at all, the end names why. A removal that ran and left no path the session
added, whether it removed some paths or none, leaves that part of the end empty. The end names no
path that was in the folder when L1 listed it.

L1 then records the dispatch's end, after any removal under the folder. It records one end for
every dispatch whose start it recorded, and a command that never started is included. Each end
carries the exit code or why the command did not start. An end recorded as Rigger exits may
instead say why the command's exit code could not be read. An end recorded as Rigger exits follows
no removal. L3 frees a card's slot only once L1 has handed back the
outcome of every dispatch made under the card's claim.

While L5's sink refuses an event, L3 starts no work. This document calls that the halt. A start
is one of four: a pull, which claims a card; a dispatch; a merge; or a clock trigger's firing. L3 records a
firing's start before L2 opens its card or L3 runs its job, and "How a clock trigger fires" gives
its steps. L3 records each other start before it acts outside Rigger on it, in this order:

1. For a pull, L3 takes the card's claim in memory, synchronously.
2. L3 appends the start's event to the sink. Recording a start follows the claim, and the append
   is synchronous, so no await falls between a pull and its claim.
3. Only after the sink accepts that event does L3 act outside Rigger. It hands a pulled card to
   L2 for the claim move, a dispatch to L1, and a merge to L2.

A start whose event the sink refuses is not made. L3 releases any claim step 1 took, starts
nothing, and reports the refusal to its caller. L3 also passes on to its own caller every
refused event that L2 reports to it, and absorbs none.

The halt keeps no state, so it adds nothing to `.rigger/`. Every later start tries its own event
first, and the halt lifts at the first start whose event the sink accepts. Lifting it needs
neither the owner nor any action outside Rigger.

The halt is not the admission hold. It neither closes admission nor reopens it, and `R-SCHED-174`
names what does. The halt stops starts alone. L3 still hands L2 the outcome of every dispatch
already running, as running cards finish under a closed admission (`R-SCHED-3`).

### Signs of an earlier dispatch's process

`R-STATE-31`, `R-STATE-33` to `R-STATE-35`, `R-STATE-37` to `R-STATE-39`, and `R-STATE-57` to
`R-STATE-59` have Rigger start no dispatch while a sign of an earlier dispatch's
process stands. This section places where L1 keeps each sign, the one point that refuses a
dispatch, the layer that ends the run, and what a start does. Its subject is a dispatch's
processes alone. A command that is not a dispatch passes no L1 `dispatch`, so a process of one
that L0 could not end is no sign, and L0 still records it (`R-STATE-19`).

A dispatch with a process L0 could not end settles with that process recorded as not ended. One
with a group, directory or the dispatch recorded in place of processes L0 could not read settles
too. Neither settle fails the dispatch, and L1 keeps what each recorded as a sign.

**Where each sign is kept.** L1 keeps every sign, each kind in one place:

| Sign | Where L1 keeps it |
|---|---|
| a process L0 could not end (`R-STATE-31`) | the dispatch's entry in the record, under `unended`: its pid, its start time where a read gave one, its name and its command line |
| a group, directory or dispatch recorded in place of processes L0 could not read (`R-STATE-58`) | the dispatch's entry, under `unread`: which of the three it is, what L0 needs to tell it from a later one at the same id or path, and why the read failed |
| a record L1 cannot read (`R-STATE-33`) | the record itself |
| a write of the record that failed while Rigger runs, and left out a process it would have named (`R-STATE-34`) | L1's memory, in `src/execution/groups.mjs`, the one module that writes the record |
| a write of the record that did not complete (`R-STATE-34`) | the record's temporary file, which the write left beside the record |

The record holds the signs of every dispatch Rigger ran in that state directory, so each engine
stops on its own record's signs alone.

**When a sign's record goes.** L1 removes a sign's record on these conditions alone:

- a process under `unended`, or one a failed write left out: once a read shows it gone, as
  "Showing a process gone" below sets out;
- a group, directory or dispatch under `unread`: once a later read of it succeeds, and shows none
  of its processes alive or shows it is not the one recorded;
- the record's temporary file: once a start has read it, and has written the record keeping each
  sign its reap left of what the file named, as "At a start" below sets out;
- a record L1 cannot read: never. L1 neither rewrites nor removes it, and the owner repairs or
  removes it, as under `R-STATE-11`.

An entry goes only once its containment settled whole and it holds neither `unended` nor
`unread`. Nothing else removes a sign's
record. The dispatch's settle, its group becoming empty, Rigger's own exit and a kill or record
event the sink refused are no such condition.

A sign's record survives Rigger's own exit, past exit cleanup's budget included. At that exit, L1
writes each process a failed write left out into its dispatch's entry under `unended`, unless L0
has shown it gone. Past the budget, that entry stays unmarked, so the next start still owes it its
whole cleanup. A write that fails then leaves the record's temporary file, which the next start
reads. Exit cleanup also writes the sign to standard error, as `R-STATE-37` names it. Where that
write leaves no temporary file either, no record of the sign survives. That case is out of scope,
as `### R-STATE-57 — Signs Rigger stops on` puts it (M8-U110 on #1293).

**The one point that refuses a dispatch.** Every dispatch passes L1's `dispatch`, in
`src/execution/run.mjs`, before its command starts, whatever its role or card. There L1 reads the
record and its own memory, and refuses to start the command while a sign stands. It reports to its
caller that the command did not start, naming each sign. It records the dispatch's end, as for
every start it recorded. A record it cannot read at that read is a sign, never a failure of the
dispatch's environment.

L1 makes that read in the same synchronous step in which L0 spawns the command. L1 makes no await
between the read and its hand-over to L0's process adapter, and the adapter makes none before its
spawn. No other step runs between them, so no sign can arise between the point and the command's
start. A dispatch whose start L3 recorded before a sign arose, and whose command had not started,
therefore reaches the point after the sign, and its command does not start. A change that adds an
await between them moves the read after it.

**The layer that ends the run.** L3 ends a run on a sign (`R-STATE-59`). L1 hands it each sign two
ways:

- on the outcome of every dispatch, naming each sign standing when it settled, whether its command
  ran, never started, or had an event the sink refused;
- in `take`'s synchronous claim, where L3 asks L1 for the signs that stand, as it lists admission
  there.

Once L3 holds a sign, it claims no card and starts no dispatch. Where L2 answers a claim L3 holds
with a dispatch, L3 starts none and releases that claim. Each dispatch whose command had started
runs to its own end, whatever its role or card, and L3 hands L2 its outcome as any. A board move, an escalation
note or a merge for a card already claimed goes on. L3 ends the run once no dispatch it started
still runs, whether or not a clock trigger is declared.

L3 then records `sign.stopped` ("L3's stop on a sign") and hands the verb each sign unread. L3 is
the layer that writes each sign to the verb's output, through the verb, as it hands every outcome.
The verb prints each sign in the form `R-STATE-37` gives for its kind, and exits non-zero. Where
the sink refuses `sign.stopped`, the verb also names that refusal.

The stop is neither the halt nor the admission hold. It closes no admission, writes no closer, and
keeps no state beyond the record. A later start looks again.

**Attempts.** L3 hands L2 no outcome of a dispatch a sign kept from starting. L2 therefore counts
no attempt for it, and it counts toward no hold under `R-FAIL-8` (`R-STATE-39`). A judge's dispatch
a sign kept from starting is no judge failure under `R-LOOP-50`, and L2 records no `judge.failed`
for it. So it counts toward no escalation under `R-LOOP-26`, which L2 counts from those events. The
next pull answers the card from its facts, as for any card.

**At a start.** L3 has L1 reap the record before L3 records or reads anything, whatever ended the
previous run (`R-STATE-35`). The reap runs in this order:

1. L1 reads the record, then the record's temporary file where a write left one. Where it cannot
   read either, it ends nothing and writes nothing, and goes to step 7 naming the file
   (`R-STATE-11`, `R-STATE-33`).
2. L1 adds each group, directory and process the temporary file names, and the record does not, to
   the entries it acts on. No step removes the temporary file but step 6's write.
3. For each entry not marked `settled`, L0 acts as above, whether or not it holds a sign: it kills
   the confirmed group, ends the tracked processes and sweeps the directories.
4. For each entry, L0 tries again to end each process under `unended` that it confirms, by pid and
   start time, is still the one recorded. For an entry marked `settled`, that and step 5 are all
   the start owes it.
5. For each group, directory or dispatch under `unread` that is still the one recorded, L0 reads it.
   It ends each process the read shows alive there.
6. L1 writes the record. It keeps each sign whose condition under `R-STATE-31`, `R-STATE-58` or
   `R-STATE-34` does not yet hold, and each sign the reap left. It marks `settled` each entry kept
   for its signs whose step 3 settled whole. That write's rename replaces the temporary file.
7. Where a sign still stands, the start starts no work. L3 records `sign.stopped`, and the verb
   names each sign and exits non-zero.

L1 marks an entry `settled` only once its dispatch's containment settled whole: its tracked set
ended, its group killed and its directories swept, at the dispatch's ending or at a start's step 3.
An entry kept past exit cleanup's budget, or left by a kill outright, is not marked. So a sign never
stands in for cleanup an entry still owes (`R-STATE-28`; "Supervising `run`"). A start that finds a temporary file naming a process the record
does not therefore starts no work until that process is shown gone. A reap whose write in step 6
fails stops the start, as a kill that fails does.

**Showing a process gone.** L0's process adapter is the one module that shows a process gone
(`R-STATE-38`). It shows one gone only by a read of the whole process table that succeeds, and
lists no process at its pid that is still the one recorded, by its start time. A process the read
lists as exited and not yet reaped by its parent is gone. A read that fails or times out shows
nothing, and so does a signal's answer. A read that lists no process at the pid shows it gone,
whether or not a start time was recorded. Where the read lists a live process at the pid, and no
start time was recorded or the read gives none, L0 cannot tell, and the sign stands.

**Whether the CLI's own process descends from a dispatch.** `R-GATE-76` has `setup-gate` refuse
in each case `### R-GATE-76 — The dispatch descendants setup-gate refuses` marks in scope. L1 answers
it, in `src/execution/run.mjs`, from two tests. The verb asks before it reads or writes anything,
and refuses where either holds:

1. **The variable.** At the one point above, `dispatch` sets `RIGGER_DISPATCH` in the environment
   of every dispatch's command, holding the dispatch's id. A process inherits its parent's
   environment, so a descendant carries it after its parent exits, in whatever group or directory
   it runs. One function in the module answers whether an environment holds a dispatch's mark, as
   that heading defines one.
2. **The record.** The verb's process, or one of its live ancestors, is in a dispatch's group or
   tracked set that a record of process groups names, in an entry marked `settled` or not. L1 reads
   that from one whole-table read L0's process adapter makes, walking the parent of each process
   from the verb's own. It reads the record in the state directory of each working tree git lists
   for the repository the verb runs in. Every workspace L1 makes is a linked worktree of the
   repository the engine works, so the engine's record is among them.

The variable covers a descendant whose ancestors have exited. The record covers one whose environment
was replaced, where it places that process or a live ancestor of it. The first row of
`### R-STATE-29 — A dispatch's descendants` puts in scope a descendant a read showed. The tracker
adds such a process to its dispatch's tracked set, so the record names it once L1 has written it,
whatever its environment. One module writes the variable and reads both, so the tests cannot drift
from what L1 records.

A descendant whose environment was replaced, and that the record places neither itself nor through a
live ancestor, escapes both tests. `### R-GATE-76 — The dispatch descendants setup-gate refuses`
marks each such case out of scope.

The dispatched agent can write the settings through `gh` regardless (`R-GATE-76`).

That each provider's CLI passes the variable to the commands its agent runs is an assumption. A
command run through either shipped adapter that does not see it falsifies the assumption. The
record still covers that agent's commands while they run in a recorded group or tracked set.

**What would reverse each choice:**

- **L1's `dispatch` as the one point:** a path that starts a dispatch's command without passing it.
- **L1's memory for a failed write:** a requirement that such a sign survive a kill outright, which
  would need a second file written before the record.
- **L3 keeping the outcome from L2:** a requirement that a card's work go on in the same run after
  a sign, which would have L2 answer the refusal.
- **An entry marked `settled` reaped for its signs alone:** a process found working in a settled
  dispatch's directory at a later start that no sign named.
- **The variable and the record as the answer to descent:** a run of `setup-gate` by a descendant
  of a dispatch, in a case `### R-GATE-76 — The dispatch descendants setup-gate refuses` marks in
  scope, that the verb did not refuse.

### A dispatch's scratch directory

This section places where each scratch directory lies, what removes it once its dispatch ends
(`R-WORK-78`), and what becomes of one it retains (`R-WORK-87`). L1's part lives in
`src/execution/workspace.mjs`.

**The path.** L1 makes each dispatch of a role a scratch directory at `scratch/<topic>/<digits>`. The
digits are the first eight hex digits of the dispatch's id, after its `d-`.

L1 makes the directory in one step that fails where anything is at the path, so no two dispatches
hold one path at the same time. Where something is there, L1 takes one more digit of the id, and
another, passing over each hyphen, until nothing is. So the directory holds nothing an earlier
dispatch left, and nothing an earlier one left is at its path to refuse it (`R-WORK-45`). At a path
that dispatches shared, a checkout `R-WORK-78` retains would be at the next dispatch's path, and
`R-WORK-26` would refuse that dispatch.

A later dispatch can take a path only once the directory an earlier one had there is gone. The event
of the make carries the path, the role and the whole dispatch id. So the newest make at a path names
the dispatch whose directory is there now, where the device and inode it carries match. That id
leads to the dispatch's entry in L1's record of process groups, and to its events. The entry holds
the directory's path too. The path therefore adds nothing to what `.rigger/` holds.

The name is short because the Codex adapter puts `TMPDIR` in the directory, as `tmp`, and an
operating system limits the length of a Unix socket's path. Measured on macOS on 2026-12-25, Python
bound a socket at 103 bytes and was refused at 104. The path to `tmp` is 22 bytes longer than the
worktree root's real path and the topic together, whatever the role is called. The name leaves the
role out for the same reason, and L1 reads the role from the event of the make.

The name is flat because of what may lie at `scratch/<topic>/<role>`, a path that names no dispatch.
A directory there is a leftover from before `R-WORK-78` was met. L1 makes no dispatch's directory at
that path or under it, and leaves what is there for a person, except where `R-WORK-35`, `R-WORK-56`
or `R-WORK-85` removes the card's directories. Where it is a git checkout, a directory under it would
lie in a checkout, and `R-WORK-26` would refuse the dispatch. A sibling of it is not refused.

What would reverse the short name: a provider adapter that no longer puts `TMPDIR` under the scratch
directory, or a dispatch's directory that a person could not trace to its role from the event record.

**The removal.** L1 removes a dispatch's scratch directory, and L3 invokes that at one point, for
every role and never for a step. That point is after the role's dispatch has settled, resolved or
rejected, and L0's containment with it, and before L3 hands L2 the outcome. L3 has L1 keep the
dispatch's output at the same point. One call there covers a command that ran, and one that never
started after its scratch directory was made. L1 hands L3 the directory's path whether or not the
dispatch then starts, since the name alone does not give it. Where Rigger exits or is killed before
the removal, nothing is removed then, and the directory goes with the card's (`R-WORK-87`).

**The removal yields the event loop.** On the Temporal path, every dispatch running in the engine's
process heartbeats from one event loop (`D40` rule 6). So L1 makes each walk of the directory, and
its deletion, as asynchronous file-system calls, never as one synchronous call whose cost grows with
what the directory holds. The same holds where L1 removes a card's scratch directories with its
other directories. While L1 removes a directory, it marks it in the engine's process, and every
other removal in that process passes over a marked directory. A make cannot take its path
meanwhile, because the directory stays there until the deletion's last step.

**The removal has a deadline.** On the Temporal path, L3 hands the removal the time its dispatch
activity has left before its start-to-close timeout, less a margin. The read of the card's labels,
each call to git and the deletion end by then. L1 retains and names what it
has not removed by then, as a removal that gets no answer in time (`R-WORK-78`). L3 then hands L2
the outcome. v0's loop hands no deadline.

What would reverse the mark: other work in the engine's process shown to reach a directory while L1
removes it. L1 would then move the directory aside in one step before the walk.

**A sign.** Where a standing sign names the directory, its dispatch, or that dispatch's process or
group, L1 retains the directory. It goes with the card's directories (`R-WORK-87`).

**The escalation label.** L2 answers whether the card carries the label, and L1 reads no label.

Once a role's dispatch has settled, and before L1 removes its scratch directory, L3 has L2 read the
card's labels again under the claim. Where that read shows the escalation label, L1 retains the
directory (`R-WORK-78`). Where the read fails, the latest read of the card's labels that succeeded
stands, whether L2 made it at the card's pull or since then under the claim. L1 retains the directory
where that read showed the label, and removes it where it did not. The pull's read showed no such
label, since `R-ESCALATE-10` dispatches nothing for a card carrying one. L3 holds what the latest
read showed for the claim alone, and hands it to L2 unread. A failed read is recorded, and changes
nothing else about the outcome.

What would reverse it: a scratch directory removed after a failed read, from a card that carried the
label by then, that a person needed.

**A checkout under the directory.** L1 takes a git checkout as the dispatch's, whoever put it there,
and removes it with the directory, only where all of these hold (`R-WORK-78`):

- the event of the directory's make names the dispatch, and L1 made the directory new for it;
- it is still that directory, by real path, device and inode;
- the dispatch's containment settled, and no sign names the directory;
- the checkout's git directory lies inside the scratch directory, or the checkout is a worktree of
  the repository Rigger works.

L1 records the directory's real path, device and inode in the event of its make, under the dispatch's
id. The removal as the dispatch ends reads the identity from that event. Where L1 cannot read that
event, it does not take the checkout as the dispatch's.

Where only a sign stops it, "A sign" above says what follows. L1 changes nothing in any other
checkout, retains the scratch directory holding it, and leaves both for a person.

These conditions do not show who made a checkout. Rigger gives the path to that dispatch and to
nothing else, so the directory is treated as the dispatch's alone. What would reverse it: a checkout
removed this way that a person needed.

**What is retained.** L1 tries no retained leftover again before the card's next dispatch. L1's
directory-removal operation takes it with the card's other directories, for `R-WORK-35`, `R-WORK-56`
or `R-WORK-85`. It removes a scratch directory only where `R-WORK-26` lets Rigger replace it, so one
holding a git checkout is left for a person, whichever dispatch made the checkout. The operation
reads no label.

A leftover takes no later dispatch's path ("The path"), so an open card's costs only its space. What
would reverse this: leftovers of open cards often enough to fill a disk, which would bring back a
retry before the card's next dispatch.

**What `doctor` names.** `rigger doctor` names the retained directories (`R-WORK-49`) from the code
of two layers. L1 lists the directories. L2 answers which row of `R-WORK-86` retains one, because
only L2 has the facts for that, such as the card's column.

### A directory Rigger has finished with

Rigger makes a judge's directory and a card's workspace fresh at each use and reuses neither, so each
only takes space once its work has ended. This section places their early emptying (`R-WORK-80`).
Escalation directories and scratch directories are outside it.

**Emptying.** L1 deletes everything in each worktree of the directory but its `.git`, and asks git for
no removal. What is left takes almost no space, and is still a worktree of the repository, on its
branch or its detached commit. The replace rule that serves its path passes it as it passed the full
one (`R-WORK-13`, `R-WORK-20`). So the next attempt or judging replaces it, and `R-WORK-35`,
`R-WORK-56` and `R-WORK-85` remove it, whether the emptying ended, failed partway or was cut short.

Git's own removal cannot give that. Where it cannot delete the directory, it still drops the
registration, and every later attempt then refuses what is left.

**When.** L2 answers that a directory is finished with. L3 then has L1 empty it, under the card's
claim, and waits for L1's answer:

- **A judge's directory**, as that judge settles, where its settle read its verdict at the head and
  acceptance digest it was dispatched for, and did not fail. How the dispatch ended plays no part.
  L3 does not wait for the panel's other judges.
- **The card's workspace**, once L2's settle of the maker has moved the card to Review and answered,
  and before L3 has L1 make any judge's directory. The two then never hold a build each at the same
  time. L2's answer carries the pull request's head it read for that move. No other move to Review
  carries one, so none empties a workspace.

**What keeps it whole.** L1 empties a directory only where it has shown that nothing below holds. A
check it cannot make, or whose answer it cannot trust, keeps the directory as it is.

- The latest read of the card's labels under the claim showed the escalation label, or failed. It is
  the read "A dispatch's scratch directory" describes, and L3 makes no other for this. Of reads made
  at once, the latest is the last begun of those that have ended.
- An unsettled entry in L1's record of process groups, or a standing sign, names a directory that is
  this one or lies in it.
- The replace rule that serves its path refuses it, or a worktree in it is locked. A leftover
  `R-WORK-67` keeps, and a tree the judge changed, are refused so.
- Its own path, or that of a worktree in it, is a symbolic link. A link higher up the path keeps
  nothing.
- The `.git` at a worktree's root is not an ordinary file. Were it a link into the worktree, deleting
  the rest would break the registration. In a judge's directory, the check that L1 made the tree
  (`R-WORK-67`) already refuses it.
- Git warned at any read this check makes, those that identify the directory included.
- It is a workspace that may hold another repository, or that holds work the pull request lacks.

A failed label read keeps this directory, though it leaves a scratch directory to the last read that
succeeded. A workspace holds the card's own work, and keeping one costs only its space until the next
use. What would reverse it: failed reads keeping directories often enough to fill a disk.

**Another repository.** Git's status and its list of untracked files leave out some of what another
repository holds, and still exit 0. Measured with git on macOS on 2026-12-26, they left out:

- a new file in the folder of a submodule never checked out;
- a change in a submodule whose `.git` was gone;
- everything under any path named `.git`.

So L1 vouches for no second repository, and asks git nothing about one. It keeps the workspace whole
where either of these holds:

- the workspace's index records a submodule, which L0's workspace adapter reads;
- anything below the workspace's root is named `.git`, whatever the case of its letters. L1 looks in
  every directory, an ignored one too, and follows no link. A directory it cannot read keeps the
  workspace.

A repository with submodules therefore keeps each card's finished workspace, build included. What
would reverse it: a consumer whose submodules, or whose build's own checkouts, keep workspaces often
enough to fill a disk.

L0 reads the index first, and asks for no status where it records a submodule, because git's status
starts a command inside each one. Status told to ignore submodules would also leave out one removed
from the index.

**Work the pull request lacks.** L1 asks L0's workspace adapter for three more reads. L0 answers every
read of an emptying's check only where git exits 0 and writes nothing to standard error, because git
reports a directory it could not open there alone, and still exits 0.

1. **The tip** of the card's branch, checked out there, must be the head L2's answer carries.
2. **The changes** git's status lists to tracked files must be none. L0 sets, for this read, the
   settings its code names, whatever the repository gives them.
3. **The untracked files** must be none. L0 has git leave out only what the repository's own
   `.gitignore` files match. A person's own ignore rules, and those in the repository's
   `info/exclude`, hide nothing from this read.

An untracked file under the directory its provider adapter gives the agent CLI for temporary files
does not count. The Claude Code adapter puts that directory in a maker's workspace, as
`.claude-tmp`, so counting it would keep most workspaces. The adapter names the path, and L1 names
no CLI's.

What would reverse either exclusion: a file deleted under it that a person needed.

**What git does not show.** These reads are the measure of work outside another repository, so a change
they do not list is deleted, whatever hid it. Three examples were measured on macOS on 2026-12-26:

- an edit git was told to hide, whether by a person or by `core.ignoreStat`;
- an edit a clean filter hides, where the file's size stays the same;
- a new file whose name differs from a tracked one's in case alone, on a volume that tells the two
  apart, under `core.ignoreCase=true`.

The list is not complete. L1 compares no file with the commit itself, and L0 leaves `core.ignoreCase`
as the repository has it. Set to false on a Mac, it would list a `Build/` that `build/` ignores there,
and keep that project's workspace on every card. What would reverse the measure: a change deleted this
way that a person needed.

**How L1 empties.** L1 spares the `.git` at a worktree's root by its name, so a hard link to that file
goes with the rest. L1 makes a directory it may not write to writable as it comes to it. It follows no
symbolic link it finds, to delete or to change a mode, and deletes nothing on another volume. It uses
asynchronous calls, so the engine is not paused, and makes no git call while it deletes, so L0's one
git queue stays free for other cards.

L1 checks what each path is, then acts on the path. Node offers no call that deletes inside a directory
it holds open, so a directory another process swaps for a link between the two can lead L1 outside.
Rigger accepts that limit. It empties a directory only once its own dispatches' processes there have
ended, and it looks for no other's. What another process adds once the checks have begun may go with
the rest, a repository among it. What would reverse the limit: a file outside a worktree deleted this
way.

L1 keeps a worktree's `.git` and not what a path in it leads through. Git writes a path there with no
symbolic link in it, measured with git 2.54.0 on macOS on 2026-12-27. An edited one may lead through
a link in the workspace. Emptying deletes that link, and the replace rule then refuses what is left.
Rigger accepts that limit. What would reverse it: a tool in use that writes such a path.

L1 answers within two minutes of L3's request. The wait in L0's git queue, the reads and the emptying
all count. Past that bound L1 starts no further delete. The bound is a judgment. Its premise is two
measurements on 2026-12-26:

- On one Mac, 60,000 files holding 10 GB took 4 to 7 seconds to empty, and 200,000 small ones 14 to
  16, with no pause of the event loop above 2 milliseconds.
- On Linux, in a container in a virtual machine, 60,000 files holding 983 MB took 4.2 seconds, with a
  longest pause of 18.5 milliseconds.

Linux outside a virtual machine is unmeasured.

**What follows.** L1 records `workspace.emptied`, or `workspace.left` with the path and why, and
answers L3 without rejecting. Where nothing is at the path, it records nothing. L3 hands what was left
to the verb, which prints each with its card. No answer reaches L2, so none changes a verdict, a
column or the next action. Where the sink refuses one of these events, the verb says what went
unrecorded, and the next event Rigger must record meets `R-RECORD-9` as any does.

On Temporal, the card workflow goes on after a workspace removal activity asked for here that failed
or timed out, as it does after L1's answer. A cancel still ends the run. The activity's start-to-close
timeout is longer than L1's bound, so one that times out starts no further delete.

Nothing tries again. A directory left here, or left by a Rigger stopped or killed before the
emptying ended, stays until its next use replaces it or the card's directories are removed
(`R-WORK-35`, `R-WORK-56`, `R-WORK-85`). What would reverse that: directories left this way often
enough to fill a disk.

### A closed card's directories

A person's merge, or a person's close, can take a card out of the columns Rigger works before Rigger
reads it, and no next action then removes the card's directories. This section places the look that
finds them (`R-WORK-85`).

**When.** L3 looks at each drain, once it has recorded the drain trigger and before L5 pushes. L3
holds no claim then, so no dispatch of this engine's runs. That matters because parts of L1's removal
are synchronous, and would hold up a running dispatch's output and time limits. The run waits for the
look to end. A `run` that ends at the drain looks at every start that finds nothing to pull. One that a
clock trigger keeps up looks as each idle period begins.

A board that never drained would never be looked at. One host's event record from 2026-12-24 to
2026-12-29 held 289 drains. One gap between two was 32.7 hours, and no other was above 9.4. What
would reverse the drain as the one moment: a host whose disk fills between two drains. A look beside
a running dispatch would first need a removal with no synchronous part.

**Which cards.** L1 lists the cards the topic names a directory for, under the worktree root and
under its `judges`, `escalations` and `scratch`. So the look finds what any earlier run left,
whichever version made it. L3 reads each one's issue by its number, through the read it follows a
hold's closer with, just before it has L1 act on that card. Only a closed issue goes on. An open
one, an issue the forge does not hold and a failed read each leave the card as it is. An open card
workflow is work in flight. So where one of the listed cards has one, or L3 cannot tell whether it
has, the look removes nothing and waits for a later drain.

L2 has no part. The look takes no next action, moves no card and writes nothing to the forge. So it
leaves `D27` rule 1 as it stands, and reads neither the card's labels nor its column.

**What keeps them.** L1 asks these in order, and keeps all of the card's directories at the first that
holds. A check it cannot make keeps them too.

1. An unsettled entry in L1's record of process groups, or a standing sign, names the card or one of
   the directories.
2. A process of Rigger's own user works in one of them, whoever started it. L0 answers from one census
   of working directories. A file that a process working elsewhere holds open is not looked for.
3. The event record does not show that Rigger made the workspace. The newest `workspace.made` or
   `workspace.removed` for its real path must be a `workspace.made`, and the workspace's own `.git`
   file must be no younger than that event.
4. The workspace may hold another repository, as "Another repository" above says. A directory a
   provider adapter gives its CLI for temporary files is passed over.
5. The workspace holds a change to a tracked file that is still there, or an untracked file, by the
   reads "Work the pull request lacks" describes. A tracked file that is missing is not one, since
   emptying leaves a workspace so. Neither is a file in an adapter's temporary directory, or the note
   an escalating maker writes.

L1 then runs the directory-removal operation, and its replace rules refuse what they refuse for
`R-WORK-35`. L1 answers each path left, with why, and L3 hands it to the verb, which prints it at each
look. No answer changes a card's work, and nothing is retried before the next look.

**Whose workspace.** The replace rule passes any worktree of the repository on the card's branch, so
it passes one a person made at the card's path. Check 3 is what keeps that one. Git writes the
`.git` file as it makes a worktree, and L1 records the make after that. So a worktree made there
since is younger than the event, even where no event shows that Rigger's own went. L1 takes one as
Rigger's only where its `.git` file's time was set back, or the host's clock was. Checks 2, 4 and 5
still hold for it, so what can go is a clean checkout and its ignored files. Rigger's own workspace
is kept, and named, where something rewrote its `.git` file later. What would reverse this: a
worktree removed that a person needed, which would put the identity in the event, as a scratch
directory's make has it.

**Commits.** Removing a workspace leaves the card's local branch, and every commit on it, in the
repository. L1 does not compare them with the forge or name them. A card merged by a squash has a
branch whose commits the forge's main line never holds, so that comparison would name every such card.
A commit made on a detached HEAD in a judge's or an escalation's directory goes with the directory, as
it does when Rigger replaces one (`R-WORK-20`, `R-WORK-32`).

**What goes without a word.** The untracked files read leaves out what the repository's `.gitignore`
files match, so L1 neither keeps nor names such a file. A local settings file or a database is one.
Emptying already treats them so (`R-WORK-80`).

**Known gaps.** The owner accepts five cases where the look does not do what `R-WORK-85` and this
section say (1542#8220220882). Nothing is built for them.

- **A worktree git cannot reach at that moment,** such as one on an unplugged drive or in a folder
  Rigger may not search. The directory-removal operation runs git's prune, which forgets that
  worktree. Its files stay. Its registration and what was staged there go.
- **A link at a closed card's path** that leads to another card's workspace, switched to the closed
  card's branch. L1 removes that workspace.
- **A lock a person placed with the reason `initializing`,** git's own word for an unfinished add. L1
  removes the worktree.
- **A tracked file gone, with a directory of only ignored files in its place.** L1 keeps the card's
  directories.
- **A parent directory L1 cannot list.** Nothing is removed at that drain, and Rigger says why.

What would reverse any one of them: a person meeting it.

### Redo on Temporal

From #2044's merge, each redo records its cause. L2 decides each redo from the board, as in v0, so a
redo after any cause below starts from what the board shows (`D1`).

| Cause | What produces it | What follows |
|---|---|---|
| `heartbeat` | The Service ended a dispatch and recorded the timeout type heartbeat. Its `run` exiting, its worker stopping or its host sleeping is only a reason the timeout passed | A judge's dispatch is first settled as below. Unless that set the card aside, the card workflow's next `decide` then answers from the board, and the dispatch is done again only where that answer still owes it. L1 ends any group of the earlier attempt still running before a redone dispatch starts |
| `failure` | A claim's run ended by a typed failure: a failed `decide`, write or merge, a dispatch the Service ended and recorded the timeout type start-to-close for, or the catch-all | A judge's dispatch so ended is first settled as below, before the claim ends. Unless that set the card aside, the engine then reads the board again, and claims the card only where the board still owes it work |
| `release` | A start's release check terminated the claim's run | The engine reads the board again and claims the card only where the board still owes it work; a merge terminated after its Done move is not claimed again |
| `cancel` | The owner cancelled or terminated the claim's run | The dispatch ends its group; the engine reads the board again and claims the card only where the board still owes it work |

**A judge's dispatch ended by a timeout.** A judge's dispatch the Service ends by either timeout is
settled exactly as v0 settles a judge's dispatch, through v0's whole judge-panel path:

- L1 awaits the group's exit after ending it, so the outcome keeps its exit code.
- A dead engine's group is reaped at a later start, and not settled.
- A dispatch that never started takes v0's path for an attempt it could not make.
- `settledJudge` settles each dispatch. Once every judge dispatched has settled, L2 makes its panel
  decision, then `remember` runs, then the escalation's write, in v0's loop order.

The Service's timeout type names only the redo cause. The rendered reason stays on the host, and the
activity that settles returns only a typed result from a closed set. The mechanism and its proof
land with #1602.

A dispatch other than a judge's takes its cause's path alone.

**A restart case.** #2044 settles it, with its restart proof:

- a side effect the card workflow scheduled but no worker started before the restart, which is
  checked against the board before it runs.

Until #2044 merges, `R-SCHED-2`, `R-STATE-1` and the `once` verb in `README.md` bind it
("The card workflow").

A host asleep past a dispatch's deadline ends that dispatch, and the timeout type the Service
records for it decides the cause, as "Redo on Temporal" gives (`D40` rule 7): heartbeat is a
`heartbeat` redo, and start-to-close is a `failure`. A judge's dispatch is settled first, by the
rule stated there. The sleep names no cause of its own. In v0 such a dispatch carried on after the
wake, so either is a change of behaviour. On waking, each such dispatch has L1 end its group first,
and the time asleep counts toward no cleanup bound ("When a worker loses the Service").

**The Service unreachable.** Where `run` cannot reach the Service, at its start or later, it stays
up. No claim can start while the Service is unreachable, so the claims held when the outage began
are those `run` holds at its first failed call to the Service. For each card it held no claim on
then, it reads nothing from the board, claims nothing and merges nothing. It records the refusal
once per outage naming the address, and tries the Service again at each of the run's intervals,
whether or not a clock trigger keeps `run` up. It reads the board again at the first try that
reaches the Service. Each bound on how soon Rigger acts on such a card starts again in full then.

A standing sign comes first. Where a sign under `R-STATE-57` stands, `run` does not stay up through
the outage: `R-STATE-59` and `R-STATE-37` govern the run instead, outage or not, and it ends as they
give ("Signs of an earlier dispatch's process").

A claim held when the outage began is outside that. Each of its activities in flight carries on:
the merge activity's reads of mergeability and the merge itself among them, under `R-SCHED-26`
and `R-SCHED-171`, with those rows' deadlines and thresholds measured at each read. What the claim's
workflow would schedule next waits for the Service. `once` claims nothing where it cannot reach the
Service, and exits non-zero naming the address. A dispatch whose worker cannot reach the Service runs
on until the heartbeat timeout passes with no confirmed contact, then ends its group ("When a worker
loses the Service"). The Service times it out once it returns, if the timeout has passed (#1599,
#2045).

A clock trigger reads the same boundary, from #1601's merge. While it is open, no firing begins,
and each occurrence that comes due counts as missed. At the try that closes it, the engine meets
those occurrences, delivered or not, and applies each trigger's catch-up policy to them. An
occurrence owed before the boundary opened fires after it closes. A firing that began before the boundary
opened runs to its end ("Clock triggers on Temporal", "The outage boundary").

## Telemetry

L5 stamps every event with a timestamp, run id, layer, and the card and dispatch it arose under. The
emitting layer supplies neither, which is how an L0 event carries a card id that L0 never knew. L3
allocates a dispatch's id as it starts the dispatch, and the start's event carries it. L1's record
of a dispatch's start names the workspace it runs in. For a role's dispatch it also names what L2
composed for it: the facts that identify the work, and a digest of the evidence, so two judges
handed the same evidence record the same digest. No two dispatches recorded in one state
directory share an id, because a later start records its kills under a dispatch of the run that died.

Each layer owns one event family and no layer writes another layer's events. L5 owns the sink, one
JSONL stream in the consumer's state directory, and the report. A verb opens the sink before its
first spawn, which may come before it knows the state directory. The sink holds what it is given
until the verb names that directory, and writes it there before anything later. A verb that ends
without naming one writes what the sink held to standard error, and writes nothing under its target.
The verb ends the sink on every path it returns through. On any other exit, L0's exit cleanup ends
the sink after its own kills, so those kills are among what the sink writes. Exit cleanup makes no
push ("Pushing the stream").

Six layers produce a signal set. L5 owns the sink rather than a signal, and L7 is a person. A signal
is derived, where an event is recorded. L3 records each dispatch's role and tier, and L5 derives
tier corrections from those records for L4's tier accuracy.

- **L0** substrate fault rate
- **L1** execution duration and survivor rate
- **L2** escalation rate and rounds per card
- **L3** throughput and utilization
- **L4** first-pass rate, rework, and tier accuracy
- **L6** proposal acceptance

The envelope and sink exist from the first dispatch. Each layer's family lands with the layer.

Once the verb has named the state directory, the sink appends each event synchronously; until then
it holds each one, and a held event is never refused. An append the sink refuses reaches the
emitting layer as a failure, and no layer drops it. Any layer that acted outside Rigger and then had
that action's event refused reports the refusal to its caller. The report names the action and the
card. The Failure model states what L3 does with a refusal.

### The envelope

The sink stamps six fields on every line, ahead of the emitting layer's own, and refuses an event
whose layer supplies one of them:

| Field | What it holds | Null or absent from the line |
|---|---|---|
| `ts` | When the layer emitted the event, read from the run's clock, as an ISO 8601 time in UTC. A held event keeps the time it was emitted | Never |
| `run` | The run id of the invocation that emitted the event | Never |
| `layer` | The layer that emitted the event, `L0` to `L6` | Never |
| `event` | The event's name, which the emitting layer gives it | Never |
| `card` | The issue number of the card the event arose under | Absent where the event arose under no card, as `run.start` does. Never null |
| `dispatch` | The id L3 allocated to the dispatch the event arose under | Absent where the layer named no dispatch. Null where the layer named none explicitly, as `review.escalate` outside a dispatch does, and as `marker.read` does for a marker that carries no dispatch id |

A derivation that groups by `card` or `dispatch` treats a null field and an absent one alike. Every
derivation below reads the stream in line order. Every append is synchronous, so line order is the
order of events within a run.

### A torn tail

An append that fails partway can leave bytes after the stream's last newline that no writer will
finish. A disk that fills during the append is one way. This section calls that state a torn tail,
and those bytes the fragment. Any torn tail, whatever tore it, is handled as this section sets out.

Two causes stand apart. Power loss is outside `R-RECORD-6` (M8-U2 Q7 a on #1293; #1298's row R10),
and this section places nothing for it. #1298's row R7 already claims that a writer killed outright
leaves no torn tail. A killed writer that did leave one would leave this section's state, and the
reader below would read it so.

**What a later reader finds.** After a torn tail, a reader of the stream finds:

- every event whose emit returned before the tear, except a held event in the two cases "A held
  event's write" names, which M8-U14 and M8-U15 on #1293 put out of scope;
- every event whose emit returns after it, from any writer, the writer whose write failed included.

The writer whose write failed can append again. Its exit cleanup records its own kills and ends the
sink ("Failure model"; "Telemetry"). Its next line, or another writer's, may land straight after the
fragment.

**The emit whose write failed.** The sink refuses it, and the refusal reaches the emitting layer as
a failure, as for every append the sink refuses. "Failure model" states what L3 does with it. Where
the write left a fragment, a later reader never finds that event, because the fragment is never
returned.

**A held event's write.** A held event's emit returned when the sink held it, and the sink writes
it only when the verb names the state directory ("Telemetry"). An event leaves the sink's hold only
once the append of its whole line returns. An append that wrote the whole line and still reported
an error leaves the event held, so its line is written twice; the fourth residual names that case.
Where a write at naming tears or fails, the naming fails,
and no emit is refused. The failure names every event still held, the torn one included, and reaches
the verb that named the directory. The sink keeps holding each of those events.

Every later append of that sink first appends what it still holds, in emit order, each as one whole
line. Whichever whole line lands first after the fragment, this sink's or another writer's, rule 3
below separates it from the fragment. Where one of those appends is refused, the emit that made it is refused too, and its own event is not written. A later
reader therefore finds each held event whose emit returned before the tear, once a later append of
its line returns. Until then the sink still holds it.

The sink's end appends what it still holds, as any later append does. Where that append is refused
too, the end writes what it still holds to standard error, as a sink never named does. M8-U14 on
#1293 rules that path outside `R-RECORD-6`, under M8-U2 Q7 a's exclusion of the standard-error path.

A process that ends without exit cleanup loses whatever its sink holds, whether or not a tear came
first. A kill outright is one such ending, and a fatal abort that runs no exit cleanup is another.
M8-U15 on #1293 puts that loss out of scope. These two cases are the only ones in which a held
event whose emit returned reaches no stream.

**No writer makes the call.** At one read, a fragment and another process's line still being
appended are the same bytes, so no writer tells them apart. None needs to, because no writer acts
on either. Every append the sink makes is one whole line, and the sink reads nothing before it. What
keeps a line still being appended whole is that no writer writes any byte but its own line's. No
writer, reader or push truncates, terminates or rewrites bytes another append made. #1298's Table I
tests in `test/event-sink.test.mjs` claim that two processes appending to one stream leave every
line whole, at 200 bytes and 1 MiB per line.

**The reader separates the fragment.** L5's reader, `readEvents` in `src/observation/sink.mjs`, is
the one code path that tells a fragment from an event. A line of the sink's form is one JSON object
and then a newline. It begins with the bytes `{"ts":"`, because the envelope's `ts` comes first. The
reader reads the stream line by line, under four rules:

1. The bytes after the last newline are not an event. The reader neither returns them nor refuses
   the stream for them. A fragment sits there until the next append, as does a line still being
   appended.
2. A newline-terminated line that is one event is returned.
3. A newline-terminated line that is not one event may hold fragments before a whole event. The
   reader looks for the leftmost offset past the line's start at which the bytes `{"ts":"` begin
   and from which the rest of the line is one event. Where it finds one, and the line itself begins
   with `{`, the reader returns that event. It neither returns nor refuses the bytes before that
   offset. Every line of the sink's form begins with `{`, and so does every fragment of one, however
   short.
4. Any other newline-terminated line that is not one event is refused, and the refusal names its
   line.

Rule 1 is E1's first rule, as M8-K7 item 1 on #1293 states it. Rules 3 and 4 replace E1's second
rule, which refuses every newline-terminated line that is not one event. Under that rule the first
append after a tear makes the reader refuse the stream, so every event is lost to it. Rule 3 passes
over only bytes that begin with `{` and that a whole event follows on the same line. A cut-short
append leaves exactly that, and rule 1 already passes over it while it is last. Damage of any other
form is still refused, as E1 refused it.

The separation rests on where a sink line begins, not on where a JSON parser can start. JSON admits
leading whitespace, so a fragment cut just after a space inside a string leaves a second offset that
parses. The reviewer's round-1 verdict on #1374 found that case. Rule 3 therefore looks only at
offsets where `{"ts":"` begins. `JSON.stringify` escapes every `"` inside a string, so those bytes
always begin a JSON object and never sit inside a string.

One or more cut-short lines followed by a whole line then leave one such offset from which the rest
parses: where the whole line starts. That this holds for every line `JSON.stringify` writes is a
judgment. The architect measured it on #1370's pull request with `node` v26.13.0. The measure used
894 cut-short prefixes of six lines, the reviewer's case among them:

- each prefix glued onto a whole line, 894 cases, in 13 of which a parser could also start earlier;
- every ordered pair of prefixes glued onto a whole line, 799,236 cases;
- 20,000 seeded triples of prefixes glued onto a whole line.

In every case, of the offsets where `{"ts":"` begins, the rest parsed from the whole line's start and
from no other.

**What becomes of the fragment.** Its bytes stay in the stream, byte for byte, and reach every
pushed copy that holds the line ending after them. `R-RECORD-5` reads: "Rigger never rewrites what
it already recorded." Keeping the fragment rewrites nothing. The recovery is a reading of bytes the
stream already holds, and the stream only grows.

**The pushed copy.** "The commit" keeps its rule: the copy holds the stream up to and including the
last newline. A fragment still after the last newline is outside the copy, as it is outside what the
local reader returns. Once a line ends after it, the copy holds that same line, and its reader
applies the same four rules. A reader of the pushed copy therefore finds the same events as a
reader of the local stream, read at the push's start, once the record has recovered.

**What it adds nowhere.** `.rigger/` holds the same things "Failure model" names, and the
recovery writes no other state. The sink's hold is memory in its own process, as it is before
naming. It adds no lock. It places no recovery machinery in L1, since the reader and the sink are L5's.

**What would reverse the placement.**

| What is found | What Rigger would change |
|---|---|
| A host on which a failed append leaves bytes that do not begin its line, such as zero-filled bytes | rule 4 refuses that line; the sink would frame each line with a separator a whole line cannot hold, as RFC 7464's record separator does |
| A line form other than one JSON object per line that begins with `{"ts":"` | the one offset rule 3 finds no longer exists; the placement is ruled again with that form |
| A host on which two appends to one stream interleave, against #1298's Table I | a line still being appended no longer stays whole, and no reading recovers it; the record needs a lock or a stream per writer, which "Failure model" forbids without a delta |

**The residuals.** The owner rules on each when M8-17 is filed:

1. A line holding a fragment is not one JSON value, so a tool that reads the stream as plain JSONL
   refuses it. `README.md`, "Telemetry", calls the stream "one JSONL event stream". The owner rules
   whether that promise covers outside tools, or whether this reader's rules define the stream.
2. No event records that a tear happened, and rule 3 passes over the fragment without naming it.
   The refused emit was reported when it failed (`R-RECORD-9`). The owner rules whether the reader
   should also name each fragment it passed over.
3. Rule 3 would misread one form of damage as a fragment. That form is a line that begins with
   `{` and ends in a whole event at a later `{"ts":"`. A line whose last field is a whole
   sink-form line, with its own closing brace lost, is one such line. Rigger's sink writes no such
   line except by a tear. Another program's edit is out of sight under #1298's row R13. The owner
   rules whether that form needs refusing.
4. An append can write the whole line and still report an error, as a write error deferred to the
   file's close can. The event then stays held, its line is appended again, and a reader returns
   it twice. For an emit that is not held, the emit is refused while its line stands whole. The
   owner rules whether M8-17 must tell that case apart from a short write.

### L0's call events

L0 records one `call.end` as each forge call and each git call ends. A forge call is a `gh`
command, or a `curl` command the App side sends. A git call is a `git` command. Each runs through
L0's process adapter. Two paths emit
it, and no other:

- **Forge:** `src/substrate/forge/runners.mjs`'s `throughL0`, the one spawn all six runners send
  through.
- **Git:** `src/substrate/worktrees.mjs`'s `call`, the one path every git call in that module takes.
  `answer` and `fetched` reach it through `call`, so neither emits one of its own.

The emitting layer gives `call.end` these fields:

| Field | What it holds | Absent from the line |
|---|---|---|
| `system` | `forge` or `git` | Never |
| `side` | The runner that sent a forge call: `read`, `schema-write`, `item-write`, `repository-write`, `settings-write` or `app` | On a git call |
| `operation` | A git call's subcommand, its first argument after any `-C` and the path that names | On a forge call |
| `ms` | The milliseconds from L0 handing the command to the process adapter until the call settles or rejects | Never |
| `outcome` | How the call ended: `ok`, `failed` or `timed-out` | Never |

No call event carries the gate App's private key, or any part of it (`R-GATE-21`). `call.end`
holds none of a call's arguments or input. L0 records a process its kill ended by its command line
("Failure model"), so the key never enters a command line. The settings-write side's runner hands
it to `gh` on standard input alone, never in an argument or a variable. A failure that side reports
names a request by its arguments, which hold no key.

**The App side's calls.** The request that creates the gate App, and each read of its installation,
records one `call.end` with `system` `forge` and `side` `app`. The App side records no other event. The
process adapter still records its own events for the call's group, as for any call, such as a survivor
or the group killed at its timeout. The `outcome` follows `curl`'s exit alone, apart from how the App
side reads GitHub's answer and from each call's deadline. A call whose result comes after its deadline
can record `ok`, while the App side reads it as no answer. A `curl` that exits 0 records `ok`, and it does so on a whole answer of any
HTTP status, a 404 included. One that exits non-zero records `failed`, a cut-short answer included, and
one its timeout ended records `timed-out`. Each call's command line is
`curl -q --config -` alone, so a record of a process L0's kill ended names no credential.

Beside `call.end`, the settings-write side records one `settings.created` for each ruleset or
event policy the forge answers it created. It holds `kind`, `ruleset` or `policy`, and `id`, the
id the forge answered, and no other field. Where the sink refuses it, the side's failure is marked
`made`, as for any write side, and carries the unrecorded event. The verb names that event, and
then reports and exits as `R-GATE-92` gives. "What the owner provisions" sets out what a later run
does with that ruleset or policy.

The outcome takes three values, and two of them count as a fault:

- **`ok`**: the command exited 0. It is no fault.
- **`failed`**: the command exited non-zero and its timeout did not end it, or it never started, as
  where it is not on `PATH`. It is a fault, whatever its caller makes of the exit code.
- **`timed-out`**: L0 killed the call's group at its timeout. It is a fault.

How a call ends decides what L0 records and what the call's caller is handed:

| How the call ends | What L0 records | What the caller is handed |
|---|---|---|
| Exit 0, a non-zero exit, or killed at its timeout, and the sink accepts | One `call.end`, with the outcome above | The call's result, as the process adapter gives it |
| The command never started, and the sink accepts | One `call.end`, outcome `failed` | The process adapter's `NOT_STARTED` failure |
| The sink refused one of the process adapter's own events, as a survivor or group kill, and the call rejects with `EVENT_REFUSED` | One `call.end`, with the outcome the failure's result gives | That `EVENT_REFUSED` failure. Where the sink also refuses the `call.end`, it is among the failure's unrecorded events |
| The sink refuses the `call.end` | Nothing: the event is unrecorded | An `EVENT_REFUSED` failure naming the `call.end` as unrecorded and carrying the call's result. Where the command never started, its `NOT_STARTED` failure is the cause |
| The sink holds the event, before the verb names the state directory | One `call.end`, held | As where the sink accepts. A held event is never refused. It is written once the verb names the directory, or to standard error where the verb ends without naming one |
| L0's exit cleanup ended it, and the process ends | Nothing | Nothing: the process ends before the call settles |
| L0's exit cleanup ended it, and a signal listener of the caller keeps the process running | One `call.end`, with the outcome the call's result gives. The cleanup's kill gives a non-zero exit, so a call it killed records `failed` | The call's result, as the process adapter gives it |

A forge write side marks a failure from its write call as `made`, with its parsed answer, where the call's result shows the forge made the write. That failure is an `EVENT_REFUSED` one, carrying its unrecorded events, or the side's own refusal of an answer the forge made, such as an opened issue lacking a requested label. A caller names unrecorded events only where the failure carries them. A refusal on any read before the
write is never marked, and a GraphQL write's check also requires the mutation's root field in
`data`, non-null.

A later start never ends a forge or git call, because L1 records only a dispatch's group for a
start to end ("Failure model"). Exit cleanup records its own kills and then ends the sink. A call
it ended records no `call.end` where the process then ends, so the fault rate's denominator leaves
that call out.

A caller's signal listener can keep the process running past the cleanup, and the call then
settles on its result. `throughL0` or `call` records its `call.end` after the sink's end. The sink
appends it where the verb named the state directory, and writes it to standard error where it did
not.

Each try of a fetch `fetched` makes is one git call, so each records one `call.end`. A try that
lost the race for the remote-tracking ref records `failed`, and counts as a fault. Two cases follow
from such a try:

- **Another try follows:** L0 records `fetch.retried` after that try's `call.end`, as it does at
  present.
- **It was try `FETCH_TRIES`:** L0 records no `fetch.retried`, and `fetched` rejects naming the ref
  and the count of tries.

Both events are kept, and neither derives from the other. No derivation reads `fetch.retried`.

Every forge call records one, whoever makes it. That covers each engine verb, `rigger doctor`'s
checks, and the gate script. `scripts/gate-check.mjs` takes the gate's sink from `recording` and
never names a state directory. So that sink holds every `call.end`, never refuses one, and writes
them to standard error when it ends. The gate's standard output and exit status carry its ruling,
so a call event never changes the gate's ruling.

Four kinds of call record no `call.end`:

- **A git call through `src/cli/doctor.mjs`'s `asked`.** That is an engine verb's guard (`settled`,
  through `sourceTreeGuard`), `once`'s read of the main working tree, `init`'s git calls, and
  `rigger doctor`'s git checks. Each is a precondition the verb checks before it takes any card. A
  failure refuses the verb with its reason, so it interrupts no work and reaches no L2 event.
  Emitting one would move `asked` into `src/substrate/`, since no layer writes another layer's
  events.
- **A dispatch, or a provisioning step, run through the process adapter.** L1's `dispatch.end`
  already times each dispatch and step.
- **An agent CLI's probe outside a dispatch**, as the Codex adapter's skill probe. Its failure
  already reaches L2 as `judge.withheld` or `attempt.failed`, whose reason names the probe. So the
  fault rate gains no third system, and the first reversal below excludes the probe by name.
- **The command that opens the owner's browser**, in `src/substrate/browser.mjs`. It is no forge or
  git call, and the verb tells the owner where it failed (`R-GATE-57`).

Any other end of a call on the two emitting paths takes the table's row for the ending it shares. A
rejection the table names nowhere, as the process adapter's refusal of a call given no emitter, is
the caller's defect and records nothing. A `gh`, `git` or `curl` command run on any path other than
`throughL0`, `call` or `asked` records no `call.end` until a delta here places it.

Any one of these would reverse the placement:

- "An `environment`-class failure in L2's events with no matching L0 call event" (the r1 review on
  #1009, S5). That is an L2 failure whose reason names a forge or git call, with no fault
  `call.end` of that system before it under the same `run` and `card`. A failure naming the Codex
  skill probe is excluded by name.
- A host fault in a guard's git call that the owner needs counted, shown by verbs refused that way.
  The fix would move those calls behind an L0 path that emits a `call.end`.
- The gate naming a state directory. Its sink could then refuse a `call.end`, and the gate would
  need a ruling on what that refusal does to its ruling.
- A git fault rate whose faults are answers rather than host faults. Two kinds show it: a fetch try
  a `fetch.retried` follows, and a non-zero exit its caller reads as an answer, as `git ls-remote
  --exit-code` gives for a missing ref. The fix would leave those out of the numerator.

### L2's judge failure event

L2 records `judge.failed` at the settle "Failure model" places, under the card and the failed
dispatch's id. L2 gives it these fields:

| Field | What it holds | Absent from the line |
|---|---|---|
| `role` | The judge's role | Never |
| `pull` | The pull request's number | Never |
| `head` | The head SHA the judge was dispatched for | Never |
| `digest` | The acceptance digest the judge was dispatched for | Never |
| `outcome` | How the dispatch ended, from L1's report: its exit code and whether it ran past its time | Never |

L2 reads this event for the judge failure count in "Failure model". L5 stamps the card and
dispatch as the envelope specifies; neither is an emitting-layer field.

### L2's acceptance, escalation and merge events

The architect's r1 review on #1293 places these three (§1a, and §3 "Q-G"), and its r2 review adds
the issue's opening. M8-U2 Q10 and Q11 on #1293 rule what they count.

**`acceptance.history`.** At each column change L2 makes for a card, once the board accepted it,
L2 reads the card's body-edit history through the read side (boundary rule 2). L2 then records one
`acceptance.history` under the card, holding the card's whole revision history and its opening:

| Field | What it holds | Absent from the line |
|---|---|---|
| `opened` | When the issue was opened, as `at`, and the login that opened it, as `by` | Never |
| `revisions` | Each revision of the body, oldest first: `editedAt`, `editor` and `deleted`, and, unless `deleted`, `digest` and `items` | Never |
| `author` | The author the body as opened names beside its mark line (`R-CARD-41`) | Where the body as opened carries no mark line |

`digest` is the revision's acceptance digest, and `items` is the count of its acceptance items. L2
computes both with the one function that computes the acceptance digest ("Markers"). A revision's
`digest` is therefore the one a marker ruling at that revision names. Where the issue was never
edited, the forge's history holds no revision, and `revisions` holds one: the body L2 read, at
`opened`'s time and login. The module that parses the mark line reads `author`, as the entry point
boundary rule 4 names.

L2 still keeps no card state ("Failure model"). Recording the whole history at each column change
is how it does without: no layer remembers what an earlier event held, and L5 de-duplicates. That a
card's column changes stay few enough to bound the events is a judgment.

Where the read fails or times out, L2 records no `acceptance.history` for that change, and the
column change stands. The next column change's read carries the whole history again. A refused
`acceptance.history` is a refused event, as "Telemetry" sets out.

**The fallback.** M8-06b on #1293 establishes, as its first item, whether the forge's history
answers each revision's full body. Where it does not, `revisions` holds one revision: the body L2
read, at the time and editor of the issue's last edit, or at `opened`'s where none was made. L5 then
finds a change where two successive `acceptance.history` events of one card differ in `digest`. The
edits between two column changes, other than the last, are lost, and that loss is a residual
("Acceptance changes and who made them").

**`review.described`.** L2 records it under the card and the maker's dispatch id, before it posts a
set-aside comment ("Failure model"). It holds `pull`, `head`, `digest` and `judges`, which are the
pull request, the head SHA, the acceptance digest and the roles that comment names. None is ever
absent. L2 reads it to count a maker for `R-LOOP-40`, and to finish a comment or a move that did not
land.

**`review.escalate`.** Beside the fields "Escalation rate, and why" reads, `review.escalate`
carries four more:

| Field | What it holds | Absent from the line |
|---|---|---|
| `class` | The class L2 gave the failure the escalation follows: `environment` or `card-local` | Where L2 raised the escalation from no failure it classed as not the work's, as for a maker's note or a judge's verdict |
| `route` | The role L2 had routed the escalation to before sending it to the owner | Where L2 had routed it to no role, and on a retry after a refused routing comment |
| `left` | What the maker left unsaved, in the words of the escalation's line (`R-LOOP-52`) | Where the escalation is not for a maker that delivered nothing |
| `refused` | What the maker's provider refused, in the words of the escalation's line (`R-LOOP-53`) | Where the escalation is not for a maker that delivered nothing |

L2 records `class` at each of these sites, and at no other:

| Site | `class` |
|---|---|
| A card-local refusal `failedAttempt` escalates, an attempt pair holding one included (`R-ESCALATE-12`) | `card-local` |
| A judge's directory refused under `R-WORK-20`, or a judge's scratch directory under `R-WORK-26` (`R-ESCALATE-12`) | `card-local` |
| The forge's hold on the card's line of work, refused as `R-FAIL-8`'s card-local rows name it, and raised as a loop `ambiguous` on the removal path (`R-WORK-56`) | `card-local` |
| The second non-start of a dispatch of the role an escalation goes to, the fifth environment failure (`R-ESCALATE-26`) | `environment` |
| A role's escalation directory refused under `R-WORK-32`, or that role's scratch directory under `R-WORK-26` | `card-local` |

`R-FAIL-8`'s table classes the refusals of the first three sites card-local. It classes no
refusal of the fifth site: its `R-WORK-26` row names only the maker's and a judge's scratch
directory, and it holds no row for `R-WORK-32`. Both of the fifth site's refusals take
`card-local` as this document's own placement:

- "Failure model" sets the `R-WORK-32` refusal beside the `R-WORK-13`, `R-WORK-20` and `R-WORK-26`
  refusals, which the table classes card-local.
- `R-WORK-26` refuses the escalation role's scratch directory as it refuses any role's, the maker's
  and a judge's included, and the table classes those two refusals card-local.

What would reverse it: an owner ruling that a role's escalation directory, or that role's scratch
directory, is not the card's own.

**`merge.decided`.** L2 records one `merge.decided` under the card before each merge call, so a
merge the lane asks for again records one for each call. It records it once its rule admits the
merge, and before it makes the merge call:

| Field | What it holds | Absent from the line |
|---|---|---|
| `pull` | The pull request's number | Never |
| `head` | The head SHA the rule read | Never |
| `digest` | The acceptance digest the rule read | Never |
| `judges` | Each judge role the gate required of the card, as `role`, with the `verdict` of that role's governing marker ("Markers") | Never |

L5 does not read the config, so the event names the required roles itself. Where the sink refuses
`merge.decided`, L2 makes no merge call and reports the refusal. A merge the lane makes therefore
always has its record. A person's merge runs no lane, and records none.

### L3's stop on a sign

L3 records `sign.stopped` once per stop, when a sign stops it at a start or during a run ("Signs of
an earlier dispatch's process"). It names no card and no dispatch. L3 gives it one field:

| Field | What it holds | Absent from the line |
|---|---|---|
| `signs` | Each sign that stands, as an object whose `kind` gives its other fields, as the table below sets out | Never |

| `kind` | The sign | Its other fields (`R-STATE-37`) |
|---|---|---|
| `unended` | a process Rigger could not end | `pid`, `name`, and `cmd`, its command line |
| `read` | a group, directory or dispatch recorded in place of processes Rigger could not read | `group`, `directory` or `dispatch`, naming what it read, and `reason`, why the read failed |
| `record` | a record Rigger cannot read, or a write of it whose file Rigger cannot read | `path`, the path of the file it cannot read, and `reason` |
| `write` | a write of the record that failed or did not complete | `path`, the record's path, and `reason` |

### Pushing the stream

Once the owner turns telemetry push on, L5 copies the stream to the data ref in the consumer's
repository. The architect's r1 review on #1009 places the push (S9), and its r2 review adds the
drain (§1). M7-03's report, `docs/spikes/telemetry-push.md`, measured the mechanism, and this
section calls it "the report". Every figure below is the report's, cited to its section, unless it
is marked a judgment.

**Whose it is.** The push is L5's. L5 reads `telemetry.push` from the config the verb hands it.
With it off, L5 makes no push and reaches no push side (`R-SAFE-3`). L0's push side,
`src/substrate/data-ref.mjs`, admits the one write boundary rule 2 names, and only L5 reaches it.

**The mechanism.** The push side writes through `git push`, as the report recommends. Three of the
report's measured results carry that choice:

- `git push` was faster in every cell of its size crossing. Its medians were 1.643 s and 1.694 s
  at 1,243 bytes, and 2.447 s and 3.286 s at 10 MB, against the API's 2.624 s, 2.379 s, 5.563 s
  and 5.734 s ("The size crossing").
- A ruleset's refusal through `git push` named its rule, on a create and on an update. The API's
  refused create answered only "Reference update failed" ("Rules"). `R-RECORD-15` names the
  failure, so the push side hands L5 the text `git push` printed.
- An unforced `git push` of a commit with no shared history was rejected as non-fast-forward on
  both namespaces. The API accepted one on `refs/rigger/` with `force=false` ("Whether an update
  needed a forced write").

**The ref.** The data ref is `refs/rigger/events`, outside `refs/heads/` and `refs/tags/`. The
forge refused every ruleset naming `refs/rigger/*`, as a `branch` target and as a `tag` target
("Rules"). No measured stream-only write, on either namespace, started a workflow run
("Workflows"). The remote is `origin`, the remote L0's workspace adapter already reads the main
line from.

**The commit.** Each update is one commit whose tree holds one entry, `events.jsonl`, and nothing
else. That entry holds the stream's bytes as L5 read them at the push's start, up to and including
the last newline. The commit's parent is the data ref's tip as the push read it, and a first push's
commit has none. A tree that holds only the stream carries no `.github/`, which is the tree the
report measured. Trimming to the last newline is a judgment: it keeps a line another process is
still appending out of the copy, until the next push.

**The steps.** The push side runs these in the consumer's repository, each a `git` call through L0's
process adapter, with the environment `gitEnvironment` gives:

1. `git remote get-url --push --all origin`, which reads `<url>`, the URL a push to `origin` goes
   to. Where it prints other than exactly one URL, the push fails, naming what it printed, and runs
   no later step.
2. `git config --get-regexp ^remote\.rigger-data-push\.`, which reads every scope `git` reads its
   configuration from, the environment and the command line included. It must exit 1 and print
   nothing. Where it prints a key, the consumer's configuration already names that remote, and
   the push fails, naming it, and runs no later step. Where it exits other than 0 or 1, the push
   fails in `git`'s words and runs no later step. `git remote get-url` finds no such remote set in
   the global file, in `GIT_CONFIG_COUNT`'s keys or in `GIT_CONFIG_PARAMETERS`, as measured with
   `git` 2.54.0 on #1411.
3. `git ls-remote <url> refs/rigger/events refs/remotes/refs/rigger/events/HEAD`, which reads the
   tip, or finds the ref absent. Where it prints any ref other than `refs/rigger/events`, the push
   fails, naming that ref, and runs no later step.
4. Where the repository's object store lacks the tip, a fetch of that commit alone from `<url>`,
   which writes no ref and no `FETCH_HEAD`.
5. `git hash-object -w --stdin`, given the stream's bytes, then `git mktree` and `git
   commit-tree`, as the report's `push` mechanism ran them ("The mechanisms").
6. `git -c remote.rigger-data-push.url=<url> push --porcelain --no-signed --no-verify
   rigger-data-push <commit>:refs/rigger/events`.

Every step from the third addresses `<url>`, so the guard, the parent and the write all name one
repository. Where `origin` has a push URL other than its fetch URL, the push never reads the fetch
URL.

The steps are the report's `push` mechanism with three changes, each a judgment the report did not
measure:

- The parent comes from the forge, because the report's scratch repository made every parent it
  pushed ("What M7-07 must not assume").
- The fetch names no destination and is told to write no `FETCH_HEAD`. That `git` then writes only
  objects is a judgment.
- The bytes come on standard input, so that what the commit holds is what L5 read.

Steps 1 and 2, step 3's guard and step 6's remote and flags are not the report's either. The
architect measured each with `git` 2.54.0 against a local bare origin, in the architect's proposal
on #1009, "ARCHITECTURE.md deltas from the #1081 attack", and its three amendments.

**Only the data ref.** `git push` resolves `refs/rigger/events` at `<url>` by `git`'s ref-matching
rules. Where the data ref is absent, a ref those rules match takes the write: a branch named
`refs/rigger/events` was moved, as measured. Step 3's first pattern prints every ref those rules
match but `refs/remotes/refs/rigger/events/HEAD`, and its second pattern prints that one. So a
printed ref other than the data ref means the push would write elsewhere, and the push side writes
nothing. That `git` matches by those rules alone is an assumption; a `git` that adds a rule would
reverse the guard.

The push side writes objects in the consumer's object store and no ref there. No later push reads
them back, because each push reads the tip from the forge afresh, so `.rigger/` gains nothing. Its
`git` calls run beside the workspace adapter's one-at-a-time queue, not in it, so a push never holds
a workspace back. That two such calls share one object store safely, when neither writes a local
ref, is a judgment.

**No ref in the consumer's repository.** A push that names a remote also updates the
remote-tracking ref that remote's fetch mappings give its destination. A consumer mapping
`+refs/rigger/*:refs/remotes/origin/rigger/*` would then have the push write
`refs/remotes/origin/rigger/events`, as measured. Adding an empty `remote.origin.fetch`, by `-c`
or by `GIT_CONFIG_COUNT`, did not stop that write, as measured. A push to a URL updated no ref under
`git` 2.54.0, as measured. `git` 2.56.0 matches a push to a URL to the one configured remote whose
push URL it is, and updates that remote's remote-tracking refs (its source, `remote.c`,
`repo_remote_for_push_tracking`).

So step 6 pushes to `rigger-data-push`, a remote that exists only on that call's command line. Its
one URL is `<url>`, and it has no fetch mapping. `git` matches no other remote to a remote that is
configured, so the push updates no remote-tracking ref under either version. Step 2 makes sure the
consumer's configuration holds no remote of that name. Step 1 reads `<url>` as `git` would push to
`origin`, following `remote.origin.pushurl` and `url.<base>.pushInsteadOf`, as measured. A setting
of `origin`'s other than its URLs does not reach the push. The push runs in the consumer's
repository, so the consumer's credential helpers reach it, the repository's own included, as
measured. That a read of `<url>` contacts the repository a push to it writes is an
assumption too; a URL rewrite rule matching the printed URL itself would falsify it.

**Never forced.** No push is ever forced, in any state. A rejected push has not succeeded, and the
next push builds on the tip it then reads. The report measured that an update whose parent is the
tip needed no forced write ("Whether an update needed a forced write").

**Sign-ins and tools.** The push uses `git` alone, and whatever credential `git` already uses for
`origin` (`R-SAFE-1`, `R-SAFE-11`). On the measured host that was `gh`, as `git`'s credential helper
for github.com ("Host tools each mechanism needed"). The push side stores no credential, passes
none, and sets no credential helper. It sets `GIT_TERMINAL_PROMPT=0`, so that a missing credential
fails rather than waits for a prompt; that `git` then fails at once is a judgment.

The push signs nothing. `git commit-tree` does not read `commit.gpgSign`, so a consumer's setting
leaves the data commit unsigned, as measured. `git push` does read `push.gpgSign`, and step 6's
`--no-signed` overrides it, so no push asks `origin` for a certificate or runs `gpg`.

The push runs no hook. Step 6's `--no-verify` skips the consumer's `pre-push` hook, which guards the
consumer's own lines of work. A hook that ran on the data push could refuse it or outlast
`PUSH_TIMEOUT`, as measured. `origin`'s own refusals still reach the push, as `refused`.

**When L5 pushes.** L5 pushes on two occasions, and on no other:

- **At the normal return of `run` or `once`**, where the verb named the state directory and its
  sink appended at least one event there. The push runs as the verb ends the sink, before the
  sink's end.
- **At each drain trigger**, while a clock trigger keeps `run` up. L3 has L5 push, and does not wait
  on it.

Only `run` and `once` copy the record (`R-RECORD-20`). `src/cli/verbs.mjs` hands L5's push to
those two verbs alone, and each hands it to `recording`. Every other verb takes no push and hands
`recording` none, so it records to its own stream and reaches no push side.

A verb run where `run` and `once` run appends to the same stream, so their next push carries its
events. A `run` or `once` started elsewhere still makes its own stream the tip, because each
commit holds one stream ("The commit").

A drain that ends `run`, as with no clock trigger declared, makes no push of its own. The return's
push follows at once and serves it. Exit cleanup makes no push, because a network call there would
break the `ExitTimeOut` bound (S9; "Supervising `run`"). An in-flight push's `git` call is one of
L0's calls, and exit cleanup ends it as it ends any call ("L0's call events").

**One push at a time.** L5 never runs two pushes at once. A drain while a push is in flight starts
no second push. L5 instead makes one more push once that push settles, carrying the stream as it
holds then, however many drains came meanwhile. A verb's return waits for an in-flight push to
settle, then pushes.

**The time limit.** Every push has a time limit of `PUSH_TIMEOUT` milliseconds, which
`src/substrate/data-ref.mjs` exports (`R-RECORD-17`). It is 30,000 ms over the whole push. At the
limit L0 kills the group of the call in flight, and the push has timed out. The figure is a
judgment: about nine times the slowest whole push the report measured, 3.420 s at 10 MB ("Every
cell", S/rigger/push/10m/2). The report measured no push that timed out. A consumer-set limit
would change the config shape, and a later card carries it.

**The outcome.** L5 records each push's outcome as `push.end`, after the push settles. Its fields:

| Field | What it holds | Absent from the line |
|---|---|---|
| `ref` | `refs/rigger/events` | Never |
| `outcome` | `pushed`, `refused`, `timed-out` or `failed` | Never |
| `ms` | The milliseconds from the push's start until it settles | Never |
| `bytes` | The byte length of the stream the commit holds | Where the push failed before it read the stream |
| `parent` | The tip the push read | Where the ref was absent, or the read failed |
| `commit` | The commit pushed | Unless `outcome` is `pushed` |
| `reason` | The failure, in the words `git` or the process adapter gave it, or in the push side's own words where it found the failure itself | Where `outcome` is `pushed` |

`refused` is a push `git push` reported as rejected. `timed-out` is a push stopped at
`PUSH_TIMEOUT`. `failed` is every other push that did not succeed, a `git` that never started
included. The push side's `git` calls record no `call.end`, because `push.end` records them, so the
substrate fault rate counts no push. A `push.end` is in the stream the next push copies, and not in
the one its own push copied.

**What a push that did not succeed leaves.** It leaves the same in every way it can fail:

- Rigger says so in its output, naming the failure, and records `push.end` (`R-RECORD-15`). At a
  drain, `run` hands it to the verb as the push settles, as it hands a poll's failure.
- Work starts and finishes as it would have, and the exit status is unchanged (`R-RECORD-14`,
  `R-RECORD-18`).
- The next push tries again (`R-RECORD-16`). It needs no memory, because every push copies the
  whole stream.

A sink that refuses `push.end` is a refused event, as "Failure model" sets out, and not a push
that failed.

**A push in each state.**

| State | What happens |
|---|---|
| telemetry push off | no push, and no push side is reached (`R-SAFE-3`) |
| a verb other than `run` or `once` | no push, and no push side is reached (`R-RECORD-20`) |
| the data ref absent | the first push creates the ref, with a commit that has no parent |
| the data ref's tip the previous stream commit | a plain push of a child of that tip |
| the tip not in the local object store | the push fetches that commit from `<url>` before it builds the child |
| the tip moved by another writer after the push read it | `git push` rejects it as non-fast-forward, and the push is `refused`; the next push reads the new tip and builds on it |
| a drain trigger while `run` stays up | the same push; the drain does not wait on it, and the poll keeps its schedule |
| a drain trigger while a push is in flight | no second push; one more push follows when the first settles |
| L0's exit cleanup | no push; an in-flight push's call is ended as any call is |
| a verb that ends without naming the state directory | no push, since no stream was written |
| a verb that named it and appended no event | no push |
| the forge refuses the push | `refused`, naming the text `git push` printed; as a push that did not succeed |
| the push runs past `PUSH_TIMEOUT` | `timed-out`; as a push that did not succeed (`R-RECORD-17`) |
| `git` absent from the host | `failed`, naming the failure; as a push that did not succeed (`R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18`) |
| no credential for `origin` | `failed`, naming the failure; as a push that did not succeed (`R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18`) |
| no committer identity for `git commit-tree` | `failed`, naming the failure; as a push that did not succeed (`R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18`) |
| `<url>` holds another ref that `refs/rigger/events` resolves to, such as a branch of that name | `failed`, naming that ref; no commit is written and nothing is pushed (boundary rule 2) |
| `push.gpgSign` or `commit.gpgSign` set in the consumer's config | the push runs as with neither set |
| a `pre-push` hook in the consumer's repository | the push runs as with none; the hook does not run |
| a fetch mapping of `origin`'s that names `refs/rigger/events`, such as `+refs/rigger/*:refs/remotes/origin/rigger/*` | the push writes no ref in the consumer's repository |
| `origin` with more than one push URL | `failed`, naming them; no commit is written and nothing is pushed |
| a remote named `rigger-data-push` in the consumer's configuration | `failed`, naming it; no commit is written and nothing is pushed |
| `origin` with a push URL other than its fetch URL | the guard, the parent and the fetch of a missing tip all read the push URL; the fetch URL is not read |
| an event recorded while a push is in flight | the push copies the stream as L5 read it at the push's start; the next push carries the event (`R-RECORD-13`) |
| Rigger killed outright during a push | see below |
| a ruleset that names no ref, as a `branch` ruleset over `~ALL`, refuses the write | not measured: the residual below |
| any other state | as a push that did not succeed (`R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18`) |

The tip-moved row rests on the report's measured rejection of an unforced push with no shared
history ("Whether an update needed a forced write"). That the same check rejects a child of an
older tip is a judgment.

**Killed outright.** A Rigger killed outright runs no exit cleanup, so its `git push` may finish or
die on its own. Either way the ref holds the tip it held, or the commit that push sent. The next
push reads whichever it holds and builds on it, and the stream only grows, so the copy then holds
every earlier event. That the forge moves a ref whole or not at all is a judgment the report did
not measure. A forge that left a ref naming a commit it does not hold would reverse it.

**The residual.** Whether a ruleset that names no ref, such as a `branch` ruleset over `~ALL`,
reaches `refs/rigger/events` is not measured. The host's permission classifier blocked that step,
and the owner ruled the report go ahead without it ("What I could not measure"; M7-U7 Q32 (a) on
#1009). The step that settles it is the one the report names: on a probe, a `branch` ruleset with
`include: ["~ALL"]` and a `creation` rule, then a first write to a fresh `refs/rigger/` ref and a
fresh `refs/heads/` ref. Until it is measured, such a refusal is a `refused` push like any other.

**The two placement reversals, ruled.** S9 and the r2 review each named a reversal for M7-03 to
measure. Neither is met:

- **S9's, "a whole-stream push too slow at the stream's present size".** Not met. At 1,243 bytes
  the median whole push was 1.643 s and 1.694 s ("The size crossing"). The `git push` command took
  1.3 to 1.8 s of that, and each local object command about 0.01 s ("The reversals the architect
  named"). The premise, a judgment the report states, is that an incremental push would shrink the
  bytes sent and not those round trips. The stream's present size is a test fixture's, so the
  ruling holds only at the sizes measured.
- **The r2 review's, "a push too slow to run once per idle period".** Not met, whatever `poll` is.
  The premise is this section's own: the drain does not wait on the push, and L5 runs one push at a
  time. A push slower than an idle period therefore delays no poll, pull or dispatch. Where `poll`
  is shorter than a push, drains during it make one follow-up push, and the copy lags the stream
  by at most the events since that push's start. The report's own premise, a poll in tens of
  seconds, is then not needed.

**What would revisit S9's reversal.** A `push.end` with `outcome: 'pushed'` whose `ms` exceeds half
of `PUSH_TIMEOUT`, or whose `bytes` exceed 10,485,760, the largest size measured. Either would call
for measuring the whole push on the host at that size, as the report's size crossing did. Where the
round trips no longer dominate, the push becomes incremental.

**The report's four reversals, and what Rigger would change** ("What would reverse it"):

| Reversal | What Rigger would change |
|---|---|
| The `~ALL` check measured refusing a write to `refs/rigger/*` | the namespace gains nothing over a branch; a delta here rules again between `refs/rigger/events` and a branch, on the workflow and refusal grounds left |
| A required stream commit carrying the consumer's `.github/` | this placement requires none, since the tree holds the stream alone; a requirement that asked for one would need the workflows measured again before any delta places it |
| `git push` measured at or above the API's time at 10 MB, on the host Rigger runs on | the push keeps `git push` on its other grounds, the named refusal and the fast-forward guard; it moves to the API only where those fall too |
| The forge refusing pushes outside `refs/heads/` and `refs/tags/`, or hiding them from `git fetch` | the data ref moves under `refs/heads/`; a delta here then places how the consumer's rulesets and `push` workflows treat it |

### What `report` derives

`report` derives each signal below from the events and fields named for it, and from no others.
A signal **per run** reads the events one `run` recorded. A signal **across the stream** reads
every event in the stream, whatever its run. An event no derivation reads keeps the fields the
card that adds it gives it, and this section names it nowhere.

L0's section:

- **Substrate fault rate**, per system, per run and across the stream. Its denominator is the L0
  `call.end` events whose `system` is that system, and it excludes none. Its numerator is those of
  the denominator's events whose `outcome` is `failed` or `timed-out`, and it excludes `ok`. It
  reads L0's `call.end` by `run`, `system` and `outcome`, and no other event or field.

L1's section:

- **Execution duration**, per run and across the stream: each dispatch's `ms`, from its L1
  `dispatch.end`.
- **Survivor rate**, per run and across the stream. Its denominator is the L1 `dispatch.end`
  events. It excludes a `dispatch.end` carrying `reason`, which L1 records where it got no result
  for the command, and keeps one carrying `unread`. Its numerator is those of the denominator's
  dispatches whose id an L0 `survivor.killed` or `group.killed` carries as its `dispatch`,
  anywhere in the stream.
- **Redos after an interruption**, across the stream: a count beside the count of first attempts,
  each as "Redos after an interruption" below defines it.

L2's section:

- **Host faults**, `R-RECORD-2`'s "how often a host fault interrupted it", per run and across the
  stream. Its numerator counts three kinds of L2 event under a card:
  - each `maker.failed`, which carries `class: 'environment'`;
  - each `judge.withheld`, which carries `class: 'environment'`;
  - each `attempt.failed` carrying `class: 'environment'` and no `maker`.

  An `attempt.failed` carrying `class: 'card-local'` or `class: 'out'` is not counted. One carrying
  `class: 'environment'` and `maker` records the fault its `maker.failed` already counts. The
  denominator is the work claims, by `run` and `card`, as "Redos after an interruption" defines
  them. It excludes every merge claim, which dispatches no role.
- **Escalation rate, and why**, per run and across the stream. Its numerator is the cards under
  which a `review.escalate` is recorded. Its denominator is the cards under which a `pull` is
  recorded, and it excludes none. Each escalation shows why by its `category`, `raiser` and
  `reason`, and by its `destination` where the event records one.
- **Rounds per card, by kind of work**, across the stream: a count per card. A card's rounds are
  the distinct pairs of `head` and `digest` among its `marker.read` events, since one round is one
  distinct pair of head and acceptance digest ("Markers"). Its kind is the `kind` of its latest
  `pull` that carries one. Only a pull L2 answered with a dispatch or with judges carries a `kind`.
- **Escalations by cause**, per run and across the stream: the `review.escalate` events under each
  card, counted by `class`. An escalation is **infrastructure-caused** where its `class` is
  `environment` or `card-local` (M8-U2 Q10 on #1293), and every other escalation is not. It reads
  `review.escalate` by `run`, `card` and `class`, and L5 never reads `reason` to derive it.
- **Merges with fresh verdicts**, across the stream. Its denominator is the cards under which a
  `transition` whose `cause` is `merged` or `mergedFromOwner` is recorded. Its numerator is those
  cards with a `merge.decided` whose every `judges` entry is `sound`, at a `head` that a later L3
  `merge.end` under the card names with `outcome` `merged`. `report` flags each card of the
  denominator with no such `merge.decided`, as a person's merge leaves.
  - It reads `transition` by `card` and `cause`, and `merge.decided` by `card`, `head` and `judges`.
  - It reads L3's `merge.end` by `card`, `head` and `outcome`, and no other event or field.
- **Acceptance changes**, across the stream: each change, who made it, and the card's author, as
  "Acceptance changes and who made them" below defines them.

L3's section, with throughput and utilization as `report.mjs`'s `l3Signals` derives them:

- **Queue carried**, `R-RECORD-2`'s "what the queue was carrying", per run: each `pull`'s
  `queueDepth`, a count at each pull, in line order.
- **Throughput**, per run. Its numerator is the run's `slot.release` events. Its denominator is
  the run's span in hours, from its first event's `ts` to its last's, whatever layer recorded them.
  It excludes no event, and a run whose span is zero has no throughput.
- **Utilization**, per run. Its numerator sums, over each `slot.release`, the time from the latest
  earlier L3 `pull` under the same card to that release. Its denominator is `n` times the run's
  span, where `n` is the `concurrency` of the run's `run.start`. It excludes a run with no
  `run.start` and a run whose span is zero, and neither has a utilization.
- **Admission holds**, per run and across the stream: a count of the L3 `admission.close` events
  whose `kind` is `hold`, with each one's `id` and `reason`. An `admission.close` whose `kind` is
  `owner` is the owner's `pause` and no hold, because "Failure model" separates `hold-<id>.json`
  from `owner-<id>.json`. Beside each hold, `report` shows the L3 `admission.open` carrying its
  `id`, where one is recorded. It reads `admission.close` by `run`, `kind`, `id` and `reason`, and
  `admission.open` by `id`, and no other event or field (M8-U2 Q11 on #1293).

L4's section:

- **Rework**, per run and across the stream: the count of `transition` events whose `cause` is
  `continued`, `continuedFromOwner`, `conflicted` or `conflictedFromOwner`.
- **First-pass rate**, across the stream. Its denominator is the cards under which a `transition`
  whose `cause` is `merged` or `mergedFromOwner` is recorded. It excludes a card with no
  `marker.read`, since no round shows it was judged. Its numerator is those of the denominator's
  cards with exactly one round, as L2's section counts rounds.
- **Tier accuracy**, across the stream. Its denominator is each pair of a card and a role with at
  least one L3 `dispatch` carrying `role` and `tier`. It excludes every L3 `dispatch` carrying
  `step`, which a provisioning step's dispatch carries with no `tier`, even where it names a
  judge's `role`. Its numerator is those of the denominator's pairs with no tier correction.

A **tier correction** is an L3 `dispatch` of a card and a role at a different `tier` from that
role's immediately preceding L3 `dispatch` of the card. L5 derives it from L3's `dispatch` events,
and no layer records one. A tier a label set before a card's first dispatch is never a correction,
because no dispatch of that role precedes the first.

After every layer section, `report` shows the marker check, "markers no dispatch wrote", across the
stream. It reads L2's `marker.read` events, by `card`, `role`, `pull`, `head`, `digest`,
`evidence`, `dispatch`, `verdict` and `reason`. It matches them against L3's `dispatch` events, by
`dispatch`, `card` and `role`, and against L1's `dispatch.start`, by `dispatch`, `digest` and the
`pull` and `head` its `facts` hold. `report.mjs`'s `unwrittenMarkers` derives it, and this
contract leaves that derivation as it is.

### Redos after an interruption

`R-STATE-3` asks that a redo after an interruption be told apart from a first attempt. `report`
derives both over L3's claim events alone: `pull`, `slot.release`, `merge.start` and L3's
`dispatch`, by `run` and `card`, in line order. A claim of card *c* starts at a `pull` under *c*,
and runs to the next `pull` under *c*.

- A claim of *c* is a **work claim** where it is "a `pull` under *c* with no `merge.start` under *c*
  before that card's next `pull`". A merge claim is no attempt, so it is left out.
- A work claim **was interrupted** where, "within its own `run`, no `slot.release` under *c* follows
  its `pull` before the next `pull` under *c*". That covers an engine killed outright, and an end in
  L0's exit cleanup, which never records a `slot.release`.
- A claim **did something** where "an L3 `dispatch` under *c* follows its `pull`, within the claim".
- A claim is **a redo after an interruption** where "it is a work claim that did something, and
  *c*'s most recent earlier work claim that did something is in another `run` and was interrupted".
- A claim is a **first attempt** where it is a work claim of *c* that did something and is no redo
  after an interruption.

The derivation reads neither `dispatch.start` nor `dispatch.end`. L1's end of a dispatch recorded
as Rigger exits can carry an exit code, as a normal end does, so the end does not tell them apart.

A `transition` whose `cause` is `redone` is `R-WORK-24`'s restart of a card from Review. `report`
counts it apart from a redo after an interruption, and never as one.

The derivation's residual is a `slot.release` the sink refused. That claim's normal end is then
unreadable, and the derivation counts a redo that never happened. `R-RECORD-9` already has Rigger
say what went unrecorded. Any one of these would reverse the derivation:

- a code path on which a claim ends normally without a `slot.release`;
- a code path that records `slot.release` in exit cleanup;
- a stream or a test showing a redo counted from a refused release.

The fix would then be a field on L1's `dispatch.end`, recorded by its exit-cleanup path in
`src/execution/run.mjs`, and the redo derivation would read it.

**On Temporal.** From #2044's merge, a redo also carries its cause, as "Redo on Temporal" names it:

- L3 records `pull` with `redo: <cause>` where the card's previous run ended by `failure`, `release`
  or `cancel`. The engine reads that ending by describing the run.
- L1 records `dispatch.start` with `redo: 'heartbeat'` where the card workflow redoes a dispatch after
  a heartbeat timeout. The workflow hands the dispatch that cause.
- `report` counts redos by cause.

From #2044's merge, L3 also records `merge.release` under the card as it releases a merge claim,
once the claim's run has closed and rule 2 of "Activities" holds. The release check stops at it
("The release check"). No existing event fits: `merge.end` comes before the removal and the settle
the claim still runs, and `slot.release` feeds throughput and utilization, which count slots. A
`merge.release` the sink refuses leaves that card described at each start until its next `pull`,
and `R-RECORD-9` already has Rigger say what went unrecorded.

From #1603's merge, each start's release check records `release` `{ version, replayed, terminated }`:
the identity's version, each workflow it replayed with whether the replay passed, and the id of each
run it terminated.

### Acceptance changes and who made them

`R-CARD-6`, `R-CARD-42` and `R-CARD-5` ask what changed in a card's acceptance, and who changed it.
`report` derives the answers across the stream, from L2's `acceptance.history` and the dispatch
events that bound each dispatch's window. It reads these events by these fields, and no other:

- L2's `acceptance.history`, by `card`, `opened`, `revisions` and `author`;
- L1's `dispatch.start` and `dispatch.end`, by `ts` and `dispatch`;
- L3's `dispatch`, by `card`, `dispatch`, `role`, `attempt` and `step`;
- L3's `run.start` and `pull`, by `ts`, and `pull` also by `card`.

The derivation's terms:

- An **acceptance change** is a revision of a card whose `digest` differs from the revision before
  it. `report` takes each once, de-duplicated by card and `editedAt`, whichever events carry it.
- A **role dispatch** is an L3 `dispatch` carrying `role` and no `step`. A card's **maker
  dispatch** is a role dispatch under that card that also carries `attempt`.
- A dispatch's **window** runs from the `ts` of its L1 `dispatch.start` to the `ts` of its
  `dispatch.end`.
- **Who made a change** is the revision's `editor`, and each role dispatch whose window holds its
  `editedAt`, by id and `role`. Those dispatches are `D20` rule 3's session.
- An acceptance **grew after admission** (`R-CARD-42`) where a revision after the card's first
  `pull` holds more `items` than the revision current at that pull. The revision current at a pull
  is the newest whose `editedAt` is at or before the pull's `ts`.
- An acceptance **changed during the maker's dispatch** (`R-CARD-5`) where a change's `editedAt`
  falls in the window of one of the card's maker dispatches.
- **The card's author** is the `author` its `acceptance.history` carries, for a card a clock
  trigger opened. Otherwise it is the `role` of each role dispatch whose window holds `opened`'s
  time, and the owner where no window does.

**A window with no end.** An engine killed outright records no `dispatch.end` for the dispatches
it was running. Such a window ends at the `ts` of the first L3 `run.start` after its
`dispatch.start`, in line order. A later start kills every recorded group before L3 records
anything ("Failure model"), so no process of that group outlives that point. With no later
`run.start`, the window stays open to the stream's end. A window held open past its group's real end
errs as an owner's edit inside a maker's window does.

**Residuals.** The owner rules on each of these when M8-06b and M8-06c on #1293 are filed (M8-K3
on #1293):

- a revision a user deletes from the forge's history, which no `digest` records;
- edits after the card's last column change, which no `acceptance.history` holds;
- overlapping dispatches, which leave who made a change as a set of candidate sessions;
- an owner's edit inside a maker's window, which `report` flags as the maker's, erring in the safe
  direction;
- a card filed outside any Rigger dispatch, as a coordinator session files one, which the author
  rule attributes to the owner, because every agent edits under the owner's login (`README.md`,
  "Agents run as you");
- under the fallback, the edits between two column changes that the later one's read does not show.

M8-06b's code carries `D16` rule 3's measured record of these residuals, beside the read and the
event it adds.

### What `report` shows

`report` shows one section per landed layer, in layer order: L0, L1, L2, L3 and L4. A **landed layer**
is one this section gives a signal to. Each section shows the signals named for it above, per run
and across the stream as each signal's span says. The marker check follows every layer section.

`report` shows no L6 section until L6 emits events. No other signal is derived.

### The shape, abbreviated

One card's claim, across three layers:

```jsonl
{"ts":"2026-09-13T14:02:11.310Z","run":"r-8f21","layer":"L3","event":"pull","card":1412,"kind":"change","queueDepth":7,"inFlight":2}
{"ts":"2026-09-13T14:02:12.004Z","run":"r-8f21","layer":"L3","event":"dispatch","card":1412,"dispatch":"d-01","role":"engineer","tier":"standard","attempt":1}
{"ts":"2026-09-13T14:14:45.882Z","run":"r-8f21","layer":"L0","event":"survivor.killed","card":1412,"dispatch":"d-01","pid":48213,"name":"rust-analyzer-proc-macro-srv","cmd":"…"}
{"ts":"2026-09-13T14:14:45.990Z","run":"r-8f21","layer":"L1","event":"dispatch.end","card":1412,"dispatch":"d-01","exit":0,"ms":753986}
{"ts":"2026-09-13T14:19:03.005Z","run":"r-8f21","layer":"L3","event":"slot.release","card":1412}
```

The envelope repeats unchanged across layers, and the card id threads through all of them. The L0
survivor kill is recorded under the dispatch it arose in, and goes no further: L1 still records the
dispatch's end with the command's own exit code. The `pull` and the `slot.release` arose under no
dispatch, so neither line carries one.

## Budgets

Each layer has a line budget, the CLI and config have one between them, and their sum is the
package budget. The core is L1 plus L0's process adapter, so it spans two rows, and it is where a bug means a
stray process or a lost result. The gate has a row of its own, carved from L2's, and the row counts
`src/workflow/gate.mjs` alone. `src/workflow/marker.mjs` counts toward L2's row. The gate script
under `scripts/` is a check Rigger ships for a consumer's CI, so the budget does not count it.
These bound Rigger's own production code — what runs while a card is being worked. L4 has no
production-line budget: the roles, review procedure, and provisioning steps are the consumer's, live in the
consumer's repository, and are theirs to size. L7 is a person.

Four things are not counted. Tests, the templates under `templates/`, and the checks Rigger ships
for a consumer's own CI are outside the budget, because none of them runs a card. Blank lines and
comment lines are outside it too: a comment cannot carry a bug.

L0's row is the largest layer row, because L0 holds one adapter for each external system the other
layers reach: the forge, git, the OS process model and each agent CLI. The forge adapter carries
every read that L2's records rest on, the read of a card's body-edit history among them ("L2's
acceptance, escalation and merge events"). The process adapter carries the one read that shows a
process gone ("Signs of an earlier dispatch's process"). The gate's row is the smallest, because
the gate is one rule that holds no opinion ("The gate").

The forge adapter's settings-write side counts against L0's row, as every side of the forge
adapter does. The `setup-gate` verb counts against the CLI and config row, and the two tests that
answer descent count against L1's.

The App side, `src/substrate/forge/app.mjs`, the receiver, `src/substrate/confirmation.mjs`, and the
opener, `src/substrate/browser.mjs`, count against L0's row. The order of a run that creates the gate
App, its waits and its output are the verb's, in `src/cli/setup-gate.mjs`, so they count against the
CLI and config row.

| Budget | Production lines |
|---|---|
| L0 | 4,270 |
| L1 | 2,160 |
| L2 | 2,445 |
| The gate | 45 |
| L3 | 3,670 |
| L5 | 530 |
| L6 | 0 |
| CLI and config | 3,260 |
| **Package** | **16,380** |

The re-platform moves 250 lines to L0, for the Temporal adapter, and 300 to L3, for the workflows,
the activities and the workers. Both come from L6's row, which no code spends yet. The sizes of the
moves are judgments, and that move left the package total unchanged.

`rigger setup-gate` raises L0's row by 340, L1's by 30 and the CLI and config row by 460. The gate's
row and L5's each give 50 they do not spend, and the package total rises by 730. The sizes are
judgments. Their premise is the estimate in card 1763's journal entry, beside the lines measured there.
L0's and L3's rows keep what the re-platform moved to them, since its cards are still landing.

The work in flight on 2026-12-23 raises L1's row by 190, L2's by 330, L3's by 480 and the CLI and
config row by 300.
L6's row gives 50 it does not spend, and the package total rises by 1,250. The sizes are judgments.
Their premise is the table in card 1921's journal entry: the lines measured on `main` and in the open
pull requests, and an estimate for each other card it names, up to the card workflow (#1600). Work that
table does not name is outside the premise.

The work in flight on 2026-12-25 raises L0's row by 170, L1's by 210, L2's by 100, L3's by 320 and the
CLI and config row by 10. L6's row gives 50 it does not spend, and the package total rises by 760. The
sizes are judgments. Their premise is the table in card 2072's journal entry: the lines measured on
`main` and in the open pull requests, and an estimate for each other card it names. L3's row holds v0's
path and the card workflow together until #2056. Work that table does not name is outside the premise.

Setting judges aside when a maker answers by the pull request's description alone (#2100) raises L0's row by 10, L2's by 140 and L3's by 10, and the package total by 160. Each rise is the lines that card adds to the row, rounded up to the next ten.

Saying what the board holds after the first poll (#1920) raises L3's row by 20 and the CLI and config
row by 40, and the package total by 60. Each rise is the lines that card adds to the row, rounded up
to the next ten.

Keeping the commits a stopped maker never pushed (#2131) raises L0's row by 30, L1's by 10, L2's by 30
and the CLI and config row by 10, and the package total by 80. Each rise is the lines that card adds to
the row, rounded up to the next ten.

Emptying a card's working folders once Rigger has finished with them (#2117) raises L0's row by 20, L1's by 110, L3's by 30 and the CLI and config row by 10, and the package total by 170. Each rise is the lines that card adds to the row, rounded up to the next ten.

Moving the card workflow's choices into `src/scheduling/card-steps.mjs` under `D45`, the work of
cards A and B in flight on 2026-12-27 (#2119, #2120), raises L3's row and the package total by 200
each. The sizes are judgments. Their premise is card A's 72 lines, measured by `npm run
budget:package` in its pull request, and an allowance for card B. Work those cards do not name is
outside the premise.

Judging a pull request from the forge's comparison where its diff read fails (#1571) raises L0's row
by 20. The rise is the 4 lines that card adds to the row and the 11 the row was already short,
rounded up to the next ten. L2's row gives the 20, which it does not spend, so the package total
does not change.

Closing admission at a maker's and a judge's usage limit on the card workflow (#2128), with #2109
beside it, raises L3's row and the package total by 100 each, on 2026-12-29. The sizes are
judgments. Their premise is `src/scheduling/` at 3,046 lines on `main` at `f1b246d3`, measured by
`npm run budget:package`, with about 21 lines from #2128 and about 11 from #2109. Work those cards
do not name is outside the premise.

Removing a scratch directory without holding the event loop, and by a deadline (#2130), raises L1's
row and the package total by 150 each, on 2026-12-29: by 100, and by 50 more on the owner's ruling at
2130#8199694492. The sizes are judgments. Their premise is `src/execution/` at 1,903 lines on `main`
at `f1b246d3`, measured by `npm run budget:package`, and 2,063 at #2130's head. Work that card
does not name is outside the premise.

Reopening admission by itself after a provider's usage limit resets (#2133) raises L3's row by 115,
L2's by 15 and the package total by 130, on 2026-12-30, on the owner's ruling at
2133#8222254981. Each row's rise is the lines by which that card's pull request, merged with `main`
at `390ecac5`, takes the row past its budget, rounded up to the next five; the package total rises by
their sum. `npm run budget:package` measures `src/scheduling/` there at 3,273 lines and
`src/workflow/` without `gate.mjs` at 2,392. Merged with `main` at `b324f8d3`, it raises L3's row by
10 more, on the owner's ruling at 2133#8230465199. L6's row gives the 10, which it does not spend, so
the package total does not change. `npm run budget:package` measures `src/scheduling/` there at 3,283
lines.

Simplifying L3 and L2 with no change in behaviour (#2218) lowers L3's row by 5, L2's row by none and
the package total by 5, on 2026-12-30. `npm run budget:package` measures `src/scheduling/` at 3,283
lines at the merge base and 3,271 at the head, and `src/workflow/` without `gate.mjs` at 2,392 at
both. Each row is the lesser of its row at the merge base and the smallest multiple of ten not below
the layer's count at the head.

Sending two loop-raised ambiguities to a role (#1802) raises L2's row by 25 and L3's by 20, and the
package total by 45. The sizes are judgments. Their premise is the architect's sketch of that card,
measured with `npm run budget:package` on 2026-12-30 over `main` at `f46a198a`. It took L2 from 2,366
lines to 2,378 and L3 from 3,149 to 3,157, and added none to any other row. The last 5 of L2's rise
are for keeping a role's answer for the owner where the forge refuses a call. The architect's sketch
of that, on 2026-12-31, added 3 lines to L2.

Waiting an hour for the first limit after the owner reopens admission during a trial (#2213) raises
L2's row by 5, L3's by 10 and the package total by 15, on 2026-12-31, on the owner's ruling at
2213#8255246183. `npm run budget:package` measures `src/scheduling/` at 3,290 lines at the head,
and `src/workflow/` without `gate.mjs` at 2,397. Each of the two rows is its count rounded up to
the next five, and the package total is the sum of the rows. On 2026-12-31, on the owner's ruling at
2213#8263127714, the gate's row gives 5 lines to L1's, where `npm run budget:package` measures
`src/execution/` at 2,121 lines at the head and `gate.mjs` at 43.

Saying what a maker that delivered nothing left and was refused (#2238) raises L0's row by 20, L1's
by 35 and L2's by 20, and the package total by 75. The sizes are judgments. Their premise is the
architect's sketch of that card, measured with `npm run budget:package` on 2026-12-31 over #2229's
head `0164586b`. It took L0 from 4,217 lines to 4,235, L1 from 2,121 to 2,150, L2 from 2,417 to 2,433
and L3 from 3,288 to 3,289.

#2056 deletes v0's path for a card's work, which the card workflow replaces. Its pull request lowers
L3's row and the package total by the production lines it takes out of `src/scheduling/`, less those it
adds there, as `npm run budget:package` counts them.

The look for closed cards' directories (`R-WORK-85`) raises L0's row by 10 and L1's by 20. L5's row
gives 20 and the CLI and config row 10, which they do not spend, and the package total is unchanged.
The sizes are judgments. Their premise is the lines #2041 measured with `npm run budget:package` on
2026-12-30, with `main` at `390ecac5` merged into it: L0 at 4,217, L1 at 2,118, L5 at 529, and the CLI
and config at 3,189. The merge of #2130's change moved L1's measurement from 1,959. That change added
160 lines to L1 and raised its row by 150, so a rise of 10 for this look no longer fitted.

Claiming through the Temporal Service from `rigger run` and `rigger once` (#2043) raises L3's row by
210, the CLI and config row by 60 and L0's by 20, and the package total by 290. The owner ruled so on
2026-12-31, at 2043#8265644111 and 2043#8267944204, and raised L3's row and the package total by 10
more on 2027-01-01, at 2043#8282171970. `npm run budget:package` measures `src/scheduling/` at 3,519
lines at the head, `src/cli/` and `src/config/` at 3,248, and `src/substrate/` at 4,256, with
#2238's rises beside these. Each rise is
the row's excess over its value at the merge base, rounded up to the next ten.

Taking `rigger run` and `rigger once` through an outage of the Temporal Service (#2045) raises L3's
row by 150, the CLI and config row by 10 and L0's by 10, and the package total by 170. The owner ruled
so on 2026-12-31, at 2045#8265687610, on the architect's estimate at 2045#8265748856.
`npm run budget:package` measures `src/scheduling/` at 3,669 lines at the head, `src/cli/` and
`src/config/` at 3,252, and `src/substrate/` at 4,266. Each rise is the row's excess over its value at
the merge base, rounded up to the next ten.

CI runs one check, against the package total. A layer that grows past its own row is a review
finding rather than a build failure, and the rows are the agreed split rather than one gate each.

A change that would push the package over must delete as much as it adds, or carry a ratified
budget change.

Instruction files carry one budget of their own, covering the root `AGENTS.md` and every nested
one together, checked the same way: one number, one check. Moving text from the root file into a
directory's file therefore changes nothing; only deleting does. The budget is 2,500 words.

Rigger's live instruction pool covers its `.claude/` role prompts and skill instructions. Its
budget is 15,300 words, separate from the `AGENTS.md` budget. The check counts each live file
once. Distribution templates under `templates/claude/` do not spend this pool. Another consumer
sizes its own L4 roles and procedures.

## Where to start reading

Once code exists: `src/workflow/next-action` for what Rigger does with a card,
`src/execution/run` for how it runs anything, and `src/scheduling/tick` for when. A layer's
directory carries an `AGENTS.md` when it has rules that bind work there, and that file holds
nothing else; the layer's vocabulary, decisions and event family are the table above, which it
points at rather than restates.
