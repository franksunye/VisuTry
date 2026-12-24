import { canShareDocument, STATIC_MAPS } from './discovery-documents'

/** Only the production Worker's private asset lookup uses this path. The
 * public URL still goes through the router and its original safety checks. */
export async function readStaticSitemap(
  request: Request, assets: { fetch(request: Request): Promise<Response> },
): Promise<Response | null> {
  const url = new URL(request.url)
  if (!STATIC_MAPS.some(path => path === url.pathname) || !canShareDocument(request, 'xml')) return null
  try {
    const asset = await assets.fetch(new Request(url.origin + '/__discovery' + url.pathname))
    if (asset.status !== 200 || asset.headers.has('set-cookie') || asset.headers.has('location') ||
        !/^(application|text)\/xml\b/i.test(asset.headers.get('content-type') || '')) return null
    const xml = await asset.text()
    const end = url.pathname === '/sitemap.xml' ? '</sitemapindex>' : '</urlset>'
    if (!xml.startsWith('<?xml') || !xml.endsWith(end) || !xml.includes('<loc>https://www.visutry.com/')) return null
    return new Response(request.method === 'HEAD' ? null : xml, {
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, max-age=0, must-revalidate',
        'x-visutry-edge-cache': 'STATIC',
      },
    })
  } catch {
    // Keep the reviewed XML cache and Next origin available on asset failures.
    return null
  }
}
