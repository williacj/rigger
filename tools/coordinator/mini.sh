#!/bin/bash
# ABOUTME: Chooses a second host or runs a fixed action there over ssh. RIGGER_SECOND_HOST lists
# hosts separated by spaces.
#   mini.sh pick              print the least busy host as listed, on one line
# Pick compares suite-slot holders plus waiters, then one-minute load, then list order. It takes
# no arguments and reserves nothing. Pass its answer as --host <host> before any action below.
# These actions require --host when more than one host is listed.
#   mini.sh worktree <card>   fetch origin; a worktree detached at origin/main; npm ci in it
#   mini.sh sync <card>       fetch origin; move the clean worktree to origin/rigger-<card>
#   mini.sh run <card> -- npm test|npm run test:host [-- <test path>...]
#                             start it detached in the worktree through the second host's suite slot
#   mini.sh remove <card>     remove the clean worktree
# The worktree is ~/GitHub/rigger-worktrees/<card>-engineer-mini of ~/GitHub/rigger there, and a
# run's output goes to ~/GitHub/rigger-worktrees/<card>-engineer-mini.log. No caller-supplied
# command reaches the second host: an action or argument outside this set is refused before ssh.
# Exits 0 done; 1 the action failed on the second host; 2 refused, with one line on stderr and no
# ssh call; 3 no listed host could be reached or gave a usable answer for pick, or ssh exited
# 255 for the selected host.

VARIABLE=RIGGER_SECOND_HOST
# refuse <what> <reason>: one stderr line, with what was refused shown printable and at most 120
# characters, so no caller-supplied byte can start a second line.
refuse() {
  local what=${1//[^[:print:]]/?}
  [ ${#what} -le 120 ] || what="${what:0:120}..."
  printf 'mini.sh: refused %s: %s\n' "$what" "$2" >&2; exit 2
}

LISTED=${RIGGER_SECOND_HOST-}
# No accepted value starts with '-', in the user part either, so ssh reads it as the destination.
HOST_FORM='^([A-Za-z0-9._][A-Za-z0-9._-]*@)?[A-Za-z0-9][A-Za-z0-9.-]*$'
# Only a space separates two values, so a tab or newline is refused rather than read as one.
[[ $LISTED != *[[:cntrl:]]* ]] || refuse "$VARIABLE=$LISTED" "it holds a control character; spaces separate its hosts"
IFS=' ' read -r -a HOSTS <<< "$LISTED"
[ ${#HOSTS[@]} -gt 0 ] || refuse "$VARIABLE" "it is unset, empty or only spaces; it names the second hosts"
for listed in "${HOSTS[@]}"; do
  [[ $listed =~ $HOST_FORM ]] || refuse "$VARIABLE value $listed" "not a host name, or user@host"
done

if [ "${1-}" = pick ]; then
  [ $# = 1 ] || refuse "argument $2" "pick takes no arguments"
  for host in "${HOSTS[@]}"; do
    # Check the whole byte stream before Bash can discard NULs or trailing newlines.
    # A failed ssh still disqualifies a host that printed a complete status.
    answer=$(
      set -o pipefail
      ssh "$host" '"$SHELL"' -l -c "'cd && exec GitHub/rigger/tools/coordinator/suite-slot.sh --status'" </dev/null 2>/dev/null |
        perl -C0 -0777 -ne 'print "$1 $2 $3" if /\Aholder=([01]) waiters=([0-9]+) load=([0-9]+(?:\.[0-9]+)?)\n\z/'
    )
    status=$?
    case $status in
      0)
        if [ -n "$answer" ]; then
          printf '%s %s\n' "$host" "$answer"
          continue
        fi
        reason='malformed suite-slot.sh status' ;;
      255) reason='ssh could not reach the host (255)' ;;
      126|127) reason="cannot execute suite-slot.sh (exit $status)" ;;
      *) reason="status probe exited $status" ;;
    esac
    printf 'mini.sh: skipping %s: %s\n' "$host" "$reason" >&2
  done | LC_ALL=C awk '
    { busy = $2 + $3 }
    NR == 1 || busy < least || (busy == least && $4 < load) { best = $1; least = busy; load = $4 }
    END { if (!NR) exit 3; print best }
  '
  exit $?
fi

# --host, ahead of the action, picks one listed value; with one listed, that value is the default.
actions='worktree, sync, run or remove'
if [ "${1-}" = --host ]; then
  [ $# -ge 2 ] || refuse "--host with no value" "--host takes one of the hosts $VARIABLE lists"
  HOST=
  for listed in "${HOSTS[@]}"; do [ "$listed" != "$2" ] || HOST=$2; done
  [ -n "$HOST" ] || refuse "--host $2" "not one of the hosts $VARIABLE lists"
  shift 2
  [ "${1-}" != pick ] || refuse "--host $HOST" "pick must be used without --host"
elif [ ${#HOSTS[@]} -eq 1 ]; then
  HOST=${HOSTS[0]}
  actions="pick, $actions"
else
  refuse "a call with no --host" "$VARIABLE lists ${#HOSTS[@]} hosts, so use pick alone or --host for $actions"
fi

[ $# -ge 1 ] || refuse "no action" "the action is one of $actions"
ACTION=$1; shift
case $ACTION in worktree|sync|run|remove) ;; *) refuse "action $ACTION" "the action is one of $actions" ;; esac
[ $# -ge 1 ] || refuse "$ACTION with no card" "a card is an issue number"
CARD=$1; shift
[[ $CARD =~ ^[1-9][0-9]*$ ]] || refuse "card $CARD" "a card is a decimal issue number with no leading zero"

REMOTE=()
if [ "$ACTION" = run ]; then
  COMMAND="${*}"
  [ $# -ge 3 ] && [ "$1" = -- ] && [ "$2" = npm ] || refuse "run $CARD${COMMAND:+ $COMMAND}" "run takes -- npm test or -- npm run test:host"
  shift 2
  if [ "$1" = test ]; then MODE=test; shift
  elif [ "$1" = run ] && [ "${2-}" = test:host ]; then MODE=test:host; shift 2
  else refuse "run $CARD${COMMAND:+ $COMMAND}" "run takes -- npm test or -- npm run test:host"
  fi
  if [ $# -gt 0 ]; then
    [ "$1" = -- ] || refuse "argument $1" "test paths follow a second --"
    shift
    [ $# -gt 0 ] || refuse "-- with no test path" "a second -- is followed by at least one test path"
    for path do
      [[ $path =~ ^test/[A-Za-z0-9._/-]+$ ]] || refuse "test path $path" "a test path is test/ then letters, digits, '.', '_', '/' or '-'"
      case /$path/ in */../*) refuse "test path $path" "a test path holds no .. segment" ;; esac
    done
  fi
  REMOTE=("$MODE" "$@")
elif [ $# -gt 0 ]; then
  refuse "argument $1" "$ACTION takes only a card"
fi

# The second host's side, read by sh from standard input with the action, card and arguments as its
# operands, so ssh's remote command line holds only words checked above. sh runs under the user's
# login shell there, so it finds npm and node on the PATH that host's profile sets.
ssh "$HOST" '"$SHELL"' -l -c "'sh -s -- $ACTION $CARD ${REMOTE[*]}'" <<'REMOTE'
set -u
action=$1 card=$2; shift 2
repo=$HOME/GitHub/rigger
wt=$HOME/GitHub/rigger-worktrees/$card-engineer-mini
shown="~/GitHub/rigger-worktrees/$card-engineer-mini"
fail() { printf 'mini.sh: %s\n' "$*" >&2; exit 1; }
# The mini worktree is the live checkout at its own path, detached, that holds no local branch.
# git, asked there, must answer that the repository is ~/GitHub/rigger, and git's record of the
# checkout it found, the path of its .git, must be in this directory. The record matters because git
# searches upward, and so answers for an enclosing checkout. The directories are compared, not their
# .git files, since a copy's .git can be a link to another checkout's. The path itself is no symbolic
# link, through which git would act on another checkout. Paths are compared by -ef, because git can
# spell one with other letter case on a file system that ignores case; a record can be relative to
# its own directory.
# git prints HEAD for a detached HEAD, but also for one on a branch with no commit, so HEAD must name
# a commit too. A rebase or bisect detaches HEAD, yet holds the branch it began on until it ends.
present() {
  [ ! -L "$wt" ] &&
    dir=$(git -C "$wt" rev-parse --absolute-git-dir 2>/dev/null) &&
    common=$(git -C "$wt" rev-parse --path-format=absolute --git-common-dir) &&
    [ "$common" -ef "$repo/.git" ] &&
    (cd "$dir" && [ "$(dirname "$(cat gitdir 2>/dev/null)")" -ef "$wt" ]) ||
    fail "no mini worktree for card $card at $shown"
  [ "$(git -C "$wt" rev-parse --symbolic-full-name HEAD 2>/dev/null)" = HEAD ] &&
    git -C "$wt" rev-parse --verify --quiet 'HEAD^{commit}' >/dev/null ||
    fail "$shown is not a mini worktree: its HEAD is not detached at a commit"
  for held in rebase-merge rebase-apply BISECT_START; do
    [ ! -e "$dir/$held" ] || fail "$shown is not a mini worktree: a rebase or bisect there is unfinished"
  done
}
clean() {
  # Every untracked file counts, whatever status.showUntrackedFiles says.
  changes=$(git -C "$wt" status --porcelain --untracked-files=all) || fail "cannot read the status of $shown"
  [ -z "$changes" ] || fail "$shown has uncommitted or untracked changes:
$changes"
}
fetch() { git -C "$repo" fetch --quiet origin || fail "cannot fetch origin in ~/GitHub/rigger"; }
# An install owed is recorded beside the worktree before the change that owes it, and cleared only
# once npm ci succeeds, so a sync after any failure installs again even where it does not move HEAD.
pending=$wt.ci-pending
owe() { ( : > "$pending" ) 2>/dev/null || fail "cannot write $shown.ci-pending"; }
install() {
  (cd "$wt" && npm ci) || fail "$1"
  rm -f "$pending"
}
case $action in
worktree)
  hooks=$(git -C "$repo" config --get core.hooksPath)
  [ "$hooks" = .githooks ] || fail "core.hooksPath in ~/GitHub/rigger is '$hooks', not .githooks"
  [ ! -e "$wt" ] || fail "$shown already exists"
  fetch
  head=$(git -C "$repo" rev-parse --verify --quiet 'refs/remotes/origin/main^{commit}') || fail "origin has no main"
  # On first use this directory is not there yet, and the record goes in it before git makes it.
  mkdir -p "$HOME/GitHub/rigger-worktrees" || fail "cannot make ~/GitHub/rigger-worktrees"
  owe
  git -C "$repo" worktree add --quiet --detach "$wt" "$head" || fail "cannot add $shown"
  install "npm ci failed in $shown; remove it, then worktree again"
  ;;
sync)
  present
  clean
  # Fetching the one branch fails where origin no longer has it, so a stale tracking ref is never used.
  git -C "$repo" fetch --quiet origin "+refs/heads/rigger-$card:refs/remotes/origin/rigger-$card" ||
    fail "origin has no branch rigger-$card, or could not be fetched"
  new=$(git -C "$repo" rev-parse --verify --quiet "refs/remotes/origin/rigger-$card^{commit}") ||
    fail "origin has no branch rigger-$card"
  old=$(git -C "$wt" rev-parse HEAD) || fail "cannot read HEAD in $shown"
  git -C "$wt" diff --quiet "$old" "$new" -- package-lock.json || owe
  git -C "$wt" reset --quiet --hard "$new" || fail "cannot move $shown to origin/rigger-$card"
  [ ! -e "$pending" ] || install "npm ci failed in $shown; sync again to retry it"
  ;;
run)
  present
  mode=$1; shift
  [ $# -gt 0 ] && set -- -- "$@"
  if [ "$mode" = test ]; then set -- npm test "$@"; else set -- npm run test:host "$@"; fi
  slot=$repo/tools/coordinator/suite-slot.sh
  [ -f "$slot" ] && [ -x "$slot" ] || fail "cannot start ~/GitHub/rigger/tools/coordinator/suite-slot.sh: not an executable file"
  cd "$wt" || fail "cannot enter $shown"
  ( : > "$wt.log" ) 2>/dev/null || fail "cannot open the run log $shown.log"
  nohup "$slot" "$card-engineer" -- "$@" > "$wt.log" 2>&1 < /dev/null &
  printf 'pid=%s\nlog=%s.log\n' "$!" "$shown"
  ;;
remove)
  present
  clean
  git -C "$repo" worktree remove "$wt" || fail "cannot remove $shown"
  rm -f "$pending"
  ;;
esac
REMOTE
status=$?
if [ "$status" = 255 ]; then
  printf 'mini.sh: the second host could not be reached (ssh exited 255)\n' >&2
  exit 3
fi
[ "$status" = 0 ] || exit 1
exit 0
