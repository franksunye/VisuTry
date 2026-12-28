import test from 'node:test'
import assert from 'node:assert/strict'
import { report, projection } from './cohorts.mjs'

const asOf = '2026-12-28T00:00:00Z'
const signup = (key, options = {}) => ({
  key, classification: 'REAL', entry: 'GUIDE', channel: 'google',
  started: '2026-12-14 00:00:00Z', item: null, ready: null, preview: null, failed: null, ...options,
})
const end = '2026-12-21T00:00:00Z'
const run = (...rows) => report({asOf, rows})

test('inclusive 168h, exact maturity and unobserved signups', () => {
  const r = run(signup(1, {started:end, preview:asOf}),
    signup(2, {preview:'2026-12-21T00:00:00.001Z'}),
    signup(3, {started:'2026-12-21T00:00:00.001Z', preview:asOf}))
  assert.equal(r.confirmedReal.a6Rate, 0.5)
  assert.equal(r.confirmedReal.pending, 1)
  assert.equal(r.confirmedReal.inconsistentTimeline, 1)
  assert.equal(r.byWeek.find(b=>b.weekUTC === '2026-12-21').completeMatureWeek, false)
  assert.equal(r.byWeek.find(b=>b.weekUTC === '2026-12-14').completeMatureWeek, true)
})

test('unverified, unknown assistance and assisted are separate', () => {
  const r = run(signup(1, {classification:'POSSIBLE_EXTERNAL', preview:end}),
    signup(2), signup(3, {assistance:'ASSISTED'}))
  assert.equal(r.confirmedReal.a0, 2)
  assert.equal(r.confirmedUnassistedReal.a6Rate, null)
  assert.equal(r.possibleExternal.a6Rate, 1)
  assert.equal(r.byWeek.length, 3)
  assert.equal(run().confirmedReal.a6Rate, null)
})

test('drop points, duration, median and failed inspection can coexist with success', () => {
  const item = '2026-12-14 00:02:00Z'
  const ready = '2026-12-14 00:05:00Z'
  const r = run(signup(1), signup(2,{item}), signup(3,{item:ready, ready}),
    signup(4,{item:ready, ready, preview:end, failed:item, assistance:'UNASSISTED'}))
  assert.equal(r.confirmedReal.medianItemMinutes, 5)
  assert.equal(r.confirmedReal.noItemOrPreview, 1)
  assert.equal(r.confirmedReal.itemWithoutReadyOrPreview, 1)
  assert.equal(r.confirmedReal.readyWithoutPreview, 1)
  assert.equal(r.confirmedReal.inspectionFailed, 1)
  assert.equal(r.confirmedUnassistedReal.a6Rate, 1)
  assert.equal(r.confirmedReal.inconsistentTimeline, 0)
})

test('closed input and aggregate-only output', () => {
  for (const bad of [{channel:'secret@example.com'}, {classification:'TEST'},
    {item:'2026-12-29T00:00:00Z'}, {preview:'2026-12-08T00:00:00Z'}, {ready:undefined}]) {
    assert.throws(() => run(signup(1, bad)))
  }
  assert.throws(() => run(signup(1),signup(1)))
  assert.doesNotMatch(JSON.stringify(run(signup(1,{secret:'private123'}))), /private123|"key"/)
})

test('read-only projection filters and durable event vocabulary', () => {
  assert.doesNotMatch(projection,/\b(INSERT|DELETE|UPDATE|TRUNCATE|CREATE|DROP|ALTER|COPY)\b/i)
  for (const token of ['SELF_SERVICE_SIGNUP','"referenceData"=false','merchant_workspace_created',
    'merchant_store_previewed','merchant_first_item_added','merchant_catalog_ready','merchant_catalog_inspection_failed']) {
    assert.ok(projection.includes(token))
  }
})
