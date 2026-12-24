#!/bin/bash
# ABOUTME: Chooses a second host or runs a fixed action there over ssh. RIGGER_SECOND_HOST lists
# hosts separated by spaces.
#   mini.sh pick              print the least busy host as listed, on one line
# Pick ranks hosts by the jobs that must finish before a new one could start, which is suite-slot
# holders plus waiters, less the host's slots, plus 1, and never below 0. The fewest wins, then the
# fewest holders plus waiters, then the lowest one-minute load, then list order. It takes
# no arguments and reserves nothing. Pass its answer as --host <host> before any action below.
# These actions require --host when more than one host is listed.
#   mini.sh worktree <card>   fetch origin; a worktree detached at origin/main; npm ci in it
#   mini.sh sync <card>       fetch origin; move the clean worktree to origin/rigger-<card>
#   mini.sh run <card> [--limit <seconds>] -- npm test|npm run test:host [-- <test path>...]
#                             start it detached in the worktree through the second host's suite slot,
#                             which ends it at --limit, decimal seconds from 1 through 18000 without
#                             leading zeros; without --limit, the default of suite-slot.sh applies
#   mini.sh remove <card>     remove the clean worktree
# These four actions also accept <card>-<tag>. Use a different tag for each agent on a card.
# A tag has 1 to 20 lowercase ASCII letters or digits, starting with a letter. The bare card
# reserves engineer. Both forms sync from origin/rigger-<card>.
# Relative to the second host's home, the worktree is GitHub/rigger-worktrees/<card>-<tag>-mini
# (the bare card uses <card>-engineer-mini). Append .log for the run log and .ci-pending
# for the pending install record. The slot label omits the final -mini. No caller-supplied
# command reaches the second host: an action or argument outside this set is refused before ssh.
# Exits 0 done; 1 the action failed on the second host; 2 refused, with one line on stderr and no
# ssh call; 3 no listed host could be reached or gave a usable answer for pick, or ssh exited
# 255 for the selected host.
#
#   mini.sh [--host <host>] run-file <branch> test|test:host <test file> [--name <pattern>] [--limit <seconds>]
# Branch and file use ASCII letters, digits, dot, underscore, slash and hyphen.
# A branch is nonempty, cannot start with - or / and cannot contain two consecutive dots.
# A file starts with test/, ends in .test.mjs and has no .. path segment.
# A nonempty name pattern also allows spaces, colon and | and cannot start with /.
# The limit is decimal seconds from 1 through 18000 without leading zeros.
# Each call installs in a separate worktree detached at the fetched commit and reports
# the slot pid and log when started. After the slot exits, even on failure, the monitor
# removes a clean worktree and keeps a dirty one. The adjacent .log always stays.

script=$(realpath "${BASH_SOURCE[0]}")
. "${script%/*}/second-host.sh" mini.sh || exit 1

if [ "${1-}" = pick ]; then
  [ $# = 1 ] || refuse "argument $2" "pick takes no arguments"
  for host in "${HOSTS[@]}"; do
    # Check the whole byte stream before Bash can discard NULs or trailing newlines.
    # A failed ssh still disqualifies a host that printed a complete status. A line that gives no
    # count is a one-slot host's, which never has two holders.
    answer=$(
      set -o pipefail
      ssh "$host" '"$SHELL"' -l -c "'cd && exec GitHub/rigger/tools/coordinator/suite-slot.sh --status'" </dev/null 2>/dev/null |
        perl -C0 -0777 -ne 'print "$1 $2 $3 ", $4 ? 2 : 1
          if /\Aholder=([012]) waiters=([0-9]+) load=([0-9]+(?:\.[0-9]+)?)( slots=2)?\n\z/ && ($4 || $1 < 2)'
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
    { busy = $2 + $3; ahead = busy - $5 + 1; if (ahead < 0) ahead = 0 }
    NR == 1 || ahead < first || (ahead == first && (busy < least || (busy == least && $4 < load))) {
      best = $1; first = ahead; least = busy; load = $4
    }
    END { if (!NR) exit 3; print best }
  '
  exit $?
fi

# --host, ahead of the action, picks one listed value; with one listed, that value is the default.
actions='worktree, sync, run, run-file or remove'
if [ "${1-}" = --host ]; then
  select_host "${@:2}"
  shift 2
  [ "${1-}" != pick ] || refuse "--host $HOST" "pick must be used without --host"
elif [ ${#HOSTS[@]} -eq 1 ]; then
  HOST=${HOSTS[0]}
  actions="pick, $actions"
else
  refuse "a call with no --host" "$VARIABLE lists ${#HOSTS[@]} hosts, so use pick alone or --host for $actions"
fi

# check_limit <seconds>: refuses a limit suite-slot.sh would. The length is checked first, since [
# adds a line of its own to stderr for a number past 64 bits.
check_limit() {
  case "$1" in ''|0*|*[!0123456789]*|??????*) refuse "limit $1" "expected 1 to 18000 seconds" ;; esac
  [ "$1" -le 18000 ] || refuse "limit $1" "expected 1 to 18000 seconds"
}

[ $# -ge 1 ] || refuse "no action" "the action is one of $actions"
ACTION=$1; shift
if [ "$ACTION" = run-file ]; then
  LC_ALL=C
  trap '' PIPE
  [ $# -ge 3 ] || refuse "run-file with $# arguments" "give a branch, tier and test file"
  branch=$1 tier=$2 file=$3 name= limit=
  shift 3
  case "$branch" in ''|-*|/*|*..*|*[!A-Za-z0-9._/-]*) refuse "branch $branch" "expected a branch name without .. or a leading - or /" ;; esac
  case "$tier" in test|test:host) ;; *) refuse "tier $tier" "expected test or test:host" ;; esac
  [[ $file =~ ^test/[A-Za-z0-9._/-]*\.test\.mjs$ && $file != */../* ]] ||
    refuse "file $file" "expected a .test.mjs path under test/ without a .. segment"
  if [ "$1" = --name ]; then
    name=$2
    pattern='^[A-Za-z0-9 ._:/|-]+$'
    [[ $name =~ $pattern && $name != /* ]] || refuse "pattern $name" "expected a nonempty name pattern without a leading /"
    shift 2
  fi
  if [ "$1" = --limit ]; then
    limit=$2
    check_limit "$limit"
    shift 2
  fi
  [ $# = 0 ] || refuse "argument $1" "run-file takes only --name then --limit after the file"

  # Each validated field fits on one line. Keep both the program and its data off the
  # command line and out of temporary files, including bash 3.2 here-documents.
  program='
use strict;
use File::Path ();
use File::Spec;
use File::Temp qw(tempdir);
use POSIX ();
open my $diagnostic, ">&", \*STDERR or exit 1;
sub fail { print $diagnostic "mini.sh: @_\n"; exit 1 }
my @call = <DATA>;
@call == 6 && pop(@call) eq "end\n" or fail("incomplete run-file call");
chomp @call;
my ($branch, $tier, $file, $name, $limit) = @call;
my $home = $ENV{HOME};
my $repo = "$home/GitHub/rigger";
my $root = "$home/GitHub/rigger-worktrees";
my $slot = "$repo/tools/coordinator/suite-slot.sh";
-f $slot && -x $slot or fail("suite-slot.sh is not executable");
chdir $repo or fail("cannot enter the main checkout");
open STDERR, ">", "/dev/null" or fail("cannot redirect git diagnostics");
# Even a full ref can be expanded as a short name. Exclude the fallback refs
# in this fetch, whose own output pins the commit across concurrent fetches.
my $ref = "refs/heads/$branch";
open my $fetch, "-|", "git", "fetch", "--porcelain", "--verbose", "--no-tags", "--refmap=", "origin",
  $ref, "^refs/heads/$ref", "^refs/tags/*", "^refs/remotes/*", "^refs/refs/*"
  or fail("cannot fetch branch $branch");
# Git can print an identical record twice for a branch literally named HEAD.
my %refs = map { $_ => 1 } <$fetch>;
my ($result) = keys %refs;
close $fetch && keys(%refs) == 1 && $result =~ /^. \w+ ([0-9a-f]+) FETCH_HEAD\n\z/
  or fail("cannot fetch branch $branch from origin");
my $head = $1;
-d $root || mkdir $root || -d $root or fail("cannot create the worktree directory");
my $wt = tempdir("run-file-XXXXXXXX", DIR => $root);
my $tag = substr($wt, length($root) + 1);
system("git", "worktree", "add", "--quiet", "--detach", $wt, $head) == 0
  or abort_run("cannot add worktree for $branch");

sub remove_tree {
  chdir $repo or fail("kept $tag, cannot enter the main checkout");
  # worktree remove alone can discard untracked files when status hides them.
  open my $status, "-|", "git", "-C", $wt, "status", "--porcelain", "--untracked-files=all"
    or fail("kept $tag, cannot check status");
  my @changed = <$status>;
  close $status or fail("kept $tag, cannot check status");
  if (@changed) {
    print STDERR "mini.sh: kept worktree $tag with changes\n", @changed;
    return;
  }
  system("git", "worktree", "remove", $wt) == 0 or print STDERR "mini.sh: kept worktree $tag\n";
}
sub abort_run {
  # Only an unstarted call owns all contents of its private checkout. Discard
  # those files first, then ask Git to forget just this missing worktree.
  chdir $repo or fail("@_, cannot return to the main checkout");
  File::Path::remove_tree($wt, { error => \my $errors });
  system("git", "worktree", "remove", $wt) == 0 && !@$errors
    or fail("@_, cannot discard $tag");
  fail(@_);
}
chdir $wt or abort_run("cannot enter $tag");
open my $log, ">>", "$wt.log" or abort_run("cannot open $tag.log");
open my $reply, ">&", \*STDOUT or abort_run("cannot open the reply");
open STDOUT, ">&", $log and open STDERR, ">&", $log or abort_run("cannot write $tag.log");
# Git tree entries omit empty and single-dot components. Keep the original operand for npm.
my $tracked = File::Spec->canonpath($file);
# Compare the commit to an empty index so a checkout hook cannot supply the mode.
# A regular file gives one deletion at this exact path, a directory gives descendants.
{
  my $empty = eval { File::Temp->newdir(DIR => $root) } or abort_run("cannot inspect $file at $head");
  local $ENV{GIT_INDEX_FILE} = "$empty/index";
  open my $diff, "-|", "git", "diff", "--cached", "--raw", "--no-renames", "--no-ext-diff", $head, "--", $tracked
    or abort_run("cannot inspect $file at $head");
  my @entries = <$diff>;
  close $diff && @entries == 1 && $entries[0] =~ /^:100(?:644|755) 000000 [0-9a-f]+ 0+ D\t\Q$tracked\E\n\z/
    && -f $tracked && !-l $tracked
    or abort_run("$file is not a file at $head");
}
system("npm", "ci") == 0 or abort_run("npm ci failed in $tag");
my @args = $tier eq "test" ? ("test", "--") : ("run", "test:host", "--");
push @args, "--test-name-pattern=$name" if length $name;
push @args, $file;
my @limits = length $limit ? ("--limit", $limit) : ();

# The monitor leaves the ssh session before starting the slot. Only the slot owns
# the lock. The monitor waits for its exit and removes the worktree afterwards.
pipe my $read, my $write or abort_run("cannot open the start pipe");
my $monitor = fork // abort_run("cannot start the monitor");
if ($monitor) {
  close $write;
  my $pid = <$read>;
  defined $pid && $pid =~ /^[1-9]\d*$/ or fail("cannot start suite-slot.sh");
  my $shown = "~" . substr($wt, length $home);
  print $reply "pid=$pid\nlog=$shown.log\n";
  exit 0;
}
close $read;
close $reply;
open $diagnostic, ">&", $log or abort_run("cannot redirect diagnostics");
$SIG{HUP} = "IGNORE";
POSIX::setsid() >= 0 or abort_run("cannot detach the monitor");
open STDIN, "<", "/dev/null" or abort_run("cannot redirect the run");
# The error pipe closes on exec, so a failed exec never earns a receipt.
pipe my $started, my $error or abort_run("cannot open the exec pipe");
my $pid = fork // abort_run("cannot fork the slot");
if (!$pid) {
  exec { $slot } $slot, @limits, $tag, "--", "npm", @args or syswrite $error, "$!";
  POSIX::_exit(1);
}
close $error;
my $why = <$started>;
if (defined $why) { waitpid($pid, 0); abort_run("cannot start suite-slot.sh: $why") }
syswrite $write, "$pid";
close $write;
waitpid($pid, 0);
remove_tree();
__END__'
  printf '%s\n' "$program" "$branch" "$tier" "$file" "$name" "$limit" end |
    ssh "$HOST" '"$SHELL"' -l -c "'perl -'"
  case $? in
    0) exit 0 ;;
    255) printf 'mini.sh: ssh exited 255\n' >&2; exit 3 ;;
    *) exit 1 ;;
  esac
fi
case $ACTION in worktree|sync|run|remove) ;; *) refuse "action $ACTION" "the action is one of $actions" ;; esac
[ $# -ge 1 ] || refuse "$ACTION with no card" "a card is an issue number"
CARD=$1; shift
LC_ALL=C
CARD_FORM='^[1-9][0-9]*(-[a-z][a-z0-9]{0,19})?$'
[[ $CARD =~ $CARD_FORM ]] || refuse "card $CARD" "expected a positive issue number without leading zeros and an optional lowercase tag"
[[ $CARD != *-engineer ]] || refuse "card $CARD" "engineer is reserved for the bare card"

REMOTE=()
if [ "$ACTION" = run ]; then
  COMMAND="${*}" LIMIT=()
  if [ "${1-}" = --limit ]; then
    check_limit "${2-}"
    LIMIT=("$1" "$2"); shift 2
  fi
  [ $# -ge 3 ] && [ "$1" = -- ] && [ "$2" = npm ] || refuse "run $CARD${COMMAND:+ $COMMAND}" "run takes [--limit <seconds>] then -- npm test or -- npm run test:host"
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
  REMOTE=("${LIMIT[@]}" "$MODE" "$@")
elif [ $# -gt 0 ]; then
  refuse "argument $1" "$ACTION takes only a card"
fi

# The second host's side, read by sh from standard input with the action, card and arguments as its
# operands, so ssh's remote command line holds only words checked above. sh runs under the user's
# login shell there, so it finds npm and node on the PATH that host's profile sets.
ssh "$HOST" '"$SHELL"' -l -c "'sh -s -- $ACTION $CARD ${REMOTE[*]}'" <<'REMOTE'
set -u
action=$1 card=${2%%-*} label=$2; shift 2
[ "$label" != "$card" ] || label=$card-engineer
repo=$HOME/GitHub/rigger
wt=${repo}-worktrees/$label-mini
shown="~${wt#"$HOME"}"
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
  limit=
  if [ "$1" = --limit ]; then limit=$2; shift 2; fi
  mode=$1; shift
  [ $# -gt 0 ] && set -- -- "$@"
  if [ "$mode" = test ]; then set -- npm test "$@"; else set -- npm run test:host "$@"; fi
  slot=$repo/tools/coordinator/suite-slot.sh
  [ -f "$slot" ] && [ -x "$slot" ] || fail "cannot start ~/GitHub/rigger/tools/coordinator/suite-slot.sh: not an executable file"
  cd "$wt" || fail "cannot enter $shown"
  ( : > "$wt.log" ) 2>/dev/null || fail "cannot open the run log $shown.log"
  nohup "$slot" ${limit:+--limit "$limit"} "$label" -- "$@" > "$wt.log" 2>&1 < /dev/null &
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
