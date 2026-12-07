<!-- ABOUTME: Records the two forge-test repairs and the evidence for each controlled diagnostic. -->
# Forge-test assertion ownership and fixture premises

[#1372](https://github.com/williacj/rigger/issues/1372) repairs the two inherited test
obligations. The repair base is `05e2b41a21a28b1db6c4565c4d4987cd87288880`, tree
`4e69abe4d01cfab589f5967c2181b0c396891010`. The two registered callbacks extracted
at that base are byte-identical to their counterparts at the card's inspected
`b8f3c003d0f031dd0c08ad1ef48fe135ede446f4` snapshot. The base still has the
promise-returning `refuses` helper and the fake's `issueStates` control. Its
`readIssue` preserves state and author, as the captured closed-response test
demonstrates in `test/forge-read.test.mjs`.

The coordinator's untouched-base `npm test` run on Node 26.13.0 reported 6,407
passes and zero failures, cancellations or skips. On macOS 27.2.1 arm64 with
Node 26.13.0, the untouched-base `npm run test:host -- test/forge-runners.test.mjs`
reported 76 passes and zero failures, cancellations or skips. Push workflow
[47740811993](https://github.com/williacj/rigger/actions/runs/47740811993) also
passed its fast check at the repair base.

## H394

The multi-operation refusal callback called its async assertion helper without
awaiting it. The diagnostic evaluates the callback selected by its registered
title and the fixture's actual pure `graphql` declaration. The held
collaborator follows the original `refuses` contract. It returns a promise,
fulfills with a send function after a successful assertion, and rejects on
assertion failure. A handler observes the held rejection from creation and the
diagnostic separately inspects the promise the callback actually returned.

Before the call-site edit, `npm test -- test/forge-test-contract.test.mjs`
reported one pass for fulfillment and one failure for rejection. The failure
was “Missing expected rejection: the registered callback must reject with the
held refusal assertion failure”. An earlier sandbox attempt also reached that
failure and then had a reaper permission error. The native run supplies the
offered RED.

After adding `await` to the existing call, the same command reported two passes
and zero failures, cancellations or skips. The corresponding named test in
`npm run test:host -- test/forge-runners.test.mjs` passed in a single-test
selection. The original GraphQL request, operation names and no-send
assertions remain the retained host-file observation.
