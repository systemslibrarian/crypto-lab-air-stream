import { expect, test } from '@playwright/test'

const links = [
  ['doi:10.1007/978-3-319-01854-6_51', 'https://doi.org/10.1007/978-3-319-01854-6_51'],
  ['doi:10.1007/978-3-642-17650-0_13', 'https://doi.org/10.1007/978-3-642-17650-0_13'],
  ['doi:10.6028/NIST.SP.800-38A', 'https://doi.org/10.6028/NIST.SP.800-38A'],
  ['doi:10.1109/SP.2019.00006', 'https://doi.org/10.1109/SP.2019.00006'],
  ['doi:10.1007/978-3-642-34704-7_20', 'https://doi.org/10.1007/978-3-642-34704-7_20'],
  ['doi:10.1145/1180405.1180435', 'https://doi.org/10.1145/1180405.1180435'],
  ['doi:10.46586/tosc.v2019.i3.1-42', 'https://doi.org/10.46586/tosc.v2019.i3.1-42'],
  ['Official source (no DOI)', 'https://eprint.iacr.org/2021/1439'],
] as const

test('Further reading is visible outside main in pinned order on initial load and with Challenge selected', async ({ page }) => {
  await page.goto('.')
  const section = page.locator('#further-reading')
  await expect(section).toBeVisible()
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible()
  expect(await section.evaluate((node) => node.closest('main'))).toBeNull()
  const rendered = section.locator('li > a')
  await expect(rendered).toHaveCount(links.length)
  await expect(rendered).toHaveText(links.map(([text]) => text))
  for (const [index, [, href]] of links.entries()) await expect(rendered.nth(index)).toHaveAttribute('href', href)
  await page.goto('./#challenge')
  await expect(page.locator('#student-code')).toBeVisible()
  await expect(section).toBeVisible()
})
