import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openWorld } from './helpers';

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const pause = (page: Page) => page.getByRole('button', { name: 'Pausa' });

test('a round opened by a company of the player stops time, and is told until they subscribe', async ({ page }) => {
  await openWorld(page, 'approved');
  await expect(link(page, '0 decisioni in attesa')).toBeVisible();
  await page.keyboard.press('4');
  const notice = page.getByTestId('round-notice');
  await expect(notice).toContainText('ha aperto un aumento di capitale: puoi sottoscrivere la tua parte entro il 16 feb 2027');
  await expect(pause(page)).toHaveAttribute('aria-pressed', 'true');
  // At the highest speed, on the very day.
  await expect(page.getByTestId('date')).toHaveText('2 gen 2027');
  await expect(page.getByTestId('pending')).toContainText('Aumento di capitale');
  await expect(link(page, '1 decisione in attesa')).toBeVisible();

  // Left unanswered, it is told again shortly before the end, without a second stop.
  await page.keyboard.press('3');
  await expect(notice).toHaveCount(0);
  await expect(notice).toContainText(/non (hai ancora|avevi) sottoscritto la tua parte/, { timeout: 10_000 });
  await expect(page.getByRole('button', { name: '1 mese/s' })).toHaveAttribute('aria-pressed', 'true');
  await expect(notice).toHaveCount(0, { timeout: 10_000 });
  await page.keyboard.press('Space');
  await expect(link(page, '0 decisioni in attesa')).toBeVisible();
});

test('the notice leads to the company, where subscribing settles it', async ({ page }) => {
  await openWorld(page, 'approved');
  await page.keyboard.press('4');
  await page.getByTestId('round-notice').getByRole('link', { name: 'Vai all’azienda' }).click();
  const panel = page.getByTestId('action-panel');
  await expect(panel).toContainText('ricevi solo una parte');
  await expect(panel.getByRole('button', { name: 'Sottoscrivi' })).toBeInViewport({ ratio: 1 });
  await panel.getByLabel('Importo').fill('100.000');
  await panel.getByRole('button', { name: 'Sottoscrivi' }).click();
  await page.getByRole('button', { name: 'Conferma' }).click();
  await expect(panel).toContainText('Fatto: hai messo da parte € 100.000');
  await expect(link(page, '0 decisioni in attesa')).toBeVisible();
  // By the player's clock, not by the days of the game.
  await expect(panel).not.toContainText('Fatto', { timeout: 9_000 });
  await expect(panel).toContainText('Hai messo da parte € 100.000');
});

test('all the dividends are voted with one confirmation, and nothing else', async ({ page }) => {
  await openWorld(page, 'dividends');
  await link(page, 'Decisioni').click();
  await page.getByRole('button', { name: 'Vota a favore di tutte le distribuzioni di dividendi in attesa (10)' }).click();
  await expect(page.getByRole('dialog')).toContainText('10');
  await page.getByRole('button', { name: 'Vota a favore', exact: true }).click();
  await expect(page.getByText('Hai votato a favore di 10 dividendi.')).toBeVisible();
  await expect(link(page, '1 decisione in attesa')).toBeVisible();
  await expect(page.getByRole('button', { name: 'con almeno l’1%' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'con almeno il 10%' }).click();
  await expect(page.getByRole('button', { name: 'con almeno il 10%' })).toHaveAttribute('aria-pressed', 'true');
});

test('open rounds can be put in order by how their price compares with the player’s estimate', async ({ page }) => {
  await openWorld(page, 'selling');
  await link(page, 'Operazioni').click();
  const first = page.getByTestId('open-round').first();
  await page.getByRole('button', { name: 'Confronto' }).click();
  await expect(first).toContainText('sotto la tua stima');
  await page.getByRole('button', { name: 'Confronto' }).click();
  await expect(first).toContainText('sopra la tua stima');

  await page.getByRole('button', { name: 'Tue vendite (3)' }).click();
  await expect(page.getByText('chi compra lo paga solo per un’azienda con buone stelle')).toHaveCount(2);
  await expect(page.getByText('In vendita da più di un anno.')).toHaveCount(1);
});
