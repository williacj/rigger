ABOUTME: Card #1949's journal: the owner's session of `rigger setup-gate` against GitHub, on a scratch repository.
Quotes the session that passed, marks each cell it proves, and names the earlier session and its defect.

# `rigger setup-gate` creates, installs and checks a real gate App

On 2026-12-25 (UTC) the whole path passed, on the first try after #1997's fix. The run created an App, saw the
owner's installation of it, and only then wrote the ruleset, which GitHub accepted. The App then posted
`rigger/gate` on a pull request. A second run changed no setting. The undo removed what the session made,
and left the scratch repository with its pull requests, workflow runs and commit statuses.

Built against acceptance digest `084f98fa8fc3b4e29b77a49658681570385ac0b1fa8028e4e2699bba0b63d207`, 18 items,
by `acceptanceDigest` in `src/workflow/marker.mjs` on the live card's body.

**How to read the quotes.** One capture script ran every command from the first `rigger setup-gate` to the
undo's last read, and wrote these lines. A line that opens with a bracketed UTC time is the script's own: `$`
marks a command it ran, and `word:` a word the maker gave it. An indented line that opens with a time is an
event of `.rigger/events.jsonl`, with the event's own time. The other lines are the commands' output, filtered
as the card's "Privacy" says. The placeholders are the card's, and `<owner>` stands for the account that owns
`<scratch>`.

## Before the session

- **The posted commands:** 1949#issuecomment-8052825838. The owner then gave the go: "go, start the live
  session".
- **The tarball:** built with `npm pack` at `869e0a5adc9fecf12dc49faf7caaf22e3ea336ed`, and installed outside
  any checkout. The installed package's `src/package-commit.json` names that commit. It is itself the merge of
  #1997's fix, PR #2017. `git merge-base --is-ancestor` exits 0 for that merge and the tarball's commit, and
  for the tarball's commit and `origin/main`.

## The first run

```text
[2026-12-25T02:31:20Z] the session starts; its steps run on <scratch>, a public repository
[2026-12-25T02:31:20Z] this host's clock is 1 s ahead of GitHub's
[2026-12-25T02:31:21Z] read before step 1: 0 rulesets and 0 event policies on <scratch>
[2026-12-25T02:31:22Z] $ rigger setup-gate
[2026-12-25T02:31:22Z] caffeinate holds the machine awake until this run ends
rigger setup-gate: earlier Apps may exist on GitHub: Apps GitHub created under <owner> from an earlier run's request for <scratch>. It cannot tell whether any does; look for them where GitHub lists the Apps of <owner> at https://github.com/settings/apps
rigger setup-gate: confirm the gate App's creation in the browser, at http://127.0.0.1:<port>/; it waits for that confirmation until one hour from now
rigger setup-gate: GitHub created the gate App <slug> (<app-id>), owned by <owner>; its owner deletes it at https://github.com/settings/apps/<slug>/advanced
rigger setup-gate: it has not yet written the ruleset requiring rigger/gate, and writes it once it sees the App installed; if this run stops before then, install the App, then run rigger setup-gate again in this checkout
rigger setup-gate: install the App <slug> on <scratch> alone, at https://github.com/apps/<slug>/installations/new; it waits for that until one hour from now
[2026-12-25T02:31:53Z] the first read of the installation has its call.end
[2026-12-25T02:31:53Z] opened the installation page (exit 0)
rigger setup-gate: made the gate's settings hold on <scratch>
  wrote the environment gate, with can_admins_bypass false and selected branches
  wrote the deployment-branch policy admitting main in gate
  wrote the variable GATE_APP_ID in gate, holding <app-id>
  wrote the secret GATE_APP_PRIVATE_KEY in gate
  wrote the Actions event policy "rigger gate events"
  wrote the ruleset "rigger gate" requiring rigger/gate on the default branch
  it saw the App <slug> installed on <scratch>
  the App remains on GitHub, and a later run given no App id keeps it
[2026-12-25T02:32:14Z] exit status 0
```

The owner's words after creating and installing the App: "first two steps are done".

The run's `settings.created` events, and its `call.end` events with `system` `forge` and `side` `app` or
`settings-write`, in stream order:

```text
[2026-12-25T02:32:14Z] the first run's settings.created events, and its call.end events of the app and settings-write sides, in stream order:
  2026-12-25T02:31:51.243Z call.end side=app outcome=ok
  2026-12-25T02:31:51.537Z call.end side=settings-write outcome=ok
  2026-12-25T02:31:51.789Z call.end side=settings-write outcome=ok
  2026-12-25T02:31:52.274Z call.end side=settings-write outcome=ok
  2026-12-25T02:31:52.725Z call.end side=settings-write outcome=ok
  2026-12-25T02:31:53.047Z call.end side=settings-write outcome=ok
  2026-12-25T02:31:53.048Z settings.created kind=policy
  2026-12-25T02:31:53.232Z call.end side=app outcome=ok
  2026-12-25T02:32:03.411Z call.end side=app outcome=ok
  2026-12-25T02:32:13.990Z call.end side=app outcome=ok
  2026-12-25T02:32:14.407Z call.end side=settings-write outcome=ok
  2026-12-25T02:32:14.407Z settings.created kind=ruleset
[2026-12-25T02:32:14Z] those with side app: 4; the order the card gives, and nothing else: yes
[2026-12-25T02:32:14Z] from the App's creation to the ruleset's write, each by its call.end: 23.2 s
```

Four have `side` `app`: the App's creation, two reads that showed no installation, and the read that saw it.

## The gate line, the ruleset and the status

```text
[2026-12-25T02:32:14Z] $ rigger doctor
  ok         gate check required: rigger/gate is required on main; environment gate, GATE_APP_ID and GATE_APP_PRIVATE_KEY pass; Actions event policy "rigger gate events" covers .github/workflows/rigger-gate.yml and allows its events
[2026-12-25T02:32:21Z] exit status 1
[2026-12-25T02:32:21Z] $ gh api repos/<scratch>/rulesets/<id>
enforcement: active
rigger/gate is pinned to the App id GATE_APP_ID holds: yes
```

`doctor` exited 1 while its gate line passed. The script captured none of its other lines, because they can
name private things. So this entry does not say which other check did not pass.

```text
[2026-12-25T02:32:23Z] gh api repos/<scratch>/git/refs -X POST: done
[2026-12-25T02:32:24Z] gh api repos/<scratch>/contents/trial.md -X PUT: done
[2026-12-25T02:32:25Z] gh api repos/<scratch>/pulls -X POST: done
[2026-12-25T02:33:48Z] $ gh api repos/<scratch>/commits/<head>/statuses
context: rigger/gate
state: failure
creator: <slug>[bot]
[2026-12-25T02:33:48Z] the creator is the App the first run created: yes
```

The state is `failure`, and the card takes any state. What the status shows is that the App could post it.

## The second run

```text
[2026-12-25T02:33:48Z] $ rigger setup-gate
rigger setup-gate: made the gate's settings hold on <scratch>
  it keeps the App <app-id> that GATE_APP_ID in gate names; it cannot tell whether the App <app-id> is installed on the repository
[2026-12-25T02:33:53Z] exit status 0
[2026-12-25T02:33:53Z] the second run's call.end events with side settings-write: 0; its settings.created events: 0
[2026-12-25T02:33:53Z] EVIDENCE CAPTURED: steps 1 to 4 passed
```

## The undo

The script opened the page where the App's owner deletes it. The owner was asked to delete it there and to say
when it was done. The owner's answer: "done".

```text
[2026-12-25T02:34:14Z] word: delete
[2026-12-25T02:34:14Z] opened the deletion page (exit 0)
[2026-12-25T02:34:56Z] word: undo
[2026-12-25T02:34:56Z] undo: starts
[2026-12-25T02:34:58Z] gh api repos/<scratch>/pulls/2 -X PATCH (state=closed): done
[2026-12-25T02:34:59Z] gh api repos/<scratch>/git/refs/heads/gate-trial -X DELETE: done
[2026-12-25T02:35:00Z] gh api repos/<scratch>/rulesets/<id> -X DELETE, by the id its run's settings.created event holds: done
[2026-12-25T02:35:01Z] gh api repos/<scratch>/actions/policies/<id> -X DELETE, by the id its run's settings.created event holds: done
[2026-12-25T02:35:02Z] workflow runs still going: none, of 1
[2026-12-25T02:35:02Z] gh api repos/<scratch>/environments/gate -X DELETE: done
[2026-12-25T02:35:03Z] read environments/gate: gone
[2026-12-25T02:35:03Z] read environments/gate/variables/GATE_APP_ID: gone
[2026-12-25T02:35:03Z] read environments/gate/secrets/GATE_APP_PRIVATE_KEY: gone
[2026-12-25T02:35:03Z] read rulesets (the whole list, empty): gone
[2026-12-25T02:35:04Z] read actions/policies (the whole list, empty): gone
[2026-12-25T02:35:04Z] read git/ref/heads/gate-trial: gone
[2026-12-25T02:35:05Z] read pulls/2: closed
[2026-12-25T02:35:05Z] undo: every read shows it gone
```

williacj/rigger's own gate settings, read before step 1 and after the undo, and compared with `cmp`:

```text
2026-12-25T02:30:07Z read williacj/rigger's gate settings: 8 reads
2026-12-25T02:35:09Z read williacj/rigger's gate settings: 8 reads
2026-12-25T02:35:09Z cmp: the two reads of williacj/rigger's gate settings are the same
```

## What the session proves

| Card | Cell | Quoted output that shows it |
|---|---|---|
| C1 | each confirmed write | the six lines of the first run that open with `wrote`, and the gate line's `ok` |
| C1 | `settings.created` for the ruleset and the policy | the second run keeps the App, exits 0 with no refusal, and has no `settings-write` and no `settings.created` event |
| C4 | a confirmed creation of the App, and its key loading | `GitHub created the gate App <slug> (<app-id>)`, and the status, whose creator is that App |
| C4 | an installation read answering installed | `it saw the App <slug> installed on <scratch>` |
| C5 | the receiver taking the browser's confirmation over the loopback | the confirmation address at `127.0.0.1`, then `GitHub created the gate App` |
| C5 | `/usr/bin/open` exiting 0 with the address | the first run's output, whole above, which does not say it could not open a browser |
| C6b | the run's order up to its first write | the first run's output: the earlier Apps, the confirmation address, then the App created; and the event list, where the first `settings-write` comes after the first `app` |
| C7 | the page `R-GATE-113` names installs the App on the configured repository | `opened the installation page (exit 0)`, the owner's words, then `it saw the App <slug> installed on <scratch>` |
| C7 | a read made before the installation showing none, and the run going on (`R-GATE-106`'s 404) | the four `app` events: two reads came between the creation and the read that saw the App, and the run went on after each |
| C7 | the wait ending on the installation (`R-GATE-114`, `R-GATE-115`) | the first run's last lines and its `exit status 0` |
| #1997 | the ruleset written once, after the read that saw the App, and accepted | the one `settings-write` event after the last `app` event, with outcome `ok`, then `settings.created kind=ruleset`; and `enforcement: active` in the ruleset read back |

From the App's creation to the ruleset's write took 23.2 seconds, by the two `call.end` events. The session
shows nothing of a shorter time. The card's "What it leaves unproved" lists what else it does not show.

## Earlier sessions

There was one, on 2026-12-24, from a tarball of `2e6e0db694b52ee3d6ae554be5bed2ab5b931132`. It did not pass:
GitHub refused the ruleset with a 422, because the run sent it before the App was installed. #1997 is the card
of that defect, and this session's tarball holds its fix. No quote here is from that session.
