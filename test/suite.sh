#!/bin/sh
# ABOUTME: Runs the deterministic and host test tiers through `node --test` with a refusing,
# recording `gh` first on PATH, so no test that inherits the suite's PATH reaches the real forge,
# and a run in which any test called it fails. It does the same for `claude` and `codex`, so no
# test reaches a real agent session either.
#
# Placement and shape are the architect's ruling on #276
# (https://github.com/williacj/rigger/issues/276#issuecomment-5835306379). After its mode
# switches, arguments go to `node --test`, which alone decides what counts as a test (`D16` rule 1).
#
# The refusing `gh` records beside itself, in the directory its own path names, and not to a path
# passed in the environment. So a child whose environment was rebuilt around an inherited PATH
# still records. No path is written into its source, so no character a temporary directory's
# name can hold breaks its quoting. A test whose caller is handed a refusal can still pass, so the
# record is what fails the run.

set -u
unset NODE_TEST_CONTEXT

# These three lists implement the file placements in #816, Part 2. The last two shrink as
# their cards convert and split tests. An entry must name the file that still exists.
host_tests='
test/activities-host.test.mjs
test/build-test-matrix-host.test.mjs
test/call-events.test.mjs
test/card-workflow-host.test.mjs
test/check-host-declarations-host.test.mjs
test/claude-folder-live.test.mjs
test/codex-judge-shell.test.mjs
test/command-gate-hook.test.mjs
test/config-pin-readers.test.mjs
test/coordinator-launchers.test.mjs
test/coordinator-suite-slot.test.mjs
test/coordinator-sweep.test.mjs
test/demo.test.mjs
test/directory-census.test.mjs
test/dispatch-activities-host.test.mjs
test/dispatch.test.mjs
test/doctor-claude-live.test.mjs
test/doctor-temporal-host.test.mjs
test/escalation-directory-host.test.mjs
test/escalation-loop-host.test.mjs
test/escalation-once-host.test.mjs
test/event-sink.test.mjs
test/exit-cleanup.test.mjs
test/file-end-report-host.test.mjs
test/forge-runners.test.mjs
test/forge-spawn.test.mjs
test/gh-contract-host.test.mjs
test/guard-probe-kill.test.mjs
test/hold-close-verbs.test.mjs
test/host-contract.test.mjs
test/in-process-fixtures-host.test.mjs
test/init.test.mjs
test/judge-dispatch-host.test.mjs
test/judge-head-live.test.mjs
test/judge-leftovers.test.mjs
test/kill-recorded.test.mjs
test/launchd-host.test.mjs
test/listing-stand-in.test.mjs
test/loop-host.test.mjs
test/loop-pull-host.test.mjs
test/loop-world-host.test.mjs
test/maker-dispatch.test.mjs
test/merge-activity-host.test.mjs
test/mutation-receipt.test.mjs
test/never-stop.test.mjs
test/once-host.test.mjs
test/package.test.mjs
test/path-spelling.test.mjs
test/printable-closer-verbs.test.mjs
test/process-adapter.test.mjs
test/process-fixtures.test.mjs
test/process-table.test.mjs
test/proof-diff.test.mjs
test/provider-claude-installed-live.test.mjs
test/provider-claude-live.test.mjs
test/provider-claude-reach-live.test.mjs
test/provider-codex-host.test.mjs
test/provider-codex-live.test.mjs
test/provider-contract-live.test.mjs
test/push-hook.test.mjs
test/read-deadline.test.mjs
test/record-commit.test.mjs
test/release-workflow.test.mjs
test/restart-concurrency.test.mjs
test/restart-kill.test.mjs
test/run.test.mjs
test/stand-in-agent.test.mjs
test/step-restart-kill.test.mjs
test/suite-reaper.test.mjs
test/suite-record.test.mjs
test/suite-test-bound.test.mjs
test/suite-tiers.test.mjs
test/temporal-connection-host.test.mjs
test/temporal-dev-server-host.test.mjs
test/test-list-growth-host.test.mjs
test/verb-forge-kill.test.mjs
test/workflow-files.test.mjs
test/worktrees.test.mjs
'
awaiting_tests='
test/claude-folder-live.test.mjs
test/codex-judge-shell.test.mjs
test/command-gate-hook.test.mjs
test/demo.test.mjs
test/directory-census.test.mjs
test/dispatch.test.mjs
test/doctor-claude-live.test.mjs
test/event-sink.test.mjs
test/exit-cleanup.test.mjs
test/forge-runners.test.mjs
test/forge-spawn.test.mjs
test/guard-probe-kill.test.mjs
test/init.test.mjs
test/judge-head-live.test.mjs
test/kill-recorded.test.mjs
test/listing-stand-in.test.mjs
test/never-stop.test.mjs
test/package.test.mjs
test/process-fixtures.test.mjs
test/provider-claude-installed-live.test.mjs
test/provider-claude-live.test.mjs
test/provider-claude-reach-live.test.mjs
test/provider-codex-live.test.mjs
test/push-hook.test.mjs
test/record-commit.test.mjs
test/restart-concurrency.test.mjs
test/restart-kill.test.mjs
test/step-restart-kill.test.mjs
test/suite-reaper.test.mjs
test/suite-record.test.mjs
test/verb-forge-kill.test.mjs
test/workflow-files.test.mjs
test/worktrees.test.mjs
'
converting_tests='
test/absorption-check.test.mjs
test/attempt.test.mjs
test/budget-checks.test.mjs
test/build-test-matrix.test.mjs
test/claude-sweep-home.test.mjs
test/cli.test.mjs
test/command-gate.test.mjs
test/doctor.test.mjs
test/environment-retry.test.mjs
test/facts-pull.test.mjs
test/fake-gh.test.mjs
test/foreground-suite-settle.test.mjs
test/forge-board-sharing.test.mjs
test/forge-contract.test.mjs
test/forge-priority.test.mjs
test/forge-read.test.mjs
test/gate-check.test.mjs
test/git-environment.test.mjs
test/judge-directory.test.mjs
test/judge-head-cleanup.test.mjs
test/lane.test.mjs
test/mixed-judges.test.mjs
test/package-budget.test.mjs
test/plan.test.mjs
test/provider-contract.test.mjs
test/pull-outcomes.test.mjs
test/report.test.mjs
test/restart.test.mjs
test/retry.test.mjs
test/role-dispatch.test.mjs
test/scratch-teardown.test.mjs
test/self-hosting-check.test.mjs
test/setup-board.test.mjs
test/spec-style-lint.test.mjs
test/stand-in-warming.test.mjs
test/step-run.test.mjs
test/temporary-directory.test.mjs
test/verb-facts.test.mjs
test/verbs-judges.test.mjs
test/verbs-provision.test.mjs
test/verdict-forge.test.mjs
test/verdict-input.test.mjs
test/verdict-surface.test.mjs
test/verdict-terminal.test.mjs
test/verdict-world.test.mjs
test/verdict.test.mjs
test/workspace.test.mjs
test/worktree-root-inside.test.mjs
'

validate_list() {
  list_name=$1
  shift
  for entry do
    if [ ! -f "$entry" ]; then
      printf '%s\n' "npm test: $list_name list names missing $entry" >&2
      exit 1
    fi
  done
}
validate_list host $host_tests
validate_list awaiting $awaiting_tests
validate_list converting $converting_tests
if [ "${1-}" = --list ]; then
  case ${2-} in
    host) set -- $host_tests ;;
    awaiting) set -- $awaiting_tests ;;
    converting) set -- $converting_tests ;;
    *) printf '%s\n' 'usage: sh test/suite.sh --list host|awaiting|converting' >&2; exit 2 ;;
  esac
  printf '%s\n' "$@"
  exit 0
fi

suite_mode=deterministic
node_flags=
if [ "${1-}" = --host ]; then
  suite_mode=host
  # One Temporal dev server serves the whole host run; each file takes Namespaces of its own on it.
  node_flags='--test-concurrency=1 --test-global-setup=test/temporal-dev-server.mjs'
  shift
fi

# The deterministic tier's per-test bound (#1615): node fails a test or hook that declares no
# timeout of its own once it has run this long, and the guard names it.
# The value is at least three times an upper bound on the longest such test or hook, measured in
# three full `npm test` runs at 778213ee from node's reported durations: the longest passing
# top-level test or suite, whatever timeout it declares, and the largest time a file spends outside
# its top-level tests and suites. The largest of those figures was 135260 ms, for
# test/gate-check.test.mjs:497 in the third run (#1615 records all three runs).
suite_test_bound=406000
if [ "$suite_mode" = deterministic ]; then
  node_flags=--test-timeout=$suite_test_bound
  RIGGER_SUITE_TEST_BOUND=$suite_test_bound
  export RIGGER_SUITE_TEST_BOUND
fi
if [ "$suite_mode" = host ]; then
  major=$(node -p 'process.versions.node.split(".")[0]') || exit 1
  if [ "${GITHUB_ACTIONS-}" = true ] && [ -n "${ImageOS-}" ] && [ -n "${ImageVersion-}" ]; then
    RIGGER_SUITE_HOST_KEY="${ImageOS}-${ImageVersion}-${RUNNER_ARCH}-node$major"
  else
    # Local keys describe the metadata returned by this host's tools.
    read_host_metadata() {
      host_metadata_value=$("$@") && [ -n "$host_metadata_value" ] || {
        printf 'npm test: could not read host metadata with %s\n' "$*" >&2
        return 1
      }
      printf '%s' "$host_metadata_value"
    }
    host_os=$(read_host_metadata uname -s) || exit 1
    case "$host_os" in
      Darwin) host_name=macos; host_release=$(read_host_metadata sw_vers -productVersion) || exit 1 ;;
      Linux) host_name=linux; host_release=$(read_host_metadata uname -r) || exit 1 ;;
      *) printf 'npm test: unsupported local host %s\n' "$host_os" >&2; exit 1 ;;
    esac
    host_architecture=$(read_host_metadata uname -m) || exit 1
    RIGGER_SUITE_HOST_KEY="$host_name-$host_release-$host_architecture-node$major"
  fi
  export RIGGER_SUITE_HOST_KEY
fi
RIGGER_SUITE_MODE=$suite_mode
RIGGER_SUITE_HOST_FILES=$host_tests
RIGGER_SUITE_AWAITING_FILES=$awaiting_tests
RIGGER_SUITE_CONVERTING_FILES=$converting_tests
export RIGGER_SUITE_MODE RIGGER_SUITE_HOST_FILES RIGGER_SUITE_AWAITING_FILES RIGGER_SUITE_CONVERTING_FILES


# Use a subshell at each call so the suite keeps its working directory.
physical_directory() {
  case $1 in
    /*) ;;
    *) set -- "./$1" ;;
  esac
  # The macOS shell builtin can retain the caller’s case on APFS.
  CDPATH= cd -P "$1" && /bin/pwd -P
}

# Keep Mac control originals beside, not inside, the suite's disposable TMPDIR.
suite_caller_tmpdir=$(physical_directory "${TMPDIR:-/tmp}") || exit 1
suite_auto_evidence_root=
cleanup_auto_evidence_root() {
  if [ -n "$suite_auto_evidence_root" ]; then
    rmdir "$suite_auto_evidence_root" 2>/dev/null || :
  fi
}
trap cleanup_auto_evidence_root EXIT
if [ "${C615_EVIDENCE_ROOT+x}" != x ]; then
  C615_EVIDENCE_ROOT=$(mktemp -d "$suite_caller_tmpdir/c615-suite-evidence.XXXXXX") || exit 1
  suite_auto_evidence_root=$C615_EVIDENCE_ROOT
  chmod 700 "$suite_auto_evidence_root" || exit 1
  export C615_EVIDENCE_ROOT
fi

run=$(mktemp -d "$suite_caller_tmpdir/rigger-suite.XXXXXX") || exit 1
run=$(physical_directory "$run") || exit 1
TMPDIR=$run
export TMPDIR
RIGGER_SUITE_TIMER_REFUSALS="$run/timer-refusals"
: > "$RIGGER_SUITE_TIMER_REFUSALS" || exit 1
export RIGGER_SUITE_TIMER_REFUSALS
# Where test/suite-guard.cjs keeps a marker for each test file still reporting, and names each
# file whose process exited 0 while it held one (#1762). Both are this run's alone.
RIGGER_SUITE_UNFINISHED="$run/unfinished"
mkdir "$RIGGER_SUITE_UNFINISHED" || exit 1
RIGGER_SUITE_EARLY_ENDS="$run/early-ends"
: > "$RIGGER_SUITE_EARLY_ENDS" || exit 1
export RIGGER_SUITE_UNFINISHED RIGGER_SUITE_EARLY_ENDS
allowed="$run/allowed"
mkdir "$allowed" || exit 1
ln -s /usr/bin/git "$allowed/git" || exit 1
ln -s /usr/bin/tar "$allowed/tar" || exit 1
RIGGER_SUITE_ALLOWED_PATH=$allowed
export RIGGER_SUITE_ALLOWED_PATH
if [ "${CLAUDE_CONFIG_DIR+x}" = x ]; then
  printf '%s' "$CLAUDE_CONFIG_DIR" > "$run/owner-claude-config-dir" || exit 1
fi
CLAUDE_CONFIG_DIR="$run/claude-home"
mkdir "$CLAUDE_CONFIG_DIR" || exit 1
: > "$run/unsafe-claude-homes"
export CLAUDE_CONFIG_DIR
dir="$run/rigger-refusing-gh"
mkdir "$dir" || exit 1
trap 'rm -rf "$run"' EXIT
trap 'rm -rf "$run"; cleanup_auto_evidence_root' EXIT

# PATH holds this directory as one entry, so it is named absolutely: a relative entry finds
# nothing from a child working elsewhere. PATH splits its entries at `:`, so a name holding one
# would be no entry at all, and the run stops before any test does.
dir=$(cd "$dir" && pwd -P) || exit 1
case $dir in
  *:*)
    printf '%s\n' "npm test: the temporary directory $dir holds a ':', so PATH cannot name it and no test would meet the refusing gh (#276). Set TMPDIR to a directory without one." >&2
    exit 1
    ;;
esac
record="$dir/calls"
: > "$record"

# A refusing, recording `claude` and `codex`, as `gh` has (engineer 6 on #467), in a directory of
# their own inside this one, so the trap above removes it and the check above has named its path.
# It is not `gh`'s directory, so a test that takes it off PATH to ask the installed `claude`
# whether it is signed in is still refused by `gh`. Each records its own name before its
# arguments, in the one record beside them.
agents="$dir/agents"
mkdir "$agents" || exit 1
: > "$agents/calls"
for cli in claude codex; do
  cat > "$agents/$cli" <<'REFUSING'
#!/bin/sh
printf '%s %s\n' "${0##*/}" "$*" >> "${0%/*}/calls"
printf '%s\n' "${0##*/}: refused under npm test, which starts no real agent session: ${0##*/} $*" >&2
exit 1
REFUSING
  chmod 755 "$agents/$cli"
done

# `$0` is the path the refusing `gh` was run by, which is its path in this directory wherever
# PATH found it. `${0%/*}` names the directory without a `dirname`, which a narrow PATH may lack.
cat > "$dir/gh" <<'REFUSING'
#!/bin/sh
printf '%s\n' "$*" >> "${0%/*}/calls"
printf '%s\n' "gh: refused under npm test, which reaches no real forge (#276): gh $*" >&2
exit 1
REFUSING
chmod 755 "$dir/gh"

# A loaded-job read sees the documented not-loaded status, never the owner's launchd job.
cat > "$dir/launchctl" <<'LAUNCHCTL'
#!/bin/sh
# ABOUTME: Answers the suite's loaded-job reads and refuses host mutations.
if [ "${1-}" = print ]; then exit 113; fi
printf '%s\n' "launchctl: refused under npm test: launchctl $*" >&2
exit 1
LAUNCHCTL
chmod 755 "$dir/launchctl"

# The directory holding the refusing `gh`, for the `D16` probe in test/forge-runners.test.mjs
# alone: it asks the installed `gh` a question that reaches only its own local proxy.
RIGGER_REFUSING_GH_DIR=$dir
export RIGGER_REFUSING_GH_DIR

# The live gh opt-in (`D29` rule 12.3). A run that sets RIGGER_LIVE_GH=1 is given, in
# RIGGER_LIVE_GH_DIR, the directory of the gh its own PATH finds, for test/gh-contract-host.test.mjs
# alone, which reads the forge read-only through it. Every other test still meets the refusing gh
# first, and test/gh-contract.test.mjs fails naming any other test file that reads that directory.
unset RIGGER_LIVE_GH_DIR
if [ "${RIGGER_LIVE_GH-}" = 1 ]; then
  live_gh=$(command -v gh) || {
    printf '%s\n' 'npm test: RIGGER_LIVE_GH=1 opts in for gh, and no gh is on PATH' >&2
    exit 1
  }
  RIGGER_LIVE_GH_DIR=$(cd "${live_gh%/*}" && pwd -P) || exit 1
  export RIGGER_LIVE_GH_DIR
fi
# The opt-in is this run's alone: a suite a test starts does not opt in by inheriting it.
unset RIGGER_LIVE_GH

# The directory holding the refusing `claude` and `codex`, for the tests that ask the installed
# `claude` whether it is signed in, which starts no session, and for the gated live runs.
RIGGER_REFUSING_AGENT_DIR=$agents
export RIGGER_REFUSING_AGENT_DIR
PATH="$agents:$PATH"

mkfifo "$run/ended" || exit 1
: > "$run/runner.cjs"
# A test-side observation of every real L1 listing. The runner path fixes its own record path,
# so a child that rebuilds its environment cannot redirect the record away from this suite.
cat >> "$run/runner.cjs" <<'AUDIT'
// ABOUTME: Records a CLI-folder listing outside the suite's disposable home.
const fs = require('node:fs');
const path = require('node:path');
const { syncBuiltinESMExports } = require('node:module');
const lstat = fs.lstatSync;
const root = __dirname;
const gated = process.env.RIGGER_LIVE_CLAUDE === '1'
  && process.argv.some((arg) => /(?:^|\/)test\/[^/]+-live\.test\.mjs$/.test(arg));
fs.lstatSync = function auditedLstat(at, ...options) {
  if (!gated && typeof at === 'string' && at.includes(`${path.sep}projects${path.sep}`)
      && new Error().stack.includes('listCliFolder')) {
    const home = at.slice(0, at.lastIndexOf(`${path.sep}projects${path.sep}`));
    let real;
    try { real = fs.realpathSync.native(home); } catch { real = path.resolve(home); }
    const relative = path.relative(root, real);
    if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      fs.appendFileSync(path.join(root, 'unsafe-claude-homes'), `${real}\n`);
      const refusal = new Error(`test suite refused the CLI home ${real} outside its temporary directory`);
      refusal.code = 'EACCES';
      throw refusal;
    }
  }
  return lstat.call(this, at, ...options);
};
syncBuiltinESMExports();
AUDIT
cat >> "$run/runner.cjs" <<'GUARD'
require(require('node:path').resolve('test/suite-guard.cjs')).registerHostHooks(require('node:test'));
GUARD
# Kept beside the run, as C615's evidence is, so the traces of a run that fails, however it
# ends, outlive the run's TMPDIR.
suite_trace_root=$(mktemp -d "$suite_caller_tmpdir/rigger-suite-trace.XXXXXX") || exit 1
RIGGER_SUITE_TRACE_ROOT=$suite_trace_root
export RIGGER_SUITE_TRACE_ROOT
/usr/bin/perl -e 'setpgrp(0, 0); die "reaper group: $!" if getpgrp != $$; exec @ARGV or die "reaper exec: $!"' node test/suite-reaper "$run" "$run/ended" 3>&- &
reaper=$!
exec 3> "$run/ended"
finish() {
  result=$?
  trap - EXIT
  exec 3>&-
  wait "$reaper" || result=1
  if [ "$result" -ne 0 ] && [ -n "$(ls -A "$suite_trace_root")" ]; then
    printf '%s\n' "npm test: the run failed; its test traces are kept at $suite_trace_root" >&2
  else
    rm -rf "$suite_trace_root"
  fi
  cleanup_auto_evidence_root
  exit "$result"
}
trap finish EXIT
# Unless the caller names reporters of its own, the run reports with node's default, spec, and
# names on stderr how each failed file's process ended and which traced test was running (#1675).
# The reporter is found beside the real test/suite-guard.cjs, which a fixture tree may link to.
case " $* " in
  *' --test-reporter'*) ;;
  *)
    guard=test/suite-guard.cjs
    [ -f "$guard" ] || { echo "cannot resolve $guard" >&2; exit 1; }
    if [ -L "$guard" ]; then
      guard=$(/usr/bin/perl -MCwd=abs_path -e 'print abs_path(shift) // die "guard: $!"' "$guard") || exit 1
    fi
    reporter_dir=$(physical_directory "${guard%/*}") || exit 1
    file_end_report=$reporter_dir/file-end-report.mjs
    set -- --test-reporter=spec --test-reporter-destination=stdout \
      "--test-reporter=$file_end_report" --test-reporter-destination=stderr "$@"
    ;;
esac
PATH="$dir:$PATH" node --require "$run/runner.cjs" --test $node_flags "$@" 3>&- &
runner=$!
trap 'kill -TERM "$runner" 2>/dev/null || :; exit 143' TERM
trap 'kill -INT "$runner" 2>/dev/null || :; exit 130' INT
wait "$runner"
status=$?

if [ -s "$agents/calls" ]; then
  printf '%s\n' "npm test: these tests called an agent CLI with no stand-in of their own, and the suite refused each:" >&2
  while IFS= read -r call; do
    printf '  %s\n' "$call" >&2
  done < "$agents/calls"
  status=1
fi

if [ -s "$run/unsafe-claude-homes" ]; then
  printf '%s\n' 'npm test: these dispatches named a Claude home outside the suite temporary directory:' >&2
  cat "$run/unsafe-claude-homes" >&2
  status=1
fi

if [ -s "$RIGGER_SUITE_TIMER_REFUSALS" ]; then
  printf '%s\n' 'npm test: these deterministic tests refused timer arms:' >&2
  cat "$RIGGER_SUITE_TIMER_REFUSALS" >&2
  status=1
fi

if [ -s "$RIGGER_SUITE_EARLY_ENDS" ]; then
  while IFS= read -r early; do
    printf '%s\n' "npm test: $early: its process ended before all its tests had reported" >&2
  done < "$RIGGER_SUITE_EARLY_ENDS"
  status=1
fi

if [ -s "$record" ]; then
  printf '%s\n' "npm test: these tests called gh with no stand-in of their own, and the suite refused each (#276):" >&2
  while IFS= read -r call; do
    printf '  gh %s\n' "$call" >&2
  done < "$record"
  exit 1
fi
exit $status
