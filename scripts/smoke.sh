#!/usr/bin/env bash
# HTTP smoke test. Usage: scripts/smoke.sh <base-url>
# Fails unless every path returns HTTP 200.
set -euo pipefail
base="${1:?usage: smoke.sh <base-url>}"
base="${base%/}"
paths=(/ /about /services /contact /robots.txt /favicon.ico)
fail=0
for p in "${paths[@]}"; do
	code="$(curl -sS -o /dev/null -w '%{http_code}' --retry 5 --retry-connrefused --retry-delay 2 "$base$p" || echo 000)"
	echo "$code $base$p"
	[[ "$code" == 200 ]] || fail=1
done
exit "$fail"
