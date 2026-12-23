#!/bin/bash
# ABOUTME: Starts a Codex maker or judge on a second host over ssh, where the session then runs end
# to end. RIGGER_SECOND_HOST lists the hosts, separated by spaces; --host is always required.
#   codex-remote.sh --host <value|auto> maker <card> <branch>
#   codex-remote.sh --host <value|auto> judge <pr> <card> <round>
#   codex-remote.sh --host <value> resume <card> <session-id> <message-file>
# <value> is one of the listed hosts. auto uses the host `mini.sh pick` prints, which balances
# suite-slot load only; resume refuses it, since only the host that holds a session can resume it.
# These variables pass to the launcher, each only when set here: JUDGE_ROLE, JUDGE_NOTE,
# JUDGE_BRIEF, NO_SUITE, NO_POST and MAKER_NOTE. No other variable does, so the host's own
# RIGGER_WORKTREE_ROOT, CODEX_LOG_DIR and RIGGER_REPO_URL, or their defaults, apply.
# On the host, ~/GitHub/rigger must be on main with no tracked change. It is fetched and
# fast-forwarded to origin/main, then its launcher starts there, detached and ignoring SIGHUP.
# Prints four lines on stdout once the launcher has started, each path as the host's:
#   host=<value>  pid=<the launcher's pid>
#   log=<the launcher's output, remote-<tag>.out>  jsonl=<the session's JSON stream>
# If they cannot be written to stdout, one stderr line holds them, and the exit is still 0.
# Exits 0 started; 1 the checkout check, the fetch, the fast-forward or the start failed there; 2
# refused, with no ssh call; 3 the host could not be reached, the connection ended before the host
# reported an outcome, or auto found no usable host. Once the host has reported that the launcher
# started or that a check failed, that sets the status, whatever ssh then exits with. A connection
# that ends while the launcher starts leaves the outcome unknown, and the line says so.

# A caller that closes its end must not end this script while a launcher starts.
trap '' PIPE
script=$(realpath "${BASH_SOURCE[0]}")
tools=${script%/*}
. "$tools/second-host.sh" codex-remote.sh || exit 1

[ "${1-}" = --host ] || refuse "a call with no --host" "--host comes first, with auto or one of the hosts $VARIABLE lists"
if [ "${2-}" = auto ]; then HOST=auto; else select_host "${@:2}"; fi
shift 2

# has_form <value> <pattern>: the C locale keeps each range to ASCII.
has_form() { local LC_ALL=C; [[ $1 =~ $2 ]]; }
number() { has_form "$2" '^[1-9][0-9]*$' || refuse "$1 $2" "a $1 is a decimal number with no leading zero"; }

[ $# -ge 1 ] || refuse "no action" "the action is one of maker, judge or resume"
ACTION=$1; shift
case $ACTION in
maker)
  [ $# = 2 ] || refuse "maker with $# arguments" "maker takes a card and a branch"
  number card "$1"
  [ "$2" = "rigger-$1" ] || refuse "branch $2" "card $1's branch is rigger-$1"
  ;;
judge)
  [ $# = 3 ] || refuse "judge with $# arguments" "judge takes a pull request, a card and a round"
  number "pull request" "$1"; number card "$2"; number round "$3"
  # The role is part of the log's name.
  [ -z "${JUDGE_ROLE-}" ] || has_form "$JUDGE_ROLE" '^[A-Za-z0-9_-]+$' ||
    refuse "JUDGE_ROLE $JUDGE_ROLE" "a role holds only letters, digits, '_' and '-'"
  ;;
resume)
  [ "$HOST" != auto ] || refuse "resume with --host auto" "only the host that holds the session can resume it, so name that host"
  [ $# = 3 ] || refuse "resume with $# arguments" "resume takes a card, a session id and a message file"
  number card "$1"
  has_form "$2" '^[A-Za-z0-9-]+$' || refuse "session id $2" "a session id holds only letters, digits and '-'"
  [ -f "$3" ] || refuse "message file $3" "it is not a file"
  ;;
*) refuse "action $ACTION" "the action is one of maker, judge or resume" ;;
esac

# The call, one item to a line, each value in hex so that every byte of it arrives unchanged.
CALL=$(perl -e '
  my ($action, @args) = @ARGV;
  if ($action eq "resume") {
    open(my $file, "<:raw", pop @args) or exit 1;
    local $/;
    my $message = <$file>;
    exit 1 if !defined $message || !close $file;
    print "message ", unpack("H*", $message), "\n";
  }
  print "action $action\n";
  print "arg ", unpack("H*", $_), "\n" for @args;
  exists $ENV{$_} and print "$_ ", unpack("H*", $ENV{$_}), "\n"
    for qw(JUDGE_ROLE JUDGE_NOTE JUDGE_BRIEF NO_SUITE NO_POST MAKER_NOTE);
  print "end\n";
' -- "$ACTION" "$@" 2>/dev/null) || refuse "$ACTION $*" "its arguments or its message file could not be read"

fail() { printf 'codex-remote.sh: %s\n' "$2" >&2; exit "$1"; }

if [ "$HOST" = auto ]; then
  HOST=$("$tools/mini.sh" pick) || fail 3 "auto found no usable host"
fi

# The second host's side. perl reads it from standard input, and the call from what follows
# __END__. It answers in lines that open with "codex-remote ", so nothing else a login shell or git
# prints there is taken for an answer.
# This script writes no here-document or here-string. bash keeps those in temporary files, so on a full
# disk one could lose the program sent here, or an answer already received.
REMOTE_SIDE='
use strict;
use POSIX ();
$| = 1;
sub answer { print "\ncodex-remote ", join("\t", @_), "\n" }
sub failed {
  my $cause = join ": ", grep { length } @_;
  $cause =~ s/[^ -~]+/ /g;
  answer("failed", substr($cause, 0, 300));
  exit 1;
}
# set <name> <default>: ${name:-default} in the shell.
sub set { my ($name, $default) = @_; length($ENV{$name} // "") ? $ENV{$name} : $default }
# git says why it failed on a line that opens "fatal:" or "error:".
sub git {
  my ($what, $command) = @_;
  my $said = qx{git $command 2>&1 </dev/null};
  failed($what, $said =~ /^((?:fatal|error): .*)/m ? $1 : "git exited " . ($? >> 8)) if $?;
}
sub main {
  my ($action, $message, @args, %set, $whole);
  while (my $line = <DATA>) {
    $whole = 1, last if $line eq "end\n";
    my ($name, $value) = $line =~ /^(\w+) (\w*)\n\z/ or last;
    if ($name eq "action") { $action = $value; next }
    $value = pack "H*", $value;
    if ($name eq "arg") { push @args, $value }
    elsif ($name eq "message") { $message = $value }
    else { $set{$name} = $value }
  }
  failed("the call did not arrive whole") unless $whole;
  delete @ENV{qw(JUDGE_ROLE JUDGE_NOTE JUDGE_BRIEF NO_SUITE NO_POST MAKER_NOTE)};
  @ENV{keys %set} = values %set;

  my $shown = "~/GitHub/rigger";
  my $repo = "$ENV{HOME}/GitHub/rigger";
  chdir $repo or failed("cannot enter $shown", "$!");
  my $branch = qx{git symbolic-ref -q HEAD 2>/dev/null </dev/null};
  failed("HEAD in $shown is detached, not on branch main") if $? >> 8 == 1;
  failed("$shown is not a git checkout") if $?;
  chomp $branch;
  failed("$shown is on $branch, not on branch main") if $branch ne "refs/heads/main";
  my $changed = qx{git status --porcelain --untracked-files=no 2>/dev/null </dev/null};
  failed("cannot read the status of $shown") if $?;
  failed("$shown has a changed tracked file", split /\n/, $changed) if length $changed;
  git("cannot fetch origin in $shown", "fetch --quiet origin");
  git("cannot fast-forward main to origin/main in $shown", "merge --quiet --ff-only origin/main");
  # A main ahead of origin/main has nothing to merge, so the merge alone does not refuse it.
  my ($head, $main) = map { scalar qx{git rev-parse --verify --quiet $_ 2>/dev/null </dev/null} } "HEAD", "refs/remotes/origin/main";
  failed("main in $shown holds a commit origin/main lacks") if !length $head || $head ne $main;

  # These follow the names the launchers give their logs.
  my $tag = "codex-$args[0]";
  if ($action eq "judge") {
    my $role = set("JUDGE_ROLE", "reviewer");
    $tag = "judge-$args[0]-codex-" . ($role eq "reviewer" ? "" : "$role-") . "r$args[2]";
  }
  my $root = "$ENV{HOME}/GitHub/rigger-worktrees";
  my $logs = "$root/coordinator-logs";
  mkdir $_ for $root, $logs;
  my $log = "$logs/remote-$tag.out";
  my $jsonl = set("CODEX_LOG_DIR", set("RIGGER_WORKTREE_ROOT", $root) . "/coordinator-logs") . "/$tag.jsonl";
  open my $out, ">", $log or failed("cannot open the log remote-$tag.out in ~/GitHub/rigger-worktrees/coordinator-logs", "$!");
  if (defined $message) {
    # Each call keeps its own file, so a later resume never changes one a launcher is still to read.
    my $path = "$logs/remote-$tag-message-" . time . "-$$.md";
    my $file;
    open $file, ">:raw", $path and print $file $message and close $file or failed("cannot write the resume message", "$!");
    push @args, $path;
  }

  # The pipe closes when exec succeeds, and otherwise carries the error from exec.
  my $launcher = "$repo/tools/coordinator/codex-$action.sh";
  pipe my $started, my $error or failed("cannot start codex-$action.sh", "$!");
  answer("starting");
  my $pid = fork // failed("cannot start codex-$action.sh", "$!");
  if (!$pid) {
    $SIG{HUP} = "IGNORE";
    open STDIN, "<", "/dev/null" and open STDOUT, ">&", $out and open STDERR, ">&", $out
      and exec { $launcher } $launcher, @args;
    syswrite $error, "$!";
    POSIX::_exit(1);
  }
  close $error;
  my $why = <$started>;
  failed("cannot start codex-$action.sh", $why) if defined $why;
  s/^\Q$ENV{HOME}\E\//~\// for $log, $jsonl;
  answer("started", $pid, $log, $jsonl);
}
main();
__END__'

# ssh's own output is kept from the caller, and the last line that is no answer explains a failure.
ANSWERS=$(
  printf '%s\n%s\n' "$REMOTE_SIDE" "$CALL" 2>/dev/null | ssh "$HOST" '"$SHELL"' -l -c "'perl -'" 2>&1 | perl -ne '
    if (/^codex-remote (.*)\n/) { print "$1\n" }
    elsif (/\S/) { s/\s+\z//; s/[^ -~]+/?/g; $said = ": " . substr($_, 0, 300) }
    END { print "said\t$said\n" }
  ' 2>/dev/null
  exit "${PIPESTATUS[1]}"
)
STATUS=$?
OUTCOME= SAID=
# Splits on newlines, then tabs, with no filename expansion.
set -f
IFS=$'\n'
for line in $ANSWERS; do
  IFS=$'\t'
  set -- $line
  case $1 in
    said) SAID=${2-} ;;
    started) OUTCOME=started PID=$2 LOG=$3 JSONL=$4 ;;
    *) OUTCOME=$1 CAUSE=${2-} ;;
  esac
done
unset IFS
set +f

# What the host reported decides, whatever became of the connection afterwards.
case $OUTCOME in
  started)
    # In a subshell, because bash 3.2 would write what a failed printf still holds to stderr as well.
    (printf 'host=%s\npid=%s\nlog=%s\njsonl=%s\n' "$HOST" "$PID" "$LOG" "$JSONL" 2>/dev/null) ||
      printf 'codex-remote.sh: started, but stdout could not be written: host=%s pid=%s log=%s jsonl=%s\n' "$HOST" "$PID" "$LOG" "$JSONL" >&2
    exit 0 ;;
  failed) fail 1 "$HOST: $CAUSE" ;;
  starting) CAUSE="the connection to $HOST ended while the launcher started, so it may be running there$SAID" ;;
  *)
    [ "$STATUS" != 255 ] || fail 3 "$HOST could not be reached (ssh exited 255)$SAID"
    CAUSE="nothing started on $HOST: its login shell or perl exited $STATUS with no answer$SAID" ;;
esac
[ "$STATUS" != 255 ] || fail 3 "$CAUSE"
fail 1 "$CAUSE"
