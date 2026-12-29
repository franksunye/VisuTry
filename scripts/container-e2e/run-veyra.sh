#!/usr/bin/env bash
# Run as a non-root user in a disposable loopback-only Linux namespace.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ "$(uname -s)" == Linux && "$EUID" != 0 && -z "${VERCEL:-}${VERCEL_ENV:-}" &&
   "${APP_ENV:-local}" == local && "${NODE_ENV:-}" != production ]] || { echo 'Local Linux runner only.' >&2; exit 1; }
for file in .env .env.local .env.{development,test}{,.local} prisma/.env; do
  [[ ! -e "$file" ]] || { echo "Refusing $file" >&2; exit 1; }
done
node - <<'CHECK'
for (const key of ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'DIRECT_URL']) {
  if (process.env[key] && !['localhost','127.0.0.1','[::1]'].includes(new URL(process.env[key]).hostname))
    throw Error('Refusing non-local datasource: ' + key)
}
if (Object.keys(require('node:os').networkInterfaces()).join() !== 'lo') throw Error('Loopback namespace required')
for (const port of [3002, 55467]) {
  const probe = require('node:net').createServer()
  probe.listen(port, '127.0.0.1', () => probe.close())
}
CHECK
bin="${PG_BIN:-$(pg_config --bindir 2>/dev/null || true)}"
if [[ -z "${PG_BIN:-}" && ! -x "$bin/initdb" ]]; then
  for candidate in /usr/lib/postgresql/*/bin; do
    if [[ -x "$candidate/initdb" ]]; then bin="$candidate"; fi
  done
fi
[[ -x "$bin/initdb" && -x "$bin/pg_ctl" ]] || { echo 'PostgreSQL server required.' >&2; exit 1; }

exec env -i HOME="$HOME" PATH="$PATH" PG_BIN="$bin" PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}" \
  bash -s <<'ISOLATED'
set -euo pipefail
work=$(mktemp -d)
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  if [[ -f "$work/db/postmaster.pid" ]]; then
    "$PG_BIN/pg_ctl" -D "$work/db" -m fast -w stop
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
export APP_ENV=local ENABLE_MOCKS=true TEST_MODE=true NEXT_TELEMETRY_DISABLED=1
export NEXTAUTH_URL=http://127.0.0.1:3002 NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3002
export NEXT_PUBLIC_MEDIAPIPE_WASM_BASE_URL="$NEXTAUTH_URL/mediapipe/wasm"
export NEXT_PUBLIC_MEDIAPIPE_MODEL_URL="$NEXTAUTH_URL/mediapipe/models/face_landmarker.task"
export STRIPE_MERCHANT_BILLING_MODE=test STRIPE_SECRET_KEY=sk_test_ci_placeholder
export VISUTRY_LOCAL_DEMO_RUNTIME=1 VISUTRY_LOCAL_DEMO_PORT=3002
export VISUTRY_LOCAL_DEMO_PROVIDER_MODE=blocked VISUTRY_LOCAL_DEMO_EXECUTION_MODE=PREPARED_DEMO
export VISUTRY_LOCAL_DEMO_ISOLATED_DATABASE=1 VISUTRY_LOCAL_DEMO_PREPARED_E2E=1
export VEYRA_LOCAL_INTENT_FIXTURE=1
NEXTAUTH_SECRET=$(node -p "require('node:crypto').randomBytes(32).toString('hex')")
export NEXTAUTH_SECRET
export DATABASE_URL=postgresql://ci@127.0.0.1:55467/visutry_demo_e2e_veyra
export DATABASE_URL_UNPOOLED="$DATABASE_URL" DIRECT_URL="$DATABASE_URL"
export VISUTRY_DATABASE_IDENTITY=local:127.0.0.1:55467/visutry_demo_e2e_veyra
"$PG_BIN/initdb" -D "$work/db" -U ci -A trust --no-locale -E UTF8 >/dev/null
"$PG_BIN/pg_ctl" -D "$work/db" -l "$work/postgres.log" -o "-k '' -h 127.0.0.1 -p 55467" -w start
"$PG_BIN/createdb" -h 127.0.0.1 -p 55467 -U ci visutry_demo_e2e_veyra
node_modules/.bin/prisma migrate deploy
node --import tsx scripts/db-environment.ts register
node --import tsx scripts/db-environment.ts status
node --import tsx scripts/seed-local-qa.ts >"$work/identities.log"
node --import tsx scripts/seed-local-demo.ts >"$work/store.log"
node_modules/.bin/next dev --hostname 127.0.0.1 --port 3002 >"$work/next.log" 2>&1 &
pid=$!
for i in {1..60}; do
  kill -0 "$pid"
  if curl -fsS --max-time 45 "$NEXTAUTH_URL/en/store/visutry-demo-optical" >/dev/null 2>&1; then
    kill -0 "$pid"
    timeout 360 node scripts/container-e2e/veyra.cjs
    node --import tsx scripts/verify-local-demo-prepared-results.ts >"$work/provenance.log"
    echo 'PASS prepared Demo provenance and provider telemetry audit'
    exit 0
  fi
  sleep 1
done
echo "Demo Store failed to start" >&2
exit 1
ISOLATED
