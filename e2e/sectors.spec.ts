import { expect, test } from '@playwright/test';
import { newGame } from './helpers';

test('every sector shows its phase, leads to its companies, and changing it is news', async ({ page }) => {
  await newGame(page, { start: 'medium' });
  await page.getByRole('link', { name: 'Settori' }).click();
  const rows = page.locator('[role=row]:has([data-testid=phase])');
  await expect(rows).toHaveCount(14);
  const name = (await rows.first().getByRole('link').textContent())!;
  const phase = (await rows.first().getByTestId('phase').textContent())!;

  await rows.first().getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mercato');
  await expect(page.locator('[role=row] .sector').first()).toHaveText(name);
  await page.locator('a.company-link').first().click();
  await expect(page.getByTestId('phase').first()).toHaveText(`Settore: ${phase.toLowerCase()}`);

  // In two years some sector or other changes phase.
  await page.keyboard.press('4');
  await expect(page.getByTestId('date')).toContainText('2029', { timeout: 60_000 });
  await page.keyboard.press('Space');
  await page.getByRole('link', { name: 'Notizie' }).click();
  await page.getByRole('button', { name: 'Settori', exact: true }).click();
  await expect(page.getByText(/: il settore (è in pieno boom|attraversa un buon momento|torna alla normalità|rallenta|entra in crisi)\./).first()).toBeVisible();
});
