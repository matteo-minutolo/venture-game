import { expect, test } from '@playwright/test';
import { nextToFail } from './doomed';
import { newGame, runUntil } from './helpers';

test('invest in a round and see it in the portfolio', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await newGame(page, { start: 'medium' });
  await expect(page.getByTestId('cash')).toHaveText('€ 500.000');
  await page.getByRole('link', { name: 'Operazioni' }).click();
  await page.getByTestId('open-round').first().click();
  await page.getByLabel('Importo').fill('25.000');
  await expect(page.getByRole('button', { name: 'Sottoscrivi' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Sottoscrivi' }).click();
  await page.getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('cash')).toHaveText('€ 475.000');
  await runUntil(page, '2027-04-01');
  await page.getByRole('link', { name: 'Portafoglio' }).click(); // round closed or refunded: either way no error
  await expect(page.getByTestId('portfolio-table')).toBeVisible();
  expect(errors).toEqual([]);
});

test('company page survives the company ending', async ({ page }) => {
  test.setTimeout(120_000);
  const doomed = nextToFail();
  await newGame(page, { start: 'medium' });
  await page.getByRole('link', { name: 'Mercato' }).click();
  await page.getByRole('searchbox').fill(doomed);
  await page.getByRole('link', { name: doomed, exact: true }).click();
  await expect(page.getByTestId('company-name')).toHaveText(doomed);
  await expect(page.getByTestId('action-panel')).toBeVisible();

  await page.keyboard.press('3');
  await expect(page.getByTestId('company-ended')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('action-panel')).toHaveCount(0);
  await expect(page.getByTestId('company-name')).toHaveText(doomed);
});
