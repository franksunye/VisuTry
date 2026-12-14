# Historical Backlog Reconciliation — 2026-12-14

**Status:** Archived historical audit; task destinations verified
**Owner:** Product / Engineering / Growth
**Last updated:** 2026-12-14
**Scope:** Repository-recorded historical work, its disposition and GitHub Project coverage.
**Decision record:** [#563](https://github.com/franksunye/VisuTry/issues/563)

## Outcome

The historical coverage gap following #559 is reconciled: **18 independent bounded tasks were added and 7 existing Issues received missing acceptance criteria.** Every in-scope document version has a disposition. Current work remains in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3); this record is an immutable audit snapshot, not another execution queue.

This establishes ownership of surviving work. It does not mean the newly recovered product, security or documentation work is implemented. No product code, production settings, customer data, entitlements, paid-provider requests or external messages were changed in this audit.

## Coverage and method

Fixed main baseline: `d7cfa38acf6d40f894266f2d6f21d90a1032d880`; tree `3897ca8822fe54acd2ce8d9a48c208842b2afc83`.

| Source | Coverage |
| --- | ---: |
| Current tracked Markdown | 385: 308 under docs, 77 elsewhere |
| Deleted Markdown paths, last version before deletion | 161 |
| Document versions with disposition | **546** |
| Original Issue/PR bodies screened, all states | **562: 128 Issues, 434 PRs** |
| Closed records with follow-up, checklist or boundary signals | **195, all explicitly reviewed** |

Current documents were partitioned without overlap across Growth (113), Merchant (126), Platform (116) and cross-cutting governance (30). Deleted versions were partitioned 28 / 7 / 42 / 84. Candidate claims were checked against current code, successors, accepted ADRs, Issue scope and selected acceptance comments. A missing checkbox, old date, deleted file or closed Issue alone was not sufficient to label work unfinished or complete.

The supplementary ledger retains 334 grouped source dispositions plus 1,757 Growth checkbox/prose appearances. These are overlapping source occurrences, **not a count of unique tasks**. They are consolidated into the task destinations below.

**Limits:** this covers repository-tracked Markdown and recorded Issue/PR bodies. It does not claim to recover unrecorded conversations, lost private notes, every intermediate document revision or every historical comment. For deleted paths, the audit retains the last pre-deletion source commit rather than restoring obsolete files. Historical production claims are scoped to their cited evidence; no fresh production or business validation was implied.

## Recovered tasks

The following is the creation-time disposition only. Priority, role, state and later decisions must be read in Project/Issues.

| Issue | Bounded remaining work | Initial disposition |
| --- | --- | --- |
| [#564](https://github.com/franksunye/VisuTry/issues/564) | Face Analysis first-submit idempotency under concurrent same-key requests or a lost first 202 response | P1 / Ready / Platform |
| [#571](https://github.com/franksunye/VisuTry/issues/571) | Historical credential-revocation receipts and legacy API authorization, including clear-cache and check-session | P1 / Ready / Platform |
| [#565](https://github.com/franksunye/VisuTry/issues/565) | Existing engineering debt: component, dependency and environment-contract decisions | P2 / Backlog |
| [#566](https://github.com/franksunye/VisuTry/issues/566) | AP-5 polling and bounded upload/query/bundle efficiency evidence | P2 / Backlog |
| [#567](https://github.com/franksunye/VisuTry/issues/567) | Axiom field ownership, logging decisions and naturally observed alert delivery | P2 / Backlog |
| [#568](https://github.com/franksunye/VisuTry/issues/568) | Remaining ISR/FOT and transitional D1 evidence/decision | P2 / Backlog |
| [#569](https://github.com/franksunye/VisuTry/issues/569) | Retention/notification promises and storage release-receipt reconciliation | P2 / Backlog |
| [#570](https://github.com/franksunye/VisuTry/issues/570) | Explicit disposition of optional Admin/Storage ideas; activate only on a named recurring operator need | P2 / Backlog |
| [#572](https://github.com/franksunye/VisuTry/issues/572) | Remaining documentation metadata, historical links and useful consolidation | P2 / Backlog |
| [#573](https://github.com/franksunye/VisuTry/issues/573) | Public marketing localization residuals, with one bounded correction batch | P2 / Backlog |
| [#574](https://github.com/franksunye/VisuTry/issues/574) | Existing Reddit human-review-and-publish operation and real publication receipts | P2 / Backlog |
| [#575](https://github.com/franksunye/VisuTry/issues/575) | Consented offline Detector quality baseline; paid Advisor evidence kept as a separate stratum | P2 / Backlog |
| [#576](https://github.com/franksunye/VisuTry/issues/576) | Demand/scope decision for privately comparing existing completed results | P2 / Backlog |
| [#577](https://github.com/franksunye/VisuTry/issues/577) | Merchant OAuth list/revoke experience, expired-artifact lifecycle, PostgreSQL protocol and selected-client evidence | P2 / Backlog |
| [#578](https://github.com/franksunye/VisuTry/issues/578) | Catalog upload ownership, historical references and safe unreferenced-media lifecycle | P2 / Backlog |
| [#579](https://github.com/franksunye/VisuTry/issues/579) | Existing Store/Campaign Fit Profile and progression-string localization | P2 / Backlog |
| [#580](https://github.com/franksunye/VisuTry/issues/580) | Lossless decimal-dimension and technical-source-fact decision | P2 / Backlog |
| [#581](https://github.com/franksunye/VisuTry/issues/581) | DecisionResult and persisted-policy lifecycle, versions and compatibility | P2 / Backlog |

The two Ready items have a **2026-12-21 Asia/Shanghai decision checkpoint**, not a release promise. The other sixteen are not committed parallel implementations.

## Existing tasks strengthened

| Issue | Missing acceptance now explicit |
| --- | --- |
| [#514](https://github.com/franksunye/VisuTry/issues/514) | Producer → event → parameters → actual GA4 definitions/report chain; separate Consumer, Commerce Discovery and Merchant Activation views |
| [#560](https://github.com/franksunye/VisuTry/issues/560) | JA still-photo camera/library controls and actual iOS/Android file, permission and fallback checks |
| [#532](https://github.com/franksunye/VisuTry/issues/532) | Old release/recrawl outcomes, visual QA receipts, ES intent-owner decision and remaining EN article-template copy |
| [#543](https://github.com/franksunye/VisuTry/issues/543) | Return to the paid report, server-confirmed unlock and legitimate payment/cohort denominators |
| [#353](https://github.com/franksunye/VisuTry/issues/353) | Assisted/unassisted/unknown First Value, independent shopper cohorts and static-product-link measurement limits |
| [#359](https://github.com/franksunye/VisuTry/issues/359) | The same assistance-provenance contract; Catalog media lifecycle explicitly separated into #578 |
| [#472](https://github.com/franksunye/VisuTry/issues/472) | Separate operational observer acceptance, schema compatibility and disabled-until-proven boundary |

## Important reconciliations

- **Submit admission differs from completion settlement.** #555's same-task completion transaction does not prove same-key first POST deduplication. #564 owns that exact residual.
- **Closed does not imply merged.** #445 was stopped; #446/#447 were closed without merging. Their private-Blob identity proposal is not described as delivered. Existing protected read/DTO capability remains separately acknowledged.
- **Scoped commercial acceptance stays scoped.** #414 is PASS_SCOPED, not a blanket production, live-payment or arbitrary-URL claim. #517 remains HOLD; the Factory Draft stack remains uncommitted.
- **Historical R2 gates require reconciliation, not another rollout.** A cross-session report of December 1–2 full rollout was not independently revalidated here. #569 owns the receipt/old-document reconciliation and does not authorize another canary, cleanup or migration.
- **Security evidence remains bounded.** The clear-cache route lacks a route authorization check and middleware excludes API paths in the fixed baseline. Production reachability/WAF and misuse were not investigated. Historical credential deletion does not establish revocation; no secret values are republished.
- **Old expansion plans are explicitly stopped or conditional.** Bulk synonym/model/brand SEO pages, unsupported official-brand inventory, speculative reseller/voucher expansion, broad external APIs, exact physical-fit promises and multi-location tooling are not reactivated. Each source retains its successor or concrete customer/evidence trigger.
- **User strategy is preserved.** Google acquisition does not wait for payment proof; free on-device Detector and paid Advisor boundaries stand. Only one bounded conversion experiment may run. #508 remains P2 non-blocking. Merchant-owner acquisition and shopper Store/Campaign activity retain separate denominators.

## Project verification snapshot

Chrome readback covered all six Workstream filters and their displayed Status, Priority, Role and Review date fields. At the recorded checkpoint, **64 Project cards** included **all 59 open repository records (47 Issues, 12 PRs)** and five previously closed records. No open record or required field was missing; every active item had a review date. #563 was still In progress while evidence was being committed. Its subsequent closure is recorded on the Issue and Project, not retroactively asserted in this snapshot.

| Workstream | Cards at readback |
| --- | ---: |
| Consumer Acquisition | 8 |
| Consumer Revenue | 3 |
| Merchant Growth | 7 |
| Product Engineering | 25 |
| Platform Reliability | 18 |
| Governance | 3 |

## Documentation quality boundary

Execution ownership is reconciled; the docs tree is not claimed to be debt-free. The existing documentation audit reports zero canonical-authority issues, 136 metadata candidates, 19 large Markdown files and 19 historical broken links. #572 owns classification and targeted cleanup; an evidence/archive file is not automatically an active-document metadata defect. The remaining architecture priority pointer was corrected to ADR-014/Project in this change.

## Reproducible evidence

- [Manifest and coverage limits](evidence/2026-12-14-historical-backlog/manifest.json)
- [546 document dispositions](evidence/2026-12-14-historical-backlog/document-dispositions.json)
- [Source candidate decisions and proof](evidence/2026-12-14-historical-backlog/candidate-dispositions.json)
- [Supplementary Growth source lines](evidence/2026-12-14-historical-backlog/growth-source-lines.json)
- [562 Issue/PR screening and dispositions](evidence/2026-12-14-historical-backlog/issue-pr-dispositions.json)
- [Task mutations](evidence/2026-12-14-historical-backlog/task-mutations.json)
- [Project field readback](evidence/2026-12-14-historical-backlog/project-readback.json)
- [Validation results and remaining docs debt](evidence/2026-12-14-historical-backlog/validation.json)

Checks: exact current/deleted manifest coverage, no duplicate document identities, all 195 closed follow-up signals disposed, all open Issue/PR numbers matched to Project, required fields and active review dates populated, no credential-like values copied into evidence, and strict documentation audit. This docs-only audit does not rerun product tests or production operations.
