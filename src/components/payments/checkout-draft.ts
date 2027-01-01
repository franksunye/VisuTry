import type { ConversionPurchaseContext } from './conversion-paywall-copy'
import { localizedPath } from '@/lib/localized-path'

export type ReturnFlow = ConversionPurchaseContext | 'face_analysis_start'
export type Upload = { index: number; ariaLabel: string | null; file: File }

export type FirstLook = { taskId: string; presetId: string }

export type CheckoutDraft = {
  firstLook?: FirstLook
  source: ReturnFlow
  pathname: string
  createdAt: number
  owner?: string
  creditsBalanceBefore: number
  uploads: Upload[]
  expectedUploads?: number
  selectedFrameIds: string[]
}

const STORE = 'contexts'
const MAX_AGE = 2 * 60 * 60 * 1000
const IO_LIMIT = 2500

export function draftKey(source: ReturnFlow, attempt?: string) {
  return `visutry_conversion_context_${source}${attempt ? '_' + attempt : ''}`
}

export function newAttempt() {
  return `${Date.now()}_${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`
}

export function delay(ms: number) {
  return new Promise<void>(resolve => window.setTimeout(resolve, ms))
}

// The ID is opaque. Never take a redirect target from the pricing query.
export function pricingReturn(locale: string | undefined, query: URLSearchParams) {
  if (query.get('source') === 'face-analysis-top-picks') {
    const id = query.get('taskId')?.trim()
    return id
      ? `${localizedPath(locale, '/face-analysis')}?conversion=face_analysis_top_picks&taskId=${encodeURIComponent(id)}`
      : null
  }
  const source = query.get('resume')
  const attempt = query.get('conversion_attempt')
  if (!attempt || !/^[a-zA-Z0-9_-]{12,80}$/.test(attempt)) return null
  if (source !== 'face_analysis_start' && source !== 'try_on' && source !== 'frame_compare') return null
  const path = source === 'face_analysis_start' ? '/face-analysis'
    : source === 'frame_compare' ? '/try-on/glasses/compare' : '/try-on/glasses'
  return `${localizedPath(locale, path)}?conversion=${source}&conversion_attempt=${attempt}`
}

// A stalled browser store must never block Checkout or payment verification.
// Wait for commits on writes. A late open must not run an abandoned operation.
function access<T>(
  mode: IDBTransactionMode,
  fallback: T,
  run: (store: IDBObjectStore, finish: (value: T) => void) => void,
) {
  return new Promise<T>(resolve => {
    let settled = false
    let db: IDBDatabase | undefined
    const finish = (value: T) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      db?.close()
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(fallback), IO_LIMIT)
    try {
      const open = window.indexedDB.open('visutry-conversion-context', 1)
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE)
      }
      open.onerror = open.onblocked = () => finish(fallback)
      open.onsuccess = () => {
        db = open.result
        if (settled) return db.close()
        try {
          const tx = db.transaction(STORE, mode)
          tx.onerror = tx.onabort = () => finish(fallback)
          run(tx.objectStore(STORE), finish)
        } catch { finish(fallback) }
      }
    } catch { finish(fallback) }
  })
}

function metadata(key: string): CheckoutDraft | null {
  try {
    const raw = window.sessionStorage.getItem(key)
    return raw ? { ...JSON.parse(raw), uploads: [] } : null
  } catch { return null }
}

// Pricing only needs the kind of checkout. Never read the photo to classify it.
export function isSecondFrameCheckout(query: URLSearchParams, owner: string) {
  const attempt = query.get('conversion_attempt')
  if (query.get('resume') !== 'frame_compare' || !attempt || !owner) return false
  const draft = metadata(draftKey('frame_compare', attempt))
  return draft?.source === 'frame_compare' && draft.owner === owner &&
    Date.now() - draft.createdAt <= MAX_AGE && Boolean(draft.firstLook)
}

export async function saveDraft(key: string, draft: CheckoutDraft) {
  const { uploads, ...meta } = draft
  meta.expectedUploads = uploads.length
  try {
    window.sessionStorage.setItem(key, JSON.stringify(meta))
  } catch { /* IndexedDB can still work. */ }
  return access('readwrite', false, (store, finish) => {
    store.put({ ...meta, uploads }, key)
    store.transaction.oncomplete = () => finish(true)
    // Remove abandoned attempts without reading any stored photos into memory.
    const cursor = store.openKeyCursor()
    cursor.onsuccess = () => {
      const entry = cursor.result
      if (!entry) return
      const timestamp = /_(\d{13})_/.exec(String(entry.key))?.[1]
      if (timestamp && Date.now() - Number(timestamp) > MAX_AGE) store.delete(entry.key)
      entry.continue()
    }
  })
}

export async function loadDraft(key: string, source: ReturnFlow, owner?: string) {
  const backup = metadata(key)
  const read = () => access<CheckoutDraft | null>('readonly', null, (store, finish) => {
    const request = store.get(key)
    request.onsuccess = () => finish(request.result ?? null)
    request.onerror = () => finish(null)
  })
  let draft = await read()
  if (!draft && backup?.expectedUploads) {
    await delay(150)
    draft = await read()
  }
  draft ??= backup
  if (!draft || draft.source !== source || draft.pathname !== window.location.pathname ||
    (draft.owner && draft.owner !== owner) || !(Date.now() - draft.createdAt <= MAX_AGE)) return null
  return draft
}

// Claim before automatic submission. Two tabs returning to the same checkout
// can both recover a preview, but only one may start a billable task.
export async function consumeDraft(key: string, claim = false) {
  try { window.sessionStorage.removeItem(key) } catch { /* best effort */ }
  return access('readwrite', false, (store, finish) => {
    let claimed = false
    if (claim) {
      const request = store.count(key)
      request.onsuccess = () => { claimed = request.result === 1 }
    }
    store.delete(key)
    store.transaction.oncomplete = () => finish(claimed)
  })
}
