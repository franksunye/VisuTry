/**
 * The submit route runs for at most 300 seconds on Vercel Fluid Compute.
 * Measure this budget from route entry, including auth, Blob and task setup;
 * leave 30 seconds for result persistence, quota settlement and diagnostics.
 * The browser receives the persisted task immediately and polls that same task.
 */
export const FACE_ANALYSIS_REQUEST_BUDGET_MS = 270_000
export const KIE_FACE_ANALYSIS_RESPONSE_TIMEOUT_MS = 240_000

// POST recovery is short-lived. Existing reports still use normal task retention.
export const FACE_ANALYSIS_REPLAY_WINDOW_MS = 24 * 60 * 60 * 1000
