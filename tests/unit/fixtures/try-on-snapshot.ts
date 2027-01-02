// These two localized landings use canonical, Open Graph and app JSON-LD.
// Unlike editorial pages they do not currently publish alternate links.
export function tryOnSnapshot(path: string) {
  const url = 'https://www.visutry.com' + path
  const locale = path.split('/')[1]
  const faq = path.endsWith('/compare') ? '' :
    '<script type="application/ld+json">{"@type":"FAQPage","mainEntity":[{"@type":"Question"}]}</script>'
  return `<html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}"><head>
    <title>Glasses</title><meta name="description" content="Try-on">
    <meta name="robots" content="index, follow"><meta property="og:url" content="${url}">
    <link rel="canonical" href="${url}"><script src="/_next/static/app.js"></script>
    </head><body><h1>${path}</h1>
    <script type="application/ld+json">{"@type":"SoftwareApplication","url":"${url}"}</script>
    ${faq}</body></html>`
}
