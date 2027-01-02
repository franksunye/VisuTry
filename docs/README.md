# VisuTry Documentation Map

**Status:** Active documentation entry point
**Created:** 2026-07-08
**Last updated:** 2027-01-02
**Owner:** Product / Engineering
**Review cadence:** Monthly, or whenever product direction / production architecture materially changes.

## 1. Purpose

This is the entry point for current VisuTry documentation. It distinguishes active authorities from bounded runbooks and dated evidence so old phase documents do not silently drive current work.

**Execution entry:** [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3). Current goals, priority, responsible role, status and review dates live in Projects; linked Issues own scope, next action, acceptance and evidence. Documents own strategy, product behavior, architecture and dated proof. The migration decision is [ADR-014](decisions/ADR-014-github-projects-execution-source-of-truth.md).

Historical backlog coverage and source-to-task dispositions are recorded in the [2026-12-14 reconciliation](audits/2026-12-14-historical-backlog-reconciliation.md) (#563). Remaining documentation lifecycle cleanup is tracked in [#572](https://github.com/franksunye/VisuTry/issues/572).

## 2. Current authorities

| Scope | Primary authority |
| --- | --- |
| Foundation Deck V5.2 · January 2027 | [29-slide public edition](strategy/VisuTry-Foundation-Deck-V5.2-public.pdf) · [Positioning, evidence and 90-day tests](strategy/commercial-strategy.md#foundation-deck-v52) |
| Commercial direction | `docs/strategy/commercial-strategy.md` |
| Goals and execution priority | [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) + linked Issues / PRs |
| Product North Star and standing capability boundaries | `docs/product/product-plan.md` |
| Cross-product positioning / boundaries | `docs/product/product-system.md` |
| Merchant human operating experience | `docs/product/specs/merchant-operating-experience.md` |
| Merchant activation milestone semantics | `docs/merchant-activation-v1.md` |
| Productized Demo capability / lifecycle | `docs/product/specs/visutry-demo-capability.md` |
| Canonical Demo identity / Local-Production Demo operation | `docs/ops/visutry-demo-environment-contract.md` + `docs/engineering/local-demo-runtime-contract.md` |
| Detailed product behavior | `docs/product/specs/` |
| Technical architecture / current system shape | `docs/project/architecture.md` + accepted ADRs |
| Observability / analytics / attribution / data-plane ownership | `docs/project/observability-and-analytics-contract.md` |
| Hosting/runtime ownership | ADR-011 + `docs/operations/hosting-strategy-vercel-cloudflare.md` |
| Technical operations | `docs/operations/README.md` + dated evidence under `docs/ops/` |
| Acquisition and commercial strategy | `docs/strategy/analytics/gtm.md` (Consumer) and [MPU rules and v1.5 baseline](strategy/analytics/consumer-mpu-v1.5.md); `docs/strategy/merchant-plg-growth-v1.md` (Merchant SMB PLG) |
| SEO/GEO execution and evidence | [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) + linked Issues manage execution; `docs/project/seo-backlog.md` retains historical delivery evidence; `docs/strategy/seo/2026-06-30-product-architecture-seo-geo-sync.md` owns product/query-route boundaries |
| Documentation governance | `docs/document-inventory.md` + ADR-012 |

### Merchant delivery baseline and current growth direction

Merchant G4 and Commercial-Ready are **Lead-accepted `PASS_SCOPED` for a controlled Founder-led Pilot**, not full GA ([#414 signoff](https://github.com/franksunye/VisuTry/issues/414#issuecomment-6235433534), [#356](https://github.com/franksunye/VisuTry/issues/356)). For present priorities use [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3). The November 3 [Merchant PLG strategy](strategy/merchant-plg-growth-v1.md) governs SMB growth: Merchant SEO/GEO, then self-service activation, then gated Shopify research. Founder-led/assisted Pilot remains a separate exception path; its dated execution history is retained in [#353](https://github.com/franksunye/VisuTry/issues/353). Support verification is an Owner-attested weekday manual monitoring arrangement with no backup. Prior G4 test receipts are dated evidence, not blanket promises of Live Stripe E2E, arbitrary URL compatibility or global cache consistency.

`docs/ops/visutry-demo-access-register.md` is the current official Demo OWNER access/recovery runbook. It is distinct from the REAL Discovery Canary. Keep credentials solely in an Owner-controlled secure store, not repository docs.

## 3. Source-of-truth rules

1. Commercial strategy decides commercial direction.
2. GitHub Projects and linked Issues decide current execution priority and state within approved strategy and product boundaries; `product-plan.md` retains the North Star and standing capabilities.
3. Approved product specs decide bounded feature behavior.
4. Accepted ADRs decide durable architecture decisions until explicitly superseded.
5. `docs/project/architecture.md` describes current architecture/system ownership and must remain consistent with accepted ADRs.
6. `docs/project/observability-and-analytics-contract.md` decides telemetry/analytics/business-data-plane ownership and Consumer/Commerce measurement separation.
7. Hosting details follow ADR-011 and the canonical hosting strategy; generated route/cache contracts own volatile implementation details.
8. Runtime code remains authoritative for exact implemented route lists, event names, schema fields, package versions, and generated manifests.
9. Dated `docs/ops/` records are evidence snapshots; they do not become permanent architecture authorities.
10. Historical/archive documents never override active authorities.

If records conflict, prefer the authority for the specific scope: Projects for execution state, strategy/specs for their declared contracts, accepted ADRs for durable decisions, and current implementation evidence for implemented behavior. Fix the active document rather than carrying a known conflict forward.

### Architecture-document rule

Active architecture docs should describe **stable ownership and contracts**, not copy volatile inventories from code.

- Prefer `PostgreSQL` as the architecture boundary; document Neon only where current provider/deployment behavior matters.
- Prefer “Vercel owns Next / Cloudflare owns governed edge capabilities” over phase-specific routing diagrams.
- Link to generated route/cache/event/schema contracts instead of copying lists that are expected to drift.
- Historical audits/migrations stay immutable unless a factual correction is required; durable conclusions move into an active authority or ADR.
- The Public Web / Consumer App layout boundary is an active runtime contract: public pages use a deterministic anonymous shell, while Consumer App pages retain the session-aware runtime. Exact route membership remains code-authoritative.
- Public prefetch and image-delivery rules are architectural guardrails, not a copied implementation inventory: public navigation defaults to no speculative prefetch, fixed sufficiently large editorial assets may use direct delivery, and responsive or dynamic assets remain on optimized/runtime paths.
- Public content is static-first; intentional runtime ISR remains limited to runtime-mutable discovery surfaces. P0.5E is recorded as unresolved, so the active D1 cache shield remains transitional and `KEEP_FOR_NOW` pending a clean observation window.
- Merchant Discovery and Activation facts belong in the architecture overview only as durable ownership boundaries; detailed eligibility, attribution, milestone, and canary rules remain in the observability and activation authorities.

## 4. Dated evidence is not a phase tracker

Production baselines such as Traffic Ready T0 and Discovery Canary T0 remain useful point-in-time evidence, but this documentation index does not declare a dated measurement window to be perpetually “current.”

For those specific baselines, read:

- `docs/ops/traffic-ready-t0-2026-09-03.md`
- `docs/ops/discovery-canary-2026-09-03.md`
- `docs/ops/visutry-demo-environment-contract.md`
- the governing plan/authority that explicitly references the baseline

A newer gate or observation record supersedes “current phase” wording without rewriting the historical evidence file.

## 5. Active reading paths

### Product / business

1. `docs/strategy/commercial-strategy.md`
2. `docs/product/product-plan.md`
3. relevant `docs/product/specs/`
4. the current product gate/plan when a decision is evidence-bound
5. [VisuTry frame knowledge base](strategy/research/frame-knowledge/README.md) — visual labels, annotation rules and review evidence for the 32 reference frames (research only)

### Demo / sales enablement

1. `docs/product/specs/visutry-demo-capability.md`
2. `docs/ops/visutry-demo-environment-contract.md` for canonical identity / Production safety
3. `docs/engineering/local-demo-runtime-contract.md` for repeatable Local rehearsal / QA / capture
4. `docs/product/sales/visutry-store-sales-pitch.md` for customer-facing narrative
5. `docs/product/sales/visutry-reference-portfolio-index.md` when matching a prospect to a Reference Experience

The canonical Demo is a maintained product capability. Reuse it for sales, rehearsal, screenshots/video, and product proof; do not create ad-hoc prospect branches when the reusable Demo is sufficient.

### Merchant product

1. `docs/product/product-plan.md`
2. `docs/product/specs/merchant-operating-experience.md`
3. `docs/merchant-activation-v1.md` for milestone/cohort semantics
4. relevant Merchant / Experience / Commerce spec
5. `docs/project/architecture.md`
6. `docs/project/observability-and-analytics-contract.md` for measurement/classification boundaries
7. current implementation/configuration

### Engineering

1. `docs/product/product-plan.md`
2. relevant product spec
3. `docs/project/architecture.md`
4. relevant accepted ADRs
5. `docs/project/observability-and-analytics-contract.md` for telemetry/analytics/data questions
6. `docs/operations/hosting-strategy-vercel-cloudflare.md` for deployment/runtime ownership
7. `docs/guides/development-guide.md`
8. current implementation/configuration

### Consumer SEO / GEO / growth

1. [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and linked Issues — current goals, priority, work state and review dates.
2. `docs/strategy/analytics/gtm.md` — the **only active Consumer acquisition strategy and measurement authority**; its Organic acquisition aperture section governs the Google traffic 10× objective. `docs/project/seo-backlog.md` is historical delivery/research evidence, not a live task queue.
3. `docs/strategy/seo/2026-06-30-product-architecture-seo-geo-sync.md` — stable search-intent and product-route boundaries, **not** a second volume/quota plan.
4. `docs/strategy/seo/weekly-growth-report-template.md` — repeatable weekly scorecard; latest audited baseline: `docs/ops/organic-growth-restart-2026-11-01.md`.
5. `docs/strategy/commercial-strategy.md` — long-term Consumer + Merchant business direction, not a substitute for the Consumer weekly execution queue.

**Lifecycle:** June/July external sprints, 60 referring domains, quota-driven outreach and early GSC/keyword/CTR snapshots are archived or marked historical. Reusable outreach packets, visual SEO QA/asset manifests, and community runbooks **do not authorize** a live campaign; activation requires measured opportunity and an explicit current GTM experiment. Do not infer that an old community daily schedule or a project file is a live automation. Merchant SMB PLG follows its own strategy and Project workstream; assisted outreach remains separately authorized and is not the default SMB acquisition path.

### Observability / analytics

1. `docs/project/observability-and-analytics-contract.md`
2. current runtime contracts (`src/lib/logger.ts`, `src/lib/analytics-events.ts`, MerchantSession/Event/Intent, distribution report)
3. bounded event/runbook docs when needed
4. dated `docs/ops/` evidence only when reproducing a specific baseline

Do not start a new analytics architecture from historical Campaign Intelligence migration files.

### Hosting / Cloudflare / Vercel

1. `docs/decisions/ADR-011-vercel-sole-next-frontend-owner.md`
2. `docs/operations/hosting-strategy-vercel-cloudflare.md`
3. `cloudflare-router/b4-production-routes.ts` / generated manifest for exact Worker routes
4. `cloudflare-router/d1-cache-governance.ts` for exact D1 cache behavior
5. `docs/operations/README.md`
6. incident/archive evidence only when investigating history

### Environment / QA

1. `docs/engineering/environment-isolation-contract.md`
2. `docs/guides/development-guide.md`
3. `docs/engineering/quality-assurance-strategy.md`
4. `docs/engineering/local-demo-runtime-contract.md` for the canonical repeatable Demo environment
5. current QA fixtures and implementation

## 6. Documentation lifecycle

Every active authority/plan/spec/runbook should state Status, Owner, review/update date and scope. A document status describes its authority or evidence lifecycle; it does not replace the corresponding Project item status. Dated execution plans/checklists remain historical unless a current linked Issue explicitly reactivates bounded work.

| Status | Meaning |
| --- | --- |
| Active source of truth | Primary authority for its scope |
| Active plan / playbook | Current bounded execution procedure |
| Measuring / validation | Shipped/prepared; next decision waits on evidence |
| Living supporting reference | Useful supporting research/evidence |
| Resolved incident / permanent guardrail | Closed evidence retained because it defines safety |
| Draft | Under discussion; not execution authority |
| Superseded | Replaced by named newer guidance |
| Archived historical reference | Context only |

Delete documents only when they are duplicate, empty, fully incorporated elsewhere, or an expired progress/spec file whose unique evidence is already retained. Preserve dated production/incident evidence when it has forensic value.

## 7. Creation / cleanup rules

Before adding a document, prefer updating an existing authority/spec. Avoid separate “summary”, “complete”, “ready”, and “final” files when the originating document can hold the durable state.

When a bounded migration/progress document closes:

- merge durable rules into the relevant authority;
- retain unique reproducible evidence under archive/evidence/ops when useful;
- delete the closed duplicate/ledger when it has no unique remaining value.

For architecture governance specifically:

- do not promote a vendor SDK/package to an architecture dependency when the application contract is provider-neutral;
- do not duplicate exact route counts, cache rules, event fields, or model fields across active docs when code/generated manifests already own them;
- update an accepted ADR only through its supersession mechanism, not by silently rewriting history.

Run:

```bash
npm run docs:audit
npm run docs:audit:strict
```

for governance or large documentation changes.

See `docs/document-inventory.md` for lifecycle and cleanup governance.

## Change log

| Date | Change |
| --- | --- |
| 2026-09-12 | Tightened architecture documentation precedence; made volatile routing/cache/schema detail code-authoritative; removed the documentation index as a perpetual observation-phase tracker. |
| 2026-09-13 | Refreshed the active documentation contract for the P0.5A Public Web / Consumer App boundary, P0.5B prefetch guardrail, P0.5C image-delivery boundary, P0.5D intentional ISR boundary, and transitional D1 position; no P0.5E conclusion was added. |
| 2026-09-17 | Reconciled the documentation governance contract with current Merchant Discovery/Activation and Cloudflare traffic-layer changes; recorded the final P0.5E result as unresolved and retained D1 as `KEEP_FOR_NOW` pending a clean observation window. |
| 2026-09-23 | Reconciled documentation after P1-M2 Production acceptance; added the Merchant Operating Experience authority and separated activation-ledger semantics from runtime Operating eligibility. |
| 2026-10-01 | Registered the productized Demo capability as a current authority and added the Demo/sales-enablement reading path across product, operations, Local QA, and sales docs. |
| 2026-10-17 | Linked final scoped Merchant G4/Commercial-Ready evidence, controlled Pilot GTM gate and official Demo access register; preserved Consumer/GA boundaries. |
| 2026-11-01 | Consolidated Consumer growth reading path and archived superseded June/July distribution sprints; separated reusable assets from live campaigns without altering commercial/product authorities. |
| 2026-12-14 | Moved current goals and execution state to GitHub Projects under ADR-014; preserved strategy/spec/evidence authority and reconciled the Merchant reading path with the November 3 PLG decision. |
