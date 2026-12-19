# Merchant release acceptance

Follow the [isolated acceptance standard](quality-assurance-strategy.md#isolated-acceptance). Vercel Preview remains disabled. A private Store draft is a Merchant product feature and remains part of acceptance.

## Merchant signup and private preview

Run `npm run test:e2e:merchant:oidc` in a clean, unprivileged Linux checkout with Chromium and PostgreSQL server binaries. See the [setup guide](../guides/development-guide.md#isolated-merchant-signup). Reserve loopback ports 3003, 3998 and 55467. Use one isolated runner per checkout. The script starts a fresh PostgreSQL cluster, applies migrations, checks the LOCAL marker and tears down its processes and temporary data.

The identity issuer is synthetic. The application runs its NextAuth Auth0 provider and Prisma adapter with mock credentials login **disabled**. The browser verifies signup, one OWNER per workspace, manual import, a private draft, first-value event counts, mobile re-login, concurrent creation, tenant denial and cancelled or invalid callbacks. No real identity tenant, emails, paid AI or live checkout are tested. The existing scenario ledger below covers a separate set of local mock-credentials journeys.

## Merchant RC browser suite

The workflow runs for explicit dispatch or scoped Merchant PRs, not every
routine change. It checks the actual LOCAL DB marker before and after browser
tests, seeds synthetic identities, and never uses production credentials.
Retries are disabled and skip/missing/failure results fail the executable
scenario ledger. The three-day artifact includes the scenario ledger and selected synthetic screenshots. Never upload cookies, tokens or raw server logs.

CI provides an actual runner wall-time observation, not a made-up baseline.
Provider requests/cost are operator-reported zero, not independently measured.
URL/CSV full Catalog, native real Blob uploads, Brand Kit, Result/Kiosk,
six Journey variants and G2 commercial acceptance remain NOT TESTED.

## Third executed scenario: native Catalog photo

A real Chromium browser selects a file and submits the upload request.
Only the external storage response is mocked via Playwright routing; the
merchant login, creation, Catalog inspection, approval, durable import, and
tenant readback all run against the isolated LOCAL PostgreSQL instance.
A staged image MUST NOT create a Catalog row before explicit approval.
Editing SKU invalidates the previous inspection proposal. No real Vercel
Blob write, image delivery guarantee, provider charge, or Production write is
claimed. The original 4-case foundation manifest still has unexecuted
URL/CSV and Kiosk paths; the extra native-photo scenario does not replace them.

## Fourth executed scenario — URL rejection and real CSV approval

The browser submits an actual loopback URL to the server-side Catalog inspector,
which MUST be rejected by the live SSRF guard before any internal network fetch.
The inspector returns zero importable products. The merchant switches to the CSV
tab, uploads a local CSV via the real multipart route, reviews the actual
proposal, verifies that no product was written, and approves explicitly. The
stored Catalog record is read back from the ephemeral LOCAL PostgreSQL DB.
An approval-less POST must return HTTP 400. There are NO stubbed Catalog routes.

This test does **not** certify *successful* inspection of a publicly reachable
commerce URL; it certifies unsafe-URL rejection and CSV recovery. Full
Shopify/structured/sitemap discovery and Kiosk A→B remain outstanding. The
previous native-photo case still simulates Vercel Blob storage response only.
