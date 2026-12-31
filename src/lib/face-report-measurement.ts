/**
 * A verified return may render the same report before and after location.replace.
 * Keep a short per-tab marker only. Do not add report identifiers to telemetry.
 * This never authorizes a report, settles quota or suppresses a purchase.
 */
export function firstReportSignal(taskId: string, eventName: string): boolean {
  try {
    const key = 'visutry:face-report:' + eventName
    const previous = JSON.parse(sessionStorage.getItem(key) || 'null')
    const now = Date.now()
    if (previous?.task === taskId && now >= previous.at && now - previous.at < 60_000) return false
    sessionStorage.setItem(key, JSON.stringify({ task: taskId, at: now }))
  } catch { /* In restricted browsers the component still deduplicates local renders. */ }
  return true
}
