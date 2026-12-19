# VisuTry Quality Assurance Strategy

Status: Active
Owner: Engineering
Scope: Consumer + Store + Shared Core

## 1. Purpose

VisuTry quality assurance must protect two things at the same time:

1. Consumer stability: existing B2C workflows must not regress while Store evolves.
2. Merchant Pilot correctness: Store commercial, tenancy, usage, retention, and intent flows must be deterministic before real merchant traffic is scaled.

The QA system is intentionally layered. Fast, deterministic checks block every PR. Environment-heavy or provider-dependent checks run later and must not make the basic PR gate flaky.

## 2. Quality Gates

### L1 — Static Gate

Runs on every pull request to `main` through GitHub Actions.

Required checks:

- TypeScript: `npm run typecheck`
- Dependency installation must complete with `npm ci`

Purpose:

- catch invalid contracts and type drift before deployment
- catch code paths that no longer compile independently of Vercel

Blocking: YES.

### L2 — Unit + Regression Gate

Runs on every pull request to `main` through GitHub Actions.

Command:

- `npm run test:unit:ci`

Local equivalent for L1 + L2:

- `npm run qa:pr`

Rules:

- deterministic only
- no real Gemini / Grsai / Stripe / Resend calls
- no dependence on production databases
- no dev server requirement
- a failing test must produce a non-zero process exit code

Blocking: YES.

Protected regression areas:

#### Consumer

- Face Detector
- Advisor
- Try-On generation contracts
- settlement / credits
- Compare
- Store must never become a dependency of Consumer

#### Store

- merchant tenant isolation
- MerchantSession creation and expiry
- recommendation contracts
- Try-On idempotency and settlement
- Store retention
- intent/event persistence
- entitlement / allowance / renewal rules

#### Shared Core

- Consumer and Store may share stable capabilities
- shared code must not embed Store-specific commercial policy
- provider identity must not leak into merchant-facing entitlement contracts

### Isolated acceptance

**L3 is the default for changes to a user journey. Vercel Preview stays disabled.** Apply this policy to Consumer, Merchant and shared infrastructure. A green Vercel check from an ignored build proves only that the build was skipped. Do not force a Preview deployment or rebind an alias.

1. Test the intended merge tree in a clean, disposable Linux container or isolated CI runner. Record head, base and tested tree. Keep credentials and developer env files out. Install pinned dependencies and Chromium before restricting runtime network access to local fixtures.
2. Exercise actual application code, browser navigation, sessions, route handlers and database transactions. Use `APP_ENV=local`, synthetic identities, loopback endpoints and a fresh PostgreSQL cluster for stateful work. Apply repository migrations there and verify the LOCAL database identity before fixtures or mutation. Discard the cluster, browser state and raw logs on exit.
3. Simulate external boundaries such as identity, payment, AI, email and object storage. Exercise failure and recovery as well as success. Never register production QA accounts, touch customer data, incur charges or publish test content. Follow the [environment contract](environment-isolation-contract.md).
4. Record the commands, actual successes, failures, skips, simulated dependencies and residual risk. Omit tokens, callback URLs with codes, cookies, photos and personal data. Update the linked issue and Project. Suite discovery or a skipped required scenario cannot prove execution.

| Change | Minimum relevant evidence |
| --- | --- |
| Documentation or static assets | Check changed links, policy and build boundaries. No database required. |
| Public experience | Check the affected routes, metadata and key actions in desktop and mobile Chromium. |
| Identity and onboarding | Use a local OIDC issuer with actual NextAuth and database persistence. Verify sign-in, return session, tenant isolation, denial and first private preview. Run `npm run test:e2e:merchant:oidc` for Merchant. |
| Billing, credits, AI or migrations | Use native PostgreSQL. Exercise duplicate requests, lost acknowledgements, failure and recovery. Assert actual task, ledger, entitlement and cleanup effects against synthetic data. |
| External provider configuration | Local simulation cannot certify live credentials, callback allowlists, delivery, settlement or vendor availability. If a changed external contract needs independent proof and is unverified, hold that release and specify the missing evidence. |

For unchanged provider contracts, record remaining live observations separately. Keep L4 scoped to the actual risk.

### L4 — Integration / E2E / Provider Validation

Runs on release, when risk requires it, or manually before significant production changes.

Examples:

- `npm run test:integration:all`
- `npm run test:api`
- `npm run test:workflows`
- `npm run test:e2e:playwright`
- provider smoke tests such as Gemini / Grsai

Rules:

- real provider tests are not part of the basic PR gate
- secrets must never be required by L1/L2
- provider failures must be distinguishable from product regressions
- destructive or billable tests require explicit execution

Blocking: risk-based.

## 3. Required PR Flow

Run L1/L2 and applicable L3 checks on the current candidate. Resolve failures and rerun affected checks after changes. Review required L4 evidence and rollback before merging to main.

For a runtime release, verify the deployed commit, migration result when applicable, production domain and read-only smoke checks. A merge alone does not prove rollout. If a release fails, retain the last healthy version and diagnose the failure without bypassing guards. Documentation-only changes may skip deployment.

## 4. Test Placement

Use domain-oriented placement for new tests.

Preferred structure:

```text
tests/
  unit/
    consumer/
    store/
    shared/
    architecture/

  integration/
    consumer/
    store/
    api/

  e2e/
    consumer/
    store/
```

Existing tests do not need to be moved solely for aesthetics. Move files only when touched or when ownership is ambiguous.

## 5. What Must Be Tested When Code Changes

### Consumer change

At minimum:

- changed domain/application behavior
- protected Consumer regression affected by the change
- Store dependency boundary if shared code changes

### Store change

At minimum:

- tenant ownership
- session capability/expiry behavior
- idempotency for write/generation paths
- entitlement/usage behavior when commercial policy is touched
- retention behavior when assets/tasks are touched

### Shared capability change

At minimum:

- Consumer behavior remains stable
- Store behavior remains stable
- no Store commercial logic enters shared core

### Commercial policy change

At minimum:

- plan resolution
- allowance resolution
- billing/entitlement period boundaries
- commercial exceptions
- renewal/reset behavior

## 6. Jest and Playwright ownership

`npm test` is the deterministic local Jest core contract. It invokes Jest once
with explicit roots:

- `tests/unit/`
- `tests/integration/data/`
- `tests/integration/modules/`

The selected integration tests use in-process adapters/mocks and do not need a
running app, database, provider, or browser. The runner supplies a deliberately
unreachable loopback database URL so ambient developer, Preview, or Production
credentials cannot become a test dependency. Jest propagates its actual test
summary and exit status; it does not parse output or start a server.

The existing blocking CI contract is unchanged:

- `npm run test:unit:ci` runs `tests/unit/` and remains the Quality Gate suite.
- `npm run test:integration:core` runs only the deterministic in-process
  integration roots included by `npm test`.

Other integration suites are explicitly opt-in L4 checks:

- `tests/integration/api/`, `tests/integration/e2e/`, and
  `tests/integration/workflows/` contain legacy HTTP/server-backed Jest tests.
  Use `test:api`, `test:integration:e2e:jest`, or `test:workflows` only with an
  explicitly configured Local test server and disposable Local test database.
- `tests/integration/auth/` includes environment-configuration checks; it is
  not part of the credential-free core suite.
- `npm run test:integration:all` collects the full Jest integration tree and
  therefore has those L4 environment preconditions.

Playwright owns browser specs under `tests/e2e/`, `tests/e2e-playwright/`, and
the root-level `*.spec.*` files. Jest's `testMatch` is restricted to explicit
`*.test.*` files in `tests/unit/` and `tests/integration/`, with browser E2E
directories ignored as a second guard. Browser execution remains explicit via
`npm run test:e2e:playwright` (or the `npm run test:e2e` alias); Jest never
collects or executes Playwright specs.

### Optional container Merchant browser gate (Linux x86_64)

For **public Merchant Pricing/marketing copy only**, this lightweight browser
gate needs **no database**:

```bash
npm ci
npx prisma generate
bash scripts/container-e2e/run-business-marketing-browser.sh
```

It starts local Next.js through Playwright, checks Pricing and the 390px
comparison layout plus non-English route canonicalization, then shuts down
the test server. Use a disposable checkout without `.env` files.
`PLAYWRIGHT_BROWSERS_PATH` points to the ignored container cache. The bundled
installer uses official Chrome for Testing if Playwright CDN downloads fail,
repairs a lost executable bit, and proves Chromium can start. Browser passing
here establishes public presentation behavior, not payment, AI or database
correctness.

For full Store/Campaign flows with local database state, use the heavier gate:

Run `npm ci` and `npm run test:e2e:merchant:container` in a disposable Linux
development container. This is an **opt-in local development loop**, not a
production release gate. It starts an isolated PGlite (PostgreSQL WASM) server
bound to `127.0.0.1:5439`, applies the canonical Prisma migrations, registers a
`LOCAL` database marker, seeds QA and Reference Pilot data, then runs real
Next.js SSR and selected desktop/mobile Chromium Store/Campaign browser paths.
Shopper AI and entitlement responses are mocked by the existing Playwright
specs; the test runner explicitly strips external provider credentials.

- Dependencies and browser binaries are cached under ignored
  `.local/container-e2e/`. The official Google Chrome for Testing headless-shell
  archive is used when the Playwright CDN does not supply a valid ZIP. Its
  version comes directly from the installed Playwright browser manifest.
- The database, Next.js, and Playwright all run as children of **one shell** so
  they share loopback networking in isolated execution environments.
- The container's restricted Unix sockets may prevent the `tsx` CLI starting;
  the runner uses `node --import tsx` for seed/preflight scripts.
- Each run creates its own disposable `visutry_local_container_e2e` database
  directory under the ignored cache, alongside local diagnostic logs. Run this
  only in a clean checkout **without `.env`/`.env.local`**, because Next.js
  reloads those files. External database URLs, Vercel execution and occupied
  test ports are refused; external provider credentials are removed.
- **Do not treat PGlite as a native PostgreSQL concurrency equivalent.**
  Production-like Merchant v2 atomic reservation, idempotency, migration and
  billing correctness remain verified by GitHub Actions with PostgreSQL 16.
  Browser success here is a fast UI → SSR → API/mock → data smoke, not M1b
  release approval.

## 7. Merge Gate Policy

Merge only when required GitHub checks pass on the intended revision, applicable acceptance journeys ran successfully and no blocking P0/P1 or material safety uncertainty remains. Missing evidence is INCONCLUSIVE. Reproduce failures before changing assertions. Never waive a failed check by merging first.

## 8. Stop Conditions / Scope Control

This QA consolidation is complete when:

- PRs automatically run deterministic TypeScript + unit/regression checks
- failed tests block through a non-zero CI status
- Production remains the guarded deployment target. Non-production Vercel builds are skipped
- external provider tests remain separated from basic PR validation
- engineering has one documented rule for where each class of test runs

Do not add heavyweight CI infrastructure, coverage gates, matrix builds, or mandatory provider calls until real failure data shows they are needed.
