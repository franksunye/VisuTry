import { test, expect } from '@playwright/test'

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
  test(`public Try-On handoff preserves parameters at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/en/try-on/glasses?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-test&ignored=1')

    // The first visible hero CTA previously linked back to this exact URL,
    // causing an unauthenticated visitor to loop on the public landing.
    const studio = page.getByRole('region', { name: 'Virtual try-on', exact: true })
    const startLink = studio.getByRole('link', { name: 'Sign in to try on', exact: true })
    const expectedCallback = '/en/try-on/glasses?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-test'
    // There is one personal start action now. Check both the initial state
    // and the state after a visitor explores the local samples.
    await expect(page.locator('main a[href^="/en/auth/signin?callbackUrl="]:visible')).toHaveCount(1)
    const checkHandoff = async () => {
      await expect(startLink).toBeVisible()
      await expect.poll(async () => {
        const href = await startLink.getAttribute('href')
        return href ? new URL(href, 'http://127.0.0.1:3001').searchParams.get('callbackUrl') : null
      }).toBe(expectedCallback)
    }
    await checkHandoff()
    await studio.getByRole('button', { name: 'Rose' }).click()
    await expect(studio.getByRole('img', { name: /^Sample portrait/ })).toHaveAttribute('src', '/assets/consumer15/rose.webp')
    await studio.getByRole('button', { name: 'Show original' }).click()
    await expect(studio.getByRole('img', { name: /^Sample portrait/ })).toHaveAttribute('src', '/assets/consumer15/self.webp')
    await checkHandoff()

    // The offline browser test does not perform Auth0 login; it verifies the
    // actual clicked destination without contacting the external auth provider.
    await page.route('**/en/auth/signin?**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Offline sign-in destination</title>' })
    })
    await startLink.click()
    await expect(page).toHaveURL(/\/en\/auth\/signin\?callbackUrl=/)
    expect(new URL(page.url()).searchParams.get('callbackUrl')).toBe(
      '/en/try-on/glasses?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-test',
    )
  })
}
