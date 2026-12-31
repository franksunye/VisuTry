// This File stays in this tab only. Checkout persistence is still handled by
// the normal Compare upload binding, and only when the customer checks out.
export type ComparePhoto = { file: File; owner: string }
const ttl = 60_000
let pending: (ComparePhoto & { expires: number }) | undefined

export function offerComparePhoto(photo: ComparePhoto) {
  const entry = { ...photo, expires: Date.now() + ttl }
  pending = entry
  setTimeout(() => {
    if (pending === entry) pending = undefined
  }, ttl)
}

export function takeComparePhoto(owner?: string) {
  const entry = pending
  pending = undefined
  if (entry && owner && owner === entry.owner && Date.now() < entry.expires) return entry.file
}
