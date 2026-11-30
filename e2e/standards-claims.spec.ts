import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('the 256-bit metadata names the current release and links primary records', async ({ page }) => {
  // The metadata is independent of the demo computations. Hold the initial
  // AES import so this check leaves automatic recovery idle and inspects only the reading.
  await page.addInitScript(() => {
    SubtleCrypto.prototype.importKey = () => new Promise<CryptoKey>(() => {})
  })
  await page.goto('.')
  const panel = page.locator('.forward-panel')
  await expect(panel).toContainText('3GPP Release 20')
  await expect(panel).toContainText('withdrew the Release 18 and 19 editions')
  await expect(panel).toContainText('does not generate 256-bit output')
  await expect(panel.getByText('NOT KAT-VERIFIED HERE')).toBeVisible()
  await expect(panel.getByRole('cell', { name: 'SNOW 5G', exact: true })).toBeVisible()
  await panel.getByText('Source boundary and non-goals').click()
  for (const [name, id] of [['35.240', '4220'], ['35.243', '4221'], ['35.246', '4224']]) {
    await expect(panel.getByRole('link', { name: `TS ${name}`, exact: true }))
      .toHaveAttribute('href', `https://portal.3gpp.org/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=${id}`)
  }
  await expect(page.locator('#example-verdict-label')).toHaveText('AWAITING RESULT')
  const { violations } = await new AxeBuilder({ page }).include('.forward-panel')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations).toEqual([])
})
