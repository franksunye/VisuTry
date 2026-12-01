/** @jest-environment node */

import type { User } from '@prisma/client'
import type { FaceGeometryAnalysis } from '@/types/face-analysis'
import { submitFaceAnalysis } from '@/lib/face-analysis-service'
import { logger } from '@/lib/logger'
import { FaceAnalysisError } from '@/lib/face-analysis-errors'
import type { FaceAnalysisCompletionInput } from '@/lib/quota'

const mockPut = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockComplete = jest.fn()
const mockKie = jest.fn()
const mockGrsai = jest.fn()
const mockSelectProvider = jest.fn()

const mockStage = jest.fn()
const mockWriteR2 = jest.fn()
const mockCommit = jest.fn()

jest.mock('@/lib/consumer-media-staging', () => ({
  trackConsumerMedia: (...args: unknown[]) => mockStage(...args),
  commitConsumerMedia: (...args: unknown[]) => mockCommit(...args),
}))
jest.mock('@/lib/consumer-r2-media', () => ({
  writeR2Media: (...args: unknown[]) => mockWriteR2(...args),
}))

jest.mock('@vercel/blob', () => ({ put: (...args: unknown[]) => mockPut(...args), get: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  prisma: { faceAnalysisTask: {
    create: (...args: unknown[]) => mockCreate(...args),
    updateMany: (...args: unknown[]) => mockUpdate(...args),
  } },
}))
jest.mock('@/lib/quota', () => ({
  completeFaceAnalysisTask: (...args: unknown[]) => mockComplete(...args),
}))
jest.mock('@/lib/logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }))
jest.mock('@/config/retention', () => ({ calculateExpiresAt: () => new Date('2027-01-01T00:00:00Z') }))
jest.mock('@/lib/generation/ai-provider-routing', () => ({
  selectFaceAnalysisProvider: () => mockSelectProvider(),
}))
jest.mock('@/lib/kie-face-analysis', () => ({
  KIE_FACE_ANALYSIS_MODEL: 'gemini-3-8-flash-openai',
  analyzeFaceWithKie: (...args: unknown[]) => mockKie(...args),
}))
jest.mock('@/lib/grsai-face-analysis', () => ({
  analyzeFaceWithGrsAi: (...args: unknown[]) => mockGrsai(...args),
}))
jest.mock('@/lib/face-analysis-blob-access', () => ({
  resolveFaceAnalysisBlobAccessMode: () => 'public-poc',
  getFaceAnalysisBlobOptions: () => ({ access: 'public' }),
  getFaceAnalysisBlobStoreId: () => undefined,
}))

const geometry: FaceGeometryAnalysis = {
  version: 'landmark-v1',
  status: 'measured',
  source: 'mediapipe-face-landmarker',
  faceDetected: true,
  faceCount: 1,
  qualityScore: 87,
  measuredShape: 'diamond',
  measuredConfidence: 0.86,
  ratios: {
    faceAspectRatio: 1.31, cheekToFaceWidth: 0.92, jawToCheekWidth: 0.71,
    foreheadToCheekWidth: 0.73, eyeLineTiltDeg: 1.1, symmetryOffset: 0.02,
    noseBridgeToFaceWidth: 0.16,
  },
  signals: ['Cheekbones are the widest area'],
  warnings: [],
}
const user = { id: 'test-user' } as User
const image = () => new File([new Uint8Array([1, 2, 3])], 'synthetic.jpg', { type: 'image/jpeg' })

describe('Face Analysis algorithm-only service fallback', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSelectProvider.mockReturnValue('kie')
    mockPut.mockResolvedValue({ url: 'https://example.com/blob.jpg', pathname: 'face-analysis/test-user/blob.jpg' })
    mockCreate.mockResolvedValue({ id: 'task-1' })
    mockUpdate.mockResolvedValue({ id: 'task-1' })
    mockComplete.mockImplementation(async (input: FaceAnalysisCompletionInput) => ({
      task: { id: input.taskId, status: 'COMPLETED', ...input },
      analysisSource: input.analysisSource,
      quotaConsumed: input.analysisSource === 'ai-assisted',
      quotaSource: input.analysisSource === 'ai-assisted' ? 'free_trial' : null,
      alreadyCompleted: false,
    }))
  })

  it('stages the R2 reference before a failed upload and never creates a task or invokes AI', async () => {
    process.env.CONSUMER_MEDIA_WRITE_PROVIDER = 'r2'
    mockWriteR2.mockRejectedValueOnce(new Error('R2 denied'))
    try {
      await expect(submitFaceAnalysis(user, image())).rejects.toThrow('R2 denied')
      expect(mockStage).toHaveBeenCalledWith([expect.stringMatching(/^r2:face-analysis\//)])
      expect(mockStage.mock.invocationCallOrder[0]).toBeLessThan(mockWriteR2.mock.invocationCallOrder[0])
      expect(mockCommit).not.toHaveBeenCalled()
      expect(mockCreate).not.toHaveBeenCalled()
      expect(mockKie).not.toHaveBeenCalled()
      expect(mockPut).not.toHaveBeenCalled()
    } finally {
      delete process.env.CONSUMER_MEDIA_WRITE_PROVIDER
    }
  })

  it('completes Kie 503 with measured shape and a single provider attempt', async () => {
    mockKie.mockRejectedValue(new Error('Kie provider 503'))
    const result = await submitFaceAnalysis(user, image(), { geometry, reportUnlocked: true })
    expect(result.status).toBe('completed')
    expect(result.analysisSource).toBe('algorithm-only')
    expect(result.basicResult?.faceShape).toBe('diamond')
    expect(result.basicResult?.confidence).toBe(0.86)
    expect(result.basicResult?.analysisSource).toBe('algorithm-only')
    expect(result.fullResult?.analysisSource).toBe('algorithm-only')
    expect(mockKie).toHaveBeenCalledTimes(1)
    expect(mockGrsai).not.toHaveBeenCalled()
    expect(mockCreate).toHaveBeenCalledTimes(1)
    expect(mockComplete).toHaveBeenCalledTimes(1)
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(result.quotaConsumed).toBe(false)
    const data = mockComplete.mock.calls[0][0]
    expect(data.detectedShape).toBe('diamond')
    expect(data.reportUnlocked).toBe(true)
    expect(data.metadata.analysisSource).toBe('algorithm-only')
    expect(logger.warn).toHaveBeenCalledWith(
      'face-analysis-service',
      'AI result unavailable; completed with landmark-only analysis',
      expect.objectContaining({ provider: 'kie', resultStatus: 'algorithm-only', taskId: 'task-1' }),
    )
    expect(logger.info).toHaveBeenCalledWith(
      'face-analysis-service',
      'Face analysis task completed',
      expect.objectContaining({ provider: 'kie', resultStatus: 'algorithm-only', taskId: 'task-1' }),
    )
  })

  it('keeps the existing locked report and full report storage semantics', async () => {
    mockKie.mockRejectedValue(new Error('provider unavailable'))
    const result = await submitFaceAnalysis(user, image(), { geometry, reportUnlocked: false })
    expect(result.status).toBe('completed')
    expect(result.fullResult).toBeUndefined()
    expect(mockComplete.mock.calls[0][0].fullResult.analysisSource).toBe('algorithm-only')
    expect(mockComplete.mock.calls[0][0].reportUnlocked).toBe(false)
  })

  it('fails closed if MediaPipe measurements are missing or unreliable', async () => {
    mockKie.mockRejectedValue(new Error('Kie provider 503'))
    await expect(submitFaceAnalysis(user, image(), {
      geometry: { ...geometry, status: 'unavailable', qualityScore: 0 },
    })).rejects.toThrow('Kie provider 503')
    expect(mockKie).toHaveBeenCalledTimes(1)
    expect(mockUpdate).toHaveBeenCalledTimes(1)
    expect(mockUpdate.mock.calls[0][0].data.status).toBe('FAILED')
    expect(mockUpdate.mock.calls[0][0].where).toEqual({ id: 'task-1', userId: user.id, status: 'PROCESSING' })
    expect(mockComplete).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      'face-analysis-service', 'Analysis failed', expect.any(Error),
      expect.objectContaining({ taskId: 'task-1', provider: 'kie', status: 'FAILED' }),
    )
  })

  it('keeps a successful Kie result AI-assisted', async () => {
    mockKie.mockResolvedValue(JSON.stringify({
      faceShape: 'square', confidence: 0.93,
      summary: 'AI summary', keyFeatures: ['Strong jawline'],
      bestFrames: ['round'], framesToAvoid: ['square'], styleGuide: 'Choose round.',
    }))
    const result = await submitFaceAnalysis(user, image(), { geometry })
    expect(result.analysisSource).toBe('ai-assisted')
    expect(result.basicResult?.faceShape).toBe('square')
    expect(result.basicResult?.analysisSource).toBe('ai-assisted')
    expect(result.quotaConsumed).toBe(true)
    expect(mockComplete.mock.calls[0][0].metadata.analysisSource).toBe('ai-assisted')
    expect(logger.info).toHaveBeenCalledWith(
      'face-analysis-service',
      'Face analysis task completed',
      expect.objectContaining({ provider: 'kie', resultStatus: 'ai-assisted' }),
    )
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('also uses landmark-only fallback for a Grsai failure', async () => {
    mockSelectProvider.mockReturnValue('grsai')
    mockGrsai.mockRejectedValue(new Error('Grsai unavailable'))
    const result = await submitFaceAnalysis(user, image(), { geometry })
    expect(result.basicResult?.analysisSource).toBe('algorithm-only')
    expect(mockGrsai).toHaveBeenCalledTimes(1)
    expect(mockKie).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalledWith(
      'face-analysis-service',
      'AI result unavailable; completed with landmark-only analysis',
      expect.objectContaining({ provider: 'grsai', resultStatus: 'algorithm-only' }),
    )
  })

  it('passes the request deadline and task identity to the one Kie call', async () => {
    mockKie.mockResolvedValue('{"faceShape":"oval","confidence":0.9}')
    const deadlineAt = Date.now() + 250_000
    await submitFaceAnalysis(user, image(), { geometry, deadlineAt })

    expect(mockKie).toHaveBeenCalledTimes(1)
    expect(mockKie).toHaveBeenCalledWith(expect.stringContaining('data:image/jpeg;base64,'),
      expect.any(String), { deadlineAt, taskId: 'task-1', userId: 'test-user' })
  })

  it('acknowledges only the saved processing task before starting the single AI call', async () => {
    mockCreate.mockResolvedValueOnce({
      id: 'task-persisted', status: 'PROCESSING',
      userImageUrl: 'https://example.com/blob.jpg', detectedShape: null, confidence: null,
      basicResult: null, fullResult: null, reportUnlocked: false, errorMessage: null,
      createdAt: new Date('2026-12-01T03:00:00Z'),
    })
    const onTaskCreated = jest.fn()
    mockKie.mockImplementationOnce(async () => {
      expect(mockCreate).toHaveBeenCalledTimes(1)
      expect(onTaskCreated).toHaveBeenCalledTimes(1)
      expect(onTaskCreated).toHaveBeenCalledWith(expect.objectContaining({
        id: 'task-persisted', status: 'processing', progress: 0,
        userImageUrl: '', fullResult: null, reportUnlocked: false,
      }))
      return '{"faceShape":"oval","confidence":0.9}'
    })

    const result = await submitFaceAnalysis(user, image(), { geometry, onTaskCreated })

    expect(result.taskId).toBe('task-persisted')
    expect(result.analysisSource).toBe('ai-assisted')
    expect(onTaskCreated).toHaveBeenCalledTimes(1)
    expect(mockKie).toHaveBeenCalledTimes(1)
  })

  it('retains a safe timeout cause in both fallback logs and stored task metadata', async () => {
    mockKie.mockRejectedValue(new FaceAnalysisError('Kie face analysis response timed out', {
      failureReason: 'response_timeout', errorType: 'TimeoutError', timeoutMs: 240_000,
    }))

    const result = await submitFaceAnalysis(user, image(), { geometry })

    expect(result.analysisSource).toBe('algorithm-only')
    expect(logger.warn).toHaveBeenCalledWith('face-analysis-service',
      'AI result unavailable; completed with landmark-only analysis', expect.objectContaining({
        taskId: 'task-1', failureReason: 'response_timeout', errorType: 'TimeoutError', timeoutMs: 240_000,
        durationMs: expect.any(Number),
      }))
    expect(mockComplete.mock.calls[0][0].metadata.aiFailure).toMatchObject({
      failureReason: 'response_timeout', errorType: 'TimeoutError', timeoutMs: 240_000,
    })
    expect(mockKie).toHaveBeenCalledTimes(1)
  })

  it('distinguishes unusable analysis JSON from a transport failure without exposing raw AI output', async () => {
    mockKie.mockResolvedValue('unexpected private AI response text')

    const result = await submitFaceAnalysis(user, image(), { geometry })

    expect(result.analysisSource).toBe('algorithm-only')
    expect(logger.warn).toHaveBeenCalledWith('face-analysis-service',
      'AI result unavailable; completed with landmark-only analysis', expect.objectContaining({
        failureReason: 'content_parse', errorType: 'SyntaxError',
      }))
    expect(JSON.stringify(jest.mocked(logger.warn).mock.calls)).not.toContain('unexpected private')
    expect(mockKie).toHaveBeenCalledTimes(1)
  })

  it('does not disguise Blob storage failure as an algorithm-only completion', async () => {
    mockPut.mockRejectedValueOnce(new Error('synthetic Blob failure'))

    await expect(submitFaceAnalysis(user, image(), { geometry })).rejects.toThrow('synthetic Blob failure')

    expect(mockCreate).not.toHaveBeenCalled()
    expect(mockKie).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('does not replace an AI success with fallback when result persistence fails', async () => {
    mockKie.mockResolvedValue('{"faceShape":"oval","confidence":0.9}')
    mockComplete.mockRejectedValueOnce(new Error('synthetic database failure'))

    await expect(submitFaceAnalysis(user, image(), { geometry })).rejects.toThrow('synthetic database failure')

    expect(mockKie).toHaveBeenCalledTimes(1)
    expect(logger.warn).not.toHaveBeenCalled()
    expect(mockUpdate.mock.calls[0][0].data.status).toBe('FAILED')
    expect(mockUpdate.mock.calls[0][0].where.status).toBe('PROCESSING')
  })

  it('does not mark a committed report failed when completion logging throws', async () => {
    mockKie.mockResolvedValue('{"faceShape":"oval","confidence":0.9}')
    jest.mocked(logger.info).mockImplementationOnce(() => { throw new Error('synthetic logger failure') })

    const result = await submitFaceAnalysis(user, image(), { geometry })

    expect(result.status).toBe('completed')
    expect(result.quotaConsumed).toBe(true)
    expect(mockComplete).toHaveBeenCalledTimes(1)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('persists the terminal failure for polling even if failure logging throws', async () => {
    mockKie.mockRejectedValue(new Error('synthetic provider failure'))
    jest.mocked(logger.error).mockImplementationOnce(() => { throw new Error('synthetic logger failure') })

    await expect(submitFaceAnalysis(user, image())).rejects.toThrow('synthetic provider failure')

    expect(mockComplete).not.toHaveBeenCalled()
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id, status: 'PROCESSING' },
      data: { status: 'FAILED', errorMessage: 'synthetic provider failure' },
    })
  })
})
