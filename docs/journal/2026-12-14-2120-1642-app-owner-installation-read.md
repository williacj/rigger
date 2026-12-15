ABOUTME: Journal for spike #1642: which account a manifest-created user-owned App reports as its owner, what its own
installation read answered before and after installation, and the App's deletion.

# #1642 — Which account owns a manifest-created App, and what its installation read answers

The report is [`docs/spikes/app-owner-and-installation-read.md`](../spikes/app-owner-and-installation-read.md).

## What we learned

- **The exchange already names the owner.** For a user-owned App, the manifest exchange's response carries an `owner`
  object with `type` `User` and the owner's `login`. The App's own `GET /app` names the same owner.
- **The App's own installation read tells installed from not installed.** `GET /repos/<owner>/<repo>/installation` with
  the App's JWT returned 404 before installation and 200, `repository_selection` `selected`, after it.
- **`selected` does not say which repositories.** That the scratch repository was the only one rests on the owner's
  click. Listing them needs an installation token, which this card did not mint.
- **The organization case is still open.** The owner ruled the organization cells not run, so #1581's second assumption
  is unmeasured.

## What failed

Nothing in the run. Two things the owner saw are recorded without explanation. The installation banner said "updated",
where #1582's report quotes "installed". The landing page listed only metadata access, while the API reports
`statuses: write` too.

## Apps created, and their deletion

The spike created one App, `rigger-1642-spike-1`, id 6220611. The owner deleted it in the browser, and the App's own
`GET /app` then returned 404 "Integration not found".

The scratch repository `williacj/rigger-1642-scratch` is left for the owner.
