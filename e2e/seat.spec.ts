/**
 * Seats on a board that are won and lost by real deals, from the form to the board as it
 * then stands: a purchase from a shareholder, a round with its protected seat, a trade
 * in the stock market.
 */
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { DEV_PORT, openWorld, runUntil, widenFont, widthOfFont } from './helpers';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** The page of the one company the player holds. */
async function openMine(page: Page): Promise<Locator> {
  await link(page, 'Portafoglio').click();
  await page.locator('[data-index] .company-link').first().click();
  const governo = page.getByTestId('governance');
  await expect(governo).toBeVisible();
  return governo;
}

/** A confirmation that shows the board before and after: all of it, buttons included, is inside the smallest window. */
async function expectWholeInWindow(page: Page, confirm = 'Conferma'): Promise<Locator> {
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('board-preview')).toBeVisible();
  for (const name of [confirm, 'Annulla']) {
    await expect(dialog.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
  const box = (await dialog.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(720);
  return dialog;
}

test('shares really bought bring most of the heads of a board; the vote that follows is won with them, and a save keeps it all', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await openWorld(page, 'majority');
  const governo = await openMine(page);
  const company = (await page.getByTestId('company-name').textContent())!;
  await expect(governo).toContainText('Hai 2 posti in questo consiglio.');
  await expect(governo).toContainText('Maggioranza: nessuno');
  await expect(governo.locator('.course-control')).toBeVisible();

  // The offer to the fund that holds a sixth, first of the list, for an eighth of the company: the confirmation shows the board it would leave.
  const holding = (await page.getByTestId('action-panel').getByText(/Possiedi [\d.]+ azioni \(45,0%\)/).textContent())!;
  const mine = Number(/Possiedi ([\d.]+) azioni/.exec(holding)![1]!.replaceAll('.', ''));
  await button(page, 'Offri a un socio').click();
  await page.getByLabel('A chi').selectOption({ index: 1 });
  await page.getByLabel('Numero di azioni').fill(String(Math.round(mine / 0.45 / 8)));
  await page.getByLabel('Prezzo per azione').fill('180');
  await button(page, 'Fai l’offerta').click();
  const dialog = await expectWholeInWindow(page);
  const preview = dialog.getByTestId('board-preview');
  await expect(preview).toContainText('Tuoi: 2');
  await expect(preview).toContainText('Tuoi: 3');
  await expect(preview).toContainText('Maggioranza: investitori');
  // That board is not voting, and the player sits on it: no "if" about a vote.
  await expect(preview).not.toContainText('Se il consiglio sta votando');
  await dialog.getByRole('button', { name: 'Conferma' }).click();
  await expect(dialog).toHaveCount(0);
  const waiting = page.getByTestId('action-panel').getByText(/Risponde entro il \d+ gen 2027\./);
  const answerDay = /entro il (\d+) gen/.exec((await waiting.textContent())!)![1]!.padStart(2, '0');

  // The fund accepts: the board is the one that was shown, and a notice says so without stopping time.
  await runUntil(page, `2027-01-${answerDay}`, '2');
  await expect(page.getByTestId('seat-notice')).toContainText(`Hai un posto in più nel consiglio di ${company}: ora sono 3.`);
  await expect(page.getByTestId('action-panel')).toContainText(/Possiedi [\d.]+ azioni \(57,\d%\)/);
  await expect(governo).toContainText('Hai 3 posti in questo consiglio.');
  await expect(governo).toContainText('Fondatori 0, investitori 3, indipendenti 2');
  await expect(governo).toContainText('Maggioranza: investitori');
  await expect(governo.getByTestId('board-seats').locator('li')).toHaveCount(5);
  await page.getByTestId('seat-notice').getByRole('button', { name: 'Chiudi' }).click();

  // Asking for another course is not deciding it: the item waits for the meeting, and with most of the heads
  // behind it the Chair may not put it off.
  await expect(governo).toContainText('Equilibrio');
  await governo.getByRole('button', { name: 'Chiedi «Crescita»' }).click();
  await expect(page.getByRole('dialog')).toContainText('Chiedere non è decidere');
  await button(page, 'Conferma').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await link(page, 'Decisioni').click();
  const item = page.getByTestId('board-meetings').locator('[data-kind="course"]');
  await expect(item).toContainText('Se ne discute nella riunione del 1 apr 2027.');
  await expect(item).toContainText('Lo chiede la maggioranza dei consiglieri: il Presidente non può rinviarlo.');
  await expect(item).toContainText('Voti con 3 posti: il tuo e quello di chi siede per tuo conto.');
  await expect(item.getByRole('button', { name: 'Favorevole' })).toHaveCount(0);

  // Time stops by itself on the day the board meets to vote on it: the one first said.
  await page.keyboard.press('3');
  await expect(page.getByTestId('decision-notice')).toBeVisible({ timeout: 90_000 });
  await expect(button(page, 'Pausa')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('date')).toHaveText('1 apr 2027');
  await expect(item).not.toContainText('Rinviato');
  await expect(item).toContainText('Con il tuo voto la proposta passa subito');
  await expect(item).toContainText('Sì 0, no 0 su 5 consiglieri');

  // One click: three heads of five. Without the shares bought they would have been two.
  await item.getByRole('button', { name: 'Favorevole' }).click();
  const recent = page.getByTestId('recent-motion').filter({ hasText: company });
  await expect(recent).toContainText('Approvata');
  await expect(recent).toContainText('Chiusa il 1 apr 2027. Sì 3, no 0 su 5 consiglieri. Hai votato a favore.');
  await expect(item).toHaveCount(0);

  // Saved on the spot, with the vote just closed, and again once the new course is in force.
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('done-notice')).toHaveText('Partita salvata nel posto 1');
  await runUntil(page, '2027-04-03', '1');
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('done-notice')).toHaveText('Partita salvata nel posto 1');
  const date = await page.getByTestId('date').textContent();
  await expect(page.getByTestId('save-status')).toHaveText('Salvato');

  await page.goto(`http://localhost:${DEV_PORT}/`);
  await button(page, 'Continua').click();
  await expect(page.getByTestId('date')).toHaveText(date!);
  await link(page, 'Decisioni').click();
  await expect(page.getByTestId('recent-motion').filter({ hasText: company })).toContainText('Sì 3, no 0 su 5 consiglieri. Hai votato a favore.');
  const again = await openMine(page);
  await expect(again).toContainText('Hai 3 posti in questo consiglio.');
  await expect(again).toContainText('Crescita: ');
  await expect(again).toContainText('dal apr 2027');
  await expect(again.getByRole('button', { name: 'Chiedi «Crescita»' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a round subscribed with a seat asked for ends in a protected seat on the board, and the player is told', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'seatRound');
  const governo = await openMine(page);
  const company = (await page.getByTestId('company-name').textContent())!;
  await expect(governo.getByText('Il tuo posto')).toHaveCount(0);
  const panel = page.getByTestId('action-panel');
  // Seven tenths of what the company seeks: more than anybody else puts in.
  await panel.getByLabel('Importo').fill('1.400.000');
  await panel.getByLabel('Chiedi un posto in consiglio').check();
  // The board before and after is shown in the confirmation: the button that leads there and the
  // confirmation itself are whole inside the smallest window.
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  await expect(panel.getByRole('button', { name: 'Sottoscrivi' })).toBeInViewport({ ratio: 1 });
  await panel.getByRole('button', { name: 'Sottoscrivi' }).click();
  const dialog = page.getByRole('dialog');
  const preview = dialog.getByTestId('board-preview');
  await expect(preview).toContainText('Tuoi: 0');
  await expect(preview).toContainText('Tuoi: 1');
  await expect(preview).toContainText('Se la tua richiesta viene accolta per intero e nessuno sottoscrive più di te.');
  await expect(dialog).toContainText('Posto in consiglio');
  await expect(dialog).toContainText('richiesto');
  for (const name of ['Conferma', 'Annulla']) {
    await expect(dialog.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
  await dialog.getByRole('button', { name: 'Conferma' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(panel).toContainText('Hai chiesto anche un posto in consiglio.');
  // Asked for, not had: until the round closes the board is as it was.
  await expect(governo.getByText('Il tuo posto')).toHaveCount(0);

  // The round closes on 15 February: the notice of the seat comes that day and does not stop time.
  await runUntil(page, '2027-02-16', '2');
  await expect(page.getByTestId('seat-notice')).toContainText(`Hai ottenuto un posto nel consiglio di ${company}.`);
  const mine = governo.getByTestId('board-seats').locator('li').filter({ hasText: 'Il tuo posto' });
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText('da investitore');
  await expect(governo).toContainText('Hai 1 posto in questo consiglio.');
  // Far less than the fifth that gives a seat by stake: this one came with the round.
  await expect(panel).toContainText(/Possiedi [\d.]+ azioni \([3-6],\d%\)/);
  await link(page, 'Panoramica').click();
  await expect(page.locator('.news-line').filter({ hasText: `nel consiglio di ${company}` })).not.toHaveCount(0);

  // The seat is in the save too.
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('done-notice')).toHaveText('Partita salvata nel posto 1');
  await page.goto(`http://localhost:${DEV_PORT}/`);
  await button(page, 'Continua').click();
  const again = await openMine(page);
  await expect(again.getByTestId('board-seats').locator('li').filter({ hasText: 'Il tuo posto' })).toContainText('da investitore');
  expect(errors).toEqual([]);
});

test('with a wider font too, all that a round asks for can be pressed in the smallest window', async ({ page }) => {
  await widenFont(page);
  await openWorld(page, 'seatRound');
  await openMine(page);
  expect(await widthOfFont(page)).toBeCloseTo(1.15, 2);
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  const panel = page.getByTestId('action-panel');
  const subscribe = panel.getByRole('button', { name: 'Sottoscrivi' });
  await panel.getByLabel('Chiedi un posto in consiglio').check();
  // Too little for the seat, which is said; then enough.
  await panel.getByLabel('Importo').fill('100.000');
  await expect(panel.locator('.seat-warning')).toBeVisible();
  await expect(subscribe).toBeInViewport({ ratio: 1 });
  await panel.getByLabel('Importo').fill('1.200.000');
  await expect(panel.locator('.seat-warning')).toHaveCount(0);
  await expect(subscribe).toBeInViewport({ ratio: 1 });
  // Without covering anything; and if there is more above it, as with real names, it stays in view all the same.
  const bottom = async () => {
    const { y, height } = (await subscribe.boundingBox())!;
    return y + height;
  };
  expect(await bottom()).toBeLessThanOrEqual(690);
  await page.setViewportSize({ width: 1280, height: 660 });
  await expect(subscribe).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1280, height: 720 });
  await subscribe.click();
  await expectWholeInWindow(page);
});

test('in the stock market a small sale costs the seat and buying back wins it again; both confirmations fit the smallest window', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'listedSeat');
  const governo = await openMine(page);
  const company = (await page.getByTestId('company-name').textContent())!;
  const panel = page.getByTestId('action-panel');
  await expect(governo).toContainText('Hai 1 posto in questo consiglio.');

  await button(page, 'Vendi azioni').click();
  await panel.getByLabel('Numero di azioni').fill('200');
  await button(page, 'Vendi').click();
  const selling = await expectWholeInWindow(page);
  await expect(selling.getByTestId('board-preview')).toContainText('Tuoi: 1');
  await expect(selling.getByTestId('board-preview')).toContainText('Tuoi: 0');
  await selling.getByRole('button', { name: 'Conferma' }).click();
  await expect(selling).toHaveCount(0);
  // Told with the answer to the sale itself: no day has passed.
  await expect(page.getByTestId('seat-notice')).toContainText(`Hai perso il posto nel consiglio di ${company}.`);
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027');
  await expect(governo.getByText('Il tuo posto')).toHaveCount(0);

  await button(page, 'Compra azioni').click();
  await panel.getByLabel('Numero di azioni').fill('200');
  await button(page, 'Compra').click();
  const buying = await expectWholeInWindow(page);
  await expect(buying.getByTestId('board-preview')).toContainText('Tuoi: 0');
  await expect(buying.getByTestId('board-preview')).toContainText('Tuoi: 1');
  // Without a seat the player is not told whether that board is voting: the seat is promised with an "if".
  await expect(buying.getByTestId('board-preview')).toContainText('Se il consiglio sta votando');
  await buying.getByRole('button', { name: 'Conferma' }).click();
  await expect(buying).toHaveCount(0);
  // The day is back where it began, and the log has nothing to say of it; the notice on the screen follows the seat all the same.
  await expect(page.getByTestId('seat-notice')).toHaveCount(1);
  await expect(page.getByTestId('seat-notice')).toContainText(`Hai ottenuto un posto nel consiglio di ${company}.`);
  await expect(governo).toContainText('Hai 1 posto in questo consiglio.');
  expect(errors).toEqual([]);
});
