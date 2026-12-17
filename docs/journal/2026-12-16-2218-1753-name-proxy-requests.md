ABOUTME: Records card 1753: what a wrong request count at the gh probes' local proxy now prints, and
twenty focused runs that did not reproduce the third request the raw-diff probe once counted.

# Naming the requests a gh probe's proxy saw

The raw-diff probe in `test/forge-runners.test.mjs` once failed `3 !== 2` in an architect judge's
full suite run on PR #1749, and said nothing of the third request. Both request counts in that file
now name each request in their failure.

**Result: not reproduced.** This entry claims no cause and no fix. The naming stays, so the next
failure says what the proxy saw.

The change is commit `7a2569e3`, on base `b3ff6b53`. Every run below ran at `7a2569e3` unless it
says otherwise. Later commits on the card's branch change only `docs/journal/`.

## The fault class

The card's search, `seen.length` in `test/forge-runners.test.mjs`, has two hits, the card's `:339`
and `:382`. The change moves them to `:340` and `:384`, and the probe from `:345` to `:346`. Both
are fixed:

```text
340:  assert.equal(seen.length, 1, `\`gh ${args.join(' ')}\` sent ${seen.length} requests:\n${named}`);
384:    assert.equal(seen.length, 2, `the proxy should see the base request and the adapter request alone, and saw ${seen.length}:\n${named}`);
```

`named` holds each request's method and path, and at `:384` its `accept` header, in the order the
proxy finished reading them. It holds no body and no other header. The counts compared, and the
checks on each request after `:384`, are unchanged.

## What each failure prints

`npm run mutation:receipt` sent one extra request to the proxy on purpose, before each count in
turn:

```text
POST /sent-on-purpose, accept: text/plain, x-other: header-not-named, body: body-not-named
```

At the count of two, with a third request sent, the probe failed on this assertion:

```text
the proxy should see the base request and the adapter request alone, and saw 3:
GET http://api.github.localhost/repos/williacj/rigger/pulls/301 accept: application/vnd.github.diff
GET http://api.github.localhost/repos/williacj/rigger/pulls/301 accept: application/vnd.github.diff
POST /sent-on-purpose accept: text/plain

3 !== 2
```

At the count of one, with a second request sent, "the read runner admits a `gh api <path>` form only
where gh itself sends it as a GET with no body" failed on this assertion:

```text
`gh api rate_limit -X GET` sent 2 requests:
GET http://api.github.localhost/rate_limit
POST /sent-on-purpose

2 !== 1
```

Neither holds the extra request's `x-other` header or its body. Both receipts read `killed`: the
anchor was found once, one test ran in each of the unmutated, mutant and restored runs, and the
restored file's status was clean.

The same two requests sent at the base `b3ff6b53` printed only the counts:

```text
the proxy answered the base request and the adapter request

3 !== 2
```

```text
`gh api rate_limit -X GET` sent 2 requests

2 !== 1
```

## The focused runs

Each run was the card's command with `C755_TRACE=1` set, which has the recording test print its
child's output:

```text
C755_TRACE=1 npm test -- --test-name-pattern='^the fake gh and adapter command inventories agree' test/fake-gh.test.mjs
```

| Runs | Exit, each | The probe, each | Its child run, each | Wrong count |
|---|---|---|---|---|
| 1 to 20 | 0 | `ok 11`, not skipped | tests 76, pass 76, fail 0, skipped 0 | none |

Twenty runs counted, and none reproduced the wrong count.

**Ten more runs followed, 21 to 30, with the same result.** The script driving them should have
stopped at the 20th. Each log also holds two copies of the probe marked `# SKIP`, and the script
read those as a skipped run. They come from nested runs of the same file that the child's own
control tests start. The recording test prints its child's standard output first, and in all 30 logs
that first block shows the probe as `ok 11` with no skip.

The runs were on one host. The original failure was on another, during a full suite run, which this
card does not repeat.

## The suites

`npm test`, run by the commit hook on the tree `7a2569e3` holds, exited 0:

```text
tests 6875
suites 0
pass 6873
fail 0
cancelled 0
skipped 0
todo 2
duration_ms 588881.396708
```

`npm run test:host -- test/forge-runners.test.mjs`, on macOS 27.2.1, arm64, exited 0:

```text
✔ real gh refuses an ESC byte diff without the flag and readDiff preserves it byte for byte (47.292417ms)
tests 76
suites 0
pass 76
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 34619.629
```

Before the change, at `b3ff6b53`, both commands exited 0 with the same counts.
