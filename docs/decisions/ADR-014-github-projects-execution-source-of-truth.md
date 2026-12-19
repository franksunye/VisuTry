# ADR-014: GitHub Projects Owns Goals and Execution State

**Status:** Accepted
**Date:** 2026-12-14
**Owner:** Product / Engineering / Growth
**Supersedes:** [ADR-003](ADR-003-product-plan-execution-source-of-truth.md) for current execution ownership
**Decision record:** [Issue #559](https://github.com/franksunye/VisuTry/issues/559)

## Context

VisuTry's goals, task queues and delivery status have been split across Issues, PRs, product plans, SEO backlogs and research notes. Dated plans can still appear current after releases or strategic changes. The user has directed the team to move work goals and items into GitHub Projects and clarify documentation ownership.

## Decision

[VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) is the single execution entry for VisuTry. Reuse existing Issues and PRs; do not create duplicate work for different views.

| Record | Owns |
| --- | --- |
| GitHub Project | Current goals, priority, workstream, responsible role, execution status and review date |
| Linked Issue | Problem/outcome, scope, next action, acceptance, dependencies, evidence links and result decision |
| Linked PR | Implementation, review, tests and release evidence |
| Strategy / product specs / ADRs | Durable direction, behavior, boundaries, measurement policy and architecture |
| Dated research / operations records | Reproducible evidence and historical decisions, without a parallel active task queue |

### Operating model

The agreed configuration is:

- **Workstream:** Consumer Acquisition, Consumer Revenue, Merchant Growth, Product Engineering, Platform Reliability, Governance.
- **Status:** Backlog, Ready, In progress, Review, Measuring, Blocked, Done.
- **Priority:** P0, P1, P2. P0 is reserved for urgent material failures or explicitly approved critical work; growth work is not automatically P0.
- **Role:** the accountable working role; GitHub assignees identify actual people when known. An agent role is not a fabricated GitHub account or a claim of active staffing.
- **Review date:** the next decision checkpoint. Measurement windows start from the relevant delivery/crawl/cohort event, not an arbitrary calendar promise.
- **Views:** Overview, Google Acquisition, Consumer Revenue, Merchant PLG, Product & Platform, Review & Measurement, All items.

These definitions are the adopted management contract. Completion of configuration and task migration is verified in #559; this decision alone is not proof that every UI field or item has been populated.

### State and evidence

Backlog is uncommitted work; Ready has a clear next step and acceptance; In progress is actively being worked; Review awaits verification or a decision; Measuring awaits the bounded business readout; Blocked names a concrete dependency; Done meets the scoped acceptance and records the result.

Engineering delivery and business validation are separate. A merged PR does not establish growth or payment improvement. Growth work records SCALE / MODIFY / STOP / INCONCLUSIVE with window and source definitions; insufficient evidence must not be called success. An outcome task may close with a documented STOP or bounded INCONCLUSIVE decision and an explicit disposition of remaining work.

### Strategy and authority boundaries

- Consumer acquisition follows `docs/strategy/analytics/gtm.md`, especially **Organic acquisition aperture**. Google traffic expansion is not gated on proving paid conversion first.
- Consumer paid-quality work remains separate; at most one bounded conversion experiment runs at a time. Free on-device Detector and paid Advisor boundaries remain intact.
- Merchant SMB follows `docs/strategy/merchant-plg-growth-v1.md`: Merchant SEO/GEO → self-service activation → gated Shopify research. Merchant acquisition and shopper traffic to Store/Campaign are separate outcomes. Assisted/outbound work remains a separately authorized exception.
- Product specs, accepted architecture decisions, privacy, billing, production-release and external-publication permissions remain in force. A Project status does not expand authorization.

## Migration and maintenance

1. Add each current goal and work item once, reuse its existing Issue/PR and preserve links to evidence.
2. Reconcile old statuses with actual delivery and latest decisions. Preserve historical receipts; do not automatically reactivate every old unchecked box or mark unresolved work Done.
3. Use documents for durable strategy, design, operating guidance and proof. Replace competing live queue claims with a Project link and a dated-history label.
4. Update the Issue and Project when scope, state, next action or review date changes. Review priorities and measurement decisions weekly; do not copy the same status table back into multiple documents.
5. Create a new document only for reusable knowledge or substantial evidence. Ordinary tasks belong in Issues. Follow ADR-012 for lifecycle and link integrity.

## Consequences

Contributors have one place to inspect current work, while strategy and specifications remain stable. Task migration must be verified; merely creating the Project does not complete it. Historical plans remain readable without silently controlling today's priorities.

## Related documents

- `docs/README.md`
- `docs/document-inventory.md`
- `docs/product/product-plan.md`
- `docs/strategy/analytics/gtm.md`
- `docs/strategy/merchant-plg-growth-v1.md`
- [ADR-012](ADR-012-scalable-documentation-governance.md)
