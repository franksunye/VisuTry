import { logger } from '@/lib/logger'
import { uploadKieFaceAnalysisImage } from '@/lib/kie'
import { FaceAnalysisError, describeFaceAnalysisFailure } from '@/lib/face-analysis-errors'
import {
  FACE_ANALYSIS_REQUEST_BUDGET_MS,
  KIE_FACE_ANALYSIS_RESPONSE_TIMEOUT_MS,
} from '@/config/face-analysis-runtime'

/** Kie OpenAI-compatible vision chat; distinct from Kie's image-generation model. */
export const KIE_FACE_ANALYSIS_MODEL = 'gemini-3-8-flash-openai'
const KIE_FACE_CHAT_URL = 'https://api.kie.ai/gemini-3-8-flash-openai/v1/chat/completions'
const MAX_INLINE_IMAGE_BYTES = 800 * 1024

export async function analyzeFaceWithKie(
  imageDataUri: string,
  prompt: string,
  options?: { deadlineAt?: number; taskId?: string; userId?: string },
): Promise<string> {
  const key = process.env.KIE_API_KEY
  if (!key) throw new Error('KIE_API_KEY is not configured')

  const image = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(imageDataUri)
  if (!image || Math.ceil(image[2].length * 3 / 4) > MAX_INLINE_IMAGE_BYTES) {
    throw new Error('Unsupported or oversized face analysis image')
  }

  const startedAt = Date.now()
  const deadlineAt = Math.min(
    options?.deadlineAt ?? startedAt + FACE_ANALYSIS_REQUEST_BUDGET_MS,
    startedAt + FACE_ANALYSIS_REQUEST_BUDGET_MS,
  )
  const exhaustedBudget = () => new FaceAnalysisError(
    'Kie face analysis time budget exhausted before chat submission',
    { failureReason: 'budget_exhausted', errorType: 'TimeoutError' },
  )
  if (!Number.isFinite(deadlineAt) || deadlineAt <= Date.now()) throw exhaustedBudget()

  // Stage request-local bytes with Kie itself. Never expose or persist the temp URL.
  let temporaryImageUrl: string
  try {
    temporaryImageUrl = await uploadKieFaceAnalysisImage(imageDataUri, deadlineAt)
  } catch (error) {
    throw new FaceAnalysisError('Kie face analysis image upload failed', {
      failureReason: 'upload_failure',
      errorType: describeFaceAnalysisFailure(error).errorType,
    })
  }
  const timeoutMs = Math.floor(Math.min(KIE_FACE_ANALYSIS_RESPONSE_TIMEOUT_MS, deadlineAt - Date.now()))
  if (timeoutMs <= 0) throw exhaustedBudget()

  // One timer covers both response headers and the full body. Clear it after
  // completion; do not leave a four-minute timer behind for every fast request.
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(new DOMException('Response deadline exceeded', 'TimeoutError')), timeoutMs)
  const responseFailure = (error: unknown, stage: 'response' | 'body') => {
    const errorType = describeFaceAnalysisFailure(error).errorType
    const timedOut = controller.signal.aborted || errorType === 'TimeoutError'
    return new FaceAnalysisError(
      timedOut ? 'Kie face analysis response timed out' : stage === 'body'
        ? 'Invalid Kie face analysis response'
        : 'Kie face analysis response unavailable; please retry later',
      {
        failureReason: timedOut ? `${stage}_timeout` : stage === 'body' ? 'invalid_response' : 'network_error',
        errorType: timedOut ? 'TimeoutError' : errorType,
        timeoutMs,
      },
    )
  }

  try {
    let response: Response
    try {
      response = await fetch(KIE_FACE_CHAT_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        redirect: 'error',
        body: JSON.stringify({
          stream: false,
          include_thoughts: false,
          reasoning_effort: 'low',
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: temporaryImageUrl } },
            ],
          }],
        }),
        signal: controller.signal,
      })
      if (controller.signal.aborted) throw controller.signal.reason
    } catch (error) {
      // The supplier may still complete and bill this request. Never resubmit.
      throw responseFailure(error, 'response')
    }

    if (!response.ok) {
      throw new FaceAnalysisError('Kie face analysis request failed', {
        failureReason: 'http_error', httpStatus: response.status,
      })
    }

    let envelope: unknown
    try {
      envelope = await response.json()
      if (controller.signal.aborted) throw controller.signal.reason
    } catch (error) {
      throw responseFailure(error, 'body')
    }
    const body = envelope && typeof envelope === 'object' ? envelope as Record<string, unknown> : null
    if (!body || (body.code !== undefined && body.code !== 200)) {
      throw new FaceAnalysisError('Kie face analysis returned an unsuccessful response', {
        failureReason: 'provider_error',
        ...((typeof body?.code === 'number' || typeof body?.code === 'string') &&
          /^[1-5]\d{2}$/.test(String(body.code)) ? { providerCode: Number(body.code) } : {}),
      })
    }
    const choices = Array.isArray(body.choices) ? body.choices : []
    const first = choices[0] && typeof choices[0] === 'object' ? choices[0] as Record<string, unknown> : null
    const message = first?.message && typeof first.message === 'object'
      ? first.message as Record<string, unknown> : null
    const content = message?.content
    if (typeof content !== 'string' || !content.trim()) {
      throw new FaceAnalysisError('Kie face analysis returned no usable content', { failureReason: 'empty_content' })
    }
    logger.info('face-analysis-service', 'Kie vision chat completed', {
      taskId: options?.taskId,
      userId: options?.userId,
      provider: 'kie',
      model: KIE_FACE_ANALYSIS_MODEL,
      contentLength: content.length,
      durationMs: Date.now() - startedAt,
      timeoutMs,
    })
    return content
  } finally {
    clearTimeout(timeout)
  }
}
