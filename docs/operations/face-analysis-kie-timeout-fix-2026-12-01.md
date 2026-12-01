# Face Analysis slow KIE response fix — 2026-12-01

## Incident and cause

A supplier-side successful Face Analysis request took 69 seconds. The application
aborted its chat request after 35 seconds, recorded an algorithm-only result, and
previously consumed a user quota unit for that fallback. The supplier can finish
and bill a request after the caller stops waiting; its success status does not
prove that the application received and saved the response.

The affected implementation is present in production commit
`5214b9739d434d03a7307337b72549d87041954e` and release base
`a111b0a6c3065571ce1c8b55c76e3bd7c07b8a2d`. No customer images, generated analysis
text, credentials, or customer identifiers are included in this record.

## Resulting behavior

- The authenticated submission stores a user-owned task, returns HTTP 202 with
  its task ID, and registers the single background operation with Vercel
  `waitUntil`. The browser saves the ID in its URL and reads the existing result.
- KIE can take up to 240 seconds for response headers and body, bounded by a
  270-second deadline measured from route entry. The route has a static
  300-second duration, reserving time for persistence and settlement. Uploads
  also receive the same deadline. Ambiguous AI requests are never retried by
  the KIE chat integration.
- Both initial task restoration and polling GET requests have a 10-second
  timeout. Polling is serial, pauses on hidden pages, and retains the task for
  GET-only recovery after repeated read failures or the 330-second polling
  budget. Reloading a saved task does not submit another analysis.
- New clients send `x-visutry-face-analysis-protocol: async-v1`. Missing or
  unsupported versions receive HTTP 409 and a refresh instruction before any
  upload, task creation, or provider call. This protects already-open older
  pages that only understand synchronous completion responses.
- AI-assisted report persistence and quota deduction commit together in a
  short Serializable PostgreSQL transaction. Repeated completion of the same
  task returns the existing report without another debit. Only rolled-back
  database write conflicts are retried. A lack of remaining quota rolls back
  the tentative report write.
- Algorithm-only fallback remains available but consumes no free-trial, credit,
  or subscription quota. The existing report-unlock rules still apply.
- Logs distinguish response/body timeout, transport/HTTP errors, malformed
  provider envelopes, and analysis-content parsing errors. Diagnostic text is
  application-owned; raw supplier bodies and image URLs are not logged by the
  new error classifier. Logging/cache failures cannot invalidate a committed
  report, and the failure handler only updates tasks still processing.

## Deployment considerations

Production Fluid Compute was verified enabled before selecting the 300-second
duration. The production `/api/face-analysis/submit` route is not one of the
scoped Cloudflare Worker routes, but the `www` DNS record is proxied. Returning
202 avoids keeping that proxy request open while the supplier works. No
Cloudflare route, DNS, project setting, or schema migration is required.

Vercel previews are intentionally skipped by the repository's build policy.
Release requires the PR quality gates, merge to main, a successful production
build for that exact commit, and production route checks. Rollback is the
previous production deployment; no data migration needs reversal.

## Validation

- KIE provider tests: 15 passing, including synthetic 69-second and 170-second
  success, response-body delay, the 240-second deadline, depleted setup budget,
  single submission, and redacted failure classification. Fake clocks are
  used; these are not new live supplier calls.
- Backend completion/route/fallback and existing Try-On settlement tests:
  54 passing. Frontend component tests: 26 passing, including initial read
  timeout, refresh recovery, double-click protection, and session-refresh failure.
- Full local unit checkpoint: 424 suites passed, 3,142 tests passed, one skipped.
  A further initial-GET timeout test was added and passed in the component suite;
  PR CI reruns the complete final tree.
- TypeScript passed; production lint passed with existing repository warnings.
  Changed runtime and contract files passed targeted ESLint without warnings.
- Real Chromium: four desktop/mobile cases passed, covering processing task
  restoration across reload and the existing report-unlock checkout path.
  Authentication, tasks, and checkout use intercepted synthetic fixtures.
- Native PostgreSQL 16.16: canonical migrations applied to a disposable local
  database, then the actual application completion helper passed nine scenarios:
  quota failure rollback; concurrent completion/replay of one task; competing
  tasks for the last credit; fallback without debit in all three quota buckets;
  and AI completion with one debit in all three buckets. No external AI calls.
  The same contract is included in the existing PostgreSQL CI job.

Run the database contract against an isolated, migrated local database:

```sh
APP_ENV=local NODE_ENV=test npx tsx scripts/face-analysis-completion-postgres-contract.ts
```

The script requires a loopback PostgreSQL URL and a disposable database name,
creates uniquely named synthetic rows, and removes them before disconnecting.

## Limits

This bounds waiting for the synchronous KIE chat endpoint; it cannot stop a
supplier from finishing or billing after a genuine timeout. It does not recover
the supplier response from an already-completed historical fallback. GET-only
recovery and completion settlement are protected once a task ID is received;
general POST admission idempotency after losing the admission response remains
a separate existing limitation. A process termination can still leave a task
processing; browser polling never resolves that uncertainty by resubmitting AI.
