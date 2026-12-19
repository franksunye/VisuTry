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
const mockCreateTask = jest.fn()
const mockDispatch = jest.fn()
const mockStore = jest.fn()
const mockReserve = jest.fn()
const mockRead = jest.fn()
const mockBind = jest.fn()
const mockReplay = jest.fn()
const mockTransaction = jest.fn()

// #564 exercises the real submit service below. Keep all external effects inert.
jest.mock('@vercel/blob', () => ({ put: (...args: unknown[]) => mockStore(...args) }))
jest.mock('@/lib/consumer-media-reference', () => ({
  consumerMediaWriteProvider: () => 'vercel-blob',
  requirePrivateConsumerBlob: () => ({ access: 'private' }),
}))
jest.mock('@/lib/consumer-r2-media', () => ({}))
jest.mock('@/lib/consumer-media-staging', () => ({}))
jest.mock('@/lib/face-analysis-source-photo', () => ({}))
jest.mock('@/lib/face-analysis-blob-access', () => ({ getFaceAnalysisBlobOptions: () => ({ access: 'private' }) }))
jest.mock('@/lib/generation/ai-provider-routing', () => ({ selectFaceAnalysisProvider: () => 'kie' }))
jest.mock('@/lib/grsai-face-analysis', () => ({}))
jest.mock('@/lib/kie-face-analysis', () => ({
  KIE_FACE_ANALYSIS_MODEL: 'synthetic-model',
  analyzeFaceWithKie: (...args: unknown[]) => mockDispatch(...args),
}))

jest.mock('@vercel/functions', () => ({ waitUntil: jest.fn() }), { virtual: true })

jest.mock('@/lib/api-auth', () => ({
  requireAuthWithUser: (...args: unknown[]) => mockRequireAuthWithUser(...args),
}))

jest.mock('@/lib/prisma', () => ({
  prisma: {
    faceAnalysisAdmission: {
      createMany: (...args: unknown[]) => mockReserve(...args),
      findUnique: (...args: unknown[]) => mockRead(...args),
      updateMany: (...args: unknown[]) => mockBind(...args),
    },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
    faceAnalysisTask: {
      findFirst: (...args: unknown[]) => mockReplay(...args),
      create: (...args: unknown[]) => mockCreateTask(...args),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
  serializeFaceAnalysisTask: (task: unknown) =>
    jest.requireActual('@/lib/face-analysis-service').serializeFaceAnalysisTask(task),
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
  afterEach(() => { jest.restoreAllMocks() })

  beforeEach(() => {
    jest.clearAllMocks()
    jest.replaceProperty(process, 'env', { ...process.env, FACE_ANALYSIS_IDEMPOTENCY_SECRET: 's'.repeat(32) })
    delete process.env.FACE_ANALYSIS_ADMISSION_MODE
    delete process.env.FACE_ANALYSIS_IDEMPOTENCY_PREVIOUS_SECRET
    delete process.env.NEXTAUTH_SECRET
    mockReserve.mockResolvedValue({ count: 1 })
    mockRead.mockResolvedValue(null)
    mockTransaction.mockImplementation(work => work(jest.requireMock('@/lib/prisma').prisma))
    mockBind.mockResolvedValue({ count: 1 })
    mockRequireAuthWithUser.mockResolvedValue({ ok: true, user })
    mockCheckUserQuota.mockReturnValue({ allowed: true })
    mockGetNextQuotaSource.mockReturnValue('free_trial')
    mockDeductUserQuota.mockResolvedValue(undefined)
    mockFindTask.mockResolvedValue({
      createdAt: new Date(),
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

  it('requires a matching authenticated owner for keyed clients during rollout', async () => {
    const missing = makeRequest(true, 'async-v1-keyed')
    expect((await POST(missing)).status).toBe(409)
    expect(mockReserve).not.toHaveBeenCalled()
    const current = makeRequest(true, 'async-v1-keyed')
    const body = await current.formData()
    body.set('expectedUserId', user.id)
    expect((await POST(current)).status).toBe(200)
    expect(mockReserve).toHaveBeenCalledTimes(1)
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

  function simulateAdmission() {
    const row = { taskId: null as string | null, createdAt: new Date(), inputDigest: '' }
    mockReserve.mockImplementation(async ({ data }) => {
      if (row.inputDigest) return { count: 0 }
      row.inputDigest = data[0].inputDigest
      return { count: 1 }
    })
    mockBind.mockImplementation(async ({ data }) => {
      row.taskId = data.taskId
      return { count: 1 }
    })
    mockRead.mockResolvedValue(row)
    mockReplay.mockResolvedValue({
      id: 'task-1', status: 'PROCESSING', createdAt: new Date(), reportUnlocked: false,
    })
    return row
  }

  it.each(['concurrent', 'lost 202'])('admits one task for %s same-key POSTs', async (scenario) => {
    simulateAdmission()
    const service = jest.requireActual<typeof import('@/lib/face-analysis-service')>('@/lib/face-analysis-service')
    mockSubmitFaceAnalysis.mockImplementation(service.submitFaceAnalysis)
    mockStore.mockResolvedValue({ url: 'https://example.invalid/photo', pathname: 'synthetic' })
    let sequence = 0
    mockCreateTask.mockImplementation(async ({ data }) => ({
      ...data, id: `task-${++sequence}`, createdAt: new Date(), reportUnlocked: false,
    }))
    // Hold mock dispatches open so the second request arrives before completion.
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    mockDispatch.mockImplementation(async () => {
      await gate
      throw new Error('synthetic provider timeout')
    })
    try {
      const first = POST(makeRequest())
      if (scenario === 'lost 202') {
        expect((await first).status).toBe(202) // Caller never receives the task ID.
      }
      const second = POST(makeRequest())
      const responses = await Promise.all([first, second])
      expect(responses.map(response => response.status)).toEqual([202, 202])
      const bodies = await Promise.all(responses.map(response => response.json()))
      expect(bodies.map(body => body.data.taskId)).toEqual(['task-1', 'task-1'])
    } finally {
      release()
      await finishBackgroundWork()
    }
    expect(mockStore).toHaveBeenCalledTimes(1)
    expect(mockTransaction).toHaveBeenCalledTimes(1)
    expect(mockBind).toHaveBeenCalledTimes(1)
    expect(mockCreateTask).toHaveBeenCalledTimes(1)
    for (const [{ data }] of mockCreateTask.mock.calls) {
      expect(data.userId).toBe(user.id)
      expect(data.metadata.clientSubmissionId).toBe('submission-critical-1')
    }
    expect(mockDispatch.mock.calls.map(call => call[2].taskId)).toEqual(['task-1'])
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
  })

  it('recovers a locked task before quota denial after a lost 202', async () => {
    const row = simulateAdmission()
    await POST(makeRequest())
    row.taskId = 'task-1'
    mockReplay.mockResolvedValueOnce({
      id: row.taskId, status: 'COMPLETED', createdAt: new Date(), reportUnlocked: false,
      userImageUrl: 'private-image-url', fullResult: null,
    })
    mockCheckUserQuota.mockReturnValueOnce({ allowed: false, reason: 'No remaining quota' })
    const replay = await POST(makeRequest())
    expect(replay.status).toBe(200)
    expect(replay.headers.get('Cache-Control')).toContain('no-store')
    expect((await replay.json()).data.task).toMatchObject({
      id: 'task-1', reportUnlocked: false, fullResult: null, userImageUrl: '',
    })
    expect(mockReplay).toHaveBeenCalledWith({ where: expect.objectContaining({ id: row.taskId, userId: user.id }) })
    expect(mockReserve).toHaveBeenCalledTimes(1)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it('rejects the same key with a different photo or geometry', async () => {
    simulateAdmission()
    await POST(makeRequest())
    const otherPhoto = makeRequest(true, 'async-v1', 'image/jpeg', [0xff, 0xd8, 0xff, 0x0])
    const otherGeometry = makeRequest()
    ;(await otherGeometry.formData()).set('geometryAnalysis', '{"qualityScore":0.7}')
    for (const request of [otherPhoto, otherGeometry]) {
      const response = await POST(request)
      expect(response.status).toBe(409)
      expect((await response.json()).code).toBe('SUBMISSION_CONFLICT')
    }
    expect(mockReplay).not.toHaveBeenCalled()
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it('scopes reservations by user', async () => {
    await POST(makeRequest())
    mockRequireAuthWithUser.mockResolvedValueOnce({ ok: true, user: { ...user, id: 'user-2' } })
    await POST(makeRequest())
    const inputs = mockReserve.mock.calls.map(([args]) => args.data[0])
    expect(inputs.map(input => input.userId)).toEqual(['user-1', 'user-2'])
    expect(inputs[0].inputDigest).not.toBe(inputs[1].inputDigest)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(2)
  })

  it('never retries a stuck reservation or an unavailable dispatch', async () => {
    const row = simulateAdmission()
    await POST(makeRequest())
    const pending = await POST(makeRequest())
    expect(pending.status).toBe(425)
    row.createdAt = new Date(0)
    for (const taskId of [null, 'task-1']) {
      row.taskId = taskId
      const replay = await POST(makeRequest())
      expect((await replay.json()).code).toBe('SUBMISSION_UNKNOWN')
    }
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it('never dispatches when the publication fence cannot bind a task', async () => {
    const service = jest.requireActual<typeof import('@/lib/face-analysis-service')>('@/lib/face-analysis-service')
    mockSubmitFaceAnalysis.mockImplementation(service.submitFaceAnalysis)
    mockStore.mockResolvedValue({ url: 'https://example.invalid/photo', pathname: 'synthetic' })
    mockCreateTask.mockResolvedValueOnce({ id: 'uncommitted' })
    mockBind.mockResolvedValueOnce({ count: 0 })
    const response = await POST(makeRequest())
    expect(response.status).toBe(500)
    expect(mockDispatch).not.toHaveBeenCalled()
    expect(mockDeductUserQuota).not.toHaveBeenCalled()
  })

  it('does not return a deleted task or redispatch one marked failed', async () => {
    const row = simulateAdmission()
    await POST(makeRequest())
    row.taskId = 'task-1'
    mockReplay.mockResolvedValueOnce(null).mockResolvedValueOnce({ status: 'FAILED' })
    for (const code of ['SUBMISSION_UNKNOWN', 'SUBMISSION_FAILED']) {
      const response = await POST(makeRequest())
      expect(response.status).toBe(409)
      expect((await response.json()).code).toBe(code)
    }
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it('fails closed without a configured digest secret', async () => {
    delete process.env.FACE_ANALYSIS_IDEMPOTENCY_SECRET
    const response = await POST(makeRequest())
    expect(response.status).toBe(503)
    expect(mockReserve).not.toHaveBeenCalled()
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
  })

  it('fails closed on a lost database acknowledgement', async () => {
    mockReserve.mockRejectedValueOnce(new Error('private-database-information'))
    const response = await POST(makeRequest())
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ success: false, code: 'SUBMISSION_UNKNOWN' })
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
  })

  it('rejects malformed or missing keys instead of bypassing the reservation', async () => {
    const request = makeRequest()
    const form = await request.formData()
    form.set('clientSubmissionId', '')
    expect((await POST(request)).status).toBe(400)
    form.append('clientSubmissionId', 'another-key')
    expect((await POST(request)).status).toBe(400)
    form.delete('clientSubmissionId')
    const legacy = await POST(request)
    expect(legacy.status).toBe(409)
    expect((await legacy.json()).code).toBe('CLIENT_UPDATE_REQUIRED')
    expect(mockReserve).not.toHaveBeenCalled()
    expect(mockSubmitFaceAnalysis).not.toHaveBeenCalled()
  })

  it('rejects changes of account and duplicate owner values before admission', async () => {
    const request = makeRequest()
    const form = await request.formData()
    form.set('expectedUserId', 'different-user')
    const changed = await POST(request)
    expect(changed.status).toBe(409)
    expect((await changed.json()).code).toBe('SUBMISSION_OWNER_CHANGED')
    form.set('expectedUserId', user.id)
    form.append('expectedUserId', user.id)
    expect((await POST(request)).status).toBe(409)
    expect(mockReserve).not.toHaveBeenCalled()
    form.set('expectedUserId', user.id)
    expect((await POST(request)).status).toBe(200)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it.each(['paused', 'invalid'])('blocks new submissions but permits recovery in %s mode', async mode => {
    const row = simulateAdmission()
    await POST(makeRequest())
    row.taskId = 'task-1'
    process.env.FACE_ANALYSIS_ADMISSION_MODE = mode
    expect((await POST(makeRequest())).status).toBe(202)
    mockRead.mockResolvedValueOnce(null)
    const fresh = await POST(makeRequest())
    expect(fresh.status).toBe(503)
    expect((await fresh.json()).code).toBe('SUBMISSION_PAUSED')
    expect(mockReserve).toHaveBeenCalledTimes(1)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it('uses a domain-separated auth fallback and accepts only the configured previous key on replay', async () => {
    const row = simulateAdmission()
    delete process.env.FACE_ANALYSIS_IDEMPOTENCY_SECRET
    process.env.NEXTAUTH_SECRET = 'a'.repeat(40)
    expect((await POST(makeRequest())).status).toBe(200)
    row.taskId = 'task-1'
    process.env.FACE_ANALYSIS_IDEMPOTENCY_SECRET = 'b'.repeat(40)
    expect((await POST(makeRequest())).status).toBe(409)
    process.env.FACE_ANALYSIS_IDEMPOTENCY_PREVIOUS_SECRET = process.env.NEXTAUTH_SECRET
    expect((await POST(makeRequest())).status).toBe(202)
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })

  it('refuses to replay or reclaim an expired admission before and after cleanup', async () => {
    const row = simulateAdmission()
    await POST(makeRequest())
    row.taskId = 'task-1'
    row.createdAt = new Date(Date.now() - 86_400_000)
    const expired = await POST(makeRequest())
    expect((await expired.json()).code).toBe('SUBMISSION_UNKNOWN')
    mockRead.mockResolvedValueOnce({ inputDigest: null, taskId: null, createdAt: new Date() })
    const scrubbed = await POST(makeRequest())
    expect((await scrubbed.json()).code).toBe('SUBMISSION_UNKNOWN')
    expect(mockReplay).not.toHaveBeenCalled()
    expect(mockSubmitFaceAnalysis).toHaveBeenCalledTimes(1)
  })
})
