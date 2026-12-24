import { canShareDocument, DISCOVERY_LOCALES } from './discovery-documents'

export const blogPaths = new Set(DISCOVERY_LOCALES.flatMap(locale => [
  '/' + locale + '/blog',
  '/' + locale + '/blog/eyewear-trends-2026-glasses-sunglasses',
]))

export function validBlogHtml(path: string, html: string): boolean {
  if (!blogPaths.has(path) || !html.trimEnd().endsWith('</html>') || html.length > 1_500_000 ||
      !html.includes('/_next/static/') || !html.includes('application/ld+json') ||
      !new RegExp('<html\\b[^>]*\\blang="' + path.split('/')[1] + '"', 'i').test(html) ||
      /<meta\b[^>]*\bnoindex\b|NEXT_REDIRECT|NEXT_NOT_FOUND|__next_error__/i.test(html)) return false
  const links = html.match(/<link\b[^>]*>/gi) || []
  const canonical = links.filter(tag => /\brel="canonical"/i.test(tag))
  return canonical.length === 1 && canonical[0].includes('href="https://www.visutry.com' + path + '"') &&
    links.some(tag => /\bhreflang="fr"/i.test(tag))
}

// Read the same deployment's static file only on an eligible edge miss.
// Never forward client headers or expose the storage object's noindex header.
export async function blogSnapshot(
  request: Request,
  assets: { fetch(request: Request): Promise<Response> },
  fetchObject: (path: string) => Promise<Response>,
): Promise<Response | null> {
  const { pathname, origin } = new URL(request.url)
  if (!blogPaths.has(pathname) || !canShareDocument(request, 'html')) return null
  try {
    const marker = await assets.fetch(new Request(origin + '/__discovery/blog-revision.txt'))
    if (marker.status !== 200) return null
    const revision = (await marker.text()).trim()
    if (!/^[a-f0-9]{40}$/.test(revision)) return null
    const object = await fetchObject('/__blog-snapshots' + pathname + '.json')
    if (object.status !== 200 || object.headers.has('set-cookie') || object.headers.has('location') ||
        !/^application\/json\b/i.test(object.headers.get('content-type') || '') ||
        !/\bnoindex\b/i.test(object.headers.get('x-robots-tag') || '')) return null
    const payload = await object.json() as { revision: string; path: string; html: string }
    if (payload.revision !== revision || payload.path !== pathname ||
        typeof payload.html !== 'string' || !validBlogHtml(pathname, payload.html)) return null
    return new Response(payload.html, { headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Vary': 'RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Url, Accept-Encoding',
      'X-Visutry-HTML-Source': 'next-static',
    } })
  } catch {
    return null
  }
}
