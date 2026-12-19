export type PublicMediaIndex = Record<string, { id: string; variants: number[] }>

export function publicImageLoader(index: PublicMediaIndex, src: string) {
  if (!src.startsWith('/') || !Object.prototype.hasOwnProperty.call(index, src)) return undefined
  const { id, variants } = index[src]
  return ({ width }: { width: number }) => variants.includes(width)
    ? `/public-media/${id}-${width}.webp`
    : src
}
