// npx tsx scripts/stylist/catalog-qa.mjs
import assert from 'node:assert/strict'
import { catalog } from './fixtures.mjs'
import { assessStylistFrame as assess } from '../../src/modules/merchant/domain/stylist-catalog.ts'
import { validateMerchantFrameReadiness as previous } from '../../src/modules/merchant/domain/merchant-frame-readiness.ts'

const store = { merchantId:'atelier', tryOnAllowed:true, inquiryAllowed:true }
const frame = catalog[0]
const campaign = { ...store, frameIds:[frame.id] }
const matrix = [
  // Same ID and SKU. Flags = recommend / budget / try-on / product link / inquiry.
  ['valid', {}, '11111'],
  ['empty manual URL', { productUrl:null }, '11101', 'MISSING_PRODUCT_URL'],
  ['empty CSV URL', { source:'CSV', productUrl:'' }, '11101', 'MISSING_PRODUCT_URL'],
  ['invalid URL persisted fixture', { productUrl:'bad' }, '00000', 'INVALID_PRODUCT_URL'],
  ['fixed URL', { productUrl:'https://shop.example.org/new' }, '11111'],
  ['external source requires URL', { source:'EXTERNAL', productUrl:null }, '00000', 'MISSING_PRODUCT_URL'],
  ['URL-only identity removed', { sku:null, externalId:null, productUrl:null }, '00000', 'MISSING_STABLE_IDENTITY'],
  ['external ID remains', { sku:null, externalId:'E1', productUrl:null }, '11101'],
  ['missing price', { price:null }, '10111', 'MISSING_PRICE'],
  ['negative price', { price:-1 }, '10111', 'INVALID_PRICE'],
  ['fractional minor units', { price:1.5 }, '10111', 'INVALID_PRICE'],
  ['free', { price:0 }, '11111'],
  ['currency required', { currency:'' }, '10111', 'INVALID_CURRENCY'],
  ['invalid code', { currency:'XYZ' }, '10111', 'INVALID_CURRENCY'],
  ['no photo', { imageUrl:null }, '00000', 'MISSING_IMAGE_URL'],
  ['invalid photo', { imageUrl:'no-photo' }, '00000', 'MISSING_IMAGE_URL'],
  ['no shape', { shape:'  ' }, '00000', 'MISSING_SHAPE'],
  ['review pending', { enrichmentStatus:'REVIEW_REQUIRED' }, '00000', 'ENRICHMENT_REVIEW_REQUIRED'],
  ['archived', { status:'ARCHIVED' }, '00000', 'FRAME_NOT_ACTIVE'],
  ['out of tenant', { merchantId:'other' }, '00000', 'OUT_OF_SCOPE'],
  ['nonlocal relative URL', { productUrl:'//site.example.org' }, '00000', 'INVALID_PRODUCT_URL'],
  ['local relative URL', { productUrl:'/products/one' }, '11111'],
  ['unsafe scheme', { productUrl:'javascript:void(0)' }, '00000', 'INVALID_PRODUCT_URL'],
]
function bits(a) {
  return [a.recommendable,a.budgetable,a.tryOn,a.purchasable,a.inquiry].map(Number).join('')
}
for(const [label,patch,expected,issue] of matrix) {
  const input=Object.freeze({...frame,...patch})
  const result=assess(input,store)
  assert.equal(bits(result),expected,label)
  if(issue) assert.ok(result.issues.includes(issue),label)
  assert.deepEqual(assess(input,campaign),result,label)
}
assert.equal(bits(assess(frame,{merchantId:'atelier'})),'11010')
assert.equal(bits(assess(frame,{...store,frameIds:[]})),'00000')
assert.equal(bits(assess(frame,{...store,frameIds:['F02']})),'00000')
assert.equal(previous({...frame,productUrl:'bad'}).importReady,false)
assert.equal(previous({...frame,productUrl:null}).importReady,true)
for(const row of catalog) {
  const result=assess(row,store)
  assert.equal(result.recommendable, row.merchantId===store.merchantId && previous(row).recommendationReady,row.id)
}
console.log('PASS',matrix.length,'paired Store/Campaign cases, permissions, scope, import guard and',catalog.length,'fixture checks')
