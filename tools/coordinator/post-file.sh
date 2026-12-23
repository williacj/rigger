#!/bin/sh
# ABOUTME: Sends a file on stdin through the adjacent post-check.mjs for pr-comment <pr> <file>,
# issue-comment <issue> <file> or pr-create <branch> <title> <file>. Exits 2 for bad arguments,
# otherwise with the check's status (0 on success, 1 on refusal).
set -eu

invalid() { printf '%s\n' 'post-file.sh: invalid arguments or missing, unreadable or empty file' >&2; exit 2; }
number() {
  case "$1" in ''|0*|*[!0123456789]*) invalid ;; esac
}

case "${1-}" in
  pr-comment|issue-comment)
    [ "$#" -eq 3 ] || invalid
    number "$2"
    file=$3
    set -- "${1%-comment}" comment "$2" ;;
  pr-create)
    [ "$#" -eq 4 ] && [ -n "$3" ] || invalid
    case "$2" in rigger-*) number "${2#rigger-}" ;; *) invalid ;; esac
    file=$4
    set -- pr create --title "$3" --head "$2" --base main ;;
  *) invalid ;;
esac
[ -f "$file" ] && [ -r "$file" ] && [ -s "$file" ] || invalid
exec node "$(dirname "$0")/post-check.mjs" "$@" -R williacj/rigger --body-file - < "$file"
