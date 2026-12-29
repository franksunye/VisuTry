// Offline analysis for #353 / #359. No DB client, credentials, or network access.
// The optional SQL projection is a SELECT for a separately authorised read-only snapshot.
// Its scope is the last 42 days of registration; times in Prisma DateTime are UTC.
import { readFileSync } from 'node:fs'

export const projection = `
WITH cut AS (
  SELECT date_trunc('milliseconds', CURRENT_TIMESTAMP AT TIME ZONE 'UTC') AS t
), first_signup AS (
  SELECT DISTINCT ON (e."merchantId") e."merchantId", e."occurredAt" AS started,
    m.classification, e.metadata->>'landing_page' AS landing,
    lower(e.metadata->>'acquisition_source') AS src
  FROM "MerchantActivationEvent" e JOIN "Merchant" m ON m.id = e."merchantId"
  WHERE e."eventType"='merchant_workspace_created'
    AND m."classificationSource"='SELF_SERVICE_SIGNUP'
    AND m.classification IN ('REAL','POSSIBLE_EXTERNAL') AND m."referenceData"=false
  ORDER BY e."merchantId", e."occurredAt", e."createdAt", e.id
), sample AS (
  SELECT row_number() OVER (ORDER BY a."merchantId") AS k, a.* FROM first_signup a CROSS JOIN cut
  WHERE a.started BETWEEN cut.t - interval '42 days' AND cut.t
), rows AS (
  SELECT s.k, s.classification, s.started,
    CASE WHEN s.landing='/en/business/resources/how-to-choose-eyewear-virtual-try-on-software' THEN 'GUIDE'
         WHEN s.landing='/en/store/visutry-demo-optical' THEN 'DEMO'
         WHEN s.landing LIKE '%/business%' THEN 'BUSINESS'
         WHEN s.landing IS NOT NULL THEN 'OTHER' ELSE 'UNKNOWN' END AS entry,
    CASE WHEN s.src IN ('google','bing','chatgpt','direct','organic','referral','email','paid','social')
         THEN s.src WHEN s.src IS NOT NULL THEN 'other' ELSE 'unknown' END AS channel,
    min(e."occurredAt") FILTER (WHERE e."eventType"='merchant_first_item_added') AS item,
    min(e."occurredAt") FILTER (WHERE e."eventType"='merchant_catalog_ready') AS ready,
    min(e."occurredAt") FILTER (WHERE e."eventType"='merchant_store_previewed') AS preview,
    min(e."occurredAt") FILTER (WHERE e."eventType"='merchant_catalog_inspection_failed') AS failed
  FROM sample s CROSS JOIN cut LEFT JOIN "MerchantActivationEvent" e
    ON e."merchantId"=s."merchantId" AND e."occurredAt" BETWEEN s.started AND cut.t
  GROUP BY s.k, s.classification, s.started, s.landing, s.src
)
SELECT json_build_object('asOf',cut.t::text || 'Z','rows',
  COALESCE((SELECT json_agg(json_build_object('key',k,'classification',classification,
    'entry',entry,'channel',channel,'started',started::text || 'Z',
    'item',item::text || 'Z','ready',ready::text || 'Z',
    'preview',preview::text || 'Z','failed',failed::text || 'Z')) FROM rows),'[]'::json))
FROM cut;`

const day = 86400000
function time(value) {
  const t = Date.parse(value)
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\.\d+)?Z$/.test(value) || !Number.isFinite(t)) {
    throw new Error('Expected UTC timestamp with Z')
  }
  return t
}
function median(values) {
  if (!values.length) return null
  const ms = values.sort((a,b) => a-b)
  const mid = Math.floor(ms.length / 2)
  return (ms[mid] + ms[Math.floor((ms.length - 1) / 2)]) / 120000
}
function counters(rows) {
  const mature = rows.filter(r => r.mature)
  const counts = key => mature.filter(r => r[key] != null).length
  const a6 = counts('preview')
  const minutes = key => median(mature.filter(r => r[key] != null).map(r => r[key]))
  return {
    a0: rows.length, pending: rows.length - mature.length, mature: mature.length,
    a3: counts('item'), a4: counts('ready'), a6, a6Rate: mature.length ? a6 / mature.length : null,
    medianItemMinutes: minutes('item'), medianPreviewMinutes: minutes('preview'),
    inspectionFailed: counts('failed'),
    noItemOrPreview: mature.filter(r => r.item == null && r.ready == null && r.preview == null).length,
    itemWithoutReadyOrPreview: mature.filter(r => r.item != null && r.ready == null && r.preview == null).length,
    readyWithoutPreview: mature.filter(r => r.ready != null && r.preview == null).length,
    inconsistentTimeline: mature.filter(r => (r.ready != null && (r.item == null || r.ready < r.item))
      || (r.preview != null && (r.ready == null || r.preview < r.ready))).length,
  }
}

function allowed(value, labels) {
  if (!labels.includes(value)) throw new Error('Unexpected category')
  return value
}

export function report({asOf, rows}) {
  const now = time(asOf)
  const seen = new Set()
  const buckets = new Map()
  const grouped = rows.map(r => {
    if (!Number.isSafeInteger(r.key) || r.key <= 0 || seen.has(r.key)) throw new Error('Invalid or duplicate snapshot key')
    seen.add(r.key)
    const start = time(r.started)
    if (start > now || start < now - 42 * day) throw new Error('Outside snapshot window')
    const monday = Math.floor(start / day) * day - ((new Date(start).getUTCDay() + 6) % 7) * day
    const classification = allowed(r.classification, ['REAL','POSSIBLE_EXTERNAL'])
    const assistance = allowed(r.assistance ?? 'UNKNOWN', ['ASSISTED','UNASSISTED','UNKNOWN'])
    const entry = allowed(r.entry, ['GUIDE','BUSINESS','DEMO','OTHER','UNKNOWN'])
    const channel = allowed(r.channel, ['google','bing','chatgpt','direct','organic','referral','email','paid','social','other','unknown'])
    const dimensions = { weekUTC: new Date(monday).toISOString().slice(0,10),
      completeMatureWeek: monday >= now - 42 * day && monday + 14 * day <= now,
      classification, assistance, entry, channel }
    const result = { classification, assistance, mature: start + 7 * day <= now }
    for (const key of ['item','ready','preview','failed']) {
      if (r[key] === null) continue
      const t = time(r[key])
      if (t < start || t > now) throw new Error('Event outside observed timeline')
      if (t - start <= 7 * day) result[key] = t - start
    }
    const id = JSON.stringify(dimensions)
    if (!buckets.has(id)) buckets.set(id, {dimensions, values: []})
    buckets.get(id).values.push(result)
    return result
  })
  const real = grouped.filter(r => r.classification === 'REAL')
  return { asOf, confirmedReal: counters(real),
    confirmedUnassistedReal: counters(real.filter(r => r.assistance === 'UNASSISTED')),
    possibleExternal: counters(grouped.filter(r => r.classification === 'POSSIBLE_EXTERNAL')),
    byWeek: Array.from(buckets.values(), b => ({...b.dimensions, ...counters(b.values)})) }
}

if (import.meta.main) {
  if (process.argv[2] === '--sql') console.log(projection)
  else console.log(JSON.stringify(report(JSON.parse(readFileSync(0, 'utf8'))), null, 2))
}
