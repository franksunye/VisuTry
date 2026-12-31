export interface FaceAnalysisFailureDetails {
  failureReason: string
  errorType?: string
  timeoutMs?: number
  httpStatus?: number
  providerCode?: number
}

/** Only fixed, application-owned messages belong here, never provider bodies. */
export class FaceAnalysisError extends Error {
  constructor(message: string, public readonly details: FaceAnalysisFailureDetails) {
    super(message)
    this.name = 'FaceAnalysisError'
  }
}

/** Reuse existing indexed log fields without logging photographs, prompts or URLs. */
export function describeFaceAnalysisFailure(error: unknown, fallbackReason = 'provider_failure') {
  if (error instanceof FaceAnalysisError) {
    return {
      errorType: error.details.errorType ?? error.name,
      failureReason: error.details.failureReason,
      errorMessage: error.message,
      ...(error.details.timeoutMs === undefined ? {} : { timeoutMs: error.details.timeoutMs }),
      ...(error.details.providerCode === undefined ? {} : { providerCode: error.details.providerCode }),
      ...(error.details.httpStatus === undefined ? {} : { httpStatus: error.details.httpStatus }),
    }
  }

  const name = error instanceof Error ? error.name : 'UnknownError'
  const errorType = ['Error', 'TypeError', 'SyntaxError', 'TimeoutError', 'AbortError'].includes(name)
    ? name
    : 'Error'
  return {
    errorType,
    failureReason: fallbackReason,
    errorMessage: 'AI interpretation could not be completed',
  }
}
