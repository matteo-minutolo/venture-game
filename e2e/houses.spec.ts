/** The great families in the browser: the page stays within the window, what a wedding does is said before it is done, and one's own becomes one of them. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { newGame, openWorld, runTill, watchErrors } from './helpers';

const go = (page: Page, name: RegExp) => page.getByRole('navigation').getByRole('link', { name }).click();
/** What the browser would have to scroll to show: nothing, for each part of the game scrolls by itself. */
const beyond = (page: Page) => page.evaluate(() => {
  const { scrollWidth, scrollHeight } = document.documentElement;
  return [Math.max(0, scrollWidth - window.innerWidth), Math.max(0, scrollHeight - window.innerHeight)];
});

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`no page of the family is larger than the window, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'houses');
    await go(page, /^Famiglia/);
    for (const tab of ['Casa', 'Albero', 'Eredità', 'Storia', 'Grandi famiglie']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      if (tab === 'Grandi famiglie') await expect(page.getByTestId('houses').getByRole('tab').nth(5)).toBeVisible();
      expect(await beyond(page), tab).toEqual([0, 0]);
    }
    const rows = page.getByTestId('houses').getByRole('tab');
    // It opens with their own, which stands apart and says what the others are for; the last of the list is walked to without moving the page.
    await expect(rows.first()).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('house-start')).toBeInViewport({ ratio: 1 });
    await rows.first().focus();
    await page.keyboard.press('End');
    await expect(rows.last()).toBeFocused();
    await expect(rows.last()).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('house')).toContainText(/Fra le vostre famiglie|Siete/);
    expect(await beyond(page)).toEqual([0, 0]);
    // The tree takes the arrows as soon as it is there.
    await page.getByRole('button', { name: 'Vedi il loro albero' }).click();
    await expect(page.locator('.tree-card[aria-current="true"]')).toBeFocused();
    expect(await beyond(page)).toEqual([0, 0]);
    await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN/);
    expect(errors).toEqual([]);
  });
}

test('who has a part of a company with them meets their own, and is told of which family they are', async ({ page }) => {
  await openWorld(page, 'houses');
  await go(page, /^Famiglia/);
  await page.getByRole('tab', { name: 'Conoscere qualcuno' }).click();
  await expect(page.getByTestId('partner').filter({ hasText: 'una grande famiglia' }).first()).toBeVisible();
});

test('to send away who decides for a great family is said to begin a feud, before it is asked and on the card of the vote; and after ten years as partners an alliance has only to be asked for', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'houseHeads');
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  // Where they have the most of the votes, and a seat; the other is that in which they are partners.
  for (let i = 0; i < 2; i++) {
    await page.locator('.company-link').nth(i).click();
    await expect(page.getByTestId('propose-vote')).toBeVisible();
    if (await page.getByTestId('chair-desk').count() > 0) break;
    await page.goBack();
  }
  const feud = /a capo di una grande famiglia\. Se passa con il tuo sì, la tua famiglia e (i|gli) .+ entrano in lite, fino a 15 anni\./;
  await page.getByRole('button', { name: 'Proponi: Cambio dell’amministratore delegato' }).click();
  await expect(page.getByRole('dialog')).toContainText(feud);
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('waiting-motions')).toContainText(feud);
  await go(page, /^Panoramica/);
  await runTill(page, async () => (await page.getByTestId('date').textContent())!.includes('feb'), '2');
  await go(page, /^Famiglia/);
  await page.getByRole('button', { name: 'Grandi famiglie', exact: true }).click();
  await page.getByRole('tab', { name: /Potete allearvi/ }).click();
  await page.getByRole('button', { name: 'Proponi un’alleanza' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('house')).toContainText('Siete alleati dal');
  await expect(page.getByRole('heading', { name: 'Fra voi' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('a wedding and a separation say what they do between the families; and one’s own becomes a great one, once, with a stop', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'lifeHouses');
  await go(page, /^Famiglia/);
  await page.getByRole('button', { name: /^Chiedi a .* di sposarvi$/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(/diventano alleate: per almeno 15 anni, e finché dura il matrimonio\. Le famiglie lasciano le aziende a chi porta avanti il loro nome: a chi si sposa in un’altra famiglia va la sua parte dei soldi\. Se poi vi separate, l’alleanza finisce e comincia una lite/);
  await dialog.getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('great-day')).toContainText(/La tua famiglia e (i|gli) .* sono alleati/);
  await page.getByTestId('great-day').getByRole('button', { name: 'Chiudi' }).click();
  await page.getByRole('button', { name: 'Separarsi' }).click();
  await expect(dialog).toContainText(/L’alleanza fra la tua famiglia e (i|gli) .* finisce, e comincia una lite che può durare 15 anni\. Per 12 mesi non vorranno sentir parlare di pace/);
  await expect(dialog.getByRole('button', { name: 'Annulla' })).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: 'Annulla' }).click();
  // The notice comes with the stop itself.
  await go(page, /^Panoramica/);
  await runTill(page, async () => (await page.getByTestId('great-notice').count()) > 0);
  await expect(page.getByRole('button', { name: 'Pausa', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('great-notice')).toContainText('I Bruni sono una grande famiglia.');
  await page.getByTestId('great-notice').getByRole('link', { name: 'Vai alla famiglia' }).click();
  await expect(page.getByTestId('great-day')).toContainText('I Bruni sono una grande famiglia.');
  await page.getByRole('link', { name: 'Vedi le grandi famiglie' }).click();
  await expect(page.getByRole('tab', { name: /Bruni/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('house')).toContainText('Una grande famiglia dal 2027.');
  expect(errors).toEqual([]);
});

test('a new game names them among the first things to do, with the way there', async ({ page }) => {
  await newGame(page, { start: 'medium' });
  const steps = page.locator('.steps').getByRole('listitem');
  await expect(steps).toHaveCount(5);
  for (const size of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    expect(await beyond(page)).toEqual([0, 0]);
  }
  await steps.getByRole('link', { name: 'Vedi le grandi famiglie' }).click();
  await expect(page.getByTestId('house-start')).toBeInViewport({ ratio: 1 });
});

test('what husband or wife inherits is told with its sum; it is in the house, on their card, and in what the family has', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await openWorld(page, 'lifeInLaws');
  const told = page.getByText(/ha ereditato €\s[\d.,]+\s(mln|mld) da su[oa] (padre|madre), /);
  // On 1 January, a year from the beginning.
  await runTill(page, async () => (await told.count()) > 0, '3', 120_000);
  await page.keyboard.press('Space');
  const [, sum] = /ha ereditato (€\s[\d.,]+\s\p{L}+) da/u.exec((await told.first().textContent())!)!;
  expect(sum).toBeTruthy();
  await expect(told.first()).toContainText('È tutto suo.');
  await go(page, /^Famiglia/);
  for (const close of await page.getByTestId('great-day').getByRole('button', { name: 'Chiudi' }).all()) await close.click();
  await page.getByRole('tab').nth(1).click();
  await expect(page.locator('.family-told')).toContainText(/Ha circa €\s[\d.,]+\s(mln|mld), fra soldi e quote: è tutto suo/);
  expect(await beyond(page)).toEqual([0, 0]);
  await page.getByRole('button', { name: 'Grandi famiglie', exact: true }).click();
  await expect(page.getByTestId('house')).toContainText(/possiede circa €\s[\d.,]+\s(mln|mld) \(di cui tuoi circa/);
  await page.getByRole('button', { name: 'Casa', exact: true }).click();
  await page.getByRole('tab').nth(1).click();
  await page.locator('.family-told h2 a').click();
  await expect(page.getByTestId('person-wealth')).toContainText(/€\s[\d.,]+/);
  await expect(page.getByTestId('person-story')).toContainText('Eredita €');
  await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN/);
  expect(errors).toEqual([]);
});
