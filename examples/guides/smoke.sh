#!/usr/bin/env bash
# Run every guide's example against the published packages, the way each page says to.
# Needs Bun >= 1.4.3, Node.js >= 24.6 and cargo. CI runs it from .github/workflows/docs.yml.
set -euo pipefail
cd "$(dirname "$0")"
export TCG_CACHE_DIR="${TCG_CACHE_DIR:-$(mktemp -d)}"
NODE="node --disable-warning=ExperimentalWarning"
HERE="$(pwd)"
PIDS=()
trap 'kill "${PIDS[@]}" 2>/dev/null || true' EXIT

expect() { # expect <description> <needle> <haystack>
  if [[ "$3" != *"$2"* ]]; then echo "✗ $1: expected '$2' in: ${3:0:300}"; exit 1; fi
  echo "✓ $1"
}

wait_for() { for _ in $(seq 1 50); do curl -s -o /dev/null "$1" && return 0; sleep 0.2; done; echo "✗ no response from $1"; exit 1; }

(cd bun-server && bun install --frozen-lockfile >/dev/null)
PORT=3101 bun "$HERE/bun-server/server.ts" >/dev/null 2>&1 &
PIDS+=($!)
wait_for localhost:3101/health
expect "bun-server: get" "Ethan's Typhlosion" "$(curl -s localhost:3101/cards/sv10-34)"
expect "bun-server: 400" "400" "$(curl -s -o /dev/null -w '%{http_code}' 'localhost:3101/cards?limit=900')"
expect "bun-server: 404" "404" "$(curl -s -o /dev/null -w '%{http_code}' localhost:3101/cards/nope-999)"

(cd react-app && bun install --frozen-lockfile >/dev/null)
(cd react-app && PORT=3102 NODE_ENV=production exec bun server.ts >/dev/null 2>&1) &
PIDS+=($!)
wait_for localhost:3102/
expect "react-app: page" '<div id="root">' "$(curl -s localhost:3102/)"
expect "react-app: api" '"total":27' "$(curl -s 'localhost:3102/api/cards?name=typhlosion')"

(cd deck-manager && bun install --frozen-lockfile >/dev/null)
out=$(cd deck-manager && DECKS_DB="$TCG_CACHE_DIR/decks.db" bun deck.ts import Typhlosion typhlosion.txt)
expect "deck-manager: import" "Deck has 28 cards (must be 60)" "$out"
out=$(cd deck-manager && DECKS_DB="$TCG_CACHE_DIR/decks.db" bun deck.ts export Typhlosion)
expect "deck-manager: export" "3 Ethan's Typhlosion DRI 34" "$out"

(cd scripts && npm ci --no-audit --no-fund >/dev/null)
expect "scripts: checklist" '"34","Ethan'"'"'s Typhlosion"' "$(cd scripts && $NODE checklist.ts sv10 2>/dev/null)"
expect "scripts: diff" "+ me6 Delta Reign" "$(cd scripts && $NODE diff-releases.ts)"

(cd rust-server/worker && bun install --frozen-lockfile >/dev/null &&
  bun build --compile --bytecode --format=esm worker.ts --outfile tcg-worker >/dev/null)
out=$(echo '{"id":1,"method":"cards.get","params":["sv10-34"]}' | rust-server/worker/tcg-worker)
expect "rust-server: worker" '"name":"Ethan'"'"'s Typhlosion"' "$out"
(cd rust-server && cargo build -q)
TCG_WORKER="$HERE/rust-server/worker/tcg-worker" rust-server/target/debug/tcg-rust-server >/dev/null 2>&1 &
PIDS+=($!)
wait_for localhost:3000/cards/sv10-34
expect "rust-server: get" "Ethan's Typhlosion" "$(curl -s localhost:3000/cards/sv10-34)"
expect "rust-server: 400" "400" "$(curl -s -o /dev/null -w '%{http_code}' 'localhost:3000/cards?limit=900')"

echo "all guide examples pass"
