<!-- ABOUTME: Spike report for card #1766: what GitHub's page listing a user's Apps shows of an installed gate App and of one
created and never installed, and which page tells the two apart, as the owner read them on their laptop. -->

# What GitHub's Apps page shows of an installed App and of one never installed

Card [#1766](https://github.com/williacj/rigger/issues/1766) measures this for
[#1759](https://github.com/williacj/rigger/issues/1759). On 2026-12-17 UTC the owner, `williacj`, read GitHub's pages
for two Apps on that account while both existed:

- **The installed App:** `rigger-gate`, which posts this repository's statuses.
- **The leftover App:** `rigger-1766-spike-1`, id 6260264. The spike created it from a manifest, exchanged its code and
  never installed it.

`E<n>` names an entry in the [command record](what-the-apps-page-shows/command-record.txt). L1, L2, I1 and I2 are
**owner-reported**, in the entry the record heads "Owner-reported, L1 to I2" and the two notes that correct it. The
coordinator transcribed L1, L2, and the labels and buttons beside the account in I1 and I2, from images the owner
supplied. The rest of I1 and I2 is text the owner pasted. The images are not kept as records.
Everything else with an `E<n>` is a measurement by the spike.

## Answers

**The list page does not say which of the two Apps is installed.** On `https://github.com/settings/apps`, each entry
showed a picture, the App's name as a link, and an "Edit" button. The entries differed in the name and the picture, and
neither said whether the App is installed (L1, L2). Whether a picture's pattern relates to installation was not measured.

**Each App's installations page does.** At `https://github.com/settings/apps/<slug>/installations`, `rigger-gate` showed
"Installed" beside the account, and the leftover App showed an "Install" button there (I1, I2). Both addresses opened
directly.

**"Not installed" is not "leftover".** The installations page shows whether an App is installed. It was not shown to say
whether `gate` or a ruleset uses the App (see "Scope edges, unproved").

## Cells

| Cell | Text shown | Controls shown |
|---|---|---|
| L1, `rigger-gate` in the list | `rigger-gate`; no other text | a picture, a blocky pattern; the name, as a link; an "Edit" button |
| L2, `rigger-1766-spike-1` in the list | `rigger-1766-spike-1`; no other text | a picture, a different blocky pattern in different colours; the name, as a link; an "Edit" button |

| Cell | Installation shown | Wording |
|---|---|---|
| I1, `rigger-gate` | yes | "Install rigger-gate"; "Choose an account to install rigger-gate on:"; `@williacj williacj`; beside it, a greyed-out "Installed" label and a button with a gear icon |
| I2, `rigger-1766-spike-1` | no | "Install rigger-1766-spike-1"; "Choose an account to install rigger-1766-spike-1 on:"; `@williacj williacj`; beside it, a green "Install" button |

- **L1 against L2.** The entries differ in the name and the picture. Nothing else in them was reported to differ.
- **I1 against I2.** The pages differ in the name and in what stands beside the account. The heading starts with
  "Install" on both, so the heading does not tell them apart.
- **The leftover App existed before the reads.** Its own `GET /app` returned 200 at 03:05:13Z (E7). The reads were recorded
  after that and before the deletion.

## What would reverse each answer

- **The list page:** evidence that an entry on that page shows whether its App is installed. That could be a label,
  count or control that an installed App's entry shows and a never-installed App's entry lacks, or the reverse. It could
  also be a measurement that an entry's picture depends on whether the App is installed.
- **The installations page:** an App with no installation whose page shows "Installed", or an installed one whose page
  shows "Install" beside the account it is installed on.
- **"Not installed" is not "leftover":** evidence that an App's installations page tells an unused App from one in use.
  That could be a gate App that `gate` and the ruleset use and that was never installed, whose installations page differs
  from I2. It could also be evidence that no such App can exist. Neither was measured.

## For #1759

- **To tell the owner whether an App is installed, name its installations page.** The list page did not say it. The
  address needs the App's slug.
- **Do not treat the "Install" button as proof an App may be deleted.** The scope edges below include Apps that this page
  may show the same way and that are in use.
- **Do not tell the owner to look for the word "Install" alone.** It is in the heading of both pages. "Installed" beside
  the account is what differed.

These are judgments from the four reads. They bind nothing.

## Scope edges, unproved

- an App owned by an organization, an enterprise or another user;
- an installed App that `rigger setup-gate` created, which `rigger-gate` is not;
- a gate App that `gate` and the ruleset use, and that was never installed;
- a leftover App whose credentials the owner later put in `gate`;
- an installed App whose credentials `gate` has since lost;
- any browser but the one the owner used, Edge 159 (E7), and any GitHub page the cells do not name.

## The leftover App's creation and deletion

| Step | What happened | Record |
|---|---|---|
| Confirmed | the browser returned to the listener at 03:05:12Z with the `state` it was sent | E7 |
| Exchanged | `POST /app-manifests/<code>/conversions` returned 201, id 6260264 | E7 |
| Existed | `GET /app` with the App's own JWT returned 200 at 03:05:13Z | E7 |
| Deleted | the owner: "deleted it"; any message GitHub showed was not reported | owner-reported, "steps 8 and 10" |
| Gone | the same `GET /app` returned 404 "Integration not found" at 03:11:43Z | E8 |

## How it ran

**Host (E10).** macOS 27.2.1, build 26B131, arm64; Node v26.13.0; gh 2.105.0.

**Writes.** Each of the three had a comment stating it before the session:
[confirmation](https://github.com/williacj/rigger/issues/1766#issuecomment-7793514256),
[exchange](https://github.com/williacj/rigger/issues/1766#issuecomment-7793514656) and
[deletion](https://github.com/williacj/rigger/issues/1766#issuecomment-7793515007).

**Owner session.** There was one, on this
[click list](https://github.com/williacj/rigger/issues/1766#issuecomment-7793515373). The owner stated: "deleted it, only
clicked what was on the list". Two things departed from the card or the list:

- **Settings pages.** The owner also opened both Apps' settings pages. The list had them only as a fallback after a 404,
  and no 404 occurred. How the owner reached them was not reported. No finding rests on them.
- **Images.** The owner supplied images to the coordinator in place of some typed reads. The paragraph above "Answers"
  says which reads came from them.

**Secrets.** The App's private key, client secret, webhook secret and JWTs were held only in the listener's memory.
The code was too, apart from the owner's browser, which carried it to the listener. The browser's history may still hold
it; it was spent at the exchange. A dry run with fake values leaked none of them (E1, repeated as E4, whose output is P1), and a
search for credential shapes found none in the spike's records, report or drafts (E11, E12).

**Leftover check (E9).** The listener, pid 54454, started at 03:03:45Z, listened on 127.0.0.1:47661 alone, and was ended by
that pid at 03:11:43Z. Its port refused a connection afterwards, and its control socket was gone.

## Private items

| Id | Supports acceptance items |
|---|---|
| P1 | item 9 |

No file was set aside under rule 7.
