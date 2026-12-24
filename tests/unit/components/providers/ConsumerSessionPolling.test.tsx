import { act, render, screen } from '@testing-library/react'
import { useSession } from 'next-auth/react'
import { SessionProvider } from '@/components/providers/SessionProvider'

function Status() {
  const { status } = useSession()
  return <span>{status}</span>
}

describe('NextAuth consumer background polling', () => {
  const originalFetch = global.fetch
  const request = jest.fn()
  beforeEach(() => {
    jest.useFakeTimers()
    request.mockReset().mockResolvedValue({
      ok: true,
      json: async () => ({ user: { name: 'Fixture' }, expires: '2099-01-01T00:00:00.000Z' }),
    })
    global.fetch = request
  })

  afterEach(() => {
    global.fetch = originalFetch
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  it('keeps initial auth, pauses only the hidden timer, and refreshes exactly once on return', async () => {
    const visibility = jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const { unmount } = render(<SessionProvider pausePollingWhenHidden><Status /></SessionProvider>)
    await act(async () => { await jest.advanceTimersByTimeAsync(0) })
    expect(screen.getByText('authenticated')).toBeInTheDocument()
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toMatch(/\/api\/auth\/session$/)
    await act(async () => { await jest.advanceTimersByTimeAsync(900000) })
    expect(request).toHaveBeenCalledTimes(1)

    visibility.mockReturnValue('visible')
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(request).toHaveBeenCalledTimes(2)
    await act(async () => { await jest.advanceTimersByTimeAsync(300000) })
    expect(request).toHaveBeenCalledTimes(3)

    visibility.mockReturnValue('hidden')
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    await act(async () => { await jest.advanceTimersByTimeAsync(600000) })
    expect(request).toHaveBeenCalledTimes(3)
    unmount()
    visibility.mockReturnValue('visible')
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    await act(async () => { await jest.advanceTimersByTimeAsync(300000) })
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('preserves other callers’ previous polling policy', async () => {
    jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    render(<SessionProvider><Status /></SessionProvider>)
    await act(async () => { await jest.advanceTimersByTimeAsync(300000) })
    expect(request).toHaveBeenCalledTimes(2)
  })
})
