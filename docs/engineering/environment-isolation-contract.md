# VisuTry Environment Isolation Contract

**Status:** Active source of truth
**Last reviewed:** 2026-12-19
**Owner:** Engineering
**Scope:** Local development, Vercel Preview, Production, database identity, payment mode, and QA data ownership.

This document defines the long-lived operating contract for the three VisuTry
environments. It is the operational companion to the environment guards and
build scripts in the repository. It contains no credentials or secret values.

## 1. Environment contract

| Environment | Application owner | Required identity | Database | Stripe mode | QA policy |
| --- | --- | --- | --- | --- | --- |
| Local | Local Next.js process | `APP_ENV=local` | Repository-local PostgreSQL at `.local/postgres` (`127.0.0.1:5433`, `visutry_local`) | Test/development only | Local seed data only; reset is allowed inside the repository-local cluster |
| Isolated acceptance | Disposable runner and local Next.js | `APP_ENV=local` with verified LOCAL marker | Dedicated loopback PostgreSQL for stateful tests | Mock | Synthetic TEST identities only |
| Preview (inactive) | No builds or shared QA | `VERCEL_ENV=preview`, `APP_ENV=preview` | Persistent Neon Preview branch, checked by a non-secret database marker | Stripe TEST | Retired fixtures only. No new QA runs. |
| Production | Vercel Production deployment | `VERCEL_ENV=production`, `APP_ENV=production` | Production Neon database | Stripe LIVE | No Preview harness, no direct QA mutation |

The application environment must be explicit. `requireExplicitAppEnvironment()`
rejects a missing or invalid `APP_ENV`; database-bound operations verify the
environment marker before a bounded mutation.

## 2. Ownership and configuration

### Local

Local database operations are provided by the repository scripts. The
canonical application configuration is `.env.local`; `.env` is not required
for the Local Merchant Lab:

```bash
npm run db:local:up
npm run db:local:migrate
npm run db:local:seed
npm run db:local:status
npm run db:local:down
npm run merchant:local:preflight
npm run merchant:local:bootstrap
npm run merchant:local:dev
```

`npm run db:local:reset` is destructive only to the repository-local
`.local/postgres` cluster. The script refuses known Neon endpoints and keeps
the local data identity separate from Preview and Production.

Do not point Local `DATABASE_URL` at Neon. Copy `.env.local.example` to
`.env.local` and use the Local connection and identity, for example:

```text
APP_ENV=local
VISUTRY_DATABASE_IDENTITY=local:127.0.0.1:5433/visutry_local
DATABASE_URL=postgresql://visutry_local@127.0.0.1:5433/visutry_local
DATABASE_URL_UNPOOLED=postgresql://visutry_local@127.0.0.1:5433/visutry_local
```

`npm run merchant:local:dev` starts the fixed Local Merchant Lab at
`http://127.0.0.1:3001`; it sets `APP_ENV=local`, enables the guarded mock
provider, and never falls back to a remote database. The `db:local:*` scripts
supply the local connection for their own migration, seed, and status
operations. Use `npx prisma` directly only when the command is deliberately
scoped to the local connection.

Local QA identities are deterministic and disposable:

| Identity | Purpose |
| --- | --- |
| `Clean Merchant` | `LOCAL-MERCHANT-CLEAN`, no Merchant workspace |
| `Existing Merchant` | `LOCAL-MERCHANT-EXISTING`, seeded TEST QA Merchants |
| `Consumer` | `LOCAL-CONSUMER`, no Merchant membership |
| `Admin` | `LOCAL-ADMIN`, internal QA access |

The Local sign-in page exposes these controls only when `APP_ENV=local` and
`ENABLE_MOCKS=true`. Preview and Production reject the mock provider even if a
mock flag is accidentally present. `npm run merchant:local:reset-clean`
rebuilds only the repository-local PostgreSQL cluster and verifies the marker
before and after the destructive reset.

### Vercel Preview is disabled

Keep the non-production skip in `scripts/vercel-ignore-build.sh`. Do not force builds, create aliases, change Auth0 allowlists or load shared Preview credentials for acceptance. The historical Preview resources remain isolated and unused. This restriction concerns hosting only. A merchant can still inspect a private draft Store.

Use the [isolated acceptance standard](quality-assurance-strategy.md#isolated-acceptance). The interactive Local Merchant Lab above uses a developer database. Automated acceptance instead uses disposable data and must never reset the developer cluster.

### Production

Production is the only environment allowed to use the live Stripe mode and
Production Neon database. Production migrations are fail-closed and require
explicit authorization:

```text
VERCEL_ENV=production
VISUTRY_PRODUCTION_MIGRATION_AUTHORIZED=1
```

Production Merchant billing, Store, and catalog behavior must be exercised
through normal application routes and release procedures. The Preview QA
harness must never be enabled in Production, and no production database
mutation should be performed through ad hoc SQL or a QA fixture.

## 3. Data and provider boundaries

The following boundaries are permanent:

1. Local data is disposable and repository-scoped.
2. Preview data is persistent QA data and is never Production data.
3. Production data is never used for unit tests or Preview fixtures.
4. Stripe TEST events stay in authorized non-production environments; Stripe LIVE events stay in Production.
5. Merchant `classification` controls commercial KPI inclusion, not authorization.
6. `TEST` runtime usage may exist for QA, but it must remain excluded from REAL-only commercial metrics.
7. Environment isolation is not achieved by naming alone; runtime guards, database markers, and build/deployment configuration must agree.

## 4. Retired Preview fixtures

The [legacy fixture inventory](../g4c-preview-qa.md) is retained for ownership history. Leave existing Preview assets intact and outside ordinary QA.

## 5. Standard workflows

### Pull request

Run deterministic checks and the applicable isolated journeys on the merge candidate. Record actual execution, remaining provider gaps and rollback conditions in the PR. Follow the [merge policy](quality-assurance-strategy.md#7-merge-gate-policy).

### Production release

Use the guarded default Vercel build path, confirm the deployed commit and
required migration, then run the smallest approved production smoke. Never
reuse Preview fixture commands or Preview credentials in that smoke.

## 6. Change control

When the environment mapping, database branch, payment mode, migration
boundary, or fixed QA Merchant policy changes, update all of the following in
the same change:

- this contract;
- [`docs/guides/development-guide.md`](../guides/development-guide.md) when developer commands change;
- [`docs/g4c-preview-qa.md`](../g4c-preview-qa.md) when QA fixtures change;
- `.env.example` when variable names or example semantics change;
- the relevant runtime guard or test that enforces the boundary.

Review this contract monthly and before any change to Auth0, Neon, Stripe,
Vercel, migration behavior, or Preview QA data ownership.
