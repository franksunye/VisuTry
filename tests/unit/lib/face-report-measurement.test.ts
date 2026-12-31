import { firstReportSignal } from '@/lib/face-report-measurement'

describe('face report measurement', () => {
  afterEach(() => {
    jest.restoreAllMocks()
    sessionStorage.clear()
  })

  it('deduplicates the same return across page boots without suppressing another stage or report', () => {
    const clock = jest.spyOn(Date, 'now').mockReturnValue(1000)
    expect(firstReportSignal('a', 'view')).toBe(true)
    expect(firstReportSignal('a', 'visible')).toBe(true)
    expect(firstReportSignal('a', 'view')).toBe(false)
    clock.mockReturnValue(61000)
    expect(firstReportSignal('a', 'view')).toBe(true)
    expect(firstReportSignal('b', 'view')).toBe(true)
  })

  it('does not block a report when storage is restricted', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error('denied') })
    expect(firstReportSignal('a', 'view')).toBe(true)
  })
})
