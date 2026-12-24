#!/bin/sh
# Every scenario with several gust seeds, each in its own process, at most four side by side
# usage: test/all.sh [boat] ["ids"] ["seeds"]
cd "$(dirname "$0")/.." || exit 1
N=4
for t in ${3:-20 137 301 512}; do for i in ${2:-first finger backout blownoff gap sternto anchor raft ferry pinned lunch buoy dead daysail cans coasthop bora alaya}; do echo "$i $t"; done; done | nice -n 15 xargs -P "$N" -L1 sh -c 'node test/pilot.mjs "$1" "$0" - "$2"' "${1:-pi702}" | grep -E '^(DONE|FAIL)' | sort
