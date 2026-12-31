import { offerComparePhoto, takeComparePhoto } from '@/lib/compare-photo'

describe('same-tab Compare photo', () => {
  const photo = { owner: 'fixture', file: new File(['original'], 'photo.jpg') }

  beforeEach(() => { jest.useFakeTimers() })
  afterEach(() => { jest.runOnlyPendingTimers(); jest.useRealTimers() })

  it('consumes the original only once', () => {
    offerComparePhoto(photo)
    expect(takeComparePhoto(photo.owner)).toBe(photo.file)
    expect(takeComparePhoto(photo.owner)).toBeUndefined()
  })

  it.each(['other', undefined])('discards the photo if the receiving account is %s', owner => {
    offerComparePhoto(photo)
    expect(takeComparePhoto(owner)).toBeUndefined()
    expect(takeComparePhoto(photo.owner)).toBeUndefined()
  })

  it('rejects stale navigation even if a background tab suspended its timers', () => {
    offerComparePhoto(photo)
    jest.setSystemTime(Date.now() + 61_000)
    expect(takeComparePhoto(photo.owner)).toBeUndefined()
  })
})
