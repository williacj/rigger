ABOUTME: Card #1861 adds the Temporal CLI to the host guide and places the private list on each host that pushes or posts.

# The host guide missed a tool and assumed one pushing host

[Card #1861](https://github.com/williacj/rigger/issues/1861) records what bootstrapping a second
Mac on 2026-12-21 found. The guide's tool table did not name the `temporal` CLI, so four host tests
failed there until it was installed. The table now has its row.

The guide also said the private list was on the owner's laptop only. The owner has since copied it
to a second host that pushes. The guide now says the list is on each host that pushes or posts
through the checks, and lists it with the other host-local entries. More than one copy brings a
new way to fail: a host whose copy is out of date passes the entries it lacks, and neither check
can tell. The guide therefore says the owner copies each edit to every host that holds the list.

The section on spikes keeps its laptop wording, because the card leaves it out of scope.
