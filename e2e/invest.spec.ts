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

test('the actions stay in view while something is pending', async ({ page }) => {
  await newGame(page, { start: 'medium' });
  await page.getByRole('link', { name: 'Operazioni' }).click();
  await page.getByTestId('open-round').first().click();
  const submit = (name: string) => page.getByRole('button', { name });
  const inView = async (name: string) => {
    await page.locator('.page').evaluate((e) => (e.scrollTop = 0));
    await expect(submit(name)).toBeInViewport({ ratio: 1 });
  };
  await page.getByLabel('Importo').fill('25.000');
  await submit('Sottoscrivi').click();
  await submit('Conferma').click();
  await expect(page.getByRole('button', { name: 'Ritira' })).toBeVisible();
  await inView('Sottoscrivi');

  await submit('Offri a un socio').click();
  await page.getByLabel('A chi').selectOption({ index: 1 });
  await page.getByLabel('Numero di azioni').fill('100');
  await page.getByLabel('Prezzo per azione').fill('10');
  await submit('Fai l’offerta').click();
  await submit('Conferma').click();
  await expect(page.getByRole('button', { name: 'Ritira' })).toBeVisible();
  await inView('Fai l’offerta');
  await submit('Aumento').click(); // the usual description, longer than the first one
  await inView('Sottoscrivi');

  // As a shareholder, with a right of their own in the next round or not, and shares to sell.
  await submit('Offri a un socio').click();
  await page.getByLabel('A chi').selectOption({ index: 2 });
  await page.getByLabel('Numero di azioni').fill('100');
  await page.getByLabel('Prezzo per azione').fill('10');
  await submit('Fai l’offerta').click();
  await submit('Conferma').click();
  await expect(page.getByRole('link', { name: 'Altre in corso: 1' })).toBeVisible();
  await inView('Fai l’offerta');
  await page.keyboard.press('2');
  await expect(submit('Vendi azioni')).toBeVisible({ timeout: 20_000 }); // an offer was accepted, or the round closed
  await page.keyboard.press('Space');
  if (await submit('Aumento').isVisible()) {
    await submit('Aumento').click();
    await inView('Sottoscrivi');
  }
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
