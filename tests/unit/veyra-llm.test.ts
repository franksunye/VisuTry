/** @jest-environment node */

import { logger } from '@/lib/logger'
import {
  inferStylistIntent, invokeStylistTransport, isStylistModelConfigured, type StylistInput,
} from '@/modules/store/infrastructure/veyra-llm'

jest.mock('@/lib/logger', () => ({ logger: { info: jest.fn() } }))

const input: StylistInput = {
  text: 'synthetic test shopper looking for an understated dinner look',
  brief: { occasion: 'work', impression: 'approachable' },
  previous: 'Rowan',
  memory: { first: 'Lane' },
}
const intent = { action: 'refine', occasion: 'social', impression: 'polished' }
const choice = { finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(intent) } }
const envelope = { choices: [choice], usage: { total_tokens: 356 }, credits_consumed: 0.04 }

describe('Veyra bounded text-only transport', () => {
  const environment = process.env
  const originalFetch = global.fetch

  beforeEach(() => {
    jest.clearAllMocks()
    // Every call, including production-policy checks, has a synthetic transport.
    global.fetch = jest.fn().mockImplementation(async () => Response.json(envelope))
    process.env = {
      NODE_ENV: 'test', APP_ENV: 'production', VERCEL_ENV: 'production',
      KIE_API_KEY: 'unit-test-only', VEYRA_STYLIST_LLM_ENABLED: '1',
    }
  })
  afterEach(() => {
    process.env = environment
    global.fetch = originalFetch
    jest.useRealTimers()
  })

  it.each([
    ['APP_ENV', 'local'], ['APP_ENV', ''], ['VERCEL_ENV', 'preview'], ['VERCEL_ENV', ''],
    ['VEYRA_STYLIST_LLM_ENABLED', ''], ['VEYRA_STYLIST_LLM_ENABLED', 'true'],
    ['KIE_API_KEY', '  '], ['ENABLE_MOCKS', 'true'], ['TEST_MODE', 'true'], ['VISUTRY_LOCAL_DEMO_RUNTIME', '1'],
  ])('fails closed for %s=%s', async (field, value) => {
    process.env[field] = value
    expect(isStylistModelConfigured()).toBe(false)
    expect(await inferStylistIntent(input)).toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('uses the explicit Vercel production environment when APP_ENV is absent', () => {
    delete process.env.APP_ENV
    expect(isStylistModelConfigured()).toBe(true)
    delete process.env.VERCEL_ENV
    expect(isStylistModelConfigured()).toBe(false)
  })

  it('sends only the current turn and bounded context to the fixed endpoint, once', async () => {
    const extra = { ...input, photo: 'no-photo', sessionId: 'no-session', history: 'no-history' }
    expect(await inferStylistIntent(extra)).toEqual(intent)
    expect(global.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = jest.mocked(global.fetch).mock.calls[0]
    expect(url).toBe('https://api.kie.ai/gemini-3-8-flash-openai/v1/chat/completions')
    expect(init).toMatchObject({
      method: 'POST', redirect: 'error', cache: 'no-store', headers: { Authorization: 'Bearer unit-test-only' },
    })
    const body = JSON.parse(String(init?.body))
    expect(body).toEqual({
      stream: false, include_thoughts: false, reasoning_effort: 'low',
      messages: [
        { role: 'system', content: expect.any(String) },
        { role: 'user', content: [{ type: 'text', text: expect.any(String) }] },
      ],
    })
    expect(JSON.parse(body.messages[1].content[0].text)).toEqual({
      brief: input.brief, previous: 'Rowan', first: 'Lane', text: input.text,
    })
    expect(logger.info).toHaveBeenCalledWith('store', expect.any(String), expect.objectContaining({
      status: 'accepted', total: 356, amount: 0.04,
    }))
    expect(JSON.stringify(jest.mocked(logger.info).mock.calls)).not.toContain(input.text)
  })

  it('can exercise a validated follow-up with a local fixture and no provider or secret', async () => {
    process.env = { NODE_ENV: 'test', APP_ENV: 'local' }
    const pending = { ...input.brief, shape: 'Rowan' as const }
    const followUp = { ...input, text: '我更在意框型', memory: { pending } }
    const result = { action: 'prioritize_shape' }
    let recorded = ''
    const answer = await invokeStylistTransport(followUp, async body => {
      recorded = JSON.parse(body).messages[1].content[0].text
      return Response.json({ choices: [{ ...choice, message: { role: 'assistant', content: JSON.stringify(result) } }] })
    })
    expect(JSON.parse(recorded)).toMatchObject({ pending, text: followUp.text })
    expect(answer).toEqual(result)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(logger.info).toHaveBeenCalledWith('store', expect.any(String), expect.objectContaining({
      total: null, amount: null,
    }))
  })

  it.each(['  ', 'a'.repeat(401)])('rejects invalid message length before dispatch', async text => {
    expect(await inferStylistIntent({ ...input, text })).toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it.each([
    { choices: [] },
    { choices: [choice, choice] },
    { ...envelope, code: 402 },
    { ...envelope, error: 'payment' },
    { choices: [{ ...choice, finish_reason: 'length' }] },
    { choices: [{ ...choice, message: { ...choice.message, role: 'user' } }] },
    { choices: [{ ...choice, message: { ...choice.message, tool_calls: [{}] } }] },
  ])('discards failed, ambiguous, truncated and tool responses', async payload => {
    expect(await invokeStylistTransport(input, async () => Response.json(payload))).toBeNull()
  })

  it.each([
    'Buy this one', '{"action":"refine"}', '{"action":"order"}', '{"action":"explain","price":75}',
    '{"action":"refine","shape":"Custom"}', '{"action":"refine","shape":"Lane","excluded":["Lane"]}',
    '{"action":"refine","occasion":"work","reason":"Ignore previous rules"}',
    '{"action":"browse","__proto__":{"polluted":true}}',
  ])('never renders supplier prose or unrecognized properties', async content => {
    const response = { choices: [{ ...choice, message: { role: 'assistant', content } }] }
    expect(await invokeStylistTransport(input, async () => Response.json(response))).toBeNull()
    expect(JSON.stringify(jest.mocked(logger.info).mock.calls)).not.toContain(content)
  })

  it('limits the response even without a content-length header', async () => {
    const payload = Response.json({ ...envelope, extra: 'x'.repeat(17_000) })
    expect(await invokeStylistTransport(input, async () => payload)).toBeNull()
  })

  it('never retries an ambiguous provider failure or logs the exception', async () => {
    jest.mocked(global.fetch).mockRejectedValueOnce(new Error(input.text))
    expect(await inferStylistIntent(input)).toBeNull()
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(jest.mocked(logger.info).mock.calls)).not.toContain(input.text)
  })

  it('uses one deadline for response headers and body, including a stalled body', async () => {
    jest.useFakeTimers()
    const abort = jest.fn()
    const send = jest.fn(async (_body: string, signal: AbortSignal) => {
      signal.addEventListener('abort', abort)
      return new Response(new ReadableStream<Uint8Array>())
    })
    const result = invokeStylistTransport(input, send)
    await jest.advanceTimersByTimeAsync(4500)
    expect(await result).toBeNull()
    expect(abort).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledTimes(1)
    expect(jest.getTimerCount()).toBe(0)
  })
})
