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
  // The sale costs the seat: the board before and after is shown, and the buttons are still in the window.
  await expect(dialog.getByTestId('board-preview')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Vendi' })).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole('button', { name: 'Annulla' })).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: 'Vendi' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Offerte ricevute (0)' })).toBeVisible();
  await expect(page.getByText('Nessuna offerta ricevuta')).toBeVisible();

  await page.getByRole('link', { name: 'Panoramica', exact: true }).click();
  const news = page.locator('.news-line');
  // With a fifth of the company went the seat on its board that a fifth gives.
  await expect(news.nth(0)).toHaveText(/^Non hai più un posto nel consiglio di .+\.$/);
  await expect(news.nth(1)).toHaveText(/^Vendi 100 azioni di .+ a €.+ per azione\.$/);
  await expect(news.nth(2)).toHaveText(/^Un investitore offre €.+ per azione per .+ azioni di .+ che possiedi\.$/);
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

test('a bid is shown against what the shares cost, with the gain or loss it would bring, and so is the sale', async ({ page }) => {
  await openWorld(page, 'bid');
  await page.keyboard.press('4');
  const notice = page.getByTestId('bid-notice');
  await expect(notice).toBeVisible({ timeout: 30_000 });
  await notice.getByRole('link', { name: 'Vedi l’offerta' }).click();
  const card = page.getByTestId('bid-row');
  await expect(card).toContainText(/vuole comprare .+ azioni/);
  for (const title of ['Quanto le hai pagate', 'Quanto ti offrono', /Cosa ci (guadagni|perdi)/]) {
    await expect(card.getByRole('heading', { name: title })).toBeVisible();
  }
  const figure = (label: string) => card.locator('.fact', { hasText: label }).locator('dd');
  await expect(figure('Prezzo medio pagato')).toHaveText(/^€\s[\d.,]+ per azione$/);
  await expect(figure('Pagate in tutto')).toHaveText(/^€\s[\d.,]+$/);
  await expect(figure('Prezzo offerto')).toHaveText(/^€\s[\d.,]+ per azione$/);
  await expect(figure('Incasso').first()).toHaveText(/^€\s[\d.,]+$/);
  await expect(figure('Sul prezzo pagato')).toHaveText(/^[+−][\d.,]+%$/);
  // The shares of this world were given a month ago: too early for a yearly rate, and it is said.
  await expect(figure('Rendimento annuo')).toHaveText('troppo presto per dirlo');
  await expect(figure('Le possiedi da')).toHaveText('1 mese');
  await expect(card.locator('.gain, .loss').first()).toBeVisible();
  // The bid may be for a part of the shares or for all of them: the card says what is left either way.
  await expect(card).toContainText(/Se vendi .+ azioni (te ne restano .+ dell’azienda\)|non ti resta nessuna azione di .+)\./);

  await card.getByRole('button', { name: /^Accetta/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Azioni da vendere').fill('100');
  for (const label of ['Prezzo medio pagato', 'Pagate in tutto', 'Incasso', 'Sul prezzo pagato', 'Rendimento annuo', 'Azioni che ti restano']) {
    await expect(dialog.locator('.fact', { hasText: label })).toBeVisible();
  }
  await dialog.getByRole('button', { name: 'Vendi' }).click();
  await expect(dialog).toHaveCount(0);

  // The portfolio says what each share cost, and the page of the company since when they are held.
  await page.getByRole('navigation').getByRole('link', { name: 'Portafoglio' }).click();
  await expect(page.getByRole('columnheader', { name: 'Per azione' })).toBeVisible();
  await page.getByTestId('portfolio-table').locator('.company-link').first().click();
  await page.getByTestId('action-panel').getByRole('button', { name: 'Vendi azioni' }).click();
  await expect(page.getByTestId('action-panel')).toContainText(/In media €\s[\d.,]+ l’una\. Le possiedi da 1 mese\./);
});
