import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { nextToFail } from './doomed';
import { dateOf, newGame, openWorld, runTill } from './helpers';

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
  // An offer for the shares just bought may stop time on the way: it can wait.
  await expect.poll(async () => {
    const paused = await page.getByRole('button', { name: 'Pausa' }).getAttribute('aria-pressed');
    if (paused === 'true') await page.keyboard.press('3');
    return (await dateOf(page)) >= '2027-04-01';
  }, { timeout: 60_000, intervals: [200] }).toBe(true);
  await page.keyboard.press('Space');
  await page.getByRole('link', { name: 'Portafoglio' }).click(); // round closed or refunded: either way no error
  await expect(page.getByTestId('portfolio-table')).toBeVisible();
  expect(errors).toEqual([]);
});

/**
 * In view without scrolling, and with room for one more line of text above it: unless
 * the name and the tags of the company are so long that they already take two rows at
 * the top of the page, which uses up that line (the button is then still whole in view).
 */
async function expectInView(page: Page, name: string): Promise<void> {
  const button = page.getByRole('button', { name });
  await page.locator('.page').evaluate((e) => (e.scrollTop = 0));
  await expect(button).toBeInViewport({ ratio: 1 });
  const { y, height } = (await button.boundingBox())!;
  const title = (await page.locator('.company-title').boundingBox())!;
  const tags = (await page.locator('.company-tags').boundingBox())!;
  const onTwoRows = tags.y >= title.y + title.height / 2;
  expect(y + height).toBeLessThanOrEqual(720 - (onTwoRows ? 0 : 20));
}

test('the actions stay in view while something is pending', async ({ page }) => {
  await newGame(page, { start: 'medium' });
  // The first round of the list whose company has shareholders enough for three offers: one may be of a
  // company that a single fund owns.
  for (let i = 0; ; i++) {
    await page.getByRole('link', { name: 'Operazioni' }).click();
    await page.getByTestId('open-round').nth(i).click();
    await expect(page.locator('ul.holders li').first()).toBeVisible();
    if ((await page.locator('ul.holders li').count()) >= 4) break;
  }
  const button = (name: string) => page.getByRole('button', { name });
  const inView = (name: string) => expectInView(page, name);
  const offer = async (seller: number) => {
    await page.getByLabel('A chi').selectOption({ index: seller });
    await page.getByLabel('Numero di azioni').fill('100');
    await page.getByLabel('Prezzo per azione').fill('10');
    await button('Fai l’offerta').click();
    await button('Conferma').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  const list = async () => {
    await page.getByLabel('Numero di azioni').fill('10');
    await page.getByLabel('Prezzo per azione').fill('1.000');
    await button('Metti in vendita').click();
    await button('Conferma').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };

  await page.getByLabel('Importo').fill('25.000');
  await button('Sottoscrivi').click();
  await button('Conferma').click();
  await expect(button('Ritira')).toBeVisible();
  await inView('Sottoscrivi');

  await button('Offri a un socio').click();
  await offer(1);
  await expect(button('Ritira')).toBeVisible();
  await inView('Fai l’offerta');
  await button('Aumento').click(); // the usual description, longer than the first one
  await inView('Sottoscrivi');

  // From here on as a shareholder: a line more in the panel, and shares to sell.
  await page.keyboard.press('2');
  await expect(button('Vendi azioni')).toBeVisible({ timeout: 20_000 });
  // By its button: the key would start time again if it has stopped by itself meanwhile, and the offers would be answered.
  await page.getByRole('button', { name: 'Pausa', exact: true }).click();
  await button('Offri a un socio').click();
  await offer(2);
  // The panel must know of the second before the third is made, or it takes the second for the new one.
  await expect(page.getByTestId('action-panel').locator('.pending-item.fresh')).toBeVisible();
  await offer(3);
  // The first may have been answered meanwhile, or not: with the third there is another in any case.
  await expect(page.getByRole('link', { name: /^\+[12] altr[ae]$/ })).toBeVisible();
  // The box of the third takes the place of the notice.
  await expect(page.getByTestId('action-panel').locator('.pending-item.fresh')).toBeVisible();
  await inView('Fai l’offerta');

  await button('Vendi azioni').click();
  await list();
  await expect(button('Ritira')).toBeVisible();
  await inView('Metti in vendita');
  await list();
  await expect(page.getByRole('link', { name: '+1 altra' })).toBeVisible();
  await inView('Metti in vendita');
  await button('Offri a un socio').click(); // the usual descriptions
  await inView('Fai l’offerta');
  await button('Vendi azioni').click();
  await inView('Metti in vendita');
});

test('they stay in view for a shareholder, with a subscription open or something just withdrawn', async ({ page }) => {
  await openWorld(page, 'raising');
  await page.getByRole('link', { name: 'Portafoglio' }).click();
  await page.locator('[data-index] .company-link').first().click();
  const button = (name: string) => page.getByRole('button', { name });
  const confirm = async () => {
    await button('Conferma').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  const panel = page.getByTestId('action-panel');

  await page.getByLabel('Importo').fill('300.000');
  await button('Sottoscrivi').click();
  await confirm();
  await expect(panel).toContainText('Possiedi');
  await expect(button('Ritira')).toBeVisible();
  await expectInView(page, 'Sottoscrivi');
  await button('Vendi azioni').click();
  await button('Aumento').click(); // the usual description
  await expectInView(page, 'Sottoscrivi');
  await button('Ritira').click();
  await confirm();
  await expect(panel.getByRole('status')).toContainText('sono tornati in cassa');
  await expectInView(page, 'Sottoscrivi');

  await button('Offri a un socio').click();
  for (const seller of [1, 2, 3]) {
    await page.getByLabel('A chi').selectOption({ index: seller });
    await page.getByLabel('Numero di azioni').fill('100');
    await page.getByLabel('Prezzo per azione').fill('10');
    await button('Fai l’offerta').click();
    await confirm();
  }
  await expect(page.getByRole('link', { name: '+2 altre' })).toBeVisible();
  for (const left of [2, 1, 0]) {
    await button('Ritira').click();
    await confirm();
    await expect(button('Ritira')).toHaveCount(left === 0 ? 0 : 1);
    await expect(panel.getByRole('status')).toContainText('sono tornati in cassa');
    await expectInView(page, 'Fai l’offerta');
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

  await runTill(page, () => page.getByTestId('company-ended').isVisible());
  await expect(page.getByTestId('action-panel')).toHaveCount(0);
  await expect(page.getByTestId('company-name')).toHaveText(doomed);
});
