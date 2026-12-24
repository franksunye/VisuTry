export type PublicMediaIndex = Record<string, { id: string; variants: number[]; nativeWidth?: number }>

export function publicImageLoader(index: PublicMediaIndex, src: string) {
  if (!src.startsWith('/') || !Object.prototype.hasOwnProperty.call(index, src)) return undefined
  const { id, variants, nativeWidth } = index[src]
  return ({ width }: { width: number }) => {
    const slot = nativeWidth ? Math.min(width, nativeWidth) : width
    return variants.includes(slot) ? `/public-media/${id}-${slot}.webp` : src
  }
}
