<!-- ABOUTME: Spike report for card #1582: whether GitHub's App manifest flow returns to a loopback redirect_url, links a
private App's installation, and leaves an App behind before its code is exchanged, measured on the owner's laptop. -->

# GitHub's App manifest flow on a loopback address

[#1894](https://github.com/williacj/rigger/issues/1894) replaced the laptop's home path in this
report and its evidence, and a digest, byte count or statement of exactness here describes the files as they
stood at `f47f4d5f628b681169dadb9d9188942908331309`.

Card [#1582](https://github.com/williacj/rigger/issues/1582) answers three gaps for
[#1581](https://github.com/williacj/rigger/issues/1581). The spike ran on the owner's laptop, against the owner's
account `williacj`, with the scratch repository williacj/rigger-1582-scratch. The owner clicked through the browser
flow in two sessions, on 2026-12-04 and 2026-12-05.

Every figure is a **measurement** unless it is marked as a judgment. A measurement names its entry in the published
[command record](app-manifest-flow-on-loopback/command-record.txt) as `E<n>`. An entry marked owner-reported is the
owner's text, relayed by the coordinator or posted by the owner. Every App the spike created is deleted.

## Answers to #1581's three gaps

**Does `redirect_url` accept a loopback address?** Two forms work and one does not:

- `http://127.0.0.1:<port>/<path>` works. GitHub accepted R1's manifest. After the owner confirmed, the browser arrived
  at the listener on 127.0.0.1, carrying a `code` and the `state` sent (E18).
- `http://localhost:<port>/<path>` works. GitHub accepted R2, and the browser arrived carrying `code` and the matching
  `state`. It arrived on `::1`, even though the listener was also bound to 127.0.0.1 (E22).
- `http://[::1]:<port>/<path>` does not. GitHub refused R3 with "Error redirect_url must be a valid URL" (owner-reported,
  recorded 22:34:08Z).

The control R4, `https://rigger-1582.invalid/`, was accepted, so the refusals concern the URL and not the manifest
(owner-reported, recorded 22:35:17Z and 22:35:31Z).

A manifest is also refused unless `hook_attributes` carries a `url`, even with `active` false. R1's first attempt was
refused with "Error "url" wasn't supplied." (owner-reported, recorded 22:29:25Z). The owner then amended the manifest
([1582#7426017345](https://github.com/williacj/rigger/issues/1582#issuecomment-7426017345)).

**Can a private App's owner be sent straight to `https://github.com/apps/<slug>/installations/new`?** Yes. For
`rigger-1582-spike-1`, whose code had been exchanged, that URL showed the owner an installation page headed "Install
rigger-1582-spike-1". It offered "All repositories" and "Only select repositories". The owner installed on the scratch
repository alone (owner-reported, recorded 22:39:11Z and 22:39:26Z). The App's own read shows installation 189178501
with `repository_selection` `selected`, covering the scratch repository (E26).

**Does an App exist once the owner confirms, before the code is exchanged?** No. Three cells show it:

- **E1.** E1's App, `rigger-1582-spike-5`, was confirmed at 22:36:21.186Z (E24). Its settings page returned 404 before
  any exchange (owner-reported, recorded 22:41:01Z).
- **N1.** N1's App, `rigger-1582-spike-6`, was never exchanged. Its settings page and its installations page returned
  404 (owner-reported, recorded 22:40:00Z and 22:40:14Z).
- **Exchanges.** Each App that was exchanged carries a `created_at` equal to its exchange time, not its confirmation
  time:
  - `rigger-1582-spike-1` was confirmed 22:31:33Z and exchanged 22:31:48Z; `created_at` 22:31:49Z (E18, E19).
  - `rigger-1582-spike-5` was confirmed 22:36:21Z and exchanged 22:43:57Z; `created_at` 22:43:57Z (E24; P2, see
    "Private items").
  - `rigger-1582-spike-2` was confirmed 22:33:19Z and exchanged 23:33:37Z; `created_at` 23:33:37Z (E22, E30).

**What a never-exchanged code leaves on GitHub.** Nothing that N1 and D1 could find:

- no App page and no installation (N1);
- nothing for the owner to delete, so no removal step and no private key (D1).

The code itself stays exchangeable for at least 3617 s: E2's exchange of a code that old returned 201 and created the
App then (E30). So a code that has not been exchanged is not yet harmless. Whoever holds it can still create the App
until it expires, and this spike did not measure when it expires.

## Recommendations for #1581's structure card

- **`redirect_url`: use `http://127.0.0.1:<port>/<path>`, with the listener bound to 127.0.0.1 alone.** R1 shows it
  works.
  - `localhost` also works, but the browser chose `::1` (E22), so a listener for it must bind both addresses.
  - `[::1]` is refused (R3).
  - The manifest must carry hook_attributes.url, even with `active` false. An unservable .invalid URL was accepted.
- **What would reverse it:** GitHub refusing a 127.0.0.1 `redirect_url`, or a supported browser that does not follow a
  redirect to 127.0.0.1. Only Edge 158 on macOS was measured.
- **Installation route: after the exchange, send the owner to `https://github.com/apps/<slug>/installations/new`.** I1
  shows a private App's owner gets the page and can pick one repository.
- **What would reverse it:** a private App for which that URL returns 404, for example an organization-owned App, which
  is outside this card.
- **Create the App at the exchange, and make the exchange the first thing done with a code.** A process that dies before
  the exchange leaves nothing to clean up (N1, D1). A process that dies after it leaves an App, which the owner deletes
  at `https://github.com/settings/apps/<slug>/advanced`.
- **What would reverse it:** an App appearing on GitHub before its exchange, on any route this card did not measure.
- **Do not use `GET /apps/<slug>` with the owner's `gh` token to check an App exists.** It returned 404 for the owner's
  private App while that App existed (E20 against E21, C0). An existence check needs the App's own JWT, `GET /app`, or
  the owner's settings page.
- **What would reverse it:** a token kind for which `GET /apps/<slug>` returns the owner's private App.
- **Do not assume a code expires at exactly one hour.** A code 3617 s old still exchanged (E30).

## Cells

### Host

- **Measured, E2:** macOS 27.2.1, build 26B131, arm64; Node v26.13.0; gh 2.105.0 (2026-11-17).
- **Browser, measured, E35:** Microsoft Edge 158.0.4370.61. Every callback's User-Agent names "Edg/158.0.0.0" (E14,
  E18).

### R1 to R4

| Cell | `redirect_url` | Accepted by GitHub | Arrived at the listener | `code` | `state` matched | Address |
|---|---|---|---|---|---|---|
| R1 | `http://127.0.0.1:47581/r1` | yes, at the second attempt; the first was refused (see below) | yes: callback at 2026-12-04T22:31:33.290Z (E18) | present | yes | 127.0.0.1 |
| R2 | `http://localhost:47582/r2` | yes | yes: callback at 2026-12-04T22:33:19.996Z (E22) | present | yes | `::1` |
| R3 | `http://[::1]:47583/r3` | no: "Invalid GitHub App configuration / The configuration does not appear to be a valid GitHub App manifest. / Error redirect_url must be a valid URL" (owner-reported, recorded 22:34:08Z) | no callback (E23) | — | — | — |
| R4 | `https://rigger-1582.invalid/` | yes: the owner saw the create page and clicked Create; Edge then showed "Hmmm… can't reach this page / Check if there is a typo in rigger-1582.invalid." (owner-reported, recorded 22:35:17Z and 22:35:31Z) | cannot arrive | — | — | — |

R1's first attempt used the card's original manifest, where `hook_attributes` held `active` false alone. GitHub refused
it with "Invalid GitHub App configuration / The configuration does not appear to be a valid GitHub App manifest. /
Error "url" wasn't supplied." (owner-reported, recorded 22:29:25Z, corrected 22:30:40Z). No App was created; E15
returned 404. The owner's ruling
[1582#7426017345](https://github.com/williacj/rigger/issues/1582#issuecomment-7426017345) set `hook_attributes` to
`{"url": "https://rigger-1582.invalid/hook", "active": false}`, and every App after that used it.

### X0, C0, E3

- **X0 (E19).** The exchange of R1's code `POST https://api.github.com/app-manifests/<code>/conversions` started
  2026-12-04T22:31:48.612Z. The code was 15 s old, measured from the listener's line at 22:31:33.290Z. It returned
  **201**:
  ```json
  {"id": 6065428, "client_id": "<removed>", "slug": "rigger-1582-spike-1", "node_id": "A_kwDOBzomGc4AXI0U",
   "owner": "<removed>", "name": "rigger-1582-spike-1", "description": null,
   "external_url": "https://github.com/williacj/rigger", "html_url": "https://github.com/apps/rigger-1582-spike-1",
   "created_at": "2026-12-04T22:31:49Z", "updated_at": "2026-12-04T22:31:50Z", "webhook_secret": "<removed>",
   "pem": "<removed>", "client_secret": "<removed>", "permissions": {"statuses": "write", "metadata": "read"},
   "events": []}
  ```
- **C0 (E20, E21, and owner-reported at 22:41:01Z).**
  - The planned read, `gh api /apps/rigger-1582-spike-1` with the owner's gh token, returned **404**
    `{"message":"Not Found","documentation_url":"https://docs.github.com/rest/apps/apps#get-an-app","status":"404"}`
    at 22:31:54Z (E20).
  - At 22:31:59Z the App's own JWT read `GET /app` returned 200 with id 6065428 (E21). So the API read does **not** show
    an existing App.
  - Under the card, the read becomes the owner's report of the settings page. `https://github.com/settings/apps/rigger-1582-spike-1`
    showed "Settings / Developer Settings / Settings Developer settings GitHub Apps rigger-1582-spike-1": the App page.
    So the settings-page read shows an existing App, and E1's, N1's and D1's reads use it.
- **E3 (E21).** The same code was exchanged again at 22:31:59.747Z, 26 s old. It returned **404**
  `{"message":"Not Found","documentation_url":"https://docs.github.com/rest/apps/apps#create-a-github-app-from-a-manifest","status":"404"}`.

### I1

- **Page.** `https://github.com/apps/rigger-1582-spike-1/installations/new` showed an installation page headed "Install
  rigger-1582-spike-1". It read "Install on your personal account <display name>@williacj for these repositories" and
  offered "All repositories" and "Only select repositories" (owner-reported, recorded 22:39:11Z).
- **Scratch repository alone: offered, and chosen.** The owner chose "Only select repositories" with
  williacj/rigger-1582-scratch alone (owner-reported, recorded 22:39:26Z). GitHub then showed "Okay,
  rigger-1582-spike-1 was installed on the @williacj account."
- **API read (E26, 22:39:12Z).** It used the App's JWT, filtered, with the account replaced.
  - `GET /repos/williacj/rigger-1582-scratch/installation` returned 200:
    `{"id": 189178501, "app_id": 6065428, "app_slug": "rigger-1582-spike-1", "target_type": "User", "repository_selection": "selected", "created_at": "2026-12-04T22:38:25.000Z"}`.
    The 200 shows the installation covers the scratch repository.
  - `GET /app/installations` returned that one installation, also `selected`.
- **Other URL forms tried for a direct installation link:** none. The first form worked, so the fallback in the click
  list was not used.

### E1, E2, N1

- **E1.** The owner confirmed `rigger-1582-spike-5` at 2026-12-04T22:36:21.186Z, the listener's callback line (E24). Its
  code was held and not exchanged.
  - The settings-page read `https://github.com/settings/apps/rigger-1582-spike-5` showed "404" (owner-reported, recorded
    22:41:01Z; the read fell between 22:40:14Z and 22:41:01Z). That is 4 to 5 minutes after the confirmation, before
    any exchange.
  - The App did not exist.
- **E2.** E2 measures an exchange more than an hour after the code was issued. A defect in the spike's timed wait spent
  E1's code at 456 s instead; "Writes to GitHub" discloses it.
  - The owner amended E2 to use R2's code
    ([1582#7426292008](https://github.com/williacj/rigger/issues/1582#issuecomment-7426292008)).
  - That code was issued 2026-12-04T22:33:19.996Z (E22), and its age was checked first in the same entry: 3618 s.
  - At 23:33:37.189Z its exchange, with the code 3617 s old by the listener's line, returned **201** (E30):
    ```json
    {"id": 6066046, "client_id": "<removed>", "slug": "rigger-1582-spike-2", "node_id": "A_kwDOBzomGc4AXI9-",
     "owner": "<removed>", "name": "rigger-1582-spike-2", "description": null,
     "external_url": "https://github.com/williacj/rigger", "html_url": "https://github.com/apps/rigger-1582-spike-2",
     "created_at": "2026-12-04T23:33:37Z", "updated_at": "2026-12-04T23:33:38Z", "webhook_secret": "<removed>",
     "pem": "<removed>", "client_secret": "<removed>", "permissions": {"statuses": "write", "metadata": "read"},
     "events": []}
    ```
- **N1.** The owner confirmed `rigger-1582-spike-6` at 2026-12-04T22:37:01.591Z (E25), and its code was never exchanged.
  - **Existence.** `https://github.com/settings/apps/rigger-1582-spike-6` showed "404 this is not the page you are
    looking for" (owner-reported, recorded 22:40:00Z), so the App did not exist.
  - **Keys and secrets.** No settings page showed, so it listed no private keys and no client secrets: zero of each.
  - **Installation.** `https://github.com/settings/apps/rigger-1582-spike-6/installations` showed the same 404
    (owner-reported, recorded 22:40:14Z). The App had no installation.

### D1, and every App the spike created

**Never-exchanged Apps.** `rigger-1582-spike-4`'s and `rigger-1582-spike-6`'s codes were never exchanged, and neither
App existed, so there was nothing to delete. No deletion path ran, and none needed a private key; no key was ever
issued.

**Exchanged Apps.** `rigger-1582-spike-1`, `-5` and `-2` were deleted by the owner in the browser. For each, the owner
opened `https://github.com/settings/apps/<slug>/advanced` and clicked "Delete GitHub App" (session-2 steps 1 to 3). The
owner reported "Done"; GitHub's messages were not kept (owner-reported, recorded 04:57:04Z;
[1582#7432277911](https://github.com/williacj/rigger/issues/1582#issuecomment-7432277911)). That path does not use the
App's private key. The keys were held only in the listener's memory, and the deletions did not touch it.

Gone-reads for every App:

| App | id | slug | Read showing it gone | UTC |
|---|---|---|---|---|
| rigger-1582-spike-1 | 6065428 | `rigger-1582-spike-1` | settings page "404" (owner-reported, step 4); App JWT `GET /app` 404 "Integration not found" (E31) | 2026-12-05T04:57:04.734Z (E31); owner read recorded 04:57:34Z |
| rigger-1582-spike-2 | 6066046 | `rigger-1582-spike-2` | as above (E31) | 2026-12-05T04:57:05.139Z (E31); owner read recorded 04:57:34Z |
| rigger-1582-spike-5 | 6065540 | `rigger-1582-spike-5` | as above (E31) | 2026-12-05T04:57:04.955Z (E31); owner read recorded 04:57:34Z |
| rigger-1582-spike-3 | none: refused | — | settings page "404" | owner read recorded 04:57:34Z |
| rigger-1582-spike-4 | none: never exchanged | — | settings page "404" | owner read recorded 04:57:34Z |
| rigger-1582-spike-6 | none: never exchanged | — | settings page "404" | owner read recorded 04:57:34Z |

- **Closing count.** In session 2 the owner opened `https://github.com/settings/apps` themselves, under their ruling
  [1582#7426264687](https://github.com/williacj/rigger/issues/1582#issuecomment-7426264687). They reported **0** Apps
  whose name contains 1582 ([1582#7432277911](https://github.com/williacj/rigger/issues/1582#issuecomment-7432277911)).
  The spike never opened that page.
- **Scratch repository.** It was deleted by the spike engineer, with `gh repo delete williacj/rigger-1582-scratch --yes`.
  A read at 2026-12-05T04:57:06Z returned 404 (E32).
- **Browser history.** The owner did **not** clear the history entries that hold the redirect URLs and their codes
  ([1582#7432277911](https://github.com/williacj/rigger/issues/1582#issuecomment-7432277911)).
  - R1's, R2's and E1's codes in that history are spent (E19, E30, E28).
  - R4's and N1's codes were never exchanged and are still in the history. R4's code reached no listener; N1's was
    dropped with the listener (E33).
  - Whether either would still exchange was not measured. E2 shows a code still exchanges at 3617 s (E30).

## Scope edges, unproved

Each of these was outside the card, and none was measured:

- an organization-owned App;
- a public App;
- WSL, or any host but the owner's laptop;
- any browser other than Edge 158;
- GitHub Enterprise;
- an owner confirming more than an hour after the manifest was POSTed;
- installing a never-exchanged App;
- an `https` loopback `redirect_url`.

## Owner sessions

Two sessions were used. Both were revised in place, and neither revision added a session.

| Session | Click list posted before | Revised list | Statement after: only listed clicks |
|---|---|---|---|
| 1 (2026-12-04) | [1582#7386095781](https://github.com/williacj/rigger/issues/1582#issuecomment-7386095781) | [1582#7426026147](https://github.com/williacj/rigger/issues/1582#issuecomment-7426026147), after R1's first refusal | [1582#7426264687](https://github.com/williacj/rigger/issues/1582#issuecomment-7426264687) |
| 2 (2026-12-05) | [1582#7426273607](https://github.com/williacj/rigger/issues/1582#issuecomment-7426273607) | [1582#7426297545](https://github.com/williacj/rigger/issues/1582#issuecomment-7426297545), after the E2 defect | [1582#7432277911](https://github.com/williacj/rigger/issues/1582#issuecomment-7432277911) |

## Writes to GitHub

| Write | Record | Stated intent before it |
|---|---|---|
| W1: create williacj/rigger-1582-scratch | E8 | [1582#7386053313](https://github.com/williacj/rigger/issues/1582#issuecomment-7386053313) |
| W2 to W7: the owner's confirmations of the six manifests (spike-3 refused; spike-1's first attempt refused) | owner-reported entries, E18, E22, E24, E25 | [1582#7386095183](https://github.com/williacj/rigger/issues/1582#issuecomment-7386095183), revised [1582#7426025777](https://github.com/williacj/rigger/issues/1582#issuecomment-7426025777) |
| W8: exchange spike-1's code (X0) | E19 | [1582#7426025777](https://github.com/williacj/rigger/issues/1582#issuecomment-7426025777) |
| W9: exchange it again (E3) | E21 | [1582#7426025777](https://github.com/williacj/rigger/issues/1582#issuecomment-7426025777) |
| W10: the owner installs spike-1 on the scratch repository | owner-reported, E26 | [1582#7426025777](https://github.com/williacj/rigger/issues/1582#issuecomment-7426025777) |
| W11, first form: exchange spike-5's code, run at 456 s instead of after 23:37:05Z | E28 | [1582#7426273268](https://github.com/williacj/rigger/issues/1582#issuecomment-7426273268) named the write, but at a later time (see below) |
| W11, amended: exchange spike-2's code at 3617 s (E2) | E30 | [1582#7426297244](https://github.com/williacj/rigger/issues/1582#issuecomment-7426297244) |
| W12, W13, W15: the owner deletes spike-1, spike-5 and spike-2 | owner-reported, E31 | [1582#7426297244](https://github.com/williacj/rigger/issues/1582#issuecomment-7426297244) |
| W14: delete the scratch repository | E32 | [1582#7426297244](https://github.com/williacj/rigger/issues/1582#issuecomment-7426297244) |
| Comments on #1582: the stated intents and click lists themselves | E7, E10, E17, E27, E29 | none; each is the statement it posts |

**Writes no stated intent named as made:**

- **E28.** It ran outside its stated time. The background wait loop meant to hold W11 until 23:37:05Z ran under zsh, whose
  `[` rejects `\<`, so it ended at once. The exchange ran at 22:43:57Z, with E1's code 456 s old, and created
  `rigger-1582-spike-5`. It is disclosed in the record after E28, and its command text is item 20 of "Commands run
  outside the recorder".
- **The issue comments listed above.**

No other write is in the record. The pull request that carries this report is written after the record closed.

## Command record

[`docs/spikes/app-manifest-flow-on-loopback/command-record.txt`](app-manifest-flow-on-loopback/command-record.txt) holds:

- every rec.sh entry, E1 to E37, in order with its UTC time;
- the text of every source file the spike ran, in E4 and E16;
- under "Commands run outside the recorder", every other command the spike engineer ran.

Some commands outside the recorder carry a time bounded by neighbouring entries rather than one of their own. The record
says so for each.

The first entry, **E1**, is the read-only firewall read `socketfilterfw --getglobalstate`. Its output is private item
P1.

Two spans in other entries are replaced by fixed placeholders, and the archive keeps the originals: the `gh` token's
scopes in E3 (P3), and the local start times printed by start.sh and `ps` (P4).

## Leftover check (rule 3, E34)

Run 2026-12-05T04:59:11Z, after the last listener ended: running spike listeners **0**, control socket present **no**.

| Listener pid | Started | Exit |
|---|---|---|
| 99906 (dry run) | 2026-12-03T17:09:12.702Z | 2026-12-03T17:09:13.048Z, SIGTERM by recorded pid |
| 241 (session 1, original manifest) | 2026-12-03T17:10:26.729Z | 2026-12-04T22:30:44.322Z, SIGTERM by recorded pid |
| 99856 (session 1 rerun and session 2) | 2026-12-04T22:30:44.580Z | 2026-12-05T04:59:11.600Z, SIGTERM by recorded pid (E33) |

## Secrets search

The final search ran at 2026-12-05T23:27:23Z (E38), after cleanup and after the owner's privacy ruling. It covered:

- the spike directory;
- the archive, including the listener's log and output;
- the four branch files as they then stood;
- the pull request's title and body drafts;
- every comment on #1582, and the card's body.

The pull request did not exist yet.

| Set | Private-key headers (`-----BEGIN … KEY-----`) | Secret or code JSON fields not `<removed>` | `code=` query values |
|---|---|---|---|
| spike directory | 0 | 0 | 0 |
| archive | 0 | 0 | 0 |
| pull request files, title and body | 0 | 0 | 0 |
| #1582 comments and body | 0 | 0 | 0 |

E38 lists every literal `-----BEGIN` in those sets:

- the listener's guard `body.includes('-----BEGIN')`, and its copies in the record;
- the earlier searches E36 and E37, with their output;
- this section;
- the card's acceptance text.

None is a key. The earlier searches E36 and E37 found the same zeros over the drafts as they stood then. After E38, the
branch files changed only by this section's text and by E38's own entry in the command record.

## Private items

The archive is `~/rigger-spike-archive/1582` on the laptop, owner-only.

| Id | Supports acceptance items |
|---|---|
| P1 | the command record's first entry is the read-only read of the firewall state |
| P2 | E1, for `rigger-1582-spike-5`'s id and `created_at`; the "Writes to GitHub" list |
| P3 | the published command record holds every command the spike ran (the token scopes in E3's output) |
| P4 | the published command record holds every command the spike ran; the leftover check (the local start times in E5, E9, E11, E12, E16 and E34) |

No file was set aside under rule 7.
