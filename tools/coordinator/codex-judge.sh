#!/bin/sh
# ABOUTME: Runs the Codex CLI as one judge on one Rigger pull request at its current head, in a fresh
# clone detached at that head whose push URL is disabled; writes its JSON stream to a log.
# Usage: codex-judge.sh <pr> <card> <round>
# The judge brief is a forge comment: JUDGE_BRIEF names its id, defaulting to the Codex judge
# brief on #1527.
# JUDGE_ROLE names the role prompt the judge reads (default reviewer); it is part of the scratch name.
# JUDGE_NOTE appends a coordinator note to the prompt.
# NO_SUITE=1 tells the judge not to run the full suite (C16).
# NO_POST=1 makes a dry run: the judge writes its verdict file and posts nothing.
# Run it from the main checkout, never from a card's clone or a directory under the engine's
# worktree root.
# RIGGER_WORKTREE_ROOT (default $HOME/GitHub/rigger-worktrees) holds the round's directory,
# judge-<pr>-codex-r<round> or judge-<pr>-codex-<role>-r<round>, with the clone in its repo.
# RIGGER_REPO_URL (default https://github.com/williacj/rigger.git) is the repository it clones.
# CODEX_LOG_DIR (default $RIGGER_WORKTREE_ROOT/coordinator-logs) holds its log and prompt copy.
set -eu
pr="$1"; card="$2"; round="$3"
brief="${JUDGE_BRIEF:-7292087722}"; role="${JUDGE_ROLE:-reviewer}"
root="${RIGGER_WORKTREE_ROOT:-$HOME/GitHub/rigger-worktrees}"
base="$root/judge-$pr-codex-$role-r$round"; [ "$role" = reviewer ] && base="$root/judge-$pr-codex-r$round"
work="$base/repo"; tmp="$base/tmp"
script=$(realpath "$0")
tools=${script%/*}
S="${CODEX_LOG_DIR:-$root/coordinator-logs}"; mkdir -p "$S" "$tmp"
tag="judge-$pr-codex-r$round"; [ "$role" = reviewer ] || tag="judge-$pr-codex-$role-r$round"; log="$S/$tag.jsonl"
if [ ! -e "$work" ]; then
  n=0
  until git clone -q "${RIGGER_REPO_URL:-https://github.com/williacj/rigger.git}" "$work"; do
    n=$((n + 1)); [ "$n" -ge 3 ] && exit 1; rm -rf "$work"; sleep 10
  done
fi
sha=$(gh pr view "$pr" -R williacj/rigger --json headRefOid -q .headRefOid)
git -C "$work" fetch -q origin "pull/$pr/head"
git -C "$work" checkout -q --detach "$sha"
git -C "$work" remote set-url --push origin "judge-never-pushes"
git -C "$work" config core.hooksPath .githooks
# The acceptance label is L2's acceptanceDigest at the commit the gate workflow on origin/main
# pins as RIGGER_COMMIT, the one the gate computes a marker's digest with (#1570).
fail() { printf 'codex-judge.sh: %s\n' "$1" >&2; exit 1; }
git -C "$work" show origin/main:.github/workflows/rigger-gate.yml > "$tmp/rigger-gate.yml" || fail "cannot read .github/workflows/rigger-gate.yml on origin/main"
# The pin is the one line keyed RIGGER_COMMIT, quoted or not, a direct child of the top-level env,
# whose value is 40 hex digits in either case, bare or quoted, any comment set off by a space.
# Any other shape, count or place is refused, never guessed at.
pin=$(node -e '
const lines = require("node:fs").readFileSync(process.argv[1], "utf8").split("\n").map((line) => line.replace(/\r$/, ""));
const fail = (why) => {
  process.stderr.write(`codex-judge.sh: cannot read RIGGER_COMMIT in .github/workflows/rigger-gate.yml on origin/main: ${why}\n`);
  process.exit(1);
};
const keyed = lines.flatMap((line, at) => (/^\s*(["\x27]?)RIGGER_COMMIT\1\s*:/.test(line) ? [at] : []));
if (keyed.length !== 1) fail(keyed.length === 0 ? "no line assigns it" : `${keyed.length} lines assign it`);
const [at] = keyed;
const value = /^(\s+)RIGGER_COMMIT:\s*([\x27"]?)([0-9a-fA-F]{40})\2(\s+#.*)?\s*$/.exec(lines[at]);
if (!value) fail(`line ${at + 1} does not assign it a 40-hex commit, bare or quoted`);
const significant = (line) => line.trim() !== "" && !line.trim().startsWith("#");
const top = lines.slice(0, at).findLastIndex((line) => /^\S/.test(line) && significant(line));
const child = lines.slice(top + 1).find(significant);
if (top < 0 || !/^env:\s*(#.*)?$/.test(lines[top]) || !child.startsWith(value[1]) || /^\s/.test(child.slice(value[1].length))) {
  fail(`line ${at + 1} is not in the workflow\x27s top-level env`);
}
process.stdout.write(value[3].toLowerCase());
' "$tmp/rigger-gate.yml")
pinned="$tmp/rigger-$pin"; mkdir -p "$pinned"
git -C "$work" archive -o "$pinned.tar" "$pin" src || fail "cannot read src/ at the pinned commit $pin in the clone"
tar -xf "$pinned.tar" -C "$pinned"
gh issue view "$card" -R williacj/rigger --json body -q .body > "$tmp/card-$card-body" || fail "cannot read card #$card's body"
accrev=$(node --preserve-symlinks --input-type=module -e '
const [marker, body, card] = process.argv.slice(1);
const { mkdtempSync, readFileSync, rmSync, symlinkSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const { dirname, join } = await import("node:path");
const { pathToFileURL } = await import("node:url");
// Node rejects encoded backslashes in module URLs. Give the pinned tree a temporary
// alias for the import without changing the round directory handed to the judge.
async function pinnedMarker() {
  if (!marker.includes("\\")) return import(pathToFileURL(marker).href);
  const dir = mkdtempSync(join(tmpdir(), "judge-pin-"));
  try {
    symlinkSync(dirname(marker), join(dir, "workflow"));
    return await import(pathToFileURL(join(dir, "workflow", "marker.mjs")).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const { acceptanceDigest } = await pinnedMarker();
// gh -q prints the body followed by one LF (card #1570); the gate digests the body without it.
const text = readFileSync(body, "utf8");
const digest = acceptanceDigest(text.endsWith("\n") ? text.slice(0, -1) : text);
if (digest === acceptanceDigest("")) {
  process.stderr.write(`codex-judge.sh: card #${card} holds no acceptance items\n`);
  process.exit(1);
}
process.stdout.write(digest);
' "$pinned/src/workflow/marker.mjs" "$tmp/card-$card-body" "$card")
PR=$pr CARD=$card ROUND=$round SHA=$sha ACCREV=$accrev BASE=$base TMP=$tmp \
BRIEF=$brief ROLE=$role SLOT="$tools/suite-slot.sh" POST="$tools/post-file.sh" \
  perl -pe 's/@(PR|CARD|ROUND|SHA|ACCREV|BASE|TMP|BRIEF|ROLE|SLOT|POST)@/$ENV{$1}/g' \
  < "$tools/codex-judge-prompt.md" > "$S/$tag-prompt.md"
if [ -n "${JUDGE_NOTE:-}" ]; then
  printf '\n%s\n' "$JUDGE_NOTE" >> "$S/$tag-prompt.md"
fi
if [ -n "${NO_SUITE:-}" ]; then
  printf '\n%s\n' "**No full suite this run (coordinator's call C16).** Another judge runs the fresh-clone suite. Run only named test files (\`npm test -- <file>\`) and guarded mutations of named files, directly and not through \`suite-slot.sh\` (C50), and take the full-suite evidence from CI at the head." >> "$S/$tag-prompt.md"
fi
if [ -n "${NO_POST:-}" ]; then
  printf '\n%s\n' "**Dry run.** This run checks the judge's output format only. Do not post anything to GitHub: write the verdict file, then skip the post step and finish with your report." >> "$S/$tag-prompt.md"
fi
cd "$work"
TMPDIR="$tmp" ZDOTDIR="$tools/post-check" BASH_ENV="$tools/post-check/bash-env.sh" \
  exec codex exec --json --disable shell_snapshot --disable shell_snapshot_v2 -C "$work" --add-dir "$base" \
  --sandbox danger-full-access \
  -c model_reasoning_effort='"high"' - < "$S/$tag-prompt.md" > "$log" 2>&1
