<!-- ABOUTME: Card 1802's journal: what `rigger once` prints for a card routed to a role, the case table against the board and the record, the fix, the receipts, and what was left alone. -->

# #1802 — `rigger once` reports a routed card as it ended

Route: branch `rigger-1802`, the topic rule `rigger-{number}` in `rigger.config.mjs`; kind `change`;
finished by hand after the seventh round, under PV-K130. The kind's judges are `reviewer` and
`architect`, on `codex`. Built against acceptance digest
`887a0a875656c6b57ee1f513269ad23623d54f88f7f272ba926b4d85118f1629`, 19 items, unchanged. This answers
the seventh round's finding on what `once` prints. No routing decision, `ARCHITECTURE.md` text or budget
changed.

## The faults

All are in `outcomes` in `src/cli/once.mjs`, which `once` and `run` share.

1. **Mixed escalations.** The line took its category from the escalation the role ended in, and its
   reason or acceptance item from the one the role was sent for.
2. **A false "handled".** Where the owner's comment, move or label was refused, the line said the role
   had handled the escalation. After a refused label it also named Coding, with the card in Owner.
3. **"Handled" with no settle.** Where the sink refused the role's own end, Rigger never settled the
   escalation, and the line still said the role had handled it. The table found this one.

## The fix

- A finished escalation prints its own category and its own reason.
- An unfinished one prints "role `pm` did not settle its escalation, so Rigger escalates it", then the
  category, "to the owner" and the reason. It names no column. The refusal follows on its own line, as before.
- A role whose end Rigger could not settle prints "role `pm` ended, and Rigger could not settle its
  escalation", then what the sink refused.
- "Handled its escalation; card is in Review" or "Coding" prints only where L2's settle says handled.

## The table

A throwaway test ran `once` over 161 cells, at the seventh round's head `0164586b`, at the fix, and at the
base `d2efe5bb`. A script compared the first line with the board's column and the last
`review.escalate` event. The test was then removed.

- **Cause:** a maker that delivered nothing, a maker's own note, a judge's second failure.
- **The role:** settles with no pull request, settles with one open, writes a critical note, writes an
  ambiguous note, exits 7, does not start twice, is not sent because the card's labels select two tiers,
  ends with its end unrecorded.
- **Refused:** nothing, the routing comment, the owner's comment, the board move, the label, the comments
  read, the pull requests read.
- **Not run:** a judge's failure with the pull request opened by the role, as it is open already.

Of the cells, 68 print another line than at `0164586b`. No cell's board, record or exit changed. The two
maker causes give, at the fix:

| The role | Refused | Board | The last escalation recorded | What the line says |
|---|---|---|---|---|
| settles, no pull request | nothing, or an owner write it never makes | Coding | the first, to `pm` | handled; card is in Coding |
| settles, pull request open | as above, but the move | Review | the first, to `pm` | handled; card is in Review |
| settles, pull request open | the move | Coding | the first, to `pm` | the first escalation, then the refusal |
| settles | the pull requests read | Coding | the first, to `pm` | the first escalation, then the failed read |
| settles, writes a note, or exits 7 | the comments read | Owner, labelled | to the owner, `ambiguous`, the failed read | that category and reason |
| writes a note | nothing, or the pull requests read | Owner, labelled | to the owner, the note's category and reason | that category and reason |
| exits 7 | nothing, or the pull requests read | Owner, labelled | to the owner, `ambiguous`, that exit | that category and reason |
| does not start twice | nothing, or either read | Owner, labelled | to the owner, `ambiguous`, both failed starts | that category and reason |
| writes a note, exits 7, or does not start | the comment, or the move | Coding | to the owner, as in the rows above | did not settle, that category and reason, then the refusal |
| writes a note, exits 7, or does not start | the label | Owner, no label | to the owner, as in the rows above | did not settle, that category and reason, then the refusal |
| not sent, two tiers | nothing, or a read | Owner, labelled | to the owner, `ambiguous`, the two tiers | that category and reason |
| not sent, two tiers | the comment, the move or the label | Coding, or Owner after a refused label | to the owner, `ambiguous`, the two tiers | **the first escalation**, then the refusal |
| any but the two tiers | the routing comment | Coding | the first, to `pm` | the first escalation, then the refusal |
| ends unrecorded | any but the routing comment | Coding | the first, to `pm` | ended, not settled, then the refused event |

For a judge's second failure, no line changed. `once` says the card was claimed for its judges alone, how
the judge failed, and any refusal. It never speaks of the escalation, the role or a column, and
did not at the base.

In the throwaway table a refused move also refused the pull into Coding where the role was never started,
so those four cells raised no escalation. The kept test refuses the move only after the escalation.

## Left alone, for the coordinator

- **The two-tiers row in bold.** With an owner write refused, the line names the first escalation, not the
  one on its way to the owner. Its category and reason belong together, it claims no handling and no
  column, and the refusal follows. The loop does not hand the reporter the later escalation there, so
  naming it needs a change to `src/scheduling/loop.mjs`. The wording is the base's, and at the base a
  maker's own note already met it.
- **The judge's cause.** That `once` prints nothing of an escalation raised on a judge's failure is the
  base's behaviour, and those lines share nothing with this fix.

The base already printed faults 1 to 3 for a maker's own note. They are the same lines, so the fix
covers them.

## The tests

| Test | Defect it catches |
|---|---|
| `once`, "once says of a card routed to a role one escalation …", 52 cases | The line pairs one escalation's category with another's reason or item, or says a role handled a card that is on its way to the owner, or names a column the board does not show. |

It ran before the fix: the cases of faults 1 to 3 failed, each by its assertion on the line.

Two existing tests changed.

- **`judge-dispatch`, "each of the two causes dispatches the named role once …".** With the pull requests
  unreadable it now asserts that the settle failed before it reads the failure's messages.
- **`network-boundary`, the source inventory.** The entry for the edited line of `once.mjs` holds its new
  text, under `D33` rule 3: it passed before the fix and failed at it. Its mentions and reason stand.

## Mutation receipts

By `npm run mutation:receipt` at `745ed47a`, each anchor found once. M1 to M8 change `src/cli/once.mjs` and
run the test above. M9 changes `src/workflow/transitions.mjs` and runs the `judge-dispatch` test. Counts
are the same for original, mutant and restored; exits are in that order.

| Id | Anchor → replacement | Status | Tests run | Mutant's failures | Exits |
|---|---|---|---|---|---|
| M1 | the finished line's `loopReason(each)` → `loopReason(each.settled.value)` | killed | 53 | 11 | 0, 1, 0 |
| M2 | `each.raiser === 'loop'` → `each.settled.value.raiser === 'loop'` | killed | 53 | 6 | 0, 1, 0 |
| M3 | `ended, and Rigger could not settle its escalation` → `handled its escalation; card is in Coding` | killed | 53 | 3 | 0, 1, 0 |
| M4 | `role.settled.action === 'escalate' ?` → `false ?` | killed | 53 | 19 | 0, 1, 0 |
| M5 | the unfinished line's `role.settled.category` → `each.settled.value.category` | killed | 53 | 7 | 0, 1, 0 |
| M6 | the unfinished line's `loopReason(role.settled)` → `loopReason(each.settled.value)` | killed | 53 | 19 | 0, 1, 0 |
| M7 | `review ? 'Review' : 'Coding'` → `review ? 'Coding' : 'Coding'` | killed | 53 | 3 | 0, 1, 0 |
| M8 | a comment's words, `The answer's own reason:` → `The reason of the answer:` | survived | 53 | 0 | 0, 0, 0 |
| M9 | the settle's `throw read.reason` for unread pull requests → an answer of `handled` with none open | killed | 4 | 2 | 0, 1, 0 |

M1 and M2 put fault 1 back, M4 fault 2 and M3 fault 3. M9 shows the changed assertion fails, and not a
`TypeError`. The failure counts include the parent test.

## `proof:diff`

Base `d2efe5bb`, head `745ed47a`, by `npm run proof:diff -- test/once.test.mjs --timeout 600`: 246 tests at
each side, the head passing. Of the 52 cases, 35 `prove` and 17 pass at the base. Those 17 guard lines that
were right already: a maker's note handled, the judge's lines, and the first escalation named after a
refusal. The parent has no verdict at the base, because it fails only through its cases.
`judge-dispatch` holds a skipped or todo test, so the tool gives it no verdict. M9 stands in its place.

## The checks

At `745ed47a`, on the macOS host in its one suite slot:

- `npm test`: exit 0. Of 12,096 tests, 12,093 pass, 0 fail, 1 is skipped and 2 are todo.
- `npm run test:host --` over `once-host`, `escalation-once-host`, `escalation-loop-host`, `loop-host` and
  `card-workflow-host`: exit 0, 142 of 142 pass.
- `npm run budget:package`: 15,805 lines against 15,830. Its lines for `src/cli/` and `src/config/` add
  up to 3,190 against 3,190.

An earlier full run at `f6ee8fd3` failed one test, "every git this repository spawns is handed an
environment the call names": the new test's stand-in for a spawn did not name the environment. It does at
`745ed47a`.

## The searches for the same fault

- `git grep -n "escalationRole\b\|loopReason(\|'handled'\|settled\.value\.raiser\|settle\.value\.raiser" -- src`:
  outside `loop.mjs` and `transitions.mjs`, which make these answers, the hits are the fixed lines and
  `once.mjs:64`, which words the maker's own settle from that settle alone.
- `git grep -n "messagesOf(" -- test/judge-dispatch.test.mjs`: ten lines. Each other line that matches
  a message asserts the failure first, and the rest read it only where it exists.
