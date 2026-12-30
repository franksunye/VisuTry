import { blogArt } from '@/config/blog-art'
import { getCombinationVisualSeoAssets } from '@/config/combination-visual-seo-assets'
import { getVisualSeoAssetsForPage } from '@/config/visual-seo-assets'

export const EYEBROW_FIT_IMAGE_PATH = '/images/seo/decisions/glasses-eyebrow-position-guide.svg'

/** Match actual editorial renders; never attach untranslated figures to locale pages. */
export function getEditorialImagePaths(pagePath: string, locale: string): string[] {
  if (locale === 'ar' && pagePath === '/find-glasses-for-my-face') {
    return [blogArt['how-to-choose-glasses-for-your-face'].src]
  }
  if (locale === 'ja' && pagePath === '/find-glasses-for-my-face') {
    return [blogArt['find-perfect-glasses-online-guide'].src]
  }
  // Only include figures rendered in every published edition of these guides.
  for (const slug of [
    'ai-face-analysis-for-glasses-guide',
    'how-to-choose-glasses-for-your-face',
    'find-perfect-glasses-online-guide',
    'prescription-glasses-virtual-tryon-guide',
  ] as const) {
    if (pagePath !== '/blog/' + slug) continue
    const images: string[] = [blogArt[slug].src]
    if (locale === 'en' && slug === 'ai-face-analysis-for-glasses-guide') {
      images.push(blogArt['how-to-choose-glasses-for-your-face'].src)
    }
    return images
  }
  if (locale !== 'en') return []

  const paths = [
    ...getVisualSeoAssetsForPage(pagePath).map((asset) => asset.publicPath),
    ...getCombinationVisualSeoAssets(pagePath).map((asset) => asset.publicPath),
  ]
  if (pagePath === '/glasses-guide/should-glasses-cover-your-eyebrows') {
    paths.push(EYEBROW_FIT_IMAGE_PATH)
  }
  return [...new Set(paths)]
}
