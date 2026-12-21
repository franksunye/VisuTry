import { logger } from '@/lib/logger'

type Route =
  | '/api/try-on/submit'
  | '/api/face-analysis/submit'
  | '/api/try-on/[id]/media/[kind]'

const parsedUploads = new WeakMap<Request, number>()
const limits = new Map<Route, { minute: number; count: number }>()
const limit = 120

function enabled() {
  return process.env.VERCEL_ENV === 'production' && process.env.APP_ENV?.trim().toLowerCase() !== 'local'
}

// Reuse the already parsed multipart form. Never retain its fields, filenames or contents.
export function observeUploadSizes(request: Request, form: FormData) {
  if (!enabled()) return
  try {
    let bytes = 0
    form.forEach(value => {
      if (typeof value !== 'string') bytes += value.size
    })
    if (Number.isSafeInteger(bytes) && bytes >= 0) parsedUploads.set(request, bytes)
  } catch {
    // Missing observations must not affect uploads.
  }
}

function declared(headers: Headers): number | null {
  const raw = headers.get('content-length')
  if (!raw || !/^\d+$/.test(raw)) return null
  const bytes = Number(raw)
  return Number.isSafeInteger(bytes) ? bytes : null
}

// Application body evidence only. No stream consumption, extra fetches or billing estimates.
export function withOriginBodyObservation<Handler extends (...args: never[]) => Promise<Response>>(
  route: Route, handler: Handler,
): Handler {
  return (async (...args: Parameters<Handler>) => {
    const request = args[0] as Request | undefined
    if (!request || !enabled()) return handler(...args)
    let response: Response | undefined
    try {
      response = await handler(...args)
      return response
    } finally {
      try {
        const minute = Math.floor(Date.now() / 60000)
        let slot = limits.get(route)
        if (!slot || slot.minute !== minute) {
          slot = { minute, count: 0 }
          limits.set(route, slot)
        }
        slot.count++
        if (slot.count === limit + 1) {
          logger.warn('api', 'origin_body_bytes_capped:' + route, { event: 'origin_body_bytes_capped', route })
        } else if (slot.count <= limit) {
          const httpStatus = response?.status ?? null
          const record = {
            route, httpStatus,
            requestDeclaredBytes: declared(request.headers),
            uploadFileBytes: parsedUploads.get(request) ?? null,
            responseDeclaredBytes: response ? (response.body === null ? 0 : declared(response.headers)) : null,
          }
          const message = 'origin_body_bytes:' + JSON.stringify(record)
          // Next strips console.log from the production logger. Only this
          // bounded, fixed-schema event also goes to the Node runtime log.
          try {
            process.stdout.write(message + '\n')
          } catch {
            // Keep Axiom delivery independent of the runtime log sink.
          }
          logger.info('api', message, {
            event: 'origin_body_bytes', route, httpStatus,
          })
        }
      } catch {
        // Preserve the original result even when logging fails.
      }
      parsedUploads.delete(request)
    }
  }) as Handler
}
