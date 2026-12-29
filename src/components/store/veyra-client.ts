import { parseAdvisorIntent, type AdvisorIntent, type AdvisorMemory, type Brief, type Frame } from '@/modules/store/domain/veyra-advisor'

const endpoint = '/api/store/sessions/stylist-intent'
type Query = { sessionId: string; brief: Brief; previous: Frame; memory: AdvisorMemory; text: string }
// A short, in-memory cache keyed by the conversation state and the message
// digest. No raw text or provider payload survives a page reload.
const cache = new Map<string, { intent: AdvisorIntent; until: number }>()

async function query(signal: AbortSignal, body?: string) {
  if (signal.aborted) return null
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal.addEventListener('abort', stop, { once: true })
  const timer = setTimeout(stop, body ? 7500 : 5000)
  try {
    const response = await fetch(endpoint, {
      method: body ? 'POST' : 'GET', signal: controller.signal, credentials: 'same-origin',
      mode: 'same-origin', redirect: 'error', cache: 'no-store',
      ...(body && { headers: { 'Content-Type': 'application/json' }, body }),
    })
    return response.ok ? await response.json() : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
  }
}

export async function stylistAvailable(signal: AbortSignal): Promise<boolean> {
  return (await query(signal))?.available === true
}

// Called only for a consented, typed, non-trivial request. No automatic retries.
export async function requestStylistIntent(input: Query, signal: AbortSignal): Promise<AdvisorIntent | null> {
  try {
    const body = JSON.stringify({ ...input, text: input.text.trim(), consent: true })
    const key = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))).join('.')
    if (signal.aborted) return null
    const hit = cache.get(key)
    if (hit && hit.until > Date.now()) return hit.intent
    const intent = parseAdvisorIntent((await query(signal, body))?.intent)
    if (signal.aborted || !intent) return null
    if (cache.size >= 16) cache.clear()
    cache.set(key, { intent, until: Date.now() + 5 * 60_000 })
    return intent
  } catch {
    return null
  }
}
