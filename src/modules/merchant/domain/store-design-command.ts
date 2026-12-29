import { z } from 'zod'
import { parseDesign, type DesignAction } from './store-design'

export class DesignError extends Error {
  constructor(readonly code: string, readonly status = 400) {
    super(code)
    this.name = 'DesignError'
  }
}

const version = z.number().int().min(0).max(2147483647)
const required = { draftVersion: version, publishedVersion: version, requestId: z.string().uuid() }
const command = z.discriminatedUnion('action', [
  z.object({ ...required, action: z.literal('save'), design: z.unknown() }).strict(),
  z.object({ ...required, action: z.literal('publish'), design: z.unknown().optional() }).strict(),
  z.object({ ...required, action: z.literal('restore'), revision: version.min(1) }).strict(),
  z.object({ ...required, action: z.literal('sync') }).strict(),
])

export function parseDesignAction(input: unknown): DesignAction {
  const result = command.safeParse(input)
  if (!result.success) throw new DesignError('INVALID_DESIGN_REQUEST')
  const data = result.data
  if (data.action === 'save' || data.action === 'publish') {
    if (data.design === undefined && data.action === 'publish') {
      return { ...data, design: undefined }
    }
    try {
      return { ...data, design: parseDesign(data.design) }
    } catch {
      throw new DesignError('INVALID_DESIGN')
    }
  }
  return data
}

export function assertFreshDesign(
  command: DesignAction,
  current: { draftVersion: number; publishedVersion: number | null } | null,
) {
  if (command.draftVersion !== (current?.draftVersion ?? 0)
    || command.publishedVersion !== (current?.publishedVersion ?? 0)) {
    throw new DesignError('DESIGN_CONFLICT', 409)
  }
}
