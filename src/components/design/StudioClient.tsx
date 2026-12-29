'use client'

import type { StudioProps } from './contract'
import { DesignStudio } from './DesignStudio'

async function read<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => null)
  if (response.ok && payload?.success) return payload.data as T
  if (response.status === 409)
    throw Error(
      'This store changed in another tab. Your edits are still here. Copy them before reloading the latest design.',
    )
  if ([401, 403, 404].includes(response.status))
    throw Error('Check your sign-in and store access before retrying.')
  if (response.status === 413) throw Error('The image or media library is too large. Try a smaller image.')
  if (response.status === 400) throw Error(payload?.message || 'Review your text and images before saving.')
  throw Error('Could not confirm this change. Check your connection and retry.')
}

export function StudioClient({
  endpoint,
  ...props
}: Omit<StudioProps, 'mutate' | 'upload'> & { endpoint: string }) {
  return (
    <DesignStudio
      {...props}
      mutate={async (command) =>
        read<StudioProps['initial']>(
          await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(command),
          }),
        )
      }
      upload={async (kind, file) =>
        read<string>(
          await fetch(endpoint + '/assets?kind=' + kind, {
            method: 'POST',
            headers: { 'Content-Type': file.type, 'X-Design-Upload': '1' },
            body: file,
          }),
        )
      }
    />
  )
}
