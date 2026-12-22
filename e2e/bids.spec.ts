import { expect, test } from '@playwright/test';
import { openWorld } from './helpers';

test('a bid for shares of the player stops time, is listed with its terms and can be accepted in part', async ({ page }) => {
  await openWorld(page, 'bid');
  await page.keyboard.press('4');
  const notice = page.getByTestId('bid-notice');
  await expect(notice).toContainText('Hai ricevuto un’offerta per le tue azioni di', { timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Pausa' })).toHaveAttribute('aria-pressed', 'true');
  // At the highest speed, on the very day.
  await expect(page.getByTestId('date')).toHaveText('1 feb 2027');

  await notice.getByRole('link', { name: 'Vedi l’offerta' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Offerte ricevute (1)' })).toHaveAttribute('aria-pressed', 'true');
  const row = page.getByTestId('bid-row');
  await expect(row).toContainText('14 giorni');
  await expect(row).toContainText(/(sotto la|nella|sopra la) tua stima/);

  await row.getByRole('button', { name: /^Accetta/ }).click();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByLabel('Azioni da vendere');
  // All the shares asked for, unless the player says otherwise.
  await expect(field).not.toHaveValue('');
  await expect(dialog).toContainText('Incasso');
  await field.fill('100');
  await expect(dialog).toContainText('Azioni che ti restano');
  await dialog.getByRole('button', { name: 'Vendi' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Offerte ricevute (0)' })).toBeVisible();
  await expect(page.getByText('Nessuna offerta ricevuta')).toBeVisible();

  await page.getByRole('link', { name: 'Panoramica', exact: true }).click();
  const news = page.locator('.news-line');
  await expect(news.nth(0)).toHaveText(/^Vendi 100 azioni di .+ a €.+ per azione\.$/);
  await expect(news.nth(1)).toHaveText(/^Un investitore offre €.+ per azione per .+ azioni di .+ che possiedi\.$/);
});

test('time stops for a bid even with a tiny stake, and the bid is counted next to Operazioni', async ({ page }) => {
  await openWorld(page, 'smallBid');
  const deals = page.getByRole('navigation').getByRole('link', { name: /^Operazioni/ });
  await expect(deals).toHaveText('Operazioni');
  await page.keyboard.press('3');
  await expect(page.getByTestId('bid-notice')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Pausa' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('date')).toHaveText('1 feb 2027');
  await expect(deals).toHaveText('Operazioni1');
});
