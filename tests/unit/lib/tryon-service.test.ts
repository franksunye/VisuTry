/** @jest-environment node */
const mockWriteR2Source = jest.fn()
const mockTrackConsumerMedia = jest.fn()
const mockCommitConsumerMedia = jest.fn()

jest.mock('@/lib/consumer-r2-media', () => ({
  writeR2Media: (...args: unknown[]) => mockWriteR2Source(...args),
  hasR2Result: jest.fn(),
}))
jest.mock('@/lib/consumer-media-staging', () => ({
  trackConsumerMedia: (...args: unknown[]) => mockTrackConsumerMedia(...args),
  commitConsumerMedia: (...args: unknown[]) => mockCommitConsumerMedia(...args),
}))

import { submitTryOnTask, getTryOnResult } from '@/lib/tryon-service'
import { resolveTryOnPrompt } from '@/lib/try-on-prompt-registry'
import { prisma } from '@/lib/prisma'
import { submitAsyncTask, pollTaskResult } from '@/lib/grsai'
import { submitKieTask, pollKieTask } from '@/lib/kie'
import { head, put } from '@vercel/blob'
// Remove import { TaskStatus } from '@prisma/client' to avoid issues
// Define mock enum
const TaskStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED'
}

// Mock dependencies
jest.mock('@prisma/client', () => ({
  TaskStatus: {
    PENDING: 'PENDING',
    PROCESSING: 'PROCESSING',
    COMPLETED: 'COMPLETED',
    FAILED: 'FAILED'
  },
  TryOnType: {
    GLASSES: 'GLASSES'
  }
}))

jest.mock('@/lib/prisma', () => ({
  prisma: {
    tryOnTask: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}))

jest.mock('@vercel/blob', () => ({
  head: jest.fn(),
  put: jest.fn(),
}))

jest.mock('@/lib/grsai', () => ({
  submitAsyncTask: jest.fn(),
  pollTaskResult: jest.fn(),
}))

jest.mock('@/lib/kie', () => ({
  submitKieTask: jest.fn(),
  pollKieTask: jest.fn(),
}))

jest.mock('@/lib/gemini', () => ({
  generateTryOnImage: jest.fn(),
}))

jest.mock('@/lib/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}))

// Mock File object if not available in environment (Jest JSDOM usually has it, but just in case)
if (typeof File === 'undefined') {
  global.File = class {
    name: string
    type: string
    constructor(bits: any[], name: string, options: any) {
      this.name = name
      this.type = options?.type || ''
    }
    arrayBuffer() {
      return Promise.resolve(new ArrayBuffer(8))
    }
  } as any
}

describe('TryOnService', () => {
  const mockUser = {
    id: 'user-1',
    isPremium: false,
    premiumExpiresAt: null,
  }

  const mockFile = {
    name: 'test.jpg',
    type: 'image/jpeg',
    arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8))
  } as unknown as File

  beforeEach(() => {
    jest.clearAllMocks()
    delete process.env.AI_PROVIDER
    delete process.env.KIE_TRYON_FALLBACK_MODE
    delete process.env.KIE_API_KEY
    delete process.env.KIE_MEDIA_EXPORT_APPROVED
    delete process.env.TRY_ON_BLOB_ACCESS_MODE
    delete process.env.TRY_ON_BLOB_STORE_ID
    ;(prisma.tryOnTask.findUnique as jest.Mock).mockReset()
    ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })
    ;(put as jest.Mock).mockImplementation((path: string) => ({
      url: `http://blob/${path}`,
    }))
  })

  describe('submitTryOnTask', () => {
    it('tracks both R2 source uploads before a partial failure and leaves task creation and provider dispatch untouched', async () => {
      process.env.CONSUMER_MEDIA_WRITE_PROVIDER = 'r2'
      mockWriteR2Source.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Synthetic storage denial'))
      try {
        const user = { id: 'test-r2-user', isPremium: false } as Parameters<typeof submitTryOnTask>[0]
        const photo = new File(['fixture photo'], 'photo.png', { type: 'image/png' })
        const item = new File(['fixture item'], 'item.png', { type: 'image/png' })
        await expect(submitTryOnTask(user, photo, item, 'GLASSES')).rejects.toThrow('Failed to upload images')
        expect(mockTrackConsumerMedia).toHaveBeenCalledWith([
          expect.stringMatching(/^r2:tryon\/user\//),
          expect.stringMatching(/^r2:tryon\/item\//),
        ])
        expect(mockTrackConsumerMedia.mock.invocationCallOrder[0]).toBeLessThan(mockWriteR2Source.mock.invocationCallOrder[0])
        expect(mockCommitConsumerMedia).not.toHaveBeenCalled()
        expect(prisma.tryOnTask.create).not.toHaveBeenCalled()
        expect(submitAsyncTask).not.toHaveBeenCalled()
        expect(submitKieTask).not.toHaveBeenCalled()
      } finally {
        delete process.env.CONSUMER_MEDIA_WRITE_PROVIDER
      }
    })

    it('rejects Kie cutover without a secret before writing source blobs or creating tasks', async () => {
      process.env.AI_PROVIDER = 'kie'
      await expect(submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES'))
        .rejects.toThrow('requires KIE_API_KEY')
      expect(put).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.create).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
      expect(submitKieTask).not.toHaveBeenCalled()
    })

    it('keeps GrsAi primary when Kie is not enabled, even if its secret is configured', async () => {
      process.env.KIE_API_KEY = 'synthetic-secret'
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'off-primary', status: TaskStatus.PENDING, metadata: {},
      })
      ;(submitAsyncTask as jest.Mock).mockResolvedValue('grsai-accepted')
      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')
      expect(result.serviceType).toBe('grsai')
      expect(submitAsyncTask).toHaveBeenCalledTimes(1)
      expect(submitKieTask).not.toHaveBeenCalled()
    })

    it('routes new Consumer tasks using the existing public Blob policy without extra media env gates', async () => {
      process.env.KIE_API_KEY = 'synthetic-secret'
      process.env.AI_PROVIDER = 'kie'
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'public'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'manual-kie', status: TaskStatus.PENDING, metadata: { serviceType: 'kie' },
      })
      ;(submitKieTask as jest.Mock).mockResolvedValue('kie-external')
      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')
      expect(result).toMatchObject({ taskId: 'manual-kie', serviceType: 'kie', status: 'submitted' })
      expect(submitKieTask).toHaveBeenCalledWith(
        expect.stringContaining('data:image/jpeg;base64,'),
        expect.stringContaining('data:image/jpeg;base64,'),
        expect.any(String), 'tryon-v1', expect.any(Number),
      )
      expect(submitAsyncTask).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.update).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ metadata: expect.objectContaining({
          serviceType: 'kie', dispatchOutcome: 'ACCEPTED', externalTaskId: 'kie-external',
        }) }),
      }))
    })

    it('records the selected V3 prompt and dispatches it to Kie once', async () => {
      const previous = process.env.TRY_ON_PROMPT_VERSION
      process.env.TRY_ON_PROMPT_VERSION = 'tryon-v3'
      process.env.AI_PROVIDER = 'kie'
      process.env.KIE_API_KEY = 'synthetic-secret'
      try {
        const prompt = resolveTryOnPrompt('GLASSES', undefined, 'tryon-v3')
        ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValueOnce({
          id: 'v3-kie', status: TaskStatus.PENDING, metadata: {},
        })
        ;(submitKieTask as jest.Mock).mockResolvedValueOnce('v3-external')
        await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')
        expect(prisma.tryOnTask.create).toHaveBeenCalledWith({
          data: expect.objectContaining({ metadata: expect.objectContaining({
            promptVersion: 'tryon-v3', promptSource: 'registry',
            effectivePrompt: prompt.detailedInstructions, renderedPrompt: prompt.renderedPrompt,
          }) }),
        })
        expect(submitKieTask).toHaveBeenCalledTimes(1)
        expect(submitKieTask).toHaveBeenCalledWith(
          expect.any(String), expect.any(String), prompt.detailedInstructions, 'tryon-v3', expect.any(Number),
        )
        expect(submitAsyncTask).not.toHaveBeenCalled()
      } finally {
        if (previous === undefined) delete process.env.TRY_ON_PROMPT_VERSION
        else process.env.TRY_ON_PROMPT_VERSION = previous
      }
    })

    it('routes async-only Consumer batches to Kie when selected', async () => {
      process.env.KIE_API_KEY = 'synthetic-secret'
      process.env.AI_PROVIDER = 'kie'
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'batch-kie', status: TaskStatus.PENDING, metadata: {},
      })
      ;(submitKieTask as jest.Mock).mockResolvedValue('kie-batch-task')
      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES', undefined, {
        requireAsyncProvider: true,
      })
      expect(result).toMatchObject({ taskId: 'batch-kie', serviceType: 'kie', isAsync: true })
      expect(submitKieTask).toHaveBeenCalledTimes(1)
      expect(submitAsyncTask).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ metadata: expect.objectContaining({ serviceType: 'kie', isAsync: true }) }),
      })
    })

    it('does not cross-submit to Kie after a definitive Grsai rejection, even with the old auto flag', async () => {
      process.env.KIE_API_KEY = 'synthetic-secret'
      process.env.KIE_TRYON_FALLBACK_MODE = 'auto-definitive'
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'definitive', status: TaskStatus.PENDING, metadata: {},
      })
      const error = Object.assign(new Error('GrsAi rejected'), {
        name: 'GrsAiDefinitiveRejectionError', providerCode: 429,
      })
      ;(submitAsyncTask as jest.Mock).mockRejectedValue(error)
      ;(submitKieTask as jest.Mock).mockResolvedValue('kie-accepted')
      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')
      expect(result).toMatchObject({ taskId: 'definitive', serviceType: 'grsai' })
      expect(submitAsyncTask).toHaveBeenCalledTimes(1)
      expect(submitKieTask).not.toHaveBeenCalled()
    })

    it('never switches providers after ambiguous GrsAi timeout, even in automatic mode', async () => {
      process.env.KIE_API_KEY = 'synthetic-secret'
      process.env.KIE_TRYON_FALLBACK_MODE = 'auto-definitive'
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'uncertain', status: TaskStatus.PENDING, metadata: {},
      })
      ;(submitAsyncTask as jest.Mock).mockRejectedValue(new Error('timed out'))
      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')
      expect(result).toMatchObject({ serviceType: 'grsai', status: 'submitted' })
      expect(submitKieTask).not.toHaveBeenCalled()
    })

    it('leaves Kie outcome UNKNOWN on lost createTask response without a second POST', async () => {
      process.env.KIE_API_KEY = 'synthetic-secret'
      process.env.AI_PROVIDER = 'kie'
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'kie-lost', status: TaskStatus.PENDING, metadata: { serviceType: 'kie' },
      })
      ;(submitKieTask as jest.Mock).mockRejectedValue(new Error('Kie admission unknown'))
      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')
      expect(result).toMatchObject({ taskId: 'kie-lost', status: 'submitted' })
      expect(submitKieTask).toHaveBeenCalledTimes(1)
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('marks a known pre-create Kie upload rejection FAILED without charging or another submit', async () => {
      process.env.KIE_API_KEY = 'synthetic-secret'
      process.env.AI_PROVIDER = 'kie'
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'kie-upload-reject', status: TaskStatus.PENDING, metadata: { serviceType: 'kie' },
      })
      const uploadError = Object.assign(new Error('Kie reference upload rejected'), {
        name: 'KieProviderError', stage: 'upload', acceptance: 'not-sent',
      })
      ;(submitKieTask as jest.Mock).mockRejectedValue(uploadError)
      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')
      expect(result).toMatchObject({ taskId: 'kie-upload-reject', status: 'failed' })
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          status: TaskStatus.FAILED,
          metadata: expect.objectContaining({ dispatchOutcome: 'NOT_SENT' }),
        }),
      }))
      expect(submitKieTask).toHaveBeenCalledTimes(1)
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('reuses an existing client submission before uploading or dispatching again', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'existing-task',
        status: TaskStatus.PROCESSING,
        resultImageUrl: null,
        errorMessage: null,
        metadata: { serviceType: 'grsai', isAsync: true },
      })

      const result = await submitTryOnTask(
        mockUser as any,
        mockFile,
        mockFile,
        'GLASSES',
        undefined,
        { clientSubmissionId: 'submission-1', enforceIdempotency: true },
      )

      expect(result).toMatchObject({ taskId: 'existing-task', status: 'submitted' })
      expect(put).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.create).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('recovers a concurrent unique-constraint race without dispatching twice', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'winning-task',
          status: TaskStatus.PENDING,
          resultImageUrl: null,
          errorMessage: null,
          metadata: { serviceType: 'grsai', isAsync: true },
        })
      ;(prisma.tryOnTask.create as jest.Mock).mockRejectedValue({ code: 'P2002' })

      const result = await submitTryOnTask(
        mockUser as any,
        mockFile,
        mockFile,
        'GLASSES',
        undefined,
        { clientSubmissionId: 'submission-race', enforceIdempotency: true },
      )

      expect(result).toMatchObject({ taskId: 'winning-task', status: 'submitted' })
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('reuses an ordinary Consumer replay key without a caller opt-in', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'ordinary-existing-task',
        status: TaskStatus.PROCESSING,
        resultImageUrl: null,
        errorMessage: null,
        metadata: { serviceType: 'grsai', isAsync: true },
      })

      const result = await submitTryOnTask(
        mockUser as any,
        mockFile,
        mockFile,
        'GLASSES',
        undefined,
        { clientSubmissionId: 'ordinary-key' },
      )

      expect(result.taskId).toBe('ordinary-existing-task')
      expect(prisma.tryOnTask.create).not.toHaveBeenCalled()
      expect(put).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('rejects reuse of a Consumer submission key for a different Try-On type', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'existing-different-type',
        type: 'SUNGLASSES',
        status: TaskStatus.PROCESSING,
        metadata: { serviceType: 'grsai' },
      })

      await expect(submitTryOnTask(
        mockUser as any,
        mockFile,
        mockFile,
        'GLASSES',
        undefined,
        { clientSubmissionId: 'reused-key' },
      )).rejects.toThrow('Submission ID belongs to a different Try-On type')
      expect(submitAsyncTask).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.create).not.toHaveBeenCalled()
    })

    it('recovers an ordinary Consumer P2002 replay race without a caller opt-in', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'ordinary-winner-task',
          status: TaskStatus.PENDING,
          metadata: { serviceType: 'grsai', isAsync: true },
        })
      ;(prisma.tryOnTask.create as jest.Mock).mockRejectedValue({ code: 'P2002' })

      const result = await submitTryOnTask(
        mockUser as any,
        mockFile,
        mockFile,
        'GLASSES',
        undefined,
        { clientSubmissionId: 'ordinary-race' },
      )

      expect(result.taskId).toBe('ordinary-winner-task')
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('durably marks an ambiguous initial GrsAi POST as UNKNOWN, not FAILED', async () => {
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'initial-unknown',
        status: TaskStatus.PENDING,
        metadata: { serviceType: 'grsai' },
      })
      ;(submitAsyncTask as jest.Mock).mockRejectedValue(new Error('GrsAi submission timed out after 25000ms'))

      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')

      expect(result).toMatchObject({ taskId: 'initial-unknown', status: 'submitted' })
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'initial-unknown',
          origin: 'CONSUMER',
          status: TaskStatus.PENDING,
          dispatchVersion: 0,
        },
        data: expect.objectContaining({
          status: TaskStatus.PROCESSING,
          metadata: expect.objectContaining({ dispatchOutcome: 'UNKNOWN' }),
        }),
      })
      expect(prisma.tryOnTask.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: TaskStatus.FAILED }) }),
      )
      expect(submitAsyncTask).toHaveBeenCalledTimes(1)
    })

    it('never sends an initial POST after a concurrent stale-task reconciliation won', async () => {
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'lost-initial-claim',
        status: TaskStatus.PENDING,
        metadata: { serviceType: 'grsai' },
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 0 })

      await expect(submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES'))
        .rejects.toThrow('Consumer initial dispatch claim no longer available')
      expect(submitAsyncTask).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.update).not.toHaveBeenCalled()
    })

    it('persists an accepted GrsAi ID before submission telemetry', async () => {
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'initial-accepted',
        status: TaskStatus.PENDING,
        metadata: { serviceType: 'grsai' },
      })
      ;(submitAsyncTask as jest.Mock).mockResolvedValue('accepted-external-id')

      const result = await submitTryOnTask(mockUser as any, mockFile, mockFile, 'GLASSES')

      expect(result.status).toBe('submitted')
      expect(prisma.tryOnTask.update).toHaveBeenCalledWith({
        where: { id: 'initial-accepted' },
        data: expect.objectContaining({
          status: TaskStatus.PROCESSING,
          metadata: expect.objectContaining({
            dispatchOutcome: 'ACCEPTED',
            externalTaskId: 'accepted-external-id',
          }),
        }),
      })
    })

    it('should use GrsAi for free users and keep user/item URLs distinct', async () => {
      ;(submitAsyncTask as jest.Mock).mockResolvedValue('grsai-task-id')
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'task-1',
        status: TaskStatus.PENDING,
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await submitTryOnTask(
        mockUser as any,
        mockFile,
        mockFile,
        'GLASSES'
      )

      expect(submitAsyncTask).toHaveBeenCalledWith(
        expect.stringContaining('data:image/jpeg;base64,'),
        expect.stringContaining('data:image/jpeg;base64,'),
        expect.any(String),
        'tryon-v1',
        expect.objectContaining({
          taskId: 'task-1',
          clientSubmissionId: undefined,
          origin: 'CONSUMER',
        }),
      )
      expect(prisma.tryOnTask.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          origin: 'CONSUMER',
          retentionStatus: 'ACTIVE',
          expiresAt: expect.any(Date),
          userImageUrl: expect.stringContaining('tryon/user/user-1/'),
          itemImageUrl: expect.stringContaining('tryon/item/user-1/'),
          metadata: expect.objectContaining({
            promptVersion: 'tryon-v1',
            promptSource: 'registry',
            renderedPrompt: expect.stringContaining('SCENE SETUP:'),
            inputDiagnostics: expect.objectContaining({
              userFile: expect.objectContaining({
                name: 'test.jpg',
                type: 'image/jpeg',
              }),
              itemFile: expect.objectContaining({
                name: 'test.jpg',
                type: 'image/jpeg',
              }),
              sameContentSha256: undefined,
              hashEnabled: false,
            }),
            uploadDiagnostics: expect.objectContaining({
              userImageUrl: expect.stringContaining('tryon/user/user-1/'),
              itemImageUrl: expect.stringContaining('tryon/item/user-1/'),
              identicalUploadUrls: false,
            }),
          }),
        }),
      })
      expect(result.serviceType).toBe('grsai')
      expect(result.isAsync).toBe(true)
      expect(result.status).toBe('submitted')
    })

    it('should use Gemini for premium users and upload result to blob', async () => {
      const premiumUser = { ...mockUser, isPremium: true, premiumExpiresAt: new Date(Date.now() + 10000) }
      const mockGenerate = require('@/lib/gemini').generateTryOnImage
      
      mockGenerate.mockResolvedValue({
        success: true,
        imageUrl: 'data:image/png;base64,fake',
        metadata: { text: 'some text' }
      })

      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'task-gemini',
        userId: 'user-1',
        metadata: {}
      })

      // Mock fetch for blob upload
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        blob: jest.fn().mockResolvedValue(new Blob(['fake'], { type: 'image/png' }))
      })

      const result = await submitTryOnTask(
        premiumUser as any,
        mockFile,
        mockFile,
        'GLASSES'
      )

      expect(result.serviceType).toBe('gemini')
      expect(result.isAsync).toBe(false)
      expect(result.status).toBe('completed')
      
      // Verify Blob upload for result
      expect(put).toHaveBeenCalledWith(
        expect.stringContaining('tryon/result/user-1/task-gemini.png'),
        expect.any(File),
        expect.objectContaining({ access: 'public' })
      )

      // Verify DB update
      expect(prisma.tryOnTask.update).toHaveBeenCalledWith({
        where: { id: 'task-gemini' },
        data: expect.objectContaining({
            status: TaskStatus.COMPLETED,
            resultImageUrl: expect.stringContaining('tryon/result/user-1/task-gemini.png'),
            metadata: expect.objectContaining({
                originalResultUrl: 'data:image/png;base64,fake'
            })
        })
      })
    })

    it('uses the configured Grsai async provider for premium batch workflows', async () => {
      const premiumUser = { ...mockUser, isPremium: true, premiumExpiresAt: new Date(Date.now() + 10000) }
      const mockGenerate = require('@/lib/gemini').generateTryOnImage

      ;(submitAsyncTask as jest.Mock).mockResolvedValue('grsai-forced-task-id')
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'task-forced-grsai',
        status: TaskStatus.PENDING,
        metadata: {},
      })
      ;(prisma.tryOnTask.update as jest.Mock).mockResolvedValue({})

      const result = await submitTryOnTask(
        premiumUser as any,
        mockFile,
        mockFile,
        'GLASSES',
        'batch prompt',
        {
          requireAsyncProvider: true,
          metadata: {
            source: 'face-analysis-top-picks',
            framePresetId: 'rectangle-classic',
          },
        }
      )

      expect(mockGenerate).not.toHaveBeenCalled()
      expect(submitAsyncTask).toHaveBeenCalled()
      expect(prisma.tryOnTask.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            serviceType: 'grsai',
            isAsync: true,
            source: 'face-analysis-top-picks',
            framePresetId: 'rectangle-classic',
          }),
        }),
      })
      expect(result.serviceType).toBe('grsai')
      expect(result.isAsync).toBe(true)
      expect(result.status).toBe('submitted')
    })

    it('uses the configured Kie async provider for premium batch workflows', async () => {
      process.env.AI_PROVIDER = 'kie'
      process.env.KIE_API_KEY = 'synthetic-secret'
      const premiumUser = { ...mockUser, isPremium: true, premiumExpiresAt: new Date(Date.now() + 10000) }
      const mockGenerate = require('@/lib/gemini').generateTryOnImage
      ;(submitKieTask as jest.Mock).mockResolvedValue('kie-premium-batch')
      ;(prisma.tryOnTask.create as jest.Mock).mockResolvedValue({
        id: 'premium-batch', status: TaskStatus.PENDING, metadata: {},
      })
      const result = await submitTryOnTask(
        premiumUser as any, mockFile, mockFile, 'GLASSES', 'batch prompt',
        { requireAsyncProvider: true, metadata: { source: 'frame-compare' } },
      )
      expect(result).toMatchObject({ taskId: 'premium-batch', serviceType: 'kie', isAsync: true })
      expect(mockGenerate).not.toHaveBeenCalled()
      expect(submitKieTask).toHaveBeenCalledTimes(1)
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })
  })

  describe('getTryOnResult', () => {
    it('polls an existing Kie task instead of dispatching another provider request', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'kie-processing', origin: 'CONSUMER', userId: 'user-1',
        status: TaskStatus.PROCESSING, dispatchVersion: 0,
        metadata: { serviceType: 'kie', externalTaskId: 'kie-accepted', dispatchOutcome: 'ACCEPTED' },
      })
      ;(pollKieTask as jest.Mock).mockResolvedValue({ status: 'processing', progress: 30 })
      const result = await getTryOnResult('kie-processing')
      expect(result).toMatchObject({ status: TaskStatus.PROCESSING, progress: 30 })
      expect(pollKieTask).toHaveBeenCalledWith('kie-accepted')
      expect(pollTaskResult).not.toHaveBeenCalled()
      expect(submitKieTask).not.toHaveBeenCalled()
    })

    it.each([
      ['image/jpeg', 'jpg'],
      ['image/png', 'png'],
      ['image/webp', 'webp'],
    ])('persists a Kie %s image privately with the matching %s extension', async (mime, extension) => {
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'kie-success', origin: 'CONSUMER', userId: 'user-1',
        status: TaskStatus.PROCESSING, dispatchVersion: 0,
        metadata: { serviceType: 'kie', externalTaskId: 'kie-result', dispatchOutcome: 'ACCEPTED' },
      })
      ;(pollKieTask as jest.Mock).mockResolvedValue({
        status: 'succeeded',
        imageUrl: 'https://tempfile.redpandaai.co/output/photo.jpg',
        progress: 100,
      })
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        headers: { get: jest.fn((key: string) => key === 'content-type' ? mime : null) },
        body: { getReader: jest.fn().mockReturnValue({
          read: jest.fn().mockResolvedValueOnce({ done: false, value: Buffer.from('synthetic-jpeg') })
            .mockResolvedValueOnce({ done: true }),
          releaseLock: jest.fn(),
        }) },
      })
      const result = await getTryOnResult('kie-success')
      expect(result).toMatchObject({ status: TaskStatus.COMPLETED, isNewCompletion: true })
      expect(global.fetch).toHaveBeenCalledWith(
        'https://tempfile.redpandaai.co/output/photo.jpg',
        { redirect: 'error', cache: 'no-store', signal: expect.any(AbortSignal) },
      )
      expect(put).toHaveBeenCalledWith(
        expect.stringContaining(`tryon/result/user-1/kie-success.${extension}`),
        expect.any(File),
        { access: 'private', storeId: 'synthetic-store' },
      )
      expect(submitKieTask).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('refuses oversized Kie output during streaming even without Content-Length', async () => {
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'synthetic-store'
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'kie-oversize', origin: 'CONSUMER', userId: 'user-1',
        status: TaskStatus.PROCESSING, dispatchVersion: 0,
        metadata: { serviceType: 'kie', externalTaskId: 'kie-oversize-id', dispatchOutcome: 'ACCEPTED' },
      })
      ;(pollKieTask as jest.Mock).mockResolvedValue({
        status: 'succeeded', imageUrl: 'https://tempfile.redpandaai.co/too-large.jpg', progress: 100,
      })
      const cancel = jest.fn().mockResolvedValue(undefined)
      const half = Buffer.alloc(8 * 1024 * 1024, 1)
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        headers: { get: jest.fn((key: string) => key === 'content-type' ? 'image/jpeg' : null) },
        body: { getReader: jest.fn().mockReturnValue({
          read: jest.fn().mockResolvedValueOnce({ done: false, value: half })
            .mockResolvedValueOnce({ done: false, value: half }),
          cancel,
          releaseLock: jest.fn(),
        }) },
      })
      expect(await getTryOnResult('kie-oversize')).toMatchObject({
        status: TaskStatus.PROCESSING, isNewCompletion: false,
      })
      expect(cancel).toHaveBeenCalledTimes(1)
      expect(put).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.updateMany).not.toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ status: TaskStatus.COMPLETED }),
      }))
    })

    it('never retries an explicitly failed accepted Kie task via GrsAi timeout logic', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'kie-failed', origin: 'CONSUMER', userId: 'user-1',
        status: TaskStatus.PROCESSING, dispatchVersion: 0,
        metadata: { serviceType: 'kie', externalTaskId: 'kie-failed-id', dispatchOutcome: 'ACCEPTED' },
      })
      ;(pollKieTask as jest.Mock).mockResolvedValue({ status: 'failed', error: 'Kie task failed (TIMED_OUT)' })
      const result = await getTryOnResult('kie-failed')
      expect(result).toMatchObject({ status: TaskStatus.FAILED })
      expect(submitKieTask).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('fails a stale Consumer PENDING task with no external ID during polling', async () => {
      const createdAt = new Date(Date.now() - 3 * 60 * 1000)
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'stale-consumer-task',
        origin: 'CONSUMER',
        userId: 'user-1',
        status: TaskStatus.PENDING,
        createdAt,
        updatedAt: createdAt,
        metadata: { serviceType: 'grsai', clientSubmissionId: 'submission-1' },
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult('stale-consumer-task')

      expect(result).toEqual({
        status: TaskStatus.FAILED,
        error: expect.stringContaining('Please retry'),
      })
      expect(pollTaskResult).not.toHaveBeenCalled()
    })

    it('should poll GrsAi and return isNewCompletion=true when task completes', async () => {
      const mockTask = {
        id: 'task-1',
        userId: 'user-1',
        status: TaskStatus.PENDING,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'grsai-task-id',
        },
      }

      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(mockTask)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'succeeded',
        imageUrl: 'https://file65.grsai.com/result.jpg',
        metadata: { description: 'Test Description' }
      })
      
      // Mock fetch for image upload
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        headers: { get: (key: string) => key === 'content-type' ? 'image/png' : null },
        body: new Blob(['fake-image']).stream(),
      })
      
      // Mock updateMany to return count: 1
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult('task-1')

      expect(pollTaskResult).toHaveBeenCalledWith('grsai-task-id', expect.objectContaining({
        taskId: 'task-1',
        provider: 'grsai',
      }))
      // Expect upload to be called
      expect(put).toHaveBeenCalledWith(
        expect.stringContaining('tryon/result/user-1/task-1.png'),
        expect.any(File),
        expect.objectContaining({ access: 'public' })
      )
      
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'task-1',
          status: { not: TaskStatus.COMPLETED },
          resultPersistLeaseOwner: expect.any(String),
          resultPersistVersion: 1,
        }),
        data: expect.objectContaining({
          status: TaskStatus.COMPLETED,
          resultImageUrl: 'http://blob/tryon/result/user-1/task-1.png',
          metadata: expect.objectContaining({
             serviceType: 'grsai',
             externalTaskId: 'grsai-task-id',
             description: 'Test Description',
             originalResultUrl: 'https://file65.grsai.com/result.jpg'
          })
        })
      })
      expect(result.status).toBe(TaskStatus.COMPLETED)
      expect(result.isNewCompletion).toBe(true)
    })

    it('should return isNewCompletion=false/undefined if task was already completed', async () => {
       const mockTask = {
        id: 'task-1',
        status: TaskStatus.COMPLETED,
      }
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(mockTask)

      const result = await getTryOnResult('task-1')

      expect(pollTaskResult).not.toHaveBeenCalled()
      expect(result.status).toBe(TaskStatus.COMPLETED)
      expect(result.isNewCompletion).toBeFalsy() 
    })

    it('returns a completed result without polling GrsAi or writing Blob', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'completed-task',
        status: TaskStatus.COMPLETED,
        resultImageUrl: 'https://blob/result.png',
      })

      const result = await getTryOnResult('completed-task')

      expect(result).toMatchObject({
        status: TaskStatus.COMPLETED,
        resultImageUrl: 'https://blob/result.png',
      })
      expect(pollTaskResult).not.toHaveBeenCalled()
      expect(put).not.toHaveBeenCalled()
    })

    it('does not write a second Blob after a repeated poll observes completion', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock)
        .mockResolvedValueOnce({
          id: 'repeat-task',
          userId: 'user-1',
          status: TaskStatus.PROCESSING,
          metadata: { serviceType: 'grsai', externalTaskId: 'repeat-external' },
        })
        .mockResolvedValueOnce({
          status: TaskStatus.PROCESSING,
          resultImageUrl: null,
          metadata: {},
          resultPersistVersion: 0,
          resultPersistLeaseUntil: null,
        })
        .mockResolvedValueOnce({
          id: 'repeat-task',
          status: TaskStatus.COMPLETED,
          resultImageUrl: 'https://blob/repeat.png',
        })
      global.fetch = jest.fn().mockImplementation(async () => new Response('image', { headers: { 'content-type': 'image/png' } }))
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'succeeded',
        imageUrl: 'https://file65.grsai.com/repeat.png',
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      await getTryOnResult('repeat-task')
      const result = await getTryOnResult('repeat-task')

      expect(result).toMatchObject({
        status: TaskStatus.COMPLETED,
        resultImageUrl: 'https://blob/repeat.png',
      })
      expect(pollTaskResult).toHaveBeenCalledTimes(1)
      expect(put).toHaveBeenCalledTimes(1)
    })

    it('lets a stale completion loser observe COMPLETED without moving it back to PROCESSING', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock)
        .mockResolvedValueOnce({
          id: 'race-task',
          userId: 'user-1',
          status: TaskStatus.PROCESSING,
          metadata: { serviceType: 'grsai', externalTaskId: 'race-external' },
        })
        .mockResolvedValueOnce({
          status: TaskStatus.PROCESSING,
          resultImageUrl: null,
          metadata: {},
          resultPersistVersion: 0,
          resultPersistLeaseUntil: null,
        })
        .mockResolvedValueOnce({
          status: TaskStatus.COMPLETED,
          resultImageUrl: 'https://blob/race.png',
        })
      global.fetch = jest.fn().mockImplementation(async () => new Response('image', { headers: { 'content-type': 'image/png' } }))
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'succeeded',
        imageUrl: 'https://file65.grsai.com/race.png',
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock)
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 })

      const result = await getTryOnResult('race-task')

      expect(result).toMatchObject({
        status: TaskStatus.COMPLETED,
        resultImageUrl: 'https://blob/race.png',
        isNewCompletion: false,
      })
      expect(prisma.tryOnTask.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          status: { not: TaskStatus.COMPLETED },
          resultPersistLeaseOwner: expect.any(String),
        }),
      }))
      expect(put).toHaveBeenCalledTimes(1)
    })

    it('reconciles a deterministic Blob already-exists conflict without retrying or duplicating', async () => {
      process.env.TRY_ON_BLOB_ACCESS_MODE = 'private'
      process.env.TRY_ON_BLOB_STORE_ID = 'store_tryon'
      ;(prisma.tryOnTask.findUnique as jest.Mock)
        .mockResolvedValueOnce({
          id: 'duplicate-task',
          userId: 'user-1',
          status: TaskStatus.PROCESSING,
          metadata: { serviceType: 'grsai', externalTaskId: 'duplicate-external' },
        })
        .mockResolvedValueOnce({
          status: TaskStatus.PROCESSING,
          resultImageUrl: null,
          metadata: {},
          resultPersistVersion: 0,
          resultPersistLeaseUntil: null,
        })
      global.fetch = jest.fn().mockImplementation(async () => new Response('image', { headers: { 'content-type': 'image/png' } }))
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'succeeded',
        imageUrl: 'https://file65.grsai.com/duplicate.png',
      })
      const conflict = new Error('This blob already exists, use allowOverwrite: true')
      conflict.name = 'BlobPreconditionFailedError'
      ;(put as jest.Mock).mockRejectedValue(conflict)
      ;(head as jest.Mock).mockResolvedValue({
        url: 'https://blob/existing-deterministic-result.png',
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult('duplicate-task')

      expect(result).toMatchObject({
        status: TaskStatus.COMPLETED,
        resultImageUrl: 'https://blob/existing-deterministic-result.png',
      })
      expect(put).toHaveBeenCalledTimes(1)
      expect(head).toHaveBeenCalledWith(
        'tryon/result/user-1/duplicate-task.png',
        { storeId: 'store_tryon' },
      )
      expect(result.error).toBeUndefined()
    })

    it('should keep task processing when GrsAi polling fails with a transient network error', async () => {
      const mockTask = {
        id: 'task-transient',
        status: TaskStatus.PROCESSING,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'grsai-task-id',
          retryCount: 0,
        },
      }

      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(mockTask)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        progress: 0,
        error: 'Network error',
      })
      ;(prisma.tryOnTask.update as jest.Mock).mockResolvedValue({})

      const result = await getTryOnResult('task-transient')

      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: { id: 'task-transient', status: { not: TaskStatus.COMPLETED } },
        data: expect.objectContaining({
          status: TaskStatus.PROCESSING,
          errorMessage: null,
          metadata: expect.objectContaining({
            externalTaskId: 'grsai-task-id',
            lastExternalStatus: 'failed',
            lastExternalError: 'Network error',
          }),
        }),
      })
      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(result.progress).toBe(0)
    })

    it.each([429, 503])('keeps an accepted task processing after GrsAi poll HTTP %i', async (httpStatus) => {
      const task = {
        id: `task-poll-http-${httpStatus}`,
        status: TaskStatus.PROCESSING,
        metadata: { serviceType: 'grsai', externalTaskId: 'accepted-provider-task', retryCount: 0 },
      }
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(task)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        progress: 0,
        error: `Polling failed: ${httpStatus}`,
      })

      const result = await getTryOnResult(task.id)

      expect(result).toMatchObject({ status: TaskStatus.PROCESSING, progress: 0 })
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: { id: task.id, status: { not: TaskStatus.COMPLETED } },
        data: expect.objectContaining({
          status: TaskStatus.PROCESSING,
          errorMessage: null,
        }),
      })
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('backs off Consumer polling after a transport error without a new generation', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'consumer-poll-backoff',
        origin: 'CONSUMER',
        status: TaskStatus.PROCESSING,
        dispatchVersion: 0,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'accepted-id',
          pollFailureStreak: 2,
          pollFirstTransientAt: new Date().toISOString(),
        },
      })
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        error: 'Polling failed: 503',
      })

      const result = await getTryOnResult('consumer-poll-backoff')

      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(submitAsyncTask).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'consumer-poll-backoff',
          status: { not: TaskStatus.COMPLETED },
          dispatchVersion: 0,
          retentionStatus: 'ACTIVE',
        },
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            pollFailureStreak: 3,
            nextProviderPollAt: expect.any(String),
          }),
        }),
      })
    })

    it('respects an unexpired Consumer poll backoff without querying provider', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'consumer-poll-paused',
        origin: 'CONSUMER',
        status: TaskStatus.PROCESSING,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'accepted-id',
          nextProviderPollAt: new Date(Date.now() + 20_000).toISOString(),
        },
      })

      const result = await getTryOnResult('consumer-poll-paused')

      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(pollTaskResult).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('resets Consumer poll backoff after a successful status query', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'consumer-poll-recovered',
        origin: 'CONSUMER',
        status: TaskStatus.PROCESSING,
        dispatchVersion: 0,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'accepted-id',
          pollFailureStreak: 3,
          pollFirstTransientAt: new Date(Date.now() - 120_000).toISOString(),
        },
      })
      ;(pollTaskResult as jest.Mock).mockResolvedValue({ status: 'processing', progress: 45 })

      const result = await getTryOnResult('consumer-poll-recovered')

      expect(result).toMatchObject({ status: TaskStatus.PROCESSING, progress: 45 })
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'consumer-poll-recovered',
          status: { not: TaskStatus.COMPLETED },
          dispatchVersion: 0,
          retentionStatus: 'ACTIVE',
        },
        data: {
          metadata: expect.objectContaining({
            pollFailureStreak: 0,
            pollFirstTransientAt: null,
            nextProviderPollAt: null,
          }),
        },
      })
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('does not add Consumer polling backoff fields to Store task metadata', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'store-no-consumer-backoff',
        origin: 'STORE_DEMO',
        status: TaskStatus.PROCESSING,
        metadata: { serviceType: 'grsai', externalTaskId: 'store-external-id' },
      })
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        error: 'Polling failed: 503',
      })

      const result = await getTryOnResult('store-no-consumer-backoff')

      expect(result.status).toBe(TaskStatus.PROCESSING)
      const updateArg = (prisma.tryOnTask.updateMany as jest.Mock).mock.calls[0][0]
      expect(updateArg.data.metadata.pollFailureStreak).toBeUndefined()
      expect(updateArg.data.metadata.nextProviderPollAt).toBeUndefined()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('backs off when GrsAi HTTP 200 says processing but has retryable business code', async () => {
      const task = {
        id: 'consumer-processing-business-429',
        origin: 'CONSUMER',
        dispatchVersion: 0,
        status: TaskStatus.PROCESSING,
        metadata: { serviceType: 'grsai', externalTaskId: 'accepted-provider-id', retryCount: 0 },
      }
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(task)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'processing',
        progress: 0,
        diagnostics: { code: 429, message: 'rate limited', rawStatus: 0 },
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult(task.id)

      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(submitAsyncTask).not.toHaveBeenCalled()
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          id: task.id,
          dispatchVersion: 0,
          status: { not: TaskStatus.COMPLETED },
        }),
        data: expect.objectContaining({
          status: TaskStatus.PROCESSING,
          metadata: expect.objectContaining({
            pollFailureStreak: 1,
            nextProviderPollAt: expect.any(String),
            lastExternalStatus: 'failed',
            lastExternalDiagnostics: { code: 429, message: 'rate limited', rawStatus: 0 },
          }),
        }),
      }))
    })

    it('does not apply Consumer-only business-code backoff to Store processing replies', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'store-processing-business-503',
        origin: 'STORE_DEMO',
        status: TaskStatus.PROCESSING,
        metadata: { serviceType: 'grsai', externalTaskId: 'store-task-id' },
      })
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'processing',
        progress: 15,
        diagnostics: { code: 503, rawStatus: 0 },
      })

      const result = await getTryOnResult('store-processing-business-503')

      expect(result).toMatchObject({ status: TaskStatus.PROCESSING, progress: 15 })
      expect(prisma.tryOnTask.updateMany).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('treats a retryable GrsAi business code as a transient poll failure', async () => {
      const task = {
        id: 'task-poll-business-503',
        status: TaskStatus.PROCESSING,
        metadata: { serviceType: 'grsai', externalTaskId: 'accepted-provider-task', retryCount: 0 },
      }
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(task)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        error: 'upstream temporarily unavailable',
        diagnostics: { code: 503 },
      })

      const result = await getTryOnResult(task.id)

      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('should mark task as failed when GrsAi succeeds without image URL', async () => {
      const mockTask = {
        id: 'task-2',
        userId: 'user-1',
        status: TaskStatus.PROCESSING,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'grsai-task-id',
        },
      }

      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(mockTask)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'succeeded',
        progress: 100,
        diagnostics: {
          code: 0,
          message: 'success',
          rawStatus: 'succeeded',
        },
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult('task-2')

      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: { id: 'task-2', status: { not: TaskStatus.COMPLETED } },
        data: expect.objectContaining({
          status: TaskStatus.FAILED,
          errorMessage: 'GrsAi task succeeded without a result image URL',
          metadata: expect.objectContaining({
            serviceType: 'grsai',
            externalTaskId: 'grsai-task-id',
            lastExternalStatus: 'succeeded',
          }),
        }),
      })
      expect(result.status).toBe(TaskStatus.FAILED)
      expect(result.error).toBe('GrsAi task succeeded without a result image URL')
    })

    it.each([undefined, 'tryon-v2', 'tryon-v3'])('pins GrsAi timeout retry to the recorded version (%s)', async (version) => {
      const expectedVersion = version ?? 'tryon-v1'
      const retryPrompt = version ? resolveTryOnPrompt('GLASSES', undefined, version).detailedInstructions : 'retry prompt'
      const mockTask = {
        id: 'task-3',
        userId: 'user-1',
        userImageUrl: 'https://blob.public.blob.vercel-storage.com/user.jpg',
        itemImageUrl: 'https://blob.public.blob.vercel-storage.com/item.jpg',
        type: 'GLASSES',
        status: TaskStatus.PROCESSING,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'grsai-task-id-1',
          retryCount: 0,
          effectivePrompt: retryPrompt,
          promptVersion: version,
        },
      }

      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(mockTask)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        error: 'google gemini timeout...',
        diagnostics: {
          code: 0,
          message: 'success',
          rawStatus: 'failed',
          failureReason: 'error',
        },
      })
      ;(submitAsyncTask as jest.Mock).mockResolvedValue('grsai-task-id-2')
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult('task-3')

      expect(submitAsyncTask).toHaveBeenCalledWith(
        'https://blob.public.blob.vercel-storage.com/user.jpg',
        'https://blob.public.blob.vercel-storage.com/item.jpg',
        retryPrompt,
        expectedVersion,
        expect.objectContaining({
          taskId: 'task-3',
          origin: 'CONSUMER',
        }),
      )
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: { id: 'task-3', status: { not: TaskStatus.COMPLETED } },
        data: expect.objectContaining({
          status: TaskStatus.PROCESSING,
          errorMessage: null,
          metadata: expect.objectContaining({
            externalTaskId: 'grsai-task-id-2',
            previousExternalTaskId: 'grsai-task-id-1',
            retryCount: 1,
            lastRetryReason: 'google gemini timeout...',
            promptVersion: expectedVersion,
          }),
        }),
      })
      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(result.progress).toBe(0)
    })

    it('never polls or resubmits an UNKNOWN Consumer dispatch, including stale PENDING', async () => {
      const oldDate = new Date(Date.now() - 10 * 60 * 1000)
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'unknown-consumer',
        origin: 'CONSUMER',
        status: TaskStatus.PENDING,
        createdAt: oldDate,
        updatedAt: oldDate,
        metadata: {
          serviceType: 'grsai',
          dispatchOutcome: 'UNKNOWN',
          retryCount: 0,
        },
      })

      const result = await getTryOnResult('unknown-consumer')

      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(prisma.tryOnTask.updateMany).not.toHaveBeenCalled()
      expect(pollTaskResult).not.toHaveBeenCalled()
      expect(submitAsyncTask).not.toHaveBeenCalled()
    })

    it('claims a Consumer timeout retry once even with two concurrent pollers', async () => {
      const task = {
        id: 'consumer-race',
        origin: 'CONSUMER',
        userId: 'user-1',
        dispatchVersion: 0,
        userImageUrl: 'https://blob.public.blob.vercel-storage.com/user.jpg',
        itemImageUrl: 'https://blob.public.blob.vercel-storage.com/item.jpg',
        type: 'GLASSES',
        status: TaskStatus.PROCESSING,
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'first-provider-id',
          retryCount: 0,
          effectivePrompt: 'retry prompt',
          dispatchOutcome: 'ACCEPTED',
        },
      }
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(task)
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        error: 'provider timeout after generation',
      })
      ;(submitAsyncTask as jest.Mock).mockResolvedValue('second-provider-id')
      let claimed = false
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockImplementation(async (args: any) => {
        if (args.data?.dispatchVersion?.increment === 1) {
          if (claimed) return { count: 0 }
          claimed = true
        }
        return { count: 1 }
      })

      const results = await Promise.all([
        getTryOnResult('consumer-race'),
        getTryOnResult('consumer-race'),
      ])

      expect(results.map((r) => r.status)).toEqual([TaskStatus.PROCESSING, TaskStatus.PROCESSING])
      expect(submitAsyncTask).toHaveBeenCalledTimes(1)
      const claims = (prisma.tryOnTask.updateMany as jest.Mock).mock.calls
        .map(([args]) => args)
        .filter((args) => args.data?.dispatchVersion?.increment === 1)
      expect(claims).toHaveLength(2)
      expect(claims[0].where).toMatchObject({
        id: 'consumer-race',
        origin: 'CONSUMER',
        dispatchVersion: 0,
        resultPersistLeaseOwner: null,
      })
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          id: 'consumer-race',
          dispatchVersion: 1,
          dispatchLeaseOwner: expect.any(String),
        }),
        data: expect.objectContaining({
          dispatchLeaseOwner: null,
          metadata: expect.objectContaining({
            externalTaskId: 'second-provider-id',
            dispatchOutcome: 'ACCEPTED',
            retryCount: 1,
          }),
        }),
      }))
    })

    it('preserves UNKNOWN after an ambiguous Consumer retry submit timeout', async () => {
      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue({
        id: 'consumer-retry-unknown',
        origin: 'CONSUMER',
        dispatchVersion: 0,
        userId: 'user-1',
        userImageUrl: 'https://blob.public.blob.vercel-storage.com/user.jpg',
        itemImageUrl: 'https://blob.public.blob.vercel-storage.com/item.jpg',
        type: 'GLASSES',
        status: TaskStatus.PROCESSING,
        metadata: { serviceType: 'grsai', externalTaskId: 'old-id', retryCount: 0 },
      })
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'failed',
        error: 'provider timeout',
      })
      ;(submitAsyncTask as jest.Mock).mockRejectedValue(new Error('GrsAi submission timed out'))
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult('consumer-retry-unknown')

      expect(result.status).toBe(TaskStatus.PROCESSING)
      expect(submitAsyncTask).toHaveBeenCalledTimes(1)
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          id: 'consumer-retry-unknown',
          dispatchVersion: 1,
          dispatchLeaseOwner: expect.any(String),
        }),
        data: expect.objectContaining({
          status: TaskStatus.PROCESSING,
          metadata: expect.objectContaining({
            dispatchOutcome: 'UNKNOWN',
            retryCount: 1,
          }),
        }),
      }))
    })

    it('should recover a failed task if it still has an external task ID and GrsAi later succeeds', async () => {
      const mockTask = {
        id: 'task-recover',
        userId: 'user-1',
        status: TaskStatus.FAILED,
        errorMessage: 'Network error',
        metadata: {
          serviceType: 'grsai',
          externalTaskId: 'grsai-task-id-recover',
          retryCount: 0,
        },
      }

      ;(prisma.tryOnTask.findUnique as jest.Mock).mockResolvedValue(mockTask)
      global.fetch = jest.fn().mockImplementation(async () => new Response('image', { headers: { 'content-type': 'image/png' } }))
      ;(pollTaskResult as jest.Mock).mockResolvedValue({
        status: 'succeeded',
        imageUrl: 'https://file65.grsai.com/result-recover.jpg',
      })
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        headers: { get: (key: string) => key === 'content-type' ? 'image/png' : null },
        body: new Blob(['fake-image']).stream(),
      })
      ;(prisma.tryOnTask.updateMany as jest.Mock).mockResolvedValue({ count: 1 })

      const result = await getTryOnResult('task-recover')

      expect(pollTaskResult).toHaveBeenCalledWith('grsai-task-id-recover', expect.objectContaining({
        taskId: 'task-recover',
        provider: 'grsai',
      }))
      expect(prisma.tryOnTask.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'task-recover',
          status: { not: TaskStatus.COMPLETED },
          resultPersistLeaseOwner: expect.any(String),
          resultPersistVersion: 1,
        }),
        data: expect.objectContaining({
          status: TaskStatus.COMPLETED,
          resultImageUrl: 'http://blob/tryon/result/user-1/task-recover.png',
        }),
      })
      expect(result.status).toBe(TaskStatus.COMPLETED)
      expect(result.isNewCompletion).toBe(true)
    })
  })
})
