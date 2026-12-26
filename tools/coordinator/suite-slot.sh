#!/bin/bash
# ABOUTME: Runs a command in one of the host's test slots, once the one-minute load allows it (O46).
# Usage: suite-slot.sh [--limit <seconds>] <label> -- <command> [args...].
# The command has 3600 seconds by default. Accept 1 through 18000 without leading zeros.
# Locks, log and the one first-come-first-served queue of waiters live in $SUITE_SLOT_DIR,
# by default $RIGGER_WORKTREE_ROOT/suite-slot.
# RIGGER_WORKTREE_ROOT defaults to $HOME/GitHub/rigger-worktrees.
# The file slots in that directory holds the host's number of slots, 1 or 2. With no such file it
# is 1. Any other content, or a file that cannot be read, exits 71 for a run and for --status. A
# call reads the file once, when it starts. docs/host-bootstrap.md says how to set it.
# A command starts at a one-minute load of 24 or less with one slot, and of 48 or less with two.
# SUITE_SLOT_MAX_LOAD overrides either limit.
# suite-slot.sh --status prints one line. With one slot it is holder=<0|1> waiters=<n> load=<x>:
# whether a live process holds the first slot, how many live waiters are queued, and the
# one-minute load. With two it is holder=<0|1|2> waiters=<n> load=<x> slots=2, where holder is how
# many slots a live process holds. A call keeps its ticket until its command starts, and one in a
# slot the line counts is not also a waiter. It creates, removes and changes nothing, and exits 0,
# 71 as above, or 75 if the load is unreadable.
# Exits 124 at the time limit, otherwise with the command's status (128+N for signal N).
# Other exits: 2 usage; 71 cannot read the number of slots, or record or take a
# lock; 75 load average unreadable after retries; 128+N if the wrapper itself gets signal N.

usage() { printf 'usage: suite-slot.sh [--limit <seconds>] <label> -- <command> [args...]\n       suite-slot.sh --status\n' >&2; exit 2; }
STATUS=; LIMIT=3600
if [ "$1" = --status ]; then
  [ $# = 1 ] || usage; STATUS=1
else
  if [ "$1" = --limit ]; then
    case "$2" in ''|0*|*[!0123456789]*|??????*) usage ;; esac
    [ "$2" -le 18000 ] || usage
    LIMIT=$2; shift 2
  fi
  [ $# -ge 3 ] && [ "$2" = "--" ] && [ -n "$1" ] || usage
  LABEL=$1; shift 2
fi

DIR=${SUITE_SLOT_DIR:-${RIGGER_WORKTREE_ROOT:-$HOME/GitHub/rigger-worktrees}/suite-slot}
LOG=$DIR/suite-slot.log; CAND=$DIR/.cand.$$; RECLAIM=$DIR/reclaim.d
QUEUE=$DIR/queue
# count_slots: print the declared number of slots. A failed read is an error whatever it printed,
# unless the file has gone since it was looked for.
count_slots() {
  local n=1
  if declared; then n=$(cat "$DIR/slots" 2>/dev/null) || { declared && n= || n=1; }; fi
  case $n in 1|2) echo "$n" ;; *) echo "suite-slot: $DIR/slots must be a readable file holding 1 or 2" >&2; return 1 ;; esac
}
declared() { [ -e "$DIR/slots" ] || [ -L "$DIR/slots" ]; }
SLOTS=$(count_slots) || exit 71
# LOCK is the slot this call is trying, and once a try succeeds the slot it holds.
LOCK=$DIR/lock; BOTH=("$LOCK" "$DIR/lock2"); LOCKS=("${BOTH[@]:0:SLOTS}")
MAX=${SUITE_SLOT_MAX_LOAD:-$((24 * SLOTS))}; POLL=${SUITE_SLOT_POLL:-5}; TRIES=3

iso() { date -u +%Y-%m-%dT%H:%M:%SZ; }
lstart() { local s; s=$(ps -o lstart= -p "$1" 2>/dev/null) || return 1; echo $s; }
# epoch <lstart text>: that wall-clock time read as UTC, in seconds; fails if it does not parse.
epoch() {
  LC_ALL=C TZ=UTC date -j -f '%a %b %d %T %Y' "$*" +%s 2>/dev/null ||
    LC_ALL=C TZ=UTC date -d "$*" +%s 2>/dev/null
}
# pstart <pid>: the process's start in seconds since the epoch, whatever the host's timezone.
pstart() { local s; s=$(LC_ALL=C TZ=UTC ps -o lstart= -p "$1" 2>/dev/null) && [ -n "$s" ] && epoch $s; }
# Emit every matching value in record order, including duplicates and empty lines.
field() {
  # Bash 3.2 writes a here-string to disk. A lock must be readable even on a full volume.
  local line rest="$2"
  while :; do
    line=${rest%%$'\n'*}
    case "$line" in "$1="*) printf '%s\n' "${line#*=}" ;; esac
    [[ "$rest" == *$'\n'* ]] || break
    rest=${rest#*$'\n'}
  done
}
# gone <pid or -pgid>: true only on ESRCH, so "not permitted" or any other failure means present.
gone() { perl -e 'exit(kill(0, $ARGV[0]) ? 1 : $!{ESRCH} ? 0 : 1)' -- "$1"; }
load() {
  { if [ -n "$SUITE_SLOT_LOAD_CMD" ]; then sh -c "$SUITE_SLOT_LOAD_CMD"; else sysctl -n vm.loadavg; fi; } 2>/dev/null |
    tr -c '0-9.\n' ' ' | awk '{ print $1; exit }'
}
log() { # log <event> [extra]
  printf '%s event=%s label=%s pid=%s load=%s cwd=%s cmd=%s%s\n' \
    "$(iso)" "$1" "$LABEL" "$$" "$(load)" "$PWD" "$CMD" "${2:+ $2}" >> "$LOG"
}
# A notice must never wait on the consumer. Check writability without changing
# flags shared with the caller. Bound the write too in case another writer wins.
notice() {
  perl -MPOSIX=_exit -e '
    $SIG{PIPE} = "IGNORE";
    $SIG{ALRM} = sub { _exit(0) };
    my $out = "";
    vec($out, 2, 1) = 1;
    exit unless select(undef, $out, undef, 0) > 0;
    alarm 1;
    syswrite STDERR, "suite-slot: $ARGV[0]\n";
  ' -- "$1"
}
# dead <holder record>: positive evidence the holder is gone. The command's group is gone (or was
# never recorded) and the wrapper's pid is gone, or ps shows that pid with another start time.
# A timezone change alone is never evidence: start= is compared exactly in epoch seconds, and a
# record without it holds lstart in its writer's local zone, so it is the same process when it
# differs from the true start by a whole zone offset (15-minute steps from -12h to +14h).
dead() {
  local p pg rec st cur w; p=$(field pid "$1"); pg=$(field pgid "$1"); rec=$(field lstart "$1")
  st=$(field start "$1")
  [ -n "$pg" ] && ! gone "-$pg" && return 1
  [ -z "$p" ] || gone "$p" && return 0
  cur=$(pstart "$p") || return 1
  [ -n "$st" ] && { [ "$st" != "$cur" ]; return; }
  [ -n "$rec" ] || return 1
  w=$(epoch $rec) || { cur=$(lstart "$p") && [ -n "$cur" ] && [ "$cur" != "$rec" ]; return; }
  [ $(( (w - cur) % 900 )) != 0 ] || [ $(( w - cur )) -lt -43200 ] || [ $(( w - cur )) -gt 50400 ]
}
nap() { sleep "$POLL" & SLEEPER=$!; wait $SLEEPER; SLEEPER=; }
tickets() { ls "$QUEUE" 2>/dev/null | sort -n; }
# in_slot <ticket record> <lock record...>: that call holds one of those slots and has yet to start
# its command. The lock has the ticket's record, to which the launcher adds lines.
in_slot() {
  local ticket=$1 rec; shift
  [[ "$ticket" = token=* ]] || return 1
  for rec; do [[ "$rec"$'\n' = "$ticket"$'\n'* ]] && return; done
  return 1
}
# status: the --status line. It only reads; a missing slot or queue counts as empty.
status() {
  local held waiters=0 rec t l
  held=()
  for t in "${LOCKS[@]}"; do
    rec=$(cat "$t" 2>/dev/null) && ! dead "$rec" && held[${#held[@]}]=$rec
  done
  for t in $(tickets); do
    rec=$(cat "$QUEUE/$t" 2>/dev/null) && ! dead "$rec" && ! in_slot "$rec" "${held[@]}" && waiters=$((waiters + 1))
  done
  l=$(load); [ -n "$l" ] || { echo "suite-slot: cannot read the load average" >&2; exit 75; }
  [ "$SLOTS" = 1 ] || l="$l slots=$SLOTS"
  printf 'holder=%s waiters=%s load=%s\n' "${#held[@]}" "$waiters" "$l"
}
[ -n "$STATUS" ] && { status; exit 0; }
mkdir -p "$DIR" || exit 71
# enqueue: link our record into the queue as one more than the highest ticket, so a caller that
# arrives while anyone waits, including one that has just released, lines up behind them all.
enqueue() {
  local n misses=0
  mkdir -p "$QUEUE" || exit 71
  until n=$(tickets | awk '{ n = $1 } END { print n + 1 }'); ln "$CAND" "$QUEUE/$n" 2>/dev/null; do
    [ -e "$QUEUE/$n" ] && continue  # another caller took that number first
    misses=$((misses + 1))
    [ "$misses" -ge 20 ] && { echo "suite-slot: cannot create $QUEUE/$n" >&2; log abort "error=no-ticket"; exit 71; }
    nap
  done
  TICKET=$QUEUE/$n
  log queue "ticket=$n ahead=$(tickets | awk -v n="$n" '$1 < n { k++ } END { print k + 0 }')"
}

CMD="$*"; CMD=${CMD//$'\n'/ }
# The command holding either slot may call this script again, even once the host declares one slot.
if [ -n "$SUITE_SLOT_HELD" ]; then
  for HELD in "${BOTH[@]}"; do
    HELD=$(cat "$HELD" 2>/dev/null)
    if [ "$(field token "$HELD")" = "$SUITE_SLOT_HELD" ] && ! dead "$HELD"; then
      log nested "holder=$(field label "$HELD")"
      exec "$@"
    fi
  done
fi

# If the launcher left a live group, the wrapper owns the remaining work.
# Recheck even if the process doing the signalling was itself interrupted.
drain() {
  until gone "-$1"; do
    perl -MTime::HiRes=clock_gettime,CLOCK_MONOTONIC -e '
      my ($parent, $group) = @ARGV;
      exit unless getppid() == $parent;
      kill "TERM", -$group;
      my $until = clock_gettime(CLOCK_MONOTONIC) + 10;
      my $killed;
      while (getppid() == $parent) {
        exit if !kill(0, -$group) && $!{ESRCH};
        if (!$killed && clock_gettime(CLOCK_MONOTONIC) >= $until && getppid() == $parent) {
          $killed = kill "KILL", -$group;
        }
        select undef, undef, undef, 0.05;
      }
    ' "$$" "$1" 2>/dev/null
  done
}
TOKEN="$$.$(date +%s).$RANDOM"; CHILD=; SLEEPER=; START=; RECLAIMING=; PRE=; TICKET=
RELEASING=; CAUSE=
release() {
  local rec pg= last
  [ -n "$SLEEPER" ] && kill "$SLEEPER" 2>/dev/null
  if [ -f "$LOCK" ] && rec=$(<"$LOCK") && [[ "$rec" = "token=$TOKEN"$'\n'* ]]; then
    # The launcher adds the group directly after our original record.
    # Read it in the shell so no failing pipeline can hide a live group.
    if [[ "$rec" = "$REC"$'\npgid='* ]]; then
      pg=${rec#"$REC"$'\npgid='}
      pg=${pg%%$'\n'*}
    fi
    last=${rec##*$'\n'}
    # Only the normal wait path can accept the launcher's success and
    # recorded exit together. A signal or a launcher failure owns the group.
    if [ "$1" = 0 ] && [[ "$last" = command_exit=* ]]; then
      ST=${last#*=}
    elif [ -n "$pg" ]; then
      drain "$pg"
    fi
    [ "$last" = reason=limit ] && CAUSE=" reason=limit"
    RELEASING=1
    rm -f "$LOCK"
  fi
  trap '' INT TERM HUP
  trap - EXIT
  [ -n "$RECLAIMING" ] && rmdir "$RECLAIM" 2>/dev/null
  rm -f "$CAND" "$DIR/.pg.$$"
  # The launcher may have removed our ticket, and a later call may have its number.
  [ -n "$TICKET" ] && grep -Fxq "token=$TOKEN" "$TICKET" 2>/dev/null && rm -f "$TICKET"
}
finish() {
  if [ -n "$CAUSE" ]; then
    notice "$LABEL reached $LIMIT seconds. Use --limit for a longer run."
  fi
  log end "status=$1${2:+ signal=$2} duration=$(( $(date +%s) - START ))s$CAUSE"
}
on_signal() { # on_signal <name> <number>
  trap '' INT TERM HUP
  # Bash can defer a trap until rm returns. A completed release stands.
  if [ -n "$RELEASING" ] && ! grep -Fxq "token=$TOKEN" "$LOCK" 2>/dev/null; then return; fi
  [ -z "$CHILD" ] && [ -n "$START" ] && [ "$!" != "$PRE" ] && CHILD=$!
  if [ -n "$CHILD" ]; then
    kill -"$1" "$CHILD" 2>/dev/null
    wait "$CHILD" 2>/dev/null
  fi
  release
  if [ -n "$START" ]; then finish "$((128 + $2))" "$1"
  else log abort "signal=$1"; fi
  exit $((128 + $2))
}
trap release EXIT
trap 'on_signal INT 2' INT; trap 'on_signal TERM 15' TERM; trap 'on_signal HUP 1' HUP

log wait
# Without our own start time no waiter could ever tell a dead holder from pid reuse; refuse.
for _ in $(seq $TRIES); do
  MYSTART=$(lstart $$) && [ -n "$MYSTART" ] && MYEPOCH=$(pstart $$) && break; MYSTART=; nap
done
[ -n "$MYSTART" ] || { echo "suite-slot: cannot read this wrapper's start time (ps -o lstart)" >&2
  log abort "error=no-lstart"; exit 71; }
# lstart stays in local time for wrappers that predate start=, which compare it as text.
REC=$(printf 'token=%s\npid=%s\nlstart=%s\nstart=%s\nlabel=%s\nsince=%s' "$TOKEN" "$$" "$MYSTART" "$MYEPOCH" "$LABEL" "$(iso)")
# A SIGKILLed wrapper with our pid can leave .cand linked as a ticket or the lock. Unlink the name
# first so our record goes into a fresh inode and never rewrites that orphan's.
rm -f "$CAND"; printf '%s\n' "$REC" > "$CAND" || exit 71
enqueue; SHOWN=$'\n'; MISSES=0
# take: lock the first free slot. LOCK is set before each try, so a signal landing right after a
# lock was linked releases that one.
take() {
  for LOCK in "${LOCKS[@]}"; do ln "$CAND" "$LOCK" 2>/dev/null && return; done
  return 1
}
# unshown <queued|held> <record>: true the first time it is asked about that call in that place. The
# token and pid name the call, because its record grows while it runs.
unshown() {
  local key; key="$1 $(field token "$2") $(field pid "$2")"
  [[ "$SHOWN" != *$'\n'"$key"$'\n'* ]] && SHOWN=$SHOWN$key$'\n'
}
ahead_in_slot() {
  local l
  for l in "${LOCKS[@]}"; do in_slot "$AHEAD" "$(cat "$l" 2>/dev/null)" && return; done
  return 1
}
held_notice() { notice "$LABEL waiting; slot held by $(field label "$1") (pid $(field pid "$1")) since $(field since "$1")"; }
# Only the head ticket may take a lock. A waiter ahead is skipped only on positive evidence
# of its death, by the same test as a holder, so a SIGKILLed waiter never blocks the queue.
until [ "$(tickets | head -1)" = "${TICKET##*/}" ] && take; do
  [ -e "$TICKET" ] || { enqueue; continue; }
  HEAD=$(tickets | head -1)
  if [ "$HEAD" != "${TICKET##*/}" ]; then
    if AHEAD=$(cat "$QUEUE/$HEAD" 2>/dev/null) && dead "$AHEAD"; then
      [ "$(cat "$QUEUE/$HEAD" 2>/dev/null)" = "$AHEAD" ] && rm -f "$QUEUE/$HEAD" &&
        log skip "stale_pid=$(field pid "$AHEAD") stale_label=$(field label "$AHEAD") ticket=$HEAD"
      continue
    fi
    if [ -n "$AHEAD" ] && ahead_in_slot; then
      if unshown held "$AHEAD"; then held_notice "$AHEAD"; fi
    elif [ -n "$AHEAD" ] && unshown queued "$AHEAD"; then
      notice "$LABEL waiting; queued behind $(field label "$AHEAD") (pid $(field pid "$AHEAD")) since $(field since "$AHEAD")"
    fi
    nap; continue
  fi
  MISSED=
  for LOCK in "${LOCKS[@]}"; do
    # ln failed with no readable lock: released just now, or something is broken. Don't spin.
    HELD=$(cat "$LOCK" 2>/dev/null) || { MISSED=$LOCK; continue; }
    if dead "$HELD"; then
      if mkdir "$RECLAIM" 2>/dev/null; then
        RECLAIMING=1
        [ "$(cat "$LOCK" 2>/dev/null)" = "$HELD" ] && rm -f "$LOCK" &&
          log reclaim "stale_pid=$(field pid "$HELD") stale_label=$(field label "$HELD")"
        rmdir "$RECLAIM"; RECLAIMING=
        continue 2
      fi
      # A reclaimer killed mid-reclaim leaves its directory behind; clear it after a minute.
      [ $(( $(date +%s) - $(stat -f %m "$RECLAIM" 2>/dev/null || date +%s) )) -gt 60 ] && rmdir "$RECLAIM" 2>/dev/null
    elif unshown held "$HELD"; then
      held_notice "$HELD"
    fi
  done
  if [ -z "$MISSED" ]; then MISSES=0; else MISSES=$((MISSES + 1)); fi
  [ "$MISSES" -ge 20 ] && { echo "suite-slot: cannot create or read $MISSED" >&2; log abort "error=no-lock"; exit 71; }
  nap
done
rm -f "$CAND"
# Our ticket stays until the launcher has started the command. Without it the next call could take
# the other slot and start first.

FAILS=0
while L=$(load); ! awk -v l="$L" -v m="$MAX" 'BEGIN { exit !(l != "" && l + 0 <= m + 0) }'; do
  if [ -z "$L" ]; then
    FAILS=$((FAILS + 1))
    [ "$FAILS" -ge "$TRIES" ] && { echo "suite-slot: cannot read the load average" >&2; log end "status=75 error=no-load"; exit 75; }
  else
    FAILS=0; notice "$LABEL holds the slot; waiting for load $L to fall to $MAX"
  fi
  nap
done

export SUITE_SLOT_HELD=$TOKEN
PRE=$!; START=$(date +%s)
log start "limit=$LIMIT"
BEGAN=$(perl -MTime::HiRes=clock_gettime,CLOCK_MONOTONIC -e 'print clock_gettime(CLOCK_MONOTONIC)') || exit 71
# The same process owns waitpid and the deadline. It can reap an early exit before
# sending TERM, and no separate alarm can hold a pipe open after it returns.
perl -MPOSIX=WNOHANG -MTime::HiRes=clock_gettime,CLOCK_MONOTONIC -e '
  use strict;
  my ($parent, $lock, $ticket, $tmp, $record, $began, $limit) = splice @ARGV, 0, 7;
  my $signal;
  $SIG{INT} = $SIG{HUP} = $SIG{TERM} = sub { $signal ||= shift };
  pipe(my $read, my $write) or die "suite-slot: pipe: $!\n";
  # Only the child keeps $starting, and its exec closes it.
  pipe(my $started, my $starting) or die "suite-slot: pipe: $!\n";
  my $pid = fork();
  die "suite-slot: fork: $!\n" unless defined $pid;
  if (!$pid) {
    close $write;
    $SIG{INT} = $SIG{QUIT} = $SIG{HUP} = $SIG{TERM} = "DEFAULT";
    # EOF without the byte means the launcher died before recording our group.
    sysread($read, my $go, 1) or exit 125;
    close $read;
    exec { $ARGV[0] } @ARGV or do { print STDERR "suite-slot: $ARGV[0]: $!\n"; exit 127 };
  }
  close $read;
  close $starting;
  setpgrp($pid, $pid) or die "suite-slot: setpgrp: $!\n";
  open(my $file, ">", $tmp) or exit 71;
  $record .= "\npgid=$pid\n";
  syswrite($file, $record) == length($record) && rename($tmp, $lock) or exit 71;
  exit 125 if getppid() != $parent;
  syswrite($write, "1") or exit 71;
  close $write;

  my ($status, $forwarded, $grace, $killed);
  while (getppid() == $parent) {
    if ($signal && !$forwarded) {
      $forwarded = kill $signal, -$pid;
    }
    my $due = clock_gettime(CLOCK_MONOTONIC) >= $began + $limit;
    if (!defined($status) && waitpid($pid, WNOHANG) == $pid) {
      $status = ($? & 127) ? 128 + ($? & 127) : $? >> 8;
      unless ($grace || $signal) {
        my $exit = "command_exit=$status\n";
        syswrite($file, $exit) == length($exit) or exit 71;
        exit 0;
      }
    }
    # Only ESRCH establishes that the entire group is gone.
    if (defined($status) && !kill(0, -$pid) && $!{ESRCH}) {
      exit $status unless $grace;
      # Only after group exit, distinguish timeout from a voluntary 124.
      # Keep the original descriptor so there is no marker path to reopen.
      syswrite $file, "reason=limit\n";
      exit 124;
    }
    if ($due && !$grace && getppid() == $parent && kill "TERM", -$pid) {
      $grace = clock_gettime(CLOCK_MONOTONIC) + 10;
    }
    if ($grace && !$killed && clock_gettime(CLOCK_MONOTONIC) >= $grace && getppid() == $parent) {
      $killed = kill "KILL", -$pid;
    }
    my $ready = "";
    vec($ready, fileno($started), 1) = 1 if $started;
    if (select($ready, undef, undef, 0.05) > 0) {
      unlink $ticket if getppid() == $parent;
      undef $started;
    }
  }
' "$$" "$LOCK" "$TICKET" "$DIR/.pg.$$" "$REC" "$BEGAN" "$LIMIT" "$@" <&0 &
CHILD=$!
wait "$CHILD" 2>/dev/null; ST=$?  # bash would print "Killed: 9" to our stderr
PRE=$!; CHILD=
release "$ST"
finish "$ST"
exit "$ST"
