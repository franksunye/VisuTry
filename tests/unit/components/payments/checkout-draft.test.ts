import { draftKey, loadDraft, newAttempt, pricingReturn, saveDraft } from '@/components/payments/checkout-draft'

const pathname = '/en/try-on/glasses'
beforeEach(() => {
  sessionStorage.clear()
  history.replaceState({}, '', pathname)
})

it('retains the expected count without exposing the photo when IndexedDB is unavailable', async () => {
  const key = draftKey('try_on', newAttempt())
  const file = new File(['private photo'], 'selfie.png', { type: 'image/png' })
  await saveDraft(key, {
    source: 'try_on', pathname, createdAt: Date.now(), owner: 'test-a',
    creditsBalanceBefore: 0, selectedFrameIds: [], uploads: [{ file, index: 0, ariaLabel: 'Portrait' }],
  })
  expect(sessionStorage.getItem(key)).not.toMatch(/private photo|selfie|Portrait/)
  expect(await loadDraft(key, 'try_on', 'test-a')).toMatchObject({ expectedUploads: 1, uploads: [] })
  expect(await loadDraft(key, 'try_on', 'test-b')).toBeNull()
})

it('rejects an expired attempt, a different path and a different tool', async () => {
  const key = draftKey('try_on', newAttempt())
  const meta = { source: 'try_on', pathname, createdAt: Date.now(), selectedFrameIds: [] }
  sessionStorage.setItem(key, JSON.stringify(meta))
  expect(await loadDraft(key, 'frame_compare')).toBeNull()
  history.replaceState({}, '', '/fr/try-on/glasses')
  expect(await loadDraft(key, 'try_on')).toBeNull()
  history.replaceState({}, '', pathname)
  sessionStorage.setItem(key, JSON.stringify({ ...meta, createdAt: Date.now() - 7200001 }))
  expect(await loadDraft(key, 'try_on')).toBeNull()
})

it('only builds known localized pricing returns with a complete attempt key', () => {
  const query = new URLSearchParams({ resume: 'frame_compare', conversion_attempt: newAttempt() })
  expect(pricingReturn('id', query)).toMatch(/^\/id\/try-on\/glasses\/compare\?conversion=frame_compare&/)
  query.set('resume', 'https://example.org')
  expect(pricingReturn('en', query)).toBeNull()
  expect(pricingReturn('en', new URLSearchParams('resume=try_on'))).toBeNull()
})
