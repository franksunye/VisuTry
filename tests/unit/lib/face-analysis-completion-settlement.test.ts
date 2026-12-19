/** @jest-environment node */

import { completeFaceAnalysisTask, type FaceAnalysisCompletionInput } from '@/lib/quota'
import { logger } from '@/lib/logger'
import { revalidateTag } from 'next/cache'
import { QUOTA_CONFIG } from '@/config/pricing'

const mockTransaction = jest.fn()
jest.mock('@/lib/prisma', () => ({ prisma: { $transaction: (...args: unknown[]) => mockTransaction(...args) } }))
jest.mock('@/lib/logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }))
jest.mock('next/cache', () => ({ revalidateTag: jest.fn() }))

const input: FaceAnalysisCompletionInput = {
  taskId: 'face-1', userId: 'user-1', analysisSource: 'ai-assisted',
  detectedShape: 'oval', confidence: 0.9,
  basicResult: { faceShape: 'oval', analysisSource: 'ai-assisted' },
  fullResult: { faceShape: 'oval', summary: 'Synthetic AI result', analysisSource: 'ai-assisted' },
  reportUnlocked: true,
  metadata: { provider: 'kie', model: 'synthetic', analysisSource: 'ai-assisted' },
}

type StoredState = {
  task: any
  user: any
}

let committed: StoredState
let revision: number
let conflictsRemaining: number
let failFinalWrite: boolean
let failUserWrite: boolean
let beforeCommit: (() => void) | undefined
let userWriteAttempts: number

function writeConflict() {
  return Object.assign(new Error('synthetic serialization conflict'), { code: 'P2034' })
}

/**
 * An isolated transaction fixture: writes are private until commit, thrown
 * callbacks roll back, and concurrent snapshots conflict at commit. This tests
 * the transaction contract; PostgreSQL remains the real isolation authority.
 */
async function transactionFixture(work: (tx: any) => Promise<unknown>) {
  const baseRevision = revision
  const draft = structuredClone(committed)
  const tx = {
    faceAnalysisTask: {
      updateMany: jest.fn(async ({ where, data }) => {
        if (!draft.task || draft.task.id !== where.id || draft.task.userId !== where.userId || draft.task.status !== where.status) {
          return { count: 0 }
        }
        Object.assign(draft.task, data)
        return { count: 1 }
      }),
      findUnique: jest.fn(async ({ where }) => draft.task?.id === where.id ? structuredClone(draft.task) : null),
      update: jest.fn(async ({ where, data }) => {
        if (failFinalWrite) throw new Error('synthetic final report write failure')
        if (!draft.task || draft.task.id !== where.id) throw new Error('synthetic task missing')
        Object.assign(draft.task, data)
        return structuredClone(draft.task)
      }),
    },
    user: {
      findUnique: jest.fn(async ({ where }) => draft.user?.id === where.id ? structuredClone(draft.user) : null),
      update: jest.fn(async ({ where, data }) => {
        userWriteAttempts += 1
        if (failUserWrite) throw new Error('synthetic quota write failure')
        if (!draft.user || draft.user.id !== where.id) throw new Error('synthetic user missing')
        for (const [field, operation] of Object.entries(data)) {
          draft.user[field] += (operation as { increment: number }).increment
        }
        return structuredClone(draft.user)
      }),
    },
  }

  const result = await work(tx)
  beforeCommit?.()
  if (conflictsRemaining > 0) {
    conflictsRemaining -= 1
    throw writeConflict()
  }
  if (revision !== baseRevision) throw writeConflict()
  committed = draft
  revision += 1
  return result
}

describe('atomic Face Analysis completion and quota settlement', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    revision = 0
    conflictsRemaining = 0
    failFinalWrite = false
    failUserWrite = false
    beforeCommit = undefined
    userWriteAttempts = 0
    committed = {
      task: {
        id: 'face-1', userId: 'user-1', status: 'PROCESSING', metadata: { provider: 'kie' },
        detectedShape: null, confidence: null, basicResult: null, fullResult: null, reportUnlocked: false,
      },
      user: {
        id: 'user-1', isPremium: false, premiumExpiresAt: null, currentSubscriptionType: null,
        premiumUsageCount: 0, creditsPurchased: 3, creditsUsed: 0, freeTrialsUsed: 0,
      },
    }
    mockTransaction.mockImplementation(transactionFixture)
  })

  it.each([
    { source: 'credit', field: 'creditsUsed', overrides: {}, unlocked: true },
    { source: 'free_trial', field: 'freeTrialsUsed', overrides: { creditsPurchased: 0 }, unlocked: false },
    { source: 'subscription', field: 'premiumUsageCount', overrides: {
      isPremium: true, currentSubscriptionType: 'PREMIUM_MONTHLY', premiumExpiresAt: new Date('2099-01-01'),
    }, unlocked: true },
  ])('commits an AI report and one $source unit together', async ({ source, field, overrides, unlocked }) => {
    Object.assign(committed.user, overrides)
    beforeCommit = () => {
      expect(committed.task.status).toBe('PROCESSING')
      expect(committed.task.fullResult).toBeNull()
      expect(committed.user[field]).toBe(0)
    }

    const result = await completeFaceAnalysisTask(input)

    expect(result.quotaConsumed).toBe(true)
    expect(result.quotaSource).toBe(source)
    expect(result.task.status).toBe('COMPLETED')
    expect(result.task.reportUnlocked).toBe(unlocked)
    expect(committed.user[field]).toBe(1)
    expect(committed.task.metadata).toMatchObject({ quotaConsumed: true, quotaSource: source })
    expect(mockTransaction).toHaveBeenCalledTimes(1)
    expect(mockTransaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' })
    expect(revalidateTag).toHaveBeenCalledWith('user-user-1')
  })

  it.each(['credit', 'free_trial', 'subscription'])('stores algorithm-only results without touching the %s balance', async (source) => {
    if (source === 'free_trial') committed.user.creditsPurchased = 0
    if (source === 'subscription') Object.assign(committed.user, { isPremium: true, currentSubscriptionType: 'PREMIUM_MONTHLY' })
    const originalUser = structuredClone(committed.user)

    const result = await completeFaceAnalysisTask({ ...input, analysisSource: 'algorithm-only', reportUnlocked: false })

    expect(result.quotaConsumed).toBe(false)
    expect(result.quotaSource).toBeNull()
    expect(result.task.status).toBe('COMPLETED')
    expect(result.task.reportUnlocked).toBe(false)
    expect(committed.user).toEqual(originalUser)
    expect(userWriteAttempts).toBe(0)
    expect(committed.task.metadata).toMatchObject({ analysisSource: 'algorithm-only', quotaConsumed: false })
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it.each(['report', 'quota'])('rolls back both result visibility and debit if the %s write fails', async (failure) => {
    failFinalWrite = failure === 'report'
    failUserWrite = failure === 'quota'
    const original = structuredClone(committed)

    await expect(completeFaceAnalysisTask(input)).rejects.toThrow('synthetic')

    expect(committed).toEqual(original)
    expect(mockTransaction).toHaveBeenCalledTimes(1)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('rolls back completion when the last quota was consumed during AI execution', async () => {
    committed.user.creditsUsed = committed.user.creditsPurchased
    committed.user.freeTrialsUsed = QUOTA_CONFIG.FREE_TRIAL

    await expect(completeFaceAnalysisTask(input)).rejects.toThrow('No remaining quota')

    expect(committed.task.status).toBe('PROCESSING')
    expect(committed.task.fullResult).toBeNull()
    expect(userWriteAttempts).toBe(0)
  })

  it('returns an existing settled report without charging or replacing it again', async () => {
    const first = await completeFaceAnalysisTask(input)
    const second = await completeFaceAnalysisTask({ ...input, detectedShape: 'diamond', confidence: 0.1 })

    expect(first.alreadyCompleted).toBe(false)
    expect(second.alreadyCompleted).toBe(true)
    expect(second.task.detectedShape).toBe('oval')
    expect(second.quotaConsumed).toBe(true)
    expect(committed.user.creditsUsed).toBe(1)
    expect(userWriteAttempts).toBe(1)
    expect(revalidateTag).toHaveBeenCalledTimes(1)
  })

  it('does not retroactively debit a legacy completed task without settlement metadata', async () => {
    committed.task.status = 'COMPLETED'

    const result = await completeFaceAnalysisTask(input)

    expect(result.alreadyCompleted).toBe(true)
    expect(userWriteAttempts).toBe(0)
    expect(committed.user.creditsUsed).toBe(0)
  })

  it('serializes competing completions of one task into one committed debit', async () => {
    const results = await Promise.all([completeFaceAnalysisTask(input), completeFaceAnalysisTask(input)])

    expect(results.filter(result => result.alreadyCompleted)).toHaveLength(1)
    expect(committed.user.creditsUsed).toBe(1)
    expect(committed.task.status).toBe('COMPLETED')
    expect(mockTransaction).toHaveBeenCalledTimes(3)
    expect(revalidateTag).toHaveBeenCalledTimes(1)
  })

  it('retries only rolled-back P2034 transactions and commits one debit', async () => {
    conflictsRemaining = 2
    beforeCommit = () => {
      expect(committed.user.creditsUsed).toBe(0)
      expect(committed.task.status).toBe('PROCESSING')
    }

    const result = await completeFaceAnalysisTask(input)

    expect(result.quotaConsumed).toBe(true)
    expect(mockTransaction).toHaveBeenCalledTimes(3)
    expect(userWriteAttempts).toBe(3)
    expect(committed.user.creditsUsed).toBe(1)
    expect(revalidateTag).toHaveBeenCalledTimes(1)
  })

  it('stops after three serialization conflicts with no visible result or debit', async () => {
    conflictsRemaining = 3

    await expect(completeFaceAnalysisTask(input)).rejects.toMatchObject({ code: 'P2034' })

    expect(mockTransaction).toHaveBeenCalledTimes(3)
    expect(committed.task.status).toBe('PROCESSING')
    expect(committed.user.creditsUsed).toBe(0)
  })

  it.each(['foreign', 'missing', 'failed'])('refuses a %s task before touching quota', async (kind) => {
    if (kind === 'foreign') committed.task.userId = 'someone-else'
    if (kind === 'missing') committed.task = null
    if (kind === 'failed') committed.task.status = 'FAILED'

    await expect(completeFaceAnalysisTask(input)).rejects.toThrow()

    expect(userWriteAttempts).toBe(0)
    expect(committed.user.creditsUsed).toBe(0)
  })

  it.each(['logging', 'cache'])('keeps the committed report and debit when post-commit %s fails', async (failure) => {
    if (failure === 'logging') jest.mocked(logger.info).mockImplementation(() => { throw new Error('synthetic log failure') })
    if (failure === 'cache') jest.mocked(revalidateTag).mockImplementation(() => { throw new Error('synthetic cache failure') })

    const result = await completeFaceAnalysisTask(input)

    expect(result.task.status).toBe('COMPLETED')
    expect(result.quotaConsumed).toBe(true)
    expect(committed.user.creditsUsed).toBe(1)
    expect(mockTransaction).toHaveBeenCalledTimes(1)
  })
})
