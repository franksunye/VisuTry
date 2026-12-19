#!/usr/bin/env bash
# Clean, disposable Linux checkout only. Never use the developer's database.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ -z "${VERCEL:-}${VERCEL_ENV:-}" && "${APP_ENV:-local}" == local ]] || { echo 'Local only' >&2; exit 1; }
for file in .env .env.local .env.development .env.development.local prisma/.env; do
  [[ ! -e "$file" ]] || { echo "Refusing $file" >&2; exit 1; }
done
node - <<'JS'
for (const key of ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'DIRECT_URL']) {
  if (process.env[key] && !['localhost','127.0.0.1','[::1]'].includes(new URL(process.env[key]).hostname))
    throw Error('Refusing non-local datasource: ' + key)
}
JS
bin="${PG_BIN:-$(pg_config --bindir 2>/dev/null || true)}"
if [[ -z "${PG_BIN:-}" && ! -x "$bin/initdb" ]]; then
  # Hosted Ubuntu may have a newer libpq client than the installed server.
  for candidate in /usr/lib/postgresql/*/bin; do
    if [[ -x "$candidate/initdb" ]]; then bin="$candidate"; fi
  done
fi
[[ -x "$bin/initdb" && -x "$bin/pg_ctl" ]] || { echo 'Provide PostgreSQL server binaries in PG_BIN.' >&2; exit 1; }
# Drop ambient provider keys, proxy settings and app configuration.
exec env -i HOME="$HOME" PATH="$PATH" PG_BIN="$bin" PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}" \
  bash -s <<'ISOLATED'
set -euo pipefail
node - <<'PORTS'
const net = require('node:net')
for (const port of [3003, 3998, 55467]) {
  const probe = net.createServer()
  probe.listen(port, '127.0.0.1', () => probe.close())
}
PORTS
work=$(mktemp -d)
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  if [[ -f "$work/db/postmaster.pid" ]]; then
    "$PG_BIN/pg_ctl" -D "$work/db" -m fast -w stop || return 1
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
export APP_ENV=local NEXT_TELEMETRY_DISABLED=1 NEXTAUTH_URL=http://127.0.0.1:3003
export NEXT_PUBLIC_SITE_URL="$NEXTAUTH_URL" AUTH0_ISSUER_BASE_URL=http://127.0.0.1:3998
export AUTH0_ID=localqa AUTH0_SECRET=local-only STRIPE_MERCHANT_BILLING_MODE=test
export VISUTRY_LOCAL_DEMO_PROVIDER_MODE=blocked STRIPE_SECRET_KEY=sk_test_ci_placeholder
NEXTAUTH_SECRET=$(node -p "require('crypto').randomBytes(32).toString('hex')")
export NEXTAUTH_SECRET
export DATABASE_URL=postgresql://ci@127.0.0.1:55467/postgres
export DATABASE_URL_UNPOOLED="$DATABASE_URL" DIRECT_URL="$DATABASE_URL"
export VISUTRY_DATABASE_IDENTITY=local:127.0.0.1:55467/postgres
"$PG_BIN/initdb" -D "$work/db" -U ci -A trust --no-locale -E UTF8 >/dev/null
"$PG_BIN/pg_ctl" -D "$work/db" -l "$work/postgres.log" -o "-k '' -h 127.0.0.1 -p 55467" -w start
node_modules/.bin/prisma generate
node_modules/.bin/prisma migrate deploy
node --import tsx scripts/db-environment.ts register
node --import tsx scripts/db-environment.ts status
node_modules/.bin/next dev --hostname 127.0.0.1 --port 3003 >"$work/next.log" 2>&1 &
pid=$!
for i in {1..60}; do
  kill -0 "$pid"
  if curl -fsS --max-time 30 "$NEXTAUTH_URL/en/business" >/dev/null 2>&1; then
    kill -0 "$pid"
    timeout 300 node scripts/container-e2e/merchant-oidc.cjs
    exit 0
  fi
  sleep 1
done
echo "Next.js failed to start" >&2
exit 1
ISOLATED
