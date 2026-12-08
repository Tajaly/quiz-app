import { expect, test } from '@playwright/test';
import { expectNoPageOverflow } from './helpers';

test.use({ locale: 'de-DE', viewport: { width: 375, height: 812 } });

test('uses the browser language and remembers a language change', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.getByRole('button', { name: 'Rennen beitreten', exact: true })).toBeVisible();
  await expect(page.getByLabel('Sprache')).toHaveValue('de');
  await expectNoPageOverflow(page);
  await page.getByLabel('Sprache').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'Join race', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Language')).toHaveValue('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
