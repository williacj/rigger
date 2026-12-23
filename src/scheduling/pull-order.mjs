// ABOUTME: L3's pull order: redos ahead of Ready cards, each group by declared priority and then
// oldest first, with the cards L2 refuses, and the Ready cards a blocker holds, reported beside it.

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
 * each `{ card, reason }` as L2 gave it. A card L2 ignores is in neither. Beside them, `blocked`,
 * each card whose answer carries its blockers, `{ card, blockedBy }`, or why its blockers read
 * failed, `{ card, blockersUnread }`: a card L2 answers `blocked` is passed over and never pulled,
 * so the next card in the order is (`R-SCHED-144`), a refusal or an escalation carrying its
 * blockers is in `refusals` or `pulls` as well (the architect's P3 on #1815), and an ignored card
 * whose blockers read failed is in `blocked` alone.
 */
export function pullOrder({ items, columns, declared }, decide) {
  const redoColumns = [columns.coding, columns.review, columns.owner];
  const pulls = [];
  const refusals = [];
  const blocked = [];
  for (const card of items) {
    const redo = redoColumns.includes(card.column);
    if (!redo && card.column !== columns.ready) continue;
    const next = decide(card);
    if (next.action === 'dispatch') pulls.push({ card, kind: next.kind, redo });
    if (next.action === 'judge') pulls.push({ card, kind: next.kind, redo, judges: next.judges.map((judge) => judge.role) });
    if (['move', 'continue', 'return', 'escalate', 'merge', 'remove'].includes(next.action)) pulls.push({ card, redo, ...next });
    if (next.action === 'refuse') refusals.push({ card: next.card, reason: next.reason });
    if (next.blockedBy !== undefined) blocked.push({ card: card.number, blockedBy: next.blockedBy });
    if (next.blockersUnread !== undefined) blocked.push({ card: card.number, blockersUnread: next.blockersUnread });
  }
  pulls.sort((a, b) => Number(b.redo) - Number(a.redo)
    || rankOf(a.card, declared) - rankOf(b.card, declared)
    || a.card.number - b.card.number);
  return { pulls: pulls.map(({ card, ...pull }) => ({ card: card.number, ...pull })), refusals, blocked };
}
