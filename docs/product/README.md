# VisuTry Product Documentation

**Status:** Active product documentation guide
**Created:** 2026-07-08
**Last updated:** 2026-12-14
**Owner:** Product
**Review cadence:** Weekly in Projects; monthly for document structure.

---

## 1. Purpose

This folder contains VisuTry's product planning and product specification documents.

This documentation explains product intent, behavior and validation contracts. Current goals, priority, responsibility and delivery state are managed in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and linked Issues; see [ADR-014](../decisions/ADR-014-github-projects-execution-source-of-truth.md).

---

## 2. Key Documents

| Document | Purpose | Status |
| --- | --- | --- |
| [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) | Current goals, priorities, work state and review dates; linked Issues carry next action, acceptance and evidence. | Execution source of truth. |
| `docs/product/product-plan.md` | Product North Star, standing capability boundaries and historical planning context. | Active product-direction reference; no parallel task board. |
| `docs/product/specs/` | Detailed specs for individual product capabilities. | Created as needed. |
| `docs/product/specs/merchant-operating-experience.md` | Current Merchant human operating experience, Activation/Operating boundary, IA, lifecycle and Human/Agent responsibility contract. | **Active source of truth for Merchant operating behavior.** |
| `docs/product/specs/visutry-demo-capability.md` | Productized Demo ownership, Local/Production parity, product-upgrade obligations, and sales/marketing reuse. | **Active source of truth for Demo product behavior and lifecycle.** |
| `docs/product/plans/market-facing-productization-plan.md` | Historical Reference Factory → Discover/distribution → Business Website sequence. | **Historical; retained as supporting productization evidence.** |
| `docs/product/plans/product-advantage-gate.md` | Consumer Distribution, Merchant Experience, and Agent-Native pre-outreach evidence gate. | **Supporting evidence/gate; not the current engineering phase after P1-M2 closure.** |
| `docs/product/plans/pilot-delivery-factory-plan.md` | Five-brand Reference portfolio and repeatable assisted delivery model. | **Factory core complete; retained as delivery contract.** |
| `docs/product/business-website-ia-and-copy.md` | Business Website product truth, IA, claims, Pilot and CTA baseline. | **Implemented baseline; v1.2 visual brief is current.** |
| `docs/product/business-website-v1.2-layout-and-visual-system.md` | Current `/business` layout and production visual asset contract. | **v1.2 shipped.** |
| `docs/product/plans/agent-native-merchant-self-service.md` | Historical Agent-native implementation plan. | **Implemented historical plan; current UX authority is Merchant Operating Experience spec.** |
| `docs/product/plans/universal-agent-access.md` | Remote MCP OAuth architecture, production evidence, compatibility and external-Pilot limitations. | **Codex Golden Path passed; external hardening remains.** |
| `docs/product/sales/visutry-sales-readiness-audit-2026-08-12.md` | Dated founder-led outreach/readiness evidence; current Demo execution is governed by the productized Demo spec and current commercial terms must be re-checked before reuse. | **Dated supporting sales evidence.** |
| `docs/product/specs/visutry-store-engineering-foundation.md` | Mandatory Store/Commerce architecture, tenancy, usage, privacy, idempotency and test constraints. | **Implemented baseline; still mandatory.** |
| `docs/product/specs/visutry-store-mvp.md` | Acceptance contract for a real merchant Pilot. | **Technical core implemented; real merchant acceptance pending.** |
| `docs/ops/store-d0-production-verification-2026-08-05.md` | Immutable historical D0 production evidence. | **Historical evidence, not current execution state.** |
| `docs/product/campaign-intelligence/README.md` | Event contract, implementation ledger, GA4 dashboard spec, and console runbook. | **Phases 1–3 shipped; GA4 observation/configuration pending.** |

---

## 3. Product Planning Rules

1. GitHub Projects and linked Issues define current priority and sequencing within approved strategy and product boundaries.
2. Specs define detailed behavior and acceptance criteria.
3. Strategy documents explain why; product specs define behavior; Projects identifies the next approved work.
4. Meaningful engineering work needs a linked Project Issue with scope and acceptance, plus the applicable approved specification or decision.
5. Review priorities and progress in Projects; keep the product direction document focused on durable intent and boundaries.
6. When an approved implementation plan exists for a scoped initiative, engineering should follow its gates and work breakdown rather than infer sequencing from older roadmap documents.
7. Store merchant-facing wording, outreach, pilot packaging, and sales claims should follow `docs/product/sales/visutry-store-sales-pitch.md` so Sales does not outrun implemented product boundaries.
8. Follow the November 3 Merchant PLG direction for SMB growth. Historical Product Advantage/G4 evidence remains bounded; actual external outreach requires its existing explicit approval and is a separate assisted path.
9. Treat the canonical Demo as a maintained product capability: Demo-relevant product changes must classify impact and keep the supported Local/Production journey materially aligned.

---

## 4. Current Merchant execution rule

P1-M2 Merchant Operating Experience is **Product / UX / Production Accepted / Closed** at main SHA `3c29d56cce1c380bef42c3f9e99dd25f95ac8724`.

The production baseline is now:

```text
Activation
first product → Catalog ready → Store draft → private Store Preview (First Value)

Operating
Home | Catalog | Store | Campaigns | Analytics
More: Integrations | Plan & Usage | Settings
```

Current principle:

> **Self-service first. Agent-operable by design. Human-light over time.**

The Human UI and Agent/MCP share canonical application/domain capabilities. Agent connection is optional and consequential actions remain approval-bounded.

**Current growth direction:** the November 3 [Merchant PLG strategy](../strategy/merchant-plg-growth-v1.md) sequences Merchant SEO/GEO → self-service activation → gated Shopify research. Current execution and readiness are tracked in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3); P1-M2 is a shipped baseline, not a perpetual new-work gate. Older Product Advantage, D0, Factory and Agent-native plans remain supporting evidence/history unless a current Issue explicitly reactivates bounded work.

Engineering should start with:

1. [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and its scoped Issue, then `docs/product/product-plan.md` for product boundaries
2. `docs/product/specs/merchant-operating-experience.md`
3. the relevant durable Merchant/Commerce spec
4. `docs/project/architecture.md`
5. the scoped plan/gate only after Product/Lead authorizes it.

Do not add generalized Campaign Builder, CRM, Shopify integration, revenue attribution, or another platform layer merely because P1-M2 is complete. Promote only repeated, evidenced merchant pain into new scope.

For sales/rehearsal/content work, start with `docs/product/specs/visutry-demo-capability.md`; use the canonical Demo repeatedly rather than creating ad-hoc prospect-specific product branches.

---

## 5. Recommended Spec Template

Each product spec should include:

```markdown
# Feature Name Spec

**Status:** Draft / Ready / In Progress / Shipped
**Owner:** Product / Engineering
**Created:** YYYY-MM-DD
**Last updated:** YYYY-MM-DD

## 1. Problem
## 2. Goal
## 3. Non-goals
## 4. User flow
## 5. Functional requirements
## 6. Data / events
## 7. UX notes
## 8. Edge cases
## 9. Acceptance criteria
## 10. Open questions
```

---

## 6. Current Product Focus

The broad product focus remains defined in:

- `docs/product/product-plan.md`

For 2B specifically, read the Merchant PLG strategy and the current Project Issue alongside approved architecture/spec documents. Dated D0 and Factory plans remain useful evidence but do not override the current execution board.

Do not infer current product priority or merchant positioning only from older dated roadmap documents.
