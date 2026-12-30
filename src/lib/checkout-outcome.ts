// Short-lived, per-tab attribution. Measure the first successful use of the
// same tool after verification, never infer success from a CTA click.
const KEY = 'visutry:checkout-use'
const WINDOW_MS = 10 * 60 * 1000
const starts: Record<string, string> = {
  try_on: 'tryon_started',
  frame_compare: 'comparison_created',
  face_analysis_start: 'face_analysis_started',
}
const completions: Record<string, string> = {
  try_on: 'tryon_completed',
  frame_compare: 'comparison_completed',
  face_analysis_start: 'face_analysis_completed',
  face_analysis_unlock: 'face_analysis_unlock_success',
}

export function followVerifiedReturn(source: string, taskId?: string) {
  try {
    sessionStorage.removeItem(KEY)
    if (!completions[source]) return
    sessionStorage.setItem(KEY, JSON.stringify({
      source, taskId, path: location.pathname, verified: Date.now(),
    }))
  } catch { /* Storage restrictions must never interrupt payment. */ }
}

export function checkoutOutcome(event: string, params: Record<string, unknown>) {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return
    const state = JSON.parse(raw)
    const elapsed = Date.now() - state.verified
    if (elapsed < 0 || elapsed > WINDOW_MS) {
      sessionStorage.removeItem(KEY)
      return
    }
    if (state.path !== location.pathname) return
    const source: string = state.source
    if (event === starts[source]) {
      sessionStorage.setItem(KEY, JSON.stringify({ ...state, started: true }))
      return
    }
    if (event !== completions[source] || params.success === false) return
    if (source === 'face_analysis_unlock' ? state.taskId !== params.task_id : !state.started) return
    sessionStorage.removeItem(KEY)
    return { product_path: source, success: true, elapsed_seconds: Math.floor(elapsed / 1000) }
  } catch { return }
}
