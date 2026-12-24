import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { DEV_PORT, openWorld } from './helpers';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

test('a board meeting is among the decisions, apart from the shareholders’ votes, and the player votes there by head', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'board');
  await link(page, '2 decisioni in attesa').click();
  const meetings = page.getByTestId('board-meetings');
  await expect(meetings.getByRole('heading', { name: 'Riunioni del consiglio' })).toBeVisible();
  const cards = meetings.getByTestId('motion-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Consiglio');
  await expect(cards.first()).toContainText(/Sì 0, no 0 su \d consiglieri/);
  await expect(cards.first()).not.toContainText(/pesa|[{}]|undefined|NaN/);
  // The shareholders have nothing to vote on: their section says so, and holds no card.
  await expect(page.getByTestId('open-motions')).toContainText('Nessuna votazione dei soci aperta');
  await expect(page.getByTestId('open-motions').getByTestId('motion-card')).toHaveCount(0);

  const course = meetings.locator('[data-kind="course"]');
  await expect(course).toContainText(/Il consiglio decide se passare alla rotta «(Crescita|Equilibrio|Utile)»\./);
  await expect(course.locator('.directors li')).not.toHaveCount(0);
  await course.getByRole('button', { name: 'Favorevole' }).click();
  await expect(course.getByRole('button', { name: 'Favorevole' })).toHaveAttribute('aria-pressed', 'true');
  await expect(course).toContainText(/Sì 1, no 0 su \d consiglieri/);
  await expect(course.locator('.directors li.mine')).toContainText('sì');
  await expect(link(page, '1 decisione in attesa')).toBeVisible();
  // On the page of the company the same card carries the same mark.
  await course.getByRole('link').first().click();
  await expect(page.getByTestId('open-motions').locator('[data-body="board"]')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('a shareholder without a seat asks the board for another course, and is told that it waits for the meeting', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'board');
  await link(page, 'Portafoglio').click();
  // The company of which the player has an eighth, wherever the order of the day puts it in the list.
  await page.locator('[data-index]').filter({ hasText: '12,5%' }).locator('.company-link').click();
  const control = page.getByTestId('course-control');
  await expect(control).toBeVisible();
  await expect(page.getByTestId('governance').getByText('Il tuo posto')).toHaveCount(0);
  await control.getByRole('button').first().click();
  await expect(page.getByRole('dialog')).toContainText('Chiedere non è decidere');
  await page.getByRole('button', { name: 'Conferma' }).click();
  await expect(control).toContainText('Già chiesto, in attesa della riunione del 1 apr 2027.');
  for (const button of await control.getByRole('button').all()) await expect(button).toBeDisabled();
  // Nothing to vote on: time was not stopped for it, and it is listed where decisions are.
  await expect(page.getByTestId('decision-notice')).toHaveCount(0);
  await link(page, 'Decisioni').click();
  await expect(page.getByTestId('asked-board')).toContainText('già chiesto, in attesa della riunione del 1 apr 2027');
  expect(errors).toEqual([]);
});

test('subscribing to a round, the player asks for a seat and sees the board before and after', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'seatRound');
  await link(page, 'Portafoglio').click();
  await page.locator('.company-link').first().click();
  const panel = page.getByTestId('action-panel');
  const submit = panel.getByRole('button', { name: 'Sottoscrivi' });
  const dialog = page.getByRole('dialog');
  const preview = dialog.getByTestId('board-preview');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await panel.getByLabel('Importo').fill('1.000.000');
  await panel.getByLabel('Chiedi un posto in consiglio').check();
  // The board before and after is in the confirmation, not in the column: with the seat asked for,
  // the button that subscribes and those that confirm are whole inside the window, small or large.
  for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await expect(panel.getByTestId('board-preview')).toHaveCount(0);
    await expect(submit).toBeInViewport({ ratio: 1 });
    await submit.click();
    await expect(preview).toContainText('Il consiglio oggi');
    await expect(preview).toContainText('Il consiglio dopo');
    await expect(preview.getByText(/^Maggioranza: /)).toHaveCount(2);
    await expect(preview).toContainText('Tuoi: 0');
    await expect(preview).toContainText('Tuoi: 1');
    await expect(preview).toContainText('Se la tua richiesta viene accolta per intero e nessuno sottoscrive più di te.');
    for (const name of ['Conferma', 'Annulla']) {
      await expect(dialog.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    await dialog.getByRole('button', { name: 'Annulla', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  // Too little of the round for the seat: said at once, with the button still in the window,
  // and the board shown before confirming is then without it.
  await panel.getByLabel('Importo').fill('100.000');
  await expect(panel).toContainText('Con questo importo non arrivi al 25% delle nuove quote');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await submit.click();
  await expect(preview).toContainText('Tuoi: 0');
  await expect(preview.getByText('Tuoi: 1')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Annulla', exact: true }).click();
  await panel.getByLabel('Importo').fill('1.000.000');
  await submit.click();
  await expect(preview).toContainText('Tuoi: 1');
  await expect(dialog).toContainText('Posto in consiglio');
  await page.getByRole('button', { name: 'Conferma' }).click();
  await expect(panel).toContainText('Hai chiesto anche un posto in consiglio.');
  await expect(panel.getByLabel('Chiedi un posto in consiglio')).toBeChecked();
  // With a subscription already made, and said above the fields, the button is still in the window.
  await expect(submit).toBeInViewport({ ratio: 1 });
  // No sideways scroll.
  expect(await page.evaluate(() => {
    const scroller = document.querySelector('.page')!;
    return scroller.scrollWidth - scroller.clientWidth;
  })).toBe(0);
  expect(errors).toEqual([]);
});

test('the confirmation of a sale that costs the seat keeps its buttons inside the smallest window', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'holder');
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  await page.getByRole('link', { name: 'Portafoglio' }).first().click();
  await page.locator('[data-index] .company-link').first().click();
  await page.getByRole('button', { name: 'Vendi azioni', exact: true }).click();
  await page.getByLabel('Numero di azioni').fill('100');
  await page.getByLabel('Prezzo per azione').fill('1.000');
  await page.getByRole('button', { name: 'Metti in vendita', exact: true }).click();
  const dialog = page.getByRole('dialog');
  // A fifth of the company less a hundred shares: the seat goes, and the dialog shows the board before and after.
  await expect(dialog.getByTestId('board-preview')).toBeVisible();
  for (const name of ['Conferma', 'Annulla']) {
    await expect(dialog.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
  const box = (await dialog.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(720);
  await dialog.getByRole('button', { name: 'Conferma', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('who has most of the heads settles a board item with one vote, and the game is saved right then', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'control');
  await link(page, '1 decisione in attesa').click();
  const item = page.getByTestId('board-meetings').locator('[data-kind="dividend"]');
  await expect(item).toContainText('Sì 0, no 0 su 5 consiglieri');
  await expect(item).toContainText('Voti con 3 posti: il tuo e quello di chi siede per tuo conto.');
  // Said before the click: there is no taking it back.
  await expect(item).toContainText('Con il tuo voto la proposta passa subito, o è respinta subito: la tua scelta è definitiva.');
  const company = (await item.getByRole('link').first().textContent())!;
  await item.getByRole('button', { name: 'Favorevole' }).click();

  // No day has passed: the item is closed, with three heads of five, and nothing waits any more.
  const recent = page.getByTestId('recent-motion').filter({ hasText: company });
  await expect(recent).toContainText('Approvata');
  await expect(recent).toContainText('Chiusa il 1 gen 2027. Sì 3, no 0 su 5 consiglieri. Hai votato a favore.');
  await expect(page.getByTestId('board-meetings')).toHaveCount(0);
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027');
  await expect(link(page, 'Decisioni')).toBeVisible();

  // The vote that closes an item leaves a game that can be saved at once, by hand and by itself.
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('done-notice')).toHaveText('Partita salvata nel posto 1');
  await expect(page.getByTestId('save-status')).toHaveText('Salvato');
  await expect(page.getByTestId('save-trouble')).toHaveCount(0);
  await page.goto(`http://localhost:${DEV_PORT}/`);
  await page.getByRole('button', { name: 'Continua', exact: true }).click();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027');
  await link(page, 'Decisioni').click();
  await expect(page.getByTestId('recent-motion').filter({ hasText: company }))
    .toContainText('Chiusa il 1 gen 2027. Sì 3, no 0 su 5 consiglieri. Hai votato a favore.');
  await expect(page.getByTestId('board-meetings')).toHaveCount(0);

  // The dividend is paid the day after, and the game goes on.
  await page.keyboard.press('1');
  await expect(page.getByTestId('date')).not.toHaveText('1 gen 2027', { timeout: 20_000 });
  await page.keyboard.press('Space');
  await link(page, 'Panoramica').click();
  await expect(page.locator('.news-line').filter({ hasText: company }).filter({ hasText: /dividendo/i })).not.toHaveCount(0);
  expect(errors).toEqual([]);
});
