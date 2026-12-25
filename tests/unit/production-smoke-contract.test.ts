import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.join(__dirname, '../..')
const smoke = fs.readFileSync(path.join(ROOT, 'scripts/production-smoke.mjs'), 'utf8')

describe('production smoke ownership contract', () => {
  it('keeps the exact public HTML allowlist separate from Vercel-owned application HTML', () => {
    expect(smoke).toContain("const cloudflareHtmlRoutes = [")
    for (const route of [
      '/en',
      '/en/what-glasses-suit-my-face',
      '/en/ai-glasses-advisor',
      '/en/virtual-glasses-try-on',
      '/en/brand/gentle-monster',
    ]) {
      expect(smoke).toContain(`{ path: '${route}' }`)
    }
    for (const route of ['/en/face-shape-detector', '/en/blog/ai-face-analysis-for-glasses-guide']) {
      const edge = smoke.slice(smoke.indexOf('const cloudflareHtmlRoutes'), smoke.indexOf('const nextHtmlRoutes'))
      expect(edge).toContain(`{ path: '${route}', discovery: true }`)
    }
    expect(smoke).toContain("const nextHtmlRoutes = [")
    expect(smoke).toContain("{ path: '/en/glasses-guide' }")
    expect(smoke).toContain("{ path: '/en/face-analysis', bodyMarker: /AI Glasses Advisor/i }")
  })

  it('checks canonical discovery HTML at the edge but keeps Flight on Vercel', () => {
    const edge = smoke.slice(smoke.indexOf('const cloudflareHtmlRoutes'), smoke.indexOf('const nextHtmlRoutes'))
    const origin = smoke.slice(smoke.indexOf('const nextHtmlRoutes'), smoke.indexOf('const rscRoutes'))
    const flight = smoke.slice(smoke.indexOf('const rscRoutes'), smoke.indexOf('const protectedApiChecks'))
    for (const path of ['/en/glasses-guide/best-rectangle-glasses-for-round-face', '/fr/style/round-face']) {
      expect(edge).toContain(path)
      expect(origin).not.toContain(path)
      expect(flight).toContain(path)
    }
    expect(smoke).toContain("['/sitemap.xml', '/sitemaps/core.xml', '/sitemaps/blog.xml']")
    expect(smoke).toContain("if (discovery) assertSharedCache(response, path)")
  })

  it('keeps the root locale redirect and Next client graph Vercel-owned', () => {
    expect(smoke).toContain("async function checkLocaleRedirect()")
    expect(smoke).toContain("assertVercelOwnership(response.headers, 'locale redirect /')")
    expect(smoke).toContain("assertVercelOwnership(response.headers, `RSC ${path}`)")
    expect(smoke).toContain("assertVercelOwnership(response.headers, `${label} asset ${assetPath}`)")
    expect(smoke).toContain("x-visutry-router-cache') !== 'public-html-offload'")
  })

  it('supports a distinct verified Vercel-origin producer smoke target', () => {
    expect(smoke).toContain("const smokeTarget = process.env.SMOKE_TARGET || 'public-edge';")
    expect(smoke).toContain("smokeTarget === 'vercel-origin'")
    expect(smoke).toContain('checkNextHtmlAndAssets(route)')
    expect(smoke).toContain('SMOKE_BASE_URL')
  })
})
