ABOUTME: Card 2205: a panel and a routed role on the card workflow report a refused admission.close record
ahead of any usage-limit close not whole, however each arrives, and a routed role a later try's close.

# 2205: a refused close record ranks ahead of any usage-limit close not whole

- **Branch:** `rigger-2205`, from `e4a8b88e` (PR #2185's head, #2128), by `rigger.config.mjs`'s topic rule
  `rigger-{number}`. It merges `main` once #2128 has merged.
- **Route:** kind `change` (label `type:change`, no `maker:codex` label), so the maker is `engineer` on its
  config provider, Claude, and the judges are `reviewer` and `architect`, each mapped from Claude to Codex
  by the kind's `provider` table: a Claude maker, Codex judges.

## What changed

Both the panel and the routed role now rank kept failures in one way. `reportedOf` returns a cancellation
first. Next comes a refused record, typed `event-refused`, wherever it arrived from: a hold's answer, a
judge's rejected settle, `decide`, or a routed role's rejected settle. Otherwise the first kept failure is
returned. Kept failures keep their order of arrival; only the choice among them changed. This replaces two
partial rules:

- The panel sorted refusals only within the judges' failed tries, and put another judge's close not whole
  ahead of all of them. A judge whose settle rejected with its refused record therefore lost to a peer's
  `unsaved` or `unknown` close, as both round-3 judges of PR #2185 reproduced.
- The routed role took the first hold across its tries (`limitOf`). After the owner's resume, a later try's
  close that was not whole went unreported where an earlier try's had closed.

The routed role (`escalationNext`) now:

- reports the hold `reportedLimit` names, as the panel and the maker do: a refused record, then the first
  close not whole, then a close that stood;
- gives the notice where any try's settle answered `closed` or `unrecorded`;
- keeps a failed step that ended its tries, unless the failure is a cancellation, so the notice is still
  given and the earlier refused record still wins. Before, any failed step ended the run at once.

`limitOf` had no use left and is deleted. `firstOf` remains only in `dispatchingNext`, which the card
leaves out ("Not in this card").

## Tests and the defect each catches

In `test/card-steps.test.mjs`:

- **"#2205, the panel cells", R-RECORD-9.** Every row of "The panel cells", in each order the card names:
  two judges with the refusing judge first and second, three with it last, and `decide` beside a close
  first and second. 16 cases.
- **The cancellation row, R-RECORD-9.** The same cells with a cancellation from each source the card
  names, 52 cases. They already held at the base, and are kept as the guard against ranking a refusal
  ahead of a cancellation.
- **"#2205, the routed role's cells".** One test proves R-RECORD-9 for the six rows ending `event-refused`.
  One proves R-FAIL-9 for the other six rows. One proves R-FAIL-9 for every row's notice column, and for
  its cancellation by the owner's escalation or the notice.
- **P8, retargeted under `D33` rule 3 item 1, by the card's grant.** Its name now says what it checks:
  "reports across tries a refused record, then the first close not whole, then one that stood, gives any
  saved hold its notice". Its expected hold and notice follow "The routed role's cells". It declares no
  requirement, before or after.

In `test/dispatch-activities.test.mjs`, the round-3 judges' probe is one test, proving R-RECORD-9. It uses
real settles, admission, the owner's resume and L2's `decide`:

1. The reviewer's closer is saved, its record refused and its read failing, so its settle rejects with
   `event-refused`.
2. After the resume, the architect's link fails, so its settle answers `unsaved`.
3. The panel ends `event-refused` with the refusing judge first in `tries` and with it second. Its settle
   runs before the resume in both.

## Mutation receipts

Each receipt is `npm run mutation:receipt` on `src/scheduling/card-steps.mjs`, run through the suite slot
at `f2beb17d`. Each anchor was found once, and the source was restored byte-exact.

| Receipt | Mutation | Test run | Status | Failing, on |
|---|---|---|---|---|
| norank | `reportedOf` drops the refusal's rank | #2205 | killed, 2 | "a rejected settle, the other unknown, refusing first: rejected with event-refused" |
| cancellast | `reportedOf` ranks a refusal ahead of a cancellation | #2205 | killed, 2 | "a returned try, the other unknown, refusing first, cancelled by a judge: ended as cancelled" |
| panelfirst | `panelNext` ends with the first kept | #2205, the panel cells | killed | as norank |
| panelfirst-host | as panelfirst | the round-3 probe | killed | "refusing first: the run reports the refused record" |
| routedfirsthold | `escalationNext` reports the first hold | #2205, the routed role; P8 | killed, 3 | "holds ["closed","unrecorded"] ... 'return' !== 'throw'" |
| routedrank | `escalationNext` ends with the first kept | #2205, the routed role | killed | "holds unsaved, event-refused: rejected with event-refused" |
| routednotice | the notice only for the first hold | #2205, the routed role; P8 | killed, 2 | "holds ["unknown","closed"] ...: the steps" |
| stoppedatonce | any failed step ends the routed role at once | #2205, the routed role | killed, 2 | "holds unrecorded, activity-failed: rejected with event-refused" |

## Searches

The fault class is a refused record ranked only within part of what a run keeps. The search, at `f2beb17d`:

```text
$ git grep -nE 'firstOf\(|reportedOf\(|FAILURE_TYPES\.unrecorded|limitsOf\(|reportedLimit\(' -- src/scheduling
activities.mjs:143 (the activity wrapper's type for EVENT_REFUSED)
card-steps.mjs:127, 135, 148 (reportedLimit, judgeLimit, noticeOwed)
card-steps.mjs:154, 212 (unrecordedHold, unheldFailure: refusals made here)
card-steps.mjs:164, 198, 260 (reportedOf, and its use in panelNext and escalationNext: the fix)
card-steps.mjs:257, 259 (escalationNext's notice and hold: the fix)
card-steps.mjs:386, 388 (dispatchingNext: reportedLimit, then firstOf)
```

The hits are judged as follows:

- `dispatchingNext`'s `firstOf` is "Not in this card": a maker's close not whole beside a later step's
  refused record. That card's own reasoning leaves it until it is shown reachable.
- The activity wrapper types a refusal and decides nothing between failures.
- The other hits are this card's own.

## Not met here

Nothing in the acceptance is left. The PR opens once #2128 has merged and `main` is merged into this branch.
