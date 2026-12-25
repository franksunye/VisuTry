# Public HTML Release Pipeline v1

**Status:** Manual-only release control plane for the live Consumer and Store/Campaign public-edge contracts.
**Last validated:** 2026-09-20

VisuTry keeps the hosting boundary explicit:

- Vercel is the canonical producer of Next HTML, RSC/Flight, `/_next/static/*`, application runtime, APIs, auth, payments, Face Analysis, Try-On, and AI runtime.
- Cloudflare is the public delivery/cache layer for the reviewed traffic Worker and its non-Next Static Assets. It may serve a cached final anonymous HTML response produced by Vercel for the exact reviewed Public HTML Offload allowlist.
- Cloudflare does not independently render, build, or produce a second Next.js frontend or client artifact graph.
- Cloudflare may deliver final anonymous HTML produced by Vercel for the separately reviewed Consumer and bounded EN Store/Campaign contracts. This does not transfer Next.js producer ownership to Cloudflare.

## Discovery snapshot delivery

The Vercel postbuild considers a finite set of 573 canonical URLs. They cover the
localized blog hubs, selected articles, guide, style and sunglasses detail pages,
English face shape and hairstyle details, and selected localized tool landing pages. The count is a ceiling. Stage
only non-revalidating Next HTML with safe metadata, correct canonical URL,
language, alternates, structured data and client assets. Keep the existing
noindex JSON namespace and fail back to Next for any missing or invalid object.
During the main Workers Build, wait up to five minutes for the corresponding
public Next manifest. The producer exports only the validated documents as
compressed batches of 16. Verify revision, membership, ordering, checksums,
canonical and SEO metadata and recheck the live manifest before moving the
complete set into the Static Assets directory. The original seven URL routes
include the English detector and advisor article. These two now join the
versioned document set without duplicating a route. No client bundles or
RSC responses enter the release. A clean cold document loads first from
the Worker asset binding, then the same-revision static Next object and
finally the original page on failure. No request data enters the lookup.
The Worker compares the producer revision with its asset binding before use.

Check the active Worker commit and production alias together. Rerun the
read-only production smoke after both deploy. Require cloudflare-assets and
the deployed revision on discovery samples to claim direct delivery. A
fallback to vercel-static can preserve functionality but is not acceptance.
Include the one-time transfer in project network measurements. Monitor
ISR units, FOT and public request volume independently for two full days.
For producer changes always build the Worker against that deployment.
Rollback both artifacts to the same revision. Purging alone cannot remove
a bundled document. Retain the prior working pair until checks pass.

Versioned keys separate early and stable fills. Guide storage can reach six
hours after the first hour. Other snapshot storage stays at one hour with
a five-minute initial namespace. The discovery purge tag remains in use.
The additional 135 article and landing routes cannot store a fallback response.

Public article covers, curated brand imagery and frame examples use the same build-time variant
registry as guides. Inspect the responsive srcset and verify native clamping
and original metadata URLs. Remote and private inputs stay outside the index.
Five exact non-application GET/HEAD paths return an empty no-store 404 on
the production host. No path prefixes, agent matching or authentication rules.
Roll back the Worker and route declarations together, then revert the application
if needed. Purge discovery and check the versions and public smoke.

Compare matched production windows, recording total Vercel ISR units, FOT,
FDT and Cloudflare requests by family. Track 50% decreases in both ISR and
FOT as targets only. Break out traffic mix, image transforms, errors and
deployments. Never count a snapshot fill or an edge hit as billed savings.

Check both blog source markers in the post-alias smoke log. A cache HIT alone
cannot establish that a static object filled it. Verify canonical and alternate
links, structured data, robots, asset loads, navigation and Flight. Roll back
the Worker lookup on any mismatch. Compare ISR read units and bytes against
static-file delivery and total transfer, including Vercel FDT.

## Static XML delivery

The production traffic build stages the sitemap index, core and blog XML
under `__discovery` in the Static Assets binding. It invokes the same three
force-static Next GET handlers in an isolated process. Next's image loader
resolves the guide image URLs. No client images or Next bundles are copied
by that step. Dynamic entries remain on the original dynamic endpoint.
A change to static sitemap inputs must ship in the Worker build as well.

A clean anonymous XML response has `x-visutry-edge-cache: STATIC`.
The versioned six-hour XML cache described below is the fallback for a
missing asset, invalid XML envelope or binding failure. Private, conditional,
query and Flight requests retain their previous bypass. Never treat a
fallback HIT as proof the new assets are active. Check the three source
markers in the post-deploy smoke log and compare per-route ISR units and
bytes against matched production windows. Revert the asset lookup on parity
or freshness failure. A tag purge alone cannot change a deployed static file.

## Discovery delivery release

The verified main release purges the original seven exact URLs and then the
`visutry-public-discovery-v1` tag. This tag covers generated canonical
guide, style and sunglasses details in nine locales, blog hubs, the selected
localized articles outside the seven original URLs, English face shape and
hairstyle details, the sitemap index, and the core and blog XML documents.
Anonymous full GET/HEAD requests retain the one-hour downstream policy.
Only allowlisted glasses-guide details and the three static XML documents get six hours of internal storage after the first
hour of a Worker release. The initial and stable keys are separate and
versioned. Without version metadata, the limit remains one hour. Requests with cookies, authorization, query parameters,
conditional reads, ranges and Flight signals go to Vercel. The dynamic
sitemap, original images and Next client graph keep their existing owners.

For the guide pilot, compare production ISR units and bytes for
`/[locale]/glasses-guide/[slug]` against incoming guide requests, both
absolute and per thousand, paired by weekday and hour. Exclude the initial
hour. Track unmodified style routes as a control and reconcile daily network
totals separately. Revert the guide change and purge the discovery tag on
stale assets, parity or isolation failures. Do not extend to other HTML
until the production figures confirm a reduction.

Run the release workflow with the verified production deployment ID and
current main SHA. Check the route diff and both purge results. Warm probes
include English and French details and the three static XML documents.
Verify images at 390 and 1440 px, including the blog and style pages. Compare
canonical URLs, language alternates, JSON-LD and sitemap entries with the
previous release. Check the seven-day usage trend against the pre-release
baseline without extrapolating from the first cache fill.

The production Next and Worker builds each generate `/public-media/` from
repository images using the pinned Sharp version. Next provides fallback
files while the Worker release is pending. The loader only selects a
generated variant when it is smaller. Original discovery URLs remain valid.

If responses diverge, restore the previous Worker and its matching route
inventory first. Verify origin delivery for the removed routes. Restore the
previous Vercel deployment if the Next image delivery regresses. Revert the
corresponding changes on main before the next release. Do not purge the
whole zone or change DNS.

## Previous production state — 2026-09-20

Consumer Public HTML Offload is **PRODUCTION PASS**.

- Production deployment identity and active Worker version are verified by the release control plane; exact route inventory remains code-authoritative.
- The code-authoritative `PUBLIC_HTML_OFFLOAD_PURGE_URLS` allowlist has seven exact Consumer URLs; all seven were successfully purged.
- All seven URLs observed valid `MISS → HIT` behavior with HTTP 200, `x-visutry-edge-cache: HIT`, and `CF-Cache-Status: HIT` on cache hits.
- Browser smoke passed for all seven Public pages. Try-On, Face Analysis, and Dashboard remained healthy.
- No Vercel configuration, DNS, D1, or unrelated Cloudflare rule changes were made for this validation.

Store/Campaign Public Edge is also **PRODUCTION PASS** for the bounded EN
`/store/*` and `/c/*` public families. The exact live Worker route inventory is
owned by the repository code/generated manifest and is intentionally not
duplicated here.

- Anonymous eligible final HTML may be served from Cloudflare after being produced by Vercel.
- Attribution query variants such as UTM and click identifiers share the canonical HTML cache object; unsafe, personalized, authenticated, RSC, and prefetch requests bypass to Vercel.
- Freshness is write-driven through deterministic per-document Cache-Tag invalidation.
- The public-to-interactive boundary is intentional: passive page load does not create a Store Session; the explicit privacy/interaction boundary creates it, and UTM attribution reaches the canonical MerchantSession path.
- The production proof included cache `HIT → write → MISS/DYNAMIC → refreshed HIT → restore → MISS/DYNAMIC → original HIT`, with no manual Cloudflare purge and no production residue.
- The public HTML and interactive flows remained healthy; no image upload, AI, quota, or payment side effect was part of the proof.

The seven-route inventory remains authoritative in `cloudflare-router/public-html-offload.ts`; this document intentionally does not duplicate it.

## Store/Campaign public HTML v1

The implementation adds `www.visutry.com/en/store/*` and `www.visutry.com/en/c/*` as two bounded Worker invocation routes. The Worker classifier is stricter than the Cloudflare wildcard: only exact semantic detail shapes with valid slugs can enter the shared anonymous HTML cache. Roots, malformed/extra segments, non-EN locales, RSC/Flight, cookies/authorization, preview/personalized requests, and unknown query parameters fail open to Vercel.

The Store/Campaign query contract is deliberately allowlisted. `utm_*`, `gclid`, `gbraid`, `wbraid`, `fbclid`, `ttclid`, `msclkid`, `source`, `medium`, `surface`, `campaign`, and the bounded client-only `merchantContinuation` context are ignored in the HTML cache key because they do not change server-rendered discovery HTML. The browser URL is preserved. Unknown parameters remain a Vercel bypass, and the existing Consumer routes retain their separate exact no-query contract.

Vercel remains the sole Next.js producer. Cloudflare only caches final 200 anonymous HTML fetched from Vercel. The existing seven Consumer purge URLs and release warm-up contract remain unchanged. Store/Campaign freshness is write-driven through deterministic per-document `Cache-Tag` values and the server-only purge client using `CLOUDFLARE_PUBLIC_HTML_PURGE_TOKEN` and `CLOUDFLARE_ZONE_ID`; safe attribution query variants therefore share one canonical cache object without relying on purge-by-URL for Worker custom Cache API keys. Purges are processed in batches of at most 100 and never truncate the derived set.

Successful public-discovery writes invalidate Next tags/paths first and then purge the exact affected Store/Campaign document tags. Merchant and catalog writes pass the before/after public-admission membership so publish, unpublish, deactivation, removal, and slug changes purge both old and new tags. Purge failure is logged with resource type, batch counts, and partial-failure state; it does not falsely roll back a committed database write, and writes never warm the edge.

Asset audit completed 2026-09-20 against valid production HTML samples `/en/store/ello-sunglasses`, `/en/c/ello-sunglasses/petite-fit`, and `/en/c/visutry-demo/everyday-fit`: HTTP 200 responses contained stable public asset URLs and no observed `X-Amz-*`, `signature`, `token`, `expires`, `/signed/`, or `/private/` markers. The runtime `PRIVATE_SIGNED` policy is not made public by this branch. This is a bounded sample gate, not a storage-policy change; any future production sample containing an expiring signed asset URL blocks expansion of the Store/Campaign edge contract. `/_next/image` and `/_next/static/*` remain Vercel-owned.

## Normal release

1. Vercel creates the Production deployment.
2. The release workflow independently verifies the deployment ID, project ID, team ID, `target=production`, `readyState=READY`, expected Git SHA, and `www.visutry.com` alias through the Vercel API.
3. The target SHA must equal the current fetched `origin/main` SHA. Dispatch inputs are not proof.
4. The workflow purges the seven exact Consumer Public HTML URLs, warms them, and classifies the response. An explicit `cf-mitigated: challenge` is classified as `SECURITY_CHALLENGE_SKIP`; ordinary 403/5xx responses remain failures.
5. The existing `scripts/production-smoke.mjs` runs against the independently verified Vercel Production origin and verifies Vercel ownership of Next HTML, RSC/Flight, and `/_next/static`, plus protected application guards.
6. When the GitHub-hosted probe is challenged, trusted local/Chrome validation is the authoritative evidence for public-domain Edge HIT, canonical delivery, and hydration. The Runner is not treated as the authoritative Edge HIT observer in that case.

## Cloudflare-affecting release

The workflow classifies the first-parent change set of the target main commit. A Cloudflare deploy is required when the change touches:

- `cloudflare-router/**`
- `wrangler.production-traffic-layer.jsonc`
- `scripts/prepare-cloudflare-assets.mjs`
- `public/**` (the current asset preparation stages all of `public/`)
- `package.json` or `package-lock.json` (the Worker build/deploy dependency surface)

When required, the order is:

`Vercel proof → Cloudflare artifact build/deploy → live route verification (derived contract) → exact seven-file Consumer purge → warm/classify → Vercel-origin producer smoke → trusted Edge evidence where required`.

Ordinary application page copy, React components, APIs, Merchant logic, and database changes do not require a Cloudflare Worker deploy because Vercel remains their producer. If the changed-file comparison cannot be established, the classifier fails closed and requires a deploy. Manual `force` remains available for an explicit conservative deploy; there is no skip mode.

## Workflow and credentials

`.github/workflows/public-html-release.yml` is intentionally `workflow_dispatch` only. It has no push, schedule, or automatic `repository_dispatch` trigger. It uses `contents: read` and a non-canceling production concurrency group.

### GitHub Release Control Plane

- `CLOUDFLARE_D1_CACHE_PURGE_TOKEN` for the existing exact Consumer purge path
- `CLOUDFLARE_PUBLIC_HTML_WORKER_DEPLOY_TOKEN` for an explicitly required traffic-layer deploy and live route verification
- the Vercel deployment-read credential (`VERCEL_D1_DEPLOYMENT_READ_TOKEN`), with `VERCEL_PROJECT_ID` and `VERCEL_TEAM_ID` repository Variables

The Cloudflare zone identifier is non-secret workflow configuration when needed
for control-plane addressing; it is not a purge credential.

### Vercel Production Runtime

- `CLOUDFLARE_ZONE_ID`
- `CLOUDFLARE_PUBLIC_HTML_PURGE_TOKEN`

The runtime purge token is least privilege: it is scoped to the `visutry.com`
zone with Cache Purge only. No credential value is documented here.

The Worker deployment credential is separate from the runtime purge token:

`CLOUDFLARE_PUBLIC_HTML_WORKER_DEPLOY_TOKEN`

It must be scoped to this zone/account for Worker deployment and Worker Route read/verification. It is deliberately separate from the cache-purge token. No credential is created or exposed by this PR.

## Rollback

- Roll back application code through Vercel.
- Roll back the traffic Worker separately through the Cloudflare Worker version mechanism.
- After either rollback, purge and revalidate the same seven exact Public HTML URLs through warm/classify and trusted Edge evidence where required.
- Never restore a second Next.js build graph in Cloudflare or broaden the Worker route set.

The D1 cache invalidation workflow remains in place. It is a separate governance path for the existing D1 rule and is not silently replaced by this release pipeline.

## Scope and roadmap

Release Engineering v1 is intentionally manual-only: `workflow_dispatch` verifies the current main SHA and Vercel Production deployment, determines whether a Cloudflare traffic-layer deploy is required, optionally deploys Cloudflare, verifies the live derived route contract, purges the exact seven Consumer URLs, warms/classifies them, runs Producer Smoke against the verified Vercel Production origin, and publishes fail-closed release evidence. If the Runner is challenged, trusted local/Chrome evidence covers the public-domain Edge HIT/canonical/hydration gate. Store/Campaign URLs are not added to that deploy-time seven-URL release purge list; their freshness is mutation-driven.

The current release workflow's seven-URL purge/warm contract does not include Store/Campaign offload. The live Store/Campaign contract uses write-driven exact invalidation instead. Neither path adds automatic release triggers, additional locales, wildcard HTML caching, or dependency-aware invalidation.

The operating posture is to keep the current Consumer and bounded EN Store/Campaign data planes stable while observing resource usage, cache correctness, freshness, and interactive attribution. Additional locales, wildcard HTML caching, and broader edge ownership remain out of scope.
