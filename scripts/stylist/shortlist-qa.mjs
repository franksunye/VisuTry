import assert from 'node:assert/strict'
import { catalog } from './fixtures.mjs'
import { cases } from './cases.mjs'
import { rankStylistFrames } from '../../src/modules/store/domain/stylist-ranking.ts'
import { rankMerchantFrames } from '../../src/modules/store/domain/ranking.ts'

const request=cases[0].request
const rank=(frames,query=request)=>rankStylistFrames(frames,query)
assert.deepEqual(rank(catalog).frames.map(f=>f.frameId),['F01','F04','F03'])
assert.equal(rankMerchantFrames(catalog,{}, {merchantId:'atelier',limit:3}).frames.length,4)
assert.equal(rankMerchantFrames(catalog,{}, {merchantId:'atelier',limit:20}).frames.length,8)
assert.equal(rank(catalog,{...request,merchantId:''}).status,'CATALOG_UNAVAILABLE')
assert.equal(rank(catalog,{...request,required:{currency:'xyz',maxPrice:500}}).status,'CLARIFY')
assert.equal(rank(catalog,{...request,required:{currency:'usd',maxPrice:20.2}}).status,'CLARIFY')
assert.equal(rank([{...catalog[0],price:null}]).status,'NO_MATCH')
assert.equal(rank([{...catalog[0],weightGrams:null}]).status,'NO_MATCH')
assert.equal(rank([{...catalog[0],status:'ARCHIVED'}]).status,'CATALOG_UNAVAILABLE')
assert.equal(rank([{...catalog[0],merchantId:'other'}]).status,'CATALOG_UNAVAILABLE')
for(const t of cases){
  const result=rank(catalog,t.request)
  assert.ok(result.frames.length<=3,t.id)
  assert.deepEqual(rank([...catalog].reverse(),t.request),result,t.id)
  assert.deepEqual(rank(catalog,t.request),result,t.id)
  for(const item of result.frames) {
    const source=catalog.find(f=>f.id===item.frameId)
    assert.ok(source && t.allowed.includes(source.id),t.id)
    assert.ok(item.reason.includes(source.shape) && item.reason.includes(source.color),t.id)
    assert.doesNotMatch(item.reason,/stock|guaranteed|prescription|perfect fit/i)
  }
}
console.log('PASS: 50 deterministic shortlists, replay, permissions, unknowns and v2 limit compatibility')
