ABOUTME: Journal for spike #1766: GitHub's list of a user's Apps does not say whether an App is installed, and each App's
installations page does.

# #1766 — What GitHub's Apps page shows of an installed App and of one never installed

The report is [`docs/spikes/what-the-apps-page-shows.md`](../spikes/what-the-apps-page-shows.md).

## What we learned

- **The list page does not say whether an App is installed.** The owner saw a picture, the name and an "Edit" button for
  both the installed App and the one never installed. The pictures differed too. Whether a picture relates to installation
  was not measured.
- **The App's installations page does.** `https://github.com/settings/apps/<slug>/installations` showed "Installed" beside
  the account for one, and an "Install" button for the other.
- **Not installed does not mean unused.** A gate App in use that was never installed was not measured.

## What failed

- **The owner's reads did not arrive as the card planned.** Some came as images, and the owner also opened both Apps'
  settings pages. The report discloses both. A later click list could ask for typed words and name the settings page as one
  not to open.
- **The form page first sent `referrer-policy: no-referrer`.** That makes a browser post the form with `Origin: null`. It was
  removed before the session, because the manifest forms GitHub accepted in #1582 and #1642 set no such policy. Whether
  GitHub would refuse the form with it was not measured.

## App created, and its deletion

The spike created one App, `rigger-1766-spike-1`, id 6260264. The owner deleted it, and its own `GET /app` then returned
404 "Integration not found".
