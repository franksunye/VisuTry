// Only immutable English marketing pages, never /business/pilot (intent),
// /merchant (workspace), signed previews or automatically added descendants.
export const businessDocuments: ReadonlySet<string> = new Set([
  '/en/business',
  '/en/business/campaigns',
  '/en/business/commerce-intelligence',
  '/en/business/examples',
  '/en/business/integrations',
  '/en/business/platform',
  '/en/business/pricing',
  '/en/business/resources',
  '/en/business/resources/how-to-choose-eyewear-virtual-try-on-software',
  '/en/business/resources/how-to-photograph-frames-for-virtual-try-on',
  '/en/business/resources/ipad-frame-comparison-for-optical-stores',
  '/en/business/resources/online-frame-gallery-for-optical-stores',
  '/en/business/resources/share-eyewear-shortlist-after-store-visit',
  '/en/business/resources/shoppable-lookbook-for-eyewear-brands',
  '/en/business/resources/show-eyewear-on-different-face-shapes',
  '/en/business/resources/turn-frame-inventory-into-online-catalog',
  '/en/business/store',
])

// The English Business layout publishes Open Graph and Twitter metadata,
// without translated alternates or JSON-LD. Keep this contract separate
// from the one for multilingual consumer documents.
export function validBusinessMetadata(path: string, html: string): boolean {
  const end = html.indexOf('</head>')
  if (end < 0) return false
  const head = html.slice(0, end)
  return /<title>[^<]+<\/title>/.test(head) &&
    /<meta name="description" content="[^"]+"/.test(head) &&
    /<meta name="twitter:title" content="[^"]+"/.test(head) &&
    head.includes('<meta name="robots" content="index, follow"') &&
    head.includes('<meta property="og:url" content="https://www.visutry.com' + path + '"') &&
    /<h1\b/.test(html)
}
