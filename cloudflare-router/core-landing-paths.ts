// Only force-static entry documents. Session state lives behind the client
// boundary; the existing discovery policy rejects cookies, query and Flight.
export function coreLandingPaths(locales: readonly string[]): string[] {
  return locales.flatMap(locale => [
    `/${locale}`,
    `/${locale}/face-analysis`,
    `/${locale}/pricing`,
  ])
}
