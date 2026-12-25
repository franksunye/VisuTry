// Non-application paths observed in the origin report. No suffix rules,
// user-agent rules, challenges, or wildcard interception of genuine traffic.
export const NON_APPLICATION_PATHS = [
  '/phpinfo.php', '/.env.prod', '/service-account.json', '/config.yml', '/env',
] as const

export function rejectNonApplicationPath(request: Request, environment: string | undefined): Response | null {
  if (environment !== 'production' || !['GET', 'HEAD'].includes(request.method)) return null
  const url = new URL(request.url)
  if (url.origin !== 'https://www.visutry.com' || url.search ||
      !NON_APPLICATION_PATHS.some(path => path === url.pathname)) return null
  return new Response(null, {
    status: 404,
    headers: { 'Cache-Control': 'no-store', 'X-Visutry-Origin': 'edge-rejected' },
  })
}
