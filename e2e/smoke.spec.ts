import { expect, test } from '@playwright/test';

test('app loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Gioco in costruzione')).toBeVisible();
});
