ABOUTME: Card 1513: a host-bootstrap entry on reading and restarting a grown file-event service, with no doctor rows, because no measurement of a grown service is publishable.

# Card 1513: the file-event service gets a host-bootstrap entry, not a doctor check

`docs/host-bootstrap.md` gains "Restart a grown file-event service". It says how the owner reads
`fseventsd`'s memory and processor use, that a grown service delays notifications, that a restart
cleared the delay in the evidence, and that the owner restarts it by hand.

No requirement row is proposed. A `doctor` threshold has to derive from the fixture or a published
source. The fixture measured only a service without the delay, and no published source states when
the service counts as grown. A threshold written now would be invented.

The fixture was a node probe in the gitignored `spikes/1513-pm/`. It recorded its pid at start,
watched a temporary directory it made, wrote 200 files 20 ms apart, waited up to 5 s for missing
notifications, removed the directory and exited. Its output, on macOS 27.2.1, arm64: 200 writes,
200 notified, 0 missing, median 32.590 ms, maximum 136.132 ms. A signal-0 check from node after the
run found its pid gone (`ESRCH`).

The dispatched session's permissions refused `ps`, `man` and `gh api`. The `ps` command the entry
gives was not run on any host; the card's "Host reads" bars reading the service in any case. The
restart command and the service's return under a new pid come from the record (M8-U187, M8-U189),
not from this session.
