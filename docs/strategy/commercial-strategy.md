# VisuTry Commercial Strategy

**Status:** Active source of truth
**Created:** 2026-07-08
**Last updated:** 2027-01-02
**Owner:** Product / Strategy
**Scope:** Commercial direction, product packaging, target customer layers, and the relationship between VisuTry's consumer, prosumer, and B2B strategies.


## Foundation Deck V5.2

**Strategic baseline adopted 2027-01-02** · [Public deck, 24 slides and 5 technical appendices](VisuTry-Foundation-Deck-V5.2-public.pdf)

VisuTry is an **Eyewear Intelligence Company**. Our product is an **AI Eyewear Decision Platform**. Advisor helps people narrow a purchase. Stylist helps them explore a look for an occasion. They share face analysis, frame knowledge, try-on and comparison.

| Slides | What to take from them |
| --- | --- |
| 01–07 | Consumers have paid for bundled services. Usage alone cannot establish willingness to pay separately for styling. The merchant workflow has passed a scoped internal review. |
| 08–14 | Personalized Eyewear Intelligence is the technical direction. Verify the exact frame and color, protect visual fidelity and learn from confirmed choices with permission. Test on unfamiliar shoppers and frames against simple rules. [Frame knowledge base](research/frame-knowledge/README.md) |
| 15–21 | The Campaign Engine is the primary commercial hypothesis. The Light Edit is fictional. A sponsor can fund access and define an assortment but cannot purchase rank. A shopper can reject every option. Merchant agent access exists. Independent agent preference for cross-store advice remains unproven. |
| 22–24 | Consumer payment and successful delivery come first. Test one paid campaign and a separate styling offer. Only expand after measuring repeat demand and contribution. |
| A1–A5 | Current application boundaries, runtime paths, records, hosting and pilot readiness. [Architecture](../project/architecture.md) and the [analytics contract](../project/observability-and-analytics-contract.md) govern implementation. |

### First 90 days

These are proposed tests from the deck. [Goals & Delivery](https://github.com/users/franksunye/projects/3) owns execution under [ADR-014](../decisions/ADR-014-github-projects-execution-source-of-truth.md). This baseline grants no authorization to build, contact merchants, collect new data, change prices or launch a campaign.

| Window | Question | Decision evidence |
| --- | --- | --- |
| Days 1–30 | Do paying consumers receive what they bought? Can a pilot be measured? | Check payment, entitlement and retrieval by device, language and entry point. Identify authorized products, a control page, comparable traffic, order and return records and a review window. |
| Days 31–60 | Will one brand pay for a bounded launch? Will consumers pay for styling separately? | Target one externally paid fixed-scope campaign. Reconcile a simulated usage statement without charging by usage. Count separate styling purchases and check the existing paid paths. |
| Days 61–90 | Does the launch create enough incremental value for another booking? | Compare net orders per eligible visitor against the control after returns. Deduct direct costs, partner share and delivery time. Report a paid new campaign separately from a top-up or renewal. Incomplete evidence stays inconclusive. |

**Consumer measure.** Keep [monthly paying users](analytics/consumer-mpu-v1.5.md) as the single Consumer north star. The month-three target is 40 report or try-on payers plus 5 additional distinct styling payers. Exclude sponsor-only sessions. Report delivery and refunds alongside the count.

**Campaign measure.** A generated image, a human view, a confirmed choice and an incremental sale are different events. The proposed unit is one shopper-requested comparison actually seen per eligible campaign session. Exclude retries, repeat views, route changes and agent prefetches. For rebooking, divide brands paying for a new launch by paying brands whose agreed rebooking window has elapsed. Report no eligible cohort as unavailable.

**Scope.** Keep the [SMB self-service strategy](merchant-plg-growth-v1.md) as the merchant acquisition path. A bounded paid launch tests a different buyer decision. Registration, private preview, subscription renewal and campaign rebooking remain separate outcomes. Defer broad agent distribution, a mass catalog and an advertising network pending evidence.

**Public edition.** The January 2027 internal deck remains the financial reference. The cover identifies the public edition. Slides 07, 17–19 and 24 omit monetary figures and preserve the decision logic. The scenarios are planning assumptions, not realized results or price commitments.

## 2026-11-03 Merchant SMB Growth Decision

The Merchant **SMB growth model** is now **product-led self-service**. Two candidate scalable acquisition channels are (1) Merchant-intent SEO/GEO to VisuTry Business pages and (2) Shopify App Store / marketplace discovery. Both should converge on the same low-support activation journey: eligible Merchant signup/install → first usable Catalog item → **private Store preview (A6)** → explicit publish → real shopper decisions → paid retention. Founder-led outreach, assisted Pilot, and manual technical onboarding are **not the P0 SMB growth model**. They remain separate enterprise/exception paths.

The active SMB strategy is [Merchant Self-Service Growth Strategy — PLG v1](merchant-plg-growth-v1.md). Current goals and execution state are managed in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and linked Issues under [ADR-014](../decisions/ADR-014-github-projects-execution-source-of-truth.md); the [dated baseline and research](merchant-plg-baseline-2026-11-03.md) remains evidence, not market validation. No Shopify integration or public listing is claimed shipped, and no Merchant price or Consumer product contract changes are authorized by this decision.

---

## 1. Purpose of This Document

This document is the top-level commercial strategy source of truth for VisuTry.

It does not replace the existing execution plans, SEO/GEO plans, B2B roadmap, free detector commercialization plan, or commercial benchmark notes. Instead, it defines the shared strategic logic that those documents should follow.

External market references, competitor notes, revenue hypotheses, and benchmark details belong in `docs/strategy/commercial-benchmarks.md`, not in this document.

The key questions answered here are:

1. Who should VisuTry ultimately serve?
2. What role should the consumer product play?
3. Why is consumer subscription not the strongest primary monetization path?
4. How should Face Shape Detector, Glasses Advisor, Virtual Try-On, and Frame Compare be assembled into commercial workflows?
5. What is VisuTry Store ultimately selling to merchants?
6. How should Store support both human traffic and AI-agent traffic?
7. Which existing strategy documents remain active, supporting, or historical?
8. What should the next product and GTM work optimize for?

---

## 2. Current positioning

Company and product positioning under [Foundation Deck V5.2](#foundation-deck-v52):

> **VisuTry is an Eyewear Intelligence Company. Its AI Eyewear Decision Platform serves consumers and merchants.**

North Star:

> **Help people make better eyewear decisions, and help merchants turn those decisions into measurable commerce outcomes.**

The product has two independent but reinforcing faces:

- **Consumer — Discovery → Decision**
- **Merchant — Discovery → Decision → Intent**

Consumer is not merely an acquisition funnel for B2B. It is a standalone eyewear-decision product with Face Analysis, recommendation, Virtual Try-On, Compare, traffic/SEO/AI discovery, and Consumer payment/product validation.

Merchant reuses the same decision capabilities in a commerce context through Catalog, Store, Campaigns, Analytics, Integrations/Agent access, and measurable shopper intent.

## 3. Current Strategic Context

VisuTry currently has several validated product assets:

- Free or low-friction face-shape detection.
- Login-based AI face analysis and glasses recommendation.
- Single glasses virtual try-on.
- Multi-frame comparison.
- A preset library of common frames.
- User dashboard for try-on, payment, and analysis records.
- Stripe-based credits and subscription infrastructure.
- SEO/GEO, analytics, and external distribution plans.

The current public product path is:

> Face Shape Detector → Glasses Advisor → Virtual Try-On → Frame Compare

This path should remain the public consumer-facing product architecture unless new evidence invalidates it.

Each product answers a distinct user question:

| Product | User question | Commercial role |
| --- | --- | --- |
| Face Shape Detector | What is my likely face shape? | Free acquisition and activation. |
| Glasses Advisor | Which frame directions are worth trying, and why? | Deeper recommendation and paid guidance. |
| Virtual Try-On | How does one specific product image look on my photo? | Visual proof and credits revenue. |
| Frame Compare | Which of several candidate frames looks best side by side? | Repeat usage, decision support, and credits revenue. |

---

## 4. Core Commercial Thesis

VisuTry should not be positioned primarily as a consumer subscription product.

The stronger commercial thesis is:

> Use the consumer product to capture high-intent eyewear decision demand, then convert the same capabilities into professional and merchant workflows where repeated usage, customer service, sales conversion, and measurable purchase intent justify recurring payment.

In practical terms:

1. **2C is an independent decision product and acquisition surface.**
   Free detector/face analysis, recommendation, one-time report, credits pack, try-on, comparison, and shareable results help consumers make real eyewear decisions while also creating traffic, usage evidence, product proof, and lightweight revenue. Consumer value does not depend on a later Merchant conversion.

2. **Prosumer is the service workflow layer.**
   Eyewear stylists, image consultants, and small service providers can use VisuTry repeatedly for client recommendations and report generation.

3. **B2B is the primary recurring-revenue layer to validate.**
   Optical stores, eyewear sellers, DTC eyewear brands, Shopify/WooCommerce merchants, and agencies need tools that improve shopper confidence, shortlist frames, create purchase intent, and connect that intent to revenue.

4. **Storefront is the delivery surface; the larger business is the AI Commerce / Campaign Engine.**
   The hosted Store is the simplest way to deliver and validate the workflow. The long-term product is not a merchant website builder. It is a conversion layer that can power campaign-specific shopper experiences across hosted pages, ecommerce sites, ads, social traffic, email, QR, and future agent channels.

5. **The durable moat is workflow + intent intelligence, not image generation alone.**
   Basic virtual try-on can be copied. Harder-to-copy value comes from merchant onboarding, frame intelligence, recommendation logic, shopper intent, attribution, privacy trust, campaign optimization, analytics, and eventually agent-ready commerce interfaces.

Merchant commercial thesis:

> **VisuTry's Merchant product is an AI commerce decision and conversion layer for eyewear, designed to turn human and AI-agent traffic into measurable shopper intent and, when trustworthy commerce data exists, measurable commercial outcomes.**

This Merchant thesis is subordinate to the company-level North Star above; it does not replace the standalone Consumer product.

---

## 5. What Is Already Proven

Current evidence should be interpreted conservatively but clearly.

### 5.1 Paid consumer evidence

From 2026-06-23 through 2026-07-26, VisuTry recorded 10 completed USD 2.99 Credits Pack payments from 10 distinct user records, for USD 29.90 in gross transaction value. The paid behavior is concentrated in glasses try-on rather than broad universal try-on categories.

This supports the following conclusion:

> Users are willing to pay for a lightweight, no-subscription eyewear decision tool when they have immediate intent.

The current evidence does not yet support a subscription-first consumer model.

### 5.2 Workflow evidence

Two consumer usage patterns matter commercially:

1. **Frame comparer:** a user compares many frames before deciding.
2. **Specific-frame validator:** a user wants to test one product image, screenshot, or frame from a store/email before buying.

Both patterns are directly relevant to merchant workflows.

### 5.3 Technical evidence

VisuTry already has reusable commercial infrastructure:

- AI try-on task pipeline.
- Image upload and storage.
- Asynchronous processing and polling.
- Result history and sharing.
- Quota and Stripe payment logic.
- Admin visibility.
- Face-landmark geometry foundation.
- Frame recommendation and comparison product concepts.
- Merchant Store D0 with merchant catalog, anonymous session, recommendation, try-on, compare, intent, and insight foundations.

This means the core commercial unit is no longer only an image-generation unit. The more valuable unit is:

> Shopper intent + merchant catalog → personalized recommendation → visual validation → measurable conversion signal.

### 5.4 AI discovery evidence

VisuTry already receives meaningful AI-assistant referral traffic in addition to search traffic.

This should be treated as an early operating signal, not proof of a finished channel strategy:

> AI assistants and future shopping agents are becoming an additional acquisition surface that Store should be designed to understand, attribute, and eventually serve directly.

---


### Current Merchant operating evidence

The human Merchant Operating Experience is now production-accepted. Home, Catalog, Store, Campaigns, Analytics, Integrations, Plan & Usage, and Settings have completed bounded Production acceptance on VisuTry's own validation tenant.

This proves the current operating product can be used in Production under the accepted lifecycle and tenant boundaries. It does **not** prove external merchant adoption, paid B2B demand, revenue uplift, or merchant endorsement. Those remain separate commercial evidence questions.

## 6. What Is Not Working as the Primary Strategy

### 6.1 Consumer subscription-first pricing

Ordinary consumers do not usually need glasses try-on every month. Their job is episodic:

- choose glasses;
- validate a few frames;
- compare candidates;
- buy or visit a store.

This makes a monthly or annual consumer subscription difficult to justify as the default commercial path.

Subscriptions can remain available, but they should not be the main story for casual shoppers.

### 6.2 Isolated face analysis as a paid product

A paid face analysis report can work for high-intent users, but basic face-shape identification is increasingly a free acquisition job.

The free detector should answer the first question quickly:

> What is my likely face shape?

Paid value should come from the next decision layers:

- deeper glasses recommendation;
- specific-frame try-on;
- multi-frame comparison;
- saved history;
- shareable report;
- merchant or consultant workflow.

### 6.3 Page-count-first SEO

Older plans to generate 1000+ pages should not be treated as the first commercial priority.

The current priority is not more pages by default. It is a tighter commercial loop:

> qualified traffic → useful decision experience → recommendation / try-on / compare → intent → conversion.

Programmatic SEO may still matter later, but only when each page has a distinct user intent, clear product continuation, and enough quality to avoid thin-page risk.

### 6.4 Generic merchant storefront positioning

VisuTry should not compete primarily as a generic ecommerce storefront, website builder, EHR/PMS replacement, inventory ERP, or CRM.

Those categories create heavy integration and implementation requirements while moving VisuTry away from its strongest differentiated asset: eyewear decision intelligence.

The Store product should sit between traffic and commerce:

```text
Traffic / Audience
      ↓
VisuTry AI Commerce Experience
      ↓
Recommendation / Try-On / Compare
      ↓
Purchase Intent
      ↓
Merchant Commerce System
```

---

## 7. Target Customer Layers

### 7.1 Consumer: Free entry + one-time / credits conversion

Consumers are still important, but their role is not primarily recurring subscription revenue.

Consumer product role:

- capture search demand;
- prove product value quickly;
- collect behavior data;
- convert high-intent users to one-time reports or credits packs;
- generate shareable assets and SEO/GEO signals.

Recommended consumer monetization:

| Product | Role |
| --- | --- |
| Free Face Shape Detector | Acquisition and trust. |
| One-time Style / Advisor Report | Paid guidance for higher-intent users. |
| Credits Pack | Main casual paid product for try-on and comparison. |
| Subscription | Secondary option for heavy users only. |

### 7.2 Prosumer: Stylists and eyewear consultants

Prosumer users may include:

- eyewear stylists;
- personal image consultants;
- boutique fashion consultants;
- optician-adjacent advisors;
- creators who provide styling recommendations.

Their likely workflow:

1. Upload or receive a client photo.
2. Generate face-shape and style direction.
3. Upload or choose multiple candidate frames.
4. Generate try-on and comparison results.
5. Send a client-facing report link or PDF-like page.
6. Repeat for the next client.

Prosumer product opportunity:

> VisuTry Studio: a client recommendation workspace for eyewear styling and visual decision support.

Key capabilities:

- client profiles;
- report links;
- saved recommendations;
- multi-frame comparison;
- advisor notes;
- branded or semi-branded deliverables.

### 7.3 B2B: Optical stores, eyewear sellers, and commerce merchants

B2B users may include:

- independent optical stores;
- small eyewear retailers;
- DTC eyewear brands;
- Shopify eyewear stores;
- WooCommerce eyewear stores;
- Instagram/TikTok eyewear sellers;
- online sellers with limited technical resources.

Their commercial job is not entertainment. Their job is:

> Turn qualified traffic into confident shoppers, measurable purchase intent, and more revenue.

B2B product opportunity:

> **VisuTry Store: an AI Commerce / Campaign Engine for eyewear merchants.**

The hosted merchant Storefront remains the first delivery surface, but it should be treated as one deployment mode of a broader engine rather than the final product definition.

Core capabilities:

- merchant identity and catalog;
- AI frame intelligence;
- shopper face/style understanding;
- merchant-specific recommendation;
- virtual try-on and frame compare;
- purchase-intent capture;
- source / campaign attribution;
- conversion-oriented merchant analytics;
- agent-ready product and campaign surfaces;
- hosted experience first, widget / platform / API surfaces later when justified by demand.

### 7.4 Partner channel: agencies, resellers, and platform wrappers

Partner users may include:

- Shopify/WooCommerce agencies;
- boutique ecommerce implementers;
- eyewear/fashion marketing agencies;
- regional resellers;
- commerce platforms or vertical SaaS providers.

Partner strategy should be cautious.

The goal is not to build bespoke white-label systems too early. The better path is:

1. Use generic hosted campaign/store flows as the core.
2. Allow co-branding or reseller rollout only where it supports real merchant distribution.
3. Keep privacy boundaries strict: partners should not access raw end-user face images by default.
4. Avoid partner-specific engineering unless there is active demand and a clear path to recurring revenue.

---

## 8. Product Packaging Direction

### 8.1 VisuTry Free

Purpose:

- acquire consumer traffic;
- build trust;
- produce activation data;
- route users into Advisor, Try-On, Compare, or content.

Includes:

- free face-shape estimate;
- browser-side processing where applicable;
- basic frame direction suggestions;
- continuation CTAs.

Does not include:

- deep VLM report by default;
- unlimited generated try-ons;
- saved long-term history by default;
- merchant workflows.

### 8.2 VisuTry Report / Glasses Advisor

Purpose:

- deepen personalized recommendation;
- convert users who want more than a face-shape label;
- create a bridge into try-on and comparison.

Includes:

- AI-generated glasses recommendation report;
- frame direction explanation;
- style guidance;
- top frame directions;
- continuation into try-on.

Pricing direction:

- one-time unlock or credit-based usage;
- not subscription-first.

### 8.3 VisuTry Credits Pack

Purpose:

- main casual paid product;
- supports repeated try-on and comparison;
- low-friction purchase.

Positioning:

> Continue comparing frames with a one-time credits pack. No subscription required.

### 8.4 VisuTry Studio

Target:

- stylists;
- consultants;
- service professionals;
- small creators providing eyewear or image advice.

Purpose:

- repeatable client workflow;
- recommendation report generation;
- visual comparison deliverables.

Possible pricing:

- monthly plan;
- usage-based bundle;
- report quota.

### 8.5 VisuTry Store / Campaign Engine

Target:

- independent optical stores;
- eyewear sellers;
- DTC brands;
- social sellers;
- ecommerce/growth teams running traffic campaigns.

Purpose:

- convert merchant traffic into personalized eyewear decisions;
- connect shopper intent to the merchant's own catalog;
- measure recommendation, try-on, compare, product click, inquiry, and later revenue outcomes;
- support both human discovery traffic and AI-assistant / agent-originated traffic.

Product hierarchy:

1. **Storefront — delivery surface.** Hosted merchant-specific experience that is easiest to demo, sell, and deploy.
2. **Campaign Engine — commercial product.** Merchant → campaign/audience/intent → catalog subset → AI experience → conversion metrics.
3. **Commerce Intelligence — expansion layer.** Understand which shoppers, frames, sources, and campaigns produce stronger intent and conversion.
4. **Commerce Infrastructure — later distribution layer.** Widget, Shopify/WooCommerce wrappers, APIs, agent actions, and platform integrations after repeated demand.

Possible pricing evolution:

- first pilots: merchant SaaS + included usage;
- early growth: merchant plan + campaign/usage tiers;
- later: higher-value analytics, attributed conversion, transaction/affiliate, or performance-linked components when evidence supports them.

Do not force the mature pricing model into the first pilot. The immediate objective remains willingness-to-pay and workflow validation.

### 8.6 VisuTry Widget / SDK

Target:

- merchants with ecommerce sites;
- agencies;
- platform integrations.

Purpose:

- embed recommendation / try-on / compare capability into product pages or campaign flows.

Sequence:

1. Hosted advisor/campaign Store first.
2. Generic iframe/script widget second when placement demand repeats.
3. Shopify beta wrapper after merchant validation.
4. WooCommerce wrapper after generic widget is stable.
5. Public API and agent-action interfaces only after repeated technical buyer or agent-channel demand.

---

## 9. Product Workflow Strategy

### 9.1 Consumer workflow

Recommended consumer path:

1. Free Face Shape Detector.
2. Basic frame direction suggestions.
3. Continue to Glasses Advisor, Virtual Try-On, or Frame Compare.
4. Use free/initial try-on where available.
5. Convert to one-time report or credits pack.
6. Save/share results.

Key principle:

> Do not block the first useful result behind login or payment when the search intent is low-commitment discovery.

### 9.2 Prosumer workflow

Recommended consultant path:

1. Create or open a client profile.
2. Upload client photo.
3. Generate face-shape and frame direction analysis.
4. Add candidate frames.
5. Generate try-on and comparison output.
6. Send a shareable report link.
7. Repeat for another client.

Key principle:

> The paid object is not a single try-on image. It is a client-ready recommendation deliverable.

### 9.3 Merchant workflow

Recommended merchant path:

1. Merchant creates a Store/campaign profile.
2. Merchant uploads or connects a representative frame catalog.
3. Merchant chooses a campaign intent, audience, or catalog subset where useful; the first MVP may default to one Store-wide campaign.
4. VisuTry exposes a hosted shopper experience first, then later widget/platform surfaces when demand is proven.
5. Anonymous shopper enters from search, social, ads, email, QR, direct, referral, or an AI assistant/agent.
6. Shopper receives personalized recommendation, try-on, and compare without mandatory account creation.
7. Shopper expresses product, favorite, inquiry, or later checkout intent.
8. Merchant dashboard records source, journey, frame, intent, and conversion signals.

Key principle:

> The merchant does not buy image generation or a generic storefront. The merchant buys a measurable AI conversion experience.

### 9.4 Agent-ready commerce workflow

Store should increasingly support two acquisition classes:

```text
Human Traffic
Search / Social / Ads / Email / QR / Direct

AI-Agent Traffic
ChatGPT / Claude / Perplexity / Gemini / future shopping agents
```

The required capability model is:

1. **Discoverable** — merchant, campaign, and product/frame surfaces can be found by search and AI systems when intended to be public.
2. **Understandable** — merchant catalog and campaign information use stable URLs, explicit product facts, structured metadata, and consistent semantics.
3. **Actionable** — later interfaces may allow agents to request recommendation, product shortlist, try-on/compare continuation, or purchase destinations without duplicating the Store core.
4. **Measurable** — source/referrer, campaign attribution, agent-originated sessions, recommendation, try-on, intent, and revenue can be measured.

Important boundary:

> Agent-readiness is a product and data-contract requirement now; broad public agent APIs are not an immediate build requirement.

The first implementation should optimize public Store/campaign pages, catalog metadata, source attribution, and conversion measurement before building autonomous agent actions.

---

## 10. Pricing Direction

### 10.1 Consumer pricing

Consumer pricing should be simple and aligned with low-frequency use.

Recommended direction:

| Offering | Suggested role |
| --- | --- |
| Free Detector | Always free. |
| One-time Advisor / Report | Optional paid unlock. |
| Credits Pack | Main casual paid product. |
| Subscription | Secondary heavy-user option. |

Consumer subscriptions should not be the primary homepage or pricing story unless future data proves repeated monthly use.

### 10.2 Prosumer pricing

Prosumer pricing can support recurring revenue because usage is client-based.

Possible model:

- monthly plan with report quota;
- additional credits for extra try-ons;
- branded report add-on;
- client history retention.

### 10.3 B2B pricing

B2B pricing should not expose consumer credits as the main concept.

Near-term validation model:

- monthly merchant plan;
- included successful-render / shopper-session allowance;
- simple usage overage where needed;
- optional setup fee for assisted onboarding;
- manual billing is acceptable for first pilots.

Longer-term expansion model, only after evidence:

- campaign tiers or active-campaign limits;
- traffic / engaged-shopper / successful-render usage tiers;
- premium conversion analytics;
- attributed transaction / affiliate / performance-linked revenue where technically and commercially justified.

The strategic objective is to move Store budget perception from a low-value VTO utility toward a measurable ecommerce / growth / revenue product.

---

## 11. Relationship to Existing Strategy Documents

This section defines the role of existing documents so the strategy system does not fragment.

| Document | Role | Status |
| --- | --- | --- |
| `docs/strategy/commercial-strategy.md` | Top-level commercial source of truth. | Active source of truth. |
| `docs/strategy/commercial-benchmarks.md` | External benchmark and market reference library for commercial strategy. | Living supporting reference. |
| `docs/strategy/2026-05-25-b2b-commerce-commercialization-roadmap.md` | B2B commerce roadmap and merchant/widget strategy. | Active supporting roadmap; lower-level wording should follow this Store / Campaign Engine thesis. |
| `docs/strategy/2026-06-28-free-face-shape-growth-commercialization-plan.md` | Free detector research, consumer growth evidence, credits conversion, ads/API sequencing. | Living supporting reference; not an execution plan. |
| `docs/strategy/seo/2026-06-30-product-architecture-seo-geo-sync.md` | Public product path, SEO/GEO page contracts, keyword ownership. | Active source of truth for SEO/GEO and public page architecture. |
| `docs/strategy/analytics/gtm.md` | Consumer acquisition strategy and measurement policy, governed by Organic acquisition aperture. | Active strategic authority; current execution is managed in Projects. |
| `docs/strategy/seo/2026-06-12-growth-kpi-operating-plan.md` | Earlier commercial traffic KPI baseline and operating plan. | Superseded historical reference. |
| `docs/strategy/archive/growth/2026-06-18-external-growth-sprint.md` | Earlier short-term external traffic sprint. | Superseded time-boxed plan. |
| `docs/strategy/reseller-technical-roadmap.md` | Reseller/co-branding technical considerations. | Supporting technical roadmap. |
| `docs/strategy/archive/seo/programmatic-seo-execution-plan.md` | Earlier large-scale programmatic SEO plan. | Archived historical reference; not current first-priority strategy. |
| `docs/project/seo-backlog.md` | SEO implementation backlog. | Active task backlog. |

Guideline:

- If a document conflicts with this commercial strategy, update the lower-level document or mark the conflict explicitly.
- If an older Consumer growth or channel plan conflicts with the GTM strategy, follow `docs/strategy/analytics/gtm.md` / Organic acquisition aperture; historical tasks become active only through a current scoped Project Issue.
- If SEO/GEO page copy conflicts with the SEO/GEO sync document, follow the SEO/GEO sync document.
- If B2B implementation details conflict with the Store MVP / implementation plan, follow the current Store product specs and gates.
- If external benchmark notes become detailed, keep them in `docs/strategy/commercial-benchmarks.md`, not in this document.

---

## 12. Strategic sequencing reference (not current execution plan)

This section preserves strategic sequencing logic. Current execution priority belongs to [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and linked Issues; `docs/product/product-plan.md` retains the product North Star and capability boundaries. P1-M2 Merchant Operating Experience is already Production accepted/closed, and this strategy document does not authorize a new product phase.

### Phase A: Keep the 2C acquisition and credits loop sharp

Goal:

- grow qualified traffic;
- improve first useful result;
- route users into advisor, try-on, compare, and credits pack.

Work:

- keep Face Shape Detector free and low-friction;
- improve Detector → Advisor/Try-On/Compare continuation;
- make Credits Pack the clearest casual paid product;
- track result-to-paid-intent funnel;
- avoid consumer subscription-first messaging.

### Phase B: Validate Store as the AI commerce conversion layer

Goal:

- prove that merchants value measurable shopper intent and conversion, not merely VTO functionality.

Current delivery surface:

- hosted merchant Store;
- small merchant catalog;
- anonymous shopper workflow;
- recommendation;
- try-on;
- compare;
- intent and merchant insight.

Validation:

- 3 merchants request own-frame samples, or equivalent evidence;
- 1 merchant agrees to a paid/deposit-backed pilot, or Product explicitly authorizes a live-data pilot;
- merchant conversations identify the KPI they will pay to improve: product click, inquiry, add-to-cart, conversion, appointment, or attributed revenue.

### Phase C: Make Store campaign-ready and agent-ready

Goal:

- turn the hosted Store from a single merchant experience into a reusable conversion engine that can accept multiple traffic sources and campaign intents.

Capabilities to add only as needed for pilot operation:

- stable source/campaign attribution;
- optional campaign/audience/catalog-subset configuration;
- conversion funnel by acquisition source;
- public, machine-understandable merchant and product/frame metadata where privacy-safe;
- AI-assistant / agent referral classification;
- agent-originated intent and revenue attribution.

Do not require a generalized campaign builder or public agent API for the first pilot.

### Phase D: Distribution surfaces and commerce infrastructure

Goal:

- distribute the proven conversion engine into merchant systems and agent ecosystems.

Sequence:

1. Hosted Store / campaign surface.
2. Generic iframe or script widget when merchant placement demand repeats.
3. Shopify beta wrapper.
4. WooCommerce beta wrapper.
5. Public API / agent actions after technical buyer or agent-channel pull.

### Phase E: VisuTry Studio validation

Studio remains a separate professional-workflow opportunity, but Store is the current primary B2B revenue engine to validate.

---

## 13. Open Questions

1. Which first merchant KPI best predicts willingness to pay: product click, inquiry, add-to-cart, conversion, appointment intent, attributed revenue, or merchant retention?
2. Is the hosted Store the dominant long-term surface, or primarily the first surface for a broader Campaign Engine?
3. When do merchants need multiple explicit campaigns versus one Store-wide conversion experience?
4. What is the minimum frame catalog schema needed for useful recommendation without becoming a full inventory system?
5. Which traffic/source dimensions are most valuable to merchants: search, social, ads, direct, referral, AI assistant/agent, or campaign-specific tags?
6. When does agent-readiness require an explicit action/API surface rather than strong public metadata and links?
7. What monthly usage unit best fits pricing: successful renders, engaged shopper sessions, active campaigns, conversion value, or a blended tier?
8. Should transaction / affiliate / performance revenue become part of the model after SaaS and attribution are validated?
9. How should privacy be presented when an anonymous shopper comes through merchant-paid or agent-originated flows?

---

## 14. Strategic Summary

VisuTry should be understood as an **AI eyewear decision and commerce platform for both consumers and merchants**, not merely a virtual try-on image generator.

The recommended commercial direction is:

1. Keep Consumer as an independent Discovery → Decision product with free and paid decision value.
2. Monetize casual consumers primarily through one-time reports/credits-based usage unless repeated-use evidence supports a stronger subscription story.
3. Treat Merchant as the Discovery → Decision → Intent commerce product, using Catalog, Store, Campaigns and Analytics to turn qualified traffic into measurable shopper outcomes.
4. Keep Storefront as one delivery surface; Campaigns, Commerce Intelligence and Agent-operable capabilities extend the same Merchant commerce system.
5. Distinguish observed intent from verified conversion/revenue and do not claim uplift without trustworthy commerce evidence.
6. Design both Human UI and Agent/MCP around the same canonical application/domain capabilities.
7. Add Shopify/WooCommerce, CRM, generalized martech, order/revenue attribution, broad public APIs or autonomous actions only when repeated demand proves the need.

One-line strategy:

> **Help people make better eyewear decisions, and help merchants turn those decisions into measurable commerce outcomes.**

---

## 15. Change Log

| Date | Change |
| --- | --- |
| 2026-07-08 | Created unified commercial strategy and product-layer model. |
| 2026-08-06 | Reframed Store from merchant storefront/workspace to AI Commerce / Campaign Engine; defined Storefront as the first delivery surface, added human + AI-agent traffic strategy, agent-ready commerce requirements, conversion/revenue positioning, and campaign-oriented expansion path. |
| 2026-09-23 | Reconciled commercial strategy with the current Consumer + Merchant company positioning, preserved Consumer as an independent decision product, recorded the Production-accepted Merchant operating baseline without overstating external adoption, and retained intent-vs-revenue evidence discipline. |
| 2026-12-14 | Linked current execution to GitHub Projects under ADR-014 without changing the November 3 Merchant SMB PLG strategy or Consumer independence. |
