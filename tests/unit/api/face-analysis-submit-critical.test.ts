/** @jest-environment node */

import type { NextRequest } from 'next/server'
import { POST } from '@/app/api/face-analysis/submit/route'
import { waitUntil } from '@vercel/functions'
import { FACE_ANALYSIS_REQUEST_BUDGET_MS } from '@/config/face-analysis-runtime'
import { logger } from '@/lib/logger'

const mockRequireAuthWithUser = jest.fn()
const mockCheckUserQuota = jest.fn()
const mockGetNextQuotaSource = jest.fn()
const mockDeductUserQuota = jest.fn()
const mockSubmitFaceAnalysis = jest.fn()
const mockFindTask = jest.fn()

jest.mock('@vercel/functions', () => ({ waitUntil: jest.fn() }), { virtual: true })

jest.mock('@/lib/api-auth', () => ({
  requireAuthWithUser: (...args: unknown[]) => mockRequireAuthWithUser(...args),
}))

jest.mock('@/lib/prisma', () => ({
  prisma: {
    faceAnalysisTask: {
      findUnique: (...args: unknown[]) => mockFindTask(...args),
    },
  },
}))

jest.mock('@/lib/logger', () => ({
  getRequestContext: () => ({ requestId: 'critical-test' }),
  getRequestLanguageContext: () => ({}),
  logger: {
    warn: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
  },
}))

jest.mock('@/lib/quota', () => ({
  checkUserQuota: (...args: unknown[]) => mockCheckUserQuota(...args),
  getNextQuotaSource: (...args: unknown[]) => mockGetNextQuotaSource(...args),
  deductUserQuota: (...args: unknown[]) => mockDeductUserQuota(...args),
}))

jest.mock('@/lib/face-analysis-service', () => ({
  submitFaceAnalysis: (...args: unknown[]) => mockSubmitFaceAnalysis(...args),
  serializeFaceAnalysisTask: (task: unknown) => task,
}))

jest.mock('@/lib/face-landmark-metrics', () => ({
  normalizeGeometryAnalysis: (value: unknown) => value,
}))

const user = {
  id: 'user-1',
  isPremium: false,
  premiumExpiresAt: null,
  currentSubscriptionType: null,
  premiumUsageCount: 0,
  creditsPurchased: 0,
  creditsUsed: 0,
  freeTrialsUsed: 0,
}

function makeRequest(includeImage = true, protocol: string | null = 'async-v1', filenameType = 'image/jpeg', bytes = [0xff, 0xd8, 0xff, 0xe0]) {
  const formData = new FormData()
  if (includeImage) formData.set('userImage', new File([new Uint8Array(bytes)], 'portrait.jpg', { type: filenameType }))
  formData.set('clientSubmissionId', 'submission-critical-1')
  formData.set('geometryAnalysis', JSON.stringify({ status: 'success', qualityScore: 0.94 }))

  return {
    headers: new Headers(protocol === null ? {} : { 'x-visutry-face-analysis-protocol': protocol }),
    formData: jest.fn().mockResolvedValue(formData),
  } as unknown as NextRequest
}

function completedResult(analysisSource: 'ai-assisted' | 'algorithm-only' = 'ai-assisted', reportUnlocked = false) {
  return {
    status: 'completed',
    taskId: 'task-1',
    reportUnlocked,
    analysisSource,
    quotaConsumed: analysisSource === 'ai-assisted',
    quotaSource: analysisSource === 'ai-assisted' ? (reportUnlocked ? 'credit' : 'free_trial') : null,
    basicResult: { faceShape: 'oval', confidence: 0.9, analysisSource },
  }
}

async function finishBackgroundWork() {
  await Promise.all(jest.mocked(waitUntil).mock.calls.map(([work]) => work))
}

describe('Face Analysis submit critical invariants', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRequireAuthWithUser.mockResolvedValue({ ok: true, user })
    mockCheckUserQuota.mockReturnValue({ allowed: true })
    mockGetNextQuotaSource.mockReturnValue('free_trial')
    mockDeductUserQuota.mockResolvedValue(undefined)
    mockFindTask.mockResolvedValue({
      id: 'task-1',
      status: 'COMPLETED',
      reportUnlocked: false,
    })
    mockSubmitFaceAnalysis.mockResolvedValue(completedResult())
  })

  it.each(['application/octet-stream', 'image/png', ''])('normalizes JPEG bytes with multipart type %j before submission', async (type) => {
    mockSubmitFaceAnalysis.mockResolvedValueOnce(completedResult())
    const original = makeRequest(true, 'async-v1', type)
    // Serialize and parse actual multipart data, as the production route does.
    const request = new Request('https://example.com/api/face-analysis/submit', {
      method: 'POST',
      headers: original.headers,
      body: await original.formData(),
    })
    const response = await POST(request as unknown as NextRequest)
    expect(response.status).toBe(200)
    const submitted = mockSubmitFaceAnalysis.mock.calls[0][1] as File
    expect(submitted.type).toBe('image/jpeg')
    expect([...new Uint8Array(await submitted.arrayBuffer())]).toEqual([0xff, 0xd8, 0xff, 0xe0])
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it.each([[[]], [[0x3c, 0x73, 0x76, 0x67]]])('rejects empty or unsupported bytes before starting a task (%j)', async (bytes) => {
    const response = await POST(makeRequest(true, 'async-v1', 'image/jpeg', bytes))
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code: 'INVALID_IMAGE_UPLOAD' })
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
    expect(waitUntil).not.toHaveBeenCalled()
  })

  it('returns the auth response before touching quota, AI, or billing state', async () => {
    mockRequireAuthWithUser.mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ success: false }), { status: 401 }),
    })

    const response = await POST(makeRequest())

    expect(response.status).toBe(401)
    expect(mockCheckUserQuota).not.toHaveBeenCalled()
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(waitUntil).not.toHaveBeenCalled()
  })

  it('rejects exhausted quota without running analysis or deducting anything', async () => {
    mockCheckUserQuota.mockReturnValue({ allowed: false, reason: 'No remaining quota' })

    const response = await POST(makeRequest())
    const body = await response.json()

    expect(response.status).toBe(403)
    expect(body.success).toBe(false)
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(waitUntil).not.toHaveBeenCalled()
  })

  it.each([null, '', 'sync-v0', 'async-v2'])('rejects unsupported client protocol %s before parsing or admitting work', async (protocol) => {
    const request = makeRequest(true, protocol)

    const response = await POST(request)

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      success: false,
      code: 'CLIENT_UPDATE_REQUIRED',
      error: 'Please refresh this page before starting a new analysis.',
    })
    expect(mockRequireAuthWithUser).toHaveBeenCalledTimes(1)
    expect(request.formData).not.toHaveBeenCalled()
    expect(mockCheckUserQuota).not.toHaveBeenCalled()
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
    expect(mockFindTask).not.toHaveBeenCalled()
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(waitUntil).not.toHaveBeenCalled()
  })

  it('rejects a missing photo before admitting background work', async () => {
    const response = await POST(makeRequest(false))

    expect(response.status).toBe(400)
    expect((await response.json()).success).toBe(false)
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(waitUntil).not.toHaveBeenCalled()
  })

  it('keeps a settled free-trial report locked without debiting again in the route', async () => {
    mockGetNextQuotaSource.mockReturnValue('free_trial')

    const response = await POST(makeRequest())
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data.quotaConsumed).toBe(true)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledWith(
      user,
      expect.any(File),
      expect.objectContaining({
        clientSubmissionId: 'submission-critical-1',
        reportUnlocked: false,
        deadlineAt: expect.any(Number),
        onTaskCreated: expect.any(Function),
      }),
    )
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
  })

  it.each(['credit', 'subscription'])('returns an unlocked settled %s AI report without a second debit', async (quotaSource) => {
    mockGetNextQuotaSource.mockReturnValue(quotaSource)
    mockSubmitFaceAnalysis.mockResolvedValue({ ...completedResult('ai-assisted', true), quotaSource })

    const response = await POST(makeRequest())

    expect(response.status).toBe(200)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledWith(
      user,
      expect.any(File),
      expect.objectContaining({ reportUnlocked: true }),
    )
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
  })

  it.each(['free_trial', 'credit', 'subscription'])('does not deduct %s quota for algorithm-only completion', async (quotaSource) => {
    mockGetNextQuotaSource.mockReturnValue(quotaSource)
    mockSubmitFaceAnalysis.mockResolvedValue(completedResult('algorithm-only', quotaSource !== 'free_trial'))

    const response = await POST(makeRequest())
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data.analysisSource).toBe('algorithm-only')
    expect(body.data.quotaConsumed).toBe(false)
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(mockFindTask).toHaveBeenCalledWith({ where: { id: 'task-1' } })
    expect(logger.info).toHaveBeenCalledWith('face-analysis',
      'Face analysis completed without quota deduction', expect.objectContaining({
        quotaSource: null, resultStatus: 'algorithm-only', usageSettled: false,
      }), expect.anything())
  })

  it('uses the service settlement result rather than inferring a debit from completion status', async () => {
    mockSubmitFaceAnalysis.mockResolvedValue({ ...completedResult(), quotaConsumed: false, quotaSource: null })

    const body = await (await POST(makeRequest())).json()

    expect(body.data.quotaConsumed).toBe(false)
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
  })

  it('starts the deadline before authentication and forwards the same deadline into the service', async () => {
    const requestStart = 1_800_000_000_000
    const now = jest.spyOn(Date, 'now').mockReturnValue(requestStart)
    mockRequireAuthWithUser.mockImplementationOnce(async () => {
      now.mockReturnValue(requestStart + 5_000)
      return { ok: true, user }
    })
    try {
      await POST(makeRequest())
      expect(mockSubmitFaceAnalysis).toHaveBeenCalledWith(user, expect.any(File),
        expect.objectContaining({ deadlineAt: requestStart + FACE_ANALYSIS_REQUEST_BUDGET_MS }))
    } finally {
      now.mockRestore()
    }
  })

  it('returns the persisted task as 202 and keeps exactly one background operation through settlement', async () => {
    let complete!: (value: ReturnType<typeof completedResult>) => void
    const deferred = new Promise<ReturnType<typeof completedResult>>((resolve) => { complete = resolve })
    const processingTask = { id: 'task-1', status: 'processing', progress: 0, reportUnlocked: false }
    mockSubmitFaceAnalysis.mockImplementationOnce((_user, _image, options) => {
      options.onTaskCreated(processingTask)
      return deferred
    })

    const response = await POST(makeRequest())
    const body = await response.json()

    expect(response.status).toBe(202)
    expect(body).toEqual({ success: true, data: { taskId: 'task-1', status: 'processing', task: processingTask } })
    expect(waitUntil).toHaveBeenCalledTimes(1)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(mockFindTask).not.toHaveBeenCalled()

    complete(completedResult())
    await finishBackgroundWork()

    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(mockFindTask).toHaveBeenCalledTimes(1)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
    expect(logger.info).toHaveBeenCalledWith('face-analysis', 'Face analysis submit completed',
      expect.objectContaining({ usageSettled: true }), expect.anything())
  })

  it('handles a failure after 202 without a second provider call or quota deduction', async () => {
    let fail!: (reason: Error) => void
    const deferred = new Promise<ReturnType<typeof completedResult>>((_resolve, reject) => { fail = reject })
    mockSubmitFaceAnalysis.mockImplementationOnce((_user, _image, options) => {
      options.onTaskCreated({ id: 'task-1', status: 'processing' })
      return deferred
    })

    const response = await POST(makeRequest())
    expect(response.status).toBe(202)
    fail(new Error('synthetic provider failure'))
    await expect(finishBackgroundWork()).resolves.toBeUndefined()

    expect(mockDeductUserQuota).not.toHaveBeenCalled()
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
    expect(logger.error).toHaveBeenCalledWith('face-analysis', 'Submit API error',
      expect.any(Error), expect.objectContaining({ userId: user.id }), expect.anything())
  })

  it('never deducts quota when analysis fails before completion', async () => {
    mockSubmitFaceAnalysis.mockRejectedValue(new Error('provider failed'))

    const response = await POST(makeRequest())
    const body = await response.json()

    expect(response.status).toBe(500)
    expect(body.success).toBe(false)
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
  })

  it('keeps concurrent replay as two service calls without charging their settled results again in the route', async () => {
    const [first, replay] = await Promise.all([POST(makeRequest()), POST(makeRequest())])

    expect(first.status).toBe(200)
    expect(replay.status).toBe(200)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(2)
    expect(mockSubmitFaceAnalysis.mock.calls.map((call) => call[2].clientSubmissionId)).toEqual([
      'submission-critical-1',
      'submission-critical-1',
    ])
    // clientSubmissionId remains metadata only: these are two service tasks.
    // Each service owns its atomic settlement; this route adds no second debit.
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
  })
})
