/** The family of the player: what waits at home is answered there, somebody is met, and the tree is walked with the arrows alone. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { newGame, openWorld, watchErrors } from './helpers';

const go = (page: Page, name: RegExp) => page.getByRole('navigation').getByRole('link', { name }).click();
const tab = (page: Page, name: RegExp) => page.getByRole('tab', { name });
const confirm = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
const onFocus = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`what waits at home is answered there, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'family');
    // The menu has room for all its entries, and counts what waits.
    await expect(page.getByRole('navigation').getByRole('link', { name: /^Partite/ })).toBeInViewport({ ratio: 1 });
    await go(page, /^Famiglia/);
    await expect(page.getByTestId('family-asks').getByRole('listitem')).toHaveCount(3);
    // Everybody at home is seen at once, with their face.
    await expect(page.locator('.family-frame .face:not(.waiting)')).toHaveCount(5, { timeout: 60_000 });
    await expect(tab(page, /^Zoe/)).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Scegli la scuola' }).click();
    await page.getByRole('button', { name: 'Scegli: Scuola privata' }).click();
    await confirm(page);
    await expect(page.getByTestId('family-school')).toContainText('scuola privata');
    await page.getByRole('button', { name: 'Scegli il nome' }).click();
    await page.getByLabel('Come si chiama').fill('Marta');
    await page.getByRole('button', { name: 'Dai questo nome' }).click();
    await confirm(page);
    await expect(tab(page, /^Marta/)).toBeVisible();
    await page.getByRole('button', { name: 'Scegli le cure' }).click();
    await page.getByRole('button', { name: 'Scegli: Specialisti' }).click();
    await confirm(page);
    await expect(page.getByTestId('family-asks')).toHaveCount(0);
    await tab(page, /^Anna/).click();
    await expect(page.getByTestId('family-costs')).toContainText('Le cure');
    await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN/);
    expect(errors).toEqual([]);
  });
}

test('the tree is walked with the arrows alone, and leads to the card of anybody', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'family');
  await go(page, /^Famiglia/);
  await page.getByRole('button', { name: 'Albero' }).click();
  await page.locator('.tree-card.me').focus();
  for (const [key, relation] of [['ArrowUp', /padre|madre/], ['ArrowDown', /, Tu,/], ['ArrowDown', /figli/], ['ArrowUp', /, Tu,/], ['ArrowRight', /marito/]] as const) {
    await page.keyboard.press(key);
    await expect.poll(() => onFocus(page), { message: key }).toMatch(relation);
  }
  // A small family is all on show.
  for (const one of await page.locator('.tree-card').all()) await expect(one).toBeInViewport({ ratio: 1 });
  await page.getByTestId('tree-chosen').getByRole('link', { name: 'Apri la scheda' }).click();
  await expect(page.getByTestId('person-relatives')).toContainText('moglie');
  await page.getByRole('link', { name: 'Il suo albero di famiglia' }).click();
  await expect(page.getByText('L’albero di Elio Neri')).toBeVisible();
});

test('from the first day one may meet somebody, and spend time together', async ({ page }) => {
  const errors = watchErrors(page);
  await newGame(page, { start: 'large' });
  await go(page, /^Famiglia/);
  await tab(page, /^Conoscere qualcuno/).click();
  await page.getByRole('button', { name: 'In città' }).click();
  const first = page.getByTestId('partner').first();
  await expect(first.locator('.face:not(.waiting)')).toBeAttached({ timeout: 60_000 });
  const name = (await first.locator('.family-met-name').innerText()).split(' ')[0]!;
  await first.getByRole('button').click();
  await confirm(page);
  await expect(tab(page, new RegExp(`^${name}`))).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Una serata insieme' }).click();
  await confirm(page);
  await expect(page.getByText('Avete passato una serata insieme.')).toBeVisible();
  await expect(page.getByTestId('family-wedding')).toContainText(/direbbe di no|ancora presto/);
  expect(errors).toEqual([]);
});
