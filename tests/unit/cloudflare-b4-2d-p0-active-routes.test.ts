/** @jest-environment node */

import {
  B4_PRODUCTION_PUBLIC_HOST,
  generateB4ProductionWorkerRoutes,
  proposedCloudflareRouteApiPayload,
  routesForPriority,
  wwwWorkerRouteMatch,
} from '../../cloudflare-router/b4-production-routes'

const EXPECTED_UNGATED_P0 = [
  `${B4_PRODUCTION_PUBLIC_HOST}/blog-covers/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/assets/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/images/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/home/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/experience-heroes/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/public-media/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/favicon.ico`,
  `${B4_PRODUCTION_PUBLIC_HOST}/robots.txt`,
  `${B4_PRODUCTION_PUBLIC_HOST}/llms.txt`,
  `${B4_PRODUCTION_PUBLIC_HOST}/api/health`,
  `${B4_PRODUCTION_PUBLIC_HOST}/api/glasses/brands`,
  `${B4_PRODUCTION_PUBLIC_HOST}/api/glasses/categories`,
  `${B4_PRODUCTION_PUBLIC_HOST}/api/glasses/face-shapes`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/face-shape-detector`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/what-glasses-suit-my-face`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/ai-glasses-advisor`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/virtual-glasses-try-on`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/blog/ai-face-analysis-for-glasses-guide`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/brand/gentle-monster`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/store/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/en/c/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/api/store/merchants/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/api/store/public-image/*`,
  `${B4_PRODUCTION_PUBLIC_HOST}/sitemap.xml`,
  `${B4_PRODUCTION_PUBLIC_HOST}/sitemaps/core.xml`,
  `${B4_PRODUCTION_PUBLIC_HOST}/sitemaps/blog.xml`,
  ...['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'].flatMap(locale => [
    `${B4_PRODUCTION_PUBLIC_HOST}/${locale}/blog`,
    `${B4_PRODUCTION_PUBLIC_HOST}/${locale}/blog/eyewear-trends-2026-glasses-sunglasses`,
    ...(locale === 'en' ? [] : [`${B4_PRODUCTION_PUBLIC_HOST}/${locale}/blog/ai-face-analysis-for-glasses-guide`]),
  ]),
  ...['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'].flatMap(locale => [
    `www.visutry.com/${locale}/blog/acetate-vs-plastic-eyeglass-frames-guide`,
    `www.visutry.com/${locale}/blog/best-ai-virtual-glasses-tryon-tools-2025`,
    `www.visutry.com/${locale}/blog/browline-clubmaster-glasses-complete-guide`,
    `www.visutry.com/${locale}/blog/celebrity-glasses-style-guide-2025`,
    `www.visutry.com/${locale}/blog/find-perfect-glasses-online-guide`,
    `www.visutry.com/${locale}/blog/oliver-peoples-finley-vintage-review`,
    `www.visutry.com/${locale}/blog/prescription-glasses-online-shopping-guide-2025`,
    `www.visutry.com/${locale}/blog/prescription-glasses-virtual-tryon-guide`,
    `www.visutry.com/${locale}/blog/tom-ford-luxury-eyewear-guide-2025`,
    `www.visutry.com/${locale}/blog/virtual-try-on-reduce-eyewear-returns`,
    `www.visutry.com/${locale}/what-is-my-face-shape`,
    `www.visutry.com/${locale}/glasses-for-face-shape`,
    `www.visutry.com/${locale}/find-glasses-for-my-face`,
    `www.visutry.com/${locale}/try-glasses-on-photo`,
    ...(locale === 'en' ? [] : [`www.visutry.com/${locale}/face-shape-detector`]),
  ]),
  'www.visutry.com/en/blog/rayban-glasses-virtual-tryon-guide',
  'www.visutry.com/en/face-shapes',
  'www.visutry.com/en/hairstyles-for-face-shape',
  'www.visutry.com/en/face-shape-measurement',
  ...['warby-parker', 'oakley', 'zenni', 'maui-jim', 'miu-miu', 'moscot', 'prada', 'gucci']
    .map(brand => `www.visutry.com/en/brand/${brand}`),
  ...['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'].flatMap(locale => [
    'glasses-guide', 'sunglasses-for-face-shape',
    ...(locale === 'en' ? [] : ['what-glasses-suit-my-face', 'ai-glasses-advisor', 'virtual-glasses-try-on']),
    'compare-glasses-frames', 'faq', 'blog/how-to-choose-glasses-for-your-face',
  ].map(slug => `www.visutry.com/${locale}/${slug}`)),
  ...['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'].flatMap(locale => [
    ...(locale === 'en' ? [] : [`www.visutry.com/${locale}`]),
    `www.visutry.com/${locale}/face-analysis`, `www.visutry.com/${locale}/pricing`,
  ]),
  ...['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'].flatMap(locale => [
    `www.visutry.com/${locale}/try-on/glasses`, `www.visutry.com/${locale}/try-on/glasses/compare`,
  ]),
  'www.visutry.com/en/business',
  'www.visutry.com/en/business/campaigns',
  'www.visutry.com/en/business/commerce-intelligence',
  'www.visutry.com/en/business/examples',
  'www.visutry.com/en/business/integrations',
  'www.visutry.com/en/business/platform',
  'www.visutry.com/en/business/pricing',
  'www.visutry.com/en/business/resources',
  'www.visutry.com/en/business/resources/how-to-choose-eyewear-virtual-try-on-software',
  'www.visutry.com/en/business/resources/how-to-photograph-frames-for-virtual-try-on',
  'www.visutry.com/en/business/resources/ipad-frame-comparison-for-optical-stores',
  'www.visutry.com/en/business/resources/online-frame-gallery-for-optical-stores',
  'www.visutry.com/en/business/resources/share-eyewear-shortlist-after-store-visit',
  'www.visutry.com/en/business/resources/shoppable-lookbook-for-eyewear-brands',
  'www.visutry.com/en/business/resources/show-eyewear-on-different-face-shapes',
  'www.visutry.com/en/business/resources/turn-frame-inventory-into-online-catalog',
  'www.visutry.com/en/business/store',
  ...['oval', 'round', 'square', 'heart', 'diamond', 'oblong', 'triangle'].flatMap(shape => [
    `${B4_PRODUCTION_PUBLIC_HOST}/en/face-shapes/${shape}`, `${B4_PRODUCTION_PUBLIC_HOST}/en/hairstyles-for/${shape}-face`,
  ]),
  ...['en', 'id', 'ar', 'ru', 'de', 'ja', 'es', 'pt', 'fr'].flatMap(locale => [
    `${B4_PRODUCTION_PUBLIC_HOST}/${locale}/glasses-guide/*`,
    `${B4_PRODUCTION_PUBLIC_HOST}/${locale}/style/*`,
    `${B4_PRODUCTION_PUBLIC_HOST}/${locale}/sunglasses-for/*`,
  ]),
  'www.visutry.com/phpinfo.php',
  'www.visutry.com/.env.prod',
  'www.visutry.com/service-account.json',
  'www.visutry.com/config.yml',
  'www.visutry.com/env',
  'www.visutry.com/api/try-on/authorized/*',
  'www.visutry.com/api/face-analysis/authorized/*',
  'www.visutry.com/api/private-upload/stage',
] as const

describe('B4.2D active ungated P0 production routes', () => {
  const all = generateB4ProductionWorkerRoutes()
  const active = routesForPriority('P0', all)
  const payload = proposedCloudflareRouteApiPayload('P0')

  it('activates the reviewed asset, API, HTML, static XML and bounded public routes', () => {
    // Vercel owns the Next frontend; HTML exceptions are limited to the
    // reviewed exact allowlist routes. /_next/static is never generated.
    expect(all).toHaveLength(378)
    expect(all.filter((row) => row.priority === 'P0')).toHaveLength(378)
    expect(active).toHaveLength(378)
    expect(active.map((row) => row.pattern)).toEqual([...EXPECTED_UNGATED_P0])
    expect(active.every((row) => row.priority === 'P0')).toBe(true)
    expect(active.every((row) => row.activationGate === 'none')).toBe(true)
    expect(all.some((row) => row.pattern.includes('/_next/static'))).toBe(false)
    expect(all.some((row) => row.pattern.includes('/_next/'))).toBe(false)
    expect(payload).toHaveLength(378)
    expect(payload.every((row) => row.script === 'visutry-cf-production')).toBe(true)
    expect(payload.every((row) => row.request_limit_fail_open === true)).toBe(true)
  })

  it('keeps P1, P2, roots, non-EN Store/Campaign, Auth, image, and frames off the active set', () => {
    expect(active.some((row) => row.priority === 'P1' || row.priority === 'P2')).toBe(false)
    expect(wwwWorkerRouteMatch('/', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/en', '', active)?.pattern).toBe(`${B4_PRODUCTION_PUBLIC_HOST}/en`)
    expect(wwwWorkerRouteMatch('/en/store', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/en/store/ello-sunglasses', '', active)?.pattern).toBe(`${B4_PRODUCTION_PUBLIC_HOST}/en/store/*`)
    expect(wwwWorkerRouteMatch('/en/c/ello-sunglasses/petite-fit', '', active)?.pattern).toBe(`${B4_PRODUCTION_PUBLIC_HOST}/en/c/*`)
    expect(wwwWorkerRouteMatch('/de/store/ello-sunglasses', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/en/try-on', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/en/face-analysis', '?taskId=test', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/en/pricing', '?payment=success', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/en/auth/signin', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/_next/image', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/_next/static/chunks/app.js', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/api/glasses/frames', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/api/health/foo', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/unknown-crawler-path', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/images', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/imagesfoo', '', active)).toBeNull()
    expect(wwwWorkerRouteMatch('/images/store/store-shopper-experience.png', '', active)?.pattern).toBe(
      `${B4_PRODUCTION_PUBLIC_HOST}/images/*`,
    )
    expect(active.some((row) => row.pattern === `${B4_PRODUCTION_PUBLIC_HOST}/*`)).toBe(false)
  })
})
