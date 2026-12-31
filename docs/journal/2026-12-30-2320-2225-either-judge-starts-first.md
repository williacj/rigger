<!-- ABOUTME: Why a judge-dispatch test counted one judge's later reads, and the evidence for its repair. -->

# Either judge can start first

L3 starts a card's judges at once, in no fixed order, and reads the issue
and the pull request's comments after a judge's dispatch ends. A window of
reads that ends at one named judge's dispatch therefore takes those in
whenever the other judge starts and ends first. End it at whichever
judge's dispatch is first.

A window that starts at the last pull-request read moves past a repeated
one, so the repeat goes uncounted. Start it at the first pull-request read
after the maker's dispatch ends: the settle's.

Route: branch `rigger-2225`; kind `change`; maker `engineer` (claude);
judges `reviewer` and `architect` (codex).

## Tests added

Each holds one judge's directory back until the other judge's dispatch has
ended and the comments were read after it, then runs the named test's
assertions. Before the window's end changed, the architect-first test failed
with `readIssue 3` and a second `readComments 1003`, as the CI run did.

| Test, by judge that ends first | Defect it alone catches |
|---|---|
| architect | the window ends at the reviewer's dispatch |
| reviewer | the window ends at the architect's dispatch |

## Receipts at e72ab4082e0c21143ff0341f4d1fd507c9e83059

Each is `npm run --silent mutation:receipt -- --count 1`, with
`--test test/judge-dispatch.test.mjs`,
`--test-name-pattern 'in that case, (the fake forge|where the)'` and the
source, anchor and replacement below. Each found its anchor once, exited 0
unmutated and restored, ran three tests in each phase and left the source
clean. "Settle read" is this anchor in `src/workflow/facts.mjs`:
`const { open, merged, closed } = await forCards([number], () => reads.readPullRequests(line));`

| Source | Anchor | Replacement | Result |
|---|---|---|---|
| `src/workflow/facts.mjs` | settle read | the anchor, then ` if (review && open.length === 1) await reads.readPullRequests(line);` | killed: all three tests, by assertion |
| `src/workflow/facts.mjs` | settle read | `if (review) await reads.readPullRequests(line); `, then the anchor | killed: all three tests, by assertion |
| `src/workflow/facts.mjs` | settle read | the anchor, then ` if (review && open.length === 1) await reads.readIssue(number);` | killed: all three tests, by assertion |
| `test/judge-dispatch.test.mjs` | `['reviewer', 'architect'].includes(each.fields.role)` | `each.fields.role === 'reviewer'` | killed: the architect-first test alone, by assertion |
| `test/judge-dispatch.test.mjs` | `['reviewer', 'architect'].includes(each.fields.role)` | `each.fields.role === 'architect'` | killed: the reviewer-first test alone, by assertion |
| `src/workflow/facts.mjs` | `reads.readMergeBase(pull.number), reads.readDiff(pull.number),` | `(async () => { await null; return reads.readMergeBase(pull.number); })(), reads.readDiff(pull.number),` | survived: all three tests pass |

The survived replacement changes the order in which the forge serves the
reads, which both added tests read and nothing fixes.

The first receipt is one added read. The named test, "in that case, the
fake forge reads only the settle's pull facts and moved card's acceptance
history before the judges' dispatch", failed with:

```text
Expected values to be strictly deep-equal:
+ actual - expected
... Skipped lines

  [
    [
      'readCheckStates',
      '4444444444444444444444444444444444444444'
    ],
...
    ],
+   [
+     'readPullRequests',
+     'rigger-3'
+   ]
  ]
```

## Fault class searches

All run at e72ab4082e0c21143ff0341f4d1fd507c9e83059. Quoted hits are cut at
200 characters.

### A window ending at one named judge's dispatch

The card's search finds no line:

```sh
git grep -nE "'dispatch', \(each\) => each\.fields\.role === '(reviewer|architect)'" -- test
```

A wider search for other spellings:

```sh
git grep -nE "fields\.role|findIndex\([^;]*(reviewer|architect)" -- test
```

```text
test/description-answer.test.mjs:91:    if (layer === 'L3' && event === 'dispatch' && fields.role !== undefined) started.set(dispatch, fields.attempt === undefined ? fields.role : 'maker');
test/environment-retry.test.mjs:88:    refuse: ({ layer, event, fields }) => other === 'no outcome' && layer === 'L3' && event === 'dispatch' && fields.role === 'architect',
test/environment-retry.test.mjs:1542:  const world = judgePairWorld(t, { plans: { reviewer: ['host', 'host'], architect: ['success'] }, refuse: ({ layer, event, fields }) => layer === 'L3' && event ==
test/environment-retry.test.mjs:1893:  const at = second.findIndex(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'reviewer');
test/environment-retry.test.mjs:1929:  judgePairRefusal(world, ({ layer, event, fields }) => layer === 'L1' && event === 'workspace.made' && fields.role === 'architect');
test/environment-retry.test.mjs:1943:  judgePairRefusal(world, ({ layer, event, fields }) => layer === 'L3' && event === 'dispatch' && fields.role === 'reviewer' && ++starts === 2);
test/escalation-loop-host.test.mjs:32:      if (context.layer === 'L3' && event === 'dispatch' && fields.role) roles.set(context.dispatch, fields.role);
test/failed-maker.test.mjs:89:      if (context.layer === 'L3' && event === 'dispatch') rolesById.set(context.dispatch, fields.role);
test/hold-notice-loop.test.mjs:1756:      if (context.layer === 'L3' && fields.role === 'reviewer' && fields.step !== undefined) reviewerSteps.add(context.dispatch);
test/hold-notice-loop.test.mjs:1757:      if (route === 'L3-start' && context.layer === 'L3' && fields.role === 'reviewer' && fields.step === undefined && event === 'dispatch') throw new Error('contro
test/judge-dispatch.test.mjs:141:  const dispatched = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === 'engineer'));
test/judge-dispatch.test.mjs:145:  const judges = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => ['reviewer', 'architect'].includes(each.fields.role)));
test/judge-dispatch.test.mjs:161:  const dispatchOf = (role) => at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === role));
test/judge-dispatch.test.mjs:281:    const first = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === role));
test/judge-dispatch.test.mjs:302:  const made = events.findIndex((each) => each.layer === 'L1' && each.event === 'workspace.made' && each.role === 'reviewer' && each.path === scratch);
test/judge-dispatch.test.mjs:498:  const built = judgeWorld({ ...reviewed(7), refuse: ({ layer, event, fields }) => layer === 'L3' && event === 'dispatch' && fields.role === 'reviewer' });
test/judge-dispatch.test.mjs:518:  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)], refuse: ({ layer, event, fields }) => layer === 'L3' && event === 'dispatch' && fields.role === 'review
test/judge-dispatch.test.mjs:546:  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready), cardIn(4, COLUMNS.ready)], concurrency: 2, refuse: ({ layer, card, event, fields }) => layer === 'L3' &&
test/judge-world.mjs:113:          if (context.layer === 'L3' && event === 'dispatch' && fields.role !== undefined && fields.step === undefined) {
test/judge-world.mjs:114:            if (fields.attempt === undefined) judging.set(context.dispatch, fields.role);
test/loop-pull.mjs:86:  const makerAttempts = attempts.filter(({ layer, event, fields, accepted }) => layer === 'L3' && event === 'dispatch' && fields.role !== undefined && accepted);
test/loop-world.mjs:248:      const makers = new Set(attempts.filter((each) => each.layer === 'L3' && each.event === 'dispatch' && each.fields.role !== undefined).map((each) => each.dispatch));
test/loop-world.mjs:637:    if (layer === 'L3' && event === 'dispatch' && fields.role !== undefined) makerIds.set(dispatch, card);
test/loop.test.mjs:1271:      if (context.layer === 'L3' && event === 'dispatch' && fields.role !== undefined) roles.set(context.dispatch, fields.role);
test/loop.test.mjs:1806:        if (blocking && context.layer === 'L3' && event === 'dispatch' && (part === 'maker' ? fields.role === 'engineer' : fields.step === 'prepare')) {
test/loop.test.mjs:1988:      if (context.layer === 'L3' && event === 'dispatch' && fields.role === 'reviewer') {
test/loop.test.mjs:2030:          : stage.startsWith('L3') ? context.layer === 'L3' && event === 'dispatch' && (stage.endsWith('step') ? fields.step === 'prepare' : fields.role === (judging ? 'reviewe
test/loop.test.mjs:2151:      if (context.layer === 'L3' && event === 'dispatch' && fields.role === 'reviewer') { refused += 1; throw new Error('A start remains unrecordable'); }
test/loop.test.mjs:2187:        if (!changed && context.layer === 'L3' && event === 'dispatch' && fields.role === (judging ? 'reviewer' : 'engineer')) { refused += 1; throw new Error('original selecte
test/loop.test.mjs:5358:      if (physicalFailure && context.layer === 'L3' && context.card === 42 && event === 'dispatch' && fields.role === 'engineer') {
test/loop.test.mjs:5516:        if (stage === 'maker.failed' && context.layer === 'L3' && context.card === 42 && name === 'dispatch' && fields.role === 'engineer') {
test/loop.test.mjs:5641:          if (context.layer === 'L3' && event === 'dispatch' && fields.role !== undefined && fields.step === undefined) {
test/loop.test.mjs:5642:            roles.set(context.dispatch, fields.role);
test/loop.test.mjs:5643:            if (fields.role === 'engineer') makers += 1;
test/loop.test.mjs:5644:            else attempts.push({ phase, role: fields.role });
test/loop.test.mjs:5645:            if (fields.role === 'reviewer' && state === 'deferred') {
test/loop.test.mjs:5661:          if (state === 'eligible' && !missing && phase === 'target' && context.layer === 'L3' && event === 'dispatch' && fields.role === 'reviewer') {
test/maker-world.mjs:98:export const makerStart = (number) => (context, event, fields) => context.layer === 'L3' && event === 'dispatch' && fields.role !== undefined && context.card === number;
test/mixed-judges.test.mjs:56:    && ((event === 'dispatch' && startRefused(card, fields.role)) || (event === 'slot.release' && release.includes(card)));
test/scratch-ends.test.mjs:359:    'the sink refuses the event of its make': { refuse: (context, event, fields) => event === 'workspace.made' && fields.role !== undefined },
test/scratch-ends.test.mjs:375:    if (event === 'workspace.made' && fields.role !== undefined) addGroup(built.directory, SIGN);
test/scratch-ends.test.mjs:442:    if (event === 'workspace.made' && fields.role !== undefined) made(fields);
```

No line it finds ends a window of recorded reads at one named judge's
dispatch:

- `judge-dispatch.test.mjs`: the named window takes either judge; the
  `engineer` lookup is the maker's; `dispatchOf(role)` and the per-role
  `first` compare one judge's events, not reads; the `workspace.made` lookup
  is a make, and the `refuse` lines are sink refusals.
- `environment-retry.test.mjs:1893`: starts a window of events at the
  reviewer's dispatch, and reads no forge read. Its other hits are refusals.
- `description-answer`, `escalation-loop-host`, `failed-maker`,
  `hold-notice-loop`, `loop`, `mixed-judges`, `maker-world`, `scratch-ends`,
  `judge-world`, `loop-world` and `loop-pull`: record ids or roles, refuse
  appends, or hold a dispatch. None bounds a window of reads.

### A window starting at the last of a repeated read

The judges' search, `git grep -nE 'findLastIndex.*readPullRequests' -- test`,
finds no line. Two wider searches follow. The first,
`git grep -nE "findLast(Index)?\(.*\.read|lastIndexOf\(.*read" -- test`,
finds no line. The second takes every last-match lookup:

```sh
git grep -n findLast -- test
```

```text
test/acceptance-history.test.mjs:280:  const ended = world.events().findLast(({ layer, event, outcome }) => layer === 'L0' && event === 'call.end' && outcome === 'timed-out');
test/judge-record.mjs:137:    made: () => events().findLast(({ layer, event }) => layer === 'L1' && event === 'workspace.made'),
test/kept-commits.test.mjs:443:  const ended = (world) => world.events().findLast(({ layer, event }) => layer === 'L1' && event === 'dispatch.end');
test/kept-commits.test.mjs:464:      const at = lines.findLastIndex((line) => line.includes('"event":"dispatch.start"'));
test/kept-commits.test.mjs:495:  const kept = world.events().findLastIndex(({ event }) => event === 'workspace.kept');
test/kept-commits.test.mjs:896:      const last = own.findLastIndex(({ ran }) => ran);
test/kept-commits.test.mjs:897:      const newest = own.slice(last + 1).findLast(({ ref }) => ref !== undefined)?.ref;
test/kept-output.test.mjs:129:          const started = readEvents(state).findLast((event) => event.layer === 'L3' && event.event === 'dispatch');
test/loop-pull.mjs:95:    const read = phases.findLast(({ phase }) => phase === 'readColumns.start' || phase === 'readPriority.start');
test/loop-pull.mjs:140:  const observed = records.findLast(({ phase, guardBeforeInnerBound }) => phase !== 'E' && guardBeforeInnerBound !== 'not needed')
test/loop.test.mjs:1290:    const start = events().findLast(({ layer, event }) => layer === 'L3' && event === 'dispatch');
test/loop.test.mjs:1402:    const dispatch = built.l3Events().findLast(({ event, role }) => event === 'dispatch' && role === 'engineer').dispatch;
test/loop.test.mjs:1739:      judge = readEventsAt(join(consumer, '.rigger')).findLast(({ layer, event }) => layer === 'L1' && event === 'dispatch.start');
test/loop.test.mjs:1748:    const reply = row.replies.findLast((candidate) => candidate.phase <= phase) ?? row.replies[0];
test/maker-git.test.mjs:242:        const start = here.events.findLast((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer');
test/maker-no-pull-request.test.mjs:247:    const { dispatch } = here.events().findLast(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer');
test/maker-no-pull-request.test.mjs:486:    const { dispatch } = here.events().findLast(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer');
test/maker-no-pull-request.test.mjs:703:    const { dispatch } = here.events().findLast(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer');
test/merge-activity.test.mjs:225:      const holds = clock.now() - NOW >= delivered ? sent.findLast((details) => details.sent + lag <= clock.now()) : undefined;
test/merge-activity.test.mjs:440:        held = sent.findLast((details) => details.sent + lag <= clock.now()) ?? null;
test/once.test.mjs:1818:    const { path } = eventsOf({ consumer: built.consumer }).findLast((event) => event.layer === 'L1' && event.event === 'workspace.made' && event.role === role && event.device 
test/provider-claude-live.test.mjs:491:  const final = bytes.toString('utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).findLast((event) => event.type === 'result');
test/refused-merge.test.mjs:82:const mergeEnd = (world) => world.events().findLast(({ event }) => event === 'merge.end');
test/retry.test.mjs:471:  const lastDecision = events.findLastIndex((each) => each.layer === 'L2' && each.event === 'attempt.decided');
test/returned-acceptance.test.mjs:508:  const judge = events.findLastIndex(({ layer, event }) => layer === 'L3' && event === 'dispatch');
test/run-decisions.test.mjs:416:  assert.ok(schedule.indexOf(drains[0]) > schedule.findLastIndex(({ event }) => event === 'slot.release'));
```

None looks up a forge read. Each picks an event, a phase record, a sent
detail, a reply or a line of a transcript, so none is an instance.

`test/setup-gate.test.mjs:3466`, `afterLastRead`, does start a window at the
last installation read, by `lastIndexOf`. It is not an instance: both its
callers claim only what is written after a read that shows the App, and
neither claims through it which reads came before. The caller at line 3480
asserts the count of reads apart, on line 3478.
