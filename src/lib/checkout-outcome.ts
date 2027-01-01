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

export function followVerifiedReturn(source: string, sessionId: string, taskId?: string) {
  try {
    // Match the purchase tracker's per-transaction semantics without changing
    // the purchase event. Refreshes must not restart the ten-minute window.
    const seen = KEY + ':' + sessionId
    if (sessionStorage.getItem(seen)) return false
    sessionStorage.setItem(seen, '1')
    sessionStorage.removeItem(KEY)
    if (!completions[source]) return true
    sessionStorage.setItem(KEY, JSON.stringify({
      source, taskId, path: location.pathname, verified: Date.now(),
    }))
  } catch { /* Storage restrictions must never interrupt payment. */ }
  return true
}

export function checkoutOutcome(event: string, params: Record<string, unknown>) {
  // A follow-on look fulfils the same verified purchase without generating
  // a second comparison_created or comparison_completed event.
  if (event === 'compare_second_submitted') event = starts.frame_compare
  if (event === 'compare_pair_ready') event = completions.frame_compare
  if (!Object.values(starts).includes(event) && !Object.values(completions).includes(event)) return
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
