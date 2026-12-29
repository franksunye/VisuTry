import { baseDesign, designPreviewFrames } from '@/modules/merchant/domain/store-design'
import { assertFreshDesign, parseDesignAction } from '@/modules/merchant/domain/store-design-command'

const save = {
  action: 'save' as const,
  requestId: 'ef48ab23-bee7-406c-a825-cc9f1a53c952',
  draftVersion: 0, publishedVersion: 0, design: baseDesign(),
}

describe('Design Studio command contract', () => {
  it('permits only a complete draft or an explicit publish of an existing draft', () => {
    expect(parseDesignAction(save)).toEqual(save)
    expect(parseDesignAction({ ...save, action: 'publish', design: undefined }).action).toBe('publish')
    expect(() => parseDesignAction({ ...save, design: undefined })).toThrow()
  })
  it.each([
    { action: 'activate' }, { revision: 1 }, { merchantId: 'b' }, { role: 'OWNER' },
    { requestId: '' }, { draftVersion: 0.5 }, { publishedVersion: -1 },
    { design: { ...baseDesign(), t: 'external' } },
    { design: { ...baseDesign(), ink: 'red' } },
    { design: { ...baseDesign(), hero: 'https://example.test/hero.png' } },
    { design: { ...baseDesign(), logo: 'data:image/svg+xml,A' } },
    { design: { ...baseDesign(), name: 'A'.repeat(29) } },
    { design: { ...baseDesign(), css: '*' } },
    { action: 'restore', revision: 1 },
    { action: 'sync' },
  ])('rejects invalid or ambiguous fields %j', extra => {
    expect(() => parseDesignAction({ ...save, ...extra })).toThrow()
  })
  it('requires the original draft and publication generation, including the first write', () => {
    assertFreshDesign(save, null)
    expect(() => assertFreshDesign({ ...save, draftVersion: 1 }, null)).toThrow('DESIGN_CONFLICT')
    expect(() => assertFreshDesign(save, { draftVersion: 1, publishedVersion: null })).toThrow('DESIGN_CONFLICT')
    expect(() => assertFreshDesign(save, { draftVersion: 0, publishedVersion: 1 })).toThrow('DESIGN_CONFLICT')
  })
})

it('previews only display-eligible frames in store order, including pending recommendations', () => {
  const frames = ['c', 'a', 'b'].map(id => ({ id, name: id, imageUrl: '/frame.jpg', shape: '' }))
  const readiness = { blockingIssues: [{ frameId: 'a', issues: ['MISSING_STABLE_IDENTITY'] }] }
  expect(designPreviewFrames({ frames, readiness })).toEqual([frames[0], frames[2]])
  expect(designPreviewFrames({ frames, readiness: { blockingIssues: frames.map(f => ({ frameId: f.id })) } })).toEqual([])
})
