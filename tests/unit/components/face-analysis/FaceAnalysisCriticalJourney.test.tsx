import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { FaceAnalysisInterface } from '@/components/face-analysis/FaceAnalysisInterface'
import { analytics } from '@/lib/analytics'

const mockUpdate = jest.fn()
const mockAnalyzeGeometry = jest.fn()
const mockConsumePhotoHandoff = jest.fn()
let mockSearchParams = new URLSearchParams()
let mockSession = {
  user: {
    id: 'user-1',
    remainingTrials: 1,
    isPremiumActive: false,
    creditsPurchased: 0,
    creditsUsed: 0,
    freeTrialsUsed: 0,
  },
}

jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: mockSession, update: mockUpdate }),
}))

jest.mock('next/navigation', () => ({
  useParams: () => ({ locale: 'en' }),
  useSearchParams: () => mockSearchParams,
}))

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

jest.mock('@/components/upload/ImageUpload', () => ({
  ImageUpload: ({
    currentImage,
    onImageSelect,
  }: {
    currentImage?: string
    onImageSelect: (file: File, preview: string) => void
  }) => (
    <div data-testid="critical-image-upload" data-current-image={currentImage ?? ''}>
      <button
        type="button"
        onClick={() =>
          onImageSelect(
            new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' }),
            'blob:critical-photo',
          )
        }
      >
        select-critical-photo
      </button>
    </div>
  ),
}))

jest.mock('@/components/try-on/LoadingState', () => ({ LoadingState: () => null }))
jest.mock('@/components/face-analysis/FaceAnalysisStepper', () => ({
  FaceAnalysisStepper: () => null,
}))
jest.mock('@/components/face-analysis/FaceAnalysisResult', () => ({
  FaceAnalysisResult: ({ task, localPortrait, onUnlock }: { task: { id: string }; localPortrait?: string; onUnlock: () => void }) => (
    <div>
      <span data-portrait={localPortrait}>critical-result:{task.id}</span>
      <button type="button" onClick={onUnlock}>unlock-report</button>
    </div>
  ),
}))

jest.mock('@/lib/face-landmark-client', () => ({
  analyzeFaceGeometryFromFile: (...args: unknown[]) => mockAnalyzeGeometry(...args),
}))
jest.mock('@/lib/face-analysis-photo-handoff', () => ({
  consumeFaceAnalysisPhotoHandoff: (...args: unknown[]) => mockConsumePhotoHandoff(...args),
}))
jest.mock('@/lib/analytics', () => ({
  analytics: {
    trackFaceAnalysisUnlockSuccess: jest.fn(),
    trackFaceAnalysisStart: jest.fn(),
    trackFaceAnalysisComplete: jest.fn(),
    trackFaceAnalysisFailed: jest.fn(),
    trackFaceAnalysisUpload: jest.fn(),
    trackFaceAnalysisPhotoHandoffRestored: jest.fn(),
    trackBeginCheckout: jest.fn(),
    trackViewPricing: jest.fn(),
  },
  getCheckoutAttribution: () => ({
    landing_locale: 'en',
    site_locale: 'en',
    checkout_locale: 'en',
  }),
  getUserType: () => 'free',
}))

const completedTask = {
  id: 'task-critical-1',
  status: 'completed',
  userImageUrl: 'https://example.com/photo.jpg',
  reportUnlocked: false,
  basicResult: {
    faceShape: 'oval',
    confidence: 0.91,
  },
}

describe('Face Analysis critical business journey', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUpdate.mockResolvedValue(undefined)
    mockAnalyzeGeometry.mockResolvedValue({ status: 'success', qualityScore: 0.95 })
    mockConsumePhotoHandoff.mockResolvedValue(null)
    mockSession = {
      user: {
        id: 'user-1',
        remainingTrials: 1,
        isPremiumActive: false,
        creditsPurchased: 0,
        creditsUsed: 0,
        freeTrialsUsed: 0,
      },
    }
    window.history.replaceState(null, '', '/en/face-analysis')
    mockSearchParams = new URLSearchParams(window.location.search)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('keeps upload -> geometry -> submit -> completed report wired together', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      json: async () => ({
        success: true,
        data: {
          status: 'completed',
          task: completedTask,
        },
      }),
    }) as jest.Mock

    render(<FaceAnalysisInterface />)

    fireEvent.click(screen.getByRole('button', { name: 'select-critical-photo' }))
    fireEvent.click(screen.getByRole('button', { name: 'analyze.button' }))

    expect(await screen.findByText('critical-result:task-critical-1')).toBeInTheDocument()
    expect(screen.getByText('critical-result:task-critical-1')).toHaveAttribute('data-portrait', 'blob:critical-photo')
    expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(1)

    const submitCall = (global.fetch as jest.Mock).mock.calls.find(
      ([url]) => url === '/api/face-analysis/submit',
    )
    expect(submitCall).toBeTruthy()
    expect(submitCall[1]?.method).toBe('POST')
    expect(submitCall[1]?.headers).toEqual({ 'x-visutry-face-analysis-protocol': 'async-v1-keyed' })
    expect(submitCall[1]?.body).toBeInstanceOf(FormData)

    const body = submitCall[1].body as FormData
    expect(body.get('userImage')).toBeInstanceOf(File)
    expect(body.get('clientSubmissionId')).toEqual(expect.any(String))
    expect(body.getAll('expectedUserId')).toEqual(['user-1'])
    expect(body.get('geometryAnalysis')).toContain('qualityScore')
    expect(mockUpdate).toHaveBeenCalledTimes(1)
    expect(window.location.search).toBe('?taskId=task-critical-1')
  })

  it('blocks analysis when quota is exhausted and routes the primary action to pricing', () => {
    mockSession = {
      user: {
        id: 'user-1',
        remainingTrials: 0,
        isPremiumActive: false,
        creditsPurchased: 0,
        creditsUsed: 0,
        freeTrialsUsed: 1,
      },
    }

    render(<FaceAnalysisInterface />)

    const pricingLink = screen.getByRole('link', { name: 'footer.getCredits' })
    expect(pricingLink).toHaveAttribute('href', '/en/pricing')
    expect(screen.queryByRole('button', { name: 'analyze.button' })).not.toBeInTheDocument()
  })

  it('preserves the report-unlock checkout contract for a locked completed task', async () => {
    window.history.replaceState(null, '', '/en/face-analysis?taskId=task-critical-1')
    mockSearchParams = new URLSearchParams(window.location.search)

    global.fetch = jest.fn().mockImplementation(async (url: string, options?: RequestInit) => {
      if (url === '/api/face-analysis/task-critical-1') {
        return {
          json: async () => ({ success: true, data: completedTask }),
        }
      }
      if (url === '/api/payment/create-session' && options?.method === 'POST') {
        return {
          json: async () => ({ success: false, error: 'stop-before-navigation' }),
        }
      }
      throw new Error(`Unexpected request: ${url}`)
    }) as jest.Mock

    render(<FaceAnalysisInterface />)

    expect(await screen.findByText('critical-result:task-critical-1')).toBeInTheDocument()
    expect(screen.getByText('critical-result:task-critical-1')).not.toHaveAttribute('data-portrait')
    fireEvent.click(screen.getByRole('button', { name: 'unlock-report' }))

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/payment/create-session',
        expect.objectContaining({ method: 'POST' }),
      )
    })

    const checkoutCall = (global.fetch as jest.Mock).mock.calls.find(
      ([url]) => url === '/api/payment/create-session',
    )
    const checkoutBody = JSON.parse(checkoutCall[1].body as string)

    expect(checkoutBody.productType).toBe('CREDITS_PACK')
    expect(checkoutBody.unlockTaskId).toBe('task-critical-1')
    expect(checkoutBody.locale).toBe('en')
    expect(checkoutBody.successUrl).toContain('/en/face-analysis?unlock=success')
    expect(checkoutBody.successUrl).toContain('taskId=task-critical-1')
    expect(checkoutBody.cancelUrl).toContain('/en/face-analysis?unlock=cancel')
  })

  describe('accepted analysis recovery', () => {
    const pendingTask = {
      ...completedTask,
      status: 'processing',
      basicResult: null,
      createdAt: '2026-12-01T02:42:50.000Z',
    }

    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      cleanup()
      jest.clearAllTimers()
      jest.useRealTimers()
    })

    function acceptedFetch(outcomes: Array<unknown | Error>) {
      global.fetch = jest.fn().mockImplementation(async (url: string, options?: RequestInit) => {
        if (url === '/api/face-analysis/submit' && options?.method === 'POST') {
          return { status: 202, json: async () => ({
            success: true,
            data: { status: 'processing', taskId: pendingTask.id, task: pendingTask },
          }) }
        }
        if (url === `/api/face-analysis/${pendingTask.id}`) {
          const outcome = outcomes.length ? outcomes.shift() : pendingTask
          if (outcome instanceof Error) throw outcome
          return { status: 200, json: async () => ({ success: true, data: outcome }) }
        }
        throw new Error(`Unexpected request: ${url}`)
      }) as jest.Mock
    }

    async function submit() {
      const view = render(<FaceAnalysisInterface />)
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'select-critical-photo' }))
      })
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'analyze.button' }))
      })
      return view
    }

    async function advance(milliseconds: number) {
      await act(async () => { await jest.advanceTimersByTimeAsync(milliseconds) })
    }

    const postCalls = () => (global.fetch as jest.Mock).mock.calls.filter(
      ([url, options]) => url === '/api/face-analysis/submit' && options?.method === 'POST',
    )
    const getCalls = () => (global.fetch as jest.Mock).mock.calls.filter(
      ([url]) => url === `/api/face-analysis/${pendingTask.id}`,
    )

    const bodyAt = (index: number): FormData => postCalls()[index][1].body
    const clickButton = async (name: string) => {
      await act(async () => { fireEvent.click(screen.getByRole('button', { name })) })
    }

    it('bounds a stalled POST and only retries the original request on a deliberate click', async () => {
      acceptedFetch([completedTask])
      ;(global.fetch as jest.Mock).mockImplementationOnce((_url, { signal }: RequestInit) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('request aborted')))
        }),
      )
      await submit()
      await advance(61_000)
      expect(postCalls()).toHaveLength(1)
      expect(screen.getByText(/could not confirm this request/)).toBeInTheDocument()
      expect(analytics.trackFaceAnalysisFailed).not.toHaveBeenCalled()
      await clickButton('failed.retry')
      expect(postCalls()).toHaveLength(2)
      expect(bodyAt(1).get('clientSubmissionId')).toEqual(bodyAt(0).get('clientSubmissionId'))
      expect(bodyAt(1).get('expectedUserId')).toEqual('user-1')
      expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(1)
      expect(analytics.trackFaceAnalysisComplete).toHaveBeenCalledTimes(1)
    })

    it('aborts the old browser request on unmount without issuing a replacement', async () => {
      acceptedFetch([])
      ;(global.fetch as jest.Mock).mockImplementationOnce((_url, { signal }: RequestInit) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('request aborted')))
        }),
      )
      const view = await submit()
      view.unmount()
      await advance(61_000)
      expect(postCalls()[0][1].signal.aborted).toBe(true)
      expect(postCalls()).toHaveLength(1)
      expect(analytics.trackFaceAnalysisFailed).not.toHaveBeenCalled()
    })

    it('keeps the original key on truncated JSON and mismatched task acknowledgements', async () => {
      acceptedFetch([completedTask])
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({ status: 202, json: async () => { throw new SyntaxError('truncated') } })
        .mockResolvedValueOnce({ status: 202, json: async () => ({
          success: true, data: { status: 'processing', taskId: 'unrelated', task: pendingTask },
        }) })
        .mockResolvedValueOnce({ status: 503, ok: false, json: async () => ({
          success: true, data: { status: 'completed', task: completedTask },
        }) })
      await submit()
      await clickButton('failed.retry')
      await clickButton('failed.retry')
      expect(getCalls()).toHaveLength(0)
      expect(analytics.trackFaceAnalysisComplete).not.toHaveBeenCalled()
      expect(window.location.search).toBe('')
      await clickButton('failed.retry')
      expect(postCalls()).toHaveLength(4)
      expect(new Set(postCalls().map(([, init]) => init.body.get('clientSubmissionId'))).size).toBe(1)
      expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(1)
      expect(analytics.trackFaceAnalysisComplete).toHaveBeenCalledTimes(1)
    })

    it('reuses a lost 202 key and frozen geometry even after quota settlement, then resumes only GETs', async () => {
      acceptedFetch([pendingTask, completedTask])
      ;(global.fetch as jest.Mock).mockRejectedValueOnce(new Error('lost acknowledgement'))
      const view = await submit()
      await advance(8_000)
      expect(postCalls()).toHaveLength(1)
      expect(analytics.trackFaceAnalysisFailed).not.toHaveBeenCalled()
      mockSession.user.remainingTrials = 0
      view.rerender(<FaceAnalysisInterface />)
      await clickButton('failed.retry')
      expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(1)
      for (const field of ['clientSubmissionId', 'geometryAnalysis', 'siteLocale', 'userImage', 'expectedUserId']) {
        expect(bodyAt(1).get(field)).toEqual(bodyAt(0).get(field))
      }
      expect(bodyAt(1).get('clientSubmissionId')).toEqual(expect.any(String))
      expect(analytics.trackFaceAnalysisStart).toHaveBeenCalledTimes(1)
      await advance(4_000)
      expect(getCalls()).toHaveLength(2)
      expect(postCalls()).toHaveLength(2)
      expect(analytics.trackFaceAnalysisComplete).toHaveBeenCalledTimes(1)
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })

    it.each([
      [425, 'SUBMISSION_PENDING'],
      [503, 'SUBMISSION_UNKNOWN'],
      [503, 'SUBMISSION_PAUSED'],
      [409, 'SUBMISSION_OWNER_CHANGED'],
      [409, 'SUBMISSION_UNKNOWN'],
      [409, 'SUBMISSION_CONFLICT'],
    ])('does not automatically retry or rotate the key on %s %s', async (status, code) => {
      acceptedFetch([completedTask])
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        status, json: async () => ({ success: false, code, error: 'Unconfirmed' }),
      })
      await submit()
      await advance(30_000)
      expect(postCalls()).toHaveLength(1)
      await clickButton('failed.retry')
      expect(bodyAt(1).get('clientSubmissionId')).toBe(bodyAt(0).get('clientSubmissionId'))
      expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(1)
    })

    it('uses a new key only on explicit re-analysis after a recovered completed task', async () => {
      acceptedFetch([pendingTask])
      ;(global.fetch as jest.Mock)
        .mockRejectedValueOnce(new Error('network lost'))
        .mockResolvedValueOnce({ status: 200, json: async () => ({
          success: true, data: { status: 'completed', taskId: completedTask.id, task: completedTask },
        }) })
      await submit()
      await clickButton('failed.retry')
      expect(bodyAt(1).get('clientSubmissionId')).toBe(bodyAt(0).get('clientSubmissionId'))
      await clickButton('Re-analyze Photo')
      expect(postCalls()).toHaveLength(2)
      await clickButton('analyze.button')
      expect(bodyAt(2).get('clientSubmissionId')).not.toBe(bodyAt(0).get('clientSubmissionId'))
      expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(2)
    })

    it('permits a fresh submission after a server-confirmed terminal failure', async () => {
      acceptedFetch([pendingTask])
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        status: 409, json: async () => ({ success: false, code: 'SUBMISSION_FAILED', error: 'Failed' }),
      })
      await submit()
      await advance(6_000)
      expect(postCalls()).toHaveLength(1)
      expect(analytics.trackFaceAnalysisFailed).toHaveBeenCalledTimes(1)
      await clickButton('analyze.button')
      expect(bodyAt(1).get('clientSubmissionId')).not.toBe(bodyAt(0).get('clientSubmissionId'))
    })

    it('never replays across accounts or reuses the old key on photo replacement', async () => {
      acceptedFetch([pendingTask])
      ;(global.fetch as jest.Mock).mockRejectedValueOnce(new Error('network lost'))
      const view = await submit()
      mockSession.user.id = 'user-2'
      view.rerender(<FaceAnalysisInterface />)
      expect(screen.getByRole('button', { name: 'analyze.button' })).toBeDisabled()
      await clickButton('select-critical-photo')
      await clickButton('analyze.button')
      expect(bodyAt(1).get('clientSubmissionId')).not.toBe(bodyAt(0).get('clientSubmissionId'))
      expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(2)
    })

    it('polls only the accepted task and settles the report and session once', async () => {
      acceptedFetch([pendingTask, pendingTask, completedTask])
      await submit()

      expect(window.location.search).toBe('?taskId=task-critical-1')
      expect(screen.getByRole('button', { name: 'analyze.analyzing' })).toBeDisabled()
      expect(mockUpdate).not.toHaveBeenCalled()
      await advance(2_000)
      expect(screen.queryByText('critical-result:task-critical-1')).not.toBeInTheDocument()
      await advance(2_000)

      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
      expect(getCalls()).toHaveLength(3)
      expect(mockUpdate).toHaveBeenCalledTimes(1)
      expect(analytics.trackFaceAnalysisComplete).toHaveBeenCalledTimes(1)
      await advance(8_000)
      expect(getCalls()).toHaveLength(3)
      expect(analytics.trackFaceAnalysisComplete).toHaveBeenCalledTimes(1)
    })

    it('keeps rapid repeated clicks behind the same geometry and submit operation', async () => {
      let resolveGeometry!: (value: unknown) => void
      mockAnalyzeGeometry.mockImplementation(() => new Promise((resolve) => { resolveGeometry = resolve }))
      acceptedFetch([completedTask])
      render(<FaceAnalysisInterface />)
      fireEvent.click(screen.getByRole('button', { name: 'select-critical-photo' }))
      const analyzeButton = screen.getByRole('button', { name: 'analyze.button' })
      await act(async () => {
        fireEvent.click(analyzeButton)
        fireEvent.click(analyzeButton)
        fireEvent.click(analyzeButton)
      })

      expect(mockAnalyzeGeometry).toHaveBeenCalledTimes(1)
      expect(postCalls()).toHaveLength(0)
      await act(async () => {
        resolveGeometry({ status: 'success', qualityScore: 0.95 })
      })
      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
      expect(analytics.trackFaceAnalysisStart).toHaveBeenCalledTimes(1)
    })

    it('preserves the completed report when refreshing the session fails', async () => {
      mockUpdate.mockRejectedValue(new Error('session temporarily unavailable'))
      acceptedFetch([completedTask])
      await submit()
      await advance(8_000)

      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(screen.queryByText('session temporarily unavailable')).not.toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
      expect(mockUpdate).toHaveBeenCalledTimes(1)
      expect(analytics.trackFaceAnalysisComplete).toHaveBeenCalledTimes(1)
      expect(analytics.trackFaceAnalysisFailed).not.toHaveBeenCalled()
    })

    it('stops at a failed task without another paid submission', async () => {
      acceptedFetch([{ ...pendingTask, status: 'failed', errorMessage: 'Analysis could not be completed' }])
      await submit()
      await advance(8_000)

      expect(screen.getByText('Analysis could not be completed')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
      expect(getCalls()).toHaveLength(1)
      expect(mockUpdate).not.toHaveBeenCalled()
      expect(analytics.trackFaceAnalysisComplete).not.toHaveBeenCalled()
      expect(analytics.trackFaceAnalysisFailed).toHaveBeenCalledTimes(1)
    })

    it('recovers from a temporary lookup failure without retrying the POST', async () => {
      acceptedFetch([new Error('temporary connection failure'), pendingTask, completedTask])
      await submit()
      await advance(2_000)
      await advance(2_000)

      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
      expect(analytics.trackFaceAnalysisFailed).not.toHaveBeenCalled()
    })

    it('pauses repeated lookup failures and lets the user check the same task with no quota', async () => {
      acceptedFetch([new Error('offline'), new Error('offline'), new Error('offline'), completedTask])
      const view = await submit()
      await advance(2_000)
      await advance(4_000)
      mockSession = { user: { ...mockSession.user, remainingTrials: 0 } }
      view.rerender(<FaceAnalysisInterface />)

      expect(screen.getByText('loading.pendingRecovery')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'analyze.button' })).not.toBeInTheDocument()
      expect(window.location.search).toBe('?taskId=task-critical-1')
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'loading.checkStatus' }))
      })

      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
      expect(getCalls()).toHaveLength(4)
    })

    it('cleans up polling and aborts an outstanding read when unmounted', async () => {
      let lookupSignal: AbortSignal | undefined
      let resolveLookup!: (value: unknown) => void
      acceptedFetch([])
      const defaultFetch = (global.fetch as jest.Mock).getMockImplementation()!
      ;(global.fetch as jest.Mock).mockImplementation((url: string, options?: RequestInit) => {
        if (url === `/api/face-analysis/${pendingTask.id}`) {
          lookupSignal = options?.signal as AbortSignal
          return new Promise((resolve) => { resolveLookup = resolve })
        }
        return defaultFetch(url, options)
      })
      const view = await submit()
      expect(lookupSignal?.aborted).toBe(false)

      view.unmount()
      expect(lookupSignal?.aborted).toBe(true)
      await act(async () => {
        resolveLookup({ json: async () => ({ success: true, data: completedTask }) })
      })
      await advance(15_000)
      expect(getCalls()).toHaveLength(1)
      expect(mockUpdate).not.toHaveBeenCalled()
      expect(analytics.trackFaceAnalysisComplete).not.toHaveBeenCalled()
    })

    it('resumes a processing task from the URL without uploading or submitting again', async () => {
      window.history.replaceState(null, '', '/en/face-analysis?taskId=task-critical-1')
      mockSearchParams = new URLSearchParams(window.location.search)
      acceptedFetch([pendingTask, pendingTask, completedTask])

      await act(async () => { render(<FaceAnalysisInterface />) })
      await advance(2_000)

      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(0)
      expect(mockAnalyzeGeometry).not.toHaveBeenCalled()
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })

    it('retains the URL task for GET-only recovery if the first restore lookup fails', async () => {
      window.history.replaceState(null, '', '/en/face-analysis?taskId=task-critical-1')
      mockSearchParams = new URLSearchParams(window.location.search)
      acceptedFetch([new Error('offline'), completedTask])
      await act(async () => { render(<FaceAnalysisInterface />) })

      expect(screen.getByText('loading.pendingRecovery')).toBeInTheDocument()
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'loading.checkStatus' }))
      })
      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(0)
      expect(mockAnalyzeGeometry).not.toHaveBeenCalled()
    })

    it('aborts a stalled initial lookup and resumes the same task through the recovery action', async () => {
      window.history.replaceState(null, '', '/en/face-analysis?taskId=task-critical-1')
      mockSearchParams = new URLSearchParams(window.location.search)
      acceptedFetch([completedTask])
      let lookupSignal: AbortSignal | undefined
      ;(global.fetch as jest.Mock).mockImplementationOnce((_url: string, options?: RequestInit) => {
        lookupSignal = options?.signal as AbortSignal
        return new Promise((_resolve, reject) => {
          lookupSignal?.addEventListener('abort', () => {
            reject(new DOMException('Task lookup timed out', 'AbortError'))
          }, { once: true })
        })
      })
      await act(async () => { render(<FaceAnalysisInterface />) })
      expect(lookupSignal?.aborted).toBe(false)

      await advance(10_000)
      expect(lookupSignal?.aborted).toBe(true)
      expect(screen.getByText('loading.pendingRecovery')).toBeInTheDocument()
      expect(window.location.search).toBe('?taskId=task-critical-1')
      expect(postCalls()).toHaveLength(0)
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'loading.checkStatus' }))
      })

      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(getCalls()).toHaveLength(2)
      expect(postCalls()).toHaveLength(0)
      expect(mockAnalyzeGeometry).not.toHaveBeenCalled()
    })

    it('bounds polling and keeps timeout recovery attached to the existing task', async () => {
      const outcomes: Array<unknown> = []
      acceptedFetch(outcomes)
      await submit()
      await advance(330_000)
      expect(screen.getByText('loading.pendingRecovery')).toBeInTheDocument()
      const requestsAtPause = getCalls().length
      await advance(10_000)
      expect(getCalls()).toHaveLength(requestsAtPause)

      outcomes.push(completedTask)
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'loading.checkStatus' }))
      })
      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
    })

    it('pauses network reads while hidden and checks the same task on return', async () => {
      acceptedFetch([pendingTask, completedTask])
      await submit()
      const visibility = jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
      await advance(6_000)
      expect(getCalls()).toHaveLength(1)

      visibility.mockReturnValue('visible')
      await act(async () => { fireEvent(document, new Event('visibilitychange')) })
      expect(screen.getByText('critical-result:task-critical-1')).toBeInTheDocument()
      expect(postCalls()).toHaveLength(1)
    })
  })
})
