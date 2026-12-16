ABOUTME: Journal for spike #1582: what GitHub's App manifest flow did on loopback addresses, which Apps the spike created, and that each was deleted.

# #1582 — The App manifest flow on a loopback address

The report is [`docs/spikes/app-manifest-flow-on-loopback.md`](../spikes/app-manifest-flow-on-loopback.md).

## What we learned

- **127.0.0.1 and localhost come back; [::1] is refused.** With `localhost`, Edge reached the listener on `::1`. A
  listener for that form has to bind both addresses.
- **A manifest needs `hook_attributes.url`, even with the webhook inactive.** Without it, GitHub refuses the whole
  manifest with "url wasn't supplied".
- **An App comes into being at the code's exchange, not at the owner's confirmation.** A confirmed App whose code is never
  exchanged leaves nothing to delete. Its code still exchanged more than an hour later, and the App appeared then.
- **The owner's `gh` token cannot see the owner's private App** through `GET /apps/<slug>`. The App's own JWT, or its
  settings page, can.
- **A private App's `installations/new` page works for its owner.** It offers a single repository.

## What failed

- **The card's manifest was refused as written.** The owner amended it in the session, which cost one revised click
  list.
- **A timed wait compared strings with `[ a \< b ]` under zsh, which rejects it.** The loop ended at once, and spent
  E1's code at 456 s instead of after an hour. The owner moved E2 to R2's code. Timed waits now compare epoch seconds,
  and the age check runs in the same command as the write it guards.

## Apps created, and their deletion

- `rigger-1582-spike-1`, id 6065428: deleted by the owner in the browser.
- `rigger-1582-spike-2`, id 6066046: deleted by the owner in the browser.
- `rigger-1582-spike-5`, id 6065540: deleted by the owner in the browser.
- `rigger-1582-spike-3`: GitHub refused it, so it was never created.
- `rigger-1582-spike-4` and `rigger-1582-spike-6`: confirmed, never exchanged, never existed.

The owner's closing count of Apps whose name holds 1582 was 0. The scratch repository was deleted.
