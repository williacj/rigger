<!-- ABOUTME: Spike report for card #1642: which account a manifest-created user-owned App reports as its owner, and
what the App's own read of its installation answers before and after it is installed, measured on the owner's laptop. -->

# Which account owns a manifest-created App, and what its installation read answers

Card [#1642](https://github.com/williacj/rigger/issues/1642) measures two facts for
[#1643](https://github.com/williacj/rigger/issues/1643), taken from #1581's journal,
`docs/journal/2026-12-07-1327-1581-gate-app-one-confirmation.md`, "Assumptions to falsify". The spike ran on the owner's
laptop, against the owner's account `williacj`, with the scratch repository williacj/rigger-1642-scratch. It created
one App, `rigger-1642-spike-1`. The owner clicked through the browser flow in one session, on 2026-12-14, from 20:57Z to
21:03Z.

Every figure is a **measurement** unless it is marked as a judgment. A measurement names its entry in the published
[command record](app-owner-and-installation-read/command-record.txt) as `E<n>`. An entry marked owner-reported is the
owner's report as the coordinator relayed it, recorded at the UTC time given. Comment times are E21's reads.

The owner's step-3 reads are the coordinator's text summary of a screenshot the spike never received (note recorded 21:04:03Z).

## Answers

**#1581's first assumption: a run can learn which account owns the App it created.** It holds for a user-owned App.
The exchange's response itself carries an `owner` object, with `type` `User` and `login` `williacj` (U1, E13). The App's
own read `GET /app`, with a JWT signed by the App's key before any installation, names the same owner, with `type`
`User` and `login` `williacj` (U2, E14). So a run learns the owner from the exchange, with no further request, and can
confirm it later with the App's own credentials.

**#1581's second assumption: an organization-owned App has a page from which its owner installs it on one of the
organization's repositories.** Unmeasured. No organization was available, and the owner ruled that the organization
cells are not run ([1642#7529550421](https://github.com/williacj/rigger/issues/1642#issuecomment-7529550421)). O3 is the
cell that would answer it.

**Does the App's own read of its installation on the scratch repository answer differently before and after
installation?** Yes. Before installation, `GET /repos/williacj/rigger-1642-scratch/installation` returned **404** "Not
Found" (U3, E15). After the owner installed the App on the scratch repository alone, the same read returned **200** with
installation 192966737 and `repository_selection` `selected` (U4, E16).

## What would reverse each answer

- **The first assumption.** It would be reversed by an exchange response or a `GET /app` answer that has no `owner`
  object, or names an account other than the one that confirmed the manifest. Neither was seen for a user-owned App. An
  organization-owned App was not measured, so its `owner` object may differ: `type` `Organization` is what I would
  expect, but that is a judgment with no measurement behind it.
- **The second assumption.** It stays unmeasured until O3 runs: the owner of an organization-owned App opening
  `https://github.com/apps/<slug>/installations/new`.
- **The difference between U3 and U4.** It would be reversed by a 200 before installation, or a 404 after it, for the
  same request. Only one App and one repository were measured. A 404 was not shown to mean "not installed" alone. The
  read may answer 404 for other reasons, such as a repository that does not exist; no cell measured them (see "Scope
  edges").

## Recommendations for #1643

- **Take the owner from the exchange response's `owner` object.** U1 shows it is there, with `type` and `login`. A
  separate `GET /app` is not needed, though U2 shows it gives the same answer.
- **Check the installation with the App's own JWT, `GET /repos/<owner>/<repo>/installation`.** U3 and U4 show it tells
  "not yet installed" (404) from "installed" (200) for a user-owned App.
- **Do not assume the 404 means only "not installed".** No cell measured a refusal or failure for any other reason.
  #1643's states table needs that state, and it is unproved here.
- **Do not assume `repository_selection` `selected` means the configured repository alone.** It says the owner chose
  repositories; the 200 says the configured repository is among them. That it was the scratch repository alone rests on
  the owner's click (step 3), not on this read. Listing the repositories needs an installation token, and minting one is
  a write this card did not list.
- **Do not assume anything about an organization-owned App.** O1 to O5 were not run.

## Cells

### Host

- **Measured, E2:** macOS 27.2.1, build 26B131, arm64; Node v26.13.0; gh 2.105.0 (2026-11-17).
- **Browser, measured, E19:** Microsoft Edge 158. The form page's and the callback's User-Agent end
  "Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0". The same string reads "Intel Mac OS X 10_15_7", which does not match
  E2, the host's own read.

### The manifest

The listener served one form (E12). The browser POSTed this manifest to `https://github.com/settings/apps/new` with a `state` the
listener generated (E6, which shows the manifest from the dry run of the same source, E4):

```json
{"name": "rigger-1642-spike-1", "url": "https://github.com/williacj/rigger",
 "hook_attributes": {"url": "https://rigger-1642.invalid/hook", "active": false},
 "redirect_url": "http://127.0.0.1:47641/u1", "public": false,
 "default_permissions": {"statuses": "write", "metadata": "read"}}
```

The callback arrived at 2026-12-14T20:57:30.385Z (E13) on 127.0.0.1:47641, carrying `code` and a `state` that matched
the one sent (E19). The arrival page read "Spike 1642: U1 arrived" / "Arrived 2026-12-14T20:57:30.385Z. Wait for the
next step." (owner-reported, recorded 20:57:56Z). No macOS prompt was reported.

### U1 (E13)

The exchange `POST https://api.github.com/app-manifests/<code>/conversions` started 2026-12-14T20:57:56.292Z. The
code had reached the listener at 20:57:30.385Z, 25.907 s earlier. The exchange returned **201**.
The listener reported `owner_present` true and `owner_kind` `object`. The body, with the secret fields and the `owner` object filtered inside the listener:

```json
{"id": 6220611, "client_id": "<removed>", "slug": "rigger-1642-spike-1", "node_id": "A_kwDOBzomGc4AXutD",
 "owner": {"login": "williacj", "id": "<removed>", "node_id": "<removed>", "avatar_url": "<removed>",
  "gravatar_id": "<removed>", "url": "<removed>", "html_url": "<removed>", "followers_url": "<removed>",
  "following_url": "<removed>", "gists_url": "<removed>", "starred_url": "<removed>",
  "subscriptions_url": "<removed>", "organizations_url": "<removed>", "repos_url": "<removed>",
  "events_url": "<removed>", "received_events_url": "<removed>", "type": "User", "user_view_type": "<removed>",
  "site_admin": "<removed>"},
 "name": "rigger-1642-spike-1", "description": null, "external_url": "https://github.com/williacj/rigger",
 "html_url": "https://github.com/apps/rigger-1642-spike-1", "created_at": "2026-12-14T20:57:56Z",
 "updated_at": "2026-12-14T20:57:57Z", "webhook_secret": "<removed>", "pem": "<removed>",
 "client_secret": "<removed>", "permissions": {"statuses": "write", "metadata": "read"}, "events": []}
```

- The exchange's response carried an `owner` object: **yes**.
- Its `type`: **`User`**.
- Its `login` equalled `williacj`: **yes**. The filter keeps `login` only where it is `williacj`, and here it was kept.

### U2 (E14)

`GET /app` at 2026-12-14T20:57:59.967Z, with a JWT whose iat is 20:56:59Z and exp 21:06:59Z, returned **200**:

```json
{"id": 6220611, "client_id": "<removed>", "slug": "rigger-1642-spike-1", "node_id": "A_kwDOBzomGc4AXutD",
 "owner": {"login": "williacj", "id": "<removed>", "node_id": "<removed>", "avatar_url": "<removed>",
  "gravatar_id": "<removed>", "url": "<removed>", "html_url": "<removed>", "followers_url": "<removed>",
  "following_url": "<removed>", "gists_url": "<removed>", "starred_url": "<removed>",
  "subscriptions_url": "<removed>", "organizations_url": "<removed>", "repos_url": "<removed>",
  "events_url": "<removed>", "received_events_url": "<removed>", "type": "User", "user_view_type": "<removed>",
  "site_admin": "<removed>"},
 "name": "rigger-1642-spike-1", "description": null, "external_url": "https://github.com/williacj/rigger",
 "html_url": "https://github.com/apps/rigger-1642-spike-1", "created_at": "2026-12-14T20:57:56Z",
 "updated_at": "2026-12-14T20:57:57Z", "permissions": {"metadata": "read", "statuses": "write"}, "events": [],
 "installations_count": 0}
```

- The App's own read named an owner: **yes**, with `type` **`User`**.
- That owner's `login` was `williacj`: **yes**.

### U3 (E15)

`GET /repos/williacj/rigger-1642-scratch/installation` at 2026-12-14T20:58:00.482Z, with a JWT whose iat is 20:57:00Z
and exp 21:07:00Z, before any installation, returned **404**:

```json
{"message": "Not Found",
 "documentation_url": "https://docs.github.com/rest/apps/apps#get-a-repository-installation-for-the-authenticated-app",
 "status": "404"}
```

### U4 (E16)

**The installation (owner-reported, recorded 21:02:16Z).** The owner opened
`https://github.com/apps/rigger-1642-spike-1/installations/new`.
- Its heading named "rigger-1642-spike-1", and it offered "Only select repositories". The owner chose that, with
  williacj/rigger-1642-scratch selected, and clicked Install.
- The landing page was the user-settings installation page. Its banner read "Okay, rigger-1642-spike-1 was updated for
  the @williacj account."
- It showed "Installed 1 minute ago · Developed by williacj · App settings · https://github.com/williacj/rigger".
- Under "Permissions" it showed "Read access to metadata".
- The repository list was not in the relayed view.

**The read.** The same command as U3, `./ctl.sh 'repo-installation?cell=u1'`, ran at 2026-12-14T21:02:17.049Z. Its JWT's
iat is 21:01:17Z and exp 21:11:17Z. It returned **200**:

```json
{"id": 192966737, "client_id": "<removed>",
 "account": {"login": "williacj", "id": "<removed>", "node_id": "<removed>", "avatar_url": "<removed>",
  "gravatar_id": "<removed>", "url": "<removed>", "html_url": "<removed>", "followers_url": "<removed>",
  "following_url": "<removed>", "gists_url": "<removed>", "starred_url": "<removed>",
  "subscriptions_url": "<removed>", "organizations_url": "<removed>", "repos_url": "<removed>",
  "events_url": "<removed>", "received_events_url": "<removed>", "type": "User", "user_view_type": "<removed>",
  "site_admin": "<removed>"},
 "repository_selection": "selected",
 "access_tokens_url": "https://api.github.com/app/installations/192966737/access_tokens",
 "repositories_url": "https://api.github.com/installation/repositories",
 "html_url": "https://github.com/settings/installations/192966737", "app_id": 6220611,
 "app_slug": "rigger-1642-spike-1", "target_id": "<removed>", "target_type": "User",
 "permissions": {"metadata": "read", "statuses": "write"}, "events": [],
 "created_at": "2026-12-14T21:00:46.000Z", "updated_at": "2026-12-14T21:02:17.000Z", "single_file_name": null,
 "has_multiple_single_files": false, "single_file_paths": [], "suspended_by": null, "suspended_at": null}
```

`target_id` is the account's numeric id, removed by the filter.

- **The installation's repository selection:** `selected`.
- **U3 against U4.** Both entries use method `GET` and path `/repos/williacj/rigger-1642-scratch/installation`, and both
  run the same command. The two requests differ in three values only (E15, E16):
  - their UTC time, 20:58:00.482Z against 21:02:17.049Z;
  - their JWT's issue time, iat 20:57:00Z against 21:01:17Z, which the listener sets a minute before it signs (E4);
  - their JWT's expiry, exp 21:07:00Z against 21:11:17Z. The listener derives it from the issue time, always ten minutes
    later (E4).

Two things were observed and are not explained:
- The installation's `updated_at`, 21:02:17Z, is the second of the U4 read itself (E16).
- The landing page listed "Read access to metadata" (owner-reported, recorded 21:02:16Z), while the read reports
  `statuses: write` as well (E16).

### O1 to O5

**Not run.** The owner ruled on 2026-12-08 (E21) that no organization is available for this spike, and that the user-owned
cells alone run ([1642#7529550421](https://github.com/williacj/rigger/issues/1642#issuecomment-7529550421)). Under
#1643's states table, the organization case goes to the owner for a ruling.

## Scope edges, unproved

Each of these was outside the card, and none was measured:

- every organization cell, O1 to O5;
- an organization member who is not an owner;
- an enterprise-owned App, and GitHub Enterprise;
- an installation a person other than the App's owner requests;
- any host but the owner's laptop, and any browser but the one the owner uses, Edge 158;
- an App installed on every repository;
- an App installed on another repository and not the scratch repository (#1643's states table);
- an App installed on the scratch repository and other repositories (#1643's states table);
- the App's own read of its installation refused or failing for a reason other than the App not being installed
  (#1643's states table).

## Every App the spike created, and its deletion

The spike created one App. The owner deleted it at `https://github.com/settings/apps/rigger-1642-spike-1/advanced`, in
session 1, step 5.

| App | id | slug | Read showing it existed | Read showing it gone | UTC of the gone-read |
|---|---|---|---|---|---|
| rigger-1642-spike-1 | 6220611 | `rigger-1642-spike-1` | App JWT `GET /app` 200 (E14); settings page "Settings / Developer settings / GitHub Apps / rigger-1642-spike-1" (owner-reported, step 4) | App JWT `GET /app` 404 "Integration not found" (E17); settings page 404 (owner-reported, step 6) | 2026-12-14T21:03:30.660Z (E17); owner read recorded 21:03:30Z |

- **What GitHub said at the deletion:** it was not noted by the owner (owner-reported, recorded 21:03:52Z).
- **The owner's words for steps 4 to 6:** "Settings Developer settings GitHub Apps rigger-1642-spike-1, 404". The
  coordinator read the first part as step 4's heading and "404" as step 6's (owner-reported, recorded 21:03:30Z).
- **The scratch repository.** williacj/rigger-1642-scratch was **not deleted**. It is left for the owner, as the card
  allows and the coordinator ruled (note recorded 21:04:03Z). It still existed at E21. The spike did not widen the `gh` token's scopes.

## Owner sessions

One session was used, so session 2 did not run. The click list's first step covers the firewall prompt.

| Session | Click list posted before | Statement after: only listed clicks |
|---|---|---|
| 1 (2026-12-14, 20:57Z to 21:03Z) | [1642#7681578164](https://github.com/williacj/rigger/issues/1642#issuecomment-7681578164), created 2026-12-13T22:22:33Z | [1642#7713842539](https://github.com/williacj/rigger/issues/1642#issuecomment-7713842539), created 2026-12-14T21:04:26Z |

The list was not revised. The listener started at 19:56:27.853Z (E12), before step 1.

## Writes to GitHub

| Write | Record, with its UTC time | Stated intent before it, and its `created_at` |
|---|---|---|
| W1: create williacj/rigger-1642-scratch | E9, started 2026-12-13T22:21:54Z; repository `created_at` 22:21:55Z | [1642#7681566866](https://github.com/williacj/rigger/issues/1642#issuecomment-7681566866), 2026-12-13T22:21:50Z |
| W2: the owner confirms the manifest for `rigger-1642-spike-1` | the callback it caused, at 2026-12-14T20:57:30.385Z (E13, E19); owner-reported, recorded 20:57:56Z | [1642#7681572943](https://github.com/williacj/rigger/issues/1642#issuecomment-7681572943), 2026-12-13T22:22:13Z |
| W3: exchange that App's code (U1) | E13, the exchange started 2026-12-14T20:57:56.292Z | [1642#7681572943](https://github.com/williacj/rigger/issues/1642#issuecomment-7681572943), 2026-12-13T22:22:13Z |
| W4: the owner installs the App on the scratch repository alone | installation `created_at` 2026-12-14T21:00:46Z (E16); owner-reported, recorded 21:02:16Z | [1642#7681572943](https://github.com/williacj/rigger/issues/1642#issuecomment-7681572943), 2026-12-13T22:22:13Z |
| W5: the owner deletes the App | after E16 (21:02:17Z) and before E17 (21:03:30.660Z); owner-reported, recorded 21:03:30Z | [1642#7681572943](https://github.com/williacj/rigger/issues/1642#issuecomment-7681572943), 2026-12-13T22:22:13Z |

- **Not made:** the scratch repository's deletion, as "Every App the spike created" says.
- **Comments on #1642:** E8, E10 and E11 posted the stated intents and the click list. The card does not count comments
  as writes.
- **No other write** is in the record.

## Command record

[`docs/spikes/app-owner-and-installation-read/command-record.txt`](app-owner-and-installation-read/command-record.txt)
holds the following:
- **The recorder's entries.** Every rec.sh entry, from E1, in order with its UTC time.
- **The owner's reports and the notes,** each at its recorded UTC time.
- **The source text.** The text of every source file the spike ran, with its SHA-256, in E4.
- **Two commands run outside the recorder that wrote to GitHub:** the push of 78d5594a and the opening of #1742. Their
  text is exact but for two directories. Their own start times were not captured, so the record gives the forge's times
  (E21).
- **The other commands,** named by class.

**What is held back or replaced:**
- E1 is the read-only firewall read `socketfilterfw --getglobalstate`. Its output is in the archive only.
- E2's two tool locations were replaced by a placeholder after capture, under the owner's ruling
  ([1642#7722094952](https://github.com/williacj/rigger/issues/1642#issuecomment-7722094952)).
- The two commands run outside the recorder have a placeholder for the home directory and for the session's scratch
  directory.

## Secrets

- **Where they were held.** The private key, the client secret, the webhook secret, the code and each JWT were held only
  in the memory of the recorded listener, pid 98331. That process exchanged the code and made the App's own reads
  itself.
- **What the agent saw.** Its context received only the filtered answers.
- **What remains.** The listener ended at 21:03:38Z (E18). It wrote none of them to a file.
- **The browser's history.** It holds the redirect URL, with the code included. E13 exchanged that code.

## Leftover check (rule 3, E18)

Run 2026-12-14T21:03:38Z, after the listener ended. Running spike listeners: **0**. Control socket present: **no**.

| Listener pid | Started | Exit |
|---|---|---|
| 30646 (dry run, E6) | 2026-12-13T22:21:41.970Z | 2026-12-13T22:21:42.484Z, SIGTERM by recorded pid |
| 98331 (session 1) | 2026-12-14T19:56:27.853Z | 2026-12-14T21:03:38.717Z, SIGTERM by recorded pid (E18) |

## Secrets search

E23 ran at 2026-12-15T15:12:13Z, after every edit to the pull request's files but two: its own record entry, and this
section. It prints the SHA-256 of each of those files as it read them, so a reader can repeat its two cuts and compare.

It looks for two things. One is a secret or code field in any key-and-value form, where only the exact value `<removed>`
counts as clean. The other is the shape of a private key, a JWT, a GitHub token, an App client id, and the 40-character
hexadecimal strings that are not a git object of this repository.

| Set | Fields holding anything but `<removed>` | Key, JWT, token and client id shapes | 40-character hexadecimal strings that are not git objects |
|---|---|---|---|
| this pull request's files | 5 | 0 | 0 |
| the 12 comments on #1642 | 0 | 0 | 0 |
| the 2 comments on #1742, with its title and body | 3 | 0 | 0 |
| the spike directory | 5 | 0 | 0 |
| the archive, without the output of two failed test-suite runs | 5 | 0 | 0 |
| the output of those two runs | 463 | 0 | 594 |

E23 prints every field it matched:
- **The 5 in each of three sets** are the spike's own source text. Four are the fake values in filtercheck.mjs, and one
  is the listener's line that returns a variable named `t`.
- **The 3 on #1742** are example values in the two verdicts.
- **The 463** are the test suite's `code` fields: numbers, error names, the word LATE, null, and a placeholder object.

The 594 strings, and 5779 long base64 runs in the same output, were counted and not identified one by one. That output is
not published. The listener that held the secrets had ended before either run (E18).

E23 also found the dry run's fake code (E6) once as a `code=` query value in this pull request's files, and once in the
archive.

E23 replaces E22. E22's pattern missed plain-text fields. Its digest of the report also stopped matching when this
section's heading changed after it ran.

## Private items

The archive is `~/rigger-spike-archive/1642` on the laptop, owner-only.

| Id | Supports acceptance items |
|---|---|
| P1 | none |
| P2 | none |
| P3 | none |
| P4 | none |

No file was set aside under rule 7.
