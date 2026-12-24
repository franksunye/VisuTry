import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { blogPaths, validBlogHtml } from '../cloudflare-router/blog-snapshots'

export function stageBlogSnapshots(root: string, revision: string) {
  // This generated namespace belongs exclusively to the postbuild.
  for (const path of blogPaths) rmSync(join(root, 'public/__blog-snapshots', path + '.json'), { force: true })
  if (!/^[a-f0-9]{40}$/.test(revision)) return 0
  const dist = join(root, '.next')
  const { routes } = JSON.parse(readFileSync(join(dist, 'prerender-manifest.json'), 'utf8'))
  let count = 0
  for (const path of blogPaths) {
    const file = join(dist, 'server/app', path + '.html')
    if (routes[path]?.initialRevalidateSeconds !== false || !existsSync(file)) continue
    const metaFile = file.replace(/\.html$/, '.meta')
    if (!existsSync(metaFile)) continue
    const meta = JSON.parse(readFileSync(metaFile, 'utf8'))
    if ((meta.status && meta.status !== 200) || Object.keys(meta.headers ?? {}).some(
      key => /^(set-cookie|location|x-robots-tag|content-security-policy)$/i.test(key),
    ) || /private|no-store|no-cache/i.test(JSON.stringify(meta.headers ?? {}))) continue
    const html = readFileSync(file, 'utf8')
    if (!validBlogHtml(path, html)) continue
    const dest = join(root, 'public/__blog-snapshots', path + '.json')
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, JSON.stringify({ path, revision, html }))
    count++
  }
  return count
}

if (require.main === module && process.env.VERCEL_ENV === 'production') {
  console.log('Staged Next blog snapshots:', stageBlogSnapshots(process.cwd(), process.env.VERCEL_GIT_COMMIT_SHA || ''))
}
