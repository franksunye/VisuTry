import { imageFields, receiptField, stagePath, uploadLimit, validReceipt, type Purpose } from './private-upload-policy'

// Opt-in browser + server-selected account. Never put a canary user ID in the client bundle.
export async function stageIfEnabled(original: FormData, purpose: Purpose, owner?: string, signal?: AbortSignal) {
  if (process.env.NEXT_PUBLIC_PRIVATE_UPLOAD_STAGE !== 'canary' || !owner ||
      typeof window === 'undefined' || window.location.origin !== 'https://www.visutry.com') return original
  try {
    if (window.sessionStorage.getItem('visutry-private-upload') !== 'canary') return original
    const submission = original.get('clientSubmissionId')
    if (typeof submission !== 'string') return original
    // Carry the original owner through a pre-submit fallback as well.
    original.set('expectedUserId', owner)
    const stage = new FormData()
    stage.set('purpose', purpose)
    stage.set('clientSubmissionId', submission)
    stage.set('expectedUserId', owner)
    let total = 0
    for (const name of imageFields(purpose)) {
      const file = original.get(name)
      if (!file || typeof file === 'string') return original
      total += file.size
      stage.set(name, file, 'image')
    }
    if (!total || total > uploadLimit) return original
    // This route cannot submit a job. Only a completed receipt changes the final form.
    const timeout = new AbortController()
    const stop = () => timeout.abort()
    if (signal?.aborted) return original
    signal?.addEventListener('abort', stop, { once: true })
    const timer = setTimeout(stop, 12000)
    try {
      const res = await fetch(stagePath, { method: 'POST', credentials: 'same-origin',
        cache: 'no-store', redirect: 'error', body: stage, signal: timeout.signal })
      if (!res.ok) return original
      const { receipt } = await res.json()
      if (!validReceipt(receipt)) return original
      const next = new FormData()
      original.forEach((value, key) => { if (typeof value === 'string') next.append(key, value) })
      next.set('expectedUserId', owner)
      next.set(receiptField, receipt)
      return next
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
    }
  } catch {
    return original
  }
}
