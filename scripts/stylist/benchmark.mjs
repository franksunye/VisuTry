import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { catalog } from './fixtures.mjs'
import { cases } from './cases.mjs'
import { rankMerchantFrames } from '../../src/modules/store/domain/ranking.ts'
import { isMerchantFrameRecommendationReady } from '../../src/modules/merchant/domain/merchant-frame-readiness.ts'

const digest = createHash('sha256')
for (const file of ['./fixtures.mjs','./cases.mjs']) digest.update(readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n'))
assert.equal(digest.digest('hex'),'c8ccdeb6634a7f2689498bbb9dfa8fdc748e77723f9483a90a8b9bb879e84242')
assert.equal(cases.length,50)
const byId = new Map(catalog.map(f=>[f.id,f]))
function baseline({merchantId,allowedFrameIds,signals}) {
  const active=catalog.filter(f=>f.merchantId===merchantId && (!allowedFrameIds || allowedFrameIds.includes(f.id)) && isMerchantFrameRecommendationReady(f))
  // Use only the scope/readiness gates from recommend-frames.ts. Never pre-filter by shopper constraints.
  if (!active.length) return {status:'FRAME_INACTIVE',frames:[]}
  return {status:'MATCH',...rankMerchantFrames(active,signals,{merchantId})}
}
function inspect(test,ranked) {
  const frames=ranked.frames.slice(0,3)
  const errors=[]
  if(ranked.status!==test.status) errors.push('status')
  if(frames.length!==test.expectedCount) errors.push('count')
  if(frames.some(f=>!test.allowed.includes(f.frameId))) errors.push('ineligible')
  if(new Set(frames.map(f=>byId.get(f.frameId).modelId)).size!==frames.length) errors.push('duplicate')
  if(frames.some(f=>!f.reason?.trim())) errors.push('missing-reason')
  for(const [key,value] of Object.entries(test.request.preferred)){
    const matches=f=>key==='style'?f.styleTags.includes(value):f[key]===value
    const expected=Math.min(test.expectedCount,new Set(test.allowed.map(id=>byId.get(id)).filter(matches).map(f=>f.modelId)).size)
    if(frames.filter(f=>matches(byId.get(f.frameId))).length<expected) errors.push('preference')
  }
  return {...ranked,errors}
}
function run(rank) {
  const start=performance.now()
  const results=cases.map(test=>inspect(test,rank(test.request)))
  const elapsedMs=performance.now()-start
  const count=rows=>rows.filter(r=>!r.errors.length).length
  return {results,summary:{match:count(results.slice(0,40)),exceptions:count(results.slice(40)),ineligible:results.filter(x=>x.errors.includes('ineligible')).length,elapsedMs}}
}
async function main(){
  const a=run(baseline)
  const b=process.argv.includes('--baseline')?null:runCandidate(await import('../../src/modules/store/domain/stylist-ranking.ts'))
  const rows=cases.map((t,i)=>({
    ...t,unsupportedInV2:[...Object.keys(t.request.required),...Object.keys(t.request.preferred)],
    baseline:a.results[i],candidate:b?.results[i],
  }))
  console.log(JSON.stringify({baseline:a.summary,candidate:b?.summary,rows}))
  if(b) assert.ok(b.results.every(r=>!r.errors.length),'Review candidate mismatches in JSON')
}
function runCandidate(mod) {
  return run(q=>mod.rankStylistFrames(catalog,q))
}
main().catch(error=>{console.error(error);process.exitCode=1})
