// Isolated build process. Use the actual App Router handlers, including the
// Next image loader for the SEO figures imported by the guide registry.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { preProcessFile } = require('typescript')
const { trace } = require('next/dist/trace')
const imageLoader = require('next/dist/build/webpack/loaders/next-image-loader').default

const site = 'https://www.visutry.com'
process.env.NEXT_PUBLIC_SITE_URL = site

async function stage(output) {
  const registry = path.resolve('src/config/combination-visual-seo-assets.ts')
  const figures = new Map()
  for (const { fileName } of preProcessFile(fs.readFileSync(registry, 'utf8')).importedFiles) {
    if (!fileName.endsWith('.png')) continue
    const resourcePath = path.resolve(path.dirname(registry), fileName)
    const result = await imageLoader.call({
      resourcePath,
      rootContext: process.cwd(),
      currentTraceSpan: trace('sitemap-image'),
      // Dev skips generating blur placeholders. Next uses the same src in both modes.
      getOptions: () => ({ compilerType: 'client', isDev: true, basePath: '', assetPrefix: '' }),
      emitFile() {}, // Next owns the files. Never copy client assets to the Worker.
    }, fs.readFileSync(resourcePath))
    const image = JSON.parse(result.replace(/^export default /, '').replace(/;\s*$/, ''))
    assert.match(image.src, /^\/_next\/static\/media\/.+\.png$/)
    figures.set(resourcePath, image)
  }
  assert.ok(figures.size > 0, 'Missing guide image inventory')
  require('tsx/cjs')
  require.extensions['.png'] = (mod, filename) => {
    assert.ok(figures.has(filename), 'Unregistered sitemap image')
    mod.exports = figures.get(filename)
  }
  const maps = [
    ['sitemap.xml', require('../src/app/sitemap.xml/route.ts')],
    ['sitemaps/core.xml', require('../src/app/sitemaps/core.xml/route.ts')],
    ['sitemaps/blog.xml', require('../src/app/sitemaps/blog.xml/route.ts')],
  ]
  for (const [name, route] of maps) {
    assert.equal(route.dynamic, 'force-static')
    const response = await route.GET()
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /^application\/xml/)
    const xml = await response.text()
    assert.ok(xml.startsWith('<?xml') && xml.includes('<loc>' + site + '/'))
    if (name === 'sitemap.xml') {
      for (const group of ['core', 'blog', 'dynamic']) {
        assert.ok(xml.includes('<loc>' + site + '/sitemaps/' + group + '.xml</loc>'))
      }
    } else {
      assert.ok(xml.endsWith('</urlset>') && xml.includes('hreflang="x-default"'))
    }
    if (name === 'sitemaps/core.xml') {
      for (const image of figures.values()) assert.ok(xml.includes(site + image.src), 'Missing Next image URL')
    }
    const file = path.join(output, '__discovery', name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, xml)
    assert.equal(fs.readFileSync(file, 'utf8'), xml)
    console.log('Static XML:', name, Buffer.byteLength(xml), 'bytes')
  }
}

stage(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1 })
