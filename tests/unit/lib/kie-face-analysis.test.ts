/** @jest-environment node */

import { analyzeFaceWithKie, KIE_FACE_ANALYSIS_MODEL } from '@/lib/kie-face-analysis'
import { uploadKieFaceAnalysisImage } from '@/lib/kie'
import { logger } from '@/lib/logger'
import { describeFaceAnalysisFailure } from '@/lib/face-analysis-errors'

jest.mock('@/lib/kie', () => ({ uploadKieFaceAnalysisImage: jest.fn() }))
jest.mock('@/lib/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}))

const photo = `data:image/jpeg;base64,${Buffer.from('synthetic-face-image').toString('base64')}`
const temporaryUrl = 'https://tempfile.redpandaai.co/synthetic-input.jpg'

describe('Kie Face Analysis documented JSON interface (no supplier calls)', () => {
  const original = process.env.KIE_API_KEY
  const originalFetch = global.fetch

  beforeEach(() => {
    jest.resetAllMocks()
    process.env.KIE_API_KEY = 'test-only-secret'
    jest.mocked(uploadKieFaceAnalysisImage).mockResolvedValue(temporaryUrl)
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: '{"faceShape":"oval"}' } }] }),
    })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  afterAll(() => {
    global.fetch = originalFetch
    if (original === undefined) delete process.env.KIE_API_KEY
    else process.env.KIE_API_KEY = original
  })

  it('submits one documented multimodal vision-chat request using only a staged HTTPS URL', async () => {
    const result = await analyzeFaceWithKie(photo, 'Analyze the face geometry')

    expect(KIE_FACE_ANALYSIS_MODEL).toBe('gemini-3-8-flash-openai')
    expect(result).toBe('{"faceShape":"oval"}')
    expect(uploadKieFaceAnalysisImage).toHaveBeenCalledWith(photo, expect.any(Number))
    expect(global.fetch).toHaveBeenCalledTimes(1)
    const [url, options] = jest.mocked(global.fetch).mock.calls[0]
    expect(url).toBe('https://api.kie.ai/gemini-3-8-flash-openai/v1/chat/completions')
    expect(options?.method).toBe('POST')
    expect(options?.redirect).toBe('error')
    expect(options?.headers).toMatchObject({ Authorization: 'Bearer test-only-secret' })
    expect(JSON.parse(String(options?.body))).toMatchObject({
      stream: false,
      include_thoughts: false,
      reasoning_effort: 'low',
      messages: [{ role: 'user', content: [
        { type: 'text', text: 'Analyze the face geometry' },
        { type: 'image_url', image_url: { url: temporaryUrl } },
      ] }],
    })
    expect(String(options?.body)).not.toContain('data:image/')
  })

  it('never submits an external chat call without a configured secret or valid source image', async () => {
    delete process.env.KIE_API_KEY
    await expect(analyzeFaceWithKie(photo, 'Analyze')).rejects.toThrow('KIE_API_KEY')
    process.env.KIE_API_KEY = 'test-only-secret'
    await expect(analyzeFaceWithKie('https://untrusted.example/portrait.jpg', 'Analyze')).rejects.toThrow('Unsupported')
    expect(uploadKieFaceAnalysisImage).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('does not send chat when provider upload fails', async () => {
    jest.mocked(uploadKieFaceAnalysisImage).mockRejectedValue(new Error('synthetic upload failure'))
    await expect(analyzeFaceWithKie(photo, 'Analyze')).rejects.toMatchObject({
      message: 'Kie face analysis image upload failed',
      details: { failureReason: 'upload_failure' },
    })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('never retries after an ambiguous provider response', async () => {
    jest.mocked(global.fetch).mockRejectedValue(new Error('network timeout after send'))
    await expect(analyzeFaceWithKie(photo, 'Analyze')).rejects.toThrow('response unavailable')
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(uploadKieFaceAnalysisImage).toHaveBeenCalledTimes(1)
  })

  it('rejects non-usable provider content and business failures', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '' } }] }),
    } as Response)
    await expect(analyzeFaceWithKie(photo, 'Analyze')).rejects.toThrow('no usable content')
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: false, status: 429, json: async () => ({ error: 'synthetic rejected' }),
    } as Response)
    await expect(analyzeFaceWithKie(photo, 'Analyze')).rejects.toThrow('request failed')
    expect(global.fetch).toHaveBeenCalledTimes(2) // two separate caller invocations, never an internal retry
  })

  function delayed<T>(ms: number, signal: AbortSignal, value: T): Promise<T> {
    return new Promise((resolve, reject) => {
      const abort = () => {
        clearTimeout(timer)
        reject(signal.reason)
      }
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', abort)
        resolve(value)
      }, ms)
      signal.addEventListener('abort', abort, { once: true })
    })
  }

  it.each([69_000, 170_000])('accepts a valid success after %i ms without a second paid request', async (latency) => {
    jest.useFakeTimers()
    jest.mocked(global.fetch).mockImplementation(async (_url, options) => delayed(latency, options!.signal!, {
      ok: true, status: 200,
      json: async () => ({ choices: [{ message: { content: '{"faceShape":"oval"}' } }] }),
    } as Response))
    let settled = false
    const work = analyzeFaceWithKie(photo, 'Analyze', { taskId: 'task-1' }).finally(() => { settled = true })

    await jest.advanceTimersByTimeAsync(35_000)
    expect(settled).toBe(false)
    await jest.advanceTimersByTimeAsync(latency - 35_000)

    await expect(work).resolves.toBe('{"faceShape":"oval"}')
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(uploadKieFaceAnalysisImage).toHaveBeenCalledTimes(1)
    expect(jest.getTimerCount()).toBe(0)
    expect(logger.info).toHaveBeenCalledWith('face-analysis-service', 'Kie vision chat completed',
      expect.objectContaining({ taskId: 'task-1', durationMs: latency, timeoutMs: 240_000 }))
  })

  it('keeps the full body inside the same response deadline', async () => {
    jest.useFakeTimers()
    jest.mocked(global.fetch).mockImplementation(async (_url, options) => ({
      ok: true, status: 200,
      json: () => delayed(170_000, options!.signal!, {
        choices: [{ message: { content: '{"faceShape":"oval"}' } }],
      }),
    } as Response))
    const work = analyzeFaceWithKie(photo, 'Analyze')
    await jest.advanceTimersByTimeAsync(170_000)
    await expect(work).resolves.toBe('{"faceShape":"oval"}')
    expect(jest.getTimerCount()).toBe(0)
  })

  it('uses the original request deadline after image staging has consumed time', async () => {
    jest.useFakeTimers()
    const deadlineAt = Date.now() + 3_000
    jest.mocked(uploadKieFaceAnalysisImage).mockImplementation(() => new Promise(resolve => {
      setTimeout(() => resolve(temporaryUrl), 2_000)
    }))
    jest.mocked(global.fetch).mockImplementation(async (_url, options) => delayed(69_000, options!.signal!, {} as Response))
    const work = analyzeFaceWithKie(photo, 'Analyze', { deadlineAt }).catch(error => error)
    await jest.advanceTimersByTimeAsync(3_000)
    expect(await work).toMatchObject({ details: { failureReason: 'response_timeout', timeoutMs: 1_000 } })
    expect(uploadKieFaceAnalysisImage).toHaveBeenCalledWith(photo, deadlineAt)
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(jest.getTimerCount()).toBe(0)
  })

  it('stops one slow request at the bounded 240-second response deadline', async () => {
    jest.useFakeTimers()
    jest.mocked(global.fetch).mockImplementation(async (_url, options) => delayed(300_000, options!.signal!, {} as Response))
    const work = analyzeFaceWithKie(photo, 'Analyze').catch(error => error)
    await jest.advanceTimersByTimeAsync(240_000)
    expect(describeFaceAnalysisFailure(await work)).toMatchObject({
      failureReason: 'response_timeout', errorType: 'TimeoutError', timeoutMs: 240_000,
    })
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(jest.getTimerCount()).toBe(0)
  })

  it('records a body timeout separately from malformed JSON', async () => {
    jest.useFakeTimers()
    jest.mocked(global.fetch).mockImplementation(async (_url, options) => ({
      ok: true, status: 200,
      json: () => delayed(69_000, options!.signal!, {}),
    } as Response))
    const work = analyzeFaceWithKie(photo, 'Analyze', { deadlineAt: Date.now() + 1_000 }).catch(error => error)
    await jest.advanceTimersByTimeAsync(1_000)
    expect(describeFaceAnalysisFailure(await work)).toMatchObject({
      failureReason: 'body_timeout', errorType: 'TimeoutError', timeoutMs: 1_000,
    })

    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true, status: 200, json: async () => { throw new SyntaxError('sensitive response body') },
    } as unknown as Response)
    const malformed = await analyzeFaceWithKie(photo, 'Analyze').catch(error => error)
    expect(describeFaceAnalysisFailure(malformed)).toMatchObject({
      failureReason: 'invalid_response', errorType: 'SyntaxError',
    })
    expect(JSON.stringify(describeFaceAnalysisFailure(malformed))).not.toContain('sensitive response body')
    expect(jest.getTimerCount()).toBe(0)
  })

  it('does not submit or stage a photo after the request budget has expired', async () => {
    await expect(analyzeFaceWithKie(photo, 'Analyze', { deadlineAt: Date.now() - 1 })).rejects.toMatchObject({
      details: { failureReason: 'budget_exhausted' },
    })
    expect(uploadKieFaceAnalysisImage).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('does not submit chat if setup exhausts the original request budget', async () => {
    jest.useFakeTimers()
    jest.mocked(uploadKieFaceAnalysisImage).mockImplementation(() => new Promise(resolve => {
      setTimeout(() => resolve(temporaryUrl), 2_000)
    }))
    const work = analyzeFaceWithKie(photo, 'Analyze', { deadlineAt: Date.now() + 1_000 }).catch(error => error)
    await jest.advanceTimersByTimeAsync(2_000)
    expect(await work).toMatchObject({ details: { failureReason: 'budget_exhausted' } })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('separates provider business errors from HTTP failures and omits provider body text', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true, status: 200, json: async () => ({ code: '503', msg: 'private upstream details' }),
    } as Response)
    const business = await analyzeFaceWithKie(photo, 'Analyze').catch(error => error)
    expect(describeFaceAnalysisFailure(business)).toMatchObject({ failureReason: 'provider_error', providerCode: 503 })
    expect(JSON.stringify(describeFaceAnalysisFailure(business))).not.toContain('private upstream details')

    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true, status: 200, json: async () => ({ code: '503-private', msg: 'private' }),
    } as Response)
    const unsafe = await analyzeFaceWithKie(photo, 'Analyze').catch(error => error)
    expect(describeFaceAnalysisFailure(unsafe)).not.toHaveProperty('providerCode')

    jest.mocked(global.fetch).mockResolvedValueOnce({ ok: false, status: 429 } as Response)
    const http = await analyzeFaceWithKie(photo, 'Analyze').catch(error => error)
    expect(describeFaceAnalysisFailure(http)).toMatchObject({ failureReason: 'http_error', httpStatus: 429 })
  })

  it('does not expose unclassified provider exception messages in fallback diagnostics', () => {
    expect(describeFaceAnalysisFailure(new TypeError('token=secret photo=https://private.example'))).toEqual({
      failureReason: 'provider_failure', errorType: 'TypeError', errorMessage: 'AI interpretation could not be completed',
    })
  })
})
