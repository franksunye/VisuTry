/** @jest-environment node */

import fs from 'fs'
import path from 'path'
import {
  B4_PRODUCTION_PUBLIC_HOST,
  generateB4ProductionWorkerRoutes,
  routesForPriority,
  wwwWorkerRouteMatch,
} from '../../cloudflare-router/b4-production-routes'
import { classifyB4ProductionPublicSlice } from '../../cloudflare-router/b4-production-public-slice'
import { COMBINATION_SEARCH_PAGES } from '@/config/search-combination-pages'
import { getLocalizedCombinationSearchPage } from '@/config/search-combination-locales'

const ROOT = path.join(__dirname, '../..')
const OPEN_NEXT_CONFIG = path.join(ROOT, 'open-next.config.ts')
const PACKAGE_JSON = path.join(ROOT, 'package.json')
const POPULATE_SCRIPT = path.join(ROOT, 'scripts/populate-opennext-static-assets-cache.mjs')
const EXPECTED_CACHE_NAME = 'cf-static-assets-incremental-cache'

function classify(pathname: string, method = 'GET') {
  return classifyB4ProductionPublicSlice({
    url: `https://${B4_PRODUCTION_PUBLIC_HOST}${pathname}`,
    method,
    headers: { get() { return null } },
  } as unknown as Request)
}

describe('OpenNext static-assets incremental cache production config', () => {
  it('does not leave defineCloudflareConfig() on the dummy default', () => {
    const source = fs.readFileSync(OPEN_NEXT_CONFIG, 'utf8')
    expect(source).toMatch(/staticAssetsIncrementalCache/)
    expect(source).toMatch(/incrementalCache:\s*staticAssetsIncrementalCache/)
    expect(source).not.toMatch(/export default defineCloudflareConfig\(\s*\)/)
    expect(source).not.toMatch(/incrementalCache:\s*['"]dummy['"]/)
  })

  it('wires populate into the production Cloudflare build path', () => {
    const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON, 'utf8')) as { scripts: Record<string, string> }
    expect(pkg.scripts['build:cloudflare:opennext']).toMatch(/populate-opennext-static-assets-cache\.mjs/)
    expect(fs.existsSync(POPULATE_SCRIPT)).toBe(true)
    const populate = fs.readFileSync(POPULATE_SCRIPT, 'utf8')
    expect(populate).toMatch(/cdn-cgi\/_next_cache/)
    expect(populate).toMatch(/\.open-next\/cache/)
  })

  it('keeps the production Cloudflare build on the traffic-layer asset path', () => {
    const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON, 'utf8')) as { scripts: Record<string, string> }
    expect(pkg.scripts['build:cloudflare']).toBe('node scripts/prepare-cloudflare-assets.mjs')
    expect(pkg.scripts['ci:cloudflare:build']).toBe('npm run build:cloudflare')
    expect(pkg.scripts['build:cloudflare']).not.toMatch(/prisma|next build|opennext/i)

    const worker = fs.readFileSync(path.join(ROOT, 'cloudflare-router/app-host-worker.ts'), 'utf8')
    expect(worker).not.toMatch(/\.open-next\/worker\.js|resolveOpenNextAppWorker|appWorker\.fetch/)
    expect(worker).toMatch(/env\.ASSETS\.fetch\(request\)/)

    const prepare = path.join(ROOT, 'scripts/prepare-cloudflare-assets.mjs')
    expect(fs.existsSync(prepare)).toBe(true)
    expect(fs.readFileSync(prepare, 'utf8')).toMatch(/path\.join\(root, 'public'\)/)
    expect(fs.readFileSync(prepare, 'utf8')).toMatch(/rmSync\(outputRoot/)
  })

  const compiledPath = path.join(ROOT, '.open-next', '.build', 'open-next.config.mjs')
  const compiledConfigCase = fs.existsSync(compiledPath) ? it : it.skip

  compiledConfigCase(
    'compiles to the static-assets incremental cache in the OpenNext build output',
    () => {
      const compiled = fs.readFileSync(compiledPath, 'utf8')
      expect(compiled).toMatch(/cf-static-assets-incremental-cache/)
      expect(compiled).not.toMatch(/incrementalCache:\s*"dummy"/)
    },
  )

  it('keeps the approved P0 families and delegates only canonical discovery documents', () => {
    const all = generateB4ProductionWorkerRoutes()
    const existingP0 = routesForPriority('P0', all)

    expect(existingP0).toHaveLength(378)
    for (const path of ['/en/try-on/glasses', '/ja/try-on/glasses/compare', '/en/business', '/en/business/pricing', '/api/store/merchants/*', '/api/store/public-image/*']) {
      expect(existingP0.some(row => row.pattern === `${B4_PRODUCTION_PUBLIC_HOST}${path}`)).toBe(true)
    }
    for (const path of ['/_next/static/chunks/app.js', '/en/try-on/glasses/compare/result', '/en/business/pilot', '/en/merchant', '/api/store/sessions/photo', '/api/store/results/example']) {
      expect(wwwWorkerRouteMatch(path, '', existingP0)).toBeNull()
    }
    // Only the reviewed guide hub and known detail pages may use snapshots.
    expect(classify('/en/glasses-guide')).toMatchObject({ backend: 'cloudflare', routeClass: 'public-html-offload' })
    expect(classify('/de/glasses-guide/best-rectangle-glasses-for-round-face')).toMatchObject({
      backend: 'cloudflare',
      routeClass: 'public-html-offload',
    })
    expect(classify('/de/glasses-guide/not-a-generated-page').backend).toBe('vercel')
    expect(wwwWorkerRouteMatch('/api/health', '', existingP0)?.pattern).toBe(
      `${B4_PRODUCTION_PUBLIC_HOST}/api/health`,
    )
    for (const path of [
      '/en',
      '/en/face-shape-detector',
      '/en/what-glasses-suit-my-face',
      '/en/ai-glasses-advisor',
      '/en/virtual-glasses-try-on',
      '/en/blog/ai-face-analysis-for-glasses-guide',
      '/en/brand/gentle-monster',
    ]) {
      expect(existingP0.some((row) => row.pattern === `${B4_PRODUCTION_PUBLIC_HOST}${path}`)).toBe(true)
    }
    expect(existingP0.some((row) => row.pattern === `${B4_PRODUCTION_PUBLIC_HOST}/en/glasses-guide/*`)).toBe(true)
  })

  it('keeps adjacent SEO families outside the bounded style route', () => {
    const existingP0 = routesForPriority('P0', generateB4ProductionWorkerRoutes())

    expect(wwwWorkerRouteMatch('/en/style/round-face', '', existingP0)?.pattern).toBe('www.visutry.com/en/style/*')
    expect(classify('/en/style/round-face').backend).toBe('cloudflare')
    expect(wwwWorkerRouteMatch('/en/face-shapes/oval', '', existingP0)?.pattern).toBe('www.visutry.com/en/face-shapes/oval')
    expect(classify('/en/face-shapes/oval').backend).toBe('cloudflare')
    expect(wwwWorkerRouteMatch('/en/sunglasses-for/round', '', existingP0)?.pattern).toBe('www.visutry.com/en/sunglasses-for/*')
    expect(classify('/en/sunglasses-for/round').backend).toBe('vercel')
    expect(classify('/en/sunglasses-for/round-face').backend).toBe('cloudflare')
    for (const pathname of [
      '/en/face-shapes/oval/child',
      '/en/sunglasses-for',
      '/en/hairstyles-for/round',
      '/en/style-explorer',
      '/en/blog/how-to-choose-glasses-for-your-face/draft',
    ]) {
      expect(wwwWorkerRouteMatch(pathname, '', existingP0)).toBeNull()
    }
  })

  it('keeps known Glasses Guide detail slugs valid and unknown slugs closed', () => {
    const glassesGuidePage = require('@/app/[locale]/(public)/glasses-guide/[slug]/page') as {
      dynamic: string
      dynamicParams: boolean
    }
    expect(glassesGuidePage.dynamic).toBe('force-static')
    expect(process.env.CLOUDFLARE_BUILD).toBeUndefined()
    expect(glassesGuidePage.dynamicParams).toBe(false)

    const validSlugs = [
      'best-rectangle-glasses-for-round-face',
      'best-square-glasses-for-round-face',
      'best-browline-glasses-for-round-face',
    ]
    for (const slug of validSlugs) {
      expect(COMBINATION_SEARCH_PAGES.some((page) => page.slug === slug)).toBe(true)
      expect(getLocalizedCombinationSearchPage('en', slug)?.slug).toBe(slug)
      expect(getLocalizedCombinationSearchPage('de', slug)?.slug).toBe(slug)
      expect(getLocalizedCombinationSearchPage('ar', slug)?.slug).toBe(slug)
    }
    expect(getLocalizedCombinationSearchPage('en', 'definitely-invalid-slug')).toBeUndefined()
  })
})
