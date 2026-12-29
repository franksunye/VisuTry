/** @jest-environment node */
import assert from 'assert'
import { parseRecommendFramesRequest as parse } from '@/modules/store/contracts/requests'
import { recommendMerchantFrames as recommend } from '@/modules/store/application/recommend-frames'
import { createMerchantSessionCapability } from '@/modules/store/domain/session'
import { VISUTRY_DEMO_MERCHANT_SLUG as slug } from '@/modules/store/domain/visutry-demo-identity'

import { recordFrameSelections } from '@/modules/store/application/record-frame-selections'

test('Store demo validates requests, ranks frames, saves the pair and rejects invalid scopes', async () => {
const basic = { merchantSlug:slug, merchantSessionId:'session',clientActionId:'run-1' }
assert.ok(parse(basic).ok)
assert.ok(parse({...basic,stylist:{}}).ok)
for(const stylist of [null,[],{allowedFrameIds:[]},{maxPrice:-1},{maxPrice:1.5},{currency:'eur'},{preparedOnly:1},{shape:' '},{style:'invalid'},{previewOnly:'yes'},{occasion:'unexpected'},{impression:'other'}]) {
  assert.equal(parse({...basic,stylist}).ok,false)
}
assert.equal(parse({...basic,clientActionId:'',stylist:{}}).ok,false)

const merchant={id:'demo',slug,status:'ACTIVE',classification:'TEST',pilotType:'DEMO',commercialExceptionCode:'VISUTRY_DEMO'}
const cap=createMerchantSessionCapability()
const session={id:'session',merchantId:'demo',status:'ACTIVE',capabilityTokenHash:cap.tokenHash,expiresAt:new Date(Date.now()+60000),experienceId:'store'}
const frames=Array.from({length:10},(_,i)=>({
  merchantId:'demo',id:String(i),sku:'VT-DEMO-'+String(i+1).padStart(3,'0'),name:'Sample '+i,
  shape:i===0?'round':'rectangle',status:'ACTIVE',source:'MANUAL',enrichmentStatus:'APPROVED',
  imageUrl:'https://images.example.org/sample.jpg',styleTags:['office'],color:i===0?'black':'gold',
  material:'metal',price:null,currency:null,
}))
const experience={merchantId:'demo',id:'store',type:'STORE',status:'ACTIVE',frameIds:frames.map(f=>f.id)}
const events=new Map()
let writes=0,charges=0
const args={
  merchants:{findBySlug:async()=>merchant},
  frames:{findActiveByMerchantAndId:async (_,id)=>frames.find(f=>f.id===id),findActiveByMerchant:async()=>frames,findActiveByMerchantAndExperience:async()=>frames},
  sessions:{findByMerchantAndId:async()=>session,touch:async()=>{}},
  experiences:{findByMerchantAndId:async()=>experience},
  events:{appendIdempotent:async e=>events.set(e.eventId,e)},
  decisionResults:{updateSessionSnapshot:jest.fn(),upsertRecommendation:async data=>{writes++;return {...data,shareToken:'fake'}}},
  usage:{countAICommerceSessions:async()=>0,consumeAICommerceSession:async()=>{charges++}},
  slug,merchantSessionId:'session',capabilityToken:cap.token,signals:{},clientActionId:'run-1',
}
const call=stylist=>recommend({...args,stylist})
const draft={preparedOnly:true,occasion:'work',impression:'approachable',previewOnly:true}
assert.deepEqual(parse({...basic,stylist:draft}).data.stylist,draft)
const soft=await call(draft)
const sharp=await call({...draft,impression:'polished'})
assert.equal(soft.rankingVersion,'stylist-v2')
assert.equal(soft.frames[0].shape,'round')
assert.equal(sharp.frames[0].shape,'rectangle')
assert.ok(soft.frames[0].reason.includes('approachable'))
assert.equal(soft.decisionResult,undefined)
assert.equal(writes,0)
const pair=await call({preparedOnly:true,style:'office'})
assert.deepEqual(pair.frames.map(f=>f.sku),['VT-DEMO-001','VT-DEMO-002'])
assert.equal(pair.stylistStatus,'MATCH')
assert.ok(pair.frames.every(f=>f.price===null && f.score<=100))
assert.equal(events.size,2)
assert.ok([...events.values()].every(e=>e.experienceId==='store'))
assert.equal(writes,1)
assert.equal((await call({maxPrice:15000,currency:'usd'})).stylistStatus,'NO_MATCH')
assert.equal((await call({maxPrice:15000})).stylistStatus,'CLARIFY')
assert.equal(writes,1)
await call(draft)
assert.equal(writes,1)
const refined=await recommend({...args,stylist:{preparedOnly:true},signals:{measuredShape:'round'},clientActionId:'refine'})
const frameIds=refined.frames.map(f=>f.id)
assert.deepEqual(frameIds.slice().sort(),['0','1'])
assert.deepEqual((await recordFrameSelections({...args,frameIds})).selectedFrameIds,frameIds)
expect(args.decisionResults.updateSessionSnapshot).toHaveBeenCalledTimes(1)
assert.equal((await call({color:'black',material:'metal',shape:'round'})).frames.length,1)
assert.equal((await call({})).frames.length,3)
const old=await recommend(args)
assert.equal(old.rankingVersion,'store-rank-v2')
assert.equal(old.frames.length,6)
assert.equal(old.stylistStatus,undefined)
experience.frameIds=['1']
assert.deepEqual((await call({preparedOnly:true})).frames.map(f=>f.id),['1'])
experience.frameIds=[]
assert.equal((await call({})).stylistStatus,'CATALOG_UNAVAILABLE')
experience.status='ARCHIVED'
await assert.rejects(call({}),{code:'CAPABILITY_DISABLED'})
experience.status='ACTIVE'
await assert.rejects(recommend({...args,stylist:{},capabilityToken:null}),{code:'SESSION_UNAUTHORIZED'})
merchant.classification='REAL'
await assert.rejects(call({}),{code:'CAPABILITY_DISABLED'})
merchant.classification='TEST'
merchant.slug='other'
await assert.rejects(call({}),{code:'CAPABILITY_DISABLED'})
assert.equal(charges,0)
})
