// ABOUTME: Reads one pin from a workflow's top-level `env:` mapping, as the promotion step in
// .github/workflows/release.yml reads it, which has to stay inline there.

/** The forms the reader does not follow, so that it fails on one rather than misreading it. */
const NOT_FOLLOWED = [
  /^\s*(?:-\s+)?["'?]/, // a key in quotes, or an explicit `?` key
  /^\s*(?:-\s+)?<<\s*:|:\s+[&*!]|^\s*-\s+[&*!]/, // a merge key, an anchor, an alias or a tag
  /^\s*(?:-\s+)?[^\s:#][^:#]*:\s+(?:"(?!(?:[^"\\]|\\.)*"\s*(?:#.*)?$)|'(?!(?:[^']|'')*'\s*(?:#.*)?$))/, // a quoted scalar left open
];

const depthOf = (line) => line.length - line.trimStart().length;

/** The full SHA that `key` has in the top-level `env:` of the workflow `text`, or null where this cannot tell. */
export function workflowPin(text, key) {
  const every = text.split('\n');
  // YAML reads a carriage return as a line break, and a tab or byte order mark hides an indent. A
  // directive or a document marker could bring a second `env:`.
  if (/\r|^\uFEFF/.test(text) || every.some((line) => /^ *\t|^%|^(?:---|\.\.\.)(?:\s|$)/.test(line))) return null;
  const lines = every.filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'));

  // A block scalar's lines are its text, not mappings, so they are passed over.
  let scalar = null;
  for (const line of lines) {
    if (scalar !== null && depthOf(line) > scalar) continue;
    scalar = /:\s*[|>][-+0-9]*\s*(?:#.*)?$/.test(line) ? depthOf(line) : null;
    if (NOT_FOLLOWED.some((form) => form.test(line))) return null;
  }

  const tops = lines.flatMap((line, at) => (/^env\s*:\s*(?:#.*)?$/.test(line) ? [at] : []));
  if (tops.length !== 1) return null;
  const after = lines.slice(tops[0] + 1);
  const end = after.findIndex((line) => depthOf(line) === 0);
  const env = end === -1 ? after : after.slice(0, end);
  const found = env.flatMap((line, at) => {
    const [, name, rest] = /^\s*([^:\s]+)\s*:(\s.*|)$/.exec(line) ?? [];
    return depthOf(line) === depthOf(env[0]) && name === key ? [{ at, rest: rest.trim() }] : [];
  });
  if (found.length !== 1) return null;
  const [{ at, rest }] = found;
  // A value that runs onto the next line is no single SHA.
  if (env[at + 1] !== undefined && depthOf(env[at + 1]) > depthOf(env[0])) return null;
  const quoted = /^(['"])([^'"]*)\1\s*(?:#.*)?$/.exec(rest);
  const value = quoted ? quoted[2] : rest.replace(/\s+#.*$/, '');
  // Unquoted, digits alone or around one `e` are a number to YAML.
  if (!/^[0-9a-f]{40}$/.test(value) || (!quoted && /^[0-9]+(?:e[0-9]+)?$/.test(value))) return null;
  return value;
}
