// Build only. Use the same Next image identities in the sitemap and the
// responsive derivative manifest. Never copy a Next client asset.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { preProcessFile } = require('typescript')
const { trace } = require('next/dist/trace')
const imageLoader = require('next/dist/build/webpack/loaders/next-image-loader').default

module.exports = async function readGuideFigures() {
  const registry = path.resolve('src/config/combination-visual-seo-assets.ts')
  const figures = new Map()
  for (const { fileName } of preProcessFile(fs.readFileSync(registry, 'utf8')).importedFiles) {
    if (!fileName.endsWith('.png')) continue
    assert.match(fileName, /^\.\.\/\.\.\/assets\/visual-seo\/B[0-9]+\/source\/VSEO-[a-zA-Z0-9_-]+\.png$/)
    const resourcePath = path.resolve(path.dirname(registry), fileName)
    assert.ok(fs.lstatSync(resourcePath).isFile(), 'Expected a tracked guide image')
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
  return figures
}
