#!/bin/bash
# ABOUTME: Tests for suite-slot.sh, the host-wide test slot; run with `bash suite-slot.test.sh`.
# Each test gets its own SUITE_SLOT_DIR under $TMPDIR and a fake load read from a file.

SLOT="$(cd "$(dirname "$0")" && pwd)/suite-slot.sh"
# ROOT is absolute and normal whatever TMPDIR is, as the paths suite-slot.sh logs are. Where there is
# no directory the file stops here, before the trap that removes ROOT is set.
ROOT=$(mktemp -d "${TMPDIR:-/tmp}/suite-slot-test.XXXXXX") && ROOT=$(CDPATH= cd -P -- "$ROOT" && pwd -P) || exit 1
PASS=0; FAIL=0; BGPIDS=""

now() { perl -MTime::HiRes=time -e 'printf "%.6f\n", time'; }
ok() { PASS=$((PASS+1)); echo "ok   - $1"; }
bad() { FAIL=$((FAIL+1)); echo "FAIL - $1"; }
check() { local name=$1; shift; if "$@"; then ok "$name"; else bad "$name"; fi; }
# wait_for <seconds> <cmd...>: poll the condition every 50ms until it holds or time runs out.
wait_for() {
  local limit=$1; shift
  local end=$(( $(date +%s) + limit ))
  until "$@"; do
    [ "$(date +%s)" -ge "$end" ] && return 1
    sleep 0.05
  done
}
alive() { kill -0 "$1" 2>/dev/null; }
dead() { ! kill -0 "$1" 2>/dev/null; }
has() { grep -q -- "$2" "$1" 2>/dev/null; }
# started_at <pid>: when the process that has the pid now started, in seconds since the epoch; prints
# nothing where that cannot be read. macOS's date takes the first form, and Linux's the second.
started_at() {
  local s; s=$(LC_ALL=C TZ=UTC ps -o lstart= -p "$1" 2>/dev/null) && [ -n "$s" ] || return 1
  LC_ALL=C TZ=UTC date -j -f '%a %b %d %T %Y' "$s" +%s 2>/dev/null || LC_ALL=C TZ=UTC date -d "$s" +%s 2>/dev/null
}
# bg_track <pid>: record a process for reap and cleanup, with its start time in STARTED_<pid>.
bg_track() { BGPIDS="$BGPIDS $1"; eval "STARTED_$1=\$(started_at $1)"; return 0; }
# tracked <pid>: the process that has the pid now is the one bg_track recorded. The host gives the pid
# of a finished process to another, so a start time that is missing or different means it may not be.
tracked() {
  local was="STARTED_$1" now; now=$(started_at "$1")
  [ -n "$now" ] && [ "$now" = "${!was}" ]
}
# reap <pid> [seconds]: wait for a tracked background job with a bound, 20s by default. A job still
# running after it fails and is killed; a process that is not the job is left alone, with no wait.
reap() {
  local limit=${2:-20}
  wait_for "$limit" dead "$1" || {
    bad "pid $1 still running after ${limit}s"
    tracked "$1" || return 1
    kill -KILL "$1" 2>/dev/null
  }
  wait "$1"
}
# cleanup: end what still runs of the tracked processes, and of those that wrote a child.pid file,
# which started no later than the file was written.
cleanup() {
  local p f now
  for p in $BGPIDS; do tracked "$p" && kill -KILL "$p" 2>/dev/null; done
  for f in "$ROOT"/*/child.pid "$ROOT"/*.work/*/child.pid; do
    [ -s "$f" ] && p=$(cat "$f") && now=$(started_at "$p") || continue
    [ "$now" -le "$(perl -e 'print((stat shift)[9])' "$f")" ] && kill -KILL "$p" 2>/dev/null
  done
  rm -rf "$ROOT"
}
trap cleanup EXIT

# A `ps` shim: fails for the pids in $SHIM_FAIL ("all" fails every call). The first call about
# $SHIM_SWAP_PID first moves a copy of $SHIM_SWAP_FILE over the lock, to race a reclaimer.
SHIM="$ROOT/shim"; mkdir -p "$SHIM"
cat > "$SHIM/ps" <<'EOF'
#!/bin/bash
for a; do last=$a; done
case " $SHIM_FAIL " in *" all "*|*" $last "*) exit 1 ;; esac
if [ -n "$SHIM_SWAP_PID" ] && [ "$last" = "$SHIM_SWAP_PID" ] && [ ! -e "$SHIM_SWAP_FILE.done" ]; then
  touch "$SHIM_SWAP_FILE.done"; cp "$SHIM_SWAP_FILE" "$SUITE_SLOT_DIR/.swap"; mv -f "$SUITE_SLOT_DIR/.swap" "$SUITE_SLOT_DIR/lock"
fi
exec /bin/ps "$@"
EOF
chmod +x "$SHIM/ps"
# holder <label> <pid> <lstart> [token]: print a holder record written by hand.
holder() { printf 'token=%s\npid=%s\nlstart=%s\nlabel=%s\nsince=2026-01-01T00:00:00Z\n' "${4:-hand}" "$2" "$3" "$1"; }
real_lstart() { echo $(/bin/ps -o lstart= -p "$1"); }
dead_pid() { true & local p=$!; wait $p; echo $p; }
# sleeper: start a process to stand in for a live holder; sets SP and records it for cleanup.
sleeper() { sleep 300 & SP=$!; disown $SP; bg_track $SP; }
# start_waiter [VAR=value...]: a waiter whose command touches $T/ran; sets PW.
start_waiter() { env "$@" "$SLOT" waiter -- sh -c 'touch "$0/ran"' "$T" 2>"$T/w.err" & PW=$!; bg_track $PW; }

# setup <name>: fresh slot dir and fake load (5) for one test; sets T.
setup() {
  T="$ROOT/$1"; mkdir -p "$T"
  echo 5 > "$T/load"
  export SUITE_SLOT_DIR="$T/slot" SUITE_SLOT_LOAD_CMD="cat $T/load" SUITE_SLOT_POLL=0.1
  unset SUITE_SLOT_HELD SUITE_SLOT_MAX_LOAD
  LOG="$SUITE_SLOT_DIR/suite-slot.log"
}

# A waited job may share its PID with an earlier record. Strip the shortest
# matching suffix to find the last whole PID, then put the following jobs back.
forget() {
  local list="$BGPIDS " prefix
  prefix=${list% "$1" *}
  [ "$prefix" != "$list" ] || return 1
  BGPIDS="$prefix${list#"$prefix $1"}"
  BGPIDS=${BGPIDS% }
}
reused_pid() {
  local BGPIDS=' 41 42 43 42 420'
  forget 42 && [ "$BGPIDS" = ' 41 42 43 420' ]
}
check "tracking preserves earlier records when a PID repeats" reused_pid

# 7. Usage errors exit 2, print usage and take no lock.
setup usage
for args in "" "lbl" "lbl echo hi" "lbl --" "-- echo hi"; do
  # shellcheck disable=SC2086
  "$SLOT" $args >"$T/out" 2>"$T/err"; st=$?
  check "usage '$args' exits 2" [ "$st" = 2 ]
  check "usage '$args' prints usage" has "$T/err" "usage:"
done
check "usage errors take no lock" [ ! -e "$SUITE_SLOT_DIR/lock" ]

# 5. Exit status, including 128+N, and pass-through of stdout, stderr and stdin.
setup status
"$SLOT" st -- true; check "exit 0 propagates" [ $? = 0 ]
"$SLOT" st -- sh -c 'exit 7'; check "exit 7 propagates" [ $? = 7 ]
"$SLOT" st -- sh -c 'kill -TERM $$'; check "death by SIGTERM exits 143" [ $? = 143 ]
"$SLOT" st -- sh -c 'kill -KILL $$' 2>"$T/err"; check "death by SIGKILL exits 137" [ $? = 137 ]
check "the wrapper adds nothing to stderr when the command is killed" [ ! -s "$T/err" ]
"$SLOT" st -- sh -c 'echo out; echo err >&2' >"$T/out" 2>"$T/err"
check "stdout passes through" [ "$(cat "$T/out")" = out ]
check "stderr passes through" [ "$(cat "$T/err")" = err ]
check "stdin is inherited" [ "$(printf 'in\n' | "$SLOT" st -- cat)" = in ]
check "args with spaces survive" [ "$("$SLOT" st -- printf '%s|' 'a b' c)" = "a b|c|" ]

# 4. Release after a non-zero exit.
setup nonzero
"$SLOT" nz -- false
check "lock released after non-zero exit" [ ! -e "$SUITE_SLOT_DIR/lock" ]
"$SLOT" nz2 -- true; check "next caller gets the slot after non-zero exit" [ $? = 0 ]
check "end line logs status 1" has "$LOG" "event=end label=nz .*status=1"

# 1. Two concurrent holders never overlap, from different working directories.
setup overlap
mkdir -p "$T/a" "$T/b"
HOLD='printf "%s start %s\n" "$1" "$(perl -MTime::HiRes=time -e "printf q(%.6f), time")" >> "$0/events"
  while [ ! -e "$0/$1.go" ]; do sleep 0.05; done
  printf "%s end %s\n" "$1" "$(perl -MTime::HiRes=time -e "printf q(%.6f), time")" >> "$0/events"'
(cd "$T/a" && exec "$SLOT" holder-a -- sh -c "$HOLD" "$T" A 2>"$T/a.err") & PA=$!; bg_track $PA
wait_for 10 has "$T/events" "A start"
(cd "$T/b" && exec "$SLOT" holder-b -- sh -c "$HOLD" "$T" B 2>"$T/b.err") & PB=$!; bg_track $PB
check "waiter names the holder on stderr" wait_for 10 has "$T/b.err" "holder-a"
check "waiter has not started while A holds" [ "$(grep -c 'B start' "$T/events")" = 0 ]
touch "$T/A.go"
wait_for 10 has "$T/events" "B start"; touch "$T/B.go"
reap "$PA"; reap "$PB"
a_end=$(awk '$1=="A" && $2=="end" {print $3}' "$T/events")
b_start=$(awk '$1=="B" && $2=="start" {print $3}' "$T/events")
check "B starts only after A ends" awk -v e="$a_end" -v s="$b_start" 'BEGIN { exit !(e != "" && s != "" && s >= e) }'
check "log records the start with cwd" has "$LOG" "event=start label=holder-b .*cwd=$T/b"

# 4. Release after SIGINT, SIGTERM or SIGHUP to the wrapper, with the command's group gone.
for sig in INT TERM HUP; do
  setup "sig-$sig"
  # A background job of a script starts with SIGINT ignored; restore it, as a foreground caller has it.
  perl -e '$SIG{INT} = "DEFAULT"; exec @ARGV' "$SLOT" "sig-$sig" -- sh -c 'echo $$ > "$0/child.pid"; sh -c "echo \$\$ > \"$0/grandchild.pid\"; exec sleep 300"' "$T" & PW=$!; bg_track $PW
  wait_for 10 test -s "$T/grandchild.pid"
  kill -"$sig" "$PW"; reap "$PW"; st=$?
  check "SIG$sig: wrapper exits non-zero" [ "$st" -ne 0 ]
  check "SIG$sig: command is gone" wait_for 10 dead "$(cat "$T/child.pid")"
  check "SIG$sig: command's group is gone" wait_for 10 dead "$(cat "$T/grandchild.pid")"
  check "SIG$sig: lock released" [ ! -e "$SUITE_SLOT_DIR/lock" ]
  check "SIG$sig: end line logged" has "$LOG" "event=end label=sig-$sig"
done

# 4. SIGTERM while waiting for the slot gives up without touching the holder's lock.
setup sig-waiting
"$SLOT" holder -- sh -c 'while [ ! -e "$0/go" ]; do sleep 0.05; done' "$T" & PA=$!; bg_track $PA
wait_for 10 test -e "$SUITE_SLOT_DIR/lock"
"$SLOT" waiter -- true 2>"$T/w.err" & PW=$!; bg_track $PW
wait_for 10 has "$T/w.err" "holder"
kill -TERM "$PW"; reap "$PW"; st=$?
check "waiter killed while waiting exits non-zero" [ "$st" -ne 0 ]
check "holder's lock survives a killed waiter" has "$SUITE_SLOT_DIR/lock" "holder"
check "a waiter killed while waiting leaves no ticket" [ -z "$(ls "$SUITE_SLOT_DIR/queue" 2>/dev/null)" ]
touch "$T/go"; reap "$PA"

# 4. Stale-lock reclaim after SIGKILL of the holder, and the pid-reuse guard.
setup stale
"$SLOT" doomed -- sh -c 'echo $$ > "$0/child.pid"; exec sleep 300' "$T" & PW=$!; bg_track $PW
wait_for 10 test -s "$T/child.pid"
kill -KILL "$PW"; reap "$PW" 2>/dev/null
kill -KILL "$(cat "$T/child.pid")"
"$SLOT" reclaimer -- true 2>"$T/r.err"; st=$?
check "SIGKILLed holder's lock is reclaimed" [ "$st" = 0 ]
check "reclaim is logged" has "$LOG" "event=reclaim label=reclaimer .*stale_pid=$PW"
setup reuse
mkdir -p "$SUITE_SLOT_DIR"
printf 'token=x\npid=%s\nlstart=Thu Jan  1 00:00:00 1970\nlabel=ghost\nsince=1970-01-01T00:00:00Z\n' $$ > "$SUITE_SLOT_DIR/lock"
"$SLOT" reuser -- true 2>/dev/null & PW=$!; bg_track $PW
check "live pid with a different start time counts as stale" wait_for 10 dead $PW
reap "$PW"; check "reused-pid lock reclaim succeeds" [ $? = 0 ]
check "reused-pid reclaim is logged" has "$LOG" "event=reclaim label=reuser .*stale_pid=$$"

# 1/4 (B1). Reclaim only on positive evidence of death; a failed lookup means still live.
setup ps-fails-waiter
sleeper; mkdir -p "$SUITE_SLOT_DIR"; holder ghost "$SP" "$(real_lstart "$SP")" > "$SUITE_SLOT_DIR/lock"
start_waiter PATH="$SHIM:$PATH" SHIM_FAIL="$SP"
check "B1: waiter whose ps fails treats the holder as live" wait_for 10 has "$T/w.err" "held by ghost"
check "B1: waiter whose ps fails does not run" [ ! -e "$T/ran" ]
kill -KILL "$SP"
check "B1: holder's pid confirmed gone lets the waiter reclaim" wait_for 10 test -e "$T/ran"
reap "$PW"

setup empty-lstart-live
sleeper; mkdir -p "$SUITE_SLOT_DIR"; holder blank "$SP" "" > "$SUITE_SLOT_DIR/lock"
start_waiter
check "B1: an empty recorded start time counts as live" wait_for 10 has "$T/w.err" "held by blank"
check "B1: waiter does not run past an empty start time" [ ! -e "$T/ran" ]
kill -KILL "$SP"
check "B1: empty start time with the pid gone is reclaimed" wait_for 10 test -e "$T/ran"
reap "$PW"

setup ps-fails-dead
DP=$(dead_pid); mkdir -p "$SUITE_SLOT_DIR"; holder gone "$DP" "" > "$SUITE_SLOT_DIR/lock"
start_waiter PATH="$SHIM:$PATH" SHIM_FAIL="$DP"
check "B1: a dead holder is reclaimed even when ps fails for it" wait_for 10 test -e "$T/ran"
reap "$PW"; check "B1: that reclaim exits 0" [ $? = 0 ]

setup eperm
mkdir -p "$SUITE_SLOT_DIR"; holder rooty 1 "$(real_lstart 1)" > "$SUITE_SLOT_DIR/lock"
start_waiter PATH="$SHIM:$PATH" SHIM_FAIL=1
check "B1: a pid we may not signal, with ps failing, counts as live" wait_for 10 has "$T/w.err" "held by rooty"
check "B1: waiter does not run past an unsignalable holder" [ ! -e "$T/ran" ]
kill -TERM "$PW"; reap "$PW" >/dev/null

setup ps-fails-holder
PATH="$SHIM:$PATH" SHIM_FAIL=all "$SLOT" blind -- sh -c 'touch "$0/ran"' "$T" 2>"$T/h.err"; st=$?
check "B1: a wrapper that cannot record its start time exits 71" [ "$st" = 71 ]
check "B1: it says why" has "$T/h.err" "start time"
check "B1: it does not run the command" [ ! -e "$T/ran" ]
check "B1: it leaves no lock" [ ! -e "$SUITE_SLOT_DIR/lock" ]

# 1/4 (B2). A SIGKILL to the caller's whole group orphans the command; the slot stays held until it exits.
setup group-kill
perl -e 'setpgrp(0, 0); exec @ARGV' "$SLOT" orphaner -- sh -c 'echo $$ > "$0/child.pid"
  while [ ! -e "$0/go" ]; do sleep 0.05; done; echo "H end" >> "$0/events"' "$T" & PG=$!; bg_track $PG
wait_for 10 test -s "$T/child.pid"
kill -KILL -- -"$PG"; reap "$PG" 2>/dev/null
check "B2: the command outlives its wrapper" alive "$(cat "$T/child.pid")"
"$SLOT" waiter -- sh -c 'echo "W start" >> "$0/events"' "$T" 2>"$T/w.err" & PW=$!; bg_track $PW
check "B2: waiter waits on the orphaned command's group" wait_for 10 has "$T/w.err" "held by orphaner"
check "B2: waiter does not start while the orphan runs" [ ! -e "$T/events" ]
touch "$T/go"
check "B2: waiter starts once the orphan exits" wait_for 10 has "$T/events" "W start"
check "B2: orphan ended before the waiter started" [ "$(head -1 "$T/events")" = "H end" ]
reap "$PW"

# 1 (N3). A reclaimer removes only the stale record it judged, never a fresh lock that replaced it.
setup reclaim-race
sleeper; OLD=$SP; sleeper; FRESH=$SP; mkdir -p "$SUITE_SLOT_DIR"
holder stale "$OLD" "Thu Jan  1 00:00:00 1970" > "$SUITE_SLOT_DIR/lock"
holder fresh "$FRESH" "$(real_lstart "$FRESH")" > "$T/fresh"
start_waiter PATH="$SHIM:$PATH" SHIM_SWAP_PID="$OLD" SHIM_SWAP_FILE="$T/fresh"
check "N3: the swap happened mid-reclaim" wait_for 10 test -e "$T/fresh.done"
check "N3: reclaimer leaves the fresh lock alone" wait_for 10 has "$T/w.err" "held by fresh"
check "N3: reclaimer does not run past the fresh holder" [ ! -e "$T/ran" ]
kill -KILL "$FRESH"
check "N3: reclaimer runs once the fresh holder is gone" wait_for 10 test -e "$T/ran"
reap "$PW"

# 1 (N1). A lock path that exists but cannot be read gives up with a message, never a busy spin.
setup unreadable
mkdir -p "$SUITE_SLOT_DIR"; ln -s "$T/nowhere" "$SUITE_SLOT_DIR/lock"
"$SLOT" spinner -- sh -c 'touch "$0/ran"' "$T" 2>"$T/s.err" & PW=$!; bg_track $PW
check "N1: unreadable lock ends the wait" wait_for 15 dead $PW
reap "$PW"; check "N1: it exits 71" [ $? = 71 ]
check "N1: it says why" has "$T/s.err" "cannot"
check "N1: it does not run the command" [ ! -e "$T/ran" ]

# 2. Load gate inside the lock, with its log lines and threshold override.
setup load
echo 30.5 > "$T/load"
"$SLOT" loady -- sh -c 'touch "$0/ran"' "$T" 2>"$T/l.err" & PW=$!; bg_track $PW
check "load wait reported on stderr" wait_for 10 has "$T/l.err" "load 30.5"
check "load wait holds the lock" test -e "$SUITE_SLOT_DIR/lock"
check "command does not run while load is high" [ ! -e "$T/ran" ]
echo 24 > "$T/load"
check "command runs once load drops to 24" wait_for 10 test -e "$T/ran"
reap "$PW"; check "load-gated run exits 0" [ $? = 0 ]
check "wait line logged with load" has "$LOG" "event=wait label=loady pid=$PW load=30.5"
check "start line logged with load" has "$LOG" "event=start label=loady pid=$PW load=24 "
check "end line has status and duration" has "$LOG" "event=end label=loady pid=$PW load=24 .*status=0 duration=[0-9]*s"
check "log lines carry ISO-8601 UTC timestamps" has "$LOG" "^20[0-9][0-9]-[01][0-9]-[0-3][0-9]T[0-2][0-9]:[0-5][0-9]:[0-5][0-9]Z event=start"
check "log lines carry the command" has "$LOG" "event=start label=loady .*cmd=sh -c"
SUITE_SLOT_MAX_LOAD=40 "$SLOT" maxed -- true; check "SUITE_SLOT_MAX_LOAD overrides the threshold" [ $? = 0 ]
echo "{ 7.10 8.12 11.33 }" > "$T/load"
"$SLOT" braces -- true; check "sysctl-format load is parsed" has "$LOG" "event=start label=braces pid=[0-9]* load=7.10 "

# 2 (N6). A transient load read failure is retried; a lasting one exits 75 without running.
setup load-flaky
printf '%s\n' 'n=$(( $(cat "$1/n" 2>/dev/null || echo 0) + 1 )); echo $n > "$1/n"; [ $n -gt 2 ] && echo 5' > "$T/flaky"
SUITE_SLOT_LOAD_CMD="sh $T/flaky $T" "$SLOT" flaky -- sh -c 'touch "$0/ran"' "$T" 2>"$T/f.err"; st=$?
check "N6: transient load failure is retried" test "$st" = 0 -a -e "$T/ran"
setup load-broken
SUITE_SLOT_LOAD_CMD=false "$SLOT" broken -- sh -c 'touch "$0/ran"' "$T" 2>"$T/b.err"; st=$?
check "N6: lasting load failure exits 75" [ "$st" = 75 ]
check "N6: it says why" has "$T/b.err" "load average"
check "N6: it does not run the command" [ ! -e "$T/ran" ]
check "N6: it releases the lock" [ ! -e "$SUITE_SLOT_DIR/lock" ]
check "N6: it logs the error" has "$LOG" "event=end label=broken .*status=75 error=no-load"

# 6. Re-entrancy: a nested call with the live holder's token runs directly.
setup reentry
"$SLOT" outer -- sh -c '"$0" inner -- sh -c "echo inner:\$SUITE_SLOT_HELD" > "$1/inner.out"; echo $? > "$1/inner.st"' "$SLOT" "$T" & PW=$!; bg_track $PW
check "nested call does not deadlock" wait_for 15 dead $PW
check "nested command ran" has "$T/inner.out" "inner:."
check "nested call exits 0" [ "$(cat "$T/inner.st" 2>/dev/null)" = 0 ]
check "nested run is logged" has "$LOG" "event=nested label=inner"
check "lock released after nested run" [ ! -e "$SUITE_SLOT_DIR/lock" ]
SUITE_SLOT_HELD=bogus "$SLOT" bogus -- true
check "a stale token with no holder takes the slot normally" has "$LOG" "event=start label=bogus"
setup reentry-dead
holder deadhold "$(dead_pid)" "Thu Jan  1 00:00:00 1970" tok > "$T/lock" && mkdir -p "$SUITE_SLOT_DIR" && mv "$T/lock" "$SUITE_SLOT_DIR/lock"
SUITE_SLOT_HELD=tok "$SLOT" late -- true 2>/dev/null
check "N3: a matching token with a dead holder does not run nested" [ "$(grep -c 'event=nested' "$LOG")" = 0 ]
check "N3: it reclaims and takes the slot instead" has "$LOG" "event=reclaim label=late"

# 8. FIFO. Each test's holder runs $T/hold until $T/go exists; $T/mark appends a name to $T/events.
fifo_setup() {
  setup "$1"
  printf '%s\n' 'while [ ! -e "$1/go" ]; do sleep 0.05; done' > "$T/hold"
  printf '%s\n' 'echo "$2" >> "$1/events"' > "$T/mark"
}
queued() { has "$LOG" "event=queue label=$1 "; }
queue_empty() { [ -z "$(ls "$SUITE_SLOT_DIR/queue" 2>/dev/null)" ]; }
events() { tr '\n' ' ' < "$T/events" 2>/dev/null; }

# 8. A holder that releases and asks again at once queues behind an earlier waiter.
fifo_setup starve
sh -c '"$0" hog -- sh "$1/hold" "$1"; "$0" hog -- sh "$1/mark" "$1" again' "$SLOT" "$T" 2>/dev/null & PH=$!; bg_track $PH
wait_for 10 has "$LOG" "event=start label=hog "
# A slow poll for the waiter leaves the re-asking holder every chance to jump ahead of it.
SUITE_SLOT_POLL=1 "$SLOT" early -- sh "$T/mark" "$T" early 2>"$T/w.err" & PW=$!; bg_track $PW
check "starve: the waiter waits on the holder" wait_for 10 has "$T/w.err" "held by hog"
touch "$T/go"; reap "$PH"; reap "$PW"; st=$?
check "starve: the earlier waiter runs before the holder's second request" [ "$(events)" = "early again " ]
check "starve: the waiter exits 0" [ "$st" = 0 ]
check "starve: the queue is empty afterwards" queue_empty

# 8. Three waiters run in the order they asked, and the log gives each its place.
fifo_setup fifo
"$SLOT" holder -- sh "$T/hold" "$T" 2>/dev/null & PA=$!; bg_track $PA
wait_for 10 has "$LOG" "event=start label=holder "
WPIDS=
for w in w1 w2 w3; do
  "$SLOT" "$w" -- sh "$T/mark" "$T" "$w" 2>/dev/null & WPIDS="$WPIDS $!"; bg_track $!
  check "fifo: $w is queued" wait_for 10 queued "$w"
done
touch "$T/go"; reap "$PA"; for p in $WPIDS; do reap "$p"; done
check "fifo: waiters run in arrival order" [ "$(events)" = "w1 w2 w3 " ]
check "fifo: the queue event gives the place" has "$LOG" "event=queue label=w3 .*ticket=[0-9]* ahead=2"
check "fifo: the queue is empty afterwards" queue_empty

# 8. SIGKILLed waiters, at the head and mid-queue, are skipped and leave nothing behind.
fifo_setup dead-waiter
"$SLOT" holder -- sh "$T/hold" "$T" 2>/dev/null & PA=$!; bg_track $PA
wait_for 10 has "$LOG" "event=start label=holder "
for w in d1 w2 d3 w4; do
  "$SLOT" "$w" -- sh "$T/mark" "$T" "$w" 2>/dev/null & eval "P_$w=\$!"; bg_track $!
  check "dead-waiter: $w is queued" wait_for 10 queued "$w"
done
kill -KILL "$P_d1" "$P_d3"; reap "$P_d1" 2>/dev/null; reap "$P_d3" 2>/dev/null
touch "$T/go"; reap "$PA"; reap "$P_w2"; reap "$P_w4"
check "dead-waiter: the live waiters run in order" [ "$(events)" = "w2 w4 " ]
check "dead-waiter: the dead head is skipped and logged" has "$LOG" "event=skip .*stale_pid=$P_d1 stale_label=d1"
check "dead-waiter: the dead mid-queue waiter is skipped and logged" has "$LOG" "event=skip .*stale_pid=$P_d3 stale_label=d3"
check "dead-waiter: the queue is empty afterwards" queue_empty

# 8. A queued ticket is skipped only on positive evidence of death: a reused pid is, a live one is not.
setup queued-live
sleeper; mkdir -p "$SUITE_SLOT_DIR/queue"
holder reused $$ "Thu Jan  1 00:00:00 1970" > "$SUITE_SLOT_DIR/queue/1"
holder live "$SP" "$(real_lstart "$SP")" > "$SUITE_SLOT_DIR/queue/2"
start_waiter
check "queued-live: a reused-pid ticket is skipped" wait_for 10 has "$LOG" "event=skip .*stale_label=reused"
check "queued-live: a live ticket ahead is named on stderr" wait_for 10 has "$T/w.err" "queued behind live"
check "queued-live: the waiter does not run past a live ticket" [ ! -e "$T/ran" ]
kill -KILL "$SP"
check "queued-live: the waiter runs once that ticket's pid is gone" wait_for 10 test -e "$T/ran"
reap "$PW"

# 8. A SIGKILLed wrapper leaves .cand.<pid> linked as a ticket or as the lock. A later wrapper with
# that pid must write its record to a fresh file, never into the orphan's inode.
for where in queue/1 lock; do
  setup "orphan-${where%%/*}"
  mkdir -p "$SUITE_SLOT_DIR/queue"
  # plant <link> <command...>: under this pid, plant a dead wrapper's .cand linked at <link>, then exec.
  printf '%s\n' 'd=$SUITE_SLOT_DIR; where=$1; shift
    printf "token=old\npid=%s\nlstart=Thu Jan  1 00:00:00 1970\nlabel=orphan\nsince=1970-01-01T00:00:00Z\n" $$ > "$d/.cand.$$"
    ln "$d/.cand.$$" "$d/$where" && exec "$@"' > "$T/plant"
  sh "$T/plant" "$where" "$SLOT" reborn -- sh -c 'touch "$0/ran"' "$T" 2>"$T/w.err" & PW=$!; bg_track $PW
  check "orphan $where: a wrapper reusing the orphan's pid runs" wait_for 10 test -e "$T/ran"
  reap "$PW"; check "orphan $where: it exits 0" [ $? = 0 ]
  check "orphan $where: the orphan's record is judged stale" has "$LOG" "stale_label=orphan"
  check "orphan $where: the queue is empty afterwards" queue_empty
done

# 9. Start times survive a timezone change; a reused pid is still caught.
# epoch_of <pid>: the process's start in seconds since the epoch. local_at <epoch> <zone>: that
# instant in ps's lstart form, as a writer whose timezone was <zone> recorded it.
epoch_of() {
  local start
  start=$(LC_ALL=C TZ=UTC /bin/ps -o lstart= -p "$1") || return 1
  LC_ALL=C TZ=UTC perl -MTime::Piece -e 'print Time::Piece->strptime($ARGV[0], "%a %b %e %T %Y")->epoch, "\n"' "$start"
}
local_at() {
  LC_ALL=C TZ="$2" perl -MPOSIX=strftime -e 'print strftime("%a %b %e %T %Y\n", localtime($ARGV[0]))' "$1"
}

setup tz-lock
sleeper; mkdir -p "$SUITE_SLOT_DIR"
holder kathmandu "$SP" "$(local_at "$(epoch_of "$SP")" Asia/Kathmandu)" > "$SUITE_SLOT_DIR/lock"
start_waiter TZ=America/Chicago
check "tz: a live holder recorded in another zone is still live" wait_for 10 has "$T/w.err" "held by kathmandu"
check "tz: the waiter does not run past it" [ ! -e "$T/ran" ]
check "tz: the holder is not reclaimed" [ "$(grep -c 'event=reclaim' "$LOG")" = 0 ]
kill -KILL "$SP"
check "tz: the waiter runs once that holder's pid is gone" wait_for 10 test -e "$T/ran"
reap "$PW"

setup tz-ticket
sleeper; mkdir -p "$SUITE_SLOT_DIR/queue"
holder edt "$SP" "$(local_at "$(epoch_of "$SP")" America/New_York)" > "$SUITE_SLOT_DIR/queue/1"
start_waiter TZ=America/Chicago
check "tz: a live ticket written in EDT and read in CDT is still live" wait_for 10 has "$T/w.err" "queued behind edt"
check "tz: the waiter does not run past it" [ ! -e "$T/ran" ]
check "tz: the ticket is not skipped" [ "$(grep -c 'event=skip' "$LOG")" = 0 ]
kill -KILL "$SP"
check "tz: the waiter runs once that ticket's pid is gone" wait_for 10 test -e "$T/ran"
reap "$PW"

# Writer and checker in different zones, as when the host's zone changes mid-wait.
fifo_setup tz-midwait
TZ=America/New_York "$SLOT" holder -- sh "$T/hold" "$T" 2>/dev/null & PA=$!; bg_track $PA
wait_for 10 has "$LOG" "event=start label=holder "
TZ=Asia/Tokyo "$SLOT" w1 -- sh "$T/mark" "$T" w1 2>"$T/w1.err" & P1=$!; bg_track $P1
check "tz-midwait: w1 is queued" wait_for 10 queued w1
TZ=America/Chicago "$SLOT" w2 -- sh "$T/mark" "$T" w2 2>"$T/w2.err" & P2=$!; bg_track $P2
check "tz-midwait: w1 waits on a holder from another zone" wait_for 10 has "$T/w1.err" "held by holder"
check "tz-midwait: w2 waits behind w1 from another zone" wait_for 10 has "$T/w2.err" "queued behind w1"
touch "$T/go"; reap "$PA"; reap "$P1"; reap "$P2"
check "tz-midwait: waiters run in order" [ "$(events)" = "w1 w2 " ]
check "tz-midwait: nobody is skipped or reclaimed" [ "$(grep -c -e 'event=skip' -e 'event=reclaim' "$LOG")" = 0 ]

# A reused pid: a recorded start that is not the process's start by a whole zone offset is dead.
setup tz-reuse-legacy
mkdir -p "$SUITE_SLOT_DIR"
holder offby37 $$ "$(local_at $(( $(epoch_of $$) + 37 )) Asia/Tokyo)" > "$SUITE_SLOT_DIR/lock"
start_waiter
check "tz-reuse: a record 37s off in another zone is reclaimed" wait_for 10 test -e "$T/ran"
check "tz-reuse: that reclaim is logged" has "$LOG" "event=reclaim .*stale_pid=$$ stale_label=offby37"
reap "$PW"
setup tz-reuse-epoch
mkdir -p "$SUITE_SLOT_DIR"
printf 'token=x\npid=%s\nlstart=%s\nstart=%s\nlabel=houroff\nsince=2026-01-01T00:00:00Z\n' $$ \
  "$(real_lstart $$)" $(( $(epoch_of $$) - 3600 )) > "$SUITE_SLOT_DIR/lock"
start_waiter
check "tz-reuse: a recorded epoch start is compared exactly, an hour off is dead" wait_for 10 test -e "$T/ran"
check "tz-reuse: that reclaim is logged" has "$LOG" "event=reclaim .*stale_pid=$$ stale_label=houroff"
reap "$PW"

# 1. The default lock lives under $HOME/GitHub/rigger-worktrees/suite-slot (HOME redirected to scratch).
setup default
unset SUITE_SLOT_DIR
HOME="$T/home" "$SLOT" dflt -- true
check "default slot dir is \$HOME/GitHub/rigger-worktrees/suite-slot" has "$T/home/GitHub/rigger-worktrees/suite-slot/suite-slot.log" "event=end label=dflt"

# 10. --status prints holder=<0|1> waiters=<n> load=<x> and changes nothing.
# Host reason: wiring; --status reads real processes through ps and kill, and the counts depend on
# no decision Rigger makes.
# status_is <name> <expected line>: --status prints exactly that one line and exits 0.
status_is() {
  "$SLOT" --status >"$ROOT/$1.out" 2>"$ROOT/$1.err"; local st=$?
  check "status: $1 exits 0" [ "$st" = 0 ]
  check "status: $1 prints '$2'" [ "$(cat "$ROOT/$1.out")" = "$2" ]
}
# snap <dir>: every path under <dir>, <dir> included, with its mode, size and mtime, and each
# file's contents.
snap() {
  find "$1" | LC_ALL=C sort | while IFS= read -r p; do
    perl -MTime::HiRes=lstat -e '@s = lstat $ARGV[0]; printf "%s %o %d %.9f\n", $ARGV[0], $s[2], $s[7], $s[9]' "$p"
    [ -f "$p" ] && cat "$p"
  done
}
# lock_is <record>: the lock holds that record; an empty record leaves the lock an empty file.
lock_is() { mkdir -p "$SUITE_SLOT_DIR"; printf '%s' "${1:+$1
}" > "$SUITE_SLOT_DIR/lock"; }
# ticket <n> <record>: a queued waiter's record, as the slot writes one.
ticket() { mkdir -p "$SUITE_SLOT_DIR/queue"; printf '%s\n' "$2" > "$SUITE_SLOT_DIR/queue/$1"; }
sleeper; LIVE=$SP; GONE=$(dead_pid)
setup status-live; lock_is "$(holder live "$LIVE" "$(real_lstart "$LIVE")")"
status_is live-holder "holder=1 waiters=0 load=5"
setup status-gone; lock_is "$(holder gone "$GONE" "Thu Jan  1 00:00:00 1970")"
status_is gone-holder "holder=0 waiters=0 load=5"
setup status-reused
lock_is "$(printf 'token=x\npid=%s\nlstart=%s\nstart=%s\nlabel=reused\n' "$LIVE" "$(real_lstart "$LIVE")" $(( $(epoch_of "$LIVE") - 37 )))"
status_is reused-holder "holder=0 waiters=0 load=5"
setup status-group
lock_is "$(printf '%s\npgid=%s' "$(holder group "$GONE" "Thu Jan  1 00:00:00 1970")" "$(echo $(/bin/ps -o pgid= -p $$))")"
status_is group-holder "holder=1 waiters=0 load=5"
setup status-empty; lock_is ""
status_is empty-lock "holder=0 waiters=0 load=5"
setup status-nopid; lock_is "$(printf 'token=x\nlabel=nopid\n')"
status_is no-pid-lock "holder=0 waiters=0 load=5"
setup status-queue
ticket 1 "$(holder qlive "$LIVE" "$(real_lstart "$LIVE")")"
ticket 2 "$(holder qgone "$GONE" "Thu Jan  1 00:00:00 1970")"
ticket 3 "not a record"
status_is queue "holder=0 waiters=1 load=5"
setup status-noqueue; mkdir -p "$SUITE_SLOT_DIR"
status_is no-queue "holder=0 waiters=0 load=5"
setup status-noslot
status_is no-slot "holder=0 waiters=0 load=5"
check "status: no slot directory is created" [ ! -e "$SUITE_SLOT_DIR" ]

setup status-load; SUITE_SLOT_LOAD_CMD='echo 9.5 4 3'
"$SLOT" --status >"$ROOT/status-load.out"; st=$?
check "status: load is read as load() reads it, and exits 0" [ "$st" = 0 ]
check "status: exactly one stdout line" [ "$(wc -l < "$ROOT/status-load.out" | tr -d ' ')" = 1 ]
check "status: that line ends load=9.5" grep -q ' load=9\.5$' "$ROOT/status-load.out"
setup status-noload; SUITE_SLOT_LOAD_CMD='true'
"$SLOT" --status >/dev/null 2>&1; st=$?
check "status: an unreadable load exits 75" [ "$st" = 75 ]
check "status: an unreadable load creates no slot directory" [ ! -e "$SUITE_SLOT_DIR" ]

setup status-readonly
lock_is "$(holder deadholder "$GONE" "Thu Jan  1 00:00:00 1970")"
ticket 1 "$(holder deadwaiter "$GONE" "Thu Jan  1 00:00:00 1970")"
ticket 2 "$(holder livewaiter "$LIVE" "$(real_lstart "$LIVE")")"
snap "$T" > "$ROOT/before"
status_is readonly "holder=0 waiters=1 load=5"
snap "$T" > "$ROOT/after"
check "status: the slot's parent is unchanged" cmp -s "$ROOT/before" "$ROOT/after"
SUITE_SLOT_LOAD_CMD=true "$SLOT" --status >/dev/null 2>&1; st=$?
check "status: readonly with an unreadable load exits 75" [ "$st" = 75 ]
snap "$T" > "$ROOT/after"
check "status: an unreadable load leaves the slot's parent unchanged" cmp -s "$ROOT/before" "$ROOT/after"
for args in "extra" "-- true" "--status"; do
  # shellcheck disable=SC2086
  "$SLOT" --status $args >/dev/null 2>"$ROOT/extra.err"; st=$?
  check "status: --status $args exits 2" [ "$st" = 2 ]
  check "status: --status $args prints usage" has "$ROOT/extra.err" "usage:"
  snap "$T" > "$ROOT/after"
  check "status: --status $args leaves the slot's parent unchanged" cmp -s "$ROOT/before" "$ROOT/after"
done

# 11. Host reason: real command and grace deadlines, group signals and pipe EOF.
# No Rigger scheduling decision controls the coordinator slot.
# A missing operand can look like the label. Reject before joining the queue.
setup invalid-limit
reject_limit() {
  "$SLOT" --limit "$@" 2>"$T/err"
  check "invalid --limit $* exits 2" [ $? = 2 ]
}
reject_limit
reject_limit -- true
for value in '' 0 -1 1.5 060 18001 99999999999999999999 abc; do
  reject_limit "$value" invalid -- true
done
check "no lock for an invalid limit" [ ! -e "$SUITE_SLOT_DIR/lock" ]
check "no ticket for an invalid limit" queue_empty
check "invalid limits never entered the queue" test -z "$(grep 'event=queue ' "$LOG" 2>/dev/null)"

setup bounds
"$SLOT" standard -- true
check "start records the default" grep -Eq 'event=start label=standard .*limit=3600( |$)' "$LOG"
"$SLOT" --limit 18000 ceiling -- true
check "the ceiling is accepted" [ $? = 0 ]
check "start records the ceiling" grep -Eq 'event=start label=ceiling .*limit=18000( |$)' "$LOG"

# A leader can return even the status of a killed launcher. In either case
# its ordinary exit must let the next command run alongside the leftover.
for code in 0 137; do
  setup "leftover-$code"
  SUITE_SLOT_LOAD_CMD='echo 1'; SUITE_SLOT_POLL=0.2
  "$SLOT" --limit 3 first -- perl -MPOSIX=pause -e '
    my $leader = $$;
    my $child = fork() // die;
    exit $ARGV[1] if $child;
    alarm 25;
    die unless getpgrp() == $leader;
    open my $f, ">", "$ARGV[0]/leftover" or die;
    print $f "$$\n"; close $f;
    pause();
  ' "$T" "$code" </dev/null >/dev/null 2>&1
  check "early exit $code returned" [ $? = "$code" ]
  check "early exit $code released the lock" [ ! -e "$SUITE_SLOT_DIR/lock" ]
  if wait_for 5 test -s "$T/leftover"; then
    read -r leftover < "$T/leftover"
    start_waiter
    check "waiter ran before cleanup after exit $code" wait_for 8 test -e "$T/ran"
    check "leftover still alive after exit $code" alive "$leftover"
    kill -TERM "$leftover" 2>/dev/null
    check "leftover stopped after exit $code" wait_for 5 dead "$leftover"
    reap "$PW"; check "waiter succeeded after exit $code" [ $? = 0 ]
  else
    bad "no live same-group leftover after exit $code"
  fi
done

# The real deadline starts after the load gate. Even a nested call with a longer
# limit must receive TERM, and its handler returning success must not mask expiry.
setup load-limit
cat > "$T/date" <<'EOF'
#!/bin/bash
# ABOUTME: Hold the first timestamp after admission, then return the real date.
if [ "$1" = -u ] && [ -e "$SUITE_SLOT_DIR/admit" ] && mkdir "$SUITE_SLOT_DIR/stamping" 2>/dev/null; then
  perl -e 'alarm 12; until (-e "$ENV{SUITE_SLOT_DIR}/resume") { select undef, undef, undef, 0.05 }'
fi
exec /bin/date "$@"
EOF
chmod +x "$T/date"
echo 30 > "$T/load"
PATH="$T:$PATH" "$SLOT" --limit 2 load-bound -- "$SLOT" --limit 60 inner -- perl -MPOSIX=pause -MTime::HiRes=time -e '
  $SIG{TERM} = sub { print time, "\n"; exit 0 };
  alarm 7;
  pause();
' >"$T/term" 2>"$T/err" & PA=$!; bg_track "$PA"
check "load gate reached" wait_for 10 has "$T/err" "30"
elapsed() { awk -v start="$1" -v end="$2" -v bound="$3" 'BEGIN { exit !(end-start >= bound) }'; }
past() { elapsed "$1" "$(now)" "$2"; }
check "the load gate held past the limit" wait_for 8 past "$(now)" 2.2
check "no start while overloaded" test "$(grep -c 'event=start ' "$LOG")" = 0
touch "$SUITE_SLOT_DIR/admit"; echo 5 > "$T/load"
check "start timestamp requested" wait_for 8 test -d "$SUITE_SLOT_DIR/stamping"
check "timestamp held past allowance" wait_for 8 past "$(now)" 2.2
check "start still pending" test "$(grep -c 'event=start ' "$LOG")" = 0
low=$(now); touch "$SUITE_SLOT_DIR/resume"
reap "$PA"; check "expiry overrides a handler returning zero" [ $? = 124 ]
check "nested command ran" has "$LOG" 'event=nested label=inner '
check "TERM after the full run allowance" elapsed "$low" "$(cat "$T/term")" 2
check "no lock after timeout" [ ! -e "$SUITE_SLOT_DIR/lock" ]
check "one diagnostic gives label, seconds and override" awk '
  /load-bound/ && /(^|[^0-9])2([^0-9]|$)/ && /--limit/ { n++ }
  END { exit n != 1 }' "$T/err"
check "end records status and cause" awk '
  /event=end label=load-bound / && /status=124( |$)/ && /(timeout|timed.out|limit.hit|reason=limit)/ { found=1 }
  END { exit !found }' "$LOG"

# A leader that exits on TERM cannot release the slot for a surviving member.
# Observe the group and its lock together throughout the real ten-second grace.
held_until_gone() {
  # Keep one observer alive instead of forking grep, date and sleep on every poll.
  perl -e '
    use strict;
    my ($lock, $owner, $member) = @ARGV;
    die "missing survivor" unless $member =~ /^[1-9][0-9]*$/;
    my $end = time + 16;
    my $lost = "";
    while (1) {
      my $held = 0;
      if (open my $file, "<", $lock) {
        while (<$file>) { $held = 1 if /^pid=$owner$/ }
      }
      unless (kill 0, $member) {
        die "cannot check survivor: $!" unless $!{ESRCH};
        print $lost;
        exit 0;
      }
      $lost = "lost" unless $held;
      if (time >= $end) { print $lost; exit 1 }
      select undef, undef, undef, 0.05;
    }
  ' "$SUITE_SLOT_DIR/lock" "$PA" "$survivor"
}
# Exercise the writer with a normal sink, no reader, a full pipe or no fd 2.
# The test alone holds the full pipe open for reading. Closing it also unblocks
# a broken writer after a failed deadline check.
open_sink() {
  case "$sink" in
    normal) exec 9>"$T/err" ;;
    absent) exec 9>&- ;;
    closed|full)
      mkfifo "$T/err"
      exec 8<>"$T/err" 9>"$T/err"
      if [ "$sink" = closed ]; then
        exec 8>&-
      else
        perl -MFcntl=:DEFAULT -e '
          alarm 5;
          my $flags = fcntl(STDOUT, F_GETFL, 0);
          fcntl(STDOUT, F_SETFL, $flags | O_NONBLOCK) or die;
          for my $size (4096, 1) {
            while (defined syswrite STDOUT, "x" x $size) {}
            die unless $!{EAGAIN};
          }
          fcntl(STDOUT, F_SETFL, $flags) or die;
        ' >&9
        check "filled the pipe" [ $? = 0 ]
      fi ;;
  esac
}
# The waiter observes the group directly at entry, even if a bad handoff
# happens between two observations of the lock.
queue_observer() {
  perl -e 'alarm 32; exec @ARGV' "$SLOT" waiter -- perl -e '
    alarm 5;
    exit 1 if kill(0, -$ARGV[0]) || !$!{ESRCH};
    print "serialized\n";
  ' "$group" >"$T/ran" 2>"$T/w.err" 8>&- & PW=$!; bg_track "$PW"
  check "$case_name waiter queued" wait_for 8 queued waiter
}
# In the ignore and signal cases the entire group ignores TERM. Otherwise
# its leader exits on TERM and leaves the ignoring member in the group.
survivor_case() {
  case_name="$sink-$phase"
  setup "survivor-$case_name"
  open_sink
  (
    if [ "$sink" = absent ]; then exec 2>&-; else exec 2>&9; fi
    exec 8>&- 9>&-
    exec perl -e 'alarm 26; exec @ARGV' "$SLOT" --limit 2 stubborn -- perl -MTime::HiRes=time -MPOSIX=pause -e '
      chdir $ARGV[0] or die;
      alarm 22;
      open my $f, ">", "leader" or die;
      print $f "$$ ", getppid(), "\n"; close $f;
      $SIG{TERM} = sub { print time, "\n"; exit 7 };
      $SIG{TERM} = "IGNORE" if $ARGV[1] =~ /^(ignore|signal)$/;
      my $child = fork() // die;
      if (!$child) {
        alarm 22;
        $SIG{TERM} = "IGNORE";
        open my $c, ">", "child.pid" or die;
        print $c "$$\n"; close $c;
      }
      pause();
    ' "$T" "$phase"
  ) >"$T/term" & PA=$!; bg_track "$PA"
  exec 9>&-
  check "$case_name member ready" wait_for 8 test -s "$T/child.pid"
  read -r group helper < "$T/leader"
  survivor=$(cat "$T/child.pid")
  queue_observer
  expected=124
  case "$phase" in
    before|signal) kill -TERM "$PA"; expected=143 ;;
  esac
  case "$phase" in
    ignore|signal) grace_from=$(now) ;;
    *)
      check "$case_name leader received TERM" wait_for 8 test -s "$T/term"
      grace_from=$(cat "$T/term")
      check "$case_name member survived TERM" alive "$survivor" ;;
  esac
  if [ "$phase" = during ]; then kill -TERM "$PA"; expected=143; fi
  if [ "$phase" = crash ]; then
    # The command recorded its launcher at startup. A launcher failure must
    # leave the lock reclaimable only after the surviving member exits.
    if [ "$(echo $(/bin/ps -o ppid= -p "$helper"))" = "$PA" ]; then
      kill -KILL "$helper"
      check "launcher gone" wait_for 5 dead "$helper"
      wait_for 3 dead "$PA"
      check "live group retains lock after launcher death" has "$SUITE_SLOT_DIR/lock" "^pid=$PA$"
    else
      bad "launcher was not a child of the wrapper"
    fi
    kill -KILL "$survivor" 2>/dev/null
    reap "$PA"
  elif [ "$phase" = kill ]; then
    kill -KILL "$PA"; reap "$PA" 2>/dev/null
    check "full pipe timer stopped on wrapper death" wait_for 5 dead "$helper"
    check "orphan still alive" alive "$survivor"
    exec 8>&-
    kill -KILL "$survivor" 2>/dev/null
  else
    lost=$(held_until_gone)
    check "$case_name surviving member was killed" [ "$?" = 0 ]
    check "$case_name ten seconds of grace" elapsed "$grace_from" "$(now)" 10
    check "$case_name lock held through group exit" [ -z "$lost" ]
    check "$case_name wrapper finished without draining" wait_for 4 dead "$PA"
    exec 8>&-
    reap "$PA"; check "$case_name wrapper status" [ $? = "$expected" ]
    check "$case_name end status" has "$LOG" "event=end label=stubborn .* status=$expected "
    if [ "$expected" = 124 ]; then
      check "$case_name end cause" has "$LOG" 'event=end label=stubborn .* reason=limit'
    else
      check "$case_name end signal" has "$LOG" 'event=end label=stubborn .* signal=TERM'
    fi
    if [ "$sink" = normal ]; then
      check "$case_name diagnostic" awk '/stubborn/ && /(^|[^0-9])2([^0-9]|$)/ && /--limit/ { n++ }
        END { exit !(NR == 1 && n == 1) }' "$T/err"
    fi
  fi
  reap "$PW"; check "$case_name waiter started after group exit" has "$T/ran" serialized
  check "$case_name lock gone after waiter" [ ! -e "$SUITE_SLOT_DIR/lock" ]
}
# Run the serial two-slot checks in their own shell while the survivor
# batches observe their grace periods. Only the parent totals the results.
two_slots() {
  SHIM="$ROOT/shim"; mkdir "$SHIM" || exit 1
# 12. A host that declares two slots. Each job appends its name to $T/events when it starts, then
# runs until $T/<name>.go exists and exits with its second argument.
# Host reason: wiring; the slots are real processes, locks and signals. No decision Rigger makes
# controls the coordinator slot.
# declare_slots <content>: rename a finished file into place, as a host's operator does.
declare_slots() {
  mkdir -p "$SUITE_SLOT_DIR"
  printf '%s' "$1" > "$SUITE_SLOT_DIR/slots.tmp" && mv -f "$SUITE_SLOT_DIR/slots.tmp" "$SUITE_SLOT_DIR/slots"
}
slots_setup() { # slots_setup <name> <content of slots>
  setup "$1"; declare_slots "$2"
  export HOLDS=$T; mkdir "$T/bin"
  # The wrapper sleeps once a poll and the job never uses this sleep, so its lines count polls.
  printf '%s\n' '#!/bin/sh' 'echo nap >> "$NAPS"' 'exec /bin/sleep "$@"' > "$T/bin/sleep"
  chmod +x "$T/bin/sleep"
  cat > "$T/job" <<'JOB'
echo $$ > "$1/$2.pid"; echo "$2" >> "$1/events"
perl -e '
  my ($dir, $name) = @ARGV;
  while (!-e "$dir/$name.go" && -d $dir) {
    select undef, undef, undef, 0.05;
  }
' "$1" "$2" || exit 71
[ -z "$4" ] || "$4" "inner-$2" -- touch "$1/$2.inner"
exit "${3:-0}"
JOB
}
# gated <name>: a job that reads load 99 until $T/low exists. The first reading after that is 5, and
# any later one is held until $T/logged exists. Then the perl handed its command is held until
# $T/launched exists. So the call can be stopped at each step between taking its slot and starting.
gated() {
  printf '%s\n' '[ -e "$HOLDS/low" ] || { echo 99; exit; }' 'mkdir "$HOLDS/read" 2>/dev/null && { echo 5; exit; }' \
    'touch "$HOLDS/logging"; while [ ! -e "$HOLDS/logged" ] && [ -d "$HOLDS" ]; do /bin/sleep 0.05; done; echo 5' > "$T/gate"
  printf '%s\n' '#!/bin/sh' "case \"\$*\" in *\"\$HOLDS/job \$HOLDS $1\"*)" \
    'touch "$HOLDS/launching"; while [ ! -e "$HOLDS/launched" ] && [ -d "$HOLDS" ]; do /bin/sleep 0.05; done ;; esac' \
    "exec $(command -v perl) \"\$@\"" > "$T/bin/perl"
  chmod +x "$T/bin/perl"
  SUITE_SLOT_LOAD_CMD="sh $T/gate" job "$@"
}
holds_gated() { check "$CASE: $1 holds a slot for the load" wait_for 10 has "$T/$1.err" "load 99"; }
# starts_before <first> <second>: <first> is gated in a slot, the other slot is free, and <second>
# is next. At each step <second> stays out, and it starts once <first> has.
starts_before() {
  holds_gated "$1"; polls "$2"; not_started "$2"
  exact_status "$CASE-gated" "holder=1 waiters=1 load=5 slots=2"
  touch "$T/low"; check "$CASE: $1 has read a low load" wait_for 10 test -e "$T/logging"
  polls "$2"; not_started "$2"
  touch "$T/logged"; check "$CASE: $1 is being launched" wait_for 10 test -e "$T/launching"
  polls "$2"; not_started "$2"
  touch "$T/launched"; runs "$1"; runs "$2"
}
# exact_status <name> <line>: --status prints that line and one newline, and no other byte.
exact_status() {
  status_is "$1" "$2"
  check "status: $1 prints exactly one line" cmp -s "$ROOT/$1.out" <(printf '%s\n' "$2")
}
# job <name> [exit status] [suite-slot.sh, to call it before exiting]: ask for a slot; sets P_<name>.
job() {
  NAPS="$T/$1.naps" PATH="$T/bin:$PATH" "$SLOT" "$1" -- sh "$T/job" "$T" "$@" 2>"$T/$1.err" &
  eval "P_$1=\$!"; bg_track $!
}
started() { grep -Fqx -- "$1" "$T/events" 2>/dev/null; }
runs() { check "$CASE: $1 runs" wait_for 10 started "$1"; }
waits() { check "$CASE: $1 is queued" wait_for 10 queued "$1"; }
# ends <name> <status>: let the job finish, and check its wrapper's status.
ends() {
  local pid; eval "pid=\$P_$1"
  touch "$T/$1.go"; reap "$pid"; check "$CASE: $1 exits $2" [ $? = "$2" ]
  forget "$pid"
}
naps() {
  local line
  count=0
  if [ -f "$T/$1.naps" ]; then
    while IFS= read -r line; do count=$((count + 1)); done <"$T/$1.naps"
  fi
}
# Observe in one process, keeping wait_for's condition before its expiry check.
napped() {
  perl -e '
    use strict;
    my ($path, $target) = @ARGV;
    my $end = time + 20;
    while (1) {
      my $count = 0;
      if (open my $file, "<", $path) {
        while (<$file>) { ++$count if /\n\z/ }
      }
      exit 0 if $count >= $target;
      exit 1 if time >= $end;
      select undef, undef, undef, 0.05;
    }
  ' "$T/$1.naps" "$2"
}
# polls <name>: ten more polls, so that whatever the waiter was going to do or say it has.
polls() { local count; naps "$1"; check "$CASE: $1 polls on" napped "$1" $((count + 10)); }
in_first() { check "$CASE: $1 is in the first slot" has "$SUITE_SLOT_DIR/lock" "^label=$1\$"; }
not_in_first() { check "$CASE: $1 is not in the first slot" [ -z "$(grep "^label=$1\$" "$SUITE_SLOT_DIR/lock" 2>/dev/null)" ]; }
not_started() { check "$CASE: $1 has not started" [ -z "$(grep -Fx -- "$1" "$T/events")" ]; }
# both_held: jobs a and b run at once, a in the first slot and b in the second (row A).
both_held() {
  job a "$1" "$3"; runs a
  job b "$2" "$3"; runs b
  in_first a; not_in_first b
  check "$CASE: a and b run at once" test ! -e "$T/a.go" -a ! -e "$T/b.go" -a "$(events)" = "a b "
}

TRACKED=$BGPIDS

# Rows A and B, with each slot freeing first.
CASE=slots-first-frees; slots_setup $CASE 2; both_held
job w1; waits w1; job w2; waits w2
ends a 0; runs w1; in_first w1; polls w2
exact_status $CASE "holder=2 waiters=1 load=5 slots=2"
ends b 0; runs w2; not_in_first w2
check "$CASE: jobs start in the order they came" [ "$(events)" = "a b w1 w2 " ]
ends w1 0; ends w2 0

CASE=slots-second-frees; slots_setup $CASE 2; both_held
job w1; waits w1; job w2; waits w2
ends b 0; runs w1; in_first a; not_in_first w1; polls w2
exact_status $CASE "holder=2 waiters=1 load=5 slots=2"
ends a 0; runs w2; in_first w2
check "$CASE: jobs start in the order they came" [ "$(events)" = "a b w1 w2 " ]
ends w1 0; ends w2 0
exact_status $CASE-after "holder=0 waiters=0 load=5 slots=2"

# Row B where both slots are free before the first waiter has started. Here w1 waits for the load.
for frees in "a b" "b a"; do
  CASE="slots-order-${frees% *}"; slots_setup "$CASE" 2; both_held
  gated w1; waits w1; job w2; waits w2
  ends "${frees% *}" 0; holds_gated w1; ends "${frees#* }" 0
  starts_before w1 w2
  check "$CASE: jobs start in the order they came" [ "$(events)" = "a b w1 w2 " ]
  check "$CASE: w2 names w1 once as a holder" [ "$(grep -c 'held by w1 ' "$T/w2.err")" = 1 ]
  ends w1 0; ends w2 0; check "$CASE: no ticket is left" queue_empty
done

# A call killed while it waits for the load leaves nothing that keeps the next one out.
CASE=slots-gated-killed; slots_setup $CASE 2
job a; runs a; gated b; holds_gated b
job w; waits w; polls w; not_started w
kill -KILL "$P_b"; reap "$P_b" 2>/dev/null; forget "$P_b"
runs w; check "$CASE: no ticket is left" queue_empty
ends w 0; ends a 0

# A command that ends takes away only its own ticket. The queue was empty, so x's has the same number.
CASE=slots-ticket-reused; slots_setup $CASE 1
job a; runs a; job x; waits x
check "$CASE: x has the number a had" [ "$(ls "$SUITE_SLOT_DIR/queue")" = 1 ]
echo 99 > "$T/load"; ends a 0
check "$CASE: x holds the slot for the load" wait_for 10 has "$T/x.err" "load 99"
check "$CASE: x still has its ticket" [ "$(ls "$SUITE_SLOT_DIR/queue")" = 1 ]
echo 5 > "$T/load"; runs x; ends x 0

# Row A with neither call waiting for the other to have started.
CASE=slots-together; slots_setup $CASE 2
job a; job b; runs a; runs b
exact_status $CASE "holder=2 waiters=0 load=5 slots=2"
ends a 0; ends b 0

# A waiter names each holder once, also when a holder's record gains its command's group meanwhile.
named_once() { check "$CASE: $1 is named once" [ "$(grep -c "held by $1 " "$T/w.err")" = 1 ]; }
CASE=slots-notices; slots_setup $CASE 2; both_held
job w; waits w; polls w
named_once a; named_once b
check "$CASE: nothing else is printed" [ "$(wc -l < "$T/w.err" | tr -d ' ')" = 2 ]
ends a 0; ends b 0; ends w 0

CASE=slots-notice-gated; slots_setup $CASE 2
job a; runs a
echo 99 > "$T/high"; SUITE_SLOT_LOAD_CMD="cat $T/high" job b
check "$CASE: b holds its slot for the load" wait_for 10 has "$T/b.err" "load 99"
job w; waits w; polls w
echo 5 > "$T/high"; runs b; polls w
named_once a; named_once b
ends a 0; ends b 0; ends w 0

# With one slot a call waiting for the load is a holder and not also a waiter, as is a call in a
# second slot only while the host declares two.
CASE=slots-one-gated; slots_setup $CASE 1
gated a; holds_gated a
exact_status $CASE "holder=1 waiters=0 load=5"
job w; waits w; polls w; named_once a
exact_status $CASE-queued "holder=1 waiters=1 load=5"
touch "$T/low" "$T/logged" "$T/launched"; runs a; polls w; named_once a
check "$CASE: nothing else is printed" [ "$(wc -l < "$T/w.err" | tr -d ' ')" = 1 ]
ends a 0; ends w 0

CASE=slots-lowered-gated; slots_setup $CASE 2
job a; runs a; gated b; holds_gated b
exact_status $CASE "holder=2 waiters=0 load=5 slots=2"
declare_slots 1
exact_status $CASE-one "holder=1 waiters=1 load=5"
touch "$T/low" "$T/logged" "$T/launched"; runs b
exact_status $CASE-started "holder=1 waiters=0 load=5"
ends a 0; ends b 0

# Row C. A lock rewritten under the wrong name would change a's record and free b's slot.
CASE=slots-orphan; slots_setup $CASE 2; both_held
cp "$SUITE_SLOT_DIR/lock" "$T/first"
kill -KILL "$P_b"; reap "$P_b" 2>/dev/null; forget "$P_b"
check "$CASE: b's command outlives its wrapper" alive "$(cat "$T/b.pid")"
job w; waits w; polls w; not_started w
check "$CASE: w waits on b" has "$T/w.err" "held by b "
exact_status $CASE "holder=2 waiters=1 load=5 slots=2"
check "$CASE: the first slot's lock is unchanged while b's command lives" cmp -s "$T/first" "$SUITE_SLOT_DIR/lock"
touch "$T/b.go"; runs w
check "$CASE: b's command had gone when w started" dead "$(cat "$T/b.pid")"
check "$CASE: the first slot's lock is unchanged once w has the second" cmp -s "$T/first" "$SUITE_SLOT_DIR/lock"
ends w 0; ends a 0

# Row D, from each slot, with the count unchanged and after it has dropped to 1.
for count in 2 1; do
  CASE=slots-nested-$count; slots_setup $CASE 2; both_held 3 4 "$SLOT"
  declare_slots $count
  ends b 4; ends a 3
  for name in a b; do
    check "$CASE: the call inside $name ran" test -e "$T/$name.inner"
    check "$CASE: it ran directly" has "$LOG" "event=nested label=inner-$name .*holder=$name\$"
    check "$CASE: it took no ticket" [ -z "$(grep "event=queue label=inner-$name " "$LOG")" ]
  done
done

# Row E.
CASE=slots-lowered; slots_setup $CASE 2; both_held 3 4
declare_slots 1
job c; waits c; polls c; not_started c
ends b 4; polls c; not_started c
ends a 3; runs c; in_first c; ends c 0

# Row F.
CASE=slots-raised; slots_setup $CASE 1
job a; runs a; job w; waits w
declare_slots 2
job x; waits x; polls w; polls x; not_started w; not_started x
check "$CASE: x waits behind w" has "$T/x.err" "queued behind w "
ends a 0; runs w; in_first w; runs x; not_in_first x
check "$CASE: w starts before x" [ "$(events)" = "a w x " ]
ends w 0; ends x 0

# Row F, with the second slot free from before w has started.
CASE=slots-raised-order; slots_setup $CASE 1
job a; runs a; gated w; waits w
declare_slots 2
job x; waits x; ends a 0
starts_before w x
check "$CASE: w starts before x" [ "$(events)" = "a w x " ]
ends w 0; ends x 0

CASE=slots-one; slots_setup $CASE 1
job a; runs a; job b; waits b; polls b; not_started b
exact_status $CASE "holder=1 waiters=1 load=5"
ends a 0; runs b; ends b 0

# One line naming the file, and nothing started or left. An unreadable file is the last case.
for content in '' 0 3 02 two '2 2' unreadable; do
  CASE="slots '$content'"; setup "slots-bad-${content// /-}"
  case $content in unreadable) declare_slots 2; chmod 000 "$SUITE_SLOT_DIR/slots" ;; *) declare_slots "$content" ;; esac
  for args in "bad -- touch $T/ran" --status; do
    # shellcheck disable=SC2086
    "$SLOT" $args >"$T/out" 2>"$T/err"; st=$?
    check "$CASE: ${args%% *} exits 71" [ "$st" = 71 ]
    check "$CASE: ${args%% *} prints one line" [ "$(wc -l < "$T/err" | tr -d ' ')" = 1 ]
    check "$CASE: ${args%% *} names the file" grep -Fq "$SUITE_SLOT_DIR/slots" "$T/err"
    check "$CASE: ${args%% *} prints no status" [ ! -s "$T/out" ]
  done
  check "$CASE: no command started" [ ! -e "$T/ran" ]
  check "$CASE: no ticket is left" queue_empty
  check "$CASE: no lock is left" [ -z "$(find "$SUITE_SLOT_DIR" -name '*lock*')" ]
done

# A limit reached in the second slot frees that slot alone.
CASE=slots-limit; slots_setup $CASE 2
job a 7; runs a
"$SLOT" --limit 1 late -- sh "$T/job" "$T" late 2>"$T/late.err" & PW=$!; bg_track $PW
reap "$PW"; check "$CASE: the second slot's run ends at its limit" [ $? = 124 ]; forget "$PW"
check "$CASE: it had started" started late
exact_status $CASE "holder=1 waiters=0 load=5 slots=2"
job b; runs b; in_first a; not_in_first b
ends b 0; ends a 7

# A read that fails is an error whatever it printed first, unless the file has gone.
printf '%s\n' '#!/bin/sh' '[ "$1" = "$SUITE_SLOT_DIR/slots" ] || exec /bin/cat "$@"' \
  '[ -z "$GOES" ] || rm "$1"; printf 2; exit 1' > "$SHIM/cat"
chmod +x "$SHIM/cat"
CASE=slots-partial; slots_setup $CASE 20
for args in "bad -- touch $T/ran" --status; do
  # shellcheck disable=SC2086
  PATH="$SHIM:$PATH" "$SLOT" $args >"$T/out" 2>"$T/err"; st=$?
  check "$CASE: ${args%% *} exits 71" [ "$st" = 71 ]
  check "$CASE: ${args%% *} prints one line" [ "$(wc -l < "$T/err" | tr -d ' ')" = 1 ]
  check "$CASE: ${args%% *} names the file" grep -Fq "$SUITE_SLOT_DIR/slots" "$T/err"
  check "$CASE: ${args%% *} prints no status" [ ! -s "$T/out" ]
done
check "$CASE: no command started" [ ! -e "$T/ran" ]
check "$CASE: no ticket is left" queue_empty
check "$CASE: no lock is left" [ -z "$(find "$SUITE_SLOT_DIR" -name '*lock*')" ]
GOES=1 PATH="$SHIM:$PATH" "$SLOT" --status >"$T/out" 2>"$T/err"
check "$CASE: a file removed before the read counts as absent" [ "$(cat "$T/out")" = "holder=0 waiters=0 load=5" ]
rm "$SHIM/cat"

# The load limit: a call waits at 0.01 above it, and starts at it.
load_limit() { # load_limit <count> <limit> [SUITE_SLOT_MAX_LOAD]
  CASE="slots-load-$1-$2"; slots_setup "$CASE" "$1"
  [ -z "$3" ] || export SUITE_SLOT_MAX_LOAD=$3
  echo "$2.01" > "$T/load"; job a
  check "$CASE: a waits at $2.01" wait_for 10 has "$T/a.err" "load $2.01"
  polls a; check "$CASE: a has not started" [ ! -e "$T/events" ]
  echo "$2" > "$T/load"; runs a; ends a 0
}
load_limit 1 24; load_limit 2 48; load_limit 2 40 40

# --status, with no final newline in the file: declare_slots writes none.
CASE=slots-status; slots_setup $CASE 2
exact_status $CASE-none "holder=0 waiters=0 load=5 slots=2"
job a; runs a
exact_status $CASE-first "holder=1 waiters=0 load=5 slots=2"
job b; runs b; job w; waits w
exact_status $CASE-both "holder=2 waiters=1 load=5 slots=2"
ends a 0; runs w; ends w 0
exact_status $CASE-second "holder=1 waiters=0 load=5 slots=2"
declare_slots 1
exact_status $CASE-lowered "holder=0 waiters=0 load=5"
declare_slots 2$'\n'
exact_status $CASE-newline "holder=1 waiters=0 load=5 slots=2"
ends b 0
check "slots: no finished job is still tracked" [ "$BGPIDS" = "$TRACKED" ]
}

# Only publish counts after the last check. The parent checks them against
# the worker's output before adding them, independently of exit status.
start_worker() {
  local prefix="$ROOT/$1"
  (
    PASS=0; FAIL=0; BGPIDS=
    ROOT="$prefix.work"
    mkdir "$ROOT" || exit 1
    trap cleanup EXIT
    "$2"
    echo "$PASS $FAIL" >"$prefix.counts"
    [ "$FAIL" = 0 ]
  ) >"$prefix.out" &
  worker=$!
  bg_track "$worker"
}

# A signal can bypass the worker's EXIT trap. The held jobs release on
# directory removal. Their wrappers also name that private job path.
worker_gone() {
  local commands
  commands=$(/bin/ps -axo command=) || return 1
  [[ "$commands" != *"$1/"* ]]
}

worker_drained() {
  # A waiter can win the interval between removal and creation.
  # Retry only inside the interrupted worker's private scratch path.
  if [ -d "$1" ]; then rm -rf "$1" || return 1; fi
  [ -f "$1" ] || ( set -C; : > "$1" ) 2>/dev/null || return 1
  worker_gone "$1"
}

collect_worker() {
  local pid=$1 name=$2 prefix="$ROOT/$2" status passed failed
  wait "$pid"; status=$?
  forget "$pid" || bad "$name missing from tracking"
  if [ ! -f "$prefix.counts" ] || [ -d "$prefix.work" ]; then
    # A queued wrapper can recreate a missing ticket directory. Keep the
    # path occupied until even the jobs released by the EXIT trap have left.
    ( ROOT="$prefix.work"; BGPIDS=; cleanup )
    wait_for 5 worker_drained "$prefix.work" || bad "$name worker still active"
    rm -f "$prefix.work"
    [ ! -e "$prefix.work" ] || bad "$name scratch remained"
  fi
  passed=$(grep -c '^ok   - ' "$prefix.out")
  failed=$(grep -c '^FAIL - ' "$prefix.out")
  # Check framing too. A prefix count accepts an unterminated last check
  # and ignores stray output entirely.
  if [ "$passed" -gt 0 ] &&
     perl -ne '/\A(?:ok   |FAIL )- [^\x00\r\n]+\n\z/ or exit 1' <"$prefix.out" &&
     cmp -s "$prefix.counts" <(printf '%s %s\n' "$passed" "$failed"); then
    cat "$prefix.out" || bad "cannot read $name results"
    PASS=$((PASS + passed))
    FAIL=$((FAIL + failed))
  else
    [ -r "$prefix.out" ] || bad "cannot read $name results"
    bad "$name incomplete"
  fi
  [ "$status" = 0 ] || bad "$name worker exited $status"
}

before_workers=$BGPIDS
survivor_batch() {
  local sink=$1 phase jobs worker job
  shift
  jobs=
  for phase in "$@"; do
    start_worker "$sink-$phase" survivor_case
    jobs="$jobs $worker:$phase"
  done
  for job in $jobs; do
    collect_worker "${job%:*}" "$sink-${job#*:}"
  done
}
start_worker slots two_slots
slots_worker=$worker
for sink in normal closed full absent; do survivor_batch "$sink" none ignore signal; done
survivor_batch normal before during crash
collect_worker "$slots_worker" slots
check "finished survivor workers leave tracking unchanged" [ "$BGPIDS" = "$before_workers" ]
sink=full; phase=kill; survivor_case

# Hold the wrapper across the leader's exit. A pending signal can outlive
# the supervisor, leaving only the wrapper to finish the group.
stopped() { /bin/ps -o state= -p "$1" | grep -q T; }
stop_job() { kill -STOP "$1" && wait_for 5 stopped "$1"; }
exited() { /bin/ps -o state= -p "$1" | grep -q Z || dead "$1"; }
handoff() {
  local sig=$1 moment=$2 expected=$3 group member waiter result state
  wrapper=; helper=
  trap 'kill -CONT "$wrapper" "$helper" 2>/dev/null' EXIT
  setup "handoff-$moment-$sig"
  # Hold only the holder's end load read, after the command was let go.
  SUITE_SLOT_LOAD_CMD='if [ -e "$SUITE_SLOT_DIR/go" ]; then
    mkdir "$SUITE_SLOT_DIR/ending"
    perl -e '\''alarm 12; until (-e "$ENV{SUITE_SLOT_DIR}/resume") { select undef, undef, undef, 0.05 }'\''
  fi; echo 1' perl -e '$SIG{INT} = "DEFAULT"; alarm 40; exec @ARGV' \
    "$SLOT" --limit 15 first -- perl -MPOSIX=pause -e '
      chdir $ENV{SUITE_SLOT_DIR} or die;
      alarm 30;
      my ($group, $helper) = ($$, getppid());
      if (fork() // die) {
        until (-e "go") { select undef, undef, undef, 0.05 }
        exit 7;
      }
      die unless getpgrp() == $group;
      $SIG{TERM} = "IGNORE";
      $SIG{ALRM} = sub { mkdir "expired"; exit 1 };
      alarm 28;
      open my $f, ">", "ready" or die;
      print $f "$group $helper $$\n"; close $f;
      pause();
    ' >"$T/out" 2>"$T/err" & wrapper=$!
  wait_for 8 test -s "$SUITE_SLOT_DIR/ready" || return 1
  read -r group helper member < "$SUITE_SLOT_DIR/ready"
  perl -e 'alarm 38; exec @ARGV' "$SLOT" next -- perl -e '
    alarm 5;
    exit 1 if -e "$ENV{SUITE_SLOT_DIR}/expired";
    print kill(0, -$ARGV[0]) ? "live\n" : $!{ESRCH} ? "gone\n" : "unknown\n";
  ' "$group" >"$T/ran" 2>"$T/w.err" & waiter=$!
  wait_for 8 queued next || return 1
  if [ "$moment" = crash ]; then
    kill -KILL "$helper" || return 1
  else
    if [ "$moment" != ending ]; then stop_job "$wrapper" || return 1; fi
    if [ "$moment" = between ]; then stop_job "$helper" || return 1; fi
    if [ "$moment" = before ]; then kill -"$sig" "$wrapper" || return 1; fi
    touch "$SUITE_SLOT_DIR/go"
    if [ "$moment" = between ]; then
      wait_for 5 exited "$group" && kill -"$sig" "$wrapper" || return 1
      kill -CONT "$helper"
    fi
    if [ "$moment" = ending ]; then
      wait_for 8 test -d "$SUITE_SLOT_DIR/ending" && stop_job "$wrapper" || return 1
      has "$SUITE_SLOT_DIR/lock" "^pid=$wrapper$" || expected=7
      kill -"$sig" "$wrapper" || return 1
    else
      wait_for 5 has "$SUITE_SLOT_DIR/lock" '^command_exit=7$' || return 1
      if [ "$moment" = recorded ]; then kill -"$sig" "$wrapper" || return 1; fi
    fi
    touch "$SUITE_SLOT_DIR/resume"
    kill -CONT "$wrapper"
  fi
  wait "$wrapper" 2>/dev/null; result=$?
  check "$moment $sig status" [ "$result" = "$expected" ]
  check "$moment $sig holder released" test -z "$(grep "^pid=$wrapper$" "$SUITE_SLOT_DIR/lock" 2>/dev/null)"
  if [ "$expected" = 7 ]; then
    check "$moment $sig ordinary exit left member alive" alive "$member"
    state=live
  else
    check "$moment $sig group gone at wrapper exit" dead "-$group"
    state=gone
  fi
  wait "$waiter"
  check "$moment $sig waiter succeeded" [ $? = 0 ]
  check "$moment $sig waiter admitted before alarm with group $state" has "$T/ran" "^$state$"
  check "$moment $sig no stale lock reclaimed" test -z "$(grep 'event=reclaim ' "$LOG")"
  check "$moment $sig lock gone" test ! -e "$SUITE_SLOT_DIR/lock"
  trap - EXIT
  if alive "$member"; then
    kill -KILL "$member"
    check "$moment $sig member cleaned up" wait_for 5 dead "$member"
  fi
  [ "$FAIL" = 0 ]
}
# Run the three signals in independent directories during each grace period.
for moment in before between recorded ending crash; do
  jobs=
  for sig in TERM INT HUP; do
    case "$sig" in TERM) expected=143 ;; INT) expected=130 ;; HUP) expected=129 ;; esac
    if [ "$moment" = crash ]; then sig=KILL; expected=137; fi
    ( FAIL=0; handoff "$sig" "$moment" "$expected" ) >"$ROOT/$sig.result" &
    jobs="$jobs $!:$sig"
    if [ "$moment" = crash ]; then break; fi
  done
  for job in $jobs; do
    wait "${job%:*}"; result=$?
    cat "$ROOT/${job#*:}.result"
    check "$moment ${job#*:} handoff" [ "$result" = 0 ]
  done
done

# A timer must not keep the output pipe open. For KILL, close the command's
# descriptors so we can observe EOF independently of the orphaned command.
for mode in early term ignore kill; do
  setup "pipe-$mode"
  mkfifo "$T/pipe"
  cat "$T/pipe" >"$T/output" & reader=$!; bg_track "$reader"
  limit=60
  case "$mode" in ignore|kill) limit=2 ;; esac
  pipe_command=("$SLOT" --limit "$limit" piped -- perl -MPOSIX=pause -e '
    my ($dir, $mode) = @ARGV;
    exit 7 if $mode eq "early";
    $SIG{TERM} = "IGNORE" if $mode eq "ignore";
    if ($mode eq "kill") { close STDOUT; close STDERR }
    alarm 25;
    open my $f, ">", "$dir/child.pid" or die;
    print $f "$$\n"; close $f;
    pause();
  ' "$T" "$mode")
  if [ "$mode" = kill ]; then
    # The shell reports both SIGKILL and an ordinary exit 137 as 137. Let the
    # wrapper's own parent record the native wait word, separately from cat.
    pipe_command=(perl -MPOSIX=WIFSIGNALED,WTERMSIG,SIGKILL -e '
      my $dir = shift;
      my $pid = fork();
      die "fork: $!" unless defined $pid;
      if (!$pid) {
        open my $f, ">", "$dir/wrapper.pid" or die $!;
        print $f "$$\n"; close $f or die $!;
        exec { $ARGV[0] } @ARGV or die "exec: $!";
      }
      close STDOUT; close STDERR;
      waitpid($pid, 0) == $pid or exit 1;
      my $status = $?;
      open my $out, ">", "$dir/wrapper.status" or exit 1;
      print $out "$pid $status\n";
      close $out or exit 1;
      exit 1 unless WIFSIGNALED($status) && WTERMSIG($status) == SIGKILL;
    ' "$T" "${pipe_command[@]}")
  fi
  "${pipe_command[@]}" >"$T/pipe" 2>&1 & PA=$!; bg_track "$PA"
  signal_status=none
  expected=7
  if [ "$mode" != early ]; then
    check "$mode command ready" wait_for 8 test -s "$T/child.pid"
    child=$(cat "$T/child.pid")
    if [ "$mode" = kill ]; then
      supervisor=$PA
      read -r PA <"$T/wrapper.pid" || { bad "missing wrapper pid"; exit 1; }
      bg_track "$PA"
      # Record any other children, even timers that closed their own pipes.
      helpers=$(/bin/ps -axo pid=,ppid= | awk -v w="$PA" -v c="$child" '$2==w && $1!=c { print $1 }')
      kill -KILL "$PA"; signal_status=$?; expected=137
    else
      kill -TERM "$PA"; signal_status=$?; expected=143
    fi
  fi
  check "$mode pipe reached EOF" wait_for 17 dead "$reader"
  reap "$reader"; reader_status=$?
  if [ "$mode" = kill ]; then
    reap "$supervisor" 2>"$T/wrapper.wait"; parent_status=$?
    wrapper_status=unconfirmed
    if read -r observed raw <"$T/wrapper.status" &&
       [ "$observed" = "$PA" ] && [ "$signal_status" = 0 ] &&
       [ "$parent_status" = 0 ] && [ "$raw" = 9 ]; then
      wrapper_status=$((128 + raw))
    else
      echo "wrapper pid=$PA observed=$observed raw=$raw supervisor=$parent_status" >&2
    fi
  else
    reap "$PA" 2>"$T/wrapper.wait"; wrapper_status=$?
  fi
  if [ "$wrapper_status" != "$expected" ]; then
    echo "pipe evidence mode=$mode signal=$signal_status reader=$reader_status wrapper=$wrapper_status expected=$expected" >&2
    cat "$T/wrapper.wait" >&2
  fi
  check "$mode wrapper status" [ "$wrapper_status" = "$expected" ]
  if [ "$mode" = kill ]; then
    for helper in $helpers; do check "timer exited with wrapper" wait_for 5 dead "$helper"; done
    check "past orphan deadline" wait_for 8 past "$(now)" 2.2
    check "no timeout signal after wrapper death" alive "$child"
    kill -KILL "$child" 2>/dev/null
  else
    check "$mode released lock" [ ! -e "$SUITE_SLOT_DIR/lock" ]
    if [ "$mode" != early ]; then check "$mode command gone" dead "$child"; fi
  fi
done

# bg_track, reap and cleanup signal the recorded process alone. Each case's `ps` comes from a directory
# of $T: `past` gives every pid an earlier start time, `blind` fails, and `real`, which is not there,
# leaves the host's own.
setup records
mkdir "$T/past" "$T/blind"
printf '%s\n' '#!/bin/sh' 'echo "Wed Jan  1 00:00:00 2020"' > "$T/past/ps"
printf '%s\n' '#!/bin/sh' 'exit 1' > "$T/blind/ps"
chmod +x "$T/past/ps" "$T/blind/ps"
# live: a child of this shell that ends by itself, so a case that goes wrong is bounded; sets LIVE.
live() { sleep 60 & LIVE=$!; }
# Give the sleeper a private parent. The shell encodes both SIGKILL and
# normal exit 137 as 137. Only the native wait status distinguishes them.
# Run the same cleanup functions with LIVE supplied by that parent.
killed() {
  local functions
  functions=$(declare -f started_at bg_track tracked cleanup clean_tracked clean_file) || return 1
  perl -MPOSIX=WNOHANG,WIFSIGNALED,WTERMSIG,SIGKILL -MTime::HiRes=clock_gettime,CLOCK_MONOTONIC -e '
    my ($functions, $dir, @args) = @ARGV;
    my $child = fork();
    die "fork: $!" unless defined $child;
    if (!$child) { exec "sleep", "60" or die "sleep: $!" }
    my $script = $functions . qq(\n) . q(
      T=$1; LIVE=$2; shift 2
      live() { :; }
      "$@"
    );
    my $cleanup = system("/bin/bash", "-c", $script, "records", $dir, $child, @args);
    my $end = clock_gettime(CLOCK_MONOTONIC) + 10;
    while (1) {
      my $pid = waitpid($child, WNOHANG);
      my $status = $?;
      die "wait unavailable for $child: $!" if $pid < 0;
      if ($pid == $child) {
        die "cleanup failed: $cleanup" if $cleanup;
        die "child $child raw status $status, expected SIGKILL"
          unless WIFSIGNALED($status) && WTERMSIG($status) == SIGKILL;
        exit 0;
      }
      if (clock_gettime(CLOCK_MONOTONIC) >= $end) {
        # Still our unreaped child. Teardown cannot make the check pass.
        kill "TERM", $child;
        die "child $child still running after 10s, no blocking wait attempted";
      }
      select undef, undef, undef, 0.05;
    }
  ' "$functions" "$T" "$@"
}
# SIGTERM ends a spared child. A prior SIGKILL shows in the status instead.
spared() { kill -TERM "$1" 2>/dev/null; wait "$1" 2>/dev/null; [ $? = 143 ]; }
# clean_tracked <ps at bg_track> <ps at cleanup>: a cleanup that knows only a new live process.
clean_tracked() {
  live
  ( BGPIDS=; ROOT=$T/root; PATH="$T/$1:$PATH" bg_track "$LIVE"; PATH="$T/$2:$PATH" cleanup )
}
# clean_file <ps at cleanup> [touch's options]: the same, known only from a child.pid file.
clean_file() {
  live; mkdir -p "$T/root/case"; echo "$LIVE" > "$T/root/case/child.pid"
  [ -z "$2" ] || touch "$2" "$3" "$T/root/case/child.pid"
  ( BGPIDS=; ROOT=$T/root; PATH="$T/$1:$PATH" cleanup )
}
check "records: cleanup ends a tracked process" killed clean_tracked real real
clean_tracked past real; check "records: cleanup spares a process that started after its pid was tracked" spared "$LIVE"
clean_tracked blind real; check "records: cleanup spares a tracked pid with no start time at bg_track" spared "$LIVE"
clean_tracked real blind; check "records: cleanup spares a tracked pid with no start time at cleanup" spared "$LIVE"
clean_tracked blind blind; check "records: cleanup spares a tracked pid with no start time at either" spared "$LIVE"
check "records: cleanup ends a process known only from child.pid" killed clean_file real
clean_file real -t 202001010000; check "records: cleanup spares a process that started after its child.pid was written" spared "$LIVE"
clean_file blind; check "records: cleanup spares a child.pid process with no start time at cleanup" spared "$LIVE"
(
  BGPIDS=; ROOT=$T/root; mkdir -p "$ROOT/case"
  live; bg_track "$LIVE"; echo "$LIVE" > "$ROOT/case/child.pid"
  kill -KILL "$LIVE"; wait "$LIVE" 2>/dev/null
  cleanup >"$T/out" 2>&1; touch "$T/cleaned"
)
check "records: cleanup prints nothing where every recorded process has ended" test -e "$T/cleaned" -a ! -s "$T/out"

# reap_live <ps at bg_track> <ps at the limit>: reap a live child of the shell that calls it, with no
# time to wait; $T/out gets what reap printed, then what became of the child.
reap_live() {
  (
    BGPIDS=; live; PATH="$T/$1:$PATH" bg_track "$LIVE"
    PATH="$T/$2:$PATH" reap "$LIVE" 0
    if [ $? = 137 ]; then echo killed; elif spared "$LIVE"; then echo spared; fi
  ) >"$T/out" 2>&1
}
reaped() { # reaped <what> <killed or spared>
  check "records: reap reports $1 at its limit" has "$T/out" "^FAIL - pid [0-9]* still running after 0s\$"
  check "records: $1 is $2 by reap" has "$T/out" "^$2\$"
}
reap_live real real; reaped "the tracked process" killed
reap_live past real; reaped "a process that started after its pid was tracked" spared
reap_live blind real; reaped "a child with no start time at bg_track" spared
reap_live real blind; reaped "a child with no start time at the limit" spared
reap_live blind blind; reaped "a child with no start time at either" spared

echo "# pass $PASS fail $FAIL"
[ "$FAIL" = 0 ]
