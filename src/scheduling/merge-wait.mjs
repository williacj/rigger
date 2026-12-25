// ABOUTME: Decides how long L3 waits before it reads a card again and asks for its merge again,
// and when it stops, for the lane and the merge activity alike.

/**
 * The waits of one merge, on the clock `now`: a function handed each of L2's answers in it, in
 * order, the read's and the merge call's alike. It answers how many milliseconds to wait before
 * reading the card again, or null where that answer calls for no wait.
 *
 * - Mergeability unknown: 5 seconds, until 60 seconds after the first such answer (`R-SCHED-26`).
 * - The merge refused for the gate's own check: 30 seconds, for the first 15 such refusals
 *   (`R-SCHED-171`). They are counted and never timed, so a clock set back lengthens nothing. Each
 *   starts the 60 seconds of unknown mergeability again.
 */
export function mergeWaits(now) {
  let unknownSince;
  let refusals = 0;
  return (answer) => {
    if (answer?.unknownMergeability) {
      // D16 rule 3: the forge can still show the old mergeability after the write. #664's
      // journal/P58 saw old facts at about 2, 2.4, 6 and 7 seconds; #664's stream saw new
      // facts on later invocations by 103.5 and 91.7 seconds (#758). Neither measured lag.
      unknownSince ??= now();
      return now() - unknownSince < 60_000 ? 5_000 : null;
    }
    if (!answer?.gateBehind) return null;
    unknownSince = undefined;
    refusals += 1;
    return refusals <= 15 ? 30_000 : null;
  };
}
