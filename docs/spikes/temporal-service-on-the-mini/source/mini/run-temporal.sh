#!/bin/bash
# ABOUTME: The Service's start script: waits for PostgreSQL, then runs the active Temporal Server version.
D="$(cd "$(dirname "$0")/.." && pwd)"
export TZ=UTC TMPDIR=$D/tmp
for i in $(seq 1 120); do $D/pg/bin/pg_isready -q -h 127.0.0.1 -p 15432 && break; sleep 1; done
echo "$($D/bin/utcnow) run-temporal.sh postgres ready after ${i} tries; exec $(readlink $D/temporal/current)/temporal-server"
exec $D/temporal/current/temporal-server --config-file $D/temporal/config.yaml --allow-no-auth start
