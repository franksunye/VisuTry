import { DISCOVERY_FAMILIES, snapshotPaths } from './discovery-documents'

// Narrower than the snapshot manifest. Never include product flows, store
// experiences, checkout or the merchant console in this optimization.
const editorialFamilies = new Set<string>([
  ...DISCOVERY_FAMILIES, 'blog', 'brand', 'faq', 'face-shapes', 'hairstyles-for',
  'hairstyles-for-face-shape', 'face-shape-measurement', 'sunglasses-for-face-shape',
  'what-is-my-face-shape', 'glasses-for-face-shape', 'find-glasses-for-my-face',
  'what-glasses-suit-my-face', 'compare-glasses-frames', 'virtual-glasses-try-on',
])

function onlyUtm(search: string): boolean {
  if (search.length > 768) return false
  const seen = new Set<string>()
  for (const field of search.slice(1).split('&')) {
    // No encoded names, embedded delimiters, empty or duplicate parameters.
    const match = /^(utm_(?:source|medium|campaign|term|content))=(?:[a-zA-Z0-9._~+-]|%20){1,128}$/.exec(field)
    if (!match || seen.has(match[1])) return false
    seen.add(match[1])
  }
  return true
}

function onlyAnalyticsCookies(cookie: string): boolean {
  if (cookie.length > 1024) return false
  const seen = new Set<string>()
  for (const part of cookie.split(';')) {
    const pair = part.trim()
    if (!/^_ga=GA\d\.\d\.\d{1,16}\.\d{1,16}$/.test(pair) &&
        !/^_ga_[A-Z0-9]{6,16}=GS[12]\.\d\.[a-z0-9.$]{1,180}$/.test(pair)) return false
    const name = pair.slice(0, pair.indexOf('='))
    if (seen.has(name)) return false
    seen.add(name)
  }
  return true
}

// Construct a local lookup only. The client keeps its original URL for
// attribution. Never send this request to a fallback or a shared cache.
export function acquisitionSnapshotRequest(request: Request): Request | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const url = new URL(request.url)
  const cookie = request.headers.get('cookie')
  if ((!url.search && cookie === null) || !snapshotPaths.has(url.pathname)) return null
  const [, , family, slug] = url.pathname.split('/')
  if (family && !editorialFamilies.has(family)) return null
  // Exact Worker routes cannot match a query. Do not widen /en to /en*.
  if (url.search && (!slug || !DISCOVERY_FAMILIES.some(name => name === family) || !onlyUtm(url.search))) return null
  if (cookie !== null && !onlyAnalyticsCookies(cookie)) return null
  const headers = new Headers(request.headers)
  headers.delete('cookie')
  url.search = ''
  return new Request(url, { method: request.method, headers })
}
