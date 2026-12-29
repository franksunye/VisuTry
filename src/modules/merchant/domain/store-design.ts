import { MERCHANT_BRAND_PALETTE } from './merchant-brand-kit'
export type ThemeId = 'A' | 'B' | 'C'
export type Design = {
  t: ThemeId
  name: string
  logo: string
  ink: string
  font: '' | 'Sans' | 'Serif' | 'Display'
  hero: string
  focus: number
  headline: string
  body: string
}
export type DesignFrame = { id: string; name: string; shape: string; imageUrl: string }
export type DesignVersion = { n: number; v: Design; time: string }
export type DesignState = {
  draft: Design
  draftVersion: number
  versions: DesignVersion[]
  syncPending: boolean
}
export type DesignAction = {
  action: 'save' | 'restore' | 'publish' | 'sync'
  draftVersion: number
  publishedVersion: number
  design?: Design
  revision?: number
  requestId: string
}
export const baseDesign = (t: ThemeId = 'B'): Design => ({
  t,
  name: '',
  logo: '',
  ink: '',
  font: '',
  hero: '',
  focus: 50,
  headline: '',
  body: '',
})

export const themes = {
  B: {
    image: '/assets/demo/veyra-hero.webp',
    name: 'Modern',
    tag: 'Everyday retail',
    ink: '#1D4ED8',
    font: 'Sans',
    headline: 'Which pair feels like you?',
    body: 'Meet your AI stylist. Discover frames for your style and see them side by side.',
    cta: 'Find my frames',
  },
  A: {
    image: '/assets/design/luxe.webp',
    name: 'Luxe',
    tag: 'Quiet luxury',
    ink: '#541e26',
    font: 'Serif',
    headline: 'A frame of your own.',
    body: 'Considered shapes, timeless lines. Find the pair that feels uniquely yours.',
    cta: 'Discover your pair',
  },
  C: {
    image: '/assets/design/studio.webp',
    name: 'Studio',
    tag: 'Independent design',
    ink: '#151515',
    font: 'Display',
    headline: 'Frame your point of view.',
    body: 'Distinct silhouettes. Individual style. Try two different looks on the same face.',
    cta: 'Explore the edit',
  },
} as const
export const palette: Record<string, string> = Object.fromEntries(
  MERCHANT_BRAND_PALETTE.map(({ hex, name }) => [hex, name]),
)
export const isTheme = (key: unknown): key is ThemeId => key === 'B' || key === 'A' || key === 'C'

export function resolved(d: Design, storeName: string) {
  const th = themes[d.t]
  return {
    ...d,
    name: d.name.trim() || storeName,
    ink: d.ink || th.ink,
    font: d.font || th.font,
    hero: isTheme(d.hero) ? themes[d.hero].image : d.hero || th.image,
    headline: d.headline.trim() || th.headline,
    body: d.body.trim() || th.body,
    cta: th.cta,
  }
}

export const designAssetPath = '/api/store/design-assets/'
export const designAssetId = (url: string) =>
  url.startsWith(designAssetPath) &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(url.slice(designAssetPath.length))
    ? url.slice(designAssetPath.length)
    : null
function allowedMedia(s: string) {
  return (
    !s ||
    !!designAssetId(s) ||
    /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/merchant-brand\/[a-zA-Z0-9_-]+\/(logo|hero\/[a-zA-Z0-9_-]+)\/[a-zA-Z0-9_-]+\.(png|webp|jpg)$/.test(
      s,
    )
  )
}

// The server additionally validates tenant ownership before save, publish and restore.
export function parseDesign(input: unknown): Design {
  function invalid(): never {
    throw new Error('Invalid store design')
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid()
  const d = input as Design
  if (
    Object.keys(d).length !== Object.keys(baseDesign()).length ||
    !isTheme(d.t) ||
    !Number.isInteger(d.focus) ||
    d.focus < 0 ||
    d.focus > 100
  )
    return invalid()
  for (const [key, max] of Object.entries({
    name: 28,
    headline: 54,
    body: 145,
    ink: 7,
    font: 7,
    logo: 2048,
    hero: 2048,
  })) {
    const value = d[key as keyof Design]
    if (
      typeof value !== 'string' ||
      value.length > max ||
      Array.from(value).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
    )
      return invalid()
  }
  if (
    (d.ink && !MERCHANT_BRAND_PALETTE.some((c) => c.hex === d.ink)) ||
    !['', 'Sans', 'Serif', 'Display'].includes(d.font) ||
    !allowedMedia(d.logo) ||
    (!isTheme(d.hero) && !allowedMedia(d.hero))
  )
    return invalid()
  return {
    t: d.t,
    name: d.name,
    logo: d.logo,
    ink: d.ink,
    font: d.font,
    hero: d.hero,
    focus: d.focus,
    headline: d.headline,
    body: d.body,
  }
}

// Store readiness already checks product identity, image and destination safety.
// Preserve the Store order. Recommendation-only issues do not affect visibility.
export function designPreviewFrames(preview: {
  frames: Array<Omit<DesignFrame, 'imageUrl'> & { imageUrl: string | null }>
  readiness: { blockingIssues: Array<{ frameId: string }> }
}): DesignFrame[] {
  const blocked = new Set(preview.readiness.blockingIssues.map(issue => issue.frameId))
  return preview.frames
    .filter(frame => !blocked.has(frame.id))
    .map(({ id, name, shape, imageUrl }) => ({ id, name, shape, imageUrl: imageUrl || '' }))
}
