# ABOUTME: What `docs/demo.tape` sources before it records, from the checkout root: builds the
# demo world (`test/demo-world.mjs`) and leaves this shell in its consumer repository, with the
# world's bin directory as the whole PATH. Sourced rather than run, because a PATH and a working
# directory reach only the shell that sets them. `rigger once` claims through a Temporal dev
# server: the one `RIGGER_TEMPORAL_DEV_SERVER` names where the host tier started one, or one this
# shell starts in the background from the `temporal` CLI on PATH, in a Namespace of the world's own.

world=$(mktemp -d "${TMPDIR:-/tmp}/rigger-demo.XXXXXX") || return 1
address=${RIGGER_TEMPORAL_DEV_SERVER-}
if [ -z "$address" ]; then
  port=$(node -e 'const s = require("node:net").createServer().listen(0, "127.0.0.1", () => { console.log(s.address().port); s.close(); });') || return 1
  address="127.0.0.1:$port"
  temporal server start-dev --ip 127.0.0.1 --port "$port" --headless --log-level error >/dev/null 2>&1 &
  # Its pid, so whoever records by hand can end the server it started once the recording ends.
  echo "$!" > "$world/dev-server.pid"
fi
# The world's Namespace is named for its directory, and holds the search attribute each claim's run sets.
namespace=$(printf 'rigger-demo-%s' "${world##*.}" | tr 'A-Z' 'a-z')
tries=0
until temporal operator namespace describe --namespace default --address "$address" >/dev/null 2>&1; do
  tries=$((tries + 1))
  [ "$tries" -le 60 ] || { echo "the Temporal dev server at $address did not answer" >&2; return 1; }
  sleep 1
done
temporal operator namespace create --namespace "$namespace" --address "$address" >/dev/null || return 1
tries=0
until temporal operator search-attribute create --name RiggerStep --type Keyword --namespace "$namespace" --address "$address" >/dev/null 2>&1; do
  tries=$((tries + 1))
  [ "$tries" -le 60 ] || { echo "the Namespace $namespace at $address took no search attribute" >&2; return 1; }
  sleep 1
done
node --input-type=module -e '
  const { demoWorld } = await import("./test/demo-world.mjs");
  demoWorld(process.cwd(), process.argv[1], { address: process.argv[2], namespace: process.argv[3], tls: false });
' -- "$world" "$address" "$namespace" || return 1
PATH="$world/bin"
cd "$world/target" || return 1
