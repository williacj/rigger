ABOUTME: Journal for #1969: the lane asks for a merge again while the gate has yet to rule, with
the red runs, the attacks on the change, the guarded mutations and the runs.

# A merge the gate has not yet passed is asked for again (#1969)

L2 marks a refusal that names `rigger/gate` as failing, pending or with no record. The wait is a
count of those refusals, in `src/scheduling/merge-wait.mjs`, which the lane and the merge activity
both call. It also holds the wait for unknown mergeability, whose 60 seconds now run from the first
unknown answer rather than from the merge's start, so a wait on the gate cannot use them up.

The acceptance is the card's 18 items, digest
`f2b0a98b0ccf397ae0aa4550f70b84b12499fa31b68031e007b0d06390082e94`. The base is `9e7cbd58`, and
the code head of the first round is `b666abf7`. "Round 1" below gives the next.

## What was learned

- A table of rows needs one distinct mutation for each row. The loop stops at the first failing
  row, so a mutation that breaks every row shows only that the first discriminates.
- The first draft of the 30-second test awaited the pull before it asserted. Under a wait of 30,001
  ms it hung, and `mutation:receipt` answered `no verdict` at `e87f8a16`. It now asserts first, and
  the same mutation is killed at `b666abf7`.
- The row for an edited acceptance first ended `not merged` for a failed read, because the fake
  pull request had no merge base to judge from. The row's check of the action caught it.
- `scripts/build-test-matrix.mjs` refuses a `// proves` inside a loop, so each table is one test
  that walks its rows.

## The red runs

In this order. Each test that drove code, down to unknown mergeability, was written alone, seen red
and met before the next. The behaviour of the last four lane rows was then already there, so those
tests were written two at a time and hold it by mutation. The merge activity's three rows were
written together, before its code. Rows that one test now walks were separate tests then, before the
matrix rule above joined them.

| Test | Before its code | The failing assertion |
|---|---|---|
| asked again after 30 seconds, `failing` | red | merge calls at 0, 29,999 and 30,000 ms: actual `1, 1, 1`, expected `1, 1, 2` |
| the same, `pending` | red, with `failing` green | the same |
| the same, `no record` | red, with the other two green | the same |
| the sixteenth refusal | red, with a wait and no bound | `21 !== 16` |
| the fifteenth refusal | green on arrival | the bound was already there; `bound-14` below |
| the clock set back | green on arrival | the bound was already a count; `clocked` below |
| unknown mergeability after a gate refusal | red | the reads stop at 75 s; expected on to 135 s |
| the card read before each call | green on arrival | `no-reread` below |
| the reads that stop the merge | green on arrival | six mutations below, one for each row |
| the refusals for anything else | green on arrival | four mutations below, one for each row; it holds the merge base's behaviour |
| the queued merge | green on arrival | `turn-released` below |
| the merge activity's three rows | all red | `refused` for `merged`; one call for 16; `refused` for `not merged` |

The two tests the card names failed once the code waited on `no record` for `rigger/gate`: actual
reason `unknown`, expected `no record`. Each now names `ci`, and nothing else in either changed.

`npm run proof:diff` at `b666abf7`, on each test file:

- `test/lane.test.mjs`: base 78 tests, 8 failing; head 78 passing. Eight of the nine new tests
  prove. "a merge first refused for anything but the gate's own check …" passes at the base, as its
  acceptance item asks. The two renamed contexts pass at both.
- `test/merge-activity.test.mjs`: base 9 tests, 1 failing; head 9 passing. The new test proves.

## The defect each added test catches

| Test | Defect |
|---|---|
| asked again 30 seconds later and not before | no retry for one of the three reasons, or a wait of another length |
| the sixteenth refusal | a lane that goes on asking, or loses the refusal's name or moves the card |
| the fifteenth refusal | a lane that gives up a call early |
| the clock set back 2 hours | a bound read from the clock |
| the 60 seconds of unknown mergeability | a wait on the gate that uses up the wait for unknown mergeability |
| the card read before each call | a call made on the earlier read |
| the reads that stop the merge | a merge of another head, or past a withdrawn verdict, an edit, a label, a failed read or a person's merge |
| the refusals for anything else | a wait on a refusal no later gate run can change |
| the queued merge | a turn given up during the wait |
| the merge activity | an activity that differs from the lane |

## The pinned text

A script took each fenced block from the live card. `R-SCHED-171.md` equals its block byte for
byte. Each `ARCHITECTURE.md` text occurs once, ignoring line breaks, and none of the four replaced
texts occurs. With those seven changes undone, the file equals the merge base's but for whitespace.

## One home for the wait

`grep -nE '(5|30|60)_000' src/scheduling/lane.mjs src/scheduling/activities.mjs` finds nothing in the
lane, and in `activities.mjs` only the maker's settle, which waits on a stale head and is no merge:

```
src/scheduling/activities.mjs:522: startHead, rulings, expectedHead: tip, tipFailure, lastForgeHead: settled?.forgeHead, last: elapsedMs >= 60_000, reads, elapsedMs }) });
src/scheduling/activities.mjs:524: await pause(5_000);
```

## Attacks on the change

A scratch file ran these against the lane, with the same fakes as `test/lane.test.mjs`. `waits` is
the count and total of the pauses, and `decided` counts `merge.decided`. `src/` has not changed
since. No attack found a merge past a refusal, or of a head other than the one pulled.

```text
verdict withdrawn on wait 1 | calls 1 waits 1 30s | {"outcome":"not merged","action":"judge","reason":"L2 answered judge: judges reviewer at <pulled>","reads":2,"elapsedMs":30000} | decided 1
verdict withdrawn on wait 7 | calls 7 waits 7 210s | {"outcome":"not merged","action":"judge","reason":"L2 answered judge: judges reviewer at <pulled>","reads":8,"elapsedMs":210000} | decided 7
acceptance edited on wait 3 | calls 3 waits 3 90s | {"outcome":"not merged","action":"judge","reason":"L2 answered judge: judges reviewer at <pulled>","reads":4,"elapsedMs":90000} | decided 3
head changes on wait 3 | calls 3 waits 3 90s | {"outcome":"not merged","action":"merge","reason":"L2 answered pull request #2001 at head <newer>, after the lane pulled pull request #2001 at head <pulled>","reads":4,"elapsedMs":90000} | decided 3
head moves between read and second call | calls 2 waits 1 30s | {"outcome":"refused","reason":"head moved","reads":2,"elapsedMs":30000} | decided 2
ci fails on call 2 | calls 2 waits 1 30s | {"outcome":"refused","reason":"failing","context":"ci","reads":2,"elapsedMs":30000} | decided 2
gate by another app on call 2 | calls 2 waits 1 30s | {"outcome":"refused","reason":"set by another app","context":"rigger/gate","reads":2,"elapsedMs":30000} | decided 2
call 2 throws | calls 2 waits 1 30s | {"outcome":"failed","reason":"timed out","reads":2,"elapsedMs":30000} | decided 2
call 2 already merged | calls 2 waits 1 30s | {"outcome":"already merged","reason":"the forge held the pull request as merged already","reads":2,"elapsedMs":30000} | decided 2
conflict during wait 2 | calls 2 waits 2 60s | {"outcome":"not merged","action":"continue","reason":"L2 answered continue: pull request #2001, head <pulled>","reads":3,"elapsedMs":60000} | decided 2
clock forward 2h each wait | calls 16 waits 15 450s | {"outcome":"refused","reason":"failing","context":"rigger/gate","reads":16,"elapsedMs":108450000} | decided 16
clock back 2h each wait | calls 16 waits 15 450s | {"outcome":"refused","reason":"failing","context":"rigger/gate","reads":16,"elapsedMs":-107550000} | decided 16
gate and unknown calls alternating for ever | calls 32 waits 31 530s | {"outcome":"refused","reason":"failing","context":"rigger/gate","reads":48,"elapsedMs":530000} | decided 32
55 s of unknown before each gate refusal | calls 192 waits 191 1330s | {"outcome":"refused","reason":"failing","context":"rigger/gate","reads":368,"elapsedMs":1330000} | decided 192
unknown for ever after 1 gate refusal | calls 14 waits 13 90s | {"outcome":"refused","reason":"unknown","reads":27,"elapsedMs":90000} | decided 14
unknown, clock back 60 s on wait 3 (R-SCHED-26, as at base) | calls 25 waits 24 120s | {"outcome":"refused","reason":"unknown","reads":50,"elapsedMs":60000} | decided 25
sink refuses the second merge.decided | calls 1 waits 1 30s | {"outcome":"not merged","reason":"card #200's reviewer's marker at head <pulled> was read, and the event sink refused to record it, so L2 answers no action: the record is full","reads":2,"elapsedMs":30000} | decided 1
```

What they show that a judge may ask about:

- Unknown mergeability mixed with gate refusals always ends. The worst mixture tried, 55 seconds of
  unknown before each gate refusal, waits 1,330 seconds in all.
- A clock moved either way leaves the gate's bound alone. It does make `elapsedMs` in `merge.end`
  wrong, negative where the clock went back, as the card says it does today.
- A clock set back during the wait for unknown mergeability still lengthens that wait. That is
  `R-SCHED-26`'s clock and the merge base's behaviour, and the card leaves it so.

## Runs

- Baseline `npm test` at `9e7cbd58`: exit 0, `tests 8097`, `pass 8095`, `fail 0`, `todo 2`.
- `npm test` at `b666abf7`: exit 0, `tests 8107`, `pass 8105`, `fail 0`, `todo 2`.
- `npm run preflight -- 1969` at `b666abf7`: exit 0; `clean`, `lands-in`, `matrix`, `spec-style`,
  `paths` and `added-timer` pass.
- `npm run budget:package`: 13,172 production lines of 13,980, 25 more than the base.
- Host tier, on macOS with Node v26.15.1, at `b666abf7`: `npm run test:host` over the six files
  that drive the loop or the merge activity, exit 0, `tests 39`, `pass 39`, `fail 0`. The files are
  `merge-activity-host`, `activities-host`, `loop-host`, `loop-pull-host`, `loop-world-host` and
  `once-host`. The rest of the host tier, and Linux, are unproved until CI runs them.

## Guarded mutations

`npm run mutation:receipt` at `b666abf7`. For each, the anchor occurred once, the replacement was
read back, the selected tests ran before, during and after with the counts and exits shown, and the
source was restored to the same bytes with a clean status. `effect` is what the mutant does.

| Mutation | Effect | Status |
|---|---|---|
| wait-short | the wait after a gate refusal is 29,999 ms | killed |
| wait-long | that wait is 30,001 ms | killed |
| no-failing | a gate refusal as failing is not marked | killed |
| no-pending | one as pending is not marked | killed |
| no-norecord | one with no record is not marked | killed |
| bound-16 | the lane asks once more after the sixteenth refusal | killed |
| bound-14 | the lane asks at most fourteen times more | killed |
| clocked | the bound is 450 seconds on the clock, not a count | killed |
| no-reset | a gate refusal does not start the 60 seconds of unknown mergeability again | killed |
| no-reread | the lane calls again after the wait without reading the card | killed |
| no-reread-changes | the same mutation, against the test of the changed reads | killed |
| any-head | the lane accepts a merge at a head other than the one pulled | killed |
| ignores-judge | the lane takes the answer `judge` as a merge | killed |
| ignores-ignore | the lane takes the answer `ignore` as a merge | killed |
| ignores-move | the lane takes the answer `move` as a merge | killed |
| failed-read-merges | the lane goes on with its earlier answer where the read fails | killed |
| any-check | any check refused is taken for the gate's | killed |
| other-app | the gate's check as set by another app is marked | killed |
| conflict-waits | a conflict is waited on | killed |
| moved-waits | a moved head is waited on | killed |
| turn-released | a merge does not wait for the one queued before it | killed |
| act-no-wait | the activity does not wait on a gate refusal | killed |
| act-bound | the shared bound is 16, read through the activity | killed |
| act-any-head | the activity accepts a merge at another head | killed |
| field-lane | the lane's `merge.end` carries one more field, `lane` | survived |
| field-act | the activity's `merge.end` carries one more field, `lane` | survived |

The two `field-` mutations change a fact every added test reads, the fields of `merge.end`, which
no requirement closes to additions. All nine lane tests and the activity's survive.

Each receipt below keeps its status, anchor, counts, exits and restoration, the changed lines, and
the failing test with its assertion. Left out: the whole mutated source, the streams and stack frames.

### wait-short

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"? 30_000","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    return refusals <= 15 ? 30_000 : null;
+    return refusals <= 15 ? 29_999 : null;
fail a merge the forge refuses for the gate's check, failing, pending or with no record, is asked for again 30 seconds later and not before, and then merges
failing: the merge calls at 0, 29,999 and 30,000 ms
+ actual - expected

  [
    1,
-   1,
    2,
+   2
  ]
````

### wait-long

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"? 30_000","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    return refusals <= 15 ? 30_000 : null;
+    return refusals <= 15 ? 30_001 : null;
fail a merge the forge refuses for the gate's check, failing, pending or with no record, is asked for again 30 seconds later and not before, and then merges
failing: the merge calls at 0, 29,999 and 30,000 ms
+ actual - expected

  [
    1,
    1,
+   1
-   2
  ]
````

### no-failing

````text
{"status":"killed","head":"b666abf7","source":"src/workflow/transitions.mjs","anchor":{"text":"['failing', 'pending', 'no record']","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      return answer.context === GATE_CONTEXT && ['failing', 'pending', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
+      return answer.context === GATE_CONTEXT && ['pending', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
fail a merge the forge refuses for the gate's check, failing, pending or with no record, is asked for again 30 seconds later and not before, and then merges
failing: the merge calls at 0, 29,999 and 30,000 ms
+ actual - expected

  [
    1,
    1,
+   1
-   2
  ]
````

### no-pending

````text
{"status":"killed","head":"b666abf7","source":"src/workflow/transitions.mjs","anchor":{"text":"['failing', 'pending', 'no record']","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      return answer.context === GATE_CONTEXT && ['failing', 'pending', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
+      return answer.context === GATE_CONTEXT && ['failing', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
fail a merge the forge refuses for the gate's check, failing, pending or with no record, is asked for again 30 seconds later and not before, and then merges
pending: the merge calls at 0, 29,999 and 30,000 ms
+ actual - expected

  [
    1,
    1,
+   1
-   2
  ]
````

### no-norecord

````text
{"status":"killed","head":"b666abf7","source":"src/workflow/transitions.mjs","anchor":{"text":"['failing', 'pending', 'no record']","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      return answer.context === GATE_CONTEXT && ['failing', 'pending', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
+      return answer.context === GATE_CONTEXT && ['failing', 'pending'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
fail a merge the forge refuses for the gate's check, failing, pending or with no record, is asked for again 30 seconds later and not before, and then merges
no record: the merge calls at 0, 29,999 and 30,000 ms
+ actual - expected

  [
    1,
    1,
+   1
-   2
  ]
````

### bound-16

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"refusals <= 15","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    return refusals <= 15 ? 30_000 : null;
+    return refusals <= 16 ? 30_000 : null;
fail the sixteenth refusal of one merge for the gate's check ends it refused, naming that check, with no further merge call, and leaves the card in its column
Expected values to be strictly equal:

17 !== 16
````

### bound-14

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"refusals <= 15","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    return refusals <= 15 ? 30_000 : null;
+    return refusals <= 14 ? 30_000 : null;
fail the fifteenth refusal of one merge for the gate's check is followed by another merge call, which merges it
Expected values to be strictly equal:

15 !== 16
````

### clocked

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"refusals += 1;\n    return refusals <= 15 ? 30_000 : null;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    refusals += 1;
-    return refusals <= 15 ? 30_000 : null;
+    refusals ||= now();
+    return now() - refusals < 450_000 ? 30_000 : null;
fail a clock set back 2 hours during the first wait on the gate's check leaves the merge its sixteen calls
Expected values to be strictly equal:

21 !== 16
````

### no-reset

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"unknownSince = undefined;\n","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    unknownSince = undefined;
-    refusals += 1;
+        refusals += 1;
fail the 60 seconds of unknown mergeability start again at the first unknown answer after a refusal for the gate's check
Expected values to be strictly deep-equal:
+ actual - expected
... Skipped lines

  [
    0,
    5,
    10,
    15,
...
    75,
-   80,
-   85,
-   90,
-   95,
-   100,
-   105,
-   110,
-   115,
-   120,
-   125,
-   130,
-   135
  ]
````

### no-reread

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"const called = await l2.merge(item, again);","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-        const called = await l2.merge(item, again);
+        let called = await l2.merge(item, again);
+        for (let wait; called.gateBehind && (wait = waits(called)) !== null;) { await pause(wait); called = await l2.merge(item, again); }
fail Rigger reads the card from the board again before each merge call that follows a refusal for the gate's check
Expected values to be strictly deep-equal:
+ actual - expected

  [
    'read',
    'merge call',
-   'read',
    'merge call',
-   'read',
    'merge call'
  ]
````

### no-reread-changes

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"const called = await l2.merge(item, again);","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-        const called = await l2.merge(item, again);
+        let called = await l2.merge(item, again);
+        for (let wait; called.gateBehind && (wait = waits(called)) !== null;) { await pause(wait); called = await l2.merge(item, again); }
fail a merge refused for the gate's check ends not merged, with no second merge call and its card where it was, where the read after the wait answers no merge of the pull request and head pulled
a verdict that is no longer sound

2 !== 1
````

### any-head

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":" && again.head === next.head","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      const unchanged = again.action === 'merge' && again.pull === next.pull && again.head === next.head;
+      const unchanged = again.action === 'merge' && again.pull === next.pull;
fail a merge refused for the gate's check ends not merged, with no second merge call and its card where it was, where the read after the wait answers no merge of the pull request and head pulled
another head

2 !== 1
````

### ignores-judge

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"const unchanged = ","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      const unchanged = again.action === 'merge' && again.pull === next.pull && again.head === next.head;
+      const unchanged = again.action === 'judge' || again.action === 'merge' && again.pull === next.pull && again.head === next.head;
fail a merge refused for the gate's check ends not merged, with no second merge call and its card where it was, where the read after the wait answers no merge of the pull request and head pulled
an edited acceptance
+ actual - expected

+ 'rejected'
- 'fulfilled'
````

### ignores-ignore

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"const unchanged = ","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      const unchanged = again.action === 'merge' && again.pull === next.pull && again.head === next.head;
+      const unchanged = again.action === 'ignore' || again.action === 'merge' && again.pull === next.pull && again.head === next.head;
fail a merge refused for the gate's check ends not merged, with no second merge call and its card where it was, where the read after the wait answers no merge of the pull request and head pulled
the escalation label
+ actual - expected

+ 'rejected'
- 'fulfilled'
````

### ignores-move

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"const unchanged = ","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      const unchanged = again.action === 'merge' && again.pull === next.pull && again.head === next.head;
+      const unchanged = again.action === 'move' || again.action === 'merge' && again.pull === next.pull && again.head === next.head;
fail a merge refused for the gate's check ends not merged, with no second merge call and its card where it was, where the read after the wait answers no merge of the pull request and head pulled
the pull request merged by a person
+ actual - expected

+ 'rejected'
- 'fulfilled'
````

### failed-read-merges

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"return { ended: { outcome: 'not merged', reason: thrown.message }, failure };","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      return { ended: { outcome: 'not merged', reason: thrown.message }, failure };
+      return { item: card, again: next, failure: null };
fail a merge refused for the gate's check ends not merged, with no second merge call and its card where it was, where the read after the wait answers no merge of the pull request and head pulled
a failed read
+ actual - expected

+ 'fulfilled'
- 'rejected'
````

### any-check

````text
{"status":"killed","head":"b666abf7","source":"src/workflow/transitions.mjs","anchor":{"text":"answer.context === GATE_CONTEXT && ","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      return answer.context === GATE_CONTEXT && ['failing', 'pending', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
+      return ['failing', 'pending', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
fail a merge first refused for anything but the gate's own check waits for nothing and ends refused at its one merge call, naming that refusal
another required check

2 !== 1
````

### other-app

````text
{"status":"killed","head":"b666abf7","source":"src/workflow/transitions.mjs","anchor":{"text":"['failing', 'pending', 'no record']","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      return answer.context === GATE_CONTEXT && ['failing', 'pending', 'no record'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
+      return answer.context === GATE_CONTEXT && ['failing', 'pending', 'no record', 'set by another app'].includes(answer.reason) ? { ...answer, gateBehind: true } : answer;
fail a merge first refused for anything but the gate's own check waits for nothing and ends refused at its one merge call, naming that refusal
the gate's check as set by another app

2 !== 1
````

### conflict-waits

````text
{"status":"killed","head":"b666abf7","source":"src/workflow/transitions.mjs","anchor":{"text":"answer.reason === 'unknown'","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      if (answer.reason === 'unknown') return { ...answer, unknownMergeability: true };
+      if (['unknown', 'conflict'].includes(answer.reason)) return { ...answer, unknownMergeability: true };
fail a merge first refused for anything but the gate's own check waits for nothing and ends refused at its one merge call, naming that refusal
a conflict

2 !== 1
````

### moved-waits

````text
{"status":"killed","head":"b666abf7","source":"src/workflow/transitions.mjs","anchor":{"text":"answer.reason === 'unknown'","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      if (answer.reason === 'unknown') return { ...answer, unknownMergeability: true };
+      if (['unknown', 'head moved'].includes(answer.reason)) return { ...answer, unknownMergeability: true };
fail a merge first refused for anything but the gate's own check waits for nothing and ends refused at its one merge call, naming that refusal
a moved head

2 !== 1
````

### turn-released

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"tail.then(() => merged(claim))","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      const turn = tail.then(() => merged(claim));
+      const turn = merged(claim);
fail a merge queued behind one that waits on the gate's check makes its first merge call only once that one has ended
Expected values to be strictly deep-equal:
+ actual - expected

  [
    'merge call 1501',
+   'merge call 1511',
+   '1 ended while the first waited',
-   '0 ended while the first waited',
    'merge call 1501',
-   'merge call 1511'
  ]
````

### act-no-wait

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/activities.mjs","anchor":{"text":"delay = waits(called);","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-        delay = waits(called);
+        delay = called.unknownMergeability ? waits(called) : null;
fail the merge activity asks for a merge again after a refusal for the gate's check, as the lane does: it merges once the gate has passed, ends refused at a sixteenth refusal, and makes no call for another head
one refusal, then a merge
+ actual - expected

  {
+   outcome: 'refused'
-   outcome: 'merged'
  }
````

### act-bound

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"refusals <= 15","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    return refusals <= 15 ? 30_000 : null;
+    return refusals <= 16 ? 30_000 : null;
fail the merge activity asks for a merge again after a refusal for the gate's check, as the lane does: it merges once the gate has passed, ends refused at a sixteenth refusal, and makes no call for another head
a sixteenth refusal

17 !== 16
````

### act-any-head

````text
{"status":"killed","head":"b666abf7","source":"src/scheduling/activities.mjs","anchor":{"text":" && again.head === target.head","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      const unchanged = again.action === 'merge' && again.pull === target.pull && again.head === target.head;
+      const unchanged = again.action === 'merge' && again.pull === target.pull;
fail the merge activity asks for a merge again after a refusal for the gate's check, as the lane does: it merges once the gate has passed, ends refused at a sixteenth refusal, and makes no call for another head
one refusal, then another head its judge ruled sound
+ actual - expected

  {
+   outcome: 'refused'
-   outcome: 'not merged'
  }
````

### field-lane

````text
{"status":"survived","head":"b666abf7","source":"src/scheduling/lane.mjs","anchor":{"text":"record('merge.end', { ...fields, ...ended }, card.number);","expected":1,"found":1},"counts":[9,9,9],"exits":[0,0,0],"restored":true}
-      record('merge.end', { ...fields, ...ended }, card.number);
+      record('merge.end', { ...fields, ...ended, lane: 1 }, card.number);
every selected test passes
````

### field-act

````text
{"status":"survived","head":"b666abf7","source":"src/scheduling/activities.mjs","anchor":{"text":"record('merge.end', { ...target, ...ended });","expected":1,"found":1},"counts":[1,1,1],"exits":[0,0,0],"restored":true}
-        record('merge.end', { ...target, ...ended });
+        record('merge.end', { ...target, ...ended, lane: 1 });
every selected test passes
````

## Round 1

Both judges found one fault at `85066f8d`, against item 13. The settle of a merge that ended on its
sixteenth gate refusal read the pull request's mergeability once more, and a conflict there moved
the card to Coding. The merge activity had the same fault, and lost the reason before its settle:
it answered only its outcome and `unknown`.

The code head for this round is `281e3325`. The digest is unchanged.

### What was wrong with the first proof

The test of the sixteenth refusal read the column with the forge unchanged after the last call, so
the settle's own read had nothing to act on. The merge activity's test stopped at the merge and
never ran its settle. A claim that a card stays put has to be tested through the last step that
could move it, with the forge changing under it.

### The fix

L2 marks the refusal already, so `mergeEnded` in `src/workflow/transitions.mjs` leaves such a card
alone, as it does for unknown mergeability, and reads nothing. The activity's answer carries
`gateBehind`, which its settle hands to L2. It is `true` or absent, as `unknown` beside it is.

The behaviour is the row for the sixteenth refusal in `R-SCHED-171`: "The card stays where it is, and
the next invocation reads it again". That row names no exception, so it also covers a pull request
a person merges after the last refusal. A later pull moves that card to Done.

### Other places that see the last refusal

`grep -rnE "'refused'|merge\.end|gateBehind" src --include='*.mjs'`, read for each that takes a
merge's answer:

- **The set-aside memory** (`src/scheduling/loop.mjs`, `merged`): it sets the card aside whatever the
  merge answered, and takes a column only where the settle moved the card. It needed no change, and no
  longer takes `Coding` here.
- **`merge.end`** (`named` in the lane and the activity): it holds the outcome, reason and context.
  The mark is not recorded.
- **`report`** (`src/observation/report.mjs`): it reads only a `merge.end` of `merged`.
- **The merge activity's answer:** the fault above. No workflow calls it yet; #1602 lands that.

### The runs, in order

| Test | First run | What it showed |
|---|---|---|
| lane, no column written: a conflict | red | moves `['Coding']`, expected `[]` |
| the same: unknown, mergeable, a failed read, merged by a person | green after the fix | one mutation below for each |
| lane, a conflict refused after a gate refusal | green on arrival | `r1-lane-sticky` |
| the activity's settle, no column written: a conflict | red with the lane's fix in place | moves `['Coding']`, expected `[]` |
| the same: the other four reads | green after the fix | one mutation below for each |
| the activity's settle, a conflict refused after a gate refusal | green on arrival | `r1-act-sticky` |
| the three breaks the judges found surviving | green on arrival | `r1-shared-count`, `r1-unknown-clears`, `r1-from-start` |

The test of an ordinary first refusal with a conflict was there before this card, and still moves the
card to Coding: "given a merge refused while the mergeable-state read answers conflicting …".
`r1-all-exempt` shows that it fails where every refusal is exempt.

One assertion of the first round was loosened. The activity's test compared its whole answer, which
now has one more field that no requirement names. It reads the outcome.

| Added test | Defect it catches |
|---|---|
| the sixteenth refusal writes no column | a settle in the lane that acts on what the forge shows after the last call |
| the same, through the activity's settle | the reason lost between the merge and its settle |
| a conflict after a gate refusal, in each path | a mark that outlives the refusal it was made for |
| each merge has its own count | one count shared by a run's merges |
| an unknown among the refusals | a count that starts again, and so a merge with no bound |
| 60 seconds from the first unknown answer | a slow first read using up the wait |

`npm run proof:diff` at `281e3325`: all eight tests this round adds fail at the merge base and pass
at the head. In all, `test/lane.test.mjs` has 83 tests, 13 failing at the base, and
`test/merge-activity.test.mjs` has 11, 3 failing at the base.

### Also closed

- The comment above `MERGE` in `src/scheduling/activities.mjs` says that the gate's waits are outside
  its sizing, as "Activities", rule 1, has it.
- The blank line at the end of this entry is gone.

### Attacks on the fix

The same scratch harness, at `281e3325`, with the forge changed inside the sixteenth call. `moves` is
every column written.

```text
pull request closed after the last refusal | calls 16 | refused/failing | moves [] | fulfilled
head moved after the last refusal | calls 16 | refused/failing | moves [] | fulfilled
verdict withdrawn after the last refusal | calls 16 | refused/failing | moves [] | fulfilled
last refusal failing, then a conflict | calls 16 | refused/failing | moves [] | fulfilled
last refusal pending, then a conflict | calls 16 | refused/pending | moves [] | fulfilled
last refusal no record, then a conflict | calls 16 | refused/no record | moves [] | fulfilled
merge.end refused by the sink after the last refusal, then a conflict | calls 16 |  | moves [] | rejected card #200's merge of pull request #2001 ended refused, and the event sink refused to record its end, so nothing more is done for it: the record is full
fifteen gate refusals, then unknown to the end, then a conflict | calls 28 | refused/unknown | moves [] | fulfilled
fifteen gate refusals, then ci failing beside a conflict | calls 16 | refused/failing | moves ["Coding"] | fulfilled
fifteen gate refusals, then the gate by another app beside a conflict | calls 16 | refused/set by another app | moves ["Coding"] | fulfilled
the next pull after the last refusal, the gate since passed | calls 16 | refused/failing | moves [] | fulfilled
   next pull: calls 17 moves ["Done"]
the next pull after the last refusal, the pull request since merged by a person | calls 16 | refused/failing | moves [] | fulfilled
   next pull: calls 16 moves ["Done"]
one whole run with a gate that stays red | calls 16 | pulls pull,merge.start,merge.end
```

No attack wrote a column after a last gate refusal. The two that moved a card ended on another
check, or on the gate's check as set by another app. The table sends the first to the ordinary
answer and puts the second out of scope, so a conflict there still returns the card to its maker.

### Runs

- `npm test` at `281e3325`: exit 0, `tests 8114`, `pass 8112`, `fail 0`, `todo 2`.
- The six host files above, at `281e3325`: exit 0, `tests 39`, `pass 39`, `fail 0`.
- The pinned texts were checked again as above, with the same result. `ARCHITECTURE.md` and
  `R-SCHED-171.md` are untouched by this round.
- The first round's 26 mutations, run again at `281e3325`: the same 24 killed and 2 survived. The
  lane's `field-lane` now covers all 14 lane tests.

### Guarded mutations

`npm run mutation:receipt` at `281e3325`, kept and cut as in "Guarded mutations" above. The first
attempt at `r1-field-settle` did not apply, since its anchor occurred twice; a longer anchor did.

| Mutation | Effect | Status |
|---|---|---|
| r1-lane-no-exemption | L2 settles a last gate refusal as an ordinary one, through the lane | killed |
| r1-lane-on-unknown | after a last gate refusal, a pull request that reads unknown moves the card to Coding, through the lane | killed |
| r1-lane-on-mergeable | after a last gate refusal, a pull request that reads mergeable moves the card to Coding, through the lane | killed |
| r1-lane-on-failed | after a last gate refusal, a pull request that cannot be read moves the card to Coding, through the lane | killed |
| r1-lane-on-merged | after a last gate refusal, a pull request since merged moves the card to Done, through the lane | killed |
| r1-act-no-exemption | L2 settles a last gate refusal as an ordinary one, through the activity | killed |
| r1-act-on-unknown | after a last gate refusal, a pull request that reads unknown moves the card to Coding, through the activity | killed |
| r1-act-on-mergeable | after a last gate refusal, a pull request that reads mergeable moves the card to Coding, through the activity | killed |
| r1-act-on-failed | after a last gate refusal, a pull request that cannot be read moves the card to Coding, through the activity | killed |
| r1-act-on-merged | after a last gate refusal, a pull request since merged moves the card to Done, through the activity | killed |
| r1-act-unreturned | the merge activity does not answer `gateBehind` | killed |
| r1-act-unread | the activity's settle does not hand it to L2 | killed |
| r1-lane-sticky | the lane marks any refusal that follows a wait | killed |
| r1-act-sticky | the activity marks any refusal that follows a wait | killed |
| r1-all-exempt | no refusal reads for a conflict, against the test that was there before | killed |
| r1-shared-count | one count is shared by a run's merges | killed |
| r1-unknown-clears | an unknown answer starts the count again | killed |
| r1-from-start | the first 60 seconds run from the merge's start | killed |
| r1-field-settle | the settle's answer carries one more field, `pull` | survived |

`r1-field-settle` changes a fact the two settle tests read and nothing fixes. `field-lane` does so
for the lane's tests.

### r1-lane-no-exemption

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":" || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;
+      if (answer.outcome !== 'refused' || answer.unknownMergeability) return undefined;
fail the sixteenth refusal of one merge for the gate's check writes no column, whatever the forge shows of the pull request after it
conflicting
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-lane-on-unknown

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) { let read; try { read = await cardReads(card.number).readMergeable(next.pull); } catch { read = 'failed'; } return read === 'unknown' ? change(card, 'conflicted') : undefined; }
fail the sixteenth refusal of one merge for the gate's check writes no column, whatever the forge shows of the pull request after it
unknown mergeability
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-lane-on-mergeable

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) { let read; try { read = await cardReads(card.number).readMergeable(next.pull); } catch { read = 'failed'; } return read === 'mergeable' ? change(card, 'conflicted') : undefined; }
fail the sixteenth refusal of one merge for the gate's check writes no column, whatever the forge shows of the pull request after it
mergeable still
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-lane-on-failed

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) { let read; try { read = await cardReads(card.number).readMergeable(next.pull); } catch { read = 'failed'; } return read === 'failed' ? change(card, 'conflicted') : undefined; }
fail the sixteenth refusal of one merge for the gate's check writes no column, whatever the forge shows of the pull request after it
a read that fails
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-lane-on-merged

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) return (await cardReads(card.number).readPullRequests(`rigger-${card.number}`)).merged.length > 0 ? moved(card, { to: 'done' }) : undefined;
fail the sixteenth refusal of one merge for the gate's check writes no column, whatever the forge shows of the pull request after it
merged by a person
+ actual - expected

+ [
+   'Done'
+ ]
- []
````

### r1-act-no-exemption

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":" || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;
+      if (answer.outcome !== 'refused' || answer.unknownMergeability) return undefined;
fail the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
conflicting
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-act-on-unknown

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) { let read; try { read = await cardReads(card.number).readMergeable(next.pull); } catch { read = 'failed'; } return read === 'unknown' ? change(card, 'conflicted') : undefined; }
fail the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
unknown mergeability
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-act-on-mergeable

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) { let read; try { read = await cardReads(card.number).readMergeable(next.pull); } catch { read = 'failed'; } return read === 'mergeable' ? change(card, 'conflicted') : undefined; }
fail the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
mergeable still
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-act-on-failed

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) { let read; try { read = await cardReads(card.number).readMergeable(next.pull); } catch { read = 'failed'; } return read === 'failed' ? change(card, 'conflicted') : undefined; }
fail the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
a read that fails, finding no pull request
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-act-on-merged

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":"if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
+      if (answer.gateBehind) return (await cardReads(card.number).readPullRequests(`rigger-${card.number}`)).merged.length > 0 ? moved(card, { to: 'done' }) : undefined;
fail the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
merged by a person
+ actual - expected

+ [
+   'Done'
+ ]
- []
````

### r1-act-unreturned

````text
{"status":"killed","head":"281e3325","source":"src/scheduling/activities.mjs","anchor":{"text":", gateBehind: answer?.gateBehind }","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      return { outcome: ended.outcome, unknown: answer?.unknownMergeability, gateBehind: answer?.gateBehind };
+      return { outcome: ended.outcome, unknown: answer?.unknownMergeability };
fail the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
conflicting
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-act-unread

````text
{"status":"killed","head":"281e3325","source":"src/scheduling/activities.mjs","anchor":{"text":"unknownMergeability: unknown, gateBehind }","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      const column = await guarded().mergeEnded(held.item, { pull }, { outcome, unknownMergeability: unknown, gateBehind });
+      const column = await guarded().mergeEnded(held.item, { pull }, { outcome, unknownMergeability: unknown });
fail the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
conflicting
+ actual - expected

+ [
+   'Coding'
+ ]
- []
````

### r1-lane-sticky

````text
{"status":"killed","head":"281e3325","source":"src/scheduling/lane.mjs","anchor":{"text":"answer = called;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-        answer = called;
+        answer = reads > 1 ? { ...called, gateBehind: true } : called;
fail a merge refused for the gate's check and then for a conflict moves its card to Coding, as one first refused for a conflict does
Expected values to be strictly equal:

'Review' !== 'Coding'
````

### r1-act-sticky

````text
{"status":"killed","head":"281e3325","source":"src/scheduling/activities.mjs","anchor":{"text":"answer = called;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-        answer = called;
+        answer = reads > 1 ? { ...called, gateBehind: true } : called;
fail the settle of a merge refused for the gate's check and then for a conflict moves its card to Coding
Expected values to be strictly deep-equal:
+ actual - expected

+ []
- [
-   'Coding'
- ]
````

### r1-all-exempt

````text
{"status":"killed","head":"281e3325","source":"src/workflow/transitions.mjs","anchor":{"text":" || answer.gateBehind) return undefined;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;
+      if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind || true) return undefined;
fail given a merge refused while the mergeable-state read answers conflicting, the card moves to Coding and the transition names the conflict
Expected values to be strictly deep-equal:
+ actual - expected

  {
+   '101': 'Review'
-   '101': 'Coding'
  }
````

### r1-shared-count

````text
{"status":"killed","head":"281e3325","source":"src/scheduling/lane.mjs","anchor":{"text":"const waits = mergeWaits(now);","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-    const waits = mergeWaits(now);
+    const waits = (lane.shared ??= mergeWaits(now));
fail each merge of one run has its own count of refusals for the gate's check
Expected values to be strictly deep-equal:
+ actual - expected

  [
    16,
+   1
-   16
  ]
````

### r1-unknown-clears

````text
{"status":"killed","head":"281e3325","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"unknownSince ??= now();","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-      unknownSince ??= now();
+      unknownSince ??= now(); refusals = 0;
fail an unknown mergeability among the refusals for the gate's check leaves their count as it was
Expected values to be strictly deep-equal:
+ actual - expected
... Skipped lines

  [
    30000,
    30000,
    30000,
    30000,
...
    5000,
+   30000,
+   30000,
+   30000,
+   30000,
+   30000
  ]
````

### r1-from-start

````text
{"status":"killed","head":"281e3325","source":"src/scheduling/merge-wait.mjs","anchor":{"text":"let unknownSince;","expected":1,"found":1},"counts":[1,1,1],"exits":[0,1,0],"restored":true}
-  let unknownSince;
+  let unknownSince = now();
fail the 60 seconds of unknown mergeability run from the first unknown answer, and not from the merge's start before it
Expected values to be strictly deep-equal:
+ actual - expected

  [
    50,
    55,
    60,
-   65,
-   70,
-   75,
-   80,
-   85,
-   90,
-   95,
-   100,
-   105,
-   110
  ]
````

### r1-field-settle

````text
{"status":"survived","head":"281e3325","source":"src/scheduling/activities.mjs","anchor":{"text":"held.merged = column !== undefined;\n      return { outcome: column === undefined ? 'kept' : 'moved', to: keyOf(column) };","expected":1,"found":1},"counts":[2,2,2],"exits":[0,0,0],"restored":true}
-      return { outcome: column === undefined ? 'kept' : 'moved', to: keyOf(column) };
+      return { outcome: column === undefined ? 'kept' : 'moved', to: keyOf(column), pull };
every selected test passes
````
