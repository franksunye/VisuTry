/** @jest-environment node */
import { NON_APPLICATION_PATHS, rejectNonApplicationPath } from '../../cloudflare-router/origin-guard'
import { wwwWorkerRouteMatch } from '../../cloudflare-router/b4-production-routes'

const host = 'https://www.visutry.com'
it('terminates only exact non-application requests on the production host', () => {
  for (const path of NON_APPLICATION_PATHS) {
    expect(wwwWorkerRouteMatch(path, '')?.pattern).toBe('www.visutry.com' + path)
    for (const method of ['GET', 'HEAD']) {
      const res = rejectNonApplicationPath(new Request(host + path, { method }), 'production')
      expect(res?.status).toBe(404)
      expect(res?.body).toBeNull()
      expect(res?.headers.get('cache-control')).toBe('no-store')
    }
    expect(rejectNonApplicationPath(new Request(host + path), 'staging')).toBeNull()
    for (const req of [new Request(host + path, { method: 'POST' }), new Request(host + path + '?variant=x'),
      new Request(host + path + '/child'), new Request('https://other.example' + path)]) {
      expect(rejectNonApplicationPath(req, 'production')).toBeNull()
    }
  }
  for (const path of ['/robots.txt', '/sitemap.xml', '/en', '/en/blog', '/api/auth/session',
    '/en/store/demo', '/api/try-on/submit', '/_next/image', '/.well-known/security.txt']) {
    expect(rejectNonApplicationPath(new Request(host + path), 'production')).toBeNull()
  }
})
