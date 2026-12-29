import { advise, parseAdvisorIntent, stylistTurnKey, type AdvisorIntent, type AdvisorMemory, type Brief, type Frame } from '@/modules/store/domain/veyra-advisor'

const endpoint = '/api/store/sessions/stylist-intent'
type Query = {
  sessionId: string
  brief: Brief
  previous: Frame
  memory: AdvisorMemory
  text: string
  typed: boolean
  consent: boolean
}
// A short, in-memory cache keyed by the current session and the message
// digest. No raw text or provider payload survives a page reload.
const cache = new Map<string, { intent: AdvisorIntent; until: number }>()

export function clearStylistIntentCache() {
  cache.clear()
}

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

// Check the same routing policy before even accessing a previous interpretation.
// A new caller must not turn a button or a locally resolved brief into a model call.
export async function requestStylistIntent(input: Query, signal: AbortSignal) {
  try {
    const { sessionId, brief, previous, memory, typed, consent } = input
    if (signal.aborted || typed !== true || consent !== true || !sessionId) return null
    const text = input.text.trim()
    if (!advise(brief, text, previous, memory).needsModel) return null
    const body = JSON.stringify({ sessionId, brief, previous, memory, text, consent })
    const key = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stylistTurnKey(sessionId, text)))).join('.')
    if (signal.aborted) return null
    const hit = cache.get(key)
    if (hit && hit.until > Date.now()) return { intent: hit.intent, cached: true }
    const intent = parseAdvisorIntent((await query(signal, body))?.intent)
    if (signal.aborted || !intent) return null
    if (cache.size >= 16) cache.clear()
    cache.set(key, { intent, until: Date.now() + 5 * 60_000 })
    return { intent, cached: false }
  } catch {
    return null
  }
}
