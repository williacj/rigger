// ABOUTME: L3's pull order: redos ahead of Ready cards, each group by declared priority and then
// oldest first, with the cards L2 refuses, the cards it ignores and the Ready cards a blocker holds
// reported beside it, and L3's account of what the board holds where a pull would claim nothing.

import { escalationStatus } from '../workflow/next-action.mjs';

/**
 * A card's rank under the declared order, lower pulled first: its option's place in it. A card with
 * no value and a card whose value the declaration does not name share the rank below every option.
 * With no declared order, every card holds the one rank.
 */
const rankOf = (card, declared) => {
  if (!declared) return 0;
  return card.priority.declared ? declared.indexOf(card.priority.value) : declared.length;
};

/**
 * The pull order over `items`, the board's cards as L0 hands them, each carrying its `column` and
 * its `priority` as `{ value, declared }`, or null where no order is declared, with `columns`,
 * the declared columns by key, and `declared`, the declared priority options highest rank first,
 * or null where none is declared.
 * `decide` is L2's next action for a card.
 *
 * A card in the `ready` column is a Ready card. A card in `coding`, `review` or `owner` is a
 * redo. No card in any other column is offered to L2. An answer to dispatch or judge, move,
 * continue, return, escalate, merge or remove enters the pull order; an ignore does not. Returns `pulls`,
 * each with `card` and `redo`, and the fields of L2's answer; for a judge answer, `judges` names
 * the roles L2 named, first
 * pulled first, and `refusals`,
 * each `{ card, reason }` as L2 gave it. A card L2 ignores is in neither, and is in `ignored`,
 * each `{ card, next }`, L2's answer carried unread, in the order the board lists them.
 * Beside them, `blocked`, each card whose answer carries its blockers, `{ card, blockedBy }`, or why
 * its blockers read failed, `{ card, blockersUnread }`: a card L2 answers `blocked` is passed over
 * and never pulled, so the next card in the order is (`R-SCHED-144`), a refusal or an escalation
 * carrying its blockers is in `refusals` or `pulls` as well (the architect's P3 on #1815), and an
 * ignored card whose blockers read failed is in `ignored` as well.
 */
export function pullOrder({ items, columns, declared }, decide) {
  const redoColumns = [columns.coding, columns.review, columns.owner];
  const pulls = [];
  const refusals = [];
  const ignored = [];
  const blocked = [];
  for (const card of items) {
    const redo = redoColumns.includes(card.column);
    if (!redo && card.column !== columns.ready) continue;
    const next = decide(card);
    if (next.action === 'dispatch') pulls.push({ card, kind: next.kind, redo });
    if (next.action === 'judge') pulls.push({ card, kind: next.kind, redo, judges: next.judges.map((judge) => judge.role) });
    if (['move', 'continue', 'return', 'escalate', 'merge', 'remove'].includes(next.action)) pulls.push({ card, redo, ...next });
    if (next.action === 'refuse') refusals.push({ card: next.card, reason: next.reason });
    if (next.action === 'ignore') ignored.push({ card: card.number, next });
    if (next.blockedBy !== undefined) blocked.push({ card: card.number, blockedBy: next.blockedBy });
    if (next.blockersUnread !== undefined) blocked.push({ card: card.number, blockersUnread: next.blockersUnread });
  }
  pulls.sort((a, b) => Number(b.redo) - Number(a.redo)
    || rankOf(a.card, declared) - rankOf(b.card, declared)
    || a.card.number - b.card.number);
  return { pulls: pulls.map(({ card, ...pull }) => ({ card: card.number, ...pull })), refusals, ignored, blocked };
}

/** The columns Rigger works, by the config's keys. */
const WORKED = ['ready', 'coding', 'review', 'owner'];

/** Who can act next on a card nothing would pull, as L2's answers name them (`R-SCHED-149`). */
const WHO = ['author', 'owner', 'forge', 'rigger', 'none'];

/**
 * Each of `items`, the board's cards, that carries the escalation label, as `[number, answer]`:
 * L2's answer in `answers`, by number, where it gave one, and otherwise its escalation status.
 */
export const escalatedOf = (items, answers) => items.map((card) => [card.number,
  answers.has(card.number) ? answers.get(card.number) : escalationStatus(card)])
  .filter(([, answer]) => answer?.escalated);

/**
 * Each card `order`, a `pullOrder` answer, refuses, but one L2's answer in `answers` names as
 * escalated, as `{ card, reason }`: a blocked card whose line of work the forge holds is escalated
 * as it is without its blocker (`R-WORK-55`), and refused for what the forge holds too (`R-SCHED-145`).
 */
export const refusedOf = (order, answers) => [...order.refusals.filter(({ card }) => !answers.get(card)?.escalated),
  ...order.pulls.filter(({ action, blockedBy }) => action === 'escalate' && blockedBy !== undefined).map(({ card, reason }) => ({ card, reason }))];

/**
 * What the board holds, as one pull read it (`R-SCHED-150`, `R-SCHED-151`): `items`, every card on
 * it, a card a run set aside or claimed among them, in `columns`; `order`, that pull's `pullOrder`
 * over the cards it offered L2; `answers`, L2's answer for each of those by number; and
 * `admission`, the state it read, if any. Where admission is not open, each card the pull would
 * claim waits on the owner instead, and is in `ignored` with the cards L2 ignores, unless it
 * carries the escalation label, which alone names it (`R-SCHED-154`). A card in `order.blocked`,
 * which its blockers name, is in neither (`R-SCHED-156`). `since` is what the run that read it has
 * changed since: `columns`, the column it put each card in, by number, which stands in place of the
 * one read; and `merged`, whether it merged a pull request or may have, which can change what the forge holds of
 * any other card, so no card is counted from the answers before it. It answers
 * whether any card is in a column Rigger works but Rigger's own status issue (`worked`), the count
 * of `ignored` cards under each who-acts-next (`waits`), and the counts of escalated and refused
 * cards.
 */
export function boardHeld({ items, columns, order, answers, admission, since = { columns: new Map(), merged: false } }) {
  const shut = admission === undefined || admission.state === 'open' ? undefined : admission.state === 'closed' ? 'admission is closed' : 'admission cannot be read';
  const escalated = escalatedOf(items, answers).map(([card]) => card);
  const blocked = new Set(order.blocked.map(({ card }) => card));
  const held = shut === undefined ? [] : order.pulls.filter(({ card }) => !escalated.includes(card)).map(({ card }) => ({ card, next: { waits: [{ on: 'owner', names: shut }] } }));
  const ignored = [...order.ignored, ...held].filter(({ card }) => !blocked.has(card));
  const status = new Set(order.ignored.filter(({ next }) => next.code === 'status-issue').map(({ card }) => card));
  const placed = [...items.filter(({ number }) => !since.columns.has(number)), ...[...since.columns].map(([number, column]) => ({ number, column }))];
  const worked = placed.some((card) => WORKED.some((key) => columns[key] === card.column) && !status.has(card.number));
  if (since.merged) return { worked, waits: {}, escalated: 0, refused: 0, ignored: [] };
  return {
    worked,
    waits: Object.fromEntries(WHO.map((on) => [on, ignored.filter(({ next }) => next.waits?.some((each) => each.on === on)).length])),
    escalated: escalated.length,
    refused: refusedOf(order, answers).length,
    ignored,
  };
}
