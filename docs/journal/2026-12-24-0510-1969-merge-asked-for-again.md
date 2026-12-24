ABOUTME: Journal for #1969: the lane asks for a merge again while the gate has yet to rule, with
the red runs, the attacks on the change, the guarded mutations and the runs.

# A merge the gate has not yet passed is asked for again (#1969)

L2 marks a refusal that names `rigger/gate` as failing, pending or with no record. The wait is a
count of those refusals, in `src/scheduling/merge-wait.mjs`, which the lane and the merge activity
both call. It also holds the wait for unknown mergeability, whose 60 seconds now run from the first
unknown answer rather than from the merge's start, so a wait on the gate cannot use them up.

The acceptance is the card's 18 items, digest
`f2b0a98b0ccf397ae0aa4550f70b84b12499fa31b68031e007b0d06390082e94`. The base is `9e7cbd58`, and
the code head, whose `src/` and `test/` this entry's commit leaves alone, is `b666abf7`.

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

