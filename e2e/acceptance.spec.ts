/** Layer 1 as a whole, in one sitting: every action of a player, and nothing lost by saving, reloading or importing. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dateOf, newGame, openWorld, runUntil } from './helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const goTo = (page: Page, name: string) => page.getByRole('link', { name }).first().click();
const shares = (page: Page) => page.getByLabel('Numero di azioni');

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

async function confirm(page: Page): Promise<void> {
  await button(page, 'Conferma').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Puts the amounts, one each, in the rounds that the player can still enter, those that seek the least first. */
async function subscribe(page: Page, amounts: string[]): Promise<void> {
  const smallestFirst = async () => {
    await goTo(page, 'Operazioni');
    await page.getByRole('button', { name: 'Obiettivo' }).click();
    await expect(page.getByRole('columnheader', { name: 'Obiettivo' })).toHaveAttribute('aria-sort', 'ascending');
  };
  await smallestFirst();
  for (let i = 0, done = 0; done < amounts.length; i++) {
    await page.getByTestId('open-round').nth(i).click();
    await page.getByLabel('Importo').fill(amounts[done]!);
    if (await button(page, 'Sottoscrivi').isEnabled()) {
      await button(page, 'Sottoscrivi').click();
      await confirm(page);
      await expect(page.getByTestId('action-panel')).toContainText('hai messo da parte');
      done++;
    }
    await smallestFirst();
  }
  await expect(button(page, `Tue sottoscrizioni (${amounts.length})`)).toBeVisible();
}

/** Buys shares of the largest listed company, and stays on its page. */
async function buyListed(page: Page): Promise<string> {
  await goTo(page, 'Mercato');
  await button(page, 'In borsa').click();
  // Not before the list has only listed companies: the rows of before the filter stay for a moment.
  const row = page.locator('[data-index]').first();
  await expect(row).toContainText('In borsa');
  await row.locator('.company-link').click();
  await shares(page).fill('10');
  await button(page, 'Compra').click();
  await confirm(page);
  await expect(page.getByTestId('action-panel')).toContainText('Possiedi 10 azioni');
  return page.getByTestId('company-name').innerText();
}

async function sellListed(page: Page, count: string): Promise<void> {
  await button(page, 'Vendi azioni').click();
  await shares(page).fill(count);
  await button(page, 'Vendi').click();
  await confirm(page);
  await expect(page.getByTestId('action-panel')).toContainText('hai venduto');
}

async function voteYes(page: Page): Promise<void> {
  await button(page, 'Favorevole').click();
  await expect(button(page, 'Favorevole')).toHaveAttribute('aria-pressed', 'true');
}

/** All that the player can see of their own: money, holdings, what is waiting, votes. */
async function stateOf(page: Page): Promise<Record<string, string>> {
  const main = page.getByRole('main');
  const state: Record<string, string> = { date: await dateOf(page) };
  for (const id of ['cash', 'net-worth']) state[id] = await page.getByTestId(id).innerText();
  for (const [screen, ready] of [
    ['Portafoglio', page.getByTestId('portfolio-table')],
    ['Decisioni', main.getByText('Recenti')],
    ['Personaggio', main.getByRole('link', { name: 'Vai alla tua carriera' })],
  ] as const) {
    await goTo(page, screen);
    await expect(ready).toBeVisible();
    // The word for a trait comes with the face, which says whether it is of a man or of a woman.
    await expect(main.locator('.trait-badges li').filter({ hasNotText: /\p{L}/u })).toHaveCount(0);
    state[screen] = await main.innerText();
  }
  await goTo(page, 'Operazioni');
  for (const tab of ['Tue sottoscrizioni', 'Tue offerte', 'Tue vendite']) {
    const tabButton = page.getByRole('button', { name: tab });
    await tabButton.click();
    await expect(tabButton).toHaveAttribute('aria-pressed', 'true');
    state[tab] = await main.innerText();
  }
  return state;
}

test('from a new game to a save that gives everything back', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });

  // Money goes into some rounds, for not all of them will find the investors they need: whoever subscribes, none
  // may, in some worlds. One is sure to close: the smallest, where the player alone puts in more than the half it takes.
  await subscribe(page, ['130.000', ...Array.from({ length: 5 }, () => '20.000')]);
  await expect(page.getByTestId('cash')).toHaveText('€ 270.000');

  // A listed share is bought and sold at once. It gives no vote on a dividend any more: that is
  // for the board, where a few shares give no seat (a vote kept through a save is in the test below).
  const listed = await buyListed(page);
  await sellListed(page, '4');
  await expect(page.getByTestId('action-panel')).toContainText('Possiedi 6 azioni');

  // The rounds close: slowly enough to stop before the first of February.
  await runUntil(page, '2027-01-18', '2');
  await goTo(page, 'Portafoglio');
  await expect(page.getByTestId('portfolio-table')).toContainText(listed);
  const stake = page.locator('[data-index]').filter({ hasNotText: 'In borsa' }).first();
  await stake.locator('.company-link').click();
  const company = await page.getByTestId('company-name').innerText();

  // A part of the stake goes up for sale, and another shareholder gets an offer.
  await button(page, 'Vendi azioni').click();
  await shares(page).fill('100');
  await page.getByLabel('Prezzo per azione').fill('1.000');
  await button(page, 'Metti in vendita').click();
  await confirm(page);
  await button(page, 'Offri a un socio').click();
  await page.getByLabel('A chi').selectOption({ index: 1 });
  await shares(page).fill('100');
  await page.getByLabel('Prezzo per azione').fill('0,01');
  await button(page, 'Fai l’offerta').click();
  await confirm(page);

  const before = await stateOf(page);
  expect(before.Portafoglio).toContain(listed);
  expect(before.Portafoglio).toContain(company);
  expect(before['Tue vendite']).toContain(company);
  expect(before['Tue offerte']).toContain(company);

  await button(page, 'Salva').click();
  await expect(page.getByTestId('done-notice')).toHaveText('Partita salvata nel posto 1');
  await page.reload();
  await button(page, 'Continua').click();
  await expect(page.getByTestId('date')).toBeVisible();
  expect(await stateOf(page)).toEqual(before);

  // The save made by hand holds the same, not only the automatic one that «Continua» may have opened.
  await goTo(page, 'Partite');
  await page.getByTestId('slot-1').getByRole('button', { name: 'Carica' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Carica' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('slot-1')).toHaveCount(0);
  expect(await stateOf(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('a game exported, deleted and imported is the same game', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  // A fifth of a company, and the seat on its board that comes with it: the board votes on its CEO.
  await openWorld(page, 'vote');
  await subscribe(page, ['20.000', '20.000']);
  await goTo(page, 'Decisioni');
  // The vote is still open here, and so are the rounds.
  await voteYes(page);
  const before = await stateOf(page);
  expect(before.Decisioni).toContain('Hai votato. Puoi cambiare idea');

  await goTo(page, 'Partite');
  const [download] = await Promise.all([
    page.waitForEvent('download'), button(page, 'Esporta la partita in corso').click(),
  ]);
  const file = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(file);

  await button(page, 'Elimina la partita').click();
  await button(page, 'Elimina tutto').click();
  await expect(page.getByTestId('date')).toHaveCount(0);
  await expect(page.getByTestId('game')).toHaveCount(0);

  await page.getByTestId('import-file').setInputFiles(file);
  await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
  await button(page, 'Continua').click();
  await expect(page.getByTestId('date')).toBeVisible();
  expect(await stateOf(page)).toEqual(before);
  expect(errors).toEqual([]);
});
