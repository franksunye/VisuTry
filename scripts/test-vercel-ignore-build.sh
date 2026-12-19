#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUILD_SCRIPT="$SCRIPT_DIR/vercel-ignore-build.sh"
node -e '
const config = require(process.argv[1])
if (config.ignoreCommand !== "bash scripts/vercel-ignore-build.sh") {
  throw Error("Vercel must run the repository build guard")
}' "$SCRIPT_DIR/../vercel.json"
TEST_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEST_ROOT"' EXIT

git -C "$TEST_ROOT" init -q
git -C "$TEST_ROOT" config user.email test@example.invalid
git -C "$TEST_ROOT" config user.name "Vercel Ignore Build Test"
printf '%s\n' baseline > "$TEST_ROOT/README.md"
git -C "$TEST_ROOT" add README.md
git -C "$TEST_ROOT" commit -q -m baseline

printf '%s\n' runtime > "$TEST_ROOT/src.ts"
git -C "$TEST_ROOT" add src.ts
git -C "$TEST_ROOT" commit -q -m runtime

expect_exit() {
  local env_name="$1" expected="$2" actual=0
  (cd "$TEST_ROOT" && VERCEL_ENV="$env_name" bash "$BUILD_SCRIPT" >/dev/null) || actual=$?
  [[ "$actual" == "$expected" ]] || {
    echo "Unexpected build decision for ${env_name:-unset}: $actual, expected $expected" >&2
    exit 1
  }
}
for env_name in preview development staging ''; do
  expect_exit "$env_name" 0
done
expect_exit production 1

mkdir -p "$TEST_ROOT/docs"
printf '%s\n' docs > "$TEST_ROOT/docs/audit.md"
git -C "$TEST_ROOT" add docs/audit.md
git -C "$TEST_ROOT" commit -q -m docs

expect_exit production 0
expect_exit preview 0

echo "vercel-ignore-build: PASS"
