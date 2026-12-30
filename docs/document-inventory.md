# VisuTry Document Inventory

**Status:** Active documentation governance registry
**Created:** 2026-07-08
**Last updated:** 2026-12-30
**Owner:** Product / Engineering
**Review cadence:** Monthly, and at every major milestone close
**Scope:** Authoritative documents, directory lifecycle, exceptions, and cleanup debt. This is intentionally not a file-by-file catalog.

## 1. Operating rule

Start current work in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and its linked Issue. Use `docs/README.md` to find the governing strategy, accepted ADR, specification or runbook. Projects owns goals, priority, responsible role, execution state and review dates; documents retain scope-specific authority and evidence. See [ADR-014](decisions/ADR-014-github-projects-execution-source-of-truth.md).

An unlisted document does not become authoritative merely because it is newer or more detailed. Directory placement and declared status determine its default role.

## 2. Authority registry

| Scope | Authority | Owner | Review trigger |
| --- | --- | --- | --- |
| Documentation navigation | `docs/README.md` | Product / Engineering | Product direction or directory structure changes |
| Documentation governance | `docs/document-inventory.md`, ADR-001, ADR-012 | Product / Engineering | Monthly or governance rule changes |
| Cross-product positioning | `docs/product/product-system.md` | Product / Engineering | Product boundary or positioning changes |
| Goals and execution priority | [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) + linked Issues / PRs | Product / workstream owner | Priority, scope, state or review-date changes |
| Product North Star and capability boundaries | `docs/product/product-plan.md` | Product | Product direction or capability boundary changes |
| Merchant human operating experience | `docs/product/specs/merchant-operating-experience.md` | Product / Engineering | Merchant IA, lifecycle, First Value/Operating boundary, or Human/Agent responsibility changes |
| Productized Demo capability and Owner access | `docs/product/specs/visutry-demo-capability.md` + `docs/ops/visutry-demo-environment-contract.md` + `docs/ops/visutry-demo-access-register.md` + `docs/engineering/local-demo-runtime-contract.md` | Product / Engineering / Growth / Sales | Any material Demo-path product, identity, membership or runtime change; no credentials in docs |
| Merchant activation milestone semantics | `docs/merchant-activation-v1.md` | Merchant Product / Engineering | Activation event, cohort, milestone, or First Value semantics change |
| Commercial direction | `docs/strategy/commercial-strategy.md` | Product / Strategy | Commercial thesis changes |
| Consumer acquisition strategy and measurement | `docs/strategy/analytics/gtm.md` and its [MPU rules and v1.5 baseline](strategy/analytics/consumer-mpu-v1.5.md) | Growth / Product / Analytics | Acquisition model or measurement-policy changes |
| Merchant SMB growth strategy | `docs/strategy/merchant-plg-growth-v1.md` | Product / Growth / Merchant Engineering | Channel or activation strategy changes |
| Consumer SEO/GEO execution | [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) + linked Issues; `docs/strategy/seo/weekly-growth-report-template.md` defines the recurring scorecard; `docs/project/seo-backlog.md` retains dated delivery evidence | Growth / Product / Analytics | Weekly metrics and bounded experiment review |
| Observability / analytics / attribution / data-plane ownership | `docs/project/observability-and-analytics-contract.md` | Product / Engineering / Growth | Data-plane, schema, attribution, exclusion, dataset/property, or reporting-authority changes |
| Bounded web event semantics | `docs/product/campaign-intelligence/event-taxonomy.md` + `src/lib/analytics-events.ts` | Product / Engineering / Growth | Product event semantics change |
| GA4 operator configuration | `docs/product/campaign-intelligence/ga4-console-checklist.md` | Growth / Analytics | GA4 configuration or reporting-view changes |
| Technical architecture / system shape | `docs/project/architecture.md` | Engineering | Domain, persistence, runtime, or system ownership changes |
| Hosting/runtime ownership | ADR-011 + `docs/operations/hosting-strategy-vercel-cloudflare.md` | Product / Engineering | Provider, cache, route-class, or frontend ownership changes |
| Operations navigation | `docs/operations/README.md` | Product / Engineering | Runbook or production boundary changes |
| Decision precedence | `docs/decisions/README.md` and accepted ADRs | Product / Engineering | A durable decision is accepted or superseded |

Exact implemented route lists, cache eligibility, telemetry/event fields, package versions, and schema fields remain code/generated-manifest authoritative. Documentation owns semantics, stable boundaries, data-plane responsibilities, and operating rules.

## 3. Architecture documentation contract

Architecture governance follows these rules:

1. `docs/project/architecture.md` describes the current stable system shape and ownership boundaries.
2. Accepted ADRs own durable decisions and cannot be silently rewritten by an architecture overview.
3. `docs/operations/hosting-strategy-vercel-cloudflare.md` owns current production hosting responsibility; route/cache code owns exact volatile configuration.
4. `docs/project/observability-and-analytics-contract.md` owns telemetry/data-plane semantics; architecture docs link to it rather than creating a second analytics model.
5. Architecture boundaries should be provider-neutral where the implementation supports it. Example: PostgreSQL is the persistence contract; Neon is the current provider.
6. Historical audits/migration documents are evidence. Merge durable conclusions into an active authority or ADR; do not make the historical file “current” by continual edits.
7. Avoid file-by-file/page-by-page component inventories in architecture authorities. Those lists drift faster than architectural boundaries and belong in code or generated manifests.
8. The active architecture authorities must describe the stable P0.5A–P0.5D boundaries—Public Web versus Consumer App runtime, public prefetch behavior, image-delivery classes, intentional ISR, and the transitional D1 cache position—and record P0.5E's unresolved, evidence-gated status without promoting transient metrics into architecture authority.

## 4. Directory lifecycle

| Location | Default role | Close-out rule |
| --- | --- | --- |
| `docs/product/specs/` | Durable product contract | Update in place; supersede explicitly when behavior changes |
| `docs/product/plans/` | Bounded implementation/validation contracts and dated execution history | Current activation and progress belong to linked Project Issues. Dated plans do not reopen themselves; retain unique evidence and move durable contracts to the relevant authority. |
| `docs/product/audits/` | Point-in-time evidence | Retain when evidence is reusable; do not treat as current priority |
| `docs/audits/` | Cross-cutting engineering/product audits | Retain as evidence; merge durable conclusions into ADRs / architecture / relevant authority |
| `docs/project/` | Cross-cutting current project/technical authorities | Keep small; update in place; do not duplicate with phase reports |
| `docs/product/sales/` | Sales enablement or validation evidence | Review when offer, pricing, product boundary, or canonical Demo behavior changes |
| `docs/strategy/` | Current strategy plus dated supporting research | Dated execution plans expire when their window closes; route durable conclusions into an authority |
| `docs/operations/` | Current runbooks plus migration/incident records | Keep active runbooks small; classify completed migration records through `ARCHIVE.md` |
| `docs/ops/` | Dated release/observation records | Retain as evidence; create a new record for a new observation window |
| `docs/guides/` | Durable how-to guidance | Review against code/config after relevant implementation changes |
| `docs/decisions/` | Durable decisions | Never silently rewrite history; supersede with a newer ADR |
| Any `archive/` directory | Historical context only | Never use as current execution authority |
| Any `evidence/` directory | Raw/summarized verification evidence | Link from the governing plan/incident/audit |

## 5. Required metadata

Every active plan, spec, guide, runbook, or source of truth should include near the top:

- `Status`
- `Owner`
- `Last updated` / `Last reviewed`
- clear scope and authority relationship where not obvious

Recommended lifecycle values:

| Status | Meaning |
| --- | --- |
| Active source of truth | Primary authority for a scope |
| Active plan / playbook | Current bounded work/procedure |
| Measuring / validation | Shipped/prepared; next decision waits on evidence |
| Living supporting reference | Evidence/research informing an authority |
| Draft | Under discussion; not execution authority |
| Resolved incident / permanent guardrail | Closed event retained because it defines a safety rule |
| Superseded | Replaced by named newer guidance |
| Archived historical reference | Context only |

## 6. Creation budget

Before creating a document, answer:

1. Can this update an existing authority/plan/spec instead?
2. What decision or workflow consumes it?
3. Who owns it?
4. What event ends its active life?
5. At close, is it merged, retained as evidence, archived, or deleted?

Avoid parallel “summary / complete / ready / final” documents when the same facts can update an authority or a single dated evidence record.

## 7. Automated audit

Run:

```bash
npm run docs:audit
npm run docs:audit -- --json
npm run docs:audit:strict
```

Use the audit during monthly review and before merging broad documentation-governance changes.

## 8. Historical cleanup checkpoints

Current cleanup work is managed in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3); remaining lifecycle debt is tracked by [#572](https://github.com/franksunye/VisuTry/issues/572). The [2026-12-14 historical backlog audit](audits/2026-12-14-historical-backlog-reconciliation.md) (#563) records document-by-document dispositions following #559. The table below preserves earlier checkpoints; an old Open row is a candidate to reconcile, not an automatically active task or proof that it remains unfixed.

| Priority | Action | State |
| --- | --- | --- |
| P0 | Replace stale full manual catalog with authority registry and directory lifecycle | Done 2026-08-26 |
| P0 | Add repeatable documentation health audit | Done 2026-08-26 |
| P0 | Establish cross-cutting Observability & Analytics authority | Done 2026-09-04 |
| P0 | Remove stale active Campaign Intelligence/logging authorities absorbed by current contracts | Done 2026-09-04 |
| P0 | Architecture documentation governance: rebuild current architecture authority; reconcile Vercel/Cloudflare ownership; make PostgreSQL boundary provider-neutral; move volatile route/cache detail to code; refresh P0.5A–D decisions | **Done 2026-09-13**; P0.5E is unresolved and requires a clean observation window before a D1/root-cause decision |
| P0 | Reconcile Axiom schema-capacity incident | **Containment done 2026-09-04** — bounded transport allowlist is active; longer-term field ownership/classification and optional Commerce dataset split remain P1/deferred |
| P1 | Axiom post-containment field ownership / optional Commerce dataset decision | Open; evidence/audit-gated, no split authorized by documentation alone |
| P1 | GA4 console reconciliation against observed current events/dimensions/key events | Open; operator task, no code change implied |
| P1 | Add missing metadata to active plans/specs/operations/guides | Open; reduce by area, not mass editing |
| P1 | Post-P1-M2 Merchant documentation reconciliation | **Done 2026-09-23** — current Merchant Operating authority added; active authorities refreshed; completed M2/Agent phase plans retained as historical evidence rather than current UX authority |
| P1 | Productized Demo documentation governance | **Done 2026-10-01** — registered Demo as a first-class product capability with Local/Production parity, release impact assessment, and reusable sales/marketing operation |
| P1 | Merchant G4 controlled Pilot closeout | **Done 2026-10-17 / PASS_SCOPED** (#414/#356). Product Plan updated; #353 remains the separate GTM/outreach decision and scorecard authority. Do not silently mark full GA or Live Merchant charge as passed. |
| P1 | Stale Merchant phase plans and completed branch refs | In governance review: no bulk deletion until references/unique evidence and branch merge ancestry are verified; preserve independent Enterprise Factory and paused Next 16 tracks. |
| P2 | Review large Markdown files over 30 KB for extraction/consolidation | Open |
| P2 | Convert operations archive-by-status into physical archive folders only when links/forensic workflows remain clear | Deferred |

### 2026-11-01 Consumer GTM/SEO/GEO closeout

- **Historical November 1 routing:** `docs/strategy/analytics/gtm.md` and the then-active `docs/project/seo-backlog.md` queue; recurring `docs/strategy/seo/weekly-growth-report-template.md`. ADR-014 subsequently moves current execution to Projects while preserving GTM strategy and historical evidence.
- **Stable supporting architecture / commercial direction:** `docs/strategy/commercial-strategy.md` (Consumer and Merchant remain independent product faces) and `docs/strategy/seo/2026-06-30-product-architecture-seo-geo-sync.md` (search-intent page architecture). Do not compress the 13-chapter commercial strategy.
- **Reusable but not automatically active:** distribution kit, directory submission packet, outreach target research, visual SEO production/manifest and community interaction safety docs. Re-evaluate evidence and campaign authority first.
- **Archive-only:** six ended June/July outbound sprint/recovery/Reddit/X/referring-domain plans moved to `docs/strategy/archive/growth/`. Historical KPI, GSC/keyword and conversion reports prominently labeled historical; their figures may not be reused as the current GA4/GSC baseline.
- **Closed evidence:** 2026-08-03 Search→Tool Batch 1 and localization ship notes remain at current paths with explicit Completed status; raw July GSC exports, referring-domain CSVs and dated operational evidence remain preserved.
- **Deferred deletion:** no irreversible deletion of unique traffic, payment, outreach, or SEO evidence. Future pruning requires link/unique-evidence scan and passing `npm run docs:audit:strict` in CI or a full checkout.

## 9. Deletion policy

Delete when a document is:

- duplicate;
- empty;
- fully incorporated into a newer authority with no unique evidence;
- an expired progress/checklist/spec that would mislead current execution and whose unique evidence is already retained elsewhere.

Retain/archive when it contains unique incident, migration, production verification, or decision evidence that may be needed for audit/forensics.

Architecture governance should prefer consolidating current authorities and preserving historical evidence over deleting incident/migration records that explain why a guardrail exists.

## 10. Review checklist

At milestone close or monthly review:

1. Run `npm run docs:audit`.
2. Confirm every authority still describes current reality.
3. Close/archive plans whose decision window ended.
4. Merge durable conclusions from audits/completion reports into authorities.
5. Remove duplicate/empty/fully incorporated documents after confirming no unique evidence remains.
6. Check active docs against runtime code/data-plane boundaries.
7. Check architecture docs against accepted ADRs and provider/route/cache ownership.
8. Update this registry only for authorities, lifecycle rules and explicit cleanup debt.

## Change log

| Date | Change |
| --- | --- |
| 2026-07-08 | Created the original file-by-file inventory and cleanup backlog. |
| 2026-08-26 | Replaced the non-scaling catalog with an authority registry, lifecycle, creation budget and focused cleanup queue per ADR-012. |
| 2026-08-27 | Registered cross-cutting audits and platform/SaaS architecture evidence. |
| 2026-09-04 | Registered the Observability & Analytics Contract; narrowed Campaign Intelligence; removed stale analytics/logging active docs; added Axiom governance work. |
| 2026-09-12 | Added the architecture-documentation contract; consolidated active architecture/hosting authorities; reconciled Axiom cleanup status with the active observability contract. |
| 2026-09-13 | Refreshed the active architecture authorities for P0.5A–D; preserved P0.5E as an evidence-gated observation and kept D1 removal undecided. |
| 2026-09-17 | Reconciled the governance registry with current Merchant Discovery/Activation and Cloudflare production traffic-layer changes; recorded P0.5E as unresolved and retained D1 as `KEEP_FOR_NOW` pending a clean observation window. |
| 2026-09-23 | Registered Merchant Operating Experience and Activation semantics as explicit authorities; reconciled post-P1-M2 active docs and marked completed phase plans as historical/superseded where appropriate. |
| 2026-10-01 | Registered the Productized Demo capability and its Product/Engineering/Growth/Sales ownership, release-impact rule, and Local/Production operating authorities. |
| 2026-10-17 | Closed the scoped Merchant G4/commercial document-governance milestone, registered Demo Owner access, and separated Pilot GTM execution from GA and Enterprise Factory. |
| 2026-11-01 | Consolidated Consumer growth authority/queue/scorecard routing; archived six time-expired outbound plans while preserving unique historical evidence and 2B boundaries. |
| 2026-12-14 | Registered GitHub Projects as the execution authority under ADR-014; retained product/strategy/spec authorities and historical cleanup evidence. |
| 2026-12-30 | Registered the Consumer MPU definition and v1.5 baseline under GTM. |
