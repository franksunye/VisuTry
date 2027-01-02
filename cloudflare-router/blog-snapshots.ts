import { businessDocuments, validBusinessMetadata } from './business-public-documents'
import { canShareDocument, englishOnlyHubs, snapshotPaths, tryOnDocuments } from './discovery-documents'

// The Try-On and Compare pages publish localized canonical and Open Graph
// URLs and SoftwareApplication JSON-LD, without editorial hreflang tags.
function validTryOnMetadata(path: string, html: string): boolean {
  const url = 'https://www.visutry.com' + path
  const end = html.indexOf('</head>')
  const head = html.slice(0, end)
  if (end < 0 || !/<title>[^<]+<\/title>/.test(head) || !/<meta name="description" content="[^"]+"/.test(head) ||
      !head.includes('<meta name="robots" content="index, follow"') ||
      !head.includes('<meta property="og:url" content="' + url + '"') ||
      !/<h1\b/.test(html)) return false
  let app = false
  let faq = false
  try {
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const item = JSON.parse(match[1])
      if (item['@type'] === 'SoftwareApplication' && item.url === url) app = true
      if (item['@type'] === 'FAQPage' && item.mainEntity?.length) faq = true
    }
  } catch { return false }
  return app && (path.endsWith('/compare') || faq)
}

export function validSnapshotHtml(path: string, html: string): boolean {
  if (!snapshotPaths.has(path) || !html.trimEnd().endsWith('</html>') || html.length > 1_500_000 ||
      !html.includes('/_next/static/') ||
      !new RegExp('<html\\b[^>]*\\blang="' + path.split('/')[1] + '"', 'i').test(html) ||
      /<meta\b[^>]*\bnoindex\b|NEXT_REDIRECT|NEXT_NOT_FOUND|__next_error__/i.test(html)) return false
  const links = html.match(/<link\b[^>]*>/gi) || []
  const canonical = links.filter(tag => /\brel="canonical"/i.test(tag))
  const href = 'href="https://www.visutry.com' + path + '"'
  if (canonical.length !== 1 || !canonical[0].includes(href)) return false
  if (tryOnDocuments.has(path)) return validTryOnMetadata(path, html)
  if (businessDocuments.has(path)) return validBusinessMetadata(path, html)
  const englishOnly = englishOnlyHubs.has(path) || path.startsWith('/en/face-shapes/') || path.startsWith('/en/hairstyles-for/') ||
    path === '/en/blog/rayban-glasses-virtual-tryon-guide'
  const self = 'hreflang="' + path.split('/')[1] + '"'
  return html.includes('application/ld+json') &&
    links.some(tag => tag.toLowerCase().includes(self) && tag.includes(href)) &&
    links.some(tag => /\bhreflang="x-default"/i.test(tag)) &&
    (englishOnly || links.some(tag => /\bhreflang="fr"/i.test(tag)))
}

async function verifiedPage(response: Response, revision: string, path: string, local: boolean) {
  const headers = response.headers
  if (response.status !== 200 || response.redirected || headers.has('content-range') ||
      /private|no-store/i.test(headers.get('cache-control') || '') ||
      headers.has('set-cookie') || headers.has('location') ||
      !/^application\/json\b/i.test(headers.get('content-type') || '') ||
      (!local && !/\bnoindex\b/i.test(headers.get('x-robots-tag') || ''))) return null
  const page = await response.json() as { revision: string; path: string; html: string }
  if (page.revision !== revision || page.path !== path ||
      typeof page.html !== 'string' || !validSnapshotHtml(path, page.html)) return null
  // Never forward storage headers, request metadata, or the wrapper's noindex.
  return new Response(page.html, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'Vary': 'RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Url, Accept-Encoding',
    'X-Visutry-HTML-Source': 'next-static',
    'X-Visutry-HTML-Store': local ? 'cloudflare-assets' : 'vercel-static',
    'X-Visutry-HTML-Revision': revision.slice(0, 12),
  } })
}

// Only clean documents from the reviewed set may reach either static store.
// No visitor headers, cookies, query strings or dynamic paths on these reads.
export async function discoverySnapshot(
  request: Request,
  assets: { fetch(request: Request): Promise<Response> },
  fetchObject?: (path: string) => Promise<Response>,
): Promise<Response | null> {
  const { pathname, origin } = new URL(request.url)
  if (!snapshotPaths.has(pathname) || !canShareDocument(request, 'html')) return null
  try {
    const marker = await assets.fetch(new Request(origin + '/__discovery/blog-revision.txt'))
    if (marker.status !== 200) return null
    const revision = (await marker.text()).trim()
    if (!/^[a-f0-9]{40}$/.test(revision)) return null
    try {
      const asset = await assets.fetch(new Request(origin + '/__discovery/pages' + pathname + '.json'))
      const local = await verifiedPage(asset, revision, pathname, true)
      if (local) return local
    } catch {
      // A missing, malformed or older bundle cannot replace the canonical fallback.
    }
    if (!fetchObject) return null
    const remote = await fetchObject('/__blog-snapshots' + pathname + '.json')
    return await verifiedPage(remote, revision, pathname, false)
  } catch {
    return null
  }
}
