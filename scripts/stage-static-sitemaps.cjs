// Isolated build process. Use the actual App Router handlers, including the
// Next image loader for the SEO figures imported by the guide registry.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const readGuideFigures = require('./read-guide-figures.cjs')

const site = 'https://www.visutry.com'
process.env.NEXT_PUBLIC_SITE_URL = site

async function stage(output) {
  const figures = await readGuideFigures()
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
