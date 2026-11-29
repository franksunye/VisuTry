# AI generation observability and alerting — 2026-11-29

## Scope
The `visutry-pro` production stream showed `ATTEMPT_FAILED` with no error-level alert. The prior lifecycle writer emitted both attempt and request failures at info level. Its attempt log was also emitted even when the conditional database update did not transition a row. The existing bounded production serializer discarded the original generation-specific correlation and stage keys.

This patch changes only log severity, lifecycle event emission and bounded context. It preserves provider routing, task execution, retry, quota/credit settlement, Prisma schema, and the fail-open telemetry contract.

| Lifecycle message | Level | Meaning |
| --- | --- | --- |
| REQUEST_STARTED / ATTEMPT_STARTED / ATTEMPT_SUBMITTED | info | Normal progress |
| ATTEMPT_COMPLETED / REQUEST_COMPLETED | info | Successful transition |
| ATTEMPT_FAILED / ATTEMPT_TIMEOUT | warn | An attempt failed; the request might recover |
| REQUEST_FAILED | error | A request transitioned from STARTED to FAILED |

A request terminal event is emitted only by the existing conditional request update winner. An attempt terminal event is emitted only by the conditional attempt update winner. This avoids duplicate lifecycle events on repeated/concurrent polls of the same attempt; it does not promise exactly-once Axiom delivery. Earlier provider-specific error logs remain intact and can coexist with the canonical terminal event. Face Analysis preserves its existing warn on algorithm-only recovery and error on terminal failure, with provider/model/status attached to the latter. Grsai Face Analysis network warnings use the actual data argument, not the context argument.

## Production field mapping (zero new columns)
The following mappings supersede historical Axiom query examples using the unapproved original generation fields. PostgreSQL remains the detailed source of truth.

| Axiom field | Domain meaning |
| --- | --- |
| data.taskId | TryOnTask.id; resolves one GenerationRequest through unique tryOnTaskId |
| data.externalTaskId | Provider task ID, when known |
| data.attempt | Attempt number (task ID + number identifies the attempt) |
| data.errorType | Existing normalized GenerationErrorCode |
| data.failureReason | Existing normalized GenerationFailureStage |
| data.clientSubmissionId / origin / provider / model / status | Existing context |

No raw provider response, media, prompt, or free-form provider failure text is added. Read-only live inspection on 2026-11-29 verified 258 dataset fields (including `_sysTime` and `_time`), with the UI showing `258/256`. The prior checked-in 262-field snapshot contained four fields absent from the live schema: `data.domain`, `data.activationEvent`, `data.correlationId`, and `data.environment`. The production transport allowlist is narrowed by those four entries; the in-memory application allowlist is unchanged. The fixture now reflects the actual inventory and serializer regression tests forbid those absent columns. No dataset schema or settings are changed.

The live Axiom query rejects `data.correlationId`; generation lifecycle events therefore use the existing `data.taskId` instead. `GenerationRequest.tryOnTaskId` is unique in the existing database schema, so request and attempt correlation remain possible through task ID plus attempt number. A read-only query successfully resolved all five diagnostic mapping fields (`taskId`, `externalTaskId`, `attempt`, `errorType`, `failureReason`). Existing rows do not establish that the new code has emitted these fields; post-deploy acceptance still requires naturally occurring lifecycle events.

## Axiom validation (configuration verified, then natural production events)
Read-only live inspection of [Error monitor](https://app.axiom.co/visutry-llvw/monitors/view/G2B7V3AuSE5wIlxKFg) on 2026-11-29 confirmed: dataset `visutry-pro`, enabled Match monitor, no delay, enabled email notifier, and the sole query filter `message contains "error"` (decoded from the monitor's structured query). This is a second, independent cause of the missed alert: even an error-level event named REQUEST_FAILED does not match that text filter.

The monitor was corrected through its Axiom editor on 2026-11-29. Its saved query now matches severity `level == "error"` and includes the canonical terminal event independent of severity during rollout:

```apl
['visutry-pro']
| where level == "error" or (category == "generation" and message == "REQUEST_FAILED")
```

Axiom's query preview completed successfully with all query requirements met and matched an existing error event in the last three hours. The editor reported `Monitor updated!`; the monitor detail page then displayed the saved query above. The monitor remains enabled, uses dataset `visutry-pro`, retains Match type and no delay, and keeps the enabled `sunye-visutry.com` email notifier at `sunye@visutry.com`. This verifies the configuration and query execution, not delivery of a new production alert.

The following is a focused diagnostic query, not a replacement for unrelated system monitoring:

```apl
['visutry-pro']
| where category == "generation" and message == "REQUEST_FAILED"
| summarize count()
```

For current pre-release visibility, the diagnostic query intentionally does not depend on level. After deployment, inspect new rows and confirm every canonical REQUEST_FAILED row has level=error; every ATTEMPT_FAILED / ATTEMPT_TIMEOUT row has level=warn. Correlate by data.taskId and data.attempt; resolve GenerationRequest via its unique tryOnTaskId, and use clientSubmissionId for historical rows. Confirm the same task's terminal error is not duplicated and the existing error monitor evaluates it. Do not manufacture failures, incur paid generations, or send test mail in production without approval.

Provider degradation is a separate signal: count attempt failures and timeouts per provider over a five-minute window, e.g. a preliminary threshold of three, subject to traffic and baseline review. This is a count-based early warning, not an end-user failure rate. For a rate, use the ratio of failed/timeout attempts to all terminal attempts in a consistent window, with a minimum sample size. Face Analysis algorithm-only recovery remains a distinct signal and should not be mixed into Try-On attempt denominators.

```apl
['visutry-pro']
| where category == "generation"
| where message == "ATTEMPT_FAILED" or message == "ATTEMPT_TIMEOUT"
| summarize count() by ['data.provider']
```

The actual monitor query, evaluation window, notifier, email delivery, and live field presence are separate release acceptance gates. Do not claim successful notification until evidence exists. Missing telemetry rows or ingest failures are still possible under fail-open telemetry and must be investigated separately; this patch does not turn logging into a durable outbox.

## Code validation

At application/test commit `ab354c9ef75586be728d3f68be65288da2ff97dc`, the GitHub Quality Gate static job passed TypeScript, lint and regressions: 423 suites passed, 3,081 tests passed and one skipped; the separate critical business journey gate passed seven suites and 47 tests. The Sponsored PostgreSQL Contract job also passed. Vercel returned a successful GitHub status, but deployment logs confirm the existing `scripts/vercel-ignore-build.sh` policy skips non-production builds; this is not a validated preview build. The actual production build must be verified after merge. Independent review of the nine changed files found no blocking regression. Final release still requires the browser gate to pass on the current PR head; track final CI and deployment evidence in [PR #554](https://github.com/franksunye/VisuTry/pull/554).
