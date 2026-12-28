// Run with npx tsx scripts/stylist/demo-service-qa.mjs. In-memory repositories only.
import assert from 'node:assert/strict'
import { parseRecommendFramesRequest as parse } from '../../src/modules/store/contracts/requests.ts'
import { recommendMerchantFrames as recommend } from '../../src/modules/store/application/recommend-frames.ts'
import { createMerchantSessionCapability } from '../../src/modules/store/domain/session.ts'
import { VISUTRY_DEMO_MERCHANT_SLUG as slug } from '../../src/modules/store/domain/visutry-demo-identity.ts'

const basic = { merchantSlug:slug, merchantSessionId:'session',clientActionId:'run-1' }
assert.ok(parse(basic).ok)
assert.ok(parse({...basic,stylist:{}}).ok)
for(const stylist of [null,[],{allowedFrameIds:[]},{maxPrice:-1},{maxPrice:1.5},{currency:'eur'},{preparedOnly:1},{shape:' '},{style:'invalid'}]) {
  assert.equal(parse({...basic,stylist}).ok,false)
}
assert.equal(parse({...basic,clientActionId:'',stylist:{}}).ok,false)

const merchant={id:'demo',slug,status:'ACTIVE',classification:'TEST',pilotType:'DEMO',commercialExceptionCode:'VISUTRY_DEMO'}
const cap=createMerchantSessionCapability()
const session={id:'session',merchantId:'demo',status:'ACTIVE',capabilityTokenHash:cap.tokenHash,expiresAt:new Date(Date.now()+60000),experienceId:'campaign'}
const frames=Array.from({length:10},(_,i)=>({
  merchantId:'demo',id:String(i),sku:'VT-DEMO-'+String(i+1).padStart(3,'0'),name:'Sample '+i,
  shape:i===0?'round':'rectangle',status:'ACTIVE',source:'MANUAL',enrichmentStatus:'APPROVED',
  imageUrl:'https://images.example.org/sample.jpg',styleTags:['office'],color:i===0?'black':'gold',
  material:'metal',price:null,currency:null,
}))
const experience={merchantId:'demo',id:'campaign',type:'CAMPAIGN',status:'ACTIVE',frameIds:frames.map(f=>f.id)}
const events=new Map()
let writes=0,charges=0
const args={
  merchants:{findBySlug:async()=>merchant},
  frames:{findActiveByMerchant:async()=>frames,findActiveByMerchantAndExperience:async()=>frames},
  sessions:{findByMerchantAndId:async()=>session,touch:async()=>{}},
  experiences:{findByMerchantAndId:async()=>experience},
  events:{appendIdempotent:async e=>events.set(e.eventId,e)},
  decisionResults:{upsertRecommendation:async data=>{writes++;return {...data,shareToken:'fake'}}},
  usage:{countAICommerceSessions:async()=>0,consumeAICommerceSession:async()=>{charges++}},
  slug,merchantSessionId:'session',capabilityToken:cap.token,signals:{},clientActionId:'run-1',
}
const call=stylist=>recommend({...args,stylist})
const pair=await call({preparedOnly:true,style:'office'})
assert.deepEqual(pair.frames.map(f=>f.sku),['VT-DEMO-001','VT-DEMO-002'])
assert.equal(pair.stylistStatus,'MATCH')
assert.ok(pair.frames.every(f=>f.price===null && f.score<=100))
assert.equal(events.size,2)
assert.ok([...events.values()].every(e=>e.experienceId==='campaign'))
assert.equal(writes,1)
assert.equal((await call({maxPrice:15000,currency:'usd'})).stylistStatus,'NO_MATCH')
assert.equal((await call({maxPrice:15000})).stylistStatus,'CLARIFY')
assert.equal(writes,1)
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
console.log('PASS demo service: parser, 10 synthetic fixtures, prepared pair, no price, previous result, campaign scope, session, legacy v2, no demo charges')
