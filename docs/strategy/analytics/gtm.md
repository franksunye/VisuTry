# VisuTry GTM v3.5 — Consumer PLG and Monthly Paying Users

**Status:** Active source of truth for Consumer acquisition strategy and measurement policy  
**Version:** 3.5
**Last updated:** 2026-12-30
**Owner:** Growth / Product / Engineering / Analytics  
**Review cadence:** Weekly  
**Historical planning horizon:** 60–90 days; current review dates are managed in Projects  
**Scope:** Consumer acquisition, SEO, AI discovery, visual discovery, external distribution, funnel conversion, growth engineering, and measurement.

> **Effective 2026-12-30. Monthly Paying Users (MPU) is the sole Consumer North Star.** See the [measurement rules and Consumer v1.5 baseline](consumer-mpu-v1.5.md). Traffic goals measure acquisition. Sections 3–4 govern PLG outcomes and supersede earlier success criteria throughout this document.

> This is the only active Consumer acquisition strategy and measurement authority. **Organic acquisition aperture** remains the canonical Google traffic 10× policy. Current goals, priority, responsible role, task status and review dates are managed in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and linked Issues under [ADR-014](../../decisions/ADR-014-github-projects-execution-source-of-truth.md). Historical SEO, backlink, directory, outreach, GEO, brand-page and growth-sprint records remain evidence; their old queues and gates do not override the latest acquisition policy or recreate a parallel task board.

---

> **Consumer New Entry Discovery (2026-11-16; Draft only):** Additional first-entry hypotheses beyond Detector/Advisor are `frame size interpretation`, `photo → frame-style vocabulary`, `consent-based Compare/Share`, and existing sunglasses/style exploration. Current GSC Web 2026-10-17–11-13 found only 1/21 clicks/impressions on EN width guide and 2/57 on EN compare search landing, so no new growth engine is proven. An EN existing-guide client-only size comparator may enter Draft QA; no new URL, unpaid Advisor Top Picks, public voting or automatic release. Legacy share-by-task-ID needs a separate privacy/consent/expiry/revocation gate. This continues H3/H4 of the 2026-11-02 research. [Evidence and experiment contracts](../../ops/2026-11-16-consumer-new-entry-discovery.md), [Issue #529](https://github.com/franksunye/VisuTry/issues/529). Keep the active Guide experiment #520 on hold and protect the 28-day qualified-funnel readout.

## 0. Operating restart — 2026-11-01

**Decision:** Retain the 10× qualified Consumer traffic objective and resume one weekly SEO/GEO growth loop. This is a resumption checkpoint, **not** proof that the objective has been met or a new 60–90-day forecast.

**Authenticated measurement checkpoint (2026-11-01):** GA4 property `AI-2024 / visutry.com`, Oct 4–31 vs Sep 6–Oct 3: **6,889 vs 7,804 total sessions (−11.7%)**, Organic Search **5,015 vs 5,238 (−4.3%)**, AI Assistant **588 vs 850 (−30.8%)**. Relative to the 2026-08-03 ~1,824-session monthly baseline, the all-session directional multiple is **3.78×**, leaving **11,351 sessions** to the strict 18,240-session 10× arithmetic benchmark. This is not yet a *qualified Consumer* or verified revenue multiple; GA4 key events and revenue must be reconciled to the first-party funnel. GSC URL-prefix property `https://www.visutry.com/`, Oct 2–29 vs Sep 4–Oct 1: **4,761 vs 4,984 web clicks (−4.5%)**, **118,826 vs 142,252 impressions (−16.5%)**, CTR 4.0% vs 3.5%, average position 9.2 vs 8.7. GSC index report last refreshed Oct 23: **448 indexed / 831 excluded** (including 278 discovered-not-indexed, 78 crawled-not-indexed, 8 actual 404). GSC Generative AI beta: **17,036 impressions** in the latest 28d; do not equate that to AI referrals or clicks. Full provenance, query/page changes and caveats: `docs/ops/organic-growth-restart-2026-11-01.md`.

**Restart gate — before page expansion or ranking claims:**

1. Read the latest complete 28-day and prior 28-day GA4/GSC windows, with a separate 90-day trend. Record property, time zone, extraction time, filters and completeness.
2. Segment Consumer Organic Search and AI Assistant by landing page, country/device, non-brand intent and subsequent Detector / Advisor / Try-On / Compare / verified purchase. Exclude identifiable TEST/INTERNAL/Reference traffic, and do not equate Merchant Agent Gate A with all Consumer AI referrals.
3. Inspect Google indexing/crawl anomalies, canonical/hreflang/sitemap and robots rules; recheck the historical June 404 issue instead of assuming its old count is current.
4. Select at most 1–2 evidence-backed page improvements per week, prefer refreshing existing winning query owners, then review incremental qualified traffic and revenue per 1,000 qualified sessions.
5. Record weekly results in `docs/strategy/seo/weekly-growth-report-template.md`; perform monthly expand/modify/stop and documentation hygiene reviews. Keep only this file as the strategic GTM source of truth.

**2026-11 baseline audit:** `docs/ops/organic-growth-restart-2026-11-01.md`. **Historical milestones and dated execution queues below remain point-in-time evidence**, not automatically renewed deadlines. B10–B19 Visual SEO production, new locales, 500/1,000-page programs and fixed-volume outreach are on hold until current demand and conversion data justify them.

---

## 1. Current stage

VisuTry has moved beyond the question of whether any stranger will pay for the product.

The current evidence is still early, but it is strong enough to define the next operating problem:

> The consumer eyewear-decision workflow is producing repeated paid behavior, but the traffic sample is still too small to make high-confidence decisions about conversion, pricing, channel quality, and the long-term consumer business.

The current public product path is:

> **Face Shape Detector → Glasses Advisor → Virtual Try-On → Frame Compare → Credits Pack**

The strongest current commercial interpretation is:

- free face-shape detection acquires and activates high-intent users;
- Advisor narrows frame directions;
- Try-On provides visual proof for a specific frame;
- Compare supports the final purchase decision;
- Credits Pack monetizes immediate, episodic consumer intent;
- consumer subscription remains secondary unless future repeat-use data proves otherwise.

The immediate GTM task is therefore not to invent more product surface area. It is to scale the number of qualified users entering this workflow and measure what they do.

### Consumer recommendation boundary — decision 2026-11-01

The public promise **“which glasses suit my face?”** spans two different depths of help, but it must not create two competing personalization products:

1. **Free discovery and editorial guidance:** indexable face-shape/style/fit pages can explain general, shape-based frame directions and reasons. These are reusable styling heuristics, not a ranked or individualized recommendation for an uploaded face.
2. **Free Face Shape Detector:** no-login, browser-only landmark/shape estimate. The measured result may link to the same generic face-shape guides. It does **not** generate a personalized Top Picks report or invoke a new AI/provider/server ranking path.
3. **Face Analysis / Glasses Advisor:** the **single Consumer personalized recommendation product**; photo-derived individual assessment, ranked frame directions, reasons, avoid-first guidance and complete style report stay behind existing account/credit/report-unlock rules. An included trial credit is a limited trial of the gated product, **not** a promise that full personalized recommendations are always free.
4. **Try-On and Compare:** separate credit-metered visual validation steps. Shoppers already holding an exact frame photo can go straight to Try-On, without a forced Advisor step. Style Explorer explores occasion/style looks; it must not be marketed as a free substitute for individualized Face Analysis.
5. **Merchant Store:** merchant-sponsored, catalog/SKU-specific recommendation follows Merchant entitlements and is not subject to the standalone Consumer report unlock.

**SEO/UX language guardrail:** say **“free face-shape detection”** or **“general frame-style guide”** for the public layer; reserve **“personalized frame recommendations / Top Picks / analysis report”** for Advisor. Avoid a standalone free photo→personalized-frame-shortlist product, duplicate recommendation pipeline, new per-use provider call, extra Detector CPU, or exposed locked report payload. Preserve the existing mobile Detector CTA 7-day experiment before considering new visible continuation copy. Evaluate success by qualified Advisor starts, unlocks, Try-On/Compare starts and verified purchase—not generic free recommendation clicks.


### Organic acquisition aperture — Google traffic 10×, updated 2026-11-21

**Current user direction:** grow relevant **Google organic search traffic tenfold from the current baseline**. This acquisition program does **not** use purchases, conversion rates, report unlocks or product completions as topic-selection or expansion gates. Relevant informational searches about face shape, eyewear choice and photo try-on are in scope even without purchase intent. The historical commercial gates elsewhere in this document apply to their separate workstreams, not to this Google traffic program. Free on-device Detector, optional paid Advisor personalization and independent BYO-frame product boundaries remain intact.

**Metric and baseline.** Connected finalized GSC Web, November 13–19: **2,350 property-level clicks / 52,896 impressions / 4.44% CTR**, versus 1,335 clicks the prior complete week. November 20 was not returned with `include_fresh_data=false`; do not substitute the screenshot's 2.6K GA4 all-channel active users. The outcome target is **23,500 GSC Web clicks per complete week**, assessed in comparable finalized windows. Google Images is measured separately (3 clicks / 1,716 impressions this week). [Reproduction evidence](../../operations/evidence/2026-11-21-google-acquisition-baseline.json).

**Scale arithmetic, not a forecast.** At unchanged observed impressions, even an assumed 10% CTR would yield approximately 5,290 clicks/week, only 2.25× current clicks. A hypothetical 5× exposure and 2× CTR combination would yield 10×. Therefore this program must increase the search demand/topics/languages on which VisuTry actually appears and competes, alongside improving existing rankings. Own-site impressions are not market search volume; the external addressable click pool remains unverified.

**Portfolio finding.** Page aggregation returns 2,365 clicks and must not be forced to match property aggregation. Across current languages, Detector pages contribute 1,205 clicks and the photo-selection Guide 420. In contrast, the existing glasses/face-shape/fit family contributes only 30 clicks across 146 returned URL rows. The code already has 30 combination topics × 9 languages, plus seven ordinary-glasses and seven sunglasses owners per language. Low visibility does not prove non-indexing or lack of market demand. The November 21 three-item content release is already shipped, not new backlog.

**Acquisition work, eligible to proceed in parallel without waiting for conversion observations:**

1. **Broaden existing face-identification and photo-selection owners.** Cover real tool and informational variants of face shape detector/finder/test, what-is-my-face-shape and what/which-glasses questions. Preserve one primary owner per matching intent; distinct explanatory pages can support the tool. Keep marketing entry copy concise, with deeper explanations where needed.
2. **Build a second set of competitive topic owners.** Initial candidate set: EN `/what-is-my-face-shape`, `/glasses-for-face-shape`, `/style/round-face`, `/style/oval-face`, `/style/diamond-face`, `/sunglasses-for/round-face`, `/try-glasses-on-photo`, plus the specific eyebrows guide as a small editorial pilot. Verify each candidate's index/canonical/release state and competitive search task before implementation. Improve task-specific answers, meaningful existing visual comparisons, and relevant topic links. Fix the proven repeated-card explanations and array-first-four related-link logic. Do not equate adding more text/images with better answers. Hair/face-shape topics are a bounded adjacent research option, not a commitment to a hairstyle product.
3. **Expand native-language reach through existing owners.** Japanese and Spanish have observed traffic; Portuguese is a smaller candidate. Improve natural local queries and per-frame explanations/visuals on existing pages, not another undifferentiated translation batch. Non-English face-definition/comparison/measurement/hair pages intentionally remain noindex until substantive localization is complete; do not bulk-remove noindex.
4. **Make useful visual material discoverable and independently citable.** Reuse accurate original demonstrations and diagrams, descriptive image context and relevant internal links. Check image discovery and actual Image clicks separately. Prepare specific optical/styling-resource citation opportunities; external messages/public posts require their existing explicit authorization. No paid-link schemes, mass submissions or brand-image scraping.

**Execution and decisions.** Select substantive topic/locale work by relevance, demonstrated or externally evidenced search intent, competitive format, indexability, incremental organic-click potential and effort. Lack of a current GSC query row does not disqualify a new relevant market; seek external evidence. External keyword-volume data remains unverified. On November 21, authenticated Google URL Inspection confirmed all eight English owners above are indexed, allow crawling/indexing and have their own Google-selected canonical. Those are pre-release indexed versions; they do not establish recrawl of the new content or ranking lift. [Inspection and execution evidence](../../operations/evidence/2026-11-21-search-acquisition-release.json). The eight-owner set remains bounded work, not a prediction of 10×.

**November 21 execution checkpoint.** [#551](https://github.com/franksunye/VisuTry/pull/551) released the eight EN owner improvements, native JA/ES frame explanations and image discovery changes. Vercel/www and the Cloudflare asset/cache release passed; [live acceptance](../../operations/evidence/2026-11-21-search-acquisition-release.json) covers twelve target pages and seven cache URLs. Three specific editorial citation drafts remain PREPARED/UNSENT. This is a second same-day content batch, overlapping #548/#520/#549; growth impact remains unmeasured.

Use **4,700 → 11,750 → 23,500 weekly Web clicks** as 2×/5×/10× planning milestones, not promised dates. Review weekly; begin interpreting page changes after their recrawl and usable finalized windows. If no meaningful new relevant-query coverage or clicks emerge over two usable post-recrawl windows, MODIFY the topic/answer/distribution approach rather than replicate it. Uncrawled pages or insufficient exposure are INCONCLUSIVE. STOP duplicated/unsupported-intent expansion or changes that displace a proven owner without net topic clicks. Progress is net search clicks and breadth of ranking queries, not number of pages, impressions alone or payment outcomes. Separate release time, crawl time and overlapping changes; no causal claims from aggregates.

#### Historical November 2 baseline — retained for continuity

**First-party Google Search Console via connected Windsor.ai, Web, 2026-10-03–30 inclusive, exact page:**

- 394 URL rows with clicks or impressions, aggregated page clicks **4,806**. Top 3 pages **3,057 clicks (63.6%)**; top 10 **4,207 (87.5%)**. This is a highly concentrated search portfolio, not proof that the other 384 pages are all unindexed. GSC is Google Search clicks, distinct from GA4 Organic Search sessions (different sources/definitions).
- EN `/face-shape-detector`: **1,558 clicks/54,546 impressions, 2.86% CTR, average position 8.04**. Exact query `face shape detector`: **645/29,566, 2.18% CTR, pos 7.79**. A *hypothetical* +1 percentage-point CTR at unchanged impressions would add ~296 GSC clicks/28d, **not a predicted lift nor enough by itself for 10×**.
- EN `/blog/ai-face-analysis-for-glasses-guide`: **967 clicks/20,374 impressions**; exact query `what glasses suit my face upload photo`: **99/1,238, pos 3.97**, and `what glasses suit my face upload photo online free`: **101/991, pos 2.95**. Broader `which glasses suit my face`: **22/1,430, CTR 1.54%, pos 8.74**. **Six attached paid Advisor Checkout/$17.94 from Google Organic guide landing** verified separately in Neon. Therefore this page has demonstrable product/payment quality, but existing ranking headroom on broader query and 28d click decline.
- JA `/face-shape-detector`: **360 clicks/3,660 impressions**, with `顔の形診断 カメラ 無料` **176/1,625, pos 6.76**. ES detector: **194 clicks/2,465 impressions**. Localized pages already generate search demand; prioritize current JA/ES query owner quality before scaling language pages.
- EN `/try-on/glasses` for `virtual glasses try on`: **0/40 impressions, avg pos 63.13**; for `virtual glasses try on with photo`: **0/54, pos 11.33**. Broad generic Try-On is a **longer-horizon competitive opportunity**, not the fastest route to incremental Google clicks; distinguish photo/screenshot long-tail and BYO-frame UX.
- `which glasses suit my face` shows EN Guide **1,430 impressions/22 clicks**, `/glasses-for-face-shape` 33/0, `/find-glasses-for-my-face` 15/0. Avoid publishing further near-duplicate page variants. Treat Guide as the currently proven search owner for this query, with specialist destination pages for downstream tasks; **no automated redirect/canonical change without verified intent and index inspections**.

### Decision discipline — 2026-11-02

**Proven:** paid Advisor demand: 16 completed report-attached Checkouts/$47.84; EN AI guide Google organic first-landing 6 attached Checkouts/$17.94; mature first-payer cohort 13/17 users with ≥1 retained completed Try-On within 7 days. **Not proven:** repeatable 10× qualified acquisition, lift causality, brand landing → independent BYO-frame Try-On same-session conversion. **Priority:** test and improve the Guide/Advisor/Detector acquisition-to-paid-completion loop; BYO-frame brand is smaller exploratory track; Stripe $6 difference is P2 and must not consume P0 research time. Judge every proposed work item by: (a) the falsifiable growth claim; (b) the new qualified-completion/payment outcome it could change; (c) a clear bounded test and stop condition. Do not confuse evidence gathering with feature/output volume.

### Evidence-based P0 allocation — 2026-11-02

**Consumer research baseline (source: production Neon read-only SQL; supporting detail `docs/ops/2026-11-02-10x-growth-discovery-deep-research.md` §13–14):** For 2026-10-04–31 UTC, 22 completed app Payment rows ($71.78), including **16 $2.99 Credits Pack Checkouts / $47.84 deliberately attaching a paid Face Analysis report via `unlockTaskId`**. Six `google.com / organic` first landings on the EN AI glasses guide led to six attached-Advisor payments. This is **observed paid demand**, *not* validated 10× scalability or pricing power.

**Merchant-vs-Consumer and branded discovery contract:** Brand guide pages (e.g. Gentle Monster) are **independent editorial search landings, not official catalog/SKU, and VisuTry does not supply/sell/preload that brand's frames**. Shoppers bring their **own portrait + chosen frame image** to the generic Consumer Try-On. Do not propose brand inventory, scrape brand images, label user photos as official products, or describe missing official SKUs as a defect. The commercial test is **brand search → user-supplied-frame Try-On and/or paid Advisor**, traced by actual session-level event continuity. Gentle Monster landing in the same Payment cohort contributed 2 `google.com/organic` paid Advisor-attached Checkouts ($5.98); its two paying users subsequently generated 9 completed Try-On tasks within 7 days, *user-level correlation only*, **not proof of a same-session brand-page-to-Try-On funnel or use of a brand SKU**.

**Priority and spending gates:**
1. **P0-1 Advisor Conversion:** prioritize existing Guide/Advisor/Detector referral paths; preserve the free on-device Detector vs paid photo-personalized Top Picks boundary. Compare qualified organic landing cohorts to real `Payment.status=COMPLETED` and `unlockTaskId`/report completion, excluding known TEST/INTERNAL. The 2026-11-01 Detector CTA release must first complete its seven-day observation before a new front-end experiment. Start with one low-risk hypothesis; do not multiply SEO pages to chase raw impressions.
2. **P0-2 Independent Brand BYO Conversion:** prioritize Gentle Monster's existing source page, then Oakley/Ray-Ban as negative/limited comparators; validate `source_page/cta_location → user uploaded both images → actual tryon_completed` within a legitimate anonymous first-party browser session, *without* adding provider calls to free discovery. Preserve current independent-brand copy; no official frame ownership required.
3. **P2 / non-blocking payment-ledger hygiene:** Stripe 22/$77.78 versus Neon 22/$71.78 remains a $6.00 mismatch, tracked in [Issue #508](https://github.com/franksunye/VisuTry/issues/508); do not equate the totals or close RCA without ID evidence, but **do not block growth learning, verified Advisor-intent Checkouts, or experiments to reconcile it**. Escalate to P1 only on evidence of customer charge, credits, entitlement or refund mis-settlement. The 14 expired Checkout sessions are not card declines or GA4 purchase identity.
4. **10× SCALE gate:** independently reproducible qualified Consumer sessions, completed decision outcomes and net verified payments in two comparable windows, with cost/refund protection. Paid interest with 16 report-linked Checkouts is meaningful evidence for `CONTINUE SMALL EXPERIMENT`, **not** a growth-mechanism winner. Keep no-bulk-brand-page and no-bulk-visual-asset hold.

**2026-11-02 matured first-payment baseline (Neon third read-only SQL):** 17 unique first buyers through Oct 25 inclusive, 12 first-order Advisor-attached, 120 retained Try-On tasks within each buyer's first-payment +7d / 101 completed, with 13/17 buyers having ≥1 completed task. GM brand landing includes only **one matured first buyer** with 8 subsequent tasks/5 completed; the second GM payment in Oct 28 is not yet 7d mature. These are retained-task/user-level aggregates, **not same-session or brand-SKU attribution**. Source: `docs/ops/2026-11-02-10x-growth-discovery-deep-research.md` §15. Internal Neon 22 Checkout rows/16 day buckets reconcile exactly; cross-System Stripe $6 difference stays OPEN in [#508](https://github.com/franksunye/VisuTry/issues/508).

**Next highest-value growth decision:** Nov 8/9 complete the already shipped Nov 1 CTA/brand guidance 7-day observation, separating qualified organic landings, Advisor paid unlocks, BYO-frame starts and actual completes. Avoid new UX interventions before this short readout; then select at most one controlled improvement on the highest-value Guide → Advisor path and verify qualified completed outcomes and real payments against a comparable period. If observed cohort data cannot support a causal conclusion, state `INCONCLUSIVE` and precisely name the missing measure rather than proliferate features or documents. Full 28d GSC comparison follows when mature. Stripe/Neon $6 ledger discrepancy is P2 and not a growth prerequisite.

---

## 2. Operating baseline — 2026-08-03

### Traffic

| Metric | Current directional baseline |
| --- | ---: |
| Active users, last 30 days | ~1,651 |
| Sessions, last 30 days | ~1,824 |
| Organic Search | Largest acquisition channel |
| Direct | Meaningful secondary source |
| AI Assistant | Material source; ChatGPT is the main identifiable AI referrer |

### AI discovery quality check — 2026-08-10

GA comparison for 2026-07-27–2026-08-09 versus the preceding 14 days:

| AI Assistant metric | Current 14 days | Previous 14 days | Interpretation |
| --- | ---: | ---: | --- |
| Sessions | 223 | 184 | Raw discovery increased ~21% |
| Engaged sessions | 148 | 151 | Qualified volume was flat / slightly down |
| Engagement rate | 66.37% | 82.07% | Landing and intent quality weakened |
| Average engagement time / session | 57 sec | 73 sec | Visitors found less continuation value |
| Key events | 46 | 50 | Product-intent actions did not grow |
| ChatGPT sessions | 217 | 174 | ChatGPT remained the dominant identifiable AI source |

Operating interpretation:

> AI exposure is growing, but qualified AI traffic is not. The immediate AI-discovery priority is message and landing-intent consistency, not more generic AI content volume.

The current acquisition mix means the operating model is no longer “SEO only”. It is qualified traffic growth across several compounding discovery engines.

### Latest GA growth checkpoint — 2026-08-15

GA data for `visutry.com` is available through 2026-08-14. The most useful short-term comparison is the latest complete week versus the preceding complete week:

| Metric | 2026-08-08–08-14 | 2026-08-01–08-07 | Change |
| --- | ---: | ---: | ---: |
| Sessions | 1,074 | 811 | **+32.43%** |
| Engaged sessions | 767 | 591 | **+29.78%** |
| Engagement rate | 71.42% | 72.87% | -1.45 pp |
| Key events | 291 | 139 | **+109.35%** |

Channel movement in the same comparison:

| Channel | Latest week sessions | Week-over-week change | Share of latest sessions |
| --- | ---: | ---: | ---: |
| Organic Search | 657 | +22.12% | 61.17% |
| Direct | 192 | +48.84% | 17.88% |
| AI Assistant | 186 | **+118.82%** | 17.32% |

AI Assistant quality remains material: 151 engaged sessions, 81.18% engagement rate, and 67 key events in the latest week. This confirms that ChatGPT / Agent-originated traffic should remain allowed and instrumented. It is not yet commercial proof by itself: the latest week produced no recorded AI-attributed revenue.

The latest 28-day report (2026-07-18–08-14) contains 2,906 sessions, which is approximately a 3,100-session monthly run rate. The latest seven-day run rate is approximately 4,600 sessions/month, so the 30-day milestone of 3,000–5,000 sessions is now being reached. The 28-day comparison against the prior 28 days was +181.86%, but that window includes the late-July acquisition inflection and should not be treated as a stable long-term monthly growth rate.

> **Measurement rule:** GA currently proves roughly 30% week-over-week growth, not yet 30% month-over-month growth. If 30% is sustained weekly, 10× arrives in roughly nine weeks; if it is sustained monthly, 10× arrives in roughly nine months. Weekly and monthly growth must not be mixed in capacity planning.

### Capacity protection checkpoint — 2026-08-15

The current Vercel Hobby bottleneck is server-side resource usage, not Edge Requests: the latest 30-day dashboard showed approximately **1.0–1.1M ISR Reads / 1M**, **9.96GB Fast Origin Transfer / 10GB**, and **670K Edge Requests / 1M**. The main risk is repeated cache regeneration and oversized RSC/message payloads as qualified traffic grows; ChatGPT / Agent traffic remains intentionally allowed.

The first three protections are now implemented in code and should be treated as the current baseline:

1. `/sitemap.xml` is a small static sitemap index; static core/blog URLs are separated from `/sitemaps/dynamic.xml`, which retains product and public Store/Campaign discovery entries.
2. The locale root client provider sends only `common`, `nav`, and `footer`; page boundaries add only the namespaces used by that route (face analysis, pricing, Store/Campaign shopper, style explorer, try-on slides, and dashboard).
3. Store ISR is now 6 hours and Campaign ISR 1 hour, with mutation-driven tag/path invalidation retained; the sitemap safety TTL remains 24 hours.

Validation baseline: `npm run typecheck`, **136 unit suites / 874 tests**, and `npm run build:ci` all pass. The local production build produced a ~768KB core sitemap, ~155KB blog sitemap, and a 334-byte sitemap index instead of one ~920KB ISR artifact. This is an expected capacity improvement, not a change to the public URL inventory.

The next optimization is optional route-level namespace refinement only where a page still combines multiple interactive surfaces. It should be measured against RSC payload size and ISR Read units before further complexity is added.

### Revenue

Latest Stripe export reviewed on 2026-08-03:

| Metric | Current directional baseline |
| --- | ---: |
| Successful payments in export | 22 |
| Gross revenue | USD 83.78 |
| Stripe fees | USD 9.91 |
| Net after Stripe fees | ~USD 73.87 |
| Dominant consumer purchase | USD 2.99 Credits Pack |
| Subscription signal | One user has renewed across multiple months |

The absolute revenue is still small. The current constraint is **sample size**.

---

## 3. Consumer North Star

Grow **Monthly Paying Users (MPU)** sustainably. Count each Consumer with at least one valid positive payment in a calendar month once, in Asia/Shanghai time. Include one-time purchases, subscription starts and actual subsequent charges. Exclude test, internal, Merchant and fully refunded payments. Restate the original month after refunds.

[Consumer v1.5 baseline and reconciliation rules](consumer-mpu-v1.5.md) govern identities, exclusions, review dates and measurement quality. Keep qualified sessions, Google clicks and conversion rates as diagnostic measures. The previous 10× traffic milestones guide acquisition planning only.

## 4. Growth equation and success criteria

### North star

**MPU = first-time payers this month + returning payers who paid this month.** A first-time payer who pays again that month stays in the first group. Never sum daily, channel or product uniques.

Compare closed months. Keep month-to-date and matched 7/14/28-day unique payers separate. Require a credible path to first or repeat payment for every PLG initiative. Acquisition discovery can test relevant demand before there is purchase evidence. Diagnose traffic growth without payer growth before scaling.

### Commercial guardrails

| Metric | Purpose |
| --- | --- |
| Revenue / 1,000 qualified sessions | Prevent low-quality traffic inflation |
| Paid conversion rate | Ensure purchase intent survives scaling |
| Monthly successful payments | Build a meaningful commercial sample |
| Revenue per payer | Measure monetization depth |

### Funnel diagnostics

| Stage | Core metrics |
| --- | --- |
| Acquisition | sessions, source / medium, landing page, query cluster |
| Activation | Detector start, upload, completion |
| Continuation | result → Advisor / Try-On / Compare |
| Product use | try-on and compare start / completion |
| Purchase | pricing view, begin checkout, verified purchase |
| Quality | revenue / 1,000 sessions by source, page, locale, country |

Page count, backlink count, outreach count, comment count, directory submissions, or Pinterest post count are input metrics only. They are never success metrics by themselves.

---

## 5. Operating model: three workstreams, one goal

GTM execution is split into three workstreams so responsibilities can be assigned independently without creating three strategies.

### Workstream A — Engineering / Product Engineering

**Mission:** Build the technical surfaces and instrumentation that allow qualified traffic to land, continue through the product, and be measured reliably.

Engineering does **not** own traffic volume by itself. It owns the technical conversion and scaling infrastructure.

### Workstream B — Growth / Marketing

**Mission:** Create and distribute high-intent acquisition surfaces across Search, Visual, AI Discovery, and external channels.

Growth does **not** own product implementation. It owns demand capture, content/asset production, distribution, outreach, and channel experiments.

### Workstream C — Product / Analytics

**Mission:** Define the funnel, maintain the measurement model, review experiments, identify bottlenecks, and decide what Engineering and Growth should scale or stop.

Product / Analytics is the shared decision layer. It does not become a separate channel-execution team.

### Responsibility rule

Every active GTM task must have:

1. one **primary owner**;
2. one measurable output;
3. a first-time or returning payer hypothesis, baseline, target, evidence source, observation window and guardrails, or the MPU measurement gap being closed,
4. a review date,
5. an expand / modify / stop decision.

Tasks with unclear ownership do not enter the sprint.

---

## 6. Four traffic engines

All Growth / Marketing acquisition work belongs to one of these four engines.

### Engine 1 — Search → Tool

**Role:** Primary compounding acquisition engine.

Growth unit:

> **Search query → intent-matched landing page → interactive tool → personalized result → next decision step**

Priority clusters:

- `face shape detector`, `what is my face shape`;
- `what glasses suit my face`, `glasses for my face shape`;
- glasses for round / oval / square / heart / diamond / long faces;
- `oval vs oblong face`, `round vs square face`;
- `virtual glasses try on`, `try glasses on photo`;
- `compare glasses frames`, `which glasses look better`;
- evidence-backed brand try-on queries;
- sizing, proportion, and frame-shape decision questions.

Execution rules:

1. Start with **20–30 high-intent Search→Tool pages**.
2. Expand toward **50–80 useful pages only from evidence**.
3. No return to a “1,000+ pages” page-count objective in this phase.
4. Brand pages remain a sub-experiment, not a strategy.
5. English is primary; other locales expand only where GSC / GA shows real demand.

### Engine 2 — Visual Discovery

**Role:** Use VisuTry’s visual nature to create reusable discovery assets.

Primary surfaces:

- Google Images;
- Pinterest;
- visual assets embedded in Search→Tool pages.

Priority assets:

- face shape → recommended frame geometry;
- frame-shape comparison visuals;
- face-shape comparison diagrams;
- before / after try-on examples;
- multi-frame comparisons;
- frame width and proportion guidance.

### Engine 3 — AI Discovery

**Role:** Scale an acquisition source already producing identifiable referrals, especially ChatGPT.

Requirements:

- consistent product identity and terminology;
- crawlable first-party product facts;
- intentional crawler access;
- concrete question-answer pages;
- consistent pricing, privacy, and capability claims;
- original methodology, comparisons, and visuals;
- credible third-party references where naturally earned.

### Engine 4 — External Distribution & Authority

**Role:** Create qualified external discovery and third-party authority that support Engines 1–3.

Includes:

- YouTube participation;
- Reddit participation;
- backlink outreach;
- product / AI directories;
- relevant publishers;
- resource pages;
- selected partnerships and communities.

The historical 60-domain backlink plan and the first 25 YouTube comments are execution evidence, not current GTM objectives.

---

## 7. Engineering execution backlog

> **Historical operating-plan reference:** Sections 7–13 preserve the earlier work breakdown and cadence. Current activation, priority, status and dates belong in [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3); these lists are not a second current queue. Apply the latest Organic acquisition aperture policy when interpreting older conversion or volume gates.

This is the authoritative engineering scope for the 10× phase. Product engineering outside this list requires explicit evidence that it improves acquisition, activation, continuation, purchase, or measurement.

### P0 — Must complete first

| Engineering task | Outcome | Acceptance condition |
| --- | --- | --- |
| Source → purchase attribution | Know which landing/source produces paid behavior | acquisition source and landing context survive through verified purchase reporting |
| Funnel event audit | Trust Detector → Purchase data | required events fire once, use stable names, and can be segmented |
| Search→Tool landing template | Growth can ship pages quickly without bespoke engineering | reusable SEO-safe page template with tool CTA, visuals, FAQ/schema where appropriate |
| Detector continuation | Prevent free result dead-end | result clearly routes into Advisor / Try-On / Compare |
| Try-On / Compare visibility | Make commercial actions easy to reach | relevant landing/result pages expose direct next-step CTAs |
| Indexation baseline | New high-intent pages can be discovered | canonical, sitemap, robots, hreflang where applicable are correct |
| Mobile acquisition-flow QA | Protect majority mobile journey | upload, Detector, result, Try-On, Compare, pricing work without blocking defects |

### P1 — Complete during first 30 days

| Engineering task | Outcome |
| --- | --- |
| Image SEO infrastructure | search engines can discover optimized original visuals |
| Internal-link modules | winning intent clusters can reinforce each other |
| Growth metadata convention | every new page records `query_cluster`, `content_cluster`, locale and product path |
| Landing performance | high-intent pages remain fast enough for acquisition |
| Checkout / payment failure observability | separate demand failure from payment-system failure |
| Credits Pack messaging hooks | Growth/Product can test value communication without redesigning checkout |

### P2 — Only after data supports it

- new free micro-tools such as frame-size / width checker;
- lightweight “Which glasses suit me?” quiz;
- additional landing-page interaction modules;
- new visual-generation utilities for Growth;
- locale-specific technical expansion.

### Engineering non-priorities during this phase

- large Studio build-out;
- heavy Store / merchant dashboard;
- Shopify public app;
- WooCommerce plugin;
- public API;
- broad SDK expansion unrelated to acquisition;
- large consumer feature projects unrelated to the funnel.

---

## 8. Growth / Marketing execution backlog

This is the authoritative marketing execution scope for the 10× phase.

### P0 — Search demand capture

1. Build a **query opportunity table** from GSC using query × landing page × country × device.
2. Select the first **20–30 high-intent Search→Tool pages**.
3. For each page define:
   - target query / intent;
   - user question;
   - first useful answer;
   - required original visual;
   - product continuation CTA;
   - internal-link targets;
   - measurement tag.
4. Refresh existing pages with impressions / ranking upside before creating weak new pages.
5. Review first batch after indexing and initial impression data before expanding page families.

### P0 — Visual asset system

1. Create a reusable visual library for the priority Search→Tool pages.
2. Reuse the same strong asset across:
   - site page;
   - Google Images;
   - Pinterest;
   - YouTube thumbnail / explanation where relevant;
   - external editorial references.
3. Every distributed visual must point to a relevant landing page, not generically to the homepage.

### P0 — AI discovery consistency

The canonical public identity is:

> **VisuTry is an eyewear decision and conversion platform that helps shoppers discover suitable frames, preview them, compare options, and move toward purchase.**

The canonical consumer path is:

> **Face Shape Detector → Glasses Advisor → Virtual Try-On → Frame Compare**

The canonical merchant position is:

> **VisuTry Store is an AI Commerce / Campaign Engine for eyewear merchants that turns human and AI-assistant traffic into personalized frame discovery, measurable purchase intent, and conversion signals.**

Execution requirements:

1. Keep first-party product descriptions and names consistent:
   - Face Shape Detector;
   - Glasses Advisor;
   - Virtual Try-On;
   - Frame Compare.
2. Treat `src/lib/product-positioning.ts` as the code-level public-facts contract for metadata and structured data.
3. Keep `public/llms.txt`, homepage metadata/schema, Store metadata/schema, pricing, FAQ, privacy, and visible product copy aligned with that contract.
4. Keep pricing, privacy, capability, and limitation facts consistent:
   - the Face Shape Detector is free, no-login, and on-device;
   - Advisor, Try-On, and Compare use account-based trials or credits;
   - the Credits Pack is a one-time purchase and purchased credits do not expire;
   - account uploads and results are private by default;
   - face shape is a styling estimate, not medical or identity recognition;
   - virtual try-on does not guarantee physical fit, prescription, or comfort.
5. Do not make model-vendor names part of VisuTry's durable public identity.
6. Do not describe VisuTry globally as a general clothing, footwear, accessories, or universal fashion try-on platform. Legacy capabilities may remain available without defining the brand.
7. Describe Store as agent-ready through public facts, stable URLs, structured metadata, and attribution. Do not claim a public agent API, autonomous purchase action, SDK, Shopify app, or WooCommerce plugin before those surfaces exist.
8. Convert recurring concrete eyewear questions into answerable first-party pages.
9. Track ChatGPT and other identifiable AI landing pages and continuation behavior.

Acceptance conditions:

- the canonical descriptions above appear without contradictory global claims across machine-readable and primary visible surfaces;
- `llms.txt` covers both the consumer workflow and merchant product;
- Organization, WebSite, and Store structured data describe the same eyewear decision / conversion category;
- global metadata contains no model-vendor positioning and no multi-category try-on identity;
- all supported locales preserve the four product roles and the same privacy / pricing boundaries;
- the weekly dashboard compares AI Assistant sessions, engaged sessions, engagement rate, continuation events, landing pages, and verified revenue;
- any AI landing page with rising sessions but falling qualified continuation receives an improve / merge / stop decision.

### P1 — External distribution

Run distribution around actual user questions and useful assets, not generic promotion.

Priority channels:

- YouTube eyewear / face-shape / glasses-selection videos;
- Reddit threads with genuine eyewear decision questions;
- relevant eyewear, optometry, style, AI-tool, and ecommerce publications;
- legitimate tool directories;
- resource-page and methodology outreach.

Review MPU first. Use qualified sessions, product behavior, citations and user questions to explain outcomes and select the next test.

### Marketing non-priorities

- generic fashion content with no product continuation;
- mass AI-written blog production;
- arbitrary page-count targets;
- arbitrary backlink-count targets;
- comment-volume targets;
- broad paid media intended to manufacture traction.

---

## 9. Product / Analytics execution backlog

### P0 — Measurement model

At minimum preserve or implement:

- `face_shape_detector_start`
- `face_shape_detector_upload`
- `face_shape_detector_complete`
- `face_shape_detector_cta_click`
- `seo_funnel_click`
- `try_on_start`
- `try_on_complete`
- `frame_compare_start`
- `frame_compare_complete` where available
- `view_pricing`
- `begin_checkout`
- `purchase`

Events should carry where technically appropriate:

- `landing_page`
- `landing_locale`
- `page_path`
- `country`
- `source`
- `medium`
- `growth_source`
- `query_cluster`
- `content_cluster`
- `product_path`
- `value`
- `currency`
- `checkout_session_id` on `begin_checkout`
- `purchase_context` (`pricing` or `face_analysis_report`)
- `face_analysis_task_id` for report-unlock Checkout flows

Privacy requirements remain strict: no user face photos, raw biometric landmarks, or personally identifying facial information may be sent to growth analytics.

`purchase` must be server-verified and deduplicated by transaction identifier.

Stripe Checkout lifecycle is also persisted server-side. A row is created as
`PENDING` before redirect, then signed webhooks move it to `COMPLETED` or
`FAILED` with a reason such as `checkout_session_expired` or
`async_payment_failed`. GA is the behavioral view; Stripe plus the Payment
table is the payment-system source of truth.

The current consumer Checkout baseline and reopening conditions are defined in
`docs/ops/consumer-checkout-observation-2026-08-10.md`. Checkout is in an
observation period: do not change price, Link, payment-method presentation,
report-unlock copy, or Checkout layout until at least 14 days and 30–50 unique
Sessions have accumulated, unless a payment-integrity incident is found.

### P0 — Weekly dashboard

Maintain one weekly view containing at least:

| Dimension | Required view |
| --- | --- |
| Overall | MPU, first-time and returning payers, then acquisition and payment diagnostics |
| Engine | Search / Visual / AI / External |
| Funnel | Detector → continuation → Try-On / Compare → Checkout → Purchase |
| Landing | top landing pages by qualified sessions and revenue |
| Source | source / medium and revenue / 1,000 sessions |
| Geography | country and locale |
| Quality | paid conversion and revenue / 1,000 qualified sessions |

### P1 — Decision analysis

Every week identify:

- top 5 pages / sources to scale;
- top 5 queries with realistic ranking upside;
- largest funnel drop-off;
- weak traffic sources to stop;
- acquisition patterns worth replicating;
- any unexpected payer / repeat-use behavior worth user research.

---

## 10. Cross-functional execution matrix

| Initiative | Engineering | Growth / Marketing | Product / Analytics |
| --- | --- | --- | --- |
| Search→Tool page template | **Owner** | Requirements / content | Measurement / priority |
| 20–30 landing pages | Technical support | **Owner** | Prioritization / review |
| SEO indexation / sitemap / canonical | **Owner** | QA intent / metadata | Monitor indexing |
| Visual asset library | Tooling support | **Owner** | Select high-value topics |
| Google Images / Pinterest distribution | Infra support | **Owner** | Measure quality |
| AI crawler / technical accessibility | **Owner** | Fact consistency / pages | Monitor AI referrals |
| YouTube / Reddit / outreach | — | **Owner** | Measure and stop/scale |
| Detector continuation CTA | **Owner** | Copy / user intent | Funnel diagnosis |
| Try-On / Compare exposure | **Owner** | Messaging | Funnel diagnosis |
| Analytics instrumentation | **Owner** | naming requirements | **Accountable** |
| Weekly GTM dashboard | data support | channel notes | **Owner** |
| Weekly stop / scale decisions | feasibility input | channel input | **Owner / facilitator** |

“Owner” means the team that is responsible for delivery. “Accountable” means the team that defines whether the delivered output is trustworthy enough for decision-making.

---

## 11. First 30-day execution plan

The first 30 days should be run as four weekly sprints rather than as a loose list of GTM activities.

### Week 1 — Measurement + production system

**Engineering**

- audit all funnel events and purchase attribution;
- fix missing / duplicate event issues;
- establish Search→Tool landing template;
- verify canonical / sitemap / hreflang / robots for current growth pages;
- verify mobile Detector → result → next-step flow.

**Growth / Marketing**

- build query opportunity table;
- select first 20–30 target pages, but only queue the first 8–10 for immediate production;
- define visual requirements for those pages;
- audit current first-party product facts for AI consistency;
- inventory reusable backlink / YouTube / Reddit research from historical plans.

**Product / Analytics**

- freeze the funnel definition;
- create the weekly baseline dashboard;
- establish baseline for qualified sessions, Detector continuation, paid conversion, and revenue / 1,000 sessions.

**Week 1 gate:** Do not scale content production until attribution and page template are usable.

### Week 2 — First acquisition batch

**Engineering**

- ship any remaining landing-template blockers;
- implement internal-link modules and image-discovery requirements;
- fix major Detector continuation friction found in Week 1.

**Growth / Marketing**

- publish / optimize the first 8–10 Search→Tool pages;
- produce original visuals for the batch;
- distribute selected visuals to Google Images / Pinterest-ready surfaces;
- run a focused external distribution batch around the exact questions covered by those pages.

**Product / Analytics**

- verify indexing / impressions / landing sessions;
- verify new traffic enters Detector / Try-On / Compare;
- flag any intent mismatch immediately.

### Week 3 — Second acquisition batch + conversion fixes

**Engineering**

- fix the largest measured acquisition-to-product bottleneck;
- implement lightweight messaging / CTA changes needed for testing;
- improve page or upload performance where data shows friction.

**Growth / Marketing**

- produce the second 8–10 page batch using Week 2 evidence;
- scale only the visual formats showing discovery;
- deepen AI-answerable pages around queries already producing traffic;
- continue only external channels producing referral, authority, or strong question insight.

**Product / Analytics**

- compare first-batch pages by impressions, clicks, Detector entry, continuation and purchase behavior;
- recommend winners to scale and losers to modify / stop.

### Week 4 — Consolidate winners

**Engineering**

- remove recurring production bottlenecks;
- address purchase / payment failures if visible;
- complete P1 acquisition infrastructure with proven need.

**Growth / Marketing**

- complete the initial 20–30 page set only where evidence supports it;
- strengthen internal links and external references to the strongest clusters;
- concentrate distribution on the top-performing questions / assets.

**Product / Analytics**

- run 30-day review;
- decide which two or more engines deserve increased resources for Days 31–60;
- recalculate traffic, conversion, payer, and revenue baselines.

**30-day exit target:** monthly run-rate trending toward **3,000–5,000 qualified sessions** with no material collapse in paid-conversion quality.

---

## 12. Days 31–60 and 61–90

### Days 31–60 — Replicate proven patterns

Target: **7,000–10,000 monthly sessions**.

Engineering focuses on:

- removing bottlenecks in winning acquisition flows;
- improving continuation and conversion based on measured drop-off;
- supporting scalable page / visual production without bespoke implementation.

Growth focuses on:

- expanding only winning query families;
- improving CTR and rankings with realistic upside;
- scaling successful visual formats;
- concentrating AI content and external distribution on proven intent clusters.

Product / Analytics focuses on:

- comparing quality by engine, source, page, locale, and country;
- protecting paid conversion and revenue / 1,000 sessions;
- deciding what stops and what doubles down.

### Days 61–90 — Scale winners

Target: **15,000–20,000 monthly sessions**.

Engineering focuses only on scaling constraints and high-volume funnel conversion.

Growth scales proven query clusters, visual templates, locales, and distribution surfaces; low-quality traffic sources are stopped even if they create raw pageviews.

Product / Analytics prepares the commercial review using the larger sample:

- paid conversion by acquisition intent;
- revenue by source / landing page;
- Credits Pack behavior;
- repeat payer patterns;
- whether pricing or packaging should be tested next;
- whether consumer evidence is now strong enough to change Studio / Store / B2B sequencing.

---

## 13. Weekly operating cadence

### Monday — Prioritize

30–45 minutes.

Decide:

- which pages / channels / funnel bottlenecks matter this week;
- exact Engineering tasks;
- exact Growth tasks;
- success / stop criteria.

### During week — Execute independently

Engineering and Growth operate as separate queues. Cross-team dependencies must be explicit, not discovered at the end of the sprint.

### Friday — Review

30–45 minutes.

Answer only:

1. How did MPU, first-time and returning payers change? Which engines contributed qualified sessions?
2. Which pages / sources produced Detector, Try-On, Compare, Checkout or Purchase behavior?
3. What changed in paid conversion and revenue / 1,000 sessions?
4. Which Engineering change removed a meaningful funnel constraint?
5. Which Growth activity deserves more volume?
6. What stops next week?

No experiment survives repeated weak reviews because effort has already been invested in it.

---

## 14. Decision rules

| Observation | Decision |
| --- | --- |
| Sessions rise and product continuation stays healthy | Check first-time and returning payers before scaling |
| Search impressions rise but CTR is weak | Improve title, snippet, intent match, visual presentation |
| Landing traffic rises but product entry is weak | Fix intent-to-product connection |
| Detector completion rises but continuation does not | Fix result-page CTA / recommendation path |
| Checkout rises but purchase does not | Inspect price, trust, payment, technical failure |
| AI referrals rise but product behavior is weak | Reassess answer / landing intent match |
| Visual discovery rises but engagement is weak | Change asset intent or destination |
| External distribution creates no referral, authority, or question insight | Stop / reduce |
| Page family remains unindexed or demandless after a reasonable window | Fix, merge, rewrite, or stop |
| Revenue / 1,000 sessions falls materially as traffic scales | Treat growth as low quality and reallocate effort |

---

## 15. Explicit non-priorities

During the current 60–90-day phase, do not create independent initiatives for:

- another GTM master plan;
- a separate SEO master plan;
- a separate GEO / AI-search master plan;
- a backlink KPI program;
- a YouTube-comment KPI program;
- a Pinterest KPI program;
- page-count targets detached from demand;
- 1,000+ page programmatic SEO;
- large paid-acquisition campaigns intended to manufacture traction;
- large consumer features unrelated to the funnel;
- large B2B implementation before merchant validation.

---

## 16. Document governance

### Commercial and acquisition strategy

`docs/strategy/commercial-strategy.md` owns company direction and the roles of Consumer and Merchant. This file owns Consumer acquisition strategy and measurement policy; **Organic acquisition aperture** is the canonical Google traffic 10× section. Merchant SMB strategy is separate in `docs/strategy/merchant-plg-growth-v1.md`.

### Current goals and execution

[VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and its linked Issues / PRs own current goals, priority, responsible role, execution status, next action, acceptance, evidence links and review dates. This follows [ADR-014](../../decisions/ADR-014-github-projects-execution-source-of-truth.md). Update the Project/Issue when work changes; do not maintain a parallel active queue in this file or `docs/project/seo-backlog.md`.

### Evidence, references and archives

SEO/GEO architecture, keyword research, backlink ledgers, YouTube/Reddit history, competitor research, old growth sprints, programmatic SEO plans and channel packets remain evidence and reusable tactics. Preserve dated research and production proof; promote a finding to a scoped Issue before scheduling work.

Projects controls execution within the strategy. It does not redefine search metrics, free/paid boundaries, source attribution or permission scope. Historical acquisition instructions that conflict with Organic acquisition aperture remain historical.

---

## 17. One-line decision standard

> How will this work increase first-time or returning payers, protect existing payment paths or improve MPU measurement, and what evidence will determine the next decision?

## 18. Change log

| Version | Date | Change |
| --- | --- | --- |
| 3.5 | 2026-12-30 | Adopted MPU for Consumer PLG and linked the v1.5 baseline. |
| 3.4 | 2026-11-01 | Restarted weekly SEO/GEO operations, fenced stale GA/GSC snapshots, and gated additional content/Visual SEO expansion on fresh qualified-traffic and purchase evidence. |
| 3.3 | 2026-08-15 | Added the latest GA checkpoint: +32.43% weekly sessions, +118.82% AI Assistant sessions, current 28-day and seven-day run rates, the 3,000–5,000 milestone status, and the weekly-versus-monthly growth measurement rule. |
| 3.2 | 2026-08-10 | Froze the consumer and merchant AI-facing message contract; added the AI traffic-quality baseline and claim boundaries; closed the current Checkout optimization round with a server-side lifecycle observation protocol and evidence-based reopening conditions. |
| 3.1 | 2026-08-03 | Split the 10× qualified-traffic plan into Engineering, Growth, and Product / Analytics execution backlogs. |
| 3.4 governance | 2026-12-14 | Separated canonical Consumer acquisition strategy/measurement from Project-managed execution under ADR-014; preserved Organic acquisition aperture without changes. |
