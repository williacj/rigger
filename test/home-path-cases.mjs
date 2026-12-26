// ABOUTME: The rows of "What names the home directory", each a home directory, a text and what Rigger
// writes for it, and what their tests share: a verdict holding a text, and a run under another home.

/**
 * Each case: `home`, what `HOME` holds, `/Users/a` where it says none; `text`; and `shown`, the
 * text with `~` for each path that names the home directory, written by hand, absent where none does.
 */
export const CASES = [
  { row: 'N1, at the start of a line', text: '/Users/a/x is kept\n/Users/a/y too', shown: '~/x is kept\n~/y too' },
  { row: 'N1, after a space', text: 'see /Users/a/x', shown: 'see ~/x' },
  { row: 'N1, after a backtick', text: 'ran `/Users/a/x`', shown: 'ran `~/x`' },
  { row: 'N1, after (', text: 'kept (/Users/a/x)', shown: 'kept (~/x)' },
  { row: 'N1, after =', text: 'TMPDIR=/Users/a/x', shown: 'TMPDIR=~/x' },
  { row: 'N1, after "', text: '"/Users/a/x"', shown: '"~/x"' },
  { row: 'N1, in a file URL', text: 'file:///Users/a/x', shown: 'file://~/x' },
  { row: 'N1, twice in one line', text: 'cp /Users/a/x /Users/a/y', shown: 'cp ~/x ~/y' },
  { row: 'N1, a home reported with a trailing /', home: '/Users/a/', text: 'see /Users/a/x', shown: 'see ~/x' },
  { row: 'N1, a home holding a .', home: '/Users/a.b', text: 'see /Users/a.b/x', shown: 'see ~/x' },
  { row: 'N1, two paths that overlap', home: '/x /x', text: '/x /x /x', shown: '~ /x' },
  { row: 'N2, at the end of the text', text: 'cd /Users/a', shown: 'cd ~' },
  { row: 'N2, before a . that ends a sentence', text: 'It ran in /Users/a. It passed.', shown: 'It ran in ~. It passed.' },
  { row: 'N2, before a . at the end of the text', text: 'It ran in /Users/a.', shown: 'It ran in ~.' },
  { row: 'N2, before a backtick', text: 'in `/Users/a`', shown: 'in `~`' },
  { row: 'N2, before a :', text: 'PATH=/Users/a:/bin', shown: 'PATH=~:/bin' },
  { row: 'N3, before a letter', text: 'see /Users/ab' },
  { row: 'N3, before a digit', text: 'see /Users/a1/x' },
  { row: 'N3, before a . that a letter follows', text: 'see /Users/a.b/x' },
  { row: 'N3, before a -', text: 'see /Users/a-b' },
  { row: 'N3, before a _', text: 'see /Users/a_b' },
  { row: 'N3, before a letter of another script', text: 'see /Users/aé' },
  { row: 'N3, a home holding a ., where another character stands', home: '/Users/a.b', text: 'see /Users/aXb/x' },
  { row: 'N4, after a letter', text: 'see /srv/Users/a/x' },
  { row: 'N4, after an option letter', text: 'cc -I/Users/a/x' },
  { row: 'N4, after an escaped line break', text: 'printed "one\\n/Users/a/x"' },
  { row: 'N4, after a letter of another script', text: 'see é/Users/a/x' },
  { row: 'N4, after a -', text: 'see -/Users/a' },
  { row: 'N4, after a .', text: 'see ./Users/a/x' },
  { row: 'N4, after a ~', text: 'see ~/Users/a/x' },
  { row: 'N5', text: 'see ~/x' },
  { row: 'N6, a home of /', home: '/', text: 'see /Users/a/x and / and //' },
  { row: 'N6, an empty home', home: '', text: 'see /Users/a/x' },
  { row: 'N6, a home that is no absolute path', home: 'Users/a', text: 'see Users/a/x and /Users/a/x' },
  { row: 'N6, a home the lookup fails for', home: `/Users/a${'/'.repeat(5000)}`, text: 'see /Users/a/x' },
];

/** What `act` answers with `HOME` holding `home`, or unset where it is undefined, `HOME` put back after. */
export async function underHome(home, act) {
  const held = process.env.HOME;
  const set = (value) => { if (value === undefined) delete process.env.HOME; else process.env.HOME = value; };
  set(home);
  try {
    return await act();
  } finally {
    set(held);
  }
}

/** `path` as Rigger writes it on the forge, from `~` where it is under the home directory `home`, with or without a trailing `/`. */
export function fromHome(path, home) {
  const directory = home.replace(/\/+$/, '');
  return directory !== '' && path.startsWith(`${directory}/`) ? `~${path.slice(directory.length)}` : path;
}

/** `text` as Rigger writes it on the forge, each path in it under the home directory `home` written from `~`. */
export function textFromHome(text, home) {
  const directory = home.replace(/\/+$/, '');
  return directory === '' ? text : text.replaceAll(`${directory}/`, '~/');
}

/** The round a verdict `verdictSaying` writes was dispatched for, as the check is given it. */
export const ROUND = { card: 42, pull: 77, head: 'a'.repeat(40), digest: 'b'.repeat(64), count: 1, role: 'reviewer', provider: 'codex', dispatch: 'd-11111111-2222-3333-4444-555555555555', evidence: 'e'.repeat(64) };

/** A verdict the gate reads at `ROUND`, `text` its last lines, from line 16 on. */
export const verdictSaying = (text) => [
  'Sound: the widget is blue.',
  '```rigger-marker',
  `card: ${ROUND.card}`,
  `pull: ${ROUND.pull}`,
  `head: ${ROUND.head}`,
  `digest: ${ROUND.digest}`,
  `role: ${ROUND.role}`,
  `provider: ${ROUND.provider}`,
  'verdict: sound',
  'item 1: met',
  'coverage: covered',
  `dispatch: ${ROUND.dispatch}`,
  `evidence: ${ROUND.evidence}`,
  '```',
  'What I ran:',
  text,
].join('\n');
