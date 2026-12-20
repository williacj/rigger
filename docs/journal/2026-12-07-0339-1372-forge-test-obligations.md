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

The first commit, `83b75c21`, keeps this repair separate. Its staged tree
passed the deterministic pre-commit suite with 6,409 tests, zero failures,
cancellations or skips.

## D1182

The inherited repository-read case described a closed issue while its seed left
issue 215 open. The new diagnostic evaluates the registered callback with its
pure `sha` and `CARDS` declarations. It inspects the actual argument at
`seedRepository` and stops there. The adapter and fake program exercised by the
retained test supply the repository-read answer.

Before the seed edit, selecting the named D1182 case with
`npm test -- --test-name-pattern='^the registered repository-read fixture seeds issue 215 closed before reading$' test/forge-test-contract.test.mjs`
reported one failure on “the fixture seeds issue 215 closed”, with actual
`undefined` and expected `closed`. The same command after adding
`issueStates: { 215: 'closed' }` reported one pass and zero failures,
cancellations or skips. The retained case, selected from
`npm test -- test/fake-gh.test.mjs`, reported one pass and zero failures,
cancellations or skips. Its adapter returns issue 215 with state `closed`, the
original title, author, labels and empty body. Issue 214 remains open with its
original ordered labels. The foreign issue, pull request and missing issue
still return null.

## Scope of the proof

The new diagnostics enter the ordinary tier through suite discovery.
`test/forge-runners.test.mjs` stays host-listed and awaiting.
`test/fake-gh.test.mjs` stays conversion-listed. The proof-repository fixture
supplies placeholders for listed files and copies the suite's prerequisites.
The process-fixtures disposable-copy test copies its existing helper trio.
These paths need no new copy or tier entry.

The guarded H394 control removes only the call site's promise ownership. The
separate D1182 control removes only its seeded closed state while retaining the
expected closed result. Each receipt uses the corresponding named ordinary
diagnostic at the committed proof head. These are harness obligations under
the card's diagnostic admission. R-WORK-41 covers engine actions on closed
cards, and R-GATE-2 covers gate evidence. The new file adds no product claim.

The callback probes establish only rejection propagation, fulfillment and the
seed premise. The retained cases exercise the actual runner or adapter with
their existing fixture contracts. Source-cohort adjudication remains with
[#1368](https://github.com/williacj/rigger/issues/1368), and a real-forge tie
remains with [#1315](https://github.com/williacj/rigger/issues/1315).
