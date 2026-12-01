/**
 * Real PostgreSQL contract for Face Analysis completion + quota settlement.
 * Run after migrate deploy on a disposable local database:
 * APP_ENV=local NODE_ENV=test npx tsx scripts/face-analysis-completion-postgres-contract.ts
 *
 * This imports the actual application helper after local-only guards. It does
 * not import an AI provider, upload a photo, or change the database schema.
 */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import type { FaceAnalysisTask, Prisma, User } from '@prisma/client'
import { assertLocalDatabaseUrl, resolveAppEnvironment } from '@/lib/app-environment'
import type { FaceAnalysisCompletionInput, QuotaSource } from '@/lib/quota'

async function main(): Promise<void> {
  assert.equal(process.env.APP_ENV, 'local', 'Set APP_ENV=local for this disposable PostgreSQL contract')
  assert.equal(resolveAppEnvironment(), 'local', 'The application Prisma client must use the local adapter')
  assert.notEqual(process.env.NODE_ENV, 'production', 'Do not run a test fixture in production mode')
  const databaseUrl = new URL(assertLocalDatabaseUrl(process.env.DATABASE_URL))
  assert.match(databaseUrl.protocol, /^postgres(?:ql)?:$/, 'Use a PostgreSQL connection URL')
  assert.match(databaseUrl.pathname, /(?:^|[_/])(?:local|test|ci|contract)(?:_|$)/i,
    'Use a disposable database whose name contains local, test, ci, or contract')

  // Dynamic imports keep every database client behind the guards above.
  const [{ localPostgresPrisma: db }, { prisma }, { completeFaceAnalysisTask, getNextQuotaSource }, { QUOTA_CONFIG }] = await Promise.all([
    import('./lib/local-postgres-prisma'),
    import('@/lib/prisma'),
    import('@/lib/quota'),
    import('@/config/pricing'),
  ])
  const suffix = `face-completion-${randomUUID()}`
  const userIds: string[] = []
  let scenarios = 0

  async function userFixture(label: string, source: QuotaSource | 'exhausted'): Promise<User> {
    const data: Prisma.UserCreateInput = {
      email: `${suffix}-${label}@example.test`,
      name: 'Disposable Face Analysis PostgreSQL contract',
      freeTrialsUsed: source === 'free_trial' ? 0 : QUOTA_CONFIG.FREE_TRIAL,
      creditsPurchased: source === 'credit' ? 1 : 0,
      creditsUsed: 0,
      isPremium: source === 'subscription',
      premiumUsageCount: 0,
      currentSubscriptionType: source === 'subscription' ? 'PREMIUM_MONTHLY' : null,
      premiumExpiresAt: source === 'subscription' ? new Date(Date.now() + 86_400_000) : null,
    }
    const user = await db.user.create({ data })
    userIds.push(user.id)
    assert.equal(getNextQuotaSource(user), source === 'exhausted' ? null : source)
    return user
  }

  async function taskFixture(user: User): Promise<FaceAnalysisTask> {
    return db.faceAnalysisTask.create({
      data: {
        userId: user.id,
        userImageUrl: 'mock://local-face-analysis-contract/no-photo',
        status: 'PROCESSING',
        metadata: { contract: suffix },
      },
    })
  }

  function completionInput(task: FaceAnalysisTask, source: 'ai-assisted' | 'algorithm-only' = 'ai-assisted', reportUnlocked = true): FaceAnalysisCompletionInput {
    return {
      taskId: task.id,
      userId: task.userId,
      analysisSource: source,
      detectedShape: 'oval',
      confidence: 0.9,
      basicResult: { faceShape: 'oval', analysisSource: source },
      fullResult: { faceShape: 'oval', analysisSource: source, summary: 'Synthetic local contract report' },
      reportUnlocked,
      metadata: { contract: suffix, provider: 'synthetic-no-dispatch' },
    }
  }

  function balances(user: User) {
    return { creditsUsed: user.creditsUsed, freeTrialsUsed: user.freeTrialsUsed, premiumUsageCount: user.premiumUsageCount }
  }

  try {
    // The helper first writes the report in its transaction. Quota rejection
    // must roll that tentative write back in real PostgreSQL.
    const exhausted = await userFixture('quota-rollback', 'exhausted')
    const rejectedTask = await taskFixture(exhausted)
    await assert.rejects(completeFaceAnalysisTask(completionInput(rejectedTask)), /No remaining quota/)
    assert.deepEqual(await db.faceAnalysisTask.findUniqueOrThrow({ where: { id: rejectedTask.id } }), rejectedTask,
      'quota failure must roll back the result, status, metadata, and timestamps')
    assert.deepEqual(await db.user.findUniqueOrThrow({ where: { id: exhausted.id } }), exhausted,
      'quota failure must not change any user counters')
    scenarios += 1

    // Both calls enter the real Serializable helper. One commits the debit;
    // the other retries its rolled-back conflict or observes the existing task.
    const sameTaskUser = await userFixture('same-task', 'credit')
    const sameTask = await taskFixture(sameTaskUser)
    const sameTaskResults = await Promise.all([
      completeFaceAnalysisTask(completionInput(sameTask)),
      completeFaceAnalysisTask({ ...completionInput(sameTask), detectedShape: 'diamond' }),
    ])
    assert.equal(sameTaskResults.filter(result => result.alreadyCompleted).length, 1)
    assert.equal(sameTaskResults.filter(result => !result.alreadyCompleted).length, 1)
    assert.deepEqual(sameTaskResults[0].task, sameTaskResults[1].task, 'both callers receive the same immutable report')
    assert.equal((await db.user.findUniqueOrThrow({ where: { id: sameTaskUser.id } })).creditsUsed, 1)
    const sameTaskReplay = await completeFaceAnalysisTask(completionInput(sameTask))
    assert.equal(sameTaskReplay.alreadyCompleted, true)
    assert.equal((await db.user.findUniqueOrThrow({ where: { id: sameTaskUser.id } })).creditsUsed, 1)
    scenarios += 1

    // Two independently admitted tasks share one last credit. Exactly one
    // completed report may become visible; the loser keeps its original row.
    const lastCreditUser = await userFixture('last-credit', 'credit')
    const competingTasks = await Promise.all([taskFixture(lastCreditUser), taskFixture(lastCreditUser)])
    const competingResults = await Promise.allSettled(competingTasks.map(task => completeFaceAnalysisTask(completionInput(task))))
    assert.equal(competingResults.filter(result => result.status === 'fulfilled').length, 1)
    assert.equal(competingResults.filter(result => result.status === 'rejected').length, 1)
    const settledUser = await db.user.findUniqueOrThrow({ where: { id: lastCreditUser.id } })
    assert.deepEqual(balances(settledUser), { ...balances(lastCreditUser), creditsUsed: 1 })
    for (const [index, result] of competingResults.entries()) {
      const original = competingTasks[index]
      const saved = await db.faceAnalysisTask.findUniqueOrThrow({ where: { id: original.id } })
      if (result.status === 'fulfilled') {
        assert.equal(saved.status, 'COMPLETED')
        assert.ok(saved.fullResult)
        assert.equal((saved.metadata as { quotaConsumed: boolean }).quotaConsumed, true)
      } else {
        assert.match(result.reason instanceof Error ? result.reason.message : String(result.reason), /No remaining quota/)
        assert.deepEqual(saved, original, 'the losing completion must not publish a report or settlement marker')
      }
    }
    scenarios += 1

    for (const source of ['free_trial', 'credit', 'subscription'] as const) {
      const fallbackUser = await userFixture(`fallback-${source}`, source)
      const fallbackTask = await taskFixture(fallbackUser)
      const unlocked = source !== 'free_trial'
      const fallback = await completeFaceAnalysisTask(completionInput(fallbackTask, 'algorithm-only', unlocked))
      assert.equal(fallback.task.status, 'COMPLETED')
      assert.equal(fallback.analysisSource, 'algorithm-only')
      assert.equal(fallback.quotaConsumed, false)
      assert.equal(fallback.quotaSource, null)
      assert.equal(fallback.task.reportUnlocked, unlocked)
      assert.deepEqual(await db.user.findUniqueOrThrow({ where: { id: fallbackUser.id } }), fallbackUser,
        `${source} fallback must leave every user field and quota counter unchanged`)
      assert.deepEqual(await db.faceAnalysisTask.findUniqueOrThrow({ where: { id: fallbackTask.id } }), fallback.task)
      scenarios += 1

      const aiUser = await userFixture(`success-${source}`, source)
      const aiTask = await taskFixture(aiUser)
      const aiResult = await completeFaceAnalysisTask(completionInput(aiTask))
      assert.equal(aiResult.task.status, 'COMPLETED')
      assert.equal(aiResult.quotaConsumed, true)
      assert.equal(aiResult.quotaSource, source)
      assert.equal(aiResult.task.reportUnlocked, source !== 'free_trial')
      const counter = source === 'credit' ? 'creditsUsed' : source === 'free_trial' ? 'freeTrialsUsed' : 'premiumUsageCount'
      assert.deepEqual(balances(await db.user.findUniqueOrThrow({ where: { id: aiUser.id } })), {
        ...balances(aiUser), [counter]: aiUser[counter] + 1,
      }, `${source} AI success must commit exactly one debit with the result`)
      scenarios += 1
    }

    console.log(JSON.stringify({
      result: 'PASS', realPostgres: true, scenarios,
      quotaFailureRollsBackReport: true, concurrentSameTaskSingleDebit: true,
      competingLastCreditSingleWinner: true, allFallbackBucketsFree: true,
      allAiBucketsSettleAtomically: true, externalAiCalls: 0,
    }))
  } finally {
    try {
      // Delete only IDs created by this invocation; never touch existing users.
      await db.faceAnalysisTask.deleteMany({ where: { userId: { in: userIds } } })
      await db.user.deleteMany({ where: { id: { in: userIds } } })
      assert.equal(await db.user.count({ where: { id: { in: userIds } } }), 0)
    } finally {
      await Promise.all([prisma.$disconnect(), db.$disconnect()])
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
