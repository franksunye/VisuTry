// Same URLs in both deployments. Generate only repository-owned images,
// never remote URLs, uploads, Next bundles or user media.
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const sharp = createRequire(import.meta.url)('sharp')
const widths = [64, 96, 128, 256, 384, 640, 828, 1080, 1200]
const sources = ['blog-covers', 'home', 'images/seo', 'assets/glasses-presets', 'assets/marketing', 'assets/face-analysis']

export async function buildPublicMedia(root, output) {
  const manifest = {}
  const directory = path.join(output, 'public-media')
  await fs.rm(directory, { recursive: true, force: true })
  await fs.mkdir(directory, { recursive: true })
  let count = 0
  for (const folder of sources) {
    const base = path.join(root, folder)
    for (const name of (await fs.readdir(base, { recursive: true })).sort()) {
      const src = '/' + folder + '/' + name.split(path.sep).join('/')
      if (!/^\/[a-zA-Z0-9_/-]+\.(jpe?g|webp|png)$/i.test(src)) continue
      if (src.includes('/demo-v1/') || src.endsWith('/visutry-new-logo.png')) continue
      const file = path.join(base, name)
      if (!(await fs.lstat(file)).isFile()) continue
      const input = await fs.readFile(file)
      const id = createHash('sha256').update('v1:').update(input).digest('hex').slice(0, 20)
      const image = sharp(input)
      const meta = await image.metadata()
      if (meta.pages > 1 || !meta.width) continue
      const originalWidth = meta.autoOrient?.width || meta.width
      const variants = []
      for (const width of widths) {
        if (width >= originalWidth) break
        const bytes = await image.clone().rotate().resize({ width, withoutEnlargement: true })
          .webp({ quality: 83, effort: 3 }).toBuffer()
        if (bytes.length >= input.length) continue
        await fs.writeFile(path.join(directory, id + '-' + width + '.webp'), bytes)
        variants.push(width)
        count++
      }
      if (variants.length) manifest[src] = { id, variants }
    }
  }
  console.log('Public image variants:', count, 'for', Object.keys(manifest).length, 'sources')
  return manifest
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const index = '.public-media-index.json'
  await fs.rm(index, { force: true })
  const manifest = await buildPublicMedia('public', 'public')
  await fs.writeFile(index, JSON.stringify(manifest))
}
