# Merchant shortlist challenge · #607 / #609

Run from the repository root with the existing development dependencies. All inputs are synthetic. No external API, database, image or shopper is accessed.

```sh
npx tsx scripts/stylist/benchmark.mjs --baseline > /tmp/visutry-v2.json
npx tsx scripts/stylist/benchmark.mjs > /tmp/visutry-comparison.json
npx tsx scripts/stylist/shortlist-qa.mjs
node scripts/stylist/review-pack.mjs /tmp/visutry-comparison.json /tmp/visutry-review
```

## Reproducible scope

Fixture v1 is frozen by a digest in the runner. It holds 36 variants (35 from Atelier and one foreign tenant), explicit campaign subsets, 40 answerable requests and 10 exception cases. The oracle lists acceptable IDs and counts by hand. Only compare changes on an unchanged suite. Version new requirements in a separate suite.

The baseline uses actual readiness and store-rank-v2, mirroring the tenant, campaign and active frame gates. Input starts after geometry extraction. V2 gets the same geometry signals but no post-filter for unsupported shopping constraints. Its empty-pool FRAME_INACTIVE is represented as a status in the harness. The output retains full lists with scores and reasons. Mechanical checks inspect only the first three slots, count, allowed IDs, parent model duplication, preference coverage and nonempty reasons. They do not establish that users like the frames or that explanations are adequate.

## Results on main 7ff661a678cc454f70409516c8206aacb009742b with the isolated candidate

Node 24.24.0, local TS resolution hooks, synthetic domain inputs. In one sequential run, including checks, v2 took 18.6 ms and the candidate 22.4 ms for all 50 queries. Single-run times do not predict service latency. No provider calls or billed renders. Pure-function replay and reversed input order passed. No integration, billing, human grading or launch has been verified.

| Mechanical checks | v2 | Candidate |
|---|---:|---:|
| Answerable | 5/40 | 40/40 |
| Exceptions | 0/10 | 10/10 |
| Cases containing ineligible items | 40 | 0 |

45 mechanical improvements, five unchanged, zero regressions. Many v2 ties resolve by ID, so the first two variants of one model often occupy two slots. This challenge deliberately probes unsupported conditions and is not representative of live demand. Parent model and mass are explicit fixture facts. Without verified values the caller must omit them, never infer them from names, material or photography. Missing model IDs only allow per-ID deduplication. Do not surface internal sort weights as confidence. Reverting the experiment requires no production change. Existing entry points still call v2.

## Frozen two-person review

Give each independent reviewer one sheet and the catalog, without the key, baseline, oracle, or version labels. Keep the key and original JSON until decisions are locked. A/B order is randomized per case, though explanatory style can give clues. Each reviewer records pass or fail plus supporting SKU and field for both outputs. Pass an answerable row only when all expected distinct choices up to three meet every explicit condition, satisfy available preferences, give grounded reasons for the differences and avoid unsupported stock, fit or medical statements. Fail padding or unexplained omissions. Require the specified no-match, clarification or unavailable state on exception cases. Resolve disagreements by independent third review before unmasking. Require at least 34/40 and no decline against v2, 10/10 exception decisions, and zero hard-condition or factual errors. Retain both votes, adjudication and any hold decision. No human scores are claimed here.

## Actual top-three trace

Full inputs, evidence fields, reasons and timings are emitted by the runner. Missing values below indicate an empty result.

| Case | v2 | v2 flags | Candidate |
|---|---|---|---|
| Q01 | F01 F02 F04 | duplicate | F01 F04 F03 |
| Q02 | F01 F02 F04 | count, ineligible, duplicate | F01 F03 |
| Q03 | F01 F02 F03 | count, ineligible, duplicate | F01 |
| Q04 | F01 F02 F03 | count, ineligible, duplicate | F29 |
| Q05 | F01 F02 F03 | count, ineligible, duplicate | F32 |
| Q06 | F01 F02 F03 | count, ineligible, duplicate | F31 F32 |
| Q07 | F01 F02 F03 | ineligible, duplicate | F12 F20 F21 |
| Q08 | F01 F02 F03 | ineligible, duplicate | F02 F03 F19 |
| Q09 | F01 F02 F03 | count, ineligible, duplicate | F06 F30 |
| Q10 | F01 F02 F03 | count, ineligible, duplicate | F06 |
| Q11 | F01 F02 F03 | count, ineligible, duplicate | F08 |
| Q12 | F08 F09 | count, duplicate | F08 |
| Q13 | F01 F02 F03 | ineligible, duplicate | F09 F19 F24 |
| Q14 | F01 F02 F03 | count, ineligible, duplicate | F18 F22 |
| Q15 | F01 F02 F03 | ineligible, duplicate | F01 F04 F19 |
| Q16 | F01 F02 F03 | ineligible, duplicate | F01 F04 F22 |
| Q17 | F01 F02 F03 | ineligible, duplicate | F08 F16 F20 |
| Q18 | F01 F02 F03 | ineligible, duplicate | F10 F11 F22 |
| Q19 | F03 F05 F07 | ineligible | F05 F12 F13 |
| Q20 | F01 F02 F03 | ineligible, duplicate, preference | F12 F13 F21 |
| Q21 | F01 F02 F03 | ineligible, duplicate | F09 F15 F21 |
| Q22 | F01 F02 F03 | ineligible, duplicate | F07 F11 F18 |
| Q23 | F01 F02 F03 | count, ineligible, duplicate | F10 F16 |
| Q24 | F01 F02 F03 | ineligible, duplicate | F14 F20 F32 |
| Q25 | F01 F02 F03 | ineligible, duplicate | F06 F17 F30 |
| Q26 | F01 F02 F03 | ineligible, duplicate | F07 F10 F18 |
| Q27 | F01 F02 F03 | count, ineligible, duplicate | F01 |
| Q28 | F01 F02 F03 | count, ineligible, duplicate | F13 |
| Q29 | F01 F02 F03 | ineligible, duplicate, preference | F13 F25 F01 |
| Q30 | F01 F02 F03 | duplicate, preference | F16 F20 F01 |
| Q31 | F01 F02 F03 | ineligible, duplicate | F22 F06 F12 |
| Q32 | F01 F02 F03 | ineligible, duplicate | F12 F17 F20 |
| Q33 | F01 F02 F03 | ineligible, duplicate | F01 F06 F17 |
| Q34 | F03 F17 | pass | F03 F17 |
| Q35 | F04 F08 F11 | pass | F04 F08 F11 |
| Q36 | F01 F03 F04 | count, ineligible | F01 F03 |
| Q37 | F29 F30 F32 | count, ineligible | F32 |
| Q38 | F03 F07 F09 | pass | F03 F07 F09 |
| Q39 | F12 F21 F32 | pass | F12 F21 F32 |
| Q40 | F23 | pass | F23 |
| Q41 | F01 F02 F03 | status, count, ineligible, duplicate | NO_MATCH |
| Q42 | F01 F02 F03 | status, count, ineligible, duplicate | CLARIFY |
| Q43 | F01 F02 F03 | status, count, ineligible, duplicate | CLARIFY |
| Q44 | F01 F02 F03 | status, count, ineligible, duplicate | CLARIFY |
| Q45 | F29 F30 | status, count, ineligible | NO_MATCH |
| Q46 | F01 F02 F03 | status, count, ineligible, duplicate | NO_MATCH |
| Q47 | F31 | status, count, ineligible | NO_MATCH |
| Q48 | FRAME_INACTIVE | status | CATALOG_UNAVAILABLE |
| Q49 | FRAME_INACTIVE | status | CATALOG_UNAVAILABLE |
| Q50 | F01 F02 F03 | status, count, ineligible, duplicate | NO_MATCH |

## Local demo and evidence

Run from the repository root with Node 24.2+ and the comparison file above.

```sh
npx tsx scripts/stylist/catalog-qa.mjs
node --test scripts/stylist/attribution.test.mjs
node scripts/stylist/build-demo.mjs /tmp/visutry-comparison.json /tmp/visutry-demo
node scripts/stylist/demo-qa.cjs /tmp/visutry-demo
```

Open VisuTry-Stylist.html locally. Change USD 150 to 120, 90, 20 and verify 3, 2, 1, 0 results. Compare two frames, preview a message, cancel a reset and inspect the case selector. The fixed face signals, frame drawings and contact preview do not invoke VTO, storage, inventory, billing or delivery. Open VisuTry-Catalog.html, repair Pine and verify 3→4 recommendable. All changes are in memory.

The attribution replay uses a normalized synthetic event contract, independent from production analytics. It requires a distinct batch on each new submit and stable event IDs on retries. No client display, no denominator. Events outside the current merchant/session/experience/version/batch or for a non-candidate frame are excluded. Only set completeCostLedger after independent reconciliation. There is no order or billing proof.
