export type GenerationLogContext = {
  requestId?: string | null
  attemptId?: string | null
  providerTaskId?: string | null
  clientSubmissionId?: string | null
  origin?: string | null
  provider?: string | null
  model?: string | null
  attemptNumber?: number | null
  status?: string | null
  tryOnTaskId?: string | null
  failureStage?: string | null
}

export function compactGenerationLogContext(input: GenerationLogContext): Record<string, unknown> {
  const context: Record<string, unknown> = {}
  if (input.requestId) context.requestId = input.requestId
  if (input.attemptId) context.attemptId = input.attemptId
  if (input.providerTaskId) context.providerTaskId = input.providerTaskId
  if (input.clientSubmissionId) context.clientSubmissionId = input.clientSubmissionId
  if (input.origin) context.origin = input.origin
  if (input.provider) context.provider = input.provider
  if (input.model) context.model = input.model
  if (typeof input.attemptNumber === 'number') context.attemptNumber = input.attemptNumber
  if (input.status) context.status = input.status
  if (input.tryOnTaskId) context.tryOnTaskId = input.tryOnTaskId
  if (input.failureStage) context.failureStage = input.failureStage
  return context
}

/** Generation lifecycle events must survive the existing bounded Axiom schema.
 * Keep the domain context for local consumers, and use only established
 * production fields for correlation and the bounded failure taxonomy.
 * taskId resolves GenerationRequest through its unique tryOnTaskId; the live
 * saturated dataset has no data.correlationId column.
 */
export function compactGenerationLifecycleLogContext(
  input: GenerationLogContext & { errorCode?: string | null },
): Record<string, unknown> {
  return {
    ...compactGenerationLogContext(input),
    ...(input.tryOnTaskId ? { taskId: input.tryOnTaskId } : {}),
    ...(input.providerTaskId ? { externalTaskId: input.providerTaskId } : {}),
    ...(typeof input.attemptNumber === 'number' && input.attemptNumber > 0
      ? { attempt: input.attemptNumber }
      : {}),
    ...(input.errorCode ? { errorType: input.errorCode } : {}),
    ...(input.failureStage ? { failureReason: input.failureStage } : {}),
  }
}
