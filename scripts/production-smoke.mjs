const baseUrl = (process.env.SMOKE_BASE_URL || 'https://www.visutry.com').replace(/\/$/, '');
const smokeTarget = process.env.SMOKE_TARGET || 'public-edge';
if (smokeTarget !== 'public-edge' && smokeTarget !== 'vercel-origin') {
  throw new Error(`Unsupported SMOKE_TARGET: ${smokeTarget}`);
}

// These are the representative final HTML documents expected to be served
// by the Cloudflare traffic layer. Vercel remains the sole Next.js producer;
// the Worker can serve only the approved Next public document or its cached response.
// Include the seven exact pages plus one canonical sample per discovery family.
const cloudflareHtmlRoutes = [
  { path: '/en', discovery: true },
  { path: '/id', discovery: true },
  { path: '/en/business', discovery: true, business: true },
  { path: '/en/business/pricing', discovery: true, business: true },
  { path: '/en/face-analysis', discovery: true, bodyMarker: /AI Glasses Advisor/i },
  { path: '/en/pricing', discovery: true },
  { path: '/en/try-on/glasses', discovery: true, tryOn: true },
  { path: '/en/try-on/glasses/compare', discovery: true, tryOn: true },
  { path: '/en/glasses-guide', discovery: true },
  { path: '/en/face-shape-detector', discovery: true },
  { path: '/en/what-glasses-suit-my-face', discovery: true },
  { path: '/en/ai-glasses-advisor', discovery: true },
  { path: '/en/virtual-glasses-try-on', discovery: true },
  { path: '/en/blog/ai-face-analysis-for-glasses-guide', discovery: true },
  { path: '/en/brand/gentle-monster', discovery: true },
  { path: '/en/glasses-guide/best-rectangle-glasses-for-round-face', discovery: true },
  { path: '/fr/style/round-face', discovery: true },
  { path: '/en/blog', discovery: true },
  { path: '/fr/blog/eyewear-trends-2026-glasses-sunglasses', discovery: true },
  { path: '/en/hairstyles-for/round-face', discovery: true },
  { path: '/en/sunglasses-for/oval-face', discovery: true },
  { path: '/en/face-shapes/oval', discovery: true },
];

// Application documents that are not in the exact public offload allowlist must
// continue to prove Vercel ownership. Their referenced /_next/static assets must
// also be 200 and Vercel-owned — never a Cloudflare Worker client graph.
const nextHtmlRoutes = [
  { path: '/en/store' },
];

// RSC / Flight navigation is part of the Next client graph and must also be Vercel-owned.
const rscRoutes = [
  '/en/try-on/glasses',
  '/en/try-on/glasses/compare',
  '/en/business',
  '/en',
  '/id',
  '/en/face-analysis',
  '/en/pricing',
  '/en/glasses-guide',
  '/en/glasses-guide/best-rectangle-glasses-for-round-face',
  '/fr/style/round-face',
  '/en/blog',
];

const protectedApiChecks = [
  {
    path: '/api/face-analysis/submit',
    init: { method: 'POST', body: new FormData() },
    expectedStatus: 401,
    label: 'Face Analysis submit auth guard',
  },
  {
    path: '/api/payment/create-session',
    init: {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    },
    expectedStatus: 401,
    label: 'payment checkout auth guard',
  },
];

const attempts = Number(process.env.SMOKE_ATTEMPTS || 6);
const delayMs = Number(process.env.SMOKE_DELAY_MS || 15000);
const userAgent = 'VisuTry-Production-Smoke/2.0';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The Cloudflare Worker annotates responses it owns. Vercel-owned responses must
// NOT carry a Cloudflare Worker ownership header. Vercel origin evidence
// (x-vercel-id / x-vercel-cache) confirms the Next frontend owner.
function assertVercelOwnership(headers, label) {
  const routerBackend = headers.get('x-visutry-router-backend');
  if (routerBackend === 'cloudflare') {
    throw new Error(`${label}: Cloudflare Worker ownership header present (x-visutry-router-backend: cloudflare)`);
  }
  const routerLayer = headers.get('x-visutry-router-layer');
  if (routerLayer === 'layer1-static-asset') {
    throw new Error(`${label}: Cloudflare static-asset ownership header present (x-visutry-router-layer: layer1-static-asset)`);
  }
  const hasVercelEvidence =
    routerBackend === 'vercel' ||
    headers.get('x-vercel-id') != null ||
    headers.get('x-vercel-cache') != null ||
    /vercel/i.test(headers.get('server') || '');
  if (!hasVercelEvidence) {
    throw new Error(`${label}: no Vercel origin evidence (expected x-vercel-id / x-vercel-cache or x-visutry-router-backend: vercel)`);
  }
}

function assertCloudflarePublicHtmlOwnership(headers, label) {
  if (headers.get('x-visutry-router-backend') !== 'cloudflare') {
    throw new Error(`${label}: expected the reviewed Cloudflare public HTML traffic layer`);
  }
  if (headers.get('x-visutry-router-cache') !== 'public-html-offload') {
    throw new Error(`${label}: expected the public-html-offload cache contract`);
  }
}

function extractNextStaticAssets(text) {
  const matches = text.match(/\/_next\/static\/[^"'`)\s\\]+\.(?:js|css)/g) || [];
  return [...new Set(matches)];
}

async function verifyAsset(assetPath, label) {
  const url = `${baseUrl}${assetPath}`;
  const response = await fetch(url, {
    redirect: 'manual',
    headers: { 'user-agent': userAgent },
  });
  if (response.status !== 200) {
    throw new Error(`${label}: asset ${assetPath} returned ${response.status} (expected 200)`);
  }
  const contentType = response.headers.get('content-type') || '';
  if (/text\/html/i.test(contentType)) {
    throw new Error(`${label}: asset ${assetPath} returned HTML content-type "${contentType}" (soft 404 / wrong owner)`);
  }
  assertVercelOwnership(response.headers, `${label} asset ${assetPath}`);
}

async function checkNextHtmlAndAssets({ path, expectedPath = path, bodyMarker }) {
  const url = `${baseUrl}${path}`;
  const expectedUrl = new URL(`${baseUrl}${expectedPath}`);
  const response = await fetch(url, {
    redirect: 'follow',
    headers: { 'user-agent': userAgent },
  });

  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }

  const finalUrl = new URL(response.url);
  if (finalUrl.origin !== expectedUrl.origin || finalUrl.pathname !== expectedUrl.pathname) {
    throw new Error(`${url} resolved to unexpected URL ${response.url}; expected ${expectedUrl.href}`);
  }

  // 1) Next HTML must be Vercel-owned.
  assertVercelOwnership(response.headers, `HTML ${path}`);

  const body = await response.text();
  if (!body || body.length < 100) {
    throw new Error(`${url} returned an unexpectedly small response body`);
  }
  if (/application error|internal server error/i.test(body)) {
    throw new Error(`${url} rendered an application/server error marker`);
  }
  if (bodyMarker && !bodyMarker.test(body)) {
    throw new Error(`${url} did not contain its expected product marker`);
  }

  // 2) Every referenced /_next/static asset must be 200 + non-HTML + Vercel-owned.
  const assets = extractNextStaticAssets(body);
  if (assets.length === 0) {
    throw new Error(`${url} referenced no /_next/static assets; Next HTML is expected to load a client graph`);
  }
  for (const assetPath of assets) {
    await verifyAsset(assetPath, `HTML ${path}`);
  }

  return { status: response.status, finalUrl: response.url, assetCount: assets.length };
}

// Compare the two public responses even on an already warm edge. An HTTP
// retry must not silently skip the comparison. Never print HTML or IDs.
function verifyBlogParity(first, second, firstHeaders, secondHeaders) {
  if (first === second) {
    console.log('Blog parity: identical HTML');
    return;
  }

  const scripts = /<script\b[^>]*>[\s\S]*?<\/script>/gi;
  const source = block => block.match(/^<script\b[^>]*\ssrc=["']([^"']+)["']/i)?.[1] || '';
  const role = block => {
    if (/application\/ld\+json/i.test(block)) return 'JSON-LD';
    if (/\/_next\/|__next_f|__NEXT_DATA__/.test(block)) return 'Next';
    const src = source(block);
    if (src.startsWith('https://static.cloudflareinsights.com/beacon') && block.includes('data-cf-beacon=')) return 'Cloudflare Insights';
    if (src.startsWith('/cdn-cgi/') || src.startsWith('https://challenges.cloudflare.com/')) return 'Cloudflare external';
    if (!src && (block.includes('/cdn-cgi/challenge-platform/') || block.includes('__CF$cv$params'))) return 'Cloudflare inline';
    return src ? 'other external' : 'other inline';
  };

  // Match only metadata from this response. Keep all application source,
  // Next data, SEO, asset references and script order in the comparison.
  function normalize(html, headers) {
    const ray = headers?.get('cf-ray')?.split('-')[0];
    const loader = html.match(/<script\b[^>]*rocket-loader\.min\.js[^>]*data-cf-settings=["']([a-f0-9]{16,64})-/i)?.[1];
    return html.replace(scripts, block => {
      if (loader) block = block.replaceAll(loader + '-', 'cf-loader-');
      if (ray && /^[a-f0-9]{16,32}$/i.test(ray) && !['Next', 'JSON-LD'].includes(role(block))) {
        block = block.replaceAll(ray, 'cf-ray');
      }
      if (role(block) === 'Cloudflare inline') {
        return block.replace(/window\.__CF\$cv\$params\s*=\s*\{[^{}]*\}/g, 'cf-request-parameters');
      }
      if (role(block) === 'Cloudflare Insights') {
        return block.replace(/"rayId"\s*:\s*"[^"]+"/gi, '"rayId":"request"');
      }
      return block;
    });
  }
  const original = first.match(scripts) || [];
  const repeated = second.match(scripts) || [];
  const roles = [...new Set(original.flatMap((block, i) => block === repeated[i] ? [] : [role(block)]))];
  if (normalize(first, firstHeaders) === normalize(second, secondHeaders)) {
    console.log('Blog parity: identical application HTML, request metadata varied in ' + roles.join(', '));
    return;
  }

  // Some edge-managed inline scripts and beacon settings vary independently
  // of the app. Report those separately, retaining source URLs and integrity.
  const edgeOnly = html => html.replace(scripts, block => {
    if (role(block) === 'Cloudflare inline') {
      const paths = block.match(/\/cdn-cgi\/[a-z0-9_./-]+/gi) || [];
      return '<script data-edge="inline">' + paths.join(',') + '</script>';
    }
    if (role(block) === 'Cloudflare Insights') return block.replace(/data-cf-beacon='[^']*'/i, 'data-cf-beacon');
    return block;
  });
  if (edgeOnly(first) === edgeOnly(second)) {
    console.warn('Blog parity: application HTML identical, variable third-party script: ' + roles.join(', '));
    return;
  }

  const fields = {
    metadata: /<(?:title\b[^>]*>[\s\S]*?<\/title|meta\b[^>]*|link\b[^>]*)>/gi,
    jsonld: /<script\b[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi,
    scripts,
    links: /<a\b[^>]*>/gi,
    images: /<img\b[^>]*>/gi,
  };
  const changed = Object.entries(fields).filter(([, pattern]) =>
    JSON.stringify(first.match(pattern)) !== JSON.stringify(second.match(pattern))).map(([name]) => name);
  if (JSON.stringify(extractNextStaticAssets(first)) !== JSON.stringify(extractNextStaticAssets(second))) changed.push('assets');
  const withoutScripts = html => html.replace(fields.scripts, '');
  if (withoutScripts(first) !== withoutScripts(second)) changed.push('document outside scripts');
  throw new Error('Blog parity mismatch in ' + changed.join(', ') + ' (' + roles.join(', ') + ', lengths ' + first.length + '/' + second.length + ')');
}

async function checkCloudflareHtmlAndAssets({ path, bodyMarker, discovery, business, tryOn }) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    redirect: 'follow',
    headers: { 'user-agent': userAgent },
  });

  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
  if (new URL(response.url).origin !== new URL(url).origin || new URL(response.url).pathname !== path) {
    throw new Error(`${url} resolved to unexpected URL ${response.url}`);
  }

  // The Worker is allowed to serve this final HTML, but Vercel remains its
  // canonical producer. The response must carry the exact reviewed edge marker.
  assertCloudflarePublicHtmlOwnership(response.headers, `HTML ${path}`);

  if (discovery) assertSharedCache(response, path);
  if (discovery) {
    console.log('Discovery source ' + path + ': ' + (response.headers.get('x-visutry-html-source') || 'origin'));
    console.log('Discovery storage ' + path + ': ' + (response.headers.get('x-visutry-html-store') || 'canonical')
      + ' revision ' + (response.headers.get('x-visutry-html-revision') || 'none'));
    if (/noindex/i.test(response.headers.get('x-robots-tag') || '')) throw new Error('Unexpected noindex header on ' + path);
  }
  const body = await response.text();
  if (business || tryOn) {
    const canonical = (body.match(/<link\b[^>]*>/gi) || []).filter(tag => /\brel="canonical"/i.test(tag));
    if (response.headers.get('x-visutry-html-store') !== 'cloudflare-assets' ||
        canonical.length !== 1 || !canonical[0].includes('href="https://www.visutry.com' + path + '"') ||
        !body.includes('<meta property="og:url" content="https://www.visutry.com' + path + '"') ||
        !body.includes('<meta name="robots" content="index, follow"') ||
        !/<meta name="description" content="[^"]+"/.test(body) || !/<h1\b/i.test(body) ||
        /<meta\b[^>]*\bnoindex\b/i.test(body)) {
      throw new Error('Snapshot or metadata mismatch on ' + path);
    }
    if (tryOn) {
      const schemas = Array.from(body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
        match => JSON.parse(match[1]));
      if (!schemas.some(item => item['@type'] === 'SoftwareApplication' && item.url === 'https://www.visutry.com' + path) ||
          (!path.endsWith('/compare') && !schemas.some(item => item['@type'] === 'FAQPage' && item.mainEntity?.length))) {
        throw new Error('Missing try-on structured data on ' + path);
      }
    }
  } else if (discovery && response.headers.get('x-visutry-html-source') === 'next-static') {
    const links = body.match(/<link\b[^>]*>/gi) || [];
    const canonical = links.filter(tag => /\brel="canonical"/i.test(tag));
    if (canonical.length !== 1 || !canonical[0].includes('href="https://www.visutry.com' + path + '"') ||
        !links.some(tag => tag.toLowerCase().includes('hreflang="' + path.split('/')[1] + '"') &&
          tag.includes('href="https://www.visutry.com' + path + '"')) ||
        !links.some(tag => /\bhreflang="x-default"/i.test(tag)) ||
        !body.includes('application/ld+json') || /<meta\b[^>]*\bnoindex\b/i.test(body)) {
      throw new Error('Snapshot metadata mismatch on ' + path);
    }
  }
  if (path === '/en/blog') {
    const links = body.match(/<link\b[^>]*>/gi) || [];
    const canonical = links.find(link => /\brel=["']canonical["']/i.test(link));
    if (!canonical || !/\bhref=["']https:\/\/www\.visutry\.com\/en\/blog\/?["']/i.test(canonical)
      || !links.some(link => /\bhreflang=["']fr["']/i.test(link))
      || !/type=["']application\/ld\+json["']/i.test(body)
      || /<meta\b[^>]*\bnoindex\b/i.test(body)) {
      throw new Error('Blog canonical, alternate, JSON-LD or indexing regression');
    }
    if (response.headers.get('x-visutry-edge-cache') !== 'HIT') await sleep(1000);
    const warm = await fetch(url, { redirect: 'manual', headers: { 'user-agent': userAgent } });
    assertCloudflarePublicHtmlOwnership(warm.headers, path);
    assertSharedCache(warm, path);
    if (warm.status !== 200 || warm.headers.get('x-visutry-edge-cache') !== 'HIT') {
      throw new Error('Blog repeat GET did not hit the edge');
    }
    verifyBlogParity(body, await warm.text(), response.headers, warm.headers);
    console.log('Blog HIT verified with canonical, French alternate and JSON-LD');
  }
  if (!body || body.length < 100 || !/<html\b/i.test(body) || !/<head\b/i.test(body)) {
    throw new Error(`${url} returned an unexpectedly small or non-HTML response body`);
  }
  if (/application error|internal server error/i.test(body)) {
    throw new Error(`${url} rendered an application/server error marker`);
  }
  if (bodyMarker && !bodyMarker.test(body)) {
    throw new Error(`${url} did not contain its expected product marker`);
  }

  const assets = extractNextStaticAssets(body);
  if (assets.length === 0) {
    throw new Error(`${url} referenced no /_next/static assets; Next HTML is expected to load a client graph`);
  }
  for (const assetPath of assets) {
    await verifyAsset(assetPath, `HTML ${path}`);
  }

  return { status: response.status, finalUrl: response.url, assetCount: assets.length };
}

function assertSharedCache(response, path) {
  const status = response.headers.get('x-visutry-edge-cache');
  if (!['HIT', 'MISS'].includes(status) || response.headers.has('set-cookie')) {
    throw new Error(`Unexpected shared cache response for ${path}: ${status}`);
  }
  console.log(`Public discovery ${path} -> ${status}`);
}

async function checkMap(path) {
  const response = await fetch(baseUrl + path, {
    redirect: 'manual',
    headers: { 'user-agent': userAgent, accept: 'application/xml' },
  });
  if (response.status !== 200 || !/^(application|text)\/xml\b/i.test(response.headers.get('content-type') || '')) {
    throw new Error(`Expected XML for ${path}, got HTTP ${response.status}`);
  }
  if (smokeTarget === 'vercel-origin') {
    assertVercelOwnership(response.headers, path);
  } else {
    if (response.headers.get('x-visutry-router-cache') !== 'static-sitemap') {
      throw new Error(`Static sitemap ownership mismatch for ${path}`);
    }
    if (response.headers.get('x-visutry-edge-cache') === 'STATIC') {
      if (response.headers.has('set-cookie')) throw new Error('Unexpected sitemap cookie');
      console.log('Static asset delivery ' + path);
    } else {
      assertSharedCache(response, path);
    }
  }
  const body = await response.text();
  if (path === '/sitemap.xml') {
    for (const name of ['core', 'blog', 'dynamic']) {
      if (!body.includes(`<loc>https://www.visutry.com/sitemaps/${name}.xml</loc>`)) {
        throw new Error(`Missing sitemap: ${name}`);
      }
    }
  } else if (!body.includes('<loc>https://www.visutry.com/') || !body.includes('</urlset>')) {
    throw new Error(`Invalid URL set for ${path}`);
  }
  return { status: response.status };
}

async function checkLocaleRedirect() {
  const url = `${baseUrl}/`;
  const response = await fetch(url, {
    redirect: 'manual',
    headers: { 'user-agent': userAgent },
  });
  if (response.status < 300 || response.status >= 400) {
    throw new Error(`${url} returned ${response.status}; expected a locale redirect`);
  }
  const location = response.headers.get('location');
  if (!location || new URL(location, url).pathname !== '/en') {
    throw new Error(`${url} redirected to ${location || '<missing location>'}; expected /en`);
  }
  assertVercelOwnership(response.headers, 'locale redirect /');
  return { status: response.status, finalUrl: location };
}

async function checkRscOwnership(path) {
  const url = `${baseUrl}${path}?_rsc=smoke`;
  const response = await fetch(url, {
    redirect: 'follow',
    headers: {
      'user-agent': userAgent,
      RSC: '1',
      'Next-Router-Prefetch': '1',
      accept: 'text/x-component',
    },
  });

  if (!response.ok) {
    throw new Error(`RSC ${url} returned ${response.status}`);
  }
  // RSC / Flight must be Vercel-owned.
  assertVercelOwnership(response.headers, `RSC ${path}`);

  const contentType = response.headers.get('content-type') || '';
  const body = await response.text();
  // Flight payloads use text/x-component; be lenient but reject an HTML error page.
  if (/application error|internal server error/i.test(body)) {
    throw new Error(`RSC ${url} rendered an application/server error marker`);
  }

  // Any /_next/static assets referenced by the flight payload must resolve.
  for (const assetPath of extractNextStaticAssets(body)) {
    await verifyAsset(assetPath, `RSC ${path}`);
  }

  return { status: response.status, finalUrl: url, contentType };
}

async function checkProtectedApi({ path, init, expectedStatus, label }) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    ...init,
    redirect: 'manual',
    headers: {
      'user-agent': userAgent,
      ...(init.headers || {}),
    },
  });

  if (response.status !== expectedStatus) {
    const body = await response.text();
    throw new Error(
      `${label} expected HTTP ${expectedStatus}, got ${response.status}: ${body.slice(0, 200)}`,
    );
  }

  return { status: response.status };
}

async function retry(label, check) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = await check();
      const extra = result.assetCount != null ? ` (${result.assetCount} assets 200)` : result.finalUrl ? ` (${result.finalUrl})` : '';
      console.log(`✓ ${label} -> ${result.status}${extra}`);
      return;
    } catch (error) {
      lastError = error;
      console.warn(`Attempt ${attempt}/${attempts} failed for ${label}: ${error.message}`);
      if (attempt < attempts) await sleep(delayMs);
    }
  }

  throw lastError;
}

async function run() {
  console.log(`Production smoke target: ${baseUrl} (${smokeTarget})`);
  console.log(smokeTarget === 'vercel-origin'
    ? 'Producer smoke: verified Vercel Production origin; HTML, static assets, RSC, and protected APIs must pass directly.'
    : 'Edge smoke: Vercel is the sole Next.js producer. Exact reviewed public HTML may be served by Cloudflare; static assets and RSC remain Vercel-owned.');

  await retry('locale redirect /', checkLocaleRedirect);

  for (const route of cloudflareHtmlRoutes) {
    if (smokeTarget === 'vercel-origin') {
      await retry(`Vercel HTML+assets ${route.path}`, () => checkNextHtmlAndAssets(route));
    } else {
      await retry(`Cloudflare HTML+assets ${route.path}`, () => checkCloudflareHtmlAndAssets(route));
    }
  }

  for (const route of nextHtmlRoutes) {
    await retry(`HTML+assets ${route.path}`, () => checkNextHtmlAndAssets(route));
  }

  for (const path of rscRoutes) {
    await retry(`RSC ${path}`, () => checkRscOwnership(path));
  }

  for (const path of ['/sitemap.xml', '/sitemaps/core.xml', '/sitemaps/blog.xml']) {
    await retry(`Static sitemap ${path}`, () => checkMap(path));
  }

  for (const check of protectedApiChecks) {
    await retry(check.label, () => checkProtectedApi(check));
  }

  console.log(
    smokeTarget === 'vercel-origin'
      ? 'Producer smoke passed. Verified Vercel Production served the application HTML/static/RSC with 200 responses and protected APIs enforced unauthenticated guards; no authenticated AI generation, credit deduction, or Stripe checkout was invoked.'
      : 'Production smoke passed. Reviewed public HTML is served by the allowed Cloudflare layer, application HTML/static/RSC are Vercel-owned with 200 assets, and unauthenticated guards were verified; no authenticated AI generation, credit deduction, or Stripe checkout was invoked.',
  );
}

run().catch((error) => {
  console.error('Production smoke failed:', error);
  process.exit(1);
});
