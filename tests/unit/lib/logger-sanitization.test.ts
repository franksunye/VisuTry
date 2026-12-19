import {
  AXIOM_SERIALIZED_KEY_ALLOWLIST,
  logger,
  normalizeLogData,
  serializeAxiomRecord,
} from '@/lib/logger'
import { VISUTRY_PRO_FIELDS } from '../../fixtures/axiom-visutry-pro-fields'
import { compactGenerationLifecycleLogContext } from '@/lib/generation/log-context'

function collectSerializedKeys(value: unknown, prefix = ''): string[] {
  if (value === undefined) return []
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : []
  }

  return Object.entries(value).flatMap(([key, nestedValue]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return collectSerializedKeys(nestedValue, path)
  })
}

describe('normalizeLogData', () => {
  it('keeps the bounded analytics contract and drops dynamic fields', () => {
    expect(normalizeLogData({
      event_name: 'recommendation_viewed',
      consumer_funnel_id: 'funnel-1',
      traffic_class: 'production_candidate',
      source_class: 'organic_search',
      acquisition_source: 'google',
      success: true,
      arbitraryProviderField: 'must not become an Axiom column',
      providerResponse: { choices: [{ message: { content: 'raw response' } }] },
    })).toEqual({
      event_name: 'recommendation_viewed',
      consumer_funnel_id: 'funnel-1',
      traffic_class: 'production_candidate',
      source_class: 'organic_search',
      acquisition_source: 'google',
      success: true,
    })
  })

  it('keeps only approved fields inside known diagnostic families', () => {
    expect(normalizeLogData({
      diagnostics: {
        code: 'UPSTREAM_TIMEOUT',
        failureReason: 'timeout',
        rawProviderPayload: { secret: 'drop me' },
      },
      metadata: {
        providerId: 'task-1',
        unexpected: 'drop me',
      },
    })).toEqual({
      diagnostics: {
        code: 'UPSTREAM_TIMEOUT',
        failureReason: 'timeout',
      },
      metadata: {
        providerId: 'task-1',
      },
    })
  })

  it('bounds strings and approved primitive arrays', () => {
    const longValue = 'x'.repeat(600)
    const languages = Array.from({ length: 25 }, (_, index) => `lang-${index}`)

    const normalized = normalizeLogData({
      message: longValue,
      browser_languages: languages,
      platforms: [{ name: 'drop object arrays' }],
    })

    expect(normalized?.message).toHaveLength(512)
    expect(normalized?.browser_languages).toHaveLength(20)
    expect(normalized).not.toHaveProperty('platforms')
  })

  it('rejects non-object payloads instead of coercing them into arbitrary fields', () => {
    expect(normalizeLogData(JSON.stringify({ response: 'raw provider response' }))).toBeUndefined()
    expect(normalizeLogData({ data: { nested: 'raw provider response' } })).toBeUndefined()
  })

  it('copies only fixed request context fields to the log envelope', () => {
    logger.clearLogs()
    logger.info('general', 'context boundary', undefined, {
      userId: 'user-1',
      url: 'https://example.test/en',
      injectedField: 'must not become an envelope field',
    })

    const [entry] = logger.getLogs({ limit: 1 })
    expect(entry).toMatchObject({ userId: 'user-1', url: 'https://example.test/en' })
    expect(entry).not.toHaveProperty('injectedField')
  })

  it('emits only the explicit flattened Axiom key allowlist', () => {
    const serialized = serializeAxiomRecord({
      id: 'log-1',
      timestamp: '2026-09-04T00:00:00.000Z',
      level: 'error',
      category: 'grsai',
      message: 'provider failed',
      error: { name: 'Error', message: 'bounded error', stack: 'dev-only stack' },
      data: {
        provider: 'grsai',
        diagnostics: {
          code: 'UPSTREAM_TIMEOUT',
          failureReason: 'timeout',
          dynamicSubkey: 'must not escape',
        },
        metadata: { providerId: 'task-1', arbitrary: { nested: true } },
        providerResponse: { choices: [{ message: { content: 'raw response' } }] },
      } as never,
    })

    const keys = collectSerializedKeys(serialized)
    expect(keys.every((key) => AXIOM_SERIALIZED_KEY_ALLOWLIST.has(key))).toBe(true)
    expect(keys).toContain('data.provider')
    expect(keys).toContain('data.diagnostics.code')
    expect(keys).toContain('data.metadata.providerId')
    expect(keys).not.toContain('data.providerResponse')
    expect(keys).not.toContain('data.diagnostics.dynamicSubkey')
    expect(keys).not.toContain('data.metadata.arbitrary.nested')
  })

  it('serializes source classification through the approved production source field', () => {
    const serialized = serializeAxiomRecord({
      id: 'log-media-1',
      timestamp: '2026-09-06T00:00:00.000Z',
      level: 'error',
      category: 'api',
      message: 'Consumer Try-On media delivery failed',
      data: {
        source: 'private_blob',
        source_class: 'must-not-become-a-production-column',
        errorType: 'media_delivery_failed',
      },
    })

    expect(serialized.data).toEqual(expect.objectContaining({
      source: 'private_blob',
      errorType: 'media_delivery_failed',
    }))
    expect(serialized.data).not.toHaveProperty('source_class')
    expect(AXIOM_SERIALIZED_KEY_ALLOWLIST.has('data.source')).toBe(true)
    expect(AXIOM_SERIALIZED_KEY_ALLOWLIST.has('data.source_class')).toBe(false)
  })

  it('preserves Face Analysis result provenance through the existing Axiom resultStatus field', () => {
    for (const resultStatus of ['algorithm-only', 'ai-assisted']) {
      const serialized = serializeAxiomRecord({
        id: 'face-analysis-result-log',
        timestamp: '2026-10-26T00:00:00.000Z',
        level: 'info',
        category: 'face-analysis-service',
        message: 'Face analysis task completed',
        data: {
          taskId: 'task-1',
          provider: 'kie',
          model: 'gemini-3-8-flash-openai',
          resultStatus,
          analysisSource: resultStatus,
        } as never,
      })
      expect(serialized.data).toMatchObject({
        taskId: 'task-1', provider: 'kie', model: 'gemini-3-8-flash-openai', resultStatus,
      })
      expect(serialized.data).not.toHaveProperty('analysisSource')
      expect(AXIOM_SERIALIZED_KEY_ALLOWLIST.has('data.resultStatus')).toBe(true)
      expect(AXIOM_SERIALIZED_KEY_ALLOWLIST.has('data.analysisSource')).toBe(false)
      expect(collectSerializedKeys(serialized).every(key => VISUTRY_PRO_FIELDS.has(key))).toBe(true)
    }
  })

  it('serializes bounded generation failure context without creating any Axiom fields', () => {
    const data = compactGenerationLifecycleLogContext({
      requestId: 'req-1', tryOnTaskId: 'task-1', attemptId: 'attempt-1',
      providerTaskId: 'ext-1', attemptNumber: 2, clientSubmissionId: 'sub-1',
      origin: 'CONSUMER', provider: 'grsai', model: 'nano-banana-fast',
      status: 'FAILED', errorCode: 'PROVIDER_TIMEOUT', failureStage: 'PROVIDER_PROCESSING',
    })
    const serialized = serializeAxiomRecord({
      id: 'generation-failure-1',
      timestamp: '2026-11-29T00:00:00.000Z',
      level: 'error', category: 'generation', message: 'REQUEST_FAILED',
      data: data as never,
    })
    expect(serialized.level).toBe('error')
    expect(serialized.data).toEqual({
      taskId: 'task-1', externalTaskId: 'ext-1',
      attempt: 2, clientSubmissionId: 'sub-1', origin: 'CONSUMER',
      provider: 'grsai', model: 'nano-banana-fast', status: 'FAILED',
      errorType: 'PROVIDER_TIMEOUT', failureReason: 'PROVIDER_PROCESSING',
    })
    expect(collectSerializedKeys(serialized).every(key => AXIOM_SERIALIZED_KEY_ALLOWLIST.has(key))).toBe(true)
    expect(collectSerializedKeys(serialized).every(key => VISUTRY_PRO_FIELDS.has(key))).toBe(true)
  })

  it('drops fields absent from the live saturated dataset while retaining application context', () => {
    const data = {
      taskId: 'task-1',
      domain: 'generation',
      activationEvent: 'task_failed',
      correlationId: 'req-1',
      environment: 'production',
    }
    expect(normalizeLogData(data)).toEqual(data)

    const serialized = serializeAxiomRecord({
      id: 'live-schema-regression',
      timestamp: '2026-11-29T00:00:00.000Z',
      level: 'error', category: 'generation', message: 'REQUEST_FAILED',
      data,
    })
    expect(serialized.data).toEqual({ taskId: 'task-1' })
    for (const field of ['domain', 'activationEvent', 'correlationId', 'environment']) {
      expect(AXIOM_SERIALIZED_KEY_ALLOWLIST.has(`data.${field}`)).toBe(false)
      expect(VISUTRY_PRO_FIELDS.has(`data.${field}`)).toBe(false)
    }
  })

  it('keeps every operational serializer key inside the checked-in production schema', () => {
    expect(VISUTRY_PRO_FIELDS.size).toBe(258)
    expect(AXIOM_SERIALIZED_KEY_ALLOWLIST.size).toBe(178)
    expect([...AXIOM_SERIALIZED_KEY_ALLOWLIST].filter((key) => !VISUTRY_PRO_FIELDS.has(key))).toEqual([])
  })

  it('keeps public HTML invalidation telemetry inside the existing schema', () => {
    const serialized = serializeAxiomRecord({
      id: 'log-public-html-1',
      timestamp: '2026-09-20T00:00:00.000Z',
      level: 'info',
      category: 'store',
      message: 'Public HTML invalidation',
      data: {
        event: 'public_html_invalidation',
        type: 'tags',
        status: 'success',
        source: 'cloudflare',
      },
    })

    const keys = collectSerializedKeys(serialized)
    expect(keys.every((key) => AXIOM_SERIALIZED_KEY_ALLOWLIST.has(key))).toBe(true)
    expect(keys.every((key) => VISUTRY_PRO_FIELDS.has(key))).toBe(true)
    expect(serialized.data).toEqual({
      event: 'public_html_invalidation',
      type: 'tags',
      status: 'success',
      source: 'cloudflare',
    })
  })
})
