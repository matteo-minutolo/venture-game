/** The group of the player: the first holding is founded, thirty companies on five levels are read in one window and walked with the arrows, and nothing is changed before it is seen what changes. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openWorld, watchErrors } from './helpers';

const go = (page: Page, name: RegExp) => page.getByRole('navigation').getByRole('link', { name }).click();
const dialog = (page: Page) => page.getByRole('dialog');
const confirm = (page: Page) => dialog(page).getByRole('button', { name: 'Conferma' }).click();
const onFocus = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-key') ?? '');

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`the first holding is founded in three steps, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'beforeGroup');
    await expect(page.getByRole('navigation').getByRole('link', { name: /^Partite/ })).toBeInViewport({ ratio: 1 });
    await go(page, /^Gruppo/);
    await expect(page.getByTestId('first-holding')).toContainText('La tua prima holding');
    await page.getByRole('link', { name: 'Crea la tua prima holding' }).click();
    await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Bruni Holding');
    await expect(page.getByText('Questo nome è libero.')).toBeVisible();
    await page.getByRole('button', { name: 'Scegli che cosa metterci' }).click();
    const inside = page.getByTestId('holding-picture').getByRole('listitem');
    await expect(inside).toHaveCount(5);
    await page.getByRole('checkbox').last().uncheck();
    await expect(inside).toHaveCount(4);
    await page.getByRole('button', { name: 'Guarda com’è' }).click();
    await expect(page.getByTestId('found-holding')).toContainText('Non devi chiedere niente a nessuno.');
    await expect(page.getByRole('button', { name: 'Crea Bruni Holding' })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Crea Bruni Holding' }).click();
    await expect(page.getByText('Benvenuta, Bruni Holding!')).toBeVisible();
    await expect(page.locator('.box-line')).toHaveCount(4);
    await expect(page.locator('.group-loose')).toContainText('In mano tua, fuori dalle holding');
    await expect(page.locator('.group-loose').getByRole('button')).toHaveCount(1);
    await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN/);
    expect(errors).toEqual([]);
  });

  test(`thirty companies on five levels are read in one window, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'groupLarge');
    await go(page, /^Gruppo/);
    await expect(page.locator('.box-head')).toHaveCount(7);
    const map = page.getByTestId('group-map');
    expect(await map.evaluate((el) => [el.scrollWidth <= el.clientWidth, el.scrollHeight <= el.clientHeight + 24])).toEqual([true, true]);
    for (const one of await page.locator('.box-line').all()) await expect(one).toBeInViewport({ ratio: 0.5 });
    // From the first to the last level, and back, by the arrows.
    await page.locator('.box-head').first().focus();
    const first = await onFocus(page);
    for (let level = 0; level < 4; level++) {
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
    }
    expect(await onFocus(page)).toMatch(/^b-/);
    await expect(page.getByTestId('knot')).toContainText(/Ci metti \d+ euro su 100 e decidi tu\./);
    for (let level = 0; level < 4; level++) {
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
    }
    expect(await onFocus(page)).toBe(first);
    expect(errors).toEqual([]);
  });
}

test('a company is moved once it is seen what changes, and is then where it was said', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'groupLarge');
  await go(page, /^Gruppo/);
  const line = page.locator('.box-line:not(.opens)').first(), name = await line.locator('.line-name').innerText();
  await line.click();
  await page.getByRole('button', { name: 'Sposta' }).click();
  await dialog(page).getByLabel('Dove', { exact: true }).selectOption({ label: 'Sotto Bruni Energia' });
  await expect(page.getByTestId('change-preview')).toContainText('Non devi chiedere niente a nessuno');
  await expect(page.getByTestId('change-preview')).toContainText('Bruni Energia');
  for (const button of ['Conferma', 'Annulla']) await expect(dialog(page).getByRole('button', { name: button })).toBeInViewport({ ratio: 1 });
  await confirm(page);
  await expect(page.getByTestId('done-notice')).toContainText('il gruppo è cambiato');
  const energia = page.locator('.group-box', { has: page.locator('.box-head', { hasText: 'Bruni Energia' }) });
  await expect(energia.locator('.box-line', { hasText: name })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the page of a holding says what it has, and buys with its own money', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'group');
  await go(page, /^Gruppo/);
  await page.getByRole('link', { name: 'Apri la pagina' }).click();
  await expect(page.getByTestId('holding-owned').getByRole('row')).toHaveCount(4);
  await expect(page.getByTestId('mandate')).toContainText('Guidi questa holding');
  await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN|La tua squadra|Rotta/);
  await page.getByTestId('holding-owned').locator('.company-link').first().click();
  await expect(page.getByTestId('whose')).toContainText('Bruni Holding');
  const panel = page.getByTestId('action-panel');
  // The player has shares of it only through the holding: it begins from there.
  await expect(panel.getByLabel('Con quali soldi')).toHaveValue(/^2/);
  await expect(panel).toContainText('Bruni Holding ha');
  expect(errors).toEqual([]);
});

test('where the holders disagree, a price that waits is answered', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'groupBlocked');
  await go(page, /^Decisioni/);
  await page.getByTestId('buyouts').getByRole('link', { name: 'Rispondi' }).click();
  await expect(page.getByTestId('holding-blocked')).toContainText('non sono d’accordo');
  await page.getByRole('button', { name: 'Compra le sue' }).click();
  await confirm(page);
  await expect(page.getByTestId('holding-blocked')).toHaveCount(0);
  await go(page, /^Gruppo/);
  await expect(page.locator('.crown-one')).toHaveCount(1);
  expect(errors).toEqual([]);
});
