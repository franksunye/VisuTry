import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { packDiscovery } from './discovery-transfer'
import { snapshotPaths } from '../cloudflare-router/discovery-documents'
import { validSnapshotHtml } from '../cloudflare-router/blog-snapshots'

export function stageDiscoverySnapshots(root: string, revision: string) {
  // This generated namespace belongs exclusively to the postbuild.
  for (const path of snapshotPaths) rmSync(join(root, 'public/__blog-snapshots', path + '.json'), { force: true })
  if (!/^[a-f0-9]{40}$/.test(revision)) return 0
  const dist = join(root, '.next')
  const { routes } = JSON.parse(readFileSync(join(dist, 'prerender-manifest.json'), 'utf8'))
  const staged: Record<string, number> = {}
  const exported: string[] = []
  const directory = join(root, 'public/__blog-snapshots')
  rmSync(join(directory, 'discovery-v1.json'), { force: true })
  for (const path of snapshotPaths) {
    const file = join(dist, 'server/app', path + '.html')
    if (routes[path]?.initialRevalidateSeconds !== false || !existsSync(file)) continue
    const metaFile = file.replace(/\.html$/, '.meta')
    if (!existsSync(metaFile)) continue
    const meta = JSON.parse(readFileSync(metaFile, 'utf8'))
    if ((meta.status && meta.status !== 200) || Object.keys(meta.headers ?? {}).some(
      key => /^(set-cookie|location|x-robots-tag|content-security-policy)$/i.test(key),
    ) || /private|no-store|no-cache/i.test(JSON.stringify(meta.headers ?? {}))) continue
    const html = readFileSync(file, 'utf8')
    if (!validSnapshotHtml(path, html)) continue
    const dest = join(root, 'public/__blog-snapshots', path + '.json')
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, JSON.stringify({ path, revision, html }))
    const family = path.split('/')[2]
    staged[family] = (staged[family] || 0) + 1
    exported.push(path)
  }
  console.log('Validated static HTML by family', staged)
  if (exported.length) packDiscovery(directory, revision, exported)
  return exported.length
}

if (require.main === module && process.env.VERCEL_ENV === 'production') {
  console.log('Staged Next discovery snapshots:', stageDiscoverySnapshots(process.cwd(), process.env.VERCEL_GIT_COMMIT_SHA || ''))
}
