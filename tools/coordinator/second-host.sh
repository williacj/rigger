# ABOUTME: The checks on which second host a coordinator script reaches, sourced by bash as
# `. second-host.sh <script name>`. It reads RIGGER_SECOND_HOST, which lists hosts separated by
# spaces, into HOSTS, and refuses a value that is not a host. <script name> opens each refusal.
# shellcheck shell=bash

SCRIPT_NAME=$1
VARIABLE=RIGGER_SECOND_HOST
# refuse <what> <reason>: one stderr line, with what was refused shown printable and at most 120
# characters, so no caller-supplied byte can start a second line.
refuse() {
  local what=${1//[^[:print:]]/?}
  [ ${#what} -le 120 ] || what="${what:0:120}..."
  printf '%s: refused %s: %s\n' "$SCRIPT_NAME" "$what" "$2" >&2; exit 2
}

LISTED=${RIGGER_SECOND_HOST-}
# No accepted value starts with '-', in the user part either, so ssh reads it as the destination.
HOST_FORM='^([A-Za-z0-9._][A-Za-z0-9._-]*@)?[A-Za-z0-9][A-Za-z0-9.-]*$'
# Only a space separates two values, so a tab or newline is refused rather than read as one.
[[ $LISTED != *[[:cntrl:]]* ]] || refuse "$VARIABLE=$LISTED" "it holds a control character; spaces separate its hosts"
# Splits with no filename expansion, and no here-string, which bash would keep in a temporary file.
set -f
IFS=' '
HOSTS=($LISTED)
unset IFS
set +f
[ ${#HOSTS[@]} -gt 0 ] || refuse "$VARIABLE" "it is unset, empty or only spaces; it names the second hosts"
for listed in "${HOSTS[@]}"; do
  [[ $listed =~ $HOST_FORM ]] || refuse "$VARIABLE value $listed" "not a host name, or user@host"
done

# select_host [<value>]: sets HOST to the value --host was given, refused unless it is listed.
select_host() {
  [ $# -ge 1 ] || refuse "--host with no value" "--host takes one of the hosts $VARIABLE lists"
  HOST=
  for listed in "${HOSTS[@]}"; do [ "$listed" != "$1" ] || HOST=$1; done
  [ -n "$HOST" ] || refuse "--host $1" "not one of the hosts $VARIABLE lists"
}
